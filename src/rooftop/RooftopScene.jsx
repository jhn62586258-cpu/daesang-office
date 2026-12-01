// 🌿 비밀 옥상 정원 3D 장면 (1층 Office.jsx와 분리)
import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from '../store'
import { W, D } from '../layout'
import { ROOF, ROOF_SPOTS, TREES, SWING, HAMMOCK } from './layout'
import { stageOf, goOffice } from './roof'

const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif'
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
  draw(c.getContext('2d'))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

/* ───────────────────── 하늘 (낮 · 노을 · 밤 + 멍때리기 모드 시간 흐름) ───────────────────── */
const SKY = {
  day: { top: '#5b9bd5', mid: '#a9d2f0', bot: '#f2f6f8', stars: 0 },
  sunset: { top: '#36457a', mid: '#e07a5f', bot: '#ffd49a', stars: 0.15 },
  night: { top: '#050a1c', mid: '#14204a', bot: '#2c3b6e', stars: 1 },
}
const ZEN_SEQ = ['sunset', 'sunset', 'night', 'night', 'night', 'sunset'] // 멍때리기: 노을 → 밤하늘 → 다시 노을
function RoofSky() {
  const timeMode = useStore((s) => s.timeMode)
  const { scene } = useThree()
  const mat = useRef()
  const stars = useRef()
  const cur = useRef({ top: new THREE.Color(SKY.day.top), mid: new THREE.Color(SKY.day.mid), bot: new THREE.Color(SKY.day.bot), stars: 0 })
  const tmp = useMemo(() => new THREE.Color(), [])
  const uniforms = useMemo(() => ({ top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() } }), [])
  const starGeo = useMemo(() => {
    const n = 900
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const th = rnd() * Math.PI * 2
      const ph = Math.acos(0.15 + rnd() * 0.85) // 지평선 위쪽만
      pos[i * 3] = Math.sin(ph) * Math.cos(th) * 110
      pos[i * 3 + 1] = Math.cos(ph) * 110
      pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * 110
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [])
  useFrame(({ clock }, dt) => {
    const st = useStore.getState()
    let key = timeMode
    if (st.zen) {
      const t = clock.elapsedTime / 12 // 12초마다 다음 하늘로
      key = ZEN_SEQ[Math.floor(t) % ZEN_SEQ.length]
    }
    const target = SKY[key] || SKY.day
    const k = 1 - Math.exp(-(st.zen ? 0.35 : 2) * dt)
    const c = cur.current
    c.top.lerp(tmp.set(target.top), k)
    c.mid.lerp(tmp.set(target.mid), k)
    c.bot.lerp(tmp.set(target.bot), k)
    c.stars += (target.stars - c.stars) * k
    uniforms.top.value.copy(c.top)
    uniforms.mid.value.copy(c.mid)
    uniforms.bot.value.copy(c.bot)
    // 옥상: 안개·배경을 지평선 하늘색으로 (아래 도시가 아련하게)
    if (scene.fog) {
      scene.fog.color.copy(c.mid).lerp(c.bot, 0.6)
      scene.fog.near = 16
      scene.fog.far = 105
    }
    if (scene.background && scene.background.isColor) scene.background.copy(c.bot)
    if (stars.current) {
      stars.current.material.opacity = c.stars
      stars.current.rotation.y += dt * 0.004
    }
  })
  return (
    <group position={[W / 2, 0, D / 2]}>
      <mesh>
        <sphereGeometry args={[120, 32, 16]} />
        <shaderMaterial
          ref={mat}
          side={THREE.BackSide}
          depthWrite={false}
          fog={false}
          uniforms={uniforms}
          vertexShader={`varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`}
          fragmentShader={`uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP;
            void main(){ float h = vP.y; vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.75, h)) : mix(bot, mid, smoothstep(-0.25, 0.12, h)); gl_FragColor = vec4(c, 1.0); }`}
        />
      </mesh>
      <points ref={stars} geometry={starGeo}>
        <pointsMaterial color="#ffffff" size={0.7} sizeAttenuation transparent opacity={0} depthWrite={false} fog={false} />
      </points>
      <Clouds />
      <ShootingStars />
    </group>
  )
}
// 흐르는 구름 (부드러운 솜사탕 스프라이트)
function cloudTexture(k) {
  return tex(512, 256, (g) => {
    let sd = 11 + k * 31
    const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 26; i++) {
      const x = 90 + r() * 330
      const y = 150 - Math.sin(((x - 90) / 330) * Math.PI) * (40 + r() * 50) + r() * 30
      const rad = 40 + r() * 55
      const grd = g.createRadialGradient(x, y, 0, x, y, rad)
      grd.addColorStop(0, 'rgba(255,255,255,0.55)')
      grd.addColorStop(0.6, 'rgba(255,255,255,0.22)')
      grd.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = grd
      g.beginPath()
      g.arc(x, y, rad, 0, Math.PI * 2)
      g.fill()
    }
  })
}
function Clouds() {
  const ref = useRef()
  const texes = useMemo(() => [0, 1, 2].map(cloudTexture), [])
  const list = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        a: (i / 14) * Math.PI * 2 + rnd() * 0.3,
        r: 70 + rnd() * 30,
        y: 14 + rnd() * 26,
        s: 22 + rnd() * 18,
        sp: 0.004 + rnd() * 0.006,
        t: i % 3,
      })),
    []
  )
  const mats = useMemo(() => texes.map((t) => new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, color: '#ffffff' })), [texes])
  useFrame(({ clock }) => {
    if (!ref.current) return
    const st = useStore.getState()
    const night = st.timeMode === 'night'
    const col = night ? '#7d86a8' : st.timeMode === 'sunset' ? '#ffd0b0' : '#ffffff'
    mats.forEach((m) => {
      m.color.set(col)
      m.opacity = night ? 0.45 : 0.95
    })
    ref.current.children.forEach((sp, i) => {
      const c = list[i]
      const a = c.a + clock.elapsedTime * c.sp * (st.zen ? 3 : 1)
      sp.position.set(Math.cos(a) * c.r, c.y, Math.sin(a) * c.r)
    })
  })
  return (
    <group ref={ref}>
      {list.map((c, i) => (
        <sprite key={i} material={mats[c.t]} scale={[c.s, c.s / 2, 1]} />
      ))}
    </group>
  )
}
// 별똥별 (밤 · 멍때리기 모드)
function ShootingStars() {
  const refs = useRef([])
  const state = useMemo(() => Array.from({ length: 3 }, () => ({ t: -1, from: new THREE.Vector3(), dir: new THREE.Vector3() })), [])
  useFrame((_, dt) => {
    const st = useStore.getState()
    const on = st.zen || st.timeMode === 'night'
    state.forEach((s, i) => {
      const m = refs.current[i]
      if (!m) return
      if (s.t < 0) {
        m.visible = false
        if (on && Math.random() < dt * (st.zen ? 0.45 : 0.12)) {
          const a = Math.random() * Math.PI * 2
          s.from.set(Math.cos(a) * 70, 40 + Math.random() * 30, Math.sin(a) * 70)
          s.dir.set(-Math.cos(a) * 0.6 + (Math.random() - 0.5), -0.35, -Math.sin(a) * 0.6 + (Math.random() - 0.5)).normalize()
          s.t = 0
        }
        return
      }
      s.t += dt
      const life = 1.1
      if (s.t > life) {
        s.t = -1
        return
      }
      m.visible = true
      const p = s.from.clone().addScaledVector(s.dir, s.t * 60)
      m.position.copy(p)
      m.lookAt(p.clone().add(s.dir))
      m.material.opacity = Math.sin((s.t / life) * Math.PI)
    })
  })
  return state.map((_, i) => (
    <mesh key={i} ref={(m) => (refs.current[i] = m)} visible={false}>
      <boxGeometry args={[0.12, 0.12, 9]} />
      <meshBasicMaterial color="#fffbe6" transparent opacity={0} fog={false} depthWrite={false} />
    </mesh>
  ))
}

