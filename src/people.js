// v9 · 직원 근태 · 프로필(한 줄 TMI · 생일) · 칭찬 우체통 · 생일 축하 · 탕비실 재고
//
// Firebase Realtime Database 경로
//   /attendance/{직원이름}            근태 { type, from, to, dest?, until?, by, at }
//                                    type: annual(연차) | am(오전 반차) | pm(오후 반차) | quarter(반반차) | field(외근/현장)
//                                    from~to(YYYY-MM-DD, KST) 기간에만 표시 · 지나면 자동으로 사라진 것처럼 처리
//   /profiles/{직원이름}              { tmi, tmiAt, birthday: 'MM-DD', bdBy }
//   /praises/{id}                    💐 칭찬 { to, text, anon, from, fromTitle, coupon, at }
//   /birthday_wishes/{직원이름}/{id}   🎂 생일 축하 한마디 { text, from, fromTitle, year, at }
//   /pantry_stock/{품목키}             📦 탕비실 재고 부족 { low: true, by, at }  (채워지면 삭제)
//   /leave_calendar/{id}             📅 v16 연차 캘린더 { name, type, from, to, note?, by, at }  (관리부 화면에서 관리)
//                                    type: annual | am | pm | quarter | field | off(🏢 회사 휴무 · name 없음)
//   /leave_quota/{연도}/{직원이름}     📊 v17 그해 부여 연차 일수 (기본 15일 · 1월 1일마다 새 연도로 리셋)
//                                    오늘이 포함된 일정은 /attendance에 따로 적힌 근태가 없을 때 책상 팻말·이름표·인원 현황에 자동 반영
import { useStore } from './store'
import { dbOn, dbSet, dbRemove, newKey } from './db'
import { seats } from './layout'
import { kstToday, showAnnouncement } from './notes'
import { playChime } from './music'

const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '')
const n0 = (v) => (typeof v === 'number' && isFinite(v) ? v : 0)
const DATE = /^\d{4}-\d{2}-\d{2}$/
const MMDD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const HM = /^\d{2}:\d{2}$/

/* ───────── 근태 ───────── */
export const ATT = {
  annual: { e: '🏖️', l: '연차', leave: true, color: '#ff922b' },
  am: { e: '🌅', l: '오전 반차', leave: true, color: '#f59f00' },
  pm: { e: '🌇', l: '오후 반차', leave: true, color: '#e8590c' },
  quarter: { e: '⏱️', l: '반반차', leave: true, color: '#d9480f' },
  field: { e: '🚗', l: '외근/현장', leave: false, color: '#1c7ed6' },
}
export const ATT_KEYS = Object.keys(ATT)
export const attLabel = (a) => (a && ATT[a.type] ? `${ATT[a.type].e} ${ATT[a.type].l}` : '')
export const fieldText = (a) => `🚗 ${a.dest || '외근/현장'}${a.until ? ` (~${a.until})` : ''}`

function cleanAtt(v) {
  if (!v || typeof v !== 'object' || !ATT[v.type]) return null
  const today = kstToday()
  const from = DATE.test(v.from || '') ? v.from : today
  const to = DATE.test(v.to || '') ? v.to : from
  return { type: v.type, from, to, dest: s(v.dest, 20), until: HM.test(v.until || '') ? v.until : '', by: s(v.by, 20), at: n0(v.at) }
}
// 오늘(KST) 유효한 근태만
export function activeAtt(map, name) {
  const a = map[name]
  if (!a) return null
  const t = kstToday()
  return a.from <= t && t <= a.to ? a : null
}
export async function setAttendance(name, type, opt = {}) {
  const me = useStore.getState().me
  if (!type) return dbRemove(`attendance/${name}`)
  const today = kstToday()
  const from = DATE.test(opt.from || '') ? opt.from : today
  let to = DATE.test(opt.to || '') ? opt.to : from
  if (to < from) to = from
  const v = { type, from, to, by: me ? me.name : '', at: Date.now() }
  if (type === 'field') {
    if (opt.dest) v.dest = String(opt.dest).trim().slice(0, 20)
    if (HM.test(opt.until || '')) v.until = opt.until
  }
  await dbSet(`attendance/${name}`, v)
}

