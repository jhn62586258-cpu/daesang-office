// 영구 저장 데이터
//   /board_notes/{id}             사내 자유 게시판 포스트잇 (익명 가능)
//   /desk_notes/{id}              책상에 붙은 쪽지
//   /desk_notes_archive/{id}      확인 완료(떼어낸) 쪽지 보관함
//   /snack_options/{id}           직원이 추가한 간식 후보
//   /snack_votes/{주차}/{uid}      간식 투표 (1인 1표, 매주 월요일 새 회차)
//   /custom_restaurants/{id}      직원이 추가한 점심 룰렛 식당
//   /archi_stories/{id}           직원이 공유한 건축 이야기·기사
//   /tree_wishes/{id}             🎄 트리 소원 카드 (작성자 본인만 삭제)
//   /project_dday/{id}            📅 프로젝트 마감 D-Day
//   /archi_models/{id}            📐 진행 중인 프로젝트 안내 (모형 전시대)
//   /office_notion_url            📌 노션 사내 공지·서식함 링크 (관리부가 화면에서 수정)
//   /vacation_status/{직원이름}    🏖️ 휴가중 표시 (관리부가 체크)
//   /office_announcement          📣 관리부 전체 공지 {text, sender, at} (최신 1건)
//   v9 근태·프로필·칭찬·생일 축하·탕비실 재고 → src/people.js 참고
import { useStore, uid } from './store'
import { dbOn, dbSet, dbRemove, myUid, isFirebase, dbReady } from './db'
import { NOTION_URL } from './config'
import { initPeople, syncVacations } from './people'
import { initSupplies } from './supplies'
import { initBonks } from './bonk'
import { initProjects } from './projects'

const HEX = /^#[0-9a-fA-F]{6}$/
const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '')
const n0 = (v) => (typeof v === 'number' && isFinite(v) ? v : 0)

function cleanNote(id, d) {
  if (!d || typeof d !== 'object') return null
  return {
    id,
    text: s(d.text, 80),
    color: typeof d.color === 'string' && HEX.test(d.color) ? d.color : '#fff176',
    name: s(d.name, 10),
    title: s(d.title, 6),
    anon: !!d.anon,
    at: n0(d.at),
    authorId: s(d.authorId, 40),
    tilt: typeof d.tilt === 'number' ? Math.max(-0.2, Math.min(0.2, d.tilt)) : 0,
    seat: s(d.seat, 10),
    kind: d.kind === 'call' ? 'call' : 'note', // 💬 일반 쪽지 / 📞 부재중 전화 메모
    caller: s(d.caller, 20),
    phone: s(d.phone, 20),
    checkedAt: n0(d.checkedAt),
    checkedBy: s(d.checkedBy, 20),
  }
}
const toList = (obj, cleaner) =>
  Object.entries(obj || {})
    .map(([k, v]) => cleaner(k, v))
    .filter((x) => x && (x.text || x.label || x.name))
    .sort((a, b) => b.at - a.at)

const mode = () => (isFirebase() ? 'shared' : 'local')