/* ───────────────────── 아래로 보이는 도시 ───────────────────── */
const DROP = 14 // 옥상 높이 (도로까지)
function CityBelow() {
  const timeMode = useStore((s) => s.timeMode)
  const blocks = useMemo(() => {
    const out = []
    seed = 21
    for (let i = 0; i < 70; i++) {
      const a = rnd() * Math.PI * 2
      const r = 40 + rnd() * 50
      const x = W / 2 + Math.cos(a) * r
      const z = D / 2 + Math.sin(a) * r
      // 대부분 옥상보다 낮게 (하늘이 탁 트이도록), 멀리 몇 채만 높게
      const h = r > 72 && rnd() < 0.3 ? 15 + rnd() * 6 : 4 + rnd() * 8
      out.push({ x, z, w: 5 + rnd() * 7, d: 5 + rnd() * 7, h, c: ['#c9c2b6', '#b7bec6', '#d6cfc3', '#a9b3bd', '#c2b8a8'][i % 5] })
    }
    return out
  }, [])
  const win = useMemo(
    () =>
      tex(64, 128, (g) => {
        g.fillStyle = '#000'
        g.fillRect(0, 0, 64, 128)
        for (let y = 6; y < 128; y += 12)
          for (let x = 6; x < 64; x += 12) {
            if (Math.random() < 0.45) {
              g.fillStyle = Math.random() < 0.8 ? '#ffd27a' : '#a8d4ff'
              g.fillRect(x, y, 6, 7)
            }
          }
      }),
    []
  )
  const lit = timeMode !== 'day'
  return (
    <group>
      {/* 도로 · 지면 */}
      <mesh position={[W / 2, -DROP, D / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[260, 260]} />
        <meshStandardMaterial color={lit ? '#3b3d46' : '#a7a49c'} roughness={1} />
      </mesh>
      {/* 우리 건물 몸통 */}
      <mesh position={[W / 2, -DROP / 2 - 0.15, D / 2]}>
        <boxGeometry args={[W + 0.6, DROP - 0.3, D + 0.6]} />
        <meshStandardMaterial color="#e9e4da" roughness={0.9} />
      </mesh>
      {blocks.map((b, i) => (
        <mesh key={i} position={[b.x, -DROP + b.h / 2, b.z]}>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial color={b.c} roughness={0.9} emissive={lit ? '#ffffff' : '#000000'} emissiveMap={win} emissiveIntensity={lit ? (timeMode === 'night' ? 0.9 : 0.35) : 0} />
        </mesh>
      ))}
    </group>
  )
}

/* ───────────────────── 데크 · 난간 · 조명 ───────────────────── */
function Deck() {
  const planks = useMemo(
    () =>
      tex(1024, 512, (g) => {
        for (let y = 0; y < 512; y += 32) {
          for (let x = -((y / 32) % 3) * 120; x < 1024; x += 360) {
            const l = 32 + Math.random() * 18
            g.fillStyle = `hsl(28, 38%, ${l}%)`
            g.fillRect(x, y, 356, 30)
          }
          g.fillStyle = 'rgba(40,25,15,0.55)'
          g.fillRect(0, y + 30, 1024, 2)
        }
      }),
    []
  )
  useEffect(() => {
    planks.wrapS = planks.wrapT = THREE.RepeatWrapping
    planks.repeat.set(6, 2)
  }, [planks])
  const click = (e) => {
    e.stopPropagation()
    if (!useStore.getState().joined || useStore.getState().zen) return
    if (e.delta > 6) return
    window.dispatchEvent(new CustomEvent('floor-click', { detail: { x: e.point.x, z: e.point.z } }))
  }
  return (
    <group>
      {/* 옥상 바닥 (테두리는 콘크리트, 안쪽은 나무 데크) */}
      <mesh position={[W / 2, -0.06, D / 2]} receiveShadow>
        <boxGeometry args={[W + 0.6, 0.12, D + 0.6]} />
        <meshStandardMaterial color="#cfc9be" roughness={1} />
      </mesh>
      <mesh position={[W / 2, 0.005, D / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={click}>
        <planeGeometry args={[ROOF.x2 - ROOF.x1 + 0.4, ROOF.z2 - ROOF.z1 + 0.4]} />
        <meshStandardMaterial map={planks} roughness={0.85} />
      </mesh>
      <Railings />
      <StringLights />
    </group>
  )
}
function Railings() {
  const posts = []
  const glass = []
  const edge = [
    [0.2, 0.2, W - 0.2, 0.2],
    [W - 0.2, 0.2, W - 0.2, D - 0.2],
    [W - 0.2, D - 0.2, 0.2, D - 0.2],
    [0.2, D - 0.2, 0.2, 0.2],
  ]
  edge.forEach(([x1, z1, x2, z2], k) => {
    const len = Math.hypot(x2 - x1, z2 - z1)
    const n = Math.round(len / 1.6)
    for (let i = 0; i <= n; i++) posts.push([x1 + ((x2 - x1) * i) / n, z1 + ((z2 - z1) * i) / n])
    glass.push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, len, rot: k % 2 ? Math.PI / 2 : 0 })
  })
  return (
    <group>
      {/* 낮은 콘크리트 파라펫 */}
      {glass.map((g, i) => (
        <group key={i} position={[g.x, 0, g.z]} rotation={[0, g.rot, 0]}>
          <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
            <boxGeometry args={[g.len + 0.3, 0.36, 0.3]} />
            <meshStandardMaterial color="#d9d3c8" roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <boxGeometry args={[g.len, 0.72, 0.03]} />
            <meshStandardMaterial color="#bfe3ef" transparent opacity={0.28} roughness={0.1} metalness={0.2} />
          </mesh>
          <mesh position={[0, 1.1, 0]} castShadow>
            <boxGeometry args={[g.len + 0.1, 0.06, 0.08]} />
            <meshStandardMaterial color="#8a6a4a" roughness={0.7} />
          </mesh>
        </group>
      ))}
      {posts.map(([x, z], i) => (
        <mesh key={i} position={[x, 0.75, z]} castShadow>
          <boxGeometry args={[0.07, 0.8, 0.07]} />
          <meshStandardMaterial color="#5c5c5c" metalness={0.5} roughness={0.5} />
        </mesh>
      ))}
    </group>
  )
}
// 지그재그 전구 줄 조명 (밤에 켜짐)
function StringLights() {
  const timeMode = useStore((s) => s.timeMode)
  const zen = useStore((s) => s.zen)
  const on = timeMode !== 'day' || zen
  const bulbs = useMemo(() => {
    const out = []
    const lines = [
      [[6, 0.35], [6, D - 0.35]],
      [[11, 0.35], [11, D - 0.35]],
      [[18, 0.35], [18, D - 0.35]],
      [[23, 0.35], [23, D - 0.35]],
    ]
    lines.forEach(([[x1, z1], [x2, z2]]) => {
      for (let i = 0; i <= 14; i++) {
        const t = i / 14
        out.push([x1 + (x2 - x1) * t, 2.7 - Math.sin(t * Math.PI) * 0.55, z1 + (z2 - z1) * t])
      }
    })
    return out
  }, [])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffc45a', emissiveIntensity: 0 }), [])
  useFrame((_, dt) => {
    mat.emissiveIntensity = THREE.MathUtils.damp(mat.emissiveIntensity, on ? 2.2 : 0.05, 3, dt)
  })
  return (
    <group>
      {[6, 11, 18, 23].map((x) =>
        [0.35, D - 0.35].map((z) => (
          <mesh key={x + '-' + z} position={[x, 1.45, z]}>
            <cylinderGeometry args={[0.03, 0.03, 2.9]} />
            <meshStandardMaterial color="#4a4a4a" />
          </mesh>
        ))
      )}
      {bulbs.map((b, i) => (
        <mesh key={i} position={b} material={mat}>
          <sphereGeometry args={[0.055, 8, 8]} />
        </mesh>
      ))}
      {on && (
        <>
          <pointLight position={[9, 2.3, D / 2]} intensity={6} distance={12} decay={1.6} color="#ffcf8a" />
          <pointLight position={[20.5, 2.3, D / 2]} intensity={6} distance={12} decay={1.6} color="#ffcf8a" />
        </>
      )}
    </group>
  )
}

/* ───────────────────── 엘리베이터 탑 · 미끄럼틀 ───────────────────── */
function ElevatorHut() {
  const s = ROOF_SPOTS.elevator
  return (
    <group position={[s.x, 0, s.z]}>
      <mesh position={[0, 1.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 2.6, 2.3]} />
        <meshStandardMaterial color="#e7e1d6" roughness={0.9} />
      </mesh>
      <mesh position={[0, 2.66, 0]} castShadow>
        <boxGeometry args={[2.5, 0.12, 2.5]} />
        <meshStandardMaterial color="#9a9286" />
      </mesh>
      {/* 동쪽 문 (클릭 → 1층 버튼) */}
      <group position={[1.16, 0, 0.1]} onClick={approach('elevator')} {...ptr}>
        <mesh position={[0, 1.08, 0]}>
          <boxGeometry args={[0.04, 2.16, 1.3]} />
          <meshStandardMaterial color="#6f747a" metalness={0.6} roughness={0.35} />
        </mesh>
        {[-0.3, 0.3].map((z) => (
          <mesh key={z} position={[0.025, 1.02, z]}>
            <boxGeometry args={[0.02, 2.0, 0.58]} />
            <meshStandardMaterial color="#c7ccd2" metalness={0.75} roughness={0.25} />
          </mesh>
        ))}
        <mesh position={[0.03, 2.3, 0]}>
          <boxGeometry args={[0.02, 0.16, 0.34]} />
          <meshStandardMaterial color="#111" emissive="#ff9f1c" emissiveIntensity={0.7} />
        </mesh>
      </group>
    </group>
  )
}
function Slide() {
  const s = ROOF_SPOTS.slide
  const tube = useMemo(() => {
    // 탑 꼭대기에서 난간 너머 아래로 휘감아 내려가는 초고속 튜브 미끄럼틀
    const pts = []
    for (let i = 0; i <= 40; i++) {
      const t = i / 40
      const a = t * Math.PI * 3.2
      pts.push(new THREE.Vector3(s.x + 0.4 + t * 1.6 + Math.sin(a) * 1.1 * t, 1.75 - t * (DROP + 1.2), s.z + Math.cos(a) * 1.1 * t - t * 0.3))
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.42, 14, false)
  }, [])
  const slide = (e) => {
    e.stopPropagation()
    if (!useStore.getState().joined || useStore.getState().zen) return
    goOffice('slide')
  }
  return (
    <group>
      <group position={[s.x, 0, s.z]} onClick={slide} {...ptr}>
        {/* 탑 기둥 + 발판 */}
        {[[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].map(([x, z]) => (
          <mesh key={x + ',' + z} position={[x, 0.9, z]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 1.8]} />
            <meshStandardMaterial color="#ffd43b" />
          </mesh>
        ))}
        <mesh position={[0, 1.75, 0]} castShadow>
          <boxGeometry args={[1.45, 0.1, 1.45]} />
          <meshStandardMaterial color="#4dabf7" />
        </mesh>
        {/* 계단 */}
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[-0.95 - (4 - i) * 0.0, 0.3 + i * 0.32, 0]} castShadow>
            <boxGeometry args={[0.3, 0.06, 0.8]} />
            <meshStandardMaterial color="#ff8787" />
          </mesh>
        ))}
        <mesh position={[0, 2.3, 0]}>
          <coneGeometry args={[1.05, 0.9, 4]} />
          <meshStandardMaterial color="#ff6b6b" />
        </mesh>
        {/* 히트박스 */}
        <mesh position={[0, 1.2, 0]} visible={false}>
          <boxGeometry args={[1.8, 2.6, 1.8]} />
          <meshBasicMaterial />
        </mesh>
      </group>
      <mesh geometry={tube} onClick={slide} {...ptr} castShadow>
        <meshStandardMaterial color="#20c997" roughness={0.35} metalness={0.1} transparent opacity={0.92} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

