// ❄️ v27 옥상 실시간 눈싸움
//  · [❄️ 눈싸움] 켜면 눈밭을 클릭한 곳으로 눈덩이를 포물선으로 던져요 (걷기는 WASD)
//  · F 키: 앞쪽(가까운 동료·눈사람 자동 조준)으로 바로 던지기 — 눈싸움을 켜지 않아도 옥상이면 OK
//  · 동료 아바타 / ⛄ 눈사람을 맞히면 머리 위에 눈 펑 + "명중!" · 명중 수 카운트
//  DB: /roof_snow/{세션} 최근 던진 눈덩이 · /roof_snowhit/{세션} 최근 명중 (세션마다 1개만 덮어쓰기)
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from '../store'
import { dbOn, dbSet } from '../db'
import { getSessionKey } from '../net'
import { SNOWMEN } from './layout'

const balls = [] // { id, x0,z0,x1,z1, t, T, h, mine, by }
const puffs = [] // { x, y, z, t, big }
const pops = [] // { text, x, y, z, t, color }
const headSnow = new Map() // sessionKey → 남은 시간(초)  (눈 맞은 머리)
const manWobble = SNOWMEN.map(() => 0)
let q = 0
let hq = 0
let lastThrow = 0
const seenThrow = {}
const seenHit = {}
let started = false

const throwCD = 420
const now = () => performance.now()

function sfx(kind) {
  try {
    const c = (sfx.c = sfx.c || new (window.AudioContext || window.webkitAudioContext)())
    const t = c.currentTime + 0.01
    if (kind === 'throw') {
      const o = c.createOscillator()
      const g = c.createGain()
      o.type = 'triangle'
      o.frequency.setValueAtTime(520, t)
      o.frequency.exponentialRampToValueAtTime(220, t + 0.12)
      g.gain.setValueAtTime(0.06, t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
      o.connect(g).connect(c.destination)
      o.start(t)
      o.stop(t + 0.16)
    } else {
      const n = c.sampleRate * 0.18
      const b = c.createBuffer(1, n, c.sampleRate)
      const d = b.getChannelData(0)
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2)
      const s = c.createBufferSource()
      const f = c.createBiquadFilter()
      const g = c.createGain()
      f.type = 'lowpass'
      f.frequency.value = kind === 'hit' ? 1800 : 900
      g.gain.value = kind === 'hit' ? 0.3 : 0.15
      s.buffer = b
      s.connect(f).connect(g).connect(c.destination)
      s.start(t)
    }
  } catch {}
}

function canThrow() {
  const st = useStore.getState()
  return st.joined && st.floor === 'rooftop' && !st.modal && !st.zen && !st.roofMode && !st.pantry
}

function spawn(by, x0, z0, x1, z1, mine) {
  const d = Math.hypot(x1 - x0, z1 - z0)
  balls.push({ by, x0, z0, x1, z1, t: 0, T: THREE.MathUtils.clamp(d / 11, 0.35, 1.3), h: 0.5 + d * 0.12, mine })
}

// 실제 던지기 (내 위치 → 목표 지점)
export function throwSnow(tx, tz) {
  if (!canThrow() || now() - lastThrow < throwCD) return false
  const p = live.player
  if (p.activity && (p.activity.kind === 'balloon' || p.activity.kind === 'kart')) return false
  let dx = tx - p.x
  let dz = tz - p.z
  let d = Math.hypot(dx, dz)
  if (d < 0.6) return false
  if (d > 16) {
    tx = p.x + (dx / d) * 16
    tz = p.z + (dz / d) * 16
    dx = tx - p.x
    dz = tz - p.z
    d = 16
  }
  lastThrow = now()
  p.rot = Math.atan2(dx, dz) // 던지는 쪽을 바라봄
  const sx = p.x + (dx / d) * 0.35
  const sz = p.z + (dz / d) * 0.35
  spawn(getSessionKey(), sx, sz, tx, tz, true)
  sfx('throw')
  const me = useStore.getState().me
  dbSet(`roof_snow/${getSessionKey()}`, { q: ++q, x: r2(sx), z: r2(sz), tx: r2(tx), tz: r2(tz), n: ((me && me.name) || '').slice(0, 12), at: Date.now() }).catch(() => {})
  return true
}
const r2 = (v) => Math.round(v * 100) / 100

