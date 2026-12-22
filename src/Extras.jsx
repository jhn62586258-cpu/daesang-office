import { useMemo, useRef, useEffect, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BOARD, ROULETTE } from './layout'
import { live, useStore } from './store'
import { xmasSeason } from './xmas'
import { RESTAURANTS, WHEEL_COLORS } from './restaurants'
import { noteAuthor, kstToday, ddayLabel } from './notes'
import { openNotion } from './UI'
import { openSideTab } from './SidePanels'
import { shelfParcels, visibleSupplies } from './supplies'

const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif'

function makeTex(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

// 한글은 글자 단위 줄바꿈
export function wrapText(g, text, maxW, maxLines) {
  const lines = []
  let cur = ''
  for (const ch of text) {
    if (ch === '\n') {
      lines.push(cur)
      cur = ''
      continue
    }
    if (g.measureText(cur + ch).width > maxW && cur) {
      lines.push(cur)
      cur = ch.trimStart()
    } else cur += ch
  }
  if (cur) lines.push(cur)
  if (lines.length > maxLines) {
    lines.length = maxLines
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…'
  }
  return lines
}

function noteTexture(note) {
  return makeTex(256, 256, (g) => {
    g.fillStyle = note.color
    g.fillRect(0, 0, 256, 256)
    const grd = g.createLinearGradient(0, 0, 0, 256)
    grd.addColorStop(0, 'rgba(0,0,0,0.06)')
    grd.addColorStop(0.15, 'rgba(0,0,0,0)')
    grd.addColorStop(1, 'rgba(0,0,0,0.08)')
    g.fillStyle = grd
    g.fillRect(0, 0, 256, 256)
    g.fillStyle = '#2d2a26'
    g.font = `700 30px ${FONT}`
    g.textBaseline = 'top'
    const lines = wrapText(g, note.text, 220, 5)
    lines.forEach((l, i) => g.fillText(l, 18, 30 + i * 38))
    g.font = `600 20px ${FONT}`
    g.fillStyle = 'rgba(45,42,38,0.65)'
    g.textAlign = 'right'
    g.fillText(`- ${noteAuthor(note)}`, 238, 222)
  })
}

function Note3D({ note, pos }) {
  const map = useMemo(() => noteTexture(note), [note.id, note.text, note.color, note.anon, note.name])
  useEffect(() => () => map.dispose(), [map])
  const ref = useRef()
  const hover = useRef(false)
  useFrame((_, dt) => {
    if (!ref.current) return
    const s = THREE.MathUtils.damp(ref.current.scale.x, hover.current ? 1.18 : 1, 12, dt)
    ref.current.scale.setScalar(s)
  })
  return (
    <group position={pos} rotation={[0, 0, note.tilt || 0]}>
      <mesh
        ref={ref}
        castShadow
        onClick={(e) => {
          e.stopPropagation()
          useStore.getState().set({ modal: { note } })
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          hover.current = true
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          hover.current = false
          document.body.style.cursor = ''
        }}
      >
        <planeGeometry args={[0.27, 0.27]} />
        <meshStandardMaterial map={map} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.11, 0.015]}>
        <sphereGeometry args={[0.018, 10, 10]} />
        <meshStandardMaterial color={note.color === '#ff8787' ? '#2f9e44' : '#e03131'} roughness={0.3} />
      </mesh>
    </group>
  )
}

// 회의 데스크 옆 창고 벽면의 코르크 게시판
export function Board3D() {
  const notes = useStore((s) => s.notes)
  const { x, z, w, h, y } = BOARD
  const cork = useMemo(
    () =>
      makeTex(512, 256, (g) => {
        g.fillStyle = '#c69c6d'
        g.fillRect(0, 0, 512, 256)
        let seed = 7
        const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
        for (let i = 0; i < 5000; i++) {
          const v = r()
          g.fillStyle = v > 0.5 ? 'rgba(120,80,40,0.35)' : 'rgba(235,200,150,0.35)'
          g.fillRect(r() * 512, r() * 256, 2, 2)
        }
      }),
    []
  )
  const sign = useMemo(
    () =>
      makeTex(1024, 160, (g) => {
        g.fillStyle = '#2f3e46'
        g.beginPath()
        g.roundRect(8, 8, 1008, 144, 40)
        g.fill()
        g.fillStyle = '#ffd43b'
        g.font = `800 84px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('📌 사내 자유 게시판', 512, 84)
      }),
    []
  )
  const cols = 7
  const rows = 3
  const shown = notes.slice(0, cols * rows)
  return (
    <group position={[x, 0, z]}>
      {/* 프레임 + 코르크 */}
      <mesh position={[0, y, 0.025]} castShadow>
        <boxGeometry args={[w + 0.1, h + 0.1, 0.05]} />
        <meshStandardMaterial color="#8a5a35" roughness={0.6} />
      </mesh>
      <mesh position={[0, y, 0.052]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={cork} roughness={1} />
      </mesh>
      <mesh position={[0, y + h / 2 + 0.2, 0.03]}>
        <planeGeometry args={[1.5, 0.234]} />
        <meshBasicMaterial map={sign} transparent />
      </mesh>
      {shown.map((n, i) => {
        const c = i % cols
        const rr = Math.floor(i / cols)
        const jx = ((n.id.charCodeAt(n.id.length - 1) % 7) - 3) * 0.008
        const jy = ((n.id.charCodeAt(n.id.length - 2) % 7) - 3) * 0.008
        return <Note3D key={n.id} note={n} pos={[-w / 2 + 0.18 + c * 0.323 + jx, y + h / 2 - 0.2 - rr * 0.37 + jy, 0.06 + i * 0.0004]} />
      })}
      {notes.length === 0 && <EmptyHint y={y} />}
    </group>
  )
}

function EmptyHint({ y }) {
  const t = useMemo(
    () =>
      makeTex(512, 128, (g) => {
        g.fillStyle = 'rgba(255,255,255,0.85)'
        g.font = `700 40px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('첫 메모를 붙여 주세요 ✍️', 256, 64)
      }),
    []
  )
  return (
    <mesh position={[0, y, 0.06]}>
      <planeGeometry args={[1.2, 0.3]} />
      <meshBasicMaterial map={t} transparent />
    </mesh>
  )
}

