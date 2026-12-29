// 🎋 v54 비밀 이글루 대나무숲 — 이글루 안에서만 들리는 완전 익명 외침
//   · 이글루 안으로 걸어 들어가면 화면 아래 입력창 + [📢 외치기]
//   · 이름 · uid 없이 { t, at } 만 /igloo_live 에 잠깐 올렸다가 7.5초 뒤 삭제 (접속이 끊겨도 서버가 자동 삭제)
//   · 이글루 안에 있는 사람만 구독 → 들어온 뒤의 외침만 7초 동안 말풍선으로 두둥실
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from '../store'
import { dbOn, dbRemove, dbSetEphemeral, newKey } from '../db'
import { BAMBOO } from './layout'

const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif'
const SHOW_MS = 7000

/* ───────── 데이터: 이글루 안에 있을 때만 구독 ───────── */
let off = null
const seen = new Set()
function subscribe(on) {
  if (on && !off) {
    let first = true
    off = dbOn('igloo_live', (v) => {
      const now = Date.now()
      const arrivals = []
      for (const [id, e] of Object.entries(v || {})) {
        if (!e || typeof e.t !== 'string' || seen.has(id)) continue
        seen.add(id)
        // 들어오기 전에 이미 있던 외침은 보여 주지 않음 (마침 같이 있을 때만)
        if (!first || (+e.at && Math.abs(now - e.at) < 1500)) arrivals.push({ id, t: e.t.slice(0, 60), shown: now, lane: Math.random() })
        // 오래 남은 찌꺼기는 아무나 정리
        if (+e.at && now - e.at > 20000) dbRemove(`igloo_live/${id}`).catch(() => {})
      }
      first = false
      if (arrivals.length) {
        const cur = (useStore.getState().iglooShouts || []).filter((x) => now - x.shown < SHOW_MS)
        useStore.getState().set({ iglooShouts: [...cur, ...arrivals].slice(-8) })
        echo()
      }
    })
  } else if (!on && off) {
    off()
    off = null
    useStore.getState().set({ iglooShouts: [] })
  }
}
export async function shout(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 60)
  if (!t) return
  const id = newKey()
  await dbSetEphemeral(`igloo_live/${id}`, { t, at: Date.now() }).catch((e) => {
    console.warn('[대나무숲] 외치기 실패 — database.rules.json 의 igloo_live 규칙을 확인해 주세요', e)
    // 서버가 막아도 내 화면엔 보이게
    seen.add(id)
    const now = Date.now()
    useStore.getState().set({ iglooShouts: [...(useStore.getState().iglooShouts || []), { id, t, shown: now, lane: Math.random() }].slice(-8) })
  })
  setTimeout(() => dbRemove(`igloo_live/${id}`).catch(() => {}), SHOW_MS + 500)
}
let actx = null
function echo() {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)()
    const t0 = actx.currentTime + 0.01
    ;[0, 0.18, 0.36].forEach((d, i) => {
      const o = actx.createOscillator()
      const g = actx.createGain()
      o.type = 'sine'
      o.frequency.setValueAtTime(520 - i * 40, t0 + d)
      g.gain.setValueAtTime(0.0001, t0 + d)
      g.gain.exponentialRampToValueAtTime(0.05 / (i + 1), t0 + d + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.35)
      o.connect(g).connect(actx.destination)
      o.start(t0 + d)
      o.stop(t0 + d + 0.4)
    })
  } catch {}
}

