import { zeroGY, zeroGAmt } from './Chaos'
// 🌨️ v32 겨울 힐링 공간 3D — 🔥 캠프파이어 & 마시멜로 · 🐶🐱 옥상 펫 · 🌠 별 보기 구역
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from '../store'
import { CAMP, CAMP_SEATS, STARMAT, SCOPE, PETCORNER } from './layout'
import { petLive, petState, catAt, dogAt, mallowK, TOWER_TOP, HAMMOCK_Y } from './healing'
import { sharedDrive, petStats, levelOf, poopsAt, cleanPoop, initPets } from './pets'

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
const MATS = {}
const mat = (color, o = {}) => (MATS[color + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o }))
let heartTex = null
const getHeart = () =>
  (heartTex ||= tex(64, 64, (g) => {
    g.font = '52px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('💗', 32, 36)
  }))

/* ───────────────────── 🔥 캠프파이어 & 통나무 의자 ───────────────────── */
const EMB = 36
export function Campfire() {
  const flames = useRef([])
  const light = useRef()
  const smoke = useRef()
  const emb = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(EMB * 3), 3))
    return { g, seed: Array.from({ length: EMB }, () => [Math.random(), (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, 0.35 + Math.random() * 0.5]) }
  }, [])
  const stumpTop = useMemo(
    () =>
      tex(128, 128, (g) => {
        g.fillStyle = '#e8c48e'
        g.fillRect(0, 0, 128, 128)
        for (let r = 6; r < 64; r += 7) {
          g.strokeStyle = `rgba(150,96,48,${0.35 + (r % 3) * 0.1})`
          g.lineWidth = 2
          g.beginPath()
          g.arc(64 + Math.sin(r) * 1.5, 64, r, 0, Math.PI * 2)
          g.stroke()
        }
      }),
    []
  )
  const stones = useMemo(() => Array.from({ length: 11 }, (_, i) => ({ a: (i / 11) * Math.PI * 2, s: 0.11 + ((i * 37) % 5) * 0.012 })), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    flames.current.forEach((m, i) => {
      if (!m) return
      const k = 0.85 + Math.sin(t * (8 + i * 2.1) + i) * 0.2 + Math.sin(t * 21 + i * 4) * 0.08
      m.scale.set(1 + Math.sin(t * 5 + i) * 0.06, k, 1 + Math.cos(t * 6 + i) * 0.06)
      m.rotation.y = t * (0.6 + i * 0.2)
    })
    if (light.current) light.current.intensity = 3.2 + Math.sin(t * 12) * 0.6 + Math.sin(t * 7.7) * 0.45
    const a = emb.g.attributes.position.array
    emb.seed.forEach((s, i) => {
      const k = (t * s[3] + s[0]) % 1
      a[i * 3] = s[1] * (1 - k * 0.4) + Math.sin(t * 3 + i) * 0.05
      a[i * 3 + 1] = 0.3 + k * 1.6
      a[i * 3 + 2] = s[2] * (1 - k * 0.4)
    })
    emb.g.attributes.position.needsUpdate = true
    if (smoke.current)
      smoke.current.children.forEach((sp, i) => {
        const k = (t * 0.22 + i / 5) % 1
        sp.position.set(Math.sin(t * 0.7 + i) * 0.15 * k, 1.0 + k * 1.8, Math.cos(t * 0.5 + i) * 0.1 * k)
        const s = 0.25 + k * 0.7
        sp.scale.set(s, s, s)
        sp.material.opacity = Math.sin(k * Math.PI) * 0.18
      })
  })
  const smokeTex = useMemo(
    () =>
      tex(64, 64, (g) => {
        const r = g.createRadialGradient(32, 32, 0, 32, 32, 30)
        r.addColorStop(0, 'rgba(220,220,225,1)')
        r.addColorStop(1, 'rgba(220,220,225,0)')
        g.fillStyle = r
        g.fillRect(0, 0, 64, 64)
      }),
    []
  )
  const onClick = approach('camp')
  return (
    <group>
      <group position={[CAMP.x, 0.04, CAMP.z]} onClick={onClick} {...ptr}>
        {/* 눈을 걷어낸 흙바닥 + 돌 화로 */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow>
          <circleGeometry args={[0.62, 24]} />
          <meshStandardMaterial color="#7a6250" roughness={1} />
        </mesh>
        {stones.map(({ a, s }, i) => (
          <mesh key={i} position={[Math.cos(a) * 0.45, s * 0.7, Math.sin(a) * 0.45]} rotation={[a, a * 2, 0]} castShadow>
            <dodecahedronGeometry args={[s, 0]} />
            <meshStandardMaterial color={i % 2 ? '#8d8f94' : '#a3a6ab'} roughness={1} flatShading />
          </mesh>
        ))}
        {/* 장작 (원뿔 모양으로 기대어 둠) */}
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2
          return (
            <mesh key={'l' + i} position={[Math.cos(a) * 0.16, 0.16, Math.sin(a) * 0.16]} rotation={[Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75]} castShadow>
              <cylinderGeometry args={[0.045, 0.055, 0.5, 8]} />
              <meshStandardMaterial color={i % 2 ? '#5c3b22' : '#6e4628'} roughness={1} />
            </mesh>
          )
        })}
        <mesh position={[0, 0.06, 0]}>
          <sphereGeometry args={[0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#ff6b1a" emissive="#ff4d00" emissiveIntensity={1.6} />
        </mesh>
        {/* 일렁이는 불꽃 */}
        {[
          [0, 0.58, 0.2, '#ff6b1a', 0],
          [0.06, 0.45, 0.15, '#ff9f1c', 0.02],
          [-0.07, 0.4, 0.13, '#ffbe3c', -0.03],
          [0, 0.3, 0.1, '#fff3b0', 0],
        ].map(([x, h, r, c, z], i) => (
          <mesh key={'f' + i} ref={(m) => (flames.current[i] = m)} position={[x, 0.12, z]}>
            <coneGeometry args={[r, h, 7, 1]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={2.2} transparent opacity={0.88} depthWrite={false} />
          </mesh>
        ))}
        <points geometry={emb.g}>
          <pointsMaterial color="#ffb347" size={0.045} transparent opacity={0.9} depthWrite={false} />
        </points>
        <group ref={smoke}>
          {[0, 1, 2, 3, 4].map((i) => (
            <sprite key={i}>
              <spriteMaterial map={smokeTex} transparent depthWrite={false} opacity={0.15} />
            </sprite>
          ))}
        </group>
        <pointLight ref={light} position={[0, 0.7, 0]} color="#ff9a3c" intensity={3.2} distance={5.5} decay={1.6} />
        <mesh position={[0, 0.4, 0]} visible={false}>
          <cylinderGeometry args={[0.6, 0.6, 0.8, 8]} />
          <meshBasicMaterial />
        </mesh>
      </group>
      {/* 둥근 통나무 의자 */}
      {CAMP_SEATS.map((s, i) => (
        <group key={i} position={[s.x, 0.04, s.z]} rotation={[0, i * 0.7, 0]} onClick={onClick} {...ptr}>
          <mesh position={[0, 0.19, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.22, 0.24, 0.38, 14]} />
            <meshStandardMaterial color="#8a5a32" roughness={1} />
          </mesh>
          <mesh position={[0, 0.382, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.22, 20]} />
            <meshStandardMaterial map={stumpTop} roughness={0.9} />
          </mesh>
          {/* 체크무늬 방석 */}
          <mesh position={[0, 0.4, 0]} scale={[1, 0.22, 1]}>
            <sphereGeometry args={[0.17, 14, 8]} />
            <meshStandardMaterial color={['#c92a2a', '#2f9e44', '#e8590c', '#1971c2'][i % 4]} roughness={1} />
          </mesh>
        </group>
      ))}
      {/* 🍡 마시멜로 바구니 + 꼬치 */}
      <group position={[CAMP.x + 0.95, 0.04, CAMP.z - 0.75]} onClick={onClick} {...ptr}>
        <mesh position={[0, 0.1, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.13, 0.2, 12]} />
          <meshStandardMaterial color="#c08552" roughness={1} />
        </mesh>
        {[[-0.06, 0.03], [0.05, -0.04], [0.02, 0.07], [-0.03, -0.06]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.23, z]}>
            <cylinderGeometry args={[0.045, 0.045, 0.06, 10]} />
            <meshStandardMaterial color="#fff8f0" roughness={0.7} />
          </mesh>
        ))}
        {[-0.05, 0.05].map((x, i) => (
          <mesh key={'s' + i} position={[x + 0.18, 0.28, 0]} rotation={[0, 0, 0.35 - i * 0.2]}>
            <cylinderGeometry args={[0.008, 0.008, 0.6, 5]} />
            <meshStandardMaterial color="#b08050" />
          </mesh>
        ))}
      </group>
      {/* 장작 더미 */}
      <group position={[CAMP.x - 1.5, 0.04, CAMP.z - 0.55]}>
        {[[0, 0], [0.12, 0], [0.06, 0.1], [-0.12, 0], [-0.06, 0.1], [0, 0.2]].map(([x, y], i) => (
          <mesh key={i} position={[x, 0.07 + y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.55, 8]} />
            <meshStandardMaterial color={i % 2 ? '#6e4628' : '#7d5230'} roughness={1} />
          </mesh>
        ))}
        <mesh position={[0, 0.36, 0]} scale={[1.3, 0.25, 1.4]}>
          <sphereGeometry args={[0.2, 10, 8]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>
  )
}

