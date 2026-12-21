// 🏐 점프 배구 — 네트를 사이에 두고 AI와 1:1 (오리지널 사내 아바타 캐릭터)
//   ← → 이동 · ↑ 또는 Space 점프 · 공중에서 Space = 스매시
//   11점 선취 · 난이도 쉬움/보통/어려움
//   기록(volley): 이기면 난이도 배율 × (1000 + 점수차×100) · 지면 내 점수×10
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { submitScore, asfx, tone, noise, fmtScore } from './arcade'
import { BoardTop3, Confetti } from './ArcadeUI'

const CW = 720
const CH = 400
const GROUND = 360
const NET_X = CW / 2
const NET_TOP = 236
const NET_W = 10
const PR = 30 // 캐릭터 반지름
const BR = 17 // 공 반지름
const G_P = 1700 // 캐릭터 중력
const G_B = 820 // 공 중력 (둥실)
const WIN = 11
const LEVELS = {
  easy: { l: '쉬움', mul: 1, speed: 0.72, react: 0.55, smash: 0.15, err: 46 },
  normal: { l: '보통', mul: 1.5, speed: 0.9, react: 0.8, smash: 0.4, err: 24 },
  hard: { l: '어려움', mul: 2, speed: 1.08, react: 1, smash: 0.75, err: 8 },
}
const OPTS_KEY = 'archi-office-3d-volley-level'