/* ───────── 초기화: 모든 구독 시작 ───────── */
export async function initData() {
  await dbReady()
  const st = useStore.getState()
  st.set({ notesMode: mode(), deskMode: mode(), voteMode: mode() })
  dbOn('board_notes', (v) => useStore.getState().set({ notes: toList(v, cleanNote) }), { last: 80 })
  dbOn('desk_notes', (v) => useStore.getState().set({ deskNotes: toList(v, cleanNote) }), { last: 200 })
  dbOn('desk_notes_archive', (v) => useStore.getState().set({ deskArchive: toList(v, cleanNote) }), { last: 300 })
  dbOn('snack_options', (v) =>
    useStore.getState().set({
      snackOptions: toList(v, (k, d) => (d && typeof d === 'object' ? { id: k, label: s(d.label, 20), emoji: s(d.emoji, 4) || '🍬', by: s(d.by, 20), at: n0(d.at) } : null)).reverse(),
    })
  )
  dbOn(`snack_votes/${voteWeek()}`, (v) => {
    const votes = {}
    for (const [k, d] of Object.entries(v || {})) if (d && typeof d.choice === 'string') votes[k] = d.choice.slice(0, 40)
    useStore.getState().set({ sharedVotes: votes, myVote: votes[myUid()] || null })
  })
  dbOn(
    'archi_stories',
    (v) =>
      useStore.getState().set({
        archiStories: toList(v, (k, d) =>
          d && typeof d === 'object'
            ? { id: k, title: s(d.title, 40), text: s(d.text, 300), url: /^https?:\/\//.test(d.url || '') ? s(d.url, 300) : '', name: s(d.name, 10), rank: s(d.rank, 6), at: n0(d.at), authorId: s(d.authorId, 64) }
            : null
        ),
      }),
    { last: 100 }
  )
  dbOn(
    'tree_wishes',
    (v) =>
      useStore.getState().set({
        treeWishes: toList(v, (k, d) =>
          d && typeof d === 'object'
            ? { id: k, text: s(d.text, 100), color: typeof d.color === 'string' && HEX.test(d.color) ? d.color : '#fff3bf', name: s(d.name, 10), rank: s(d.rank, 6), at: n0(d.at), authorId: s(d.authorId, 64) }
            : null
        ),
      }),
    { last: 150 }
  )
  dbOn('project_dday', (v) =>
    useStore.getState().set({
      ddays: Object.entries(v || {})
        .map(([k, d]) => (d && typeof d === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(d.date || '') ? { id: k, name: s(d.name, 40), date: d.date, by: s(d.by, 20), at: n0(d.at) } : null))
        .filter((x) => x && x.name)
        .sort((a, b) => a.date.localeCompare(b.date)),
    })
  )
  dbOn('archi_models', (v) =>
    useStore.getState().set({
      archiModels: Object.entries(v || {})
        .map(([k, d]) =>
          d && typeof d === 'object'
            ? { id: k, title: s(d.title, 40), desc: s(d.desc, 300), url: /^https?:\/\//.test(d.url || '') ? s(d.url, 300) : '', by: s(d.by, 20), at: n0(d.at), updatedAt: n0(d.updatedAt) }
            : null
        )
        .filter((x) => x && x.title)
        .sort((a, b) => a.at - b.at),
    })
  )
  useStore.getState().set({ notionUrl: NOTION_URL })
  dbOn('office_notion_url', (v) => {
    const url = v && typeof v.url === 'string' && /^https:\/\//.test(v.url) ? v.url.slice(0, 500) : ''
    useStore.getState().set({ notionUrl: url || NOTION_URL })
  })
  // 📣 관리부 전체 공지: 처음 받은 값은 기준점으로만 쓰고(접속 전 공지는 다시 띄우지 않음), 이후 새 공지만 토스트로
  let annBase = null
  dbOn('office_announcement', (v) => {
    const ok = v && typeof v === 'object' && typeof v.text === 'string' && v.text.trim()
    const at = ok ? n0(v.at) : 0
    if (ok) useStore.getState().set({ lastAnnouncement: { text: s(v.text, 100), sender: s(v.sender, 30), at } }) // 📌 보드/공지 탭에 최근 공지로 표시
    if (annBase === null) {
      annBase = at
      return
    }
    if (!ok || at <= annBase) return
    annBase = at
    showAnnouncement({ kind: 'notice', text: s(v.text, 100), sender: s(v.sender, 30), at })
  })
  dbOn('vacation_status', (v) => {
    const out = {}
    for (const [k, d] of Object.entries(v || {})) if (d && typeof d === 'object' && d.on !== false) out[k] = { by: s(d.by, 20), at: n0(d.at) }
    // v8까지의 휴가 체크(기간 없음) → v9 근태(/attendance)와 합쳐서 배지 표시
    useStore.getState().set({ legacyVacations: out })
    syncVacations()
  })
  initPeople() // v9: 근태 · 프로필(TMI·생일) · 칭찬 · 생일 축하 · 탕비실 재고
  initSupplies() // v14: 📦 비품 요청 · 택배 진행 상황
  initBonks() // v19: 🔨 뿅망치
  initProjects() // v21: 📐 설계용역 현황판
  dbOn('custom_restaurants', (v) =>
    useStore.getState().set({
      customRestaurants: toList(v, (k, d) => (d && typeof d === 'object' ? { id: k, name: s(d.name, 30), by: s(d.by, 20), at: n0(d.at) } : null)).reverse(),
    })
  )
}

/* ───────── 게시판 메모 ───────── */
export async function addNote({ text, color, anon }) {
  const me = useStore.getState().me
  const id = 'n' + Date.now().toString(36) + uid()
  await dbSet(`board_notes/${id}`, {
    text: text.slice(0, 60),
    color,
    anon: !!anon,
    name: anon ? '' : me.name, // 익명이면 이름을 아예 저장하지 않음
    title: anon ? '' : me.title,
    at: Date.now(),
    authorId: myUid(),
    tilt: (Math.random() - 0.5) * 0.24,
  })
}
export const deleteNote = (note) => dbRemove(`board_notes/${note.id}`)
export const noteAuthor = (n) => (n.anon || !n.name ? '익명' : `${n.name} ${n.title}`.trim())

/* ───────── 책상 쪽지 + 보관함 ───────── */
export async function addDeskNote({ seat, text, color, kind = 'note', caller = '', phone = '' }) {
  const me = useStore.getState().me
  const id = 'd' + Date.now().toString(36) + uid()
  await dbSet(`desk_notes/${id}`, {
    seat,
    kind: kind === 'call' ? 'call' : 'note',
    caller: caller.trim().slice(0, 20),
    phone: phone.trim().slice(0, 20),
    text: text.slice(0, 80),
    color,
    name: me.name,
    title: me.title,
    at: Date.now(),
    authorId: myUid(),
    tilt: (Math.random() - 0.5) * 0.24,
  })
}

// 확인 완료(떼어내기) → 보관함으로 이동
export async function archiveDeskNote(note) {
  const me = useStore.getState().me
  const { id, ...body } = note
  await dbSet(`desk_notes_archive/${id}`, { ...body, checkedAt: Date.now(), checkedBy: `${me.name} ${me.title}` })
  await dbRemove(`desk_notes/${id}`)
}
export const deleteArchived = (note) => dbRemove(`desk_notes_archive/${note.id}`)
export const removeDeskNote = (note) => dbRemove(`desk_notes/${note.id}`)

/* ───────── 간식 투표 ───────── */
export const SNACKS = [
  { k: 'choco', e: '🍫', l: '초코파이 / 몽쉘', c: '#a0522d' },
  { k: 'pretzel', e: '🥨', l: '프레첼 / 과자류', c: '#f59f00' },
  { k: 'zero', e: '🥤', l: '제로 탄산음료', c: '#4dabf7' },
  { k: 'capsule', e: '☕', l: '아메리카노 캡슐', c: '#6f4e37' },
  { k: 'ramen', e: '🍜', l: '컵라면 / 에너지바', c: '#e8590c' },
]
const EXTRA_COLORS = ['#cc5de8', '#20c997', '#ff6b6b', '#fab005', '#5c7cfa', '#f06595', '#94d82d', '#15aabf']
const SNACK_EMOJI = { 젤리: '🍬', 아이스크림: '🍦', 빵: '🍞', 도넛: '🍩', 쿠키: '🍪', 과일: '🍎', 요거트: '🥛', 우유: '🥛', 견과: '🥜', 떡: '🍡', 치즈: '🧀', 사탕: '🍭', 녹차: '🍵', 차: '🍵', 주스: '🧃', 바나나: '🍌', 케이크: '🍰', 초콜릿: '🍫', 감자: '🥔', 팝콘: '🍿' }

// 기본 후보 + 직원이 추가한 후보
export function snackList(st) {
  const custom = st.snackOptions.map((o, i) => ({ k: 'c_' + o.id, e: o.emoji, l: o.label, c: EXTRA_COLORS[i % EXTRA_COLORS.length], custom: o }))
  return [...SNACKS, ...custom]
}

// 투표 회차 = 이번 주 월요일(KST)
export function voteWeek() {
  const kst = new Date(Date.now() + 9 * 3600 * 1000)
  const day = (kst.getUTCDay() + 6) % 7
  const mon = new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() - day))
  return mon.toISOString().slice(0, 10)
}

