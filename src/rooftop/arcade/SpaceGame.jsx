// 🚀 스페이스 편대전 — 고전 오락실 스타일 종스크롤 슈팅 (그림은 모두 직접 그린 오리지널 도트)
//   ← → (A D) 이동 · Space 발사 (꾹 누르면 연사) · 화면에 내 미사일은 최대 3발
//   외계인 편대가 날아와 자리를 잡고, 가끔 곡선을 그리며 급강하 공격 → 급강하 중인 적은 점수 2배
//   🟣 대장(2발 맞아야 격추) 150 · 🔴 나비 80 · 🟡 벌 50 · 스테이지를 깰수록 빨라져요 · 목숨 3개
//   기록(space) = 최고 점수
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { submitScore, asfx, tone, noise, fmtScore } from './arcade'
import { BoardTop3, Confetti } from './ArcadeUI'

const CW = 420
const CH = 560
const PY = CH - 46
// 도트 그림 (1 = 몸, 2 = 포인트, 3 = 눈)
const SPR = {
  ship: ['....1....', '....1....', '...121...', '..11211..', '.1111111.', '11.111.11', '1...1...1'],
  boss: ['..2...2..', '...222...', '.1111111.', '113111311', '111111111', '.1.1.1.1.', '1.......1'],
  fly: ['2.......2', '.2.111.2.', '..13131..', '.1111111.', '2.11111.2', '..1...1..'],
  bee: ['...111...', '..13131..', '.1111111.', '1.2.2.2.1', '..1...1..'],
}
const KIND = {
  boss: { spr: 'boss', c: '#b197fc', c2: '#ffd43b', hp: 2, pts: 150 },
  fly: { spr: 'fly', c: '#ff6b6b', c2: '#4dabf7', hp: 1, pts: 80 },
  bee: { spr: 'bee', c: '#ffd43b', c2: '#4dabf7', hp: 1, pts: 50 },
}
const drawSpr = (cx, name, x, y, s, c, c2, flash) => {
  const rows = SPR[name]
  const w = rows[0].length
  rows.forEach((r, j) =>
    [...r].forEach((ch, i) => {
      if (ch === '.') return
      cx.fillStyle = flash ? '#fff' : ch === '1' ? c : ch === '2' ? c2 : '#111'
      cx.fillRect(Math.round(x + (i - w / 2) * s), Math.round(y + (j - rows.length / 2) * s), s, s)
    })
  )
}

