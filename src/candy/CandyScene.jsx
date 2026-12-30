// ☁️ v60 3층 솜사탕나라 3D — 구름 땅 · 파스텔 무지개 하늘 · 막대사탕 가로등 · 마카롱 테이블 · 핑크 초콜릿 분수 · 별사탕 구름 나무
//   🍭 솜사탕 기계 · 🍮 탱글탱글 푸딩 점프대 · 🚪 옥상으로 돌아가는 솜사탕 문 · 발밑 솜사탕 먼지
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from '../store'
import { CANDY, BACK_DOOR, MACHINE, FOUNTAIN, PUDDING, TABLES, LOLLI_LAMPS, CLOUD_TREES } from './layout'
import { trampLive } from '../rooftop/SnowPlay'

const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif'
const ptr = {
  onPointerOver: (e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer')),
  onPointerOut: () => (document.body.style.cursor = ''),
}
const go = (id) => (e) => {
  e.stopPropagation()
  window.dispatchEvent(new CustomEvent('candy-approach', { detail: { id } }))
}
const PASTEL = ['#ffc9de', '#c5f6fa', '#e5dbff', '#fff3bf', '#d3f9d8', '#ffd8a8']
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/* ───────── 몽글몽글 솜사탕 덩어리 ───────── */
export function Fluff({ r = 0.3, n = 7, colors = ['#ffc9de', '#c5f6fa'], seed = 1, ...rest }) {
  const puffs = useMemo(() => {
    const out = []
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + seed
      const k = (i + 0.5) / n
      const rr = Math.sqrt(1 - (2 * k - 1) ** 2)
      out.push([Math.cos(a) * rr * r * 0.7, (2 * k - 1) * r * 0.55, Math.sin(a) * rr * r * 0.7, r * (0.55 + ((i * 37) % 10) / 30), colors[i % colors.length]])
    }
    return out
  }, [r, n, seed, colors.join()])
  return (
    <group {...rest}>
      {puffs.map(([x, y, z, s, c], i) => (
        <mesh key={i} position={[x, y, z]}>
          <sphereGeometry args={[s, 12, 10]} />
          <meshStandardMaterial color={c} roughness={1} emissive={c} emissiveIntensity={0.12} />
        </mesh>
      ))}
    </group>
  )
}

