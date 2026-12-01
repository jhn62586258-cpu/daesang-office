// 🌿 비밀 옥상 정원 — 층 이동 · 텃밭 · 낙서 칠판 데이터 · 효과음
//
// Firebase Realtime Database
//   /presence/{id}.fl                      'rooftop' 이면 옥상에 있는 직원 (같은 층끼리만 보임)
//   /presence/{id}.ra                      옥상 활동 { k: hammock|beanbag|swing|balloon }
//   /rooftop_garden/log/{id}                🌱 공용 텃밭 돌보기 기록 { k: water|sun|cheer, by, text?, at }
//   /rooftop_board                          🖍️ 공용 낙서 칠판 { img: 'data:image/jpeg;base64,…', by, at }
import { useStore, live } from '../store'
import { dbOn, dbSet, newKey } from '../db'
import { setNavFloor } from '../nav'
import { seats } from '../layout'
import { standSpotFor } from '../Player'
import { ROOF_SPAWN, OFFICE_ELEVATOR } from './layout'

const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '')
const n0 = (v) => (typeof v === 'number' && isFinite(v) ? v : 0)

/* ───────── 층 이동 ───────── */
function resetPlayer() {
  const p = live.player
  p.sitting = false
  p.riding = false
  p.activity = null
  p.y = 0
  p.vy = 0
  live.target = null
  window.dispatchEvent(new CustomEvent('floor-reset'))
}
// 엘리베이터 문 닫힘 → 층 전환 → 문 열림 (transition 오버레이)
export function goRooftop() {
  const st = useStore.getState()
  st.set({ modal: null, transition: { kind: 'elevator', label: 'R', key: Date.now() } })
  playDing()
  setTimeout(() => {
    resetPlayer()
    setNavFloor('rooftop')
    Object.assign(live.player, { x: ROOF_SPAWN.x, z: ROOF_SPAWN.z, rot: ROOF_SPAWN.rot })
    useStore.getState().set({ floor: 'rooftop', sitting: null, riding: false, roofAct: null, overview: false })
    live.overview = false
  }, 650)
}
// mode: 'elevator'(엘리베이터 앞) | 'slide'(🛝 미끄럼틀 → 내 자리에 바로 앉기)
export function goOffice(mode = 'elevator') {
  const st = useStore.getState()
  if (st.floor !== 'rooftop') return
  if (mode === 'slide') playWhoosh()
  else playDing()
  st.set({ modal: null, zen: false, transition: { kind: mode, label: mode === 'slide' ? '슈웅~!' : '1', key: Date.now() } })
  stopZenMusic()
  setTimeout(
    () => {
      resetPlayer()
      setNavFloor('office')
      const me = useStore.getState().me
      const idx = me ? seats.findIndex((x) => x.name === me.name) : -1
      if (mode === 'slide' && idx >= 0) {
        const spot = standSpotFor(idx)
        Object.assign(live.player, { x: spot.x, z: spot.z })
      } else {
        Object.assign(live.player, { x: OFFICE_ELEVATOR.stand.x, z: OFFICE_ELEVATOR.stand.z, rot: Math.PI / 2 })
      }
      useStore.getState().set({ floor: 'office', sitting: null, riding: false, roofAct: null })
      if (mode === 'slide' && idx >= 0) setTimeout(() => window.dispatchEvent(new CustomEvent('sit-request', { detail: { idx } })), 120)
    },
    mode === 'slide' ? 700 : 650
  )
}

/* ───────── 🌱 공용 텃밭 ───────── */
export const GARDEN_KINDS = {
  water: { e: '💧', l: '물 주기', done: '물을 듬뿍 줬어요' },
  sun: { e: '☀️', l: '햇빛 쬐어주기', done: '햇빛 쪽으로 화분을 돌려 줬어요' },
  cheer: { e: '💬', l: '응원 한마디', done: '응원을 속삭였어요' },
}
// 누적 참여 횟수 → 성장 단계 (1 새싹 · 2 줄기 · 3 꽃봉오리 · 4 활짝 핀 꽃/열매)
export const STAGES = [
  { at: 0, e: '🌱', l: '새싹' },
  { at: 6, e: '🌿', l: '줄기' },
  { at: 18, e: '🌷', l: '꽃봉오리' },
  { at: 36, e: '🌻', l: '활짝 핀 꽃 · 열매' },
]
export function stageOf(n) {
  let i = 0
  STAGES.forEach((st, k) => n >= st.at && (i = k))
  return i
}
export async function careGarden(k, text = '') {
  const me = useStore.getState().me
  const v = { k, by: me ? me.name : '', at: Date.now() }
  if (k === 'cheer') v.text = String(text || '').trim().slice(0, 30) || '무럭무럭 자라라!'
  await dbSet(`rooftop_garden/log/${newKey()}`, v)
}