// 탕비실 옆 점심 룰렛
export function Roulette3D() {
  const wheel = useRef()
  const bulbs = useRef([])
  const customCount = useStore((s) => s.customRestaurants.length) // 식당이 추가되면 칸 수도 바뀜
  const wheelTex = useMemo(
    () =>
      makeTex(512, 512, (g) => {
        const n = RESTAURANTS.length + customCount
        const cx = 256
        for (let i = 0; i < n; i++) {
          g.beginPath()
          g.moveTo(cx, cx)
          g.arc(cx, cx, 250, (i / n) * Math.PI * 2 - Math.PI / 2, ((i + 1) / n) * Math.PI * 2 - Math.PI / 2)
          g.closePath()
          g.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length]
          g.fill()
          g.strokeStyle = 'rgba(255,255,255,0.8)'
          g.lineWidth = 2
          g.stroke()
        }
        g.fillStyle = 'rgba(255,255,255,0.25)'
        g.beginPath()
        g.arc(cx, cx, 120, 0, Math.PI * 2)
        g.fill()
      }),
    [customCount]
  )
  useEffect(() => () => wheelTex.dispose(), [wheelTex])
  const sign = useMemo(
    () =>
      makeTex(1024, 300, (g) => {
        const grd = g.createLinearGradient(0, 0, 1024, 0)
        grd.addColorStop(0, '#ff6b6b')
        grd.addColorStop(0.5, '#f59f00')
        grd.addColorStop(1, '#cc5de8')
        g.fillStyle = grd
        g.beginPath()
        g.roundRect(10, 10, 1004, 280, 60)
        g.fill()
        g.strokeStyle = '#fff3bf'
        g.lineWidth = 10
        g.stroke()
        g.fillStyle = '#fff'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.font = `900 104px ${FONT}`
        g.fillText('🎰 오늘 뭐 먹지?', 512, 118)
        g.font = `800 64px ${FONT}`
        g.fillStyle = '#fff3bf'
        g.fillText('점심 룰렛', 512, 228)
      }),
    []
  )
  const R = 0.4
  const BULBS = 18
  useFrame(({ clock }, dt) => {
    const w = wheel.current
    if (!w) return
    const sp = live.wheelSpin
    if (sp) {
      const t = Math.min(1, (performance.now() - sp.start) / sp.dur)
      const e = 1 - Math.pow(1 - t, 3)
      if (sp.base === undefined) sp.base = w.rotation.z
      w.rotation.z = sp.base - e * sp.turns * Math.PI * 2
      if (t >= 1) live.wheelSpin = null
    } else w.rotation.z -= dt * 0.25
    const fast = !!live.wheelSpin
    bulbs.current.forEach((b, i) => {
      if (!b) return
      const on = Math.floor(clock.elapsedTime * (fast ? 14 : 3) + i) % 2 === 0
      b.material.emissiveIntensity = on ? 1.6 : 0.2
    })
  })
  const { x, z } = ROULETTE
  return (
    <group position={[x, 0, z]} scale={1.25}>
      {/* 받침대 */}
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.6, 0.8, 0.34]} />
        <meshStandardMaterial color="#c92a2a" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.81, 0]}>
        <boxGeometry args={[0.64, 0.04, 0.38]} />
        <meshStandardMaterial color="#fab005" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.4, 0.172]}>
        <planeGeometry args={[0.44, 0.5]} />
        <meshStandardMaterial color="#ffe066" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.98, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.05, 0.36, 12]} />
        <meshStandardMaterial color="#adb5bd" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* 바퀴 */}
      <group position={[0, 1.42, 0.06]}>
        <mesh castShadow rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[R + 0.05, R + 0.05, 0.06, 48]} />
          <meshStandardMaterial color="#f08c00" metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.032]}>
          <torusGeometry args={[R + 0.035, 0.022, 10, 48]} />
          <meshStandardMaterial color="#ffd43b" metalness={0.7} roughness={0.25} />
        </mesh>
        <group ref={wheel} position={[0, 0, 0.032]}>
          <mesh>
            <circleGeometry args={[R, 64]} />
            <meshStandardMaterial map={wheelTex} roughness={0.5} emissive="#ffffff" emissiveMap={wheelTex} emissiveIntensity={0.25} />
          </mesh>
        </group>
        <mesh position={[0, 0, 0.05]}>
          <sphereGeometry args={[0.06, 16, 16]} />
          <meshStandardMaterial color="#ffd43b" metalness={0.7} roughness={0.25} />
        </mesh>
        {Array.from({ length: BULBS }).map((_, i) => {
          const a = (i / BULBS) * Math.PI * 2
          return (
            <mesh key={i} ref={(m) => (bulbs.current[i] = m)} position={[Math.cos(a) * (R + 0.035), Math.sin(a) * (R + 0.035), 0.06]}>
              <sphereGeometry args={[0.018, 8, 8]} />
              <meshStandardMaterial color="#fff9db" emissive="#ffe066" emissiveIntensity={1} />
            </mesh>
          )
        })}
        {/* 포인터 */}
        <mesh position={[0, R + 0.09, 0.06]} rotation={[0, 0, Math.PI]}>
          <coneGeometry args={[0.05, 0.12, 3]} />
          <meshStandardMaterial color="#e03131" roughness={0.4} />
        </mesh>
      </group>
      {/* 간판 */}
      <mesh position={[0, 2.12, 0.05]}>
        <planeGeometry args={[1.1, 0.322]} />
        <meshBasicMaterial map={sign} transparent />
      </mesh>
      <pointLight position={[0, 1.5, 0.5]} intensity={1.2} distance={2.2} color="#ffd8a8" />
    </group>
  )
}

/* ───────── 책상 쪽지 (모니터 귀퉁이 포스트잇) ───────── */
// 비밀 쪽지: 3D에는 내용 없이 아이콘만 (내용은 책상 주인만 팝업에서 확인)
function deskNoteTexture(note) {
  return makeTex(192, 192, (g) => {
    g.fillStyle = note.color
    g.fillRect(0, 0, 192, 192)
    g.fillStyle = 'rgba(0,0,0,0.07)'
    g.fillRect(0, 0, 192, 26)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `900 70px ${FONT}`
    g.fillText(note.kind === 'call' ? '📞' : '💌', 96, 86)
    g.fillStyle = '#2d2a26'
    g.font = `800 26px ${FONT}`
    g.fillText(note.kind === 'call' ? '부재중 전화' : '비밀 쪽지', 96, 146)
    g.font = `700 20px ${FONT}`
    g.fillStyle = 'rgba(45,42,38,0.6)'
    g.fillText('🔒 본인만 확인', 96, 174)
  })
}

const SLOTS = [
  [0.3, 1.3, -0.22],
  [-0.3, 1.3, 0.2],
  [0.33, 1.05, 0.1],
]

function DeskNote({ note, pos, rotZ, seatRot }) {
  const map = useMemo(() => deskNoteTexture(note), [note.id, note.kind, note.color])
  useEffect(() => () => map.dispose(), [map])
  const ref = useRef()
  const hover = useRef(false)
  const born = useRef(performance.now())
  useFrame((_, dt) => {
    if (!ref.current) return
    // 붙을 때 '딱' 하고 커졌다 작아지는 효과 + 호버 확대
    const age = (performance.now() - born.current) / 1000
    const pop = age < 0.5 ? 1 + Math.sin(age * Math.PI * 2) * 0.35 * (1 - age * 2) : 1
    const target = (hover.current ? 1.35 : 1) * pop
    const sc = THREE.MathUtils.damp(ref.current.scale.x, target, 14, dt)
    ref.current.scale.setScalar(sc)
  })
  const open = (e) => {
    e.stopPropagation()
    useStore.getState().set({ modal: { deskNote: note } })
  }
  const over = (e) => {
    e.stopPropagation()
    hover.current = true
    document.body.style.cursor = 'pointer'
  }
  const out = () => {
    hover.current = false
    document.body.style.cursor = ''
  }
  return (
    <group position={pos}>
      {/* 책상 방향과 상관없이 카메라(남쪽)를 향하도록 회전 보정 → 모니터 귀퉁이에 깃발처럼 붙은 포스트잇 */}
      <group rotation={[0, -seatRot, 0]}>
        <group ref={ref} position={[0, 0, 0.05]} rotation={[-0.45, 0, rotZ]}>
          <mesh position={[0, 0, 0.003]} onClick={open} onPointerOver={over} onPointerOut={out} castShadow>
            <planeGeometry args={[0.2, 0.2]} />
            <meshStandardMaterial map={map} roughness={0.9} emissive="#ffffff" emissiveMap={map} emissiveIntensity={0.2} />
          </mesh>
          <mesh position={[0, 0, -0.003]} rotation={[0, Math.PI, 0]} onClick={open} onPointerOver={over} onPointerOut={out}>
            <planeGeometry args={[0.2, 0.2]} />
            <meshStandardMaterial map={map} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.09, 0.006]}>
            <boxGeometry args={[0.09, 0.025, 0.002]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.6} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

export function DeskNotes3D({ seat, mx, mz, rot }) {
  const all = useStore((s) => s.deskNotes)
  const notes = useMemo(() => all.filter((n) => n.seat === seat.name).slice(0, 3), [all, seat.name])
  return notes.map((n, i) => {
    const [x, y, r] = SLOTS[i]
    return <DeskNote key={n.id} note={n} pos={[mx + x, y, mz]} rotZ={r} seatRot={rot} />
  })
}

