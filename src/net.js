// 실시간 멀티플레이 (캐릭터 위치 · 앉기 · 기분/상태 · 룰렛 결과)
//
// ▸ Firebase 모드: /presence/{uid_탭} — 내 현재 상태 한 덩어리. 접속이 끊기면 onDisconnect로 자동 삭제
// ▸ 로컬 모드: BroadcastChannel — 같은 브라우저의 다른 탭끼리만 공유 (개발/미리보기용)
// (채팅은 chat.js, 저장 데이터는 notes.js 가 담당)
import { ref, set, onChildAdded, onChildChanged, onChildRemoved, onDisconnect, serverTimestamp, remove, onValue } from 'firebase/database'
import { live, useStore, fmtTime, REACTIONS } from './store'
import { RESTAURANTS } from './restaurants'
import { firebaseReady } from './firebase'
import { myUid } from './db'

let fb = null // { db, uid }
let myRef = null
let bc = null
let lastSent = ''
let lastBeat = 0
const tab = Math.random().toString(36).slice(2, 8)
let sessionKey = 'local_' + tab
const seenSpin = new Set()
const seenBrew = new Set()
const HEX = /^#[0-9a-fA-F]{6}$/

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '')
const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d)
const col = (v, d) => (typeof v === 'string' && HEX.test(v) ? v : d)

// 내 접속 세션 ID (채팅 말풍선을 내 캐릭터에 띄우는 데 사용)
export const getSessionKey = () => sessionKey
// 살아 있는 탭은 15초마다 신호를 보내요 → 40초 넘게 조용하면 '유령', 2분 넘으면 DB에서 정리
const STALE_MS = 40000
const PURGE_MS = 120000
let serverOffset = 0

export async function initNet() {
  fb = await firebaseReady()
  if (fb) startFirebase()
  else startBroadcast()
  setInterval(publish, 120)
  // 오래 소식이 없는 동료 정리 (네트워크 단절 대비)
  setInterval(() => {
    const now = Date.now()
    const rs = useStore.getState().remotes
    for (const id in rs) if (now - rs[id].seen > (fb ? 45000 : 5000)) useStore.getState().removeRemote(id)
  }, 2000)
}

/* ───────── Firebase ───────── */
function startFirebase() {
  const { db, uid } = fb
  useStore.getState().set({ netMode: 'firebase' })
  sessionKey = `${uid}_${tab}`
  myRef = ref(db, `presence/${sessionKey}`)
  // v15 버그 수정: onDisconnect 예약은 '한 번 끊기면' 소모돼요.
  //   와이파이가 잠깐 끊겼다 다시 붙으면 예약이 사라진 채로 내 기록만 다시 쓰여서,
  //   나중에 노트북을 덮거나 브라우저가 강제 종료되면 /presence에 '유령 캐릭터'가 영영 남았어요.
  //   → 다시 연결될 때마다 onDisconnect를 새로 예약하고, 내 상태를 즉시 다시 보내요.
  onValue(ref(db, '.info/connected'), (snap) => {
    if (snap.val() !== true) return
    onDisconnect(myRef)
      .remove()
      .then(() => {
        lastSent = ''
        publish()
      })
      .catch(() => {})
  })
  onValue(ref(db, '.info/serverTimeOffset'), (snap) => (serverOffset = num(snap.val())))
  window.addEventListener('beforeunload', () => remove(myRef))

  const pres = ref(db, 'presence')
  const onPeer = (snap) => {
    if (snap.key === sessionKey) return
    const pr = snap.val()
    // 마지막 신호(ts)가 오래된 기록 = 이미 나간 사람이 남긴 '유령' → 화면에 그리지 않고, 충분히 오래됐으면 지워 줘요
    const age = pr && typeof pr.ts === 'number' ? Date.now() + serverOffset - pr.ts : 0
    if (age > STALE_MS) {
      useStore.getState().removeRemote(snap.key)
      if (age > PURGE_MS) remove(ref(db, `presence/${snap.key}`)).catch(() => {})
      return
    }
    applyPeer(snap.key, pr)
  }
  onChildAdded(pres, onPeer)
  onChildChanged(pres, onPeer)
  onChildRemoved(pres, (snap) => useStore.getState().removeRemote(snap.key))
}

