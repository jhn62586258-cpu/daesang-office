// 🌀 v57 옥상 카오스 이벤트
//   🚨 '절대 누르지 마시오' 15초 무중력       /roof_zerog { until, by, at }
//   ⚡ 먹구름 · 낙뢰 (1분마다 + 소환 버튼)     /roof_bolt  { x, z, at(내리치는 시각), by }  · 맞으면 아프로 폭탄머리 2분 (presence zp)
//   🪩 막춤 바이러스 (미러볼 줍기 · 터뜨리기)  presence dv(춤 끝나는 시각) · 반경 2m 전염 15초 · /roof_mball/{칸} 주운 사람
//   ☃️ 초대형 눈덩이에 깔리면 종잇장 5초       /roof_squash/{세션}/{id} { by, at } (받자마자 삭제) · presence sq
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from '../store'
import { dbOn, dbSet, dbRemove, newKey } from '../db'
import { getSessionKey } from '../net'
import { ROOF, ZEROG } from './layout'

const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif'
export const ZEROG_MS = 15000
export const DANCE_MS = 15000
export const ZAP_MS = 2 * 60 * 1000
export const SQUASH_MS = 5000
const hash = (s) => {
  let h = 2166136261
  for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return ((h >>> 0) % 10000) / 10000
}
export const seedOf = (name) => hash(name) * Math.PI * 2

/* ───────── 공용 알림 · 소리 ───────── */
function toast(t, ms = 3200) {
  useStore.getState().set({ petMsg: t })
  clearTimeout(toast.t)
  toast.t = setTimeout(() => useStore.getState().set({ petMsg: null }), ms)
}
let actx = null
const AC = () => (actx ||= new (window.AudioContext || window.webkitAudioContext)())
function tone(f, d, type = 'sine', vol = 0.06, f2, delay = 0) {
  try {
    const a = AC()
    const t = a.currentTime + 0.01 + delay
    const o = a.createOscillator()
    const g = a.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(g).connect(a.destination)
    o.start(t)
    o.stop(t + d + 0.05)
  } catch {}
}
const siren = () => [0, 0.5, 1, 1.5].forEach((d) => tone(620, 0.48, 'sawtooth', 0.05, 980, d))
function thunder() {
  try {
    const a = AC()
    const len = a.sampleRate * 1.6
    const buf = a.createBuffer(1, len, a.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2)
    const src = a.createBufferSource()
    src.buffer = buf
    const f = a.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 420
    const g = a.createGain()
    g.gain.value = 0.5
    src.connect(f).connect(g).connect(a.destination)
    src.start()
  } catch {}
  tone(90, 0.6, 'square', 0.08, 40)
}
const myName = () => {
  const me = useStore.getState().me
  return me ? `${me.name} ${me.title || ''}`.trim().slice(0, 30) : '누군가'
}
const onRoof = () => useStore.getState().floor === 'rooftop'

