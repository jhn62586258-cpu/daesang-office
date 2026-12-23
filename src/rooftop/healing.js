// 🌨️ v32 겨울 힐링 공간 — 🐶🐱 옥상 펫 · 🌠 별똥별 소원 데이터
//
// Firebase Realtime Database
//   /roof_stars/{id}   🌠 별똥별 소원 { by(≤20), text(1~40), x(0~1), y(0~1), at }
//   (🐶 강아지 · 🐱 고양이는 시간 기준으로 모두에게 같은 길을 산책하고, 쓰다듬기 · 간식 반응은 내 화면에서만 보여요)
import { useStore } from '../store'
import { dbOn, dbSet, newKey } from '../db'
import { CAMP } from './layout'

/* ───────── 🐶🐱 펫 ───────── */
export const PET_NAMES = { dog: '골디', cat: '호떡이' }
// 지금 위치 (3D 장면이 매 프레임 갱신 → HUD가 가까운지 판단)
export const petLive = {
  dog: { x: CAMP.x - 1.8, z: CAMP.z, rot: 0 },
  cat: { x: CAMP.x + 1.25, z: CAMP.z + 1.0, rot: 0 },
}
// 반응 상태 (내 화면) — follow: 이 시각까지 나를 따라다님 · react: 'happy' | 'loaf' | 'aegyo'
export const petState = {
  dog: { follow: 0, react: null, until: 0, hearts: 0 },
  cat: { follow: 0, react: null, until: 0, hearts: 0 },
}
// 🐶 골디: 캠프파이어 주변 눈밭을 빙글빙글 뛰어놀기 (v33)
const C = CAMP
export const DOG_PATH = [
  [C.x - 1.85, C.z - 0.75],
  [C.x - 1.7, C.z + 1.15],
  [C.x - 0.2, C.z + 1.45],
  [C.x + 1.9, C.z + 0.95],
  [C.x + 2.45, C.z - 0.35],
  [C.x + 1.3, C.z - 1.05],
  [C.x - 0.5, C.z - 1.1],
]
// 🐱 호떡이: 캠프파이어 옆 방석에서 식빵 굽다가 가끔 산책
export const CAT_CUSHION = { x: C.x + 1.25, z: C.z + 1.0 }
export const CAT_PATH = [
  [CAT_CUSHION.x, CAT_CUSHION.z],
  [C.x + 2.2, C.z + 0.2],
  [C.x + 1.6, C.z - 0.95],
  [C.x + 2.3, C.z + 0.55],
  [CAT_CUSHION.x, CAT_CUSHION.z],
]
// 길 위의 시간 t(초) → 위치 (각 지점에서 pause초 쉬어 감) · 모두에게 같은 시계(Date.now) 사용
export function pathAt(pts, speed, pause, t) {
  const segs = []
  let total = 0
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    const L = Math.hypot(b[0] - a[0], b[1] - a[1])
    segs.push({ a, b, L, walk: L / speed })
    total += L / speed + pause
  }
  let k = ((t % total) + total) % total
  for (const s of segs) {
    if (k < s.walk) {
      const f = k / s.walk
      return { x: s.a[0] + (s.b[0] - s.a[0]) * f, z: s.a[1] + (s.b[1] - s.a[1]) * f, rot: Math.atan2(s.b[0] - s.a[0], s.b[1] - s.a[1]), moving: true }
    }
    k -= s.walk
    if (k < pause) return { x: s.b[0], z: s.b[1], rot: Math.atan2(s.b[0] - s.a[0], s.b[1] - s.a[1]), moving: false, sniff: true }
    k -= pause
  }
  const a = pts[0]
  return { x: a[0], z: a[1], rot: 0, moving: false }
}
// 🐱 1분 주기: 0~38초 방석에서 식빵 · 나머지는 산책
export function catAt(t) {
  const c = ((t % 60) + 60) % 60
  if (c < 38) return { x: CAT_CUSHION.x, z: CAT_CUSHION.z, rot: -Math.PI * 0.75, moving: false, loaf: true }
  return pathAt(CAT_PATH, 0.45, 1.2, c - 38)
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
    const loafing = s.react === 'loaf' || catAt(Date.now() / 1000).loaf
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
        : `🍞 ${PET_NAMES.cat}가 모닥불 옆에서 식빵을 구우며 골골송~`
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