// F 키: 앞쪽 가까운 표적 자동 조준
export function throwForward() {
  const p = live.player
  const fx = Math.sin(p.rot || 0)
  const fz = Math.cos(p.rot || 0)
  let best = null
  let bd = 14
  const consider = (x, z) => {
    const dx = x - p.x
    const dz = z - p.z
    const d = Math.hypot(dx, dz)
    if (d < 0.8 || d > bd) return
    if ((dx * fx + dz * fz) / d < 0.5) return
    bd = d
    best = [x, z]
  }
  for (const r of Object.values(useStore.getState().remotes)) if ((r.floor || 'office') === 'rooftop') consider(r.x, r.z)
  SNOWMEN.forEach((m) => consider(m.x, m.z))
  const [tx, tz] = best || [p.x + fx * 7, p.z + fz * 7]
  return throwSnow(tx, tz)
}

function land(b) {
  puffs.push({ x: b.x1, y: 0.1, z: b.z1, t: 0, big: false })
  if (!b.mine) return
  // 내가 던진 공만 명중 판정 → 모두에게 알림
  let to = null
  let tx = b.x1
  let tz = b.z1
  let label = ''
  for (const [sk, r] of Object.entries(useStore.getState().remotes)) {
    if ((r.floor || 'office') !== 'rooftop') continue
    if (Math.hypot(r.x - b.x1, r.z - b.z1) < 0.95) {
      to = sk
      tx = r.x
      tz = r.z
      label = r.name || ''
      break
    }
  }
  if (!to)
    SNOWMEN.forEach((m, i) => {
      if (!to && Math.hypot(m.x - b.x1, m.z - b.z1) < 0.85) {
        to = 'snowman' + i
        tx = m.x
        tz = m.z
        label = '눈사람'
      }
    })
  if (!to) return sfx('miss')
  const st = useStore.getState()
  const n = (st.snowHits || 0) + 1
  st.set({ snowHits: n })
  hitFx(to, tx, tz)
  pops.push({ text: `명중! ×${n}`, x: tx, y: 2.3, z: tz, t: 0, color: '#1c7ed6' })
  sfx('hit')
  const me = st.me
  dbSet(`roof_snowhit/${getSessionKey()}`, { q: ++hq, to: to.slice(0, 80), x: r2(tx), z: r2(tz), n: ((me && me.name) || '').slice(0, 12), at: Date.now() }).catch(() => {})
  void label
}
function hitFx(to, x, z) {
  puffs.push({ x, y: 1.55, z, t: 0, big: true })
  if (to.startsWith('snowman')) manWobble[+to.slice(7)] = 0.6
  else headSnow.set(to, 2.5)
}

export function initSnowball() {
  if (started) return
  started = true
  const st = useStore.getState
  dbOn('roof_snow', (v) => {
    const mine = getSessionKey()
    for (const [sk, e] of Object.entries(v || {})) {
      if (!e || sk === mine || typeof e.q !== 'number') continue
      const first = seenThrow[sk] === undefined
      if (seenThrow[sk] === e.q) continue
      seenThrow[sk] = e.q
      if (first && Date.now() - (e.at || 0) > 4000) continue
      if (st().floor !== 'rooftop' || Date.now() - (e.at || 0) > 5000) continue
      if ([e.x, e.z, e.tx, e.tz].some((k) => typeof k !== 'number' || !isFinite(k))) continue
      spawn(sk, e.x, e.z, e.tx, e.tz, false)
    }
  })
  dbOn('roof_snowhit', (v) => {
    const mine = getSessionKey()
    for (const [sk, e] of Object.entries(v || {})) {
      if (!e || sk === mine || typeof e.q !== 'number') continue
      const first = seenHit[sk] === undefined
      if (seenHit[sk] === e.q) continue
      seenHit[sk] = e.q
      if (first && Date.now() - (e.at || 0) > 4000) continue
      if (st().floor !== 'rooftop' || Date.now() - (e.at || 0) > 6000) continue
      const to = String(e.to || '')
      if (to === mine) {
        headSnow.set('me', 2.5)
        puffs.push({ x: live.player.x, y: 1.55, z: live.player.z, t: 0, big: true })
        sfx('hit')
        st().set({ snowToast: { text: `❄️ ${e.n || '동료'}님의 눈덩이에 맞았어요!`, at: Date.now() } })
      } else hitFx(to, e.x, e.z)
    }
  })
  // F 키
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyF' || e.repeat) return
    const t = e.target
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
    if (!canThrow()) return
    if (throwForward()) e.preventDefault()
  })
}

/* ───────── 3D: 눈덩이 · 눈 펑 · 명중 글씨 · 눈사람 · 머리 위 눈 ───────── */
const BALL_GEO = new THREE.SphereGeometry(0.11, 10, 8)
const BALL_MAT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, emissive: '#dbe9ff', emissiveIntensity: 0.25 })
const PUFF_N = 14
function textTex(text, color) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 96
  const g = c.getContext('2d')
  g.font = '900 54px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineWidth = 10
  g.strokeStyle = '#ffffff'
  g.strokeText(text, 128, 50)
  g.fillStyle = color
  g.fillText(text, 128, 50)
  return new THREE.CanvasTexture(c)
}