/* ───────── 로컬 모드 (BroadcastChannel) ───────── */
function startBroadcast() {
  useStore.getState().set({ netMode: 'tabs' })
  if (typeof BroadcastChannel === 'undefined') return
  try {
    bc = new BroadcastChannel('archi-office-3d')
  } catch {
    return
  }
  bc.onmessage = ({ data }) => {
    if (!data || data.tab === tab) return
    if (data.type === 'p') applyPeer('local_' + data.tab, data.presence)
    else if (data.type === 'leave') useStore.getState().removeRemote('local_' + data.tab)
    else if (data.type === 'hello') lastSent = ''
  }
  bc.postMessage({ type: 'hello', tab })
  window.addEventListener('beforeunload', () => bc && bc.postMessage({ type: 'leave', tab }))
}

/* ───────── 내 상태 보내기 ───────── */
function buildPresence() {
  const s = useStore.getState()
  if (!s.me) return null
  const p = live.player
  return {
    u: myUid(), // 그룹방 초대용 고유 ID
    n: s.me.name,
    t: s.me.title,
    sh: s.me.shirt,
    pa: s.me.pants,
    hr: s.me.hair,
    x: Math.round(p.x * 100) / 100,
    y: Math.round((p.y || 0) * 100) / 100, // 🦘 점프 높이
    z: Math.round(p.z * 100) / 100,
    jp: p.jumpCount || 0, // 🦘 점프 신호 (늘어날 때마다 상대 화면에서 점프 재생)
    rd: p.riding ? 1 : 0, // 🍼 유모차 탑승 중
    r: Math.round(p.rot * 100) / 100,
    m: p.moving ? 1 : 0,
    si: p.sitting ? 1 : 0,
    ho: s.holding || null,
    sk: s.sledKind || null,
    em: s.emote ? { k: s.emote.kind, u: s.emote.until } : null,
    mo: s.mood.e,
    st: s.status.e,
    sp: s.lastSpin,
    ac: s.sheep && s.floor === 'rooftop' ? 'sheep' : s.accessory, // 🐑 v47 온천 양머리 · 🎍 v54 새해 머리 소품
    of: s.outfit || null, // 👘 v54 설빔 한복
    mf: s.morph && s.morph.until > Date.now() ? s.morph.k : null, // 🧪 v56 변신 물약
    mu: s.morph ? s.morph.until : null,
    dv: s.dance && s.dance.until > Date.now() ? s.dance.until : null, // 🕺 v57 막춤
    rb: s.snowTool === 'roll' && s.rollBall ? s.rollBall : null, // ☃️ v57 굴리는 눈덩이 [x, z, r]
    zp: s.zap && s.zap.until > Date.now() ? s.zap.at : null, // ⚡ v57 폭탄머리
    sq: s.squash && s.squash.until > Date.now() - 1000 ? s.squash.until : null, // 📄 v57 종잇장
    og: s.status.e === '🚗' && s.outing ? { d: s.outing.dest, u: s.outing.until } : null, // 🚗 외근 행선지·복귀 시간
    cf: s.lastBrew, // ☕ 커피 뽑기 알림
    rx: s.reaction && s.reaction.until > Date.now() ? { e: s.reaction.e, k: s.reaction.key } : null, // v11 퀵 이모지 리액션
    fl: s.floor === 'rooftop' || s.floor === 'candy' ? s.floor : 'office', // v12 층 (같은 층끼리만 보임) · v60 'candy'
    cb: s.sugar && s.sugar.until > Date.now() ? s.sugar.until : null, // 🍭 v60 슈가 러시
    ra: p.activity ? p.activity.kind : null, // v12 옥상 활동
    fy: p.flying ? 1 : 0, // 🪽 v33 자유 비행 중
  }
}

function publish() {
  const pr = buildPresence()
  if (!pr) return
  const json = JSON.stringify(pr)
  const now = Date.now()
  const beat = fb ? 15000 : 1000 // 변화가 없어도 주기적으로 '살아있음' 알림
  if (json === lastSent && now - lastBeat < beat) return
  lastSent = json
  lastBeat = now
  if (fb) set(myRef, { ...pr, ts: serverTimestamp() }).catch(() => {})
  else if (bc) bc.postMessage({ type: 'p', tab, presence: pr })
}

