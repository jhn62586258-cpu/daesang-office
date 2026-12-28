// 🕹️ v22 옥상 아케이드 3D 오브젝트
//   북서쪽 아케이드 코너: 🎵 리듬 스타 게임기 · 🏆 명예의 전당 전광판 · 🥊 펀치 머신 · 🔨 두더지잡기
//   동쪽 데크: 🎣 옥상 낚시터 (옛 BBQ 그릴 자리)
//   카메라는 남쪽에서 북쪽을 바라보므로 게임기 앞면은 +z(남쪽)를 향해요.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from '../../store'
import { ROOF_SPOTS, POND, BOOTH, KIOSKS, TROPHY } from '../layout'
import { NEW_GAMES, LED } from './games'
import { useFameSections } from './ArcadeUI'
import { MEDALS } from './arcade'
import { fishLive } from './fishing'

const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif'
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
// 클릭 판정용 투명 상자
const Hit = ({ args, y }) => (
  <mesh position={[0, y, 0]} visible={false}>
    <boxGeometry args={args} />
    <meshBasicMaterial />
  </mesh>
)
const sinceFx = (k) => {
  const f = useStore.getState().arcadeFx
  return f && f.k === k ? (performance.now() - f.at) / 1000 : 99
}

export function ArcadeScene({ approach, ptr }) {
  return (
    <group>
      {/* 🕹️ v47 파스텔 레트로 게임기 딱 1대 (10종) + 🏆 실시간 LED 명예의 전당 */}
      {KIOSKS.map((k) => (
        <CuteCabinet key={k.id} k={k} onClick={approach(k.id)} ptr={ptr} />
      ))}
      <FameBoard onClick={approach('fame')} ptr={ptr} />
    </group>
  )
}
const POP_ITEMS = [{ e: '🚀', t: '편대전' }, { e: '⚾', t: '야구' }, { e: '🏸', t: '배드민턴' }]
const NEW_ITEMS = NEW_GAMES.map((g) => ({ e: g.e, t: g.led || g.t }))
const KIOSK_INFO = {
  kiosk1: { title: '인기 게임', icon: '🕹️', items: POP_ITEMS },
  kiosk2: { title: '신작 게임', icon: '✨', items: NEW_ITEMS },
  kiosk3: { title: '옥상 오락실', icon: '🕹️', items: [...POP_ITEMS, ...NEW_ITEMS] },
}
function CuteCabinet({ k, onClick, ptr }) {
  const info = KIOSK_INFO[k.id]
  const screen = useMemo(
    () =>
      canvasTex(320, 256, (g, w, h) => {
        const bg = g.createLinearGradient(0, 0, 0, h)
        bg.addColorStop(0, '#1b2350')
        bg.addColorStop(1, '#3b2d6e')
        g.fillStyle = bg
        g.fillRect(0, 0, w, h)
        for (let i = 0; i < 30; i++) {
          g.fillStyle = `rgba(255,255,255,${Math.random() * 0.5})`
          g.fillRect(Math.random() * w, Math.random() * h, 2, 2)
        }
        const n = info.items.length
        const cols = n > 6 ? 5 : n > 3 ? 4 : 3
        const rows = Math.ceil(n / cols)
        const cw = (w - 16) / cols
        const ch = (h - 50) / rows
        g.textAlign = 'center'
        info.items.forEach((it, i) => {
          const cx = 8 + (i % cols) * cw + cw / 2
          const cy = 10 + Math.floor(i / cols) * ch + ch / 2
          g.fillStyle = 'rgba(255,255,255,.12)'
          g.beginPath()
          g.arc(cx, cy, Math.min(cw, ch) * 0.42, 0, Math.PI * 2)
          g.fill()
          g.font = `${Math.min(cw, ch) * 0.5}px sans-serif`
          g.fillText(it.e, cx, cy + Math.min(cw, ch) * 0.18)
        })
        g.fillStyle = k.color
        g.font = `900 24px ${FONT}`
        g.fillText('▶ PRESS START', w / 2, h - 14)
      }),
    []
  )
  const marquee = useMemo(
    () =>
      canvasTex(256, 80, (g, w, h) => {
        g.fillStyle = '#ffffff'
        g.fillRect(0, 0, w, h)
        g.fillStyle = k.accent
        g.font = `900 34px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(`${info.icon} ${info.title}`, w / 2, h / 2 + 2)
      }),
    []
  )
  const top = useRef()
  const glow = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + k.x
    if (top.current) top.current.rotation.y = t * 0.8
    if (glow.current) glow.current.intensity = 0.3 + Math.sin(t * 2.4) * 0.1
  })
  const body = k.color
  const trim = '#ffffff'
  return (
    <group position={[k.x, 0.05, k.z]} onClick={onClick} {...ptr}>
      {/* 동글동글 발 */}
      {[[-0.24, -0.18], [0.24, -0.18], [-0.24, 0.18], [0.24, 0.18]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.04, z]}>
          <sphereGeometry args={[0.055, 10, 8]} />
          <meshStandardMaterial color={trim} roughness={0.4} />
        </mesh>
      ))}
      {/* 아랫몸 (파스텔) + 흰 테두리 */}
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[0.62, 0.72, 0.5]} />
        <meshStandardMaterial color={body} roughness={0.45} />
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * 0.315, 0.62, 0]} castShadow>
          <boxGeometry args={[0.03, 1.12, 0.54]} />
          <meshStandardMaterial color={trim} roughness={0.4} />
        </mesh>
      ))}
      {/* 앞면 코인 투입구 · 하트 */}
      <mesh position={[0, 0.33, 0.252]}>
        <boxGeometry args={[0.16, 0.12, 0.01]} />
        <meshStandardMaterial color={trim} />
      </mesh>
      <mesh position={[0, 0.33, 0.259]}>
        <boxGeometry args={[0.02, 0.07, 0.006]} />
        <meshStandardMaterial color={k.accent} emissive={k.accent} emissiveIntensity={0.6} />
      </mesh>
      {/* 조작판: 큰 조이스틱 공 + 알록달록 버튼 */}
      <mesh position={[0, 0.86, 0.12]} rotation={[0.3, 0, 0]} castShadow>
        <boxGeometry args={[0.6, 0.06, 0.32]} />
        <meshStandardMaterial color={trim} roughness={0.4} />
      </mesh>
      <mesh position={[-0.15, 0.94, 0.15]}>
        <cylinderGeometry args={[0.012, 0.012, 0.1]} />
        <meshStandardMaterial color="#adb5bd" />
      </mesh>
      <mesh position={[-0.15, 1.0, 0.15]}>
        <sphereGeometry args={[0.045, 14, 10]} />
        <meshStandardMaterial color={k.accent} roughness={0.3} />
      </mesh>
      {['#ff8787', '#ffd43b', '#74c0fc'].map((c, i) => (
        <mesh key={c} position={[0.04 + i * 0.09, 0.915, 0.15 + (i % 2) * 0.03]} rotation={[0.3, 0, 0]}>
          <cylinderGeometry args={[0.032, 0.032, 0.03, 14]} />
          <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.35} />
        </mesh>
      ))}
      {/* 화면부 (살짝 뒤로 기울임) */}
      <group position={[0, 1.13, -0.02]} rotation={[-0.12, 0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.6, 0.48, 0.42]} />
          <meshStandardMaterial color={body} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0, 0.212]}>
          <boxGeometry args={[0.5, 0.38, 0.01]} />
          <meshStandardMaterial color={trim} />
        </mesh>
        <mesh position={[0, 0, 0.219]}>
          <planeGeometry args={[0.44, 0.33]} />
          <meshBasicMaterial map={screen} toneMapped={false} />
        </mesh>
      </group>
      {/* 동그란 머리 간판 */}
      <mesh position={[0, 1.48, -0.04]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.13, 0.13, 0.62, 20, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color={trim} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.42, -0.04]} castShadow>
        <boxGeometry args={[0.62, 0.12, 0.26]} />
        <meshStandardMaterial color={trim} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.44, 0.092]}>
        <planeGeometry args={[0.56, 0.17]} />
        <meshBasicMaterial map={marquee} toneMapped={false} />
      </mesh>
      {/* 꼭대기에서 빙글 도는 별 */}
      <group ref={top} position={[0, 1.7, -0.04]}>
        <mesh>
          <octahedronGeometry args={[0.07, 0]} />
          <meshStandardMaterial color="#ffe066" emissive="#ffd43b" emissiveIntensity={0.9} />
        </mesh>
      </group>
      <pointLight ref={glow} position={[0, 1.1, 0.6]} distance={1.8} intensity={0.3} color={k.accent} />
      <Hit args={[0.75, 1.8, 0.7]} y={0.9} />
    </group>
  )
}
// 🏆 트로피 진열대: 화이트 · 원목 2단 선반 + 금 트로피 · 은 · 동 메달 + 명패
function TrophyShelf({ onClick, ptr }) {
  const cup = useRef()
  const plate = useMemo(
    () =>
      canvasTex(256, 64, (g, w, h) => {
        g.fillStyle = '#fff4d6'
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#8a5a00'
        g.font = `900 28px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('🏆 명예의 전당', w / 2, h / 2 + 2)
      }),
    []
  )
  useFrame(({ clock }) => {
    if (cup.current) cup.current.rotation.y = clock.elapsedTime * 0.6
  })
  const gold = { color: '#f2c14e', metalness: 0.85, roughness: 0.22, emissive: '#7a5200', emissiveIntensity: 0.25 }
  const oak = '#d6a46b'
  return (
    <group position={[TROPHY.x, 0.05, TROPHY.z]} onClick={onClick} {...ptr}>
      {/* 2단 선반 */}
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * 0.33, 0.42, 0]} castShadow>
          <boxGeometry args={[0.04, 0.84, 0.36]} />
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
      ))}
      {[0.06, 0.45, 0.84].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.7, 0.05, 0.38]} />
          <meshStandardMaterial color={oak} roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0, 0.25, 0.192]}>
        <planeGeometry args={[0.5, 0.12]} />
        <meshBasicMaterial map={plate} toneMapped={false} />
      </mesh>
      {/* 아래칸: 은 · 동 트로피 */}
      {[[-0.16, '#ced4da'], [0.16, '#d9895b']].map(([x, c]) => (
        <group key={x} position={[x, 0.5, 0]}>
          <mesh position={[0, 0.03, 0]}>
            <cylinderGeometry args={[0.05, 0.06, 0.05, 12]} />
            <meshStandardMaterial color={c} metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.13, 0]}>
            <cylinderGeometry args={[0.08, 0.03, 0.14, 14, 1, true]} />
            <meshStandardMaterial color={c} metalness={0.8} roughness={0.25} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      {/* 맨 위: 빙글 도는 금 트로피 */}
      <group ref={cup} position={[0, 0.87, 0]}>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.09, 0.11, 0.07, 16]} />
          <meshStandardMaterial {...gold} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.02, 0.035, 0.14, 10]} />
          <meshStandardMaterial {...gold} />
        </mesh>
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.13, 0.05, 0.2, 20, 1, true]} />
          <meshStandardMaterial {...gold} side={THREE.DoubleSide} />
        </mesh>
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * 0.14, 0.32, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.05, 0.011, 8, 16, Math.PI]} />
            <meshStandardMaterial {...gold} />
          </mesh>
        ))}
        <mesh position={[0, 0.45, 0]}>
          <octahedronGeometry args={[0.035, 0]} />
          <meshStandardMaterial color="#fff3bf" emissive="#ffd43b" emissiveIntensity={1.2} />
        </mesh>
      </group>
      <pointLight position={[0, 1.3, 0.4]} distance={1.4} intensity={0.3} color="#ffd43b" />
      <Hit args={[0.8, 1.4, 0.5]} y={0.65} />
    </group>
  )
}
// 🎮 새 게임기 화면: 큰 이모지 + 제목 + 한 줄 설명
function newGameScreen(gm) {
  return (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h)
    bg.addColorStop(0, '#0b1030')
    bg.addColorStop(1, gm.body)
    g.fillStyle = bg
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.6})`
      g.fillRect(Math.random() * w, Math.random() * h * 0.6, 2, 2)
    }
    g.textAlign = 'center'
    g.font = '64px sans-serif'
    g.fillText(gm.e, w / 2, 92)
    g.fillStyle = '#fff'
    g.font = `900 ${gm.t.length > 6 ? 22 : 28}px ${FONT}`
    g.fillText(gm.t, w / 2, 140)
    g.fillStyle = gm.accent
    g.font = `700 14px ${FONT}`
    g.fillText('PRESS START', w / 2, 176)
  }
}

/* ───────── 아케이드 코너 바닥 매트 (체크무늬) ───────── */
function ArcadeFloor() {
  const t = useMemo(
    () =>
      canvasTex(512, 128, (g) => {
        for (let x = 0; x < 16; x++)
          for (let y = 0; y < 4; y++) {
            g.fillStyle = (x + y) % 2 ? '#2b2140' : '#3b2d5c'
            g.fillRect(x * 32, y * 32, 32, 32)
          }
      }),
    []
  )
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[4.95, 0.055, 1.85]} receiveShadow>
      <planeGeometry args={[8.2, 2.05]} />
      <meshStandardMaterial map={t} roughness={0.9} transparent opacity={0.92} />
    </mesh>
  )
}

/* ───────── 🎵 리듬 스타 게임기 ───────── */
function RhythmCabinet({ onClick, ptr }) {
  const s = ROOF_SPOTS.rhythm
  const leds = useRef([])
  const screen = useMemo(
    () =>
      canvasTex(256, 200, (g, w, h) => {
        g.fillStyle = '#0b0820'
        g.fillRect(0, 0, w, h)
        const cols = ['#ff4d8d', '#4dd2ff', '#4dd2ff', '#ff4d8d']
        for (let i = 0; i < 4; i++) {
          g.fillStyle = 'rgba(255,255,255,0.06)'
          g.fillRect(40 + i * 45, 0, 40, h)
          ;[30, 80, 125].forEach((y, k) => {
            if ((i + k) % 2) return
            g.fillStyle = cols[i]
            g.fillRect(42 + i * 45, y + i * 7, 36, 10)
          })
        }
        g.fillStyle = '#ffd43b'
        g.fillRect(36, 160, 184, 4)
        g.font = `900 22px ${FONT}`
        g.textAlign = 'center'
        g.fillStyle = '#fff'
        g.fillText('RHYTHM STAR', w / 2, 190)
      }),
    []
  )
  const marquee = useMemo(
    () =>
      canvasTex(256, 64, (g, w, h) => {
        const grd = g.createLinearGradient(0, 0, w, 0)
        grd.addColorStop(0, '#7b2ff7')
        grd.addColorStop(1, '#f107a3')
        g.fillStyle = grd
        g.fillRect(0, 0, w, h)
        g.font = `900 34px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillStyle = '#fff'
        g.fillText('♪ 리듬 스타', w / 2, h / 2 + 2)
      }),
    []
  )
  const glow = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const ap = live.arcade
    const f = useStore.getState().arcadeFx
    const combo = f && f.k === 'rhythm' && performance.now() - f.at < 1500 ? f.v : 0
    if (ap && ap.kind === 'dance') {
      // 🎵 플레이 중: 박자마다 번쩍 · 콤보가 쌓일수록 더 밝고 빠르게 무지개
      const beats = Math.max(0, ((performance.now() - ap.t0) / 60000) * ap.bpm)
      const flash = Math.exp(-(beats % 1) * 5)
      const tier = combo >= 100 ? 3 : combo >= 50 ? 2 : combo >= 20 ? 1 : 0
      leds.current.forEach((m, i) => m && m.color.setHSL((beats * (0.1 + tier * 0.08) + i * 0.1) % 1, 1, 0.35 + flash * (0.3 + tier * 0.08)))
      if (glow.current) {
        glow.current.intensity = 0.4 + flash * (1.2 + tier * 1.2)
        glow.current.color.setHSL((beats * 0.12) % 1, 1, 0.6)
      }
      return
    }
    leds.current.forEach((m, i) => m && m.color.setHSL((t * 0.15 + i * 0.12) % 1, 0.9, 0.6))
    if (glow.current) glow.current.intensity = 0.25
  })
  const btn = ['#ff4d8d', '#4dd2ff', '#4dd2ff', '#ff4d8d']
  return (
    <group position={[s.x, 0, s.z]} onClick={onClick} {...ptr}>
      <mesh position={[0, 0.85, 0]} castShadow>
        <boxGeometry args={[0.95, 1.7, 0.72]} />
        <meshStandardMaterial color="#251a45" roughness={0.5} />
      </mesh>
      {/* 화면 */}
      <mesh position={[0, 1.3, 0.37]} rotation={[-0.12, 0, 0]}>
        <planeGeometry args={[0.74, 0.58]} />
        <meshBasicMaterial map={screen} toneMapped={false} />
      </mesh>
      {/* 조작 패널 + 4버튼 */}
      <mesh position={[0, 0.94, 0.48]} rotation={[0.35, 0, 0]} castShadow>
        <boxGeometry args={[0.95, 0.07, 0.36]} />
        <meshStandardMaterial color="#120c26" />
      </mesh>
      {btn.map((c, i) => (
        <mesh key={i} position={[-0.3 + i * 0.2, 0.99, 0.5]} rotation={[0.35, 0, 0]}>
          <cylinderGeometry args={[0.055, 0.055, 0.04, 16]} />
          <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.6} />
        </mesh>
      ))}
      {/* 상단 간판 */}
      <mesh position={[0, 1.86, 0.2]}>
        <boxGeometry args={[0.98, 0.26, 0.3]} />
        <meshStandardMaterial color="#120c26" />
      </mesh>
      <mesh position={[0, 1.86, 0.355]}>
        <planeGeometry args={[0.92, 0.22]} />
        <meshBasicMaterial map={marquee} toneMapped={false} />
      </mesh>
      {/* 양옆 LED 줄 (무지개로 흐름) */}
      {[-0.485, 0.485].map((x) =>
        [0.3, 0.6, 0.9, 1.2, 1.5].map((y, i) => (
          <mesh key={x + '-' + y} position={[x, y, 0.36]}>
            <boxGeometry args={[0.03, 0.22, 0.03]} />
            <meshBasicMaterial ref={(m) => (leds.current[(x < 0 ? 0 : 5) + i] = m)} toneMapped={false} />
          </mesh>
        ))
      )}
      <pointLight ref={glow} position={[0, 1.6, 0.9]} distance={3.2} intensity={0.25} color="#b197fc" />
      <Hit args={[1.1, 2.1, 0.9]} y={1.05} />
    </group>
  )
}

