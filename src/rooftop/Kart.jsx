// 🏎️ v19 · 스카이 카트 — 건물 둘레 하늘에 떠 있는 레일 트랙 타임어택 (3바퀴)
//   W/↑ 가속 · S/↓ 브레이크 · A·D/←→ 핸들 · Shift 드리프트(게이지가 차면 놓을 때 부스터!) · ESC 그만하기
//   /kart_times/{id} { by, ms(3바퀴 합계), lap(최고 랩), at } → 사내 TOP 3 (사람별 최고 기록)
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from '../store'
import { dbOn, dbSet, newKey } from '../db'
import { ROOF_SPOTS } from './layout'

export const LAPS = 3
const HALF = 2.2 // 도로 반폭
const VMAX = 21
const VBOOST = 28
// 트랙 기준점 (건물 바깥 하늘을 한 바퀴 · 오르막 · 내리막 · S자 커브)
const PTS = [
  [32.2, 2.0, 6], [33, 2.6, -1.5], [28.5, 3.6, -8], [20, 5.2, -10], [12, 6.2, -8.2], [4.5, 5.0, -10.2], [-3.2, 3.6, -7],
  [-7.2, 2.6, 0], [-5, 1.6, 6.5], [-8.4, 2.6, 13], [-2, 4.2, 17.5], [6, 3.0, 14], [12, 1.6, 18.2], [19, 2.6, 14], [26, 3.6, 17.5], [33.5, 2.6, 13],
]
export const curve = new THREE.CatmullRomCurve3(PTS.map((p) => new THREE.Vector3(...p)), true, 'centripetal')
export const TRACK_LEN = curve.getLength()
const BOOST_PADS = [0.12, 0.47, 0.78] // 트랙 비율 위치
const UP = new THREE.Vector3(0, 1, 0)

// 트랙 위 위치 · 방향 (s = 출발선부터 거리)
const _p = new THREE.Vector3()
const _t = new THREE.Vector3()
const _n = new THREE.Vector3()
function frameAt(s) {
  const u = (((s / TRACK_LEN) % 1) + 1) % 1
  curve.getPointAt(u, _p)
  curve.getTangentAt(u, _t)
  _n.crossVectors(UP, _t).normalize() // 왼쪽 방향
  return { p: _p, t: _t, n: _n }
}

