// 🔫 v25 오피스 서바이벌 — 3D 쪽 (카메라 · 조작 · 물줄기 · 물총봇 · 다른 접속자 HP)
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import Character from '../Character'
import { useStore, live } from '../store'
import { isFree } from '../nav'
import { S, stepWorld, fire, startReload, firstBlock, segBox, bodyBox, MAX_HP, exitShooter } from './shooter'

const SENS_X = 0.0024
const SENS_Y = 0.002
const CAM_DIST = 3.3
const SHOULDER = 0.85
const HEAD = 1.5

export default function ShooterScene() {
  const { camera, gl } = useThree()
  const keys = useRef(new Set())
  const firing = useRef(false)
  if (typeof window !== 'undefined' && window.__arcadeTest) window.__shFire = (v) => (firing.current = v) // 자동 테스트용
  const tmp = useMemo(() => ({ f: new THREE.Vector3(), cam: new THREE.Vector3(), look: new THREE.Vector3() }), [])

  // 시야각 넓히기 (끝나면 원래대로)
  useEffect(() => {
    const fov0 = camera.fov
    camera.fov = 70
    camera.updateProjectionMatrix()
    return () => {
      camera.fov = fov0
      camera.updateProjectionMatrix()
    }
  }, [camera])

  // 마우스 · 키보드
  useEffect(() => {
    const el = gl.domElement
    const locked = () => document.pointerLockElement === el
    const onLock = () => useStore.getState().set({ shLocked: locked() })
    const click = (e) => {
      if (!locked()) {
        try {
          const r = el.requestPointerLock()
          if (r && r.catch) r.catch(() => {})
        } catch {}
      }
    }
    const md = (e) => {
      if (!locked() || e.button !== 0) return
      firing.current = true
    }
    const mu = (e) => e.button === 0 && (firing.current = false)
    const mm = (e) => {
      if (!locked()) return
      S.yaw -= e.movementX * SENS_X
      S.pitch = THREE.MathUtils.clamp(S.pitch - e.movementY * SENS_Y, -0.85, 0.65)
    }
    const typingNow = (e) => e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
    const kd = (e) => {
      if (typingNow(e) || useStore.getState().modal) return
      const c = e.code
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyE'].includes(c)) {
        e.preventDefault()
        keys.current.add(c)
      }
      if (c === 'Space') {
        e.preventDefault()
        const p = live.player
        if (!e.repeat && (p.y || 0) <= 0.001 && S.dead <= 0) p.vy = 4.6
      }
      if (c === 'KeyR') startReload()
      if (c === 'Tab') {
        e.preventDefault()
        useStore.getState().set({ shBoard: true })
      }
      if (c === 'KeyF' && !locked()) firing.current = false
    }
    const ku = (e) => {
      keys.current.delete(e.code)
      if (e.code === 'Tab') useStore.getState().set({ shBoard: false })
    }
    const blur = () => (keys.current.clear(), (firing.current = false))
    el.addEventListener('click', click)
    window.addEventListener('mousedown', md)
    window.addEventListener('mouseup', mu)
    window.addEventListener('mousemove', mm)
    window.addEventListener('keydown', kd, true)
    window.addEventListener('keyup', ku, true)
    window.addEventListener('blur', blur)
    document.addEventListener('pointerlockchange', onLock)
    return () => {
      el.removeEventListener('click', click)
      window.removeEventListener('mousedown', md)
      window.removeEventListener('mouseup', mu)
      window.removeEventListener('mousemove', mm)
      window.removeEventListener('keydown', kd, true)
      window.removeEventListener('keyup', ku, true)
      window.removeEventListener('blur', blur)
      document.removeEventListener('pointerlockchange', onLock)
      if (document.pointerLockElement === el) document.exitPointerLock()
    }
  }, [gl])

  // 층이 바뀌면(옥상 등) 자동 종료
  const floor = useStore((s) => s.floor)
  useEffect(() => {
    if (floor !== 'office') exitShooter()
  }, [floor])

  useFrame((_, rawDt) => {
    if (!S.on) return
    const dt = Math.min(rawDt, 0.05)
    const p = live.player
    const k = keys.current
    // 키보드로도 고개 돌리기 (트랙패드 사용자용 Q/E · ←/→)
    if (k.has('KeyQ') || k.has('ArrowLeft')) S.yaw += 2.2 * dt
    if (k.has('KeyE') || k.has('ArrowRight')) S.yaw -= 2.2 * dt
    const f = [Math.sin(S.yaw), Math.cos(S.yaw)]
    const r = [-Math.cos(S.yaw), Math.sin(S.yaw)]
    // 이동
    let mx = 0
    let mz = 0
    if (S.dead <= 0) {
      const fw = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0)
      const st = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0)
      mx = f[0] * fw + r[0] * st
      mz = f[1] * fw + r[1] * st
    }
    const len = Math.hypot(mx, mz)
    if (len > 0) {
      const sp = (k.has('ShiftLeft') || k.has('ShiftRight') ? 5.0 : 3.3) * dt
      const vx = (mx / len) * sp
      const vz = (mz / len) * sp
      if (isFree(p.x + vx, p.z)) p.x += vx
      if (isFree(p.x, p.z + vz)) p.z += vz
    }
    p.rot = S.yaw
    if (live.sh) live.sh.moving = len > 0
    // 카메라 (숄더뷰 · 벽에 막히면 당겨옴)
    const cp = Math.cos(S.pitch)
    const dir = [Math.sin(S.yaw) * cp, Math.sin(S.pitch), Math.cos(S.yaw) * cp]
    const hx = p.x + r[0] * SHOULDER * 0.5
    const hy = (p.y || 0) + HEAD
    const hz = p.z + r[1] * SHOULDER * 0.5
    let cx = p.x - dir[0] * CAM_DIST + r[0] * SHOULDER
    let cy = hy - dir[1] * CAM_DIST + 0.5
    let cz = p.z - dir[2] * CAM_DIST + r[1] * SHOULDER
    const t = firstBlock(hx, hy, hz, cx, Math.max(0.3, cy), cz, true)
    if (t !== null) {
      const tt = Math.max(0.15, t - 0.08)
      cx = hx + (cx - hx) * tt
      cy = hy + (cy - hy) * tt
      cz = hz + (cz - hz) * tt
    }
    cy = Math.max(0.35, cy)
    camera.position.set(cx, cy, cz)
    tmp.look.set(cx + dir[0] * 10, cy + dir[1] * 10, cz + dir[2] * 10)
    camera.lookAt(tmp.look)
    // 발사 (조준점이 가리키는 곳으로)
    if (firing.current && S.dead <= 0) {
      const camDist = Math.hypot(cx - p.x, cz - p.z) + 0.3
      const ax = cx + dir[0] * camDist
      const ay = cy + dir[1] * camDist
      const az = cz + dir[2] * camDist
      const far = 40
      const bx = cx + dir[0] * far
      const by = cy + dir[1] * far
      const bz = cz + dir[2] * far
      let tHit = firstBlock(ax, ay, az, bx, by, bz)
      for (const b of S.bots) {
        if (b.dead > 0) continue
        const tb = segBox(ax, ay, az, bx, by, bz, bodyBox(b.x, b.z))
        if (tb !== null && (tHit === null || tb < tHit)) tHit = tb
      }
      const rs = useStore.getState().remotes
      for (const sk in useStore.getState().shPlayers || {}) {
        const rr = rs[sk]
        if (!rr) continue
        const tb = segBox(ax, ay, az, bx, by, bz, bodyBox(rr.x, rr.z, rr.y || 0))
        if (tb !== null && (tHit === null || tb < tHit)) tHit = tb
      }
      const tt = tHit === null ? 1 : tHit
      const aim = { x: ax + (bx - ax) * tt, y: ay + (by - ay) * tt, z: az + (bz - az) * tt }
      const muzzle = { x: p.x + r[0] * 0.3 + f[0] * 0.45, y: (p.y || 0) + 1.12, z: p.z + r[1] * 0.3 + f[1] * 0.45 }
      fire(muzzle, aim)
    }
    stepWorld(dt)
  })

  return (
    <group>
      <Projectiles />
      <Splashes />
      <MyGun />
      <Bots />
      <RemoteShooters />
    </group>
  )
}

