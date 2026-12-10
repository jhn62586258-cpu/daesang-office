// 🔨 v19 · 관리부 전용 뿅망치 — 누군가를 '띠용!' (잠깐 납작해졌다 튀어오름)
//   /bonks/{id} { to: 직원이름, by: '이름 직급', at }  · 추가만 가능
//   모두의 화면에서 같은 캐릭터가 띠용~ 하고, 맞은 사람에게는 알림이 떠요.
import { useStore } from './store'
import { dbOn, dbSet, newKey } from './db'
import { isAdminDept } from './roles'
import { showAnnouncement } from './notes'

export const BONK_MS = 2400 // 납작 → 띠용 복귀까지
const COOLDOWN = 8000
let lastBonk = 0

export async function bonk(name) {
  const me = useStore.getState().me
  if (!isAdminDept(me)) throw new Error('admin only')
  const left = COOLDOWN - (Date.now() - lastBonk)
  if (left > 0) return Math.ceil(left / 1000) // 남은 쿨타임(초)
  lastBonk = Date.now()
  await dbSet(`bonks/${newKey()}`, { to: String(name).slice(0, 10), by: `${me.name} ${me.title || ''}`.trim().slice(0, 30), at: Date.now() })
  return 0
}

let started = false
export function initBonks() {
  if (started) return
  started = true
  const since = Date.now() - 3000
  const seen = new Set()
  dbOn(
    'bonks',
    (v) => {
      for (const [id, b] of Object.entries(v || {})) {
        if (seen.has(id) || !b || typeof b.to !== 'string' || typeof b.at !== 'number') continue
        seen.add(id)
        if (b.at < since || Date.now() - b.at > 15000) continue // 접속 전 · 너무 오래된 건 재생 안 함
        fire(b)
      }
    },
    { last: 20 }
  )
}
function fire(b) {
  const st = useStore.getState()
  st.set({ bonked: { ...st.bonked, [b.to]: Date.now() } })
  const mine = st.me && st.me.name === b.to
  playBonk(mine ? 1 : 0.45)
  if (mine) showAnnouncement({ kind: 'bonk', text: '🔨 뿅! 띠용~ 머리 위로 별이 빙글빙글 🌟', sender: b.by, at: b.at })
  st.addMessage?.({ id: 'bonk' + b.at + b.to, system: true, text: `🔨 ${b.by}님이 ${b.to}님에게 뿅망치! 띠용~ 🌟`, time: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }), at: Date.now() })
}

// 뿅! + 띠요오옹~ (Web Audio)
let ac = null
function playBonk(vol = 1) {
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)()
    const t = ac.currentTime + 0.01
    // 뿅 (짧은 플라스틱 타격음)
    const o1 = ac.createOscillator()
    const g1 = ac.createGain()
    o1.type = 'square'
    o1.frequency.setValueAtTime(900, t)
    o1.frequency.exponentialRampToValueAtTime(180, t + 0.08)
    g1.gain.setValueAtTime(0.18 * vol, t)
    g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.1)
    o1.connect(g1).connect(ac.destination)
    o1.start(t)
    o1.stop(t + 0.12)
    // 띠요오옹~ (스프링 비브라토)
    const o2 = ac.createOscillator()
    const g2 = ac.createGain()
    const lfo = ac.createOscillator()
    const lg = ac.createGain()
    o2.type = 'triangle'
    o2.frequency.setValueAtTime(300, t + 0.12)
    o2.frequency.exponentialRampToValueAtTime(620, t + 0.9)
    lfo.frequency.value = 14
    lg.gain.value = 40
    lfo.connect(lg).connect(o2.frequency)
    g2.gain.setValueAtTime(0.0001, t + 0.1)
    g2.gain.exponentialRampToValueAtTime(0.16 * vol, t + 0.16)
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 1.1)
    o2.connect(g2).connect(ac.destination)
    o2.start(t + 0.1)
    lfo.start(t + 0.1)
    o2.stop(t + 1.15)
    lfo.stop(t + 1.15)
  } catch {}
}