/* ───────── 기록 ───────── */
let started = false
export function initKart() {
  if (started) return
  started = true
  dbOn(
    'kart_times',
    (v) => {
      const best = new Map()
      for (const e of Object.values(v || {})) {
        if (!e || typeof e.ms !== 'number' || e.ms < 10000 || e.ms > 600000 || typeof e.by !== 'string' || !e.by) continue
        const cur = best.get(e.by)
        if (!cur || e.ms < cur.ms) best.set(e.by, { by: e.by.slice(0, 30), ms: e.ms, lap: typeof e.lap === 'number' ? e.lap : 0, at: e.at || 0 })
      }
      useStore.getState().set({ kartRank: [...best.values()].sort((a, b) => a.ms - b.ms) })
    },
    { last: 300 }
  )
}
export const fmtMs = (ms) => {
  if (!isFinite(ms) || ms <= 0) return '--:--.--'
  const m = Math.floor(ms / 60000)
  const s = Math.floor((ms % 60000) / 1000)
  const c = Math.floor((ms % 1000) / 10)
  return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`
}

/* ───────── 레이스 상태 (프레임마다 바뀌는 값) ───────── */
export const race = { on: false, phase: 'idle', s: 0, v: 0, l: 0, steer: 0, lap: 1, t0: 0, lapT0: 0, laps: [], boostT: 0, drift: false, gauge: 0, bumpT: 0, keys: new Set(), yaw: 0 }
export function startRace() {
  Object.assign(race, { on: true, phase: 'count', s: 0, v: 0, l: 0, steer: 0, lap: 1, t0: performance.now() + 3000, lapT0: performance.now() + 3000, laps: [], boostT: 0, drift: false, gauge: 0, padHit: -1 })
  race.keys.clear()
  const p = live.player
  p.activity = { kind: 'kart', spot: 'kart', t0: performance.now() }
  p.sitting = false
  useStore.getState().set({ roofAct: 'kart', roofMode: 'kart', kartHud: { phase: 'count', n: 3 } })
  beep(440, 0.15)
}
export function quitRace() {
  race.on = false
  race.phase = 'idle'
  const p = live.player
  p.activity = null
  p.y = 0
  p.vy = 0
  const st = ROOF_SPOTS.kart.stand
  p.x = st.x
  p.z = st.z
  p.rot = -Math.PI / 2
  engine(0)
  useStore.getState().set({ roofAct: null, roofMode: null, kartHud: null })
}
async function saveTime(ms, lap) {
  const me = useStore.getState().me
  if (!me) return
  await dbSet(`kart_times/${newKey()}`, { by: `${me.name} ${me.title || ''}`.trim().slice(0, 30), ms: Math.round(ms), lap: Math.round(lap), at: Date.now() })
}

/* ───────── 소리 ───────── */
let ac = null
let eng = null
const actx = () => (ac ||= new (window.AudioContext || window.webkitAudioContext)())
function beep(f, d, type = 'square', vol = 0.12) {
  try {
    const c = actx()
    const t = c.currentTime + 0.01
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = type
    o.frequency.value = f
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(g).connect(c.destination)
    o.start(t)
    o.stop(t + d + 0.02)
  } catch {}
}
function engine(speed) {
  try {
    const c = actx()
    if (!eng && speed > 0) {
      const o = c.createOscillator()
      const g = c.createGain()
      const f = c.createBiquadFilter()
      o.type = 'sawtooth'
      f.type = 'lowpass'
      f.frequency.value = 700
      g.gain.value = 0
      o.connect(f).connect(g).connect(c.destination)
      o.start()
      eng = { o, g }
    }
    if (!eng) return
    if (speed <= 0) {
      eng.g.gain.setTargetAtTime(0, c.currentTime, 0.1)
      const e = eng
      eng = null
      setTimeout(() => e.o.stop(), 500)
      return
    }
    eng.o.frequency.setTargetAtTime(55 + speed * 6, c.currentTime, 0.05)
    eng.g.gain.setTargetAtTime(0.035 + Math.min(0.04, speed * 0.002), c.currentTime, 0.05)
  } catch {}
}

/* ───────── 🏎️ 카트 모델 ───────── */
export function KartModel({ color = '#fa5252', boosting = false }) {
  const flame = useRef()
  useFrame(({ clock }) => {
    if (flame.current) {
      flame.current.visible = typeof boosting === 'function' ? boosting() : boosting
      flame.current.scale.setScalar(0.8 + Math.sin(clock.elapsedTime * 40) * 0.25)
    }
  })
  return (
    <group>
      <mesh position={[0, 0.22, 0]} castShadow>
        <boxGeometry args={[0.95, 0.22, 1.5]} />
        <meshStandardMaterial color={color} metalness={0.3} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.36, 0.45]} castShadow>
        <boxGeometry args={[0.8, 0.12, 0.45]} />
        <meshStandardMaterial color="#212529" />
      </mesh>
      {/* 스포일러 */}
      <mesh position={[0, 0.55, -0.68]}>
        <boxGeometry args={[1.0, 0.05, 0.22]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {[-0.35, 0.35].map((x) => (
        <mesh key={x} position={[x, 0.42, -0.68]}>
          <boxGeometry args={[0.05, 0.22, 0.05]} />
          <meshStandardMaterial color="#343a40" />
        </mesh>
      ))}
      {/* 바퀴 */}
      {[[-0.52, 0.5], [0.52, 0.5], [-0.52, -0.5], [0.52, -0.5]].map(([x, z]) => (
        <mesh key={x + ',' + z} position={[x, 0.16, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 0.16, 14]} />
          <meshStandardMaterial color="#212529" />
        </mesh>
      ))}
      <mesh ref={flame} position={[0, 0.24, -0.88]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <coneGeometry args={[0.16, 0.5, 10]} />
        <meshBasicMaterial color="#4dabf7" transparent opacity={0.85} />
      </mesh>
    </group>
  )
}

/* ───────── 🛤️ 하늘 레일 트랙 ───────── */
export function SkyTrack() {
  const timeMode = useStore((s) => s.timeMode)
  const night = timeMode !== 'day'
  const { road, railL, railR, posts, pads, gate } = useMemo(() => {
    const N = 360
    const pos = []
    const uv = []
    const idx = []
    for (let i = 0; i <= N; i++) {
      const s = (i / N) * TRACK_LEN
      const { p, n } = frameAt(s)
      pos.push(p.x + n.x * HALF, p.y, p.z + n.z * HALF, p.x - n.x * HALF, p.y, p.z - n.z * HALF)
      uv.push(0, s / 4, 1, s / 4)
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    const rail = (side) => {
      const pts = []
      for (let i = 0; i <= 240; i++) {
        const { p, n } = frameAt((i / 240) * TRACK_LEN)
        pts.push(new THREE.Vector3(p.x + n.x * (HALF + 0.05) * side, p.y + 0.35, p.z + n.z * (HALF + 0.05) * side))
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 480, 0.06, 6, true)
    }
    const posts = []
    for (let i = 0; i < 40; i++) {
      const { p } = frameAt((i / 40) * TRACK_LEN)
      posts.push([p.x, p.y, p.z])
    }
    const pads = BOOST_PADS.map((u) => {
      const { p, t } = frameAt(u * TRACK_LEN)
      return { x: p.x, y: p.y + 0.02, z: p.z, yaw: Math.atan2(t.x, t.z) }
    })
    const f = frameAt(0)
    const gate = { x: f.p.x, y: f.p.y, z: f.p.z, yaw: Math.atan2(f.t.x, f.t.z) }
    return { road: g, railL: rail(1), railR: rail(-1), posts, pads, gate }
  }, [])
  const roadTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 128
    const g = c.getContext('2d')
    g.fillStyle = '#3b4252'
    g.fillRect(0, 0, 128, 128)
    g.fillStyle = '#ffffff'
    g.fillRect(60, 10, 8, 50)
    g.fillStyle = '#ff6b6b'
    g.fillRect(0, 0, 8, 64)
    g.fillRect(120, 64, 8, 64)
    g.fillStyle = '#ffffff'
    g.fillRect(0, 64, 8, 64)
    g.fillRect(120, 0, 8, 64)
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  const padMat = useRef()
  useFrame(({ clock }) => {
    if (padMat.current) padMat.current.emissiveIntensity = 0.8 + Math.sin(clock.elapsedTime * 6) * 0.5
  })
  return (
    <group>
      <mesh geometry={road} receiveShadow>
        <meshStandardMaterial map={roadTex} side={THREE.DoubleSide} roughness={0.7} />
      </mesh>
      {[railL, railR].map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color={i ? '#74c0fc' : '#f783ac'} emissive={i ? '#4dabf7' : '#f06595'} emissiveIntensity={night ? 1.4 : 0.5} />
        </mesh>
      ))}
      {/* 레일을 잡아 주는 빛나는 받침 (하늘에 떠 있는 느낌) */}
      {posts.map(([x, y, z], i) => (
        <mesh key={i} position={[x, y - 0.18, z]}>
          <cylinderGeometry args={[0.5, 0.15, 0.3, 8]} />
          <meshStandardMaterial color="#e9ecef" emissive="#a5d8ff" emissiveIntensity={night ? 1 : 0.25} />
        </mesh>
      ))}
      {pads.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, p.z]} rotation={[-Math.PI / 2, 0, -p.yaw]}>
          <planeGeometry args={[2.6, 1.6]} />
          <meshStandardMaterial ref={i === 0 ? padMat : undefined} color="#ffd43b" emissive="#ffa94d" emissiveIntensity={1} transparent opacity={0.9} />
        </mesh>
      ))}
      {/* 출발 게이트 */}
      <group position={[gate.x, gate.y, gate.z]} rotation={[0, gate.yaw, 0]}>
        {[-HALF - 0.3, HALF + 0.3].map((x) => (
          <mesh key={x} position={[x, 1.4, 0]}>
            <boxGeometry args={[0.25, 2.8, 0.25]} />
            <meshStandardMaterial color="#212529" />
          </mesh>
        ))}
        <mesh position={[0, 2.9, 0]}>
          <boxGeometry args={[HALF * 2 + 0.9, 0.5, 0.25]} />
          <meshStandardMaterial color="#fa5252" emissive="#fa5252" emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[HALF * 2, 0.6]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>
  )
}

/* ───────── 🏁 옥상 카트 정류장 ───────── */
export function KartStation({ onClick, ptr }) {
  const s = ROOF_SPOTS.kart
  return (
    <group position={[s.x, 0, s.z]} onClick={onClick} {...ptr}>
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[1.4, 0.12, 1.05]} />
        <meshStandardMaterial color="#495057" />
      </mesh>
      <group position={[0, 0.12, 0]} rotation={[0, -Math.PI / 2, 0]} scale={0.85}>
        <KartModel color="#fa5252" />
      </group>
      {/* 체크무늬 깃발 */}
      <mesh position={[0.62, 0.9, -0.45]}>
        <cylinderGeometry args={[0.025, 0.025, 1.8]} />
        <meshStandardMaterial color="#adb5bd" />
      </mesh>
      <mesh position={[0.62, 1.55, -0.2]}>
        <planeGeometry args={[0.5, 0.36]} />
        <meshStandardMaterial color="#ffffff" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0.622, 1.55, -0.2]}>
        <planeGeometry args={[0.25, 0.18]} />
        <meshStandardMaterial color="#212529" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.6, 0]} visible={false}>
        <boxGeometry args={[1.5, 1.3, 1.2]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  )
}

/* ───────── 🕹️ 운전 (내 카트) + 추격 카메라 ───────── */
export function KartDriver() {
  const { camera } = useThree()
  const mode = useStore((s) => s.roofMode)
  const me = useStore((s) => s.me)
  const mine = useRef()
  const look = useRef(new THREE.Vector3())
  const lastHud = useRef(0)
  useEffect(() => {
    if (mode !== 'kart') return
    const KM = { KeyW: 'up', ArrowUp: 'up', KeyS: 'dn', ArrowDown: 'dn', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'drift', ShiftRight: 'drift', Space: 'drift' }
    const down = (e) => {
      if (e.code === 'Escape') return quitRace()
      const k = KM[e.code]
      if (!k) return
      e.preventDefault()
      e.stopImmediatePropagation()
      race.keys.add(k)
    }
    const up = (e) => {
      const k = KM[e.code]
      if (!k) return
      race.keys.delete(k)
      if (k === 'drift') releaseDrift()
    }
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    return () => {
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up, true)
      engine(0)
    }
  }, [mode])
  useFrame((_, rawDt) => {
    if (mode !== 'kart' || !race.on) return
    const dt = Math.min(rawDt, 0.05)
    const now = performance.now()
    const st = useStore.getState()
    // ⏱️ 카운트다운
    if (race.phase === 'count') {
      const left = Math.ceil((race.t0 - now) / 1000)
      if (left <= 0) {
        race.phase = 'race'
        race.lapT0 = now
        race.t0 = now
        beep(880, 0.35)
      } else if (!st.kartHud || st.kartHud.n !== left) {
        st.set({ kartHud: { phase: 'count', n: left } })
        beep(440, 0.15)
      }
    }
    const k = race.keys
    const racing = race.phase === 'race'
    // 🚀 가속 · 감속
    const boosting = race.boostT > now
    const vmax = boosting ? VBOOST : VMAX
    if (racing && k.has('up')) race.v += (boosting ? 22 : 11) * dt
    else if (racing && k.has('dn')) race.v -= 18 * dt
    race.v -= race.v * (k.has('up') ? 0.12 : 0.6) * dt
    if (boosting) race.v = Math.max(race.v, VBOOST * 0.9)
    race.v = THREE.MathUtils.clamp(race.v, -4, vmax)
    if (race.phase === 'done') race.v *= Math.exp(-2 * dt)
    // 🌀 커브: 빠를수록 바깥으로 밀림 · 핸들로 버티기 · 드리프트하면 덜 밀리고 게이지 충전
    const a = frameAt(race.s)
    const t1 = a.t.clone()
    const b = frameAt(race.s + 3)
    const turn = Math.atan2(t1.x * b.t.z - t1.z * b.t.x, t1.x * b.t.x + t1.z * b.t.z) / 3 // 왼쪽(+) 곡률
    const steerIn = (k.has('l') ? 1 : 0) - (k.has('r') ? 1 : 0)
    race.steer = THREE.MathUtils.damp(race.steer, steerIn, 10, dt)
    race.drift = racing && k.has('drift') && Math.abs(race.steer) > 0.3 && race.v > 10
    if (race.drift) race.gauge = Math.min(1, race.gauge + dt * 0.55)
    const push = -turn * race.v * race.v * 0.045 * (race.drift ? 0.35 : 1)
    race.l += (race.steer * (3.2 + race.v * 0.12) + push) * dt
    if (Math.abs(race.l) > HALF - 0.55) {
      race.l = Math.sign(race.l) * (HALF - 0.55)
      if (Math.abs(race.v) > 6) {
        race.v *= Math.pow(0.35, dt)
        if (now - race.bumpT > 350) {
          race.bumpT = now
          beep(120, 0.08, 'sawtooth', 0.08)
        }
      }
    }
    // 앞으로
    const prevS = race.s
    race.s += race.v * dt
    // ⚡ 부스터 발판
    BOOST_PADS.forEach((u, i) => {
      const ps = u * TRACK_LEN
      const lapS = ((race.s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN
      const prevLapS = ((prevS % TRACK_LEN) + TRACK_LEN) % TRACK_LEN
      if (racing && prevLapS < ps && lapS >= ps && Math.abs(race.l) < 1.4) {
        race.boostT = now + 1300
        beep(1200, 0.2, 'triangle', 0.1)
      }
    })
    // 🏁 한 바퀴
    if (racing && Math.floor(race.s / TRACK_LEN) >= race.lap) {
      const lapMs = now - race.lapT0
      race.laps.push(lapMs)
      race.lapT0 = now
      race.lap += 1
      beep(660, 0.12)
      beep(990, 0.2)
      if (race.lap > LAPS) {
        race.phase = 'done'
        const total = now - race.t0
        const bestLap = Math.min(...race.laps)
        saveTime(total, bestLap).catch((e) => console.warn(e))
        st.set({ kartHud: { phase: 'done', total, laps: [...race.laps], best: bestLap } })
      }
    }
    if (race.s < 0) race.s = 0
    // 위치 · 방향
    const f = frameAt(race.s)
    const yaw = Math.atan2(f.t.x, f.t.z) + (race.drift ? race.steer * 0.45 : race.steer * 0.12)
    race.yaw = THREE.MathUtils.lerp(race.yaw || yaw, yaw, 1 - Math.exp(-12 * dt))
    const p = live.player
    p.x = f.p.x + f.n.x * race.l
    p.z = f.p.z + f.n.z * race.l
    p.y = f.p.y + 0.18
    p.rot = race.yaw
    if (mine.current) {
      mine.current.position.set(p.x, f.p.y, p.z)
      mine.current.rotation.set(-Math.asin(f.t.y) * 0.9, race.yaw, -race.steer * 0.08, 'YXZ')
    }
    engine(Math.abs(race.v))
    // 📷 추격 카메라
    const back = new THREE.Vector3(-f.t.x, 0, -f.t.z).normalize()
    const want = new THREE.Vector3(p.x + back.x * 6.2, f.p.y + 2.6, p.z + back.z * 6.2)
    camera.position.lerp(want, 1 - Math.exp(-6 * dt))
    const fov = 55 + Math.min(14, Math.abs(race.v) * 0.45) + (boosting ? 6 : 0)
    if (Math.abs(camera.fov - fov) > 0.1) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, fov, 1 - Math.exp(-4 * dt))
      camera.updateProjectionMatrix()
    }
    look.current.lerp(new THREE.Vector3(p.x + f.t.x * 5, f.p.y + 0.8, p.z + f.t.z * 5), 1 - Math.exp(-10 * dt))
    camera.lookAt(look.current)
    // HUD (초당 10번)
    if (now - lastHud.current > 100 && race.phase !== 'count') {
      lastHud.current = now
      if (race.phase === 'race')
        st.set({ kartHud: { phase: 'race', lap: Math.min(race.lap, LAPS), time: now - race.t0, lapTime: now - race.lapT0, kmh: Math.round(Math.abs(race.v) * 7.2), gauge: race.gauge, drift: race.drift, boost: boosting, laps: [...race.laps] } })
    }
  })
  useEffect(
    () => () => {
      // 카메라 화각 원래대로
      camera.fov = 55
      camera.updateProjectionMatrix()
    },
    [mode]
  )
  if (mode !== 'kart') return null
  return (
    <group ref={mine}>
      <KartModel color={(me && me.shirt) || '#fa5252'} boosting={() => race.boostT > performance.now()} />
    </group>
  )
}
function releaseDrift() {
  if (race.gauge >= 0.5 && race.phase === 'race') {
    race.boostT = performance.now() + 500 + race.gauge * 900
    beep(1000, 0.18, 'triangle', 0.1)
  }
  race.gauge = 0
}

/* ───────── HUD · 출발 창 (화면) ───────── */
export function KartHUD() {
  const hud = useStore((s) => s.kartHud)
  const rank = useStore((s) => s.kartRank)
  const me = useStore((s) => s.me)
  if (!hud) return null
  const myBest = me ? rank.find((r) => r.by.startsWith(me.name)) : null
  return (
    <div className="kart-hud">
      {hud.phase === 'count' && <div className="kh-count">{hud.n}</div>}
      {hud.phase === 'race' && (
        <>
          <div className="kh-top">
            <div className="kh-lap">
              LAP <b>{hud.lap}</b>/{LAPS}
            </div>
            <div className="kh-time">{fmtMs(hud.time)}</div>
            <div className="kh-laps">
              {hud.laps.map((l, i) => (
                <span key={i}>
                  {i + 1}랩 {fmtMs(l)}
                </span>
              ))}
              {myBest && <span className="best">🏆 내 최고 {fmtMs(myBest.ms)}</span>}
            </div>
          </div>
          <div className="kh-bottom">
            <div className="kh-speed">
              <b>{hud.kmh}</b> km/h
            </div>
            <div className={'kh-gauge' + (hud.gauge >= 0.5 ? ' ready' : '')}>
              <i style={{ width: `${Math.round(hud.gauge * 100)}%` }} />
              <span>{hud.boost ? '🚀 부스터!' : hud.drift ? '💨 드리프트 중…' : hud.gauge >= 0.5 ? 'Shift를 놓으면 부스터!' : '드리프트 게이지'}</span>
            </div>
          </div>
          <div className="kh-help">W/↑ 가속 · S/↓ 브레이크 · A·D/←→ 핸들 · Shift 드리프트 · ESC 그만하기</div>
        </>
      )}
      {hud.phase === 'done' && (
        <div className="kh-done">
          <h3>🏁 완주!</h3>
          <div className="kh-total">{fmtMs(hud.total)}</div>
          <div className="kh-laps">
            {hud.laps.map((l, i) => (
              <span key={i} className={l === hud.best ? 'best' : ''}>
                {i + 1}랩 {fmtMs(l)}
              </span>
            ))}
          </div>
          {myBest && hud.total <= myBest.ms + 1 ? <div className="kh-new">🎉 개인 최고 기록!</div> : myBest ? <div className="dim">내 최고 기록 {fmtMs(myBest.ms)}</div> : null}
          <KartRanking rank={rank} />
          <div className="kh-btns">
            <button className="ghost" onClick={quitRace}>
              그만하기
            </button>
            <button className="go" onClick={startRace}>
              🏎️ 다시 달리기
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
export function KartRanking({ rank }) {
  return (
    <div className="rk">
      <div className="rk-t">🏆 스카이 카트 명예의 전당 (3바퀴)</div>
      {[0, 1, 2].map((i) => {
        const r = rank[i]
        return (
          <div key={i} className="rk-row">
            <span className="m">{['🥇', '🥈', '🥉'][i]}</span>
            <span className="n">{r ? r.by : '아직 기록이 없어요'}</span>
            <b>{r ? fmtMs(r.ms) : ''}</b>
          </div>
        )
      })}
    </div>
  )
}
export function KartStartModal({ onClose }) {
  const rank = useStore((s) => s.kartRank)
  const others = useStore((s) => Object.values(s.remotes).filter((r) => r.floor === 'rooftop' && r.act === 'kart').length)
  return (
    <div className="kart-start">
      <h2>🏎️ 스카이 카트</h2>
      <p className="sub">건물 둘레 하늘 레일을 3바퀴! 가장 빠른 기록이 사내 명예의 전당에 올라가요. {others > 0 ? `지금 ${others}명이 달리는 중 🔥` : ''}</p>
      <ul className="kart-keys">
        <li>
          <b>W / ↑</b> 가속 · <b>S / ↓</b> 브레이크
        </li>
        <li>
          <b>A·D / ← →</b> 핸들 — 빠를수록 커브에서 바깥으로 밀려요
        </li>
        <li>
          <b>Shift</b> 드리프트 → 게이지가 반 넘게 차면 놓는 순간 🚀 부스터
        </li>
        <li>노란 ⚡ 발판을 밟아도 부스터 · 난간에 부딪히면 감속</li>
      </ul>
      <KartRanking rank={rank} />
      <div className="sheet-foot">
        <button className="ghost" onClick={onClose}>
          닫기
        </button>
        <button
          className="go"
          onClick={() => {
            onClose()
            startRace()
          }}
        >
          🏁 출발!
        </button>
      </div>
    </div>
  )
}
