import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from './store'
import { FishBread, Goguma, Mug, Steam as WSteam } from './rooftop/Winter'
import { MarshmallowStick } from './rooftop/Healing'

const SKIN = '#f6d3b8'

function M({ c, ...p }) {
  return <meshStandardMaterial color={c} roughness={0.7} {...p} />
}

// 귀여운 2등신 회사원 캐릭터 (셔츠 + 슬랙스 + 사원증)
// anim: { moving: bool } 을 담은 ref 객체
export default function Character({ anim, shirt: shirt0 = '#a8d0e6', pants: pants0 = '#2f3e55', hair = 'short', hairColor = '#2b2220', holding = null, accessory = null, name = '', outfit = null }) {
  // 👘 v54 설빔 한복: 저고리 · 치마(긴 머리) / 바지(짧은 머리)
  const hb = HANBOK[outfit] || null
  const shirt = hb ? hb.jeogori : shirt0
  const pants = hb ? hb.lower : pants0
  // 🎄 v26 크리스마스 한정 복장 (상단 [🎄 복장 ON/OFF])
  const xmas = useStore((s) => s.xmasOutfit)
  const look = xmasLook(name)
  const hat = accessory || (xmas ? look.hat : null)
  const legL = useRef()
  const legR = useRef()
  const armL = useRef()
  const armR = useRef()
  const body = useRef()
  const head = useRef()
  const phase = useRef(0)
  const amt = useRef(0)
  const sit = useRef(0)
  const air = useRef(0)
  const cheer = useRef(0)

  useFrame((_, dt) => {
    const moving = anim.current?.moving
    const sitting = anim.current?.sitting
    amt.current = THREE.MathUtils.damp(amt.current, moving ? 1 : 0, 10, dt)
    sit.current = THREE.MathUtils.damp(sit.current, sitting ? 1 : 0, 9, dt)
    air.current = THREE.MathUtils.damp(air.current, anim.current?.air ? 1 : 0, 16, dt) // 🦘 공중 자세
    cheer.current = THREE.MathUtils.damp(cheer.current, anim.current?.cheer ? 1 : 0, 9, dt) // 📸 만세 포즈 (v28)
    phase.current += dt * (moving ? 11 : 2)
    const s = Math.sin(phase.current) * amt.current
    const k = sit.current
    // 앉기: 허벅지를 앞으로 접고 팔은 키보드 위로
    const typing = sitting && !moving ? Math.sin(phase.current * 6) * 0.06 : 0
    const a = air.current * (1 - k)
    if (legL.current) legL.current.rotation.x = s * 0.7 * (1 - k) * (1 - a) - 1.45 * k - 0.55 * a
    if (legR.current) legR.current.rotation.x = -s * 0.7 * (1 - k) * (1 - a) - 1.45 * k + 0.35 * a
    if (legL.current) legL.current.rotation.z = 0.08 * k
    if (legR.current) legR.current.rotation.z = -0.08 * k
    if (armL.current) armL.current.rotation.x = (-s * 0.6 * (1 - k) + (-0.85 + typing) * k) * (1 - a) - 2.6 * a
    if (armL.current) armL.current.rotation.z = -0.35 * a
    if (armR.current) {
      const target = holding ? -1.25 : (s * 0.6 * (1 - k) + (-0.85 - typing) * k) * (1 - a) - 2.6 * a
      armR.current.rotation.x = THREE.MathUtils.damp(armR.current.rotation.x, target, 12, dt)
    }
    // 📸 만세 · 브이 포즈 (포토존 · 낚은 것 들어 올리기)
    const ch = cheer.current
    if (ch > 0.01) {
      const wave = Math.sin(phase.current * 3) * 0.12
      if (armL.current) {
        armL.current.rotation.x = THREE.MathUtils.lerp(armL.current.rotation.x, -2.75 + wave, ch)
        armL.current.rotation.z = THREE.MathUtils.lerp(armL.current.rotation.z, -0.45, ch)
      }
      if (armR.current) {
        armR.current.rotation.x = THREE.MathUtils.lerp(armR.current.rotation.x, -2.75 - wave, ch)
        armR.current.rotation.z = 0.45 * ch
      }
    } else if (armR.current) armR.current.rotation.z = 0
    if (body.current)
      body.current.position.y =
        (Math.abs(Math.sin(phase.current)) * 0.05 * amt.current + (1 - amt.current) * Math.sin(phase.current * 0.8) * 0.008) * (1 - k) + 0.03 * k
    if (head.current) head.current.rotation.z = Math.sin(phase.current * 0.5) * 0.04 * amt.current
  })

  return (
    <group>
      {/* 그림자용 원 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[0.28, 24]} />
        <meshBasicMaterial color="#000" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <group ref={body}>
        {/* 다리 (슬랙스) */}
        {[
          [legL, -0.09],
          [legR, 0.09],
        ].map(([r, x], i) => (
          <group key={i} ref={r} position={[x, 0.5, 0]}>
            <mesh position={[0, -0.21, 0]} castShadow>
              <capsuleGeometry args={[0.07, 0.26, 4, 10]} />
              <M c={pants} />
            </mesh>
            <mesh position={[0, -0.44, 0.04]} castShadow>
              <boxGeometry args={[0.13, 0.08, 0.22]} />
              <M c="#3b2a20" roughness={0.4} />
            </mesh>
          </group>
        ))}
        {/* 몸통 (셔츠) */}
        <mesh position={[0, 0.72, 0]} castShadow>
          <capsuleGeometry args={[0.2, 0.22, 6, 16]} />
          <M c={shirt} />
        </mesh>
        {!hb && (
        <>
        {/* 벨트 */}
        <mesh position={[0, 0.55, 0]}>
          <cylinderGeometry args={[0.205, 0.205, 0.05, 20]} />
          <M c="#2a2522" />
        </mesh>
        {/* 셔츠 칼라 + 단추 라인 */}
        <mesh position={[-0.06, 0.92, 0.14]} rotation={[0.4, 0, 0.5]}>
          <boxGeometry args={[0.1, 0.04, 0.08]} />
          <M c="#ffffff" />
        </mesh>
        <mesh position={[0.06, 0.92, 0.14]} rotation={[0.4, 0, -0.5]}>
          <boxGeometry args={[0.1, 0.04, 0.08]} />
          <M c="#ffffff" />
        </mesh>
        {[0.82, 0.72, 0.62].map((y) => (
          <mesh key={y} position={[0, y, 0.2]}>
            <sphereGeometry args={[0.012, 6, 6]} />
            <M c="#f5f5f5" />
          </mesh>
        ))}
        {/* 사원증 목걸이 */}
        <mesh position={[0, 0.84, 0.17]} rotation={[0.25, 0, 0]}>
          <torusGeometry args={[0.13, 0.008, 6, 20, Math.PI]} />
          <M c="#1f6feb" />
        </mesh>
        <group position={[0.0, 0.66, 0.205]} rotation={[0.1, 0, 0]}>
          <mesh>
            <boxGeometry args={[0.09, 0.12, 0.01]} />
            <M c="#ffffff" />
          </mesh>
          <mesh position={[0, 0.025, 0.006]}>
            <boxGeometry args={[0.07, 0.03, 0.002]} />
            <M c="#1f6feb" />
          </mesh>
        </group>
        </>
        )}
        {hb && <HanbokWear hb={hb} skirt={hair === 'long'} />}
        {xmas && !hb && <XmasWear look={look} />}
        {/* 팔 */}
        {[
          [armL, -0.26, false],
          [armR, 0.26, true],
        ].map(([r, x, right], i) => (
          <group key={i} ref={r} position={[x, 0.86, 0]}>
            <mesh position={[0, -0.15, 0]} rotation={[0, 0, x > 0 ? 0.12 : -0.12]} castShadow>
              <capsuleGeometry args={[0.06, 0.2, 4, 10]} />
              <M c={shirt} />
            </mesh>
            <mesh position={[x > 0 ? 0.03 : -0.03, -0.31, 0]} castShadow>
              <sphereGeometry args={[0.06, 12, 12]} />
              <M c={SKIN} />
            </mesh>
            {hb && (
              <mesh position={[x > 0 ? 0.025 : -0.025, -0.255, 0]} rotation={[0, 0, x > 0 ? 0.12 : -0.12]}>
                <cylinderGeometry args={[0.066, 0.066, 0.06, 14]} />
                <M c={hb.cuff} />
              </mesh>
            )}
            {right && holding && <HeldItem kind={holding} />}
          </group>
        ))}
        {/* 머리 */}
        <group ref={head} position={[0, 1.27, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.31, 28, 24]} />
            <M c={SKIN} />
          </mesh>
          {/* 머리카락 */}
          <mesh position={[0, 0.06, -0.02]} scale={[1.06, 0.92, 1.06]} castShadow>
            <sphereGeometry args={[0.31, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            <M c={hairColor} />
          </mesh>
          <mesh position={[0, -0.02, -0.06]} scale={[1.05, 1, 1]}>
            <sphereGeometry args={[0.31, 24, 16, Math.PI * 0.75, Math.PI * 1.5, Math.PI * 0.3, Math.PI * 0.35]} />
            <M c={hairColor} side={THREE.DoubleSide} />
          </mesh>
          {/* 앞머리 */}
          <mesh position={[0.06, 0.17, 0.2]} rotation={[0.6, 0, -0.4]} scale={[1.6, 0.5, 0.8]}>
            <sphereGeometry args={[0.1, 12, 10]} />
            <M c={hairColor} />
          </mesh>
          {hat === 'santa' && <SantaHat />}
          {hat === 'rudolph' && <RudolphBand />}
          {hat === 'beanie' && <Beanie />}
          {hat === 'party' && <PartyHat />}
          {hat === 'sheep' && <SheepTowel />}
          {hat === 'afro' && <AfroBomb />}
          {hat === 'bok' && <BokPin />}
          {hat === 'gat' && <Gat />}
          {hat === 'ayam' && <Ayam />}
          {hair === 'long' && (
            <>
              <mesh position={[0, -0.18, -0.12]} scale={[1, 1.4, 0.7]} castShadow>
                <sphereGeometry args={[0.27, 20, 16]} />
                <M c={hairColor} />
              </mesh>
              <mesh position={[-0.27, -0.1, 0.02]} scale={[0.4, 1.3, 0.6]}>
                <sphereGeometry args={[0.16, 12, 10]} />
                <M c={hairColor} />
              </mesh>
              <mesh position={[0.27, -0.1, 0.02]} scale={[0.4, 1.3, 0.6]}>
                <sphereGeometry args={[0.16, 12, 10]} />
                <M c={hairColor} />
              </mesh>
            </>
          )}
          {/* 눈 */}
          {[-0.1, 0.1].map((x) => (
            <group key={x} position={[x, 0.0, 0.28]}>
              <mesh scale={[1, 1.25, 0.6]}>
                <sphereGeometry args={[0.04, 12, 12]} />
                <M c="#1d1d1f" roughness={0.2} />
              </mesh>
              <mesh position={[0.012, 0.018, 0.02]}>
                <sphereGeometry args={[0.012, 8, 8]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
            </group>
          ))}
          {/* 볼터치 */}
          {[-0.17, 0.17].map((x) => (
            <mesh key={x} position={[x, -0.08, 0.25]} scale={[1, 0.6, 0.4]}>
              <sphereGeometry args={[0.05, 10, 10]} />
              <meshStandardMaterial color="#ff9a9a" transparent opacity={0.6} />
            </mesh>
          ))}
          {/* 입 */}
          <mesh position={[0, -0.1, 0.285]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.035, 0.009, 6, 12, Math.PI]} />
            <M c="#b5534a" />
          </mesh>
        </group>
      </group>
    </group>
  )
}

// 🍭 v60 거대한 무지개 솜사탕 (막대 + 몽글몽글 6색)
const RB = ['#ffb3c7', '#ffd8a8', '#fff3bf', '#c3fae8', '#a5d8ff', '#d0bfff']
function CottonCandyStick() {
  return (
    <group position={[0.05, -0.4, 0.12]} rotation={[0.35, 0, -0.25]} scale={1.3}>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.6, 6]} />
        <meshStandardMaterial color="#fffaf0" />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => {
        const a = i * 2.39996
        const k = (i + 0.5) / 12
        const rr = Math.sqrt(1 - (2 * k - 1) ** 2)
        return (
          <mesh key={i} position={[Math.cos(a) * rr * 0.17, 0.72 + (2 * k - 1) * 0.15, Math.sin(a) * rr * 0.17]}>
            <sphereGeometry args={[0.11, 10, 8]} />
            <meshStandardMaterial color={RB[i % RB.length]} roughness={1} emissive={RB[i % RB.length]} emissiveIntensity={0.15} />
          </mesh>
        )
      })}
    </group>
  )
}
function HeldItem({ kind }) {
  if (kind === 'marshmallow') return <MarshmallowStick /> // 🍡 v32 캠프파이어
  if (kind === 'cottoncandy') return <CottonCandyStick /> // 🍭 v60 무지개 솜사탕
  // 🐟 v28 붕어빵 · 🍠 군고구마 · 🍫 핫초코 (김이 모락모락)
  if (kind === 'fishbread' || kind === 'goguma' || kind === 'cocoa')
    return (
      <group position={[0.03, -0.37, 0.07]}>
        {kind === 'fishbread' && <FishBread rotation={[0, Math.PI / 2, 0.3]} scale={1.15} />}
        {kind === 'goguma' && <Goguma rotation={[0.4, 0, 0]} scale={1.1} />}
        {kind === 'cocoa' && <Mug color="#c92a2a" />}
        <group position={[0, kind === 'cocoa' ? 0.12 : 0.06, 0]}>
          <WSteam n={4} h={0.32} w={0.04} size={0.028} speed={0.55} />
        </group>
      </group>
    )
  if (kind === 'coffee')
    return (
      <group position={[0.03, -0.36, 0.05]} rotation={[1.25, 0, 0]}>
        {/* 따뜻한 머그잔 + 손잡이 */}
        <mesh castShadow>
          <cylinderGeometry args={[0.065, 0.055, 0.16, 18]} />
          <meshStandardMaterial color="#fff8f0" roughness={0.35} />
        </mesh>
        <mesh position={[0, -0.01, 0]}>
          <cylinderGeometry args={[0.0665, 0.059, 0.05, 18]} />
          <meshStandardMaterial color="#d6336c" roughness={0.4} />
        </mesh>
        <mesh position={[0.075, 0.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.035, 0.012, 8, 16]} />
          <meshStandardMaterial color="#fff8f0" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.072, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.058, 18]} />
          <meshStandardMaterial color="#5a3a22" roughness={0.2} />
        </mesh>
        <Steam />
      </group>
    )
  return (
    <group position={[0.03, -0.38, 0.06]} rotation={[1.25, 0, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.08, 0.025, 20]} />
        <meshStandardMaterial color="#d49a5a" roughness={0.9} />
      </mesh>
      {[
        [0.03, 0.02],
        [-0.03, -0.01],
        [0.0, -0.04],
        [-0.02, 0.04],
      ].map(([a, b], i) => (
        <mesh key={i} position={[a, b, 0.014]}>
          <sphereGeometry args={[0.012, 6, 6]} />
          <meshStandardMaterial color="#3d2416" />
        </mesh>
      ))}
    </group>
  )
}

