// 🎵 리듬 스타 — 4키 낙하형 리듬 게임
//   곡 선택 · 난이도(Easy / Normal / Crazy) · 배속(1x 2x 3x)
//   D F J K (또는 ← ↓ ↑ →) · 화면 레인 터치도 가능 · Esc 그만하기
//   판정 PERFECT ±45ms · GREAT ±90ms · GOOD ±135ms · 그 밖은 MISS
//   점수(최대 100만) = 난이도 배율 × (정확도 90% + 최대 콤보 10%) · 곡별 최고 점수 TOP 3
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore, live } from '../../store'
import { submitScore, fx, asfx, fmtScore, actx, MEDALS } from './arcade'
import { SONGS, DIFFS, JUDGE, MISS_MS, LANE_KEYS, INTRO_BARS, chartOf, playSong, hitClick } from './rhythm'
import { Confetti } from './ArcadeUI'

const CW = 400
const CH = 560
const HIT_Y = 488
const LANE_W = 82
const LX = (CW - LANE_W * 4) / 2
const LANE_C = ['#ff4d8d', '#4dd2ff', '#4dd2ff', '#ff4d8d']
const KEY_L = ['D', 'F', 'J', 'K']
const OPTS_KEY = 'archi-office-3d-rhythm-opts'
const rankOf = (acc) => (acc >= 0.97 ? 'S+' : acc >= 0.93 ? 'S' : acc >= 0.86 ? 'A' : acc >= 0.75 ? 'B' : acc >= 0.6 ? 'C' : 'D')

