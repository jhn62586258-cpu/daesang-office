// 🏂 v56 하늘 보드(눈썰매) 트랙 업그레이드
//   · 🐟 황금 붕어빵 코인 (점수) · ⛄ 미니 눈사람 장애물 (휘청 + 감속) · 🧊 파란 눈뭉치 상자 → [❄️ 눈덩이 발사]
//   · 맞은 동료 보더는 2초간 빙글빙글 + 화면 눈보라  (/kart_hits/{세션}/{id} { by, at } — 받자마자 삭제)
//   · 👻 1등 고스트: /kart_ghost { by, ms, p:"s,l;..." } (더 빠른 기록이 나오면 덮어씀) · 내 최고 기록 고스트는 이 기기에 저장
//   · 🏆 오늘의 보드 랭킹 TOP 3 표지판 (출발점)
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from '../store'
import { dbOn, dbSet, dbRemove, newKey } from '../db'
import { getSessionKey } from '../net'

let K = null // Kart.jsx 에서 넘겨받는 { race, frameAt, TRACK_LEN, beep, spray, KartModel, fmtMs }
export function linkKart(k) {
  K = k
}
const HALFW = 2.2

/* ───────── 트랙 위 아이템 배치 (모두에게 같은 자리) ───────── */
const COIN_ROWS = [
  [0.035, [0, 0, 0, 0]],
  [0.2, [-1.1, -0.6, 0, 0.6]],
  [0.33, [1.1, 1.1, 1.1]],
  [0.53, [-1.2, -1.2, -1.2, -1.2]],
  [0.68, [0, 0.7, 1.3, 0.7]],
  [0.86, [-0.8, 0, 0.8]],
  [0.95, [0.9, 0.9, 0.9]],
]
export const COINS = []
for (const [u, ls] of COIN_ROWS) ls.forEach((l, i) => COINS.push({ id: 'c' + COINS.length, u, d: i * 2.4, l }))
export const SNOWMEN = [
  { id: 'm0', u: 0.16, l: 0.9 },
  { id: 'm1', u: 0.255, l: -0.9 },
  { id: 'm2', u: 0.39, l: 0.2 },
  { id: 'm3', u: 0.585, l: 1.0 },
  { id: 'm4', u: 0.73, l: -1.1 },
  { id: 'm5', u: 0.82, l: 0.4 },
]
export const BOXES = [0.27, 0.63, 0.91].flatMap((u, k) => [-1.3, 0, 1.3].map((l, i) => ({ id: `b${k}${i}`, u, l })))
const itemS = (it, LEN) => it.u * LEN + (it.d || 0)

export function resetPlus(race) {
  Object.assign(race, { coins: 0, taken: new Set(), item: false, spinT: 0, wobT: 0, spinBy: '', trace: [], lastTrace: 0, proj: null, spinYaw: 0 })
  watchHits(true)
}
export function stopPlus() {
  watchHits(false)
  const r = K && K.race
  if (r) r.proj = null
}

