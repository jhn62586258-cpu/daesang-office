// 🌨️ v32 겨울 힐링 공간 — 🐶🐱 옥상 펫 · 🌠 별똥별 소원 데이터
//
// Firebase Realtime Database
//   /roof_stars/{id}   🌠 별똥별 소원 { by(≤20), text(1~40), x(0~1), y(0~1), at }
//   (🐶 강아지 · 🐱 고양이는 시간 기준으로 모두에게 같은 길을 산책하고, 쓰다듬기 · 간식 반응은 내 화면에서만 보여요)
import { useStore } from '../store'
import { dbOn, dbSet, newKey } from '../db'
import { PETCORNER } from './layout'

/* ───────── 🐶🐱 펫 ───────── */
export const PET_NAMES = { dog: '골디', cat: '호떡이' }
// 지금 위치 (3D 장면이 매 프레임 갱신 → HUD가 가까운지 판단)
export const petLive = {
  dog: { x: PETCORNER.cushion.x, z: PETCORNER.cushion.z, rot: 0 },
  cat: { x: PETCORNER.tower.x, z: PETCORNER.tower.z, rot: 0 },
}
// 반응 상태 (내 화면) — follow: 이 시각까지 나를 따라다님 · react: 'happy' | 'loaf' | 'aegyo'
export const petState = {
  dog: { follow: 0, react: null, until: 0, hearts: 0 },
  cat: { follow: 0, react: null, until: 0, hearts: 0 },
}
// 🐱🐶 v43 캣타워 & 낮잠 코너 — 버튼 없이도 모두에게 같은 시간표로 낮잠 · 뒹굴 · 산책 (Date.now 기준)
const PC = PETCORNER
export const TOWER_TOP = 1.45 // 캣타워 꼭대기 방석 높이
export const HAMMOCK_Y = 0.52 // 낮잠 해먹 높이
const lerp = (a, b, k) => a + (b - a) * k
const ease = (k) => k * k * (3 - 2 * k)
const walk = (a, b, k, y0 = 0, y1 = 0) => ({ x: lerp(a.x, b.x, ease(k)), z: lerp(a.z, b.z, ease(k)), y: lerp(y0, y1, ease(k)) + Math.sin(k * Math.PI) * (y0 !== y1 ? 0.25 : 0), rot: Math.atan2(b.x - a.x, b.z - a.z), moving: true, state: 'walk' })
// 🐱 호떡이 72초: 캣타워 꼭대기 식빵 낮잠 → 해먹 낮잠(살랑) → 방석에서 발라당 뒹굴 → 다시 캣타워
export function catAt(t) {
  const c = ((t % 72) + 72) % 72
  const T = PC.tower
  const H = PC.hammock
  const C2 = PC.cushion2
  if (c < 22) return { x: T.x, z: T.z, y: TOWER_TOP, rot: 0.3, moving: false, loaf: true, state: 'loaf' }
  if (c < 26) return walk(T, H, (c - 22) / 4, TOWER_TOP, HAMMOCK_Y)
  if (c < 46) return { x: H.x, z: H.z, y: HAMMOCK_Y, rot: Math.PI / 2, moving: false, loaf: true, state: 'hammock' }
  if (c < 50) return walk(H, C2, (c - 46) / 4, HAMMOCK_Y, 0.06)
  if (c < 62) return { x: C2.x, z: C2.z, y: 0.06, rot: -0.6, moving: false, state: 'roll' }
  return walk(C2, T, (c - 62) / 10, 0.06, TOWER_TOP)
}
// 🐶 골디 60초: 큰 방석에서 쿨쿨(꼬리 탁탁) → 배 보이며 뒹굴 → 코너 한 바퀴 산책 → 방석으로
const DOG_LOOP = [
  { x: PC.cushion.x, z: PC.cushion.z },
  { x: PC.cushion.x + 1.2, z: 6.75 },
  { x: 11.0, z: 6.6 },
  { x: 9.0, z: 6.85 },
  { x: 10.6, z: 7.0 },
  { x: PC.cushion.x, z: PC.cushion.z },
]
export function dogAt(t) {
  const c = ((t % 60) + 60) % 60
  const D = PC.cushion
  if (c < 28) return { x: D.x, z: D.z, y: 0.08, rot: -2.2, moving: false, state: 'sleep' }
  if (c < 36) return { x: D.x, z: D.z, y: 0.08, rot: -2.2, moving: false, state: 'roll' }
  if (c < 56) {
    const k = (c - 36) / 20
    const n = DOG_LOOP.length - 1
    const f = k * n
    const i = Math.min(n - 1, Math.floor(f))
    const a = DOG_LOOP[i]
    const b = DOG_LOOP[i + 1]
    const kk = f - i
    return { x: lerp(a.x, b.x, kk), z: lerp(a.z, b.z, kk), y: 0, rot: Math.atan2(b.x - a.x, b.z - a.z), moving: true, state: 'walk' }
  }
  return { x: D.x, z: D.z, y: 0.08, rot: -2.2 + (c - 56) * 1.6, moving: false, state: 'sit' } // 빙글 돌고 눕기
}
let petMsgT = null
function petMsg(text) {
  useStore.getState().set({ petMsg: text })
  clearTimeout(petMsgT)
  petMsgT = setTimeout(() => useStore.getState().set({ petMsg: null }), 3600)
}
// 🐾 쓰다듬기 · 🦴 간식 주기
export function petAct(pet, kind) {
  const s = petState[pet]
  const now = performance.now()
  if (pet === 'dog') {
    s.react = 'happy'
    s.until = now + (kind === 'treat' ? 3200 : 2200)
    s.follow = now + (kind === 'treat' ? 15000 : 9000)
    s.hearts = now
    bark()
    petMsg(kind === 'treat' ? `🦴 ${PET_NAMES.dog}가 간식을 냠냠! 꼬리를 붕붕 흔들며 졸졸 따라와요` : `🐾 ${PET_NAMES.dog}가 꼬리를 살랑살랑~ 신나서 따라다녀요`)
  } else {
    const loafing = s.react === 'loaf' || !!catAt(Date.now() / 1000).loaf
    s.react = kind === 'treat' || !loafing ? 'aegyo' : 'loaf'
    s.until = now + (s.react === 'aegyo' ? 3600 : 9000)
    s.hearts = now
    if (s.react === 'aegyo') s.follow = now + 2200 // 다가와서 몸을 비비고
    meow()
    petMsg(
      s.react === 'aegyo'
        ? kind === 'treat'
          ? `🐟 ${PET_NAMES.cat}가 츄르를 먹고 발라당~ 애교 부려요`
          : `🐱 ${PET_NAMES.cat}가 머리를 부비부비~ 발라당 누워요`
        : `🍞 ${PET_NAMES.cat}가 캣타워에서 식빵을 구우며 골골송~`
    )
  }
}