/* ───────────────────── 🌱 공용 텃밭 (4단계 성장) ───────────────────── */
function Garden() {
  const s = ROOF_SPOTS.garden
  const count = useStore((st) => st.garden.count)
  const bumped = useStore((st) => st.garden.bumped)
  const stage = stageOf(count) // 0~3
  const grow = useRef({ v: stage })
  const [shown, setShown] = useState(stage) // 자라는 모습을 다시 그리기 위한 값
  const plant = useRef()
  const drops = useRef()
  useFrame(({ clock }, dt) => {
    grow.current.v = THREE.MathUtils.damp(grow.current.v, stage, 1.6, dt)
    if (Math.abs(grow.current.v - shown) > 0.03 || (Math.abs(grow.current.v - stage) < 0.03 && shown !== stage)) setShown(Math.abs(grow.current.v - stage) < 0.03 ? stage : grow.current.v)
    if (plant.current) plant.current.rotation.z = Math.sin(clock.elapsedTime * 1.4) * 0.03
    if (drops.current) {
      const age = (Date.now() - bumped) / 1000
      drops.current.visible = bumped && age < 2.2
      drops.current.children.forEach((m, i) => {
        m.position.set(Math.sin(i * 2.4) * 0.5, 1.6 - ((age * 1.6 + i * 0.13) % 1.4), Math.cos(i * 1.7) * 0.25)
      })
    }
  })
  const sign = useMemo(
    () =>
      tex(512, 256, (g) => {
        g.fillStyle = '#f8f1e3'
        g.fillRect(0, 0, 512, 256)
        g.strokeStyle = '#7a5a3a'
        g.lineWidth = 14
        g.strokeRect(7, 7, 498, 242)
        g.fillStyle = '#3d2b1a'
        g.textAlign = 'center'
        g.font = `900 58px ${FONT}`
        g.fillText('🌱 우리 회사', 256, 100)
        g.fillText('반려 식물', 256, 175)
      }),
    []
  )
  const st = Math.min(3, shown)
  return (
    <group position={[s.x, 0, s.z]} onClick={approach('garden')} {...ptr}>
      {/* 나무 화단 + 흙 */}
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.0, 0.6, 1.4]} />
        <meshStandardMaterial color="#9c6b43" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.61, 0]} receiveShadow>
        <boxGeometry args={[2.8, 0.04, 1.2]} />
        <meshStandardMaterial color="#5b3d28" roughness={1} />
      </mesh>
      {/* 옆 작은 채소들 */}
      {[-1.1, -0.75, 0.75, 1.1].map((x, i) => (
        <mesh key={x} position={[x, 0.72, i % 2 ? 0.3 : -0.3]}>
          <sphereGeometry args={[0.13, 10, 8]} />
          <meshStandardMaterial color={i % 2 ? '#74b816' : '#94d82d'} />
        </mesh>
      ))}
      <group ref={plant} position={[0, 0.62, 0]}>
        <Plant v={st} />
      </group>
      {/* 물방울 효과 (누군가 돌봐 줄 때) */}
      <group ref={drops} visible={false}>
        {Array.from({ length: 10 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.035, 6, 6]} />
            <meshStandardMaterial color="#74c0fc" emissive="#4dabf7" emissiveIntensity={0.6} />
          </mesh>
        ))}
      </group>
      {/* 팻말 */}
      <group position={[1.25, 0, 0.72]} rotation={[0, -0.25, 0]}>
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[0.05, 1.0, 0.05]} />
          <meshStandardMaterial color="#7a5a3a" />
        </mesh>
        <mesh position={[0, 1.05, 0.03]}>
          <planeGeometry args={[0.6, 0.3]} />
          <meshStandardMaterial map={sign} />
        </mesh>
      </group>
    </group>
  )
}
// v: 0 새싹 → 1 줄기 → 2 꽃봉오리 → 3 활짝 핀 꽃/열매 (소수점이면 자라는 중)
function Plant({ v }) {
  const h = 0.18 + Math.min(v, 3) * 0.42 // 줄기 높이
  const leaf = (y, a, s) => (
    <mesh key={y + '-' + a} position={[Math.cos(a) * 0.12 * s, y, Math.sin(a) * 0.12 * s]} rotation={[0.5, -a, 0.6]} scale={[s, s * 0.35, s * 0.6]}>
      <sphereGeometry args={[0.16, 10, 8]} />
      <meshStandardMaterial color="#51cf66" />
    </mesh>
  )
  const budS = THREE.MathUtils.clamp(v - 1.4, 0, 1)
  const bloom = THREE.MathUtils.clamp(v - 2.3, 0, 1)
  return (
    <group>
      <mesh position={[0, h / 2, 0]}>
        <cylinderGeometry args={[0.022 + v * 0.008, 0.03 + v * 0.01, h, 8]} />
        <meshStandardMaterial color="#2f9e44" />
      </mesh>
      {/* 새싹 떡잎 */}
      {leaf(Math.min(h, 0.2), 0, 0.7 + Math.min(v, 1) * 0.3)}
      {leaf(Math.min(h, 0.2), Math.PI, 0.7 + Math.min(v, 1) * 0.3)}
      {/* 줄기 잎 */}
      {v > 0.6 &&
        [0.35, 0.6, 0.85, 1.1].filter((y) => y < h - 0.1).map((y, i) => leaf(y, i * 2.2 + 0.7, 0.9 + Math.min(v - 0.6, 1) * 0.4))}
      {/* 꽃봉오리 → 활짝 핀 꽃 */}
      {budS > 0 && (
        <group position={[0, h + 0.04, 0]}>
          {bloom <= 0.02 ? (
            <mesh scale={[budS, budS * 1.4, budS]}>
              <sphereGeometry args={[0.1, 12, 10]} />
              <meshStandardMaterial color="#f783ac" />
            </mesh>
          ) : (
            <>
              {Array.from({ length: 8 }, (_, i) => {
                const a = (i / 8) * Math.PI * 2
                return (
                  <mesh key={i} position={[Math.cos(a) * 0.14 * bloom, 0, Math.sin(a) * 0.14 * bloom]} rotation={[0, -a, 0.35 + (1 - bloom) * 1.2]} scale={[0.2 + bloom * 0.8, 0.12, 0.42 + bloom * 0.5]}>
                    <sphereGeometry args={[0.16, 10, 8]} />
                    <meshStandardMaterial color="#ffd43b" />
                  </mesh>
                )
              })}
              <mesh position={[0, 0.03, 0]}>
                <sphereGeometry args={[0.09 + bloom * 0.03, 12, 10]} />
                <meshStandardMaterial color="#8b5a2b" />
              </mesh>
            </>
          )}
        </group>
      )}
      {/* 열매 (활짝 핀 단계) */}
      {bloom > 0.5 &&
        [[0.22, 0.72], [-0.2, 0.55], [0.12, 0.42]].map(([x, y], i) => (
          <mesh key={i} position={[x, Math.min(y, h - 0.15), i === 1 ? 0.1 : -0.08]} scale={bloom}>
            <sphereGeometry args={[0.06, 10, 8]} />
            <meshStandardMaterial color="#fa5252" roughness={0.4} />
          </mesh>
        ))}
    </group>
  )
}

