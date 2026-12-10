// 🏗️ v19 · 하늘 건축 섬 (3D) + 건축가 모드 조작
//   옥상 북쪽 하늘에 떠 있는 섬 · 누구나 블록을 쌓거나 완성형 집을 놓을 수 있고 실시간으로 모두에게 보여요.
//   건축가 모드: 옥상의 '🏗️ 하늘 건축 사무소'를 누르면 시작 · 카메라가 섬 주위를 돌아요.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '../store'
import { isAdminDept, ADMIN_ONLY_MSG } from '../roles'
import { sysMsg, askConfirm } from '../UI'
import { SKY, SKY_CENTER, BLOCKS, PREFABS, MAX_BLOCKS, keyOf, inGrid, cellCenter, placeBlocks, removeBlock, undoSky, clearSky } from './sky'

const tmpM = new THREE.Matrix4()
// 건축가 모드 상태 (프레임마다 바뀌는 값은 store 대신 여기)
export const build = { theta: -0.6, phi: 0.75, radius: 26, hover: null, dragging: false }

/* ───────── 섬 · 블록 ───────── */
export function SkyIsland() {
  const blocks = useStore((s) => s.skyBlocks)
  const mode = useStore((s) => s.roofMode)
  const building = mode === 'build'
  const byType = useMemo(() => {
    const m = BLOCKS.map(() => [])
    for (const b of Object.values(blocks)) m[b.t].push(b)
    return m
  }, [blocks])
  const rocks = useMemo(() => {
    const out = []
    let sd = 11
    const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 26; i++) out.push({ x: SKY.ox + 2 + r() * (SKY.nx - 4), z: SKY.oz + 2 + r() * (SKY.nz - 4), s: 1.6 + r() * 2.4, y: -1.2 - r() * 2.4 })
    return out
  }, [])
  const W = SKY.nx
  const D = SKY.nz
  return (
    <group>
      {/* 섬 바위 (아랫면) */}
      <mesh position={[SKY_CENTER.x, SKY.oy - 0.35, SKY_CENTER.z]} receiveShadow>
        <boxGeometry args={[W + 0.6, 0.7, D + 0.6]} />
        <meshStandardMaterial color="#8c6b4f" roughness={1} />
      </mesh>
      {rocks.map((k, i) => (
        <mesh key={i} position={[k.x, SKY.oy + k.y, k.z]} scale={[k.s, k.s * 1.3, k.s]}>
          <icosahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={i % 3 ? '#7d5d43' : '#9a7a5c'} flatShading roughness={1} />
        </mesh>
      ))}
      {/* 잔디 윗면 · 클릭하면 바닥 칸에 놓기 */}
      <mesh
        position={[SKY_CENTER.x, SKY.oy + 0.002, SKY_CENTER.z]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onPointerMove={(e) => building && hoverGround(e)}
        onPointerOut={() => building && (build.hover = null)}
        onClick={(e) => building && clickBuild(e)}
        onContextMenu={(e) => building && e.nativeEvent.preventDefault()}
      >
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial color="#8fd16a" roughness={1} />
      </mesh>
      {building && <gridHelper args={[W, W, '#ffffff', '#ffffff']} position={[SKY_CENTER.x, SKY.oy + 0.01, SKY_CENTER.z]} scale={[1, 1, D / W]} material-opacity={0.35} material-transparent />}
      {/* 블록 (종류별 인스턴스) */}
      {byType.map((list, t) => (list.length ? <BlockLayer key={t} t={t} list={list} building={building} /> : null))}
      {building && <Ghost />}
      <IslandSign />
    </group>
  )
}
function BlockLayer({ t, list, building }) {
  const ref = useRef()
  const def = BLOCKS[t]
  useEffect(() => {
    const m = ref.current
    if (!m) return
    list.forEach((b, i) => {
      const [x, y, z] = cellCenter(b.x, b.y, b.z)
      m.setMatrixAt(i, tmpM.makeTranslation(x, y, z))
    })
    m.count = list.length
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [list])
  const pick = (e) => {
    const b = list[e.instanceId]
    if (!b) return null
    const n = e.face ? e.face.normal : new THREE.Vector3(0, 1, 0)
    return { b, n: [Math.round(n.x), Math.round(n.y), Math.round(n.z)] }
  }
  return (
    <instancedMesh
      ref={ref}
      args={[null, null, Math.max(1, list.length)]}
      castShadow={!def.glass}
      receiveShadow
      onPointerMove={(e) => {
        if (!building) return
        e.stopPropagation()
        const p = pick(e)
        if (p) build.hover = { kind: 'block', x: p.b.x, y: p.b.y, z: p.b.z, n: p.n, t: p.b.t, by: p.b.by }
      }}
      onClick={(e) => {
        if (!building) return
        e.stopPropagation()
        clickBuild(e)
      }}
      onContextMenu={(e) => {
        if (!building) return
        e.stopPropagation()
        e.nativeEvent.preventDefault()
        const b = list[e.instanceId]
        if (b) removeBlock(b.x, b.y, b.z).catch((err) => console.warn(err))
      }}
    >
      <boxGeometry args={[0.98, 0.98, 0.98]} />
      <meshStandardMaterial color={def.c} roughness={def.glass ? 0.1 : 0.75} transparent={!!def.glass} opacity={def.glass ? 0.55 : 1} emissive={def.glow ? def.c : '#000'} emissiveIntensity={def.glow ? 0.35 : 0} />
    </instancedMesh>
  )
}
function hoverGround(e) {
  const x = Math.floor(e.point.x - SKY.ox)
  const z = Math.floor(e.point.z - SKY.oz)
  build.hover = inGrid(x, 0, z) ? { kind: 'ground', x, y: -1, z, n: [0, 1, 0] } : null
}
// 놓을 칸 = 가리킨 면의 바깥쪽 · 지울 칸 = 가리킨 블록
function targetCell(h) {
  if (!h) return null
  return { x: h.x + h.n[0], y: h.y + h.n[1], z: h.z + h.n[2] }
}
async function clickBuild(e) {
  if (e.delta > 6) return // 드래그(회전)였으면 무시
  const h = build.hover
  if (!h) return
  const st = useStore.getState()
  const tool = st.skyTool
  const erase = tool.mode === 'erase' || e.shiftKey || (e.nativeEvent && e.nativeEvent.button === 2)
  try {
    if (erase) {
      if (h.kind === 'block') await removeBlock(h.x, h.y, h.z)
      return
    }
    const c = targetCell(h)
    if (!c) return
    if (tool.prefab) {
      const pf = PREFABS.find((p) => p.k === tool.prefab)
      const list = pf.build().map(([x, y, z, t]) => [c.x + x, c.y + y, c.z + z, t])
      const n = await placeBlocks(list)
      if (!n) sysMsg('ℹ️ 그 자리에는 지을 공간이 없어요. (섬 가장자리나 다른 건물과 겹쳐요)')
      else sysMsg(`${pf.e} ${pf.l}을(를) 지었어요! (블록 ${n}개)`)
      return
    }
    if (!inGrid(c.x, c.y, c.z)) return
    if (Object.keys(st.skyBlocks).length >= MAX_BLOCKS) return sysMsg(`ℹ️ 섬이 꽉 찼어요 (최대 ${MAX_BLOCKS}개). 블록을 조금 정리해 주세요.`)
    await placeBlocks([[c.x, c.y, c.z, tool.t]])
  } catch (err) {
    console.warn(err)
    sysMsg('⚠️ 저장하지 못했어요. (Firebase 보안 규칙을 확인해 주세요)')
  }
}
function Ghost() {
  const ref = useRef()
  const tool = useStore((s) => s.skyTool)
  const pf = tool.prefab ? PREFABS.find((p) => p.k === tool.prefab) : null
  const size = pf ? pf.size : [1, 1, 1]
  useFrame(() => {
    const m = ref.current
    if (!m) return
    const h = build.hover
    const erase = tool.mode === 'erase'
    const c = erase ? (h && h.kind === 'block' ? { x: h.x, y: h.y, z: h.z } : null) : targetCell(h)
    m.visible = !!c && (erase || pf || inGrid(c.x, c.y, c.z))
    if (!c) return
    const [x, y, z] = cellCenter(c.x, c.y, c.z)
    m.position.set(x - 0.5 + size[0] / 2, y - 0.5 + size[1] / 2, z - 0.5 + size[2] / 2)
    m.material.color.set(erase ? '#ff6b6b' : pf ? '#74c0fc' : BLOCKS[tool.t].c)
  })
  return (
    <mesh ref={ref} visible={false} scale={[size[0] + 0.04, size[1] + 0.04, size[2] + 0.04]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial transparent opacity={0.4} depthWrite={false} />
    </mesh>
  )
}
function IslandSign() {
  const t = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 160
    const g = c.getContext('2d')
    g.fillStyle = '#fffaf0'
    g.fillRect(0, 0, 512, 160)
    g.strokeStyle = '#8a5a32'
    g.lineWidth = 14
    g.strokeRect(7, 7, 498, 146)
    g.fillStyle = '#5c3d0c'
    g.font = '900 56px "Pretendard","Noto Sans KR",sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('☁️ 우리 회사 하늘 마을', 256, 82)
    const tx = new THREE.CanvasTexture(c)
    tx.colorSpace = THREE.SRGBColorSpace
    return tx
  }, [])
  return (
    <group position={[SKY_CENTER.x, SKY.oy, SKY.oz + SKY.nz + 0.1]}>
      {[-1.4, 1.4].map((x) => (
        <mesh key={x} position={[x, 0.7, 0]}>
          <boxGeometry args={[0.12, 1.4, 0.12]} />
          <meshStandardMaterial color="#8a5a32" />
        </mesh>
      ))}
      <mesh position={[0, 1.35, 0.07]}>
        <planeGeometry args={[3.2, 1.0]} />
        <meshStandardMaterial map={t} emissive="#ffffff" emissiveMap={t} emissiveIntensity={0.2} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

/* ───────── 건축가 모드 카메라 (섬 주위 공전) ───────── */
export function BuildCamera() {
  const { camera, gl } = useThree()
  const mode = useStore((s) => s.roofMode)
  useEffect(() => {
    if (mode !== 'build') return
    const el = gl.domElement
    let last = null
    const down = (e) => (last = { x: e.clientX, y: e.clientY, moved: 0 })
    const move = (e) => {
      if (!last || !(e.buttons & 1 || e.buttons & 2)) return
      const dx = e.clientX - last.x
      const dy = e.clientY - last.y
      last.moved += Math.abs(dx) + Math.abs(dy)
      last.x = e.clientX
      last.y = e.clientY
      if (last.moved > 6) {
        build.theta -= dx * 0.006
        build.phi = THREE.MathUtils.clamp(build.phi - dy * 0.005, 0.15, 1.35)
      }
    }
    const up = () => (last = null)
    const wheel = (e) => (build.radius = THREE.MathUtils.clamp(build.radius + e.deltaY * 0.02, 10, 48))
    const key = (e) => {
      if (/input|textarea/i.test((document.activeElement || {}).tagName || '')) return
      if (e.key === 'q' || e.key === 'Q' || e.key === 'ArrowLeft') build.theta += 0.12
      if (e.key === 'e' || e.key === 'E' || e.key === 'ArrowRight') build.theta -= 0.12
      if (e.key === 'ArrowUp') build.phi = Math.max(0.15, build.phi - 0.08)
      if (e.key === 'ArrowDown') build.phi = Math.min(1.35, build.phi + 0.08)
      if (e.key === 'Escape') useStore.getState().set({ roofMode: null })
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) undoSky()
    }
    const ctx = (e) => e.preventDefault()
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    el.addEventListener('wheel', wheel, { passive: true })
    el.addEventListener('contextmenu', ctx)
    window.addEventListener('keydown', key)
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('contextmenu', ctx)
      window.removeEventListener('keydown', key)
      build.hover = null
    }
  }, [mode, gl])
  const look = useRef(new THREE.Vector3(SKY_CENTER.x, SKY_CENTER.y, SKY_CENTER.z))
  useFrame((_, dt) => {
    if (mode !== 'build') return
    const r = build.radius
    const want = new THREE.Vector3(SKY_CENTER.x + Math.sin(build.theta) * Math.cos(build.phi) * r, SKY_CENTER.y + Math.sin(build.phi) * r, SKY_CENTER.z + Math.cos(build.theta) * Math.cos(build.phi) * r)
    camera.position.lerp(want, 1 - Math.exp(-8 * dt))
    look.current.lerp(new THREE.Vector3(SKY_CENTER.x, SKY_CENTER.y, SKY_CENTER.z), 1 - Math.exp(-8 * dt))
    camera.lookAt(look.current)
  })
  return null
}