/* ───────── 🌠 별똥별 소원 ───────── */
const sv = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '')
const num01 = (v) => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(1, v)) : Math.random())
let started = false
export function initHealing() {
  if (started) return
  started = true
  dbOn(
    'roof_stars',
    (v) => {
      const list = Object.entries(v || {})
        .map(([id, e]) => (e && typeof e.text === 'string' ? { id, by: sv(e.by, 20), text: sv(e.text, 40), x: num01(e.x), y: num01(e.y), at: typeof e.at === 'number' ? e.at : 0 } : null))
        .filter(Boolean)
        .sort((a, b) => a.at - b.at)
        .slice(-300)
      useStore.getState().set({ roofStars: list })
    },
    { last: 300 }
  )
}
export async function makeWish(text, x, y) {
  const me = useStore.getState().me
  const id = newKey()
  await dbSet(`roof_stars/${id}`, {
    by: me ? `${me.name} ${me.title || ''}`.trim().slice(0, 20) : '',
    text: String(text).trim().slice(0, 40),
    x: Math.round(Math.max(0, Math.min(1, x)) * 1000) / 1000,
    y: Math.round(Math.max(0, Math.min(1, y)) * 1000) / 1000,
    at: Date.now(),
  })
  return id
}

/* ───────── 효과음 ───────── */
let actx = null
function tone(f, d = 0.15, type = 'triangle', vol = 0.07, f2, delay = 0) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)()
    const t = actx.currentTime + 0.01 + delay
    const o = actx.createOscillator()
    const g = actx.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(g).connect(actx.destination)
    o.start(t)
    o.stop(t + d + 0.03)
  } catch {}
}
export function bark() {
  tone(520, 0.09, 'square', 0.05, 300)
  tone(560, 0.1, 'square', 0.05, 320, 0.16)
}
export function meow() {
  tone(700, 0.42, 'sine', 0.06, 980)
  tone(980, 0.25, 'sine', 0.03, 620, 0.38)
}
export function chime() {
  ;[880, 1175, 1568, 2093].forEach((f, i) => tone(f, 0.5, 'sine', 0.05, null, i * 0.08))
}
export function sparkleSfx() {
  ;[1568, 2093, 2637].forEach((f, i) => tone(f, 0.35, 'triangle', 0.04, null, i * 0.06))
}
export function crackle() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)()
    const n = Math.floor(actx.sampleRate * 0.04)
    const b = actx.createBuffer(1, n, actx.sampleRate)
    const d = b.getChannelData(0)
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3)
    const s = actx.createBufferSource()
    const g = actx.createGain()
    const f = actx.createBiquadFilter()
    f.type = 'highpass'
    f.frequency.value = 1200
    g.gain.value = 0.05 + Math.random() * 0.06
    s.buffer = b
    s.connect(f).connect(g).connect(actx.destination)
    s.start()
  } catch {}
}
// 🍡 마시멜로 굽기: 18초마다 한 개 (0~1: 하양 → 노릇 → 갈색)
export const MALLOW_CYCLE = 18
export const mallowK = (t) => Math.min(1, (((t % MALLOW_CYCLE) + MALLOW_CYCLE) % MALLOW_CYCLE) / (MALLOW_CYCLE - 3))
