// ❄️ v28 옥상 겨울 체험 — 이글루 아지트 · 🏮 붕어빵·군고구마 포장마차 · 🎣 얼음 빙어 낚시
//   ⛄ 협동 눈사람 만들기 · 📸 2026 연말 포토존 · 🔥 벽난로 & 핫초코 테이블
// DB: /roof_snowman { stage(0~6), by, at } — 다 같이 한 개의 눈사람을 완성해요
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from '../store'
import { dbOn, dbSet } from '../db'
import { ROOF_SPOTS, IGLOO, SNACK, FIRE, COCOA, POND } from './layout'
import { ColorBulbs, GiftPile, XmasPine } from '../xmas'

const FONT = '"Apple SD Gothic Neo","Malgun Gothic",sans-serif'
const approach = (id) => (e) => {
  e.stopPropagation()
  window.dispatchEvent(new CustomEvent('roof-approach', { detail: { id } }))
}
const ptr = {
  onPointerOver: (e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer')),
  onPointerOut: () => (document.body.style.cursor = ''),
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
let actx = null
function tone(f, d = 0.15, type = 'triangle', vol = 0.08, f2) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)()
    const t = actx.currentTime + 0.01
    const o = actx.createOscillator()
    const g = actx.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(g).connect(actx.destination)
    o.start(t)
    o.stop(t + d + 0.02)
  } catch {}
}

