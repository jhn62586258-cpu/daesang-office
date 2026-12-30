// 🛷 v27 · 빙판 눈썰매 레이싱 (v19 스카이 카트의 겨울 리뉴얼) — 건물 둘레 하늘 얼음 트랙 타임어택 (3바퀴)
//   W/↑ 가속 · S/↓ 브레이크 · A·D/←→ 핸들 · Shift 드리프트(게이지가 차면 놓을 때 부스터!) · ESC 그만하기
//   /kart_times/{id} { by, ms(3바퀴 합계), lap(최고 랩), at } → 사내 TOP 3 (사람별 최고 기록)
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from '../store'
import { dbOn, dbSet, newKey } from '../db'
import { ROOF_SPOTS } from './layout'
import { BULB_MATS } from '../xmas'
import { linkKart, resetPlus, stopPlus, stepPlus, finishPlus, fireSnowball, initGhost, pickGhost, TrackItems, Ghost, PlusHUD, todayStart } from './KartPlus'

export const LAPS = 3
const HALF = 2.2 // 도로 반폭
const VMAX = 21
const VBOOST = 31 // v57 부스터 강화 (28 → 31)
// 트랙 기준점 (건물 바깥 하늘을 한 바퀴 · 오르막 · 내리막 · S자 커브)
const PTS = [
  [32.2, 2.0, 6], [33, 2.6, -1.5], [28.5, 3.6, -8], [20, 5.2, -10], [12, 6.2, -8.2], [4.5, 5.0, -10.2], [-3.2, 3.6, -7],
  [-7.2, 2.6, 0], [-5, 1.6, 6.5], [-8.4, 2.6, 13], [-2, 4.2, 17.5], [6, 3.0, 14], [12, 1.6, 18.2], [19, 2.6, 14], [26, 3.6, 17.5], [33.5, 2.6, 13],
]
export const curve = new THREE.CatmullRomCurve3(PTS.map((p) => new THREE.Vector3(...p)), true, 'centripetal')
export const TRACK_LEN = curve.getLength()
const BOOST_PADS = [0.08, 0.15, 0.24, 0.38, 0.47, 0.57, 0.71, 0.78, 0.88, 0.97] // 트랙 비율 위치 (v57: 10곳으로 늘림 · 화살표 패드)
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
  initGhost()
  dbOn(
    'kart_times',
    (v) => {
      const best = new Map()
      for (const e of Object.values(v || {})) {
        if (!e || typeof e.ms !== 'number' || e.ms < 10000 || e.ms > 600000 || typeof e.by !== 'string' || !e.by) continue
        const cur = best.get(e.by)
        if (!cur || e.ms < cur.ms) best.set(e.by, { by: e.by.slice(0, 30), ms: e.ms, lap: typeof e.lap === 'number' ? e.lap : 0, at: e.at || 0, sled: SLEDS[e.sled] ? e.sled : '' })
      }
      // 🏂 v56 오늘의 랭킹 (오늘 0시 이후 기록 · 사람별 최고)
      const t0 = todayStart()
      const today = new Map()
      for (const e of Object.values(v || {})) {
        if (!e || typeof e.ms !== 'number' || e.ms < 10000 || e.ms > 600000 || typeof e.by !== 'string' || !e.by || !(e.at >= t0)) continue
        const cur = today.get(e.by)
        if (!cur || e.ms < cur.ms) today.set(e.by, { by: e.by.slice(0, 30), ms: e.ms, c: typeof e.c === 'number' ? e.c : 0, at: e.at })
      }
      useStore.getState().set({ kartRank: [...best.values()].sort((a, b) => a.ms - b.ms), kartToday: [...today.values()].sort((a, b) => a.ms - b.ms) })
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
// 🛷 v28 탈것 선택 — 외형 + 소소한 주행 개성
export const SLEDS = {
  rudolph: { e: '🦌', name: '루돌프 썰매', desc: '최고 속도 ↑ · 빨간 코가 반짝', vmax: 22.5, accel: 1.0, grip: 1.0, gauge: 1.0, boost: 1.0 },
  santa: { e: '🎅', name: '산타 썰매', desc: '부스터가 더 오래 · 밸런스형', vmax: 21, accel: 1.0, grip: 1.0, gauge: 1.0, boost: 1.4 },
  classic: { e: '🛷', name: '클래식 나무 눈썰매', desc: '가벼워서 출발 빠름 · 접지력 좋음', vmax: 20.2, accel: 1.35, grip: 1.3, gauge: 0.9, boost: 1.0 },
  penguin: { e: '🐧', name: '펭귄 보드', desc: '잘 미끄러짐 · 드리프트 게이지 빨리 참', vmax: 20.6, accel: 1.1, grip: 0.7, gauge: 1.55, boost: 1.0 },
}
const cfgOf = (k) => SLEDS[k] || SLEDS.santa
export const race = { on: false, phase: 'idle', s: 0, v: 0, l: 0, lv: 0, steer: 0, lap: 1, t0: 0, lapT0: 0, laps: [], boostT: 0, drift: false, gauge: 0, bumpT: 0, keys: new Set(), yaw: 0 }
export function startRace() {
  race.lv = 0
  race.kind = useStore.getState().sledKind || 'santa'
  Object.assign(race, { on: true, phase: 'count', s: 0, v: 0, l: 0, steer: 0, lap: 1, t0: performance.now() + 3000, lapT0: performance.now() + 3000, laps: [], boostT: 0, drift: false, gauge: 0, padHit: -1 })
  race.keys.clear()
  resetPlus(race) // 🏂 v56 코인 · 장애물 · 아이템 · 고스트
  race.ghost = pickGhost()
  const p = live.player
  p.activity = { kind: 'kart', spot: 'kart', t0: performance.now() }
  p.sitting = false
  useStore.getState().set({ roofAct: 'kart', roofMode: 'kart', kartHud: { phase: 'count', n: 3 } })
  beep(440, 0.15)
}
export function quitRace() {
  stopPlus()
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
  await dbSet(`kart_times/${newKey()}`, { by: `${me.name} ${me.title || ''}`.trim().slice(0, 30), ms: Math.round(ms), lap: Math.round(lap), sled: race.kind || 'santa', c: race.coins || 0, at: Date.now() })
}

/* ───────── 소리 ───────── */
setTimeout(() => linkKart({ race, frameAt, TRACK_LEN, beep, spray, KartModel, fmtMs }), 0)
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
  // ❄️ 썰매가 얼음 위를 미끄러지는 '쉬익' 소리 (속도 ↑ = 높고 크게)
  try {
    const c = actx()
    if (!eng && speed > 0) {
      const n = c.sampleRate * 2
      const buf = c.createBuffer(1, n, c.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
      const src = c.createBufferSource()
      src.buffer = buf
      src.loop = true
      const f = c.createBiquadFilter()
      f.type = 'bandpass'
      f.Q.value = 0.8
      f.frequency.value = 600
      const g = c.createGain()
      g.gain.value = 0
      src.connect(f).connect(g).connect(c.destination)
      src.start()
      eng = { o: src, g, f }
    }
    if (!eng) return
    if (speed <= 0) {
      eng.g.gain.setTargetAtTime(0, c.currentTime, 0.1)
      const e = eng
      eng = null
      setTimeout(() => e.o.stop(), 500)
      return
    }
    eng.f.frequency.setTargetAtTime(400 + speed * 70, c.currentTime, 0.05)
    eng.g.gain.setTargetAtTime(0.02 + Math.min(0.06, speed * 0.003), c.currentTime, 0.05)
  } catch {}
}

/* ───────── 🛷 산타 눈썰매 모델 (이름은 호환을 위해 KartModel 유지) ───────── */
function StationSled() {
  const kind = useStore((s) => s.sledKind)
  return <KartModel kind={kind} color="#fa5252" />
}
export function KartModel({ color = '#fa5252', boosting = false, kind = 'santa' }) {
  if (kind === 'classic') return <ClassicSled color={color} boosting={boosting} />
  if (kind === 'penguin') return <PenguinBoard color={color} boosting={boosting} />
  if (kind === 'rudolph')
    return (
      <group>
        <SantaSled color={color} boosting={boosting} />
        <Reindeer />
      </group>
    )
  return <SantaSled color={color} boosting={boosting} />
}
function SnowPlume({ boosting, z = -1.05, y = 0.3 }) {
  const plume = useRef()
  useFrame(({ clock }) => {
    if (plume.current) {
      plume.current.visible = typeof boosting === 'function' ? boosting() : boosting
      const k = 0.85 + Math.sin(clock.elapsedTime * 30) * 0.2
      plume.current.scale.set(k, k, 1 + Math.sin(clock.elapsedTime * 22) * 0.25)
    }
  })
  return (
    <mesh ref={plume} position={[0, y, z]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <coneGeometry args={[0.32, 0.9, 10]} />
      <meshBasicMaterial color="#e7f5ff" transparent opacity={0.75} />
    </mesh>
  )
}
// 🛷 클래식 나무 눈썰매 (낮은 나무판 + 빨간 러너 + 끈)
function ClassicSled({ color, boosting }) {
  return (
    <group>
      {[-0.36, 0.36].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.05, -0.05]}>
            <boxGeometry args={[0.07, 0.05, 1.45]} />
            <meshStandardMaterial color="#c92a2a" />
          </mesh>
          <mesh position={[0, 0.17, 0.66]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.13, 0.03, 6, 12, Math.PI]} />
            <meshStandardMaterial color="#c92a2a" />
          </mesh>
          {[-0.5, 0.1].map((z) => (
            <mesh key={z} position={[0, 0.13, z]}>
              <boxGeometry args={[0.05, 0.14, 0.05]} />
              <meshStandardMaterial color="#8a5a32" />
            </mesh>
          ))}
        </group>
      ))}
      {[-0.45, -0.25, -0.05, 0.15, 0.35].map((z) => (
        <mesh key={z} position={[0, 0.22, z]} castShadow>
          <boxGeometry args={[0.86, 0.045, 0.17]} />
          <meshStandardMaterial color="#c08850" roughness={0.75} />
        </mesh>
      ))}
      <mesh position={[0, 0.25, -0.05]}>
        <boxGeometry args={[0.7, 0.03, 0.55]} />
        <meshStandardMaterial color={color} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.32, 0.72]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.28, 0.012, 6, 16, Math.PI]} />
        <meshStandardMaterial color="#e9ecef" />
      </mesh>
      <SnowPlume boosting={boosting} z={-0.95} y={0.2} />
    </group>
  )
}
// 🐧 펭귄 보드 (스노보드 + 앞에 앉은 펭귄)
function PenguinBoard({ color, boosting }) {
  return (
    <group>
      <mesh position={[0, 0.08, 0]} scale={[1, 1, 1]} castShadow>
        <boxGeometry args={[0.62, 0.06, 1.55]} />
        <meshStandardMaterial color="#1c7ed6" roughness={0.3} metalness={0.2} />
      </mesh>
      {[-0.78, 0.78].map((z) => (
        <mesh key={z} position={[0, z > 0 ? 0.12 : 0.08, z]} scale={[0.31, 0.03, 0.2]} rotation={[z > 0 ? -0.35 : 0, 0, 0]}>
          <sphereGeometry args={[1, 18, 8]} />
          <meshStandardMaterial color="#1c7ed6" roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 0.115, -0.1]}>
        <boxGeometry args={[0.5, 0.012, 0.7]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {/* 펭귄 */}
      <group position={[0, 0.11, 0.62]}>
        <mesh position={[0, 0.22, 0]} scale={[0.2, 0.26, 0.18]} castShadow>
          <sphereGeometry args={[1, 14, 12]} />
          <meshStandardMaterial color="#212529" />
        </mesh>
        <mesh position={[0, 0.2, 0.08]} scale={[0.15, 0.2, 0.12]}>
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, 0.5, 0.02]} scale={0.13} castShadow>
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial color="#212529" />
        </mesh>
        <mesh position={[0, 0.48, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.035, 0.09, 8]} />
          <meshStandardMaterial color="#f59f00" />
        </mesh>
        {[-0.05, 0.05].map((x) => (
          <mesh key={x} position={[x, 0.53, 0.11]} scale={0.018}>
            <sphereGeometry args={[1, 6, 5]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
        ))}
        {[-0.07, 0.07].map((x) => (
          <mesh key={'f' + x} position={[x, 0.01, 0.1]} scale={[0.05, 0.015, 0.07]}>
            <sphereGeometry args={[1, 8, 6]} />
            <meshStandardMaterial color="#f59f00" />
          </mesh>
        ))}
        <mesh position={[0, 0.62, 0]}>
          <coneGeometry args={[0.09, 0.18, 10]} />
          <meshStandardMaterial color="#d6332f" />
        </mesh>
      </group>
      <SnowPlume boosting={boosting} z={-0.95} y={0.12} />
    </group>
  )
}
// 🦌 썰매를 끄는 루돌프 (빨간 코가 반짝)
function Reindeer() {
  const nose = useRef()
  const legs = useRef([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (nose.current) nose.current.material.emissiveIntensity = 1.2 + Math.sin(t * 6) * 0.8
    legs.current.forEach((l, i) => l && (l.rotation.x = Math.sin(t * 12 + i * 1.6) * 0.6))
  })
  const fur = '#8a5a32'
  return (
    <group position={[0, 0, 1.85]}>
      {/* 고삐 */}
      {[-0.3, 0.3].map((x) => (
        <mesh key={x} position={[x * 0.6, 0.6, -0.7]} rotation={[Math.PI / 2 - 0.15, 0, 0]}>
          <cylinderGeometry args={[0.01, 0.01, 1.1, 4]} />
          <meshStandardMaterial color="#c92a2a" />
        </mesh>
      ))}
      <mesh position={[0, 0.62, 0]} scale={[0.18, 0.2, 0.38]} castShadow>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial color={fur} />
      </mesh>
      <mesh position={[0, 0.85, 0.32]} rotation={[0.6, 0, 0]}>
        <cylinderGeometry args={[0.06, 0.08, 0.3, 8]} />
        <meshStandardMaterial color={fur} />
      </mesh>
      <mesh position={[0, 1.0, 0.45]} scale={[0.1, 0.1, 0.15]} castShadow>
        <sphereGeometry args={[1, 12, 10]} />
        <meshStandardMaterial color={fur} />
      </mesh>
      <mesh ref={nose} position={[0, 0.98, 0.6]}>
        <sphereGeometry args={[0.04, 10, 8]} />
        <meshStandardMaterial color="#ff2b2b" emissive="#ff0000" emissiveIntensity={1.4} toneMapped={false} />
      </mesh>
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * 0.05, 1.1, 0.42]}>
          <mesh position={[sx * 0.04, 0.1, 0]} rotation={[0, 0, -sx * 0.4]}>
            <cylinderGeometry args={[0.012, 0.012, 0.22, 5]} />
            <meshStandardMaterial color="#d9c7a3" />
          </mesh>
          <mesh position={[sx * 0.1, 0.16, 0.03]} rotation={[0, 0, -sx * 1.1]}>
            <cylinderGeometry args={[0.01, 0.01, 0.12, 5]} />
            <meshStandardMaterial color="#d9c7a3" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.78, 0.22]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.13, 0.025, 6, 14]} />
        <meshStandardMaterial color="#f2c14e" metalness={0.6} />
      </mesh>
      {[[-0.09, 0.25], [0.09, 0.25], [-0.09, -0.25], [0.09, -0.25]].map(([x, z], i) => (
        <group key={i} ref={(el) => (legs.current[i] = el)} position={[x, 0.5, z]}>
          <mesh position={[0, -0.22, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.45, 6]} />
            <meshStandardMaterial color={fur} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
function SantaSled({ color = '#fa5252', boosting = false }) {
  const plume = useRef()
  useFrame(({ clock }) => {
    if (plume.current) {
      plume.current.visible = typeof boosting === 'function' ? boosting() : boosting
      const k = 0.85 + Math.sin(clock.elapsedTime * 30) * 0.2
      plume.current.scale.set(k, k, 1 + Math.sin(clock.elapsedTime * 22) * 0.25)
    }
  })
  const wood = '#a0703f'
  const red = '#c92a2a'
  const gold = '#f2c14e'
  return (
    <group>
      {/* 썰매 날 (앞이 말려 올라간 금색 러너) */}
      {[-0.4, 0.4].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.05, -0.1]}>
            <boxGeometry args={[0.06, 0.04, 1.5]} />
            <meshStandardMaterial color={gold} metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.2, 0.66]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.16, 0.025, 6, 14, Math.PI * 1.2]} />
            <meshStandardMaterial color={gold} metalness={0.6} roughness={0.3} />
          </mesh>
          {[-0.5, 0, 0.45].map((z) => (
            <mesh key={z} position={[0, 0.14, z]}>
              <boxGeometry args={[0.04, 0.18, 0.04]} />
              <meshStandardMaterial color={gold} metalness={0.5} />
            </mesh>
          ))}
        </group>
      ))}
      {/* 나무 바닥판 */}
      <mesh position={[0, 0.25, -0.05]} castShadow>
        <boxGeometry args={[0.92, 0.07, 1.4]} />
        <meshStandardMaterial color={wood} roughness={0.7} />
      </mesh>
      {/* 산타 썰매 몸통 (빨강 + 금 테두리) */}
      {[-0.46, 0.46].map((x) => (
        <mesh key={x} position={[x, 0.42, -0.08]} castShadow>
          <boxGeometry args={[0.06, 0.3, 1.3]} />
          <meshStandardMaterial color={red} roughness={0.45} />
        </mesh>
      ))}
      <mesh position={[0, 0.5, -0.72]} castShadow>
        <boxGeometry args={[0.98, 0.46, 0.08]} />
        <meshStandardMaterial color={red} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.74, -0.72]}>
        <boxGeometry args={[1.02, 0.05, 0.12]} />
        <meshStandardMaterial color={gold} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.36, 0.62]} rotation={[0.5, 0, 0]}>
        <boxGeometry args={[0.92, 0.3, 0.06]} />
        <meshStandardMaterial color={red} roughness={0.45} />
      </mesh>
      {/* 담요 (내 셔츠 색) + 선물 보따리 */}
      <mesh position={[0, 0.31, 0.15]}>
        <boxGeometry args={[0.8, 0.05, 0.55]} />
        <meshStandardMaterial color={color} roughness={0.9} />
      </mesh>
      <mesh position={[0.22, 0.48, -0.5]} castShadow>
        <sphereGeometry args={[0.2, 10, 8]} />
        <meshStandardMaterial color="#7a4a22" roughness={0.9} />
      </mesh>
      <mesh position={[-0.2, 0.42, -0.52]} rotation={[0, 0.5, 0]}>
        <boxGeometry args={[0.2, 0.2, 0.2]} />
        <meshStandardMaterial color="#2f9e44" />
      </mesh>
      {/* 🚀 부스터 = 뒤로 터지는 눈보라 */}
      <mesh ref={plume} position={[0, 0.3, -1.05]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <coneGeometry args={[0.32, 0.9, 10]} />
        <meshBasicMaterial color="#e7f5ff" transparent opacity={0.75} />
      </mesh>
    </group>
  )
}