/* ───────────────────── 나무 · 해먹 · 빈백 ───────────────────── */
function Tree({ x, z }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.5, 0.45, 0.5, 16]} />
        <meshStandardMaterial color="#a5794f" />
      </mesh>
      <mesh position={[0, 1.4, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.14, 2.3, 10]} />
        <meshStandardMaterial color="#6b4a2f" />
      </mesh>
      {[[0, 2.7, 0, 0.95], [0.45, 2.35, 0.2, 0.7], [-0.4, 2.4, -0.2, 0.72], [0.1, 3.2, 0.1, 0.65]].map(([a, b, c, r], i) => (
        <mesh key={i} position={[a, b, c]} castShadow>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color={i % 2 ? '#69a84f' : '#4f8f3a'} flatShading />
        </mesh>
      ))}
    </group>
  )
}
function Hammock() {
  const h = HAMMOCK
  const [ax, bx] = [TREES[0].x + 0.12, TREES[1].x - 0.12]
  const segs = 14
  const pts = useMemo(() => {
    const out = []
    for (let i = 0; i <= segs; i++) {
      const t = i / segs
      const x = h.x - h.len / 2 + t * h.len
      out.push([x, h.y + 0.25 - Math.sin(t * Math.PI) * 0.3])
    }
    return out
  }, [])
  return (
    <group onClick={approach('hammock')} {...ptr}>
      {/* 천 (줄무늬) */}
      {pts.slice(0, -1).map(([x, y], i) => {
        const [x2, y2] = pts[i + 1]
        const len = Math.hypot(x2 - x, y2 - y)
        return (
          <mesh key={i} position={[(x + x2) / 2, (y + y2) / 2, h.z]} rotation={[0, 0, Math.atan2(y2 - y, x2 - x)]} castShadow>
            <boxGeometry args={[len + 0.01, 0.03, 0.9 - Math.abs(i - segs / 2) * 0.02]} />
            <meshStandardMaterial color={i % 2 ? '#ff922b' : '#fff4e6'} side={THREE.DoubleSide} />
          </mesh>
        )
      })}
      {/* 줄 */}
      {[
        [ax, 1.55, pts[0][0], pts[0][1]],
        [bx, 1.55, pts[segs][0], pts[segs][1]],
      ].map(([x1, y1, x2, y2], i) => (
        <mesh key={i} position={[(x1 + x2) / 2, (y1 + y2) / 2, h.z]} rotation={[0, 0, Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2]}>
          <cylinderGeometry args={[0.015, 0.015, Math.hypot(x2 - x1, y2 - y1)]} />
          <meshStandardMaterial color="#e9dcc3" />
        </mesh>
      ))}
      <mesh position={[h.x, h.y, h.z]} visible={false}>
        <boxGeometry args={[2.6, 0.8, 1.1]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  )
}
function Beanbag({ id, color }) {
  const s = ROOF_SPOTS[id]
  return (
    <group position={[s.x, 0, s.z]} onClick={approach(id)} {...ptr}>
      <mesh position={[0, 0.26, 0]} scale={[1, 0.62, 1]} castShadow receiveShadow>
        <sphereGeometry args={[0.44, 20, 14]} />
        <meshStandardMaterial color={color} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.45, -0.22]} scale={[0.9, 0.7, 0.5]} castShadow>
        <sphereGeometry args={[0.4, 16, 12]} />
        <meshStandardMaterial color={color} roughness={0.95} />
      </mesh>
    </group>
  )
}