/* ───────── 공용: 모락모락 김 ───────── */
export function Steam({ n = 6, h = 0.45, w = 0.08, size = 0.05, speed = 0.5, opacity = 0.55 }) {
  const refs = useRef([])
  const seeds = useMemo(() => Array.from({ length: n }, (_, i) => ({ ph: i / n, x: (Math.random() - 0.5) * w, z: (Math.random() - 0.5) * w })), [n, w])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * speed
    seeds.forEach((s, i) => {
      const m = refs.current[i]
      if (!m) return
      const k = (t + s.ph) % 1
      m.position.set(s.x + Math.sin(k * 6 + i) * 0.03, k * h, s.z)
      m.scale.setScalar(size * (0.6 + k * 1.4))
      m.material.opacity = opacity * Math.sin(k * Math.PI)
    })
  })
  return (
    <group>
      {seeds.map((_, i) => (
        <mesh key={i} ref={(el) => (refs.current[i] = el)}>
          <sphereGeometry args={[1, 8, 6]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

/* ───────── ❄️ 이글루 아지트 ───────── */
function iceBlockTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#eef6fd'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = 'rgba(130,170,210,0.55)'
    g.lineWidth = 3
    for (let r = 0; r < 8; r++) {
      const y = (r * h) / 8
      g.beginPath()
      g.moveTo(0, y)
      g.lineTo(w, y)
      g.stroke()
      for (let c = 0; c < 4; c++) {
        const x = ((c + (r % 2) * 0.5) * w) / 4
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x, y + h / 8)
        g.stroke()
      }
    }
  })
}
export function Igloo() {
  const I = IGLOO
  const tex = useMemo(() => {
    const t = iceBlockTex()
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(3, 1.5)
    return t
  }, [])
  const mats = useRef([])
  useFrame((_, dt) => {
    // 안에 들어가면 지붕을 반투명하게 (위에서 내려다보는 카메라)
    const p = live.player
    const inside = useStore.getState().floor === 'rooftop' && Math.hypot(p.x - I.x, p.z - I.z) < I.r + 0.15
    mats.current.forEach((m) => {
      if (!m) return
      m.opacity = THREE.MathUtils.damp(m.opacity, inside ? 0.28 : 1, 6, dt)
      m.transparent = m.opacity < 0.99
      m.depthWrite = m.opacity > 0.9
    })
  })
  const gap = 0.5
  return (
    <group position={[I.x, 0, I.z]} onClick={approach('igloo')} {...ptr}>
      {/* 윗부분 (문 없이 둥글게) */}
      <mesh scale={[1, 1.45, 1]} castShadow receiveShadow>
        <sphereGeometry args={[I.r, 28, 14, 0, Math.PI * 2, 0, 0.6]} />
        <meshStandardMaterial ref={(m) => (mats.current[0] = m)} map={tex} roughness={0.35} color="#ffffff" side={THREE.DoubleSide} />
      </mesh>
      {/* 아랫부분 (북쪽 문만 뚫림) — three.js 구: phi=3π/2 가 -z */}
      <mesh scale={[1, 1.45, 1]} castShadow receiveShadow>
        <sphereGeometry args={[I.r, 28, 10, (3 * Math.PI) / 2 + gap, Math.PI * 2 - gap * 2, 0.6, Math.PI / 2 - 0.6]} />
        <meshStandardMaterial ref={(m) => (mats.current[1] = m)} map={tex} roughness={0.35} color="#ffffff" side={THREE.DoubleSide} />
      </mesh>
      {/* 입구 아치 */}
      <group position={[0, 0, -I.r + 0.05]} rotation={[0, 0, 0]}>
        <mesh position={[0, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.55, 0.12, 8, 18, Math.PI]} />
          <meshStandardMaterial color="#e3f0fb" roughness={0.4} />
        </mesh>
      </group>
      {/* 안: 털 러그 · 쿠션 · 따뜻한 랜턴 */}
      <mesh position={[0, 0.02, 0.15]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.7, 24]} />
        <meshStandardMaterial color="#c9a37a" roughness={1} />
      </mesh>
      {[-0.4, 0.4].map((x) => (
        <mesh key={x} position={[x, 0.12, 0.45]} scale={[1, 0.5, 1]}>
          <sphereGeometry args={[0.2, 12, 8]} />
          <meshStandardMaterial color={x < 0 ? '#c92a2a' : '#2b8a3e'} roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 0.2, 0.62]}>
        <cylinderGeometry args={[0.07, 0.08, 0.22, 10]} />
        <meshStandardMaterial color="#ffe8a3" emissive="#ffb84d" emissiveIntensity={1.4} />
      </mesh>
      <pointLight position={[0, 0.7, 0.3]} intensity={2.2} distance={2.6} decay={1.6} color="#ffc46b" />
      {/* 간판 */}
      <IglooSign />
    </group>
  )
}
function IglooSign() {
  const t = useMemo(
    () =>
      canvasTex(256, 96, (g, w, h) => {
        g.fillStyle = '#1c7ed6'
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#fff'
        g.font = `900 34px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('❄ 이글루 아지트', w / 2, h / 2 + 2)
      }),
    []
  )
  return (
    <group position={[0.75, 0, -0.85]} rotation={[0, -0.4, 0]}>
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[0.04, 0.9, 0.04]} />
        <meshStandardMaterial color="#8a5a32" />
      </mesh>
      <mesh position={[0, 0.9, 0.025]}>
        <planeGeometry args={[0.6, 0.22]} />
        <meshStandardMaterial map={t} />
      </mesh>
    </group>
  )
}

/* ───────── 🏮 붕어빵 · 군고구마 포장마차 ───────── */
export function SnackStall() {
  const S = SNACK
  const sign = useMemo(
    () =>
      canvasTex(512, 128, (g, w, h) => {
        g.fillStyle = '#9c1c1c'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = '#f2c14e'
        g.lineWidth = 8
        g.strokeRect(6, 6, w - 12, h - 12)
        g.fillStyle = '#fff7e0'
        g.font = `900 54px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('붕어빵 · 군고구마', w / 2, h / 2 + 4)
      }),
    []
  )
  const stripe = useMemo(() => {
    const t = canvasTex(128, 32, (g, w, h) => {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#fff' : '#d6332f'
        g.fillRect((i * w) / 8, 0, w / 8, h)
      }
    })
    return t
  }, [])
  const lamp = useRef()
  useFrame(({ clock }) => {
    if (lamp.current) lamp.current.intensity = 2.6 + Math.sin(clock.elapsedTime * 7) * 0.15
  })
  return (
    <group position={[S.x, 0, S.z]} onClick={approach('snack')} {...ptr}>
      {/* 수레 몸통 + 바퀴 */}
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[S.w, 0.75, S.d]} />
        <meshStandardMaterial color="#a0703f" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.84, -0.02]}>
        <boxGeometry args={[S.w + 0.08, 0.05, S.d + 0.12]} />
        <meshStandardMaterial color="#6b4a2a" />
      </mesh>
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} position={[x, 0.16, S.d / 2 + 0.02]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.16, 0.16, 0.06, 14]} />
          <meshStandardMaterial color="#343a40" />
        </mesh>
      ))}
      {/* 붕어빵 틀 (왼쪽) */}
      <group position={[-0.38, 0.88, 0]}>
        <mesh>
          <boxGeometry args={[0.62, 0.06, 0.46]} />
          <meshStandardMaterial color="#343a40" metalness={0.6} roughness={0.4} />
        </mesh>
        {[[-0.16, -0.1], [0.16, -0.1], [-0.16, 0.12], [0.16, 0.12]].map(([x, z], i) => (
          <FishBread key={i} position={[x, 0.05, z]} rotation={[0, i % 2 ? Math.PI : 0, 0]} scale={0.85} />
        ))}
        <group position={[0, 0.05, 0]}>
          <Steam n={5} h={0.5} w={0.4} size={0.05} />
        </group>
      </group>
      {/* 군고구마 드럼통 (오른쪽) */}
      <group position={[0.45, 0.86, 0]}>
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.22, 0.22, 0.4, 16]} />
          <meshStandardMaterial color="#212529" metalness={0.4} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.41, 0]}>
          <cylinderGeometry args={[0.23, 0.23, 0.03, 16]} />
          <meshStandardMaterial color="#495057" />
        </mesh>
        <mesh position={[0.12, 0.75, -0.08]}>
          <cylinderGeometry args={[0.04, 0.04, 0.65, 8]} />
          <meshStandardMaterial color="#343a40" />
        </mesh>
        <mesh position={[0, 0.17, 0.215]}>
          <boxGeometry args={[0.2, 0.1, 0.02]} />
          <meshStandardMaterial color="#ff8c42" emissive="#ff5a1f" emissiveIntensity={1.6} />
        </mesh>
        {[[-0.08, 0.44, 0.05], [0.07, 0.44, -0.04]].map((p, i) => (
          <Goguma key={i} position={p} rotation={[0, i, Math.PI / 2]} />
        ))}
        <group position={[0.12, 1.08, -0.08]}>
          <Steam n={6} h={0.7} w={0.06} size={0.06} speed={0.4} />
        </group>
      </group>
      {/* 기둥 + 빨강/흰 줄무늬 천막 */}
      {[[-0.78, -0.36], [0.78, -0.36], [-0.78, 0.36], [0.78, 0.36]].map(([x, z], i) => (
        <mesh key={i} position={[x, 1.25, z]}>
          <cylinderGeometry args={[0.025, 0.025, 1.7, 6]} />
          <meshStandardMaterial color="#6b4a2a" />
        </mesh>
      ))}
      <mesh position={[0, 2.12, 0]} rotation={[0, 0, 0]} castShadow>
        <boxGeometry args={[1.85, 0.06, 1.15]} />
        <meshStandardMaterial map={stripe} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.95, -0.58]}>
        <planeGeometry args={[1.85, 0.32]} />
        <meshStandardMaterial map={stripe} side={THREE.DoubleSide} />
      </mesh>
      {/* 간판 */}
      <mesh position={[0, 1.6, -0.42]}>
        <planeGeometry args={[1.3, 0.32]} />
        <meshStandardMaterial map={sign} emissive="#ffffff" emissiveMap={sign} emissiveIntensity={0.35} />
      </mesh>
      {/* 빨간 등 */}
      {[-0.62, 0.62].map((x) => (
        <group key={x} position={[x, 1.75, -0.5]}>
          <mesh>
            <sphereGeometry args={[0.13, 14, 10]} />
            <meshStandardMaterial color="#ff6b4a" emissive="#ff3b1f" emissiveIntensity={1.8} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.15, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.05, 8]} />
            <meshStandardMaterial color="#212529" />
          </mesh>
        </group>
      ))}
      <pointLight ref={lamp} position={[0, 1.5, -0.7]} intensity={2.6} distance={4.5} decay={1.5} color="#ffb070" />
    </group>
  )
}
export function FishBread(props) {
  return (
    <group {...props}>
      <mesh scale={[0.13, 0.04, 0.075]} castShadow>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial color="#d99a4a" roughness={0.7} />
      </mesh>
      <mesh position={[0.15, 0, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[0.06, 0.06, 0.03]}>
        <coneGeometry args={[1, 1.2, 3]} />
        <meshStandardMaterial color="#c98a3a" roughness={0.7} />
      </mesh>
      <mesh position={[-0.09, 0.03, 0.03]} scale={0.012}>
        <sphereGeometry args={[1, 6, 5]} />
        <meshStandardMaterial color="#5a3820" />
      </mesh>
    </group>
  )
}
export function Goguma(props) {
  return (
    <group {...props}>
      <mesh scale={[0.06, 0.13, 0.06]} castShadow>
        <sphereGeometry args={[1, 12, 10]} />
        <meshStandardMaterial color="#7a2e3a" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.02, 0.045]} scale={[0.04, 0.09, 0.02]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color="#ffc94a" roughness={0.6} />
      </mesh>
    </group>
  )
}

