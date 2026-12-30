// 🧪 v56 수상한 변신 물약 자판기 · 🏆 오늘의 점프왕 표지판 · 🎪 방방이 콤보 HUD · ☁️ 구름
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '../store'
import { dbOn, dbSet } from '../db'
import { POTION, JUMPSIGN, TRAMP } from './layout'

const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif'
const ptr = {
  onPointerOver: (e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer')),
  onPointerOut: () => (document.body.style.cursor = ''),
}
const go = (id) => (e) => {
  e.stopPropagation()
  window.dispatchEvent(new CustomEvent('roof-approach', { detail: { id } }))
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/* ───────── 🧪 자판기 ───────── */
const BOTTLES = ['#ff8fab', '#69db7c', '#b197fc', '#ffd43b', '#4dabf7', '#ff922b']
function Bottle({ c, s = 1 }) {
  return (
    <group scale={s}>
      <mesh position={[0, 0.06, 0]}>
        <sphereGeometry args={[0.06, 12, 10]} />
        <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.35} transparent opacity={0.85} roughness={0.15} />
      </mesh>
      <mesh position={[0, 0.13, 0]}>
        <cylinderGeometry args={[0.02, 0.025, 0.06, 8]} />
        <meshStandardMaterial color="#e9ecef" transparent opacity={0.7} />
      </mesh>
      <mesh position={[0, 0.17, 0]}>
        <cylinderGeometry args={[0.024, 0.024, 0.025, 8]} />
        <meshStandardMaterial color="#8d5a33" />
      </mesh>
    </group>
  )
}
export function PotionMachine() {
  const sign = useMemo(
    () =>
      canvasTex(320, 110, (g) => {
        g.fillStyle = '#2b1d4a'
        g.beginPath()
        g.roundRect(4, 4, 312, 102, 22)
        g.fill()
        g.strokeStyle = '#d0bfff'
        g.lineWidth = 5
        g.stroke()
        g.textAlign = 'center'
        g.fillStyle = '#e5dbff'
        g.font = `900 36px ${FONT}`
        g.fillText('🧪 수상한 물약', 160, 50)
        g.font = `700 20px ${FONT}`
        g.fillStyle = '#ffd8f0'
        g.fillText('무엇으로 변할지 몰라요…', 160, 84)
      }),
    []
  )
  const glass = useRef()
  const bubbles = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (glass.current) glass.current.emissiveIntensity = 0.35 + Math.sin(t * 2.2) * 0.15
    bubbles.current?.children.forEach((b, i) => {
      const k = (t * 0.35 + i / 6) % 1
      b.position.set(Math.sin(i * 2.1 + t) * 0.12, 1.5 + k * 0.32, Math.cos(i * 1.7) * 0.08)
      b.scale.setScalar(0.5 + k)
      b.material.opacity = 0.7 * (1 - k)
    })
  })
  const P = POTION
  return (
    <group position={[P.x, 0, P.z]} onClick={go('potion')} {...ptr}>
      {/* 몸통 */}
      <mesh position={[0, 0.66, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.78, 1.2, 0.5]} />
        <meshStandardMaterial color="#e5dbff" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[0.84, 0.12, 0.56]} />
        <meshStandardMaterial color="#9775fa" roughness={0.5} />
      </mesh>
      {/* 진열창 (물약 2단) */}
      <mesh position={[0, 0.86, 0.252]}>
        <planeGeometry args={[0.6, 0.56]} />
        <meshStandardMaterial ref={glass} color="#3b2a66" emissive="#7048e8" emissiveIntensity={0.4} roughness={0.2} />
      </mesh>
      {[0.68, 0.94].map((y, r) =>
        [-0.19, 0, 0.19].map((x, i) => (
          <group key={r + '' + i} position={[x, y, 0.2]}>
            <Bottle c={BOTTLES[(r * 3 + i) % BOTTLES.length]} />
          </group>
        ))
      )}
      <mesh position={[0, 1.13, 0.255]}>
        <planeGeometry args={[0.62, 0.02]} />
        <meshBasicMaterial color="#d0bfff" />
      </mesh>
      {/* 동전 투입구 · 버튼 · 꺼내는 곳 */}
      <mesh position={[0.25, 0.47, 0.255]}>
        <boxGeometry args={[0.1, 0.12, 0.02]} />
        <meshStandardMaterial color="#f8f9fa" />
      </mesh>
      <mesh position={[0.25, 0.49, 0.267]}>
        <boxGeometry args={[0.012, 0.06, 0.01]} />
        <meshBasicMaterial color="#343a40" />
      </mesh>
      {['#ff8fab', '#69db7c', '#ffd43b'].map((c, i) => (
        <mesh key={c} position={[-0.25 + i * 0.12, 0.47, 0.262]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.03, 12]} />
          <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 0.27, 0.24]}>
        <boxGeometry args={[0.5, 0.16, 0.06]} />
        <meshStandardMaterial color="#2b1d4a" />
      </mesh>
      {/* 꼭대기 유리 돔 + 보글보글 */}
      <mesh position={[0, 1.27, 0]}>
        <cylinderGeometry args={[0.36, 0.38, 0.04, 20]} />
        <meshStandardMaterial color="#9775fa" />
      </mesh>
      <mesh position={[0, 1.29, 0]}>
        <sphereGeometry args={[0.3, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#e3fafc" transparent opacity={0.35} roughness={0.05} />
      </mesh>
      <group position={[0, 1.29, 0]}>
        <Bottle c="#b197fc" s={1.8} />
      </group>
      <group ref={bubbles}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.025, 8, 6]} />
            <meshBasicMaterial color={BOTTLES[i]} transparent opacity={0.6} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 1.72, 0]}>
        <planeGeometry args={[0.78, 0.27]} />
        <meshStandardMaterial map={sign} side={THREE.DoubleSide} />
      </mesh>
      {[-0.3, 0.3].map((x) => (
        <mesh key={x} position={[x, 1.6, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.24, 6]} />
          <meshStandardMaterial color="#9775fa" />
        </mesh>
      ))}
      <pointLight position={[0, 1.0, 0.6]} color="#b197fc" intensity={0.5} distance={2.2} />
    </group>
  )
}

