// 🎣 옥상 낚시터 — 여유로운 대물 경쟁
//   ① Space/클릭을 누르고 있다가 떼면 찌 던지기 (오래 누를수록 멀리 → 큰 녀석 확률 ↑)
//   ② 찌가 톡톡(가짜 입질)… 진짜 ❗ 입질이 뜨면 바로 Space/클릭으로 챔질 (너무 빨라도 · 늦어도 도망)
//   ③ 릴 감기: 누르고 있으면 감기 · 장력이 빨간 칸에 닿으면 줄이 끊어져요 → 물고기가 날뛸 땐 잠깐 놓기
//   크기(cm) 대물 랭킹 · 📖 도감 · ✨ 황금 잉어 · 👢 장화 · 🍾 비밀 쪽지 병(동료가 남긴 쪽지 읽고 → 다음 사람에게 남기기)
import { useEffect, useRef, useState } from 'react'
import { useStore, live } from '../../store'
import { sendGlobal } from '../../chat'
import { getSessionKey } from '../../net'
import { submitScore, fmtScore, asfx, tone, noise } from './arcade'
import { FISH, rollCatch, addToDex, watchDex, watchBottles, pickBottle, writeBottle, fishLive } from './fishing'
import { BoardTop3, Confetti } from './ArcadeUI'

const CW = 640
const CH = 300
const WATER_Y = 120
const TIP = { x: 150, y: 46 }
const MSG = {
  idle: '꾹 눌렀다 떼서 찌를 던져요 (Space / 클릭)',
  charge: '놓으면 던져요! 멀리 던질수록 큰 녀석이…',
  cast: '휘익~',
  wait: '찌를 지켜보세요… (가짜 입질에 속지 말기!)',
  nibble: '톡… 톡… (아직 아니에요!)',
  bite: '❗ 지금! Space / 클릭',
  reel: '누르고 있으면 릴 감기 · 장력이 빨개지면 잠깐 놓기!',
}

