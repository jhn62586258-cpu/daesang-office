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
  grand: { water: '#8fdcd6', deep: '#4fb3b0', name: '편백 대욕탕', sub: 'Hinoki Grand Bath' },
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
        g.fillStyle = p.style === 'hinoki' || p.style === 'grand' ? '#f3dfb8' : p.style === 'yuzu' ? '#fff3bf' : '#3b2a20'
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

// 🌲 v47 편백나무(히노끼) 대욕탕: 원목 데크 바닥 · 두툼한 욕조 테두리 · 입구 턱(계단) · 바가지 · 수건
let plankTex = null
const getPlank = () =>
  (plankTex ||= tex(256, 256, (g, w, h) => {
    g.fillStyle = '#efcf9b'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 8; i++) {
      const y = (i * h) / 8
      g.fillStyle = i % 2 ? 'rgba(160,110,60,.10)' : 'rgba(255,240,210,.18)'
      g.fillRect(0, y, w, h / 8)
      g.fillStyle = 'rgba(120,80,40,.35)'
      g.fillRect(0, y, w, 2)
      g.strokeStyle = 'rgba(150,100,55,.18)'
      g.lineWidth = 1.5
      for (let k = 0; k < 3; k++) {
        g.beginPath()
        const yy = y + 6 + k * 9 + Math.random() * 3
        g.moveTo(0, yy)
        g.bezierCurveTo(w * 0.3, yy + 3, w * 0.6, yy - 3, w, yy + 1)
        g.stroke()
      }
    }
  }))
function GrandRim({ p }) {
  const deck = useMemo(() => {
    const t = getPlank().clone()
    t.needsUpdate = true
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(3, 1.6)
    return t
  }, [])
  const wall = useMemo(() => {
    const t = getPlank().clone()
    t.needsUpdate = true
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.rotation = Math.PI / 2
    t.repeat.set(1, 6)
    return t
  }, [])
  const M = 0.32 // 데크가 탕 밖으로 나온 폭
  const t = 0.2 // 욕조 벽 두께
  const H = p.h
  return (
    <group>
      {/* 원목 데크 바닥 (탕 둘레) */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[p.w + M * 2, 0.06, p.d + M * 2]} />
        <meshStandardMaterial map={deck} roughness={0.75} />
      </mesh>
      {/* 욕조 벽 + 둥근 갓 테두리 */}
      {[
        [0, -p.d / 2 + t / 2, p.w, t],
        [0, p.d / 2 - t / 2, p.w, t],
        [-p.w / 2 + t / 2, 0, t, p.d - t * 2],
        [p.w / 2 - t / 2, 0, t, p.d - t * 2],
      ].map(([x, z, w, d], i) => (
        <group key={i}>
          <mesh position={[x, H / 2 + 0.03, z]} castShadow receiveShadow>
            <boxGeometry args={[w, H, d]} />
            <meshStandardMaterial map={wall} color="#f5d9a8" roughness={0.7} />
          </mesh>
          <mesh position={[x, H + 0.05, z]} castShadow>
            <boxGeometry args={[w + (i < 2 ? 0.1 : 0.1), 0.05, d + 0.1]} />
            <meshStandardMaterial color="#f8e4bf" roughness={0.6} />
          </mesh>
        </group>
      ))}
      {/* 모서리 기둥 장식 */}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => (
        <mesh key={i} position={[a * (p.w / 2 - 0.06), H / 2 + 0.06, b * (p.d / 2 - 0.06)]}>
          <boxGeometry args={[0.16, H + 0.12, 0.16]} />
          <meshStandardMaterial color="#e2b57a" roughness={0.7} />
        </mesh>
      ))}
      {/* 탕 안 바닥 */}
      <mesh position={[0, 0.07, 0]}>
        <boxGeometry args={[p.w - t * 2, 0.04, p.d - t * 2]} />
        <meshStandardMaterial color="#d8b07a" />
      </mesh>
      {/* 탕 안쪽 걸터앉는 턱 (벤치) */}
      <mesh position={[0, H * 0.45, -p.d / 2 + t + 0.12]}>
        <boxGeometry args={[p.w - t * 2, 0.06, 0.24]} />
        <meshStandardMaterial color="#e9c48c" />
      </mesh>
      {/* 입구 턱 — 2단 나무 계단 (들어가는 쪽) */}
      {[0, 1].map((k) => (
        <mesh key={k} position={[0, 0.06 + k * 0.13 + 0.065, -p.d / 2 - M + 0.12 + k * 0.14]} castShadow receiveShadow>
          <boxGeometry args={[1.3 - k * 0.15, 0.13, 0.26]} />
          <meshStandardMaterial map={deck} color="#f3d4a2" roughness={0.75} />
        </mesh>
      ))}
      {/* 나무 바가지(오케) 탑 · 접은 수건 · 작은 대야 */}
      <group position={[p.w / 2 + 0.12, 0.06, p.d / 2 + 0.08]}>
        {[0, 1, 2].map((k) => (
          <mesh key={k} position={[0, 0.07 + k * 0.1, 0]}>
            <cylinderGeometry args={[0.13 - k * 0.005, 0.11, 0.12, 14]} />
            <meshStandardMaterial color={k % 2 ? '#e8bf84' : '#dcae6e'} roughness={0.7} />
          </mesh>
        ))}
      </group>
      <group position={[-p.w / 2 + 0.55, H + 0.1, -p.d / 2 + 0.1]}>
        {['#fff0f6', '#e7f5ff', '#fff9db'].map((c, k) => (
          <mesh key={c} position={[k * 0.3, 0, 0]}>
            <boxGeometry args={[0.24, 0.05, 0.14]} />
            <meshStandardMaterial color={c} roughness={1} />
          </mesh>
        ))}
      </group>
      {/* 귀여운 노렌(입구 천) 대신 작은 등불 2개 */}
      {[-1, 1].map((k) => (
        <group key={k} position={[k * 0.82, 0.06, -p.d / 2 - M + 0.08]}>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.035, 0.04, 0.44, 8]} />
            <meshStandardMaterial color="#b0814f" />
          </mesh>
          <mesh position={[0, 0.5, 0]}>
            <cylinderGeometry args={[0.1, 0.1, 0.16, 10]} />
            <meshStandardMaterial color="#fff4e0" emissive="#ffb35c" emissiveIntensity={0.85} />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 0.9, -p.d / 2 - 0.2]} color="#ffc07a" intensity={0.55} distance={3.2} />
    </group>
  )
}

