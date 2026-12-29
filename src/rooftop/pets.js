// 🐶🐱 v54 다마고치 '골디 & 호떡이 키우기' — 전 직원 공동 육성 (Firebase 실시간 공유)
//
//   /roof_pets/{dog|cat}   { full, clean, mood (0~100, t 시점 값), t, xp, eat(at), pat(at), walk: { sk, by, until } }
//   /roof_pets/poop/{id}   치운 응가 { by, at }   (응가는 시간표로 모두에게 같은 자리에 생김: id = 펫_칸번호)
//   /roof_pets/log/{l0~l29} 돌봄 일지 { t, at }  (30칸을 돌려 씀 → 쌓이지 않음)
//   게이지는 시간이 지나면 조금씩 줄어듦 (마지막 저장 시각 t 기준으로 모두가 같은 값을 계산)
import { useStore } from '../store'
import { dbOn, dbUpdate, dbSet, dbRemove } from '../db'
import { getSessionKey } from '../net'
import { PETCORNER } from './layout'
import { PET_NAMES, bark, meow } from './healing'

export const PETS = ['dog', 'cat']
export const LEVELS = [
  { lv: 1, name: '아기', need: 0 },
  { lv: 2, name: '쑥쑥이', need: 150 },
  { lv: 3, name: '왕관 쓴 대장', need: 450 },
]
export const levelOf = (xp) => (xp >= LEVELS[2].need ? LEVELS[2] : xp >= LEVELS[1].need ? LEVELS[1] : LEVELS[0])
// 1분에 줄어드는 양
const DECAY = { full: 1 / 4, clean: 1 / 10, mood: 1 / 5 }
const BASE = { full: 70, clean: 85, mood: 75, t: 0, xp: 0 }
const clamp = (v) => Math.max(0, Math.min(100, v))
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d)