/* ───────── 🎣 얼음 빙어 낚시 (얼음 구멍 · 찌 · 낚은 것 들어 올리기) ───────── */
export const HOLE = { x: POND.x, z: POND.z }
export const ICE_SEAT = { x: POND.x - 0.75, z: POND.z }
const CATCHES = [
  { k: 'smelt', name: '빙어', w: 50, emoji: '🐟', color: '#cfe3f0', len: 0.3 },
  { k: 'big', name: '왕 빙어', w: 16, emoji: '🐟', color: '#9fc3e0', len: 0.48 },
  { k: 'gold', name: '황금잉어', w: 7, emoji: '✨', color: '#f2c14e', len: 0.56 },
  { k: 'goguma', name: '군고구마', w: 11, emoji: '🍠' },
  { k: 'fishbread', name: '붕어빵', w: 9, emoji: '🐟' },
  { k: 'mitten', name: '털장갑', w: 7, emoji: '🧤' },
]
function pickCatch() {
  let r = Math.random() * CATCHES.reduce((a, c) => a + c.w, 0)
  for (const c of CATCHES) if ((r -= c.w) < 0) return c
  return CATCHES[0]
}
export const ice = { phase: 'idle', t: 0, dur: 3, item: null, n: 0 }
export function IceFishLayer() {
  const rod = useRef()
  const line = useRef()
  const bob = useRef()
  const show = useRef()
  const bang = useRef()
  const [item, setItem] = useState(null)
  const v = useMemo(() => ({ tip: new THREE.Vector3(), b: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), d: new THREE.Vector3() }), [])
  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const p = live.player
    const on = !!(p.activity && p.activity.kind === 'icefish')
    const st = useStore.getState()
    if (!on) {
      if (ice.phase !== 'idle') {
        ice.phase = 'idle'
        p.cheer = false
        if (st.iceCatch) st.set({ iceCatch: null })
      }
    } else {
      ice.t += dt
      if (ice.phase === 'idle') Object.assign(ice, { phase: 'wait', t: 0, dur: 2.5 + Math.random() * 3 })
      else if (ice.phase === 'wait' && ice.t > ice.dur) {
        Object.assign(ice, { phase: 'bite', t: 0 })
        tone(880, 0.08, 'square', 0.05)
        tone(1180, 0.1, 'square', 0.05)
      } else if (ice.phase === 'bite' && ice.t > 0.9) Object.assign(ice, { phase: 'reel', t: 0 })
      else if (ice.phase === 'reel' && ice.t > 0.7) {
        const c = pickCatch()
        ice.n++
        Object.assign(ice, { phase: 'show', t: 0, item: c })
        setItem(c)
        p.cheer = true
        tone(660, 0.12)
        setTimeout(() => tone(990, 0.2), 120)
        st.set({ iceCatch: { name: c.name, emoji: c.emoji, n: ice.n, at: Date.now(), rare: c.k === 'gold' } })
      } else if (ice.phase === 'show' && ice.t > 2.6) {
        p.cheer = false
        Object.assign(ice, { phase: 'wait', t: 0, dur: 2.5 + Math.random() * 3.5 })
      }
    }
    // 낚싯대 · 줄 · 찌
    const vis = on
    ;[rod, line, bob].forEach((r) => r.current && (r.current.visible = vis))
    if (show.current) show.current.visible = on && ice.phase === 'show'
    if (bang.current) bang.current.visible = on && ice.phase === 'bite'
    if (!vis) return
    const t = clock.elapsedTime
    v.tip.set(ICE_SEAT.x + 0.55, 0.95, ICE_SEAT.z - 0.05)
    let by = 0.37 + Math.sin(t * 2) * 0.008
    if (ice.phase === 'bite') by = 0.3 + Math.sin(t * 40) * 0.03
    if (ice.phase === 'reel') by = 0.37 + ice.t * 0.9
    if (ice.phase === 'show') by = 0.5
    v.b.set(HOLE.x, by, HOLE.z)
    bob.current.position.copy(v.b)
    rod.current.position.set(ICE_SEAT.x + 0.3, 0.72 + (ice.phase === 'reel' ? 0.1 : 0), ICE_SEAT.z - 0.05)
    rod.current.rotation.set(0, 0, -1.0 + (ice.phase === 'reel' || ice.phase === 'show' ? 0.4 : 0))
    v.d.subVectors(v.b, v.tip)
    const len = v.d.length()
    line.current.position.copy(v.tip).addScaledVector(v.d, 0.5)
    line.current.scale.set(1, len, 1)
    line.current.quaternion.setFromUnitVectors(v.up, v.d.normalize())
    if (show.current) {
      show.current.position.set(p.x, 2.15 + Math.abs(Math.sin(t * 4)) * 0.08, p.z)
      show.current.rotation.y = t * 2
    }
    if (bang.current) bang.current.position.set(HOLE.x, 0.9 + Math.sin(t * 10) * 0.03, HOLE.z)
  })
  return (
    <group>
      <mesh ref={rod} visible={false}>
        <cylinderGeometry args={[0.012, 0.02, 0.7, 6]} />
        <meshStandardMaterial color="#1971c2" />
      </mesh>
      <mesh ref={line} visible={false}>
        <cylinderGeometry args={[0.004, 0.004, 1, 4]} />
        <meshBasicMaterial color="#f8f9fa" />
      </mesh>
      <group ref={bob} visible={false}>
        <mesh>
          <sphereGeometry args={[0.04, 10, 8]} />
          <meshStandardMaterial color="#f03e3e" />
        </mesh>
        <mesh position={[0, 0.06, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 0.08]} />
          <meshStandardMaterial color="#ffd43b" emissive="#ffb400" emissiveIntensity={0.6} />
        </mesh>
      </group>
      <group ref={bang} visible={false}>
        <TextSprite text="!" color="#f03e3e" w={0.4} />
      </group>
      <group ref={show} visible={false}>
        {item && <CatchModel c={item} />}
      </group>
    </group>
  )
}
function CatchModel({ c }) {
  if (c.k === 'goguma') return <Goguma scale={2.4} rotation={[0, 0, 0.3]} />
  if (c.k === 'fishbread') return <FishBread scale={2.4} rotation={[Math.PI / 2, 0, 0]} />
  if (c.k === 'mitten')
    return (
      <group scale={1.6}>
        <mesh scale={[0.1, 0.13, 0.05]}>
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial color="#c92a2a" />
        </mesh>
        <mesh position={[0.09, 0.03, 0]} scale={[0.04, 0.06, 0.04]}>
          <sphereGeometry args={[1, 8, 6]} />
          <meshStandardMaterial color="#c92a2a" />
        </mesh>
        <mesh position={[0, -0.13, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.06, 12]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      </group>
    )
  const gold = c.k === 'gold'
  return (
    <group rotation={[0, 0, Math.PI / 2]}>
      <mesh scale={[0.07, c.len / 2, 0.035]}>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial color={c.color} metalness={gold ? 0.8 : 0.4} roughness={0.25} emissive={gold ? '#b8860b' : '#000000'} emissiveIntensity={gold ? 0.5 : 0} />
      </mesh>
      <mesh position={[0, -c.len / 2 - 0.05, 0]} scale={[0.07, 0.08, 0.02]}>
        <coneGeometry args={[1, 1, 3]} />
        <meshStandardMaterial color={c.color} metalness={0.4} roughness={0.3} />
      </mesh>
      <mesh position={[0.03, c.len / 2 - 0.06, 0.03]} scale={0.012}>
        <sphereGeometry args={[1, 6, 5]} />
        <meshStandardMaterial color="#111" />
      </mesh>
    </group>
  )
}
function TextSprite({ text, color = '#212529', w = 1 }) {
  const mat = useMemo(() => {
    const t = canvasTex(128, 128, (g) => {
      g.font = `900 100px ${FONT}`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.lineWidth = 12
      g.strokeStyle = '#fff'
      g.strokeText(text, 64, 70)
      g.fillStyle = color
      g.fillText(text, 64, 70)
    })
    return new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })
  }, [text, color])
  return <sprite material={mat} scale={[w, w, 1]} renderOrder={12} />
}

