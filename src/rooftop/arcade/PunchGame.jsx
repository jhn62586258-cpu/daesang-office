// 🥊 펀치 머신 — 한 방 승부
//   🎯 타이밍: 빠르게 왕복하는 파워 게이지를 정중앙(크리티컬 존)에서 Space/클릭으로 멈추기
//   👊 연타:   5초 동안 Space/클릭 연타
//   점수 0~999 · 등급(솜방망이 ~ 전설의 주먹) · 개인 최고 기록 경신 시 팡파르
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { submitScore, fx, asfx, fmtScore } from './arcade'
import { BoardTop3, Burst, Confetti } from './ArcadeUI'

const GRADES = [
  [0, '🧸 솜방망이', '#adb5bd'],
  [200, '🐣 동네 꼬마 주먹', '#94d82d'],
  [400, '💼 직장인 펀치', '#4dabf7'],
  [550, '🏋️ 헬스장 3개월 차', '#748ffc'],
  [700, '🥊 프로 복서', '#f76707'],
  [820, '💥 핵주먹', '#f03e3e'],
  [920, '👑 챔피언', '#e64980'],
  [970, '🔥 전설의 주먹', '#fab005'],
]
export const gradeOf = (v) => GRADES.reduce((g, x) => (v >= x[0] ? x : g), GRADES[0])

const CRIT = 0.035 // 크리티컬 존 반폭 (게이지 0~1 중 0.5±0.035)
const GAUGE_HZ = 1.25 // 초당 왕복 횟수
const MASH_SEC = 5