/* ───────────────────── 🪁 하늘 그네 ───────────────────── */
function Swing() {
  const seat = useRef()
  useFrame(({ clock }) => {
    const p = live.player
    const a = p.activity
    // 내가 타고 있으면 내 진자 각도를 따라가고, 아니면 바람에 살랑
    const th = a && a.kind === 'swing' ? a.tilt || 0 : Math.sin(clock.elapsedTime * 1.1) * 0.04
    if (seat.current) seat.current.rotation.x = -th
  })
  const sx = SWING
  return (
    <group onClick={approach('swing')} {...ptr}>
      {[-sx.half, sx.half].map((dx) => (
        <group key={dx} position={[sx.x + dx * 1.04, 0, sx.z]}>
          {[-0.28, 0.28].map((dz) => (
            <mesh key={dz} position={[0, sx.top / 2, dz * 0.5]} rotation={[dz > 0 ? -0.2 : 0.2, 0, 0]} castShadow>
              <boxGeometry args={[0.1, sx.top + 0.05, 0.1]} />
              <meshStandardMaterial color="#8a5a32" />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[sx.x, sx.top, sx.z]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, sx.half * 2 + 0.3]} />
        <meshStandardMaterial color="#6b4423" />
      </mesh>
      {/* 흔들리는 의자 + 줄 */}
      <group ref={seat} position={[sx.x, sx.top, sx.z]}>
        {[-0.28, 0.28].map((dx) => (
          <mesh key={dx} position={[dx, -sx.len / 2, 0]}>
            <cylinderGeometry args={[0.012, 0.012, sx.len]} />
            <meshStandardMaterial color="#e9dcc3" />
          </mesh>
        ))}
        <mesh position={[0, -sx.len, 0]} castShadow>
          <boxGeometry args={[0.7, 0.05, 0.32]} />
          <meshStandardMaterial color="#b07a4a" />
        </mesh>
      </group>
    </group>
  )
}

/* ───────────────────── 🎹 미니 피아노 ───────────────────── */
function Piano() {
  const s = ROOF_SPOTS.piano
  return (
    <group position={[s.x, 0, s.z]} rotation={[0, Math.PI, 0]} onClick={approach('piano')} {...ptr}>
      <mesh position={[0, 0.62, 0.05]} castShadow receiveShadow>
        <boxGeometry args={[1.35, 1.24, 0.5]} />
        <meshStandardMaterial color="#1f1f24" roughness={0.25} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.76, 0.42]} castShadow>
        <boxGeometry args={[1.32, 0.08, 0.36]} />
        <meshStandardMaterial color="#1f1f24" roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.81, 0.45]}>
        <boxGeometry args={[1.2, 0.02, 0.2]} />
        <meshStandardMaterial color="#f8f9fa" />
      </mesh>
      {/* 검은 건반: 흰 건반 사이 (미-파, 시-도 사이는 없음) */}
      {[0, 1, 3, 4, 5, 7, 8, 10, 11, 12].map((i) => (
        <mesh key={i} position={[-0.56 + i * 0.086, 0.83, 0.4]}>
          <boxGeometry args={[0.045, 0.025, 0.11]} />
          <meshStandardMaterial color="#111" />
        </mesh>
      ))}
      {/* 의자 */}
      <mesh position={[0, 0.25, 0.95]} castShadow>
        <boxGeometry args={[0.8, 0.08, 0.34]} />
        <meshStandardMaterial color="#3b2a20" />
      </mesh>
      {[[-0.34, 0.85], [0.34, 0.85], [-0.34, 1.05], [0.34, 1.05]].map(([x, z]) => (
        <mesh key={x + ',' + z} position={[x, 0.11, z]}>
          <boxGeometry args={[0.05, 0.22, 0.05]} />
          <meshStandardMaterial color="#3b2a20" />
        </mesh>
      ))}
      <mesh position={[0.45, 1.32, 0.05]}>
        <cylinderGeometry args={[0.07, 0.09, 0.14, 12]} />
        <meshStandardMaterial color="#e9ecef" />
      </mesh>
    </group>
  )
}

