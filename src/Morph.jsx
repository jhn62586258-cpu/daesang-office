// 🧪 v56 수상한 변신 물약 — 🐜 소인국(0.3배) · 🦖 거인(2.5배) · 👻 투명인간 (3분 · 동료 화면에도 똑같이)
//   presence 에 mf(종류) · mu(끝나는 시각) 로 공유
import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from './store'

export const MORPHS = {
  tiny: { e: '🐜', l: '소인국 모드', s: 0.3, msg: '엄지손가락만 해졌어요!' },
  giant: { e: '🦖', l: '거인 모드', s: 2.5, msg: '옥상 나무만큼 커졌어요!' },
  ghost: { e: '👻', l: '투명인간 모드', s: 1, msg: '몸이 스르르 투명해졌어요… 이름표와 발자국만 보여요' },
}
export const MORPH_MS = 3 * 60 * 1000
export const morphScale = (k) => (MORPHS[k] ? MORPHS[k].s : 1)

let actx = null
function sfx(kind) {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)()
    const t0 = actx.currentTime + 0.01
    const seq = kind === 'tiny' ? [880, 1175, 1568] : kind === 'giant' ? [196, 147, 98] : kind === 'ghost' ? [660, 523, 440, 392] : [523, 659, 784]
    seq.forEach((f, i) => {
      const o = actx.createOscillator()
      const g = actx.createGain()
      o.type = kind === 'giant' ? 'sawtooth' : 'sine'
      o.frequency.setValueAtTime(f, t0 + i * 0.12)
      g.gain.setValueAtTime(0.0001, t0 + i * 0.12)
      g.gain.exponentialRampToValueAtTime(0.07, t0 + i * 0.12 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.12 + 0.3)
      o.connect(g).connect(actx.destination)
      o.start(t0 + i * 0.12)
      o.stop(t0 + i * 0.12 + 0.35)
    })
  } catch {}
}
function toast(t) {
  useStore.getState().set({ petMsg: t })
  clearTimeout(toast.t)
  toast.t = setTimeout(() => useStore.getState().set({ petMsg: null }), 3200)
}
// 🧪 뽑기: 지금과 다른 변신이 랜덤으로
export function drinkPotion() {
  const cur = useStore.getState().morph
  const keys = Object.keys(MORPHS).filter((k) => !cur || k !== cur.k)
  const k = keys[Math.floor(Math.random() * keys.length)]
  useStore.getState().set({ morph: { k, until: Date.now() + MORPH_MS } })
  sfx(k)
  toast(`🧪 꿀꺽! ${MORPHS[k].e} ${MORPHS[k].l} — ${MORPHS[k].msg} (3분)`)
  const me = useStore.getState().me
  if (me) {
    try {
      useStore.getState().sysMsg?.(`🧪 ${me.name} ${me.title || ''}님이 수상한 물약을 마시고 ${MORPHS[k].e} ${MORPHS[k].l}가 되었어요!`)
    } catch {}
  }
}
export function unmorph(silent) {
  if (!useStore.getState().morph) return
  useStore.getState().set({ morph: null })
  if (!silent) sfx('back')
  toast(silent ? '⏰ 물약 효과가 끝나 원래대로 돌아왔어요' : '🔄 원래대로 돌아왔어요!')
}

/* ───────── 캐릭터 감싸기: 크기 · 투명 (재질은 복제해서 남에게 영향 없음) ───────── */
export function MorphWrap({ kind, children }) {
  const ref = useRef()
  const target = morphScale(kind)
  const ghost = kind === 'ghost'
  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    const s = THREE.MathUtils.damp(g.scale.x, target, 7, dt)
    g.scale.setScalar(Math.abs(s - target) < 0.002 ? target : s)
    g.traverse((o) => {
      if (!o.isMesh || !o.material || Array.isArray(o.material)) return
      if (ghost) {
        if (!o.userData.morphOrig) {
          o.userData.morphOrig = o.material
          const m = o.material.clone()
          m.transparent = true
          m.opacity = 0.1
          m.depthWrite = false
          o.material = m
          o.castShadow = false
        }
      } else if (o.userData.morphOrig) {
        o.material.dispose()
        o.material = o.userData.morphOrig
        o.userData.morphOrig = null
        o.castShadow = true
      }
    })
  })
  return <group ref={ref}>{children}</group>
}