/* ───────── 응가 시간표: 펫마다 25분에 1개, 최근 2시간 것만 ───────── */
const POOP_MS = 25 * 60 * 1000
const POOP_SPOTS = [
  [9.35, 6.7], [10.55, 6.45], [11.3, 7.2], [12.35, 6.55], [13.1, 7.1], [9.7, 8.45], [12.6, 8.5], [13.95, 8.3], [10.95, 8.75], [11.9, 6.3],
]
export function poopsAt(now, cleaned) {
  const out = []
  for (const [pi, pet] of PETS.entries()) {
    const off = pi * 11 * 60 * 1000
    const cur = Math.floor((now - off) / POOP_MS)
    for (let s = cur - 2; s <= cur; s++) {
      const id = `${pet}_${s}`
      if (cleaned[id]) continue
      const h = Math.abs((s * 2654435761 + pi * 97) | 0)
      const [x, z] = POOP_SPOTS[h % POOP_SPOTS.length]
      out.push({ id, pet, x: x + ((h >> 4) % 7) * 0.03 - 0.09, z: z + ((h >> 7) % 7) * 0.03 - 0.09, at: s * POOP_MS + off })
    }
  }
  // 같은 자리 겹침 방지
  const seen = new Set()
  return out.filter((p) => {
    const k = Math.round(p.x * 4) + ':' + Math.round(p.z * 4)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/* ───────── 데이터 구독 ───────── */
let started = false
export function initPets() {
  if (started) return
  started = true
  dbOn('roof_pets', (v) => {
    const prev = useStore.getState().petsDb
    const val = v && typeof v === 'object' ? v : {}
    useStore.getState().set({ petsDb: val })
    // 새 돌봄 일지 중 응가 · 레벨업은 옥상에 있는 모두에게 알림
    const fresh = Object.values(val.log || {}).filter((e) => e && e.at > Date.now() - 8000 && e.n && !(prev?.log && Object.values(prev.log).some((x) => x && x.at === e.at && x.t === e.t)))
    if (prev && useStore.getState().floor === 'rooftop') for (const e of fresh) toast(e.t)
  })
}
let toastT = null
function toast(t) {
  useStore.getState().set({ petMsg: t })
  clearTimeout(toastT)
  toastT = setTimeout(() => useStore.getState().set({ petMsg: null }), 3600)
}

// 지금 게이지 값 (시간 경과 반영)
export function petStats(db, pet, now = Date.now()) {
  const p = (db && db[pet]) || {}
  const t = num(p.t, now)
  const mins = Math.max(0, (now - t) / 60000)
  const poops = poopsAt(now, (db && db.poop) || {}).filter((x) => x.pet === pet).length
  return {
    full: clamp(num(p.full, BASE.full) - mins * DECAY.full),
    cleanBase: clamp(num(p.clean, BASE.clean) - mins * DECAY.clean),
    clean: clamp(num(p.clean, BASE.clean) - mins * DECAY.clean - poops * 8),
    mood: clamp(num(p.mood, BASE.mood) - mins * DECAY.mood),
    xp: Math.max(0, num(p.xp, 0)),
    poops,
    eat: num(p.eat, 0),
    pat: num(p.pat, 0),
    walk: p.walk && typeof p.walk === 'object' && num(p.walk.until, 0) > now ? { sk: String(p.walk.sk || ''), by: String(p.walk.by || '').slice(0, 20), until: num(p.walk.until, 0) } : null,
  }
}

const myName = () => {
  const me = useStore.getState().me
  return me ? `${me.name} ${me.title || ''}`.trim().slice(0, 20) : '누군가'
}
const hhmm = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
function writeLog(t, notify = false) {
  const at = Date.now()
  const slot = 'l' + (Math.floor(at / 1000) % 30)
  return dbSet(`roof_pets/log/${slot}`, { t: `${hhmm()} ${t}`.slice(0, 80), at, ...(notify ? { n: 1 } : {}) }).catch(fail)
}
function fail(err) {
  console.warn('[펫 키우기] 저장 실패 — database.rules.json 의 roof_pets 규칙을 확인해 주세요', err)
  toast('🔒 펫 돌봄 저장이 서버 규칙에 막혀 있어요 (Firebase 규칙 게시 필요)')
}

// 게이지 변경 (지금 값에 더해서 저장) + 경험치 + 레벨업 알림
async function bump(pet, d, xpGain, extra = {}) {
  const db = useStore.getState().petsDb || {}
  const s = petStats(db, pet)
  const now = Date.now()
  const before = levelOf(s.xp)
  const xp = s.xp + xpGain
  const patch = {
    full: Math.round(clamp(s.full + (d.full || 0))),
    clean: Math.round(clamp(s.cleanBase + (d.clean || 0))),
    mood: Math.round(clamp(s.mood + (d.mood || 0))),
    t: now,
    xp,
    ...extra,
  }
  // 내 화면 먼저
  useStore.getState().set({ petsDb: { ...db, [pet]: { ...(db[pet] || {}), ...patch } } })
  await dbUpdate(`roof_pets/${pet}`, patch).catch(fail)
  const after = levelOf(xp)
  if (after.lv > before.lv) writeLog(`🎉 ${PET_NAMES[pet]}가 Lv.${after.lv} ${after.name}(으)로 성장했어요!`, true)
}

/* ───────── 돌봄 액션 ───────── */
const cool = {}
function cooled(key, ms) {
  const now = Date.now()
  if (cool[key] && now - cool[key] < ms) return false
  cool[key] = now
  return true
}
export function feedPet(pet) {
  const s = petStats(useStore.getState().petsDb, pet)
  if (!cooled('feed' + pet, 8000)) return toast('🍖 방금 밥을 줬어요 — 천천히 먹고 있어요')
  if (s.full >= 98) return toast(`😋 ${PET_NAMES[pet]}는 배가 빵빵해요! 조금 이따 주세요`)
  bump(pet, { full: 25, mood: 5 }, 10, { eat: Date.now() })
  writeLog(`${myName()}님이 ${pet === 'dog' ? '간식을 주었어요 🦴' : '츄르를 주었어요 🐟'}`)
  pet === 'dog' ? bark() : meow()
  toast(pet === 'dog' ? `🍖 사료가 차르르~ ${PET_NAMES.dog}가 달려와 냠냠!` : `🐟 ${PET_NAMES.cat}가 밥그릇으로 쪼르르~ 냠냠!`)
}
export function patPet(pet) {
  if (!cooled('pat' + pet, 2500)) return
  bump(pet, { mood: 8 }, 4, { pat: Date.now() })
  if (cooled('patlog' + pet, 60000)) writeLog(`${myName()}님이 ${PET_NAMES[pet]}를 쓰다듬었어요 👋`)
  pet === 'dog' ? bark() : meow()
}
export function walkPet(pet) {
  const s = petStats(useStore.getState().petsDb, pet)
  const sk = getSessionKey()
  if (s.walk && s.walk.sk !== sk) return toast(`🦮 ${s.walk.by}님이 ${PET_NAMES[pet]}와 산책 중이에요`)
  if (s.walk && s.walk.sk === sk) {
    // 산책 그만하기
    dbUpdate(`roof_pets/${pet}`, { walk: null }).catch(fail)
    return toast(`🏠 ${PET_NAMES[pet]}가 쉼터로 돌아가요`)
  }
  const until = Date.now() + 60000
  bump(pet, { mood: 15, full: -3 }, 15, { walk: { sk, by: myName(), until } })
  writeLog(`${myName()}님이 ${PET_NAMES[pet]}와 산책을 나갔어요 🦮`)
  toast(`🦮 1분 동안 ${PET_NAMES[pet]}가 졸졸 따라와요! 옥상을 함께 걸어 보세요`)
}
export function cleanPoop(p) {
  const db = useStore.getState().petsDb || {}
  if (db.poop && db.poop[p.id]) return
  const now = Date.now()
  useStore.getState().set({ petsDb: { ...db, poop: { ...(db.poop || {}), [p.id]: { by: myName(), at: now } } } })
  dbSet(`roof_pets/poop/${p.id}`, { by: myName(), at: now }).catch(fail)
  // 오래된 기록 정리 (3시간 지난 칸)
  for (const [id, v] of Object.entries(db.poop || {})) if (!v || v.at < now - 3 * 3600 * 1000) dbRemove(`roof_pets/poop/${id}`).catch(() => {})
  bump(p.pet, { clean: 15, mood: 3 }, 8)
  writeLog(`${myName()}님이 응가를 치웠습니다! 💩✨`, true)
}

// 🦮 산책 중이면 따라갈 위치 (나 또는 동료)
export function walkTarget(pet) {
  const s = petStats(useStore.getState().petsDb, pet)
  if (!s.walk) return null
  if (s.walk.sk === getSessionKey()) return { me: true }
  const r = useStore.getState().remotes?.[s.walk.sk]
  if (!r || r.floor !== 'rooftop') return null
  return { x: r.x, z: r.z }
}
export const BOWL = { dog: { x: PETCORNER.cushion.x - 0.9, z: PETCORNER.cushion.z + 0.55 }, cat: { x: PETCORNER.cushion.x - 0.62, z: PETCORNER.cushion.z + 0.55 } }

// 3D 펫이 매 프레임 묻는 '공동 육성' 지시: 산책(누구를 따라갈지) · 밥 먹으러 가기 · 쓰다듬기 하트
const seenPat = { dog: 0, cat: 0 }
export function sharedDrive(pet, ps) {
  const db = useStore.getState().petsDb
  const p = db && db[pet]
  if (!p) return null
  const now = Date.now()
  const pat = num(p.pat, 0)
  if (pat > seenPat[pet]) {
    if (seenPat[pet] || now - pat < 4000) {
      const n = performance.now()
      ps.hearts = n
      ps.react = pet === 'dog' ? 'happy' : 'aegyo'
      ps.until = n + 2400
    }
    seenPat[pet] = pat
  }
  const w = p.walk
  if (w && typeof w === 'object' && num(w.until, 0) > now) {
    if (w.sk === getSessionKey()) return { walk: 'me' }
    const r = useStore.getState().remotes?.[w.sk]
    if (r && r.floor === 'rooftop') return { walk: { x: r.x, z: r.z } }
  }
  if (now - num(p.eat, 0) < 9000) return { eat: BOWL[pet] }
  return null
}