/* ───────── 🏆 오늘의 점프왕 (DB: tramp_best/{오늘날짜}) ───────── */
export const dayKey = () => {
  const d = new Date()
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
}
let kingStarted = false
let kingKey = ''
let kingOff = null
export function initJumpKing() {
  const k = dayKey()
  if (kingStarted && kingKey === k) return
  kingStarted = true
  kingKey = k
  kingOff?.()
  kingOff = dbOn(`tramp_best/${k}`, (v) => {
    const ok = v && typeof v.by === 'string' && +v.h > 0
    useStore.getState().set({ trampKing: ok ? { by: v.by.slice(0, 30), h: +v.h, c: +v.c || 0, at: +v.at || 0 } : null })
  })
}
// 한 번 뛸 때마다: 오늘 최고보다 높으면 기록
export function reportJump(h, combo) {
  initJumpKing()
  const king = useStore.getState().trampKing
  const hh = Math.round(h * 10) / 10
  if (hh < 0.5 || (king && hh <= king.h)) return false
  const me = useStore.getState().me
  const by = me ? `${me.name} ${me.title || ''}`.trim().slice(0, 30) : '누군가'
  const rec = { by, h: hh, c: combo || 0, at: Date.now() }
  useStore.getState().set({ trampKing: rec })
  dbSet(`tramp_best/${dayKey()}`, rec).catch((e) => console.warn('[방방이] 점프왕 저장 실패 — tramp_best 규칙 확인', e))
  return true
}
export function JumpKingSign() {
  const king = useStore((s) => s.trampKing)
  useEffect(() => initJumpKing(), [])
  const tex = useMemo(
    () =>
      canvasTex(420, 230, (g) => {
        g.fillStyle = '#fff9db'
        g.beginPath()
        g.roundRect(6, 6, 408, 218, 24)
        g.fill()
        g.strokeStyle = '#fab005'
        g.lineWidth = 8
        g.stroke()
        g.textAlign = 'center'
        g.fillStyle = '#e67700'
        g.font = `900 38px ${FONT}`
        g.fillText('🏆 오늘의 점프왕', 210, 60)
        g.fillStyle = '#5c3c00'
        g.font = `900 36px ${FONT}`
        g.fillText(king ? king.by : '도전자를 기다려요!', 210, 120, 380)
        g.font = `800 30px ${FONT}`
        g.fillStyle = '#f08c00'
        g.fillText(king ? `${king.h.toFixed(1)}m · ${king.c} COMBO` : '착지 직전에 Space!', 210, 172)
        g.font = `700 18px ${FONT}`
        g.fillStyle = '#a07a20'
        g.fillText('5 COMBO 성공하면 구름 위까지 ☁️', 210, 206)
      }),
    [king && king.by, king && king.h, king && king.c]
  )
  useEffect(() => () => tex.dispose(), [tex])
  const S = JUMPSIGN
  return (
    <group position={[S.x, 0, S.z]} onClick={go('tramp')} {...ptr}>
      {[-0.32, 0.32].map((x) => (
        <mesh key={x} position={[x, 0.45, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.9, 8]} />
          <meshStandardMaterial color="#d6a46b" />
        </mesh>
      ))}
      <mesh position={[0, 1.05, -0.02]}>
        <boxGeometry args={[0.86, 0.5, 0.04]} />
        <meshStandardMaterial color="#d6a46b" />
      </mesh>
      <mesh position={[0, 1.05, 0.005]}>
        <planeGeometry args={[0.8, 0.44]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.38, 0]}>
        <sphereGeometry args={[0.07, 12, 10]} />
        <meshStandardMaterial color="#ffd43b" emissive="#fab005" emissiveIntensity={0.6} metalness={0.5} />
      </mesh>
    </group>
  )
}

