// 👀 v52 눈사람 전시회 — 옥상의 모든 눈사람 카드 (정면 스냅샷 · 만든 사람 · ❤️ 좋아요 · 📍 찾아가기 · 👑 베스트)
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { myUid } from '../db'
import { DECOR, toggleLike, likeCount, bestSnowmanId, visitSnowman, isMine, openSnowDecor } from './SnowPlay'

export function SnowGalleryModal() {
  const modal = useStore((s) => s.modal)
  if (modal !== 'snowGallery') return null
  return <Gallery />
}

function Gallery() {
  const list = useStore((s) => s.snowPlay) || []
  const likes = useStore((s) => s.snowLikes) || {}
  const focus = useStore((s) => s.snowGalleryFocus)
  const [sort, setSort] = useState('likes')
  const me = myUid()
  const men = useMemo(() => {
    const arr = list.filter((e) => e.k === 'man')
    return sort === 'likes' ? arr.sort((a, b) => likeCount(likes, b.id) - likeCount(likes, a.id) || a.at - b.at) : arr.sort((a, b) => b.at - a.at)
  }, [list, likes, sort])
  const best = bestSnowmanId(list, likes)
  const close = () => useStore.getState().set({ modal: null, snowGalleryFocus: null })
  const grid = useRef(null)
  useEffect(() => {
    if (!focus || !grid.current) return
    grid.current.querySelector(`[data-id="${focus}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [focus])
  return (
    <div className="sd-back" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="sg-modal">
        <button className="sd-x" onClick={close} aria-label="닫기">
          ✕
        </button>
        <h2>⛄ 옥상 눈사람 전시회</h2>
        <p className="sg-sub">마음에 드는 눈사람에게 ❤️ 를 눌러 주세요 · 가장 많이 받은 눈사람이 👑 베스트!</p>
        <div className="sg-sort">
          <button className={sort === 'likes' ? 'on' : ''} onClick={() => setSort('likes')}>
            ❤️ 좋아요순
          </button>
          <button className={sort === 'new' ? 'on' : ''} onClick={() => setSort('new')}>
            🆕 최신순
          </button>
          <span>총 {men.length}개</span>
        </div>
        {men.length === 0 ? (
          <div className="sg-empty">
            아직 옥상에 눈사람이 없어요 ☃️
            <br />
            [⛄ 눈사람]으로 눈덩이 두 개를 굴려 합쳐 보세요!
          </div>
        ) : (
          <div className="sg-grid" ref={grid}>
            {men.map((e) => {
              const n = likeCount(likes, e.id)
              const liked = !!likes?.[e.id]?.[me]
              return (
                <div key={e.id} data-id={e.id} className={'sg-card' + (e.id === best ? ' best' : '') + (e.id === focus ? ' focus' : '')}>
                  {e.id === best && <span className="sg-crown">👑 베스트 눈사람</span>}
                  <Snapshot e={e} />
                  {e.nm && <div className="sg-title">“{e.nm}”</div>}
                  <div className="sg-name">
                    {e.by || '이름 없는 직원'}
                    {isMine(e) && <em>내 눈사람</em>}
                  </div>
                  <div className="sg-btns">
                    <button className={'like' + (liked ? ' on' : '')} onClick={() => toggleLike(e.id)}>
                      {liked ? '❤️' : '🤍'} 좋아요 <b>{n}</b>
                    </button>
                    <button onClick={() => visitSnowman(e.id)}>📍 찾아가기</button>
                  </div>
                  {isMine(e) && (
                    <button className="sg-edit" onClick={() => openSnowDecor(e.id)}>
                      🎨 꾸미기 · 삭제
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

/* ───────── 정면 스냅샷 (그린 얼굴 + 모자 · 목도리 · 소품을 2D 로 그림) ───────── */
const W = 200
const H = 230
const SCF = Object.fromEntries(DECOR.scf.map((o) => [o.id, o.c]))
const RAINBOW = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc']
function Snapshot({ e }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    const g = c.getContext('2d')
    let dead = false
    const draw = (faceImg) => {
      if (dead) return
      drawSnowman(g, e, faceImg)
    }
    if (e.dv && e.f) {
      const img = new Image()
      img.onload = () => draw(img)
      img.onerror = () => draw(null)
      img.src = e.f
    } else draw(null)
    return () => (dead = true)
  }, [e.id, e.dv, e.f, e.hat, e.scf, e.fp, e.hd, e.b, e.h])
  return <canvas ref={ref} width={W * 2} height={H * 2} className="sg-snap" />
}
function drawSnowman(g, e, face) {
  const S = 2 // 고해상도
  g.setTransform(S, 0, 0, S, 0, 0)
  g.clearRect(0, 0, W, H)
  // 배경: 눈 내리는 하늘 + 눈밭
  const bg = g.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#dbeafe')
  bg.addColorStop(1, '#f8fbff')
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  g.fillStyle = '#fff'
  g.beginPath()
  g.ellipse(W / 2, H - 14, W * 0.62, 30, 0, 0, Math.PI * 2)
  g.fill()
  for (let i = 0; i < 26; i++) {
    const x = (i * 73) % W
    const y = (i * 41) % (H - 50)
    g.fillStyle = 'rgba(255,255,255,.9)'
    g.beginPath()
    g.arc(x, y, 1.3 + (i % 3) * 0.6, 0, Math.PI * 2)
    g.fill()
  }
  const d = e.dv ? e : null
  // 크기: 몸통/머리 비율 유지
  const rb = 50
  const rh = Math.max(24, Math.min(44, rb * (e.h / e.b)))
  const cx = W / 2
  const by = H - 22 - rb
  const hy = by - rb * 0.88 - rh * 0.86
  const ball = (x, y, r) => {
    const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r)
    gr.addColorStop(0, '#ffffff')
    gr.addColorStop(0.75, '#f1f5fb')
    gr.addColorStop(1, '#cfdcec')
    g.fillStyle = gr
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  // 팔
  g.strokeStyle = '#6b4a2f'
  g.lineCap = 'round'
  g.lineWidth = 3.5
  for (const k of [-1, 1]) {
    g.beginPath()
    g.moveTo(cx + k * rb * 0.75, by - rb * 0.35)
    g.lineTo(cx + k * rb * 1.55, by - rb * 0.95)
    g.moveTo(cx + k * rb * 1.35, by - rb * 0.82)
    g.lineTo(cx + k * rb * 1.45, by - rb * 1.12)
    g.stroke()
  }
  ball(cx, by, rb)
  // 단추
  g.fillStyle = '#212529'
  for (const t of [-0.45, -0.1, 0.25]) {
    g.beginPath()
    g.arc(cx, by + rb * t, 3.2, 0, Math.PI * 2)
    g.fill()
  }
  // 손 소품 (오른손)
  const hx = cx + rb * 1.55
  const hy2 = by - rb * 0.95
  if (d?.hd === 'broom') {
    g.strokeStyle = '#c08a4a'
    g.lineWidth = 4
    g.beginPath()
    g.moveTo(hx, hy2 - 30)
    g.lineTo(hx, hy2 + 50)
    g.stroke()
    g.fillStyle = '#e9c46a'
    g.beginPath()
    g.moveTo(hx - 13, hy2 + 70)
    g.lineTo(hx + 13, hy2 + 70)
    g.lineTo(hx + 4, hy2 + 46)
    g.lineTo(hx - 4, hy2 + 46)
    g.fill()
  } else if (d?.hd === 'coffee') {
    g.fillStyle = '#fff'
    g.strokeStyle = '#adb5bd'
    g.lineWidth = 1.5
    g.beginPath()
    g.roundRect(hx - 9, hy2 - 14, 18, 20, 3)
    g.fill()
    g.stroke()
    g.fillStyle = '#c8a27a'
    g.fillRect(hx - 9, hy2 - 6, 18, 6)
    g.beginPath()
    g.arc(hx + 11, hy2 - 4, 5, -Math.PI / 2, Math.PI / 2)
    g.stroke()
    g.strokeStyle = 'rgba(160,170,185,.7)'
    g.beginPath()
    g.moveTo(hx - 2, hy2 - 18)
    g.bezierCurveTo(hx - 6, hy2 - 24, hx + 2, hy2 - 28, hx - 2, hy2 - 34)
    g.stroke()
  }
  // 목도리
  const scy = by - rb * 0.9
  if (d?.scf === 'rainbow') {
    RAINBOW.forEach((c, i) => {
      g.fillStyle = c
      g.fillRect(cx - rh * 0.95 + (i * rh * 1.9) / RAINBOW.length, scy - 7, (rh * 1.9) / RAINBOW.length + 0.5, 14)
    })
  } else {
    g.fillStyle = d ? SCF[d.scf] || '#e03131' : '#4dabf7'
    g.beginPath()
    g.roundRect(cx - rh * 0.95, scy - 7, rh * 1.9, 14, 7)
    g.fill()
  }
  g.fillStyle = d?.scf === 'rainbow' ? '#b197fc' : d ? SCF[d.scf] || '#e03131' : '#4dabf7'
  g.beginPath()
  g.roundRect(cx + rh * 0.25, scy, 11, 28, 4)
  g.fill()
  // 머리
  ball(cx, hy, rh)
  if (face) {
    g.save()
    g.beginPath()
    g.arc(cx, hy, rh * 0.98, 0, Math.PI * 2)
    g.clip()
    g.drawImage(face, cx - rh * 0.98, hy - rh * 0.98, rh * 1.96, rh * 1.96)
    g.restore()
  }
  if (!d) {
    // 기본 얼굴
    g.fillStyle = '#212529'
    for (const k of [-1, 1]) {
      g.beginPath()
      g.arc(cx + k * rh * 0.33, hy - rh * 0.25, 3, 0, Math.PI * 2)
      g.fill()
    }
    for (let k = -2; k <= 2; k++) {
      g.beginPath()
      g.arc(cx + k * rh * 0.16, hy + rh * 0.38 - Math.abs(k) * rh * 0.07, 1.8, 0, Math.PI * 2)
      g.fill()
    }
  }
  if (!d || d.fp === 'carrot') {
    g.fillStyle = '#ff8a1e'
    g.beginPath()
    g.moveTo(cx - 2, hy - 4)
    g.lineTo(cx + rh * 0.55, hy + 2)
    g.lineTo(cx - 2, hy + 5)
    g.closePath()
    g.fill()
  }
  if (d?.fp === 'glasses') {
    g.fillStyle = '#111'
    for (const k of [-1, 1]) {
      g.beginPath()
      g.ellipse(cx + k * rh * 0.34, hy - rh * 0.2, rh * 0.26, rh * 0.2, 0, 0, Math.PI * 2)
      g.fill()
    }
    g.fillRect(cx - rh * 0.1, hy - rh * 0.24, rh * 0.2, 2.5)
    g.fillStyle = 'rgba(255,255,255,.5)'
    for (const k of [-1, 1]) {
      g.beginPath()
      g.arc(cx + k * rh * 0.34 - 4, hy - rh * 0.26, 2.5, 0, Math.PI * 2)
      g.fill()
    }
  }
  if (d?.fp === 'blush') {
    g.fillStyle = 'rgba(255,128,160,.55)'
    for (const k of [-1, 1]) {
      g.beginPath()
      g.ellipse(cx + k * rh * 0.55, hy + rh * 0.15, rh * 0.18, rh * 0.11, 0, 0, Math.PI * 2)
      g.fill()
    }
  }
  // 모자
  const hat = d ? d.hat : 'beanie'
  const top = hy - rh * 0.78
  if (hat === 'santa') {
    g.fillStyle = '#e03131'
    g.beginPath()
    g.moveTo(cx - rh * 0.72, top + 4)
    g.quadraticCurveTo(cx - rh * 0.1, top - rh * 1.25, cx + rh * 0.55, top - rh * 0.85)
    g.lineTo(cx + rh * 0.72, top + 4)
    g.fill()
    g.fillStyle = '#fff'
    g.beginPath()
    g.roundRect(cx - rh * 0.8, top - 2, rh * 1.6, 11, 6)
    g.fill()
    g.beginPath()
    g.arc(cx + rh * 0.58, top - rh * 0.85, 6, 0, Math.PI * 2)
    g.fill()
  } else if (hat === 'beanie') {
    g.fillStyle = '#e03131'
    g.beginPath()
    g.arc(cx, top + 6, rh * 0.72, Math.PI, 0)
    g.fill()
    g.fillStyle = '#fff5f5'
    g.fillRect(cx - rh * 0.74, top + 2, rh * 1.48, 7)
    g.fillStyle = '#fff'
    g.beginPath()
    g.arc(cx, top - rh * 0.68, 6, 0, Math.PI * 2)
    g.fill()
  } else if (hat === 'pot') {
    const pg = g.createLinearGradient(cx - rh, 0, cx + rh, 0)
    pg.addColorStop(0, '#c9a13e')
    pg.addColorStop(0.45, '#f6dc8a')
    pg.addColorStop(1, '#c9a13e')
    g.fillStyle = pg
    g.fillRect(cx - rh * 0.68, top - rh * 0.42, rh * 1.36, rh * 0.46)
    g.fillStyle = '#f3d27a'
    g.beginPath()
    g.ellipse(cx, top - rh * 0.42, rh * 0.7, 4, 0, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = '#b38a2a'
    g.lineWidth = 2.5
    for (const k of [-1, 1]) {
      g.beginPath()
      g.arc(cx + k * rh * 0.78, top - rh * 0.22, 5, k > 0 ? -Math.PI / 2 : Math.PI / 2, k > 0 ? Math.PI / 2 : (Math.PI * 3) / 2)
      g.stroke()
    }
  } else if (hat === 'antler') {
    g.strokeStyle = '#8b5a2b'
    g.lineWidth = 4
    for (const k of [-1, 1]) {
      const x0 = cx + k * rh * 0.4
      g.beginPath()
      g.moveTo(x0, top + 6)
      g.lineTo(x0 + k * 8, top - 26)
      g.moveTo(x0 + k * 4, top - 10)
      g.lineTo(x0 + k * 16, top - 18)
      g.moveTo(x0 + k * 6, top - 20)
      g.lineTo(x0 - k * 3, top - 30)
      g.stroke()
    }
    g.fillStyle = '#ff3b3b'
    g.beginPath()
    g.arc(cx, hy + 2, 5, 0, Math.PI * 2)
    g.fill()
  }
}