/* ───────── 탕비실 간식 투표함 ───────── */
export function VoteBox3D() {
  const lid = useRef()
  const paper = useRef()
  const sign = useMemo(
    () =>
      makeTex(512, 150, (g) => {
        g.fillStyle = '#ff8fab'
        g.beginPath()
        g.roundRect(6, 6, 500, 138, 44)
        g.fill()
        g.strokeStyle = '#fff'
        g.lineWidth = 8
        g.stroke()
        g.fillStyle = '#fff'
        g.font = `900 62px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('🗳️ 간식 투표', 256, 78)
      }),
    []
  )
  const face = useMemo(
    () =>
      makeTex(256, 256, (g) => {
        g.fillStyle = '#9be7d8'
        g.fillRect(0, 0, 256, 256)
        g.fillStyle = '#fff'
        g.beginPath()
        g.arc(128, 140, 70, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = '#2d2a26'
        g.beginPath()
        g.arc(102, 128, 9, 0, Math.PI * 2)
        g.arc(154, 128, 9, 0, Math.PI * 2)
        g.fill()
        g.strokeStyle = '#2d2a26'
        g.lineWidth = 6
        g.beginPath()
        g.arc(128, 150, 20, 0.15 * Math.PI, 0.85 * Math.PI)
        g.stroke()
        g.fillStyle = 'rgba(255,120,150,0.6)'
        g.beginPath()
        g.arc(82, 160, 12, 0, Math.PI * 2)
        g.arc(174, 160, 12, 0, Math.PI * 2)
        g.fill()
      }),
    []
  )
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (paper.current) paper.current.position.y = 0.28 + Math.sin(t * 2.2) * 0.012
    if (lid.current) lid.current.rotation.z = Math.sin(t * 1.3) * 0.03
  })
  // 탕비실 카운터 위, 싱크대와 커피머신 사이
  return (
    <group position={[26.72, 0.9, 9.3]}>
      <group ref={lid}>
        <mesh position={[0, 0.12, 0]} castShadow>
          <boxGeometry args={[0.28, 0.24, 0.22]} />
          <meshStandardMaterial color="#9be7d8" roughness={0.5} />
        </mesh>
        {/* 카메라·방 양쪽 모두에 웃는 얼굴 */}
        <mesh position={[0, 0.12, 0.111]}>
          <planeGeometry args={[0.26, 0.22]} />
          <meshStandardMaterial map={face} />
        </mesh>
        <mesh position={[0, 0.12, -0.111]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.26, 0.22]} />
          <meshStandardMaterial map={face} />
        </mesh>
        <mesh position={[0, 0.245, 0]}>
          <boxGeometry args={[0.3, 0.02, 0.24]} />
          <meshStandardMaterial color="#ff8fab" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.257, 0]}>
          <boxGeometry args={[0.14, 0.006, 0.025]} />
          <meshStandardMaterial color="#2d2a26" />
        </mesh>
        <mesh ref={paper} position={[0.0, 0.28, 0]} rotation={[0, 0, 0.12]}>
          <boxGeometry args={[0.1, 0.07, 0.004]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      </group>
      <sprite position={[0, 0.55, 0]} scale={[0.5, 0.146, 1]}>
        <spriteMaterial map={sign} transparent />
      </sprite>
    </group>
  )
}

/* ───────── 🎄 크리스마스 트리 ───────── */
const TREE_BULB_COLORS = ['#ffd43b', '#ff6b6b', '#74c0fc', '#69db7c', '#f783ac']
const treeBulbMats = TREE_BULB_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, roughness: 0.3 }))
const starMat = new THREE.MeshStandardMaterial({ color: '#ffd43b', emissive: '#ffb703', emissiveIntensity: 0.8, metalness: 0.4, roughness: 0.3 })

function starGeometry() {
  const sh = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.17 : 0.075
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    i === 0 ? sh.moveTo(x, y) : sh.lineTo(x, y)
  }
  sh.closePath()
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 })
  g.center()
  return g
}

export function XmasTree({ x, z }) {
  const timeMode = useStore((s) => s.timeMode)
  const star = useRef()
  const light = useRef()
  const starGeo = useMemo(() => starGeometry(), [])
  // 3단 원뿔 위의 오너먼트 / 전구 위치 (항상 같은 배치)
  const { ornaments, bulbs } = useMemo(() => {
    let seed = 11
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const tiers = [
      { y0: 0.55, h: 0.95, rad: 0.62 },
      { y0: 1.1, h: 0.8, rad: 0.48 },
      { y0: 1.55, h: 0.7, rad: 0.33 },
    ]
    const orn = []
    const bl = []
    const onCone = (t, u, a) => {
      // u: 0(아래)~1(위)
      const y = t.y0 + u * t.h
      const rad = t.rad * (1 - u) + 0.02
      return [Math.cos(a) * rad, y, Math.sin(a) * rad]
    }
    tiers.forEach((t, ti) => {
      for (let i = 0; i < 9 - ti * 2; i++) orn.push({ p: onCone(t, 0.12 + r() * 0.5, r() * Math.PI * 2), c: ['#e03131', '#f8f9fa', '#ffd43b', '#1971c2', '#c2255c'][Math.floor(r() * 5)], s: 0.045 + r() * 0.025 })
    })
    // 나선형 전구 줄
    for (let i = 0; i < 46; i++) {
      const k = i / 46
      const ti = k < 0.45 ? 0 : k < 0.8 ? 1 : 2
      const t = tiers[ti]
      const local = ti === 0 ? k / 0.45 : ti === 1 ? (k - 0.45) / 0.35 : (k - 0.8) / 0.2
      bl.push({ p: onCone(t, 0.05 + local * 0.8, k * Math.PI * 2 * 5.5), m: i % TREE_BULB_COLORS.length })
    }
    return { ornaments: orn, bulbs: bl }
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const base = timeMode === 'night' ? 2.2 : timeMode === 'sunset' ? 1.3 : 0.55
    treeBulbMats.forEach((m, i) => (m.emissiveIntensity = base * (0.55 + 0.45 * Math.sin(t * 2.2 + i * 1.3))))
    starMat.emissiveIntensity = base * 0.9 + Math.sin(t * 3) * 0.25
    if (star.current) star.current.rotation.y = Math.sin(t * 0.8) * 0.5
    if (light.current) light.current.intensity = timeMode === 'night' ? 2.6 + Math.sin(t * 2) * 0.3 : timeMode === 'sunset' ? 1.2 : 0
  })
  return (
    <group position={[x, 0, z]}>
      {/* 화분 + 트리 스커트 */}
      <mesh position={[0, 0.17, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.2, 0.34, 20]} />
        <meshStandardMaterial color="#b02a37" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.345, 0]}>
        <cylinderGeometry args={[0.25, 0.25, 0.03, 20]} />
        <meshStandardMaterial color="#ffd43b" metalness={0.5} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.62, 32]} />
        <meshStandardMaterial color="#f1f3f5" roughness={1} />
      </mesh>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 0.25, 10]} />
        <meshStandardMaterial color="#6b4423" />
      </mesh>
      {/* 3단 잎 */}
      {[
        [0.55, 0.95, 0.66, '#2b8a3e'],
        [1.1, 0.8, 0.52, '#2f9e44'],
        [1.55, 0.7, 0.37, '#37b24d'],
      ].map(([y0, h, rad, c], i) => (
        <mesh key={i} position={[0, y0 + h / 2, 0]} castShadow>
          <coneGeometry args={[rad, h, 18]} />
          <meshStandardMaterial color={c} roughness={0.85} flatShading />
        </mesh>
      ))}
      {/* 눈 덮인 끝자락 */}
      {[
        [0.58, 0.64],
        [1.13, 0.5],
        [1.58, 0.35],
      ].map(([y, rad], i) => (
        <mesh key={i} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[rad, 0.025, 6, 24]} />
          <meshStandardMaterial color="#ffffff" roughness={1} />
        </mesh>
      ))}
      {ornaments.map((o, i) => (
        <mesh key={'o' + i} position={o.p} castShadow>
          <sphereGeometry args={[o.s, 12, 12]} />
          <meshStandardMaterial color={o.c} metalness={0.6} roughness={0.25} />
        </mesh>
      ))}
      {bulbs.map((b, i) => (
        <mesh key={'b' + i} position={b.p} material={treeBulbMats[b.m]}>
          <sphereGeometry args={[0.022, 8, 8]} />
        </mesh>
      ))}
      <mesh ref={star} position={[0, 2.37, 0]} geometry={starGeo} material={starMat} />
      {/* 선물 상자 */}
      {[
        [0.42, 0.12, 0.25, 0.22, '#e03131', '#ffd43b'],
        [-0.38, 0.1, 0.3, 0.18, '#1971c2', '#ffffff'],
        [0.12, 0.09, -0.45, 0.16, '#ae3ec9', '#ffd43b'],
      ].map(([gx, hy, gz, sz, c, rib], i) => (
        <group key={i} position={[gx, hy, gz]} rotation={[0, i * 0.6, 0]}>
          <mesh castShadow>
            <boxGeometry args={[sz, hy * 2, sz]} />
            <meshStandardMaterial color={c} roughness={0.5} />
          </mesh>
          <mesh>
            <boxGeometry args={[sz + 0.005, hy * 2 + 0.005, 0.035]} />
            <meshStandardMaterial color={rib} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.035, hy * 2 + 0.005, sz + 0.005]} />
            <meshStandardMaterial color={rib} />
          </mesh>
        </group>
      ))}
      <pointLight ref={light} position={[0, 1.4, 0.6]} intensity={0} distance={4.5} decay={1.6} color="#ffd8a8" />
      <WishCards />
      {/* 클릭 영역: 트리를 누르면 소원 카드 팝업 */}
      <mesh
        position={[0, 1.2, 0]}
        onClick={(e) => {
          e.stopPropagation()
          if (useStore.getState().joined) useStore.getState().set({ modal: 'wishes' })
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <cylinderGeometry args={[0.6, 0.7, 2.4, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}

/* ───────── 🏛️ 오늘의 건축 이야기 보드 (다목적실 북쪽 벽, 기존 화이트보드 자리) ───────── */
export function StoryFrame({ x, z, story }) {
  const W = 2.4
  const H = 1.5
  const map = useMemo(
    () =>
      makeTex(1600, 1000, (g) => {
        g.fillStyle = '#fbf6ec'
        g.fillRect(0, 0, 1600, 1000)
        g.fillStyle = '#2f3e46'
        g.fillRect(0, 0, 1600, 170)
        g.fillStyle = '#ffd43b'
        g.font = `900 92px ${FONT}`
        g.textBaseline = 'middle'
        g.fillText('🏛️ 오늘의 건축 이야기', 60, 88)
        g.fillStyle = '#c9b28a'
        g.font = `700 48px ${FONT}`
        g.textAlign = 'right'
        const kst = new Date(Date.now() + 9 * 3600 * 1000)
        g.fillText(`${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일`, 1540, 92)
        g.textAlign = 'left'
        g.textBaseline = 'top'
        g.fillStyle = '#ae7a2c'
        g.font = `800 60px ${FONT}`
        g.fillText(`${story.who} · ${story.tag}`, 60, 220)
        g.fillStyle = '#1f2326'
        g.font = `900 84px ${FONT}`
        const ql = wrapText(g, story.quote, 1480, 2)
        ql.forEach((l, i) => g.fillText(l, 60, 310 + i * 104))
        g.fillStyle = '#4b4740'
        g.font = `500 50px ${FONT}`
        const top = 330 + ql.length * 104
        wrapText(g, story.body, 1480, Math.max(2, Math.floor((900 - top) / 66))).forEach((l, i) => g.fillText(l, 60, top + i * 66))
        g.fillStyle = '#9a9184'
        g.font = `600 38px ${FONT}`
        g.fillText('가까이 와서 [🏛️ 오늘의 건축 이야기 보기] — 직원 공유 이야기도 함께 볼 수 있어요', 60, 935)
      }),
    [story]
  )
  useEffect(() => () => map.dispose(), [map])
  const open = (e) => {
    e.stopPropagation()
    if (useStore.getState().joined) useStore.getState().set({ modal: 'stories' })
  }
  return (
    <group position={[x, 1.55, z]}>
      <mesh castShadow>
        <boxGeometry args={[W + 0.14, H + 0.14, 0.06]} />
        <meshStandardMaterial color="#8a5a35" roughness={0.55} />
      </mesh>
      <mesh
        position={[0, 0, 0.032]}
        onClick={open}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <planeGeometry args={[W, H]} />
        <meshBasicMaterial map={map} toneMapped={false} />
      </mesh>
      <mesh position={[0, -H / 2 - 0.1, 0.06]}>
        <boxGeometry args={[W * 0.9, 0.03, 0.09]} />
        <meshStandardMaterial color="#9aa3a8" />
      </mesh>
    </group>
  )
}

/* ───────── 🎄 트리에 매달린 소원 카드 ───────── */
function WishCards() {
  const wishes = useStore((s) => s.treeWishes)
  const shown = wishes.slice(0, 24)
  const slots = useMemo(() => {
    const out = []
    const tiers = [
      { y0: 0.55, h: 0.95, rad: 0.66 },
      { y0: 1.1, h: 0.8, rad: 0.52 },
      { y0: 1.55, h: 0.7, rad: 0.37 },
    ]
    for (let i = 0; i < 24; i++) {
      const t = tiers[i % 3 === 2 ? 2 : i % 2]
      const a = i * 2.39996 // 황금각으로 고르게 분포
      const u = 0.18 + ((i * 0.37) % 0.4)
      const rad = t.rad * (1 - u) + 0.05
      out.push({ p: [Math.cos(a) * rad, t.y0 + u * t.h - 0.04, Math.sin(a) * rad], ry: -a + Math.PI / 2 })
    }
    return out
  }, [])
  return shown.map((w, i) => (
    <group key={w.id} position={slots[i].p} rotation={[0, slots[i].ry, 0]}>
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.003, 0.003, 0.06, 4]} />
        <meshBasicMaterial color="#c9a227" />
      </mesh>
      <mesh rotation={[0, 0, (i % 5) * 0.06 - 0.12]}>
        <boxGeometry args={[0.1, 0.13, 0.006]} />
        <meshStandardMaterial color={w.color} roughness={0.8} emissive={w.color} emissiveIntensity={0.15} />
      </mesh>
    </group>
  ))
}

/* ───────── ✨ 크리스마스 전구 줄 (가랜드) ───────── */
const GARLAND_COLORS = ['#ffd43b', '#ff6b6b', '#74c0fc', '#69db7c']
const garlandMats = GARLAND_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, roughness: 0.3 }))
// [시작점, 끝점, 높이] — 벽면 바로 앞 (x, z)
const GARLAND_RUNS = [
  { a: [0.4, 0.14], b: [28.15, 0.14], y: 2.5, span: 1.6 }, // 북쪽 통유리창 위
  { a: [20.15, 0.5], b: [20.15, 7.8], y: 2.36, span: 1.2 }, // 설계실 | 관리부 유리 파티션
  { a: [4.78, 0.4], b: [4.78, 9.3], y: 2.6, span: 1.3 }, // 대표님실 벽 (설계실 쪽)
  { a: [4.8, 2.68], b: [9.95, 2.68], y: 2.62, span: 1.3 }, // 창고 벽 (게시판 위)
  { a: [24.33, 0.4], b: [24.33, 7.6], y: 2.6, span: 1.2 }, // 관리부 동쪽 벽
  { a: [25.6, 7.78], b: [28.35, 7.78], y: 2.6, span: 0.9 }, // 탕비실 벽
]

export function Garlands() {
  const timeMode = useStore((s) => s.timeMode)
  const { groups, wire } = useMemo(() => {
    const groups = GARLAND_COLORS.map(() => [])
    const wire = []
    let n = 0
    for (const r of GARLAND_RUNS) {
      const len = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1])
      const spans = Math.max(1, Math.round(len / r.span))
      const steps = spans * 7
      let prev = null
      for (let i = 0; i <= steps; i++) {
        const t = i / steps
        const local = (t * spans) % 1
        const sag = Math.sin(local * Math.PI) * 0.16 // 줄이 살짝 처지는 모양
        const p = [r.a[0] + (r.b[0] - r.a[0]) * t, r.y - sag, r.a[1] + (r.b[1] - r.a[1]) * t]
        if (prev) wire.push(...prev, ...p)
        prev = p
        if (i % 7 !== 0 || i === 0) groups[n++ % GARLAND_COLORS.length].push(p)
      }
    }
    return { groups, wire: new Float32Array(wire) }
  }, [])
  const refs = useRef([])
  useEffect(() => {
    const m = new THREE.Matrix4()
    refs.current.forEach((im, gi) => {
      if (!im) return
      groups[gi].forEach((p, i) => im.setMatrixAt(i, m.makeTranslation(p[0], p[1], p[2])))
      im.instanceMatrix.needsUpdate = true
    })
  }, [groups])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const base = timeMode === 'night' ? 2.6 : timeMode === 'sunset' ? 1.4 : 0.7
    garlandMats.forEach((m, i) => (m.emissiveIntensity = base * (0.5 + 0.5 * Math.max(0, Math.sin(t * 1.8 + i * 1.57)))))
  })
  return (
    <group>
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[wire, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#2b6b3a" />
      </lineSegments>
      {groups.map((g, i) => (
        <instancedMesh key={i} ref={(m) => (refs.current[i] = m)} args={[null, garlandMats[i], g.length]} frustumCulled={false}>
          <sphereGeometry args={[0.028, 8, 8]} />
        </instancedMesh>
      ))}
    </group>
  )
}

/* ───────── 🎀 크리스마스 리스 (출입문 장식) ───────── */
export function Wreath({ p, ry = 0, s = 1 }) {
  const berries = useMemo(() => Array.from({ length: 9 }, (_, i) => (i / 9) * Math.PI * 2 + 0.3), [])
  return (
    <group position={p} rotation={[0, ry, 0]} scale={s}>
      <mesh>
        <torusGeometry args={[0.2, 0.065, 10, 28]} />
        <meshStandardMaterial color="#2b8a3e" roughness={0.9} flatShading />
      </mesh>
      {berries.map((a, i) => (
        <mesh key={i} position={[Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.06]}>
          <sphereGeometry args={[0.022, 8, 8]} />
          <meshStandardMaterial color={i % 3 === 0 ? '#ffd43b' : '#e03131'} roughness={0.4} />
        </mesh>
      ))}
      <group position={[0, -0.2, 0.07]}>
        <mesh rotation={[0, 0, 0.6]} position={[-0.05, 0, 0]}>
          <boxGeometry args={[0.1, 0.05, 0.02]} />
          <meshStandardMaterial color="#c92a2a" />
        </mesh>
        <mesh rotation={[0, 0, -0.6]} position={[0.05, 0, 0]}>
          <boxGeometry args={[0.1, 0.05, 0.02]} />
          <meshStandardMaterial color="#c92a2a" />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.025, 8, 8]} />
          <meshStandardMaterial color="#e03131" />
        </mesh>
      </group>
    </group>
  )
}

/* ───────── ❄️ 창밖에 내리는 눈 ───────── */
function snowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.4, 'rgba(255,255,255,0.8)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

export function Snow({ W, D, active = true }) {
  const timeMode = useStore((s) => s.timeMode)
  const fade = useRef(active ? 1 : 0)
  const pts = useRef()
  // 북쪽 창밖(넓게) + 남쪽 출입구 밖
  const AREAS = useMemo(
    () => [
      { n: 1400, x0: -3, x1: W + 3, z0: -6, z1: -0.35 },
      { n: 600, x0: -3, x1: W + 3, z0: D + 0.4, z1: D + 4.5 },
    ],
    [W, D]
  )
  const total = AREAS.reduce((a, b) => a + b.n, 0)
  const { pos, meta } = useMemo(() => {
    const pos = new Float32Array(total * 3)
    const meta = new Float32Array(total * 4) // 속도, 흔들림 위상, 영역, 기준 x
    let i = 0
    AREAS.forEach((ar, ai) => {
      for (let k = 0; k < ar.n; k++, i++) {
        const x = ar.x0 + Math.random() * (ar.x1 - ar.x0)
        pos[i * 3] = x
        pos[i * 3 + 1] = Math.random() * 7
        pos[i * 3 + 2] = ar.z0 + Math.random() * (ar.z1 - ar.z0)
        meta[i * 4] = 0.35 + Math.random() * 0.55
        meta[i * 4 + 1] = Math.random() * Math.PI * 2
        meta[i * 4 + 2] = ai
        meta[i * 4 + 3] = x
      }
    })
    return { pos, meta }
  }, [AREAS, total])
  const geo = useRef()
  const mat = useRef()
  const tex = useMemo(() => snowTexture(), [])
  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const t = clock.elapsedTime
    if (!active && fade.current < 0.01) return
    for (let i = 0; i < total; i++) {
      let y = pos[i * 3 + 1] - meta[i * 4] * dt
      if (y < 0) y += 7
      pos[i * 3 + 1] = y
      pos[i * 3] = meta[i * 4 + 3] + Math.sin(t * 0.7 + meta[i * 4 + 1]) * 0.25
    }
    if (geo.current) geo.current.attributes.position.needsUpdate = true
    // 과천 날씨가 눈이 아니면 천천히 사라짐
    fade.current = THREE.MathUtils.damp(fade.current, active ? 1 : 0, 1.5, dt)
    if (pts.current) pts.current.visible = fade.current > 0.01
    if (mat.current) mat.current.opacity = (timeMode === 'night' ? 0.95 : timeMode === 'sunset' ? 0.85 : 0.7) * fade.current
  })
  return (
    <points ref={pts} frustumCulled={false}>
      <bufferGeometry ref={geo}>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
      </bufferGeometry>
      <pointsMaterial ref={mat} map={tex} size={0.09} sizeAttenuation transparent depthWrite={false} color="#ffffff" opacity={0.8} />
    </points>
  )
}

/* ───────── 📅 관리부 마감 D-Day 전광판 ───────── */
export function DdayBoard({ x, z }) {
  const ddays = useStore((s) => s.ddays)
  const cleanup = useStore((s) => s.cleanup)
  const praises = useStore((s) => s.praises)
  const [today, setToday] = useState(() => kstToday())
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setToday(kstToday()), 60000) // 자정이 지나면 D-n 자동 갱신
    const r = setInterval(() => setTick((n) => n + 1), 6000) // 💐 칭찬 전광판 6초마다 넘김
    return () => (clearInterval(t), clearInterval(r))
  }, [])
  // 최근 7일 칭찬 (전광판 아래 띠)
  const recent = useMemo(() => praises.filter((p) => Date.now() - p.at < 7 * 864e5).slice(0, 8), [praises])
  const praise = recent.length ? recent[tick % recent.length] : null
  const map = useMemo(() => {
    const upcoming = [...ddays].sort((a, b) => {
      const da = ddayLabel(a.date).diff
      const db = ddayLabel(b.date).diff
      return (da < 0 ? 1e6 - da : da) - (db < 0 ? 1e6 - db : db) // 다가오는 순, 지난 건 뒤로
    })
    return makeTex(1024, 480, (g) => {
      g.fillStyle = '#0b0d10'
      g.fillRect(0, 0, 1024, 480)
      if (cleanup) {
        // 🧹 대청소 시간: 전광판 전체를 청소 안내로
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.shadowColor = '#69db7c'
        g.shadowBlur = 24
        g.fillStyle = '#b2f2bb'
        g.font = `900 96px ${FONT}`
        g.fillText('🧹 대청소 시간!', 512, 170)
        g.shadowBlur = 12
        g.fillStyle = '#ffe066'
        g.font = `800 46px ${FONT}`
        g.fillText(cleanup.preview ? '미리보기 · 마지막 주 금요일 16:30' : '16:30 ~ 17:00 · 다 함께 정리해요', 512, 290)
        g.fillStyle = '#a5d8ff'
        g.font = `700 36px ${FONT}`
        g.fillText('책상 정리 · 분리수거 · 탕비실 · 환기', 512, 380)
        g.shadowBlur = 0
        g.fillStyle = 'rgba(0,0,0,0.38)'
        for (let yy = 0; yy < 480; yy += 6) g.fillRect(0, yy, 1024, 2)
        for (let xx = 0; xx < 1024; xx += 6) g.fillRect(xx, 0, 2, 480)
        return
      }
      g.fillStyle = '#ffb703'
      g.font = `800 50px ${FONT}`
      g.textBaseline = 'middle'
      g.shadowColor = '#ff9f1c'
      g.shadowBlur = 18
      g.fillText('📅 마감 D-Day', 36, 52)
      g.font = `600 28px ${FONT}`
      g.fillStyle = '#adb5bd'
      g.shadowBlur = 0
      g.textAlign = 'right'
      g.fillText(today.replace(/-/g, '.') + ' 기준', 990, 54)
      g.textAlign = 'left'
      if (!upcoming.length) {
        g.fillStyle = '#ffd166'
        g.font = `700 44px ${FONT}`
        g.shadowColor = '#ffb703'
        g.shadowBlur = 14
        g.fillText('등록된 마감이 없어요 — 클릭해서 등록!', 36, 260)
      }
      upcoming.slice(0, praise ? 2 : 3).forEach((p, i) => {
        const y = 150 + i * 112
        const d = ddayLabel(p.date)
        const col = d.diff < 0 ? '#868e96' : d.diff <= 3 ? '#ff4d4d' : d.diff <= 7 ? '#ffb703' : '#69db7c'
        g.shadowColor = col
        g.shadowBlur = 16
        g.fillStyle = '#ffe8a3'
        g.font = `800 50px ${FONT}`
        let name = p.name
        while (g.measureText(name).width > 650 && name.length > 1) name = name.slice(0, -1)
        if (name !== p.name) name = name.slice(0, -1) + '…'
        g.fillText(name, 36, y)
        g.fillStyle = col
        g.font = `900 64px ${FONT}`
        g.textAlign = 'right'
        g.fillText(d.text, 990, y)
        g.textAlign = 'left'
        g.shadowBlur = 0
        g.fillStyle = '#6c757d'
        g.font = `600 24px ${FONT}`
        g.fillText(p.date.replace(/-/g, '.'), 38, y + 40)
      })
      if (praise) {
        // 💐 칭찬 전광판 띠
        g.shadowBlur = 0
        g.fillStyle = '#1b2a1f'
        g.fillRect(0, 372, 1024, 108)
        g.fillStyle = '#ff8fab'
        g.font = `800 30px ${FONT}`
        g.shadowColor = '#ff8fab'
        g.shadowBlur = 12
        const head = `💐 ${praise.to}님께${praise.coupon ? ' ☕' : ''} · ${praise.anon ? '익명의 동료' : praise.from}`
        g.fillText(head, 36, 402)
        g.fillStyle = '#fff3bf'
        g.font = `800 40px ${FONT}`
        let t = `“${praise.text}”`
        while (g.measureText(t).width > 950 && t.length > 2) t = t.slice(0, -2) + '…'
        g.fillText(t, 36, 448)
      }
      // 전광판 도트 느낌
      g.shadowBlur = 0
      g.fillStyle = 'rgba(0,0,0,0.38)'
      for (let yy = 0; yy < 480; yy += 6) g.fillRect(0, yy, 1024, 2)
      for (let xx = 0; xx < 1024; xx += 6) g.fillRect(xx, 0, 2, 480)
    })
  }, [ddays, today, cleanup, praise])
  useEffect(() => () => map.dispose(), [map])
  const open = (e) => {
    e.stopPropagation()
    if (useStore.getState().joined) useStore.getState().set({ modal: useStore.getState().cleanup ? 'cleanup' : 'dday' })
  }
  return (
    <group position={[x, 1.72, z]}>
      <mesh castShadow>
        <boxGeometry args={[1.42, 0.72, 0.06]} />
        <meshStandardMaterial color="#212529" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh
        position={[0, 0, 0.032]}
        onClick={open}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <planeGeometry args={[1.34, 0.628]} />
        <meshBasicMaterial map={map} toneMapped={false} />
      </mesh>
      {[-0.5, 0.5].map((u) => (
        <mesh key={u} position={[u, 0.42, -0.02]}>
          <cylinderGeometry args={[0.006, 0.006, 0.14, 6]} />
          <meshStandardMaterial color="#868e96" />
        </mesh>
      ))}
    </group>
  )
}

/* ───────── 🌧️ 창밖 빗줄기 ───────── */
export function Rain({ W, D, active }) {
  const timeMode = useStore((s) => s.timeMode)
  const N = 1800
  const LEN = 0.38
  const { pos, meta } = useMemo(() => {
    const pos = new Float32Array(N * 6)
    const meta = new Float32Array(N * 3) // x, z, 속도
    for (let i = 0; i < N; i++) {
      const north = i < N * 0.7
      const x = -3 + Math.random() * (W + 6)
      const z = north ? -6 + Math.random() * 5.65 : D + 0.4 + Math.random() * 4.1
      const y = Math.random() * 7
      meta[i * 3] = x
      meta[i * 3 + 1] = z
      meta[i * 3 + 2] = 8 + Math.random() * 4
      pos.set([x, y, z, x - 0.04, y - LEN, z], i * 6)
    }
    return { pos, meta }
  }, [W, D])
  const geo = useRef()
  const mat = useRef()
  const seg = useRef()
  const fade = useRef(active ? 1 : 0)
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    fade.current = THREE.MathUtils.damp(fade.current, active ? 1 : 0, 1.5, dt)
    if (seg.current) seg.current.visible = fade.current > 0.01
    if (mat.current) mat.current.opacity = (timeMode === 'night' ? 0.55 : 0.42) * fade.current
    if (fade.current < 0.01) return
    for (let i = 0; i < N; i++) {
      let y = pos[i * 6 + 1] - meta[i * 3 + 2] * dt
      if (y < 0) y += 7
      const x = meta[i * 3]
      const z = meta[i * 3 + 1]
      pos[i * 6] = x
      pos[i * 6 + 1] = y
      pos[i * 6 + 2] = z
      pos[i * 6 + 3] = x - 0.05
      pos[i * 6 + 4] = y - LEN
      pos[i * 6 + 5] = z
    }
    if (geo.current) geo.current.attributes.position.needsUpdate = true
  })
  return (
    <lineSegments ref={seg} frustumCulled={false}>
      <bufferGeometry ref={geo}>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
      </bufferGeometry>
      <lineBasicMaterial ref={mat} color="#b8d4ea" transparent opacity={0.45} depthWrite={false} />
    </lineSegments>
  )
}

// 🌤️ 과천 실시간 날씨에 맞춰 눈/비 전환 (미리보기 우선)
export function Weather3D({ W, D }) {
  const weather = useStore((s) => s.weather)
  const override = useStore((s) => s.weatherOverride)
  const precip = override || (weather ? weather.precip : 'none')
  return (
    <>
      <Snow W={W} D={D} active={precip === 'snow' || (xmasSeason() && precip !== 'rain')} /> {/* 🎄 연말엔 잔잔한 눈 */}
      <Rain W={W} D={D} active={precip === 'rain'} />
    </>
  )
}

/* ───────── 🍼 유모차 ───────── */
export function Stroller({ anim }) {
  const wheels = useRef([])
  const body = useRef()
  useFrame(({ clock }, dt) => {
    const moving = anim && anim.current && anim.current.moving
    wheels.current.forEach((w) => w && moving && (w.rotation.x += dt * 9))
    if (body.current) body.current.position.y = moving ? Math.abs(Math.sin(clock.elapsedTime * 14)) * 0.012 : 0
  })
  const pink = '#ffc9de'
  const mint = '#c3fae8'
  return (
    <group>
      {/* 바퀴 */}
      {[
        [-0.23, 0.27],
        [0.23, 0.27],
        [-0.23, -0.27],
        [0.23, -0.27],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0.11, z]} ref={(g) => (wheels.current[i] = g)}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.11, 0.11, 0.05, 18]} />
            <meshStandardMaterial color="#343a40" roughness={0.6} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.05, 0.05, 0.06, 12]} />
            <meshStandardMaterial color="#f1f3f5" metalness={0.5} roughness={0.3} />
          </mesh>
        </group>
      ))}
      <group ref={body}>
        {/* 프레임 */}
        {[-0.21, 0.21].map((x) => (
          <group key={x}>
            <mesh position={[x, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.6, 8]} />
              <meshStandardMaterial color="#adb5bd" metalness={0.6} roughness={0.3} />
            </mesh>
            <mesh position={[x, 0.62, -0.38]} rotation={[0.5, 0, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.5, 8]} />
              <meshStandardMaterial color="#adb5bd" metalness={0.6} roughness={0.3} />
            </mesh>
          </group>
        ))}
        {/* 손잡이 */}
        <mesh position={[0, 0.84, -0.5]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.022, 0.022, 0.48, 10]} />
          <meshStandardMaterial color="#495057" roughness={0.5} />
        </mesh>
        {/* 바구니(좌석) */}
        <mesh position={[0, 0.4, 0]} castShadow>
          <boxGeometry args={[0.48, 0.24, 0.58]} />
          <meshStandardMaterial color={pink} roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.525, 0]}>
          <boxGeometry args={[0.42, 0.02, 0.52]} />
          <meshStandardMaterial color={mint} roughness={0.9} />
        </mesh>
        {[-0.24, 0.24].map((x) => (
          <mesh key={x} position={[x, 0.53, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 0.6, 10]} />
            <meshStandardMaterial color="#ffffff" roughness={0.8} />
          </mesh>
        ))}
        {/* 차양 */}
        <mesh position={[0, 0.55, -0.16]} rotation={[-0.25, 0, 0]}>
          <sphereGeometry args={[0.27, 20, 12, Math.PI, Math.PI, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#f783ac" roughness={0.7} side={THREE.DoubleSide} />
        </mesh>
        {/* 매달린 별 장난감 */}
        <mesh position={[0, 0.74, 0.02]}>
          <octahedronGeometry args={[0.035]} />
          <meshStandardMaterial color="#ffd43b" emissive="#ffd43b" emissiveIntensity={0.4} />
        </mesh>
      </group>
    </group>
  )
}

// 주차된 유모차 (아무도 타지 않을 때만 보임)
export function HomeStroller({ x, z, rot }) {
  const riding = useStore((s) => s.riding)
  const remoteRiding = useStore((s) => Object.values(s.remotes).some((r) => r.riding))
  const label = useMemo(
    () =>
      makeTex(512, 110, (g) => {
        g.fillStyle = 'rgba(255,240,246,0.95)'
        g.beginPath()
        g.roundRect(4, 4, 504, 102, 50)
        g.fill()
        g.strokeStyle = '#f783ac'
        g.lineWidth = 5
        g.stroke()
        g.fillStyle = '#c2255c'
        g.font = `800 46px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('🍼 하린이 전용 유모차', 256, 58)
      }),
    []
  )
  if (riding || remoteRiding) return null
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      <Stroller />
      <sprite position={[0, 1.25, 0]} scale={[0.95, 0.2, 1]}>
        <spriteMaterial map={label} transparent />
      </sprite>
    </group>
  )
}

