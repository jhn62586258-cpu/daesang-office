// 🎮 비밀 옥상 정원 미니게임 팝업
//   📐 건축가 도면 눈대중 테스트 (🕹️ v22 아케이드 게임은 arcade/ 폴더)
//   ✈️ 소원 종이비행기(쓰기 · 읽기)
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { Sheet, sysMsg } from '../UI'
import { saveEyeScore, launchPlane, PLANE_COLORS, sfx } from './roof'
import { markLaunched } from './RooftopScene'

const ago = (t) => {
  const m = Math.round((Date.now() - t) / 60000)
  if (m < 1) return '방금'
  if (m < 60) return `${m}분 전`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}시간 전`
  return `${Math.round(h / 24)}일 전`
}
const myName = () => {
  const me = useStore.getState().me
  return me ? `${me.name} ${me.title || ''}`.trim() : ''
}
function Ranking({ list, unit = '점', fmt = (v) => v, title }) {
  const me = myName()
  const mine = list.findIndex((r) => r.by === me)
  return (
    <div className="rk">
      <div className="rk-t">{title}</div>
      {[0, 1, 2].map((i) => {
        const r = list[i]
        return (
          <div key={i} className={'rk-row' + (r && r.by === me ? ' me' : '')}>
            <span className="m">{['🥇', '🥈', '🥉'][i]}</span>
            <span className="n">{r ? r.by : '아직 도전자가 없어요'}</span>
            <b>{r ? `${fmt(r.score)}${unit}` : ''}</b>
          </div>
        )
      })}
      {mine > 2 && (
        <div className="rk-row me">
          <span className="m">#{mine + 1}</span>
          <span className="n">내 최고 기록</span>
          <b>
            {fmt(list[mine].score)}
            {unit}
          </b>
        </div>
      )}
    </div>
  )
}
function Confetti({ k }) {
  const bits = useMemo(() => Array.from({ length: 36 }, (_, i) => ({ l: Math.random() * 100, d: Math.random() * 0.6, c: ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc', '#f783ac'][i % 6], r: Math.random() * 360 })), [k])
  return (
    <div className="confetti" key={k}>
      {bits.map((b, i) => (
        <i key={i} style={{ left: b.l + '%', animationDelay: b.d + 's', background: b.c, transform: `rotate(${b.r}deg)` }} />
      ))}
    </div>
  )
}

/* ═════════════════════ 📐 건축가 초정밀 도면 눈대중 테스트 ═════════════════════ */
const EW = 640
const EH = 380
const GOLD = (1 + Math.sqrt(5)) / 2
const ROUNDS = [
  { k: 'right', t: '① 직각 90.0° 맞추기', d: '기준선에 대해 빨간 선을 정확히 직각(90.0°)으로 세워 보세요.' },
  { k: 'level', t: '② 수평 0.0° 맞추기', d: '기울어진 선을 완벽한 수평(0.0°)으로 눕혀 보세요.' },
  { k: 'gold', t: '③ 황금비 1 : 1.618 맞추기', d: '세로 : 가로 = 1 : 1.618 이 되도록 사각형의 오른쪽 변을 끌어 보세요.' },
]
const deg = (r) => (r * 180) / Math.PI
const rad = (d) => (d * Math.PI) / 180
function newRound(k) {
  const r = (a, b) => a + Math.random() * (b - a)
  if (k === 'right') {
    const base = r(-28, 28)
    const off = (Math.random() < 0.5 ? -1 : 1) * r(18, 40)
    return { base, arm: base + 90 + off }
  }
  if (k === 'level') return { ang: (Math.random() < 0.5 ? -1 : 1) * r(6, 24) }
  const h = r(110, 150)
  const ratio = Math.random() < 0.5 ? r(1.15, 1.45) : r(1.8, 2.2)
  return { h, w: h * ratio }
}
const scoreAngle = (err) => Math.max(0, 100 - err * 10)
const scoreRatio = (rel) => Math.max(0, 100 - rel * 100 * 6)
export function EyeTestModal({ onClose }) {
  const rank = useStore((s) => s.eyeRank)
  const [ri, setRi] = useState(-1) // -1 시작 화면 · 0~2 라운드 · 3 결과
  const [g, setG] = useState(null)
  const [reveal, setReveal] = useState(null) // { val, err, score }
  const [scores, setScores] = useState([])
  const [saved, setSaved] = useState(false)
  const cv = useRef()
  const drag = useRef(false)
  const P = { x: 260, y: 250 } // 피벗
  const start = () => {
    setScores([])
    setSaved(false)
    setRi(0)
    setG(newRound('right'))
    setReveal(null)
  }
  const cur = ROUNDS[ri]
  const measure = (gg = g) => {
    if (!cur || !gg) return null
    if (cur.k === 'right') {
      let a = Math.abs(gg.arm - gg.base) % 360
      if (a > 180) a = 360 - a
      return { val: a, err: Math.abs(a - 90), label: `${a.toFixed(1)}°` }
    }
    if (cur.k === 'level') {
      let a = ((gg.ang % 180) + 180) % 180
      if (a > 90) a -= 180
      return { val: a, err: Math.abs(a), label: `${a.toFixed(1)}°` }
    }
    const ratio = gg.w / gg.h
    return { val: ratio, err: Math.abs(ratio - GOLD) / GOLD, label: `1 : ${ratio.toFixed(3)}` }
  }
  // 그리기
  useEffect(() => {
    if (!cv.current || !g || !cur) return
    const c = cv.current.getContext('2d')
    c.fillStyle = '#fbfaf6'
    c.fillRect(0, 0, EW, EH)
    // 종이 질감 · 테두리 (격자는 일부러 없음)
    c.strokeStyle = '#c9c2b3'
    c.lineWidth = 2
    c.strokeRect(14, 14, EW - 28, EH - 28)
    c.fillStyle = '#8c8579'
    c.font = `600 12px sans-serif`
    c.fillText('A-ROOF-01  눈대중 테스트 · SCALE N.T.S', 24, EH - 22)
    c.lineCap = 'round'
    const line = (x1, y1, x2, y2, col, w) => {
      c.strokeStyle = col
      c.lineWidth = w
      c.beginPath()
      c.moveTo(x1, y1)
      c.lineTo(x2, y2)
      c.stroke()
    }
    const knob = (x, y) => {
      c.fillStyle = '#fa5252'
      c.beginPath()
      c.arc(x, y, 9, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#fff'
      c.beginPath()
      c.arc(x, y, 3.5, 0, Math.PI * 2)
      c.fill()
    }
    if (cur.k === 'right') {
      const b = rad(g.base)
      line(P.x - Math.cos(b) * 200, P.y + Math.sin(b) * 200, P.x + Math.cos(b) * 220, P.y - Math.sin(b) * 220, '#1d4e89', 3)
      const a = rad(g.arm)
      const ex = P.x + Math.cos(a) * 190
      const ey = P.y - Math.sin(a) * 190
      line(P.x, P.y, ex, ey, '#e03131', 3)
      c.fillStyle = '#1d4e89'
      c.beginPath()
      c.arc(P.x, P.y, 5, 0, Math.PI * 2)
      c.fill()
      if (reveal) {
        // 정답 직각 표시
        const ta = rad(g.base + (Math.sin(rad(g.arm - g.base)) >= 0 ? 90 : -90))
        line(P.x, P.y, P.x + Math.cos(ta) * 190, P.y - Math.sin(ta) * 190, 'rgba(47,158,68,0.8)', 2)
      }
      knob(ex, ey)
    } else if (cur.k === 'level') {
      const C = { x: EW / 2, y: EH / 2 }
      const a = rad(g.ang)
      const ex = C.x + Math.cos(a) * 220
      const ey = C.y - Math.sin(a) * 220
      line(C.x - Math.cos(a) * 220, C.y + Math.sin(a) * 220, ex, ey, '#e03131', 3)
      if (reveal) line(C.x - 220, C.y, C.x + 220, C.y, 'rgba(47,158,68,0.8)', 2)
      c.fillStyle = '#1d4e89'
      c.beginPath()
      c.arc(C.x, C.y, 5, 0, Math.PI * 2)
      c.fill()
      knob(ex, ey)
    } else {
      const x0 = 70
      const y0 = EH / 2 - g.h / 2
      c.fillStyle = 'rgba(29,78,137,0.06)'
      c.fillRect(x0, y0, g.w, g.h)
      c.strokeStyle = '#1d4e89'
      c.lineWidth = 3
      c.strokeRect(x0, y0, g.w, g.h)
      line(x0 + g.w, y0, x0 + g.w, y0 + g.h, '#e03131', 4)
      if (reveal) {
        c.setLineDash([7, 6])
        c.strokeStyle = 'rgba(47,158,68,0.9)'
        c.lineWidth = 2
        c.strokeRect(x0, y0, g.h * GOLD, g.h)
        c.setLineDash([])
      }
      knob(x0 + g.w, y0 + g.h / 2)
    }
  })
  const pt = (e) => {
    const r = cv.current.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * EW, ((e.clientY - r.top) / r.height) * EH]
  }
  const setFrom = (x, y) => {
    if (cur.k === 'right') setG((o) => ({ ...o, arm: deg(Math.atan2(P.y - y, x - P.x)) }))
    else if (cur.k === 'level') setG((o) => ({ ...o, ang: deg(Math.atan2(EH / 2 - y, x - EW / 2)) }))
    else setG((o) => ({ ...o, w: Math.max(40, Math.min(EW - 100, x - 70)) }))
  }
  const down = (e) => {
    if (reveal) return
    cv.current.setPointerCapture(e.pointerId)
    drag.current = true
    setFrom(...pt(e))
  }
  const move = (e) => drag.current && !reveal && setFrom(...pt(e))
  const up = () => (drag.current = false)
  // ←/→ 미세 조정
  useEffect(() => {
    const k = (e) => {
      if (reveal || !cur) return
      const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
      if (!d) return
      e.preventDefault()
      const s = e.shiftKey ? 1 : 0.1
      if (cur.k === 'right') setG((o) => ({ ...o, arm: o.arm + d * s }))
      else if (cur.k === 'level') setG((o) => ({ ...o, ang: o.ang + d * s }))
      else setG((o) => ({ ...o, w: o.w + d * s * 2 }))
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [ri, reveal])
  const confirm = () => {
    const m = measure()
    const sc = cur.k === 'gold' ? scoreRatio(m.err) : scoreAngle(m.err)
    setReveal({ ...m, score: Math.round(sc * 10) / 10 })
    sfx.ding()
  }
  const next = () => {
    const all = [...scores, reveal.score]
    setScores(all)
    setReveal(null)
    if (ri < 2) {
      setRi(ri + 1)
      setG(newRound(ROUNDS[ri + 1].k))
    } else {
      setRi(3)
      const total = Math.round((all.reduce((a, b) => a + b, 0) / 3) * 10) / 10
      if (!saved) {
        setSaved(true)
        saveEyeScore(total, all).catch((e) => {
          console.warn(e)
          sysMsg('⚠️ 기록을 저장하지 못했어요. (Firebase 보안 규칙을 확인해 주세요)')
        })
      }
      if (total >= 90) sfx.jackpot()
      else sfx.win()
    }
  }
  const total = scores.length === 3 ? Math.round((scores.reduce((a, b) => a + b, 0) / 3) * 10) / 10 : null
  const grade = (t) => (t >= 97 ? '👑 인간 CAD' : t >= 90 ? '📐 수석 건축가' : t >= 80 ? '✏️ 실력파 설계자' : t >= 65 ? '📏 성실한 인턴' : '🫣 눈이 피곤한 하루')
  return (
    <Sheet onClose={onClose} wide className="eye-sheet">
      <h2>📐 건축가 초정밀 '도면 눈대중 테스트'</h2>
      {ri === -1 && (
        <div className="eye-intro">
          <p>자도 각도기도 없이, 오직 눈대중으로! 3라운드 평균으로 100점 만점 채점해요.</p>
          <ol>
            {ROUNDS.map((r) => (
              <li key={r.k}>
                <b>{r.t}</b> — {r.d}
              </li>
            ))}
          </ol>
          <p className="dim">빨간 손잡이를 끌어서 맞추고 [확정]을 누르세요. ← → 키로 0.1 단위 미세 조정도 돼요.</p>
          <div className="eye-row">
            <Ranking list={rank} title="🏆 사내 명예의 전당 TOP 3" fmt={(v) => v.toFixed(1)} />
            <button className="go" onClick={start}>
              📐 도전 시작
            </button>
          </div>
        </div>
      )}
      {ri >= 0 && ri < 3 && (
        <>
          <div className="eye-head">
            <b>{cur.t}</b>
            <span>{cur.d}</span>
            <em>
              {ri + 1} / 3
            </em>
          </div>
          <canvas ref={cv} width={EW} height={EH} className="eye-cv" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
          <div className="eye-foot">
            {reveal ? (
              <>
                <div className="eye-reveal">
                  측정값 <b>{reveal.label}</b> · 오차 <b>{cur.k === 'gold' ? `${(reveal.err * 100).toFixed(2)}%` : `${reveal.err.toFixed(2)}°`}</b> → <strong>{reveal.score.toFixed(1)}점</strong>
                </div>
                <button className="go small" onClick={next}>
                  {ri < 2 ? '다음 라운드 ▶' : '🏁 최종 채점'}
                </button>
              </>
            ) : (
              <>
                <span className="dim">초록 정답선은 확정 후에 보여요</span>
                <button className="go small" onClick={confirm}>
                  ✅ 확정
                </button>
              </>
            )}
          </div>
        </>
      )}
      {ri === 3 && (
        <div className="eye-result">
          <div className="eye-total">
            <span>최종 점수</span>
            <b>{total.toFixed(1)}</b>
            <em>/ 100</em>
          </div>
          <div className="eye-grade">{grade(total)}</div>
          <div className="eye-break">
            {ROUNDS.map((r, i) => (
              <span key={r.k}>
                {r.t.split(' ')[0]} {r.t.split(' ')[1]} <b>{scores[i].toFixed(1)}</b>
              </span>
            ))}
          </div>
          <Ranking list={rank} title="🏆 사내 명예의 전당 TOP 3" fmt={(v) => v.toFixed(1)} />
          {total >= 90 && <Confetti k={total} />}
          <div className="sheet-foot">
            <button className="ghost" onClick={onClose}>
              닫기
            </button>
            <button className="go small" onClick={start}>
              🔁 다시 도전
            </button>
          </div>
        </div>
      )}
    </Sheet>
  )
}

/* ═════════════════════ ✈️ 소원 종이비행기 ═════════════════════ */
export function PlaneWriteModal({ onClose }) {
  const planes = useStore((s) => s.planes)
  const [text, setText] = useState('')
  const [c, setC] = useState(0)
  const [busy, setBusy] = useState(false)
  const send = async (e) => {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    setBusy(true)
    try {
      const id = await launchPlane(t, c)
      markLaunched(id)
      sfx.whooshSoft()
      sysMsg('✈️ 소원 종이비행기를 날렸어요! 옥상 하늘을 천천히 빙글빙글 돌아요.')
      onClose()
    } catch (err) {
      console.warn(err)
      sysMsg('⚠️ 날리지 못했어요. (Firebase 보안 규칙을 확인해 주세요)')
      setBusy(false)
    }
  }
  return (
    <Sheet onClose={onClose} className="plane-sheet">
      <h2>✈️ 소원 종이비행기 날리기</h2>
      <p className="sub">도면 이면지에 짧은 소원이나 다짐을 적어 날려 보세요. 하늘을 도는 비행기를 누구나 클릭해서 읽을 수 있어요. (최근 14일 · 최대 14대)</p>
      <form onSubmit={send}>
        <div className="plane-paper" style={{ background: PLANE_COLORS[c] }}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={40} placeholder="예) 이번 공모전 꼭 당선되게 해 주세요 🙏" autoFocus rows={3} />
          <span className="cnt">{text.length}/40</span>
        </div>
        <div className="plane-colors">
          {PLANE_COLORS.map((col, i) => (
            <button type="button" key={col} className={c === i ? 'on' : ''} style={{ background: col }} onClick={() => setC(i)} aria-label="종이 색" />
          ))}
          <span className="dim">지금 {planes.length}대가 날고 있어요</span>
        </div>
        <div className="sheet-foot">
          <button type="button" className="ghost" onClick={onClose}>
            닫기
          </button>
          <button className="go small" disabled={busy || !text.trim()}>
            {busy ? '접는 중…' : '✈️ 접어서 날리기'}
          </button>
        </div>
      </form>
    </Sheet>
  )
}
export function PlaneReadModal({ onClose }) {
  const planes = useStore((s) => s.planes)
  const id = useStore((s) => s.planeRead)
  const idx = planes.findIndex((p) => p.id === id)
  const p = planes[idx]
  const close = () => (useStore.getState().set({ planeRead: null }), onClose())
  const go = (d) => {
    if (!planes.length) return
    const n = planes[(idx + d + planes.length) % planes.length]
    useStore.getState().set({ planeRead: n.id })
  }
  return (
    <Sheet onClose={close} className="plane-sheet read">
      {p ? (
        <>
          <div className="plane-unfold" style={{ background: PLANE_COLORS[p.c] }} key={p.id}>
            <div className="pl-text">“{p.text}”</div>
            <div className="pl-by">
              — {p.by || '익명'} · {ago(p.at)}
            </div>
          </div>
          <div className="sheet-foot">
            <span className="dim">
              ✈️ {idx + 1} / {planes.length}
            </span>
            <button className="ghost small" onClick={() => go(-1)}>
              ◀ 이전
            </button>
            <button className="ghost small" onClick={() => go(1)}>
              다음 ▶
            </button>
            <button className="go small" onClick={() => (sfx.whooshSoft(), close())}>
              다시 날려 보내기
            </button>
          </div>
        </>
      ) : (
        <p className="sub">이 종이비행기는 이미 멀리 날아갔어요 🌤️</p>
      )}
    </Sheet>
  )
}