/* ───────── 프로필: 한 줄 TMI · 생일 ───────── */
function cleanProfile(v) {
  if (!v || typeof v !== 'object') return null
  return { tmi: s(v.tmi, 30), tmiAt: n0(v.tmiAt), birthday: MMDD.test(v.birthday || '') ? v.birthday : '' }
}
const kstDayOf = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10)
// 오늘 남긴 한마디만 "오늘의 한마디"로 표시
export const todayTmi = (p) => (p && p.tmi && p.tmiAt && kstDayOf(p.tmiAt) === kstToday() ? p.tmi : '')
export async function saveTmi(name, text) {
  const t = String(text || '').trim().slice(0, 30)
  if (!t) {
    await dbRemove(`profiles/${name}/tmi`)
    await dbRemove(`profiles/${name}/tmiAt`)
    return
  }
  await dbSet(`profiles/${name}/tmi`, t)
  await dbSet(`profiles/${name}/tmiAt`, Date.now())
}
export async function saveBirthday(name, mmdd) {
  const me = useStore.getState().me
  if (!mmdd) {
    await dbRemove(`profiles/${name}/birthday`)
    return
  }
  if (!MMDD.test(mmdd)) throw new Error('bad date')
  await dbSet(`profiles/${name}/birthday`, mmdd)
  await dbSet(`profiles/${name}/bdBy`, me ? me.name : '')
}

// 생일: 오늘 / 이번 주(월~일, KST)
const kstDate = () => {
  const d = new Date(Date.now() + 9 * 3600e3)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}
export function birthdayState(mmdd) {
  if (!mmdd) return null
  const today = kstDate()
  const y = today.getUTCFullYear()
  const [m, d] = mmdd.split('-').map(Number)
  const bd = new Date(Date.UTC(y, m - 1, d))
  if (bd.getUTCMonth() !== m - 1) return null // 2/29 등 없는 날짜
  if (bd.getTime() === today.getTime()) return 'today'
  const dow = (today.getUTCDay() + 6) % 7 // 월=0
  const mon = today.getTime() - dow * 864e5
  if (bd.getTime() >= mon && bd.getTime() < mon + 7 * 864e5) return 'week'
  return null
}
export const bdText = (mmdd) => (mmdd ? `${Number(mmdd.slice(0, 2))}월 ${Number(mmdd.slice(3))}일` : '')

/* ───────── 🎂 생일 축하 한마디 ───────── */
export async function addBirthdayWish(name, text) {
  const me = useStore.getState().me
  const t = String(text || '').trim().slice(0, 60)
  if (!t) throw new Error('empty')
  await dbSet(`birthday_wishes/${name}/${newKey()}`, { text: t, from: me.name, fromTitle: me.title || '', year: Number(kstToday().slice(0, 4)), at: Date.now() })
}

/* ───────── 💐 칭찬 우체통 & ☕ 커피 쿠폰 ───────── */
function cleanPraise(id, v) {
  if (!v || typeof v !== 'object' || typeof v.text !== 'string' || !v.to) return null
  return { id, to: s(v.to, 20), text: s(v.text, 80), anon: !!v.anon, from: v.anon ? '' : s(v.from, 20), fromTitle: v.anon ? '' : s(v.fromTitle, 10), coupon: !!v.coupon, at: n0(v.at) }
}
export async function sendPraise({ to, text, anon, coupon }) {
  const me = useStore.getState().me
  const t = String(text || '').trim().slice(0, 80)
  if (!t) throw new Error('empty')
  const v = { to, text: t, anon: !!anon, coupon: !!coupon, at: Date.now() }
  if (!anon) Object.assign(v, { from: me.name, fromTitle: me.title || '' })
  await dbSet(`praises/${newKey()}`, v)
}
export const praiseFrom = (p) => (p.anon ? '익명의 동료' : `${p.from} ${p.fromTitle}`.trim())