/* ───────── 🚗 니로 운행일지 키박스 (주출입구 옆) ───────── */
export function NiroKiosk({ x, z }) {
  const keyRef = useRef()
  const face = useMemo(
    () =>
      makeTex(512, 640, (g) => {
        g.fillStyle = '#1c2a3a'
        g.fillRect(0, 0, 512, 640)
        g.fillStyle = '#3bc9db'
        g.fillRect(0, 0, 512, 120)
        g.fillStyle = '#0b1724'
        g.font = `900 64px ${FONT}`
        g.textBaseline = 'middle'
        g.textAlign = 'center'
        g.fillText('🚗 NIRO', 256, 64)
        g.fillStyle = '#ffffff'
        g.font = `800 52px ${FONT}`
        g.fillText('법인차량', 256, 190)
        g.fillText('운행일지', 256, 252)
        g.fillStyle = '#ffd43b'
        g.font = `700 34px ${FONT}`
        g.fillText('🔑 키 보관함', 256, 330)
        // 키 고리 자리
        for (let i = 0; i < 3; i++) {
          g.fillStyle = '#495057'
          g.beginPath()
          g.arc(146 + i * 110, 410, 12, 0, Math.PI * 2)
          g.fill()
        }
        g.fillStyle = '#adb5bd'
        g.font = `600 28px ${FONT}`
        g.fillText('운행 전·후 꼭 기록해 주세요', 256, 560)
        g.fillText('클릭 또는 가까이 와서 [운행일지]', 256, 602)
      }),
    []
  )
  useFrame(({ clock }) => {
    if (keyRef.current) keyRef.current.rotation.z = Math.sin(clock.elapsedTime * 1.6) * 0.18
  })
  const open = (e) => {
    e.stopPropagation()
    if (useStore.getState().joined) useStore.getState().set({ modal: 'niro' })
  }
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[0.5, 0.06, 0.3]} />
        <meshStandardMaterial color="#343a40" />
      </mesh>
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.07, 1.0, 0.07]} />
        <meshStandardMaterial color="#868e96" metalness={0.5} roughness={0.3} />
      </mesh>
      <group position={[0, 1.38, 0.02]} rotation={[-0.12, 0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.56, 0.7, 0.06]} />
          <meshStandardMaterial color="#212529" roughness={0.5} />
        </mesh>
        <mesh
          position={[0, 0, 0.032]}
          onClick={open}
          onPointerOver={() => (document.body.style.cursor = 'pointer')}
          onPointerOut={() => (document.body.style.cursor = '')}
        >
          <planeGeometry args={[0.5, 0.625]} />
          <meshBasicMaterial map={face} toneMapped={false} />
        </mesh>
        {/* 흔들리는 자동차 키 */}
        <group ref={keyRef} position={[0.0, -0.05, 0.05]}>
          <mesh position={[0, -0.03, 0]}>
            <torusGeometry args={[0.018, 0.005, 6, 14]} />
            <meshStandardMaterial color="#ced4da" metalness={0.8} roughness={0.2} />
          </mesh>
          <mesh position={[0, -0.08, 0]}>
            <boxGeometry args={[0.04, 0.06, 0.018]} />
            <meshStandardMaterial color="#111" roughness={0.4} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

