// 🕹️ v22 옥상 아케이드 — 공통 기록 · 랭킹 · 채팅 공유 · 효과음
//
// Firebase Realtime Database
//   /arcade_best/{board}/{who}   사람별 최고 기록 1개 { by, score, note?, at }
//     board  punch(🥊 펀치 · 타이밍) · punchMash(👊 펀치 · 연타) · mole(🔨 두더지) · fish(🎣 대물 cm)
//            volley(🏐 점프 배구) · derby(⚾ 홈런 더비: 홈런×1000+최장m) · space(🚀 스페이스 편대전) · pantry(🍬 탕비실 대작전)
//            rhythm_{곡id}(🎵 리듬 · 곡별 — 2단계)
//     who    직원 이름 (예: 박재경) · by = '이름 직급' 표시용
//   · 보안 규칙: 기존 기록보다 '높을 때만' 덮어쓰기 가능 · 삭제 불가 → 실수로 기록이 줄어들지 않아요
//   · 사람별 최고 기록 하나만 두므로 데이터가 쌓이지 않고 TOP 3 계산이 가벼워요 (직원 5명 내외)
//   · 🏎️ 카트 랩타임은 기존 /kart_times 그대로 (명예의 전당에서 함께 보여줌)
import { useStore } from '../../store'
import { dbOn, dbSet } from '../../db'
import { sendGlobal } from '../../chat'
import { getSessionKey } from '../../net'

export const MEDALS = ['🥇', '🥈', '🥉']

/* ───────── 게임판 정보 ───────── */
const BOARDS = {
  punch: { e: '🥊', l: '펀치 머신', sub: '타이밍', unit: '점', spot: 'punch' },
  punchMash: { e: '👊', l: '펀치 머신', sub: '연타', unit: '점', spot: 'punch' },
  mole: { e: '🔨', l: '두더지잡기', sub: '30초', unit: '점', spot: 'mole' },
  fish: { e: '🎣', l: '옥상 낚시터', sub: '대물', unit: 'cm', spot: 'fish', fmt: (v) => v.toFixed(1) },
  // v25 새 게임기
  volley: { e: '🏐', l: '점프 배구', sub: 'AI 대전', unit: '점', spot: 'volley' },
  derby: { e: '⚾', l: '홈런 더비', sub: '10아웃', unit: '', spot: 'derby', fmt: (v) => `${Math.floor(v / 1000)}홈런 · ${Math.round(v % 1000)}m` },
  // 🏸⚾ v40 엑셀 위장 3D 스포츠 (배구 · 홈런 더비 자리 교체)
  badminton: { e: '🏸', l: '부서대항 배드민턴', sub: '11점 선승', unit: '', spot: 'volley', fmt: (v) => (v >= 10000 ? `🏆 ${['쉬움', '보통', '어려움'][Math.floor((v - 10000) / 1000)] || ''} 승리 · 스매시 ${v % 1000}km/h` : `스매시 ${v}km/h`) },
  baseball: { e: '⚾', l: '9회말 야구', sub: '세이브 · 끝내기', unit: '', spot: 'derby', fmt: (v) => { const w = v >= 10000; const r = w ? v - 10000 : v; const lv = w ? Math.floor(r / 1000) : -1; const k = Math.floor((r % 1000) / 10); const m = r % 10 === 1 ? '세이브' : '끝내기'; return `${w ? `🏆 ${['쉬움', '보통', '어려움'][lv] || ''} ${m}` : `${m} 실패`} · ${k}K` } },
  space: { e: '🚀', l: '스페이스 편대전', sub: '하이스코어', unit: '점', spot: 'space' },
  pantry: { e: '🍬', l: '탕비실 대작전', sub: '5분 팀전', unit: '점', spot: null },
  // 🏁 v29 100킬 클리어: 점수 = (3000 - 클리어 시간(0.1초)) × 300 + (299 - 죽은 횟수) → 빠를수록 · 덜 죽을수록 높음
  pantryClear: { e: '🏁', l: '탕비실 대작전', sub: '100킬 클리어', unit: '', spot: null, fmt: (v) => { const t = 3000 - Math.floor(v / 300); const d = 299 - (v % 300); return `${Math.floor(t / 600)}:${String(Math.floor((t % 600) / 10)).padStart(2, '0')}.${t % 10} · 💀${d}` } },
}
// 🎵 리듬 스타 곡 이름 (rhythm.js의 SONGS와 같은 id)
export const RHYTHM_TITLES = { rooftop: '옥상 위의 산책', deadline: '마감 5분 전', booster: '스카이 부스터' }
export function boardInfo(board) {
  if (BOARDS[board]) return BOARDS[board]
  if (board.startsWith('rhythm_')) return { e: '🎵', l: '리듬 스타', sub: RHYTHM_TITLES[board.slice(7)] || board.slice(7), unit: '점', spot: 'rhythm' }
  return { e: '🏆', l: board, unit: '점' }
}
export const fmtScore = (board, v) => {
  const b = boardInfo(board)
  return (b.fmt ? b.fmt(v) : Math.round(v).toLocaleString('ko-KR')) + b.unit
}