export function SnowballLayer() {
  const ballRefs = useRef([])
  const puffRef = useRef()
  const popGroup = useRef()
  const manRefs = useRef([])
  const capRefs = useRef({})
  const remotes = useStore((s) => s.remotes)
  const roofRemotes = Object.entries(remotes).filter(([, r]) => (r.floor || 'office') === 'rooftop')
  const puffGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * PUFF_N * 3).fill(-999), 3))
    return g
  }, [])
  const flake = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const g = c.getContext('2d')
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    gr.addColorStop(0, 'rgba(255,255,255,1)')
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 32, 32)
    return new THREE.CanvasTexture(c)
  }, [])
  const popMats = useRef([])
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    // 눈덩이 비행
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i]
      b.t += dt
      if (b.t >= b.T) {
        balls.splice(i, 1)
        land(b)
      }
    }
    for (let i = 0; i < 12; i++) {
      const m = ballRefs.current[i]
      if (!m) continue
      const b = balls[i]
      m.visible = !!b
      if (!b) continue
      const k = b.t / b.T
      m.position.set(b.x0 + (b.x1 - b.x0) * k, 1.35 + (1.0 - 1.35) * k + Math.sin(k * Math.PI) * b.h, b.z0 + (b.z1 - b.z0) * k)
    }
    // 눈 펑
    const arr = puffGeo.attributes.position.array
    arr.fill(-999)
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i]
      p.t += dt
      if (p.t > 0.7 || i < puffs.length - 40) {
        puffs.splice(i, 1)
        continue
      }
    }
    puffs.forEach((p, j) => {
      const sp = p.big ? 2.2 : 1.4
      for (let k = 0; k < PUFF_N; k++) {
        const a = (k / PUFF_N) * Math.PI * 2 + j
        const up = (k % 3) * 0.6 + 0.6
        const o = (j * PUFF_N + k) * 3
        arr[o] = p.x + Math.cos(a) * sp * p.t
        arr[o + 1] = p.y + up * p.t * 2.2 - 4 * p.t * p.t
        arr[o + 2] = p.z + Math.sin(a) * sp * p.t
      }
    })
    puffGeo.attributes.position.needsUpdate = true
    // 명중 글씨
    const g = popGroup.current
    if (g) {
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i]
        p.t += dt
        if (!p.sprite) {
          const mat = new THREE.SpriteMaterial({ map: textTex(p.text, p.color), transparent: true, depthTest: false })
          p.sprite = new THREE.Sprite(mat)
          p.sprite.scale.set(1.5, 0.56, 1)
          p.sprite.renderOrder = 10
          g.add(p.sprite)
        }
        p.sprite.position.set(p.x, p.y + p.t * 0.7, p.z)
        p.sprite.material.opacity = Math.min(1, (1.3 - p.t) * 2)
        if (p.t > 1.3) {
          g.remove(p.sprite)
          p.sprite.material.map.dispose()
          p.sprite.material.dispose()
          pops.splice(i, 1)
        }
      }
    }
    // 눈사람 흔들림
    manRefs.current.forEach((m, i) => {
      if (!m) return
      if (manWobble[i] > 0) manWobble[i] = Math.max(0, manWobble[i] - dt)
      m.rotation.z = Math.sin(manWobble[i] * 30) * manWobble[i] * 0.25
    })
    // 머리 위 눈 (동료 · 나)
    for (const [k, v] of headSnow) {
      const left = v - dt
      if (left <= 0) headSnow.delete(k)
      else headSnow.set(k, left)
    }
    const st = useStore.getState()
    for (const [k, m] of Object.entries(capRefs.current)) {
      if (!m) continue
      const left = headSnow.get(k) || 0
      m.visible = left > 0
      if (!m.visible) continue
      const r = k === 'me' ? live.player : st.remotes[k]
      if (!r) {
        m.visible = false
        continue
      }
      m.position.set(r.x, (r.y || 0) + 1.68, r.z)
      m.scale.setScalar(Math.min(1, left))
    }
  })
  return (
    <group>
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} ref={(el) => (ballRefs.current[i] = el)} geometry={BALL_GEO} material={BALL_MAT} visible={false} castShadow />
      ))}
      <points geometry={puffGeo} frustumCulled={false}>
        <pointsMaterial map={flake} size={0.18} sizeAttenuation transparent depthWrite={false} color="#ffffff" />
      </points>
      <group ref={popGroup} />
      {SNOWMEN.map((m, i) => (
        <group key={i} position={[m.x, 0, m.z]} ref={(el) => (manRefs.current[i] = el)}>
          <Snowman seed={i} />
        </group>
      ))}
      {['me', ...roofRemotes.map(([k]) => k)].map((k) => (
        <group key={k} ref={(el) => (capRefs.current[k] = el)} visible={false}>
          <mesh scale={[0.32, 0.14, 0.32]}>
            <sphereGeometry args={[1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#ffffff" roughness={0.95} />
          </mesh>
          {[0, 1, 2, 3].map((j) => (
            <mesh key={j} position={[Math.cos(j * 1.6) * 0.22, 0.05, Math.sin(j * 1.6) * 0.22]} scale={0.07}>
              <sphereGeometry args={[1, 6, 5]} />
              <meshStandardMaterial color="#f8fbff" />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function Snowman({ seed }) {
  const scarf = ['#c92a2a', '#2b8a3e', '#1971c2', '#e8590c'][seed % 4]
  return (
    <group>
      <mesh position={[0, 0.34, 0]} castShadow>
        <sphereGeometry args={[0.38, 16, 12]} />
        <meshStandardMaterial color="#fbfdff" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.86, 0]} castShadow>
        <sphereGeometry args={[0.27, 16, 12]} />
        <meshStandardMaterial color="#fbfdff" roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.24, 0]} castShadow>
        <sphereGeometry args={[0.19, 14, 10]} />
        <meshStandardMaterial color="#fbfdff" roughness={0.95} />
      </mesh>
      {/* 눈 · 당근 코 · 단추 */}
      {[-0.07, 0.07].map((x) => (
        <mesh key={x} position={[x, 1.29, 0.17]} scale={0.026}>
          <sphereGeometry args={[1, 6, 5]} />
          <meshStandardMaterial color="#212529" />
        </mesh>
      ))}
      <mesh position={[0, 1.23, 0.24]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.035, 0.16, 8]} />
        <meshStandardMaterial color="#f76707" />
      </mesh>
      {[0.95, 0.83, 0.71].map((y) => (
        <mesh key={y} position={[0, y, 0.255]} scale={0.028}>
          <sphereGeometry args={[1, 6, 5]} />
          <meshStandardMaterial color="#212529" />
        </mesh>
      ))}
      {/* 목도리 + 모자 */}
      <mesh position={[0, 1.07, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.17, 0.045, 8, 18]} />
        <meshStandardMaterial color={scarf} />
      </mesh>
      <mesh position={[0, 1.42, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.03, 16]} />
        <meshStandardMaterial color="#212529" />
      </mesh>
      <mesh position={[0, 1.53, 0]}>
        <cylinderGeometry args={[0.12, 0.13, 0.2, 16]} />
        <meshStandardMaterial color="#212529" />
      </mesh>
      {/* 나뭇가지 팔 */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.4, 0.95, 0]} rotation={[0, 0, s * -1.0]}>
          <cylinderGeometry args={[0.015, 0.02, 0.42, 5]} />
          <meshStandardMaterial color="#5c3b1e" />
        </mesh>
      ))}
    </group>
  )
}