/* ───────── 📌 관리부 수납장 위 노션 사내 공지·서식함 ───────── */
export function NotionSign({ x, z }) {
  const url = useStore((s) => s.notionUrl)
  const face = useMemo(
    () =>
      makeTex(640, 480, (g) => {
        g.fillStyle = '#ffffff'
        g.fillRect(0, 0, 640, 480)
        g.fillStyle = '#191919'
        g.fillRect(0, 0, 640, 120)
        // 노션 로고 느낌의 N 박스
        g.fillStyle = '#ffffff'
        g.fillRect(34, 26, 70, 70)
        g.fillStyle = '#191919'
        g.font = `900 58px Georgia, serif`
        g.textBaseline = 'middle'
        g.fillText('N', 49, 64)
        g.fillStyle = '#ffffff'
        g.font = `800 46px ${FONT}`
        g.fillText('Notion', 124, 62)
        g.fillStyle = '#191919'
        g.font = `900 62px ${FONT}`
        g.fillText('📌 사내 공지', 40, 200)
        g.fillText('& 서식함', 40, 280)
        g.fillStyle = url ? '#2f9e44' : '#e8590c'
        g.font = `700 32px ${FONT}`
        g.fillText(url ? '● 클릭해서 노션 열기' : '● 링크 등록 필요 (관리부)', 40, 380)
        g.fillStyle = '#868e96'
        g.font = `600 26px ${FONT}`
        g.fillText('공지사항 · 휴가/지출 서식 · 규정', 40, 432)
      }),
    [url]
  )
  useEffect(() => () => face.dispose(), [face])
  const click = (e) => {
    e.stopPropagation()
    if (!useStore.getState().joined) return
    // v10: 사인을 클릭하면 바로 노션을 새 탭으로 (클릭 이벤트 안에서 열어야 팝업 차단이 안 됨)
    openNotion()
  }
  return (
    <group position={[x, 1.0, z]} rotation={[0, Math.PI / 4, 0]}>
      {/* 탁상용 A형 안내판 */}
      <mesh position={[0, 0.23, -0.05]} rotation={[-0.22, 0, 0]} castShadow>
        <boxGeometry args={[0.5, 0.42, 0.025]} />
        <meshStandardMaterial color="#e9d8bd" roughness={0.6} />
      </mesh>
      <mesh
        position={[0, 0.235, -0.032]}
        rotation={[-0.22, 0, 0]}
        onClick={click}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <planeGeometry args={[0.46, 0.345]} />
        <meshBasicMaterial map={face} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.2, -0.16]} rotation={[0.3, 0, 0]}>
        <boxGeometry args={[0.46, 0.38, 0.02]} />
        <meshStandardMaterial color="#c9b28a" />
      </mesh>
      {/* 서식 파일꽂이 */}
      <mesh position={[0.36, 0.09, -0.08]} castShadow>
        <boxGeometry args={[0.16, 0.18, 0.22]} />
        <meshStandardMaterial color="#343a40" />
      </mesh>
      {['#ffffff', '#ffe066', '#a5d8ff'].map((c, i) => (
        <mesh key={c} position={[0.33 + i * 0.03, 0.2, -0.08]}>
          <boxGeometry args={[0.006, 0.12, 0.2]} />
          <meshStandardMaterial color={c} />
        </mesh>
      ))}
    </group>
  )
}

