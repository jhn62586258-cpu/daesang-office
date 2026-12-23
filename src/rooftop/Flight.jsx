// 🪽 v33 초고속 자유 비행 모드 — 날개 · 별가루 잔상 · 비행 버튼
//   켜기/끄기: [🪽 비행] 버튼 또는 Space 빠르게 두 번
//   Space 상승 · Shift 하강 · WASD 이동 (걷기의 3.5배) · E(또는 Ctrl) 누르고 있으면 2배 부스터
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from '../store'

/* ───────── 등 뒤 날개 (펄럭펄럭) ───────── */
const wingGeo = (() => {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.bezierCurveTo(0.12, 0.22, 0.42, 0.36, 0.62, 0.3)
  s.bezierCurveTo(0.55, 0.18, 0.5, 0.1, 0.56, 0.02)
  s.bezierCurveTo(0.44, 0.0, 0.4, -0.08, 0.44, -0.16)
  s.bezierCurveTo(0.3, -0.14, 0.2, -0.2, 0.18, -0.26)
  s.bezierCurveTo(0.1, -0.16, 0.04, -0.08, 0, 0)
  return new THREE.ShapeGeometry(s, 16)
})()
const wingMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#dbe4ff', emissiveIntensity: 0.35, roughness: 0.6, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
export function Wings({ boost }) {
  const L = useRef()
  const R = useRef()
  useFrame(() => {
    const t = performance.now() / 1000
    const fast = boost && boost()
    const f = Math.sin(t * (fast ? 22 : 9)) * (fast ? 0.35 : 0.5)
    if (L.current) L.current.rotation.y = -0.35 - f
    if (R.current) R.current.rotation.y = 0.35 + f
  })
  return (
    <group position={[0, 1.0, -0.2]} scale={1.45}>
      <group ref={L} position={[-0.06, 0, 0]}>
        <mesh geometry={wingGeo} material={wingMat} scale={[-1, 1, 1]} />
      </group>
      <group ref={R} position={[0.06, 0, 0]}>
        <mesh geometry={wingGeo} material={wingMat} />
      </group>
    </group>
  )
}

/* ───────── ✨ 별가루 잔상 (부스터 중엔 반짝반짝 많이) ───────── */
const N = 90
const COLORS = ['#fff3bf', '#ffe066', '#d0ebff', '#ffd6e7', '#e5dbff', '#ffffff']
let starTex = null
const getStar = () => {
  if (starTex) return starTex
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30)
  gr.addColorStop(0, 'rgba(255,255,255,1)')
  gr.addColorStop(0.25, 'rgba(255,255,255,.7)')
  gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 64, 64)
  g.fillStyle = '#fff'
  g.beginPath()
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 4 : 30
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2
    g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r)
  }
  g.fill()
  starTex = new THREE.CanvasTexture(c)
  return starTex
}
export function FlyTrail() {
  const ref = useRef()
  const parts = useMemo(() => Array.from({ length: N }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0.1 })), [])
  const st = useRef({ acc: 0, i: 0, lx: 0, lz: 0, ly: 0 })
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const p = live.player
    const S = st.current
    const sp = Math.hypot(p.x - S.lx, p.z - S.lz, p.y - S.ly) / Math.max(dt, 1e-4)
    S.lx = p.x
    S.lz = p.z
    S.ly = p.y
    if (p.flying && sp > 1) {
      const rate = p.boosting ? 70 : 14
      S.acc += rate * dt
      while (S.acc >= 1) {
        S.acc -= 1
        const q = parts[S.i++ % N]
        q.life = 1
        q.x = p.x + (Math.random() - 0.5) * 0.4
        q.y = p.y + 0.5 + Math.random() * 0.7
        q.z = p.z + (Math.random() - 0.5) * 0.4
        q.vx = (Math.random() - 0.5) * 0.6
        q.vy = (Math.random() - 0.5) * 0.5 - 0.2
        q.vz = (Math.random() - 0.5) * 0.6
        q.s = (p.boosting ? 0.16 : 0.1) + Math.random() * 0.1
        q.c = COLORS[(Math.random() * COLORS.length) | 0]
        q.fresh = true
      }
    }
    if (!ref.current) return
    ref.current.children.forEach((spr, i) => {
      const q = parts[i]
      if (q.life <= 0) {
        spr.visible = false
        return
      }
      q.life -= dt / 0.9
      q.x += q.vx * dt
      q.y += q.vy * dt
      q.z += q.vz * dt
      spr.visible = q.life > 0
      spr.position.set(q.x, q.y, q.z)
      const k = q.s * (0.4 + q.life * 0.8) * (0.8 + Math.sin(performance.now() / 60 + i) * 0.2)
      spr.scale.set(k, k, k)
      if (q.fresh) {
        spr.material.color.set(q.c)
        q.fresh = false
      }
      spr.material.opacity = Math.min(1, q.life * 1.4)
    })
  })
  const mats = useMemo(() => Array.from({ length: N }, () => new THREE.SpriteMaterial({ map: getStar(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), [])
  return (
    <group ref={ref}>
      {mats.map((m, i) => (
        <sprite key={i} material={m} visible={false} />
      ))}
    </group>
  )
}

/* ───────── 🪽 비행 ON/OFF 버튼 (옥상에서만) ───────── */
export function FlyButton() {
  const joined = useStore((s) => s.joined)
  const floor = useStore((s) => s.floor)
  const flying = useStore((s) => s.flying)
  const roofMode = useStore((s) => s.roofMode)
  const zen = useStore((s) => s.zen)
  if (!joined || floor !== 'rooftop' || roofMode || zen) return null
  return (
    <>
      <button
        className={'fly-btn' + (flying ? ' on' : '')}
        tabIndex={-1}
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          e.preventDefault()
          window.dispatchEvent(new Event('fly-toggle'))
        }}
        title="Space 두 번 빠르게 눌러도 켜고 꺼져요"
      >
        <span>🪽</span>
        {flying ? '비행 ON' : '비행 OFF'}
      </button>
      {flying && (
        <div className="fly-keys">
          <b>🪽 자유 비행 중</b>
          <span>
            <kbd>Space</kbd> 상승 · <kbd>Shift</kbd> 하강 · <kbd>WASD</kbd> 이동 · <kbd>E</kbd>/<kbd>Ctrl</kbd> 부스터 ✨ · <kbd>Space</kbd>×2 착지
          </span>
        </div>
      )}
    </>
  )
}