/* ───────── 건축가 모드 도구 막대 (화면 아래) ───────── */
export function SkyBuildUI() {
  const mode = useStore((s) => s.roofMode)
  const tool = useStore((s) => s.skyTool)
  const blocks = useStore((s) => s.skyBlocks)
  const me = useStore((s) => s.me)
  const [hov, setHov] = useState(null)
  useEffect(() => {
    if (mode !== 'build') return
    const iv = setInterval(() => {
      const h = build.hover
      setHov(h && h.kind === 'block' ? `${BLOCKS[h.t].e} ${BLOCKS[h.t].l} · ${h.by || '누군가'}님 작품` : null)
    }, 250)
    return () => clearInterval(iv)
  }, [mode])
  if (mode !== 'build') return null
  const n = Object.keys(blocks).length
  const builders = new Set(Object.values(blocks).map((b) => b.by).filter(Boolean)).size
  const set = (t) => useStore.getState().set({ skyTool: { ...tool, ...t } })
  const admin = isAdminDept(me)
  const wipe = () => {
    if (!admin) return sysMsg(`🔒 ${ADMIN_ONLY_MSG}`)
    askConfirm({ title: '🗑️ 하늘 마을의 모든 블록을 지울까요?', okText: '전체 초기화', danger: true, onOk: () => clearSky().then(() => sysMsg('🧹 하늘 마을을 깨끗하게 비웠어요.')) })
  }
  return (
    <div className="sb-ui">
      <div className="sb-top">
        <b>🏗️ 건축가 모드</b>
        <span>
          블록 {n}/{MAX_BLOCKS} · 건축가 {builders}명
        </span>
        {hov && <span className="sb-hov">{hov}</span>}
        <button className="sb-exit" onClick={() => useStore.getState().set({ roofMode: null })}>
          ✕ 옥상으로 (ESC)
        </button>
      </div>
      <div className="sb-tools">
        <div className="sb-group">
          <button className={tool.mode === 'place' && !tool.prefab ? 'on' : ''} onClick={() => set({ mode: 'place', prefab: null })}>
            🧱 쌓기
          </button>
          <button className={tool.mode === 'erase' ? 'on erase' : ''} onClick={() => set({ mode: 'erase', prefab: null })}>
            🧽 지우기
          </button>
          <button onClick={() => undoSky().then((ok) => !ok && sysMsg('ℹ️ 되돌릴 내 작업이 없어요.'))} title="Ctrl+Z">
            ↶ 되돌리기
          </button>
        </div>
        <div className="sb-group blocks">
          {BLOCKS.map((b, i) => (
            <button key={i} className={'sb-blk' + (tool.mode === 'place' && !tool.prefab && tool.t === i ? ' on' : '')} style={{ '--c': b.c }} onClick={() => set({ mode: 'place', prefab: null, t: i })} title={b.l}>
              <i />
              <span>{b.l}</span>
            </button>
          ))}
        </div>
        <div className="sb-group prefabs">
          {PREFABS.map((p) => (
            <button key={p.k} className={tool.prefab === p.k ? 'on' : ''} onClick={() => set({ mode: 'place', prefab: tool.prefab === p.k ? null : p.k })} title={`${p.l} 통째로 놓기 (${p.size.join('×')})`}>
              {p.e} {p.l}
            </button>
          ))}
        </div>
        {admin && (
          <button className="sb-wipe" onClick={wipe}>
            🗑️ 전체 초기화
          </button>
        )}
      </div>
      <div className="sb-hint">클릭: 놓기 · Shift+클릭 / 우클릭: 지우기 · 드래그 · Q/E: 회전 · 휠: 확대·축소 · Ctrl+Z: 되돌리기</div>
    </div>
  )
}
