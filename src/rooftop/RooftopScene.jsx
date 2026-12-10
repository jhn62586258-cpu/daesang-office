// 🌿 비밀 옥상 정원 3D 장면 — '어른들의 루프탑 놀이터' (1층 Office.jsx와 분리)
//
//   밝은 오크 우드 데크 + 중앙 초록 잔디 · 디딤돌 · 스트링 라이트 · 난간 꽃화분
//   힐링: 공용 반려 텃밭 · 해먹 · 평상 · 빈백 · 족욕탕 · BBQ 파티 존
//   놀이: 하늘 그네 · 피아노 · 낙서 칠판 · 풍선 · 미끄럼틀 · 슬롯머신 · 다트 · 당구대 · 제도 테이블 · 종이비행기
import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from '../store'
import { W, D } from '../layout'
import { ROOF, ROOF_SPOTS, TREES, SWING, HAMMOCK, GRASS, SPA_DECK, BBQ_DECK, PYEONG, FOOTBATH, PICNIC } from './layout'
import { stageOf, goOffice, PLANE_COLORS } from './roof'
import { drawDartboard } from './draw'
import { SkyIsland, BuildCamera } from './SkyBuild'
import { SkyTrack, KartStation, KartDriver } from './Kart'

const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif'
const ptr = {
  onPointerOver: (e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer')),
  onPointerOut: () => (document.body.style.cursor = ''),
}
const canUse = () => useStore.getState().joined && !useStore.getState().zen
const approach = (id) => (e) => {
  e.stopPropagation()
  if (!canUse()) return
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
// 자주 쓰는 재질
const M = {}
const mat = (color, o = {}) => {
  const k = color + JSON.stringify(o)
  return (M[k] ||= new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o }))
}
// 부드러운 원형 스프라이트 (김 · 연기)
let puffTex = null
const getPuff = () =>
  (puffTex ||= tex(128, 128, (g) => {
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 62)
    grd.addColorStop(0, 'rgba(255,255,255,0.9)')
    grd.addColorStop(0.5, 'rgba(255,255,255,0.35)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 128, 128)
  }))