/* ───────── 매 프레임: 아이템 · 장애물 · 고스트 기록 · 눈덩이 · 빙글빙글 ───────── */
export function stepPlus(now, dt, racing) {
  const race = K.race
  const LEN = K.TRACK_LEN
  const lapS = ((race.s % LEN) + LEN) % LEN
  const tag = (id) => race.lap + ':' + id
  if (racing) {
    for (const c of COINS) {
      if (race.taken.has(tag(c.id))) continue
      if (Math.abs(lapS - itemS(c, LEN)) < 0.9 && Math.abs(race.l - c.l) < 0.75) {
        race.taken.add(tag(c.id))
        race.coins += 1
        K.beep(1320 + (race.coins % 5) * 80, 0.07, 'triangle', 0.08)
      }
    }
    for (const m of SNOWMEN) {
      if (race.taken.has(tag(m.id))) continue
      if (Math.abs(lapS - itemS(m, LEN)) < 0.8 && Math.abs(race.l - m.l) < 0.7) {
        race.taken.add(tag(m.id)) // 부딪힌 눈사람은 이번 바퀴엔 부서짐
        race.v *= 0.4
        race.wobT = now + 900
        K.beep(140, 0.18, 'sawtooth', 0.1)
        K.spray(24)
        flash('⛄ 쿵! 눈사람에 부딪혀 휘청~')
      }
    }
    for (const b of BOXES) {
      if (race.taken.has(tag(b.id))) continue
      if (Math.abs(lapS - itemS(b, LEN)) < 0.9 && Math.abs(race.l - b.l) < 0.7) {
        race.taken.add(tag(b.id))
        if (!race.item) {
          race.item = true
          K.beep(880, 0.1, 'square', 0.08)
          K.beep(1175, 0.14, 'square', 0.06)
          flash('🧊 눈뭉치 획득! [❄️ 눈덩이 발사] (E 키)')
        }
      }
    }
    // 👻 고스트용 기록 (0.1초마다 s · l)
    if (now - race.lastTrace >= 100) {
      race.lastTrace = now
      race.trace.push([Math.round(race.s * 10) / 10, Math.round(race.l * 100) / 100])
    }
  }
  // 🌀 맞았을 때 2초 빙글빙글 · 장애물에 휘청
  const spin = race.spinT > now
  if (spin) {
    race.steer = 0
    race.v = Math.min(race.v, 8)
    race.spinYaw = ((race.spinT - now) / 2000) * Math.PI * 4
  } else if (race.wobT > now) {
    race.spinYaw = Math.sin(now / 45) * 0.35 * ((race.wobT - now) / 900)
  } else race.spinYaw = 0
  // ❄️ 날아가는 눈덩이
  const pr = race.proj
  if (pr) {
    pr.s += pr.v * dt
    pr.age += dt
    const f = K.frameAt(pr.s)
    pr.x = f.p.x + f.n.x * pr.l
    pr.y = f.p.y + 0.6 + Math.sin(Math.min(1, pr.age / 1.4) * Math.PI) * 0.5
    pr.z = f.p.z + f.n.z * pr.l
    // 동료 보더 맞히기
    const rem = useStore.getState().remotes || {}
    for (const [sk, r] of Object.entries(rem)) {
      if (!r || r.floor !== 'rooftop' || r.act !== 'kart') continue
      if (Math.hypot(r.x - pr.x, (r.y || 0) - pr.y + 0.4, r.z - pr.z) < 1.9) {
        sendHit(sk, r.name)
        race.proj = null
        K.spray(30, pr.x, pr.y, pr.z)
        return
      }
    }
    // 앞의 눈사람 장애물 부수기
    const ps = ((pr.s % LEN) + LEN) % LEN
    for (const m of SNOWMEN) {
      if (race.taken.has(tag(m.id))) continue
      if (Math.abs(ps - itemS(m, LEN)) < 1 && Math.abs(pr.l - m.l) < 0.9) {
        race.taken.add(tag(m.id))
        race.proj = null
        K.spray(30, pr.x, pr.y, pr.z)
        K.beep(300, 0.12, 'triangle', 0.08)
        flash('💥 눈사람 명중! 길이 뚫렸어요')
        return
      }
    }
    if (pr.age > 1.6) race.proj = null
  }
}
export function fireSnowball() {
  const race = K && K.race
  if (!race || !race.on || race.phase !== 'race' || !race.item) return
  race.item = false
  race.proj = { s: race.s + 1.2, l: race.l, v: Math.max(race.v, 6) + 20, age: 0, x: 0, y: 0, z: 0 }
  K.beep(520, 0.12, 'triangle', 0.1)
  K.beep(260, 0.18, 'sine', 0.08)
}

/* ───────── 맞히기 · 맞기 (실시간 · 받자마자 삭제) ───────── */
const myName = () => {
  const me = useStore.getState().me
  return me ? `${me.name} ${me.title || ''}`.trim().slice(0, 30) : '누군가'
}
function sendHit(sk, name) {
  dbSet(`kart_hits/${sk}/${newKey()}`, { by: myName(), at: Date.now() }).catch((e) => console.warn('[보드] 눈덩이 전송 실패 — kart_hits 규칙 확인', e))
  K.beep(990, 0.1, 'square', 0.08)
  flash(`🎯 ${name || '동료'}님 명중! 빙글빙글~`)
}
let hitOff = null
function watchHits(on) {
  const sk = getSessionKey()
  if (on && !hitOff && sk) {
    hitOff = dbOn(`kart_hits/${sk}`, (v) => {
      for (const [id, e] of Object.entries(v || {})) {
        dbRemove(`kart_hits/${sk}/${id}`).catch(() => {})
        if (!e || !(Date.now() - (+e.at || 0) < 6000)) continue
        const race = K && K.race
        if (!race || !race.on) continue
        race.spinT = performance.now() + 2000
        race.spinBy = String(e.by || '').slice(0, 30)
        K.beep(200, 0.3, 'sawtooth', 0.1)
        flash(`❄️ ${race.spinBy || '누군가'}님의 눈덩이에 맞았어요! 빙글빙글~`, true)
      }
    })
  } else if (!on && hitOff) {
    hitOff()
    hitOff = null
  }
}
function flash(t, snow = false) {
  useStore.getState().set({ kartFlash: { t, at: Date.now(), snow } })
}