export default function RhythmGame({ onPlaying }) {
  const saved = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem(OPTS_KEY)) || {}
    } catch {
      return {}
    }
  }, [])
  const [song, setSong] = useState(SONGS.findIndex((s) => s.id === saved.song) >= 0 ? SONGS.findIndex((s) => s.id === saved.song) : 0)
  const [diff, setDiff] = useState(DIFFS[saved.diff] ? saved.diff : 'normal')
  const [speed, setSpeed] = useState([1, 2, 3].includes(saved.speed) ? saved.speed : 2)
  const [phase, setPhase] = useState('select') // select | play | result
  const [res, setRes] = useState(null)
  const best = useStore((s) => s.arcadeBest)
  const me = useStore((s) => s.me)
  const cv = useRef(null)
  const G = useRef(null)
  useEffect(() => {
    try {
      localStorage.setItem(OPTS_KEY, JSON.stringify({ song: SONGS[song].id, diff, speed }))
    } catch {}
  }, [song, diff, speed])
  useEffect(() => () => quit(true), [])
  useEffect(() => onPlaying && onPlaying(phase === 'play'), [phase])

  const S = SONGS[song]
  const counts = useMemo(() => Object.fromEntries(Object.keys(DIFFS).map((d) => [d, chartOf(S, d).length])), [song])

  /* ───────── 시작 ───────── */
  const start = () => {
    const c = actx()
    const t0 = c.currentTime + 0.35
    const lat = c.outputLatency || c.baseLatency || 0
    const sd = 60 / S.bpm / 4
    const notes = chartOf(S, diff).map((n) => ({ ...n, t: t0 + (INTRO_BARS * 16 + n.step) * sd + lat, j: null }))
    const player = playSong(S, t0)
    G.current = {
      c, t0, lat, sd, notes, player, end: player.end + lat,
      off: c.currentTime - performance.now() / 1000,
      combo: 0, maxCombo: 0, cnt: { perfect: 0, great: 0, good: 0, miss: 0 }, wsum: 0,
      press: [0, 0, 0, 0], held: [false, false, false, false], pops: [], judge: null, comboAt: 0, raf: 0, nextIdx: 0,
    }
    // 🕺 아바타 리듬 타기 (게임기 쪽을 보고 박자에 맞춰 들썩)
    live.arcade = { kind: 'dance', rot: Math.PI, bpm: S.bpm, t0: performance.now() + 350 + lat * 1000, power: 0, until: performance.now() + (player.end - c.currentTime + 1) * 1000 }
    if (window.__arcadeTest) window.__rhythmG = G // 자동 테스트용 (평소엔 꺼져 있음)
    setRes(null)
    setPhase('play')
    G.current.raf = requestAnimationFrame(frame)
  }
  const quit = (silent) => {
    const g = G.current
    if (!g) return
    cancelAnimationFrame(g.raf)
    g.player.stop()
    G.current = null
    live.arcade = null
    if (!silent) setPhase('select')
  }

  /* ───────── 판정 ───────── */
  const press = (lane, evTime) => {
    const g = G.current
    if (!g) return
    const now = evTime != null ? evTime : g.c.currentTime
    g.press[lane] = performance.now()
    let hit = null
    for (let i = g.nextIdx; i < g.notes.length; i++) {
      const n = g.notes[i]
      if (n.t - now > MISS_MS / 1000) break
      if (n.j || n.lane !== lane) continue
      if (Math.abs(n.t - now) <= MISS_MS / 1000) {
        hit = n
        break
      }
    }
    if (!hit) return
    const ms = Math.abs(hit.t - now) * 1000
    const J = JUDGE.find((x) => ms <= x.ms) || JUDGE[2]
    hit.j = J.k
    g.cnt[J.k]++
    g.wsum += J.w
    g.combo++
    g.maxCombo = Math.max(g.maxCombo, g.combo)
    g.judge = { J, at: performance.now(), early: hit.t > now }
    g.comboAt = performance.now()
    g.pops.push({ lane, at: performance.now(), c: J.c })
    hitClick(J.k)
    fx('rhythm', g.combo)
    if (live.arcade) live.arcade.power = Math.min(1, g.combo / 60)
  }
  const pressRef = useRef(press)
  pressRef.current = press

  /* ───────── 매 프레임 ───────── */
  const frame = () => {
    const g = G.current
    if (!g) return
    g.off = g.c.currentTime - performance.now() / 1000
    const now = g.c.currentTime
    // 지나친 노트 → MISS
    while (g.nextIdx < g.notes.length && (g.notes[g.nextIdx].j || now - g.notes[g.nextIdx].t > MISS_MS / 1000)) {
      const n = g.notes[g.nextIdx]
      if (!n.j) {
        n.j = 'miss'
        g.cnt.miss++
        if (g.combo >= 10) asfx.miss()
        g.combo = 0
        g.judge = { J: { l: 'MISS', c: '#ff6b6b' }, at: performance.now() }
        if (live.arcade) live.arcade.power = 0
      }
      g.nextIdx++
    }
    draw(g, now)
    if (now >= g.end) return finish()
    g.raf = requestAnimationFrame(frame)
  }

  const finish = async () => {
    const g = G.current
    if (!g) return
    cancelAnimationFrame(g.raf)
    G.current = null
    live.arcade = null
    const N = g.notes.length
    const acc = g.wsum / N
    const score = Math.round(DIFFS[diff].mul * (900000 * acc + 100000 * (g.maxCombo / N)))
    const grade = rankOf(acc)
    const r0 = { score, acc, grade, cnt: g.cnt, maxCombo: g.maxCombo, N, full: g.cnt.miss === 0 }
    setRes(r0)
    setPhase('result')
    asfx.end()
    try {
      const r = await submitScore(`rhythm_${S.id}`, score, `${DIFFS[diff].l} · ${speed}x · ${(acc * 100).toFixed(1)}% · ${grade}${r0.full ? ' · FULL COMBO' : ''}`)
      if (r.isBest) asfx.fanfare()
      setRes({ ...r0, ...r })
    } catch (e) {
      console.warn('[rhythm] 기록 저장 실패', e)
    }
  }

  /* ───────── 그리기 ───────── */
  const draw = (g, now) => {
    const cx = cv.current && cv.current.getContext('2d')
    if (!cx) return
    const pn = performance.now()
    const pps = 330 * speed // 초당 픽셀
    cx.clearRect(0, 0, CW, CH)
    const bg = cx.createLinearGradient(0, 0, 0, CH)
    bg.addColorStop(0, '#0b0820')
    bg.addColorStop(1, '#1d1240')
    cx.fillStyle = bg
    cx.fillRect(0, 0, CW, CH)
    // 박자선
    const beat = 60 / S.bpm
    const songT = now - g.t0 - g.lat
    for (let b = Math.ceil(songT / beat); b < songT / beat + (CH / pps) / beat + 1; b++) {
      const y = HIT_Y - (b * beat - songT) * pps
      cx.fillStyle = b % 4 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.05)'
      cx.fillRect(LX, y, LANE_W * 4, b % 4 === 0 ? 2 : 1)
    }
    // 레인 + 눌림 빛줄기
    for (let l = 0; l < 4; l++) {
      const x = LX + l * LANE_W
      cx.fillStyle = l % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.06)'
      cx.fillRect(x, 0, LANE_W, CH)
      const k = Math.max(0, 1 - (pn - g.press[l]) / 180)
      if (k > 0 || g.held[l]) {
        const a = Math.max(k, g.held[l] ? 0.45 : 0)
        const grd = cx.createLinearGradient(0, HIT_Y, 0, HIT_Y - 260)
        grd.addColorStop(0, hexA(LANE_C[l], 0.55 * a))
        grd.addColorStop(1, hexA(LANE_C[l], 0))
        cx.fillStyle = grd
        cx.fillRect(x + 2, HIT_Y - 260, LANE_W - 4, 260)
      }
    }
    // 판정선
    cx.fillStyle = '#ffd43b'
    cx.shadowColor = '#ffd43b'
    cx.shadowBlur = 12
    cx.fillRect(LX, HIT_Y - 2, LANE_W * 4, 4)
    cx.shadowBlur = 0
    // 노트
    for (let i = g.nextIdx; i < g.notes.length; i++) {
      const n = g.notes[i]
      const y = HIT_Y - (n.t - now) * pps
      if (y < -30) break
      if (n.j) continue
      const x = LX + n.lane * LANE_W
      cx.fillStyle = LANE_C[n.lane]
      cx.shadowColor = LANE_C[n.lane]
      cx.shadowBlur = 10
      roundRect(cx, x + 6, y - 9, LANE_W - 12, 18, 6)
      cx.fill()
      cx.shadowBlur = 0
      cx.fillStyle = 'rgba(255,255,255,0.75)'
      roundRect(cx, x + 12, y - 5, LANE_W - 24, 4, 2)
      cx.fill()
    }
    // 키 패드
    for (let l = 0; l < 4; l++) {
      const x = LX + l * LANE_W
      const on = g.held[l] || pn - g.press[l] < 90
      cx.fillStyle = on ? LANE_C[l] : 'rgba(255,255,255,0.08)'
      roundRect(cx, x + 6, HIT_Y + 14, LANE_W - 12, 44, 10)
      cx.fill()
      cx.fillStyle = on ? '#0b0820' : 'rgba(255,255,255,0.6)'
      cx.font = '900 20px sans-serif'
      cx.textAlign = 'center'
      cx.fillText(KEY_L[l], x + LANE_W / 2, HIT_Y + 43)
    }
    // 타격 불꽃
    g.pops = g.pops.filter((p) => pn - p.at < 260)
    for (const p of g.pops) {
      const k = (pn - p.at) / 260
      cx.strokeStyle = hexA(p.c, 1 - k)
      cx.lineWidth = 4
      cx.beginPath()
      cx.arc(LX + p.lane * LANE_W + LANE_W / 2, HIT_Y, 14 + k * 30, 0, Math.PI * 2)
      cx.stroke()
    }
    // 판정 글자 · 콤보
    if (g.judge && pn - g.judge.at < 450) {
      const k = (pn - g.judge.at) / 450
      cx.globalAlpha = 1 - k * 0.8
      cx.fillStyle = g.judge.J.c
      cx.font = `900 ${34 - k * 6}px Impact, sans-serif`
      cx.textAlign = 'center'
      cx.fillText(g.judge.J.l, CW / 2, 300 - k * 10)
      cx.globalAlpha = 1
    }
    if (g.combo >= 3) {
      const k = Math.max(0, 1 - (pn - g.comboAt) / 140)
      cx.fillStyle = g.combo >= 100 ? '#ffd43b' : g.combo >= 50 ? '#ff922b' : '#ffffff'
      cx.font = `900 ${54 + k * 12}px Impact, sans-serif`
      cx.textAlign = 'center'
      cx.fillText(String(g.combo), CW / 2, 230)
      cx.font = '800 14px sans-serif'
      cx.fillStyle = 'rgba(255,255,255,0.7)'
      cx.fillText('COMBO', CW / 2, 252)
    }
    // 진행 · 점수
    const prog = Math.min(1, Math.max(0, (now - g.t0) / (g.end - g.t0)))
    cx.fillStyle = 'rgba(255,255,255,0.12)'
    cx.fillRect(0, 0, CW, 5)
    cx.fillStyle = S.color
    cx.fillRect(0, 0, CW * prog, 5)
    const judged = g.cnt.perfect + g.cnt.great + g.cnt.good + g.cnt.miss
    const liveScore = Math.round(DIFFS[diff].mul * (900000 * (g.wsum / g.notes.length) + 100000 * (g.maxCombo / g.notes.length)))
    cx.textAlign = 'right'
    cx.fillStyle = '#fff'
    cx.font = '900 22px "Courier New", monospace'
    cx.fillText(String(liveScore).padStart(7, '0'), CW - 12, 32)
    cx.textAlign = 'left'
    cx.font = '700 12px sans-serif'
    cx.fillStyle = 'rgba(255,255,255,0.6)'
    cx.fillText(`${S.t} · ${DIFFS[diff].l} · ${speed}x`, 12, 28)
    if (judged === 0 && now < g.t0 + INTRO_BARS * 16 * g.sd) {
      cx.textAlign = 'center'
      cx.fillStyle = '#fff'
      cx.font = '900 40px Impact, sans-serif'
      const left = Math.ceil((g.t0 + INTRO_BARS * 16 * g.sd - now) / beat)
      cx.fillText(left > 0 ? String(left) : 'GO!', CW / 2, 200)
    }
  }

  /* ───────── 키보드 · 터치 ───────── */
  useEffect(() => {
    const laneOfKey = (code) => LANE_KEYS.findIndex((ks) => ks.includes(code))
    const down = (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return
      const g = G.current
      if (e.code === 'Escape' && g) {
        e.preventDefault()
        e.stopPropagation()
        return quit()
      }
      const l = laneOfKey(e.code)
      if (l < 0) {
        if (!g && (e.code === 'Space' || e.code === 'Enter') && phaseRef.current !== 'play') {
          e.preventDefault()
          e.stopPropagation()
          startRef.current()
        }
        return
      }
      e.preventDefault()
      e.stopPropagation()
      if (!g || e.repeat) return
      g.held[l] = true
      pressRef.current(l, e.timeStamp / 1000 + g.off)
    }
    const up = (e) => {
      const g = G.current
      const l = laneOfKey(e.code)
      if (g && l >= 0) g.held[l] = false
    }
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    return () => (window.removeEventListener('keydown', down, true), window.removeEventListener('keyup', up, true))
  }, [])
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const startRef = useRef(start)
  startRef.current = start
  const touch = (e) => {
    const g = G.current
    if (!g) return
    e.preventDefault()
    const r = cv.current.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * CW
    const l = Math.floor((x - LX) / LANE_W)
    if (l >= 0 && l < 4) pressRef.current(l, e.timeStamp / 1000 + g.off)
  }

  const myBestOf = (id) => (best[`rhythm_${id}`] || []).find((e) => me && e.who === me.name)
  /* ───────── 화면 ───────── */
  if (phase === 'play')
    return (
      <div className="rg-play">
        <canvas ref={cv} width={CW} height={CH} className="rg-cv" onPointerDown={touch} />
        <div className="rg-side">
          <div className="t">{S.t}</div>
          <div className="dim">
            {DIFFS[diff].l} · {speed}x · {S.bpm} BPM
          </div>
          <div className="keys">
            <b>D</b>
            <b>F</b>
            <b>J</b>
            <b>K</b>
            <span>또는 ← ↓ ↑ →</span>
          </div>
          <button className="ghost" onClick={() => quit()}>
            그만하기 (Esc)
          </button>
        </div>
      </div>
    )
  if (phase === 'result' && res)
    return (
      <div className="rg-result">
        <div className={'rk r-' + res.grade.replace('+', 'p')}>{res.grade}</div>
        <div className="sc">{res.score.toLocaleString('ko-KR')}점</div>
        <div className="sub">
          {S.t} · {DIFFS[diff].l} · {speed}x {res.full && <b className="fc">FULL COMBO!</b>}
        </div>
        <div className="cnts">
          {JUDGE.map((j) => (
            <span key={j.k} style={{ color: j.c }}>
              {j.l} <b>{res.cnt[j.k]}</b>
            </span>
          ))}
          <span style={{ color: '#ff8787' }}>
            MISS <b>{res.cnt.miss}</b>
          </span>
        </div>
        <div className="dim">
          정확도 {(res.acc * 100).toFixed(1)}% · 최대 콤보 {res.maxCombo} / {res.N}
        </div>
        <div className="msg">{res.isBest === undefined ? '기록 저장 중…' : res.isBest ? (res.first ? '🎉 이 곡 새로운 1위! 채팅방에 자랑했어요' : res.rank <= 3 ? `🎉 개인 신기록 · ${res.rank}위! 채팅방에 공유했어요` : '🎉 개인 신기록!') : `이 곡 내 최고 ${myBestOf(S.id) ? fmtScore('rhythm_' + S.id, myBestOf(S.id).score) : '-'}`}</div>
        {res.isBest && <Confetti k={res.score} />}
        <div className="sheet-foot">
          <button className="ghost" onClick={() => setPhase('select')}>
            곡 선택
          </button>
          <button className="go" onClick={start}>
            🔁 다시 하기 (Space)
          </button>
        </div>
      </div>
    )
  return (
    <div className="rg-select">
      <div className="rg-songs">
        {SONGS.map((s, i) => {
          const top = (best[`rhythm_${s.id}`] || [])[0]
          const mine = myBestOf(s.id)
          return (
            <button key={s.id} className={'rg-song' + (i === song ? ' on' : '')} style={{ '--c': s.color }} onClick={() => setSong(i)}>
              <b>{s.t}</b>
              <span className="dim">
                {s.mood} · {s.bpm} BPM
              </span>
              <span className="rec">
                {top ? `${MEDALS[0]} ${top.by.split(' ')[0]} ${top.score.toLocaleString('ko-KR')}` : '🥇 아직 기록 없음'}
                {mine ? ` · 내 최고 ${mine.score.toLocaleString('ko-KR')}` : ''}
              </span>
            </button>
          )
        })}
      </div>
      <div className="rg-opts">
        <div>
          <span className="lbl">난이도</span>
          {Object.entries(DIFFS).map(([k, d]) => (
            <button key={k} className={diff === k ? 'on' : ''} style={{ '--c': d.c }} onClick={() => setDiff(k)}>
              {d.l} <em>{counts[k]}노트</em>
            </button>
          ))}
        </div>
        <div>
          <span className="lbl">배속</span>
          {[1, 2, 3].map((v) => (
            <button key={v} className={speed === v ? 'on' : ''} onClick={() => setSpeed(v)}>
              {v}x
            </button>
          ))}
        </div>
      </div>
      <p className="dim rg-help">
        🎹 <b>D F J K</b> (또는 ← ↓ ↑ →) · 노트가 노란 선에 닿을 때 누르기 · PERFECT ±45ms · 점수는 Crazy가 가장 높게 쳐줘요 (Easy ×0.6 · Normal ×0.8) · 소리를 켜고 하세요 🔊
      </p>
      <div className="sheet-foot">
        <button className="go" onClick={start}>
          ▶ 시작 (Space)
        </button>
      </div>
    </div>
  )
}

function roundRect(cx, x, y, w, h, r) {
  cx.beginPath()
  cx.moveTo(x + r, y)
  cx.arcTo(x + w, y, x + w, y + h, r)
  cx.arcTo(x + w, y + h, x, y + h, r)
  cx.arcTo(x, y + h, x, y, r)
  cx.arcTo(x, y, x + w, y, r)
  cx.closePath()
}
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`
}
