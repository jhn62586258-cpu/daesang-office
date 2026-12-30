import { create } from 'zustand'
import { START } from './layout'

// 매 프레임 바뀌는 값은 리렌더 없이 공유 (mutable)
export const live = {
  player: { x: START.x, z: START.z, rot: Math.PI, moving: false, sitting: false, y: 0, vy: 0, jumpCount: 0, riding: false },
  target: null, // 클릭 이동 목표 표시용
  overview: false,
  zoom: 1,
  wheelSpin: null, // 3D 룰렛 회전 { start, dur, from, to }
}

export const MOODS = [
  { e: '😊', l: '기쁨' },
  { e: '😢', l: '슬픔' },
  { e: '😡', l: '화남' },
  { e: '😴', l: '졸림' },
  { e: '🔥', l: '열정' },
]
// 👕 꾸미기 (머리 소품)
export const ACCESSORIES = [
  { k: 'bok', e: '🧧', l: '복주머니 머리핀' }, // 🎍 v54 새해 머리 소품
  { k: 'gat', e: '🎩', l: '갓 (선비 모자)' },
  { k: 'ayam', e: '🎀', l: '아얌 (전통 털모자)' },
  { k: 'beanie', e: '🧶', l: '털모자' },
  { k: 'party', e: '🥳', l: '파티 모자' },
]
// v11 · 퀵 이모지 리액션 (숫자 1~5 단축키)
export const REACTIONS = ['👏', '☕', '🔥', '🎉', '❤️']
export const STATUSES = [
  { e: '💻', l: '업무중' },
  { e: '☕', l: '탕비실' },
  { e: '🚗', l: '외근/현장' },
  { e: '🏃', l: '칼퇴대기' },
]

