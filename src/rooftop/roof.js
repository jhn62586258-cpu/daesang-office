// 🌿 비밀 옥상 정원 — 층 이동 · 텃밭 · 낙서 칠판 데이터 · 효과음
//
// Firebase Realtime Database
//   /presence/{id}.fl                      'rooftop' 이면 옥상에 있는 직원 (같은 층끼리만 보임)
//   /presence/{id}.ra                      옥상 활동 { k: hammock|beanbag|swing|balloon }
//   /rooftop_garden/log/{id}                🌱 공용 텃밭 돌보기 기록 { k: water|sun|cheer, by, text?, at }
//   /rooftop_board                          🖍️ 공용 낙서 칠판 { img: 'data:image/jpeg;base64,…', by, at }
//   /rooftop_planes/{id}                    ✈️ 소원 종이비행기 { by, text(≤40), c(색 0~5), at }
//   /rooftop_eye/{id}                       📐 도면 눈대중 테스트 기록 { by, score(0~100), r1, r2, r3, at }
//   /rooftop_darts/{id}                     🎯 다트 기록 { by, score(0~180), at }
import { useStore, live } from '../store'
import { dbOn, dbSet, newKey } from '../db'
import { sendGlobal } from '../chat'
import { getSessionKey } from '../net'
import { initSky } from './sky'
import { initKart } from './Kart'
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

/* ───────── ✈️ 소원 종이비행기 ───────── */
export const PLANE_COLORS = ['#ffffff', '#ffe3e3', '#fff3bf', '#d3f9d8', '#d0ebff', '#e5dbff']
export async function launchPlane(text, c = 0) {
  const me = useStore.getState().me
  const id = newKey()
  await dbSet(`rooftop_planes/${id}`, { by: me ? `${me.name} ${me.title || ''}`.trim().slice(0, 20) : '', text: String(text).trim().slice(0, 40), c: Math.max(0, Math.min(5, c | 0)), at: Date.now() })
  return id
}

/* ───────── 🏆 기록 (📐 눈대중 · 🎯 다트) ───────── */
const meName = () => {
  const me = useStore.getState().me
  return me ? `${me.name} ${me.title || ''}`.trim().slice(0, 20) : ''
}
export async function saveEyeScore(score, r) {
  await dbSet(`rooftop_eye/${newKey()}`, { by: meName(), score: Math.round(score * 10) / 10, r1: r[0], r2: r[1], r3: r[2], at: Date.now() })
}
export async function saveDartScore(score) {
  await dbSet(`rooftop_darts/${newKey()}`, { by: meName(), score: score | 0, at: Date.now() })
}
// 사람별 최고 기록만 남겨 TOP N
function ranking(v, max) {
  const best = new Map()
  Object.values(v || {}).forEach((e) => {
    if (!e || typeof e.score !== 'number' || !isFinite(e.score) || e.score < 0 || e.score > max) return
    const by = s(e.by, 20)
    if (!by) return
    const cur = best.get(by)
    if (!cur || e.score > cur.score || (e.score === cur.score && n0(e.at) < cur.at)) best.set(by, { by, score: e.score, at: n0(e.at) })
  })
  return [...best.values()].sort((a, b) => b.score - a.score || a.at - b.at)
}

/* ───────── 🎰 잭팟 알림 (전체 채팅) ───────── */
export async function announceJackpot() {
  const me = useStore.getState().me
  if (!me) return
  await sendGlobal(`[🎰 ${me.name}님이 비밀 옥상에서 잭팟을 터뜨렸습니다!]`, getSessionKey())
}