/* ───────── 📦 탕비실 재고 ───────── */
export const STOCK_ITEMS = [
  { k: 'beans', e: '☕', l: '원두' },
  { k: 'capsule', e: '🟤', l: '커피 캡슐' },
  { k: 'snack', e: '🍪', l: '간식' },
  { k: 'tissue', e: '🧻', l: '휴지' },
  { k: 'water', e: '💧', l: '생수' },
  { k: 'cup', e: '🥤', l: '종이컵' },
  { k: 'milk', e: '🥛', l: '우유' },
  { k: 'tea', e: '🍵', l: '티백' },
]
export const stockItem = (k) => STOCK_ITEMS.find((i) => i.k === k)
export async function reportLow(k) {
  const me = useStore.getState().me
  await dbSet(`pantry_stock/${k}`, { low: true, by: `${me.name} ${me.title || ''}`.trim(), at: Date.now() })
}
export const restock = (k) => dbRemove(`pantry_stock/${k}`)

/* ───────── 구독 시작 ───────── */
export function initPeople() {
  dbOn('attendance', (v) => {
    const map = {}
    for (const [name, a] of Object.entries(v || {})) {
      const c = cleanAtt(a)
      if (c) map[name] = c
    }
    useStore.getState().set({ attendanceRaw: map })
    mergeAttendance()
  })
  dbOn('leave_quota', (v) => {
    // 📊 v17 연도별 부여 연차 { 2027: { 이름: 15 } }
    const q = {}
    for (const [y, m] of Object.entries(v || {})) {
      if (!/^\d{4}$/.test(y) || !m || typeof m !== 'object') continue
      q[y] = {}
      for (const [n, d] of Object.entries(m)) if (typeof d === 'number' && d >= 0 && d <= 60) q[y][n] = d
    }
    useStore.getState().set({ leaveQuota: q })
  })
  dbOn('leave_calendar', (v) => {
    const list = Object.entries(v || {})
      .map(([id, e]) => cleanLeave(id, e))
      .filter(Boolean)
      .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : a.at - b.at))
    useStore.getState().set({ leaves: list })
    mergeAttendance()
  })
  dbOn('profiles', (v) => {
    const map = {}
    for (const [name, p] of Object.entries(v || {})) {
      const c = cleanProfile(p)
      if (c) map[name] = c
    }
    useStore.getState().set({ profiles: map })
  })
  dbOn('birthday_wishes', (v) => {
    const map = {}
    const y = Number(kstToday().slice(0, 4))
    for (const [name, list] of Object.entries(v || {})) {
      map[name] = Object.entries(list || {})
        .map(([id, w]) => (w && typeof w.text === 'string' ? { id, text: s(w.text, 60), from: s(w.from, 20), fromTitle: s(w.fromTitle, 10), year: n0(w.year), at: n0(w.at) } : null))
        .filter((w) => w && w.year === y)
        .sort((a, b) => a.at - b.at)
    }
    useStore.getState().set({ bdayWishes: map })
  })
  // 칭찬: 처음 받은 목록은 기준점, 이후 나에게 온 새 칭찬만 알림
  let praiseBase = null
  dbOn(
    'praises',
    (v) => {
      const list = Object.entries(v || {})
        .map(([id, p]) => cleanPraise(id, p))
        .filter(Boolean)
        .sort((a, b) => b.at - a.at)
      useStore.getState().set({ praises: list })
      const newest = list.length ? list[0].at : 0
      if (praiseBase === null) {
        praiseBase = newest
        return
      }
      const me = useStore.getState().me
      const fresh = list.filter((p) => p.at > praiseBase)
      if (newest > praiseBase) praiseBase = newest
      const mine = me ? fresh.filter((p) => p.to === me.name) : []
      if (mine.length) {
        const p = mine[0]
        showAnnouncement({ kind: 'praise', text: `${p.coupon ? '☕ 커피 쿠폰과 함께 ' : ''}칭찬이 도착했어요: "${p.text}"`, sender: praiseFrom(p), at: p.at })
      }
    },
    { last: 300 }
  )
  // 재고: 새로 '부족' 신고된 품목만 전 직원에게 알림
  let stockBase = null
  dbOn('pantry_stock', (v) => {
    const map = {}
    for (const [k, it] of Object.entries(v || {})) {
      if (stockItem(k) && it && it.low) map[k] = { by: s(it.by, 30), at: n0(it.at) }
    }
    useStore.getState().set({ stock: map })
    const newest = Math.max(0, ...Object.values(map).map((x) => x.at))
    if (stockBase === null) {
      stockBase = newest
      return
    }
    const fresh = Object.entries(map).filter(([, x]) => x.at > stockBase)
    if (newest > stockBase) stockBase = newest
    if (fresh.length) {
      const [k, x] = fresh[0]
      const it = stockItem(k)
      showAnnouncement({ kind: 'stock', text: `${it.e} ${it.l} 부족해요!`, sender: `탕비실 재고 알림 · ${x.by}`, at: x.at })
    }
  })
  // 날짜가 바뀌면(자정) 근태·생일 표시 갱신
  let day = kstToday()
  setInterval(() => {
    if (kstToday() !== day) {
      day = kstToday()
      mergeAttendance()
      useStore.getState().set({ dayTick: day })
    }
  }, 60000)
}