/* 🍡 손에 든 마시멜로 꼬치 (Character HeldItem) — 불 위에서 빙글빙글 돌리며 노릇노릇 */
const RAW = new THREE.Color('#fffaf2')
const GOLD = new THREE.Color('#e9a54a')
const BURNT = new THREE.Color('#8a4b1f')
export function MarshmallowStick() {
  const spin = useRef()
  const mallow = useRef()
  useFrame(() => {
    const t = performance.now() / 1000
    if (spin.current) {
      spin.current.rotation.y = t * 2.2
      spin.current.parent.rotation.x = 0.12 + Math.sin(t * 1.4) * 0.06
    }
    if (mallow.current) {
      const k = mallowK(t)
      const c = mallow.current.material.color
      if (k < 0.7) c.copy(RAW).lerp(GOLD, k / 0.7)
      else c.copy(GOLD).lerp(BURNT, (k - 0.7) / 0.3 * 0.55)
      const s = 1 + k * 0.18
      mallow.current.scale.set(s, s * 1.05, s)
    }
  })
  return (
    <group position={[0.03, -0.36, 0.04]} rotation={[0.12, 0, 0]}>
      <group>
        <mesh position={[0, -0.02, 0.36]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.007, 0.009, 0.82, 5]} />
          <meshStandardMaterial color="#b08050" />
        </mesh>
        <group ref={spin} position={[0, -0.02, 0.74]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh ref={mallow}>
            <cylinderGeometry args={[0.05, 0.05, 0.075, 12]} />
            <meshStandardMaterial color="#fffaf2" roughness={0.65} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

/* ───────────────────── 🐶 골든리트리버 · 🐱 아기 고양이 ───────────────────── */
function Hearts({ state }) {
  const ref = useRef()
  const m = useMemo(() => new THREE.SpriteMaterial({ map: getHeart(), transparent: true, depthWrite: false }), [])
  useFrame(() => {
    if (!ref.current) return
    const k = (performance.now() - state.hearts) / 1800
    ref.current.visible = k >= 0 && k < 1
    if (!ref.current.visible) return
    ref.current.children.forEach((s, i) => {
      const kk = Math.min(1, Math.max(0, k * 1.3 - i * 0.15))
      s.position.set((i - 1) * 0.18 + Math.sin(kk * 6 + i) * 0.05, 0.75 + kk * 0.7, 0)
      const sc = 0.2 * Math.sin(Math.min(1, kk * 2) * Math.PI * 0.5)
      s.scale.set(sc, sc, sc)
      s.material.opacity = 1 - kk
    })
  })
  return (
    <group ref={ref} visible={false}>
      {[0, 1, 2].map((i) => (
        <sprite key={i} material={m.clone()} />
      ))}
    </group>
  )
}
const clampStep = (cur, tgt, max) => {
  const dx = tgt.x - cur.x
  const dz = tgt.z - cur.z
  const d = Math.hypot(dx, dz)
  if (d <= max || d < 1e-4) return { x: tgt.x, z: tgt.z, d }
  return { x: cur.x + (dx / d) * max, z: cur.z + (dz / d) * max, d }
}
const dampA = (a, b, k, dt) => {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * (1 - Math.exp(-k * dt))
}
const walkToPet = (pet) => (e) => {
  e.stopPropagation()
  if (!useStore.getState().joined || useStore.getState().zen) return
  useStore.getState().set({ petPanel: pet }) // 🐾 v54 상태창 열기
  const p = petLive[pet]
  const me = live.player
  const d = Math.hypot(me.x - p.x, me.z - p.z)
  if (d < 1.4) return
  window.dispatchEvent(new CustomEvent('floor-click', { detail: { x: p.x + ((me.x - p.x) / d) * 0.8, z: p.z + ((me.z - p.z) / d) * 0.8 } }))
}

// 반응(쓰다듬기 · 간식) 중이면 나를 따라오고, 아니면 시간표 위치로 부드럽게
function follow(s, ps, me, dt, near, onRoof, sp, pet) {
  const now = performance.now()
  // 🐾 v54 공동 육성: 산책(1분 동안 졸졸) · 밥 먹으러 밥그릇으로
  const drv = pet && onRoof ? sharedDrive(pet, ps) : null
  if (drv && drv.walk) {
    const tg = drv.walk === 'me' ? me : drv.walk
    const dx = s.x - tg.x
    const dz = s.z - tg.z
    const d = Math.hypot(dx, dz) || 1
    const nn = near + 0.25
    return { tgt: d > nn + 0.1 ? { x: tg.x + (dx / d) * nn, z: tg.z + (dz / d) * nn } : { x: s.x, z: s.z }, face: Math.atan2(tg.x - s.x, tg.z - s.z), max: sp * 1.15 }
  }
  if (drv && drv.eat) {
    const b = drv.eat
    const at = { x: b.x, z: b.z - 0.42 }
    const d = Math.hypot(s.x - at.x, s.z - at.z)
    return { tgt: d > 0.05 ? at : { x: s.x, z: s.z }, face: Math.atan2(b.x - s.x, b.z - s.z), max: sp, eat: d < 0.15 }
  }
  if (ps.follow > now && onRoof) {
    const dx = s.x - me.x
    const dz = s.z - me.z
    const d = Math.hypot(dx, dz) || 1
    return { tgt: d > near + 0.1 ? { x: me.x + (dx / d) * near, z: me.z + (dz / d) * near } : { x: s.x, z: s.z }, face: Math.atan2(me.x - s.x, me.z - s.z), max: sp }
  }
  return null
}

function Dog() {
  const root = useRef()
  const body = useRef()
  const head = useRef()
  const tail = useRef()
  const legs = useRef([])
  const eyes = useRef([])
  const st = useRef({ x: PETCORNER.cushion.x, z: PETCORNER.cushion.z, y: 0.08, rot: 0, ph: 0, sp: 0, jump: 0, sleep: 0, roll: 0 })
  const fur = '#e3a857'
  const furD = '#c98b3c'
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const s = st.current
    const ps = petState.dog
    const now = performance.now()
    const me = live.player
    const onRoof = useStore.getState().floor === 'rooftop'
    const sch = dogAt(Date.now() / 1000)
    const f = follow(s, ps, me, dt, 0.95, onRoof, 3.2, 'dog')
    const happy = ps.react === 'happy' && ps.until > now
    let tgt = f ? f.tgt : sch
    const nx = clampStep(s, tgt, (f ? f.max : 1.6) * dt)
    const moved = Math.hypot(nx.x - s.x, nx.z - s.z)
    s.sp = THREE.MathUtils.damp(s.sp, moved / Math.max(dt, 1e-4), 8, dt)
    if (moved > 1e-3) s.rot = dampA(s.rot, Math.atan2(nx.x - s.x, nx.z - s.z), 9, dt)
    else s.rot = dampA(s.rot, f ? f.face : sch.rot, 3, dt)
    s.x = nx.x
    s.z = nx.z
    const settled = !f && Math.hypot(sch.x - s.x, sch.z - s.z) < 0.05
    const sleeping = settled && sch.state === 'sleep' && !happy
    const rolling = settled && sch.state === 'roll' && !happy
    s.sleep = THREE.MathUtils.damp(s.sleep, sleeping || (settled && sch.state === 'sit') ? 1 : 0, 3, dt)
    s.roll = THREE.MathUtils.damp(s.roll, rolling ? 1 : 0, 4, dt)
    s.y = THREE.MathUtils.damp(s.y, settled ? sch.y : 0, 6, dt)
    s.ph += dt * (4 + s.sp * 7)
    if (happy && s.jump <= 0 && Math.random() < dt * 2.5) s.jump = 0.35
    let hop = 0
    if (s.jump > 0) {
      s.jump -= dt
      hop = Math.sin((1 - s.jump / 0.35) * Math.PI) * 0.18
    }
    Object.assign(petLive.dog, { x: s.x, z: s.z, rot: s.rot })
    if (root.current) {
      root.current.position.set(s.x, 0.04 + s.y + hop + zeroGY(1.3) * 0.9, s.z) // 🌌 v57 무중력
      const zg = zeroGAmt()
      root.current.rotation.set(zg * Math.sin(now / 700) * 0.9, s.rot + zg * now / 900, zg * Math.cos(now / 800) * 0.7)
    }
    const walkK = Math.min(1, s.sp / 0.6)
    const breathe = Math.sin(now / 900) * 0.012 * s.sleep
    legs.current.forEach((l, i) => {
      if (!l) return
      l.rotation.x = Math.sin(s.ph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.55 * walkK
      l.scale.y = 1 - s.sleep * 0.8
      l.rotation.z = (i % 2 ? -1 : 1) * s.roll * 0.9 + Math.sin(now / 170 + i) * 0.5 * s.roll
    })
    if (body.current) {
      body.current.position.y = 0.36 - s.sleep * 0.2 + Math.abs(Math.sin(s.ph)) * 0.02 * walkK + breathe
      body.current.rotation.z = s.roll * Math.PI * 0.85 + Math.sin(now / 300) * 0.2 * s.roll // 배 보이며 뒹굴뒹굴
    }
    if (tail.current) {
      // 잘 때도 꼬리는 탁탁 · 신나면 붕붕
      const w = happy ? 22 : s.sleep > 0.5 ? 3 : 6 + walkK * 4
      tail.current.rotation.y = Math.sin((now / 1000) * w) * (happy ? 0.75 : s.sleep > 0.5 ? 0.25 : 0.35)
      tail.current.rotation.x = happy ? -0.9 : -0.55 + s.sleep * 0.5
    }
    if (head.current) {
      head.current.rotation.x = f && f.eat ? 0.55 + Math.abs(Math.sin(now / 160)) * 0.18 : s.sleep > 0.5 ? 0.45 : happy ? -0.25 : -0.05 + Math.sin(s.ph * 0.5) * 0.04
      head.current.rotation.z = happy ? Math.sin(now / 220) * 0.18 : 0
    }
    eyes.current.forEach((e) => e && (e.scale.y = s.sleep > 0.5 ? 0.15 : now % 3800 < 130 ? 0.15 : 1))
  })
  return (
    <group ref={root} onClick={walkToPet('dog')} {...ptr}>
      <group ref={body} position={[0, 0.36, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <capsuleGeometry args={[0.15, 0.36, 6, 12]} />
          <primitive object={mat(fur)} attach="material" />
        </mesh>
        <mesh position={[0, -0.02, 0.2]} scale={[0.9, 1, 0.8]}>
          <sphereGeometry args={[0.13, 12, 10]} />
          <primitive object={mat('#f0c27b')} attach="material" />
        </mesh>
        <mesh position={[0, 0.08, 0.27]} rotation={[Math.PI / 2.4, 0, 0]}>
          <torusGeometry args={[0.1, 0.03, 8, 16]} />
          <primitive object={mat('#d6336c')} attach="material" />
        </mesh>
        <group ref={head} position={[0, 0.16, 0.33]}>
          <mesh castShadow>
            <sphereGeometry args={[0.135, 16, 12]} />
            <primitive object={mat(fur)} attach="material" />
          </mesh>
          <mesh position={[0, -0.035, 0.12]} scale={[0.8, 0.7, 1]}>
            <sphereGeometry args={[0.08, 12, 10]} />
            <primitive object={mat('#f0c27b')} attach="material" />
          </mesh>
          <mesh position={[0, -0.01, 0.2]}>
            <sphereGeometry args={[0.025, 8, 8]} />
            <primitive object={mat('#2b2220')} attach="material" />
          </mesh>
          {[-1, 1].map((k) => (
            <group key={k}>
              <mesh ref={(m) => (eyes.current[k > 0 ? 1 : 0] = m)} position={[k * 0.055, 0.04, 0.115]}>
                <sphereGeometry args={[0.019, 8, 8]} />
                <primitive object={mat('#2b2220')} attach="material" />
              </mesh>
              <mesh position={[k * 0.125, -0.02, -0.01]} rotation={[0, 0, k * 0.35]} scale={[0.45, 1, 0.8]}>
                <sphereGeometry args={[0.085, 10, 8]} />
                <primitive object={mat(furD)} attach="material" />
              </mesh>
            </group>
          ))}
        </group>
        <group ref={tail} position={[0, 0.06, -0.3]}>
          <mesh position={[0, 0, -0.14]} rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.04, 0.22, 4, 8]} />
            <primitive object={mat(furD)} attach="material" />
          </mesh>
        </group>
      </group>
      {[
        [-0.09, 0.17],
        [0.09, 0.17],
        [-0.09, -0.17],
        [0.09, -0.17],
      ].map(([x, z], i) => (
        <group key={i} ref={(g) => (legs.current[i] = g)} position={[x, 0.3, z]}>
          <mesh position={[0, -0.14, 0]} castShadow>
            <capsuleGeometry args={[0.04, 0.2, 4, 8]} />
            <primitive object={mat(fur)} attach="material" />
          </mesh>
        </group>
      ))}
      <Zzz on={() => st.current.sleep > 0.6} y={0.75} />
      <Hearts state={petState.dog} />
      <LevelLook pet="dog" crownAt={[0, 0.72, 0.33]} />
    </group>
  )
}

// 💤 잠잘 때 머리 위 Z
let zzzTex = null
function Zzz({ on, y }) {
  const ref = useRef()
  const m = useMemo(() => {
    zzzTex ||= tex(64, 64, (g) => {
      g.font = '900 44px sans-serif'
      g.fillStyle = '#ffffff'
      g.strokeStyle = '#4c6ef5'
      g.lineWidth = 6
      g.textAlign = 'center'
      g.strokeText('Z', 32, 48)
      g.fillText('Z', 32, 48)
    })
    return new THREE.SpriteMaterial({ map: zzzTex, transparent: true, depthWrite: false })
  }, [])
  useFrame(() => {
    if (!ref.current) return
    const show = on()
    ref.current.visible = show
    if (!show) return
    const t = performance.now() / 1000
    ref.current.children.forEach((sp, i) => {
      const k = (t * 0.35 + i / 3) % 1
      sp.position.set(0.1 + k * 0.25, y + k * 0.5, 0)
      const sc = 0.08 + k * 0.1
      sp.scale.set(sc, sc, sc)
      sp.material.opacity = Math.sin(k * Math.PI)
    })
  })
  return (
    <group ref={ref} visible={false}>
      {[0, 1, 2].map((i) => (
        <sprite key={i} material={m.clone()} />
      ))}
    </group>
  )
}

function Cat() {
  const root = useRef()
  const body = useRef()
  const head = useRef()
  const tail = useRef()
  const legs = useRef([])
  const eyes = useRef([])
  const st = useRef({ x: PETCORNER.tower.x, z: PETCORNER.tower.z, y: TOWER_TOP, rot: 0, ph: 0, sp: 0, loaf: 0, roll: 0 })
  const fur = '#f2a65a'
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const s = st.current
    const ps = petState.cat
    const now = performance.now()
    const me = live.player
    const onRoof = useStore.getState().floor === 'rooftop'
    const reacting = ps.until > now
    const sch = catAt(Date.now() / 1000)
    const f = follow(s, ps, me, dt, 0.5, onRoof, 1.6, 'cat')
    const tgt = f ? f.tgt : sch
    const nx = clampStep(s, tgt, (f ? 1.6 : 1.2) * dt)
    const moved = Math.hypot(nx.x - s.x, nx.z - s.z)
    s.sp = THREE.MathUtils.damp(s.sp, moved / Math.max(dt, 1e-4), 8, dt)
    if (moved > 1e-3) s.rot = dampA(s.rot, Math.atan2(nx.x - s.x, nx.z - s.z), 10, dt)
    else s.rot = dampA(s.rot, f ? f.face : sch.rot, 4, dt)
    s.x = nx.x
    s.z = nx.z
    s.y = THREE.MathUtils.damp(s.y, f ? 0 : sch.y, f ? 6 : 10, dt)
    s.ph += dt * (3 + s.sp * 12)
    const settled = !f && Math.hypot(sch.x - s.x, sch.z - s.z) < 0.06
    const loafing = (settled && sch.loaf && !reacting) || (reacting && ps.react === 'loaf')
    const aegyo = (reacting && ps.react === 'aegyo' && ps.follow < now) || (settled && sch.state === 'roll' && !reacting)
    s.loaf = THREE.MathUtils.damp(s.loaf, loafing ? 1 : 0, 5, dt)
    s.roll = THREE.MathUtils.damp(s.roll, aegyo ? 1 : 0, 6, dt)
    // 해먹에서 살랑살랑 (해먹과 같은 박자)
    const swing = settled && sch.state === 'hammock' ? Math.sin((Date.now() / 1000) * 1.4) * 0.12 : 0
    Object.assign(petLive.cat, { x: s.x, z: s.z, rot: s.rot })
    if (root.current) {
      root.current.position.set(s.x + swing * 0.35, 0.04 + s.y + zeroGY(4.1) * 0.9, s.z) // 🌌 v57 무중력
      const zg = zeroGAmt()
      root.current.rotation.set(zg * Math.cos(now / 650) * 0.9, s.rot + zg * now / 800, swing + zg * Math.sin(now / 750) * 0.7)
    }
    const walkK = Math.min(1, s.sp / 0.3)
    legs.current.forEach((l, i) => {
      if (!l) return
      l.rotation.x = Math.sin(s.ph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.6 * walkK
      l.scale.y = 1 - s.loaf * 0.85
      l.rotation.z = (i % 2 ? -1 : 1) * s.roll * 0.9 + Math.sin(now / 150 + i) * 0.4 * s.roll
    })
    if (body.current) {
      body.current.position.y = 0.2 - s.loaf * 0.11 + Math.sin(now / 700) * 0.006 * s.loaf
      body.current.rotation.z = s.roll * Math.PI * 0.85 + Math.sin(now / 260) * 0.15 * s.roll
    }
    if (tail.current) {
      tail.current.rotation.x = -0.9 + s.loaf * 1.2
      tail.current.rotation.y = Math.sin((now / 1000) * (aegyo ? 9 : s.loaf > 0.5 ? 1.6 : 2.2)) * (0.35 + 0.2 * (1 - s.loaf)) // 꼬리 살랑
    }
    if (head.current) {
      head.current.rotation.z = Math.sin(now / 480) * 0.12 * (aegyo ? 1 : 0.25)
      head.current.rotation.x = f && f.eat ? 0.5 + Math.abs(Math.sin(now / 170)) * 0.15 : 0 // 냠냠
    }
    const close = s.loaf > 0.6 || aegyo
    eyes.current.forEach((e) => e && (e.scale.y = close ? 0.18 : now % 4200 < 140 ? 0.15 : 1))
  })
  return (
    <group ref={root} onClick={walkToPet('cat')} {...ptr}>
      <group ref={body} position={[0, 0.2, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <capsuleGeometry args={[0.095, 0.2, 6, 12]} />
          <primitive object={mat(fur)} attach="material" />
        </mesh>
        {[-0.07, 0.0, 0.07].map((z, i) => (
          <mesh key={i} position={[0, 0.0, z]} scale={[1.02, 1.02, 0.18]}>
            <sphereGeometry args={[0.096, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.2]} />
            <primitive object={mat('#d9792f')} attach="material" />
          </mesh>
        ))}
        <mesh position={[0, -0.03, 0.12]} scale={[0.85, 0.8, 0.6]}>
          <sphereGeometry args={[0.09, 10, 8]} />
          <primitive object={mat('#fff4e6')} attach="material" />
        </mesh>
        <group ref={head} position={[0, 0.1, 0.19]}>
          <mesh castShadow>
            <sphereGeometry args={[0.1, 16, 12]} />
            <primitive object={mat(fur)} attach="material" />
          </mesh>
          <mesh position={[0, -0.03, 0.075]} scale={[1, 0.7, 0.6]}>
            <sphereGeometry args={[0.05, 10, 8]} />
            <primitive object={mat('#fff4e6')} attach="material" />
          </mesh>
          <mesh position={[0, -0.01, 0.1]}>
            <sphereGeometry args={[0.013, 6, 6]} />
            <primitive object={mat('#f783ac')} attach="material" />
          </mesh>
          {[-1, 1].map((k) => (
            <group key={k}>
              <mesh ref={(m) => (eyes.current[k > 0 ? 1 : 0] = m)} position={[k * 0.042, 0.02, 0.087]}>
                <sphereGeometry args={[0.016, 8, 8]} />
                <primitive object={mat('#2b2220')} attach="material" />
              </mesh>
              <mesh position={[k * 0.06, 0.09, 0]} rotation={[0, 0, -k * 0.25]}>
                <coneGeometry args={[0.04, 0.08, 4]} />
                <primitive object={mat(fur)} attach="material" />
              </mesh>
              <mesh position={[k * 0.06, 0.088, 0.008]} rotation={[0, 0, -k * 0.25]} scale={0.55}>
                <coneGeometry args={[0.04, 0.08, 4]} />
                <primitive object={mat('#ffc9c9')} attach="material" />
              </mesh>
            </group>
          ))}
        </group>
        <group ref={tail} position={[0, 0.03, -0.18]}>
          <mesh position={[0, 0, -0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.025, 0.2, 4, 8]} />
            <primitive object={mat('#d9792f')} attach="material" />
          </mesh>
        </group>
      </group>
      {[
        [-0.055, 0.1],
        [0.055, 0.1],
        [-0.055, -0.1],
        [0.055, -0.1],
      ].map(([x, z], i) => (
        <group key={i} ref={(g) => (legs.current[i] = g)} position={[x, 0.16, z]}>
          <mesh position={[0, -0.075, 0]}>
            <capsuleGeometry args={[0.024, 0.1, 4, 8]} />
            <primitive object={mat(fur)} attach="material" />
          </mesh>
        </group>
      ))}
      <Zzz on={() => st.current.loaf > 0.6} y={0.42} />
      <Hearts state={petState.cat} />
      <LevelLook pet="cat" crownAt={[0, 0.48, 0.2]} />
    </group>
  )
}
export function Pets() {
  useEffect(() => initPets(), [])
  return (
    <group>
      <Dog />
      <Cat />
      <Poops />
      <BowlFood />
    </group>
  )
}

// 👑 v54 성장 레벨: Lv.1 아기(작게) → Lv.2 쑥쑥이 → Lv.3 왕관 쓴 대장
function LevelLook({ pet, crownAt }) {
  const xp = useStore((s) => Math.max(0, +(s.petsDb?.[pet]?.xp || 0)))
  const lv = levelOf(xp).lv
  const ref = useRef()
  useFrame(() => {
    const p = ref.current?.parent
    if (p) p.scale.setScalar(lv === 1 ? 0.85 : lv === 2 ? 1 : 1.12)
  })
  return (
    <group ref={ref}>
      {lv === 3 && (
        <group position={crownAt} scale={pet === 'dog' ? 1 : 0.75}>
          <mesh>
            <cylinderGeometry args={[0.085, 0.075, 0.06, 10, 1, true]} />
            <meshStandardMaterial color="#fcc419" metalness={0.7} roughness={0.25} side={THREE.DoubleSide} />
          </mesh>
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i / 5) * Math.PI * 2
            return (
              <mesh key={i} position={[Math.cos(a) * 0.075, 0.055, Math.sin(a) * 0.075]}>
                <coneGeometry args={[0.022, 0.06, 6]} />
                <meshStandardMaterial color="#fcc419" metalness={0.7} roughness={0.25} />
              </mesh>
            )
          })}
          <mesh position={[0, 0.0, 0.078]}>
            <sphereGeometry args={[0.014, 8, 6]} />
            <meshStandardMaterial color="#e03131" />
          </mesh>
        </group>
      )}
    </group>
  )
}