export async function castVote(choice) {
  const st = useStore.getState()
  if (!snackList(st).some((x) => x.k === choice)) return
  st.set({ myVote: choice })
  await dbSet(`snack_votes/${voteWeek()}/${myUid()}`, { choice, at: Date.now(), name: st.me.name, title: st.me.title })
}

export async function addSnackOption(label) {
  const t = label.trim().slice(0, 20)
  if (!t) return
  const me = useStore.getState().me
  const emoji = Object.entries(SNACK_EMOJI).find(([k]) => t.includes(k))?.[1] || '🍬'
  const id = 's' + Date.now().toString(36) + uid()
  await dbSet(`snack_options/${id}`, { label: t, emoji, by: `${me.name} ${me.title}`, at: Date.now() })
}
export const removeSnackOption = (opt) => dbRemove(`snack_options/${opt.id}`)

// 집계 (삭제된 후보에 대한 표는 제외)
export function tally(st) {
  const list = snackList(st)
  const counts = Object.fromEntries(list.map((x) => [x.k, 0]))
  for (const v of Object.values(st.sharedVotes)) if (counts[v] !== undefined) counts[v]++
  return counts
}

/* ───────── 점심 룰렛 식당 ───────── */
export async function addRestaurant(name) {
  const t = name.trim().slice(0, 30)
  if (!t) return
  const me = useStore.getState().me
  const id = 'r' + Date.now().toString(36) + uid()
  await dbSet(`custom_restaurants/${id}`, { name: t, by: `${me.name} ${me.title}`, at: Date.now() })
}
export const removeRestaurant = (r) => dbRemove(`custom_restaurants/${r.id}`)

