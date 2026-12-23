// 🏘️ v36 동편마을 오픈월드 — 사무실 주출입구로 걸어가면 바깥 세상으로!
//
//   · 게임은 public/games/dongpyeon/ (단독 HTML) 을 같은 출처 iframe 으로 띄움
//   · 주출입구(유리 양문) 앞으로 걸어가면 1초 뒤 자동으로 나감 · 가까이 가면 [🏘️ 동편마을로 나가기] 버튼도
//   · 함께 나온 동료: 게임(iframe) ⇄ 오피스 DB  /dp_live/{세션} { j: 내 상태(JSON), at }
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from './store'
import { dbOn, dbSet, dbRemove } from './db'
import { getSessionKey } from './net'

const DOOR = { x1: 22.35, x2: 24.05, z: 9.6, cx: 23.2 } // layout.js 주출입구 (22.4~24.0, z = D)
const ZONE_Z = 9.05 // 문턱 — 이 선을 넘으면 밖으로
const NEAR = 2.2

export function openWorld() {
  const st = useStore.getState()
  if (st.outside || st.pantry) return
  // 게임 첫 화면 "누구로 나갈까요?"에 나를 미리 골라 둠
  try {
    const me = st.me
    const L = ['조성화', '정지선', '최유정', '김정훈', '정현민', '이서영', '김유진', '하지현', '한상우', '박재경', '변성수', '이한준', '조한나', '조대호', '변소영']
    const old = JSON.parse(localStorage.getItem('dp.who') || 'null') || {}
    if (me && me.name && old.n !== me.name) {
      const i = L.indexOf(me.name)
      localStorage.setItem('dp.who', JSON.stringify({ s: 0, b: 0, h: 0, ...old, i, n: me.name.slice(0, 10), t: (me.title || '').slice(0, 8), own: i < 0 }))
    }
  } catch {}
  st.set({ outside: true, modal: null })
}

/* ───────── 🚪 주출입구 감지 (사무실 층) ───────── */
export function DoorPortal() {
  const joined = useStore((s) => s.joined)
  const floor = useStore((s) => s.floor)
  const outside = useStore((s) => s.outside)
  const [near, setNear] = useState(false)
  const [going, setGoing] = useState(0) // 0 | 출발 예정 시각
  const armed = useRef(false)
  useEffect(() => {
    if (!joined || floor !== 'office' || outside) {
      setNear(false)
      setGoing(0)
      armed.current = false
      return
    }
    const iv = setInterval(() => {
      const p = live.player
      const st = useStore.getState()
      const busy = st.pantry || st.outside || p.sitting || p.activity
      const autoBusy = busy || st.modal
      const inDoor = p.x > DOOR.x1 && p.x < DOOR.x2 && p.z > ZONE_Z
      // 처음 들어왔을 때(문 앞 출발점)나 돌아온 직후엔 한 번 문에서 떨어져야 다시 작동
      if (!inDoor && p.z < ZONE_Z - 0.15) armed.current = true
      const d = Math.hypot(p.x - DOOR.cx, p.z - DOOR.z)
      setNear(!busy && d < NEAR)
      setGoing((g) => {
        if (autoBusy || !inDoor || !armed.current) return 0
        if (!g) return performance.now() + 1000
        if (performance.now() >= g) {
          armed.current = false
          openWorld()
          return 0
        }
        return g
      })
    }, 120)
    return () => clearInterval(iv)
  }, [joined, floor, outside])
  if (!near && !going) return null
  return (
    <div className="door-portal">
      {going ? (
        <div className="dp-going">
          🚪 문을 열고 동편마을로 나가는 중…
          <i />
        </div>
      ) : (
        <div className="dp-card">
          <b>🚪 주출입구</b>
          <span>눈 내린 동편마을로 나가 볼까요? 문 쪽으로 걸어가면 바로 나가져요</span>
          <button onClick={openWorld}>🏘️ 동편마을로 나가기</button>
        </div>
      )}
    </div>
  )
}

