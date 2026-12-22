// 🎄 v26 크리스마스 테마 공용 소품 — 1층 · 옥상 공용
// 나무/화분 오너먼트 · 반짝이 전구 · 눈 모자 · 선물 상자
// 전구 재질은 공유 → <TwinkleDriver /> 하나가 전체 반짝임을 담당 (메시마다 useFrame 을 돌리지 않음)
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// 시즌: 12월 1일 ~ 1월 10일 → 바깥 눈 지면 · 잔잔한 눈
export function xmasSeason(d = new Date()) {
  const m = d.getMonth()
  return m === 11 || (m === 0 && d.getDate() <= 10)
}

const BULB_COLORS = ['#ffd43b', '#ff6b6b', '#69db7c', '#74c0fc', '#fff4d6']
export const BULB_MATS = BULB_COLORS.map(
  (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.2, roughness: 0.3, toneMapped: false })
)
const ORN_COLORS = ['#d6332f', '#f2c14e', '#c41e3a', '#e0b040', '#b7245c', '#c9a227'] // 빨강 · 금색 위주
const ORN_MATS = ORN_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.25, metalness: 0.55 }))
const SNOW_MAT = new THREE.MeshStandardMaterial({ color: '#fbfcff', roughness: 0.95 })
const SPH = new THREE.SphereGeometry(1, 12, 10)
const SPH_LO = new THREE.SphereGeometry(1, 8, 6)

export function TwinkleDriver() {
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    BULB_MATS.forEach((m, i) => {
      const w = Math.sin(t * (1.6 + i * 0.37) + i * 1.7)
      m.emissiveIntensity = 0.45 + Math.max(0, w) * 1.6
    })
  })
  return null
}

function rng(seed) {
  let s = Math.floor(Math.abs(seed) * 9973) % 2147483646 || 7
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

// blobs: 수관 덩어리 [x, y, z, r] (나무 기준 좌표) → 오너먼트 · 전구 · 눈 모자
export function TreeDecor({ blobs, seed = 1, orn = 3, bulbs = 5, snow = true, size = 1 }) {
  const items = useMemo(() => {
    const r = rng(seed + 0.31)
    const topY = Math.max(...blobs.map((b) => b[1] + b[3]))
    const o = []
    const l = []
    const caps = []
    blobs.forEach(([x, y, z, rad], bi) => {
      for (let i = 0; i < orn; i++) {
        const a = r() * Math.PI * 2
        const el = -0.35 + r() * 0.7 // 옆면 위주
        const c = Math.cos(el)
        o.push({ p: [x + Math.cos(a) * c * rad * 1.0, y + Math.sin(el) * rad, z + Math.sin(a) * c * rad * 1.0], m: ORN_MATS[Math.floor(r() * ORN_MATS.length)], s: (0.05 + r() * 0.03) * size })
      }
      for (let i = 0; i < bulbs; i++) {
        const a = (i / bulbs) * Math.PI * 2 + bi * 0.9 + r() * 0.4
        const el = -0.15 + 0.5 * Math.sin(i * 1.3 + bi)
        const c = Math.cos(el)
        l.push({ p: [x + Math.cos(a) * c * rad * 1.02, y + Math.sin(el) * rad * 0.9, z + Math.sin(a) * c * rad * 1.02], m: BULB_MATS[(i + bi) % BULB_MATS.length], s: 0.028 * size })
      }
      // 위쪽 덩어리에만 눈 모자
      if (snow && y + rad > topY - rad * 1.2) caps.push({ p: [x, y + rad * 0.62, z], s: [rad * 0.82, rad * 0.36, rad * 0.82] })
    })
    return { o, l, caps }
  }, [blobs, seed, orn, bulbs, snow, size])
  return (
    <group>
      {items.o.map((it, i) => (
        <mesh key={'o' + i} geometry={SPH} material={it.m} position={it.p} scale={it.s} castShadow />
      ))}
      {items.l.map((it, i) => (
        <mesh key={'l' + i} geometry={SPH_LO} material={it.m} position={it.p} scale={it.s} />
      ))}
      {items.caps.map((it, i) => (
        <mesh key={'c' + i} geometry={SPH} material={SNOW_MAT} position={it.p} scale={it.s} />
      ))}
    </group>
  )
}

// 선물 상자
const GIFT_PAPER = ['#c8262c', '#1f6b3f', '#f2c14e', '#2f6fb5', '#f4ead8', '#8a2be2']
const GIFT_RIBBON = ['#f2c14e', '#f4ead8', '#c8262c', '#f4ead8', '#c8262c', '#f2c14e']
export function GiftBox({ p = [0, 0, 0], s = [0.3, 0.24, 0.3], ci = 0, ry = 0 }) {
  const [w, h, d] = s
  const paper = GIFT_PAPER[ci % GIFT_PAPER.length]
  const rib = GIFT_RIBBON[ci % GIFT_RIBBON.length]
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={paper} roughness={0.6} />
      </mesh>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w * 0.16, h + 0.006, d + 0.006]} />
        <meshStandardMaterial color={rib} roughness={0.4} />
      </mesh>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w + 0.006, h + 0.006, d * 0.16]} />
        <meshStandardMaterial color={rib} roughness={0.4} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * w * 0.12, h + 0.035, 0]} rotation={[0, 0, k * 0.6]}>
          <torusGeometry args={[Math.min(w, d) * 0.14, 0.014, 6, 12]} />
          <meshStandardMaterial color={rib} roughness={0.4} />
        </mesh>
      ))}
    </group>
  )
}