/* ───────────────────── v9 · 책상 위 근태 팻말 ───────────────────── */
function signTexture(label, sub, color) {
  return makeTex(420, 260, (g) => {
    g.fillStyle = '#fffdf8'
    g.fillRect(0, 0, 420, 260)
    g.fillStyle = color
    g.fillRect(0, 0, 420, 18)
    g.fillRect(0, 242, 420, 18)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = '#2b2a28'
    g.font = `900 76px ${FONT}`
    g.fillText(label, 210, sub ? 108 : 132, 390)
    if (sub) {
      g.fillStyle = color
      g.font = `800 44px ${FONT}`
      g.fillText(sub, 210, 190, 390)
    }
  })
}
// 앞뒤 양면 A자 팻말 (어느 쪽에서 봐도 보이게)
export function DeskStatusSign({ label, sub, color, pos }) {
  const map = useMemo(() => signTexture(label, sub, color), [label, sub, color])
  useEffect(() => () => map.dispose(), [map])
  return (
    <group position={pos} scale={1.45}>
      {[1, -1].map((k) => (
        <group key={k} rotation={[0, k === 1 ? 0 : Math.PI, 0]}>
          <mesh position={[0, 0.115, 0.045]} rotation={[-0.38, 0, 0]} castShadow>
            <boxGeometry args={[0.44, 0.27, 0.012]} />
            <meshStandardMaterial color={color} />
          </mesh>
          <mesh position={[0, 0.115, 0.052]} rotation={[-0.38, 0, 0]}>
            <planeGeometry args={[0.42, 0.26]} />
            <meshStandardMaterial map={map} emissive="#ffffff" emissiveMap={map} emissiveIntensity={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/* ───────────────────── v9 · 🎂 생일 케이크 ───────────────────── */
const CONFETTI = ['#ff6b9a', '#ffd43b', '#4dabf7', '#69db7c', '#b197fc', '#ff922b']
export function BirthdayCake({ pos, today, onClick }) {
  const flames = useRef([])
  const conf = useRef()
  const bits = useMemo(
    () => Array.from({ length: 18 }, (_, i) => ({ a: (i / 18) * Math.PI * 2, r: 0.22 + (i % 3) * 0.07, h: 0.25 + (i % 5) * 0.09, sp: 0.6 + (i % 4) * 0.25, c: CONFETTI[i % CONFETTI.length] })),
    []
  )
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    flames.current.forEach((f, i) => f && f.scale.set(1, 0.8 + Math.sin(t * 14 + i * 1.7) * 0.25, 1))
    if (conf.current) {
      conf.current.children.forEach((m, i) => {
        const b = bits[i]
        const a = b.a + t * b.sp
        m.position.set(Math.cos(a) * b.r, b.h + Math.sin(t * 2 + i) * 0.05, Math.sin(a) * b.r)
        m.rotation.set(t * 3 + i, t * 2, 0)
      })
    }
  })
  const over = (e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer'))
  const out = () => (document.body.style.cursor = '')
  return (
    <group position={pos} onClick={(e) => (e.stopPropagation(), onClick && onClick())} onPointerOver={over} onPointerOut={out}>
      <mesh position={[0, 0.006, 0]}>
        <cylinderGeometry args={[0.15, 0.15, 0.012, 24]} />
        <meshStandardMaterial color="#f8f9fa" />
      </mesh>
      <mesh position={[0, 0.055, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.12, 0.09, 24]} />
        <meshStandardMaterial color="#ffc9de" />
      </mesh>
      <mesh position={[0, 0.102, 0]}>
        <cylinderGeometry args={[0.122, 0.122, 0.012, 24]} />
        <meshStandardMaterial color="#fff" />
      </mesh>
      <mesh position={[0, 0.14, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.08, 0.07, 24]} />
        <meshStandardMaterial color="#fff5f8" />
      </mesh>
      {[[0, 0.03], [0.04, -0.03], [-0.04, -0.03]].map(([x, z], i) => (
        <group key={i} position={[x, 0.175, z]}>
          <mesh position={[0, 0.03, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 0.06, 8]} />
            <meshStandardMaterial color={['#4dabf7', '#ffd43b', '#69db7c'][i]} />
          </mesh>
          <mesh ref={(m) => (flames.current[i] = m)} position={[0, 0.072, 0]}>
            <sphereGeometry args={[0.011, 8, 8]} />
            <meshStandardMaterial color="#ffd43b" emissive="#ff9f1c" emissiveIntensity={2.2} />
          </mesh>
        </group>
      ))}
      {/* 클릭하기 쉽게 투명 히트박스 */}
      <mesh position={[0, 0.12, 0]} visible={false}>
        <boxGeometry args={[0.36, 0.3, 0.36]} />
        <meshBasicMaterial />
      </mesh>
      {today && (
        <group ref={conf}>
          {bits.map((b, i) => (
            <mesh key={i}>
              <boxGeometry args={[0.025, 0.012, 0.004]} />
              <meshStandardMaterial color={b.c} emissive={b.c} emissiveIntensity={0.4} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  )
}

/* ───────────────────── v9 · 📦 탕비실 재고 체크 사인 ───────────────────── */
function stockSignTexture(n, req) {
  return makeTex(360, 240, (g) => {
    g.fillStyle = n ? '#fff4e6' : '#ffffff'
    g.fillRect(0, 0, 360, 240)
    g.lineWidth = 10
    g.strokeStyle = n ? '#e8590c' : '#2f6f73'
    g.strokeRect(5, 5, 350, 230)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `900 64px ${FONT}`
    g.fillStyle = '#2b2a28'
    g.fillText('📦 재고·비품', 180, 70)
    g.font = `800 40px ${FONT}`
    g.fillStyle = n ? '#e8590c' : '#2f6f73'
    g.fillText(n ? `🚨 재고 부족 ${n}건` : '✅ 재고 충분', 180, 140)
    g.font = `700 34px ${FONT}`
    g.fillStyle = '#5d564c'
    g.fillText(req ? `📝 비품 요청 진행 ${req}건` : '📝 비품 요청은 오른쪽 패널', 180, 198)
  })
}
export function StockSign({ x, z, ry = 0 }) {
  const n = useStore((s) => Object.keys(s.stock).length)
  const req = useStore((s) => visibleSupplies(s.supplies).filter((r) => r.status !== 'arrived').length)
  const map = useMemo(() => stockSignTexture(n, req), [n, req])
  useEffect(() => () => map.dispose(), [map])
  const ref = useRef()
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = n ? 0.32 + Math.abs(Math.sin(clock.elapsedTime * 4)) * 0.05 : 0.32
  })
  const open = (e) => (e.stopPropagation(), openSideTab('supply'))
  return (
    <group position={[x, 0.92, z]} rotation={[0, ry, 0]} onClick={open} onPointerOver={(e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer'))} onPointerOut={() => (document.body.style.cursor = '')}>
      <mesh position={[0, 0.06, 0]} castShadow>
        <boxGeometry args={[0.03, 0.12, 0.03]} />
        <meshStandardMaterial color="#495057" />
      </mesh>
      <mesh position={[0, 0.2, 0]} rotation={[-0.15, 0, 0]} castShadow>
        <boxGeometry args={[0.38, 0.26, 0.02]} />
        <meshStandardMaterial color={n ? '#e8590c' : '#2f6f73'} />
      </mesh>
      <mesh position={[0, 0.2, 0.012]} rotation={[-0.15, 0, 0]}>
        <planeGeometry args={[0.36, 0.24]} />
        <meshStandardMaterial map={map} emissive="#ffffff" emissiveMap={map} emissiveIntensity={0.45} />
      </mesh>
      {n > 0 && (
        <mesh ref={ref}>
          <sphereGeometry args={[0.035, 12, 12]} />
          <meshStandardMaterial color="#fa5252" emissive="#fa5252" emissiveIntensity={1.2} />
        </mesh>
      )}
    </group>
  )
}

/* ───────────────────── v14 · 📦 택배·비품 보관함 (주출입구 옆) ───────────────────── */
// 관리부가 [도착완료]로 바꾼 비품이 최근 7일 동안 상자로 놓여요 · 주문완료는 '배송 중' 표시
const BOX_COLORS = ['#c8a27a', '#d4b08c', '#b98d62', '#e0c29f', '#a97c50']
function parcelSignTexture(arrived, ordered) {
  return makeTex(512, 200, (g) => {
    g.fillStyle = '#2b2a28'
    g.fillRect(0, 0, 512, 200)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `900 58px ${FONT}`
    g.fillStyle = '#ffd43b'
    g.fillText('📦 택배·비품 보관함', 256, 66)
    g.font = `800 40px ${FONT}`
    g.fillStyle = '#ffffff'
    g.fillText(`도착 ${arrived} · 배송 중 ${ordered}`, 256, 146)
  })
}
function labelTexture(text) {
  return makeTex(256, 128, (g) => {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, 256, 128)
    g.fillStyle = '#2b2a28'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `800 40px ${FONT}`
    g.fillText(text.length > 8 ? text.slice(0, 8) + '…' : text, 128, 64)
  })
}
function Parcel({ r, pos, size }) {
  const map = useMemo(() => labelTexture(r.item), [r.item])
  useEffect(() => () => map.dispose(), [map])
  return (
    <group position={pos}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={size} />
        <meshStandardMaterial color={BOX_COLORS[r.id.charCodeAt(r.id.length - 1) % BOX_COLORS.length]} roughness={0.95} />
      </mesh>
      {/* 테이프 */}
      <mesh position={[0, size[1] / 2 + 0.001, 0]}>
        <boxGeometry args={[size[0] + 0.002, 0.002, 0.05]} />
        <meshStandardMaterial color="#e9d8a6" />
      </mesh>
      {/* 송장 라벨 (앞뒤 양면 · 위에서도 보이게 윗면에도) */}
      {[
        [[0, 0, size[2] / 2 + 0.002], [0, 0, 0]],
        [[0, 0, -size[2] / 2 - 0.002], [0, Math.PI, 0]],
        [[0.04, size[1] / 2 + 0.003, 0.06], [-Math.PI / 2, 0, 0]],
      ].map(([p, r], i) => (
        <mesh key={i} position={p} rotation={r}>
          <planeGeometry args={[Math.min(0.22, size[0] * 0.8), 0.11]} />
          <meshStandardMaterial map={map} />
        </mesh>
      ))}
    </group>
  )
}
export function ParcelShelf({ x, z }) {
  const supplies = useStore((s) => s.supplies)
  const arrived = useMemo(() => shelfParcels(supplies).slice(0, 9), [supplies])
  const ordered = useMemo(() => visibleSupplies(supplies).filter((r) => r.status === 'ordered').length, [supplies])
  const sign = useMemo(() => parcelSignTexture(arrived.length, ordered), [arrived.length, ordered])
  useEffect(() => () => sign.dispose(), [sign])
  const glow = useRef()
  useFrame(({ clock }) => {
    if (glow.current) glow.current.material.emissiveIntensity = arrived.length ? 0.8 + Math.sin(clock.elapsedTime * 3) * 0.4 : 0.15
  })
  const open = (e) => (e.stopPropagation(), openSideTab('supply'))
  // 선반 3단 × 3칸에 상자 배치 (앞쪽 = -z: 북쪽 복도 방향)
  const slots = []
  // 맨 위 칸부터 채워서 위에서 내려다보는 카메라에도 잘 보이게
  for (let lv = 2; lv >= 0; lv--) for (let c = 0; c < 3; c++) slots.push([-0.42 + c * 0.42, 0.08 + lv * 0.42])
  return (
    <group position={[x, 0, z]} rotation={[0, Math.PI, 0]} onClick={open} onPointerOver={(e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer'))} onPointerOut={() => (document.body.style.cursor = '')}>
      {/* 철제 선반 */}
      {[-0.62, 0.62].map((sx) => (
        <mesh key={sx} position={[sx, 0.66, 0]} castShadow>
          <boxGeometry args={[0.04, 1.32, 0.38]} />
          <meshStandardMaterial color="#6c757d" metalness={0.4} roughness={0.5} />
        </mesh>
      ))}
      {[0.06, 0.48, 0.9, 1.3].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.28, 0.03, 0.38]} />
          <meshStandardMaterial color="#adb5bd" metalness={0.3} roughness={0.5} />
        </mesh>
      ))}
      {arrived.map((r, i) => {
        const [sx, sy] = slots[i]
        const h = 0.2 + ((r.qty % 3) * 0.05)
        return <Parcel key={r.id} r={r} pos={[sx, sy + h / 2, 0.02]} size={[0.34, h, 0.28]} />
      })}
      {/* 간판 */}
      <mesh position={[0, 1.62, 0]} castShadow>
        <boxGeometry args={[1.3, 0.5, 0.03]} />
        <meshStandardMaterial color="#2b2a28" />
      </mesh>
      <mesh ref={glow} position={[0, 1.62, 0.022]}>
        <planeGeometry args={[1.26, 0.46]} />
        <meshStandardMaterial map={sign} emissive="#ffffff" emissiveMap={sign} emissiveIntensity={0.5} />
      </mesh>
      {/* 뒷면 간판 (기본 카메라는 남쪽에서 바라보므로 양면) */}
      <mesh position={[0, 1.62, -0.022]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.26, 0.46]} />
        <meshStandardMaterial map={sign} emissive="#ffffff" emissiveMap={sign} emissiveIntensity={0.5} />
      </mesh>
      {/* 클릭 판정 */}
      <mesh position={[0, 0.9, 0]} visible={false}>
        <boxGeometry args={[1.4, 1.9, 0.5]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  )
}