/* ───────── 🏘️ 오픈월드 화면 ───────── */
export function OpenWorldOverlay() {
  const open = useStore((s) => s.outside)
  const frame = useRef(null)
  const [peers, setPeers] = useState(0)
  const [missing, setMissing] = useState(false) // 서버에 게임 파일이 없을 때 (업로드 누락)
  const [found, setFound] = useState('') // 찾은 게임 폴더 주소
  const src = useMemo(() => {
    if (!open || !found) return ''
    const v = typeof __BUILD__ !== 'undefined' ? __BUILD__ : '39'
    return `${found}index.html?v=${v}`
  }, [open, found])
  const back = () => {
    useStore.getState().set({ outside: false })
    // 문 안쪽으로 한 걸음 들어와 북쪽(사무실)을 보고 서 있기
    Object.assign(live.player, { x: DOOR.cx, z: DOOR.z - 1.05, rot: Math.PI })
    live.target = null
  }
  useEffect(() => {
    if (!open) return
    document.body.classList.add('pantry-on')
    try {
      if (document.pointerLockElement) document.exitPointerLock()
    } catch {}
    window.dispatchEvent(new PointerEvent('pointerup'))
    setMissing(false)
    setFound('')
    // 게임 파일이 실제로 배포돼 있는지 먼저 확인 (없으면 Vercel 404 대신 안내)
    //  ① public/games/dongpyeon/  ② public/games/ 바로 아래에 풀어서 올린 경우도 그대로 인식
    const root = `${import.meta.env.BASE_URL || '/'}games/`
    // (없는 파일에 index.html을 대신 돌려주는 서버도 있어서 내용 종류까지 확인)
    const chk = (base, f) =>
      fetch(base + f + '?chk=' + Date.now(), { method: 'HEAD', cache: 'no-store' })
        .then((r) => r.ok && !(r.headers.get('content-type') || '').includes('text/html'))
        .catch(() => false)
    const has = (base) => Promise.all([chk(base, 'office-bridge.js'), chk(base, 'js/main.js'), chk(base, 'chars/chars.json')]).then((ok) => ok.every(Boolean))
    let alive = true
    ;(async () => {
      for (const base of [root + 'dongpyeon/', root]) {
        if (await has(base)) {
          if (alive) setFound(base)
          return
        }
      }
      if (alive) setMissing(true)
    })()
    const sk = getSessionKey()
    const post = (m) => frame.current?.contentWindow?.postMessage(m, location.origin)
    let mine = null
    let dirty = false
    let lastW = 0
    let all = {}
    const flush = setInterval(() => {
      const now = Date.now()
      if (mine && (dirty || now - lastW > 3000)) {
        dirty = false
        lastW = now
        dbSet(`dp_live/${sk}`, { j: mine, at: now }).catch(() => {})
      }
    }, 120)
    const sendPeers = () => {
      const now = Date.now()
      const list = [{ peer: sk, sameTab: true, kind: 'viewer' }]
      let n = 0
      for (const [k, v] of Object.entries(all)) {
        if (k === sk || !v || typeof v.j !== 'string' || now - (v.at || 0) > 8000) continue
        let presence = null
        try {
          presence = JSON.parse(v.j)
        } catch {}
        if (!presence || typeof presence !== 'object') continue
        list.push({ peer: k, kind: 'viewer', presence })
        if (presence.g === 1) n++
      }
      setPeers(n)
      post({ type: 'dp:peers', peers: list })
    }
    const refresh = setInterval(sendPeers, 1000)
    const off = dbOn('dp_live', (v) => {
      all = v || {}
      sendPeers()
    })
    const leave = () => {
      mine = null
      dbRemove(`dp_live/${sk}`).catch(() => {})
    }
    window.addEventListener('beforeunload', leave)
    const onMsg = (e) => {
      if (e.origin !== location.origin || !e.data || typeof e.data !== 'object') return
      if (e.source !== frame.current?.contentWindow) return
      if (e.data.type === 'dp:ready') sendPeers()
      if (e.data.type === 'dp:presence' && e.data.o && typeof e.data.o === 'object') {
        const j = JSON.stringify(e.data.o)
        if (j.length <= 3000 && j !== mine) {
          mine = j
          dirty = true
        }
      }
    }
    window.addEventListener('message', onMsg)
    const t = setTimeout(() => frame.current?.focus(), 150)
    return () => {
      alive = false
      document.body.classList.remove('pantry-on')
      window.removeEventListener('message', onMsg)
      window.removeEventListener('beforeunload', leave)
      clearTimeout(t)
      clearInterval(flush)
      clearInterval(refresh)
      off && off()
      leave()
    }
  }, [open])
  if (!open) return null
  return (
    <div className="pantry-layer ow-layer" onContextMenu={(e) => e.preventDefault()}>
      {missing ? (
        <div className="ow-missing">
          <div>
            <b>🏘️ 동편마을 파일이 아직 서버에 없어요</b>
            <p>
              GitHub 저장소에 <code>public/games/dongpyeon</code> 폴더(약 80개 파일)가 다 올라가야 열려요.
              <br />
              GitHub 웹에서 올릴 땐 한 번에 100개까지라, 이 폴더만 따로 한 번 더 올려 주세요.
            </p>
            <button onClick={back}>🏢 사무실로 돌아가기</button>
          </div>
        </div>
      ) : (
        src && <iframe ref={frame} className="pantry-frame" src={src} title="동편마을 오픈월드" allow="fullscreen; autoplay; gamepad" />
      )}
      <button className="ow-back" onClick={back} title="게임에서 마우스가 잠겨 있으면 Esc를 먼저 눌러 주세요">
        🏢 사무실로 돌아가기{peers > 0 && <small> · 동료 {peers}명 외출 중</small>}
      </button>
    </div>
  )
}