/* ───────── 다른 사람의 상태 반영 (신뢰할 수 없는 입력 → 형식 검사) ───────── */
function applyPeer(id, pr) {
  const st = useStore.getState()
  if (!pr || typeof pr.n !== 'string' || !pr.n) {
    if (st.remotes[id]) st.removeRemote(id)
    return
  }
  const name = str(pr.n, 10)
  const title = str(pr.t, 6)
  st.upsertRemote({
    id,
    uid: str(pr.u, 64),
    name,
    title,
    shirt: col(pr.sh, '#a8d0e6'),
    pants: col(pr.pa, '#2f3e55'),
    hair: pr.hr === 'long' ? 'long' : 'short',
    x: num(pr.x, 23),
    y: Math.max(0, Math.min(30, num(pr.y))), // v19 하늘 레일 카트까지
    floor: pr.fl === 'rooftop' || pr.fl === 'candy' ? pr.fl : 'office',
    sugar: num(pr.cb),
    act: ['hammock', 'beanbag', 'swing', 'balloon', 'pyeong', 'footbath', 'kart', 'igloo', 'icefish', 'fire', 'photo', 'camp', 'stargaze', 'onsen'].includes(pr.ra) ? pr.ra : null,
    sled: ['rudolph', 'santa', 'classic', 'penguin'].includes(pr.sk) ? pr.sk : null, // 🛷 v28 탈것
    z: num(pr.z, 8.8),
    jp: num(pr.jp),
    riding: !!pr.rd,
    flying: !!pr.fy && pr.fl === 'rooftop',
    rot: num(pr.r),
    moving: !!pr.m,
    sitting: !!pr.si,
    holding: ['coffee', 'cookie', 'fishbread', 'goguma', 'cocoa'].includes(pr.ho) ? pr.ho : null,
    reaction: pr.rx && typeof pr.rx === 'object' && REACTIONS.includes(pr.rx.e) ? { e: pr.rx.e, key: num(pr.rx.k) } : null,
    emote: pr.em && typeof pr.em === 'object' ? { kind: ['coffee', 'snack', 'fresh'].includes(pr.em.k) ? pr.em.k : 'snack', until: num(pr.em.u), key: num(pr.em.u) } : null,
    mood: str(pr.mo, 8),
    status: str(pr.st, 8),
    accessory: ['bok', 'gat', 'ayam', 'beanie', 'party', 'sheep'].includes(pr.ac) ? pr.ac : null,
    outfit: /^hb-(pink|sky|green|yellow)$/.test(pr.of || '') ? pr.of : null,
    morph: ['tiny', 'giant', 'ghost'].includes(pr.mf) && num(pr.mu) > Date.now() - 5000 ? pr.mf : null,
    morphUntil: num(pr.mu),
    dance: num(pr.dv),
    rollBall: Array.isArray(pr.rb) && pr.rb.length === 3 && pr.rb.every((v) => typeof v === 'number' && isFinite(v)) ? [pr.rb[0], pr.rb[1], Math.min(8, Math.max(0.05, pr.rb[2]))] : null,
    zapAt: num(pr.zp),
    squashUntil: num(pr.sq),
    outing: pr.og && typeof pr.og.d === 'string' && pr.og.d ? { dest: str(pr.og.d, 20), until: /^\d{2}:\d{2}$/.test(pr.og.u || '') ? pr.og.u : '' } : null,
  })

  // ☕ 동료가 커피를 뽑음 → 1분 이내의 새 소식만 배너로
  if (pr.cf && typeof pr.cf.id === 'string' && !seenBrew.has(id + pr.cf.id)) {
    seenBrew.add(id + pr.cf.id)
    if (Date.now() - num(pr.cf.at) < 60000 && st.joined) {
      const key = id + pr.cf.id
      st.set({ coffeeToasts: [...st.coffeeToasts.slice(-2), { key, name, title, at: Date.now() }] })
      setTimeout(() => {
        const cur = useStore.getState().coffeeToasts
        useStore.getState().set({ coffeeToasts: cur.filter((t) => t.key !== key) })
      }, 7000)
    }
  }

  // 룰렛 결과 (식당 이름을 함께 받아서, 추가 식당 목록이 달라도 정확히 표시)
  if (pr.sp && typeof pr.sp.id === 'string' && !seenSpin.has(id + pr.sp.id)) {
    seenSpin.add(id + pr.sp.id)
    const idx = num(pr.sp.idx, -1)
    const place = str(pr.sp.name, 30) || (idx >= 0 && idx < RESTAURANTS.length ? RESTAURANTS[idx] : '')
    if (place && Date.now() - num(pr.sp.at) < 10 * 60 * 1000) {
      st.addMessage({
        id: 'spin' + id + pr.sp.id,
        system: true,
        spin: true,
        text: `🎰 ${name} ${title}님의 점심 룰렛 결과 → 🍽️ ${place}`,
        time: fmtTime(new Date(num(pr.sp.at, Date.now()))),
        at: num(pr.sp.at, Date.now()),
      })
      if (Date.now() - num(pr.sp.at) < 8000) spinWheel3D()
    }
  }
}

export function spinWheel3D() {
  live.wheelSpin = { start: performance.now(), dur: 4500, turns: 8 + Math.random() * 3 }
}
