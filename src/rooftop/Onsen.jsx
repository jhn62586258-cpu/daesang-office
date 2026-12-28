// ♨️ v42 옥상 온천존 — 🪨 바위 노천탕 · 🌲 히노끼탕 · 🍋 유자탕
//   [♨️ 온천욕 하기] → 탕 안에 들어가 나란히 앉아 몸을 담금 (Player 'onsen')
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '../store'
import { ONSEN } from './layout'

const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif'
const ptr = {
  onPointerOver: (e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer')),
  onPointerOut: () => (document.body.style.cursor = ''),
}
const approach = (id) => (e) => {
  e.stopPropagation()
  if (!useStore.getState().joined || useStore.getState().zen) return
  window.dispatchEvent(new CustomEvent('roof-approach', { detail: { id } }))
}
function tex(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
let puff = null
const getPuff = () =>
  (puff ||= tex(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 30)
    r.addColorStop(0, 'rgba(255,255,255,1)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 64, 64)
  }))

const STYLE = {
  rock: { water: '#5fc3c9', deep: '#2f8f99', name: '바위 노천탕', sub: 'Rock Onsen' },
  hinoki: { water: '#7fd0c9', deep: '#3f9f98', name: '히노끼탕', sub: 'Hinoki Bath' },
  yuzu: { water: '#9fd8b0', deep: '#5aa77a', name: '유자탕', sub: 'Yuzu Bath' },
}

function Water({ p, st }) {
  const ref = useRef()
  const map = useMemo(
    () =>
      tex(256, 256, (g, w, h) => {
        const r = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.7)
        r.addColorStop(0, st.water)
        r.addColorStop(1, st.deep)
        g.fillStyle = r
        g.fillRect(0, 0, w, h)
        g.strokeStyle = 'rgba(255,255,255,.25)'
        g.lineWidth = 3
        for (let i = 0; i < 14; i++) {
          g.beginPath()
          g.ellipse(Math.random() * w, Math.random() * h, 20 + Math.random() * 30, 6 + Math.random() * 8, 0, 0, Math.PI * 2)
          g.stroke()
        }
      }),
    []
  )
  useFrame(({ clock }) => {
    if (!ref.current) return
    map.offset.set(Math.sin(clock.elapsedTime * 0.2) * 0.03, clock.elapsedTime * 0.01)
    ref.current.position.y = p.water + Math.sin(clock.elapsedTime * 1.3) * 0.006
  })
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} position={[0, p.water, 0]}>
      <planeGeometry args={[p.w - 0.3, p.d - 0.3]} />
      <meshStandardMaterial map={map} transparent opacity={0.86} roughness={0.15} metalness={0.1} />
    </mesh>
  )
}

function Steam({ p }) {
  const ref = useRef()
  const n = Math.round(p.w * 6)
  const list = useMemo(() => Array.from({ length: n }, (_, i) => ({ ox: (Math.random() - 0.5) * (p.w - 0.4), oz: (Math.random() - 0.5) * (p.d - 0.4), ph: i / n, sp: 0.16 + Math.random() * 0.12 })), [])
  const m = useMemo(() => new THREE.SpriteMaterial({ map: getPuff(), transparent: true, depthWrite: false }), [])
  useFrame(({ clock }) => {
    if (!ref.current) return
    ref.current.children.forEach((sp, i) => {
      const q = list[i]
      const t = (clock.elapsedTime * q.sp + q.ph) % 1
      sp.position.set(q.ox + Math.sin(t * 6 + i) * 0.1, p.water + t * 1.9, q.oz)
      const s = 0.65 * (0.4 + t * 0.9)
      sp.scale.set(s, s, s)
      sp.material.opacity = Math.sin(t * Math.PI) * 0.7
    })
  })
  return (
    <group ref={ref}>
      {list.map((_, i) => (
        <sprite key={i} material={m.clone()} />
      ))}
    </group>
  )
}

