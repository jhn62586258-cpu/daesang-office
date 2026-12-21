// ⚾ 홈런 더비 — 타이밍 맞춰 Space/클릭으로 스윙
//   10아웃까지 홈런을 몇 개 칠 수 있을까? (홈런이 아닌 타구 · 헛스윙 · 스트라이크는 아웃)
//   판정: 공이 홈플레이트에 닿는 순간과의 차이  ±28ms 완벽 → 대형 홈런 · ±55ms 홈런/장타 · ±95ms 안타 · ±140ms 파울
//   일찍 치면 당겨친 타구(좌측), 늦으면 밀어친 타구(우측) · 볼(15%)은 참으면 아웃이 아니에요
//   구종: 직구 · 커브(뚝 떨어짐) · 체인지업(느림) — 투구 폼으로 미리 알 수 없어요
//   기록(derby) = 홈런 수 × 1000 + 최장 비거리(m)
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { submitScore, asfx, tone, noise, fmtScore } from './arcade'
import { BoardTop3, Confetti } from './ArcadeUI'

const CW = 640
const CH = 420
const OUTS = 10
const FENCE = 115 // 이 비거리 이상이면 홈런 (m)
const PITCHES = [
  { k: 'fast', l: '직구', t: 0.56, w: 5, drop: 0 },
  { k: 'curve', l: '커브', t: 0.72, w: 3, drop: 1 },
  { k: 'change', l: '체인지업', t: 0.86, w: 2, drop: 0.3 },
]
const pick = () => {
  let x = Math.random() * PITCHES.reduce((a, p) => a + p.w, 0)
  for (const p of PITCHES) if ((x -= p.w) <= 0) return p
  return PITCHES[0]
}

