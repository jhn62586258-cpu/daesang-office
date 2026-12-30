// ☁️ v60 3층 솜사탕나라 — 비밀 문 이동 · 솜사탕 기계 · 슈가 러시
//   presence: fl 'candy' (같은 층끼리만 보임) · cb (슈가 러시 끝나는 시각 · 하트 오라)
import { useStore, live } from '../store'
import { setNavFloor } from '../nav'
import { resetPlayer } from '../rooftop/roof'
import { CANDY_SPAWN, SECRET_DOOR } from './layout'

export const SUGAR_MS = 60 * 1000
let actx = null
function tone(f, d, type = 'sine', vol = 0.06, f2, delay = 0) {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)()
    const t = actx.currentTime + 0.01 + delay
    const o = actx.createOscillator()
    const g = actx.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(g).connect(actx.destination)
    o.start(t)
    o.stop(t + d + 0.05)
  } catch {}
}
const chime = () => [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.35, 'sine', 0.05, null, i * 0.09))
function toast(t, ms = 3000) {
  useStore.getState().set({ petMsg: t })
  clearTimeout(toast.t)
  toast.t = setTimeout(() => useStore.getState().set({ petMsg: null }), ms)
}

// 🚪 옥상 비밀 문 → 솜사탕나라
export function goCandy() {
  const st = useStore.getState()
  if (st.floor !== 'rooftop' || st.transition) return
  chime()
  st.set({ modal: null, roofAct: null, transition: { kind: 'candy', label: '☁️', key: Date.now() } })
  setTimeout(() => {
    resetPlayer()
    setNavFloor('candy')
    Object.assign(live.player, { x: CANDY_SPAWN.x, z: CANDY_SPAWN.z, rot: CANDY_SPAWN.rot })
    useStore.getState().set({ floor: 'candy', sitting: null, riding: false, roofAct: null, overview: false, snowTool: null, sheep: false })
    live.overview = false
    setTimeout(() => toast('🍭 쉿… 여기는 비밀의 3층 솜사탕나라예요! ☁️', 3600), 700)
  }, 900)
}
// 🚪 솜사탕나라 → 옥상 (비밀 문 앞)
export function backToRoof() {
  const st = useStore.getState()
  if (st.floor !== 'candy' || st.transition) return
  chime()
  st.set({ modal: null, transition: { kind: 'candy', label: '🌿', key: Date.now() } })
  setTimeout(() => {
    resetPlayer()
    setNavFloor('rooftop')
    Object.assign(live.player, { x: SECRET_DOOR.x, z: SECRET_DOOR.z + 1.2, rot: 0 })
    useStore.getState().set({ floor: 'rooftop', sitting: null, riding: false, roofAct: null, overview: false })
  }, 900)
}

// 🍭 무지개 솜사탕 만들기 → 손에 들기
export function makeCottonCandy() {
  const st = useStore.getState()
  if (st.holding === 'cottoncandy') return toast('🍭 이미 손에 솜사탕이 있어요! [😋 한입 먹기]를 눌러 보세요')
  st.set({ holding: 'cottoncandy', holdUntil: Date.now() + 5 * 60 * 1000 })
  ;[0, 0.12, 0.24, 0.36, 0.48].forEach((d, i) => tone(300 + i * 90, 0.12, 'triangle', 0.04, 500 + i * 90, d))
  setTimeout(chime, 600)
  toast('🍭 위이이잉~ 몽글몽글! 거대한 무지개 솜사탕 완성!')
}
// 😋 한입 먹기 → 1분 슈가 러시 (하트 오라 · 둥둥 · 빨라짐)
export function eatCottonCandy() {
  const st = useStore.getState()
  if (st.holding !== 'cottoncandy') return toast('🍭 먼저 솜사탕 기계에서 솜사탕을 만들어 주세요')
  const until = Date.now() + SUGAR_MS
  st.set({ holding: null, holdUntil: 0, sugar: { until } })
  tone(660, 0.1, 'sine', 0.06, 990)
  tone(880, 0.25, 'sine', 0.05, 1760, 0.12)
  toast('😋 냠! 달콤한 슈가 러시 — 1분 동안 하트 오라 + 둥둥 빨라져요 💖', 3600)
}
export const sugarOn = (until, now = Date.now()) => !!until && until > now
export const speedMul = () => {
  const st = useStore.getState()
  return st.floor === 'candy' && sugarOn(st.sugar && st.sugar.until) ? 1.65 : 1
}
