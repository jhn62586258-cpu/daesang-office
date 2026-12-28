// ❄️ v47 눈밭 놀이 3종 + 🤸 방방이(트램펄린)
//   🦆 눈오리 찍기 · ⛄ 눈사람 만들기 · ✍️ 눈 위에 글씨 새기기 · 🧹 눈밭 정리 — 모두에게 같이 보임
//   Firebase  /roof_snowplay/{id} { k: 'duck'|'man'|'text', x, z, r(방향), t(글씨 ≤12), by, at }
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from '../store'
import { dbOn, dbSet, dbRemove, newKey } from '../db'
import { ROOF, TRAMP, SNOWPLAY, roofObstacles } from './layout'

const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif'
const ptr = {
  onPointerOver: (e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer')),
  onPointerOut: () => (document.body.style.cursor = ''),
}

/* ───────── 데이터 ───────── */
let started = false
export function initSnowPlay() {
  if (started) return
  started = true
  dbOn(
    'roof_snowplay',
    (v) => {
      const list = Object.entries(v || {})
        .map(([id, e]) =>
          e && ['duck', 'man', 'text'].includes(e.k) && isFinite(e.x) && isFinite(e.z)
            ? { id, k: e.k, x: +e.x, z: +e.z, r: +e.r || 0, t: typeof e.t === 'string' ? e.t.slice(0, 12) : '', by: typeof e.by === 'string' ? e.by.slice(0, 20) : '', at: +e.at || 0 }
            : null
        )
        .filter(Boolean)
        .sort((a, b) => a.at - b.at)
        .slice(-160)
      useStore.getState().set({ snowPlay: list })
    },
    { last: 160 }
  )
}
// 발 앞 0.65m 눈밭 (장애물 · 난간 밖이면 안 됨)
function frontSpot(dist = 0.65) {
  const p = live.player
  const x = p.x + Math.sin(p.rot) * dist
  const z = p.z + Math.cos(p.rot) * dist
  if (x < ROOF.x1 + 0.2 || x > ROOF.x2 - 0.2 || z < ROOF.z1 + 0.2 || z > ROOF.z2 - 0.2) return null
  if (roofObstacles.some((o) => x > o.x1 - 0.1 && x < o.x2 + 0.1 && z > o.z1 - 0.1 && z < o.z2 + 0.1)) return null
  if (Math.hypot(x - TRAMP.x, z - TRAMP.z) < TRAMP.r + 0.2) return null
  return { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, r: Math.round(p.rot * 100) / 100 }
}
function toast(text) {
  useStore.getState().set({ petMsg: text })
  clearTimeout(toast.t)
  toast.t = setTimeout(() => useStore.getState().set({ petMsg: null }), 2600)
}
async function add(k, extra = {}) {
  const st = useStore.getState()
  if (st.floor !== 'rooftop') return false
  const sp = frontSpot(k === 'text' ? 1.1 : 0.65)
  if (!sp) return toast('❄️ 여기는 눈밭이 아니에요 — 빈 눈밭에서 해 볼까요?'), false
  const me = st.me
  await dbSet(`roof_snowplay/${newKey()}`, { k, ...sp, ...extra, by: me ? `${me.name} ${me.title || ''}`.trim().slice(0, 20) : '', at: Date.now() })
  return true
}
export const makeDuck = () => add('duck').then((ok) => ok && (pop(), toast('🦆 뿅! 눈오리 한 마리 완성')))
export const makeSnowman = () => add('man').then((ok) => ok && (roll(), toast('⛄ 데굴데굴… 미니 눈사람을 만들고 있어요')))
export const carveText = (t) => add('text', { t: String(t).trim().slice(0, 12) }).then((ok) => ok && toast('✍️ 눈 위에 꾹꾹 새겼어요'))
export const clearSnow = () => (dbRemove('roof_snowplay'), toast('🧹 눈밭을 깨끗하게 정리했어요'))

/* ───────── 효과음 ───────── */
let actx = null
function tone(f, d, type = 'sine', vol = 0.06, f2, delay = 0) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)()
    const t = actx.currentTime + 0.01 + delay
    const o = actx.createOscillator()
    const g = actx.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(g).connect(actx.destination)
    o.start(t)
    o.stop(t + d + 0.03)
  } catch {}
}
const pop = () => (tone(700, 0.08, 'sine', 0.07, 1400), tone(1400, 0.1, 'triangle', 0.04, 1800, 0.07))
const roll = () => [0, 0.25, 0.5, 0.75].forEach((d) => tone(180, 0.18, 'triangle', 0.04, 120, d))
export const boing = (k = 1) => (tone(220 * k, 0.28, 'sine', 0.08, 520 * k), tone(330 * k, 0.2, 'triangle', 0.03, 660 * k, 0.03))