/* ───────── 🖍️ 공용 낙서 칠판 ───────── */
export async function saveBoard(img) {
  const me = useStore.getState().me
  await dbSet('rooftop_board', { img, by: me ? `${me.name} ${me.title || ''}`.trim() : '', at: Date.now() })
}

let started = false
export function initRooftop() {
  if (started) return
  started = true
  dbOn(
    'rooftop_garden/log',
    (v) => {
      const list = Object.entries(v || {})
        .map(([id, e]) => (e && GARDEN_KINDS[e.k] ? { id, k: e.k, by: s(e.by, 20), text: s(e.text, 30), at: n0(e.at) } : null))
        .filter(Boolean)
        .sort((a, b) => a.at - b.at)
      const prev = useStore.getState().garden
      useStore.getState().set({ garden: { count: list.length, recent: list.slice(-6).reverse(), last: list[list.length - 1] || null, bumped: prev && list.length > prev.count ? Date.now() : prev ? prev.bumped : 0 } })
    },
    { last: 2000 }
  )
  dbOn('rooftop_board', (v) => {
    const ok = v && typeof v.img === 'string' && v.img.startsWith('data:image/')
    useStore.getState().set({ roofBoard: ok ? { img: v.img, by: s(v.by, 30), at: n0(v.at) } : null })
  })
}