/* ───────── 🏆 명예의 전당 전광판 ───────── */
function FameBoard({ onClick, ptr }) {
  const s = ROOF_SPOTS.fame
  const secs = useFameSections()
  const bulbs = useRef([])
  // 리듬 스타 칸은 곡마다 6초씩 돌아가며 보여줘요
  const songs = secs.filter((x) => x.spot === 'rhythm')
  const [si, setSi] = useState(0)
  useEffect(() => {
    const iv = setInterval(() => setSi((i) => i + 1), 6000)
    return () => clearInterval(iv)
  }, [])
  // 6초마다 페이지 전환: ① 카트·리듬·두더지·펀치·낚시 ② 배구·홈런 더비·편대전·연타·탕비실 대작전 · 리듬 곡도 돌아가며
  const page = si % 2
  const key = secs.map((x) => x.key + x.rows.map((r) => r.by + r.v + (r.vehE || '')).join(',')).join('|') + '#' + page
  const t = useMemo(() => {
    // 전광판에는 5칸: 카트 · 리듬(곡 순환) · 두더지 · 펀치(타이밍) · 낚시
    // v43: 게임존 핵심 게임 + 눈썰매 + 탕비실 대작전
    const pick = (page ? ['space', 'pantry', 'pantryClear', 'badminton', 'kart'] : ['kart', 'badminton', 'baseball', 'space', 'pantry']).map((k) => secs.find((x) => x.key === k))
    return canvasTex(1280, 720, (g, w, h) => {
      g.fillStyle = '#07061a'
      g.fillRect(0, 0, w, h)
      // LED 점 무늬
      g.fillStyle = 'rgba(255,255,255,0.035)'
      for (let x = 0; x < w; x += 8) for (let y = 0; y < h; y += 8) g.fillRect(x, y, 3, 3)
      g.textAlign = 'center'
      g.font = `900 64px ${FONT}`
      const grd = g.createLinearGradient(300, 0, 980, 0)
      grd.addColorStop(0, '#ffd43b')
      grd.addColorStop(1, '#ff922b')
      g.fillStyle = grd
      g.fillText('🏆 옥상 명예의 전당', w / 2, 86)
      const cw = (w - 60) / 5
      pick.forEach((sec, i) => {
        const x = 30 + i * cw
        g.fillStyle = 'rgba(255,255,255,0.06)'
        g.fillRect(x + 6, 120, cw - 12, 570)
        g.fillStyle = '#fff'
        g.font = `64px ${FONT}`
        g.fillText(sec.e, x + cw / 2, 200)
        g.font = `900 30px ${FONT}`
        g.fillText(sec.l, x + cw / 2, 250)
        g.fillStyle = '#9aa4ff'
        g.font = `700 22px ${FONT}`
        g.fillText(sec.spot === 'rhythm' ? `♪ ${sec.sub}` : sec.sub, x + cw / 2, 282)
        if (sec.soon) {
          g.fillStyle = '#ff6bcb'
          g.font = `900 30px ${FONT}`
          g.fillText('COMING', x + cw / 2, 430)
          g.fillText('SOON', x + cw / 2, 472)
          return
        }
        for (let k = 0; k < 3; k++) {
          const r = sec.rows[k]
          const y = 350 + k * 112
          g.font = `44px ${FONT}`
          g.fillText(MEDALS[k], x + cw / 2, y)
          g.fillStyle = r ? '#ffffff' : 'rgba(255,255,255,0.3)'
          g.font = `800 26px ${FONT}`
          g.fillText(r ? (r.vehE ? r.vehE + ' ' : '') + r.by.split(' ')[0] : '—', x + cw / 2, y + 38) // 🛷 카트는 탄 썰매 이모지
          g.fillStyle = ['#ffd43b', '#dee2e6', '#ffa94d'][k]
          g.font = `900 28px ${FONT}`
          if (r) g.fillText(r.v, x + cw / 2, y + 72)
          g.fillStyle = '#fff'
        }
      })
    })
  }, [key])
  useFrame(({ clock }) => {
    const tt = clock.elapsedTime
    bulbs.current.forEach((m, i) => m && (m.color.setRGB(1, 0.85, 0.35).multiplyScalar(0.55 + 0.45 * (Math.sin(tt * 4 + i * 0.9) > 0 ? 1 : 0.2))))
  })
  const W = 2.5
  const H = 1.42
  const bulbPos = useMemo(() => {
    const out = []
    for (let i = 0; i <= 14; i++) out.push([-W / 2 + (W * i) / 14, H / 2 + 0.06], [-W / 2 + (W * i) / 14, -H / 2 - 0.06])
    for (let i = 1; i < 8; i++) out.push([-W / 2 - 0.06, -H / 2 + (H * i) / 8], [W / 2 + 0.06, -H / 2 + (H * i) / 8])
    return out
  }, [])
  return (
    <group position={[s.x, 0, s.z]} scale={0.74} onClick={onClick} {...ptr}>
      {[-1.3, 1.3].map((x) => (
        <mesh key={x} position={[x, 1.25, -0.05]} castShadow>
          <boxGeometry args={[0.1, 2.5, 0.1]} />
          <meshStandardMaterial color="#f1f3f5" metalness={0.2} roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 1.85, -0.08]} castShadow>
        <boxGeometry args={[W + 0.3, H + 0.3, 0.12]} />
        <meshStandardMaterial color="#1c1a2e" metalness={0.3} />
      </mesh>
      <mesh position={[0, 1.85, -0.015]}>
        <planeGeometry args={[W, H]} />
        <meshBasicMaterial map={t} toneMapped={false} />
      </mesh>
      {bulbPos.map(([x, y], i) => (
        <mesh key={i} position={[x, 1.85 + y, 0]}>
          <sphereGeometry args={[0.025, 8, 6]} />
          <meshBasicMaterial ref={(m) => (bulbs.current[i] = m)} toneMapped={false} />
        </mesh>
      ))}
      {/* 왕관 장식 */}
      <mesh position={[0, 2.78, -0.08]}>
        <coneGeometry args={[0.16, 0.24, 5]} />
        <meshStandardMaterial color="#fcc419" metalness={0.6} roughness={0.3} emissive="#fab005" emissiveIntensity={0.3} />
      </mesh>
      <Hit args={[2.9, 2.0, 0.5]} y={1.85} />
    </group>
  )
}

/* ───────── 🥊 펀치 머신 ───────── */
function PunchMachine({ onClick, ptr }) {
  const s = ROOF_SPOTS.punch
  const pad = useRef()
  const best = useStore((st) => (st.arcadeBest.punch || [])[0])
  const disp = useMemo(
    () =>
      canvasTex(256, 96, (g, w, h) => {
        g.fillStyle = '#100'
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#ff3b3b'
        g.font = `900 22px ${FONT}`
        g.textAlign = 'left'
        g.fillText('BEST', 14, 34)
        g.font = `900 64px "Courier New", monospace`
        g.textAlign = 'right'
        g.fillText(String(best ? Math.round(best.score) : 0).padStart(3, '0'), w - 14, 76)
      }),
    [best && best.score]
  )
  useFrame(() => {
    if (!pad.current) return
    const k = Math.max(sinceFx('punch'), sinceFx('mash') * 3)
    // 맞으면 뒤로 젖혀졌다가 스프링처럼 돌아옴
    pad.current.rotation.x = k < 1.5 ? -1.1 * Math.exp(-k * 3.5) * Math.cos(k * 14) : 0
  })
  return (
    <group position={[s.x, 0, s.z]} onClick={onClick} {...ptr}>
      <mesh position={[0, 0.12, 0]} castShadow>
        <boxGeometry args={[0.8, 0.24, 0.72]} />
        <meshStandardMaterial color="#212529" />
      </mesh>
      <mesh position={[0, 1.05, -0.18]} castShadow>
        <boxGeometry args={[0.56, 1.9, 0.36]} />
        <meshStandardMaterial color="#c92a2a" roughness={0.5} />
      </mesh>
      {/* 노란 줄무늬 */}
      {[0.5, 0.9].map((y) => (
        <mesh key={y} position={[0, y, 0.005]}>
          <boxGeometry args={[0.57, 0.06, 0.02]} />
          <meshStandardMaterial color="#ffd43b" />
        </mesh>
      ))}
      {/* 점수판 */}
      <mesh position={[0, 1.88, -0.12]}>
        <boxGeometry args={[0.62, 0.3, 0.3]} />
        <meshStandardMaterial color="#111" />
      </mesh>
      <mesh position={[0, 1.88, 0.032]}>
        <planeGeometry args={[0.54, 0.2]} />
        <meshBasicMaterial map={disp} toneMapped={false} />
      </mesh>
      {/* 펀치 패드 (위쪽 경첩) */}
      <group ref={pad} position={[0, 1.55, 0.02]}>
        <mesh position={[0, -0.05, 0.05]}>
          <boxGeometry args={[0.06, 0.12, 0.1]} />
          <meshStandardMaterial color="#868e96" metalness={0.7} />
        </mesh>
        <mesh position={[0, -0.32, 0.14]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.19, 0.19, 0.13, 24]} />
          <meshStandardMaterial color="#e03131" roughness={0.35} />
        </mesh>
        <mesh position={[0, -0.32, 0.21]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.13, 0.13, 0.01, 24]} />
          <meshStandardMaterial color="#fff5f5" />
        </mesh>
      </group>
      {/* 옆에 걸린 글러브 */}
      <mesh position={[0.32, 1.1, -0.05]} castShadow>
        <sphereGeometry args={[0.1, 12, 10]} />
        <meshStandardMaterial color="#e03131" roughness={0.4} />
      </mesh>
      <Hit args={[0.9, 2.1, 0.9]} y={1.05} />
    </group>
  )
}