/* ───────── 3D: 눈오리 · 눈사람 · 새긴 글씨 ───────── */
const SNOW = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 })
const SNOW2 = new THREE.MeshStandardMaterial({ color: '#f1f5fb', roughness: 0.95 })
function SnowDuck({ e }) {
  const ref = useRef()
  useFrame(() => {
    if (!ref.current) return
    const k = Math.min(1, (Date.now() - e.at) / 350)
    const s = k < 1 ? 1.25 * Math.sin(k * Math.PI * 0.5) + (k > 0.8 ? (1 - k) * 0.5 : 0) : 1
    ref.current.scale.setScalar(Math.max(0.01, s))
  })
  return (
    <group position={[e.x, 0.05, e.z]} rotation={[0, e.r, 0]} scale={e.s || 1.35}>
    <group ref={ref}>
      <mesh position={[0, 0.08, 0]} scale={[1, 0.75, 1.25]} material={SNOW} castShadow>
        <sphereGeometry args={[0.11, 14, 10]} />
      </mesh>
      <mesh position={[0, 0.18, 0.1]} material={SNOW} castShadow>
        <sphereGeometry args={[0.065, 12, 10]} />
      </mesh>
      {/* 납작 부리 · 꼬리 */}
      <mesh position={[0, 0.17, 0.17]} scale={[1, 0.4, 1]} material={SNOW2}>
        <sphereGeometry args={[0.035, 8, 6]} />
      </mesh>
      <mesh position={[0, 0.13, -0.15]} rotation={[-0.6, 0, 0]} material={SNOW2}>
        <coneGeometry args={[0.035, 0.08, 6]} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.028, 0.2, 0.152]}>
          <sphereGeometry args={[0.009, 6, 6]} />
          <meshBasicMaterial color="#343a40" />
        </mesh>
      ))}
    </group>
    </group>
  )
}
function MiniSnowman({ e }) {
  const base = useRef()
  const mid = useRef()
  const head = useRef()
  useFrame(() => {
    const t = (Date.now() - e.at) / 1000
    // 0~1.4초: 눈덩이 굴리며 커지기 · 1.4~2.2초: 몸통 · 머리 차례로 얹기
    const k1 = Math.min(1, t / 1.4)
    const k2 = Math.min(1, Math.max(0, (t - 1.4) / 0.4))
    const k3 = Math.min(1, Math.max(0, (t - 1.8) / 0.4))
    if (base.current) {
      base.current.scale.setScalar(Math.max(0.05, k1))
      base.current.rotation.x = k1 < 1 ? t * 8 : 0
    }
    if (mid.current) (mid.current.visible = k2 > 0), (mid.current.position.y = 0.3 + (1 - k2) * 0.4)
    if (head.current) (head.current.visible = k3 > 0), (head.current.position.y = 0.47 + (1 - k3) * 0.4)
  })
  return (
    <group position={[e.x, 0.05, e.z]} rotation={[0, e.r, 0]} scale={e.s || 1.5}>
      <mesh ref={base} position={[0, 0.13, 0]} material={SNOW} castShadow>
        <sphereGeometry args={[0.15, 14, 12]} />
      </mesh>
      <mesh ref={mid} position={[0, 0.3, 0]} material={SNOW} castShadow>
        <sphereGeometry args={[0.105, 14, 12]} />
      </mesh>
      <group ref={head} position={[0, 0.47, 0]}>
        <mesh material={SNOW} castShadow>
          <sphereGeometry args={[0.075, 14, 12]} />
        </mesh>
        <mesh position={[0, 0, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.014, 0.06, 6]} />
          <meshStandardMaterial color="#ff922b" />
        </mesh>
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * 0.025, 0.02, 0.066]}>
            <sphereGeometry args={[0.009, 6, 6]} />
            <meshBasicMaterial color="#212529" />
          </mesh>
        ))}
        <mesh position={[0, 0.07, 0]}>
          <cylinderGeometry args={[0.05, 0.055, 0.06, 12]} />
          <meshStandardMaterial color="#e03131" />
        </mesh>
      </group>
      {/* 나뭇가지 팔 */}
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.15, 0.33, 0]} rotation={[0, 0, k * -1.0]}>
          <cylinderGeometry args={[0.007, 0.009, 0.16, 5]} />
          <meshStandardMaterial color="#6b4a2f" />
        </mesh>
      ))}
    </group>
  )
}
const textCache = new Map()
function carvedTex(t) {
  if (textCache.has(t)) return textCache.get(t)
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const g = c.getContext('2d')
  g.font = `900 84px "Nanum Pen Script", ${FONT}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  // 움푹 파인 느낌: 아래쪽 밝은 테두리 + 위쪽 그늘 + 파인 바닥
  g.fillStyle = 'rgba(255,255,255,.95)'
  g.fillText(t, 256 + 3, 64 + 4)
  g.fillStyle = 'rgba(120,140,175,.55)'
  g.fillText(t, 256 - 2, 64 - 3)
  g.fillStyle = 'rgba(176,192,218,.9)'
  g.fillText(t, 256, 64)
  const tx = new THREE.CanvasTexture(c)
  tx.colorSpace = THREE.SRGBColorSpace
  tx.anisotropy = 4
  textCache.set(t, tx)
  return tx
}
function CarvedText({ e }) {
  const map = useMemo(() => carvedTex(e.t), [e.t])
  const w = Math.min(2.2, 0.35 + e.t.length * 0.2)
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[e.x, 0.056, e.z]}>
      <planeGeometry args={[w * 1.25, 0.55]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} />
    </mesh>
  )
}
export function SnowPlayLayer() {
  const list = useStore((s) => s.snowPlay) || []
  useEffect(() => initSnowPlay(), [])
  return (
    <group>
      {list.map((e) => (e.k === 'duck' ? <SnowDuck key={e.id} e={e} /> : e.k === 'man' ? <MiniSnowman key={e.id} e={e} /> : <CarvedText key={e.id} e={e} />))}
      <DuckStation />
    </group>
  )
}

/* ───────── 🦆 눈오리 메이커 바구니 & 샘플 진열 선반 ───────── */
function DuckStation() {
  const sign = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 320
    c.height = 96
    const g = c.getContext('2d')
    g.fillStyle = '#fff9db'
    g.beginPath()
    g.roundRect(4, 4, 312, 88, 18)
    g.fill()
    g.strokeStyle = '#fab005'
    g.lineWidth = 5
    g.stroke()
    g.fillStyle = '#7a5300'
    g.font = `900 32px ${FONT}`
    g.textAlign = 'center'
    g.fillText('🦆 눈오리 메이커', 160, 46)
    g.font = `700 20px ${FONT}`
    g.fillStyle = '#e67700'
    g.fillText('눈밭 어디서나 뿅뿅!', 160, 76)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  const go = (e) => {
    e.stopPropagation()
    window.dispatchEvent(new CustomEvent('roof-approach', { detail: { id: 'snowplay' } }))
  }
  const S = SNOWPLAY
  const wood = '#d6a46b'
  return (
    <group position={[S.x, 0.05, S.z]} onClick={go} {...ptr}>
      {/* 진열 선반 (샘플 눈오리 · 눈사람) */}
      <group position={[-0.25, 0, -0.05]}>
        {[0.04, 0.42, 0.8].map((y) => (
          <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.8, 0.04, 0.32]} />
            <meshStandardMaterial color={wood} roughness={0.7} />
          </mesh>
        ))}
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * 0.39, 0.42, 0]}>
            <boxGeometry args={[0.03, 0.84, 0.32]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
        ))}
        {[-0.22, 0, 0.22].map((x, i) => (
          <SnowDuck key={x} e={{ x, z: 0, r: 0.3 * (i - 1), at: 0, s: 1 }} />
        ))}
        <group position={[0, 0.38, 0]}>
          <SnowDuck e={{ x: -0.2, z: 0, r: 0, at: 0, s: 1 }} />
          <group scale={0.65}>
            <MiniSnowman e={{ x: 0.25, z: 0, r: 0, at: 0, s: 1 }} />
          </group>
        </group>
      </group>
      {/* 눈오리 집게가 꽂힌 바구니 */}
      <group position={[0.45, 0, 0.05]}>
        <mesh position={[0, 0.13, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.13, 0.26, 14, 1, true]} />
          <meshStandardMaterial color="#e8b86d" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.13, 0.13, 0.02, 14]} />
          <meshStandardMaterial color="#c99a52" />
        </mesh>
        {[[-0.05, 0.03, 0.3, '#ffd43b'], [0.06, -0.02, -0.25, '#74c0fc'], [0, 0.06, 0.05, '#ff8787']].map(([x, z, a, c], i) => (
          <group key={i} position={[x, 0.3, z]} rotation={[a, 0, a * 0.6]}>
            <mesh>
              <boxGeometry args={[0.03, 0.22, 0.02]} />
              <meshStandardMaterial color={c} />
            </mesh>
            <mesh position={[0, 0.12, 0.02]} scale={[1, 0.8, 1]}>
              <sphereGeometry args={[0.04, 8, 6]} />
              <meshStandardMaterial color={c} />
            </mesh>
          </group>
        ))}
      </group>
      <mesh position={[0, 1.08, 0]}>
        <planeGeometry args={[0.8, 0.24]} />
        <meshStandardMaterial map={sign} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

/* ───────── 🤸 방방이 (트램펄린): 낮은 원형 · 올라가면 매트가 출렁 ───────── */
export const trampLive = { dip: 0 } // Player 가 착지할 때 출렁임 세기
export function Trampoline() {
  const mat = useRef()
  const T = TRAMP
  useFrame((_, dt) => {
    trampLive.dip = THREE.MathUtils.damp(trampLive.dip, 0, 6, dt)
    if (mat.current) {
      mat.current.position.y = T.h - 0.02 - trampLive.dip * 0.12
      mat.current.scale.y = 1 - trampLive.dip * 0.5
    }
  })
  const pads = ['#ffc9de', '#c3fae8', '#fff3bf', '#d0ebff', '#e5dbff', '#ffd8a8']
  return (
    <group position={[T.x, 0.04, T.z]}>
      {/* 짧은 다리 */}
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * (T.r - 0.05), T.h / 2, Math.sin(a) * (T.r - 0.05)]}>
            <cylinderGeometry args={[0.025, 0.025, T.h, 6]} />
            <meshStandardMaterial color="#adb5bd" metalness={0.6} roughness={0.3} />
          </mesh>
        )
      })}
      {/* 알록달록 패드 테두리 */}
      {pads.map((c, i) => {
        const a0 = (i / pads.length) * Math.PI * 2
        return (
          <mesh key={c} position={[0, T.h, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[T.r - 0.16, T.r + 0.02, 20, 1, a0, (Math.PI * 2) / pads.length]} />
            <meshStandardMaterial color={c} roughness={0.6} side={THREE.DoubleSide} />
          </mesh>
        )
      })}
      <mesh position={[0, T.h - 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[T.r + 0.02, 0.035, 8, 40]} />
        <meshStandardMaterial color="#ffffff" roughness={0.5} />
      </mesh>
      {/* 출렁이는 매트 */}
      <mesh ref={mat} position={[0, T.h - 0.02, 0]}>
        <cylinderGeometry args={[T.r - 0.16, T.r - 0.16, 0.02, 36]} />
        <meshStandardMaterial color="#343a40" roughness={0.8} />
      </mesh>
      <mesh position={[0, T.h - 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.18, 0.24, 24]} />
        <meshBasicMaterial color="#ffd43b" />
      </mesh>
    </group>
  )
}

/* ───────── ❄️ 눈놀이 버튼 바 (옥상 눈밭 어디서나) ───────── */
export function SnowPlayBar() {
  const [writing, setWriting] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const once = (fn) => async () => {
    if (busy) return
    setBusy(true)
    await fn()
    setTimeout(() => setBusy(false), 450)
  }
  return (
    <div className="snowplay-bar">
      {writing ? (
        <div className="sp-write">
          <input
            autoFocus
            maxLength={12}
            value={text}
            placeholder="눈 위에 새길 말 (12자)"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && text.trim()) carveText(text).then(() => (setWriting(false), setText('')))
              if (e.key === 'Escape') setWriting(false)
            }}
          />
          <button className="go" disabled={!text.trim()} onClick={() => carveText(text).then(() => (setWriting(false), setText('')))}>
            ✍️ 새기기
          </button>
          <button onClick={() => setWriting(false)}>취소</button>
        </div>
      ) : (
        <>
          <span className="sp-t">❄️ 눈놀이</span>
          <button onClick={once(makeDuck)}>🦆 눈오리 찍기</button>
          <button onClick={once(makeSnowman)}>⛄ 눈사람</button>
          <button onClick={() => setWriting(true)}>✍️ 글씨</button>
          <button className="clear" onClick={once(clearSnow)}>
            🧹 눈밭 정리
          </button>
        </>
      )}
    </div>
  )
}