/* ───────── 🏘️ 문밖 3D 안내판 (사무실 바깥 눈길 · 클릭하면 바로 외출) ───────── */
export function DoorSign3D() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 200
    const g = c.getContext('2d')
    g.fillStyle = '#1b2350'
    g.beginPath()
    g.roundRect(6, 6, 500, 188, 30)
    g.fill()
    g.strokeStyle = '#ffd43b'
    g.lineWidth = 8
    g.stroke()
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.font = '900 64px "Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif'
    g.fillText('🏘️ 동편마을', 256, 98)
    g.fillStyle = '#ffe8a3'
    g.font = '700 32px "Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif'
    g.fillText('문 밖으로 걸어가면 외출!', 256, 156)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  const glow = useRef()
  useFrame(({ clock }) => {
    if (glow.current) glow.current.material.opacity = 0.35 + Math.sin(clock.elapsedTime * 3) * 0.2
  })
  const go = (e) => {
    e.stopPropagation()
    openWorld()
  }
  const hover = {
    onPointerOver: (e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer')),
    onPointerOut: () => (document.body.style.cursor = ''),
  }
  return (
    <group position={[DOOR.cx, 0, DOOR.z + 0.75]} onClick={go} {...hover}>
      {/* 바닥에서 빛나는 길 */}
      <mesh ref={glow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, -0.2]}>
        <planeGeometry args={[1.5, 1.3]} />
        <meshBasicMaterial color="#ffd43b" transparent opacity={0.4} depthWrite={false} />
      </mesh>
      {/* 안내판 */}
      <mesh position={[1.25, 0.6, 0.1]}>
        <cylinderGeometry args={[0.035, 0.035, 1.2, 8]} />
        <meshStandardMaterial color="#5c3b22" />
      </mesh>
      <mesh position={[1.25, 1.35, 0.12]}>
        <planeGeometry args={[1.15, 0.45]} />
        <meshBasicMaterial map={tex} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}