export default function VolleyGame() {
  const [level, setLevel] = useState(() => {
    try {
      return LEVELS[localStorage.getItem(OPTS_KEY)] ? localStorage.getItem(OPTS_KEY) : 'normal'
    } catch {
      return 'normal'
    }
  })
  const [phase, setPhase] = useState('ready') // ready | play | done
  const [res, setRes] = useState(null)
  const me = useStore((s) => s.me)
  const best = useStore((s) => (s.arcadeBest.volley || []).find((e) => me && e.who === me.name))
  const cv = useRef(null)
  const G = useRef(null)
  if (typeof window !== 'undefined' && window.__arcadeTest) window.__volleyG = G // 자동 테스트용 (평소엔 꺼져 있음)
  const keys = useRef(new Set())
  useEffect(() => {
    try {
      localStorage.setItem(OPTS_KEY, level)
    } catch {}
  }, [level])

  const fresh = () => ({
    p: [
      { x: 150, y: GROUND - PR, vx: 0, vy: 0, smashT: 0 },
      { x: CW - 150, y: GROUND - PR, vx: 0, vy: 0, smashT: 0 },
    ],
    b: { x: 150, y: 120, vx: 0, vy: 0, spin: 0 },
    score: [0, 0],
    serve: 0,
    pause: 0.9, // 득점 후 잠깐 멈춤
    msg: '',
    msgT: 0,
    trail: [],
    sparks: [],
    raf: 0,
    last: 0,
    aiTarget: CW - 150,
    aiThink: 0,
  })
  const placeServe = (g, who) => {
    g.serve = who
    g.b = { x: who === 0 ? 150 : CW - 150, y: 110, vx: 0, vy: 0, spin: 0 }
    g.p[0].x = 150
    g.p[1].x = CW - 150
    g.p.forEach((q) => ((q.y = GROUND - PR), (q.vy = 0), (q.vx = 0)))
    g.pause = 0.9
    g.trail = []
  }
  const start = () => {
    cancelAnimationFrame(G.current?.raf)
    G.current = fresh()
    placeServe(G.current, 0)
    setRes(null)
    setPhase('play')
    asfx.go()
    G.current.raf = requestAnimationFrame(loop)
  }
  useEffect(() => () => G.current && cancelAnimationFrame(G.current.raf), [])

  /* ───────── 물리 ───────── */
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
    const L = LEVELS[level]
    g.msgT = Math.max(0, g.msgT - dt)
    g.sparks = g.sparks.filter((s) => (s.t -= dt) > 0)
    // 내 조작
    const me0 = g.p[0]
    const k = keys.current
    let dir = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0)
    me0.vx = dir * 290
    // AI
    const ai = g.p[1]
    g.aiThink -= dt
    if (g.aiThink <= 0) {
      g.aiThink = 0.12 / L.react
      const land = predictLanding(g.b)
      // 내 쪽(오른쪽)으로 떨어지면 공 뒤(오른쪽)로 가서 왼쪽으로 쳐냄
      g.aiTarget = land > NET_X ? land + 14 + (Math.random() - 0.5) * L.err : CW - 160
    }
    const dx = g.aiTarget - ai.x
    ai.vx = Math.abs(dx) < 6 ? 0 : Math.sign(dx) * 290 * L.speed
    const near = Math.abs(g.b.x - ai.x) < 70 && g.b.y < ai.y - 20 && g.b.y > ai.y - 190 && g.b.x > NET_X
    if (near && ai.y >= GROUND - PR - 0.5 && g.b.vy > -100 && Math.random() < L.react * 0.35) ai.vy = -640
    if (ai.y < GROUND - PR - 60 && Math.abs(g.b.x - ai.x) < 60 && g.b.y < ai.y && Math.random() < L.smash * 0.25) ai.smashT = 0.18

    // 캐릭터 이동
    g.p.forEach((q, i) => {
      q.x += q.vx * dt
      q.vy += G_P * dt
      q.y += q.vy * dt
      if (q.y > GROUND - PR) ((q.y = GROUND - PR), (q.vy = 0))
      const minX = i === 0 ? PR : NET_X + NET_W / 2 + PR
      const maxX = i === 0 ? NET_X - NET_W / 2 - PR : CW - PR
      q.x = Math.max(minX, Math.min(maxX, q.x))
      q.smashT = Math.max(0, q.smashT - dt)
    })
    if (g.pause > 0) {
      g.pause -= dt
      return
    }
    // 공
    const b = g.b
    b.vy += G_B * dt
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.spin += b.vx * dt * 0.02
    g.trail.push([b.x, b.y])
    if (g.trail.length > 10) g.trail.shift()
    if (b.x < BR) ((b.x = BR), (b.vx = Math.abs(b.vx) * 0.9))
    if (b.x > CW - BR) ((b.x = CW - BR), (b.vx = -Math.abs(b.vx) * 0.9))
    if (b.y < -300) b.vy = Math.abs(b.vy) * 0.5
    // 네트
    if (b.y + BR > NET_TOP && Math.abs(b.x - NET_X) < NET_W / 2 + BR) {
      if (b.y < NET_TOP + 8 && b.vy > 0) ((b.y = NET_TOP - BR), (b.vy = -Math.abs(b.vy) * 0.7), (b.vx += (b.x < NET_X ? -1 : 1) * 40))
      else ((b.x = b.x < NET_X ? NET_X - NET_W / 2 - BR : NET_X + NET_W / 2 + BR), (b.vx = -b.vx * 0.8))
      tone(180, 0.05, 'triangle', 0.08)
    }
    // 캐릭터와 충돌
    g.p.forEach((q, i) => {
      const dx = b.x - q.x
      const dy = b.y - (q.y - 6)
      const d = Math.hypot(dx, dy)
      if (d < PR + BR && d > 0) {
        const nx = dx / d
        const ny = dy / d
        b.x = q.x + nx * (PR + BR + 1)
        b.y = q.y - 6 + ny * (PR + BR + 1)
        const airborne = q.y < GROUND - PR - 10
        if (airborne && q.smashT > 0) {
          // 💥 스매시: 상대 코트 바닥으로 내리꽂기
          b.vx = (i === 0 ? 1 : -1) * 760
          b.vy = 260 + Math.random() * 120
          noise(0.15, 900, 0.45)
          tone(120, 0.18, 'square', 0.12, 0, -50)
          g.sparks.push({ x: b.x, y: b.y, t: 0.35 })
          g.msg = i === 0 ? '💥 스매시!' : '💥 상대 스매시!'
          g.msgT = 0.7
          q.smashT = 0
        } else {
          const sp = Math.max(480, Math.hypot(b.vx, b.vy) * 0.85)
          b.vx = nx * sp + q.vx * 0.35 + (i === 0 ? 60 : -60)
          b.vy = Math.min(-380, ny * sp - 120)
          tone(420, 0.05, 'sine', 0.12)
        }
      }
    })
    // 바닥 → 득점
    if (b.y > GROUND - BR) {
      const who = b.x < NET_X ? 1 : 0 // 떨어진 쪽의 상대가 득점
      g.score[who]++
      g.sparks.push({ x: b.x, y: GROUND - 4, t: 0.4 })
      g.msg = who === 0 ? '득점! 🙌' : '실점 😵'
      g.msgT = 0.9
      if (who === 0) asfx.gold()
      else asfx.miss()
      if (g.score[who] >= WIN) g.over = true
      else placeServe(g, who)
    }
  }
  // 공이 내 키 높이(캐릭터 머리)까지 내려올 x 예측
  const predictLanding = (b0) => {
    let { x, y, vx, vy } = b0
    for (let i = 0; i < 240; i++) {
      vy += G_B / 60
      x += vx / 60
      y += vy / 60
      if (x < BR) ((x = BR), (vx = -vx))
      if (x > CW - BR) ((x = CW - BR), (vx = -vx))
      if (vy > 0 && y > GROUND - PR * 2.2) return x
    }
    return x
  }

  const finish = async (g) => {
    cancelAnimationFrame(g.raf)
    const L = LEVELS[level]
    const [a, b] = g.score
    const win = a > b
    const score = win ? Math.round(L.mul * (1000 + (a - b) * 100)) : a * 10
    setPhase('done')
    const r0 = { win, a, b, score }
    setRes(r0)
    if (win) asfx.fanfare()
    else asfx.end()
    try {
      const r = await submitScore('volley', score, `${L.l} ${a}:${b} ${win ? '승' : '패'}`)
      setRes({ ...r0, ...r })
    } catch (e) {
      console.warn('[volley] 기록 저장 실패', e)
    }
  }

  /* ───────── 그리기 ───────── */
  const draw = (g) => {
    const cx = cv.current && cv.current.getContext('2d')
    if (!cx) return
    const sky = cx.createLinearGradient(0, 0, 0, GROUND)
    sky.addColorStop(0, '#8fd3fe')
    sky.addColorStop(1, '#e8f7ff')
    cx.fillStyle = sky
    cx.fillRect(0, 0, CW, CH)
    // 구름
    cx.fillStyle = 'rgba(255,255,255,0.85)'
    ;[[110, 70], [480, 50], [620, 110]].forEach(([x, y]) => (cx.beginPath(), cx.ellipse(x, y, 46, 16, 0, 0, Math.PI * 2), cx.fill()))
    // 모래 코트
    cx.fillStyle = '#f2d59b'
    cx.fillRect(0, GROUND, CW, CH - GROUND)
    cx.fillStyle = '#e4c27f'
    for (let i = 0; i < 40; i++) cx.fillRect((i * 97) % CW, GROUND + 8 + ((i * 37) % 30), 3, 2)
    // 네트
    cx.fillStyle = '#495057'
    cx.fillRect(NET_X - NET_W / 2, NET_TOP, NET_W, GROUND - NET_TOP)
    cx.fillStyle = '#fff'
    cx.fillRect(NET_X - NET_W / 2 - 2, NET_TOP - 4, NET_W + 4, 8)
    // 점수
    cx.font = '900 46px Impact, sans-serif'
    cx.textAlign = 'center'
    cx.fillStyle = '#1c7ed6'
    cx.fillText(String(g.score[0]), CW * 0.25, 60)
    cx.fillStyle = '#e03131'
    cx.fillText(String(g.score[1]), CW * 0.75, 60)
    // 캐릭터 (오리지널 아바타: 둥근 머리 + 셔츠)
    const shirt = (me && me.shirt) || '#4dabf7'
    drawChar(cx, g.p[0], shirt, false)
    drawChar(cx, g.p[1], '#ff8787', true)
    // 공 잔상 + 공
    g.trail.forEach(([x, y], i) => {
      cx.fillStyle = `rgba(255,255,255,${(i / g.trail.length) * 0.35})`
      cx.beginPath()
      cx.arc(x, y, BR * (i / g.trail.length), 0, Math.PI * 2)
      cx.fill()
    })
    const b = g.b
    cx.save()
    cx.translate(b.x, b.y)
    cx.rotate(b.spin)
    cx.fillStyle = '#fff'
    cx.beginPath()
    cx.arc(0, 0, BR, 0, Math.PI * 2)
    cx.fill()
    cx.strokeStyle = '#fab005'
    cx.lineWidth = 3
    cx.beginPath()
    cx.arc(0, 0, BR - 1, -0.6, 1.2)
    cx.stroke()
    cx.strokeStyle = '#4dabf7'
    cx.beginPath()
    cx.arc(0, 0, BR - 1, 1.8, 3.6)
    cx.stroke()
    cx.restore()
    // 공 그림자
    cx.fillStyle = 'rgba(0,0,0,0.15)'
    cx.beginPath()
    cx.ellipse(b.x, GROUND + 4, BR * (0.4 + Math.min(1, b.y / GROUND) * 0.6), 4, 0, 0, Math.PI * 2)
    cx.fill()
    // 불꽃
    g.sparks.forEach((s) => {
      cx.strokeStyle = `rgba(255,170,0,${s.t * 2.5})`
      cx.lineWidth = 3
      cx.beginPath()
      cx.arc(s.x, s.y, 30 * (1 - s.t * 2), 0, Math.PI * 2)
      cx.stroke()
    })
    if (g.msgT > 0) {
      cx.globalAlpha = Math.min(1, g.msgT * 2)
      cx.font = '900 30px sans-serif'
      cx.fillStyle = '#212529'
      cx.fillText(g.msg, CW / 2, 150)
      cx.globalAlpha = 1
    }
  }
  const drawChar = (cx, q, color, flip) => {
    const squash = q.y < GROUND - PR - 2 ? 1.06 : 1
    cx.save()
    cx.translate(q.x, q.y)
    cx.scale(flip ? -1 : 1, 1)
    // 그림자
    cx.fillStyle = 'rgba(0,0,0,0.15)'
    cx.beginPath()
    cx.ellipse(0, GROUND - q.y + 4, 26, 5, 0, 0, Math.PI * 2)
    cx.fill()
    // 몸 (셔츠)
    cx.fillStyle = color
    cx.beginPath()
    cx.ellipse(0, 14, 22, 18 * squash, 0, 0, Math.PI * 2)
    cx.fill()
    // 머리
    cx.fillStyle = '#ffe0bd'
    cx.beginPath()
    cx.arc(0, -12, 20, 0, Math.PI * 2)
    cx.fill()
    cx.fillStyle = '#2b2220'
    cx.beginPath()
    cx.arc(0, -17, 20, Math.PI * 1.05, Math.PI * 1.95)
    cx.fill()
    // 눈 · 볼
    cx.fillStyle = '#212529'
    cx.beginPath()
    cx.arc(7, -12, 2.6, 0, Math.PI * 2)
    cx.arc(-5, -12, 2.6, 0, Math.PI * 2)
    cx.fill()
    cx.fillStyle = 'rgba(255,120,120,0.55)'
    cx.beginPath()
    cx.arc(12, -5, 4, 0, Math.PI * 2)
    cx.fill()
    // 스매시 팔
    if (q.smashT > 0) {
      cx.strokeStyle = '#ffe0bd'
      cx.lineWidth = 7
      cx.lineCap = 'round'
      cx.beginPath()
      cx.moveTo(10, 6)
      cx.lineTo(30, -26)
      cx.stroke()
    }
    cx.restore()
  }

  /* ───────── 키보드 ───────── */
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const startRef = useRef(start)
  startRef.current = start
  useEffect(() => {
    const GAME = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyA', 'KeyD', 'KeyW']
    const down = (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return
      if (!GAME.includes(e.code) && e.code !== 'Enter') return
      e.preventDefault()
      e.stopPropagation()
      const g = G.current
      if (phaseRef.current !== 'play') {
        if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) startRef.current()
        return
      }
      keys.current.add(e.code)
      const q = g.p[0]
      const ground = q.y >= GROUND - PR - 0.5
      if ((e.code === 'ArrowUp' || e.code === 'KeyW') && ground) q.vy = -640
      if (e.code === 'Space' && !e.repeat) {
        if (ground) q.vy = -640
        else q.smashT = 0.2
      }
    }
    const up = (e) => keys.current.delete(e.code)
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    return () => (window.removeEventListener('keydown', down, true), window.removeEventListener('keyup', up, true))
  }, [])

  useEffect(() => {
    if (phase === 'ready' && cv.current) {
      const g = fresh()
      draw(g)
    }
  }, [phase])

  return (
    <div className="vg">
      <div className="ag-tabs">
        {Object.entries(LEVELS).map(([k, L]) => (
          <button key={k} className={level === k ? 'on' : ''} disabled={phase === 'play'} onClick={() => setLevel(k)}>
            {L.l} <small>×{L.mul}</small>
          </button>
        ))}
      </div>
      <div className="vg-stage">
        <canvas ref={cv} width={CW} height={CH} className="vg-cv" />
        {phase === 'ready' && (
          <div className="vg-over">
            <b>🏐 11점 먼저 내면 승리!</b>
            <span>← → 이동 · ↑ / Space 점프 · 공중에서 Space = 💥 스매시</span>
            <button className="go" onClick={start}>
              ▶ 시작 (Space)
            </button>
          </div>
        )}
        {phase === 'done' && res && (
          <div className="vg-over">
            <div className="big">{res.win ? '🏆 승리!' : '😵 패배'}</div>
            <b>
              {res.a} : {res.b} · {LEVELS[level].l}
            </b>
            <span>
              {res.score.toLocaleString('ko-KR')}점 {res.isBest ? (res.first ? '· 🥇 새로운 1위!' : res.rank <= 3 ? `· 🎉 ${res.rank}위!` : '· 🎉 개인 신기록!') : best ? `· 내 최고 ${fmtScore('volley', best.score)}` : ''}
            </span>
            {res.isBest && <Confetti k={res.score} />}
            <button className="go" onClick={start}>
              🔁 다시 하기 (Space)
            </button>
          </div>
        )}
      </div>
      <div className="ag-foot">
        <BoardTop3 board="volley" />
        <p className="dim vg-help">이기면 난이도 배율 × (1000 + 점수 차 × 100)점 · 어려움으로 이기면 기록이 크게 올라가요</p>
      </div>
    </div>
  )
}
