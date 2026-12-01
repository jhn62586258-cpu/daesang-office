// v11 · 💬 1:1 비밀 대화(DM)
//
// Firebase Realtime Database
//   /dm/{두 사람 이름을 가나다순으로 '__'로 이은 키}/{msgId}   { from, to, text(200자), at }
//   /dm_inbox/{받는 사람}/{보낸 사람}                          { text, at }  ← 새 메시지 알림용 (최근 1건)
//
// 이 앱은 직원 '이름'으로 사람을 구분하므로 대화방 키도 이름 조합입니다.
// (익명 로그인 구조라 '비밀'은 화면에서만 지켜지는 수준 — README 보안 안내 참고)
import { useStore } from './store'
import { dbOn, dbSet, newKey } from './db'
import { playDing } from './music'

export const pairKey = (a, b) => [a, b].sort().join('__')
const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '')
const n0 = (v) => (typeof v === 'number' && isFinite(v) ? v : 0)

/* ───────── 읽음 표시 (브라우저에 저장) ───────── */
const READ_KEY = 'archi-office-3d-dm-read'
function loadRead() {
  try {
    return JSON.parse(localStorage.getItem(READ_KEY) || '{}') || {}
  } catch {
    return {}
  }
}
export function markDmRead(partner) {
  const st = useStore.getState()
  const at = (st.dmInbox[partner] && st.dmInbox[partner].at) || Date.now()
  const read = { ...st.dmRead, [partner]: Math.max(at, Date.now()) }
  try {
    localStorage.setItem(READ_KEY, JSON.stringify(read))
  } catch {}
  st.set({ dmRead: read })
}
export const dmUnread = (st, partner) => {
  const i = st.dmInbox[partner]
  return i && i.at > (st.dmRead[partner] || 0) ? 1 : 0
}
export const dmUnreadTotal = (st) => Object.keys(st.dmInbox).reduce((n, p) => n + dmUnread(st, p), 0)

/* ───────── 탭 열기/닫기 ───────── */
const TABS_KEY = 'archi-office-3d-dm-tabs'
export function loadTabs() {
  try {
    const v = JSON.parse(localStorage.getItem(TABS_KEY) || '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 6) : []
  } catch {
    return []
  }
}
function saveTabs(tabs) {
  try {
    localStorage.setItem(TABS_KEY, JSON.stringify(tabs))
  } catch {}
}
// 채팅창에 상대 이름 탭을 만들고 그 탭으로 이동
export function openDm(partner) {
  const st = useStore.getState()
  if (!st.me || partner === st.me.name) return
  const tabs = st.dmTabs.includes(partner) ? st.dmTabs : [...st.dmTabs, partner].slice(-6)
  saveTabs(tabs)
  st.set({ dmTabs: tabs, chatFocus: { tab: 'dm:' + partner, key: Date.now() }, modal: null, dmToast: null })
  markDmRead(partner)
}
export function closeDm(partner) {
  const st = useStore.getState()
  const tabs = st.dmTabs.filter((x) => x !== partner)
  saveTabs(tabs)
  st.set({ dmTabs: tabs })
}

/* ───────── 보내기 · 받기 ───────── */
export async function sendDm(partner, text) {
  const me = useStore.getState().me
  const t = String(text || '').trim().slice(0, 200)
  if (!t || !me) return
  const at = Date.now()
  await dbSet(`dm/${pairKey(me.name, partner)}/${newKey()}`, { from: me.name, to: partner, text: t, at })
  await dbSet(`dm_inbox/${partner}/${me.name}`, { text: t.slice(0, 60), at })
}
// 대화방 메시지 구독 (탭이 열려 있을 때만)
export function subscribeDm(partner, cb) {
  const me = useStore.getState().me
  return dbOn(
    `dm/${pairKey(me.name, partner)}`,
    (v) =>
      cb(
        Object.entries(v || {})
          .map(([id, m]) => (m && typeof m.text === 'string' ? { id, from: s(m.from, 20), to: s(m.to, 20), text: s(m.text, 200), at: n0(m.at) } : null))
          .filter(Boolean)
          .sort((a, b) => a.at - b.at)
      ),
    { last: 100 }
  )
}

// 내 받은편지함 구독: 새 1:1 메시지가 오면 토스트 + 알림음 + 배지
let inboxOff = null
export function initDm() {
  const me = useStore.getState().me
  if (!me || inboxOff) return
  useStore.getState().set({ dmRead: loadRead(), dmTabs: loadTabs() })
  let base = null
  inboxOff = dbOn(`dm_inbox/${me.name}`, (v) => {
    const map = {}
    for (const [from, i] of Object.entries(v || {})) if (i && typeof i.text === 'string') map[from] = { text: s(i.text, 60), at: n0(i.at) }
    useStore.getState().set({ dmInbox: map })
    const newest = Math.max(0, ...Object.values(map).map((x) => x.at))
    if (base === null) {
      base = newest
      return
    }
    const fresh = Object.entries(map).filter(([, x]) => x.at > base)
    if (newest > base) base = newest
    if (!fresh.length) return
    const [from, x] = fresh.sort((a, b) => b[1].at - a[1].at)[0]
    const st = useStore.getState()
    const viewing = st.chatTab === 'dm:' + from && !st.chatMini
    if (viewing) {
      markDmRead(from)
      return
    }
    // 상대 탭이 없으면 자동으로 만들어 둠 (읽지 않음 배지 표시)
    if (!st.dmTabs.includes(from)) {
      const tabs = [...st.dmTabs, from].slice(-6)
      saveTabs(tabs)
      st.set({ dmTabs: tabs })
    }
    st.set({ dmToast: { from, text: x.text, key: x.at } })
    playDing()
  })
}