/* ───────── ☁️ 방방이 위 하늘의 구름 (5 콤보 때 만나는 높이) ───────── */
export function SkyClouds() {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = clock.elapsedTime * 0.02
  })
  const puffs = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2
        const r = 3 + (i % 3) * 1.6
        return { x: Math.cos(a) * r, y: 13.5 + (i % 4) * 0.9, z: Math.sin(a) * r, s: 0.9 + (i % 3) * 0.35 }
      }),
    []
  )
  return (
    <group ref={ref} position={[TRAMP.x, 0, TRAMP.z]}>
      {puffs.map((p, i) => (
        <group key={i} position={[p.x, p.y, p.z]} scale={p.s}>
          {[
            [0, 0, 0, 0.9],
            [0.8, -0.1, 0.1, 0.7],
            [-0.8, -0.15, 0, 0.65],
            [0.3, 0.35, -0.1, 0.6],
          ].map(([x, y, z, r], k) => (
            <mesh key={k} position={[x, y, z]}>
              <sphereGeometry args={[r, 12, 10]} />
              <meshStandardMaterial color="#ffffff" roughness={1} transparent opacity={0.92} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

/* ───────── 🎪 콤보 HUD ───────── */
export function TrampHUD() {
  const h = useStore((s) => s.trampHud)
  if (!h || Date.now() - h.at > 2500) return null
  return (
    <div className={'tramp-hud' + (h.sky ? ' sky' : '') + (h.miss ? ' miss' : '')} key={h.at}>
      {h.miss ? <b>MISS</b> : h.combo > 0 ? <b>{h.combo} COMBO!</b> : null}
      {h.msg && <span>{h.msg}</span>}
    </div>
  )
}