/* ───────── 🔊 효과음 · 피아노 · 멍때리기 음악 (Web Audio API) ───────── */
let ac = null
const ctx = () => {
  ac ||= new (window.AudioContext || window.webkitAudioContext)()
  if (ac.state === 'suspended') ac.resume()
  return ac
}
// 🛗 엘리베이터 '띵'
export function playDing() {
  try {
    const c = ctx()
    const t = c.currentTime + 0.02
    ;[[880, 0], [698.5, 0.32]].forEach(([f, dt]) => {
      const o = c.createOscillator()
      const g = c.createGain()
      o.type = 'sine'
      o.frequency.value = f
      g.gain.setValueAtTime(0, t + dt)
      g.gain.linearRampToValueAtTime(0.22, t + dt + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 1.1)
      o.connect(g).connect(c.destination)
      o.start(t + dt)
      o.stop(t + dt + 1.2)
    })
  } catch {}
}
// 🛝 '슈웅~!' (노이즈를 높은 음 → 낮은 음으로 쓸어내림)
export function playWhoosh() {
  try {
    const c = ctx()
    const len = 1.1
    const buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const src = c.createBufferSource()
    src.buffer = buf
    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 2.2
    const t = c.currentTime
    bp.frequency.setValueAtTime(2600, t)
    bp.frequency.exponentialRampToValueAtTime(260, t + len)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.7, t + 0.12)
    g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    src.connect(bp).connect(g).connect(c.destination)
    src.start(t)
    // 휘파람처럼 내려가는 음
    const o = c.createOscillator()
    const og = c.createGain()
    o.type = 'triangle'
    o.frequency.setValueAtTime(1500, t)
    o.frequency.exponentialRampToValueAtTime(320, t + 0.9)
    og.gain.setValueAtTime(0.0001, t)
    og.gain.exponentialRampToValueAtTime(0.08, t + 0.05)
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.95)
    o.connect(og).connect(c.destination)
    o.start(t)
    o.stop(t + 1)
  } catch {}
}
// 🎹 피아노 한 음 (배음 + 빠른 감쇠 + 부드러운 필터)
export function playPiano(midi, vel = 0.9) {
  try {
    const c = ctx()
    const f = 440 * Math.pow(2, (midi - 69) / 12)
    const t = c.currentTime + 0.005
    const out = c.createGain()
    out.gain.value = 0.32 * vel
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(Math.min(9000, f * 9), t)
    lp.frequency.exponentialRampToValueAtTime(Math.max(600, f * 2.2), t + 1.4)
    out.connect(lp).connect(c.destination)
    ;[
      [1, 1, 2.6, 'triangle'],
      [2, 0.42, 1.6, 'sine'],
      [3, 0.18, 1.0, 'sine'],
      [4.01, 0.08, 0.6, 'sine'],
    ].forEach(([m, a, dec, type]) => {
      const o = c.createOscillator()
      o.type = type
      o.frequency.value = f * m
      o.detune.value = (Math.random() - 0.5) * 6
      const g = c.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(a, t + 0.006)
      g.gain.exponentialRampToValueAtTime(a * 0.35, t + 0.18)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec)
      o.connect(g).connect(out)
      o.start(t)
      o.stop(t + dec + 0.05)
    })
    // 해머 타격음
    const n = c.createBufferSource()
    const b = c.createBuffer(1, c.sampleRate * 0.03, c.sampleRate)
    const d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length)
    n.buffer = b
    const ng = c.createGain()
    ng.gain.value = 0.05 * vel
    n.connect(ng).connect(out)
    n.start(t)
  } catch {}
}
// 🌙 멍때리기 모드: 잔잔한 패드 화음이 천천히 바뀜
let zen = null
const ZEN_CHORDS = [
  [48, 55, 64, 71], // Cmaj7
  [45, 52, 60, 67], // Am7
  [41, 48, 57, 64], // Fmaj7
  [43, 50, 59, 62], // G6
]
export function startZenMusic() {
  try {
    if (zen) return
    const c = ctx()
    const master = c.createGain()
    master.gain.setValueAtTime(0.0001, c.currentTime)
    master.gain.exponentialRampToValueAtTime(0.16, c.currentTime + 3)
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 1300
    master.connect(lp).connect(c.destination)
    let i = 0
    const play = () => {
      const t = c.currentTime + 0.05
      ZEN_CHORDS[i % ZEN_CHORDS.length].forEach((m, k) => {
        const f = 440 * Math.pow(2, (m - 69) / 12)
        ;[-4, 4].forEach((det) => {
          const o = c.createOscillator()
          o.type = k === 0 ? 'sine' : 'triangle'
          o.frequency.value = f
          o.detune.value = det
          const g = c.createGain()
          g.gain.setValueAtTime(0.0001, t)
          g.gain.exponentialRampToValueAtTime(k === 0 ? 0.5 : 0.22, t + 2.2)
          g.gain.exponentialRampToValueAtTime(0.0001, t + 8.6)
          o.connect(g).connect(master)
          o.start(t)
          o.stop(t + 8.8)
        })
      })
      // 가끔 반짝이는 높은 음 (별빛)
      ;[0.8, 3.1, 5.4].forEach((dt, k) => {
        if (Math.random() < 0.6) {
          const m = ZEN_CHORDS[i % ZEN_CHORDS.length][(k + 1) % 4] + 24
          const o = c.createOscillator()
          const g = c.createGain()
          o.type = 'sine'
          o.frequency.value = 440 * Math.pow(2, (m - 69) / 12)
          g.gain.setValueAtTime(0.0001, t + dt)
          g.gain.exponentialRampToValueAtTime(0.06, t + dt + 0.02)
          g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 2.4)
          o.connect(g).connect(master)
          o.start(t + dt)
          o.stop(t + dt + 2.5)
        }
      })
      i++
    }
    play()
    const timer = setInterval(play, 7000)
    zen = { master, timer }
  } catch {}
}
export function stopZenMusic() {
  if (!zen) return
  const { master, timer } = zen
  zen = null
  clearInterval(timer)
  try {
    const c = ctx()
    master.gain.cancelScheduledValues(c.currentTime)
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), c.currentTime)
    master.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 1.2)
    setTimeout(() => master.disconnect(), 1500)
  } catch {}
}