const safeKey = (v) => String(v || '').replace(/[.#$/[\]\s]/g, '').slice(0, 20)
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '')
const meInfo = () => {
  const me = useStore.getState().me
  return me ? { who: safeKey(me.name), by: `${me.name} ${me.title || ''}`.trim().slice(0, 30) } : null
}

/* ───────── 실시간 구독 ───────── */
let started = false
export function initArcade() {
  if (started) return
  started = true
  dbOn('arcade_best', (v) => {
    const out = {}
    for (const [board, people] of Object.entries(v || {})) {
      if (!people || typeof people !== 'object') continue
      out[board] = Object.entries(people)
        .map(([who, e]) => (e && typeof e.score === 'number' && isFinite(e.score) && e.score >= 0 ? { who, by: str(e.by, 30) || who, score: e.score, note: str(e.note, 60), at: typeof e.at === 'number' ? e.at : 0 } : null))
        .filter(Boolean)
        .sort((a, b) => b.score - a.score || a.at - b.at)
    }
    useStore.getState().set({ arcadeBest: out })
  })
}
export const topOf = (board, n = 3) => (useStore.getState().arcadeBest[board] || []).slice(0, n)
export function myBest(board) {
  const m = meInfo()
  return m ? (useStore.getState().arcadeBest[board] || []).find((e) => e.who === m.who) || null : null
}

/* ───────── 기록 저장 + TOP 3 진입 시 채팅 공유 ─────────
   반환 { isBest, prev, rank(전체 중 내 순위), first(새 1위인지) } */
export async function submitScore(board, score, note = '', { silent = false } = {}) {
  const m = meInfo()
  if (!m || !(score > 0)) return { isBest: false, rank: 0 } // 0점은 기록하지 않음 (v25)
  const list = useStore.getState().arcadeBest[board] || []
  const prev = list.find((e) => e.who === m.who) || null
  const rankOf = (sc) => list.filter((e) => e.who !== m.who && e.score > sc).length + 1
  if (prev && score <= prev.score) return { isBest: false, prev, rank: rankOf(prev.score) }
  const rec = { by: m.by, score, at: Date.now() }
  if (note) rec.note = String(note).slice(0, 60)
  await dbSet(`arcade_best/${board}/${m.who}`, rec)
  const rank = rankOf(score)
  const oldFirst = list[0]
  const first = rank === 1 && (!oldFirst || oldFirst.who !== m.who)
  if (rank <= 3 && !silent) {
    const b = boardInfo(board)
    const name = `${b.e} ${b.l}${b.sub ? `(${b.sub})` : ''}`
    const tail = first ? `${MEDALS[0]} 새로운 1위 등극!` : rank === 1 ? `${MEDALS[0]} 1위 기록 경신!` : `${MEDALS[rank - 1]} ${rank}위`
    sendGlobal(`[🕹️ ${name}] ${m.by} ${fmtScore(board, score)} — ${tail}`, getSessionKey()).catch(() => {})
  }
  return { isBest: true, prev, rank, first }
}

/* ───────── 3D 게임기 연출 신호 ───────── */
export const fx = (k, v = 0) => useStore.getState().set({ arcadeFx: { k, v, at: performance.now() } })

/* ───────── 🔊 효과음 (Web Audio) ───────── */
let ac = null
export const actx = () => {
  ac ||= new (window.AudioContext || window.webkitAudioContext)()
  if (ac.state === 'suspended') ac.resume()
  return ac
}
export function tone(f, dur, type = 'sine', vol = 0.15, at = 0, slide = 0) {
  try {
    const c = actx()
    const t = c.currentTime + 0.005 + at
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(c.destination)
    o.start(t)
    o.stop(t + dur + 0.02)
  } catch {}
}
export function noise(dur, freq, vol = 0.3, at = 0, type = 'lowpass') {
  try {
    const c = actx()
    const t = c.currentTime + 0.005 + at
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length)
    const src = c.createBufferSource()
    src.buffer = buf
    const f = c.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    const g = c.createGain()
    g.gain.value = vol
    src.connect(f).connect(g).connect(c.destination)
    src.start(t)
  } catch {}
}
export const asfx = {
  tick: () => tone(1200, 0.05, 'square', 0.05),
  go: () => tone(880, 0.25, 'square', 0.08),
  count: () => tone(660, 0.12, 'square', 0.07),
  punch: (p = 1) => (noise(0.25, 300 + p * 500, 0.55), tone(90 + p * 40, 0.25, 'sine', 0.35, 0, -50)),
  whack: () => (noise(0.08, 1800, 0.35, 0, 'bandpass'), tone(520, 0.07, 'square', 0.06)),
  gold: () => [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, i * 0.05)),
  bomb: () => (noise(0.5, 220, 0.6), tone(70, 0.4, 'sawtooth', 0.15, 0, -30)),
  miss: () => tone(200, 0.15, 'triangle', 0.06, 0, -60),
  end: () => [784, 659, 523].forEach((f, i) => tone(f, 0.2, 'square', 0.06, i * 0.12)),
  fanfare: () => {
    ;[[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36], [784, 0.52], [1047, 0.64]].forEach(([f, t], i) => tone(f, i === 5 ? 0.7 : 0.16, 'square', 0.07, t))
    ;[[262, 0], [330, 0.36], [392, 0.64]].forEach(([f, t]) => tone(f, 0.5, 'triangle', 0.08, t))
  },
}