export default function PunchGame() {
  const [mode, setMode] = useState('timing') // timing | mash
  const [phase, setPhase] = useState('ready') // ready | count | swing | mash | hit | done
  const [g, setG] = useState(0) // 게이지 위치 0~1
  const [count, setCount] = useState(3)
  const [taps, setTaps] = useState(0)
  const [left, setLeft] = useState(MASH_SEC)
  const [shown, setShown] = useState(0) // 올라가는 숫자 연출
  const [res, setRes] = useState(null) // { score, crit, acc, best }
  const board = mode === 'timing' ? 'punch' : 'punchMash'
  const best = useStore((s) => (s.arcadeBest[board] || []).find((e) => e.who === (s.me && s.me.name))) || null
  const st = useRef({ t0: 0, raf: 0, taps: 0 })

  const reset = (m = mode) => {
    cancelAnimationFrame(st.current.raf)
    clearInterval(st.current.iv)
    setMode(m)
    setPhase('ready')
    setRes(null)
    setShown(0)
    setTaps(0)
    setG(0)
  }
  useEffect(() => () => (cancelAnimationFrame(st.current.raf), clearInterval(st.current.iv)), [])

  // ── 시작
  const start = () => {
    setRes(null)
    setShown(0)
    if (mode === 'timing') {
      setPhase('swing')
      st.current.t0 = performance.now()
      const loop = () => {
        const t = (performance.now() - st.current.t0) / 1000
        const ph = (t * GAUGE_HZ) % 1
        setG(ph < 0.5 ? ph * 2 : 2 - ph * 2) // 0→1→0 삼각파
        st.current.raf = requestAnimationFrame(loop)
      }
      loop()
      return
    }
    // 연타: 3 · 2 · 1 → 5초
    setPhase('count')
    setCount(3)
    asfx.count()
    let c = 3
    st.current.iv = setInterval(() => {
      c--
      if (c > 0) return setCount(c), asfx.count()
      clearInterval(st.current.iv)
      asfx.go()
      st.current.taps = 0
      setTaps(0)
      setPhase('mash')
      st.current.t0 = performance.now()
      st.current.iv = setInterval(() => {
        const l = MASH_SEC - (performance.now() - st.current.t0) / 1000
        if (l > 0) return setLeft(l)
        clearInterval(st.current.iv)
        setLeft(0)
        const n = st.current.taps
        finish(Math.min(999, Math.round(n * 17 + Math.random() * 9)), { taps: n })
      }, 50)
    }, 700)
  }

  // ── 타이밍: 멈추기
  const stop = () => {
    cancelAnimationFrame(st.current.raf)
    const acc = 1 - Math.abs(g - 0.5) * 2 // 1 = 정중앙
    const crit = Math.abs(g - 0.5) <= CRIT
    const score = Math.min(999, Math.round(120 + 840 * Math.pow(acc, 2.2) + Math.random() * (crit ? 20 : 10)))
    finish(score, { crit, acc })
  }

  // ── 결과 (숫자 올라가는 연출 → 저장)
  const finish = (score, extra) => {
    setPhase('hit')
    asfx.punch(score / 999)
    fx('punch', score)
    const t0 = performance.now()
    const up = () => {
      const k = Math.min(1, (performance.now() - t0) / 900)
      setShown(Math.round(score * (1 - Math.pow(1 - k, 3))))
      if (k < 1) st.current.raf = requestAnimationFrame(up)
    }
    up()
    const note = mode === 'timing' ? (extra.crit ? 'CRITICAL' : `정확도 ${Math.round(extra.acc * 100)}%`) : `${extra.taps}타`
    setTimeout(async () => {
      let r = { isBest: false }
      try {
        r = await submitScore(board, score, note)
      } catch (e) {
        console.warn('[punch] 기록 저장 실패', e)
      }
      if (r.isBest) asfx.fanfare()
      setRes({ score, ...extra, ...r })
      setPhase('done')
    }, 950)
  }

  // ── 키보드 (Space / Enter)
  const action = () => {
    if (phase === 'ready' || phase === 'done') return start()
    if (phase === 'swing') return stop()
    if (phase === 'mash') {
      st.current.taps++
      setTaps(st.current.taps)
      asfx.tick()
      fx('mash', st.current.taps)
    }
  }
  const actRef = useRef(action)
  actRef.current = action
  useEffect(() => {
    const h = (e) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return
      e.preventDefault()
      e.stopPropagation()
      if (e.repeat) return
      actRef.current()
    }
    window.addEventListener('keydown', h, true)
    return () => window.removeEventListener('keydown', h, true)
  }, [])

  const busy = phase !== 'ready' && phase !== 'done'
  const gr = gradeOf(phase === 'hit' || phase === 'done' ? shown : 0)
  return (
    <div className="pg">
      <div className="ag-tabs">
        {[
          ['timing', '🎯 타이밍', '게이지 정중앙을 노려요'],
          ['mash', '👊 연타', `${MASH_SEC}초 동안 마구 두드려요`],
        ].map(([k, l, d]) => (
          <button key={k} className={mode === k ? 'on' : ''} disabled={busy} onClick={() => reset(k)} title={d}>
            {l}
          </button>
        ))}
      </div>

      <div className={'pg-stage' + (phase === 'hit' ? ' hit' : '') + (res && res.crit ? ' crit' : '')} onPointerDown={(e) => (e.preventDefault(), action())}>
        <div className="pg-display">
          <span className="lbl">{phase === 'mash' ? 'TAPS' : 'POWER'}</span>
          <b style={{ color: phase === 'hit' || phase === 'done' ? gr[2] : '#ff6b6b' }}>{phase === 'mash' || phase === 'count' ? String(taps).padStart(3, '0') : String(shown).padStart(3, '0')}</b>
        </div>
        <div className={'pg-bag' + (phase === 'hit' ? ' pow' : '')}>🥊</div>
        {(phase === 'hit' || phase === 'done') && res !== undefined && <div className="pg-grade" style={{ color: gr[2] }}>{gr[1]}</div>}
        {phase === 'done' && res && res.crit && <div className="pg-crit">CRITICAL!</div>}
        {phase === 'hit' && <Burst />}

        {mode === 'timing' ? (
          <div className="pg-gauge">
            <div className="zone great" />
            <div className="zone crit" style={{ left: `${(0.5 - CRIT) * 100}%`, width: `${CRIT * 200}%` }} />
            <div className="needle" style={{ left: `${g * 100}%` }} />
          </div>
        ) : (
          <div className="pg-mash">
            <div className="bar" style={{ width: `${Math.min(100, (taps / 58) * 100)}%` }} />
            <span>{phase === 'count' ? `${count}` : phase === 'mash' ? `${left.toFixed(1)}초 · ${taps}타` : `${MASH_SEC}초 연타`}</span>
          </div>
        )}
        <div className="pg-hint">
          {phase === 'ready' && (mode === 'timing' ? '시작 → 게이지가 가운데 빨간 칸(크리티컬)에 올 때 Space / 클릭!' : '시작 → 5초 동안 Space / 클릭 연타!')}
          {phase === 'swing' && '지금! Space / 클릭'}
          {phase === 'count' && '준비…'}
          {phase === 'mash' && '두드려요!! 🔥'}
          {phase === 'hit' && '쾅!!'}
          {phase === 'done' && res && (res.isBest ? (res.first ? '🎉 새로운 1위! 채팅방에 자랑했어요' : res.rank <= 3 ? `🎉 개인 신기록 · ${res.rank}위! 채팅방에 공유했어요` : '🎉 개인 신기록!') : `내 최고 ${best ? fmtScore(board, best.score) : '-'} · 한 번 더?`)}
        </div>
        {phase === 'done' && res && res.isBest && <Confetti k={res.score} />}
      </div>

      <div className="ag-foot">
        <BoardTop3 board={board} />
        <button className="go ag-start" onClick={action} disabled={phase === 'count' || phase === 'hit'}>
          {phase === 'ready' ? '🥊 시작 (Space)' : phase === 'swing' ? '🛑 멈추기 (Space)' : phase === 'mash' ? '👊 연타! (Space)' : phase === 'done' ? '🔁 한 번 더 (Space)' : '…'}
        </button>
      </div>
    </div>
  )
}