/* ───────── 하늘 · 땅 ───────── */
function Sky() {
  const { scene } = useThree()
  useEffect(() => {
    const bg = scene.background
    const fog = scene.fog
    const prevBg = bg && bg.clone ? bg.clone() : bg
    const prevFog = fog ? { c: fog.color.clone(), n: fog.near, f: fog.far } : null
    return () => {
      if (prevBg && scene.background && scene.background.copy) scene.background.copy(prevBg)
      if (prevFog && scene.fog) (scene.fog.color.copy(prevFog.c), (scene.fog.near = prevFog.n), (scene.fog.far = prevFog.f))
    }
  }, [scene])
  useFrame(() => {
    if (scene.background && scene.background.set) scene.background.set('#ffe3f1')
    if (scene.fog) {
      scene.fog.color.set('#fde2f3')
      scene.fog.near = 45
      scene.fog.far = 120
    }
  })
  const dome = useMemo(
    () =>
      canvasTex(16, 256, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h)
        gr.addColorStop(0, '#b9a6ff')
        gr.addColorStop(0.35, '#c9e7ff')
        gr.addColorStop(0.62, '#ffe0f0')
        gr.addColorStop(1, '#fff6e9')
        g.fillStyle = gr
        g.fillRect(0, 0, w, h)
      }),
    []
  )
  const stars = useMemo(() => {
    const pos = []
    for (let i = 0; i < 260; i++) {
      const a = Math.random() * Math.PI * 2
      const el = 0.25 + Math.random() * 1.1
      const r = 70
      pos.push(14 + Math.cos(a) * Math.cos(el) * r, Math.sin(el) * r * 0.8, 4.6 + Math.sin(a) * Math.cos(el) * r)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    return g
  }, [])
  const starMat = useRef()
  useFrame(({ clock }) => {
    if (starMat.current) starMat.current.opacity = 0.65 + Math.sin(clock.elapsedTime * 2) * 0.25
  })
  return (
    <group>
      <mesh position={[14, 0, 4.6]}>
        <sphereGeometry args={[85, 32, 16]} />
        <meshBasicMaterial map={dome} side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>
      <points geometry={stars}>
        <pointsMaterial ref={starMat} color="#fffbe6" size={0.9} sizeAttenuation transparent opacity={0.8} fog={false} depthWrite={false} />
      </points>
      {/* 🌈 파스텔 무지개 */}
      <group position={[14, -6, -26]}>
        {['#ffb3c7', '#ffd8a8', '#fff3bf', '#c3fae8', '#a5d8ff', '#d0bfff'].map((c, i) => (
          <mesh key={c}>
            <torusGeometry args={[26 - i * 1.3, 0.62, 8, 80, Math.PI]} />
            <meshBasicMaterial color={c} transparent opacity={0.75} fog={false} />
          </mesh>
        ))}
      </group>
      {/* 떠다니는 구름 */}
      {[
        [-6, 7, -8, 2.2],
        [8, 9, -14, 2.8],
        [30, 8, -10, 2.4],
        [36, 6, 10, 2],
        [-8, 5, 14, 1.8],
        [22, 10, -20, 3],
      ].map(([x, y, z, s], i) => (
        <FloatCloud key={i} p={[x, y, z]} s={s} i={i} />
      ))}
    </group>
  )
}
function FloatCloud({ p, s, i }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = p[1] + Math.sin(clock.elapsedTime * 0.4 + i) * 0.4
  })
  return (
    <group ref={ref} position={p}>
      <Fluff r={s} n={9} seed={i} colors={i % 2 ? ['#ffffff', '#ffe3f1'] : ['#ffffff', '#e3f2ff']} />
    </group>
  )
}
function Ground() {
  const map = useMemo(
    () =>
      canvasTex(512, 256, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, w, h)
        gr.addColorStop(0, '#ffd6e8')
        gr.addColorStop(0.5, '#fbe7ff')
        gr.addColorStop(1, '#d6f0ff')
        g.fillStyle = gr
        g.fillRect(0, 0, w, h)
        for (let i = 0; i < 260; i++) {
          g.fillStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.3})`
          g.beginPath()
          g.arc(Math.random() * w, Math.random() * h, 4 + Math.random() * 14, 0, Math.PI * 2)
          g.fill()
        }
      }),
    []
  )
  const W = CANDY.x2 - CANDY.x1 + 2.6
  const D = CANDY.z2 - CANDY.z1 + 2.6
  const cx = (CANDY.x1 + CANDY.x2) / 2
  const cz = (CANDY.z1 + CANDY.z2) / 2
  // 가장자리 몽글몽글 구름
  const rim = useMemo(() => {
    const out = []
    const per = (W + D) * 2
    for (let d = 0; d < per; d += 1.15) {
      let x
      let z
      if (d < W) (x = cx - W / 2 + d), (z = cz - D / 2)
      else if (d < W + D) (x = cx + W / 2), (z = cz - D / 2 + (d - W))
      else if (d < 2 * W + D) (x = cx + W / 2 - (d - W - D)), (z = cz + D / 2)
      else (x = cx - W / 2), (z = cz + D / 2 - (d - 2 * W - D))
      out.push([x, z, 0.75 + ((d * 7) % 5) / 10])
    }
    return out
  }, [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, cz]} receiveShadow>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial map={map} roughness={1} />
      </mesh>
      {/* 아래로 몽실 떠 있는 섬 밑면 */}
      <mesh position={[cx, -1.2, cz]} scale={[W / 2 + 0.6, 1.2, D / 2 + 0.6]}>
        <sphereGeometry args={[1, 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        <meshStandardMaterial color="#ffe0ef" roughness={1} side={THREE.DoubleSide} />
      </mesh>
      {rim.map(([x, z, s], i) => (
        <mesh key={i} position={[x, 0.1, z]} scale={[s, s * 0.7, s]}>
          <sphereGeometry args={[0.85, 12, 10]} />
          <meshStandardMaterial color={i % 3 === 0 ? '#c5f6fa' : i % 3 === 1 ? '#ffd6e8' : '#ffffff'} roughness={1} />
        </mesh>
      ))}
    </group>
  )
}

/* ───────── 소품 ───────── */
function LolliLamp({ x, z, c }) {
  const swirl = useMemo(
    () =>
      canvasTex(128, 128, (g) => {
        g.fillStyle = '#fff'
        g.fillRect(0, 0, 128, 128)
        g.strokeStyle = c
        g.lineWidth = 12
        g.beginPath()
        for (let a = 0; a < Math.PI * 8; a += 0.1) {
          const r = a * 2.3
          const X = 64 + Math.cos(a) * r
          const Y = 64 + Math.sin(a) * r
          a ? g.lineTo(X, Y) : g.moveTo(X, Y)
        }
        g.stroke()
      }),
    [c]
  )
  const ref = useRef()
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = clock.elapsedTime * 0.6
  })
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 1.05, 0]}>
        <cylinderGeometry args={[0.045, 0.05, 2.1, 10]} />
        <meshStandardMaterial color="#ffffff" roughness={0.4} />
      </mesh>
      {[0.3, 0.8, 1.3, 1.8].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[0.052, 0.052, 0.12, 10]} />
          <meshStandardMaterial color={c} />
        </mesh>
      ))}
      <group position={[0, 2.35, 0]} ref={ref}>
        <mesh rotation={[0, 0, 0]}>
          <cylinderGeometry args={[0.36, 0.36, 0.1, 28]} />
          <meshStandardMaterial color="#fff" />
        </mesh>
        {[0.051, -0.051].map((z) => (
          <mesh key={z} position={[0, 0, z]} rotation={[z > 0 ? 0 : Math.PI, 0, 0]}>
            <circleGeometry args={[0.36, 28]} />
            <meshStandardMaterial map={swirl} emissive="#ffffff" emissiveMap={swirl} emissiveIntensity={0.55} />
          </mesh>
        ))}
      </group>
      <pointLight position={[0, 2.35, 0.4]} color={c} intensity={0.7} distance={3.6} />
    </group>
  )
}
function MacaronSet({ x, z, c }) {
  const seatCols = ['#e5dbff', '#fff3bf', '#d3f9d8', '#ffd8a8']
  return (
    <group position={[x, 0, z]}>
      <Macaron y={0.38} r={0.45} c={c} />
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.07, 0.1, 0.4, 10]} />
        <meshStandardMaterial color="#fff" />
      </mesh>
      {/* 테이블 위 컵케이크 */}
      <group position={[0.1, 0.55, 0]}>
        <mesh>
          <cylinderGeometry args={[0.07, 0.055, 0.08, 12]} />
          <meshStandardMaterial color="#ffd43b" />
        </mesh>
        <mesh position={[0, 0.07, 0]}>
          <sphereGeometry args={[0.08, 12, 10]} />
          <meshStandardMaterial color="#ff8fab" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.15, 0]}>
          <sphereGeometry args={[0.025, 8, 6]} />
          <meshStandardMaterial color="#e03131" />
        </mesh>
      </group>
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4
        return (
          <group key={i} position={[Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85]}>
            <Macaron y={0.2} r={0.22} c={seatCols[i]} />
          </group>
        )
      })}
    </group>
  )
}
function Macaron({ y, r, c }) {
  return (
    <group position={[0, y, 0]}>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[0, k * r * 0.22, 0]} scale={[1, 0.42, 1]} castShadow>
          <sphereGeometry args={[r, 20, 12]} />
          <meshStandardMaterial color={c} roughness={0.7} />
        </mesh>
      ))}
      <mesh>
        <cylinderGeometry args={[r * 0.93, r * 0.93, r * 0.22, 20]} />
        <meshStandardMaterial color="#fffaf0" roughness={0.9} />
      </mesh>
    </group>
  )
}
function CloudTree({ x, z, s }) {
  const stars = useMemo(() => {
    const out = []
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4
      out.push([Math.cos(a) * 0.62, 1.95 + Math.sin(i * 1.7) * 0.35, Math.sin(a) * 0.55, PASTEL[i % PASTEL.length]])
    }
    return out
  }, [])
  return (
    <group position={[x, 0, z]} scale={s}>
      <mesh position={[0, 0.7, 0]}>
        <cylinderGeometry args={[0.08, 0.13, 1.4, 10]} />
        <meshStandardMaterial color="#f8c8a0" roughness={0.8} />
      </mesh>
      <Fluff r={0.85} n={10} seed={x} colors={['#ffd6e8', '#ffffff', '#d6f0ff']} position={[0, 2.0, 0]} />
      {stars.map(([px, py, pz, c], i) => (
        <mesh key={i} position={[px, py, pz]}>
          <icosahedronGeometry args={[0.09, 0]} />
          <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.5} roughness={0.3} />
        </mesh>
      ))}
    </group>
  )
}
function ChocoFountain() {
  const F = FOUNTAIN
  const drops = useRef()
  const sheet = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    drops.current?.children.forEach((m, i) => {
      const k = (t * 0.9 + i / 14) % 1
      const a = (i / 14) * Math.PI * 2
      const r = 0.25 + k * 0.6
      m.position.set(Math.cos(a) * r, 2.25 + k * 0.6 - k * k * 1.9, Math.sin(a) * r)
    })
    if (sheet.current) sheet.current.scale.y = 1 + Math.sin(t * 4) * 0.05
  })
  const choco = '#e8789e'
  return (
    <group position={[F.x, 0, F.z]} onClick={go('fountain')} {...ptr}>
      {/* 3단 접시 */}
      {[
        [0.1, F.r, 0.22],
        [1.05, 0.72, 0.14],
        [1.75, 0.42, 0.1],
      ].map(([y, r, h], i) => (
        <group key={i}>
          <mesh position={[0, y + h / 2, 0]} castShadow>
            <cylinderGeometry args={[r, r * 0.9, h, 28]} />
            <meshStandardMaterial color="#fff5fa" roughness={0.3} metalness={0.2} />
          </mesh>
          <mesh position={[0, y + h + 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[r * 0.92, 28]} />
            <meshStandardMaterial color={choco} roughness={0.25} emissive={choco} emissiveIntensity={0.15} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.05, 0]}>
        <cylinderGeometry args={[0.09, 0.12, 1.9, 12]} />
        <meshStandardMaterial color="#fff5fa" />
      </mesh>
      {/* 흘러내리는 초콜릿 막 */}
      <mesh ref={sheet} position={[0, 1.55, 0]}>
        <cylinderGeometry args={[0.44, 0.72, 0.5, 28, 1, true]} />
        <meshStandardMaterial color={choco} transparent opacity={0.75} side={THREE.DoubleSide} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.75, 0]}>
        <cylinderGeometry args={[0.74, F.r * 0.98, 0.65, 28, 1, true]} />
        <meshStandardMaterial color={choco} transparent opacity={0.6} side={THREE.DoubleSide} roughness={0.2} />
      </mesh>
      {/* 퐁퐁 솟는 방울 */}
      <group ref={drops}>
        {Array.from({ length: 14 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.055, 8, 6]} />
            <meshStandardMaterial color={choco} roughness={0.2} />
          </mesh>
        ))}
      </group>
      {/* 꽂혀 있는 딸기 · 마시멜로 꼬치 */}
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2
        return (
          <group key={i} position={[Math.cos(a) * (F.r - 0.15), 0.42, Math.sin(a) * (F.r - 0.15)]} rotation={[Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]}>
            <mesh position={[0, 0.15, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.3, 4]} />
              <meshStandardMaterial color="#d6a46b" />
            </mesh>
            <mesh position={[0, 0.32, 0]}>
              <coneGeometry args={[0.05, 0.1, 8]} />
              <meshStandardMaterial color={i % 2 ? '#ffffff' : '#ff6b6b'} />
            </mesh>
          </group>
        )
      })}
      <pointLight position={[0, 2.4, 0]} color="#ffb3d1" intensity={0.8} distance={4} />
    </group>
  )
}
function CandyMachine() {
  const M = MACHINE
  const spin = useRef()
  const fluff = useRef()
  const held = useStore((s) => s.holding === 'cottoncandy')
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (spin.current) spin.current.rotation.y = t * (held ? 2 : 6)
    if (fluff.current) fluff.current.scale.setScalar(0.85 + Math.sin(t * 3) * 0.06)
  })
  const sign = useMemo(
    () =>
      canvasTex(300, 90, (g) => {
        g.fillStyle = '#fff0f6'
        g.beginPath()
        g.roundRect(4, 4, 292, 82, 20)
        g.fill()
        g.strokeStyle = '#f783ac'
        g.lineWidth = 5
        g.stroke()
        g.fillStyle = '#d6336c'
        g.font = `900 32px ${FONT}`
        g.textAlign = 'center'
        g.fillText('🍭 무지개 솜사탕', 150, 44)
        g.font = `700 18px ${FONT}`
        g.fillStyle = '#e64980'
        g.fillText('돌리면 몽글몽글~', 150, 72)
      }),
    []
  )
  return (
    <group position={[M.x, 0, M.z]} onClick={go('machine')} {...ptr}>
      {/* 수레 */}
      <mesh position={[0, 0.5, 0]} castShadow>
        <boxGeometry args={[0.95, 0.6, 0.65]} />
        <meshStandardMaterial color="#ffc9de" roughness={0.5} />
      </mesh>
      {[-0.3, -0.1, 0.1, 0.3].map((x, i) => (
        <mesh key={x} position={[x, 0.5, 0.33]}>
          <boxGeometry args={[0.1, 0.6, 0.01]} />
          <meshStandardMaterial color={i % 2 ? '#ffffff' : '#ffc9de'} />
        </mesh>
      ))}
      {[-0.38, 0.38].map((x) => (
        <mesh key={x} position={[x, 0.16, 0.34]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.14, 0.04, 8, 18]} />
          <meshStandardMaterial color="#74c0fc" />
        </mesh>
      ))}
      {/* 솜사탕 통 + 돌아가는 무지개 솜사탕 */}
      <mesh position={[0, 0.88, 0]}>
        <cylinderGeometry args={[0.38, 0.3, 0.18, 24, 1, true]} />
        <meshStandardMaterial color="#ffffff" metalness={0.5} roughness={0.2} side={THREE.DoubleSide} />
      </mesh>
      <group ref={spin} position={[0, 1.02, 0]}>
        <group ref={fluff}>
          <Fluff r={0.3} n={9} seed={3} colors={['#ffb3c7', '#ffd8a8', '#fff3bf', '#c3fae8', '#a5d8ff', '#d0bfff']} />
        </group>
      </group>
      {/* 차양 */}
      <mesh position={[0, 1.72, 0]}>
        <coneGeometry args={[0.72, 0.35, 12, 1, true]} />
        <meshStandardMaterial color="#ff8fab" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 1.3, -0.3]}>
        <cylinderGeometry args={[0.025, 0.025, 0.9, 8]} />
        <meshStandardMaterial color="#fff" />
      </mesh>
      <mesh position={[0, 2.0, 0]}>
        <planeGeometry args={[0.85, 0.26]} />
        <meshStandardMaterial map={sign} side={THREE.DoubleSide} />
      </mesh>
      {/* 꽂아 둔 솜사탕들 */}
      {[-0.35, 0.35].map((x, i) => (
        <group key={x} position={[x, 0.85, -0.2]}>
          <mesh position={[0, 0.15, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 0.35, 5]} />
            <meshStandardMaterial color="#fff" />
          </mesh>
          <Fluff r={0.12} n={5} seed={i + 5} colors={i ? ['#a5d8ff', '#d0bfff'] : ['#ffb3c7', '#fff3bf']} position={[0, 0.38, 0]} />
        </group>
      ))}
    </group>
  )
}
function Pudding() {
  const P = PUDDING
  const body = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const dip = trampLive.dip || 0
    if (body.current) {
      const w = Math.sin(t * 14) * dip * 0.12 + Math.sin(t * 2.2) * 0.015
      body.current.scale.set(1 + w + dip * 0.12, 1 - dip * 0.25 - w, 1 + w + dip * 0.12)
    }
  })
  return (
    <group position={[P.x, 0, P.z]} onClick={go('pudding')} {...ptr}>
      {/* 접시 */}
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[P.r + 0.35, P.r + 0.25, 0.08, 32]} />
        <meshStandardMaterial color="#ffffff" roughness={0.3} />
      </mesh>
      <group ref={body} position={[0, 0.08, 0]}>
        <mesh position={[0, P.h / 2, 0]} castShadow>
          <cylinderGeometry args={[P.r * 0.82, P.r, P.h, 32]} />
          <meshStandardMaterial color="#ffd57a" roughness={0.25} emissive="#ffb347" emissiveIntensity={0.12} />
        </mesh>
        {/* 캐러멜 */}
        <mesh position={[0, P.h + 0.01, 0]}>
          <cylinderGeometry args={[P.r * 0.82, P.r * 0.84, 0.06, 32]} />
          <meshStandardMaterial color="#a0522d" roughness={0.2} />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * P.r * 0.86, P.h - 0.09, Math.sin(a) * P.r * 0.86]} scale={[0.6, 1.5, 0.6]}>
              <sphereGeometry args={[0.07, 8, 6]} />
              <meshStandardMaterial color="#a0522d" roughness={0.2} />
            </mesh>
          )
        })}
        {/* 휘핑크림 + 체리 */}
        <mesh position={[0, P.h + 0.12, 0]}>
          <coneGeometry args={[0.2, 0.25, 10]} />
          <meshStandardMaterial color="#fffaf0" roughness={0.8} />
        </mesh>
        <mesh position={[0, P.h + 0.3, 0]}>
          <sphereGeometry args={[0.08, 12, 10]} />
          <meshStandardMaterial color="#e03131" roughness={0.2} />
        </mesh>
      </group>
    </group>
  )
}
// 🚪 솜사탕 문 (옥상 비밀 문과 똑같은 모양) — open: 0~1
export function CottonDoor({ onClick, label = '', glow = 1, sparkle = true }) {
  const leaf = useRef()
  const sp = useRef()
  const near = useRef(0)
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const g = leaf.current?.parent?.parent
    let d = 99
    if (g) {
      const w = new THREE.Vector3()
      g.getWorldPosition(w)
      d = Math.hypot(live.player.x - w.x, live.player.z - w.z)
    }
    near.current = THREE.MathUtils.damp(near.current, d < 1.6 ? 1 : 0, 5, dt)
    if (leaf.current) leaf.current.rotation.y = -near.current * 0.55
    sp.current?.children.forEach((m, i) => {
      const a = t * 0.8 + (i / 14) * Math.PI * 2
      m.position.set(Math.cos(a) * (0.75 + Math.sin(t + i) * 0.08), 1.0 + Math.sin(a * 2 + i) * 0.7, Math.sin(a) * 0.3 + 0.15)
      m.material.opacity = 0.5 + Math.sin(t * 5 + i) * 0.4
    })
  })
  const pink = ['#ffc9de', '#ffb3d1', '#ffffff']
  const blue = ['#c5f6fa', '#a5d8ff', '#ffffff']
  return (
    <group onClick={onClick} {...ptr}>
      {/* 문짝 (살짝 열린다) */}
      <group position={[-0.42, 0, 0.02]}>
        <group ref={leaf}>
          <mesh position={[0.42, 0.85, 0]} castShadow>
            <boxGeometry args={[0.84, 1.7, 0.06]} />
            <meshStandardMaterial color="#fff0f6" roughness={0.6} />
          </mesh>
          <mesh position={[0.42, 1.7, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.42, 0.42, 0.06, 24, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color="#fff0f6" roughness={0.6} />
          </mesh>
          {/* 하트 창 */}
          <mesh position={[0.42, 1.45, 0.035]}>
            <circleGeometry args={[0.13, 20]} />
            <meshStandardMaterial color="#d0bfff" emissive="#b197fc" emissiveIntensity={0.7 * glow} />
          </mesh>
          {/* 🍭 롤리팝 손잡이 */}
          <group position={[0.72, 0.85, 0.06]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.12, 6]} />
              <meshStandardMaterial color="#fff" />
            </mesh>
            <mesh position={[0, 0, 0.07]}>
              <cylinderGeometry args={[0.075, 0.075, 0.03, 20]} />
              <meshStandardMaterial color="#ff6b9d" emissive="#ff6b9d" emissiveIntensity={0.3} />
            </mesh>
            {['#ffd43b', '#69db7c', '#4dabf7'].map((c, i) => (
              <mesh key={c} position={[0, 0, 0.087]} rotation={[0, 0, (i * Math.PI * 2) / 3]}>
                <ringGeometry args={[0.02 + i * 0.016, 0.03 + i * 0.016, 16, 1, 0, Math.PI * 1.2]} />
                <meshBasicMaterial color={c} />
              </mesh>
            ))}
          </group>
        </group>
      </group>
      {/* 문 너머의 빛 */}
      <mesh position={[0, 0.85, -0.03]}>
        <planeGeometry args={[0.84, 1.7]} />
        <meshBasicMaterial color="#fff6fb" />
      </mesh>
      {/* 아치형 솜사탕 문틀 */}
      {Array.from({ length: 15 }, (_, i) => {
        const a = Math.PI - (i / 14) * Math.PI
        const x = Math.cos(a) * 0.62
        const y = i === 0 || i === 14 ? 0.25 : 1.7 + Math.sin(a) * 0.62
        return <Fluff key={i} r={0.2} n={4} seed={i} colors={i < 7 ? pink : blue} position={[x, y, 0]} />
      })}
      {[0.6, 1.0, 1.4].flatMap((y) =>
        [-1, 1].map((k) => <Fluff key={y + ':' + k} r={0.19} n={4} seed={y * 10 + k} colors={k < 0 ? pink : blue} position={[k * 0.62, y, 0]} />)
      )}
      {/* 반짝이는 별가루 */}
      {sparkle && (
        <group ref={sp}>
          {Array.from({ length: 14 }, (_, i) => (
            <mesh key={i}>
              <octahedronGeometry args={[0.035, 0]} />
              <meshBasicMaterial color={['#fff3bf', '#ffd6e8', '#d0ebff'][i % 3]} transparent opacity={0.8} />
            </mesh>
          ))}
        </group>
      )}
      <pointLight position={[0, 1.3, 0.5]} color="#ffc9f0" intensity={0.7 * glow} distance={3} />
      {label && <DoorSign label={label} />}
    </group>
  )
}
function DoorSign({ label }) {
  const t = useMemo(
    () =>
      canvasTex(300, 80, (g) => {
        g.fillStyle = 'rgba(255,255,255,.92)'
        g.beginPath()
        g.roundRect(4, 4, 292, 72, 30)
        g.fill()
        g.strokeStyle = '#ffb3d1'
        g.lineWidth = 5
        g.stroke()
        g.fillStyle = '#d6336c'
        g.font = `900 30px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(label, 150, 42)
      }),
    [label]
  )
  return (
    <mesh position={[0, 2.62, 0.05]}>
      <planeGeometry args={[0.95, 0.25]} />
      <meshBasicMaterial map={t} transparent />
    </mesh>
  )
}