// 💩 v54 응가 — 클릭해서 치우기 (청결도 ↑ · 모두에게 알림)
function Poops() {
  const db = useStore((s) => s.petsDb)
  const [, tick] = useState(0)
  useEffect(() => {
    const iv = setInterval(() => tick((n) => n + 1), 20000)
    return () => clearInterval(iv)
  }, [])
  const list = useMemo(() => poopsAt(Date.now(), db?.poop || {}), [db, tick])
  return (
    <group>
      {list.map((p) => (
        <Poop key={p.id} p={p} />
      ))}
    </group>
  )
}
function Poop({ p }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (ref.current) ref.current.scale.y = 0.8 * (1 + Math.sin(clock.elapsedTime * 3 + p.x) * 0.06)
  })
  const brown = '#8d5a33'
  return (
    <group
      ref={ref}
      position={[p.x, 0.04, p.z]}
      scale={0.8}
      onClick={(e) => {
        e.stopPropagation()
        cleanPoop(p)
      }}
      onPointerOver={(e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer'))}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      {[
        [0.0, 0.045, 0.085],
        [0.0, 0.1, 0.065],
        [0.0, 0.148, 0.042],
      ].map(([x, y, r], i) => (
        <mesh key={i} position={[x, y, 0]} scale={[1, 0.62, 1]} castShadow>
          <sphereGeometry args={[r, 14, 10]} />
          <meshStandardMaterial color={brown} roughness={0.55} />
        </mesh>
      ))}
      <mesh position={[0, 0.185, 0]} rotation={[0, 0, 0.3]}>
        <coneGeometry args={[0.02, 0.05, 8]} />
        <meshStandardMaterial color={brown} roughness={0.55} />
      </mesh>
      {[-1, 1].map((k) => (
        <group key={k} position={[k * 0.03, 0.105, 0.058]}>
          <mesh>
            <sphereGeometry args={[0.016, 8, 6]} />
            <meshBasicMaterial color="#fff" />
          </mesh>
          <mesh position={[0, 0, 0.012]}>
            <sphereGeometry args={[0.008, 6, 6]} />
            <meshBasicMaterial color="#222" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.07, 0.072]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.014, 0.004, 6, 10, Math.PI]} />
        <meshBasicMaterial color="#3b2210" />
      </mesh>
    </group>
  )
}
// 🍖 밥을 주면 1분 동안 밥그릇에 사료 가득
function BowlFood() {
  const db = useStore((s) => s.petsDb)
  const ref = useRef()
  const eats = [db?.dog?.eat || 0, db?.cat?.eat || 0]
  useFrame(() => {
    const now = Date.now()
    ref.current?.children.forEach((m, i) => {
      const k = Math.max(0, 1 - (now - eats[i]) / 60000)
      m.visible = k > 0
      m.scale.set(1, 0.25 + k * 0.75, 1)
    })
  })
  const P = PETCORNER
  return (
    <group ref={ref}>
      {[[P.cushion.x - 0.9, '#b5651d'], [P.cushion.x - 0.62, '#e8a05c']].map(([x, c], i) => (
        <mesh key={i} position={[x, 0.12, P.cushion.z + 0.55]} visible={false}>
          <sphereGeometry args={[0.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={c} roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}

/* ───────────────────── 🐱🐶 v43 캣타워 & 낮잠 해먹 · 방석 코너 ───────────────────── */
export function PetCorner() {
  const P = PETCORNER
  const sling = useRef()
  const sign = useMemo(
    () =>
      tex(360, 120, (g, w, h) => {
        g.fillStyle = '#fff4e6'
        g.beginPath()
        g.roundRect(4, 4, w - 8, h - 8, 20)
        g.fill()
        g.strokeStyle = '#e8590c'
        g.lineWidth = 5
        g.stroke()
        g.fillStyle = '#7a4a12'
        g.textAlign = 'center'
        g.font = `900 34px ${FONT}`
        g.fillText('🐾 낮잠 코너', w / 2, 56)
        g.font = `700 22px ${FONT}`
        g.fillStyle = '#e8590c'
        g.fillText('호떡이 & 골디가 자고 있어요 · 쉿!', w / 2, 92)
      }),
    []
  )
  const rope = mat('#d8c3a5')
  const wood = mat('#c08552')
  useFrame(() => {
    if (sling.current) sling.current.rotation.z = Math.sin((Date.now() / 1000) * 1.4) * 0.12
  })
  const T = P.tower
  return (
    <group>
      {/* 🐱 캣타워: 받침 · 스크래처 기둥 · 층층이 선반 · 꼭대기 방석 · 흔들 장난감 */}
      <group position={[T.x, 0.04, T.z]}>
        <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.85, 0.1, 0.85]} />
          <primitive object={mat('#e9d8c4')} attach="material" />
        </mesh>
        {[[-0.22, -0.2, 1.4], [0.24, 0.18, 0.95]].map(([x, z, h], i) => (
          <mesh key={i} position={[x, h / 2 + 0.1, z]} castShadow>
            <cylinderGeometry args={[0.07, 0.07, h, 10]} />
            <primitive object={rope} attach="material" />
          </mesh>
        ))}
        {[[0.18, 0.55, 0.12, 0.55, 0.45], [-0.1, 1.0, 0.1, 0.6, 0.5], [-0.15, TOWER_TOP - 0.06, -0.12, 0.62, 0.62]].map(([x, y, z, w, d], i) => (
          <mesh key={'p' + i} position={[x, y, z]} castShadow receiveShadow>
            <boxGeometry args={[w, 0.07, d]} />
            <primitive object={mat('#f1e3d3')} attach="material" />
          </mesh>
        ))}
        <mesh position={[-0.15, TOWER_TOP + 0.02, -0.12]} scale={[1, 0.25, 1]}>
          <sphereGeometry args={[0.26, 16, 10]} />
          <primitive object={mat('#ffc9c9')} attach="material" />
        </mesh>
        {/* 숨숨집 */}
        <mesh position={[0.15, 0.32, 0.1]} castShadow>
          <boxGeometry args={[0.5, 0.42, 0.42]} />
          <primitive object={mat('#f1e3d3')} attach="material" />
        </mesh>
        <mesh position={[0.15, 0.3, 0.315]}>
          <circleGeometry args={[0.13, 18]} />
          <meshBasicMaterial color="#5c4033" />
        </mesh>
        <mesh position={[0.3, 0.42, 0.13]}>
          <cylinderGeometry args={[0.004, 0.004, 0.22, 4]} />
          <meshBasicMaterial color="#888" />
        </mesh>
        <mesh position={[0.3, 0.3, 0.13]}>
          <sphereGeometry args={[0.04, 10, 8]} />
          <meshStandardMaterial color="#e64980" />
        </mesh>
      </group>
      {/* 🐱 낮잠 해먹: A자 나무 틀 + 살랑이는 천 */}
      <group position={[P.hammock.x, 0.04, P.hammock.z]}>
        {[-0.65, 0.65].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            {[-0.18, 0.18].map((z) => (
              <mesh key={z} position={[0, 0.42, z]} rotation={[z > 0 ? -0.4 : 0.4, 0, 0]} castShadow>
                <cylinderGeometry args={[0.025, 0.03, 0.88, 6]} />
                <primitive object={wood} attach="material" />
              </mesh>
            ))}
          </group>
        ))}
        <mesh position={[0, 0.82, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.025, 0.025, 1.4, 8]} />
          <primitive object={wood} attach="material" />
        </mesh>
        <group ref={sling} position={[0, 0.82, 0]}>
          {[-0.5, 0.5].map((x) => (
            <mesh key={x} position={[x * 0.9, -0.15, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.3, 4]} />
              <primitive object={rope} attach="material" />
            </mesh>
          ))}
          <mesh position={[0, -0.3, 0]} scale={[1, 0.28, 0.55]}>
            <sphereGeometry args={[0.5, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
            <meshStandardMaterial color="#74c0fc" side={THREE.DoubleSide} roughness={0.9} />
          </mesh>
        </group>
      </group>
      {/* 🐶 골디 대형 방석 (빨간 체크) · 작은 뒹굴 방석 */}
      <mesh position={[P.cushion.x, 0.1, P.cushion.z]} scale={[1, 0.22, 0.85]} receiveShadow>
        <sphereGeometry args={[0.6, 20, 12]} />
        <primitive object={mat('#e03131')} attach="material" />
      </mesh>
      <mesh position={[P.cushion.x, 0.12, P.cushion.z]} scale={[1, 0.18, 0.85]}>
        <torusGeometry args={[0.5, 0.12, 10, 24]} />
        <primitive object={mat('#fff5f5')} attach="material" />
      </mesh>
      <mesh position={[P.cushion2.x, 0.06, P.cushion2.z]} scale={[1, 0.25, 1]} receiveShadow>
        <sphereGeometry args={[0.3, 16, 10]} />
        <primitive object={mat('#96f2d7')} attach="material" />
      </mesh>
      {/* 밥그릇 · 물그릇 · 뼈다귀 장난감 */}
      {[[P.cushion.x - 0.9, '#ffd43b'], [P.cushion.x - 0.62, '#74c0fc']].map(([x, c], i) => (
        <mesh key={i} position={[x, 0.08, P.cushion.z + 0.55]}>
          <cylinderGeometry args={[0.12, 0.09, 0.08, 14]} />
          <meshStandardMaterial color={c} />
        </mesh>
      ))}
      <mesh position={[P.cushion.x + 0.55, 0.07, P.cushion.z + 0.5]} rotation={[0, 0.6, Math.PI / 2]}>
        <capsuleGeometry args={[0.03, 0.16, 4, 8]} />
        <meshStandardMaterial color="#fff" />
      </mesh>
      {/* 안내 팻말 */}
      <group position={[P.cushion2.x + 0.95, 0.04, P.cushion2.z - 0.35]}>
        <mesh position={[0, 0.4, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.8, 6]} />
          <primitive object={wood} attach="material" />
        </mesh>
        <mesh position={[0, 0.86, 0]}>
          <planeGeometry args={[0.9, 0.3]} />
          <meshStandardMaterial map={sign} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  )
}

/* ───────────────────── 🌠 별 보기 구역: 돗자리 + 빈백 + 천체 망원경 ───────────────────── */
export function StarZone() {
  const S = STARMAT
  const blanket = useMemo(
    () =>
      tex(256, 180, (g, w, h) => {
        g.fillStyle = '#1f2a5a'
        g.fillRect(0, 0, w, h)
        g.fillStyle = 'rgba(255,236,190,.55)'
        for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 12, h)
        for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 12)
        g.fillStyle = '#ffe066'
        g.font = '22px sans-serif'
        ;[[40, 50], [190, 40], [120, 120], [220, 150], [60, 160]].forEach(([x, y]) => g.fillText('★', x, y))
        g.strokeStyle = '#f8f1e0'
        g.lineWidth = 8
        g.strokeRect(4, 4, w - 8, h - 8)
      }),
    []
  )
  const sign = useMemo(
    () =>
      tex(320, 128, (g, w, h) => {
        g.fillStyle = '#1b2350'
        g.beginPath()
        g.roundRect(4, 4, w - 8, h - 8, 22)
        g.fill()
        g.strokeStyle = '#ffd43b'
        g.lineWidth = 5
        g.stroke()
        g.fillStyle = '#fff'
        g.textAlign = 'center'
        g.font = `900 40px ${FONT}`
        g.fillText('🌠 별똥별 소원', w / 2, 58)
        g.font = `700 24px ${FONT}`
        g.fillStyle = '#ffe8a3'
        g.fillText('누워서 밤하늘 보기', w / 2, 98)
      }),
    []
  )
  const onClick = approach('stars')
  return (
    <group onClick={onClick} {...ptr}>
      {/* 푹신한 돗자리 */}
      <mesh position={[S.x, 0.055, S.z]} receiveShadow>
        <boxGeometry args={[S.w, 0.03, S.d]} />
        <meshStandardMaterial map={blanket} roughness={1} />
      </mesh>
      {/* 빈백 2개 (밤하늘 쪽으로 비스듬히) */}
      {[
        [S.x - 0.55, S.z - 0.33, '#364fc7'],
        [S.x - 0.55, S.z + 0.37, '#7048e8'],
      ].map(([x, z, c], i) => (
        <group key={i} position={[x, 0.07, z]}>
          <mesh position={[0, 0.13, 0]} scale={[1.15, 0.5, 0.95]} castShadow>
            <sphereGeometry args={[0.34, 18, 12]} />
            <meshStandardMaterial color={c} roughness={0.95} />
          </mesh>
          <mesh position={[-0.2, 0.25, 0]} scale={[0.5, 0.7, 0.9]}>
            <sphereGeometry args={[0.3, 14, 10]} />
            <meshStandardMaterial color={c} roughness={0.95} />
          </mesh>
        </group>
      ))}
      {/* 담요 · 보온병 */}
      <mesh position={[S.x + 0.55, 0.1, S.z + 0.45]} rotation={[0, 0.4, 0]} scale={[1, 0.25, 0.7]}>
        <sphereGeometry args={[0.25, 12, 8]} />
        <meshStandardMaterial color="#fab005" roughness={1} />
      </mesh>
      <mesh position={[S.x + 0.8, 0.18, S.z - 0.45]}>
        <cylinderGeometry args={[0.05, 0.05, 0.24, 12]} />
        <meshStandardMaterial color="#c92a2a" metalness={0.3} roughness={0.4} />
      </mesh>
      {/* 🔭 천체 망원경 (삼각대) */}
      <group position={[SCOPE.x, 0.04, SCOPE.z]}>
        {[0, 1, 2].map((i) => {
          const a = (i / 3) * Math.PI * 2 + 0.3
          return (
            <mesh key={i} position={[Math.cos(a) * 0.17, 0.45, Math.sin(a) * 0.17]} rotation={[Math.sin(a) * 0.36, 0, -Math.cos(a) * 0.36]} castShadow>
              <cylinderGeometry args={[0.015, 0.02, 0.95, 6]} />
              <meshStandardMaterial color="#c9a227" metalness={0.6} roughness={0.35} />
            </mesh>
          )
        })}
        <mesh position={[0, 0.92, 0]}>
          <sphereGeometry args={[0.05, 10, 8]} />
          <meshStandardMaterial color="#495057" metalness={0.5} />
        </mesh>
        <group position={[0, 0.98, 0]} rotation={[0, -0.9, 0]}>
          <group rotation={[-0.75, 0, 0]}>
            <mesh position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.075, 0.06, 0.78, 16]} />
              <meshStandardMaterial color="#1c2a6b" metalness={0.35} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.085, 0.085, 0.06, 16]} />
              <meshStandardMaterial color="#c9a227" metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0, -0.32]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.025, 0.03, 0.12, 10]} />
              <meshStandardMaterial color="#212529" />
            </mesh>
          </group>
        </group>
      </group>
      {/* 안내 팻말 */}
      <group position={[S.x + 1.25, 0.04, S.z - 0.85]}>
        <mesh position={[0, 0.45, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.9, 6]} />
          <meshStandardMaterial color="#8a5a32" />
        </mesh>
        <mesh position={[0, 0.95, 0]} rotation={[0, -0.35, 0]}>
          <planeGeometry args={[0.8, 0.32]} />
          <meshStandardMaterial map={sign} side={THREE.DoubleSide} emissive="#ffffff" emissiveMap={sign} emissiveIntensity={0.35} />
        </mesh>
      </group>
      {/* 작은 별 모양 조명 */}
      {[[-1.05, -0.7], [1.05, 0.72], [-1.05, 0.72]].map(([x, z], i) => (
        <group key={'l' + i} position={[S.x + x, 0.04, S.z + z]}>
          <mesh position={[0, 0.18, 0]}>
            <octahedronGeometry args={[0.07, 0]} />
            <meshStandardMaterial color="#fff3bf" emissive="#ffd43b" emissiveIntensity={1.4} />
          </mesh>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.16, 5]} />
            <meshStandardMaterial color="#495057" />
          </mesh>
        </group>
      ))}
    </group>
  )
}