/* ───────── ⛄ 협동 눈사람 만들기 ───────── */
export const SNOW_STAGES = ['눈덩이를 굴려 볼까요?', '눈덩이 굴리는 중…', '몸통 완성!', '머리 올리기 완료!', '당근 코 · 눈 붙이기!', '목도리 둘러 주기!', '모자 쓰고 완성! 🎉']
let snowStarted = false
export function initWinter() {
  if (snowStarted) return
  snowStarted = true
  dbOn('roof_snowman', (v) => {
    const stage = v && typeof v.stage === 'number' ? Math.max(0, Math.min(6, v.stage)) : 0
    const st = useStore.getState()
    const prev = st.snowStage
    st.set({ snowStage: stage, snowBy: (v && v.by) || '' })
    if (prev !== undefined && stage !== prev && stage > 0) live.snowPop = { stage, at: performance.now() }
  })
}
export function buildSnowman() {
  const st = useStore.getState()
  const cur = st.snowStage || 0
  const next = cur >= 6 ? 0 : cur + 1
  const me = st.me
  st.set({ snowStage: next })
  live.snowPop = { stage: next, at: performance.now() }
  tone(next === 6 ? 1046 : 520 + next * 60, 0.18, 'triangle', 0.09)
  if (next === 6) setTimeout(() => tone(1318, 0.3, 'triangle', 0.08), 150)
  dbSet('roof_snowman', { stage: next, by: ((me && me.name) || '').slice(0, 12), at: Date.now() }).catch(() => {})
}
export function SnowmanBuild() {
  const s = ROOF_SPOTS.snowbuild
  const stage = useStore((st) => st.snowStage || 0)
  const by = useStore((st) => st.snowBy)
  const grp = useRef()
  const spark = useRef()
  const signTex = useMemo(
    () =>
      canvasTex(320, 120, (g, w, h) => {
        g.fillStyle = '#fffaf0'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = '#1c7ed6'
        g.lineWidth = 8
        g.strokeRect(4, 4, w - 8, h - 8)
        g.textAlign = 'center'
        g.fillStyle = '#1864ab'
        g.font = `900 30px ${FONT}`
        g.fillText(`⛄ 함께 만드는 눈사람 ${stage}/6`, w / 2, 48)
        g.fillStyle = '#495057'
        g.font = `700 22px ${FONT}`
        g.fillText(stage === 6 ? `완성! 마지막: ${by || '누군가'}` : SNOW_STAGES[stage], w / 2, 88)
      }),
    [stage, by]
  )
  useFrame(({ clock }) => {
    const pop = live.snowPop
    const k = pop ? Math.min(1, (performance.now() - pop.at) / 450) : 1
    if (grp.current) grp.current.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.12)
    if (spark.current) {
      spark.current.visible = stage === 6
      spark.current.rotation.y = clock.elapsedTime * 0.8
    }
  })
  const base = stage >= 2 ? 0.45 : stage === 1 ? 0.28 : 0
  return (
    <group position={[s.x, 0, s.z]} onClick={approach('snowbuild')} {...ptr}>
      <mesh position={[0, 0.03, 0]} scale={[1, 0.15, 1]}>
        <sphereGeometry args={[0.55, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#fbfdff" />
      </mesh>
      <group ref={grp}>
        {base > 0 && (
          <mesh position={[0, base, 0]} castShadow>
            <sphereGeometry args={[base, 18, 14]} />
            <meshStandardMaterial color="#fbfdff" roughness={0.95} />
          </mesh>
        )}
        {stage >= 3 && (
          <mesh position={[0, 0.9 + 0.3, 0]} castShadow>
            <sphereGeometry args={[0.3, 18, 14]} />
            <meshStandardMaterial color="#fbfdff" roughness={0.95} />
          </mesh>
        )}
        {stage >= 3 && (
          <group position={[0, 1.62, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.21, 16, 12]} />
              <meshStandardMaterial color="#fbfdff" roughness={0.95} />
            </mesh>
            {stage >= 4 && (
              <>
                {[-0.07, 0.07].map((x) => (
                  <mesh key={x} position={[x, 0.05, 0.19]} scale={0.025}>
                    <sphereGeometry args={[1, 6, 5]} />
                    <meshStandardMaterial color="#212529" />
                  </mesh>
                ))}
                <mesh position={[0, 0, 0.27]} rotation={[Math.PI / 2, 0, 0]}>
                  <coneGeometry args={[0.035, 0.17, 8]} />
                  <meshStandardMaterial color="#f76707" />
                </mesh>
                {[0.5, 0.38, 0.26].map((y) => (
                  <mesh key={y} position={[0, y - 0.62 + 0.0, 0.29]} scale={0.03}>
                    <sphereGeometry args={[1, 6, 5]} />
                    <meshStandardMaterial color="#212529" />
                  </mesh>
                ))}
              </>
            )}
            {stage >= 5 && (
              <>
                <mesh position={[0, -0.19, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.18, 0.05, 8, 18]} />
                  <meshStandardMaterial color="#c92a2a" />
                </mesh>
                <mesh position={[0.12, -0.32, 0.14]} rotation={[0.2, 0, -0.2]}>
                  <boxGeometry args={[0.09, 0.22, 0.03]} />
                  <meshStandardMaterial color="#c92a2a" />
                </mesh>
              </>
            )}
            {stage >= 6 && (
              <group position={[0, 0.18, 0]}>
                <mesh position={[0, 0.06, 0]}>
                  <coneGeometry args={[0.19, 0.42, 14]} />
                  <meshStandardMaterial color="#d6332f" />
                </mesh>
                <mesh position={[0, -0.13, 0]}>
                  <torusGeometry args={[0.18, 0.04, 8, 18]} />
                  <meshStandardMaterial color="#ffffff" />
                </mesh>
                <mesh position={[0, 0.3, 0]}>
                  <sphereGeometry args={[0.055, 8, 6]} />
                  <meshStandardMaterial color="#ffffff" />
                </mesh>
              </group>
            )}
          </group>
        )}
        {stage >= 3 &&
          [-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * 0.42, 1.25, 0]} rotation={[0, 0, sx * -0.9]}>
              <cylinderGeometry args={[0.015, 0.02, 0.45, 5]} />
              <meshStandardMaterial color="#5c3b1e" />
            </mesh>
          ))}
      </group>
      <group ref={spark} visible={false} position={[0, 1.2, 0]}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} position={[Math.cos(i) * 0.75, Math.sin(i * 2) * 0.4, Math.sin(i) * 0.75]}>
            <octahedronGeometry args={[0.06]} />
            <meshStandardMaterial color="#ffd43b" emissive="#ffb400" emissiveIntensity={1.4} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {/* 진행 표지판 */}
      <group position={[-0.85, 0, 0.35]} rotation={[0, 0.35, 0]}>
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[0.04, 0.9, 0.04]} />
          <meshStandardMaterial color="#8a5a32" />
        </mesh>
        <mesh position={[0, 0.95, 0.025]}>
          <planeGeometry args={[0.8, 0.3]} />
          <meshStandardMaterial map={signTex} />
        </mesh>
      </group>
    </group>
  )
}