/* ───────── 🔨 두더지잡기 ───────── */
function MoleCabinet({ onClick, ptr }) {
  const s = ROOF_SPOTS.mole
  const moles = useRef([])
  const sign = useMemo(
    () =>
      canvasTex(256, 128, (g, w, h) => {
        g.fillStyle = '#ffd43b'
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#e8590c'
        g.fillRect(0, h - 18, w, 18)
        g.fillStyle = '#5c3d0c'
        g.font = `900 40px ${FONT}`
        g.textAlign = 'center'
        g.fillText('두더지 잡기', w / 2, 62)
        g.font = `44px ${FONT}`
        g.fillText('🔨🐹', w / 2, 104)
      }),
    []
  )
  // 구멍 3×3 (상판 위)
  const holes = useMemo(() => Array.from({ length: 9 }, (_, i) => [(i % 3) - 1, Math.floor(i / 3) - 1]).map(([c, r]) => [c * 0.3, r * 0.24]), [])
  const seeds = useMemo(() => holes.map(() => Math.random() * 10), [holes])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const f = useStore.getState().arcadeFx
    const playing = useStore.getState().modal === 'arcadeMole'
    moles.current.forEach((m, i) => {
      if (!m) return
      // 평소: 가끔 고개 내밀기 · 게임 중: 바쁘게 · 방금 맞은 구멍: 쏙 들어감
      const hitK = f && f.k === 'mole' && f.v === i ? (performance.now() - f.at) / 1000 : 9
      const speed = playing ? 2.6 : 0.8
      const w = Math.sin(t * speed + seeds[i] * 3)
      let up = Math.max(0, w - 0.55) / 0.45
      if (hitK < 0.4) up = 0
      m.position.y = 0.78 + up * 0.13
      m.scale.y = hitK < 0.4 ? 0.5 : 1
    })
  })
  return (
    <group position={[s.x, 0, s.z]} onClick={onClick} {...ptr}>
      <mesh position={[0, 0.4, 0]} castShadow>
        <boxGeometry args={[1.05, 0.8, 0.85]} />
        <meshStandardMaterial color="#2f9e44" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.81, 0]}>
        <boxGeometry args={[1.08, 0.04, 0.88]} />
        <meshStandardMaterial color="#ffd43b" />
      </mesh>
      {holes.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.834, 0]}>
            <cylinderGeometry args={[0.1, 0.1, 0.01, 18]} />
            <meshStandardMaterial color="#1b1b1b" />
          </mesh>
          <mesh ref={(m) => (moles.current[i] = m)} position={[0, 0.78, 0]}>
            <capsuleGeometry args={[0.075, 0.08, 4, 10]} />
            <meshStandardMaterial color="#8b5a2b" />
          </mesh>
        </group>
      ))}
      {/* 뒤 간판 */}
      <mesh position={[0, 1.2, -0.42]} castShadow>
        <boxGeometry args={[1.05, 0.62, 0.05]} />
        <meshStandardMaterial color="#e8590c" />
      </mesh>
      <mesh position={[0, 1.2, -0.39]}>
        <planeGeometry args={[0.96, 0.5]} />
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>
      {/* 뿅망치 */}
      <group position={[0.5, 0.86, 0.32]} rotation={[0, 0.4, 0.2]}>
        <mesh position={[0, 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, 0.32]} />
          <meshStandardMaterial color="#f8f9fa" />
        </mesh>
        <mesh position={[0.17, 0.02, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.13, 12]} />
          <meshStandardMaterial color="#ff6b6b" />
        </mesh>
      </group>
      <Hit args={[1.2, 1.6, 1.0]} y={0.8} />
    </group>
  )
}