/* ═════════ 🚨 무중력 ═════════ */
let started = false
export function initChaos() {
  if (started) return
  started = true
  // 효과 만료는 1층에 내려가도 계속 확인
  setInterval(() => {
    const st = useStore.getState()
    const now = Date.now()
    if (st.zap && st.zap.until < now) st.set({ zap: null })
    if (st.dance && st.dance.until < now - 500) st.set({ dance: null })
    if (st.squash && st.squash.until < now - 1000) st.set({ squash: null })
  }, 1000)
  dbOn('roof_zerog', (v) => {
    const prev = useStore.getState().zeroG
    const z = v && +v.until > 0 ? { until: +v.until, by: String(v.by || '').slice(0, 30) } : null
    useStore.getState().set({ zeroG: z })
    if (z && z.until > Date.now() && (!prev || prev.until !== z.until) && onRoof()) {
      siren()
      toast(`🚨 ${z.by || '누군가'}님이 절대 누르지 말라는 버튼을 눌렀어요!! 15초 동안 무중력 🌌`, 4000)
    }
  })
  dbOn('roof_bolt', (v) => {
    if (v && +v.at > Date.now() - 4000) addBolt({ x: +v.x, z: +v.z, at: +v.at, by: String(v.by || '') })
  })
  dbOn('roof_mball', (v) => useStore.getState().set({ mballTaken: v && typeof v === 'object' ? v : {} }))
}
// 📄 종잇장 알림 구독 (내 세션 키가 생긴 뒤에)
let squashSub = ''
function watchSquash() {
  const sk = getSessionKey()
  if (!sk || squashSub === sk) return
  squashSub = sk
  dbOn(`roof_squash/${sk}`, (v) => {
      for (const [id, e] of Object.entries(v || {})) {
        dbRemove(`roof_squash/${sk}/${id}`).catch(() => {})
        if (!e || !(Date.now() - (+e.at || 0) < 8000)) continue
        useStore.getState().set({ squash: { until: Date.now() + SQUASH_MS } })
        tone(160, 0.25, 'square', 0.1, 60)
        toast(`📄 ${String(e.by || '누군가').slice(0, 30)}님의 초대형 눈덩이에 깔려 종잇장이 됐어요! (5초)`)
      }
  })
}
export function pressZeroG() {
  const z = useStore.getState().zeroG
  if (z && z.until > Date.now()) return toast('🌌 이미 무중력 상태예요! 두둥실~')
  const rec = { until: Date.now() + ZEROG_MS, by: myName(), at: Date.now() }
  useStore.getState().set({ zeroG: { until: rec.until, by: rec.by } })
  siren()
  toast('🚨 앗!! 누르지 말랬는데… 15초 동안 무중력! 🌌', 4000)
  dbSet('roof_zerog', rec).catch((e) => console.warn('[무중력] 저장 실패 — roof_zerog 규칙 확인', e))
}
// 0 ~ 1: 무중력 세기 (1.5초 동안 떠오르고, 끝나면 1.5초 동안 사뿐히 내려앉음)
export function zeroGAmt(now = Date.now()) {
  const z = useStore.getState().zeroG
  if (!z || !onRoof()) return 0
  const t0 = z.until - ZEROG_MS
  if (now < t0 || now > z.until + 1500) return 0
  const up = Math.min(1, (now - t0) / 1500)
  const down = Math.min(1, (z.until + 1500 - now) / 1500)
  const k = Math.min(up, down)
  return k * k * (3 - 2 * k)
}
export function zeroGY(seed, now = Date.now()) {
  const a = zeroGAmt(now)
  return a ? a * (1.5 + 0.6 * Math.sin(now / 850 + seed) + (seed % 1) * 0.8) : 0
}
// 둥둥 떠다니는 물건 (눈사람 · 붕어빵 등) 감싸기
export function Floaty({ seed = 0, children, lift = 1 }) {
  const ref = useRef()
  useFrame(() => {
    const g = ref.current
    if (!g) return
    const now = Date.now()
    const a = zeroGAmt(now)
    g.position.y = a ? a * lift * (1.2 + 0.5 * Math.sin(now / 900 + seed * 3)) : 0
    g.rotation.set(a * Math.sin(now / 1300 + seed) * 0.8, a * (now / 1500 + seed), a * Math.cos(now / 1100 + seed) * 0.6)
  })
  return <group ref={ref}>{children}</group>
}