// 기존 휴가 배지(vacations) = 오늘 유효한 연차·반차 + v7/v8의 /vacation_status
export function syncVacations() {
  const st = useStore.getState()
  const map = {}
  for (const [name, on] of Object.entries(st.legacyVacations || {})) if (on) map[name] = { type: 'annual', legacy: true }
  for (const name of Object.keys(st.attendance || {})) {
    const a = activeAtt(st.attendance, name)
    if (a && ATT[a.type].leave) map[name] = a
  }
  st.set({ vacations: map })
}

// 접속 중인 이름 목록
export function onlineNames(st) {
  const set = new Set()
  if (st.me) set.add(st.me.name)
  for (const r of Object.values(st.remotes)) if (r.name) set.add(r.name)
  return set
}

/* ───────── 우측 인원 현황: 정렬된 명단 ───────── */
const STATUS_NAME = { '💻': '업무중', '☕': '탕비실', '🚗': '외근/현장', '🏃': '칼퇴대기' }
// 0 접속 중 → 1 외근·현장 → 2 휴가(연차/반차/반반차) → 3 미접속
export function roster(st) {
  const online = new Set()
  const remoteBy = {}
  if (st.me) online.add(st.me.name)
  for (const r of Object.values(st.remotes)) {
    if (!r.name) continue
    online.add(r.name)
    remoteBy[r.name] = r
  }
  const names = seats.map((x) => x.name)
  for (const n of online) if (!names.includes(n)) names.push(n)
  const list = names.map((name, order) => {
    const seat = seats.find((x) => x.name === name)
    const isMe = st.me && st.me.name === name
    const r = remoteBy[name]
    const on = online.has(name)
    const att = activeAtt(st.attendance || {}, name)
    const legacy = !att && st.legacyVacations && st.legacyVacations[name] ? { type: 'annual', legacy: true } : null
    const a = att || legacy
    const myField = isMe && st.status.e === '🚗'
    const theirField = r && r.status === '🚗'
    const field = myField || theirField || (a && a.type === 'field')
    let rank = 3
    if (on && !field) rank = 0
    else if (field) rank = 1
    else if (a && ATT[a.type].leave) rank = 2
    const prof = (st.profiles || {})[name]
    const outing = myField ? st.outing : theirField ? r.outing : null
    return {
      name,
      title: seat ? seat.title : r ? r.title : st.me && isMe ? st.me.title : '',
      dept: seat ? seat.dept : '',
      idx: seat ? seats.indexOf(seat) : -1,
      order,
      on,
      isMe,
      rank,
      att: a,
      field: field ? { dest: (outing && outing.dest) || (a && a.dest) || '', until: (outing && outing.until) || (a && a.until) || '' } : null,
      mood: isMe ? st.mood.e : r ? r.mood : '',
      status: isMe ? `${st.status.e} ${st.status.l}` : r && r.status ? `${r.status} ${STATUS_NAME[r.status] || ''}`.trim() : '',
      tmi: todayTmi(prof),
      birthday: prof ? prof.birthday : '',
      bd: prof ? birthdayState(prof.birthday) : null,
      shirt: isMe ? st.me.shirt : r ? r.shirt : '#adb5bd',
    }
  })
  return list.sort((a, b) => a.rank - b.rank || (b.isMe ? 1 : 0) - (a.isMe ? 1 : 0) || a.order - b.order)
}