/* ───────── 👣 발밑 솜사탕 구름 먼지 ───────── */
const PUFFS = []
const MAXPUFF = 60
export function addPuff(x, z, big = false) {
  PUFFS.push({ x: x + (Math.random() - 0.5) * 0.2, z: z + (Math.random() - 0.5) * 0.2, at: performance.now(), c: PASTEL[Math.floor(Math.random() * PASTEL.length)], big })
  if (PUFFS.length > MAXPUFF) PUFFS.shift()
}
function FootPuffs() {
  const ref = useRef()
  const last = useRef({ x: null, z: null })
  useFrame(() => {
    const p = live.player
    const L = last.current
    if (L.x === null) (L.x = p.x), (L.z = p.z)
    if (Math.hypot(p.x - L.x, p.z - L.z) > 0.35 && p.y < 0.1) {
      addPuff(p.x, p.z)
      L.x = p.x
      L.z = p.z
    }
    // 동료 발밑도
    for (const r of Object.values(useStore.getState().remotes || {})) {
      if (!r || r.floor !== 'candy' || !r.moving) continue
      const k = 'r' + r.id
      const o = (FootPuffs[k] ||= { x: r.x, z: r.z })
      if (Math.hypot(r.x - o.x, r.z - o.z) > 0.45) (addPuff(r.x, r.z), (o.x = r.x), (o.z = r.z))
    }
    const now = performance.now()
    ref.current?.children.forEach((m, i) => {
      const q = PUFFS[i]
      if (!q || now - q.at > 900) return void (m.visible = false)
      const k = (now - q.at) / 900
      m.visible = true
      m.position.set(q.x, 0.08 + k * 0.35, q.z)
      m.scale.setScalar((q.big ? 2 : 1) * (0.5 + k * 0.9))
      m.material.color.set(q.c)
      m.material.opacity = 0.85 * (1 - k)
    })
  })
  return (
    <group ref={ref}>
      {Array.from({ length: MAXPUFF }, (_, i) => (
        <mesh key={i} visible={false}>
          <sphereGeometry args={[0.09, 8, 6]} />
          <meshStandardMaterial color="#ffd6e8" transparent opacity={0.8} depthWrite={false} roughness={1} />
        </mesh>
      ))}
    </group>
  )
}

export default function CandyScene() {
  return (
    <group>
      <hemisphereLight args={['#ffe3f1', '#d6f0ff', 0.55]} />
      <ambientLight color="#fff0f8" intensity={0.25} />
      <Sky />
      <Ground />
      <group position={[BACK_DOOR.x, 0, BACK_DOOR.z]}>
        <CottonDoor onClick={go('backDoor')} label="🌿 옥상으로" />
      </group>
      <CandyMachine />
      <ChocoFountain />
      <Pudding />
      {TABLES.map((t, i) => (
        <MacaronSet key={i} {...t} />
      ))}
      {LOLLI_LAMPS.map(([x, z, c], i) => (
        <LolliLamp key={i} x={x} z={z} c={c} />
      ))}
      {CLOUD_TREES.map(([x, z, s], i) => (
        <CloudTree key={i} x={x} z={z} s={s} />
      ))}
      <FootPuffs />
    </group>
  )
}
