// 🎮 v43 게임존 새 게임기 — public/games/<file> 을 전체 화면 iframe 으로 실행
//   파일이 아직 서버에 없으면 안내 화면 (업로드하면 바로 실행)
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'

export default function GameFrame({ game, onClose }) {
  const frame = useRef(null)
  const [state, setState] = useState('check') // check | ok | missing
  const meName = useStore((st) => (st.me && st.me.name) || '')
  const base = `${import.meta.env.BASE_URL || '/'}games/`
  const v = typeof __BUILD__ !== 'undefined' ? __BUILD__ : '43'
  const src = `${base}${game.file}?office=1&me=${encodeURIComponent(meName)}&v=${v}`
  useEffect(() => {
    useStore.getState().set({ kpiGame: true }) // 게임 중엔 오피스 3D 렌더링을 멈춤
    document.body.classList.add('pantry-on')
    try {
      if (document.pointerLockElement) document.exitPointerLock()
    } catch {}
    let alive = true
    // 없는 파일에 index.html을 대신 돌려주는 서버도 있어서 내용 종류까지 확인
    fetch(base + game.file + '?chk=' + Date.now(), { method: 'HEAD', cache: 'no-store' })
      .then((r) => alive && setState(r.ok && (r.headers.get('content-type') || '').includes('html') && !r.headers.get('x-spa-fallback') ? 'ok' : 'missing'))
      .catch(() => alive && setState('missing'))
    const t = setTimeout(() => frame.current?.focus(), 300)
    return () => {
      alive = false
      clearTimeout(t)
      document.body.classList.remove('pantry-on')
      useStore.getState().set({ kpiGame: false })
    }
  }, [game.id])
  // SPA 서버가 없는 파일에도 index.html(오피스 앱)을 돌려줄 수 있어서, 열린 뒤 제목으로 한 번 더 확인
  const onLoad = () => {
    try {
      const d = frame.current?.contentDocument
      if (d && d.getElementById('root') && d.querySelector('script[type="module"][src*="/assets/"]')) setState('missing')
    } catch {}
  }
  return (
    <div className="pantry-layer kpi-layer" onContextMenu={(e) => e.preventDefault()}>
      {state === 'ok' && <iframe ref={frame} className="pantry-frame" src={src} title={game.t} allow="fullscreen; autoplay; gamepad" onLoad={onLoad} />}
      {state !== 'ok' && (
        <div className="ow-missing">
          <div>
            <div style={{ fontSize: 64 }}>{game.e}</div>
            <b>{game.t}</b>
            {state === 'check' ? (
              <p>게임기를 켜는 중…</p>
            ) : (
              <p>
                {game.sub}
                <br />
                <br />
                게임 파일이 아직 서버에 없어요 — <code>public/games/{game.file}</code> 를 올리면 바로 실행돼요.
              </p>
            )}
            <button onClick={onClose}>🎮 게임존으로</button>
          </div>
        </div>
      )}
      <button className="kpi-back" onClick={onClose}>
        ✕ 옥상으로
      </button>
    </div>
  )
}