// 선물 더미 (seed 로 항상 같은 모양)
export function GiftPile({ x, z, n = 4, seed = 1, ry = 0, y = 0 }) {
  const boxes = useMemo(() => {
    const r = rng(seed + 0.77)
    const out = []
    for (let i = 0; i < n; i++) {
      const w = 0.2 + r() * 0.18
      const h = 0.14 + r() * 0.18
      const a = (i / n) * Math.PI * 2 + r() * 0.5
      const rad = i === 0 ? 0 : 0.2 + r() * 0.12
      out.push({ p: [Math.cos(a) * rad, 0, Math.sin(a) * rad], s: [w, h, w * (0.8 + r() * 0.4)], ci: Math.floor(r() * 6), ry: r() * 1.2 })
    }
    return out
  }, [n, seed])
  return (
    <group position={[x, y, z]} rotation={[0, ry, 0]}>
      {boxes.map((b, i) => (
        <GiftBox key={i} {...b} />
      ))}
    </group>
  )
}

// 화분용 미니 장식 (1층 Plant 수관 좌표와 같은 형식)
export const PLANT_BLOBS = [
  [0, 0.75, 0, 0.28],
  [0.12, 0.95, 0.05, 0.22],
  [-0.1, 1.05, -0.06, 0.2],
  [0.02, 1.22, 0.02, 0.16],
]