/* ───────── 📸 2026 연말 포토존 ───────── */
export function PhotoZone() {
  const s = ROOF_SPOTS.photo
  const tex = useMemo(
    () =>
      canvasTex(512, 160, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, w, 0)
        gr.addColorStop(0, '#9c1c1c')
        gr.addColorStop(1, '#c92a2a')
        g.fillStyle = gr
        g.fillRect(0, 0, w, h)
        g.strokeStyle = '#f2c14e'
        g.lineWidth = 8
        g.strokeRect(6, 6, w - 12, h - 12)
        g.textAlign = 'center'
        g.fillStyle = '#fff7e0'
        g.font = `900 56px ${FONT}`
        g.fillText('2026 연말 포토존', w / 2, 74)
        g.fillStyle = '#ffd43b'
        g.font = `800 28px ${FONT}`
        g.fillText('Merry Christmas & Happy New Year', w / 2, 124)
      }),
    []
  )
  const arch = useMemo(() => {
    const pts = []
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI
      pts.push([s.x - Math.cos(a) * 0.95, 1.6 + Math.sin(a) * 0.75 - 0.04, 3.95])
    }
    for (let i = 0; i <= 14; i++) pts.push([s.x - 0.97, 0.2 + i * 0.1, 4.0], [s.x + 0.97, 0.2 + i * 0.1, 4.0])
    return pts
  }, [s.x])
  return (
    <group>
      <group position={[s.x, 0, 3.85]} onClick={approach('photo')} {...ptr}>
        {[-0.95, 0.95].map((x) => (
          <mesh key={x} position={[x, 0.85, 0]} castShadow>
            <boxGeometry args={[0.12, 1.7, 0.12]} />
            <meshStandardMaterial color="#f8f9fa" />
          </mesh>
        ))}
        <mesh position={[0, 1.6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 1]}>
          <torusGeometry args={[0.95, 0.07, 8, 32, Math.PI]} />
          <meshStandardMaterial color="#2b8a3e" roughness={0.9} />
        </mesh>
        <mesh position={[0, 2.55, 0.02]}>
          <planeGeometry args={[1.6, 0.5]} />
          <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.25} side={THREE.DoubleSide} />
        </mesh>
        {/* 리본 */}
        <mesh position={[0, 2.35, 0.06]}>
          <torusGeometry args={[0.09, 0.03, 6, 12]} />
          <meshStandardMaterial color="#f2c14e" />
        </mesh>
      </group>
      <ColorBulbs pts={arch} size={0.045} />
      <group position={[s.x + 1.55, 0, 3.75]}>
        <XmasPine y0={0.1} h={1.5} r={0.55} seed={9} tiers={3} />
      </group>
      <GiftPile x={s.x - 1.45} z={3.8} n={4} seed={21} />
      {/* 바닥 발자국 표시 (여기 서세요) */}
      <mesh position={[s.stand.x, 0.06, s.stand.z - 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.32, 0.4, 24]} />
        <meshBasicMaterial color="#f2c14e" transparent opacity={0.85} />
      </mesh>
    </group>
  )
}