function Sign({ p, st }) {
  const map = useMemo(
    () =>
      tex(320, 140, (g, w, h) => {
        g.fillStyle = p.style === 'hinoki' ? '#f3dfb8' : p.style === 'yuzu' ? '#fff3bf' : '#3b2a20'
        g.beginPath()
        g.roundRect(4, 4, w - 8, h - 8, 18)
        g.fill()
        g.strokeStyle = '#8a5a32'
        g.lineWidth = 6
        g.stroke()
        g.fillStyle = p.style === 'rock' ? '#fff' : '#5c3b22'
        g.textAlign = 'center'
        g.font = `900 46px ${FONT}`
        g.fillText('♨ ' + st.name, w / 2, 70)
        g.font = `700 24px ${FONT}`
        g.fillStyle = p.style === 'rock' ? '#ffd8a8' : '#8a5a32'
        g.fillText(st.sub, w / 2, 110)
      }),
    []
  )
  return (
    <group position={[p.w / 2 + 0.25, 0, -p.d / 2 - 0.15]}>
      <mesh position={[0, 0.45, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.9, 6]} />
        <meshStandardMaterial color="#5c3b22" />
      </mesh>
      <mesh position={[0, 0.98, 0]}>
        <planeGeometry args={[0.8, 0.35]} />
        <meshStandardMaterial map={map} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

// 🪨 바위 테두리
function RockRim({ p }) {
  const rocks = useMemo(() => {
    const out = []
    let s = 17
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    const per = 2 * (p.w + p.d)
    const n = Math.round(per / 0.42)
    for (let i = 0; i < n; i++) {
      let k = (i / n) * per
      let x, z
      if (k < p.w) (x = -p.w / 2 + k), (z = -p.d / 2)
      else if ((k -= p.w) < p.d) (x = p.w / 2), (z = -p.d / 2 + k)
      else if ((k -= p.d) < p.w) (x = p.w / 2 - k), (z = p.d / 2)
      else (k -= p.w), (x = -p.w / 2), (z = p.d / 2 - k)
      out.push({ x, z, s: 0.22 + rnd() * 0.12, r: rnd() * 6, c: ['#8d8f94', '#a3a6ab', '#7b7f86', '#b6b8bc'][i % 4] })
    }
    return out
  }, [])
  return (
    <group>
      {rocks.map((r, i) => (
        <mesh key={i} position={[r.x, r.s * 0.9, r.z]} rotation={[r.r, r.r * 2, 0]} castShadow receiveShadow>
          <dodecahedronGeometry args={[r.s, 0]} />
          <meshStandardMaterial color={r.c} roughness={1} flatShading />
        </mesh>
      ))}
      {/* 바닥 + 안쪽 돌벽 */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[p.w - 0.1, 0.08, p.d - 0.1]} />
        <meshStandardMaterial color="#6c6f75" roughness={1} />
      </mesh>
      {/* 대나무 물받이 (물이 졸졸) */}
      <group position={[-p.w / 2 + 0.4, 0, -p.d / 2 - 0.05]}>
        <mesh position={[0, 0.55, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 1.1, 8]} />
          <meshStandardMaterial color="#6a994e" />
        </mesh>
        <mesh position={[0, 1.02, 0.22]} rotation={[Math.PI / 2 - 0.25, 0, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.5, 8]} />
          <meshStandardMaterial color="#7cb15a" />
        </mesh>
      </group>
    </group>
  )
}

// 🌲 나무 욕조 테두리 (히노끼 · 유자)
function WoodRim({ p }) {
  const c = p.style === 'yuzu' ? '#e0b77a' : '#e6c58f'
  const cap = p.style === 'yuzu' ? '#f0d29a' : '#f3dfb8'
  const t = 0.16
  return (
    <group>
      {[
        [0, -p.d / 2 + t / 2, p.w, t],
        [0, p.d / 2 - t / 2, p.w, t],
        [-p.w / 2 + t / 2, 0, t, p.d],
        [p.w / 2 - t / 2, 0, t, p.d],
      ].map(([x, z, w, d], i) => (
        <group key={i}>
          <mesh position={[x, p.h / 2, z]} castShadow receiveShadow>
            <boxGeometry args={[w, p.h, d]} />
            <meshStandardMaterial color={c} roughness={0.75} />
          </mesh>
          <mesh position={[x, p.h + 0.02, z]}>
            <boxGeometry args={[w + 0.08, 0.04, d + 0.08]} />
            <meshStandardMaterial color={cap} roughness={0.7} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[p.w - 0.3, 0.06, p.d - 0.3]} />
        <meshStandardMaterial color="#cfa772" />
      </mesh>
      {/* 나무 바가지 · 대야 */}
      <mesh position={[p.w / 2 - 0.3, p.h + 0.09, p.d / 2 - 0.08]}>
        <cylinderGeometry args={[0.13, 0.1, 0.12, 12]} />
        <meshStandardMaterial color="#d9a75f" />
      </mesh>
    </group>
  )
}

function Yuzus({ p }) {
  const ref = useRef()
  const list = useMemo(() => Array.from({ length: 14 }, () => ({ x: (Math.random() - 0.5) * (p.w - 0.5), z: (Math.random() - 0.5) * (p.d - 0.5), ph: Math.random() * 6 })), [])
  useFrame(({ clock }) => {
    if (!ref.current) return
    ref.current.children.forEach((m, i) => {
      const q = list[i]
      const t = clock.elapsedTime * 0.25 + q.ph
      m.position.set(q.x + Math.sin(t) * 0.12, p.water + 0.03 + Math.sin(t * 3) * 0.01, q.z + Math.cos(t * 0.8) * 0.1)
      m.rotation.y = t
    })
  })
  return (
    <group ref={ref}>
      {list.map((_, i) => (
        <mesh key={i} castShadow>
          <sphereGeometry args={[0.075, 12, 10]} />
          <meshStandardMaterial color="#ffd43b" roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

// 탕 주변 눈 더미 · 석등
function Decor({ p }) {
  return (
    <group>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * (p.w / 2 + 0.35), 0.06, p.d / 2 - 0.2]} scale={[0.5, 0.22, 0.4]}>
          <sphereGeometry args={[0.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#fbfdff" roughness={0.95} />
        </mesh>
      ))}
      <group position={[-p.w / 2 - 0.35, 0.05, -p.d / 2 + 0.2]}>
        <mesh position={[0, 0.25, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.11, 0.5, 8]} />
          <meshStandardMaterial color="#adb5bd" roughness={1} />
        </mesh>
        <mesh position={[0, 0.58, 0]}>
          <boxGeometry args={[0.26, 0.2, 0.26]} />
          <meshStandardMaterial color="#ffd8a8" emissive="#ffa94d" emissiveIntensity={0.9} />
        </mesh>
        <mesh position={[0, 0.76, 0]} castShadow>
          <coneGeometry args={[0.28, 0.2, 4]} />
          <meshStandardMaterial color="#868e96" roughness={1} />
        </mesh>
        <pointLight position={[0, 0.6, 0]} color="#ffb86b" intensity={0.5} distance={2.4} />
      </group>
    </group>
  )
}

function Pool({ p }) {
  const st = STYLE[p.style]
  return (
    <group position={[p.x, 0.04, p.z]} onClick={approach(p.id)} {...ptr}>
      {p.style === 'rock' ? <RockRim p={p} /> : <WoodRim p={p} />}
      <Water p={p} st={st} />
      {p.style === 'yuzu' && <Yuzus p={p} />}
      <Steam p={p} />
      <Sign p={p} st={st} />
      <Decor p={p} />
    </group>
  )
}

export function Onsens() {
  return (
    <group>
      {ONSEN.map((p) => (
        <Pool key={p.id} p={p} />
      ))}
    </group>
  )
}