/* ───────── 화면: 눈싸움 버튼 · 명중 수 · 맞았을 때 알림 ───────── */
export function SnowballHUD() {
  const on = useStore((s) => s.snowMode)
  const hits = useStore((s) => s.snowHits)
  const toast = useStore((s) => s.snowToast)
  const [, force] = useState(0)
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => force((n) => n + 1), 2700)
    return () => clearTimeout(t)
  }, [toast])
  const showToast = toast && Date.now() - toast.at < 2600
  return (
    <>
      <div className={'snow-ctl' + (on ? ' on' : '')}>
        <button onClick={() => useStore.getState().set({ snowMode: !on })} title="눈싸움 켜기/끄기 — 켜면 눈밭을 클릭한 곳으로 눈덩이를 던져요 (걷기는 WASD)">
          ❄️ 눈싸움 {on ? 'ON' : 'OFF'}
        </button>
        <button className="throw" onClick={() => throwForward()} title="F 키: 앞쪽 가까운 동료·눈사람에게 던지기">
          ⛄ 던지기 <kbd>F</kbd>
        </button>
        <span className="hits">명중 {hits || 0}</span>
        {on && <span className="hint">눈밭 클릭 = 그쪽으로 던지기 · WASD 이동</span>}
      </div>
      {showToast && <div className="snow-toast">{toast.text}</div>}
    </>
  )
}