/* ───────── 🛤️ 하늘 레일 트랙 ───────── */
export function SkyTrack() {
  const timeMode = useStore((s) => s.timeMode)
  const night = timeMode !== 'day'
  const { road, railL, railR, posts, pads, gate, trees } = useMemo(() => {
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
        pts.push(new THREE.Vector3(p.x + n.x * (HALF + 0.12) * side, p.y + 0.12, p.z + n.z * (HALF + 0.12) * side))
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 480, 0.24, 7, true)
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
    // 🎄 트랙 바깥 눈벽 옆 크리스마스트리 (좌우 번갈아)
    const trees = []
    for (let i = 0; i < 22; i++) {
      const { p, n } = frameAt(((i + 0.5) / 22) * TRACK_LEN)
      const side = i % 2 ? 1 : -1
      trees.push({ x: p.x + n.x * (HALF + 1.15) * side, y: p.y - 0.05, z: p.z + n.z * (HALF + 1.15) * side, s: 0.8 + (i % 3) * 0.18, k: i })
    }
    return { road: g, railL: rail(1), railR: rail(-1), posts, pads, gate, trees }
  }, [])
  const roadTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 128
    const g = c.getContext('2d')
    // ❄️ 반짝이는 파란 빙판 (스케이트 자국 · 얼음 결 · 가장자리 빨강/흰 사탕 줄무늬)
    const gr = g.createLinearGradient(0, 0, 128, 0)
    gr.addColorStop(0, '#8fc9f0')
    gr.addColorStop(0.5, '#c5e8ff')
    gr.addColorStop(1, '#8fc9f0')
    g.fillStyle = gr
    g.fillRect(0, 0, 128, 128)
    g.strokeStyle = 'rgba(255,255,255,0.55)'
    g.lineWidth = 1
    for (let i = 0; i < 14; i++) {
      g.beginPath()
      const x = 12 + Math.random() * 104
      g.moveTo(x, Math.random() * 128)
      g.lineTo(x + (Math.random() - 0.5) * 30, Math.random() * 128)
      g.stroke()
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(255,255,255,${0.5 + Math.random() * 0.5})`
      g.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5)
    }
    g.fillStyle = '#e03131'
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
  // ⏩ v57 화살표 부스터 패드
  const arrowTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 192
    const g = c.getContext('2d')
    g.fillStyle = 'rgba(255,212,59,0.92)'
    g.beginPath()
    g.roundRect(6, 6, 244, 180, 26)
    g.fill()
    g.strokeStyle = '#fff'
    g.lineWidth = 8
    g.stroke()
    g.fillStyle = '#ff6b00'
    for (let k = 0; k < 3; k++) {
      const y = 150 - k * 52
      g.beginPath()
      g.moveTo(48, y)
      g.lineTo(128, y - 44)
      g.lineTo(208, y)
      g.lineTo(208, y - 20)
      g.lineTo(128, y - 64)
      g.lineTo(48, y - 20)
      g.closePath()
      g.fill()
    }
    const t = new THREE.CanvasTexture(c)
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
        <meshStandardMaterial map={roadTex} side={THREE.DoubleSide} roughness={0.12} metalness={0.15} emissive="#5aa9e6" emissiveIntensity={night ? 0.35 : 0.08} />
      </mesh>
      {/* ❄️ 트랙 양옆 눈벽 */}
      {[railL, railR].map((g, i) => (
        <mesh key={i} geometry={g} castShadow>
          <meshStandardMaterial color="#fbfdff" roughness={0.95} emissive="#a5d8ff" emissiveIntensity={night ? 0.35 : 0.05} />
        </mesh>
      ))}
      {/* 트랙을 받치는 떠 있는 눈 섬 + 🎄 트리 */}
      {posts.map(([x, y, z], i) => (
        <mesh key={i} position={[x, y - 0.2, z]}>
          <cylinderGeometry args={[0.55, 0.12, 0.36, 8]} />
          <meshStandardMaterial color="#f1f5fa" emissive="#a5d8ff" emissiveIntensity={night ? 0.8 : 0.15} />
        </mesh>
      ))}
      {trees.map((t, i) => (
        <TrackTree key={i} {...t} />
      ))}
      {pads.map((p, i) => (
        <group key={i} position={[p.x, p.y, p.z]} rotation={[0, p.yaw, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, Math.PI]}>
            <planeGeometry args={[2.8, 2.0]} />
            <meshStandardMaterial ref={i === 0 ? padMat : undefined} map={arrowTex} color="#ffffff" emissive="#ff922b" emissiveIntensity={1} emissiveMap={arrowTex} transparent toneMapped={false} />
          </mesh>
        </group>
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

// 트랙 옆 가벼운 트리 (메시 수를 줄인 버전)
const TT_GREEN = new THREE.MeshStandardMaterial({ color: '#1f6b40', roughness: 0.85, flatShading: true })
const TT_SNOW = new THREE.MeshStandardMaterial({ color: '#fbfdff', roughness: 0.95 })
const TT_ISLE = new THREE.MeshStandardMaterial({ color: '#f1f5fa', roughness: 0.95 })
const TT_STAR = new THREE.MeshStandardMaterial({ color: '#ffd43b', emissive: '#ffb400', emissiveIntensity: 1.5, toneMapped: false })
const TT_RED = new THREE.MeshStandardMaterial({ color: '#d6332f', roughness: 0.3, metalness: 0.4 })
const TT_GOLD = new THREE.MeshStandardMaterial({ color: '#f2c14e', roughness: 0.3, metalness: 0.6 })
function TrackTree({ x, y, z, s, k }) {
  return (
    <group position={[x, y, z]} scale={s}>
      <mesh position={[0, -0.12, 0]} material={TT_ISLE}>
        <cylinderGeometry args={[0.6, 0.15, 0.4, 8]} />
      </mesh>
      <mesh position={[0, 0.75, 0]} material={TT_GREEN}>
        <coneGeometry args={[0.7, 1.1, 8]} />
      </mesh>
      <mesh position={[0, 1.35, 0]} material={TT_GREEN}>
        <coneGeometry args={[0.5, 0.9, 8]} />
      </mesh>
      <mesh position={[0, 1.55, 0]} material={TT_SNOW}>
        <coneGeometry args={[0.3, 0.5, 8]} />
      </mesh>
      <mesh position={[0, 1.95, 0]} material={TT_STAR}>
        <octahedronGeometry args={[0.13]} />
      </mesh>
      {[0, 1, 2, 3, 4].map((j) => {
        const a = j * 1.3 + k
        const yy = 0.45 + (j % 3) * 0.38
        const r = 0.62 - (j % 3) * 0.17
        return <mesh key={j} position={[Math.cos(a) * r, yy, Math.sin(a) * r]} material={j % 2 ? TT_GOLD : TT_RED} scale={0.08}><sphereGeometry args={[1, 8, 6]} /></mesh>
      })}
      {[0, 1, 2, 3, 4, 5].map((j) => {
        const u = j / 6
        const a = u * Math.PI * 4 + k
        const r = 0.68 * (1 - u * 0.8)
        return <mesh key={'b' + j} position={[Math.cos(a) * r, 0.3 + u * 1.3, Math.sin(a) * r]} material={BULB_MATS[(j + k) % BULB_MATS.length]} scale={0.045}><sphereGeometry args={[1, 6, 4]} /></mesh>
      })}
    </group>
  )
}

/* ───────── 🏁 옥상 썰매 정류장 ───────── */
export function KartStation({ onClick, ptr }) {
  const s = ROOF_SPOTS.kart
  return (
    <group position={[s.x, 0, s.z]} onClick={onClick} {...ptr}>
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[1.4, 0.12, 1.05]} />
        <meshStandardMaterial color="#495057" />
      </mesh>
      <group position={[0, 0.12, 0]} rotation={[0, -Math.PI / 2, 0]} scale={0.85}>
        <StationSled />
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
  const snowPts = useRef()
  useEffect(() => {
    if (mode !== 'kart') return
    const KM = { KeyE: 'fire', KeyF: 'fire', KeyW: 'up', ArrowUp: 'up', KeyS: 'dn', ArrowDown: 'dn', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'drift', ShiftRight: 'drift', Space: 'drift' }
    const down = (e) => {
      if (e.code === 'Escape') return quitRace()
      // 🏁 완주 화면에서 Space / Enter = 다시 달리기 (v29)
      if (race.phase === 'done' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault()
        e.stopImmediatePropagation()
        // 드리프트로 Space를 누른 채 골인해도, 잠깐 뒤엔 그대로 다시 달리기
        if (!e.repeat || performance.now() - (race.doneAt || 0) > 700) startRace()
        return
      }
      const k = KM[e.code]
      if (!k) return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (k === 'fire') return void (!e.repeat && fireSnowball()) // ❄️ v56 눈덩이 발사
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
    const cfg = cfgOf(race.kind)
    const vmax = boosting ? VBOOST : cfg.vmax
    if (racing && k.has('up')) race.v += (boosting ? 22 : 11 * cfg.accel) * dt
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
    if (race.drift) race.gauge = Math.min(1, race.gauge + dt * 0.55 * cfg.gauge)
    const push = -turn * race.v * race.v * 0.045 * (race.drift ? 0.35 : 1)
    // ❄️ 빙판: 옆으로 미끄러지는 관성 (드리프트일수록 더 미끄러짐)
    const wantLv = race.steer * (3.2 + race.v * 0.12) + push
    race.lv = THREE.MathUtils.damp(race.lv || 0, wantLv, (race.drift ? 1.7 : 3.4) * cfg.grip, dt)
    race.l += race.lv * dt
    if (Math.abs(race.l) > HALF - 0.55) {
      race.l = Math.sign(race.l) * (HALF - 0.55)
      race.lv *= -0.25
      spray(14)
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
        race.boostT = now + 1700 * cfg.boost // v57 부스터 강화
        beep(1200, 0.2, 'triangle', 0.1)
      }
    })
    stepPlus(now, dt, racing) // 🏂 v56 코인 · 눈사람 · 눈뭉치 · 빙글빙글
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
        race.doneAt = performance.now()
        race.keys.clear()
        const total = now - race.t0
        const bestLap = Math.min(...race.laps)
        saveTime(total, bestLap).catch((e) => console.warn(e))
        finishPlus(total)
        st.set({ kartHud: { phase: 'done', total, laps: [...race.laps], best: bestLap, coins: race.coins } })
      }
    }
    if (race.s < 0) race.s = 0
    // 위치 · 방향
    const f = frameAt(race.s)
    const yaw = Math.atan2(f.t.x, f.t.z) + (race.drift ? race.steer * 0.55 : race.steer * 0.14) + THREE.MathUtils.clamp(race.lv * 0.05, -0.3, 0.3)
    race.yaw = THREE.MathUtils.lerp(race.yaw || yaw, yaw, 1 - Math.exp(-12 * dt))
    const p = live.player
    p.x = f.p.x + f.n.x * race.l
    p.z = f.p.z + f.n.z * race.l
    p.y = f.p.y + 0.18
    p.rot = race.yaw + (race.spinYaw || 0)
    if (mine.current) {
      mine.current.position.set(p.x, f.p.y, p.z)
      mine.current.rotation.set(-Math.asin(f.t.y) * 0.9, race.yaw + (race.spinYaw || 0), -race.steer * 0.08, 'YXZ')
    }
    engine(Math.abs(race.v))
    // ❄️ 코너 · 드리프트 · 부스터 때 썰매 뒤로 튀는 눈보라
    const sideways = Math.abs(race.lv - race.steer * 0.5)
    const emit = (boosting ? 5 : 0) + (race.drift ? 4 : 0) + (racing && Math.abs(race.steer) > 0.45 && race.v > 8 ? 2 : 0) + (sideways > 2 && race.v > 6 ? 2 : 0)
    if (emit) spray(emit, p.x - f.t.x * 0.9, f.p.y + 0.15, p.z - f.t.z * 0.9, -f.t.x, -f.t.z, f.n.x, f.n.z, boosting)
    stepSnow(dt, snowPts.current)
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
        st.set({ kartHud: { phase: 'race', lap: Math.min(race.lap, LAPS), time: now - race.t0, lapTime: now - race.lapT0, kmh: Math.round(Math.abs(race.v) * 7.2), gauge: race.gauge, drift: race.drift, boost: boosting, laps: [...race.laps], coins: race.coins, item: race.item, ghost: race.ghost ? (race.ghost.mine ? '내 최고 기록 고스트와 대결 중' : `1등 ${race.ghost.by} 고스트와 대결 중`) : '' } })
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
    <>
      <group ref={mine}>
        <KartModel kind={race.kind} color={(me && me.shirt) || '#fa5252'} boosting={() => race.boostT > performance.now()} />
      </group>
      <TrackItems />
      <Ghost ghost={race.ghost} kind={race.ghost && !race.ghost.mine ? 'penguin' : race.kind} />
      <points ref={snowPts} geometry={SNOW.geo} frustumCulled={false}>
        <pointsMaterial map={flakeTex()} size={0.22} sizeAttenuation transparent depthWrite={false} color="#ffffff" />
      </points>
    </>
  )
}
// ───────── ❄️ 눈보라 파티클 풀 ─────────
const SN = 420
const SNOW = (() => {
  const pos = new Float32Array(SN * 3).fill(-999)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  return { geo, pos, vel: new Float32Array(SN * 3), life: new Float32Array(SN), next: 0, last: null }
})()
let _flake = null
function flakeTex() {
  if (_flake) return _flake
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const g = c.getContext('2d')
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  gr.addColorStop(0, 'rgba(255,255,255,1)')
  gr.addColorStop(0.45, 'rgba(240,248,255,0.8)')
  gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 32, 32)
  _flake = new THREE.CanvasTexture(c)
  return _flake
}
// spray(n) → 마지막 위치에서 / spray(n, x, y, z, bx, bz, nx, nz, strong)
function spray(n, x, y, z, bx = 0, bz = 0, nx = 0, nz = 0, strong = false) {
  if (x === undefined) {
    if (!SNOW.last) return
    ;[x, y, z, bx, bz, nx, nz] = SNOW.last
    strong = true
  } else SNOW.last = [x, y, z, bx, bz, nx, nz]
  for (let i = 0; i < n; i++) {
    const k = SNOW.next
    SNOW.next = (SNOW.next + 1) % SN
    const side = (Math.random() - 0.5) * 2
    SNOW.pos[k * 3] = x + nx * side * 0.45
    SNOW.pos[k * 3 + 1] = y
    SNOW.pos[k * 3 + 2] = z + nz * side * 0.45
    const sp = (strong ? 5 : 3) * (0.5 + Math.random())
    SNOW.vel[k * 3] = bx * sp + nx * side * 2.2 + (Math.random() - 0.5)
    SNOW.vel[k * 3 + 1] = 1.2 + Math.random() * (strong ? 3 : 2)
    SNOW.vel[k * 3 + 2] = bz * sp + nz * side * 2.2 + (Math.random() - 0.5)
    SNOW.life[k] = 0.5 + Math.random() * 0.5
  }
}
function stepSnow(dt, pts) {
  for (let k = 0; k < SN; k++) {
    if (SNOW.life[k] <= 0) continue
    SNOW.life[k] -= dt
    if (SNOW.life[k] <= 0) {
      SNOW.pos[k * 3 + 1] = -999
      continue
    }
    SNOW.vel[k * 3 + 1] -= 6 * dt
    SNOW.pos[k * 3] += SNOW.vel[k * 3] * dt
    SNOW.pos[k * 3 + 1] += SNOW.vel[k * 3 + 1] * dt
    SNOW.pos[k * 3 + 2] += SNOW.vel[k * 3 + 2] * dt
  }
  SNOW.geo.attributes.position.needsUpdate = true
  if (pts) pts.visible = true
}

function releaseDrift() {
  if (race.gauge >= 0.5 && race.phase === 'race') {
    race.boostT = performance.now() + (500 + race.gauge * 900) * cfgOf(race.kind).boost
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
      <PlusHUD />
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
              <span>{hud.boost ? '❄️ 눈보라 부스터!' : hud.drift ? '💨 빙판 드리프트 중…' : hud.gauge >= 0.5 ? 'Shift를 놓으면 부스터!' : '드리프트 게이지'}</span>
            </div>
          </div>
          <div className="kh-help">W/↑ 가속 · S/↓ 브레이크 · A·D/←→ 핸들 · Shift 드리프트 · E 눈덩이 발사 · ESC 그만하기</div>
        </>
      )}
      {hud.phase === 'done' && (
        <div className="kh-done">
          <h3>🏁 완주!</h3>
          <div className="kh-total">{fmtMs(hud.total)}</div>
          <div className="kh-coins">🐟 황금 붕어빵 <b>{hud.coins || 0}</b>개</div>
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
              🛷 다시 달리기 <small style={{ opacity: 0.75 }}>Space</small>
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
      <div className="rk-t">🏆 눈썰매 레이싱 명예의 전당 (3바퀴)</div>
      {[0, 1, 2].map((i) => {
        const r = rank[i]
        return (
          <div key={i} className="rk-row">
            <span className="m">{['🥇', '🥈', '🥉'][i]}</span>
            <span className="n">{r ? r.by : '아직 기록이 없어요'}{r && r.sled && SLEDS[r.sled] && <small className="rk-veh"> {SLEDS[r.sled].e} {SLEDS[r.sled].name}</small>}</span>
            <b>{r ? fmtMs(r.ms) : ''}</b>
          </div>
        )
      })}
    </div>
  )
}
function SledPicker() {
  const cur = useStore((s) => s.sledKind) || 'santa'
  const pick = (k) => {
    useStore.getState().set({ sledKind: k })
    try {
      localStorage.setItem('archi-office-3d-sled', k)
    } catch {}
    beep(660 + Object.keys(SLEDS).indexOf(k) * 110, 0.08, 'triangle', 0.08)
  }
  return (
    <div className="sled-pick">
      <div className="sp-t">🎁 탈것 고르기</div>
      <div className="sp-grid">
        {Object.entries(SLEDS).map(([k, v]) => (
          <button key={k} className={'sp-item' + (cur === k ? ' on' : '')} onClick={() => pick(k)}>
            <span className="e">{v.e}</span>
            <b>{v.name}</b>
            <small>{v.desc}</small>
          </button>
        ))}
      </div>
    </div>
  )
}
export function KartStartModal({ onClose }) {
  const rank = useStore((s) => s.kartRank)
  const others = useStore((s) => Object.values(s.remotes).filter((r) => r.floor === 'rooftop' && r.act === 'kart').length)
  return (
    <div className="kart-start">
      <h2>🛷 빙판 눈썰매 레이싱</h2>
      <p className="sub">건물 둘레 하늘 얼음 트랙을 산타 썰매로 3바퀴! 빙판이라 살짝 미끄러워요. 가장 빠른 기록이 사내 명예의 전당에 올라가요. {others > 0 ? `지금 ${others}명이 달리는 중 🔥` : ''}</p>
      <ul className="kart-keys">
        <li>
          <b>W / ↑</b> 가속 · <b>S / ↓</b> 브레이크
        </li>
        <li>
          <b>A·D / ← →</b> 핸들 — 빙판이라 옆으로 미끄러지고, 빠를수록 커브에서 바깥으로 밀려요
        </li>
        <li>
          <b>Shift</b> 드리프트 → 게이지가 반 넘게 차면 놓는 순간 🚀 부스터
        </li>
        <li>노란 ⚡ 발판을 밟아도 부스터 · 눈벽에 부딪히면 감속 (눈보라 펑!)</li>
        <li>🐟 황금 붕어빵 = 점수 · ⏩ 화살표 부스터 발판 10곳 · 🧊 파란 눈뭉치 상자 → <b>E</b> 로 ❄️ 눈덩이 발사 (맞은 동료는 빙글빙글)</li>
        <li>👻 1등 기록(없으면 내 최고 기록) 고스트가 같이 달려요</li>
      </ul>
      <SledPicker />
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