// ☕ 모락모락 김
function Steam() {
  const puffs = useRef([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    puffs.current.forEach((m, i) => {
      if (!m) return
      const k = (t * 0.55 + i / 4) % 1
      m.position.set(Math.sin(t * 2 + i * 1.7) * 0.025 * k, 0.09 + k * 0.32, Math.cos(t * 1.6 + i) * 0.015 * k)
      m.scale.setScalar(0.5 + k * 1.4)
      m.material.opacity = 0.5 * Math.sin(k * Math.PI)
    })
  })
  return [0, 1, 2, 3].map((i) => (
    <mesh key={i} ref={(m) => (puffs.current[i] = m)}>
      <sphereGeometry args={[0.03, 8, 8]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.4} depthWrite={false} />
    </mesh>
  ))
}

// ⚡ v57 벼락 맞은 시커먼 아프로 폭탄머리 + 얼굴 검댕 + 머리에서 모락모락 연기
const AFRO_PUFFS = (() => {
  const out = []
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996
    const yk = 1 - (i / 25) * 1.2
    const r = Math.sqrt(Math.max(0, 1 - yk * yk))
    out.push([Math.cos(a) * r * 0.42, 0.12 + yk * 0.34, Math.sin(a) * r * 0.42 - 0.04, 0.17 + (i % 3) * 0.02])
  }
  return out
})()
function AfroBomb() {
  const smoke = useRef()
  useFrame(({ clock }) => {
    smoke.current?.children.forEach((m, i) => {
      const k = (clock.elapsedTime * 0.45 + i / 4) % 1
      m.position.set(Math.sin(i * 2 + clock.elapsedTime) * 0.12, 0.62 + k * 0.7, -0.05 + Math.cos(i) * 0.08)
      m.scale.setScalar(0.6 + k * 1.4)
      m.material.opacity = 0.55 * (1 - k)
    })
  })
  return (
    <group>
      {AFRO_PUFFS.map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y + 0.08, z]} castShadow>
          <sphereGeometry args={[r, 10, 8]} />
          <meshStandardMaterial color={i % 4 ? '#141414' : '#1f1b18'} roughness={1} />
        </mesh>
      ))}
      {/* 검댕 */}
      {[
        [-0.15, -0.02, 0.07],
        [0.13, 0.05, 0.06],
        [0.02, -0.14, 0.05],
        [-0.05, 0.14, 0.045],
      ].map(([x, y, r], i) => (
        <mesh key={'s' + i} position={[x, y, 0.29]} scale={[1, 0.7, 0.25]}>
          <sphereGeometry args={[r, 10, 8]} />
          <meshStandardMaterial color="#2b2b2b" transparent opacity={0.7} roughness={1} />
        </mesh>
      ))}
      <group ref={smoke}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.08, 8, 6]} />
            <meshBasicMaterial color="#6c6c6c" transparent opacity={0.4} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