/* ───────── 물줄기 (공용 풀) ───────── */
const POOL = 80
function Projectiles() {
  const refs = useRef([])
  useFrame(() => {
    for (let i = 0; i < POOL; i++) {
      const m = refs.current[i]
      if (!m) continue
      const pr = S.proj[i]
      m.visible = !!pr
      if (!pr) continue
      m.position.set(pr.x, pr.y, pr.z)
      // 날아가는 방향으로 길쭉하게
      const sp = Math.hypot(pr.vx, pr.vy, pr.vz) || 1
      m.lookAt(pr.x + pr.vx / sp, pr.y + pr.vy / sp, pr.z + pr.vz / sp)
    }
  })
  return Array.from({ length: POOL }, (_, i) => (
    <mesh key={i} ref={(m) => (refs.current[i] = m)} visible={false} scale={[1, 1, 2.6]}>
      <sphereGeometry args={[0.055, 8, 6]} />
      <meshStandardMaterial color="#4dabf7" emissive="#1c7ed6" emissiveIntensity={0.3} transparent opacity={0.85} roughness={0.1} />
    </mesh>
  ))
}
function Splashes() {
  const refs = useRef([])
  useFrame(() => {
    for (let i = 0; i < 24; i++) {
      const m = refs.current[i]
      if (!m) continue
      const s = S.splash[S.splash.length - 1 - i]
      m.visible = !!s
      if (!s) continue
      const k = 1 - s.t / 0.45
      m.position.set(s.x, s.y, s.z)
      m.scale.setScalar((s.big ? 0.5 : 0.25) + k * (s.big ? 0.6 : 0.35))
      m.material.opacity = 0.8 * (1 - k)
    }
  })
  return Array.from({ length: 24 }, (_, i) => (
    <mesh key={i} ref={(m) => (refs.current[i] = m)} visible={false}>
      <icosahedronGeometry args={[0.5, 1]} />
      <meshStandardMaterial color="#a5d8ff" transparent opacity={0.6} roughness={0.1} depthWrite={false} />
    </mesh>
  ))
}

