// 🎮 비밀 옥상 정원 미니게임 팝업
//   🎰 럭키 과일 슬롯머신 · 🎯 벽면 다트 · 🎱 원샷 포켓볼 · 📐 건축가 도면 눈대중 테스트
//   🍖 지글지글 BBQ · ✈️ 소원 종이비행기(쓰기 · 읽기)
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { Sheet, sysMsg } from '../UI'
import { announceJackpot, saveEyeScore, saveDartScore, launchPlane, PLANE_COLORS, sfx, setSizzle } from './roof'
import { drawDartboard, dartScore } from './draw'
import { markLaunched } from './RooftopScene'

const ago = (t) => {
  const m = Math.round((Date.now() - t) / 60000)
  if (m < 1) return '방금'
  if (m < 60) return `${m}분 전`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}시간 전`
  return `${Math.round(h / 24)}일 전`
}
const myName = () => {
  const me = useStore.getState().me
  return me ? `${me.name} ${me.title || ''}`.trim() : ''
}
function Ranking({ list, unit = '점', fmt = (v) => v, title }) {
  const me = myName()
  const mine = list.findIndex((r) => r.by === me)
  return (
    <div className="rk">
      <div className="rk-t">{title}</div>
      {[0, 1, 2].map((i) => {
        const r = list[i]
        return (
          <div key={i} className={'rk-row' + (r && r.by === me ? ' me' : '')}>
            <span className="m">{['🥇', '🥈', '🥉'][i]}</span>
            <span className="n">{r ? r.by : '아직 도전자가 없어요'}</span>
            <b>{r ? `${fmt(r.score)}${unit}` : ''}</b>
          </div>
        )
      })}
      {mine > 2 && (
        <div className="rk-row me">
          <span className="m">#{mine + 1}</span>
          <span className="n">내 최고 기록</span>
          <b>
            {fmt(list[mine].score)}
            {unit}
          </b>
        </div>
      )}
    </div>
  )
}
function Confetti({ k }) {
  const bits = useMemo(() => Array.from({ length: 36 }, (_, i) => ({ l: Math.random() * 100, d: Math.random() * 0.6, c: ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc', '#f783ac'][i % 6], r: Math.random() * 360 })), [k])
  return (
    <div className="confetti" key={k}>
      {bits.map((b, i) => (
        <i key={i} style={{ left: b.l + '%', animationDelay: b.d + 's', background: b.c, transform: `rotate(${b.r}deg)` }} />
      ))}
    </div>
  )
}

/* ═════════════════════ 🎰 럭키 과일 슬롯머신 ═════════════════════ */
const SYMS = ['🍒', '🍋', '🍉', '☕', '💎']
const FORTUNES = {
  '🍒': ['오늘 만나는 사람마다 작은 행운을 나눠 줄 거예요 🍒', '달콤한 칭찬 한마디가 돌아오는 날!', '점심 메뉴 선택 운이 최고조예요.'],
  '🍋': ['상큼한 아이디어가 번뜩! 메모해 두세요 🍋', '막혔던 도면이 술술 풀리는 하루', '피곤함은 레몬처럼 날아갑니다.'],
  '🍉': ['시원하게 일이 정리되는 날이에요 🍉', '팀원들과 웃을 일이 생겨요', '오늘 퇴근길은 유난히 상쾌할 거예요.'],
  '☕': ['잭팟! 오늘 커피는 하늘이 쏩니다 ☕', '집중력 만렙 · 마감도 무섭지 않아요', '귀인이 커피 한 잔과 함께 찾아와요.'],
  '💎': ['다이아 잭팟! 오늘 그린 선은 모두 명작 💎', '빛나는 성과가 눈앞에 있어요', '모두가 당신의 디테일에 감탄할 거예요.'],
}
export function SlotModal({ onClose }) {
  const [reels, setReels] = useState(['🍒', '💎', '🍋'])
  const [spin, setSpin] = useState([false, false, false])
  const [result, setResult] = useState(null)
  const [stats, setStats] = useState({ n: 0, win: 0 })
  const timers = useRef([])
  const busy = spin.some(Boolean)
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const go = () => {
    if (busy) return
    sfx.click()
    setResult(null)
    // 기본은 무작위 · 가끔(6%) 행운의 바람이 불어 세 개가 맞춰짐
    let final = [0, 1, 2].map(() => SYMS[Math.floor(Math.random() * SYMS.length)])
    if (Math.random() < 0.06) final = Array(3).fill(SYMS[Math.floor(Math.random() * SYMS.length)])
    setSpin([true, true, true])
    const iv = setInterval(() => {
      setReels((r) => r.map((v, i) => (stopped[i] ? v : SYMS[Math.floor(Math.random() * SYMS.length)])))
      sfx.tick()
    }, 75)
    const stopped = [false, false, false]
    ;[900, 1350, 1800].forEach((ms, i) =>
      timers.current.push(
        setTimeout(() => {
          stopped[i] = true
          setReels((r) => r.map((v, k) => (k === i ? final[i] : v)))
          setSpin((s) => s.map((v, k) => (k === i ? false : v)))
          sfx.reelStop()
          if (i === 2) {
            clearInterval(iv)
            finish(final)
          }
        }, ms)
      )
    )
  }
  const finish = (f) => {
    const triple = f[0] === f[1] && f[1] === f[2]
    const pair = !triple && (f[0] === f[1] || f[1] === f[2] || f[0] === f[2])
    setStats((s) => ({ n: s.n + 1, win: s.win + (triple ? 1 : 0) }))
    if (triple) {
      const list = FORTUNES[f[0]]
      const jackpot = f[0] === '☕' || f[0] === '💎'
      setResult({ kind: jackpot ? 'jackpot' : 'win', sym: f[0], text: list[Math.floor(Math.random() * list.length)], key: Date.now() })
      if (jackpot) {
        sfx.jackpot()
        announceJackpot().catch((e) => console.warn(e))
      } else sfx.win()
    } else if (pair) {
      setResult({ kind: 'pair', text: '두 개 일치! 행운이 코앞까지 왔어요 🍀', key: Date.now() })
      sfx.ding()
    } else {
      setResult({ kind: 'lose', text: '아쉽다! 한 번 더? 🎲', key: Date.now() })
      sfx.lose()
    }
  }
  return (
    <Sheet onClose={onClose} className="slot-sheet">
      <h2>🎰 럭키 과일 슬롯머신</h2>
      <p className="sub">세 개가 맞으면 오늘의 운세가! ☕·💎 잭팟이 터지면 전체 채팅에 소문이 나요.</p>
      <div className={'slot-box' + (result && result.kind === 'jackpot' ? ' jp' : '')}>
        <div className="slot-lights">
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} style={{ animationDelay: i * 0.08 + 's' }} />
          ))}
        </div>
        <div className="slot-reels">
          {reels.map((r, i) => (
            <div key={i} className={'reel' + (spin[i] ? ' spin' : '')}>
              <span className="gh">{SYMS[(SYMS.indexOf(r) + 4) % 5]}</span>
              <span className="cur">{r}</span>
              <span className="gh">{SYMS[(SYMS.indexOf(r) + 1) % 5]}</span>
            </div>
          ))}
          <div className="payline" />
        </div>
        <button className={'slot-lever' + (busy ? ' down' : '')} onClick={go} disabled={busy} aria-label="레버 당기기">
          <i />
        </button>
      </div>
      <div className="slot-res">
        {result ? (
          <div className={'res ' + result.kind}>
            {result.kind === 'jackpot' && <b>🎉 JACKPOT! {result.sym}{result.sym}{result.sym}</b>}
            {result.kind === 'win' && <b>🎉 세 개 일치! {result.sym}{result.sym}{result.sym}</b>}
            <span>{result.kind === 'win' || result.kind === 'jackpot' ? `🔮 오늘의 운세: ${result.text}` : result.text}</span>
          </div>
        ) : (
          <div className="res idle">{busy ? '두근두근…' : '레버를 당기거나 [돌리기]를 눌러 보세요'}</div>
        )}
      </div>
      {result && (result.kind === 'win' || result.kind === 'jackpot') && <Confetti k={result.key} />}
      <div className="sheet-foot">
        <span className="dim">오늘 {stats.n}판 · 당첨 {stats.win}번</span>
        <button className="go small" onClick={go} disabled={busy}>
          {busy ? '돌아가는 중…' : '🎰 돌리기'}
        </button>
      </div>
    </Sheet>
  )
}

/* ═════════════════════ 🎯 벽면 다트 ═════════════════════ */
const DW = 520
const DH = 560
const BC = { x: 260, y: 215, R: 150 }
const ORIGIN = { x: 260, y: 520 }
const IDEAL = 150 // 딱 맞는 힘
export function DartModal({ onClose }) {
  const rank = useStore((s) => s.dartRank)
  const cv = useRef()
  const [darts, setDarts] = useState([]) // { x, y, score, label }
  const [drag, setDrag] = useState(null) // { sx, sy, x, y }
  const [flying, setFlying] = useState(null)
  const [saved, setSaved] = useState(false)
  const total = darts.reduce((a, d) => a + d.score, 0)
  const done = darts.length >= 3
  const me = myName()
  const best = (rank.find((r) => r.by === me) || {}).score
  useEffect(() => {
    if (done && !saved) {
      setSaved(true)
      saveDartScore(total).catch((e) => console.warn(e))
      if (best === undefined || total > best) sysMsg(`🎯 다트 개인 최고 기록 경신! ${total}점`)
    }
  }, [done])
  // 그리기
  useEffect(() => {
    const g = cv.current.getContext('2d')
    g.clearRect(0, 0, DW, DH)
    // 나무 벽
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#c58b54' : '#b97e48'
      g.fillRect(i * 65, 0, 65, 420)
    }
    g.fillStyle = '#e9dcc3'
    g.fillRect(0, 420, DW, DH - 420)
    g.fillStyle = '#fa5252'
    g.fillRect(170, 500, 180, 6)
    drawDartboard(g, BC.x, BC.y, BC.R)
    // 꽂힌 다트
    darts.forEach((d, i) => drawDart(g, d.x, d.y, ['#fa5252', '#4dabf7', '#ffd43b'][i], 1))
    if (flying) drawDart(g, flying.x, flying.y, ['#fa5252', '#4dabf7', '#ffd43b'][darts.length], flying.s)
    // 조준 · 힘 게이지
    if (drag) {
      const vx = drag.sx - drag.x
      const vy = drag.y - drag.sy
      const L = Math.min(240, Math.hypot(vx, vy))
      if (vy > 4) {
        const th = Math.atan2(vx, vy)
        g.strokeStyle = 'rgba(255,255,255,0.9)'
        g.setLineDash([8, 8])
        g.lineWidth = 3
        g.beginPath()
        g.moveTo(ORIGIN.x, ORIGIN.y)
        g.lineTo(ORIGIN.x + Math.sin(th) * 160, ORIGIN.y - Math.cos(th) * 160)
        g.stroke()
        g.setLineDash([])
      }
      // 게이지
      const gx = 470
      g.fillStyle = 'rgba(0,0,0,0.35)'
      g.fillRect(gx, 300, 26, 200)
      const k = L / 240
      g.fillStyle = Math.abs(L - IDEAL) < 18 ? '#51cf66' : L > IDEAL ? '#ff922b' : '#4dabf7'
      g.fillRect(gx, 500 - k * 200, 26, k * 200)
      g.strokeStyle = '#fff'
      g.lineWidth = 2
      g.beginPath()
      g.moveTo(gx - 4, 500 - (IDEAL / 240) * 200)
      g.lineTo(gx + 30, 500 - (IDEAL / 240) * 200)
      g.stroke()
    }
    // 손에 든 다트
    if (!done && !flying) drawDart(g, ORIGIN.x, ORIGIN.y - 10, ['#fa5252', '#4dabf7', '#ffd43b'][darts.length] || '#fff', 2.2)
  }, [darts, drag, flying, done])
  const pt = (e) => {
    const r = cv.current.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * DW, ((e.clientY - r.top) / r.height) * DH]
  }
  const down = (e) => {
    if (done || flying) return
    cv.current.setPointerCapture(e.pointerId)
    const [x, y] = pt(e)
    setDrag({ sx: x, sy: y, x, y })
  }
  const move = (e) => {
    if (!drag) return
    const [x, y] = pt(e)
    setDrag((d) => d && { ...d, x, y })
  }
  const up = () => {
    if (!drag) return
    const vx = drag.sx - drag.x
    const vy = drag.y - drag.sy
    setDrag(null)
    if (vy < 12) return // 아래로 당겨서 놓아야 던져져요
    const L = Math.min(240, Math.hypot(vx, vy))
    const th = Math.atan2(vx, vy)
    const jit = () => (Math.random() + Math.random() + Math.random() - 1.5) * 5
    const tx = ORIGIN.x + Math.tan(th) * (ORIGIN.y - BC.y) + jit()
    const ty = BC.y + (IDEAL - L) * 1.25 + jit()
    sfx.dartThrow()
    const t0 = performance.now()
    const anim = () => {
      const k = Math.min(1, (performance.now() - t0) / 360)
      const e = 1 - Math.pow(1 - k, 2)
      setFlying({ x: ORIGIN.x + (tx - ORIGIN.x) * e, y: ORIGIN.y + (ty - ORIGIN.y) * e - Math.sin(k * Math.PI) * 40, s: 2.2 - k * 1.2 })
      if (k < 1) requestAnimationFrame(anim)
      else {
        setFlying(null)
        const sc = dartScore(tx - BC.x, ty - BC.y, BC.R)
        sfx.dartHit()
        if (sc.score === 50) sfx.win()
        setDarts((d) => [...d, { x: tx, y: ty, ...sc }])
      }
    }
    requestAnimationFrame(anim)
  }
  const again = () => {
    setDarts([])
    setSaved(false)
  }
  return (
    <Sheet onClose={onClose} wide className="dart-sheet">
      <h2>🎯 벽면 다트 게임</h2>
      <p className="sub">화면을 누른 채 <b>아래로 당겼다 놓으면</b> 던져져요. 좌우로 당기면 방향, 당긴 길이가 힘(초록 눈금이 딱 좋아요). 불스아이 50점 · 3발 합계!</p>
      <div className="dart-wrap">
        <canvas ref={cv} width={DW} height={DH} className="dart-cv" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)} />
        <div className="dart-side">
          <div className="dart-score">
            {[0, 1, 2].map((i) => (
              <div key={i} className={darts[i] ? 'on' : ''}>
                <span>{i + 1}번째</span>
                <b>{darts[i] ? darts[i].score : '–'}</b>
                <em>{darts[i] ? darts[i].label : ''}</em>
              </div>
            ))}
            <div className="sum">
              합계 <b>{total}</b>점
            </div>
          </div>
          {done && (
            <div className="dart-done">
              {best === undefined || total >= best ? '🏆 내 최고 기록!' : `내 최고 기록 ${best}점`}
              <button className="go small" onClick={again}>
                🎯 다시 던지기
              </button>
            </div>
          )}
          <Ranking list={rank} title="🏆 사내 다트 TOP 3" />
        </div>
      </div>
    </Sheet>
  )
}
function drawDart(g, x, y, col, s) {
  g.save()
  g.translate(x, y)
  g.scale(s, s)
  g.fillStyle = 'rgba(0,0,0,0.25)'
  g.beginPath()
  g.ellipse(3, 4, 4, 2, 0, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = '#adb5bd'
  g.lineWidth = 2
  g.beginPath()
  g.moveTo(0, 0)
  g.lineTo(0, 16)
  g.stroke()
  g.fillStyle = col
  g.beginPath()
  g.moveTo(0, 14)
  g.lineTo(-6, 24)
  g.lineTo(0, 21)
  g.lineTo(6, 24)
  g.closePath()
  g.fill()
  g.fillStyle = '#333'
  g.beginPath()
  g.arc(0, 0, 1.6, 0, Math.PI * 2)
  g.fill()
  g.restore()
}

/* ═════════════════════ 🎱 원샷 포켓볼 ═════════════════════ */
const PW = 600
const PH = 330
const CUSH = 22
const BR = 9
const POCKET_R = 17
const POCKETS = [
  [CUSH, CUSH], [PW / 2, CUSH - 4], [PW - CUSH, CUSH],
  [CUSH, PH - CUSH], [PW / 2, PH - CUSH + 4], [PW - CUSH, PH - CUSH],
]
function rackPool() {
  const r = (a, b) => a + Math.random() * (b - a)
  for (let k = 0; k < 50; k++) {
    const cue = { x: r(90, 220), y: r(80, PH - 80), vx: 0, vy: 0, in: false }
    const eight = { x: r(320, PW - 90), y: r(70, PH - 70), vx: 0, vy: 0, in: false }
    if (POCKETS.every(([px, py]) => Math.hypot(eight.x - px, eight.y - py) > 60)) return { cue, eight }
  }
  return { cue: { x: 150, y: PH / 2, vx: 0, vy: 0, in: false }, eight: { x: 430, y: PH / 2 - 40, vx: 0, vy: 0, in: false } }
}
export function PoolModal({ onClose }) {
  const cv = useRef()
  const st = useRef(rackPool())
  const [phase, setPhase] = useState('aim') // aim | rolling | done
  const [result, setResult] = useState(null)
  const [score, setScore] = useState({ ok: 0, n: 0, streak: 0 })
  const drag = useRef(null)
  const [, force] = useState(0)
  const draw = () => {
    const g = cv.current && cv.current.getContext('2d')
    if (!g) return
    g.fillStyle = '#7a3f1c'
    g.fillRect(0, 0, PW, PH)
    g.fillStyle = '#2b8a3e'
    g.fillRect(CUSH - 6, CUSH - 6, PW - (CUSH - 6) * 2, PH - (CUSH - 6) * 2)
    g.strokeStyle = 'rgba(255,255,255,0.12)'
    g.beginPath()
    g.moveTo(PW * 0.27, CUSH)
    g.lineTo(PW * 0.27, PH - CUSH)
    g.stroke()
    POCKETS.forEach(([x, y]) => {
      g.fillStyle = '#111'
      g.beginPath()
      g.arc(x, y, POCKET_R, 0, Math.PI * 2)
      g.fill()
    })
    const { cue, eight } = st.current
    const ball = (b, col) => {
      if (b.in) return
      g.fillStyle = 'rgba(0,0,0,0.3)'
      g.beginPath()
      g.arc(b.x + 2, b.y + 3, BR, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = col
      g.beginPath()
      g.arc(b.x, b.y, BR, 0, Math.PI * 2)
      g.fill()
    }
    ball(eight, '#111')
    if (!eight.in) {
      g.fillStyle = '#fff'
      g.beginPath()
      g.arc(eight.x, eight.y, 4.5, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#111'
      g.font = '700 7px sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText('8', eight.x, eight.y + 0.5)
    }
    ball(cue, '#fdfdf8')
    // 조준선 + 큐대
    const d = drag.current
    if (d && phase === 'aim') {
      const vx = cue.x - d.x
      const vy = cue.y - d.y
      const L = Math.min(170, Math.hypot(vx, vy))
      if (L > 4) {
        const ux = vx / Math.hypot(vx, vy)
        const uy = vy / Math.hypot(vx, vy)
        g.strokeStyle = 'rgba(255,255,255,0.75)'
        g.setLineDash([6, 6])
        g.lineWidth = 2
        g.beginPath()
        g.moveTo(cue.x, cue.y)
        g.lineTo(cue.x + ux * 260, cue.y + uy * 260)
        g.stroke()
        g.setLineDash([])
        g.strokeStyle = '#e9c46a'
        g.lineWidth = 6
        g.lineCap = 'round'
        g.beginPath()
        g.moveTo(cue.x - ux * (BR + 6 + L * 0.5), cue.y - uy * (BR + 6 + L * 0.5))
        g.lineTo(cue.x - ux * (BR + 210 + L * 0.5), cue.y - uy * (BR + 210 + L * 0.5))
        g.stroke()
        g.fillStyle = 'rgba(0,0,0,0.35)'
        g.fillRect(PW - 150, PH - 16, 120, 8)
        g.fillStyle = L > 130 ? '#ff6b6b' : '#ffd43b'
        g.fillRect(PW - 150, PH - 16, (L / 170) * 120, 8)
      }
    }
  }
  useEffect(draw)
  const pt = (e) => {
    const r = cv.current.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * PW, y: ((e.clientY - r.top) / r.height) * PH }
  }
  const down = (e) => {
    if (phase !== 'aim') return
    cv.current.setPointerCapture(e.pointerId)
    drag.current = pt(e)
    force((n) => n + 1)
  }
  const move = (e) => {
    if (!drag.current) return
    drag.current = pt(e)
    force((n) => n + 1)
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (!d || phase !== 'aim') return
    const { cue } = st.current
    const vx = cue.x - d.x
    const vy = cue.y - d.y
    const L = Math.min(170, Math.hypot(vx, vy))
    if (L < 8) return force((n) => n + 1)
    const sp = L * 0.13
    cue.vx = (vx / Math.hypot(vx, vy)) * sp
    cue.vy = (vy / Math.hypot(vx, vy)) * sp
    sfx.clack(1.2)
    setPhase('rolling')
  }
  useEffect(() => {
    if (phase !== 'rolling') return
    let raf
    let last = performance.now()
    const step = () => {
      const now = performance.now()
      let k = Math.min(3, (now - last) / 16.67)
      last = now
      const balls = [st.current.cue, st.current.eight]
      const sub = 4
      for (let s = 0; s < sub; s++) {
        const f = k / sub
        balls.forEach((b) => {
          if (b.in) return
          b.x += b.vx * f
          b.y += b.vy * f
          const fr = Math.pow(0.975, f)
          b.vx *= fr
          b.vy *= fr
          // 포켓
          for (const [px, py] of POCKETS)
            if (Math.hypot(b.x - px, b.y - py) < POCKET_R) {
              b.in = true
              b.vx = b.vy = 0
              sfx.pocket()
            }
          if (b.in) return
          // 쿠션
          if (b.x < CUSH + BR) (b.x = CUSH + BR), (b.vx = Math.abs(b.vx) * 0.8), sfx.clack(0.3)
          if (b.x > PW - CUSH - BR) (b.x = PW - CUSH - BR), (b.vx = -Math.abs(b.vx) * 0.8), sfx.clack(0.3)
          if (b.y < CUSH + BR) (b.y = CUSH + BR), (b.vy = Math.abs(b.vy) * 0.8), sfx.clack(0.3)
          if (b.y > PH - CUSH - BR) (b.y = PH - CUSH - BR), (b.vy = -Math.abs(b.vy) * 0.8), sfx.clack(0.3)
        })
        // 공끼리 충돌 (같은 질량 · 탄성)
        const [a, b] = balls
        if (!a.in && !b.in) {
          const dx = b.x - a.x
          const dy = b.y - a.y
          const dist = Math.hypot(dx, dy)
          if (dist < BR * 2 && dist > 0) {
            const nx = dx / dist
            const ny = dy / dist
            const p = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
            if (p > 0) {
              a.vx -= p * nx
              a.vy -= p * ny
              b.vx += p * nx
              b.vy += p * ny
              sfx.clack(Math.min(1.4, p / 4))
            }
            const over = BR * 2 - dist
            a.x -= nx * over / 2
            a.y -= ny * over / 2
            b.x += nx * over / 2
            b.y += ny * over / 2
          }
        }
      }
      draw()
      const moving = balls.some((b) => !b.in && Math.hypot(b.vx, b.vy) > 0.06)
      if (moving) raf = requestAnimationFrame(step)
      else settle()
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [phase])
  const settle = () => {
    const { cue, eight } = st.current
    let r
    if (eight.in && !cue.in) r = { ok: true, t: '🎱 원샷 성공! 8번 공이 쏙~', s: '완벽한 각도였어요 👏' }
    else if (eight.in && cue.in) r = { ok: false, t: '😱 둘 다 빠졌어요!', s: '흰 공까지 들어가면 실패예요' }
    else if (cue.in) r = { ok: false, t: '🙈 스크래치!', s: '흰 공이 포켓에 빠졌어요' }
    else r = { ok: false, t: '아깝다! 🫢', s: '조금만 더 얇게 맞혀 볼까요?' }
    if (r.ok) sfx.win()
    else sfx.lose()
    setScore((s) => ({ ok: s.ok + (r.ok ? 1 : 0), n: s.n + 1, streak: r.ok ? s.streak + 1 : 0 }))
    setResult(r)
    setPhase('done')
  }
  const next = () => {
    st.current = rackPool()
    setResult(null)
    setPhase('aim')
  }
  const retry = () => {
    // 같은 배치로 다시
    const s = st.current
    s.cue = { ...s.cue0 }
    s.eight = { ...s.eight0 }
    setResult(null)
    setPhase('aim')
  }
  useEffect(() => {
    if (phase === 'aim' && !st.current.cue0) {
      st.current.cue0 = { ...st.current.cue }
      st.current.eight0 = { ...st.current.eight }
    }
  }, [phase, result])
  return (
    <Sheet onClose={onClose} wide className="pool-sheet">
      <h2>🎱 원샷 포켓볼</h2>
      <p className="sub">흰 공 뒤쪽을 누르고 당겼다 놓으면 큐를 쳐요. 한 번에 <b>8번 공</b>만 포켓에 넣으면 성공!</p>
      <canvas ref={cv} width={PW} height={PH} className="pool-cv" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => (drag.current = null)} />
      <div className="pool-foot">
        <div className={'pool-res' + (result ? (result.ok ? ' ok' : ' no') : '')}>
          {result ? (
            <>
              <b>{result.t}</b> <span>{result.s}</span>
            </>
          ) : phase === 'rolling' ? (
            '데구르르…'
          ) : (
            '조준 중… 당긴 길이만큼 세게 쳐요'
          )}
        </div>
        <span className="dim">
          성공 {score.ok}/{score.n}
          {score.streak > 1 ? ` · 🔥 ${score.streak}연속` : ''}
        </span>
        {phase === 'done' && (
          <>
            {!result.ok && (
              <button className="ghost small" onClick={retry}>
                ↺ 같은 배치로 다시
              </button>
            )}
            <button className="go small" onClick={next}>
              🎱 새 배치
            </button>
          </>
        )}
      </div>
      {result && result.ok && <Confetti k={score.n} />}
    </Sheet>
  )
}

/* ═════════════════════ 📐 건축가 초정밀 도면 눈대중 테스트 ═════════════════════ */
const EW = 640
const EH = 380
const GOLD = (1 + Math.sqrt(5)) / 2
const ROUNDS = [
  { k: 'right', t: '① 직각 90.0° 맞추기', d: '기준선에 대해 빨간 선을 정확히 직각(90.0°)으로 세워 보세요.' },
  { k: 'level', t: '② 수평 0.0° 맞추기', d: '기울어진 선을 완벽한 수평(0.0°)으로 눕혀 보세요.' },
  { k: 'gold', t: '③ 황금비 1 : 1.618 맞추기', d: '세로 : 가로 = 1 : 1.618 이 되도록 사각형의 오른쪽 변을 끌어 보세요.' },
]
const deg = (r) => (r * 180) / Math.PI
const rad = (d) => (d * Math.PI) / 180
function newRound(k) {
  const r = (a, b) => a + Math.random() * (b - a)
  if (k === 'right') {
    const base = r(-28, 28)
    const off = (Math.random() < 0.5 ? -1 : 1) * r(18, 40)
    return { base, arm: base + 90 + off }
  }
  if (k === 'level') return { ang: (Math.random() < 0.5 ? -1 : 1) * r(6, 24) }
  const h = r(110, 150)
  const ratio = Math.random() < 0.5 ? r(1.15, 1.45) : r(1.8, 2.2)
  return { h, w: h * ratio }
}
const scoreAngle = (err) => Math.max(0, 100 - err * 10)
const scoreRatio = (rel) => Math.max(0, 100 - rel * 100 * 6)
export function EyeTestModal({ onClose }) {
  const rank = useStore((s) => s.eyeRank)
  const [ri, setRi] = useState(-1) // -1 시작 화면 · 0~2 라운드 · 3 결과
  const [g, setG] = useState(null)
  const [reveal, setReveal] = useState(null) // { val, err, score }
  const [scores, setScores] = useState([])
  const [saved, setSaved] = useState(false)
  const cv = useRef()
  const drag = useRef(false)
  const P = { x: 260, y: 250 } // 피벗
  const start = () => {
    setScores([])
    setSaved(false)
    setRi(0)
    setG(newRound('right'))
    setReveal(null)
  }
  const cur = ROUNDS[ri]
  const measure = (gg = g) => {
    if (!cur || !gg) return null
    if (cur.k === 'right') {
      let a = Math.abs(gg.arm - gg.base) % 360
      if (a > 180) a = 360 - a
      return { val: a, err: Math.abs(a - 90), label: `${a.toFixed(1)}°` }
    }
    if (cur.k === 'level') {
      let a = ((gg.ang % 180) + 180) % 180
      if (a > 90) a -= 180
      return { val: a, err: Math.abs(a), label: `${a.toFixed(1)}°` }
    }
    const ratio = gg.w / gg.h
    return { val: ratio, err: Math.abs(ratio - GOLD) / GOLD, label: `1 : ${ratio.toFixed(3)}` }
  }
  // 그리기
  useEffect(() => {
    if (!cv.current || !g || !cur) return
    const c = cv.current.getContext('2d')
    c.fillStyle = '#fbfaf6'
    c.fillRect(0, 0, EW, EH)
    // 종이 질감 · 테두리 (격자는 일부러 없음)
    c.strokeStyle = '#c9c2b3'
    c.lineWidth = 2
    c.strokeRect(14, 14, EW - 28, EH - 28)
    c.fillStyle = '#8c8579'
    c.font = `600 12px sans-serif`
    c.fillText('A-ROOF-01  눈대중 테스트 · SCALE N.T.S', 24, EH - 22)
    c.lineCap = 'round'
    const line = (x1, y1, x2, y2, col, w) => {
      c.strokeStyle = col
      c.lineWidth = w
      c.beginPath()
      c.moveTo(x1, y1)
      c.lineTo(x2, y2)
      c.stroke()
    }
    const knob = (x, y) => {
      c.fillStyle = '#fa5252'
      c.beginPath()
      c.arc(x, y, 9, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#fff'
      c.beginPath()
      c.arc(x, y, 3.5, 0, Math.PI * 2)
      c.fill()
    }
    if (cur.k === 'right') {
      const b = rad(g.base)
      line(P.x - Math.cos(b) * 200, P.y + Math.sin(b) * 200, P.x + Math.cos(b) * 220, P.y - Math.sin(b) * 220, '#1d4e89', 3)
      const a = rad(g.arm)
      const ex = P.x + Math.cos(a) * 190
      const ey = P.y - Math.sin(a) * 190
      line(P.x, P.y, ex, ey, '#e03131', 3)
      c.fillStyle = '#1d4e89'
      c.beginPath()
      c.arc(P.x, P.y, 5, 0, Math.PI * 2)
      c.fill()
      if (reveal) {
        // 정답 직각 표시
        const ta = rad(g.base + (Math.sin(rad(g.arm - g.base)) >= 0 ? 90 : -90))
        line(P.x, P.y, P.x + Math.cos(ta) * 190, P.y - Math.sin(ta) * 190, 'rgba(47,158,68,0.8)', 2)
      }
      knob(ex, ey)
    } else if (cur.k === 'level') {
      const C = { x: EW / 2, y: EH / 2 }
      const a = rad(g.ang)
      const ex = C.x + Math.cos(a) * 220
      const ey = C.y - Math.sin(a) * 220
      line(C.x - Math.cos(a) * 220, C.y + Math.sin(a) * 220, ex, ey, '#e03131', 3)
      if (reveal) line(C.x - 220, C.y, C.x + 220, C.y, 'rgba(47,158,68,0.8)', 2)
      c.fillStyle = '#1d4e89'
      c.beginPath()
      c.arc(C.x, C.y, 5, 0, Math.PI * 2)
      c.fill()
      knob(ex, ey)
    } else {
      const x0 = 70
      const y0 = EH / 2 - g.h / 2
      c.fillStyle = 'rgba(29,78,137,0.06)'
      c.fillRect(x0, y0, g.w, g.h)
      c.strokeStyle = '#1d4e89'
      c.lineWidth = 3
      c.strokeRect(x0, y0, g.w, g.h)
      line(x0 + g.w, y0, x0 + g.w, y0 + g.h, '#e03131', 4)
      if (reveal) {
        c.setLineDash([7, 6])
        c.strokeStyle = 'rgba(47,158,68,0.9)'
        c.lineWidth = 2
        c.strokeRect(x0, y0, g.h * GOLD, g.h)
        c.setLineDash([])
      }
      knob(x0 + g.w, y0 + g.h / 2)
    }
  })
  const pt = (e) => {
    const r = cv.current.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * EW, ((e.clientY - r.top) / r.height) * EH]
  }
  const setFrom = (x, y) => {
    if (cur.k === 'right') setG((o) => ({ ...o, arm: deg(Math.atan2(P.y - y, x - P.x)) }))
    else if (cur.k === 'level') setG((o) => ({ ...o, ang: deg(Math.atan2(EH / 2 - y, x - EW / 2)) }))
    else setG((o) => ({ ...o, w: Math.max(40, Math.min(EW - 100, x - 70)) }))
  }
  const down = (e) => {
    if (reveal) return
    cv.current.setPointerCapture(e.pointerId)
    drag.current = true
    setFrom(...pt(e))
  }
  const move = (e) => drag.current && !reveal && setFrom(...pt(e))
  const up = () => (drag.current = false)
  // ←/→ 미세 조정
  useEffect(() => {
    const k = (e) => {
      if (reveal || !cur) return
      const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
      if (!d) return
      e.preventDefault()
      const s = e.shiftKey ? 1 : 0.1
      if (cur.k === 'right') setG((o) => ({ ...o, arm: o.arm + d * s }))
      else if (cur.k === 'level') setG((o) => ({ ...o, ang: o.ang + d * s }))
      else setG((o) => ({ ...o, w: o.w + d * s * 2 }))
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [ri, reveal])
  const confirm = () => {
    const m = measure()
    const sc = cur.k === 'gold' ? scoreRatio(m.err) : scoreAngle(m.err)
    setReveal({ ...m, score: Math.round(sc * 10) / 10 })
    sfx.ding()
  }
  const next = () => {
    const all = [...scores, reveal.score]
    setScores(all)
    setReveal(null)
    if (ri < 2) {
      setRi(ri + 1)
      setG(newRound(ROUNDS[ri + 1].k))
    } else {
      setRi(3)
      const total = Math.round((all.reduce((a, b) => a + b, 0) / 3) * 10) / 10
      if (!saved) {
        setSaved(true)
        saveEyeScore(total, all).catch((e) => {
          console.warn(e)
          sysMsg('⚠️ 기록을 저장하지 못했어요. (Firebase 보안 규칙을 확인해 주세요)')
        })
      }
      if (total >= 90) sfx.jackpot()
      else sfx.win()
    }
  }
  const total = scores.length === 3 ? Math.round((scores.reduce((a, b) => a + b, 0) / 3) * 10) / 10 : null
  const grade = (t) => (t >= 97 ? '👑 인간 CAD' : t >= 90 ? '📐 수석 건축가' : t >= 80 ? '✏️ 실력파 설계자' : t >= 65 ? '📏 성실한 인턴' : '🫣 눈이 피곤한 하루')
  return (
    <Sheet onClose={onClose} wide className="eye-sheet">
      <h2>📐 건축가 초정밀 '도면 눈대중 테스트'</h2>
      {ri === -1 && (
        <div className="eye-intro">
          <p>자도 각도기도 없이, 오직 눈대중으로! 3라운드 평균으로 100점 만점 채점해요.</p>
          <ol>
            {ROUNDS.map((r) => (
              <li key={r.k}>
                <b>{r.t}</b> — {r.d}
              </li>
            ))}
          </ol>
          <p className="dim">빨간 손잡이를 끌어서 맞추고 [확정]을 누르세요. ← → 키로 0.1 단위 미세 조정도 돼요.</p>
          <div className="eye-row">
            <Ranking list={rank} title="🏆 사내 명예의 전당 TOP 3" fmt={(v) => v.toFixed(1)} />
            <button className="go" onClick={start}>
              📐 도전 시작
            </button>
          </div>
        </div>
      )}
      {ri >= 0 && ri < 3 && (
        <>
          <div className="eye-head">
            <b>{cur.t}</b>
            <span>{cur.d}</span>
            <em>
              {ri + 1} / 3
            </em>
          </div>
          <canvas ref={cv} width={EW} height={EH} className="eye-cv" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
          <div className="eye-foot">
            {reveal ? (
              <>
                <div className="eye-reveal">
                  측정값 <b>{reveal.label}</b> · 오차 <b>{cur.k === 'gold' ? `${(reveal.err * 100).toFixed(2)}%` : `${reveal.err.toFixed(2)}°`}</b> → <strong>{reveal.score.toFixed(1)}점</strong>
                </div>
                <button className="go small" onClick={next}>
                  {ri < 2 ? '다음 라운드 ▶' : '🏁 최종 채점'}
                </button>
              </>
            ) : (
              <>
                <span className="dim">초록 정답선은 확정 후에 보여요</span>
                <button className="go small" onClick={confirm}>
                  ✅ 확정
                </button>
              </>
            )}
          </div>
        </>
      )}
      {ri === 3 && (
        <div className="eye-result">
          <div className="eye-total">
            <span>최종 점수</span>
            <b>{total.toFixed(1)}</b>
            <em>/ 100</em>
          </div>
          <div className="eye-grade">{grade(total)}</div>
          <div className="eye-break">
            {ROUNDS.map((r, i) => (
              <span key={r.k}>
                {r.t.split(' ')[0]} {r.t.split(' ')[1]} <b>{scores[i].toFixed(1)}</b>
              </span>
            ))}
          </div>
          <Ranking list={rank} title="🏆 사내 명예의 전당 TOP 3" fmt={(v) => v.toFixed(1)} />
          {total >= 90 && <Confetti k={total} />}
          <div className="sheet-foot">
            <button className="ghost" onClick={onClose}>
              닫기
            </button>
            <button className="go small" onClick={start}>
              🔁 다시 도전
            </button>
          </div>
        </div>
      )}
    </Sheet>
  )
}

/* ═════════════════════ 🍖 지글지글 BBQ ═════════════════════ */
const FOODS = [
  { e: '🥓', n: '삼겹살', raw: '#f4a7a3', cook: 1.0 },
  { e: '🥩', n: '목살', raw: '#e8867f', cook: 1.15 },
  { e: '🍤', n: '새우', raw: '#c5c9d3', cook: 0.8 },
  { e: '🍄', n: '버섯', raw: '#efe4d2', cook: 0.7 },
  { e: '🌭', n: '소시지', raw: '#e7a07a', cook: 0.9 },
]
const SLOTS = 6
const COOK_SEC = 5 // 한 면이 딱 알맞게 익는 시간(초)
function doneness(v) {
  if (v < 0.55) return { l: '생', c: 0 }
  if (v < 1.0) return { l: '익는 중', c: 1 }
  if (v < 1.8) return { l: '완벽', c: 2 }
  return { l: '탐', c: 3 }
}
function shade(raw, v) {
  // 생 → 노릇노릇 → 갈색 → 탄 색
  const stops = [raw, '#e0a45c', '#b8692e', '#3b2a22']
  const t = Math.min(2.2, v) / 2.2 * 3
  const i = Math.min(2, Math.floor(t))
  const k = t - i
  const h = (c) => [1, 3, 5].map((j) => parseInt(c.slice(j, j + 2), 16))
  const a = h(stops[i])
  const b = h(stops[i + 1])
  return `rgb(${a.map((x, j) => Math.round(x + (b[j] - x) * k)).join(',')})`
}
export function BBQModal({ onClose }) {
  const [grill, setGrill] = useState(Array(SLOTS).fill(null)) // { f, down: 0|1, s: [a,b], key }
  const [plate, setPlate] = useState([])
  const [msg, setMsg] = useState('고기를 올려 보세요! 한쪽 면이 노릇해지면 클릭해서 뒤집어요 🔥')
  const [pick, setPick] = useState(0)
  const grillRef = useRef(grill)
  grillRef.current = grill
  useEffect(() => {
    let last = performance.now()
    const iv = setInterval(() => {
      const now = performance.now()
      const dt = (now - last) / 1000
      last = now
      setGrill((g) => g.map((p) => (p ? { ...p, s: p.s.map((v, i) => (i === p.down ? v + (dt / COOK_SEC) / FOODS[p.f].cook : v)) } : p)))
    }, 100)
    return () => (clearInterval(iv), setSizzle(0))
  }, [])
  useEffect(() => {
    setSizzle(grill.filter(Boolean).length)
  }, [grill.filter(Boolean).length])
  const add = () => {
    const i = grill.findIndex((p) => !p)
    if (i < 0) return setMsg('불판이 꽉 찼어요! 다 익은 고기부터 접시에 옮겨요 🍽️')
    sfx.flip()
    setGrill((g) => g.map((p, k) => (k === i ? { f: pick, down: 0, s: [0, 0], key: Date.now() } : p)))
  }
  const flip = (i) => {
    const p = grillRef.current[i]
    if (!p) return
    sfx.flip()
    setGrill((g) => g.map((q, k) => (k === i ? { ...q, down: 1 - q.down, flipT: Date.now() } : q)))
  }
  const take = (i, e) => {
    e.stopPropagation()
    const p = grillRef.current[i]
    if (!p) return
    const d = p.s.map(doneness)
    let r
    if (d.every((x) => x.c === 2)) r = { e: FOODS[p.f].e, ok: 'perfect', t: `👨‍🍳 ${FOODS[p.f].n} 완벽하게 구웠어요! 겉바속촉~` }
    else if (d.some((x) => x.c === 3)) r = { e: FOODS[p.f].e, ok: 'burnt', t: `🔥 앗, ${FOODS[p.f].n}이(가) 조금 탔어요… 그래도 맛있어요` }
    else r = { e: FOODS[p.f].e, ok: 'raw', t: `😅 ${FOODS[p.f].n} 한쪽이 덜 익었어요. 다음엔 조금 더!` }
    if (r.ok === 'perfect') sfx.win()
    else sfx.click()
    setMsg(r.t)
    setPlate((pl) => [...pl, r].slice(-24))
    setGrill((g) => g.map((q, k) => (k === i ? null : q)))
  }
  const perfect = plate.filter((p) => p.ok === 'perfect').length
  return (
    <Sheet onClose={onClose} wide className="bbq-sheet">
      <h2>🍖 루프탑 BBQ 파티 — 지글지글</h2>
      <p className="sub">재료를 골라 올리고 · 고기를 클릭하면 뒤집기 · 양면이 <b>완벽</b>일 때 [접시로]! 너무 오래 두면 타요 🔥</p>
      <div className="bbq-pick">
        {FOODS.map((f, i) => (
          <button key={f.n} className={pick === i ? 'on' : ''} onClick={() => setPick(i)}>
            {f.e} {f.n}
          </button>
        ))}
        <button className="go small" onClick={add}>
          ➕ 불판에 올리기
        </button>
      </div>
      <div className="bbq-grill">
        <div className="coals" />
        {grill.map((p, i) => {
          if (!p)
            return (
              <div key={i} className="bbq-slot empty" onClick={add}>
                +
              </div>
            )
          const f = FOODS[p.f]
          const v = p.s[p.down]
          const top = p.s[1 - p.down]
          const d = [doneness(p.s[0]), doneness(p.s[1])]
          return (
            <div key={p.key} className={'bbq-slot' + (v > 0.3 ? ' hot' : '') + (v >= 1.8 ? ' burnt' : '')} onClick={() => flip(i)}>
              <div className={'meat' + (p.flipT && Date.now() - p.flipT < 400 ? ' flip' : '')} style={{ background: shade(f.raw, top) }} key={p.flipT || 0}>
                <span>{f.e}</span>
                <i className="grill-marks" style={{ opacity: Math.min(1, top / 1.0) }} />
              </div>
              <div className="sides">
                {d.map((x, k) => (
                  <span key={k} className={'c' + x.c + (k === p.down ? ' down' : '')}>
                    {k === p.down ? '🔥' : '⬆'} {x.l}
                  </span>
                ))}
              </div>
              <button className="take" onClick={(e) => take(i, e)}>
                🍽️ 접시로
              </button>
              {v > 0.3 && <div className="sizzle">지글</div>}
            </div>
          )
        })}
      </div>
      <div className="bbq-msg">{msg}</div>
      <div className="bbq-plate">
        <span className="dim">내 접시</span>
        {plate.length === 0 && <span className="dim">아직 비어 있어요</span>}
        {plate.map((p, i) => (
          <span key={i} className={'pl ' + p.ok} title={p.ok}>
            {p.e}
          </span>
        ))}
        <b className="cnt">👨‍🍳 완벽 {perfect}개</b>
      </div>
    </Sheet>
  )
}

/* ═════════════════════ ✈️ 소원 종이비행기 ═════════════════════ */
export function PlaneWriteModal({ onClose }) {
  const planes = useStore((s) => s.planes)
  const [text, setText] = useState('')
  const [c, setC] = useState(0)
  const [busy, setBusy] = useState(false)
  const send = async (e) => {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    setBusy(true)
    try {
      const id = await launchPlane(t, c)
      markLaunched(id)
      sfx.whooshSoft()
      sysMsg('✈️ 소원 종이비행기를 날렸어요! 옥상 하늘을 천천히 빙글빙글 돌아요.')
      onClose()
    } catch (err) {
      console.warn(err)
      sysMsg('⚠️ 날리지 못했어요. (Firebase 보안 규칙을 확인해 주세요)')
      setBusy(false)
    }
  }
  return (
    <Sheet onClose={onClose} className="plane-sheet">
      <h2>✈️ 소원 종이비행기 날리기</h2>
      <p className="sub">도면 이면지에 짧은 소원이나 다짐을 적어 날려 보세요. 하늘을 도는 비행기를 누구나 클릭해서 읽을 수 있어요. (최근 14일 · 최대 14대)</p>
      <form onSubmit={send}>
        <div className="plane-paper" style={{ background: PLANE_COLORS[c] }}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={40} placeholder="예) 이번 공모전 꼭 당선되게 해 주세요 🙏" autoFocus rows={3} />
          <span className="cnt">{text.length}/40</span>
        </div>
        <div className="plane-colors">
          {PLANE_COLORS.map((col, i) => (
            <button type="button" key={col} className={c === i ? 'on' : ''} style={{ background: col }} onClick={() => setC(i)} aria-label="종이 색" />
          ))}
          <span className="dim">지금 {planes.length}대가 날고 있어요</span>
        </div>
        <div className="sheet-foot">
          <button type="button" className="ghost" onClick={onClose}>
            닫기
          </button>
          <button className="go small" disabled={busy || !text.trim()}>
            {busy ? '접는 중…' : '✈️ 접어서 날리기'}
          </button>
        </div>
      </form>
    </Sheet>
  )
}
export function PlaneReadModal({ onClose }) {
  const planes = useStore((s) => s.planes)
  const id = useStore((s) => s.planeRead)
  const idx = planes.findIndex((p) => p.id === id)
  const p = planes[idx]
  const close = () => (useStore.getState().set({ planeRead: null }), onClose())
  const go = (d) => {
    if (!planes.length) return
    const n = planes[(idx + d + planes.length) % planes.length]
    useStore.getState().set({ planeRead: n.id })
  }
  return (
    <Sheet onClose={close} className="plane-sheet read">
      {p ? (
        <>
          <div className="plane-unfold" style={{ background: PLANE_COLORS[p.c] }} key={p.id}>
            <div className="pl-text">“{p.text}”</div>
            <div className="pl-by">
              — {p.by || '익명'} · {ago(p.at)}
            </div>
          </div>
          <div className="sheet-foot">
            <span className="dim">
              ✈️ {idx + 1} / {planes.length}
            </span>
            <button className="ghost small" onClick={() => go(-1)}>
              ◀ 이전
            </button>
            <button className="ghost small" onClick={() => go(1)}>
              다음 ▶
            </button>
            <button className="go small" onClick={() => (sfx.whooshSoft(), close())}>
              다시 날려 보내기
            </button>
          </div>
        </>
      ) : (
        <p className="sub">이 종이비행기는 이미 멀리 날아갔어요 🌤️</p>
      )}
    </Sheet>
  )
}