/* ───────── 👻 고스트 ───────── */
let ghostDb = null
let ghostStarted = false
export function initGhost() {
  if (ghostStarted) return
  ghostStarted = true
  dbOn('kart_ghost', (v) => {
    ghostDb = v && typeof v.p === 'string' && +v.ms > 0 ? { by: String(v.by || '').slice(0, 30), ms: +v.ms, pts: parsePts(v.p) } : null
  })
}
function parsePts(str) {
  const out = []
  for (const pair of str.split(';')) {
    const [s, l] = pair.split(',').map(Number)
    if (isFinite(s) && isFinite(l)) out.push([s, l])
  }
  return out
}
const LOCAL_KEY = 'archi-office-3d-ghost'
function myGhost() {
  try {
    const g = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null')
    return g && g.p ? { by: g.by, ms: g.ms, pts: parsePts(g.p), mine: true } : null
  } catch {
    return null
  }
}
// 이번 판에 따라갈 고스트: 1등 기록(서버) → 없으면 내 최고 기록
export function pickGhost() {
  const g = ghostDb && ghostDb.pts.length > 10 ? ghostDb : myGhost()
  return g && g.pts.length > 10 ? g : null
}
export function finishPlus(total) {
  const race = K.race
  const p = race.trace.map(([s, l]) => s + ',' + l).join(';')
  const by = myName()
  // 내 최고 기록 고스트 (이 기기)
  try {
    const cur = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null')
    if (!cur || total < cur.ms) localStorage.setItem(LOCAL_KEY, JSON.stringify({ by, ms: Math.round(total), p }))
  } catch {}
  // 1등 고스트 (모두)
  if (p.length < 60000 && (!ghostDb || total < ghostDb.ms)) {
    ghostDb = { by, ms: Math.round(total), pts: race.trace.slice() }
    dbSet('kart_ghost', { by, ms: Math.round(total), p, at: Date.now() }).catch((e) => console.warn('[보드] 고스트 저장 실패 — kart_ghost 규칙 확인', e))
  }
  watchHits(false)
}

