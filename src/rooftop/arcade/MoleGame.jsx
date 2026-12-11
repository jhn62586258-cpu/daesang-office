// 🔨 두더지잡기 — 30초 순발력 승부
//   3×3 구멍 · 마우스 클릭 또는 숫자키 1~9 (키패드 배열: 7 8 9 / 4 5 6 / 1 2 3)
//   🐹 일반 +10(+콤보 보너스) · 🌟 황금 두더지 +50 · 💣 폭탄 두더지 -40 & 콤보 끊김
//   놓치거나 빈 구멍을 치면 콤보 초기화 · 콤보 10↑ 불꽃 모드
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { submitScore, fx, asfx, fmtScore } from './arcade'
import { BoardTop3, Confetti } from './ArcadeUI'

const DURATION = 30
const KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3'] // 구멍 0~8 ← 숫자키
const TYPES = {
  normal: { e: '🐹', pts: 10 },
  gold: { e: '🌟', pts: 50 },
  bomb: { e: '💣', pts: -40 },
}
const lerp = (a, b, k) => a + (b - a) * Math.min(1, Math.max(0, k))

export default function MoleGame() {
  const [phase, setPhase] = useState('ready') // ready | count | play | done
  const [count, setCount] = useState(3)
  const [, tick] = useState(0)
  const [res, setRes] = useState(null)
  const best = useStore((s) => (s.arcadeBest.mole || []).find((e) => e.who === (s.me && s.me.name))) || null
  const G = useRef(null) // 게임 상태 (프레임마다 바뀜)
  const timers = useRef([])

  const fresh = () => ({ t0: 0, holes: Array(9).fill(null), next: 0, score: 0, combo: 0, maxCombo: 0, hits: 0, gold: 0, bombs: 0, fxs: [], shake: 0, left: DURATION, iv: 0 })
  if (!G.current) G.current = fresh()
  useEffect(() => () => (clearInterval(G.current.iv), timers.current.forEach(clearTimeout)), [])

  const start = () => {
    clearInterval(G.current.iv)
    G.current = fresh()
    setRes(null)
    setPhase('count')
    setCount(3)
    asfx.count()
    let c = 3
    const step = () => {
      c--
      if (c > 0) {
        setCount(c)
        asfx.count()
        timers.current.push(setTimeout(step, 650))
        return
      }
      asfx.go()
      setPhase('play')
      const g = G.current
      g.t0 = performance.now()
      g.next = g.t0 + 300
      g.iv = setInterval(loop, 40)
    }
    timers.current.push(setTimeout(step, 650))
  }

  // ── 게임 루프 (40ms): 출현 · 사라짐 · 시간
  const loop = () => {
    const g = G.current
    const now = performance.now()
    const el = (now - g.t0) / 1000
    const k = el / DURATION
    g.left = Math.max(0, DURATION - el)
    // 사라지기 (일반 두더지를 놓치면 콤보 끊김)
    g.holes = g.holes.map((h) => {
      if (!h || h.hit || now < h.until) return h && h.hit && now > h.hit + 260 ? null : h
      if (h.type === 'normal' && g.combo > 0) g.combo = 0
      return null
    })
    // 출현
    const alive = g.holes.filter((h) => h && !h.hit).length
    const maxAlive = el < 10 ? 2 : el < 20 ? 3 : 4
    if (now >= g.next && alive < maxAlive && g.left > 0.4) {
      const empty = g.holes.map((h, i) => (h ? -1 : i)).filter((i) => i >= 0)
      if (empty.length) {
        const i = empty[Math.floor(Math.random() * empty.length)]
        const r = Math.random()
        const type = r < 0.08 ? 'gold' : r < 0.22 ? 'bomb' : 'normal'
        const life = lerp(1150, 650, k) * (type === 'gold' ? 0.6 : type === 'bomb' ? 1.25 : 1)
        g.holes[i] = { type, born: now, until: now + life }
      }
      g.next = now + lerp(720, 360, k) * (0.75 + Math.random() * 0.5)
    }
    g.fxs = g.fxs.filter((f) => now - f.at < 700)
    if (g.left <= 0) return end()
    tick((n) => n + 1)
  }

  const end = async () => {
    const g = G.current
    clearInterval(g.iv)
    g.holes = Array(9).fill(null)
    asfx.end()
    setPhase('done')
    const score = Math.max(0, g.score)
    let r = { isBest: false }
    try {
      r = await submitScore('mole', score, `콤보 ${g.maxCombo} · 명중 ${g.hits}`)
    } catch (e) {
      console.warn('[mole] 기록 저장 실패', e)
    }
    if (r.isBest) asfx.fanfare()
    setRes({ score, maxCombo: g.maxCombo, hits: g.hits, gold: g.gold, bombs: g.bombs, ...r })
  }

  // ── 타격
  const whack = (i) => {
    const g = G.current
    if (phase !== 'play') return
    const h = g.holes[i]
    const now = performance.now()
    if (!h || h.hit) {
      if (g.combo) asfx.miss()
      g.combo = 0
      g.fxs.push({ i, at: now, t: 'MISS', c: 'miss' })
      return tick((n) => n + 1)
    }
    h.hit = now
    if (h.type === 'bomb') {
      g.score += TYPES.bomb.pts
      g.combo = 0
      g.bombs++
      g.shake = now
      asfx.bomb()
      g.fxs.push({ i, at: now, t: `${TYPES.bomb.pts}`, c: 'bomb' })
    } else {
      g.combo++
      g.maxCombo = Math.max(g.maxCombo, g.combo)
      g.hits++
      const bonus = Math.min(g.combo - 1, 20) // 콤보 보너스 (최대 +20)
      const pts = h.type === 'gold' ? TYPES.gold.pts + bonus * 2 : TYPES.normal.pts + bonus
      g.score += pts
      if (h.type === 'gold') (g.gold++, asfx.gold())
      else asfx.whack()
      g.fxs.push({ i, at: now, t: `+${pts}`, c: h.type === 'gold' ? 'gold' : g.combo >= 10 ? 'fire' : '' })
      fx('mole', i)
    }
    tick((n) => n + 1)
  }
  const whackRef = useRef(whack)
  whackRef.current = whack
  const startRef = useRef(start)
  startRef.current = start
  useEffect(() => {
    const h = (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return
      const key = e.key
      const i = KEYS.indexOf(key)
      if (i >= 0) {
        e.preventDefault()
        e.stopPropagation()
        if (!e.repeat) whackRef.current(i)
        return
      }
      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault()
        e.stopPropagation()
        const ph = phaseRef.current
        if (ph === 'ready' || ph === 'done') startRef.current()
      }
    }
    window.addEventListener('keydown', h, true)
    return () => window.removeEventListener('keydown', h, true)
  }, [])
  const phaseRef = useRef(phase)
  phaseRef.current = phase

  const g = G.current
  const now = performance.now()
  const fire = g.combo >= 10
  const shaking = now - g.shake < 350
  return (
    <div className="mg">
      <div className="mg-hud">
        <div>
          <span>점수</span>
          <b>{phase === 'done' && res ? res.score : Math.max(0, g.score)}</b>
        </div>
        <div className={'combo' + (fire ? ' fire' : g.combo >= 5 ? ' warm' : '')}>
          <span>콤보</span>
          <b>{g.combo}</b>
        </div>
        <div>
          <span>남은 시간</span>
          <b className={g.left <= 5 && phase === 'play' ? 'hurry' : ''}>{phase === 'play' ? g.left.toFixed(1) : DURATION}</b>
        </div>
      </div>
      <div className="mg-timebar">
        <i style={{ width: `${phase === 'play' ? (g.left / DURATION) * 100 : phase === 'done' ? 0 : 100}%` }} />
      </div>

      <div className={'mg-board' + (fire && phase === 'play' ? ' fire' : '') + (shaking ? ' shake' : '')}>
        {g.holes.map((h, i) => {
          const up = h && (!h.hit || now - h.hit < 200)
          return (
            <button key={i} className={'mg-hole' + (h ? ' t-' + h.type : '') + (up ? ' up' : '') + (h && h.hit ? ' hit' : '')} onPointerDown={(e) => (e.preventDefault(), whack(i))}>
              <span className="key">{KEYS[i]}</span>
              <span className="pit" />
              <span className="mole">{h ? (h.hit && h.type !== 'bomb' ? '😵' : h.hit ? '💥' : TYPES[h.type].e) : ''}</span>
              {g.fxs
                .filter((f) => f.i === i)
                .map((f) => (
                  <em key={f.at} className={'pop ' + f.c}>
                    {f.t}
                  </em>
                ))}
              {g.fxs.some((f) => f.i === i && (f.c === 'fire' || f.c === 'gold')) && <span className="spark">✨</span>}
            </button>
          )
        })}
        {phase === 'count' && <div className="mg-over big">{count}</div>}
        {phase === 'ready' && (
          <div className="mg-over">
            <p>
              🐹 <b>+10</b> (콤보 보너스) · 🌟 황금 <b>+50</b> · 💣 폭탄 <b>-40</b>
            </p>
            <p className="dim">클릭 또는 숫자키 1~9 · 놓치면 콤보가 끊겨요</p>
          </div>
        )}
        {phase === 'done' && res && (
          <div className="mg-over result">
            <div className="sc">{res.score}점</div>
            <div className="dim">
              명중 {res.hits} · 최대 콤보 {res.maxCombo} · 🌟 {res.gold} · 💣 {res.bombs}
            </div>
            <div className="msg">{res.isBest ? (res.first ? '🎉 새로운 1위! 채팅방에 자랑했어요' : res.rank <= 3 ? `🎉 개인 신기록 · ${res.rank}위! 채팅방에 공유했어요` : '🎉 개인 신기록!') : `내 최고 ${best ? fmtScore('mole', best.score) : '-'}`}</div>
            {res.isBest && <Confetti k={res.score} />}
          </div>
        )}
      </div>

      <div className="ag-foot">
        <BoardTop3 board="mole" />
        <button className="go ag-start" onClick={start} disabled={phase === 'count' || phase === 'play'}>
          {phase === 'done' ? '🔁 한 번 더 (Space)' : phase === 'ready' ? '🔨 시작 (Space)' : '플레이 중…'}
        </button>
      </div>
    </div>
  )
}