/* ═════════ ⚡ 먹구름 · 낙뢰 ═════════ */
const BOLTS = [] // { x, z, at, by, hit }
function addBolt(b) {
  if (BOLTS.some((o) => Math.abs(o.at - b.at) < 50 && Math.hypot(o.x - b.x, o.z - b.z) < 0.1)) return
  BOLTS.push(b)
  if (BOLTS.length > 12) BOLTS.shift()
}
// 1분마다 하늘이 정한 자리 (모두에게 같음)
function naturalBolt(now) {
  const slot = Math.floor(now / 60000)
  const h = hash('bolt' + slot)
  const h2 = hash('boltz' + slot)
  const at = slot * 60000 + 40000 + Math.floor(hash('bt' + slot) * 15000)
  return { x: ROOF.x1 + 1.5 + h * (ROOF.x2 - ROOF.x1 - 3), z: ROOF.z1 + 1.2 + h2 * (ROOF.z2 - ROOF.z1 - 2.4), at, by: '', natural: true }
}
export function summonBolt() {
  const p = live.player
  const b = { x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100, at: Date.now() + 3000, by: myName() }
  addBolt(b)
  toast('⛈️ 머리 위에 먹구름이… 3초 안에 피하거나 그대로 맞아 보세요!')
  dbSet('roof_bolt', b).catch((e) => console.warn('[번개] 저장 실패 — roof_bolt 규칙 확인', e))
}
function zapMe() {
  const now = Date.now()
  useStore.getState().set({ zap: { at: now, until: now + ZAP_MS } })
  toast('⚡ 찌릿찌릿!! 벼락을 맞아 시커먼 폭탄머리가 됐어요 (2분)', 4000)
}
export const zapActive = (at, now = Date.now()) => !!at && now - at < ZAP_MS
export const zapSkull = (at, now = Date.now()) => !!at && now - at < 1000

/* ═════════ 🪩 막춤 바이러스 ═════════ */
export function startDance(src) {
  const now = Date.now()
  useStore.getState().set({ dance: { until: now + DANCE_MS } })
  beat()
  if (src === 'burst') toast('🪩 미러볼이 펑! 몸이 멋대로 움직여요… 가까이 오는 사람도 전염돼요! (15초)')
  else if (src === 'ball') toast('🪩 무지개 미러볼을 주웠어요! 주체할 수 없는 막춤 시작! (15초)')
  else toast(`🕺 막춤 바이러스에 전염됐어요!! 15초 동안 강제로 댄스~`)
}
let beatT = null
function beat() {
  clearInterval(beatT)
  let i = 0
  beatT = setInterval(() => {
    const d = useStore.getState().dance
    if (!d || d.until < Date.now()) return clearInterval(beatT)
    tone(i % 4 === 0 ? 70 : 140, 0.12, i % 4 === 0 ? 'sine' : 'triangle', i % 4 === 0 ? 0.12 : 0.03, i % 4 === 0 ? 40 : 120)
    if (i % 2 === 1) tone(1800, 0.03, 'square', 0.012)
    i++
  }, 250)
}
export const dancing = (until, now = Date.now()) => !!until && until > now
// 미러볼 아이템: 90초마다 40초 동안 옥상 어딘가에 반짝
function mballAt(now) {
  const slot = Math.floor(now / 90000)
  const start = slot * 90000 + 20000
  if (now < start || now > start + 40000) return null
  const h = hash('mb' + slot)
  const h2 = hash('mbz' + slot)
  return { slot, x: ROOF.x1 + 2 + h * (ROOF.x2 - ROOF.x1 - 4), z: ROOF.z1 + 1.5 + h2 * (ROOF.z2 - ROOF.z1 - 3) }
}