/* ───────── 👣 투명인간 발자국 (나 · 동료 모두) ───────── */
const PRINTS = []
const MAXP = 120
export function addPrint(x, z, rot, floor, side) {
  PRINTS.push({ x: x + Math.cos(rot) * 0.09 * side, z: z - Math.sin(rot) * 0.09 * side, rot, floor, at: performance.now() })
  if (PRINTS.length > MAXP) PRINTS.shift()
}
// 이동 거리를 재서 발자국을 찍는 작은 도우미
export function makeStepper() {
  const st = { x: null, z: null, side: 1 }
  return (x, z, rot, floor) => {
    if (st.x === null || Math.hypot(x - st.x, z - st.z) > 0.6) {
      if (st.x !== null && Math.hypot(x - st.x, z - st.z) < 3) {
        st.side = -st.side
        addPrint(x, z, rot, floor, st.side)
      }
      st.x = x
      st.z = z
    }
  }
}
let printTex = null
function getPrintTex() {
  if (printTex) return printTex
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 96
  const g = c.getContext('2d')
  g.fillStyle = 'rgba(90,110,140,0.75)'
  g.beginPath()
  g.ellipse(32, 58, 17, 28, 0, 0, Math.PI * 2)
  g.fill()
  for (const [x, y, r] of [
    [16, 22, 6],
    [26, 14, 6.5],
    [37, 13, 6.5],
    [47, 20, 6],
  ]) {
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  printTex = new THREE.CanvasTexture(c)
  return printTex
}
export function Footprints() {
  const floor = useStore((s) => s.floor)
  const ref = useRef()
  const mats = useRef([])
  useFrame(() => {
    const g = ref.current
    if (!g) return
    const now = performance.now()
    for (let i = 0; i < MAXP; i++) {
      const m = g.children[i]
      const p = PRINTS[i]
      if (!m) continue
      if (!p || p.floor !== floor || now - p.at > 6000) {
        m.visible = false
        continue
      }
      m.visible = true
      m.position.set(p.x, 0.05, p.z)
      m.rotation.set(-Math.PI / 2, 0, p.rot)
      m.material.opacity = 0.8 * (1 - (now - p.at) / 6000)
    }
  })
  const tex = getPrintTex()
  return (
    <group ref={ref}>
      {Array.from({ length: MAXP }, (_, i) => (
        <mesh key={i} visible={false} renderOrder={1}>
          <planeGeometry args={[0.16, 0.25]} />
          <meshBasicMaterial ref={(m) => (mats.current[i] = m)} map={tex} transparent depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

/* ───────── 🔄 원래대로 버튼 (변신 중 · 화면 구석) ───────── */
export function MorphButton() {
  const morph = useStore((s) => s.morph)
  const [, tick] = useState(0)
  useEffect(() => {
    if (!morph) return
    const iv = setInterval(() => {
      if (Date.now() > morph.until) unmorph(true)
      else tick((n) => n + 1)
    }, 1000)
    return () => clearInterval(iv)
  }, [morph])
  if (!morph || !MORPHS[morph.k]) return null
  const left = Math.max(0, Math.ceil((morph.until - Date.now()) / 1000))
  const m = MORPHS[morph.k]
  return (
    <div className="morph-btn">
      <span>
        {m.e} {m.l} <b>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b>
      </span>
      <button onClick={() => unmorph(false)}>🔄 원래대로 돌아가기</button>
    </div>
  )
}