/* ───────── 🎣 옥상 낚시터 ───────── */
function FishingPond({ onClick, ptr }) {
  const P = POND
  const fish = useRef([])
  const water = useMemo(() => {
    const t = canvasTex(256, 256, (g, w, h) => {
      // ❄️ v28 꽁꽁 언 빙판 (금 간 얼음 · 하얀 서리)
      g.fillStyle = '#bfe3f7'
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < 18; i++) {
        const gr = g.createRadialGradient(Math.random() * w, Math.random() * h, 0, Math.random() * w, Math.random() * h, 60)
        gr.addColorStop(0, 'rgba(255,255,255,0.5)')
        gr.addColorStop(1, 'rgba(255,255,255,0)')
        g.fillStyle = gr
        g.fillRect(0, 0, w, h)
      }
      g.strokeStyle = 'rgba(255,255,255,0.85)'
      g.lineWidth = 1.5
      for (let i = 0; i < 16; i++) {
        let x = Math.random() * w
        let y = Math.random() * h
        g.beginPath()
        g.moveTo(x, y)
        for (let k = 0; k < 4; k++) {
          x += (Math.random() - 0.5) * 60
          y += (Math.random() - 0.5) * 60
          g.lineTo(x, y)
        }
        g.stroke()
      }
    })
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(2, 2)
    return t
  }, [])
  const sign = useMemo(
    () =>
      canvasTex(256, 200, (g, w, h) => {
        g.fillStyle = '#2e3b33'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = '#a66f3f'
        g.lineWidth = 12
        g.strokeRect(6, 6, w - 12, h - 12)
        g.textAlign = 'center'
        g.fillStyle = '#fff'
        g.font = `900 32px ${FONT}`
        g.fillText('얼음 빙판 낚시터', w / 2, 70)
        g.font = `56px ${FONT}`
        g.fillText('🎣', w / 2, 140)
        g.fillStyle = '#ffd43b'
        g.font = `800 22px ${FONT}`
        g.fillText('빙어 축제 개장!', w / 2, 180)
      }),
    []
  )
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    void t
  })
  const rimH = 0.38
  return (
    <group position={[P.x, 0, P.z]} onClick={onClick} {...ptr}>
      {/* 돌 테두리 */}
      {[
        [0, -P.d / 2, P.w + 0.2, 0.2],
        [0, P.d / 2, P.w + 0.2, 0.2],
        [-P.w / 2, 0, 0.2, P.d],
        [P.w / 2, 0, 0.2, P.d],
      ].map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, rimH / 2, z]} castShadow receiveShadow>
          <boxGeometry args={[w, rimH, d]} />
          <meshStandardMaterial color="#adb5bd" roughness={0.9} />
        </mesh>
      ))}
      {/* ❄️ 빙판 + 가운데 둥근 얼음 구멍 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.34, 0]} receiveShadow>
        <planeGeometry args={[P.w - 0.2, P.d - 0.2]} />
        <meshStandardMaterial map={water} color="#ffffff" roughness={0.08} metalness={0.15} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.345, 0]}>
        <circleGeometry args={[0.3, 28]} />
        <meshStandardMaterial color="#0b3a55" roughness={0.1} />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => (
        <mesh key={'ic' + i} position={[Math.cos((i / 10) * Math.PI * 2) * 0.36, 0.37, Math.sin((i / 10) * Math.PI * 2) * 0.36]} rotation={[i, i * 2, 0]}>
          <dodecahedronGeometry args={[0.06 + (i % 3) * 0.015, 0]} />
          <meshStandardMaterial color="#e7f5ff" roughness={0.2} transparent opacity={0.9} />
        </mesh>
      ))}
      {/* 접이식 낚시 의자 */}
      <group position={[-0.75, 0.34, 0]}>
        <mesh position={[0, 0.2, 0]}>
          <boxGeometry args={[0.34, 0.04, 0.34]} />
          <meshStandardMaterial color="#1971c2" />
        </mesh>
        {[[-0.14, -0.14], [0.14, 0.14], [-0.14, 0.14], [0.14, -0.14]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.1, z]} rotation={[x * z > 0 ? 0.3 : -0.3, 0, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.22]} />
            <meshStandardMaterial color="#495057" />
          </mesh>
        ))}
        <mesh position={[0.3, 0.07, 0.28]}>
          <boxGeometry args={[0.3, 0.14, 0.2]} />
          <meshStandardMaterial color="#e03131" />
        </mesh>
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
        <planeGeometry args={[P.w - 0.2, P.d - 0.2]} />
        <meshStandardMaterial color="#14506b" />
      </mesh>
      {/* 낚싯대 거치대 + 접이식 의자 (서쪽 · 다가설 자리 쪽) */}
      <group position={[-P.w / 2 - 0.05, 0, -0.55]}>
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 1.0]} />
          <meshStandardMaterial color="#495057" />
        </mesh>
        <mesh position={[0.6, 1.0, 0]} rotation={[0, 0, -1.05]}>
          <cylinderGeometry args={[0.012, 0.02, 1.5]} />
          <meshStandardMaterial color="#f08c00" />
        </mesh>
      </group>
      {/* 안내판 */}
      <group position={[-P.w / 2 + 0.25, 0, P.d / 2 - 0.05]} rotation={[0, 0.5, 0]}>
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[0.05, 1.0, 0.05]} />
          <meshStandardMaterial color="#8a5a32" />
        </mesh>
        <mesh position={[0, 1.05, 0.03]}>
          <planeGeometry args={[0.6, 0.47]} />
          <meshStandardMaterial map={sign} />
        </mesh>
      </group>
      <Bobber />
      <Hit args={[P.w + 0.3, 0.8, P.d + 0.3]} y={0.3} />
    </group>
  )
}
// 🎣 낚시 중일 때만 보이는 찌 + 낚싯줄 (거치대 낚싯대 끝 → 찌)
const ROD_TIP = new THREE.Vector3(-POND.w / 2 - 0.05 + 1.25, 1.37, -0.55)
function Bobber() {
  const bob = useRef()
  const line = useRef()
  const v = useMemo(() => ({ a: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), d: new THREE.Vector3() }), [])
  useFrame(({ clock }) => {
    const ph = fishLive.phase
    const on = ph !== 'idle' && ph !== 'charge' && useStore.getState().modal === 'arcadeFish'
    if (bob.current) bob.current.visible = on
    if (line.current) line.current.visible = on
    if (!on) return
    const t = clock.elapsedTime
    const k = ph === 'cast' ? Math.min(1, (performance.now() - fishLive.at) / 700) : 1
    const x = -0.75 + fishLive.power * 1.55
    let y = 0.37 + Math.sin(t * 2.2) * 0.01
    if (ph === 'nibble') y += Math.sin(t * 50) * 0.015
    if (ph === 'bite') y -= 0.05 + Math.sin(t * 30) * 0.02
    if (ph === 'reel') y += Math.sin(t * 25) * 0.03 * (1 + fishLive.tension)
    v.a.set(ROD_TIP.x + (x - ROD_TIP.x) * k, ROD_TIP.y + (y - ROD_TIP.y) * k + Math.sin(k * Math.PI) * 0.4, ROD_TIP.z + (-0.2 - ROD_TIP.z) * k)
    bob.current.position.copy(v.a)
    // 줄 = 두 점을 잇는 가는 원기둥
    v.d.subVectors(v.a, ROD_TIP)
    const len = v.d.length()
    line.current.position.copy(ROD_TIP).addScaledVector(v.d, 0.5)
    line.current.scale.set(1, len, 1)
    line.current.quaternion.setFromUnitVectors(v.up, v.d.normalize())
  })
  return (
    <group>
      <group ref={bob} visible={false}>
        <mesh position={[0, 0.02, 0]}>
          <sphereGeometry args={[0.045, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#f03e3e" />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.045, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, 0.09, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 0.1]} />
          <meshStandardMaterial color="#f03e3e" />
        </mesh>
      </group>
      <mesh ref={line} visible={false}>
        <cylinderGeometry args={[0.004, 0.004, 1, 4]} />
        <meshBasicMaterial color="#f8f9fa" />
      </mesh>
    </group>
  )
}

/* ───────── 🕹️ v25 범용 오락실 게임기 (배구 · 홈런 더비 · 편대전) ───────── */
function RetroCabinet({ id, onClick, ptr, body, accent, title, screen }) {
  const s = ROOF_SPOTS[id]
  const glow = useRef()
  const scr = useMemo(() => canvasTex(256, 200, screen), [])
  const marquee = useMemo(
    () =>
      canvasTex(256, 88, (g, w, h) => {
        g.fillStyle = '#0b0b14'
        g.fillRect(0, 0, w, h)
        g.fillStyle = 'rgba(255,255,255,.05)'
        for (let x = 0; x < w; x += 4) for (let y = 0; y < h; y += 4) g.fillRect(x, y, 2, 2)
        g.strokeStyle = (LED[id] && LED[id].c) || accent
        g.lineWidth = 4
        g.strokeRect(3, 3, w - 6, h - 6)
        g.shadowColor = (LED[id] && LED[id].c) || accent
        g.shadowBlur = 14
        g.font = `900 ${title.length > 10 ? 19 : title.length > 7 ? 24 : 30}px ${FONT}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillStyle = '#fff'
        g.fillText(LED[id] ? `${LED[id].e} ${LED[id].t}` : title, w / 2, h / 2 + 2)
      }),
    []
  )
  useFrame(({ clock }) => {
    const playing = useStore.getState().modal === 'arcade' + id[0].toUpperCase() + id.slice(1)
    if (glow.current) glow.current.intensity = playing ? 0.8 + Math.sin(clock.elapsedTime * 8) * 0.4 : 0.2
  })
  return (
    <group position={[s.x, 0, s.z]} rotation={[0, s.rot || 0, 0]} onClick={onClick} {...ptr}>
      <mesh position={[0, 0.85, 0]} castShadow>
        <boxGeometry args={[0.95, 1.7, 0.72]} />
        <meshStandardMaterial color={body} roughness={0.5} />
      </mesh>
      {/* 옆판 줄무늬 */}
      {[-0.48, 0.48].map((x) => (
        <mesh key={x} position={[x, 0.85, 0]}>
          <boxGeometry args={[0.015, 1.6, 0.6]} />
          <meshStandardMaterial color={accent} />
        </mesh>
      ))}
      <mesh position={[0, 1.3, 0.37]} rotation={[-0.12, 0, 0]}>
        <planeGeometry args={[0.74, 0.58]} />
        <meshBasicMaterial map={scr} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.94, 0.48]} rotation={[0.35, 0, 0]} castShadow>
        <boxGeometry args={[0.95, 0.07, 0.36]} />
        <meshStandardMaterial color="#111" />
      </mesh>
      {/* 조이스틱 + 버튼 2개 */}
      <mesh position={[-0.22, 1.02, 0.5]}>
        <cylinderGeometry args={[0.012, 0.012, 0.12]} />
        <meshStandardMaterial color="#adb5bd" />
      </mesh>
      <mesh position={[-0.22, 1.09, 0.5]}>
        <sphereGeometry args={[0.035, 12, 10]} />
        <meshStandardMaterial color="#e03131" />
      </mesh>
      {[0.12, 0.26].map((x, i) => (
        <mesh key={x} position={[x, 0.99, 0.5]} rotation={[0.35, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.04, 16]} />
          <meshStandardMaterial color={i ? accent : '#4dabf7'} emissive={i ? accent : '#4dabf7'} emissiveIntensity={0.4} />
        </mesh>
      ))}
      {/* 💡 v44 커진 LED 마키 */}
      <mesh position={[0, 1.9, 0.16]}>
        <boxGeometry args={[0.98, 0.36, 0.4]} />
        <meshStandardMaterial color="#111" />
      </mesh>
      <mesh position={[0, 1.9, 0.365]}>
        <planeGeometry args={[0.94, 0.32]} />
        <meshBasicMaterial map={marquee} toneMapped={false} />
      </mesh>
      <pointLight ref={glow} position={[0, 1.5, 0.8]} distance={2.6} intensity={0.2} color={accent} />
      {LED[id] && <LedTag id={id} north={(s.rot || 0) !== 0} />}
      <Hit args={[1.1, 2.1, 0.9]} y={1.05} />
    </group>
  )
}
function drawVolleyScreen(g, w, h) {
  const sky = g.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#74c0fc')
  sky.addColorStop(1, '#e7f5ff')
  g.fillStyle = sky
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#f2d59b'
  g.fillRect(0, 160, w, 40)
  g.fillStyle = '#2f9e44'
  g.fillRect(0, 160, w, 40)
  g.fillStyle = 'rgba(255,255,255,.9)'
  g.fillRect(0, 162, w, 3)
  g.fillStyle = '#495057'
  g.fillRect(w / 2 - 2, 82, 4, 78)
  g.strokeStyle = 'rgba(33,37,41,.55)'
  g.lineWidth = 1
  for (let y = 86; y < 118; y += 6) (g.beginPath(), g.moveTo(w / 2 - 2, y), g.lineTo(w / 2 + 2, y), g.stroke())
  g.fillStyle = '#212529'
  g.fillRect(w / 2 - 2, 82, 4, 34)
  ;[[60, '#4dabf7'], [196, '#ff8787']].forEach(([x, c]) => {
    g.fillStyle = c
    g.beginPath()
    g.ellipse(x, 148, 16, 13, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#ffe0bd'
    g.beginPath()
    g.arc(x, 128, 13, 0, Math.PI * 2)
    g.fill()
  })
  // 셔틀콕
  g.fillStyle = '#fff'
  g.beginPath()
  g.moveTo(104, 52)
  g.lineTo(122, 44)
  g.lineTo(126, 62)
  g.closePath()
  g.fill()
  g.fillStyle = '#ffd43b'
  g.beginPath()
  g.arc(103, 56, 6, 0, Math.PI * 2)
  g.fill()
  // 라켓
  ;[[78, 112, 0.6], [178, 112, -0.6]].forEach(([x, y, a]) => {
    g.save()
    g.translate(x, y)
    g.rotate(a)
    g.strokeStyle = '#343a40'
    g.lineWidth = 3
    g.beginPath()
    g.ellipse(0, -14, 8, 11, 0, 0, Math.PI * 2)
    g.stroke()
    g.beginPath()
    g.moveTo(0, -3)
    g.lineTo(0, 12)
    g.stroke()
    g.restore()
  })
  g.font = `900 22px ${FONT}`
  g.textAlign = 'center'
  g.fillStyle = '#1c7ed6'
  g.fillText('7', 64, 30)
  g.fillStyle = '#e03131'
  g.fillText('5', 192, 30)
}
// 🎣 대물 낚시 게임기 화면
function drawFishScreen(g, w, h) {
  const sky = g.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#a5d8ff')
  sky.addColorStop(0.35, '#d0ebff')
  sky.addColorStop(0.36, '#1c7ed6')
  sky.addColorStop(1, '#0b3d6e')
  g.fillStyle = sky
  g.fillRect(0, 0, w, h)
  g.strokeStyle = '#495057'
  g.lineWidth = 3
  g.beginPath()
  g.moveTo(20, 20)
  g.quadraticCurveTo(120, 10, 170, 60)
  g.stroke()
  g.strokeStyle = 'rgba(255,255,255,.8)'
  g.lineWidth = 1.5
  g.beginPath()
  g.moveTo(170, 60)
  g.lineTo(170, 132)
  g.stroke()
  g.fillStyle = '#ff6b6b'
  g.beginPath()
  g.arc(170, 74, 5, 0, Math.PI * 2)
  g.fill()
  // 대물
  g.fillStyle = '#ffd43b'
  g.beginPath()
  g.ellipse(150, 150, 46, 20, 0, 0, Math.PI * 2)
  g.fill()
  g.beginPath()
  g.moveTo(104, 150)
  g.lineTo(84, 134)
  g.lineTo(84, 166)
  g.closePath()
  g.fill()
  g.fillStyle = '#212529'
  g.beginPath()
  g.arc(182, 145, 4, 0, Math.PI * 2)
  g.fill()
  g.font = `900 22px ${FONT}`
  g.textAlign = 'center'
  g.fillStyle = '#fff'
  g.fillText('BIG FISH!', w / 2, 40)
}
function drawDerbyScreen(g, w, h) {
  g.fillStyle = '#1b2a4a'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#3f9b4a'
  g.beginPath()
  g.moveTo(w / 2, h - 10)
  g.arc(w / 2, h - 10, 160, -Math.PI * 0.75, -Math.PI * 0.25)
  g.closePath()
  g.fill()
  g.strokeStyle = '#ffd43b'
  g.lineWidth = 4
  g.beginPath()
  g.arc(w / 2, h - 10, 160, -Math.PI * 0.75, -Math.PI * 0.25)
  g.stroke()
  g.fillStyle = '#c98e57'
  g.beginPath()
  g.moveTo(w / 2, h - 10)
  g.lineTo(w / 2 + 34, h - 44)
  g.lineTo(w / 2, h - 78)
  g.lineTo(w / 2 - 34, h - 44)
  g.fill()
  g.font = `900 26px ${FONT}`
  g.textAlign = 'center'
  g.fillStyle = '#fff'
  g.fillText('9회말 2아웃', w / 2, 38)
}
function drawSpaceScreen(g, w, h) {
  g.fillStyle = '#05050f'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 40; i++) {
    g.fillStyle = 'rgba(255,255,255,0.6)'
    g.fillRect((i * 53) % w, (i * 37) % h, 2, 2)
  }
  const cols = ['#b197fc', '#ff6b6b', '#ffd43b']
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 6; i++) {
      g.fillStyle = cols[r]
      const x = 40 + i * 36
      const y = 30 + r * 26
      g.fillRect(x - 8, y - 5, 16, 10)
      g.fillRect(x - 12, y + 3, 4, 6)
      g.fillRect(x + 8, y + 3, 4, 6)
    }
  g.fillStyle = '#f8f9fa'
  g.fillRect(w / 2 - 9, 168, 18, 10)
  g.fillRect(w / 2 - 3, 158, 6, 10)
  g.fillStyle = '#ffec99'
  g.fillRect(w / 2 - 1, 120, 3, 12)
}

/* ───────── 💡 v44 게임기 머리 위 LED 이름표 (늘 카메라를 바라봄 · 반짝반짝) + 다가가면 흐르는 한 줄 설명 ───────── */
function ledCanvas(text, color, w, h, phase) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = '#05050c'
    g.beginPath()
    g.roundRect(2, 2, w - 4, h - 4, h * 0.22)
    g.fill()
    g.strokeStyle = color
    g.lineWidth = 5
    g.stroke()
    // 테두리 전구 (번갈아 켜짐)
    const n = Math.floor((w + h) / 18)
    for (let i = 0; i < n * 2; i++) {
      const on = (i + phase) % 2 === 0
      const t = i / (n * 2)
      const per = 2 * (w + h) - 40
      let k = t * per
      let x, y
      if (k < w - 20) (x = 10 + k), (y = 9)
      else if ((k -= w - 20) < h - 20) (x = w - 9), (y = 10 + k)
      else if ((k -= h - 20) < w - 20) (x = w - 10 - k), (y = h - 9)
      else (k -= w - 20), (x = 9), (y = h - 10 - k)
      g.fillStyle = on ? '#fff3bf' : 'rgba(255,243,191,.18)'
      g.beginPath()
      g.arc(x, y, 3, 0, Math.PI * 2)
      g.fill()
    }
    g.fillStyle = 'rgba(255,255,255,.04)'
    for (let x = 0; x < w; x += 5) for (let y = 0; y < h; y += 5) g.fillRect(x, y, 2.5, 2.5)
    g.font = `900 ${Math.round(h * 0.5)}px ${FONT}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.shadowColor = color
    g.shadowBlur = 22
    g.fillStyle = color
    g.fillText(text, w / 2, h / 2 + 3)
    g.shadowBlur = 6
    g.fillStyle = '#ffffff'
    g.fillText(text, w / 2, h / 2 + 3)
  })
}
function LedTag({ id, north }) {
  const L = LED[id]
  const spr = useRef()
  const desc = useRef()
  const texA = useMemo(() => ledCanvas(`${L.e} ${L.t}`, L.c, 512, 128, 0), [])
  const texB = useMemo(() => ledCanvas(`${L.e} ${L.t}`, L.c, 512, 128, 1), [])
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: texA, transparent: true, depthWrite: false, toneMapped: false }), [])
  // 흐르는 한 줄 설명 (LED 전광판 글씨)
  const scroll = useMemo(() => {
    const text = `${L.e} ${L.d}     ★     `
    const c = document.createElement('canvas')
    const g0 = c.getContext('2d')
    g0.font = `800 52px ${FONT}`
    const tw = Math.ceil(g0.measureText(text).width) + 40
    c.width = tw
    c.height = 84
    const g = c.getContext('2d')
    g.fillStyle = '#05050c'
    g.fillRect(0, 0, tw, 84)
    g.fillStyle = 'rgba(255,255,255,.05)'
    for (let x = 0; x < tw; x += 5) for (let y = 0; y < 84; y += 5) g.fillRect(x, y, 2.5, 2.5)
    g.font = `800 52px ${FONT}`
    g.textBaseline = 'middle'
    g.shadowColor = '#ffd43b'
    g.shadowBlur = 16
    g.fillStyle = '#ffe066'
    g.fillText(text, 20, 44)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = THREE.RepeatWrapping
    const vis = 1100 // 화면에 보이는 글자 폭(px)
    t.repeat.x = Math.min(1, vis / tw)
    return { t, m: new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }), tw }
  }, [])
  const y = north ? 2.72 : 2.38
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (spr.current) {
      mat.map = Math.floor(t / 0.35) % 2 ? texB : texA
      const k = 0.88 + Math.sin(t * 5 + id.length) * 0.12
      mat.color.setScalar(k)
    }
    if (desc.current) {
      const on = useStore.getState().nearRoof === id && useStore.getState().floor === 'rooftop'
      desc.current.visible = on
      if (on) scroll.t.offset.x = (t * 0.12 * (1100 / scroll.tw)) % 1
    }
  })
  return (
    <group>
      <sprite ref={spr} material={mat} position={[0, y, 0]} scale={[1.05, 0.26, 1]} renderOrder={5} />
      <group ref={desc} visible={false}>
        <sprite material={scroll.m} position={[0, 3.12, 0]} scale={[2.8, 0.22, 1]} renderOrder={10} />
      </group>
    </group>
  )
}