/* ───────── 물총 모형 ───────── */
export function WaterGun({ color = '#ffd43b' }) {
  return (
    <group>
      <mesh position={[0, 0, 0.12]}>
        <boxGeometry args={[0.08, 0.1, 0.36]} />
        <meshStandardMaterial color={color} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.1, 0.05]}>
        <cylinderGeometry args={[0.055, 0.055, 0.14, 12]} />
        <meshStandardMaterial color="#74c0fc" transparent opacity={0.8} />
      </mesh>
      <mesh position={[0, 0, 0.34]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.018, 0.022, 0.12, 8]} />
        <meshStandardMaterial color="#ff6b6b" />
      </mesh>
      <mesh position={[0, -0.09, 0.02]} rotation={[0.3, 0, 0]}>
        <boxGeometry args={[0.06, 0.13, 0.06]} />
        <meshStandardMaterial color="#495057" />
      </mesh>
    </group>
  )
}
function MyGun() {
  const g = useRef()
  useFrame(() => {
    const p = live.player
    if (!g.current) return
    const r = [-Math.cos(S.yaw), Math.sin(S.yaw)]
    const f = [Math.sin(S.yaw), Math.cos(S.yaw)]
    g.current.position.set(p.x + r[0] * 0.26 + f[0] * 0.2, (p.y || 0) + 1.05, p.z + r[1] * 0.26 + f[1] * 0.2)
    g.current.rotation.set(-S.pitch * 0.6, S.yaw, 0, 'YXZ')
    g.current.visible = S.dead <= 0
  })
  return (
    <group ref={g}>
      <WaterGun />
    </group>
  )
}

