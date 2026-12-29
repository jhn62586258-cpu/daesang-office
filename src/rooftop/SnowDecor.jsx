// 🎨 v51 나만의 눈사람 꾸미기 — 왼쪽: 마우스로 얼굴 직접 그리기 · 오른쪽: 모자/목도리/얼굴 소품/손 소품
//   고르는 즉시 옥상 3D 눈사람에 미리보기 → [완성하기]로 저장 (모두에게 보임)
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { DECOR, decorateSnowman, deleteSnowman, isMine } from './SnowPlay'

const SIZE = 256 // 얼굴 그림 해상도 (저장 용량을 작게)
const BRUSHES = [
  { id: 'coal', l: '숯 검정', c: '#212529', w: 9 },
  { id: 'carrot', l: '당근 주황', c: '#ff8a1e', w: 10 },
  { id: 'blush', l: '볼터치 빨강', c: '#ff6b8b', w: 14 },
  { id: 'green', l: '초록', c: '#2f9e44', w: 9 },
]

export function SnowDecorModal() {
  const modal = useStore((s) => s.modal)
  const id = useStore((s) => s.snowDecor)
  const man = useStore((s) => (s.snowPlay || []).find((e) => e.id === s.snowDecor))
  if (modal !== 'snowDecor' || !id) return null
  if (!man) return <Gone />
  return <Editor key={id} man={man} />
}
function Gone() {
  useEffect(() => {
    useStore.getState().set({ modal: null, snowDecor: null, snowDecorDraft: null })
  }, [])
  return null
}