export default function FishingGame() {
  const [phase, setPhase] = useState('idle')
  const [res, setRes] = useState(null)
  const [tab, setTab] = useState('play') // play | dex
  const [note, setNote] = useState('')
  const [sent, setSent] = useState(false)
  const dex = useStore((s) => s.fishDex || {})
  const cv = useRef(null)
  const G = useRef({ phase: 'idle', power: 0, chargeT0: 0, holding: false, t0: 0, biteAt: 0, nibbles: [], p: 15, tension: 0, surgeUntil: 0, nextSurge: 0, catch: null, raf: 0, last: 0, splash: [], clickT: 0 })
  const [, tick] = useState(0)

  useEffect(() => {
    watchDex()
    watchBottles()
    // 연못을 바라보는 포즈
    live.arcade = { kind: 'fish', rot: Math.PI / 2, until: Infinity, lean: 0 }
    const g = G.current
    const loop = (t) => {
      frame(t)
      g.raf = requestAnimationFrame(loop)
    }
    g.raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(g.raf)
      live.arcade = null
      Object.assign(fishLive, { phase: 'idle', tension: 0 })
    }
  }, [])

  const go = (ph) => {
    G.current.phase = ph
    fishLive.phase = ph
    fishLive.at = performance.now()
    setPhase(ph)
  }

  /* ───────── 입력 ───────── */
  const down = () => {
    const g = G.current
    const now = performance.now()
    g.holding = true
    if (g.phase === 'idle') {
      g.chargeT0 = now
      return go('charge')
    }
    if (g.phase === 'wait' || g.phase === 'nibble') return endRound('early')
    if (g.phase === 'bite') {
      const f = g.catch.f
      tone(880, 0.12, 'square', 0.08)
      if (f.kind) {
        // 장화 · 깡통 · 병은 금방 올라와요
        go('reel')
        g.p = 60
        g.tension = 0
        return
      }
      g.p = 15
      g.tension = 10
      g.nextSurge = now + 600
      return go('reel')
    }
  }
  const up = () => {
    const g = G.current
    g.holding = false
    if (g.phase === 'charge') {
      g.power = chargePower(performance.now() - g.chargeT0)
      fishLive.power = g.power
      noise(0.35, 1200, 0.25, 0, 'bandpass')
      g.t0 = performance.now()
      go('cast')
    }
  }
  const chargePower = (ms) => {
    const k = (ms / 1100) % 2
    return Math.round((k < 1 ? k : 2 - k) * 100) / 100 // 0→1→0 왕복
  }

  /* ───────── 매 프레임 ───────── */
  const frame = (t) => {
    const g = G.current
    const dt = Math.min(0.05, (t - (g.last || t)) / 1000)
    g.last = t
    const now = performance.now()
    if (g.phase === 'cast' && now - g.t0 > 700) {
      tone(300, 0.15, 'sine', 0.15, 0, -150) // 퐁당
      g.splash.push({ at: now })
      g.catch = rollCatch(g.power)
      const wait = 2200 + Math.random() * 5200
      g.biteAt = now + wait
      g.nibbles = Array.from({ length: Math.floor(Math.random() * 3) }, () => now + 600 + Math.random() * (wait - 900))
      go('wait')
    }
    if (g.phase === 'wait' || g.phase === 'nibble') {
      const nib = g.nibbles.some((x) => now > x && now < x + 280)
      if (nib && g.phase === 'wait') (go('nibble'), tone(500, 0.05, 'sine', 0.05))
      if (!nib && g.phase === 'nibble') go('wait')
      if (now >= g.biteAt) {
        tone(660, 0.1, 'square', 0.09)
        tone(990, 0.12, 'square', 0.09, 0.1)
        g.splash.push({ at: now })
        go('bite')
      }
    }
    if (g.phase === 'bite' && now - g.biteAt > g.catch.f.win) endRound('late')
    if (g.phase === 'reel') {
      const f = g.catch.f
      const sizeK = f.kind ? 0.5 : 0.7 + ((g.catch.size - f.min) / Math.max(1, f.max - f.min)) * 0.6
      if (now > g.nextSurge) {
        g.surgeUntil = now + 380 + Math.random() * 520
        g.nextSurge = g.surgeUntil + 500 + Math.random() * 1200
      }
      const surge = now < g.surgeUntil
      const pull = f.pull * sizeK
      if (g.holding) {
        g.tension += pull * (surge ? 1.3 : 0.42) * dt
        g.p += (34 - f.pull * 0.2) * dt
        if (now - g.clickT > 90) (tone(1400, 0.02, 'square', 0.025), (g.clickT = now))
      } else {
        g.tension -= 60 * dt
        g.p -= pull * 0.08 * dt
      }
      g.tension = Math.max(0, g.tension)
      fishLive.tension = Math.min(1, g.tension / 100)
      if (live.arcade) live.arcade.lean = g.holding ? -0.12 : 0
      if (g.tension >= 100) return endRound('snap')
      if (g.p <= 0) return endRound('escape')
      if (g.p >= 100) return endRound('caught')
    }
    g.splash = g.splash.filter((s) => now - s.at < 900)
    draw(g, now)
    if (g.phase === 'reel' || g.phase === 'charge') tick((n) => (n + 1) % 1e6)
  }

  /* ───────── 결과 ───────── */
  const endRound = async (kind) => {
    const g = G.current
    g.holding = false
    if (live.arcade) live.arcade.lean = 0
    fishLive.tension = 0
    if (kind !== 'caught') {
      if (kind === 'snap') noise(0.3, 3000, 0.4, 0, 'highpass')
      else asfx.miss()
      setRes({ kind, f: g.catch && g.catch.f })
      return go('result')
    }
    const { f, size } = g.catch
    g.splash.push({ at: performance.now() })
    setRes({ kind, f, size, saving: !f.kind })
    setNote('')
    setSent(false)
    go(f.kind === 'bottle' ? 'bottle' : 'result')
    noise(0.4, 900, 0.3)
    try {
      await addToDex(f, size)
    } catch (e) {
      console.warn('[fish] 도감 저장 실패', e)
    }
    if (f.kind === 'bottle') return setRes({ kind, f, size, bottle: pickBottle() })
    if (f.kind) return
    let r = { isBest: false }
    try {
      r = await submitScore('fish', size, `${f.n} ${size.toFixed(1)}cm`, { silent: !!f.gold })
    } catch (e) {
      console.warn('[fish] 기록 저장 실패', e)
    }
    if (f.gold) {
      const me = useStore.getState().me
      sendGlobal(`[🎣 ✨ 황금 잉어 출현!] ${me.name} ${me.title || ''} ${size.toFixed(1)}cm 낚음!${r.isBest && r.rank <= 3 ? ` 대물 ${r.rank}위 🏆` : ''}`, getSessionKey()).catch(() => {})
    }
    if (r.isBest || f.gold) asfx.fanfare()
    else asfx.gold()
    setRes({ kind, f, size, ...r })
  }

  /* ───────── 그리기 ───────── */
  const draw = (g, now) => {
    const cx = cv.current && cv.current.getContext('2d')
    if (!cx) return
    const t = now / 1000
    const sky = cx.createLinearGradient(0, 0, 0, WATER_Y)
    sky.addColorStop(0, '#9bd4f5')
    sky.addColorStop(1, '#e3f4fc')
    cx.fillStyle = sky
    cx.fillRect(0, 0, CW, WATER_Y)
    // 먼 빌딩
    cx.fillStyle = 'rgba(120,140,160,0.35)'
    ;[[330, 60, 40], [380, 40, 30], [420, 75, 50], [500, 30, 36], [560, 55, 44]].forEach(([x, h, w]) => cx.fillRect(x, WATER_Y - h, w, h))
    const wat = cx.createLinearGradient(0, WATER_Y, 0, CH)
    wat.addColorStop(0, '#3aa0c8')
    wat.addColorStop(1, '#14506b')
    cx.fillStyle = wat
    cx.fillRect(0, WATER_Y, CW, CH - WATER_Y)
    cx.strokeStyle = 'rgba(255,255,255,0.18)'
    cx.lineWidth = 2
    for (let i = 0; i < 9; i++) {
      const y = WATER_Y + 14 + i * 20
      cx.beginPath()
      for (let x = 0; x <= CW; x += 16) cx.lineTo(x, y + Math.sin(x / 40 + t * 1.4 + i) * 2.5)
      cx.stroke()
    }
    // 찌 위치
    const bx = 250 + (g.power || 0) * 330
    let by = WATER_Y + Math.sin(t * 2.2) * 2
    if (g.phase === 'cast') {
      const k = Math.min(1, (now - g.t0) / 700)
      const sx = TIP.x
      const sy = TIP.y
      const x = sx + (bx - sx) * k
      const y = sy + (WATER_Y - sy) * k - Math.sin(k * Math.PI) * 90
      drawLine(cx, x, y, false)
      drawBobber(cx, x, y)
    } else if (g.phase === 'wait' || g.phase === 'nibble' || g.phase === 'bite') {
      if (g.phase === 'nibble') by += Math.sin(t * 60) * 3
      if (g.phase === 'bite') by += 9 + Math.sin(t * 40) * 3
      // 다가오는 물고기 그림자
      const k = Math.max(0, 1 - (g.biteAt - now) / 3000)
      cx.fillStyle = 'rgba(8,40,60,0.45)'
      cx.beginPath()
      cx.ellipse(bx + 70 - k * 60, by + 34 - k * 18, 26, 9, 0, 0, Math.PI * 2)
      cx.fill()
      drawLine(cx, bx, by, false)
      drawBobber(cx, bx, by)
      if (g.phase === 'bite') {
        cx.font = '900 46px sans-serif'
        cx.textAlign = 'center'
        cx.fillStyle = '#f03e3e'
        cx.fillText('❗', bx, by - 28 + Math.sin(t * 20) * 3)
        const left = Math.max(0, 1 - (now - g.biteAt) / g.catch.f.win)
        cx.fillStyle = 'rgba(0,0,0,0.25)'
        cx.fillRect(bx - 30, by - 80, 60, 6)
        cx.fillStyle = '#ffd43b'
        cx.fillRect(bx - 30, by - 80, 60 * left, 6)
      }
    } else if (g.phase === 'reel') {
      const k = Math.max(0, Math.min(1, g.p / 100))
      const fx0 = bx + (TIP.x + 40 - bx) * k
      const thr = now < g.surgeUntil ? 9 : 3
      const fy = WATER_Y + 12 + Math.sin(t * 30) * thr
      drawLine(cx, fx0, fy, true)
      cx.fillStyle = 'rgba(8,40,60,0.6)'
      cx.beginPath()
      cx.ellipse(fx0 + 10, fy + 8, 28, 10, Math.sin(t * 18) * 0.3, 0, Math.PI * 2)
      cx.fill()
      // 물보라
      if (now < g.surgeUntil) for (let i = 0; i < 5; i++) (cx.fillStyle = 'rgba(255,255,255,0.7)'), cx.beginPath(), cx.arc(fx0 + Math.sin(t * 50 + i) * 22, fy - 6 - Math.abs(Math.sin(t * 25 + i * 2)) * 14, 3, 0, Math.PI * 2), cx.fill()
    }
    // 퐁당 물결
    for (const s of g.splash) {
      const k = (now - s.at) / 900
      cx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - k)})`
      cx.lineWidth = 2
      cx.beginPath()
      cx.ellipse(bx, WATER_Y + 4, 10 + k * 46, 3 + k * 10, 0, 0, Math.PI * 2)
      cx.stroke()
    }
    // 낚싯대
    cx.strokeStyle = '#f08c00'
    cx.lineWidth = 5
    cx.lineCap = 'round'
    cx.beginPath()
    const bend = g.phase === 'reel' ? 18 + (g.tension / 100) * 30 : g.phase === 'charge' ? -14 : 0
    cx.moveTo(30, CH - 20)
    cx.quadraticCurveTo(80, 120, TIP.x, TIP.y + bend)
    cx.stroke()
    cx.fillStyle = '#495057'
    cx.beginPath()
    cx.arc(48, CH - 60, 9, 0, Math.PI * 2)
    cx.fill()
  }
  const drawLine = (cx, x, y, taut) => {
    const g = G.current
    const bend = g.phase === 'reel' ? 18 + (g.tension / 100) * 30 : 0
    cx.strokeStyle = taut ? `rgba(255,${255 - Math.round(g.tension * 2)},${255 - Math.round(g.tension * 2)},0.9)` : 'rgba(255,255,255,0.8)'
    cx.lineWidth = 1.2
    cx.beginPath()
    cx.moveTo(TIP.x, TIP.y + bend)
    if (taut) cx.lineTo(x, y)
    else cx.quadraticCurveTo((TIP.x + x) / 2, Math.max(TIP.y, y) + 30, x, y)
    cx.stroke()
  }
  const drawBobber = (cx, x, y) => {
    cx.fillStyle = '#fff'
    cx.beginPath()
    cx.arc(x, y, 7, 0, Math.PI)
    cx.fill()
    cx.fillStyle = '#f03e3e'
    cx.beginPath()
    cx.arc(x, y, 7, Math.PI, Math.PI * 2)
    cx.fill()
    cx.fillRect(x - 1, y - 16, 2, 10)
  }

  /* ───────── 키보드 ───────── */
  const downRef = useRef(down)
  downRef.current = down
  const upRef = useRef(up)
  upRef.current = up
  const resetRef = useRef(null)
  useEffect(() => {
    const kd = (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return
      if (e.code !== 'Space' && e.code !== 'Enter') return
      e.preventDefault()
      e.stopPropagation()
      if (e.repeat) return
      const ph = G.current.phase
      if (ph === 'result') return resetRef.current()
      if (ph === 'bottle') return
      downRef.current()
    }
    const ku = (e) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return
      e.preventDefault()
      upRef.current()
    }
    window.addEventListener('keydown', kd, true)
    window.addEventListener('keyup', ku, true)
    return () => (window.removeEventListener('keydown', kd, true), window.removeEventListener('keyup', ku, true))
  }, [])
  const again = () => {
    setRes(null)
    G.current.catch = null
    go('idle')
  }
  resetRef.current = again

  const g = G.current
  const pw = phase === 'charge' ? chargePower(performance.now() - g.chargeT0) : g.power
  const caughtN = FISH.filter((f) => dex[f.id]).length
  return (
    <div className="fg">
      <div className="ag-tabs">
        <button className={tab === 'play' ? 'on' : ''} onClick={() => setTab('play')}>
          🎣 낚시하기
        </button>
        <button className={tab === 'dex' ? 'on' : ''} onClick={() => setTab('dex')}>
          📖 내 도감 {caughtN}/{FISH.length}
        </button>
      </div>
      <div style={{ display: tab === 'play' ? 'block' : 'none' }}>
        <div
          className={'fg-stage ph-' + phase}
          onPointerDown={(e) => {
            if (phase === 'result' || phase === 'bottle') return
            e.preventDefault()
            down()
          }}
          onPointerUp={up}
          onPointerLeave={() => G.current.holding && phase === 'reel' && up()}
        >
          <canvas ref={cv} width={CW} height={CH} className="fg-cv" />
          {phase === 'charge' && (
            <div className="fg-power">
              <i style={{ height: `${pw * 100}%` }} />
              <span>{Math.round(pw * 100)}%</span>
            </div>
          )}
          {phase === 'reel' && (
            <div className="fg-reel">
              <div className="row">
                <span>장력</span>
                <div className="bar tension">
                  <i style={{ width: `${Math.min(100, g.tension)}%`, background: g.tension > 80 ? '#f03e3e' : g.tension > 55 ? '#ff922b' : '#51cf66' }} />
                </div>
              </div>
              <div className="row">
                <span>감기</span>
                <div className="bar prog">
                  <i style={{ width: `${Math.max(0, Math.min(100, g.p))}%` }} />
                </div>
              </div>
            </div>
          )}
          {phase === 'result' && res && <ResultCard res={res} onAgain={again} />}
          {phase === 'bottle' && res && res.bottle && (
            <div className="fg-card bottle" onPointerDown={(e) => e.stopPropagation()}>
              <div className="big">🍾</div>
              <b>비밀 쪽지 병을 건졌어요!</b>
              <div className="paper">
                “{res.bottle.text}”<em>— {res.bottle.by}</em>
              </div>
              {!sent ? (
                <div className="write">
                  <input value={note} maxLength={40} onChange={(e) => setNote(e.target.value)} placeholder="다음에 병을 건질 동료에게 한마디 (40자)" />
                  <button
                    className="go small"
                    disabled={!note.trim()}
                    onClick={async () => {
                      try {
                        await writeBottle(note)
                        setSent(true)
                      } catch (e) {
                        console.warn(e)
                      }
                    }}
                  >
                    병에 넣어 띄우기
                  </button>
                </div>
              ) : (
                <div className="dim">🌊 쪽지를 넣은 병이 연못으로 둥둥 떠내려갔어요</div>
              )}
              <button className="ghost" onClick={again}>
                다시 낚시하기
              </button>
            </div>
          )}
        </div>
        <div className="fg-msg">{MSG[phase] || ''}</div>
        <div className="ag-foot">
          <BoardTop3 board="fish" />
          <div className="fg-legend">
            <b>이 연못에 사는 것들</b>
            <span>🐟 송사리 · 붕어 · 🐠 쏘가리 · 🎏 잉어 · 🐡 메기 · 🦐 새우</span>
            <span>✨ 황금 잉어(전설) · 👢 장화 · 🥫 깡통 · 🍾 비밀 쪽지 병</span>
          </div>
        </div>
      </div>
      {tab === 'dex' && (
        <div className="fg-dex">
          {FISH.map((f) => {
            const d = dex[f.id]
            return (
              <div key={f.id} className={'cell' + (d ? ' got' : '') + (f.gold ? ' gold' : '')}>
                <div className="e">{d ? f.e : '❔'}</div>
                <b>{d ? f.n : '???'}</b>
                <span>{d ? (f.kind ? `${d.n}번 건짐` : `${d.n}마리 · 최대 ${d.best.toFixed(1)}cm`) : f.kind ? '아직 못 건졌어요' : `${'★'.repeat(f.star)}`}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function ResultCard({ res, onAgain }) {
  const { kind, f } = res
  const fail = {
    early: ['💨', '앗, 너무 일찍 챔질했어요!', '❗가 뜬 다음에 눌러야 해요'],
    late: ['🫥', '놓쳤어요…', `미끼만 먹고 도망갔어요 (${f ? f.n : '물고기'}였던 것 같아요)`],
    snap: ['💥', '줄이 끊어졌어요!', `${f ? f.n : '대물'}의 힘이 너무 셌어요 — 장력이 빨개지면 잠깐 놓기`],
    escape: ['🌊', '도망갔어요…', '너무 오래 놓고 있으면 멀어져요'],
  }[kind]
  return (
    <div className={'fg-card' + (f && f.gold && kind === 'caught' ? ' gold' : '')} onPointerDown={(e) => e.stopPropagation()}>
      {kind === 'caught' ? (
        <>
          <div className="big">{f.e}</div>
          <b>
            {f.n}
            {!f.kind && <span className="stars">{'★'.repeat(f.star)}</span>}
          </b>
          {!f.kind ? <div className="size">{res.size.toFixed(1)}cm</div> : <div className="dim">…물고기는 아니지만 연못이 깨끗해졌어요 ♻️</div>}
          {!f.kind && <div className="msg">{res.isBest === undefined ? '기록 저장 중…' : res.isBest ? (res.first ? '🏆 대물 새로운 1위! 채팅방에 자랑했어요' : res.rank <= 3 ? `🏆 개인 최대어 · ${res.rank}위!` : '🎉 개인 최대어 경신!') : f.gold ? '✨ 전설의 황금 잉어! 채팅방에 소문났어요' : '도감에 기록했어요 📖'}</div>}
          {(res.isBest || f.gold) && <Confetti k={res.size} />}
        </>
      ) : (
        <>
          <div className="big">{fail[0]}</div>
          <b>{fail[1]}</b>
          <div className="dim">{fail[2]}</div>
        </>
      )}
      <button className="go small" onClick={onAgain}>
        🎣 다시 던지기 (Space)
      </button>
    </div>
  )
}