/* ───────── 🏛️ 건축 이야기 공유 ───────── */
export async function addStory({ title, text, url }) {
  const me = useStore.getState().me
  const id = 'a' + Date.now().toString(36) + uid()
  const link = /^https?:\/\//.test(url.trim()) ? url.trim().slice(0, 300) : ''
  await dbSet(`archi_stories/${id}`, { title: title.trim().slice(0, 40), text: text.trim().slice(0, 300), url: link, name: me.name, rank: me.title, at: Date.now(), authorId: myUid() })
}
export const removeStory = (st) => dbRemove(`archi_stories/${st.id}`)

/* ───────── 🎄 트리 소원 카드 ───────── */
export async function addWish({ text, color }) {
  const me = useStore.getState().me
  const id = 'w' + Date.now().toString(36) + uid()
  await dbSet(`tree_wishes/${id}`, { text: text.trim().slice(0, 100), color, name: me.name, rank: me.title, at: Date.now(), authorId: myUid() })
}
export const removeWish = (w) => dbRemove(`tree_wishes/${w.id}`)

/* ───────── 📅 프로젝트 마감 D-Day ───────── */
// KST 기준 오늘 날짜 'YYYY-MM-DD'
export function kstToday() {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10)
}
// 'D-5' / 'D-DAY' / 'D+3'
export function ddayLabel(date) {
  const diff = Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(kstToday() + 'T00:00:00Z')) / 86400000)
  if (diff === 0) return { text: 'D-DAY', diff }
  return { text: diff > 0 ? `D-${diff}` : `D+${-diff}`, diff }
}
export async function saveDday({ id, name, date }) {
  const me = useStore.getState().me
  const key = id || 'p' + Date.now().toString(36) + uid()
  await dbSet(`project_dday/${key}`, { name: name.trim().slice(0, 40), date, by: `${me.name} ${me.title}`, at: Date.now() })
}
export const removeDday = (p) => dbRemove(`project_dday/${p.id}`)

/* ───────── 📐 진행 중인 프로젝트 (모형 전시대) ───────── */
export async function saveModel({ id, title, desc, url, at }) {
  const me = useStore.getState().me
  const key = id || 'm' + Date.now().toString(36) + uid()
  const link = /^https?:\/\//.test((url || '').trim()) ? url.trim().slice(0, 300) : ''
  await dbSet(`archi_models/${key}`, { title: title.trim().slice(0, 40), desc: (desc || '').trim().slice(0, 300), url: link, by: `${me.name} ${me.title}`, at: at || Date.now(), updatedAt: Date.now() })
}
export const removeModel = (m) => dbRemove(`archi_models/${m.id}`)

/* ───────── 📌 노션 링크 (관리부) ───────── */
export async function saveNotionUrl(url) {
  const me = useStore.getState().me
  await dbSet('office_notion_url', { url: url.trim().slice(0, 500), by: `${me.name} ${me.title}`, at: Date.now() })
}

/* ───────── 📣 관리부 전체 공지 ───────── */
export function showAnnouncement(a) {
  const st = useStore.getState()
  if (st.announcement && st.announcement.at === a.at && st.announcement.text === a.text) return // 중복 방지
  st.set({ announcement: { ...a, key: `${a.at}-${Math.random().toString(36).slice(2, 6)}` } })
}
export async function sendAnnouncement(text) {
  const me = useStore.getState().me
  const t = (text || '').trim().slice(0, 100)
  if (!t) throw new Error('empty')
  // Firebase에도 같은 탭에도 바로 반영 (로컬 모드에서도 내 화면에 테스트로 뜸)
  await dbSet('office_announcement', { text: t, sender: `${me.name} ${me.title}`, at: Date.now() })
}

/* ───────── 🏖️ 직원 휴가 (관리부) ───────── */
export async function setVacation(name, on) {
  const me = useStore.getState().me
  if (on) await dbSet(`vacation_status/${name}`, { on: true, by: `${me.name} ${me.title}`, at: Date.now() })
  else await dbRemove(`vacation_status/${name}`)
}