/* ───────────────────── 하늘 (낮 · 노을 · 밤 + 멍때리기 모드 시간 흐름) ───────────────────── */
const SKY = {
  day: { top: '#4f9de0', mid: '#a8d8f5', bot: '#eaf6fc', stars: 0 },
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
      scene.fog.color.copy(c.mid).lerp(c.bot, 0.7)
      scene.fog.near = 30
      scene.fog.far = 140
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

/* ───────────────────── 아래로 보이는 도시 (밝은 파스텔 건물 + 가로수) ───────────────────── */
const DROP = 14 // 옥상 높이 (도로까지)
function CityBelow() {
  const timeMode = useStore((s) => s.timeMode)
  const { blocks, trees } = useMemo(() => {
    const out = []
    seed = 21
    for (let i = 0; i < 70; i++) {
      const a = rnd() * Math.PI * 2
      const r = 34 + rnd() * 56
      const x = W / 2 + Math.cos(a) * r
      const z = D / 2 + Math.sin(a) * r
      const h = r > 70 && rnd() < 0.3 ? 15 + rnd() * 6 : 4 + rnd() * 8
      out.push({ x, z, w: 5 + rnd() * 7, d: 5 + rnd() * 7, h, c: ['#efe7dc', '#dfe7ef', '#f4ead9', '#d6e2ea', '#ecdcc8', '#e3eadf'][i % 6] })
    }
    const tr = []
    for (let i = 0; i < 60; i++) {
      const a = rnd() * Math.PI * 2
      const r = 21 + rnd() * 14
      tr.push({ x: W / 2 + Math.cos(a) * r * 1.15, z: D / 2 + Math.sin(a) * r * 0.85, s: 1.2 + rnd() * 1.1, c: rnd() < 0.5 ? '#7cb55a' : '#5f9e45' })
    }
    return { blocks: out, trees: tr }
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
      <mesh position={[W / 2, -DROP, D / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[260, 260]} />
        <meshStandardMaterial color={lit ? '#3b3d46' : '#c9cfbf'} roughness={1} />
      </mesh>
      {/* 우리 건물 몸통 + 창문 띠 */}
      <mesh position={[W / 2, -DROP / 2 - 0.15, D / 2]}>
        <boxGeometry args={[W + 0.6, DROP - 0.3, D + 0.6]} />
        <meshStandardMaterial color="#f4f1ec" roughness={0.9} />
      </mesh>
      {[-1.6, -4.6, -7.6, -10.6].map((y) => (
        <group key={y}>
          <mesh position={[W / 2, y, D + 0.31]}>
            <planeGeometry args={[W - 1, 1.5]} />
            <meshStandardMaterial color="#8fb3c9" roughness={0.2} metalness={0.3} emissive={lit ? '#ffd27a' : '#000'} emissiveIntensity={lit ? 0.25 : 0} />
          </mesh>
          <mesh position={[W / 2, y, -0.31]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[W - 1, 1.5]} />
            <meshStandardMaterial color="#8fb3c9" roughness={0.2} metalness={0.3} />
          </mesh>
        </group>
      ))}
      {blocks.map((b, i) => (
        <mesh key={i} position={[b.x, -DROP + b.h / 2, b.z]}>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial color={b.c} roughness={0.9} emissive={lit ? '#ffffff' : '#000000'} emissiveMap={win} emissiveIntensity={lit ? (timeMode === 'night' ? 0.9 : 0.35) : 0} />
        </mesh>
      ))}
      {trees.map((t, i) => (
        <mesh key={'t' + i} position={[t.x, -DROP + t.s * 1.2, t.z]} scale={[t.s, t.s * 1.15, t.s]}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color={t.c} flatShading roughness={1} />
        </mesh>
      ))}
    </group>
  )
}

/* ───────────────────── 바닥: 오크 데크 · 잔디 · 디딤돌 ───────────────────── */
function plankTex(h, s, l) {
  return tex(1024, 512, (g) => {
    for (let y = 0; y < 512; y += 32) {
      for (let x = -((y / 32) % 3) * 120; x < 1024; x += 360) {
        g.fillStyle = `hsl(${h + Math.random() * 4}, ${s}%, ${l + Math.random() * 7}%)`
        g.fillRect(x, y, 356, 30)
        // 나뭇결
        g.strokeStyle = `hsla(${h - 4}, ${s}%, ${l - 14}%, 0.25)`
        g.lineWidth = 1
        for (let k = 0; k < 3; k++) {
          g.beginPath()
          const yy = y + 5 + Math.random() * 20
          g.moveTo(x + 4, yy)
          g.bezierCurveTo(x + 120, yy + (Math.random() - 0.5) * 6, x + 240, yy + (Math.random() - 0.5) * 6, x + 352, yy)
          g.stroke()
        }
      }
      g.fillStyle = `hsla(${h - 6}, 40%, ${l - 30}%, 0.55)`
      g.fillRect(0, y + 30, 1024, 2)
    }
  })
}
function grassTex() {
  return tex(512, 512, (g) => {
    g.fillStyle = '#7cc35a'
    g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 5000; i++) {
      const x = Math.random() * 512
      const y = Math.random() * 512
      g.strokeStyle = `hsla(${92 + Math.random() * 18}, ${45 + Math.random() * 20}%, ${36 + Math.random() * 26}%, 0.7)`
      g.lineWidth = 1.2
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + (Math.random() - 0.5) * 3, y - 3 - Math.random() * 5)
      g.stroke()
    }
  })
}
const floorClick = (e) => {
  e.stopPropagation()
  if (!canUse()) return
  if (e.delta > 6) return
  window.dispatchEvent(new CustomEvent('floor-click', { detail: { x: e.point.x, z: e.point.z } }))
}
function Area({ r, y, map, color, rough = 0.85, edge }) {
  const w = r.x2 - r.x1
  const d = r.z2 - r.z1
  return (
    <group>
      <mesh position={[(r.x1 + r.x2) / 2, y, (r.z1 + r.z2) / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={floorClick}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial map={map} color={color || '#ffffff'} roughness={rough} />
      </mesh>
      {edge && (
        <mesh position={[(r.x1 + r.x2) / 2, (y - 0.004) / 2, (r.z1 + r.z2) / 2]} receiveShadow>
          <boxGeometry args={[w + 0.02, y - 0.004, d + 0.02]} />
          <meshStandardMaterial color={edge} roughness={0.9} />
        </mesh>
      )}
    </group>
  )
}
function Ground() {
  const maps = useMemo(() => {
    const oak = plankTex(32, 52, 60)
    oak.wrapS = oak.wrapT = THREE.RepeatWrapping
    oak.repeat.set(7, 2.2)
    const spa = plankTex(28, 48, 56)
    spa.wrapS = spa.wrapT = THREE.RepeatWrapping
    spa.repeat.set(1.6, 1.1)
    const bbq = plankTex(30, 46, 54)
    bbq.wrapS = bbq.wrapT = THREE.RepeatWrapping
    bbq.repeat.set(2.2, 1.1)
    const grass = grassTex()
    grass.wrapS = grass.wrapT = THREE.RepeatWrapping
    grass.repeat.set(6, 2.2)
    return { oak, spa, bbq, grass }
  }, [])
  const deck = { x1: ROOF.x1 - 0.2, x2: ROOF.x2 + 0.2, z1: ROOF.z1 - 0.2, z2: ROOF.z2 + 0.2 }
  return (
    <group>
      {/* 옥상 콘크리트 슬래브 */}
      <mesh position={[W / 2, -0.06, D / 2]} receiveShadow>
        <boxGeometry args={[W + 0.6, 0.12, D + 0.6]} />
        <meshStandardMaterial color="#e6e1d8" roughness={1} />
      </mesh>
      <Area r={deck} y={0.005} map={maps.oak} />
      {/* 🌿 잔디밭 (살짝 도톰한 화단 테두리) */}
      <Area r={GRASS} y={0.035} map={maps.grass} rough={1} edge="#a97c50" />
      <Area r={SPA_DECK} y={0.045} map={maps.spa} edge="#b9875a" />
      <Area r={BBQ_DECK} y={0.04} map={maps.bbq} edge="#b9875a" />
      <StepStones />
      <Lanterns />
    </group>
  )
}
function StepStones() {
  const stones = useMemo(() => {
    seed = 5
    const out = []
    // 잔디 왼쪽 아래에서 텃밭 앞까지 S자로 이어지는 디딤돌 + 해먹 앞 갈래길
    const pts = []
    for (let i = 0; i <= 9; i++) {
      const t = i / 9
      pts.push([7.75 + Math.sin(t * Math.PI * 1.3) * 0.9 + t * 1.2, 8.55 - t * 3.9])
    }
    for (let i = 1; i <= 6; i++) pts.push([9.4 + i * 0.85, 4.75 + Math.sin(i * 0.9) * 0.1])
    for (let i = 1; i <= 4; i++) pts.push([13.6 + i * 0.75, 6.55 + Math.sin(i) * 0.12])
    pts.forEach(([x, z]) => out.push({ x, z, r: 0.22 + rnd() * 0.07, a: rnd() * 3 }))
    return out
  }, [])
  return (
    <group>
      {stones.map((s, i) => (
        <mesh key={i} position={[s.x, 0.05, s.z]} rotation={[0, s.a, 0]} scale={[1, 1, 0.72]} receiveShadow>
          <cylinderGeometry args={[s.r, s.r * 1.05, 0.04, 9]} />
          <meshStandardMaterial color="#c9c6c0" roughness={0.95} />
        </mesh>
      ))}
    </group>
  )
}
// 잔디 가장자리 · 디딤돌 옆 작은 정원등
const LANTERNS = [
  [7.3, 7.2], [7.3, 5.0], [9.6, 6.2], [12.6, 6.4], [14.6, 6.4], [18.7, 5.0], [18.7, 7.0], [10.0, 8.5], [6.2, 6.3], [20.4, 5.6], [24.8, 5.5],
]
function Lanterns() {
  const timeMode = useStore((s) => s.timeMode)
  const zen = useStore((s) => s.zen)
  const glow = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffb84d', emissiveIntensity: 0.6 }), [])
  const on = timeMode !== 'day' || zen
  useFrame((_, dt) => {
    glow.emissiveIntensity = THREE.MathUtils.damp(glow.emissiveIntensity, on ? 2.4 : 0.7, 3, dt)
  })
  return (
    <group>
      {LANTERNS.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.17, 0]}>
            <cylinderGeometry args={[0.03, 0.04, 0.34, 6]} />
            <meshStandardMaterial color="#3d3a36" />
          </mesh>
          <mesh position={[0, 0.38, 0]} material={glow}>
            <boxGeometry args={[0.13, 0.15, 0.13]} />
          </mesh>
          <mesh position={[0, 0.48, 0]}>
            <coneGeometry args={[0.11, 0.07, 4]} />
            <meshStandardMaterial color="#3d3a36" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/* ───────────────────── 난간 · 꽃화분 · 스트링 라이트 ───────────────────── */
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
      {glass.map((g, i) => (
        <group key={i} position={[g.x, 0, g.z]} rotation={[0, g.rot, 0]}>
          <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
            <boxGeometry args={[g.len + 0.3, 0.24, 0.3]} />
            <meshStandardMaterial color="#f1ede6" roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.66, 0]}>
            <boxGeometry args={[g.len, 0.82, 0.03]} />
            <meshStandardMaterial color="#cdeefa" transparent opacity={0.3} roughness={0.05} metalness={0.2} />
          </mesh>
          <mesh position={[0, 1.1, 0]} castShadow>
            <boxGeometry args={[g.len + 0.1, 0.05, 0.07]} />
            <meshStandardMaterial color="#4a4f55" metalness={0.5} roughness={0.4} />
          </mesh>
        </group>
      ))}
      {posts.map(([x, z], i) => (
        <mesh key={i} position={[x, 0.65, z]} castShadow>
          <boxGeometry args={[0.06, 0.9, 0.06]} />
          <meshStandardMaterial color="#4a4f55" metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
      <Planters />
    </group>
  )
}
// 난간 안쪽 꽃 상자 + 바깥으로 늘어진 담쟁이
function Planters() {
  const list = useMemo(() => {
    seed = 31
    const out = []
    ;[2.4, 8.2, 13.6, 21.4, 27.0].forEach((x, i) => out.push({ x, z: D - 0.42, rot: 0, c: i % 2 ? '#fff3bf' : '#ffffff' }))
    ;[6.3, 9.0].forEach((x) => out.push({ x, z: 0.42, rot: 0, c: '#ffc9de' }))
    return out
  }, [])
  return (
    <group>
      {list.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]} rotation={[0, p.rot, 0]}>
          <mesh position={[0, 0.2, 0]} castShadow>
            <boxGeometry args={[1.1, 0.34, 0.32]} />
            <meshStandardMaterial color="#a0714a" />
          </mesh>
          {Array.from({ length: 7 }, (_, k) => (
            <mesh key={k} position={[-0.45 + k * 0.15, 0.45 + (k % 2) * 0.05, (k % 3) * 0.05 - 0.05]}>
              <icosahedronGeometry args={[0.11, 0]} />
              <meshStandardMaterial color={k % 2 ? p.c : '#6bab4c'} flatShading />
            </mesh>
          ))}
          {/* 바깥으로 늘어진 덩굴 */}
          {[-0.35, 0.05, 0.38].map((dx, k) => (
            <mesh key={'v' + k} position={[dx, -0.25 - k * 0.1, p.z > D / 2 ? 0.48 : -0.48]}>
              <boxGeometry args={[0.12, 0.8 + k * 0.2, 0.04]} />
              <meshStandardMaterial color="#5f9e45" />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}
// 난간 둘레 + BBQ 존 위로 늘어진 전구 줄 (낮에도 은은하게, 밤엔 환하게)
function StringLights() {
  const timeMode = useStore((s) => s.timeMode)
  const zen = useStore((s) => s.zen)
  const on = timeMode !== 'day' || zen
  const inst = useRef()
  const { bulbs, poles } = useMemo(() => {
    const out = []
    const poles = []
    const line = (a, b, sag, n) => {
      for (let i = 0; i <= n; i++) {
        const t = i / n
        out.push([a[0] + (b[0] - a[0]) * t, a[1] - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t])
      }
    }
    const H = 2.35
    const xs = [0.35, 4.9, 9.4, 13.9, 18.4, 22.9, W - 0.35]
    ;[0.35, D - 0.35].forEach((z) => {
      xs.forEach((x) => poles.push([x, z]))
      for (let i = 0; i < xs.length - 1; i++) line([xs[i], H, z], [xs[i + 1], H, z], 0.3, 12)
    })
    line([0.35, H, 0.35], [0.35, H, D - 0.35], 0.35, 18)
    line([W - 0.35, H, 0.35], [W - 0.35, H, D - 0.35], 0.35, 18)
    // BBQ 존 · 족욕 존 위 지그재그
    poles.push([20.3, 5.25])
    line([20.3, H, 5.25], [W - 0.35, H, D - 0.35], 0.45, 16)
    line([20.3, H, 5.25], [W - 0.35, H, 0.35 + 4.9], 0.35, 14)
    line([0.35, H, 5.6], [6.3, H, D - 0.35], 0.4, 12)
    poles.push([0.35, 5.6])
    return { bulbs: out, poles }
  }, [])
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffc45a', emissiveIntensity: 0.8 }), [])
  useEffect(() => {
    const m = new THREE.Matrix4()
    bulbs.forEach((b, i) => inst.current.setMatrixAt(i, m.makeTranslation(b[0], b[1] - 0.06, b[2])))
    inst.current.instanceMatrix.needsUpdate = true
  }, [bulbs])
  useFrame((_, dt) => {
    material.emissiveIntensity = THREE.MathUtils.damp(material.emissiveIntensity, on ? 2.6 : 0.85, 3, dt)
  })
  return (
    <group>
      {poles.map(([x, z], i) => (
        <mesh key={i} position={[x, 1.2, z]}>
          <cylinderGeometry args={[0.03, 0.035, 2.4, 6]} />
          <meshStandardMaterial color="#3d3a36" />
        </mesh>
      ))}
      <instancedMesh ref={inst} args={[null, null, bulbs.length]} material={material}>
        <sphereGeometry args={[0.05, 8, 6]} />
      </instancedMesh>
      {on && (
        <>
          <pointLight position={[6, 2.1, D / 2]} intensity={5} distance={11} decay={1.6} color="#ffcf8a" />
          <pointLight position={[14, 2.1, D / 2]} intensity={5} distance={11} decay={1.6} color="#ffcf8a" />
          <pointLight position={[23.5, 2.1, 6.5]} intensity={6} distance={10} decay={1.6} color="#ffcf8a" />
        </>
      )}
    </group>
  )
}
// 옥상 전용 보조광: 낮에는 하늘빛·잔디빛으로 화사하게
function RoofFill() {
  const timeMode = useStore((s) => s.timeMode)
  const ref = useRef()
  useFrame((_, dt) => {
    if (ref.current) ref.current.intensity = THREE.MathUtils.damp(ref.current.intensity, timeMode === 'day' ? 0.75 : timeMode === 'sunset' ? 0.35 : 0.18, 2, dt)
  })
  return <hemisphereLight ref={ref} args={['#d6ecff', '#a6d98a', 0.6]} />
}

/* ───────────────────── 🛗 엘리베이터 탑 ───────────────────── */
function ElevatorHut() {
  const s = ROOF_SPOTS.elevator
  const sign = useMemo(
    () =>
      tex(256, 128, (g) => {
        g.fillStyle = '#2b2f36'
        g.fillRect(0, 0, 256, 128)
        g.fillStyle = '#ffd43b'
        g.font = `900 80px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('R ▼', 128, 68)
      }),
    []
  )
  return (
    <group position={[s.x, 0, s.z]}>
      <mesh position={[0, 1.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 2.6, 2.0]} />
        <meshStandardMaterial color="#fbf8f3" roughness={0.9} />
      </mesh>
      {/* 나무 루버 마감 */}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[-0.81, 0.3 + i * 0.26, 0]}>
          <boxGeometry args={[0.04, 0.16, 2.0]} />
          <meshStandardMaterial color="#c89263" />
        </mesh>
      ))}
      <mesh position={[0, 2.66, 0]} castShadow>
        <boxGeometry args={[1.8, 0.12, 2.2]} />
        <meshStandardMaterial color="#d8d2c8" />
      </mesh>
      {/* 지붕 위 작은 화분 */}
      {[-0.4, 0.45].map((z) => (
        <mesh key={z} position={[0.2, 2.95, z]} castShadow>
          <icosahedronGeometry args={[0.28, 1]} />
          <meshStandardMaterial color="#6bab4c" flatShading />
        </mesh>
      ))}
      {/* 동쪽 문 (클릭 → 1층 버튼) */}
      <group position={[0.81, 0, 0]} onClick={approach('elevator')} {...ptr}>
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
        <mesh position={[0.03, 2.35, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.5, 0.25]} />
          <meshStandardMaterial map={sign} emissive="#ffffff" emissiveMap={sign} emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0.03, 1.1, 0.8]}>
          <boxGeometry args={[0.02, 0.22, 0.12]} />
          <meshStandardMaterial color="#c7ccd2" metalness={0.7} />
        </mesh>
      </group>
    </group>
  )
}

/* ───────────────────── 🛝 놀이터 미끄럼틀 (→ 1층 내 자리로 슈웅) ───────────────────── */
function Slide() {
  const s = ROOF_SPOTS.slide
  const tube = useMemo(() => {
    // 노란 미끄럼판 → 동쪽 난간 너머 → 건물 바깥을 휘감아 내려가는 초록 튜브
    const pts = []
    const cx = W + 1.4
    for (let i = 0; i <= 50; i++) {
      const t = i / 50
      if (t < 0.18) {
        const k = t / 0.18
        pts.push(new THREE.Vector3(s.x + 1.55 + k * (cx - s.x - 1.55 - 0.9), 1.15 - k * 0.35, s.z))
      } else {
        const k = (t - 0.18) / 0.82
        const a = Math.PI + k * Math.PI * 5
        pts.push(new THREE.Vector3(cx + Math.cos(a) * 0.9, 0.8 - k * (DROP + 0.6), s.z + Math.sin(a) * 0.9))
      }
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, 0.4, 14, false)
  }, [])
  const slide = (e) => {
    e.stopPropagation()
    if (!canUse()) return
    goOffice('slide')
  }
  return (
    <group>
      <group position={[s.x, 0, s.z]} onClick={slide} {...ptr}>
        {[[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].map(([x, z]) => (
          <mesh key={x + ',' + z} position={[x, 1.15, z]} castShadow>
            <cylinderGeometry args={[0.07, 0.07, 2.3]} />
            <meshStandardMaterial color="#4dabf7" />
          </mesh>
        ))}
        <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.45, 0.1, 1.45]} />
          <meshStandardMaterial color="#ffd43b" />
        </mesh>
        {/* 난간 + 빨간 지붕 */}
        {[-0.7, 0.7].map((z) => (
          <mesh key={z} position={[0, 1.42, z]}>
            <boxGeometry args={[1.4, 0.5, 0.05]} />
            <meshStandardMaterial color="#74c0fc" />
          </mesh>
        ))}
        <mesh position={[0, 2.62, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[1.15, 0.75, 4]} />
          <meshStandardMaterial color="#fa5252" />
        </mesh>
        {/* 서쪽 계단 */}
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[-0.95 - (3 - i) * 0.18, 0.22 + i * 0.28, 0]} castShadow>
            <boxGeometry args={[0.24, 0.06, 0.8]} />
            <meshStandardMaterial color="#ff8787" />
          </mesh>
        ))}
        {[-0.42, 0.42].map((z) => (
          <mesh key={'r' + z} position={[-1.25, 0.75, z]} rotation={[0, 0, -0.82]}>
            <boxGeometry args={[0.05, 1.5, 0.05]} />
            <meshStandardMaterial color="#e03131" />
          </mesh>
        ))}
        {/* 노란 미끄럼판 */}
        <mesh position={[1.1, 0.95, 0]} rotation={[0, 0, -0.2]} castShadow>
          <boxGeometry args={[0.9, 0.06, 0.7]} />
          <meshStandardMaterial color="#fcc419" />
        </mesh>
        <mesh position={[0, 1.2, 0]} visible={false}>
          <boxGeometry args={[2.6, 2.8, 1.8]} />
          <meshBasicMaterial />
        </mesh>
      </group>
      <mesh geometry={tube} onClick={slide} {...ptr} castShadow>
        <meshStandardMaterial color="#38d9a9" roughness={0.35} metalness={0.1} transparent opacity={0.94} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

/* ───────────────────── 🌱 공용 반려 텃밭 (4단계 성장) ───────────────────── */
function Garden() {
  const s = ROOF_SPOTS.garden
  const count = useStore((st) => st.garden.count)
  const bumped = useStore((st) => st.garden.bumped)
  const stage = stageOf(count) // 0~3
  const grow = useRef({ v: stage })
  const [shown, setShown] = useState(stage)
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
  // 화단 가장자리 장식: 수국 · 상추 · 방울토마토 · 꽃
  const crops = useMemo(() => {
    seed = 77
    const out = []
    for (let i = 0; i < 26; i++) {
      const left = i < 13
      const x = (left ? -1.55 : 0.45) + rnd() * 1.1
      const z = -0.5 + rnd() * 1.0
      const k = Math.floor(rnd() * 5)
      out.push({ x, z, k })
    }
    return out
  }, [])
  const st = Math.min(3, shown)
  return (
    <group position={[s.x, 0, s.z]} onClick={approach('garden')} {...ptr}>
      <mesh position={[0, 0.27, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.4, 0.54, 1.4]} />
        <meshStandardMaterial color="#c08a58" roughness={0.9} />
      </mesh>
      {/* 화단 테두리 조명 띠 */}
      <mesh position={[0, 0.06, 0.71]}>
        <boxGeometry args={[3.3, 0.03, 0.01]} />
        <meshStandardMaterial color="#fff3c4" emissive="#ffc45a" emissiveIntensity={1.2} />
      </mesh>
      <mesh position={[0, 0.55, 0]} receiveShadow>
        <boxGeometry args={[3.2, 0.04, 1.2]} />
        <meshStandardMaterial color="#6b4630" roughness={1} />
      </mesh>
      {crops.map((c, i) => (
        <group key={i} position={[c.x, 0.6, c.z]}>
          {c.k === 0 && (
            <mesh position={[0, 0.12, 0]}>
              <icosahedronGeometry args={[0.15, 1]} />
              <meshStandardMaterial color={i % 2 ? '#b197fc' : '#91a7ff'} flatShading />
            </mesh>
          )}
          {c.k === 1 && (
            <mesh position={[0, 0.07, 0]} scale={[1, 0.6, 1]}>
              <icosahedronGeometry args={[0.14, 1]} />
              <meshStandardMaterial color="#94d82d" flatShading />
            </mesh>
          )}
          {c.k === 2 && (
            <>
              <mesh position={[0, 0.12, 0]}>
                <cylinderGeometry args={[0.01, 0.015, 0.24]} />
                <meshStandardMaterial color="#2f9e44" />
              </mesh>
              {[0, 1, 2].map((j) => (
                <mesh key={j} position={[Math.cos(j * 2.1) * 0.06, 0.13 + j * 0.04, Math.sin(j * 2.1) * 0.06]}>
                  <sphereGeometry args={[0.04, 8, 6]} />
                  <meshStandardMaterial color="#fa5252" roughness={0.4} />
                </mesh>
              ))}
            </>
          )}
          {c.k >= 3 && (
            <mesh position={[0, 0.1, 0]}>
              <icosahedronGeometry args={[0.09, 0]} />
              <meshStandardMaterial color={c.k === 3 ? '#ffa8c5' : '#ffe066'} flatShading />
            </mesh>
          )}
        </group>
      ))}
      <group ref={plant} position={[0, 0.57, 0]}>
        <Plant v={st} />
      </group>
      <group ref={drops} visible={false}>
        {Array.from({ length: 10 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.035, 6, 6]} />
            <meshStandardMaterial color="#74c0fc" emissive="#4dabf7" emissiveIntensity={0.6} />
          </mesh>
        ))}
      </group>
      <group position={[1.55, 0, 0.78]} rotation={[0, -0.25, 0]}>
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

/* ───────────────────── 🌳 나무 · 🪢 해먹 · 🛏️ 평상 · 빈백 ───────────────────── */
function Tree({ x, z }) {
  return (
    <group position={[x, 0, z]}>
      {/* 둥근 돌 테두리 */}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[Math.cos((i / 9) * Math.PI * 2) * 0.48, 0.07, Math.sin((i / 9) * Math.PI * 2) * 0.48]} scale={[1, 0.7, 1]}>
          <icosahedronGeometry args={[0.11, 0]} />
          <meshStandardMaterial color="#d6d2cb" flatShading />
        </mesh>
      ))}
      <mesh position={[0, 1.4, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.16, 2.8, 10]} />
        <meshStandardMaterial color="#7a5233" />
      </mesh>
      {[[0, 2.9, 0, 1.05], [0.6, 2.55, 0.25, 0.75], [-0.55, 2.6, -0.2, 0.78], [0.1, 3.45, 0.1, 0.7], [-0.2, 2.4, 0.5, 0.6]].map(([a, b, c, r], i) => (
        <mesh key={i} position={[a, b, c]} castShadow>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color={i % 2 ? '#8cc152' : '#69a84f'} flatShading />
        </mesh>
      ))}
    </group>
  )
}
function Hammock() {
  const h = HAMMOCK
  const [ax, bx] = [TREES[0].x + 0.12, TREES[1].x - 0.12]
  const segs = 16
  const pts = useMemo(() => {
    const out = []
    for (let i = 0; i <= segs; i++) {
      const t = i / segs
      out.push([h.x - h.len / 2 + t * h.len, h.y + 0.25 - Math.sin(t * Math.PI) * 0.3])
    }
    return out
  }, [])
  return (
    <group onClick={approach('hammock')} {...ptr}>
      {pts.slice(0, -1).map(([x, y], i) => {
        const [x2, y2] = pts[i + 1]
        const len = Math.hypot(x2 - x, y2 - y)
        return (
          <mesh key={i} position={[(x + x2) / 2, (y + y2) / 2, h.z]} rotation={[0, 0, Math.atan2(y2 - y, x2 - x)]} castShadow>
            <boxGeometry args={[len + 0.01, 0.03, 0.95 - Math.abs(i - segs / 2) * 0.02]} />
            <meshStandardMaterial color={i % 2 ? '#ff922b' : '#fff4e6'} side={THREE.DoubleSide} />
          </mesh>
        )
      })}
      {[
        [ax, 1.6, pts[0][0], pts[0][1]],
        [bx, 1.6, pts[segs][0], pts[segs][1]],
      ].map(([x1, y1, x2, y2], i) => (
        <mesh key={i} position={[(x1 + x2) / 2, (y1 + y2) / 2, h.z]} rotation={[0, 0, Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2]}>
          <cylinderGeometry args={[0.015, 0.015, Math.hypot(x2 - x1, y2 - y1)]} />
          <meshStandardMaterial color="#e9dcc3" />
        </mesh>
      ))}
      <mesh position={[h.x, h.y, h.z]} visible={false}>
        <boxGeometry args={[3.0, 0.8, 1.1]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  )
}
// 한국식 나무 평상 + 방석 + 작은 찻상
function Pyeongsang() {
  const p = PYEONG
  return (
    <group position={[p.x, 0, p.z]} onClick={approach('pyeong')} {...ptr}>
      {/* 아래 러그 */}
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[p.w + 0.6, p.d + 0.5]} />
        <meshStandardMaterial color="#e9dcc3" roughness={1} />
      </mesh>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => (
        <mesh key={a + ',' + b} position={[a * (p.w / 2 - 0.12), (p.top - 0.06) / 2, b * (p.d / 2 - 0.12)]} castShadow>
          <boxGeometry args={[0.12, p.top - 0.06, 0.12]} />
          <meshStandardMaterial color="#a66f3f" />
        </mesh>
      ))}
      <mesh position={[0, p.top - 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[p.w, 0.06, p.d]} />
        <meshStandardMaterial color="#b97e48" />
      </mesh>
      {/* 마루 널 */}
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[-p.w / 2 + 0.17 + i * ((p.w - 0.34) / 6), p.top - 0.035, 0]} receiveShadow>
          <boxGeometry args={[0.3, 0.025, p.d - 0.06]} />
          <meshStandardMaterial color={i % 2 ? '#d6a06a' : '#cf9860'} />
        </mesh>
      ))}
      {/* 방석 + 베개 */}
      {[
        [-0.6, 0.25, '#f1e3c8'],
        [0.55, 0.3, '#c5d0f5'],
      ].map(([x, z, c]) => (
        <mesh key={x} position={[x, p.top + 0.03, z]} castShadow>
          <boxGeometry args={[0.55, 0.08, 0.55]} />
          <meshStandardMaterial color={c} roughness={1} />
        </mesh>
      ))}
      <mesh position={[0.9, p.top + 0.07, 0]} castShadow scale={[1, 0.5, 1.6]}>
        <sphereGeometry args={[0.16, 12, 8]} />
        <meshStandardMaterial color="#ffffff" roughness={1} />
      </mesh>
      {/* 찻상 + 찻잔 */}
      <group position={[-0.2, p.top, -0.32]}>
        <mesh position={[0, 0.07, 0]} castShadow>
          <boxGeometry args={[0.55, 0.04, 0.35]} />
          <meshStandardMaterial color="#8a5a32" />
        </mesh>
        {[-0.12, 0.12].map((x) => (
          <mesh key={x} position={[x, 0.12, 0]}>
            <cylinderGeometry args={[0.04, 0.03, 0.06, 10]} />
            <meshStandardMaterial color="#f8f9fa" />
          </mesh>
        ))}
        <mesh position={[0, 0.15, 0.08]}>
          <sphereGeometry args={[0.06, 10, 8]} />
          <meshStandardMaterial color="#8fbf9f" />
        </mesh>
      </group>
      <mesh position={[0, 0.4, 0]} visible={false}>
        <boxGeometry args={[p.w, 0.8, p.d]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  )
}
function Beanbag({ id, color }) {
  const s = ROOF_SPOTS[id]
  return (
    <group position={[s.x, 0.03, s.z]} onClick={approach(id)} {...ptr}>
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

/* ───────────────────── ♨️ 따뜻한 족욕 존 ───────────────────── */
function Steam({ x, z, y, w, d, n = 10, color = '#ffffff', rise = 1.2, size = 0.5, strength }) {
  const ref = useRef()
  const list = useMemo(() => Array.from({ length: n }, (_, i) => ({ ox: (Math.random() - 0.5) * w, oz: (Math.random() - 0.5) * d, ph: i / n, sp: 0.18 + Math.random() * 0.12 })), [])
  const m = useMemo(() => new THREE.SpriteMaterial({ map: getPuff(), transparent: true, depthWrite: false, color }), [color])
  useFrame(({ clock }) => {
    if (!ref.current) return
    const k = strength ? strength() : 1
    ref.current.children.forEach((sp, i) => {
      const p = list[i]
      const t = (clock.elapsedTime * p.sp + p.ph) % 1
      sp.position.set(p.ox + Math.sin(t * 6 + i) * 0.08, t * rise, p.oz)
      const s = size * (0.4 + t * 0.9)
      sp.scale.set(s, s, s)
      sp.material.opacity = Math.min(1, Math.sin(t * Math.PI) * 0.75 * k)
    })
  })
  return (
    <group ref={ref} position={[x, y, z]}>
      {list.map((_, i) => (
        <sprite key={i} material={m.clone()} />
      ))}
    </group>
  )
}
function FootBath() {
  const f = FOOTBATH
  const water = useRef()
  const rings = useRef()
  const sign = useMemo(
    () =>
      tex(256, 256, (g) => {
        g.fillStyle = '#5b3d28'
        g.beginPath()
        g.arc(128, 128, 124, 0, Math.PI * 2)
        g.fill()
        g.strokeStyle = '#e8c89a'
        g.lineWidth = 6
        g.beginPath()
        g.arc(128, 128, 112, 0, Math.PI * 2)
        g.stroke()
        g.fillStyle = '#fff'
        g.textAlign = 'center'
        g.font = `48px ${FONT}`
        g.fillText('♨', 128, 92)
        g.font = `900 52px ${FONT}`
        g.fillText('족욕존', 128, 152)
        g.font = `600 24px ${FONT}`
        g.fillText('(Foot Spa)', 128, 192)
      }),
    []
  )
  const waterTex = useMemo(() => {
    const t = tex(256, 256, (g) => {
      g.fillStyle = '#7fd6e8'
      g.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 60; i++) {
        g.strokeStyle = `rgba(255,255,255,${0.12 + Math.random() * 0.25})`
        g.lineWidth = 2
        g.beginPath()
        const x = Math.random() * 256
        const y = Math.random() * 256
        g.ellipse(x, y, 10 + Math.random() * 30, 3 + Math.random() * 6, 0, 0, Math.PI * 2)
        g.stroke()
      }
    })
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    return t
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    waterTex.offset.set(t * 0.02, Math.sin(t * 0.3) * 0.03)
    if (rings.current)
      rings.current.children.forEach((r, i) => {
        const k = (t * 0.45 + i / 3) % 1
        r.scale.set(0.2 + k * 1.6, 0.2 + k * 1.6, 1)
        r.material.opacity = (1 - k) * 0.55
      })
  })
  return (
    <group>
      <group position={[f.x, 0, f.z]} onClick={approach('footbath')} {...ptr}>
        {/* 나무 욕조 테두리 */}
        {[
          [0, -f.d / 2 + 0.08, f.w, 0.16],
          [0, f.d / 2 - 0.08, f.w, 0.16],
          [-f.w / 2 + 0.08, 0, 0.16, f.d],
          [f.w / 2 - 0.08, 0, 0.16, f.d],
        ].map(([x, z, w, d], i) => (
          <mesh key={i} position={[x, f.h / 2, z]} castShadow receiveShadow>
            <boxGeometry args={[w, f.h, d]} />
            <meshStandardMaterial color="#c58b54" roughness={0.8} />
          </mesh>
        ))}
        <mesh position={[0, 0.05, 0]}>
          <boxGeometry args={[f.w - 0.3, 0.08, f.d - 0.3]} />
          <meshStandardMaterial color="#9a6a40" />
        </mesh>
        <mesh ref={water} position={[0, f.h - 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[f.w - 0.32, f.d - 0.32]} />
          <meshStandardMaterial map={waterTex} color="#bfefff" transparent opacity={0.88} roughness={0.08} metalness={0.1} emissive="#4fc3dc" emissiveIntensity={0.25} />
        </mesh>
        <group ref={rings} position={[0, f.h - 0.085, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[(i - 1) * 0.6, (i % 2) * 0.15 - 0.05, 0]}>
              <ringGeometry args={[0.16, 0.19, 24]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.4} depthWrite={false} />
            </mesh>
          ))}
        </group>
        {/* 나무 바가지 · 수건 */}
        <group position={[f.w / 2 + 0.3, 0.05, 0.25]}>
          <mesh position={[0, 0.14, 0]} castShadow>
            <cylinderGeometry args={[0.17, 0.15, 0.26, 14]} />
            <meshStandardMaterial color="#b0784a" />
          </mesh>
          <mesh position={[0.05, 0.38, 0]} rotation={[0, 0, 0.4]}>
            <cylinderGeometry args={[0.015, 0.015, 0.4]} />
            <meshStandardMaterial color="#8a5a32" />
          </mesh>
        </group>
        <group position={[f.w / 2 + 0.3, 0.05, -0.3]}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[0, 0.06 + i * 0.09, 0]} castShadow>
              <boxGeometry args={[0.32, 0.08, 0.22]} />
              <meshStandardMaterial color="#ffffff" roughness={1} />
            </mesh>
          ))}
        </group>
        <mesh position={[0, 0.3, 0]} visible={false}>
          <boxGeometry args={[f.w, 0.8, f.d]} />
          <meshBasicMaterial />
        </mesh>
      </group>
      <Steam x={f.x} z={f.z} y={f.h - 0.05} w={f.w - 0.6} d={f.d - 0.5} n={12} rise={1.3} size={0.55} />
      {/* 서쪽 나무 벤치 + 방석 · 가림벽 + 간판 */}
      <group position={[1.15, 0.045, 7.4]}>
        <mesh position={[0, 0.22, 0]} castShadow>
          <boxGeometry args={[0.55, 0.42, 2.6]} />
          <meshStandardMaterial color="#c58b54" />
        </mesh>
        {[-0.8, 0, 0.8].map((z) => (
          <mesh key={z} position={[0.02, 0.48, z]} castShadow>
            <boxGeometry args={[0.45, 0.1, 0.6]} />
            <meshStandardMaterial color="#f1e3c8" roughness={1} />
          </mesh>
        ))}
        <mesh position={[-0.33, 0.95, 0]} castShadow>
          <boxGeometry args={[0.08, 1.9, 2.7]} />
          <meshStandardMaterial color="#d6a06a" />
        </mesh>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} position={[-0.28, 0.95, -1.2 + i * 0.34]}>
            <boxGeometry args={[0.02, 1.85, 0.03]} />
            <meshStandardMaterial color="#a66f3f" />
          </mesh>
        ))}
        <mesh position={[-0.26, 1.35, -0.55]} rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[0.38, 32]} />
          <meshStandardMaterial map={sign} />
        </mesh>
      </group>
      {/* 대나무 화분 */}
      {[[5.9, 6.4], [5.9, 8.4]].map(([x, z]) => (
        <group key={x + ',' + z} position={[x, 0.045, z]}>
          <mesh position={[0, 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.18, 0.4, 12]} />
            <meshStandardMaterial color="#f1ede6" />
          </mesh>
          {Array.from({ length: 5 }, (_, i) => {
            const h = 1.0 + (i % 3) * 0.2
            const x = Math.cos(i * 1.3) * 0.08
            const z = Math.sin(i * 1.3) * 0.08
            return (
              <group key={i}>
                <mesh position={[x, 0.4 + h / 2, z]}>
                  <cylinderGeometry args={[0.015, 0.02, h, 6]} />
                  <meshStandardMaterial color="#82c91e" />
                </mesh>
                {/* 댓잎 */}
                {[0.55, 0.8, 1.0].filter((y) => y < h).map((y, k) => (
                  <mesh key={k} position={[x + Math.cos(i + k * 2) * 0.1, 0.4 + y, z + Math.sin(i + k * 2) * 0.1]} rotation={[0, i + k * 2, 0.9]} scale={[1, 0.25, 0.45]}>
                    <sphereGeometry args={[0.12, 8, 6]} />
                    <meshStandardMaterial color={k % 2 ? '#69a84f' : '#8cc152'} />
                  </mesh>
                ))}
              </group>
            )
          })}
        </group>
      ))}
    </group>
  )
}

/* ───────────────────── 🍖 루프탑 BBQ 파티 존 ───────────────────── */
function BBQZone() {
  const g = ROOF_SPOTS.bbq
  const grilling = useStore((s) => s.modal === 'bbq')
  const meat = useRef()
  const sign = useMemo(
    () =>
      tex(256, 320, (c) => {
        c.fillStyle = '#2e3b33'
        c.fillRect(0, 0, 256, 320)
        c.strokeStyle = '#a66f3f'
        c.lineWidth = 16
        c.strokeRect(8, 8, 240, 304)
        c.fillStyle = '#fff'
        c.textAlign = 'center'
        c.font = `900 44px ${FONT}`
        c.fillText('루프탑', 128, 90)
        c.fillStyle = '#ffd43b'
        c.font = `900 60px ${FONT}`
        c.fillText('BBQ', 128, 160)
        c.fillStyle = '#fff'
        c.font = `900 44px ${FONT}`
        c.fillText('파티존', 128, 220)
        c.font = `48px ${FONT}`
        c.fillText('🍖', 128, 285)
      }),
    []
  )
  const parasol = useMemo(() => {
    const geo = new THREE.ConeGeometry(1.25, 0.5, 8, 1, true)
    return geo
  }, [])
  useFrame(({ clock }) => {
    if (meat.current) meat.current.children.forEach((m, i) => (m.position.y = 0.92 + (grilling ? Math.abs(Math.sin(clock.elapsedTime * 7 + i)) * 0.015 : 0)))
  })
  const P = PICNIC
  return (
    <group>
      {/* 피크닉 테이블 + 벤치 */}
      <group position={[P.x, 0.04, P.z]} onClick={approach('bbq')} {...ptr}>
        <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.4, 0.07, 1.0]} />
          <meshStandardMaterial color="#c58b54" />
        </mesh>
        {[[-1.0, -0.35], [1.0, -0.35], [-1.0, 0.35], [1.0, 0.35]].map(([x, z]) => (
          <mesh key={x + ',' + z} position={[x, 0.36, z]} castShadow>
            <boxGeometry args={[0.08, 0.72, 0.08]} />
            <meshStandardMaterial color="#8a5a32" />
          </mesh>
        ))}
        {[-0.85, 0.85].map((z) => (
          <group key={z}>
            <mesh position={[0, 0.42, z]} castShadow receiveShadow>
              <boxGeometry args={[2.4, 0.06, 0.34]} />
              <meshStandardMaterial color="#b97e48" />
            </mesh>
            {[-1.0, 1.0].map((x) => (
              <mesh key={x} position={[x, 0.2, z]}>
                <boxGeometry args={[0.07, 0.4, 0.28]} />
                <meshStandardMaterial color="#8a5a32" />
              </mesh>
            ))}
          </group>
        ))}
        {/* 테이블 위 불판 + 음식 */}
        <mesh position={[0, 0.79, 0]} castShadow>
          <boxGeometry args={[0.8, 0.05, 0.5]} />
          <meshStandardMaterial color="#343a40" metalness={0.6} roughness={0.4} />
        </mesh>
        <group ref={meat}>
          {[[-0.25, -0.1], [0, 0.08], [0.22, -0.08], [-0.12, 0.12], [0.28, 0.12]].map(([x, z], i) => (
            <mesh key={i} position={[x, 0.82, z]} rotation={[0, i, 0]} castShadow>
              <boxGeometry args={[0.16, 0.025, 0.1]} />
              <meshStandardMaterial color={i % 2 ? '#a5522c' : '#c4683b'} roughness={0.7} />
            </mesh>
          ))}
        </group>
        {[[-0.85, -0.25], [-0.75, 0.25], [0.8, 0.22], [0.9, -0.2]].map(([x, z], i) => (
          <group key={i} position={[x, 0.76, z]}>
            <mesh>
              <cylinderGeometry args={[0.14, 0.12, 0.03, 16]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0, 0.04, 0]}>
              <icosahedronGeometry args={[0.07, 0]} />
              <meshStandardMaterial color={['#8ce99a', '#ffa94d', '#ff8787', '#ffe066'][i]} flatShading />
            </mesh>
          </group>
        ))}
        {[[-0.45, 0.35], [0.45, -0.38], [0.55, 0.38]].map(([x, z], i) => (
          <mesh key={'b' + i} position={[x, 0.85, z]}>
            <cylinderGeometry args={[0.05, 0.05, 0.16, 10]} />
            <meshStandardMaterial color="#fcc419" transparent opacity={0.85} roughness={0.1} />
          </mesh>
        ))}
        {/* 파라솔 */}
        <mesh position={[0, 1.4, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 1.4]} />
          <meshStandardMaterial color="#ced4da" metalness={0.5} />
        </mesh>
        <mesh geometry={parasol} position={[0, 2.25, 0]} castShadow>
          <meshStandardMaterial color="#fff9f0" side={THREE.DoubleSide} roughness={0.9} />
        </mesh>
        <mesh position={[0, 2.55, 0]}>
          <sphereGeometry args={[0.05, 8, 6]} />
          <meshStandardMaterial color="#ced4da" />
        </mesh>
      </group>
      <Steam x={P.x} z={P.z} y={0.9} w={0.6} d={0.3} n={6} rise={0.9} size={0.35} color="#f1f3f5" strength={() => (useStore.getState().modal === 'bbq' ? 1 : 0.45)} />
      {/* 케틀 그릴 */}
      <group position={[g.x, 0.04, g.z]} onClick={approach('bbq')} {...ptr}>
        <mesh position={[0, 0.78, 0]} castShadow>
          <sphereGeometry args={[0.34, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
          <meshStandardMaterial color="#212529" metalness={0.4} roughness={0.35} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.78, 0]}>
          <cylinderGeometry args={[0.33, 0.33, 0.01, 20]} />
          <meshStandardMaterial color="#868e96" metalness={0.8} wireframe />
        </mesh>
        <mesh position={[0, 0.75, 0]}>
          <cylinderGeometry args={[0.3, 0.3, 0.02, 20]} />
          <meshStandardMaterial color="#ff6b2c" emissive="#ff4d00" emissiveIntensity={grilling ? 1.6 : 0.6} />
        </mesh>
        {/* 뚜껑 (뒤로 열림) */}
        <mesh position={[0, 0.95, -0.34]} rotation={[-1.2, 0, 0]} castShadow>
          <sphereGeometry args={[0.34, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#212529" metalness={0.4} roughness={0.35} side={THREE.DoubleSide} />
        </mesh>
        {[0, 2.1, 4.2].map((a) => (
          <mesh key={a} position={[Math.cos(a) * 0.22, 0.32, Math.sin(a) * 0.22]} rotation={[Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15]}>
            <cylinderGeometry args={[0.02, 0.02, 0.7]} />
            <meshStandardMaterial color="#343a40" />
          </mesh>
        ))}
        {[-0.18, 0.18].map((x) => (
          <mesh key={'w' + x} position={[x * 1.3, 0.06, 0.2]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.06, 0.06, 0.04, 12]} />
            <meshStandardMaterial color="#343a40" />
          </mesh>
        ))}
        <mesh position={[0, 0.6, 0]} visible={false}>
          <boxGeometry args={[0.9, 1.2, 0.9]} />
          <meshBasicMaterial />
        </mesh>
      </group>
      <Steam x={g.x} z={g.z} y={0.85} w={0.3} d={0.3} n={8} rise={1.6} size={0.45} color="#dee2e6" strength={() => (useStore.getState().modal === 'bbq' ? 1.2 : 0.35)} />
      {/* A형 입간판 */}
      <group position={[27.2, 0.04, 8.3]} rotation={[0, -0.5, 0]}>
        <mesh position={[0, 0.55, 0.1]} rotation={[-0.18, 0, 0]} castShadow>
          <boxGeometry args={[0.6, 0.95, 0.04]} />
          <meshStandardMaterial color="#8a5a32" />
        </mesh>
        <mesh position={[0, 0.56, 0.125]} rotation={[-0.18, 0, 0]}>
          <planeGeometry args={[0.5, 0.82]} />
          <meshStandardMaterial map={sign} />
        </mesh>
        <mesh position={[0, 0.55, -0.1]} rotation={[0.18, 0, 0]}>
          <boxGeometry args={[0.6, 0.95, 0.04]} />
          <meshStandardMaterial color="#8a5a32" />
        </mesh>
      </group>
      {/* 꽃 화단 (BBQ 존 북쪽 경계) */}
      <group position={[23.4, 0.04, 5.35]}>
        <mesh position={[0, 0.18, 0]} castShadow>
          <boxGeometry args={[3.6, 0.36, 0.3]} />
          <meshStandardMaterial color="#c58b54" />
        </mesh>
        {Array.from({ length: 14 }, (_, i) => (
          <mesh key={i} position={[-1.65 + i * 0.25, 0.42 + (i % 2) * 0.05, 0]}>
            <icosahedronGeometry args={[0.12, 0]} />
            <meshStandardMaterial color={i % 3 === 0 ? '#ff8fab' : i % 3 === 1 ? '#69a84f' : '#ffd8a8'} flatShading />
          </mesh>
        ))}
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

/* ───────────────────── 🪁 하늘 그네 ───────────────────── */
function Swing() {
  const seat = useRef()
  useFrame(({ clock }) => {
    const a = live.player.activity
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
              <meshStandardMaterial color="#a8703f" />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[sx.x, sx.top, sx.z]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, sx.half * 2 + 0.3]} />
        <meshStandardMaterial color="#8a5a32" />
      </mesh>
      <group ref={seat} position={[sx.x, sx.top, sx.z]}>
        {[-0.3, 0.3].map((dx) => (
          <mesh key={dx} position={[dx, -sx.len / 2, 0]}>
            <cylinderGeometry args={[0.012, 0.012, sx.len]} />
            <meshStandardMaterial color="#e9dcc3" />
          </mesh>
        ))}
        {/* 벤치형 그네 의자 + 쿠션 */}
        <mesh position={[0, -sx.len, 0]} castShadow>
          <boxGeometry args={[0.75, 0.05, 0.36]} />
          <meshStandardMaterial color="#c58b54" />
        </mesh>
        <mesh position={[0, -sx.len + 0.2, -0.17]} castShadow>
          <boxGeometry args={[0.75, 0.36, 0.04]} />
          <meshStandardMaterial color="#c58b54" />
        </mesh>
        <mesh position={[0.18, -sx.len + 0.06, 0.02]}>
          <boxGeometry args={[0.28, 0.07, 0.25]} />
          <meshStandardMaterial color="#f1e3c8" roughness={1} />
        </mesh>
      </group>
    </group>
  )
}

/* ───────────────────── 🎹 업라이트 피아노 ───────────────────── */
function Piano() {
  const s = ROOF_SPOTS.piano
  return (
    <group position={[s.x, 0, s.z]} onClick={approach('piano')} {...ptr}>
      <mesh position={[0, 0.65, -0.05]} castShadow receiveShadow>
        <boxGeometry args={[1.4, 1.3, 0.48]} />
        <meshStandardMaterial color="#6b4228" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.76, 0.3]} castShadow>
        <boxGeometry args={[1.36, 0.08, 0.32]} />
        <meshStandardMaterial color="#6b4228" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.81, 0.33]}>
        <boxGeometry args={[1.22, 0.02, 0.2]} />
        <meshStandardMaterial color="#f8f9fa" />
      </mesh>
      {[0, 1, 3, 4, 5, 7, 8, 10, 11, 12].map((i) => (
        <mesh key={i} position={[-0.56 + i * 0.086, 0.83, 0.28]}>
          <boxGeometry args={[0.045, 0.025, 0.11]} />
          <meshStandardMaterial color="#111" />
        </mesh>
      ))}
      {/* 악보 */}
      <mesh position={[0, 1.05, 0.2]} rotation={[-0.25, 0, 0]}>
        <planeGeometry args={[0.42, 0.28]} />
        <meshStandardMaterial color="#fffdf5" />
      </mesh>
      <mesh position={[0, 0.25, 0.85]} castShadow>
        <boxGeometry args={[0.8, 0.08, 0.34]} />
        <meshStandardMaterial color="#5a3720" />
      </mesh>
      {[[-0.34, 0.75], [0.34, 0.75], [-0.34, 0.95], [0.34, 0.95]].map(([x, z]) => (
        <mesh key={x + ',' + z} position={[x, 0.11, z]}>
          <boxGeometry args={[0.05, 0.22, 0.05]} />
          <meshStandardMaterial color="#5a3720" />
        </mesh>
      ))}
      {/* 위 화분 · 랜턴 */}
      <mesh position={[-0.45, 1.42, -0.05]}>
        <icosahedronGeometry args={[0.14, 0]} />
        <meshStandardMaterial color="#69a84f" flatShading />
      </mesh>
      <mesh position={[0.45, 1.4, -0.05]}>
        <boxGeometry args={[0.12, 0.16, 0.12]} />
        <meshStandardMaterial color="#fff3c4" emissive="#ffb84d" emissiveIntensity={0.9} />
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
        g.strokeStyle = 'rgba(255,255,255,0.8)'
        g.lineWidth = 5
        g.lineCap = 'round'
        // 해 · 산 · 하트 · 집 낙서
        g.beginPath()
        g.arc(150, 120, 45, 0, Math.PI * 2)
        g.stroke()
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2
          g.beginPath()
          g.moveTo(150 + Math.cos(a) * 60, 120 + Math.sin(a) * 60)
          g.lineTo(150 + Math.cos(a) * 80, 120 + Math.sin(a) * 80)
          g.stroke()
        }
        g.beginPath()
        g.moveTo(330, 260)
        g.lineTo(420, 140)
        g.lineTo(480, 210)
        g.lineTo(540, 120)
        g.lineTo(640, 260)
        g.stroke()
        g.beginPath()
        g.moveTo(780, 210)
        g.lineTo(780, 140)
        g.lineTo(840, 90)
        g.lineTo(900, 140)
        g.lineTo(900, 210)
        g.closePath()
        g.stroke()
        g.strokeStyle = '#ffa8c5'
        g.beginPath()
        g.moveTo(180, 400)
        g.bezierCurveTo(120, 350, 140, 300, 180, 330)
        g.bezierCurveTo(220, 300, 240, 350, 180, 400)
        g.stroke()
        g.fillStyle = 'rgba(255,255,255,0.85)'
        g.textAlign = 'center'
        g.font = `700 52px ${FONT}`
        g.fillText('자유롭게 낙서해요 ✏️', 520, 400)
      }),
    []
  )
  const [map] = useStateTex(board, fallback)
  return (
    <group position={[s.x, 0, s.z]} onClick={approach('board')} {...ptr}>
      {[-1.45, 1.45].map((x) => (
        <mesh key={x} position={[x, 0.9, 0]} castShadow>
          <boxGeometry args={[0.08, 1.8, 0.08]} />
          <meshStandardMaterial color="#8a5a32" />
        </mesh>
      ))}
      <mesh position={[0, 1.25, 0]} castShadow>
        <boxGeometry args={[3.0, 1.6, 0.08]} />
        <meshStandardMaterial color="#9c6b43" />
      </mesh>
      <mesh position={[0, 1.25, 0.045]}>
        <planeGeometry args={[2.8, 1.4]} />
        <meshStandardMaterial map={map} roughness={0.95} emissive="#ffffff" emissiveMap={map} emissiveIntensity={0.18} />
      </mesh>
      <mesh position={[0, 0.48, 0.09]}>
        <boxGeometry args={[2.8, 0.04, 0.12]} />
        <meshStandardMaterial color="#9c6b43" />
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

/* ───────────────────── 🎰 럭키 과일 슬롯머신 ───────────────────── */
function SlotMachine() {
  const s = ROOF_SPOTS.slot
  const spinning = useStore((st) => st.modal === 'slot')
  const lever = useRef()
  const lights = useRef()
  const face = useMemo(
    () =>
      tex(256, 128, (g) => {
        g.fillStyle = '#fff'
        g.fillRect(0, 0, 256, 128)
        g.font = `64px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        ;['🍒', '💎', '🍋'].forEach((e, i) => {
          g.fillStyle = i % 2 ? '#f1f3f5' : '#fff'
          g.fillRect(i * 85 + 3, 4, 80, 120)
          g.fillText(e, i * 85 + 43, 66)
        })
      }),
    []
  )
  const top = useMemo(
    () =>
      tex(256, 96, (g) => {
        g.fillStyle = '#e03131'
        g.fillRect(0, 0, 256, 96)
        g.fillStyle = '#ffe066'
        g.font = `900 64px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('SLOT', 128, 52)
      }),
    []
  )
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (lever.current) lever.current.rotation.x = spinning ? Math.max(0, Math.sin(t * 5)) * 0.9 : 0
    if (lights.current) lights.current.children.forEach((m, i) => (m.material.emissiveIntensity = 0.6 + (Math.sin(t * 6 + i * 1.3) > 0 ? 1.4 : 0)))
  })
  return (
    <group position={[s.x, 0, s.z]} onClick={approach('slot')} {...ptr}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[0.85, 0.9, 0.6]} />
        <meshStandardMaterial color="#7048e8" roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.15, -0.04]} castShadow>
        <boxGeometry args={[0.85, 0.55, 0.5]} />
        <meshStandardMaterial color="#9775fa" roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.15, 0.215]}>
        <planeGeometry args={[0.66, 0.33]} />
        <meshStandardMaterial map={face} emissive="#ffffff" emissiveMap={face} emissiveIntensity={0.25} />
      </mesh>
      <mesh position={[0, 1.6, 0]} castShadow>
        <boxGeometry args={[0.9, 0.32, 0.45]} />
        <meshStandardMaterial color="#e03131" />
      </mesh>
      <mesh position={[0, 1.6, 0.23]}>
        <planeGeometry args={[0.8, 0.28]} />
        <meshStandardMaterial map={top} emissive="#ffffff" emissiveMap={top} emissiveIntensity={0.35} />
      </mesh>
      {/* 반짝이 전구 */}
      <group ref={lights}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} position={[-0.36 + i * 0.144, 1.8, 0.2]}>
            <sphereGeometry args={[0.035, 8, 6]} />
            <meshStandardMaterial color="#fff3bf" emissive="#ffd43b" emissiveIntensity={1} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 0.82, 0.35]} castShadow>
        <boxGeometry args={[0.7, 0.06, 0.2]} />
        <meshStandardMaterial color="#5f3dc4" />
      </mesh>
      {/* 레버 */}
      <group ref={lever} position={[0.47, 1.0, 0]}>
        <mesh position={[0.04, 0.25, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.5]} />
          <meshStandardMaterial color="#ced4da" metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh position={[0.04, 0.52, 0]}>
          <sphereGeometry args={[0.07, 12, 10]} />
          <meshStandardMaterial color="#fa5252" />
        </mesh>
      </group>
    </group>
  )
}

/* ───────────────────── 🎯 벽면 다트판 ───────────────────── */
function DartWall() {
  const s = ROOF_SPOTS.dart
  const face = useMemo(
    () =>
      tex(512, 512, (g) => {
        g.fillStyle = '#c58b54'
        g.fillRect(0, 0, 512, 512)
        drawDartboard(g, 256, 256, 200)
      }),
    []
  )
  return (
    <group position={[s.x, 0, s.z + 0.08]} onClick={approach('dart')} {...ptr}>
      {/* 나무 판자 벽 */}
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} position={[-0.75 + i * 0.3, 1.0, 0]} castShadow>
          <boxGeometry args={[0.28, 2.0, 0.1]} />
          <meshStandardMaterial color={i % 2 ? '#c58b54' : '#b97e48'} />
        </mesh>
      ))}
      <mesh position={[-0.25, 1.35, 0.07]}>
        <circleGeometry args={[0.36, 40]} />
        <meshStandardMaterial map={face} />
      </mesh>
      {/* 꽂힌 다트 3개 */}
      {[[-0.22, 1.37], [-0.32, 1.28], [-0.14, 1.45]].map(([x, y], i) => (
        <group key={i} position={[x, y, 0.13]} rotation={[Math.PI / 2 - 0.15, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.008, 0.012, 0.12]} />
            <meshStandardMaterial color="#adb5bd" metalness={0.8} />
          </mesh>
          <mesh position={[0, -0.08, 0]}>
            <coneGeometry args={[0.025, 0.05, 3]} />
            <meshStandardMaterial color={['#fa5252', '#4dabf7', '#ffd43b'][i]} />
          </mesh>
        </group>
      ))}
      {/* 점수판 + 다트 꽂이 */}
      <mesh position={[0.5, 1.4, 0.07]}>
        <planeGeometry args={[0.38, 0.5]} />
        <meshStandardMaterial color="#2f4f3e" />
      </mesh>
      <mesh position={[0.5, 0.95, 0.12]}>
        <boxGeometry args={[0.35, 0.06, 0.12]} />
        <meshStandardMaterial color="#8a5a32" />
      </mesh>
      {/* 던지는 선 */}
      <mesh position={[0, 0.012, 1.55]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.0, 0.05]} />
        <meshStandardMaterial color="#fa5252" />
      </mesh>
    </group>
  )
}

/* ───────────────────── 🎱 미니 당구대 ───────────────────── */
function PoolTable() {
  const s = ROOF_SPOTS.pool
  const balls = useMemo(() => {
    const out = []
    const cols = ['#ffd43b', '#4263eb', '#fa5252', '#7048e8', '#fd7e14', '#2f9e44', '#862e9c', '#212529', '#fcc419', '#1c7ed6']
    let k = 0
    for (let r = 0; r < 4; r++) for (let c = 0; c <= r; c++) out.push({ x: 0.45 + r * 0.075, z: (c - r / 2) * 0.085, c: cols[k++ % cols.length] })
    return out
  }, [])
  return (
    <group position={[s.x, 0, s.z]} onClick={approach('pool')} {...ptr}>
      <mesh position={[0, 0.66, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.12, 1.2]} />
        <meshStandardMaterial color="#8a4b25" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.725, 0]} receiveShadow>
        <boxGeometry args={[1.95, 0.02, 0.95]} />
        <meshStandardMaterial color="#2b8a3e" roughness={1} />
      </mesh>
      {[[-1, -1], [0, -1], [1, -1], [-1, 1], [0, 1], [1, 1]].map(([a, b]) => (
        <mesh key={a + ',' + b} position={[a * 0.97, 0.73, b * 0.47]}>
          <cylinderGeometry args={[0.055, 0.055, 0.02, 12]} />
          <meshStandardMaterial color="#111" />
        </mesh>
      ))}
      {[[-0.9, -0.45], [0.9, -0.45], [-0.9, 0.45], [0.9, 0.45]].map(([x, z]) => (
        <mesh key={x + ',' + z} position={[x, 0.3, z]} castShadow>
          <boxGeometry args={[0.14, 0.6, 0.14]} />
          <meshStandardMaterial color="#6b3a1c" />
        </mesh>
      ))}
      {balls.map((b, i) => (
        <mesh key={i} position={[b.x, 0.765, b.z]} castShadow>
          <sphereGeometry args={[0.038, 12, 10]} />
          <meshStandardMaterial color={b.c} roughness={0.2} />
        </mesh>
      ))}
      <mesh position={[-0.5, 0.765, 0]} castShadow>
        <sphereGeometry args={[0.038, 12, 10]} />
        <meshStandardMaterial color="#ffffff" roughness={0.2} />
      </mesh>
      {/* 큐대 2개 */}
      {[[-0.2, 0.08, 0.05], [0.1, -0.1, -0.06]].map(([x, z, r], i) => (
        <mesh key={i} position={[x, 0.79, z]} rotation={[0, 0.15 + r, Math.PI / 2]}>
          <cylinderGeometry args={[0.008, 0.014, 1.4]} />
          <meshStandardMaterial color={i ? '#e9c46a' : '#d4a373'} />
        </mesh>
      ))}
    </group>
  )
}

/* ───────────────────── 📐 야외 제도 테이블 ───────────────────── */
function DraftingTable() {
  const s = ROOF_SPOTS.drafting
  const paper = useMemo(
    () =>
      tex(512, 360, (g) => {
        g.fillStyle = '#1d4e89'
        g.fillRect(0, 0, 512, 360)
        g.strokeStyle = 'rgba(255,255,255,0.18)'
        g.lineWidth = 1
        for (let x = 0; x < 512; x += 16) (g.beginPath(), g.moveTo(x, 0), g.lineTo(x, 360), g.stroke())
        for (let y = 0; y < 360; y += 16) (g.beginPath(), g.moveTo(0, y), g.lineTo(512, y), g.stroke())
        g.strokeStyle = '#ffffff'
        g.lineWidth = 3
        g.strokeRect(60, 60, 250, 180)
        g.strokeRect(310, 60, 140, 110)
        g.beginPath()
        g.moveTo(60, 150)
        g.lineTo(200, 150)
        g.moveTo(200, 60)
        g.lineTo(200, 240)
        g.stroke()
        g.beginPath()
        g.arc(200, 150, 50, 0, Math.PI / 2)
        g.stroke()
        g.fillStyle = '#ffffff'
        g.font = `700 22px ${FONT}`
        g.fillText('ROOFTOP PAVILION  1:100', 60, 300)
        g.font = `600 18px ${FONT}`
        g.fillText('90.0° · 0.0° · 1 : 1.618', 60, 330)
      }),
    []
  )
  return (
    <group position={[s.x, 0, s.z]} onClick={approach('drafting')} {...ptr}>
      {/* 기울어진 제도판 */}
      <group position={[0, 0.9, 0]} rotation={[-0.45, 0, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.3, 0.05, 0.85]} />
          <meshStandardMaterial color="#f1ede6" />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.15, 0.75]} />
          <meshStandardMaterial map={paper} />
        </mesh>
        {/* 평행자 + 삼각자 */}
        <mesh position={[0, 0.045, 0.25]}>
          <boxGeometry args={[1.25, 0.012, 0.05]} />
          <meshStandardMaterial color="#e9ecef" metalness={0.4} />
        </mesh>
        <mesh position={[0.3, 0.045, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.18, 3]} />
          <meshStandardMaterial color="#74c0fc" transparent opacity={0.6} />
        </mesh>
      </group>
      {[[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]].map(([x, z]) => (
        <mesh key={x + ',' + z} position={[x, 0.42, z]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 0.84]} />
          <meshStandardMaterial color="#495057" metalness={0.6} />
        </mesh>
      ))}
      {/* 스탠드 조명 */}
      <group position={[-0.62, 0.9, -0.3]}>
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.6]} />
          <meshStandardMaterial color="#343a40" />
        </mesh>
        <mesh position={[0.12, 0.58, 0.05]} rotation={[0, 0, -0.9]}>
          <coneGeometry args={[0.08, 0.12, 12, 1, true]} />
          <meshStandardMaterial color="#ffd43b" side={THREE.DoubleSide} emissive="#ffd43b" emissiveIntensity={0.4} />
        </mesh>
      </group>
      {/* 스툴 */}
      <mesh position={[0, 0.55, 0.7]} castShadow>
        <cylinderGeometry args={[0.2, 0.2, 0.05, 16]} />
        <meshStandardMaterial color="#c58b54" />
      </mesh>
      <mesh position={[0, 0.27, 0.7]}>
        <cylinderGeometry args={[0.03, 0.03, 0.54]} />
        <meshStandardMaterial color="#495057" />
      </mesh>
      {/* 명예의 전당 미니 팻말 */}
      <HallSign />
    </group>
  )
}
function HallSign() {
  const rank = useStore((s) => s.eyeRank)
  const t = useMemo(
    () =>
      tex(320, 220, (g) => {
        g.fillStyle = '#fff9db'
        g.fillRect(0, 0, 320, 220)
        g.strokeStyle = '#e8b13a'
        g.lineWidth = 10
        g.strokeRect(5, 5, 310, 210)
        g.fillStyle = '#5c3d0c'
        g.textAlign = 'center'
        g.font = `900 30px ${FONT}`
        g.fillText('🏆 눈대중 명예의 전당', 160, 48)
        g.textAlign = 'left'
        g.font = `700 26px ${FONT}`
        const medal = ['🥇', '🥈', '🥉']
        for (let i = 0; i < 3; i++) {
          const r = rank[i]
          g.fillText(`${medal[i]} ${r ? r.by.split(' ')[0] : '—'}`, 26, 98 + i * 42)
          g.textAlign = 'right'
          g.fillText(r ? `${r.score.toFixed(1)}점` : '', 296, 98 + i * 42)
          g.textAlign = 'left'
        }
      }),
    [rank.map((r) => r.by + r.score).join('|')]
  )
  return (
    <group position={[0.85, 0, 0.1]}>
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[0.04, 1.0, 0.04]} />
        <meshStandardMaterial color="#8a5a32" />
      </mesh>
      <mesh position={[0, 1.1, 0.03]} rotation={[0, -0.3, 0]}>
        <planeGeometry args={[0.6, 0.41]} />
        <meshStandardMaterial map={t} emissive="#ffffff" emissiveMap={t} emissiveIntensity={0.15} />
      </mesh>
    </group>
  )
}

/* ───────────────────── ✈️ 도면 이면지함 · 소원 종이비행기 ───────────────────── */
function PlaneBox() {
  const s = ROOF_SPOTS.plane
  const label = useMemo(
    () =>
      tex(256, 96, (g) => {
        g.fillStyle = '#fffdf5'
        g.fillRect(0, 0, 256, 96)
        g.fillStyle = '#1d4e89'
        g.font = `800 30px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('✈️ 도면 이면지함', 128, 50)
      }),
    []
  )
  return (
    <group position={[s.x, 0, s.z]} onClick={approach('plane')} {...ptr}>
      <mesh position={[0, 0.4, 0]} castShadow>
        <boxGeometry args={[0.7, 0.8, 0.4]} />
        <meshStandardMaterial color="#d6a06a" />
      </mesh>
      <mesh position={[0, 0.5, -0.205]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.6, 0.22]} />
        <meshStandardMaterial map={label} />
      </mesh>
      {/* 꽂혀 있는 이면지 */}
      {[-0.18, 0, 0.17].map((x, i) => (
        <mesh key={x} position={[x, 0.86 + i * 0.02, 0.02]} rotation={[0, 0, (i - 1) * 0.12]}>
          <boxGeometry args={[0.24, 0.16, 0.005]} />
          <meshStandardMaterial color={i === 1 ? '#d0ebff' : '#ffffff'} />
        </mesh>
      ))}
      <mesh position={[0.25, 0.86, 0]} rotation={[0, 0.4, 0]} scale={0.6} geometry={planeGeo()}>
        <meshStandardMaterial color="#ffffff" side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}
let _planeGeo = null
// 종이비행기 모양 (앞 = -z)
function planeGeo() {
  if (_planeGeo) return _planeGeo
  const v = [
    0, 0, -0.35, -0.22, 0.02, 0.22, 0, 0, 0.18, // 왼쪽 날개
    0, 0, -0.35, 0, 0, 0.18, 0.22, 0.02, 0.22, // 오른쪽 날개
    0, 0, -0.35, 0, -0.08, 0.2, 0, 0, 0.18, // 몸통 접힌 부분
  ]
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  g.computeVertexNormals()
  return (_planeGeo = g)
}
export let lastLaunched = { id: null, t: 0 }
export const markLaunched = (id) => (lastLaunched = { id, t: performance.now() })
function PaperPlanes() {
  const planes = useStore((s) => s.planes)
  const reading = useStore((s) => s.planeRead)
  const refs = useRef({})
  const geo = useMemo(() => planeGeo(), [])
  const orbit = (p, i, n) => {
    // id로 정해지는 고유 궤도 (모두의 화면에서 같은 위치에 날도록 시간 기준)
    let h = 0
    for (const ch of p.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
    const rx = 4.5 + (h % 70) / 10
    const rz = 2.2 + ((h >> 3) % 25) / 10
    const y = 4.0 + ((h >> 5) % 30) / 10
    const sp = (0.08 + ((h >> 7) % 8) / 100) * ((h & 1) ? 1 : -1)
    const ph = ((h >> 9) % 628) / 100
    return { rx, rz, y, sp, ph }
  }
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), box: new THREE.Vector3(ROOF_SPOTS.plane.x, 1.0, ROOF_SPOTS.plane.z) }), [])
  const posAt = (o, t, out) => {
    const a = o.ph + (t / 1000) * o.sp
    return out.set(W / 2 + Math.cos(a) * o.rx, o.y + Math.sin(a * 2) * 0.25, D / 2 + Math.sin(a) * o.rz)
  }
  useFrame(() => {
    const now = Date.now()
    planes.forEach((p, i) => {
      const m = refs.current[p.id]
      if (!m) return
      const o = orbit(p, i, planes.length)
      posAt(o, now, tmp.a)
      posAt(o, now + 300, tmp.b)
      // 방금 날린 비행기: 이면지함에서 하늘로 날아오름
      if (lastLaunched.id === p.id) {
        const k = Math.min(1, (performance.now() - lastLaunched.t) / 3500)
        if (k < 1) {
          const e = 1 - Math.pow(1 - k, 3)
          tmp.a.lerpVectors(tmp.box, tmp.a, e)
          tmp.a.y += Math.sin(k * Math.PI) * 1.2
        }
      }
      m.position.copy(tmp.a)
      m.lookAt(tmp.b.x, tmp.b.y, tmp.b.z)
      m.rotateY(Math.PI) // 모델 앞(-z)이 진행 방향을 보도록
      m.rotateZ((o.sp > 0 ? -1 : 1) * 0.35) // 선회하며 기울기
    })
  })
  const open = (id) => (e) => {
    e.stopPropagation()
    if (!canUse()) return
    useStore.getState().set({ planeRead: id, modal: 'planeRead' })
  }
  return (
    <group>
      {planes.map((p, i) => (
        <group key={p.id} ref={(m) => (refs.current[p.id] = m)} onClick={open(p.id)} {...ptr} scale={reading === p.id ? 1.4 : 1.0}>
          <mesh geometry={geo} castShadow>
            <meshStandardMaterial color={PLANE_COLORS[p.c] || '#ffffff'} side={THREE.DoubleSide} emissive={reading === p.id ? '#ffd43b' : '#000'} emissiveIntensity={0.5} />
          </mesh>
          <mesh visible={false}>
            <boxGeometry args={[0.8, 0.5, 0.9]} />
            <meshBasicMaterial />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/* ───────────────────── 🎈 풍선 다발 ───────────────────── */
function BalloonPost() {
  const s = ROOF_SPOTS.balloon
  const flying = useStore((st) => st.roofAct === 'balloon')
  return (
    <group position={[s.x, 0, s.z]} onClick={approach('balloon')} {...ptr}>
      <mesh position={[0, 0.5, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 1.0, 10]} />
        <meshStandardMaterial color="#868e96" />
      </mesh>
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.22, 0.25, 0.12, 14]} />
        <meshStandardMaterial color="#ced4da" />
      </mesh>
      {!flying && <Balloons />}
      <mesh position={[0, 1.6, 0]} visible={false}>
        <boxGeometry args={[1.0, 3.2, 1.0]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  )
}

/* ───────────────────── 꾸밈: 화분 ───────────────────── */
function Decor() {
  return (
    <group>
      {[[5.7, 1.05, 1.1, '#ffffff', '#5c9e46'], [6.9, 5.2, 0.8, '#ffffff', '#69a84f']].map(([x, z, s, pot, leaf], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.3, 0]} castShadow>
            <cylinderGeometry args={[0.38 * s, 0.3 * s, 0.6, 16]} />
            <meshStandardMaterial color={pot} />
          </mesh>
          <mesh position={[0, 0.75, 0]}>
            <cylinderGeometry args={[0.04, 0.05, 0.5]} />
            <meshStandardMaterial color="#7a5233" />
          </mesh>
          <mesh position={[0, 1.2, 0]} castShadow>
            <icosahedronGeometry args={[0.5 * s, 1]} />
            <meshStandardMaterial color={leaf} flatShading />
          </mesh>
          {i === 0 &&
            [0, 1, 2, 3].map((k) => (
              <mesh key={k} position={[Math.cos(k * 1.6) * 0.42, 1.25 + (k % 2) * 0.15, Math.sin(k * 1.6) * 0.42]}>
                <sphereGeometry args={[0.07, 8, 6]} />
                <meshStandardMaterial color="#ff8787" />
              </mesh>
            ))}
        </group>
      ))}
    </group>
  )
}

/* ───────────────────── 🌙 멍때리기 카메라 (누운 자리에서 하늘 보기) ───────────────────── */
function ZenCamera() {
  const { camera } = useThree()
  const zen = useStore((s) => s.zen)
  const look = useRef(new THREE.Vector3())
  const base = useRef(new THREE.Vector3())
  useFrame(({ clock }, dt) => {
    if (!zen) return
    const t = clock.elapsedTime
    const pos = base.current
    camera.position.lerp(pos, 1 - Math.exp(-1.5 * dt))
    const a = -2.2 + Math.sin(t * 0.05) * 0.5
    const target = new THREE.Vector3(pos.x + Math.cos(a) * 30, pos.y + 14 + Math.sin(t * 0.07) * 3, pos.z + Math.sin(a) * 30)
    look.current.lerp(target, 1 - Math.exp(-0.8 * dt))
    camera.lookAt(look.current)
  })
  useEffect(() => {
    if (!zen) return
    const p = live.player
    base.current.set(p.x + 0.2, 1.3, p.z - 0.2)
    look.current.set(p.x - 20, 10, p.z - 20)
  }, [zen])
  return null
}

/* ───────────────────── 🏗️ v19 하늘 건축 사무소 (작은 크레인 + 설계 데스크) ───────────────────── */
function BuildStation() {
  const s = ROOF_SPOTS.skybuild
  const hook = useRef()
  useFrame(({ clock }) => {
    if (hook.current) hook.current.position.y = 2.0 + Math.sin(clock.elapsedTime * 1.2) * 0.12
  })
  return (
    <group position={[s.x, 0, s.z]} onClick={approach('skybuild')} {...ptr}>
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[1.3, 0.84, 0.55]} />
        <meshStandardMaterial color="#ffd43b" />
      </mesh>
      {/* 경고 줄무늬 */}
      {[-0.45, -0.15, 0.15, 0.45].map((x) => (
        <mesh key={x} position={[x, 0.42, 0.28]} rotation={[0, 0, 0.6]}>
          <planeGeometry args={[0.12, 0.9]} />
          <meshStandardMaterial color="#212529" />
        </mesh>
      ))}
      {/* 미니 블록 모형 */}
      {[[-0.35, 0, '#c2553f'], [-0.05, 0, '#f3f0ea'], [0.25, 0, '#9fd3f0'], [-0.2, 1, '#3f4a59'], [0.1, 1, '#d9480f']].map(([x, l, c], i) => (
        <mesh key={i} position={[x, 0.95 + l * 0.22, 0]} castShadow>
          <boxGeometry args={[0.2, 0.2, 0.2]} />
          <meshStandardMaterial color={c} />
        </mesh>
      ))}
      {/* 크레인 */}
      <mesh position={[0.55, 1.3, -0.12]}>
        <boxGeometry args={[0.08, 2.6, 0.08]} />
        <meshStandardMaterial color="#f08c00" />
      </mesh>
      <mesh position={[0.15, 2.55, -0.12]}>
        <boxGeometry args={[1.0, 0.07, 0.07]} />
        <meshStandardMaterial color="#f08c00" />
      </mesh>
      <group ref={hook} position={[-0.25, 2.0, -0.12]}>
        <mesh position={[0, 0.27, 0]}>
          <cylinderGeometry args={[0.01, 0.01, 0.55]} />
          <meshStandardMaterial color="#343a40" />
        </mesh>
        <mesh>
          <boxGeometry args={[0.24, 0.24, 0.24]} />
          <meshStandardMaterial color="#6fbf4e" />
        </mesh>
      </group>
      <mesh position={[0, 1.2, 0]} visible={false}>
        <boxGeometry args={[1.5, 2.4, 0.9]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  )
}

/* ───────────────────── 장면 ───────────────────── */
export default function RooftopScene() {
  return (
    <group>
      <RoofSky />
      <RoofFill />
      <CityBelow />
      <Ground />
      <Railings />
      <StringLights />
      <ElevatorHut />
      <Slide />
      <Garden />
      {TREES.map((t, i) => (
        <Tree key={i} x={t.x} z={t.z} />
      ))}
      <Hammock />
      <Pyeongsang />
      <Beanbag id="beanbagA" color="#ffd43b" />
      <Beanbag id="beanbagB" color="#74a9ff" />
      <Beanbag id="beanbagC" color="#ff8fab" />
      <FootBath />
      <BBQZone />
      <Swing />
      <Piano />
      <Chalkboard />
      <SlotMachine />
      <DartWall />
      <PoolTable />
      <DraftingTable />
      <PlaneBox />
      <PaperPlanes />
      <BalloonPost />
      <Decor />
      <ZenCamera />
      {/* v19 🏗️ 하늘 마을 · 🏎️ 하늘 레일 카트 */}
      <SkyIsland />
      <BuildCamera />
      <BuildStation />
      <SkyTrack />
      <KartStation onClick={approach('kart')} ptr={ptr} />
      <KartDriver />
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


/* ───────────────────── 🎈 풍선 (비행 모드에서도 사용) ───────────────────── */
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