/* ═════════ 매 프레임 감시 (번개 맞기 · 미러볼 줍기 · 전염 · 종잇장 만들기) ═════════ */
let immuneUntil = 0
let lastDance = 0
const squashCool = {}
export function chaosTick(now) {
  const st = useStore.getState()
  // 끝난 효과 정리 (폭탄머리 · 막춤 · 종잇장)
  if (st.zap && st.zap.until < now) st.set({ zap: null })
  if (st.dance && st.dance.until < now - 500) st.set({ dance: null })
  if (st.squash && st.squash.until < now - 1000) st.set({ squash: null })
  if (st.me) watchSquash()
  if (st.floor !== 'rooftop' || !st.me) return
  const p = live.player
  // ⚡ 내리친 번개가 내 근처면 찌릿
  const nb = naturalBolt(now)
  addBolt(nb)
  for (const b of BOLTS) {
    if (b.hit || now < b.at) continue
    if (now - b.at > 1500) {
      b.hit = true
      continue
    }
    b.hit = true
    if (Math.hypot(p.x - b.x, p.z - b.z) < 1.3) zapMe()
    else if (Math.hypot(p.x - b.x, p.z - b.z) < 9) toast('⚡ 우르르 쾅!! 근처에 벼락이 떨어졌어요', 2200)
    if (Math.hypot(p.x - b.x, p.z - b.z) < 14) thunder()
  }
  // 🪩 미러볼 줍기
  const mb = mballAt(now)
  if (mb && !(st.mballTaken || {})[mb.slot] && Math.hypot(p.x - mb.x, p.z - mb.z) < 0.85 && !dancing(st.dance?.until, now)) {
    useStore.getState().set({ mballTaken: { ...(st.mballTaken || {}), [mb.slot]: myName() } })
    dbSet(`roof_mball/${mb.slot}`, myName()).catch(() => {})
    startDance('ball')
  }
  // 🕺 전염 (반경 2m)
  const meDancing = dancing(st.dance?.until, now)
  if (meDancing) lastDance = now
  else if (lastDance && now - lastDance < 400) immuneUntil = now + 4000 // 방금 끝났으면 4초 면역
  if (!meDancing && now > immuneUntil) {
    for (const r of Object.values(st.remotes || {})) {
      if (r && r.floor === 'rooftop' && dancing(r.dance, now) && Math.hypot(r.x - p.x, r.z - p.z) < 2) {
        startDance('virus')
        break
      }
    }
  }
}
// ☃️ 초대형 눈덩이가 동료에게 닿으면 종잇장
export function squashCheck(ball) {
  if (!ball || ball.r < 1.0) return
  const st = useStore.getState()
  const now = Date.now()
  for (const [sk, r] of Object.entries(st.remotes || {})) {
    if (!r || r.floor !== 'rooftop') continue
    if (Math.hypot(r.x - ball.x, r.z - ball.z) > ball.r + 0.3) continue
    if (squashCool[sk] && now - squashCool[sk] < 7000) continue
    squashCool[sk] = now
    dbSet(`roof_squash/${sk}/${newKey()}`, { by: myName(), at: now }).catch((e) => console.warn('[눈덩이] 전송 실패 — roof_squash 규칙 확인', e))
    tone(120, 0.3, 'square', 0.1, 50)
    toast(`📄 ${r.name || '동료'}님을 눈덩이로 꾹! 종잇장이 됐어요 ㅋㅋ`)
  }
}

