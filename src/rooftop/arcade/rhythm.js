// 🎵 리듬 스타 — 곡 · 악보 · 소리 (모두 직접 만든 곡을 Web Audio로 실시간 합성 · 음원 파일/저작권 걱정 없음)
//
//   곡 = BPM + 코드 진행 + 고정 시드로 만든 멜로디 → 매번 똑같이 연주돼요
//   악보 = 같은 곡에서 난이도별로 노트를 뽑아요
//     Easy   : 4분음표 위주 · 한 번에 1개
//     Normal : 멜로디 8분음표 · 가끔 동시 2개
//     Crazy  : 16분음표 꾸밈 · 동시 2개 자주 · 연타
//   시간 기준은 AudioContext 시계(소리와 노트가 어긋나지 않게)
import { actx } from './arcade'

export const SONGS = [
  { id: 'rooftop', t: '옥상 위의 산책', mood: '🌤️ 산뜻 · 느긋', bpm: 100, key: 60, minor: false, prog: [0, 5, 3, 4], bars: 16, seed: 11, color: '#4dabf7', lead: 'triangle' },
  { id: 'deadline', t: '마감 5분 전', mood: '⏰ 긴박 · 신남', bpm: 132, key: 57, minor: true, prog: [0, 5, 2, 6], bars: 20, seed: 29, color: '#ff6b6b', lead: 'square' },
  { id: 'booster', t: '스카이 부스터', mood: '🏎️ 질주 · 하이텐션', bpm: 158, key: 62, minor: false, prog: [0, 4, 5, 3], bars: 24, seed: 47, color: '#b197fc', lead: 'sawtooth' },
]
export const DIFFS = {
  easy: { l: 'Easy', mul: 0.6, c: '#51cf66' },
  normal: { l: 'Normal', mul: 0.8, c: '#fcc419' },
  crazy: { l: 'Crazy', mul: 1.0, c: '#f03e3e' },
}
export const JUDGE = [
  { k: 'perfect', l: 'PERFECT', w: 1, ms: 45, c: '#ffd43b' },
  { k: 'great', l: 'GREAT', w: 0.7, ms: 90, c: '#69db7c' },
  { k: 'good', l: 'GOOD', w: 0.4, ms: 135, c: '#74c0fc' },
]
export const MISS_MS = 135
export const LANE_KEYS = [
  ['KeyD', 'ArrowLeft'],
  ['KeyF', 'ArrowDown'],
  ['KeyJ', 'ArrowUp'],
  ['KeyK', 'ArrowRight'],
]
export const INTRO_BARS = 1

const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const MINOR = [0, 2, 3, 5, 7, 8, 10]
function rng(seed) {
  let s = seed % 2147483647
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}
const scaleOf = (song) => (song.minor ? MINOR : MAJOR)
// 음계 도수 → MIDI
const deg2midi = (song, d, oct = 0) => {
  const sc = scaleOf(song)
  const o = Math.floor(d / 7)
  return song.key + sc[((d % 7) + 7) % 7] + 12 * (o + oct)
}

/* ───────── 곡 → 음표 이벤트 (16분음표 step 단위) ───────── */
const cache = new Map()
export function compose(song) {
  if (cache.has(song.id)) return cache.get(song.id)
  const r = rng(song.seed)
  const fast = song.bpm >= 140
  const total = song.bars * 16
  const drums = [] // { step, k: kick|snare|hat|crash }
  const bass = [] // { step, midi, len }
  const chords = [] // { step, midis, len }
  const melody = [] // { step, midi, len, deg }
  // 같은 리듬 모티프를 2마디마다 반복 · 변주 (기억하기 쉬운 곡)
  const motifs = Array.from({ length: 3 }, () => Array.from({ length: 16 }, (_, i) => (i % 2 === 0 ? r() < 0.72 : r() < (fast ? 0.3 : 0.12))))
  let deg = 4
  for (let bar = 0; bar < song.bars; bar++) {
    const root = song.prog[bar % song.prog.length]
    const s0 = bar * 16
    const section = Math.floor(bar / 4) % 4 // 0 도입 · 1 전개 · 2 클라이맥스 · 3 마무리
    // 드럼
    for (let i = 0; i < 16; i++) {
      const st = s0 + i
      if (i % 8 === 0 || (fast && i % 4 === 0) || (section === 2 && i === 14)) drums.push({ step: st, k: 'kick' })
      if (i === 4 || i === 12) drums.push({ step: st, k: 'snare' })
      if (i % 2 === 0 || (section >= 2 && fast)) drums.push({ step: st, k: 'hat' })
    }
    if (bar % 4 === 0) drums.push({ step: s0, k: 'crash' })
    // 베이스 · 코드
    const rootMidi = deg2midi(song, root, -2)
    for (let i = 0; i < 16; i += fast ? 2 : 4) bass.push({ step: s0 + i, midi: rootMidi + (i % 8 === 6 ? 7 : 0), len: fast ? 2 : 4 })
    chords.push({ step: s0, len: 16, midis: [0, 2, 4].map((k) => deg2midi(song, root + k, -1)) })
    // 멜로디
    const motif = motifs[bar % 4 === 3 ? 2 : (bar >> 1) % 2]
    for (let i = 0; i < 16; i++) {
      if (!motif[i]) continue
      if (section === 0 && i % 4 !== 0 && r() < 0.4) continue
      // 코드 구성음 쪽으로 끌리는 랜덤 워크
      const target = root + [0, 2, 4][Math.floor(r() * 3)] + 7
      deg += Math.sign(target - deg) * (r() < 0.6 ? 1 : 0) + (r() < 0.25 ? (r() < 0.5 ? -1 : 1) : 0)
      deg = Math.max(2, Math.min(13, deg))
      melody.push({ step: s0 + i, midi: deg2midi(song, deg), len: i % 2 ? 1 : 2, deg, strong: i % 4 === 0 })
    }
  }
  // 마지막 마디 마무리 음
  melody.push({ step: total - 4, midi: deg2midi(song, song.prog[0] + 7), len: 4, deg: 7, strong: true })
  const out = { drums, bass, chords, melody, total }
  cache.set(song.id, out)
  return out
}