// ───────── 👘 v54 설빔 한복 ─────────
export const HANBOK = {
  'hb-pink': { l: '분홍 설빔', jeogori: '#ffe3ec', lower: '#ff9fbd', cuff: '#ff6f9c', collar: '#f06595', ribbon: '#d6336c' },
  'hb-sky': { l: '하늘 설빔', jeogori: '#e3f2ff', lower: '#8ec5f7', cuff: '#5aa6ee', collar: '#4c8ee0', ribbon: '#1c64c2' },
  'hb-green': { l: '연두 설빔', jeogori: '#effadf', lower: '#a9e28f', cuff: '#79c35b', collar: '#5fae45', ribbon: '#2f8a2f' },
  'hb-yellow': { l: '노랑 설빔', jeogori: '#fff8d6', lower: '#ffcf5c', cuff: '#ffb02e', collar: '#f59f00', ribbon: '#e8590c' },
}
function HanbokWear({ hb, skirt }) {
  return (
    <group>
      {/* 동정(흰 깃) + 색 깃 — 오른쪽 섶이 위로 겹치는 V자 */}
      {[-1, 1].map((k) => (
        <group key={k}>
          <mesh position={[k * 0.06, 0.875, 0.165]} rotation={[0.35, 0, k * 0.62]}>
            <boxGeometry args={[0.045, 0.22, 0.03]} />
            <M c={hb.collar} />
          </mesh>
          <mesh position={[k * 0.075, 0.905, 0.172]} rotation={[0.35, 0, k * 0.62]}>
            <boxGeometry args={[0.022, 0.16, 0.03]} />
            <M c="#ffffff" />
          </mesh>
        </group>
      ))}
      {/* 저고리 밑단 선 */}
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.212, 0.212, 0.035, 22]} />
        <M c={hb.collar} />
      </mesh>
      {/* 고름 (매듭 + 길게 늘어진 두 가닥) */}
      <group position={[0.05, 0.74, 0.2]}>
        <mesh scale={[1.3, 1, 0.6]}>
          <sphereGeometry args={[0.03, 10, 8]} />
          <M c={hb.ribbon} />
        </mesh>
        <mesh position={[-0.008, -0.11, 0.008]} rotation={[0.1, 0, 0.12]}>
          <boxGeometry args={[0.045, 0.2, 0.012]} />
          <M c={hb.ribbon} />
        </mesh>
        <mesh position={[0.035, -0.09, 0.012]} rotation={[0.1, 0, -0.18]}>
          <boxGeometry args={[0.04, 0.16, 0.012]} />
          <M c={hb.ribbon} />
        </mesh>
      </group>
      {skirt ? (
        <>
          {/* 치마: 가슴 아래부터 풍성하게 */}
          <mesh position={[0, 0.3, 0]} castShadow>
            <cylinderGeometry args={[0.215, 0.33, 0.6, 26, 1, true]} />
            <M c={hb.lower} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.2, 0.33, 26]} />
            <M c={hb.lower} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.325, 0.332, 0.05, 26, 1, true]} />
            <M c={hb.cuff} side={THREE.DoubleSide} />
          </mesh>
        </>
      ) : (
        /* 바지 허리띠 */
        <mesh position={[0, 0.55, 0]}>
          <cylinderGeometry args={[0.208, 0.208, 0.05, 20]} />
          <M c={hb.cuff} />
        </mesh>
      )}
    </group>
  )
}