let started = false
export function initRooftop() {
  if (started) return
  started = true
  initSky() // 🏗️ v19 하늘 마을
  initKart() // 🏎️ v19 스카이 카트 기록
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
  dbOn(
    'rooftop_planes',
    (v) => {
      const weekAgo = Date.now() - 14 * 864e5
      const list = Object.entries(v || {})
        .map(([id, e]) => (e && typeof e.text === 'string' && e.text.trim() ? { id, by: s(e.by, 20), text: s(e.text, 40), c: Math.max(0, Math.min(5, n0(e.c) | 0)), at: n0(e.at) } : null))
        .filter((e) => e && e.at > weekAgo)
        .sort((a, b) => a.at - b.at)
        .slice(-14)
      useStore.getState().set({ planes: list })
    },
    { last: 40 }
  )
  dbOn('rooftop_eye', (v) => useStore.getState().set({ eyeRank: ranking(v, 100) }), { last: 300 })
  dbOn('rooftop_darts', (v) => useStore.getState().set({ dartRank: ranking(v, 180) }), { last: 300 })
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

/* ───────── 미니게임 효과음 ───────── */
function tone(f, dur, type = 'sine', vol = 0.15, at = 0, slide = 0) {
  try {
    const c = ctx()
    const t = c.currentTime + 0.01 + at
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(c.destination)
    o.start(t)
    o.stop(t + dur + 0.02)
  } catch {}
}
function noise(dur, freq, q = 1, vol = 0.3, at = 0, type = 'bandpass') {
  try {
    const c = ctx()
    const t = c.currentTime + 0.01 + at
    const buf = c.createBuffer(1, Math.max(1, c.sampleRate * dur), c.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length)
    const src = c.createBufferSource()
    src.buffer = buf
    const f = c.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    const g = c.createGain()
    g.gain.value = vol
    src.connect(f).connect(g).connect(c.destination)
    src.start(t)
  } catch {}
}
export const sfx = {
  tick: () => tone(1400 + Math.random() * 300, 0.04, 'square', 0.04),
  reelStop: () => (tone(220, 0.12, 'triangle', 0.18), noise(0.05, 1800, 1, 0.15)),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.16, i * 0.1)),
  jackpot: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.4, 'square', 0.07, i * 0.09)),
  lose: () => tone(330, 0.35, 'triangle', 0.12, 0, -140),
  dartThrow: () => noise(0.18, 2400, 0.8, 0.18),
  dartHit: () => (noise(0.06, 900, 1.2, 0.5), tone(140, 0.12, 'sine', 0.25)),
  clack: (v = 1) => (tone(2100, 0.05, 'sine', 0.12 * v), noise(0.03, 3500, 2, 0.2 * v)),
  pocket: () => (tone(160, 0.2, 'sine', 0.25, 0, -60), noise(0.12, 500, 1, 0.2)),
  flip: () => noise(0.12, 1600, 0.7, 0.25),
  ding: () => tone(1320, 0.5, 'sine', 0.12),
  click: () => tone(900, 0.05, 'sine', 0.08),
  whooshSoft: () => noise(0.7, 900, 0.6, 0.15),
  splash: () => (noise(0.5, 700, 0.5, 0.25), noise(0.3, 2500, 1, 0.08, 0.1)),
}
// 🍖 지글지글 (고기가 그릴에 있는 동안 계속)
let sizzle = null
export function setSizzle(level) {
  try {
    const c = ctx()
    if (!sizzle) {
      const len = 2
      const buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() < 0.02 ? (Math.random() * 2 - 1) : (Math.random() * 2 - 1) * 0.25
      const src = c.createBufferSource()
      src.buffer = buf
      src.loop = true
      const hp = c.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 2500
      const g = c.createGain()
      g.gain.value = 0
      src.connect(hp).connect(g).connect(c.destination)
      src.start()
      sizzle = { src, g }
    }
    sizzle.g.gain.setTargetAtTime(Math.min(0.5, level * 0.12), c.currentTime, 0.15)
    if (level <= 0) {
      const z = sizzle
      sizzle = null
      setTimeout(() => {
        try {
          z.src.stop()
        } catch {}
      }, 600)
    }
  } catch {}
}