function Editor({ man }) {
  const cv = useRef(null)
  const drawing = useRef(null)
  const [brush, setBrush] = useState('coal')
  const [eraser, setEraser] = useState(false)
  const [askDel, setAskDel] = useState(false)
  const mine = isMine(man)
  const [d, setD] = useState(() => ({
    hat: man.dv ? man.hat : 'santa',
    scf: man.dv ? man.scf : 'red',
    fp: man.dv ? man.fp : 'carrot',
    hd: man.dv ? man.hd : 'stick',
    f: man.dv ? man.f : '',
    nm: man.nm || '',
  }))
  // 3D 눈사람 즉시 미리보기
  useEffect(() => {
    useStore.getState().set({ snowDecorDraft: { id: man.id, ...d } })
  }, [d, man.id])
  useEffect(() => () => useStore.getState().set({ snowDecorDraft: null }), [])
  // 저장돼 있던 얼굴 불러오기
  useEffect(() => {
    const g = cv.current.getContext('2d')
    g.clearRect(0, 0, SIZE, SIZE)
    if (man.f) {
      const img = new Image()
      img.onload = () => g.drawImage(img, 0, 0, SIZE, SIZE)
      img.src = man.f
    }
  }, [])
  const pos = (ev) => {
    const r = cv.current.getBoundingClientRect()
    return [((ev.clientX - r.left) / r.width) * SIZE, ((ev.clientY - r.top) / r.height) * SIZE]
  }
  const stroke = (a, b) => {
    const g = cv.current.getContext('2d')
    const br = BRUSHES.find((x) => x.id === brush)
    g.save()
    // 얼굴(원) 안에만 그려지게
    g.beginPath()
    g.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 2, 0, Math.PI * 2)
    g.clip()
    g.lineCap = g.lineJoin = 'round'
    if (eraser) {
      g.globalCompositeOperation = 'destination-out'
      g.lineWidth = 26
      g.strokeStyle = '#000'
    } else {
      g.globalAlpha = brush === 'blush' ? 0.55 : 1
      g.lineWidth = br.w
      g.strokeStyle = br.c
    }
    g.beginPath()
    g.moveTo(a[0], a[1])
    g.lineTo(b[0] + 0.01, b[1])
    g.stroke()
    g.restore()
  }
  const commitFace = () => setD((o) => ({ ...o, f: cv.current.toDataURL('image/png') }))
  const down = (ev) => {
    ev.preventDefault()
    cv.current.setPointerCapture(ev.pointerId)
    const p = pos(ev)
    drawing.current = p
    stroke(p, p)
  }
  const move = (ev) => {
    if (!drawing.current) return
    const p = pos(ev)
    stroke(drawing.current, p)
    drawing.current = p
  }
  const up = () => {
    if (!drawing.current) return
    drawing.current = null
    commitFace()
  }
  const clearFace = () => {
    cv.current.getContext('2d').clearRect(0, 0, SIZE, SIZE)
    setD((o) => ({ ...o, f: '' }))
  }
  const close = () => useStore.getState().set({ modal: null, snowDecor: null, snowDecorDraft: null })
  const done = () => {
    const blank = isBlank(cv.current)
    decorateSnowman(man.id, { ...d, f: blank ? '' : cv.current.toDataURL('image/png') })
    close()
    useStore.getState().set({ petMsg: '⛄ 짜잔! 나만의 눈사람 완성' })
    setTimeout(() => useStore.getState().set({ petMsg: null }), 2400)
  }
  const pick = (k, v) => setD((o) => ({ ...o, [k]: v }))
  const owner = man.by || '이름 없는'
  return (
    <div className="sd-back" onPointerDown={(e) => e.target === e.currentTarget && close()} onKeyDown={(e) => e.stopPropagation()}>
      <div className="sd-modal">
        <button className="sd-x" onClick={close} aria-label="닫기">
          ✕
        </button>
        <h2>🎨 나만의 눈사람 꾸미기</h2>
        <p className="sd-owner">⛄ {owner}의 눈사람</p>
        {mine && (
          <label className="sd-name">
            🏷️ 이름
            <input
              value={d.nm}
              maxLength={12}
              placeholder="예: 눈송이, 칼퇴요정 (12자)"
              onChange={(ev) => setD((o) => ({ ...o, nm: ev.target.value }))}
              onKeyDown={(ev) => ev.stopPropagation()}
            />
          </label>
        )}
        <div className="sd-body">
          {/* 왼쪽: 얼굴 그리기 */}
          <section className="sd-left">
            <h3>✏️ 얼굴 직접 그리기</h3>
            <div className="sd-face">
              <canvas
                ref={cv}
                width={SIZE}
                height={SIZE}
                onPointerDown={down}
                onPointerMove={move}
                onPointerUp={up}
                onPointerCancel={up}
                style={{ cursor: eraser ? 'cell' : 'crosshair' }}
              />
              <span className="sd-guide">눈 · 코 · 입 · 눈썹을 그려 보세요</span>
            </div>
            <div className="sd-brushes">
              {BRUSHES.map((b) => (
                <button key={b.id} className={!eraser && brush === b.id ? 'on' : ''} onClick={() => (setBrush(b.id), setEraser(false))} title={b.l}>
                  <i style={{ background: b.c }} />
                  {b.l}
                </button>
              ))}
              <button className={eraser ? 'on' : ''} onClick={() => setEraser(true)}>
                🧽 지우개
              </button>
              <button onClick={clearFace}>🔄 다시 그리기</button>
            </div>
          </section>
          {/* 오른쪽: 파츠 */}
          <section className="sd-right">
            <Row t="🎩 모자" k="hat" d={d} pick={pick} />
            <Row t="🧣 목도리 색깔" k="scf" d={d} pick={pick} swatch />
            <Row t="😎 얼굴 소품" k="fp" d={d} pick={pick} />
            <Row t="🤲 손 소품" k="hd" d={d} pick={pick} />
            <p className="sd-tip">고르는 즉시 옥상 눈사람에 미리 보여요 👀</p>
          </section>
        </div>
        <div className="sd-foot">
          {mine &&
            (askDel ? (
              <span className="sd-del-ask">
                정말 녹일까요?
                <button className="sd-del yes" onClick={() => (deleteSnowman(man.id), close())}>
                  🗑️ 삭제
                </button>
                <button className="sd-del no" onClick={() => setAskDel(false)}>
                  아니요
                </button>
              </span>
            ) : (
              <button className="sd-del" onClick={() => setAskDel(true)}>
                🗑️ 내 눈사람 삭제하기
              </button>
            ))}
          <button className="sd-cancel" onClick={close}>
            취소
          </button>
          <button className="sd-done" onClick={done}>
            ✨ 완성하기
          </button>
        </div>
      </div>
    </div>
  )
}
function Row({ t, k, d, pick, swatch }) {
  return (
    <div className="sd-row">
      <h3>{t}</h3>
      <div className="sd-opts">
        {DECOR[k].map((o) => (
          <button key={o.id} className={d[k] === o.id ? 'on' : ''} onClick={() => pick(k, o.id)}>
            {swatch && <i style={{ background: o.c }} />}
            {o.l}
          </button>
        ))}
      </div>
    </div>
  )
}
function isBlank(c) {
  const px = c.getContext('2d').getImageData(0, 0, SIZE, SIZE).data
  for (let i = 3; i < px.length; i += 16) if (px[i] > 8) return false
  return true
}