export { playChime }

/* ───────── 📅 v16 연차 캘린더 ───────── */
export const LEAVE_TYPES = { ...ATT, off: { e: '🏢', l: '회사 휴무', leave: false, color: '#e03131' } }
// 하루 차감량 (월별 사용 일수 집계)
export const LEAVE_DAYS = { annual: 1, am: 0.5, pm: 0.5, quarter: 0.25 }
function cleanLeave(id, v) {
  if (!v || typeof v !== 'object' || !LEAVE_TYPES[v.type] || !DATE.test(v.from || '')) return null
  const to = DATE.test(v.to || '') && v.to >= v.from ? v.to : v.from
  const name = s(v.name, 10)
  if (v.type !== 'off' && !name) return null
  const part = v.type === 'quarter' && (v.part === 'am' || v.part === 'pm') ? v.part : '' // v24: 반반차 오전/오후
  return { id, name, type: v.type, part, from: v.from, to, note: s(v.note, 30), by: s(v.by, 20), at: n0(v.at) }
}
export async function saveLeave({ id, name, type, part, from, to, note }) {
  const me = useStore.getState().me
  if (!LEAVE_TYPES[type] || !DATE.test(from || '')) throw new Error('bad leave')
  const end = DATE.test(to || '') && to >= from ? to : from
  const v = { type, from, to: end, by: me ? me.name : '', at: Date.now() }
  if (type !== 'off') v.name = String(name || '').slice(0, 10)
  const n = String(note || '').trim().slice(0, 30)
  if (n) v.note = n
  if (type === 'quarter' && (part === 'am' || part === 'pm')) v.part = part
  await dbSet(`leave_calendar/${id || newKey()}`, v)
}
export const removeLeave = (id) => dbRemove(`leave_calendar/${id}`)
// 날짜 문자열 하루씩 넘기기 (UTC 기준 계산이라 시간대 영향 없음)
export const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
// 직접 입력한 근태(/attendance)가 우선 · 없으면 오늘이 포함된 캘린더 일정을 근태로 사용
export function mergeAttendance() {
  const st = useStore.getState()
  const raw = st.attendanceRaw || {}
  const map = { ...raw }
  const t = kstToday()
  for (const e of st.leaves || []) {
    if (e.type === 'off' || !e.name || e.from > t || e.to < t) continue
    const cur = map[e.name]
    const curLive = cur && cur.to >= t // 오늘이거나 앞으로 예정된 직접 입력 근태는 그대로
    if (!curLive) map[e.name] = { type: e.type, from: e.from, to: e.to, dest: e.type === 'field' ? e.note : '', until: '', by: e.by, at: e.at, fromCal: true }
  }
  st.set({ attendance: map })
  syncVacations()
}

// 📊 v17 연도별 부여 연차 (관리부)
export async function saveQuota(year, name, days) {
  const d = Math.max(0, Math.min(60, Math.round(Number(days) * 4) / 4))
  await dbSet(`leave_quota/${year}/${name}`, d)
}