// 🦆 노란 러버덕 — 물 위를 둥둥 · 천천히 빙글
function RubberDuck() {
  return (
    <group>
      <mesh position={[0, 0.05, 0]} scale={[1, 0.72, 1.25]} castShadow>
        <sphereGeometry args={[0.1, 16, 12]} />
        <meshStandardMaterial color="#ffd43b" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.15, 0.06]} castShadow>
        <sphereGeometry args={[0.062, 14, 12]} />
        <meshStandardMaterial color="#ffd43b" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.14, 0.125]} scale={[1.3, 0.45, 1]}>
        <sphereGeometry args={[0.03, 10, 8]} />
        <meshStandardMaterial color="#ff922b" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.08, -0.12]} rotation={[-0.7, 0, 0]}>
        <coneGeometry args={[0.035, 0.07, 8]} />
        <meshStandardMaterial color="#fcc419" roughness={0.35} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.03, 0.17, 0.112]}>
          <sphereGeometry args={[0.009, 8, 6]} />
          <meshBasicMaterial color="#212529" />
        </mesh>
      ))}
    </group>
  )
}
function RubberDucks({ p }) {
  const ref = useRef()
  const list = useMemo(
    () =>
      [0.55, 0.8, 1.0, 0.7, 0.9].map((s, i) => ({
        cx: -p.w / 2 + 0.6 + ((p.w - 1.2) * i) / 4,
        cz: 0.15 + (i % 2 ? -0.2 : 0.2),
        rx: 0.22 + i * 0.03,
        rz: 0.14,
        sp: 0.12 + i * 0.025,
        ph: i * 1.7,
        s,
      })),
    []
  )
  useFrame(({ clock }) => {
    if (!ref.current) return
    const T = clock.elapsedTime
    ref.current.children.forEach((m, i) => {
      const q = list[i]
      const a = T * q.sp + q.ph
      m.position.set(q.cx + Math.cos(a) * q.rx, p.water - 0.02 + Math.sin(T * 2.2 + q.ph) * 0.012, q.cz + Math.sin(a) * q.rz)
      m.rotation.set(Math.sin(T * 1.7 + i) * 0.08, -a + Math.PI, Math.cos(T * 1.3 + i) * 0.06)
    })
  })
  return (
    <group ref={ref}>
      {list.map((q, i) => (
        <group key={i} scale={0.8 + q.s * 0.45}>
          <RubberDuck />
        </group>
      ))}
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
      {p.style === 'rock' ? <RockRim p={p} /> : p.style === 'grand' ? <GrandRim p={p} /> : <WoodRim p={p} />}
      <Water p={p} st={st} />
      {p.style === 'yuzu' && <Yuzus p={p} />}
      {p.style === 'grand' && <RubberDucks p={p} />}
      <Steam p={p} />
      <Sign p={p} st={st} />
      {p.style !== 'grand' && <Decor p={p} />}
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