// 🧧 복주머니 머리핀 (옆머리)
function BokPin() {
  return (
    <group position={[0.24, 0.16, 0.1]} rotation={[0, 0, -0.5]} scale={0.9}>
      <mesh position={[0, -0.02, 0]} scale={[1, 0.95, 0.8]} castShadow>
        <sphereGeometry args={[0.075, 14, 12]} />
        <meshStandardMaterial color="#e03131" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.055, 0]}>
        <cylinderGeometry args={[0.03, 0.05, 0.04, 12]} />
        <meshStandardMaterial color="#e03131" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.045, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.04, 0.01, 6, 16]} />
        <meshStandardMaterial color="#fcc419" metalness={0.5} roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.01, 0.06]}>
        <circleGeometry args={[0.03, 16]} />
        <meshStandardMaterial color="#fcc419" metalness={0.4} roughness={0.3} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.03, -0.1, 0]} rotation={[0, 0, k * 0.2]}>
          <cylinderGeometry args={[0.006, 0.006, 0.08, 5]} />
          <meshStandardMaterial color="#fcc419" />
        </mesh>
      ))}
    </group>
  )
}
// 🎩 갓 (선비 모자) — 반투명 검은 챙 + 높은 모자 + 갓끈
function Gat() {
  return (
    <group position={[0, 0.22, -0.01]} rotation={[-0.08, 0, 0]}>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.58, 0.58, 0.012, 40]} />
        <meshStandardMaterial color="#1a1a1a" transparent opacity={0.72} roughness={0.4} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.58, 0.008, 6, 48]} />
        <meshStandardMaterial color="#111" />
      </mesh>
      <mesh position={[0, 0.17, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.19, 0.3, 24]} />
        <meshStandardMaterial color="#141414" transparent opacity={0.88} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.322, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.01, 24]} />
        <meshStandardMaterial color="#0d0d0d" />
      </mesh>
      {/* 갓끈 (구슬) */}
      {[-1, 1].map((k) => (
        <group key={k}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <mesh key={i} position={[k * (0.3 - i * 0.012), -0.04 - i * 0.07, 0.12 + i * 0.02]}>
              <sphereGeometry args={[0.014, 6, 6]} />
              <meshStandardMaterial color={i % 2 ? '#e9c46a' : '#c0392b'} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}
// 🎀 아얌 (전통 털모자 · 뒤로 늘어진 붉은 드림)
function Ayam() {
  return (
    <group position={[0, 0.1, -0.02]} rotation={[-0.15, 0, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.31, 0.07, 12, 32]} />
        <meshStandardMaterial color="#3b2b24" roughness={1} />
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.29, 0.045, 10, 32]} />
        <meshStandardMaterial color="#8b1e3f" roughness={0.6} />
      </mesh>
      {/* 앞 · 뒤 산호 술 장식 */}
      {[0.3, -0.3].map((z, i) => (
        <mesh key={z} position={[0, 0.1, z]}>
          <sphereGeometry args={[0.035, 10, 8]} />
          <meshStandardMaterial color={i ? '#e03131' : '#ff6b6b'} roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 0.13, 0.29]}>
        <sphereGeometry args={[0.022, 8, 6]} />
        <meshStandardMaterial color="#fcc419" metalness={0.4} />
      </mesh>
      {/* 뒤로 늘어진 드림 2가닥 */}
      {[-1, 1].map((k) => (
        <group key={k} position={[k * 0.06, 0.02, -0.3]} rotation={[0.25, 0, k * 0.05]}>
          <mesh position={[0, -0.25, 0]}>
            <boxGeometry args={[0.09, 0.5, 0.012]} />
            <meshStandardMaterial color="#b02a37" roughness={0.6} />
          </mesh>
          <mesh position={[0, -0.47, 0.007]}>
            <boxGeometry args={[0.09, 0.05, 0.012]} />
            <meshStandardMaterial color="#fcc419" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// 🎅 산타 모자
function SantaHat() {
  return (
    <group position={[0, 0.17, -0.02]} rotation={[-0.15, 0, 0.12]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.27, 0.06, 10, 28]} />
        <meshStandardMaterial color="#ffffff" roughness={1} />
      </mesh>
      <group position={[0, 0.03, 0]} rotation={[0, 0, -0.45]}>
        <mesh position={[0, 0.2, 0]} castShadow>
          <coneGeometry args={[0.26, 0.42, 20]} />
          <meshStandardMaterial color="#e03131" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <sphereGeometry args={[0.065, 12, 12]} />
          <meshStandardMaterial color="#ffffff" roughness={1} />
        </mesh>
      </group>
    </group>
  )
}

// 🧶 털모자 (v10)
function Beanie() {
  return (
    <group position={[0, 0.12, -0.01]} rotation={[-0.12, 0, 0]}>
      <mesh castShadow>
        <sphereGeometry args={[0.335, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        <meshStandardMaterial color="#4c6ef5" roughness={1} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.325, 0.055, 10, 30]} />
        <meshStandardMaterial color="#edf2ff" roughness={1} />
      </mesh>
      {[0.12, 0.2].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[Math.sqrt(0.335 ** 2 - y ** 2) + 0.004, 0.012, 6, 30]} />
          <meshStandardMaterial color="#748ffc" roughness={1} />
        </mesh>
      ))}
      <mesh position={[0, 0.37, 0]} castShadow>
        <sphereGeometry args={[0.08, 12, 12]} />
        <meshStandardMaterial color="#edf2ff" roughness={1} />
      </mesh>
    </group>
  )
}

// 🐑 v47 찜질방 양머리 (온천에서 수건으로 돌돌 말아 쓰기)
function SheepTowel() {
  const towel = '#fff0f6'
  const line = '#f783ac'
  return (
    <group position={[0, 0.1, -0.01]} rotation={[-0.1, 0, 0]}>
      {/* 이마를 감싼 수건 띠 */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.33, 0.07, 10, 30]} />
        <meshStandardMaterial color={towel} roughness={1} />
      </mesh>
      <mesh position={[0, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.31, 0.012, 6, 30]} />
        <meshStandardMaterial color={line} roughness={1} />
      </mesh>
      {/* 정수리 덮개 */}
      <mesh position={[0, 0.02, 0]}>
        <sphereGeometry args={[0.32, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42]} />
        <meshStandardMaterial color={towel} roughness={1} />
      </mesh>
      {/* 양쪽에 돌돌 말린 양 귀 */}
      {[-1, 1].map((k) => (
        <group key={k} position={[k * 0.3, 0.12, 0.02]} rotation={[0, k * 1.35, 0]}>
          <mesh castShadow>
            <torusGeometry args={[0.075, 0.045, 10, 18]} />
            <meshStandardMaterial color={towel} roughness={1} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.04, 10, 8]} />
            <meshStandardMaterial color={towel} roughness={1} />
          </mesh>
          <mesh rotation={[0, 0, 0]}>
            <torusGeometry args={[0.04, 0.008, 6, 14]} />
            <meshStandardMaterial color={line} roughness={1} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// 🥳 파티 모자 (v10 · 생일에 딱)
function PartyHat() {
  return (
    <group position={[0.06, 0.3, 0]} rotation={[0, 0, -0.2]}>
      <mesh position={[0, 0.16, 0]} castShadow>
        <coneGeometry args={[0.15, 0.36, 20]} />
        <meshStandardMaterial color="#f783ac" roughness={0.6} />
      </mesh>
      {[0.06, 0.16, 0.26].map((y, i) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.15 * (1 - (y + 0.02) / 0.36) + 0.006, 0.012, 6, 24]} />
          <meshStandardMaterial color={['#ffd43b', '#4dabf7', '#69db7c'][i]} />
        </mesh>
      ))}
      <mesh position={[0, 0.36, 0]}>
        <sphereGeometry args={[0.045, 10, 10]} />
        <meshStandardMaterial color="#ffd43b" emissive="#ffb703" emissiveIntensity={0.4} />
      </mesh>
    </group>
  )
}

// 🦌 루돌프 머리띠 + 빨간 코
function RudolphBand() {
  const brown = <meshStandardMaterial color="#8b5a2b" roughness={0.6} />
  const antler = (side) => (
    <group position={[side * 0.15, 0.27, -0.02]} rotation={[0, 0, -side * 0.35]}>
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.018, 0.024, 0.2, 8]} />
        {brown}
      </mesh>
      <mesh position={[side * 0.05, 0.13, 0]} rotation={[0, 0, -side * 0.9]}>
        <cylinderGeometry args={[0.014, 0.016, 0.1, 8]} />
        {brown}
      </mesh>
      <mesh position={[-side * 0.035, 0.17, 0]} rotation={[0, 0, side * 0.8]}>
        <cylinderGeometry args={[0.013, 0.015, 0.08, 8]} />
        {brown}
      </mesh>
    </group>
  )
  return (
    <group>
      <mesh position={[0, 0.0, -0.02]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.32, 0.018, 8, 32, Math.PI]} />
        <meshStandardMaterial color="#c92a2a" roughness={0.5} />
      </mesh>
      {antler(-1)}
      {antler(1)}
      <mesh position={[0, -0.05, 0.3]}>
        <sphereGeometry args={[0.05, 14, 14]} />
        <meshStandardMaterial color="#ff2b2b" emissive="#ff2020" emissiveIntensity={0.6} roughness={0.25} />
      </mesh>
    </group>
  )
}