export default function DerbyGame() {
  const [phase, setPhase] = useState('ready') // ready | play | done
  const [res, setRes] = useState(null)
  const [hud, setHud] = useState({ hr: 0, outs: 0, longest: 0, last: '' })
  const me = useStore((s) => s.me)
  const best = useStore((s) => (s.arcadeBest.derby || []).find((e) => me && e.who === me.name))
  const cv = useRef(null)
  const G = useRef(null)
  if (typeof window !== 'undefined' && window.__arcadeTest) window.__derbyG = G // 자동 테스트용 (평소엔 꺼져 있음)

  const start = () => {
    cancelAnimationFrame(G.current?.raf)
    G.current = { hr: 0, outs: 0, longest: 0, pitches: 0, state: 'wind', t0: performance.now() + 700, pitch: null, swing: null, hit: null, raf: 0, log: [] }
    setHud({ hr: 0, outs: 0, longest: 0, last: '' })
    setRes(null)
    setPhase('play')
    G.current.raf = requestAnimationFrame(loop)
  }
  useEffect(() => () => G.current && cancelAnimationFrame(G.current.raf), [])

  const nextPitch = (g, now) => {
    g.state = 'wind'
    g.t0 = now + 900 + Math.random() * 500
    g.pitch = null
    g.swing = null
    g.hit = null
  }
  const loop = (now) => {
    const g = G.current
    if (!g) return
    if (g.state === 'wind' && now >= g.t0) {
      const p = pick()
      g.pitch = { ...p, ball: Math.random() < 0.15, side: (Math.random() - 0.5) * 0.6, release: now, arrive: now + p.t * 1000 }
      g.state = 'pitch'
      tone(300, 0.06, 'triangle', 0.06)
    }
    if (g.state === 'pitch') {
      const pc = g.pitch
      // 그냥 지나감 (스윙 안 함)
      if (!g.swing && now > pc.arrive + 160) {
        if (pc.ball) judge(g, { kind: 'ball', text: '볼 — 잘 참았어요 👀', out: false })
        else judge(g, { kind: 'strike', text: '스트라이크! 루킹 삼진 (아웃)', out: true })
      }
    }
    if (g.state === 'result' && now > g.resultUntil) {
      if (g.outs >= OUTS) return finish(g)
      nextPitch(g, now)
    }
    draw(g, now)
    g.raf = requestAnimationFrame(loop)
  }

  const swing = () => {
    const g = G.current
    if (!g || g.swing || (g.state !== 'pitch' && g.state !== 'wind')) return
    const now = performance.now()
    g.swing = { at: now }
    noise(0.12, 2500, 0.15, 0, 'highpass')
    if (g.state === 'wind') return judge(g, { kind: 'whiff', text: '헛스윙! 너무 빨라요 (아웃)', out: true })
    const pc = g.pitch
    const err = now - pc.arrive // ms (음수 = 빠름)
    const a = Math.abs(err)
    const dirDeg = Math.max(-42, Math.min(42, err * 0.45)) // 빠르면 좌측(당겨침), 늦으면 우측
    if (a > 140) return judge(g, { kind: 'whiff', text: err < 0 ? '헛스윙! 너무 빨라요 (아웃)' : '헛스윙! 늦었어요 (아웃)', out: true })
    if (pc.ball && a > 28) return judge(g, { kind: 'foul', text: '볼을 건드려 파울 (아웃)', out: true, hit: { dist: 40 + Math.random() * 30, dir: dirDeg > 0 ? 55 : -55, h: 0.4 } })
    let dist
    if (a <= 28) dist = 128 + Math.random() * 30 - pc.drop * 4
    else if (a <= 55) dist = 104 + Math.random() * 26 - pc.drop * 6
    else if (a <= 95) dist = 55 + Math.random() * 45
    else return judge(g, { kind: 'foul', text: '파울 (아웃)', out: true, hit: { dist: 30 + Math.random() * 40, dir: err < 0 ? -60 : 60, h: 0.5 } })
    dist = Math.round(dist)
    const hr = dist >= FENCE && Math.abs(dirDeg) <= 45
    if (hr) {
      g.hr++
      g.longest = Math.max(g.longest, dist)
      noise(0.25, 1400, 0.5)
      tone(880, 0.3, 'square', 0.08, 0.05)
      ;[523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, 0.2 + i * 0.1))
      return judge(g, { kind: 'hr', text: dist >= 140 ? `💥 장외 홈런!! ${dist}m` : `⚾ 홈런! ${dist}m`, out: false, hit: { dist, dir: dirDeg, h: 1 } })
    }
    noise(0.15, 900, 0.35)
    return judge(g, { kind: 'hit', text: dist >= 90 ? `펜스 앞 플라이… ${dist}m (아웃)` : `안타성 타구 ${dist}m — 홈런 아님 (아웃)`, out: true, hit: { dist, dir: dirDeg, h: dist / 120 } })
  }
  const judge = (g, r) => {
    g.state = 'result'
    g.hit = r.hit ? { ...r.hit, at: performance.now() } : null
    g.result = r
    g.resultUntil = performance.now() + (r.hit ? 1900 : 1100)
    if (r.out) g.outs++
    g.pitches++
    if (r.out && !r.hit) asfx.miss()
    setHud({ hr: g.hr, outs: g.outs, longest: g.longest, last: r.text })
  }
  const finish = async (g) => {
    cancelAnimationFrame(g.raf)
    const score = g.hr * 1000 + Math.min(999, g.longest)
    const r0 = { hr: g.hr, longest: g.longest, score, pitches: g.pitches }
    setPhase('done')
    setRes(r0)
    asfx.end()
    try {
      const r = await submitScore('derby', score, `${g.hr}홈런 · 최장 ${g.longest}m · ${g.pitches}구`)
      if (r.isBest) asfx.fanfare()
      setRes({ ...r0, ...r })
    } catch (e) {
      console.warn('[derby] 기록 저장 실패', e)
    }
  }

  /* ───────── 그리기 ───────── */
  const draw = (g, now) => {
    const cx = cv.current && cv.current.getContext('2d')
    if (!cx) return
    if (g.hit && g.state === 'result') return drawField(cx, g, now)
    // 타석 시점: 위쪽이 투수, 아래가 홈플레이트
    const sky = cx.createLinearGradient(0, 0, 0, 150)
    sky.addColorStop(0, '#1b2a4a')
    sky.addColorStop(1, '#3b5b8c')
    cx.fillStyle = sky
    cx.fillRect(0, 0, CW, 150)
    // 조명탑 빛
    cx.fillStyle = 'rgba(255,255,210,0.18)'
    ;[60, CW - 60].forEach((x) => (cx.beginPath(), cx.arc(x, 30, 26, 0, Math.PI * 2), cx.fill()))
    // 관중석
    cx.fillStyle = '#2c3e50'
    cx.fillRect(0, 100, CW, 50)
    for (let i = 0; i < 90; i++) {
      cx.fillStyle = ['#ff8787', '#ffd43b', '#74c0fc', '#f8f9fa'][i % 4]
      cx.fillRect((i * 71) % CW, 108 + ((i * 13) % 34), 4, 4)
    }
    // 잔디 + 흙
    cx.fillStyle = '#3f9b4a'
    cx.fillRect(0, 150, CW, CH - 150)
    cx.fillStyle = '#c98e57'
    cx.beginPath()
    cx.moveTo(CW / 2 - 40, 175)
    cx.lineTo(CW / 2 + 40, 175)
    cx.lineTo(CW / 2 + 230, CH)
    cx.lineTo(CW / 2 - 230, CH)
    cx.fill()
    // 마운드 + 투수
    cx.fillStyle = '#b47a48'
    cx.beginPath()
    cx.ellipse(CW / 2, 182, 34, 9, 0, 0, Math.PI * 2)
    cx.fill()
    const windK = g.state === 'wind' ? Math.max(0, 1 - (g.t0 - now) / 500) : g.state === 'pitch' ? 1 : 0
    drawPitcher(cx, CW / 2, 176, windK)
    // 홈플레이트 · 스트라이크 존
    cx.fillStyle = '#fff'
    cx.beginPath()
    cx.moveTo(CW / 2 - 26, 370)
    cx.lineTo(CW / 2 + 26, 370)
    cx.lineTo(CW / 2 + 26, 380)
    cx.lineTo(CW / 2, 392)
    cx.lineTo(CW / 2 - 26, 380)
    cx.fill()
    cx.strokeStyle = 'rgba(255,255,255,0.35)'
    cx.setLineDash([6, 6])
    cx.strokeRect(CW / 2 - 52, 268, 104, 92)
    cx.setLineDash([])
    // 공
    if (g.state === 'pitch' || (g.state === 'result' && !g.hit && g.pitch)) {
      const pc = g.pitch
      const k = Math.min(1.25, (now - pc.release) / (pc.arrive - pc.release))
      const z = k * k // 원근: 가까울수록 빠르게 커짐
      const x = CW / 2 + pc.side * 160 * z + (pc.ball ? 90 * z * Math.sign(pc.side || 1) : 0)
      const y = 168 + (316 - 168) * k + pc.drop * 40 * k * k * k
      const r = 3 + 13 * z
      cx.fillStyle = 'rgba(0,0,0,0.25)'
      cx.beginPath()
      cx.ellipse(x, 168 + (390 - 168) * k, r, r * 0.3, 0, 0, Math.PI * 2)
      cx.fill()
      cx.fillStyle = '#fff'
      cx.beginPath()
      cx.arc(x, y, r, 0, Math.PI * 2)
      cx.fill()
      cx.strokeStyle = '#e03131'
      cx.lineWidth = Math.max(1, r * 0.12)
      cx.beginPath()
      cx.arc(x - r * 0.35, y, r * 0.7, -0.9, 0.9)
      cx.stroke()
    }
    // 타자 (방망이)
    const sw = g.swing ? Math.min(1, (now - g.swing.at) / 150) : 0
    drawBatter(cx, CW / 2 - 110, 356, sw)
    // 구종 표시 (공이 날아오는 중일 때만 · 짧게)
    if (g.state === 'pitch' && now - g.pitch.release < 260) {
      cx.font = '800 14px sans-serif'
      cx.textAlign = 'center'
      cx.fillStyle = 'rgba(255,255,255,0.85)'
      cx.fillText(g.pitch.l, CW / 2, 150)
    }
    if (g.state === 'result' && !g.hit) banner(cx, g.result.text, g.result.out ? '#ff8787' : '#69db7c')
    if (g.state === 'wind' && g.pitches === 0) banner(cx, '공이 홈플레이트에 닿는 순간 Space / 클릭!', '#ffd43b')
  }
  const drawField = (cx, g, now) => {
    // 위에서 본 야구장 + 타구 궤적
    cx.fillStyle = '#2f7d3a'
    cx.fillRect(0, 0, CW, CH)
    const hx = CW / 2
    const hy = CH - 30
    const S = 2.2 // m → px
    cx.fillStyle = '#3f9b4a'
    cx.beginPath()
    cx.moveTo(hx, hy)
    cx.arc(hx, hy, FENCE * S, -Math.PI / 2 - Math.PI / 4, -Math.PI / 2 + Math.PI / 4)
    cx.closePath()
    cx.fill()
    cx.strokeStyle = '#ffd43b'
    cx.lineWidth = 4
    cx.beginPath()
    cx.arc(hx, hy, FENCE * S, -Math.PI / 2 - Math.PI / 4, -Math.PI / 2 + Math.PI / 4)
    cx.stroke()
    cx.fillStyle = '#c98e57'
    cx.beginPath()
    cx.moveTo(hx, hy)
    cx.lineTo(hx + 60, hy - 60)
    cx.lineTo(hx, hy - 120)
    cx.lineTo(hx - 60, hy - 60)
    cx.fill()
    const h = g.hit
    const k = Math.min(1, (now - h.at) / 1200)
    const a = ((h.dir - 90) * Math.PI) / 180
    const d = h.dist * S * k
    const x = hx + Math.cos(a) * d
    const y = hy + Math.sin(a) * d
    const lift = Math.sin(k * Math.PI) * 60 * h.h
    cx.strokeStyle = 'rgba(255,255,255,0.5)'
    cx.lineWidth = 2
    cx.setLineDash([4, 5])
    cx.beginPath()
    cx.moveTo(hx, hy)
    cx.lineTo(x, y)
    cx.stroke()
    cx.setLineDash([])
    cx.fillStyle = 'rgba(0,0,0,0.3)'
    cx.beginPath()
    cx.arc(x, y, 5, 0, Math.PI * 2)
    cx.fill()
    cx.fillStyle = '#fff'
    cx.beginPath()
    cx.arc(x, y - lift, 6 + lift * 0.06, 0, Math.PI * 2)
    cx.fill()
    if (k >= 1) {
      cx.font = '900 16px sans-serif'
      cx.textAlign = 'center'
      cx.fillStyle = '#fff'
      cx.fillText(`${h.dist}m`, x, y - 14)
    }
    banner(cx, g.result.text, g.result.kind === 'hr' ? '#ffd43b' : '#ff8787')
  }
  const banner = (cx, text, color) => {
    cx.fillStyle = 'rgba(0,0,0,0.55)'
    cx.fillRect(0, 22, CW, 46)
    cx.font = '900 22px sans-serif'
    cx.textAlign = 'center'
    cx.fillStyle = color
    cx.fillText(text, CW / 2, 53)
  }
  const drawPitcher = (cx, x, y, k) => {
    cx.save()
    cx.translate(x, y)
    cx.fillStyle = '#f1f3f5'
    cx.fillRect(-7, -26, 14, 20)
    cx.fillStyle = '#ffe0bd'
    cx.beginPath()
    cx.arc(0, -32, 7, 0, Math.PI * 2)
    cx.fill()
    cx.fillStyle = '#1c7ed6'
    cx.fillRect(-8, -40, 16, 5)
    cx.strokeStyle = '#ffe0bd'
    cx.lineWidth = 4
    cx.beginPath()
    cx.moveTo(6, -22)
    const a = -2.4 + k * 3
    cx.lineTo(6 + Math.cos(a) * 16, -22 + Math.sin(a) * 16)
    cx.stroke()
    cx.restore()
  }
  const drawBatter = (cx, x, y, sw) => {
    cx.save()
    cx.translate(x, y)
    cx.fillStyle = 'rgba(0,0,0,0.2)'
    cx.beginPath()
    cx.ellipse(0, 40, 40, 9, 0, 0, Math.PI * 2)
    cx.fill()
    cx.fillStyle = (me && me.shirt) || '#4dabf7'
    cx.fillRect(-18, -40, 36, 50)
    cx.fillStyle = '#2f3e55'
    cx.fillRect(-16, 10, 13, 30)
    cx.fillRect(3, 10, 13, 30)
    cx.fillStyle = '#ffe0bd'
    cx.beginPath()
    cx.arc(0, -56, 16, 0, Math.PI * 2)
    cx.fill()
    cx.fillStyle = '#e03131'
    cx.beginPath()
    cx.arc(0, -60, 17, Math.PI, Math.PI * 2)
    cx.fill()
    // 방망이 (스윙하면 돌아감)
    const a = -2.3 + sw * 3.3
    cx.strokeStyle = '#c98e57'
    cx.lineWidth = 9
    cx.lineCap = 'round'
    cx.beginPath()
    cx.moveTo(14, -28)
    cx.lineTo(14 + Math.cos(a) * 92, -28 + Math.sin(a) * 92)
    cx.stroke()
    cx.restore()
  }

  /* ───────── 입력 ───────── */
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const startRef = useRef(start)
  startRef.current = start
  const swingRef = useRef(swing)
  swingRef.current = swing
  useEffect(() => {
    const down = (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return
      if (e.code !== 'Space' && e.code !== 'Enter') return
      e.preventDefault()
      e.stopPropagation()
      if (e.repeat) return
      if (phaseRef.current === 'play') swingRef.current()
      else startRef.current()
    }
    window.addEventListener('keydown', down, true)
    return () => window.removeEventListener('keydown', down, true)
  }, [])

  return (
    <div className="dg">
      <div className="dg-hud">
        <div>
          <span>홈런</span>
          <b>{hud.hr}</b>
        </div>
        <div>
          <span>아웃</span>
          <b className="outs">
            {Array.from({ length: OUTS }, (_, i) => (
              <i key={i} className={i < hud.outs ? 'on' : ''} />
            ))}
          </b>
        </div>
        <div>
          <span>최장 비거리</span>
          <b>{hud.longest ? `${hud.longest}m` : '-'}</b>
        </div>
      </div>
      <div className="vg-stage" onPointerDown={(e) => phase === 'play' && (e.preventDefault(), swing())}>
        <canvas ref={cv} width={CW} height={CH} className="vg-cv" />
        {phase === 'ready' && (
          <div className="vg-over">
            <b>⚾ 10아웃 동안 홈런을 최대한 많이!</b>
            <span>공이 홈플레이트에 닿는 순간 Space / 클릭 · 볼은 참으면 아웃 아님 · 펜스 {FENCE}m</span>
            <button className="go" onClick={start}>
              ▶ 플레이 볼! (Space)
            </button>
          </div>
        )}
        {phase === 'done' && res && (
          <div className="vg-over">
            <div className="big">⚾ {res.hr}홈런</div>
            <b>
              최장 {res.longest}m · {res.pitches}구
            </b>
            <span>{res.isBest ? (res.first ? '🥇 새로운 1위! 채팅방에 자랑했어요' : res.rank <= 3 ? `🎉 개인 신기록 · ${res.rank}위!` : '🎉 개인 신기록!') : best ? `내 최고 ${fmtScore('derby', best.score)}` : ''}</span>
            {res.isBest && <Confetti k={res.score} />}
            <button className="go" onClick={start}>
              🔁 다시 하기 (Space)
            </button>
          </div>
        )}
      </div>
      <div className="ag-foot">
        <BoardTop3 board="derby" />
        <p className="dim vg-help">{phase === 'play' ? hud.last || '집중…' : '직구 · 커브 · 체인지업이 섞여 와요 — 너무 빠르면 당겨치고, 늦으면 밀어쳐요'}</p>
      </div>
    </div>
  )
}