/* ───────── 악보 (노트) ───────── */
export function chartOf(song, diff) {
  const m = compose(song)
  const r = rng(song.seed * 7 + diff.length)
  const notes = [] // { step, lane }
  const used = new Map() // step → Set(lanes)
  const add = (step, lane) => {
    const set = used.get(step) || new Set()
    if (set.has(lane)) return false
    // 같은 레인 너무 붙지 않게 (Easy · Normal)
    const gap = diff === 'crazy' ? 1 : diff === 'normal' ? 2 : 4
    for (let k = 1; k < gap; k++) if ((used.get(step - k) || new Set()).has(lane)) return false
    set.add(lane)
    used.set(step, set)
    notes.push({ step, lane })
    return true
  }
  const laneOf = (n) => ((n.deg % 4) + 4) % 4
  const kicks = new Set(m.drums.filter((d) => d.k === 'kick' || d.k === 'snare').map((d) => d.step))
  if (diff === 'easy') {
    for (let st = 0; st < m.total; st += 4) {
      const mel = m.melody.find((n) => n.step === st)
      if (mel) add(st, laneOf(mel))
      else if (kicks.has(st) && r() < 0.55) add(st, Math.floor(r() * 4))
    }
  } else {
    for (const n of m.melody) {
      if (diff === 'normal' && n.step % 2) continue
      if (!add(n.step, laneOf(n))) add(n.step, (laneOf(n) + 1) % 4)
      const chordP = diff === 'crazy' ? (n.strong ? 0.45 : 0.12) : n.strong && n.step % 16 === 0 ? 0.5 : 0
      if (r() < chordP) add(n.step, (laneOf(n) + 2) % 4)
    }
    // 빈 박에 드럼 노트
    for (let st = 0; st < m.total; st += diff === 'crazy' ? 2 : 4) {
      if (used.has(st)) continue
      if (kicks.has(st) && r() < (diff === 'crazy' ? 0.75 : 0.5)) add(st, Math.floor(r() * 4))
    }
    // Crazy: 16분 연타 꾸밈
    if (diff === 'crazy')
      for (let st = 1; st < m.total; st += 2) {
        if (used.has(st) || used.has(st - 1) === false) continue
        if (r() < 0.22) add(st, Math.floor(r() * 4))
      }
  }
  notes.sort((a, b) => a.step - b.step || a.lane - b.lane)
  return notes
}

/* ───────── 연주 (예약 재생) ───────── */
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12)
let noiseBuf = null
export function playSong(song, t0, vol = 0.9) {
  const c = actx()
  const master = c.createGain()
  master.gain.value = vol
  master.connect(c.destination)
  const m = compose(song)
  const sd = 60 / song.bpm / 4
  const T = (step) => t0 + (INTRO_BARS * 16 + step) * sd
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const osc = (type, f, t, dur, v, slide) => {
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(v, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(master)
    o.start(t)
    o.stop(t + dur + 0.02)
  }
  const nz = (t, dur, v, freq, type = 'highpass') => {
    const s = c.createBufferSource()
    s.buffer = noiseBuf
    const f = c.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    const g = c.createGain()
    g.gain.setValueAtTime(v, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    s.connect(f).connect(g).connect(master)
    s.start(t)
    s.stop(t + dur + 0.02)
  }
  // 카운트인 (스틱 4번)
  for (let i = 0; i < 4; i++) osc('square', i === 0 ? 1760 : 1320, t0 + i * sd * 4, 0.05, 0.08)
  for (const d of m.drums) {
    const t = T(d.step)
    if (d.k === 'kick') osc('sine', 150, t, 0.22, 0.55, 45)
    else if (d.k === 'snare') (nz(t, 0.14, 0.28, 1500), osc('triangle', 220, t, 0.08, 0.12))
    else if (d.k === 'hat') nz(t, 0.035, 0.07, 7000)
    else if (d.k === 'crash') nz(t, 0.9, 0.08, 5000)
  }
  for (const b of m.bass) osc('triangle', hz(b.midi), T(b.step), b.len * sd * 0.95, 0.22)
  for (const ch of m.chords) ch.midis.forEach((mm) => osc('sine', hz(mm), T(ch.step), ch.len * sd, 0.045))
  for (const n of m.melody) osc(song.lead, hz(n.midi), T(n.step), Math.max(0.12, n.len * sd * 1.1), song.lead === 'sawtooth' ? 0.05 : song.lead === 'square' ? 0.06 : 0.12)
  const end = T(m.total) + 0.6
  return {
    end,
    stop: () => {
      try {
        master.gain.setTargetAtTime(0, c.currentTime, 0.03)
        setTimeout(() => master.disconnect(), 200)
      } catch {}
    },
  }
}
// 키 누를 때 '틱' (판정음)
export function hitClick(k) {
  try {
    const c = actx()
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = 'sine'
    o.frequency.value = k === 'perfect' ? 1500 : 1100
    const t = c.currentTime
    g.gain.setValueAtTime(0.05, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04)
    o.connect(g).connect(c.destination)
    o.start(t)
    o.stop(t + 0.05)
  } catch {}
}