// ───────── 🎄 v26 크리스마스 한정 복장 ─────────
// 이름으로 정해지는 고정 조합 → 누구 화면에서 봐도 같은 사람은 같은 복장
function hashName(n) {
  let h = 7
  for (const ch of String(n || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h
}
export function xmasLook(name) {
  const h = hashName(name)
  return {
    hat: h % 2 ? 'rudolph' : 'santa', // 산타 모자 / 루돌프 머리띠
    scarf: (h >> 1) % 2 ? 'red' : 'green', // 빨강·초록 체크 머플러 (바탕색)
    cape: (h >> 2) % 3 === 2 ? '#1f6b3f' : '#c8262c', // 산타 망토 (가끔 초록 엘프 망토)
  }
}
const checkTex = {}
function scarfTexture(kind) {
  if (checkTex[kind]) return checkTex[kind]
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  const A = kind === 'red' ? '#c8262c' : '#1f6b3f'
  const B = kind === 'red' ? '#1f6b3f' : '#c8262c'
  g.fillStyle = A
  g.fillRect(0, 0, 64, 64)
  g.globalAlpha = 0.85
  g.fillStyle = B
  g.fillRect(0, 22, 64, 20)
  g.fillRect(22, 0, 20, 64)
  g.globalAlpha = 0.9
  g.fillStyle = '#f4ead8'
  g.fillRect(0, 30, 64, 4)
  g.fillRect(30, 0, 4, 64)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(4, 1)
  t.colorSpace = THREE.SRGBColorSpace
  checkTex[kind] = t
  return t
}
function XmasWear({ look }) {
  const tex = scarfTexture(look.scarf)
  return (
    <group>
      {/* 체크 머플러: 목 둘레 + 앞으로 늘어진 끝자락 */}
      <mesh position={[0, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.165, 0.06, 10, 24]} />
        <meshStandardMaterial map={tex} roughness={0.95} />
      </mesh>
      <mesh position={[0.1, 0.8, 0.19]} rotation={[0.15, 0, -0.08]} castShadow>
        <boxGeometry args={[0.1, 0.26, 0.035]} />
        <meshStandardMaterial map={tex} roughness={0.95} />
      </mesh>
      {[-0.03, 0, 0.03].map((x) => (
        <mesh key={x} position={[0.1 + x, 0.655, 0.2]}>
          <boxGeometry args={[0.018, 0.04, 0.018]} />
          <meshStandardMaterial color={look.scarf === 'red' ? '#c8262c' : '#1f6b3f'} />
        </mesh>
      ))}
      {/* 산타 망토: 어깨에서 등 뒤로 + 흰 털 장식 */}
      <mesh position={[0, 0.7, -0.01]} castShadow>
        <cylinderGeometry args={[0.22, 0.32, 0.5, 20, 1, true, Math.PI / 2 + 0.25, Math.PI - 0.5]} />
        <meshStandardMaterial color={look.cape} roughness={0.8} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.455, -0.01]}>
        <cylinderGeometry args={[0.335, 0.335, 0.05, 20, 1, true, Math.PI / 2 + 0.25, Math.PI - 0.5]} />
        <meshStandardMaterial color="#fbfaf6" roughness={1} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.94, -0.02]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.2, 0.035, 8, 20, Math.PI]} />
        <meshStandardMaterial color="#fbfaf6" roughness={1} />
      </mesh>
    </group>
  )
}
