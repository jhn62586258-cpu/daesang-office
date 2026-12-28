// 🌲💡 v46 겨울 정원 — 눈 쌓인 아담한 전나무 · 따뜻한 정원 가로등
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '../store'
import { FIRS, LAMPS } from './layout'

const M = {}
const mat = (c, o = {}) => (M[c + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, ...o }))

// 🌲 층층이 쌓인 전나무 + 가지마다 소복한 눈
function Fir({ x, z, s }) {
  const tiers = [
    [0.55, 0.62, 0.5],
    [0.43, 0.55, 0.9],
    [0.31, 0.46, 1.26],
    [0.19, 0.36, 1.58],
  ]
  return (
    <group position={[x, 0.04, z]} scale={s} rotation={[0, x * 1.7, 0]}>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.08, 0.4, 7]} />
        <primitive object={mat('#6b4a2f')} attach="material" />
      </mesh>
      {tiers.map(([r, h, y], i) => (
        <group key={i} position={[0, y, 0]}>
          <mesh castShadow>
            <coneGeometry args={[r, h, 8]} />
            <primitive object={mat(i % 2 ? '#2f6b47' : '#2b5f40', { flatShading: true })} attach="material" />
          </mesh>
          {/* 눈 모자 */}
          <mesh position={[0, h * 0.3, 0]}>
            <coneGeometry args={[r * 0.5, h * 0.42, 8]} />
            <primitive object={mat('#f8fbff', { flatShading: true })} attach="material" />
          </mesh>
        </group>
      ))}
      {/* 밑동의 눈 더미 */}
      <mesh position={[0, 0.02, 0]} scale={[1, 0.25, 1]}>
        <sphereGeometry args={[0.45, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <primitive object={mat('#ffffff')} attach="material" />
      </mesh>
    </group>
  )
}
export function SnowFirs() {
  return (
    <group>
      {FIRS.map((f, i) => (
        <Fir key={i} {...f} />
      ))}
    </group>
  )
}

// 💡 정원 가로등: 검은 기둥 + 따뜻한 등 (밤 · 집중 모드엔 더 환하게) + 바닥의 은은한 빛
let glowTex = null
const getGlow = () => {
  if (glowTex) return glowTex
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 62)
  r.addColorStop(0, 'rgba(255,200,120,.75)')
  r.addColorStop(1, 'rgba(255,200,120,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  glowTex = new THREE.CanvasTexture(c)
  return glowTex
}
export function GardenLamps() {
  const timeMode = useStore((s) => s.timeMode)
  const zen = useStore((s) => s.zen)
  const on = timeMode !== 'day' || zen
  const bulb = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffb84d', emissiveIntensity: 1.2 }), [])
  const pool = useMemo(() => new THREE.MeshBasicMaterial({ map: getGlow(), transparent: true, depthWrite: false, opacity: 0.5 }), [])
  const halo = useMemo(() => new THREE.SpriteMaterial({ map: getGlow(), transparent: true, depthWrite: false, opacity: 0.6 }), [])
  useFrame((_, dt) => {
    const t = performance.now() / 1000
    bulb.emissiveIntensity = THREE.MathUtils.damp(bulb.emissiveIntensity, (on ? 3.0 : 1.3) + Math.sin(t * 3) * 0.08, 3, dt)
    pool.opacity = THREE.MathUtils.damp(pool.opacity, on ? 0.75 : 0.35, 3, dt)
    halo.opacity = THREE.MathUtils.damp(halo.opacity, on ? 0.9 : 0.45, 3, dt)
  })
  const iron = mat('#2f2b28', { roughness: 0.6, metalness: 0.4 })
  return (
    <group>
      {LAMPS.map(([x, z], i) => (
        <group key={i} position={[x, 0.04, z]}>
          <mesh position={[0, 0.05, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.12, 0.1, 10]} />
            <primitive object={iron} attach="material" />
          </mesh>
          <mesh position={[0, 0.72, 0]} castShadow>
            <cylinderGeometry args={[0.025, 0.035, 1.35, 8]} />
            <primitive object={iron} attach="material" />
          </mesh>
          {/* 등갓 + 유리 등 */}
          <mesh position={[0, 1.42, 0]} material={bulb}>
            <cylinderGeometry args={[0.09, 0.07, 0.2, 8]} />
          </mesh>
          <mesh position={[0, 1.56, 0]} castShadow>
            <coneGeometry args={[0.15, 0.1, 8]} />
            <primitive object={iron} attach="material" />
          </mesh>
          <mesh position={[0, 1.62, 0]} scale={[1, 0.45, 1]}>
            <sphereGeometry args={[0.1, 10, 8]} />
            <primitive object={mat('#ffffff')} attach="material" />
          </mesh>
          <sprite material={halo} position={[0, 1.42, 0]} scale={[0.7, 0.7, 1]} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} material={pool}>
            <planeGeometry args={[1.8, 1.8]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