/* ───────── 3D: 아담한 이글루 + 대나무 + 말풍선 ───────── */
let blockTex = null
function iceTex() {
  if (blockTex) return blockTex
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const g = c.getContext('2d')
  g.fillStyle = '#f7fbff'
  g.fillRect(0, 0, 256, 128)
  g.strokeStyle = 'rgba(150,180,215,.55)'
  g.lineWidth = 3
  for (let r = 0; r < 4; r++) {
    const y = r * 32
    g.beginPath()
    g.moveTo(0, y)
    g.lineTo(256, y)
    g.stroke()
    for (let k = 0; k < 6; k++) {
      const x = ((k + (r % 2) * 0.5) * 256) / 6
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x, y + 32)
      g.stroke()
    }
  }
  blockTex = new THREE.CanvasTexture(c)
  blockTex.colorSpace = THREE.SRGBColorSpace
  blockTex.wrapS = blockTex.wrapT = THREE.RepeatWrapping
  blockTex.repeat.set(3, 1.5)
  return blockTex
}
function signTex() {
  const c = document.createElement('canvas')
  c.width = 300
  c.height = 90
  const g = c.getContext('2d')
  g.fillStyle = '#f4fce3'
  g.beginPath()
  g.roundRect(4, 4, 292, 82, 18)
  g.fill()
  g.strokeStyle = '#5c940d'
  g.lineWidth = 5
  g.stroke()
  g.fillStyle = '#2b8a3e'
  g.font = `900 30px ${FONT}`
  g.textAlign = 'center'
  g.fillText('🎋 대나무숲', 150, 44)
  g.font = `700 18px ${FONT}`
  g.fillStyle = '#5c940d'
  g.fillText('들어가서 익명으로 외쳐요', 150, 72)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
const STALKS = [
  [0.95, -0.35, 1.9],
  [1.12, -0.05, 2.25],
  [0.98, 0.3, 1.7],
  [1.25, 0.25, 2.0],
  [1.3, -0.4, 1.6],
]
export function BambooIgloo() {
  const B = BAMBOO
  const dome = useRef()
  const inside = useRef(false)
  const sign = useMemo(signTex, [])
  const map = useMemo(iceTex, [])
  useFrame((_, dt) => {
    const p = live.player
    const st = useStore.getState()
    const on = st.floor === 'rooftop' && Math.hypot(p.x - B.x, p.z - B.z) < B.r - 0.12 && !p.flying
    if (on !== inside.current) {
      inside.current = on
      st.set({ inIgloo: on })
      subscribe(on)
    }
    // 안에 들어가면 지붕이 반투명해져 내 캐릭터가 보임
    if (dome.current) {
      const m = dome.current.material
      m.opacity = THREE.MathUtils.damp(m.opacity, on ? 0.32 : 1, 6, dt)
      m.transparent = m.opacity < 0.99
      m.depthWrite = !m.transparent
    }
  })
  useEffect(() => () => subscribe(false), [])
  return (
    <group position={[B.x, 0.035, B.z]}>
      {/* 눈 블록 돔 */}
      <mesh ref={dome} castShadow receiveShadow>
        <sphereGeometry args={[B.r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial map={map} color="#ffffff" roughness={0.85} side={THREE.DoubleSide} transparent opacity={1} />
      </mesh>
      {/* 입구 굴 (서쪽 · 광장 쪽) */}
      <group position={[-B.r + 0.05, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0, 0]}>
          <cylinderGeometry args={[0.32, 0.32, 0.42, 18, 1, true, -Math.PI / 2, Math.PI]} />
          <meshStandardMaterial map={map} color="#f8fbff" roughness={0.85} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.0, -0.21]} rotation={[0, Math.PI, 0]}>
          <ringGeometry args={[0.2, 0.33, 18, 1, 0, Math.PI]} />
          <meshStandardMaterial color="#e7f0fa" side={THREE.DoubleSide} />
        </mesh>
      </group>
      {/* 안쪽 은은한 불빛 */}
      <pointLight position={[0, 0.35, 0]} color="#bfe3ff" intensity={0.6} distance={1.8} />
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[B.r - 0.05, 28]} />
        <meshStandardMaterial color="#e3effa" />
      </mesh>
      {/* 🎋 대나무 몇 그루 (동쪽) */}
      {STALKS.map(([x, z, h], i) => (
        <group key={i} position={[x, 0, z]} rotation={[0, i, (i % 2 ? 1 : -1) * 0.04]}>
          {Array.from({ length: Math.round(h / 0.32) }, (_, k) => (
            <group key={k}>
              <mesh position={[0, 0.16 + k * 0.32, 0]}>
                <cylinderGeometry args={[0.032, 0.035, 0.3, 8]} />
                <meshStandardMaterial color={k % 2 ? '#69a84f' : '#5c9a43'} roughness={0.5} />
              </mesh>
              <mesh position={[0, 0.31 + k * 0.32, 0]}>
                <cylinderGeometry args={[0.038, 0.038, 0.025, 8]} />
                <meshStandardMaterial color="#4a7f35" />
              </mesh>
            </group>
          ))}
          {[0, 1, 2].map((k) => (
            <mesh key={'l' + k} position={[0.09 * (k - 1), h - 0.1 - k * 0.22, 0.04]} rotation={[0.3, k * 2, (k - 1) * 0.9 + 0.4]} scale={[0.35, 1, 0.08]}>
              <sphereGeometry args={[0.16, 8, 6]} />
              <meshStandardMaterial color="#7cc35a" roughness={0.7} />
            </mesh>
          ))}
        </group>
      ))}
      {/* 팻말 */}
      <group position={[-B.r - 0.25, 0, 0.55]}>
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.6, 6]} />
          <meshStandardMaterial color="#a47148" />
        </mesh>
        <mesh position={[0, 0.66, 0]}>
          <planeGeometry args={[0.66, 0.2]} />
          <meshStandardMaterial map={sign} side={THREE.DoubleSide} />
        </mesh>
      </group>
      <Bubbles />
    </group>
  )
}
function bubbleTex(t) {
  const c = document.createElement('canvas')
  const g = c.getContext('2d')
  g.font = `800 34px ${FONT}`
  const w = Math.min(980, Math.max(160, g.measureText(t).width + 60))
  c.width = Math.ceil(w)
  c.height = 110
  g.font = `800 34px ${FONT}`
  g.fillStyle = 'rgba(255,255,255,0.96)'
  g.strokeStyle = '#8ce99a'
  g.lineWidth = 5
  g.beginPath()
  g.roundRect(4, 4, w - 8, 78, 30)
  g.fill()
  g.stroke()
  g.beginPath()
  g.moveTo(w / 2 - 14, 80)
  g.lineTo(w / 2, 104)
  g.lineTo(w / 2 + 14, 80)
  g.fill()
  g.fillStyle = '#1b5e20'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(t, w / 2, 44, w - 40)
  const tx = new THREE.CanvasTexture(c)
  tx.colorSpace = THREE.SRGBColorSpace
  return { tx, aspect: w / 110 }
}
function Bubbles() {
  const list = useStore((s) => s.iglooShouts) || []
  return list.map((e) => <Bubble key={e.id} e={e} />)
}
function Bubble({ e }) {
  const ref = useRef()
  const { tx, aspect } = useMemo(() => bubbleTex(e.t), [e.t])
  useEffect(() => () => tx.dispose(), [tx])
  useFrame(() => {
    const k = (Date.now() - e.shown) / SHOW_MS
    const s = ref.current
    if (!s) return
    if (k >= 1) {
      s.visible = false
      const cur = useStore.getState().iglooShouts || []
      if (cur.some((x) => x.id === e.id)) useStore.getState().set({ iglooShouts: cur.filter((x) => x.id !== e.id) })
      return
    }
    s.position.set((e.lane - 0.5) * 0.9, 1.75 + k * 1.4, 0)
    s.material.opacity = k < 0.08 ? k / 0.08 : k > 0.8 ? (1 - k) / 0.2 : 1
  })
  const h = 0.62
  return (
    <sprite ref={ref} scale={[h * aspect, h, 1]} renderOrder={6}>
      <spriteMaterial map={tx} transparent depthWrite={false} depthTest={false} />
    </sprite>
  )
}

/* ───────── 화면 아래 외치기 입력창 (이글루 안에서만) ───────── */
export function IglooBar() {
  const inIgloo = useStore((s) => s.inIgloo)
  const [t, setT] = useState('')
  const [cool, setCool] = useState(false)
  if (!inIgloo) return null
  const send = () => {
    if (!t.trim() || cool) return
    shout(t)
    setT('')
    setCool(true)
    setTimeout(() => setCool(false), 2500)
  }
  return (
    <div className="igloo-bar">
      <div className="ib-t">🎋 대나무숲 이글루 · 이름 없이 외치면 7초 뒤 흔적 없이 사라져요 (지금 이글루 안에 있는 사람만 들려요)</div>
      <div className="ib-row">
        <input
          value={t}
          maxLength={60}
          placeholder="임금님 귀는 당나귀 귀~ 하고 싶은 말을 외쳐 보세요"
          onChange={(e) => setT(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) send()
          }}
        />
        <button disabled={!t.trim() || cool} onClick={send}>
          📢 외치기
        </button>
      </div>
    </div>
  )
}