/* ───────────────────── 🖍️ 공용 낙서 칠판 ───────────────────── */
function Chalkboard() {
  const s = ROOF_SPOTS.board
  const board = useStore((st) => st.roofBoard)
  const fallback = useMemo(
    () =>
      tex(960, 480, (g) => {
        g.fillStyle = '#2f4f3e'
        g.fillRect(0, 0, 960, 480)
        g.fillStyle = 'rgba(255,255,255,0.85)'
        g.textAlign = 'center'
        g.font = `700 64px ${FONT}`
        g.fillText('자유롭게 낙서해요 ✏️', 480, 230)
        g.font = `500 34px ${FONT}`
        g.fillStyle = 'rgba(255,255,255,0.55)'
        g.fillText('칠판을 클릭하면 그릴 수 있어요', 480, 300)
      }),
    []
  )
  const [map] = useStateTex(board, fallback)
  return (
    <group position={[s.x, 0, s.z]} onClick={approach('board')} {...ptr}>
      {[-1.45, 1.45].map((x) => (
        <mesh key={x} position={[x, 0.9, 0]} castShadow>
          <boxGeometry args={[0.08, 1.8, 0.08]} />
          <meshStandardMaterial color="#7a5a3a" />
        </mesh>
      ))}
      <mesh position={[0, 1.25, 0]} castShadow>
        <boxGeometry args={[3.0, 1.6, 0.08]} />
        <meshStandardMaterial color="#8a6a4a" />
      </mesh>
      <mesh position={[0, 1.25, 0.045]}>
        <planeGeometry args={[2.8, 1.4]} />
        <meshStandardMaterial map={map} roughness={0.95} emissive="#ffffff" emissiveMap={map} emissiveIntensity={0.18} />
      </mesh>
      <mesh position={[0, 0.48, 0.09]}>
        <boxGeometry args={[2.8, 0.04, 0.12]} />
        <meshStandardMaterial color="#8a6a4a" />
      </mesh>
      {['#fff', '#ffd43b', '#f783ac', '#74c0fc'].map((c, i) => (
        <mesh key={c} position={[-0.9 + i * 0.12, 0.52, 0.1]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.015, 0.015, 0.09]} />
          <meshStandardMaterial color={c} />
        </mesh>
      ))}
    </group>
  )
}
// 칠판 그림(dataURL) → 텍스처
function useStateTex(board, fallback) {
  const ref = useRef({ map: fallback, src: null })
  const [, force] = useReducerTick()
  useEffect(() => {
    if (!board || !board.img) {
      ref.current = { map: fallback, src: null }
      force()
      return
    }
    if (board.img === ref.current.src) return
    const img = new Image()
    img.onload = () => {
      const t = new THREE.Texture(img)
      t.colorSpace = THREE.SRGBColorSpace
      t.needsUpdate = true
      const old = ref.current.map
      ref.current = { map: t, src: board.img }
      if (old && old !== fallback) old.dispose()
      force()
    }
    img.src = board.img
  }, [board && board.img])
  return [ref.current.map]
}
const useReducerTick = () => useReducer((n) => n + 1, 0)