/* ───────── 🔥 벽난로 & 🍫 핫초코 테이블 ───────── */
const EMBER_N = 40
export function Fireplace() {
  const F = FIRE
  const flames = useRef([])
  const light = useRef()
  const emb = useRef()
  const embers = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(EMBER_N * 3), 3))
    return { g, seed: Array.from({ length: EMBER_N }, () => [Math.random(), (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.2, 0.3 + Math.random() * 0.5]) }
  }, [])
  const brick = useMemo(() => {
    const t = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#8f3b2b'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = '#d8c8b8'
      g.lineWidth = 4
      for (let r = 0; r < 8; r++) {
        const y = (r * h) / 8
        g.beginPath()
        g.moveTo(0, y)
        g.lineTo(w, y)
        g.stroke()
        for (let c = 0; c < 4; c++) {
          const x = ((c + (r % 2) * 0.5) * w) / 4
          g.beginPath()
          g.moveTo(x, y)
          g.lineTo(x, y + h / 8)
          g.stroke()
        }
      }
    })
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(1.5, 1.2)
    return t
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    flames.current.forEach((m, i) => {
      if (!m) return
      const k = 0.8 + Math.sin(t * (9 + i * 2.3) + i) * 0.18 + Math.sin(t * 23 + i * 5) * 0.08
      m.scale.set(1, k, 1)
      m.rotation.y = Math.sin(t * 3 + i) * 0.3
    })
    if (light.current) light.current.intensity = 4.2 + Math.sin(t * 13) * 0.6 + Math.sin(t * 7.3) * 0.5
    const a = embers.g.attributes.position.array
    embers.seed.forEach((s, i) => {
      const k = (t * s[3] + s[0]) % 1
      a[i * 3] = s[1] * (1 - k * 0.5)
      a[i * 3 + 1] = 0.35 + k * 1.1
      a[i * 3 + 2] = s[2] + 0.08
    })
    embers.g.attributes.position.needsUpdate = true
  })
  const onClick = approach('fire')
  return (
    <group>
      <group position={[F.x, 0, F.z]} onClick={onClick} {...ptr}>
        {/* 벽돌 몸체 + 굴뚝 */}
        <mesh position={[-0.55, 0.6, 0]} castShadow>
          <boxGeometry args={[0.4, 1.2, F.d]} />
          <meshStandardMaterial map={brick} roughness={0.9} />
        </mesh>
        <mesh position={[0.55, 0.6, 0]} castShadow>
          <boxGeometry args={[0.4, 1.2, F.d]} />
          <meshStandardMaterial map={brick} roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.05, 0]} castShadow>
          <boxGeometry args={[0.72, 0.3, F.d]} />
          <meshStandardMaterial map={brick} roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.6, -0.22]}>
          <boxGeometry args={[0.72, 1.2, 0.12]} />
          <meshStandardMaterial color="#2b1a14" />
        </mesh>
        <mesh position={[0, 0.05, 0]}>
          <boxGeometry args={[0.72, 0.1, F.d]} />
          <meshStandardMaterial color="#5c4033" />
        </mesh>
        <mesh position={[0, 1.27, 0.03]} castShadow>
          <boxGeometry args={[F.w + 0.15, 0.1, F.d + 0.18]} />
          <meshStandardMaterial color="#6b4a2a" roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.95, -0.08]} castShadow>
          <boxGeometry args={[0.55, 1.3, 0.4]} />
          <meshStandardMaterial map={brick} roughness={0.9} />
        </mesh>
        {/* 장작 + 불꽃 */}
        {[-0.12, 0.12].map((x, i) => (
          <mesh key={x} position={[x, 0.16, 0.03]} rotation={[0, i ? 0.4 : -0.4, Math.PI / 2]}>
            <cylinderGeometry args={[0.045, 0.045, 0.5, 8]} />
            <meshStandardMaterial color="#5c3b1e" />
          </mesh>
        ))}
        {[[0, 0.36, '#ff6b1a', 0.13, 0.5], [-0.12, 0.32, '#ff9f1c', 0.09, 0.38], [0.12, 0.31, '#ff9f1c', 0.09, 0.36], [0, 0.33, '#ffd43b', 0.07, 0.3]].map(([x, y, c, r, h], i) => (
          <mesh key={i} ref={(el) => (flames.current[i] = el)} position={[x, y, 0.05]}>
            <coneGeometry args={[r, h, 10]} />
            <meshBasicMaterial color={c} transparent opacity={0.88} toneMapped={false} />
          </mesh>
        ))}
        <points ref={emb} geometry={embers.g} position={[0, 0, 0]}>
          <pointsMaterial color="#ffb347" size={0.045} transparent opacity={0.9} depthWrite={false} toneMapped={false} />
        </points>
        <pointLight ref={light} position={[0, 0.5, 0.45]} intensity={4.2} distance={5} decay={1.4} color="#ff9a4a" />
        {/* 벽난로 위 양말 · 가랜드 */}
        {[-0.5, 0, 0.5].map((x, i) => (
          <group key={x} position={[x, 1.08, F.d / 2 + 0.1]}>
            <mesh position={[0, -0.05, 0]}>
              <boxGeometry args={[0.12, 0.22, 0.05]} />
              <meshStandardMaterial color={['#c92a2a', '#2b8a3e', '#c92a2a'][i]} />
            </mesh>
            <mesh position={[0.05, -0.17, 0]}>
              <boxGeometry args={[0.16, 0.08, 0.05]} />
              <meshStandardMaterial color={['#c92a2a', '#2b8a3e', '#c92a2a'][i]} />
            </mesh>
            <mesh position={[0, 0.06, 0]}>
              <boxGeometry args={[0.14, 0.05, 0.06]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
          </group>
        ))}
        <ColorBulbs pts={Array.from({ length: 12 }, (_, i) => [-0.75 + i * 0.136, 1.36 - Math.sin((i / 11) * Math.PI) * 0.08, F.d / 2 + 0.1])} size={0.04} />
      </group>
      {/* 🍫 핫초코 테이블 */}
      <group position={[COCOA.x, 0, COCOA.z]} onClick={onClick} {...ptr}>
        <mesh position={[0, 0.36, 0]} castShadow>
          <cylinderGeometry args={[0.38, 0.38, 0.05, 20]} />
          <meshStandardMaterial color="#a0703f" />
        </mesh>
        <mesh position={[0, 0.18, 0]}>
          <cylinderGeometry args={[0.05, 0.12, 0.36, 10]} />
          <meshStandardMaterial color="#6b4a2a" />
        </mesh>
        {[[-0.15, -0.05], [0.14, -0.1], [0.02, 0.15]].map(([x, z], i) => (
          <group key={i} position={[x, 0.39, z]}>
            <Mug color={['#c92a2a', '#2b8a3e', '#ffffff'][i]} />
            <group position={[0, 0.12, 0]}>
              <Steam n={4} h={0.3} w={0.03} size={0.025} speed={0.6} />
            </group>
          </group>
        ))}
        <TableSign />
      </group>
    </group>
  )
}
export function Mug({ color = '#c92a2a' }) {
  return (
    <group>
      <mesh position={[0, 0.055, 0]}>
        <cylinderGeometry args={[0.05, 0.045, 0.11, 14]} />
        <meshStandardMaterial color={color} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.108, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.044, 14]} />
        <meshStandardMaterial color="#5a2f1a" />
      </mesh>
      {[[-0.015, 0.01], [0.015, -0.01]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.118, z]}>
          <boxGeometry args={[0.018, 0.018, 0.018]} />
          <meshStandardMaterial color="#fff5f8" />
        </mesh>
      ))}
      <mesh position={[0.055, 0.055, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.025, 0.008, 6, 10, Math.PI]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  )
}
function TableSign() {
  const t = useMemo(
    () =>
      canvasTex(256, 96, (g, w, h) => {
        g.fillStyle = '#5a2f1a'
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#ffe8cc'
        g.font = `900 36px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('🍫 핫초코 무료', w / 2, h / 2 + 2)
      }),
    []
  )
  return (
    <mesh position={[0, 0.52, -0.3]} rotation={[-0.2, 0, 0]}>
      <planeGeometry args={[0.5, 0.18]} />
      <meshStandardMaterial map={t} side={THREE.DoubleSide} />
    </mesh>
  )
}

/* ───────── 화면: 빙어 낚시 결과 · 포토 모드 ───────── */
export function IceFishHUD() {
  const c = useStore((s) => s.iceCatch)
  if (!c) return <div className="rh-sub">찌가 흔들리면 자동으로 챔질해요… 🎣</div>
  return (
    <div className={'ice-catch' + (c.rare ? ' rare' : '')} key={c.at}>
      {c.emoji} <b>{c.name}</b>를(을) 낚았다! <span>오늘 {c.n}마리째</span>
    </div>
  )
}
export function PhotoMode() {
  const act = useStore((s) => s.roofAct)
  const on = act === 'photo'
  useEffect(() => {
    document.body.classList.toggle('photo-mode', on)
    if (!on) return
    const esc = (e) => e.key === 'Escape' && window.dispatchEvent(new CustomEvent('stand-request'))
    window.addEventListener('keydown', esc)
    return () => (window.removeEventListener('keydown', esc), document.body.classList.remove('photo-mode'))
  }, [on])
  if (!on) return null
  return createPortal(
    <button className="photo-exit" onClick={() => window.dispatchEvent(new CustomEvent('stand-request'))} title="촬영 끝내기 (Esc)">
      📸 촬영 끝 · Esc
    </button>,
    document.body
  )
}
