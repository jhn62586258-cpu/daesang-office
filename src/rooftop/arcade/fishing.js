// 🎣 옥상 낚시터 — 어종 · 확률 · 도감 · 비밀 쪽지 병
//
// Firebase Realtime Database
//   /arcade_best/fish/{이름}          🏆 대물 랭킹 (가장 큰 물고기 cm) — arcade.js 공통 구조
//   /fish_dex/{이름}/{어종}           📖 내 도감 { n(잡은 수), best(최대 cm), at }
//   /fish_bottles/{id}                🍾 비밀 쪽지 병 { by, text(≤40), at } — 병을 낚은 사람이 읽고, 다음 사람에게 새 쪽지를 남겨요
import { useStore } from '../../store'
import { dbOn, dbSet, newKey } from '../../db'

// w: 출현 가중치 · min/max: 크기(cm) · win: 챔질 허용 시간(ms) · pull: 릴 감을 때 당기는 힘 · kind: fish | junk | bottle
export const FISH = [
  { id: 'minnow', e: '🐟', n: '송사리', min: 3, max: 9, w: 22, win: 950, pull: 18, star: 1 },
  { id: 'shrimp', e: '🦐', n: '민물새우', min: 2, max: 7, w: 9, win: 950, pull: 12, star: 1 },
  { id: 'crucian', e: '🐟', n: '붕어', min: 12, max: 38, w: 20, win: 850, pull: 30, star: 2 },
  { id: 'mandarin', e: '🐠', n: '쏘가리', min: 18, max: 55, w: 13, win: 760, pull: 42, star: 3 },
  { id: 'carp', e: '🎏', n: '잉어', min: 30, max: 88, w: 10, win: 700, pull: 52, star: 3 },
  { id: 'catfish', e: '🐡', n: '메기', min: 35, max: 105, w: 6, win: 620, pull: 62, star: 4 },
  { id: 'golden', e: '✨', n: '황금 잉어', min: 70, max: 130, w: 2.2, win: 520, pull: 74, star: 5, gold: true },
  { id: 'boot', e: '👢', n: '낡은 장화', w: 6, win: 1100, pull: 8, kind: 'junk' },
  { id: 'can', e: '🥫', n: '빈 깡통', w: 4.5, win: 1100, pull: 6, kind: 'junk' },
  { id: 'bottle', e: '🍾', n: '비밀 쪽지 병', w: 3, win: 1000, pull: 10, kind: 'bottle' },
]
export const fishById = (id) => FISH.find((f) => f.id === id)

// 멀리 던질수록(power 0~1) 큰 녀석이 조금 더 잘 물어요
export function rollCatch(power = 0.5) {
  const ws = FISH.map((f) => f.w * (f.kind ? 1 : 1 + (f.star - 2) * 0.12 * power))
  let x = Math.random() * ws.reduce((a, b) => a + b, 0)
  let f = FISH[0]
  for (let i = 0; i < FISH.length; i++) {
    x -= ws[i]
    if (x <= 0) {
      f = FISH[i]
      break
    }
  }
  if (f.kind) return { f, size: 0 }
  // 작은 쪽이 흔하고 큰 쪽은 드물게 · 던진 거리 보너스 최대 +8%
  const k = Math.pow(Math.random(), 1.8)
  const size = Math.round((f.min + (f.max - f.min) * k) * (1 + power * 0.08) * 10) / 10
  return { f, size }
}

/* ───────── 📖 도감 · 🍾 쪽지 병 ───────── */
const meWho = () => {
  const me = useStore.getState().me
  return me ? String(me.name).replace(/[.#$/[\]\s]/g, '').slice(0, 20) : ''
}
const meBy = () => {
  const me = useStore.getState().me
  return me ? `${me.name} ${me.title || ''}`.trim().slice(0, 30) : ''
}
let dexOff = null
let dexWho = ''
export function watchDex() {
  const who = meWho()
  if (!who || (dexOff && dexWho === who)) return
  if (dexOff) dexOff()
  dexWho = who
  dexOff = dbOn(`fish_dex/${who}`, (v) => {
    const out = {}
    for (const [id, e] of Object.entries(v || {})) if (e && typeof e.n === 'number') out[id] = { n: e.n, best: typeof e.best === 'number' ? e.best : 0 }
    useStore.getState().set({ fishDex: out })
  })
}
export async function addToDex(f, size) {
  const who = meWho()
  if (!who) return
  const cur = (useStore.getState().fishDex || {})[f.id] || { n: 0, best: 0 }
  await dbSet(`fish_dex/${who}/${f.id}`, { n: cur.n + 1, best: Math.max(cur.best, size || 0), at: Date.now() })
}
let bottlesOn = false
export function watchBottles() {
  if (bottlesOn) return
  bottlesOn = true
  dbOn(
    'fish_bottles',
    (v) => {
      const list = Object.entries(v || {})
        .map(([id, e]) => (e && typeof e.text === 'string' && e.text.trim() ? { id, by: String(e.by || '').slice(0, 30), text: e.text.slice(0, 40), at: e.at || 0 } : null))
        .filter(Boolean)
        .sort((a, b) => a.at - b.at)
      useStore.getState().set({ fishBottles: list })
    },
    { last: 40 }
  )
}
// 다른 사람이 남긴 쪽지 중 하나 (없으면 기본 쪽지)
const DEFAULT_NOTES = [
  '오늘 퇴근길엔 하늘 한 번 보기 ☁️',
  '마감은 다가오지만 당신은 잘하고 있어요 💪',
  '이 병을 주운 사람, 오늘 커피 한 잔 쏘기 ☕ (농담)',
  '도면 저장했나요? Ctrl+S 한 번 더! 💾',
  '옥상 텃밭 물 주는 거 잊지 마세요 🌱',
]
export function pickBottle() {
  const me = meBy()
  const list = (useStore.getState().fishBottles || []).filter((b) => b.by !== me)
  const recent = list.slice(-12) // 최근 쪽지 12개 중 하나
  if (recent.length) return recent[Math.floor(Math.random() * recent.length)]
  return { by: '옥상 낚시터 관리인', text: DEFAULT_NOTES[Math.floor(Math.random() * DEFAULT_NOTES.length)], at: 0 }
}
export const writeBottle = (text) => dbSet(`fish_bottles/${newKey()}`, { by: meBy(), text: String(text).trim().slice(0, 40), at: Date.now() })

/* ───────── 3D 연출용 (매 프레임 읽음) ───────── */
// phase: idle | charge | cast | wait | nibble | bite | reel | caught | lost · power 0~1 · tension 0~1
export const fishLive = { phase: 'idle', power: 0.5, tension: 0, at: 0 }