/* ───────────────────── 🎈 풍선 다발 ───────────────────── */
const BALLOON_COLORS = ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c', '#f783ac', '#b197fc']
export function Balloons({ small }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!ref.current) return
    ref.current.children.forEach((b, i) => {
      b.position.y = b.userData.y + Math.sin(clock.elapsedTime * 1.6 + i) * 0.05
    })
  })
  const k = small ? 0.8 : 1
  return (
    <group position={[0.28, 0, 0]} scale={k}>
      <group ref={ref}>
        {BALLOON_COLORS.map((c, i) => {
          const a = (i / BALLOON_COLORS.length) * Math.PI * 2
          const x = Math.cos(a) * 0.28
          const z = Math.sin(a) * 0.28
          const y = 2.35 + (i % 2) * 0.25
          return (
            <group key={c} userData={{ y }} position={[x, y, z]}>
              <mesh scale={[1, 1.18, 1]} castShadow>
                <sphereGeometry args={[0.22, 16, 12]} />
                <meshStandardMaterial color={c} roughness={0.3} />
              </mesh>
            </group>
          )
        })}
      </group>
      {BALLOON_COLORS.map((c, i) => {
        const a = (i / BALLOON_COLORS.length) * Math.PI * 2
        const top = new THREE.Vector3(Math.cos(a) * 0.28, 2.1 + (i % 2) * 0.25, Math.sin(a) * 0.28)
        const bot = new THREE.Vector3(0, 0.95, 0.05)
        const mid = top.clone().add(bot).multiplyScalar(0.5)
        const len = top.distanceTo(bot)
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(bot).normalize())
        return (
          <mesh key={c} position={mid} quaternion={q}>
            <cylinderGeometry args={[0.006, 0.006, len]} />
            <meshStandardMaterial color="#f1f3f5" />
          </mesh>
        )
      })}
    </group>
  )
}
function BalloonPost() {
  const s = ROOF_SPOTS.balloon
  const flying = useStore((st) => st.roofAct === 'balloon')
  return (
    <group position={[s.x, 0, s.z]} onClick={approach('balloon')} {...ptr}>
      <mesh position={[0, 0.5, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 1.0, 10]} />
        <meshStandardMaterial color="#868e96" />
      </mesh>
      {!flying && <Balloons />}
      <mesh position={[0, 1.6, 0]} visible={false}>
        <boxGeometry args={[1.0, 3.2, 1.0]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  )
}

/* ───────────────────── 꾸밈: 화분 · 벤치 ───────────────────── */
function Decor() {
  return (
    <group>
      {[[1.6, 2.0, 1.2], [1.6, 5.0, 1.0]].map(([x, z, s], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.3, 0]} castShadow>
            <cylinderGeometry args={[0.5 * s, 0.4 * s, 0.6, 16]} />
            <meshStandardMaterial color="#c97b4a" />
          </mesh>
          <mesh position={[0, 0.95, 0]} castShadow>
            <icosahedronGeometry args={[0.55 * s, 1]} />
            <meshStandardMaterial color="#5c9e46" flatShading />
          </mesh>
        </group>
      ))}
      {/* 벤치 */}
      <group position={[19.0, 0, 8.4]}>
        <mesh position={[0, 0.42, 0]} castShadow>
          <boxGeometry args={[2.0, 0.08, 0.5]} />
          <meshStandardMaterial color="#b07a4a" />
        </mesh>
        <mesh position={[0, 0.72, 0.22]} castShadow>
          <boxGeometry args={[2.0, 0.45, 0.06]} />
          <meshStandardMaterial color="#b07a4a" />
        </mesh>
        {[-0.85, 0.85].map((x) => (
          <mesh key={x} position={[x, 0.2, 0]}>
            <boxGeometry args={[0.08, 0.4, 0.45]} />
            <meshStandardMaterial color="#555" />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/* ───────────────────── 🌙 멍때리기 카메라 ───────────────────── */
function ZenCamera() {
  const { camera } = useThree()
  const zen = useStore((s) => s.zen)
  const look = useRef(new THREE.Vector3())
  useFrame(({ clock }, dt) => {
    if (!zen) return
    const t = clock.elapsedTime
    // 해먹에 누운 눈높이에서 남서쪽 하늘을 천천히 둘러봄
    const pos = new THREE.Vector3(HAMMOCK.x + 0.2, 1.25, HAMMOCK.z - 0.2)
    camera.position.lerp(pos, 1 - Math.exp(-1.5 * dt))
    const a = -2.2 + Math.sin(t * 0.05) * 0.5
    const target = new THREE.Vector3(pos.x + Math.cos(a) * 30, pos.y + 14 + Math.sin(t * 0.07) * 3, pos.z + Math.sin(a) * 30)
    look.current.lerp(target, 1 - Math.exp(-0.8 * dt))
    camera.lookAt(look.current)
  })
  useEffect(() => {
    if (zen) look.current.set(HAMMOCK.x - 20, 10, HAMMOCK.z - 20)
  }, [zen])
  return null
}

/* ───────────────────── 장면 ───────────────────── */
export default function RooftopScene() {
  return (
    <group>
      <RoofSky />
      <CityBelow />
      <Deck />
      <ElevatorHut />
      <Slide />
      <Garden />
      {TREES.map((t, i) => (
        <Tree key={i} x={t.x} z={t.z} />
      ))}
      <Hammock />
      <Beanbag id="beanbagA" color="#ffa8a8" />
      <Beanbag id="beanbagB" color="#91a7ff" />
      <Swing />
      <Piano />
      <Chalkboard />
      <BalloonPost />
      <Decor />
      <ZenCamera />
    </group>
  )
}