/* ───────── 3D: 트랙 아이템 · 눈덩이 · 고스트 ───────── */
function GoldFish({ refFn }) {
  return (
    <group ref={refFn}>
      <mesh scale={[0.55, 0.38, 0.16]}>
        <sphereGeometry args={[0.5, 16, 12]} />
        <meshStandardMaterial color="#ffd43b" emissive="#f59f00" emissiveIntensity={0.7} metalness={0.6} roughness={0.25} />
      </mesh>
      <mesh position={[-0.32, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.35]}>
        <coneGeometry args={[0.16, 0.22, 3]} />
        <meshStandardMaterial color="#fcc419" emissive="#f59f00" emissiveIntensity={0.7} metalness={0.6} roughness={0.25} />
      </mesh>
      <mesh position={[0.17, 0.05, 0.075]}>
        <sphereGeometry args={[0.03, 8, 6]} />
        <meshBasicMaterial color="#5c3c00" />
      </mesh>
    </group>
  )
}
function MiniSnowman() {
  return (
    <group>
      <mesh position={[0, 0.34, 0]} castShadow>
        <sphereGeometry args={[0.36, 14, 12]} />
        <meshStandardMaterial color="#ffffff" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.82, 0]} castShadow>
        <sphereGeometry args={[0.24, 14, 12]} />
        <meshStandardMaterial color="#ffffff" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.8, 0.25]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.04, 0.2, 8]} />
        <meshStandardMaterial color="#ff8a1e" />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.08, 0.88, 0.21]}>
          <sphereGeometry args={[0.025, 6, 6]} />
          <meshBasicMaterial color="#212529" />
        </mesh>
      ))}
      <mesh position={[0, 1.05, 0]}>
        <cylinderGeometry args={[0.15, 0.17, 0.16, 12]} />
        <meshStandardMaterial color="#e03131" />
      </mesh>
      <mesh position={[0, 0.64, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.2, 0.05, 6, 16]} />
        <meshStandardMaterial color="#228be6" />
      </mesh>
    </group>
  )
}
function IceBox() {
  return (
    <group>
      <mesh castShadow>
        <boxGeometry args={[0.6, 0.6, 0.6]} />
        <meshStandardMaterial color="#4dabf7" emissive="#1c7ed6" emissiveIntensity={0.45} transparent opacity={0.85} roughness={0.2} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.2, 12, 10]} />
        <meshStandardMaterial color="#ffffff" roughness={0.8} />
      </mesh>
      {[0, 1, 2].map((a) => (
        <mesh key={a} rotation={[a === 0 ? Math.PI / 2 : 0, 0, a === 2 ? Math.PI / 2 : 0]}>
          <torusGeometry args={[0.43, 0.02, 6, 4]} />
          <meshStandardMaterial color="#e7f5ff" emissive="#a5d8ff" emissiveIntensity={0.6} />
        </mesh>
      ))}
    </group>
  )
}
const _w = new THREE.Vector3()
function placeAt(obj, s, l, lift) {
  const f = K.frameAt(s)
  obj.position.set(f.p.x + f.n.x * l, f.p.y + lift, f.p.z + f.n.z * l)
  return f
}
export function TrackItems() {
  const coinRefs = useRef([])
  const manRefs = useRef([])
  const boxRefs = useRef([])
  const projRef = useRef()
  useFrame(({ clock }) => {
    const race = K.race
    const LEN = K.TRACK_LEN
    const t = clock.elapsedTime
    const tag = (id) => race.lap + ':' + id
    COINS.forEach((c, i) => {
      const o = coinRefs.current[i]
      if (!o) return
      o.visible = !race.taken.has(tag(c.id))
      const f = placeAt(o, itemS(c, LEN), c.l, 0.65 + Math.sin(t * 3 + i) * 0.08)
      o.rotation.y = Math.atan2(f.t.x, f.t.z) + t * 3
    })
    SNOWMEN.forEach((m, i) => {
      const o = manRefs.current[i]
      if (!o) return
      o.visible = !race.taken.has(tag(m.id))
      const f = placeAt(o, itemS(m, LEN), m.l, 0)
      o.rotation.y = Math.atan2(f.t.x, f.t.z) + Math.PI // 달려오는 보더를 바라봄
    })
    BOXES.forEach((b, i) => {
      const o = boxRefs.current[i]
      if (!o) return
      o.visible = !race.taken.has(tag(b.id))
      placeAt(o, itemS(b, LEN), b.l, 0.55 + Math.sin(t * 2.4 + i) * 0.1)
      o.rotation.set(t * 0.8, t * 1.3, 0)
    })
    const pr = race.proj
    if (projRef.current) {
      projRef.current.visible = !!pr
      if (pr) projRef.current.position.set(pr.x, pr.y, pr.z)
    }
  })
  return (
    <group>
      {COINS.map((c, i) => (
        <GoldFish key={c.id} refFn={(o) => (coinRefs.current[i] = o)} />
      ))}
      {SNOWMEN.map((m, i) => (
        <group key={m.id} ref={(o) => (manRefs.current[i] = o)}>
          <MiniSnowman />
        </group>
      ))}
      {BOXES.map((b, i) => (
        <group key={b.id} ref={(o) => (boxRefs.current[i] = o)}>
          <IceBox />
        </group>
      ))}
      <mesh ref={projRef} visible={false}>
        <sphereGeometry args={[0.28, 14, 12]} />
        <meshStandardMaterial color="#ffffff" emissive="#d0ebff" emissiveIntensity={0.4} roughness={0.8} />
      </mesh>
    </group>
  )
}
function ghostLabel(g) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 96
  const x = c.getContext('2d')
  const txt = `👻 ${g.mine ? '내 최고 기록' : `1등 ${g.by}`} ${K.fmtMs(g.ms)}`
  x.font = '800 36px "Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif'
  const w = Math.min(500, x.measureText(txt).width + 40)
  x.fillStyle = 'rgba(80,60,160,.55)'
  x.beginPath()
  x.roundRect(256 - w / 2, 14, w, 64, 32)
  x.fill()
  x.fillStyle = '#fff'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText(txt, 256, 47, 480)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