/* ═════════ 캐릭터 효과 감싸기: 막춤 · 종잇장 · 무중력 회전 · 해골 깜빡 ═════════ */
export function FxWrap({ seed = 0, danceUntil, squashUntil, zapAt, lieUntil, auraUntil, children }) {
  const ref = useRef()
  const skull = useRef()
  const body = useRef()
  const hearts = useRef()
  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    const now = Date.now()
    const t = now / 1000
    let rx = 0
    let ry = 0
    let rz = 0
    let y = 0
    let sx = 1
    let sy = 1
    // 🌌 무중력: 헤엄치듯 빙글빙글
    const a = zeroGAmt(now)
    if (a) {
      rx += a * (-0.9 + Math.sin(t * 0.9 + seed) * 0.35)
      rz += a * Math.sin(t * 0.6 + seed) * 0.6
      ry += a * (t * 1.2 + seed)
    }
    // 🕺 막춤: 2초 막춤 ↔ 2초 브레이크댄스(헤드스핀)
    if (dancing(danceUntil, now)) {
      const ph = (t + seed) % 4
      if (ph < 2) {
        ry += Math.sin(t * 9) * 0.9
        rz += Math.sin(t * 12) * 0.35
        y += Math.abs(Math.sin(t * 9)) * 0.28
        sy *= 1 + Math.sin(t * 18) * 0.06
      } else {
        rx += Math.PI
        ry += t * 14
        y += 1.05
      }
    }
    // 📄 종잇장: 납작 → 5초 뒤 뿅!
    if (squashUntil && now < squashUntil + 600) {
      const left = squashUntil - now
      if (left > 0) {
        sy = 0.06
        sx = 1.75
      } else {
        const k = 1 - Math.min(1, -left / 600)
        sy = 1 + Math.sin((1 - k) * Math.PI * 2.5) * k * 0.4
        sx = 1 - Math.sin((1 - k) * Math.PI * 2.5) * k * 0.2
      }
    }
    // 👼 v58 눈 천사: 1초 동안 등을 대고 눕기
    if (lieUntil && now < lieUntil) {
      const k = Math.min(1, (lieUntil - now) / 250, (now - (lieUntil - 1100)) / 250)
      rx -= (Math.PI / 2) * Math.max(0, k)
      y += 0.16 * Math.max(0, k)
    }
    // 🍭 v60 슈가 러시: 둥둥 떠다니듯
    const aura = !!auraUntil && auraUntil > now
    if (aura) y += 0.22 + Math.sin(t * 3 + seed) * 0.08
    if (hearts.current) {
      hearts.current.visible = aura
      if (aura)
        hearts.current.children.forEach((m, i) => {
          const k = (t * 0.7 + i / 8) % 1
          const a = (i / 8) * Math.PI * 2 + t
          m.position.set(Math.cos(a) * 0.55, 0.2 + k * 1.9, Math.sin(a) * 0.55)
          m.material.opacity = 0.9 * Math.sin(k * Math.PI)
          m.rotation.z = Math.PI
        })
    }
    g.rotation.set(rx, ry, rz)
    g.position.y = THREE.MathUtils.damp(g.position.y, y, 14, dt)
    g.scale.set(sx, sy, sx)
    // 💀 벼락 직후 1초: 해골 깜빡
    const sk = zapSkull(zapAt, now)
    const blink = sk && Math.floor(now / 110) % 2 === 0
    if (skull.current) skull.current.visible = blink
    if (body.current) body.current.visible = !blink
  })
  return (
    <group ref={ref}>
      <group ref={body}>{children}</group>
      <group ref={skull} visible={false}>
        <Skull />
      </group>
      <group ref={hearts} visible={false}>
        {Array.from({ length: 8 }, (_, i) => (
          <HeartMesh key={i} c={i % 2 ? '#ff6b9d' : '#ffa8c5'} />
        ))}
      </group>
    </group>
  )
}
const heartShape = (() => {
  const s = new THREE.Shape()
  s.moveTo(0, -0.06)
  s.bezierCurveTo(-0.13, 0.04, -0.07, 0.13, 0, 0.06)
  s.bezierCurveTo(0.07, 0.13, 0.13, 0.04, 0, -0.06)
  return new THREE.ShapeGeometry(s)
})()
function HeartMesh({ c }) {
  return (
    <mesh geometry={heartShape} scale={2.6}>
      <meshBasicMaterial color={c} transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  )
}
function Skull() {
  const glow = { color: '#ffffff', emissive: '#9be7ff', emissiveIntensity: 1.2, toneMapped: false }
  return (
    <group>
      <mesh position={[0, 1.3, 0]}>
        <sphereGeometry args={[0.3, 16, 12]} />
        <meshStandardMaterial {...glow} />
      </mesh>
      <mesh position={[0, 1.08, 0.05]}>
        <boxGeometry args={[0.3, 0.14, 0.26]} />
        <meshStandardMaterial {...glow} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.11, 1.32, 0.26]}>
          <sphereGeometry args={[0.075, 10, 8]} />
          <meshBasicMaterial color="#111" />
        </mesh>
      ))}
      <mesh position={[0, 1.22, 0.29]}>
        <coneGeometry args={[0.035, 0.06, 3]} />
        <meshBasicMaterial color="#111" />
      </mesh>
      {/* 뼈대 */}
      <mesh position={[0, 0.72, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.55, 6]} />
        <meshStandardMaterial {...glow} />
      </mesh>
      {[0.85, 0.75, 0.65].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.16, 0.02, 6, 16]} />
          <meshStandardMaterial {...glow} />
        </mesh>
      ))}
      {[-1, 1].map((k) => (
        <group key={'l' + k}>
          <mesh position={[k * 0.1, 0.25, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.45, 6]} />
            <meshStandardMaterial {...glow} />
          </mesh>
          <mesh position={[k * 0.25, 0.7, 0]} rotation={[0, 0, k * 0.3]}>
            <cylinderGeometry args={[0.022, 0.022, 0.4, 6]} />
            <meshStandardMaterial {...glow} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/* ═════════ 3D: 비상 버튼 · 먹구름 · 번개 · 미러볼 ═════════ */
const ptr = {
  onPointerOver: (e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer')),
  onPointerOut: () => (document.body.style.cursor = ''),
}
export function ZeroGButton() {
  const btn = useRef()
  const lamp = useRef()
  const sign = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 360
    c.height = 120
    const g = c.getContext('2d')
    g.fillStyle = '#ffd43b'
    g.beginPath()
    g.roundRect(4, 4, 352, 112, 16)
    g.fill()
    g.fillStyle = '#212529'
    for (let i = -2; i < 14; i++) {
      g.beginPath()
      g.moveTo(i * 30, 116)
      g.lineTo(i * 30 + 14, 116)
      g.lineTo(i * 30 + 26, 104)
      g.lineTo(i * 30 + 12, 104)
      g.fill()
    }
    g.fillStyle = '#c92a2a'
    g.font = `900 40px ${FONT}`
    g.textAlign = 'center'
    g.fillText('🚨 절대 누르지 마시오', 180, 62)
    g.font = `800 18px ${FONT}`
    g.fillStyle = '#495057'
    g.fillText('DO NOT PRESS · 무중력 실험 장치', 180, 92)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useFrame(() => {
    const on = zeroGAmt() > 0
    const k = on ? (Math.floor(Date.now() / 250) % 2 ? 2.5 : 0.3) : 0.6 + Math.sin(Date.now() / 400) * 0.25
    if (btn.current) btn.current.emissiveIntensity = k
    if (lamp.current) lamp.current.intensity = on ? k : 0.15
  })
  const Z = ZEROG
  const go = (e) => {
    e.stopPropagation()
    window.dispatchEvent(new CustomEvent('roof-approach', { detail: { id: 'zerog' } }))
  }
  return (
    <group position={[Z.x, 0, Z.z]} onClick={go} {...ptr}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.2, 0.9, 16]} />
        <meshStandardMaterial color="#343a40" metalness={0.4} roughness={0.5} />
      </mesh>
      {[0.25, 0.55].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[0.205, 0.205, 0.08, 16]} />
          <meshStandardMaterial color="#ffd43b" />
        </mesh>
      ))}
      <mesh position={[0, 0.93, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.06, 18]} />
        <meshStandardMaterial color="#adb5bd" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 1.0, 0]}>
        <sphereGeometry args={[0.15, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial ref={btn} color="#ff2a2a" emissive="#ff0000" emissiveIntensity={0.7} roughness={0.25} />
      </mesh>
      {/* 투명 안전 덮개 (열린 상태) */}
      <mesh position={[0, 1.08, -0.2]} rotation={[-1.1, 0, 0]}>
        <boxGeometry args={[0.36, 0.02, 0.36]} />
        <meshStandardMaterial color="#e7f5ff" transparent opacity={0.35} />
      </mesh>
      <pointLight ref={lamp} position={[0, 1.3, 0.2]} color="#ff3030" intensity={0.15} distance={3} />
      {/* 팻말 */}
      <group position={[0.55, 0, 0.05]}>
        <mesh position={[0, 0.45, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.9, 6]} />
          <meshStandardMaterial color="#868e96" />
        </mesh>
        <mesh position={[0, 0.98, 0]}>
          <planeGeometry args={[0.72, 0.24]} />
          <meshStandardMaterial map={sign} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  )
}
function boltGeom() {
  const pts = []
  let x = 0
  let z = 0
  for (let i = 0; i <= 12; i++) {
    pts.push(new THREE.Vector3(x, 9 - i * 0.75, z))
    x += (Math.random() - 0.5) * 0.7
    z += (Math.random() - 0.5) * 0.7
  }
  pts[pts.length - 1].set(0, 0, 0)
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.07, 5)
}
function Storm() {
  const [, tick] = useState(0)
  useEffect(() => {
    const iv = setInterval(() => tick((n) => n + 1), 500)
    return () => clearInterval(iv)
  }, [])
  const now = Date.now()
  const list = [...BOLTS, naturalBolt(now)].filter((b, i, a) => b.at - now < 6000 && now - b.at < 1200 && a.findIndex((o) => Math.abs(o.at - b.at) < 50) === i)
  return list.map((b) => <StormCell key={b.at + ':' + b.x} b={b} />)
}
function StormCell({ b }) {
  const cloud = useRef()
  const bolt = useRef()
  const light = useRef()
  const geo = useMemo(boltGeom, [])
  useFrame(() => {
    const now = Date.now()
    const pre = Math.min(1, Math.max(0, 1 - (b.at - now) / 5000))
    if (cloud.current) {
      cloud.current.scale.setScalar(0.4 + pre * 0.6)
      cloud.current.position.y = 8.5 + Math.sin(now / 300) * 0.05
      cloud.current.children.forEach((m) => m.material && (m.material.opacity = 0.35 + pre * 0.55))
    }
    const strike = now >= b.at && now - b.at < 450
    const fl = strike && Math.floor((now - b.at) / 70) % 2 === 0
    if (bolt.current) bolt.current.visible = fl
    if (light.current) light.current.intensity = fl ? 9 : pre > 0.85 && Math.random() < 0.08 ? 2 : 0
  })
  return (
    <group position={[b.x, 0, b.z]}>
      <group ref={cloud}>
        {[
          [0, 0, 0, 1.0],
          [0.9, -0.1, 0.2, 0.8],
          [-0.9, -0.1, -0.1, 0.75],
          [0.3, 0.4, -0.3, 0.7],
          [-0.3, 0.2, 0.4, 0.65],
        ].map(([x, y, z, r], i) => (
          <mesh key={i} position={[x, y, z]}>
            <sphereGeometry args={[r, 12, 10]} />
            <meshStandardMaterial color="#3d4252" roughness={1} transparent opacity={0.5} />
          </mesh>
        ))}
      </group>
      <mesh ref={bolt} geometry={geo} visible={false}>
        <meshBasicMaterial color="#fff9c4" toneMapped={false} />
      </mesh>
      <pointLight ref={light} position={[0, 3, 0]} color="#e0f0ff" intensity={0} distance={14} />
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.1, 1.3, 32]} />
        <meshBasicMaterial color="#ffd43b" transparent opacity={0.55} />
      </mesh>
    </group>
  )
}
function MirrorBallItem() {
  const taken = useStore((s) => s.mballTaken) || {}
  const [, tick] = useState(0)
  useEffect(() => {
    const iv = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(iv)
  }, [])
  const mb = mballAt(Date.now())
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!ref.current) return
    ref.current.rotation.y = clock.elapsedTime * 2
    ref.current.position.y = 0.45 + Math.sin(clock.elapsedTime * 3) * 0.08
  })
  if (!mb || taken[mb.slot]) return null
  return (
    <group position={[mb.x, 0, mb.z]}>
      <group ref={ref}>
        <DiscoMesh r={0.22} />
      </group>
      <pointLight position={[0, 0.8, 0]} color="#ff9cf0" intensity={1.2} distance={2.5} />
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.3, 0.42, 28]} />
        <meshBasicMaterial color="#e599f7" transparent opacity={0.7} />
      </mesh>
    </group>
  )
}
let discoTex = null
function DiscoMesh({ r }) {
  const tex = useMemo(() => {
    if (discoTex) return discoTex
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 128
    const g = c.getContext('2d')
    const cols = ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc', '#ffffff', '#f783ac']
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 16; x++) {
        g.fillStyle = cols[(x * 3 + y * 5) % cols.length]
        g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14)
      }
    discoTex = new THREE.CanvasTexture(c)
    discoTex.colorSpace = THREE.SRGBColorSpace
    return discoTex
  }, [])
  return (
    <mesh>
      <sphereGeometry args={[r, 20, 14]} />
      <meshStandardMaterial map={tex} metalness={0.8} roughness={0.15} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.5} />
    </mesh>
  )
}
// 누군가 막춤 중이면 옥상 하늘에 대형 미러볼 + 무지개 조명
function SkyDisco() {
  const ref = useRef()
  const beams = useRef()
  useFrame(({ clock }) => {
    const st = useStore.getState()
    const now = Date.now()
    const on = dancing(st.dance?.until, now) || Object.values(st.remotes || {}).some((r) => r && r.floor === 'rooftop' && dancing(r.dance, now))
    if (ref.current) {
      ref.current.visible = on
      ref.current.rotation.y = clock.elapsedTime * 0.8
    }
    if (beams.current) beams.current.rotation.y = -clock.elapsedTime * 1.3
  })
  const cols = ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc', '#f783ac']
  return (
    <group ref={ref} position={[(ROOF.x1 + ROOF.x2) / 2, 6.5, (ROOF.z1 + ROOF.z2) / 2]} visible={false}>
      <mesh position={[0, 1.3, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 2.6, 6]} />
        <meshStandardMaterial color="#adb5bd" />
      </mesh>
      <DiscoMesh r={0.8} />
      <group ref={beams}>
        {cols.map((c, i) => {
          const a = (i / cols.length) * Math.PI * 2
          return (
            <mesh key={c} position={[Math.cos(a) * 2.2, -3.1, Math.sin(a) * 2.2]} rotation={[Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]}>
              <coneGeometry args={[1.1, 6.4, 18, 1, true]} />
              <meshBasicMaterial color={c} transparent opacity={0.13} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          )
        })}
      </group>
      <pointLight color="#ff9cf0" intensity={2} distance={18} />
    </group>
  )
}
export function ChaosLayer() {
  useEffect(() => initChaos(), [])
  useFrame(() => chaosTick(Date.now()))
  return (
    <group>
      <ZeroGButton />
      <Storm />
      <MirrorBallItem />
      <SkyDisco />
    </group>
  )
}

/* ═════════ 화면 효과 ═════════ */
export function ChaosHUD() {
  const z = useStore((s) => s.zeroG)
  const [, tick] = useState(0)
  useEffect(() => {
    const iv = setInterval(() => tick((n) => n + 1), 500)
    return () => clearInterval(iv)
  }, [])
  const left = z ? Math.ceil((z.until - Date.now()) / 1000) : 0
  if (!z || left <= 0) return null
  return (
    <>
      <div className="zg-alarm" />
      <div className="zg-banner">
        🚨 무중력 발동! <b>{left}</b>초 · {z.by ? `${z.by}님이 눌렀어요` : ''}
      </div>
    </>
  )
}
