// 🔨 v19 · 뿅망치 효과: 망치가 내려와 뿅! → 캐릭터가 납작 → 별이 빙글빙글 → 띠용~ 하고 튀어오름
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useStore } from './store'
import { BONK_MS } from './bonk'

export default function Bonkable({ name, children }) {
  const at = useStore((s) => s.bonked[name] || 0)
  const body = useRef()
  const hammer = useRef()
  const stars = useRef()
  useFrame(({ clock }) => {
    const t = Date.now() - at
    const on = at && t < BONK_MS
    let sx = 1
    let sy = 1
    if (on) {
      if (t < 180) {
        // 망치가 내려오는 중
      } else if (t < 1500) {
        sy = 0.32
        sx = 1.38
      } else {
        // 띠용~ (감쇠 진동하며 복귀)
        const k = (t - 1500) / (BONK_MS - 1500)
        const wob = Math.sin(k * Math.PI * 5) * (1 - k) * 0.55
        sy = 1 + wob
        sx = 1 - wob * 0.45
      }
    }
    if (body.current) body.current.scale.set(sx, sy, sx)
    if (hammer.current) {
      hammer.current.visible = !!on && t < 900
      // 위에서 내려와 머리를 '뿅' 치고 살짝 튕겨 올라감
      const k = Math.min(1, t / 180)
      const up = t < 180 ? 1 - k : Math.min(1, (t - 180) / 500) * 0.6
      hammer.current.position.y = 1.05 + up * 0.9
      hammer.current.rotation.z = -0.9 + (t < 180 ? k * 0.9 : 0.9 - Math.min(1, (t - 180) / 500) * 0.5)
    }
    if (stars.current) {
      stars.current.visible = !!on && t > 150 && t < 2200
      stars.current.rotation.y = clock.elapsedTime * 5
      stars.current.position.y = sy * 1.12 + 0.18
    }
  })
  return (
    <group>
      <group ref={body}>{children}</group>
      {/* 뿅망치 */}
      <group ref={hammer} visible={false} position={[0.15, 1.9, 0]}>
        <mesh position={[0.42, 0.25, 0]} rotation={[0, 0, 0.6]}>
          <cylinderGeometry args={[0.03, 0.035, 0.7, 8]} />
          <meshStandardMaterial color="#ffd43b" />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.16, 0.16, 0.42, 16]} />
          <meshStandardMaterial color="#ff6b6b" roughness={0.4} />
        </mesh>
        {[-0.22, 0.22].map((x) => (
          <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.17, 0.17, 0.05, 16]} />
            <meshStandardMaterial color="#ffe066" />
          </mesh>
        ))}
      </group>
      {/* 머리 위 별 */}
      <group ref={stars} visible={false}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[Math.cos((i / 4) * Math.PI * 2) * 0.32, Math.sin(i * 1.7) * 0.04, Math.sin((i / 4) * Math.PI * 2) * 0.32]} rotation={[0.4, i, 0]}>
            <octahedronGeometry args={[0.07, 0]} />
            <meshStandardMaterial color="#ffd43b" emissive="#ffc400" emissiveIntensity={0.8} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