export const useStore = create((set, get) => ({
  me: null, // { id, name, title, shirt, pants, hair }
  joined: false,
  zone: '주출입구 홀',
  // 주변 상호작용
  inPantry: false,
  nearSeat: null, // seats 인덱스
  nearBoard: false,
  nearRoulette: false,
  sitting: null, // 앉아 있는 seats 인덱스
  overview: false,
  messages: [],
  bubble: null,
  holding: null,
  emote: null,
  mood: MOODS[0],
  status: STATUSES[0],
  remotes: {},
  notes: [], // 게시판 메모
  notesMode: 'local', // 'shared' | 'local'
  modal: null, // 'noteWrite' | 'board' | { note } | 'roulette'
  myChats: [], // presence로 내보내는 최근 채팅
  lastSpin: null,
  deskNotes: [], // 책상 쪽지
  deskMode: 'local',
  sharedVotes: {}, // 간식 투표 { 투표자id: 간식키 }
  myVote: null,
  voteMode: 'local',
  lightMode: 'auto', // 'auto' | 'day' | 'sunset' | 'night'
  timeMode: 'day', // 실제 적용 중인 조명
  musicOn: false,
  toast: null, // 점심 알림 배너
  globalChat: [], // 전체 채팅 (Firebase /chat)
  rooms: {}, // 내가 속한 그룹방 { id: { name, members, messages } }
  readTick: 0,
  deskArchive: [], // 쪽지 보관함
  snackOptions: [], // 추가 간식 후보
  customRestaurants: [], // 추가 식당
  archiStories: [], // 직원이 공유한 건축 이야기
  treeWishes: [], // 🎄 트리 소원 카드
  ddays: [], // 📅 프로젝트 마감
  archiModels: [], // 📐 진행 중인 프로젝트
  accessory: (() => {
    try {
      const a = localStorage.getItem('archi-office-3d-accessory')
      return ACCESSORIES.some((x) => x.k === a) ? a : null
    } catch {
      return null
    }
  })(), // 🎅 null | 'santa' | 'rudolph'
  // 👘 v54 의상: null(평상복) | 'hb-pink' | 'hb-sky' | 'hb-green' | 'hb-yellow'
  outfit: (() => {
    try {
      const o = localStorage.getItem('archi-office-3d-outfit')
      return /^hb-(pink|sky|green|yellow)$/.test(o || '') ? o : null
    } catch {
      return null
    }
  })(),
  setOutfit: (o) => {
    const next = /^hb-(pink|sky|green|yellow)$/.test(o || '') ? o : null
    try {
      localStorage.setItem('archi-office-3d-outfit', next || '')
    } catch {}
    set({ outfit: next })
  },
  holdUntil: 0, // 커피잔을 들고 있는 시간
  lastBrew: null, // ☕ 커피 뽑기 알림 (presence로 전달) { id, at }
  coffeeToasts: [], // 동료의 커피 알림 배너
  nearTree: false,
  nearCoffee: false,
  nearDday: false,
  nearModels: false,
  nearStroller: false,
  nearStory: false,
  nearNotion: false,
  notionUrl: '', // 📌 노션 사내 공지·서식함 링크 (Firebase /office_notion_url)
  vacations: {},
  // v9
  attendance: {}, // 근태 { 이름: { type, from, to, dest, until } } — 직접 입력 + 오늘의 연차 캘린더 일정을 합친 값
  attendanceRaw: {}, // /attendance 원본 (관리부 근태 탭 편집용)
  projects: [], // 📐 v21 설계용역 현황판 (숨김 포함 전체)
  projectsLoaded: false,
  roofMode: null, // v19 옥상 특수 모드: 'build'(🏗️ 건축가) | 'kart'(🏎️ 카트) — 이동·카메라를 그 모드가 맡음
  skyBlocks: {}, // 🏗️ 하늘 마을 블록 { 'x_y_z': { x, y, z, t, by } }
  skyTool: { mode: 'place', t: 0, prefab: null },
  kartHud: null, // 🏎️ 레이스 화면 표시값
  kartRank: [], // 🏎️ 사람별 최고 기록
  bonked: {}, // 🔨 v19 뿅망치 맞은 시각 { 이름: ms }
  leaveQuota: {}, // 📊 v17 연도별 부여 연차 { 2027: { 이름: 15 } }
  leaves: [], // 📅 v16 연차 캘린더 [{ id, name, type, from, to, note, by, at }]
  legacyVacations: {}, // v8 휴가 체크 (/vacation_status)
  profiles: {}, // { 이름: { tmi, tmiAt, birthday } }
  bdayWishes: {}, // { 이름: [ { text, from, ... } ] } 올해 것만
  praises: [], // 💐 칭찬 우체통
  stock: {}, // 📦 탕비실 재고 부족 { 품목키: { by, at } }
  cleanup: null, // 🧹 대청소 { until, preview }
  dayTick: '',
  mePop: false,
  dressPop: false, // 👕 꾸미기 팝업
  // v11 · 💬 1:1 대화
  dmTabs: [], // 채팅창에 열린 1:1 탭 (상대 이름)
  dmInbox: {}, // { 보낸 사람: { text, at } } 최근 1건
  dmRead: {}, // { 상대: 마지막으로 읽은 시각 }
  dmToast: null, // { from, text, key }
  chatFocus: null, // 채팅창을 특정 탭으로 열라는 신호 { tab, key }
  chatTab: 'global',
  chatMini: false,
  // v11 · 퀵 이모지 리액션 { e, key, until }
  reaction: null,
  // v12 · 🌿 비밀 옥상 정원
  floor: 'office', // 'office' | 'rooftop'
  flying: false, // 🪽 v33 옥상 자유 비행
  outside: false, // 🏘️ v36 동편마을 외출 중
  sheep: false, // 🐑 v47 온천 양머리
  snowTool: null, // ❄️ v48 눈놀이 모드: 'draw' 글씨 · 'roll' 눈덩이
  snowStrokeV: 0,
  sugar: null, // 🍭 v60 슈가 러시 { until }
  nearCandy: null, // ☁️ v60 솜사탕나라 가까운 곳
  angelUntil: 0, // 👼 v58 눈 천사 눕기
  rollBall: null, // ☃️ v57 내가 굴리는 눈덩이 [x, z, r] (동료에게 공유)
  zeroG: null, // 🚨 v57 무중력 { until, by }
  zap: null, // ⚡ v57 { at, until }
  dance: null, // 🕺 v57 { until }
  squash: null, // 📄 v57 { until }
  mballTaken: {},
  morph: null, // 🧪 v56 { k: 'tiny'|'giant'|'ghost', until }
  kartToday: [], // 🏂 v56 오늘의 보드 랭킹
  kartFlash: null,
  trampHud: null, // 🎪 v56 방방이 콤보
  trampKing: null,
  inIgloo: false, // 🎋 v54 대나무숲 이글루 안
  iglooShouts: [],
  petsDb: null, // 🐶🐱 v54 다마고치 공동 육성
  petPanel: null,
  snowLikes: {}, // ❤️ v52 눈사람 좋아요
  snowBest: null, // 👑 베스트 눈사람 id
  snowFocus: null, // 📍 찾아간 눈사람 표시
  snowGalleryFocus: null,
  snowDecor: null, // 🎨 v51 꾸미는 눈사람 id
  snowDecorDraft: null, // 🎨 꾸미기 미리보기
  snowShareErr: null, // 🔒 v50 눈밭 공유 실패 (Firebase 규칙 미게시)
  snowPlay: [], // ❄️ v47 눈오리 · 눈사람 · 글씨
  kpiGame: false, // 🏸⚾ v40 엑셀 위장 스포츠 중
  roofAct: null, // 옥상 활동 중: hammock | swing | balloon | pyeong | footbath | kart
  nearRoof: null, // 가까운 옥상 오브젝트
  zen: false, // 🌙 멍때리기 모드 (UI 숨김 + 하늘 카메라)
  transition: null, // 엘리베이터·미끄럼틀 화면 전환 { kind, label, key }
  garden: { count: 0, recent: [], last: null, bumped: 0 }, // 🌱 공용 텃밭
  roofBoard: null, // 🖍️ 낙서 칠판 { img, by, at }
  planes: [], // ✈️ 소원 종이비행기 [{ id, by, text, c, at }]
  planeRead: null, // 읽고 있는 종이비행기 id
  eyeRank: [], // 📐 도면 눈대중 명예의 전당 [{ by, score, at }]
  pantry: false, // 🍬 v26 탕비실 대작전 (전용 게임 화면)
  snowMode: false, // ❄️ v27 옥상 눈싸움 (클릭 = 던지기)
  sledKind: (() => {
    try {
      return localStorage.getItem('archi-office-3d-sled') || 'santa' // 🛷 v28 탈것
    } catch {
      return 'santa'
    }
  })(),
  snowStage: undefined, // ⛄ v28 협동 눈사람 단계 (0~6)
  snowBy: '',
  iceCatch: null, // 🎣 v28 빙어 낚시 결과
  snowHits: 0,
  snowToast: null,
  xmasOutfit: false, // v54: 🎄 크리스마스 복장 종료
  arcadeBest: {}, // 🕹️ v22 아케이드 기록 { board: [{ who, by, score, note, at }] (좋은 순) }
  arcadeFx: null, // 🕹️ 3D 게임기 연출 { k, v, at }
  react: (e) => set({ reaction: { e, key: Date.now(), until: Date.now() + 3000 } }), // 오른쪽 아래 '오늘의 상태/기분' 팝업
  sidebarOpen: (() => {
    try {
      const v = localStorage.getItem('archi-office-3d-sidebar')
      return v === null ? window.innerWidth >= 1400 : v === '1'
    } catch {
      return true
    }
  })(),
  announcement: null, // 📣 화면 상단 공지 토스트 { text, sender, at, key }
  lastAnnouncement: null, // 📣 가장 최근 전체 공지 (보드/공지 탭 표시용)
  supplies: [], // 📦 v14 비품 요청 [{ id, item, qty, note, by, byName, status, at, upAt, upBy }]
  sbTab: (() => {
    try {
      const v = localStorage.getItem('archi-office-3d-sbtab')
      return ['people', 'supply', 'board'].includes(v) ? v : 'people'
    } catch {
      return 'people'
    }
  })(), // 우측 패널 탭
  outing: (() => {
    try {
      const o = JSON.parse(localStorage.getItem('archi-office-3d-outing') || 'null')
      return o && typeof o.dest === 'string' ? o : null
    } catch {
      return null
    }
  })(), // 🚗 외근/현장 { dest: '과천시청', until: '15:30' }
  nearNiro: false,
  riding: false, // 🍼 내가 유모차 탑승 중
  weather: null, // 🌤️ 과천시 실시간 날씨 { temp, code, isDay, label, icon, precip, at }
  weatherError: false,
  weatherOverride: null, // 미리보기: null(실시간) | 'snow' | 'rain' | 'none'
  confirm: null, // 확인창 { title, body, okText, onOk }

  join: (me) => set({ me, joined: true }),
  set: (patch) => set(patch),
  setIf: (k, v) => get()[k] !== v && set({ [k]: v }),
  toggleOverview: () => {
    live.overview = !get().overview
    set({ overview: live.overview })
  },
  addMessage: (m) =>
    set((s) => (s.messages.some((x) => x.id === m.id) ? s : { messages: [...s.messages.slice(-150), m] })),
  setBubble: (text) => set({ bubble: { text, until: Date.now() + 5000, key: Math.random() } }),
  clearBubble: () => set({ bubble: null }),
  doAction: (kind) =>
    set({
      holding: kind === 'coffee' ? 'coffee' : 'cookie',
      holdUntil: Date.now() + (kind === 'coffee' ? 180000 : 25000),
      emote: { kind, key: Math.random(), until: Date.now() + 3200 },
    }),
  // ☕ 커피 한잔 뽑기: 3분간 김 나는 커피잔을 들고 다님 + 동료에게 알림
  brewCoffee: () =>
    set({
      holding: 'coffee',
      holdUntil: Date.now() + 180000,
      emote: { kind: 'coffee', key: Math.random(), until: Date.now() + 3200 },
      lastBrew: { id: Math.random().toString(36).slice(2, 10), at: Date.now() },
    }),
  returnCoffee: () => set({ holding: null, holdUntil: 0 }),
  // 🎅 없음 → 산타 모자 → 루돌프 머리띠 → 없음
  cycleAccessory: () =>
    set((s) => {
      const order = [null, ...ACCESSORIES.map((x) => x.k)]
      const next = order[(order.indexOf(s.accessory) + 1) % order.length]
      try {
        localStorage.setItem('archi-office-3d-accessory', next || '')
      } catch {}
      return { accessory: next }
    }),
  // v10: 👕 꾸미기 메뉴에서 바로 고르기
  setAccessory: (a) => {
    const next = ACCESSORIES.some((x) => x.k === a) ? a : null
    try {
      localStorage.setItem('archi-office-3d-accessory', next || '')
    } catch {}
    set({ accessory: next })
  },
  clearHolding: () => set({ holding: null }),
  clearEmote: () => set({ emote: null }),
  // 스트레칭 완료 → 머리 위 '개운함 ✨'
  refresh: () => set({ emote: { kind: 'fresh', key: Math.random(), until: Date.now() + 4000 } }),
  upsertRemote: (r) => set((s) => ({ remotes: { ...s.remotes, [r.id]: { ...s.remotes[r.id], ...r, seen: Date.now() } } })),
  removeRemote: (id) =>
    set((s) => {
      const n = { ...s.remotes }
      delete n[id]
      return { remotes: n }
    }),
}))

export const fmtTime = (d) => d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
export const uid = () => Math.random().toString(36).slice(2, 10)