/* ───────── 🪵 v44 오락실 부스 우드 데크 매트 · 🪑 오락실 스툴 ───────── */
function BoothDeck() {
  const t = useMemo(() => {
    const tx = canvasTex(512, 512, (g, w, h) => {
      for (let i = 0; i < 16; i++) {
        const l = 52 + (i % 3) * 4 + Math.random() * 4
        g.fillStyle = `hsl(28, 45%, ${l}%)`
        g.fillRect(0, i * 32, w, 32)
        g.fillStyle = 'rgba(70,40,15,.35)'
        g.fillRect(0, i * 32, w, 2)
        const off = (i * 137) % w
        g.fillRect(off, i * 32, 2, 32)
        g.strokeStyle = 'rgba(120,70,30,.18)'
        for (let k = 0; k < 4; k++) {
          g.beginPath()
          g.moveTo(0, i * 32 + 6 + k * 6)
          g.bezierCurveTo(w * 0.3, i * 32 + 4 + k * 6, w * 0.6, i * 32 + 10 + k * 6, w, i * 32 + 6 + k * 6)
          g.stroke()
        }
      }
    })
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping
    tx.repeat.set(2.2, 1.4)
    return tx
  }, [])
  const B = BOOTH
  const w = B.gap * 5 + 0.9
  const d = 3.7
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[B.x, 0.052, B.z]} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial map={t} roughness={0.85} />
      </mesh>
      {/* 테두리 */}
      {[
        [0, -d / 2, w + 0.06, 0.06],
        [0, d / 2, w + 0.06, 0.06],
        [-w / 2, 0, 0.06, d],
        [w / 2, 0, 0.06, d],
      ].map(([x, z, ww, dd], i) => (
        <mesh key={i} position={[B.x + x, 0.06, B.z + z]}>
          <boxGeometry args={[ww, 0.04, dd]} />
          <meshStandardMaterial color="#8a5a32" />
        </mesh>
      ))}
    </group>
  )
}
function Stools() {
  const ids = ['volley', 'derby', 'space', 'gWarr', 'gPlane', 'gBrawl', 'gFlower', 'gToegeun', 'gSnow', 'gJet']
  return (
    <group>
      {ids.map((id, i) => {
        const s = ROOF_SPOTS[id]
        const dir = (s.rot || 0) === 0 ? 1 : -1
        const red = i % 2 === 0
        return (
          <group key={id} position={[s.x, 0.05, s.z + dir * 0.9]}>
            <mesh position={[0, 0.02, 0]}>
              <cylinderGeometry args={[0.16, 0.18, 0.04, 16]} />
              <meshStandardMaterial color="#495057" metalness={0.6} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.25, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.44, 8]} />
              <meshStandardMaterial color="#ced4da" metalness={0.8} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.12, 0.012, 6, 16]} />
              <meshStandardMaterial color="#ced4da" metalness={0.8} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.5, 0]} castShadow>
              <cylinderGeometry args={[0.18, 0.17, 0.09, 20]} />
              <meshStandardMaterial color={red ? '#e03131' : '#212529'} roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.548, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.165, 0.018, 8, 24]} />
              <meshStandardMaterial color={red ? '#212529' : '#e03131'} roughness={0.5} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}