export function Ghost({ ghost, kind }) {
  const ref = useRef()
  const label = useMemo(() => (ghost ? ghostLabel(ghost) : null), [ghost])
  // 반투명 보라빛 유령 썰매 (재질을 복제해 내 썰매엔 영향 없음)
  useEffect(() => {
    ref.current?.traverse((o) => {
      if (o.isMesh && o.material && !o.userData.ghosted) {
        o.material = o.material.clone()
        o.material.transparent = true
        o.material.opacity = 0.32
        o.material.depthWrite = false
        if (o.material.emissive) (o.material.emissive = new THREE.Color('#9775fa')), (o.material.emissiveIntensity = 0.5)
        o.userData.ghosted = true
      }
    })
  })
  useFrame(() => {
    const race = K.race
    const g = ghost
    const o = ref.current
    if (!o || !g) return
    if (race.phase === 'count') {
      const f = placeAt(o, 0, -0.9, 0)
      o.rotation.set(0, Math.atan2(f.t.x, f.t.z), 0)
      return
    }
    const t = (performance.now() - race.t0) / 100
    const i = Math.floor(t)
    if (i >= g.pts.length - 1) {
      o.visible = false
      return
    }
    o.visible = true
    const a = g.pts[Math.max(0, i)]
    const b = g.pts[Math.min(g.pts.length - 1, i + 1)]
    const k = t - i
    const s = a[0] + (b[0] - a[0]) * k
    const l = a[1] + (b[1] - a[1]) * k
    const f = placeAt(o, s, l, 0)
    o.rotation.set(-Math.asin(f.t.y) * 0.9, Math.atan2(f.t.x, f.t.z), 0, 'YXZ')
  })
  if (!ghost) return null
  const KM = K.KartModel
  return (
    <group ref={ref}>
      <KM kind={kind} color="#b197fc" boosting={() => false} />
      <sprite position={[0, 2.1, 0]} scale={[2.4, 0.45, 1]}>
        <spriteMaterial map={label} transparent depthWrite={false} />
      </sprite>
    </group>
  )
}

/* ───────── 🏆 오늘의 보드 랭킹 TOP 3 표지판 (옥상 출발점) ───────── */
export const todayStart = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}
function boardTex(list, fmt) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 360
  const g = c.getContext('2d')
  g.fillStyle = '#1b2a4a'
  g.beginPath()
  g.roundRect(6, 6, 500, 348, 26)
  g.fill()
  g.strokeStyle = '#74c0fc'
  g.lineWidth = 8
  g.stroke()
  g.fillStyle = '#ffe066'
  g.font = '900 40px "Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif'
  g.textAlign = 'center'
  g.fillText('🏂 오늘의 보드 랭킹', 256, 64)
  g.font = '700 22px "Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif'
  g.fillStyle = '#a5d8ff'
  g.fillText('하늘 트랙 3바퀴 · TOP 3', 256, 98)
  const medal = ['🥇', '🥈', '🥉']
  for (let i = 0; i < 3; i++) {
    const r = list[i]
    const y = 158 + i * 66
    g.fillStyle = i === 0 ? 'rgba(255,224,102,.18)' : 'rgba(255,255,255,.07)'
    g.beginPath()
    g.roundRect(26, y - 36, 460, 54, 14)
    g.fill()
    g.textAlign = 'left'
    g.font = '800 30px "Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif'
    g.fillStyle = '#fff'
    g.fillText(`${medal[i]} ${r ? r.by : '도전자를 기다려요'}`, 40, y, 300)
    if (r) {
      g.textAlign = 'right'
      g.fillStyle = '#ffe066'
      g.fillText(fmt(r.ms), 470, y)
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
export function TodayBoard({ x, z, rot = 0 }) {
  const list = useStore((s) => s.kartToday) || []
  const key = list
    .slice(0, 3)
    .map((r) => r.by + r.ms)
    .join('|')
  const tex = useMemo(() => boardTex(list, K ? K.fmtMs : (v) => v), [key])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      {[-0.55, 0.55].map((k) => (
        <mesh key={k} position={[k, 0.6, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 1.2, 8]} />
          <meshStandardMaterial color="#adb5bd" metalness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 1.35, 0]}>
        <boxGeometry args={[1.42, 1.0, 0.05]} />
        <meshStandardMaterial color="#0b1a33" />
      </mesh>
      <mesh position={[0, 1.35, 0.03]}>
        <planeGeometry args={[1.38, 0.97]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ───────── HUD 조각 ───────── */
export function PlusHUD() {
  const hud = useStore((s) => s.kartHud)
  const fl = useStore((s) => s.kartFlash)
  const now = Date.now()
  const showFlash = fl && now - fl.at < 2600
  const snow = fl && fl.snow && now - fl.at < 2200
  return (
    <>
      {hud && hud.phase === 'race' && (
        <div className="kp-side">
          <div className="kp-coin">
            🐟 <b>{hud.coins || 0}</b>
          </div>
          {hud.item && (
            <button className="kp-fire" style={{ pointerEvents: 'auto' }} onClick={fireSnowball}>
              ❄️ 눈덩이 발사 <small>E</small>
            </button>
          )}
          {hud.ghost && <div className="kp-ghost">👻 {hud.ghost}</div>}
        </div>
      )}
      {showFlash && (
        <div className="kp-flash" key={fl.at}>
          {fl.t}
        </div>
      )}
      {snow && <div className="kp-snow" key={'s' + fl.at} />}
    </>
  )
}