export default function SpaceGame() {
  const [phase, setPhase] = useState('ready')
  const [res, setRes] = useState(null)
  const me = useStore((s) => s.me)
  const best = useStore((s) => (s.arcadeBest.space || []).find((e) => me && e.who === me.name))
  const cv = useRef(null)
  const G = useRef(null)
  if (typeof window !== 'undefined' && window.__arcadeTest) window.__spaceG = G // 자동 테스트용 (평소엔 꺼져 있음)
  const keys = useRef(new Set())
  const stars = useRef(Array.from({ length: 70 }, () => ({ x: Math.random() * CW, y: Math.random() * CH, s: 0.3 + Math.random() * 1.4 })))

  const makeStage = (g) => {
    g.enemies = []
    const rows = [
      ['boss', 4],
      ['fly', 8],
      ['fly', 8],
      ['bee', 10],
      ['bee', 10],
    ]
    let n = 0
    rows.forEach(([k, cnt], r) => {
      for (let i = 0; i < cnt; i++) {
        const sx = (i - (cnt - 1) / 2) * 34
        const sy = 70 + r * 32
        const from = n % 2 ? 1 : -1
        g.enemies.push({ k, hp: KIND[k].hp, sx, sy, x: from > 0 ? CW + 40 : -40, y: -30 - (n % 5) * 20, st: 'enter', t: -(n * 0.06), from, flash: 0 })
        n++
      }
    })
    g.diveT = 2.5
    g.stageMsg = 2
  }
  const start = () => {
    cancelAnimationFrame(G.current?.raf)
    const g = { x: CW / 2, lives: 3, score: 0, stage: 1, shots: [], ebul: [], boom: [], inv: 2, dead: 0, fireCd: 0, sway: 0, raf: 0, last: 0, hits: 0, fired: 0 }
    makeStage(g)
    G.current = g
    setRes(null)
    setPhase('play')
    asfx.go()
    g.raf = requestAnimationFrame(loop)
  }
  useEffect(() => () => G.current && cancelAnimationFrame(G.current.raf), [])

  const formPos = (g, e) => ({ x: CW / 2 + e.sx * (1 + Math.sin(g.sway * 0.8) * 0.06) + Math.sin(g.sway) * 26, y: e.sy + Math.sin(g.sway * 1.3) * 3 })
  const loop = (t) => {
    const g = G.current
    if (!g) return
    const dt = Math.min(0.033, g.last ? (t - g.last) / 1000 : 0.016)
    g.last = t
    step(g, dt)
    draw(g)
    if (g.over) return finish(g)
    g.raf = requestAnimationFrame(loop)
  }
  const step = (g, dt) => {
    const spd = 1 + (g.stage - 1) * 0.12
    g.sway += dt
    g.inv = Math.max(0, g.inv - dt)
    g.stageMsg = Math.max(0, g.stageMsg - dt)
    stars.current.forEach((s) => ((s.y += s.s * 60 * dt), s.y > CH && ((s.y = 0), (s.x = Math.random() * CW))))
    // 내 비행기
    if (g.dead > 0) {
      g.dead -= dt
      if (g.dead <= 0) {
        if (g.lives <= 0) return (g.over = true)
        g.x = CW / 2
        g.inv = 2
      }
    } else {
      const k = keys.current
      const dir = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0)
      g.x = Math.max(18, Math.min(CW - 18, g.x + dir * 250 * dt))
      g.fireCd -= dt
      if (k.has('Space') && g.fireCd <= 0 && g.shots.length < 3) {
        g.shots.push({ x: g.x, y: PY - 16 })
        g.fireCd = 0.2
        g.fired++
        tone(1200, 0.05, 'square', 0.035, 0, -500)
      }
    }
    g.shots.forEach((s) => (s.y -= 520 * dt))
    g.shots = g.shots.filter((s) => s.y > -10)
    // 적
    g.diveT -= dt * spd
    const inForm = g.enemies.filter((e) => e.st === 'form')
    if (g.diveT <= 0 && inForm.length && g.dead <= 0) {
      g.diveT = Math.max(0.7, 2.6 - g.stage * 0.25) * (0.6 + Math.random() * 0.8)
      const n = Math.min(inForm.length, g.stage >= 3 && Math.random() < 0.4 ? 2 : 1)
      for (let i = 0; i < n; i++) {
        const e = inForm[Math.floor(Math.random() * inForm.length)]
        if (e.st !== 'form') continue
        const p = formPos(g, e)
        Object.assign(e, { st: 'dive', t: 0, x: p.x, y: p.y, dx0: p.x, dy0: p.y, side: Math.random() < 0.5 ? -1 : 1, tx: g.x, shot: 0 })
        tone(440, 0.25, 'sawtooth', 0.04, 0, -300)
      }
    }
    for (const e of g.enemies) {
      e.flash = Math.max(0, e.flash - dt)
      e.t += dt * spd
      if (e.st === 'enter') {
        if (e.t < 0) continue
        const p = formPos(g, e)
        const k = Math.min(1, e.t / 1.4)
        // 곡선으로 날아와 자리 잡기
        const cx0 = e.from > 0 ? CW + 40 : -40
        const mx = CW / 2 + e.from * -120
        const my = 300
        const ax = (1 - k) * (1 - k) * cx0 + 2 * (1 - k) * k * mx + k * k * p.x
        const ay = (1 - k) * (1 - k) * -30 + 2 * (1 - k) * k * my + k * k * p.y
        e.x = ax
        e.y = ay
        if (k >= 1) e.st = 'form'
      } else if (e.st === 'form') {
        const p = formPos(g, e)
        e.x = p.x
        e.y = p.y
      } else if (e.st === 'dive') {
        // 옆으로 크게 돌았다가 내 쪽으로 급강하
        const t = e.t
        e.x = e.dx0 + e.side * Math.sin(Math.min(t, 1.2) * 2.6) * 70 + (e.tx - e.dx0) * Math.max(0, Math.min(1, (t - 0.6) / 1.4))
        e.y = e.dy0 - Math.sin(Math.min(t, 0.6) * 5.2) * 30 + Math.max(0, t - 0.3) * 230
        if (e.shot < (g.stage >= 2 ? 2 : 1) && t > 0.7 + e.shot * 0.5 && e.y < PY - 100) {
          e.shot++
          const ang = Math.atan2(PY - e.y, g.x - e.x)
          g.ebul.push({ x: e.x, y: e.y, vx: Math.cos(ang) * 170, vy: Math.max(140, Math.sin(ang) * 220) })
        }
        if (e.y > CH + 30) Object.assign(e, { st: 'enter', t: 0.4, from: Math.random() < 0.5 ? -1 : 1 })
      }
    }
    // 충돌: 내 미사일 → 적
    for (const s of g.shots) {
      for (const e of g.enemies) {
        if (e.hp <= 0 || e.st === 'enter' && e.t < 0) continue
        if (Math.abs(s.x - e.x) < 14 && Math.abs(s.y - e.y) < 12) {
          s.y = -99
          e.hp--
          g.hits++
          if (e.hp > 0) {
            e.flash = 0.15
            e.c = '#74c0fc'
            tone(700, 0.06, 'square', 0.05)
          } else {
            const pts = KIND[e.k].pts * (e.st === 'dive' ? 2 : 1)
            g.score += pts
            g.boom.push({ x: e.x, y: e.y, t: 0.45, pts: e.st === 'dive' ? pts : 0 })
            noise(0.18, 1600, 0.2)
          }
          break
        }
      }
    }
    g.enemies = g.enemies.filter((e) => e.hp > 0)
    // 적 총알 · 몸통 → 나
    g.ebul.forEach((b) => ((b.x += b.vx * dt), (b.y += b.vy * dt)))
    g.ebul = g.ebul.filter((b) => b.y < CH + 10 && b.x > -10 && b.x < CW + 10)
    if (g.dead <= 0 && g.inv <= 0) {
      const hitB = g.ebul.find((b) => Math.abs(b.x - g.x) < 11 && Math.abs(b.y - PY) < 12)
      const hitE = g.enemies.find((e) => e.st === 'dive' && Math.abs(e.x - g.x) < 18 && Math.abs(e.y - PY) < 16)
      if (hitB || hitE) {
        if (hitE) hitE.hp = 0
        g.lives--
        g.dead = 1.6
        g.boom.push({ x: g.x, y: PY, t: 0.8, big: true })
        noise(0.6, 500, 0.5)
        g.ebul = []
      }
    }
    g.enemies = g.enemies.filter((e) => e.hp > 0)
    g.boom = g.boom.filter((b) => (b.t -= dt) > 0)
    // 스테이지 클리어
    if (!g.enemies.length && !g.over) {
      g.score += 500 * g.stage
      g.stage++
      g.shots = []
      g.ebul = []
      makeStage(g)
      asfx.gold()
    }
  }
  const finish = async (g) => {
    cancelAnimationFrame(g.raf)
    const acc = g.fired ? Math.round((g.hits / g.fired) * 100) : 0
    const r0 = { score: g.score, stage: g.stage, acc }
    setPhase('done')
    setRes(r0)
    asfx.end()
    try {
      const r = await submitScore('space', g.score, `스테이지 ${g.stage} · 명중률 ${acc}%`)
      if (r.isBest) asfx.fanfare()
      setRes({ ...r0, ...r })
    } catch (e) {
      console.warn('[space] 기록 저장 실패', e)
    }
  }

  const draw = (g) => {
    const cx = cv.current && cv.current.getContext('2d')
    if (!cx) return
    cx.fillStyle = '#05050f'
    cx.fillRect(0, 0, CW, CH)
    stars.current.forEach((s) => {
      cx.fillStyle = `rgba(255,255,255,${0.3 + s.s * 0.4})`
      cx.fillRect(s.x, s.y, s.s > 1.2 ? 2 : 1, s.s > 1.2 ? 2 : 1)
    })
    if (!g) return
    for (const e of g.enemies) {
      if (e.st === 'enter' && e.t < 0) continue
      const K = KIND[e.k]
      const hurt = e.k === 'boss' && e.hp === 1
      drawSpr(cx, K.spr, e.x, e.y, 3, hurt ? '#74c0fc' : K.c, K.c2, e.flash > 0)
    }
    cx.fillStyle = '#ffec99'
    g.shots.forEach((s) => cx.fillRect(s.x - 1.5, s.y - 7, 3, 12))
    cx.fillStyle = '#ff6b6b'
    g.ebul.forEach((b) => (cx.beginPath(), cx.arc(b.x, b.y, 3, 0, Math.PI * 2), cx.fill()))
    if (g.dead <= 0 && (g.inv <= 0 || Math.floor(g.inv * 10) % 2 === 0)) drawSpr(cx, 'ship', g.x, PY, 4, '#f8f9fa', '#ff6b6b')
    g.boom.forEach((b) => {
      const k = 1 - b.t / (b.big ? 0.8 : 0.45)
      cx.strokeStyle = `rgba(255,${180 - k * 120},60,${1 - k})`
      cx.lineWidth = 3
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const r1 = k * (b.big ? 30 : 16)
        cx.beginPath()
        cx.moveTo(b.x + Math.cos(a) * r1 * 0.4, b.y + Math.sin(a) * r1 * 0.4)
        cx.lineTo(b.x + Math.cos(a) * r1, b.y + Math.sin(a) * r1)
        cx.stroke()
      }
      if (b.pts) {
        cx.fillStyle = '#ffd43b'
        cx.font = '800 12px monospace'
        cx.textAlign = 'center'
        cx.fillText(String(b.pts), b.x, b.y - 14 - k * 10)
      }
    })
    // HUD
    cx.font = '900 16px "Courier New", monospace'
    cx.textAlign = 'left'
    cx.fillStyle = '#ff6b6b'
    cx.fillText('1UP', 12, 22)
    cx.fillStyle = '#fff'
    cx.fillText(String(g.score).padStart(6, '0'), 52, 22)
    cx.textAlign = 'right'
    cx.fillStyle = '#74c0fc'
    cx.fillText(`STAGE ${g.stage}`, CW - 12, 22)
    for (let i = 0; i < g.lives - (g.dead > 0 ? 0 : 1); i++) drawSpr(cx, 'ship', 18 + i * 26, CH - 14, 2, '#f8f9fa', '#ff6b6b')
    if (g.stageMsg > 0) {
      cx.textAlign = 'center'
      cx.fillStyle = '#ffd43b'
      cx.font = '900 26px "Courier New", monospace'
      cx.fillText(`STAGE ${g.stage}`, CW / 2, CH / 2)
    }
  }

  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const startRef = useRef(start)
  startRef.current = start
  useEffect(() => {
    const GAME = ['ArrowLeft', 'ArrowRight', 'Space', 'KeyA', 'KeyD']
    const down = (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return
      if (!GAME.includes(e.code) && e.code !== 'Enter') return
      e.preventDefault()
      e.stopPropagation()
      if (phaseRef.current !== 'play') {
        if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) startRef.current()
        return
      }
      keys.current.add(e.code)
    }
    const up = (e) => keys.current.delete(e.code)
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    return () => (window.removeEventListener('keydown', down, true), window.removeEventListener('keyup', up, true))
  }, [])
  useEffect(() => {
    if (phase !== 'play') draw(null)
  }, [phase])

  return (
    <div className="sg">
      <div className="vg-stage sg-stage">
        <canvas ref={cv} width={CW} height={CH} className="sg-cv" />
        {phase === 'ready' && (
          <div className="vg-over dark">
            <b>🚀 외계인 편대를 막아라!</b>
            <span>← → 이동 · Space 발사(꾹 누르면 연사)</span>
            <span>급강하하는 적은 점수 2배 · 대장은 2발</span>
            <button className="go" onClick={start}>
              ▶ 시작 (Space)
            </button>
          </div>
        )}
        {phase === 'done' && res && (
          <div className="vg-over dark">
            <div className="big">GAME OVER</div>
            <b>{res.score.toLocaleString('ko-KR')}점</b>
            <span>
              스테이지 {res.stage} · 명중률 {res.acc}%
            </span>
            <span>{res.isBest ? (res.first ? '🥇 새로운 1위! 채팅방에 자랑했어요' : res.rank <= 3 ? `🎉 개인 신기록 · ${res.rank}위!` : '🎉 개인 신기록!') : best ? `내 최고 ${fmtScore('space', best.score)}` : ''}</span>
            {res.isBest && <Confetti k={res.score} />}
            <button className="go" onClick={start}>
              🔁 다시 하기 (Space)
            </button>
          </div>
        )}
      </div>
      <div className="ag-foot">
        <BoardTop3 board="space" />
      </div>
    </div>
  )
}