// ───────── 🎄 v27 본격 크리스마스트리 (원뿔 층 + 눈 + 빨강·금 오너먼트 + 나선 전구 + 별) ─────────
const PINE_MATS = ['#1f5f3a', '#24704a', '#1b5232'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true }))
const STAR_MAT = new THREE.MeshStandardMaterial({ color: '#ffd43b', emissive: '#ffb400', emissiveIntensity: 1.6, toneMapped: false })
let starGeoCache = null
function starGeo() {
  if (starGeoCache) return starGeoCache
  const sh = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.45 : 1
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    i ? sh.lineTo(x, y) : sh.moveTo(x, y)
  }
  starGeoCache = new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: false })
  starGeoCache.center()
  return starGeoCache
}
export function XmasPine({ y0 = 0, h = 2.6, r = 1.0, seed = 1, tiers = 4, snow = true }) {
  const d = useMemo(() => {
    const rnd = rng(seed + 0.13)
    const tl = []
    for (let i = 0; i < tiers; i++) {
      const k = i / tiers
      const th = (h / tiers) * 1.45
      const yb = y0 + (h / tiers) * i * 0.92
      tl.push({ y: yb + th / 2, r: r * (1 - k * 0.72), h: th })
    }
    const orn = []
    const bulbs = []
    // 원뿔 표면 위 점
    const onTree = (u, a, out = 1.0) => {
      const yy = y0 + u * h * 0.95
      const rr = r * (1 - u) * out + 0.04
      return [Math.cos(a) * rr, yy, Math.sin(a) * rr]
    }
    const nO = Math.round(10 + r * 10)
    for (let i = 0; i < nO; i++) orn.push({ p: onTree(0.08 + rnd() * 0.75, rnd() * Math.PI * 2, 0.92), m: ORN_MATS[Math.floor(rnd() * ORN_MATS.length)], s: (0.055 + rnd() * 0.035) * Math.max(0.8, r) })
    const nB = Math.round(40 + r * 30)
    for (let i = 0; i < nB; i++) {
      const u = 0.05 + (i / nB) * 0.85
      bulbs.push({ p: onTree(u, u * Math.PI * 2 * 4.5, 0.97), m: BULB_MATS[i % BULB_MATS.length] })
    }
    return { tl, orn, bulbs }
  }, [y0, h, r, seed, tiers])
  return (
    <group>
      {d.tl.map((t, i) => (
        <group key={i}>
          <mesh position={[0, t.y, 0]} material={PINE_MATS[i % 3]} castShadow>
            <coneGeometry args={[t.r, t.h, 9]} />
          </mesh>
          {snow && (
            <mesh position={[0, t.y + t.h * 0.18, 0]} material={SNOW_MAT}>
              <coneGeometry args={[t.r * 0.62, t.h * 0.66, 9, 1, true]} />
            </mesh>
          )}
        </group>
      ))}
      {d.orn.map((o, i) => (
        <mesh key={'o' + i} geometry={SPH} material={o.m} position={o.p} scale={o.s} castShadow />
      ))}
      {d.bulbs.map((b, i) => (
        <mesh key={'b' + i} geometry={SPH_LO} material={b.m} position={b.p} scale={0.035 * Math.max(0.8, r)} />
      ))}
      <mesh geometry={starGeo()} material={STAR_MAT} position={[0, y0 + h * 1.02, 0]} scale={0.2 * Math.max(0.8, r)} />
    </group>
  )
}

// 알록달록 반짝이 전구 줄 (점 목록 → 5색 인스턴스)
export function ColorBulbs({ pts, size = 0.055 }) {
  const refs = useRef([])
  const groups = useMemo(() => BULB_MATS.map((_, k) => pts.filter((_, i) => i % BULB_MATS.length === k)), [pts])
  useEffect(() => {
    const m = new THREE.Matrix4()
    groups.forEach((g, k) => {
      const im = refs.current[k]
      if (!im) return
      g.forEach((p, i) => im.setMatrixAt(i, m.makeScale(size, size * 1.3, size).setPosition(p[0], p[1], p[2])))
      im.instanceMatrix.needsUpdate = true
    })
  }, [groups, size])
  return (
    <group>
      {groups.map((g, k) =>
        g.length ? (
          <instancedMesh key={k} ref={(el) => (refs.current[k] = el)} args={[SPH_LO, BULB_MATS[k], g.length]} frustumCulled={false} />
        ) : null
      )}
    </group>
  )
}

// 은은하게 내리는 눈 (사각 영역)
export function SnowFall({ x1, x2, z1, z2, top = 9, n = 900, size = 0.09 }) {
  const ref = useRef()
  const { geo, speed } = useMemo(() => {
    const pos = new Float32Array(n * 3)
    const sp = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      pos[i * 3] = x1 + Math.random() * (x2 - x1)
      pos[i * 3 + 1] = Math.random() * top
      pos[i * 3 + 2] = z1 + Math.random() * (z2 - z1)
      sp[i] = 0.5 + Math.random() * 0.7
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return { geo: g, speed: sp }
  }, [x1, x2, z1, z2, top, n])
  const flake = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const g = c.getContext('2d')
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    gr.addColorStop(0, 'rgba(255,255,255,1)')
    gr.addColorStop(0.5, 'rgba(255,255,255,0.7)')
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 32, 32)
    return new THREE.CanvasTexture(c)
  }, [])
  useFrame(({ clock }, dt) => {
    const a = geo.attributes.position
    const t = clock.elapsedTime
    const d = Math.min(dt, 0.05)
    for (let i = 0; i < n; i++) {
      let y = a.array[i * 3 + 1] - speed[i] * d
      a.array[i * 3] += Math.sin(t * 0.8 + i) * 0.12 * d
      if (y < 0) y = top
      a.array[i * 3 + 1] = y
    }
    a.needsUpdate = true
  })
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial map={flake} size={size} sizeAttenuation transparent depthWrite={false} opacity={0.9} color="#ffffff" />
    </points>
  )
}