/* ───────── 🤖 물총봇 ───────── */
function Bots() {
  const [n, setN] = useState(S.bots.length)
  useEffect(() => {
    const t = setInterval(() => S.bots.length !== n && setN(S.bots.length), 500)
    return () => clearInterval(t)
  }, [n])
  return S.bots.map((b) => <Bot key={b.id} b={b} />)
}
function Bot({ b }) {
  const g = useRef()
  const anim = useRef({ moving: false, sitting: false })
  const bar = useRef()
  const [down, setDown] = useState(false)
  useFrame(() => {
    if (!g.current) return
    g.current.position.set(b.x, 0, b.z)
    g.current.rotation.y = b.rot
    anim.current.moving = b.moving
    const isDown = b.dead > 0
    if (isDown !== down) setDown(isDown)
    g.current.visible = !isDown
    if (bar.current) bar.current.style.width = Math.max(0, (b.hp / 60) * 100) + '%'
    // 맞으면 잠깐 하얗게 반짝 · 흔들
    const h = performance.now() - b.hurt
    g.current.position.y = h < 160 ? 0.05 : 0
  })
  return (
    <group ref={g}>
      <Character anim={anim} shirt={b.color} pants="#343a40" hair="short" />
      <mesh position={[0, 1.62, 0]}>
        <cylinderGeometry args={[0.2, 0.22, 0.1, 14]} />
        <meshStandardMaterial color={b.color} />
      </mesh>
      <group position={[0.24, 1.0, 0.25]}>
        <WaterGun color={b.color} />
      </group>
      {!down && (
        <Html position={[0, 2.05, 0]} center distanceFactor={9} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className="sh-tag bot">
            <span>🤖 {b.name}</span>
            <i>
              <b ref={bar} />
            </i>
          </div>
        </Html>
      )}
    </group>
  )
}

/* ───────── 다른 접속자: 물총 + HP 바 ───────── */
function RemoteShooters() {
  const players = useStore((s) => s.shPlayers) || {}
  const remotes = useStore((s) => s.remotes)
  return Object.entries(players)
    .filter(([sk]) => remotes[sk] && (remotes[sk].floor || 'office') === 'office')
    .map(([sk, pl]) => <RemoteGun key={sk} sk={sk} pl={pl} />)
}
function RemoteGun({ sk, pl }) {
  const g = useRef()
  const pos = useRef(null)
  useFrame((_, dt) => {
    const r = useStore.getState().remotes[sk]
    if (!r || !g.current) return
    if (!pos.current) pos.current = { x: r.x, z: r.z }
    pos.current.x = THREE.MathUtils.damp(pos.current.x, r.x, 12, dt)
    pos.current.z = THREE.MathUtils.damp(pos.current.z, r.z, 12, dt)
    g.current.position.set(pos.current.x, r.y || 0, pos.current.z)
    g.current.rotation.y = r.rot || 0
  })
  return (
    <group ref={g}>
      <group position={[0.26, 1.05, 0.2]}>
        <WaterGun color="#ff8787" />
      </group>
      <Html position={[0, 2.62, 0]} center distanceFactor={9} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div className={'sh-tag' + (pl.hp <= 0 ? ' down' : '')}>
          <span>
            🔫 {pl.n} · {pl.k}킬
          </span>
          <i>
            <b style={{ width: Math.max(0, (pl.hp / MAX_HP) * 100) + '%' }} />
          </i>
        </div>
      </Html>
    </group>
  )
}
