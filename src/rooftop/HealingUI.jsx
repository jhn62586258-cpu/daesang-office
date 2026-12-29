// 🌨️ v32 겨울 힐링 공간 화면 — 🐾 펫 버튼 · 🍡 마시멜로 게이지 · 🌠 별똥별 밤하늘
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore, live } from '../store'
import { petLive, PET_NAMES, mallowK, MALLOW_CYCLE, crackle, makeWish, chime, sparkleSfx } from './healing'
import { petStats, levelOf, LEVELS, feedPet, walkPet, patPet } from './pets'
import { getSessionKey } from '../net'

/* ───────── 🐾 v54 다마고치 상태창: 가까이 가거나 펫을 클릭하면 ───────── */
export function PetHUD() {
  const roofAct = useStore((s) => s.roofAct)
  const msg = useStore((s) => s.petMsg)
  const panel = useStore((s) => s.petPanel)
  const [near, setNear] = useState(null)
  useEffect(() => {
    const iv = setInterval(() => {
      const p = live.player
      let best = null
      let bd = 1.6
      for (const k of ['dog', 'cat']) {
        const d = Math.hypot(p.x - petLive[k].x, p.z - petLive[k].z)
        if (d < bd) (bd = d), (best = k)
      }
      setNear(best)
      // 클릭으로 연 상태창은 펫 구역에서 멀어지면 닫힘
      const pp = useStore.getState().petPanel
      if (pp && Math.hypot(p.x - petLive[pp].x, p.z - petLive[pp].z) > 5.5 && !walkingMine(pp)) useStore.getState().set({ petPanel: null })
    }, 250)
    return () => clearInterval(iv)
  }, [])
  const pet = panel || near
  const show = pet && !roofAct
  if (!show && !msg) return null
  return (
    <div className="pet-hud">
      {msg && <div className="pet-msg">{msg}</div>}
      {show && <PetCare pet={pet} />}
    </div>
  )
}
function walkingMine(pet) {
  const w = useStore.getState().petsDb?.[pet]?.walk
  return !!(w && w.until > Date.now() && w.sk === getSessionKey())
}
function Gauge({ e, l, v, c }) {
  return (
    <div className="pc-g">
      <span className="pc-gl">
        {e} {l}
      </span>
      <div className="pc-bar">
        <i style={{ width: `${Math.round(v)}%`, background: v < 25 ? '#fa5252' : c }} />
      </div>
      <b>{Math.round(v)}</b>
    </div>
  )
}
function PetCare({ pet }) {
  const db = useStore((s) => s.petsDb)
  const [, tick] = useState(0)
  useEffect(() => {
    const iv = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(iv)
  }, [])
  const s = petStats(db, pet)
  const lv = levelOf(s.xp)
  const next = LEVELS.find((x) => x.lv === lv.lv + 1)
  const prog = next ? (s.xp - lv.need) / (next.need - lv.need) : 1
  const logs = Object.values(db?.log || {})
    .filter((e) => e && e.t)
    .sort((a, b) => b.at - a.at)
    .slice(0, 3)
  const walking = s.walk
  const mine = walking && walking.sk === getSessionKey()
  const left = walking ? Math.max(0, Math.ceil((walking.until - Date.now()) / 1000)) : 0
  const other = pet === 'dog' ? 'cat' : 'dog'
  return (
    <div className="pet-care">
      <div className="pc-head">
        <div className="pc-name">
          {pet === 'dog' ? '🐶' : '🐱'} {PET_NAMES[pet]}
          <span className={'pc-lv lv' + lv.lv}>
            {lv.lv === 3 ? '👑 ' : ''}Lv.{lv.lv} {lv.name}
          </span>
        </div>
        <button className="pc-sw" onClick={() => useStore.getState().set({ petPanel: other })} title="다른 펫 보기">
          {other === 'dog' ? '🐶' : '🐱'} {PET_NAMES[other]} ›
        </button>
        <button className="pc-x" onClick={() => useStore.getState().set({ petPanel: null })} aria-label="닫기">
          ✕
        </button>
      </div>
      <div className="pc-xp" title={next ? `다음 레벨까지 ${next.need - s.xp} 경험치` : '최고 레벨!'}>
        <i style={{ width: `${Math.round(prog * 100)}%` }} />
        <span>{next ? `성장 ${s.xp} / ${next.need}` : `성장 ${s.xp} · 최고 레벨 달성!`}</span>
      </div>
      <Gauge e="🍖" l="포만감" v={s.full} c="#ffa94d" />
      <Gauge e="🫧" l="청결도" v={s.clean} c="#4dabf7" />
      <Gauge e="💗" l="기분" v={s.mood} c="#f783ac" />
      {s.poops > 0 && <div className="pc-poop">💩 응가 {s.poops}개가 있어요 — 바닥의 응가를 클릭해서 치워 주세요!</div>}
      <div className="pc-btns">
        <button onClick={() => feedPet(pet)}>{pet === 'dog' ? '🍖 밥/간식' : '🐟 밥/츄르'}</button>
        <button className={mine ? 'on' : ''} disabled={walking && !mine} onClick={() => walkPet(pet)} title={walking && !mine ? `${walking.by}님과 산책 중` : ''}>
          {mine ? `🦮 산책 중 ${left}초 · 그만` : walking ? `🦮 ${walking.by.split(' ')[0]}님과 산책 중` : '🦮 옥상 산책'}
        </button>
        <button onClick={() => patPet(pet)}>👋 쓰다듬기</button>
      </div>
      <div className="pc-log">
        <div className="pc-log-t">📒 최근 돌봄 일지</div>
        {logs.length ? logs.map((e, i) => <div key={i}>{e.t}</div>) : <div className="pc-empty">아직 기록이 없어요 — 첫 돌봄을 해 주세요!</div>}
      </div>
    </div>
  )
}

/* ───────── 🍡 마시멜로 굽기 게이지 (캠프파이어) ───────── */
export function MallowGauge() {
  const [t, setT] = useState(performance.now() / 1000)
  const eaten = useRef(0)
  const [count, setCount] = useState(0)
  useEffect(() => {
    const iv = setInterval(() => {
      const now = performance.now() / 1000
      setT(now)
      if (Math.random() < 0.35) crackle()
      const cyc = Math.floor(now / MALLOW_CYCLE)
      if (eaten.current && cyc !== eaten.current) setCount((c) => c + 1)
      eaten.current = cyc
    }, 250)
    return () => clearInterval(iv)
  }, [])
  const k = mallowK(t)
  const label = k < 0.25 ? '말랑말랑 하얀 마시멜로' : k < 0.6 ? '살살 돌리며 굽는 중…' : k < 0.9 ? '노릇노릇 갈색빛!' : '✨ 완벽하게 구웠다! 냠~'
  return (
    <div className="fb-gauge mallow">
      <i style={{ width: `${Math.round(k * 100)}%` }} />
      <span>
        🍡 {label} {count > 0 && `· 먹은 마시멜로 ${count}개`}
      </span>
    </div>
  )
}

/* ───────── 🌠 별똥별 보기 & 소원 빌기 (밤하늘 시점) ───────── */
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)
const STAR_COLORS = ['#fff3bf', '#ffe066', '#d0ebff', '#ffd6e7', '#e5dbff', '#c3fae8']
export function StarSky() {
  const stars = useStore((s) => s.roofStars) || []
  const cvs = useRef()
  const st = useRef({ shoot: [], next: 1.2, bg: null, hover: null, born: new Map(), caught: null, mx: -1, my: -1 })
  const [caught, setCaught] = useState(null) // { x, y } 0~1
  const [text, setText] = useState('')
  const [hover, setHover] = useState(null)
  const [sent, setSent] = useState(0)
  const starsRef = useRef(stars)
  starsRef.current = stars
  const seen = useRef(null)
  // 새로 생긴 소원 별은 반짝 등장
  useEffect(() => {
    const now = performance.now()
    if (seen.current) stars.forEach((s) => !seen.current.has(s.id) && st.current.born.set(s.id, now))
    seen.current = new Set(stars.map((s) => s.id))
  }, [stars])
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && !st.current.caught && window.dispatchEvent(new CustomEvent('stand-request'))
    window.addEventListener('keydown', esc)
    document.body.classList.add('star-mode')
    return () => (window.removeEventListener('keydown', esc), document.body.classList.remove('star-mode'))
  }, [])
  useEffect(() => {
    const c = cvs.current
    const g = c.getContext('2d')
    let raf = 0
    let last = performance.now()
    const S = st.current
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      c.width = innerWidth * dpr
      c.height = innerHeight * dpr
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      // 배경 (하늘 · 은하수 · 작은 별 · 도시 실루엣) 한 번만 그려 둠
      const W = innerWidth
      const H = innerHeight
      const b = document.createElement('canvas')
      b.width = W
      b.height = H
      const q = b.getContext('2d')
      const sky = q.createLinearGradient(0, 0, 0, H)
      sky.addColorStop(0, '#040719')
      sky.addColorStop(0.55, '#121a45')
      sky.addColorStop(0.85, '#2c2558')
      sky.addColorStop(1, '#4a2f5e')
      q.fillStyle = sky
      q.fillRect(0, 0, W, H)
      // 은하수
      q.save()
      q.translate(W * 0.5, H * 0.45)
      q.rotate(-0.42)
      for (let i = 0; i < 260; i++) {
        const x = (Math.random() - 0.5) * W * 1.5
        const y = (Math.random() - 0.5) * 120 * (1 + Math.random())
        const r = 30 + Math.random() * 90
        const gr = q.createRadialGradient(x, y, 0, x, y, r)
        const col = Math.random() < 0.5 ? '170,150,255' : '140,200,255'
        gr.addColorStop(0, `rgba(${col},0.05)`)
        gr.addColorStop(1, `rgba(${col},0)`)
        q.fillStyle = gr
        q.fillRect(x - r, y - r, r * 2, r * 2)
      }
      for (let i = 0; i < 700; i++) {
        q.fillStyle = `rgba(255,255,255,${Math.random() * 0.5})`
        q.fillRect((Math.random() - 0.5) * W * 1.5, (Math.random() - 0.5) * 140, 1, 1)
      }
      q.restore()
      for (let i = 0; i < 420; i++) {
        q.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.6})`
        const r = Math.random() < 0.08 ? 1.4 : 0.8
        q.beginPath()
        q.arc(Math.random() * W, Math.random() * H * 0.82, r, 0, Math.PI * 2)
        q.fill()
      }
      // 도시 실루엣 + 창문 불빛
      const base = H * 0.86
      q.fillStyle = '#0a0d24'
      let x = 0
      while (x < W) {
        const w = 30 + Math.random() * 70
        const h = 20 + Math.random() * 90
        q.fillRect(x, base - h, w, H)
        q.fillStyle = 'rgba(255,214,120,.55)'
        for (let wy = base - h + 8; wy < base - 4; wy += 11) for (let wx = x + 5; wx < x + w - 6; wx += 10) if (Math.random() < 0.18) q.fillRect(wx, wy, 4, 5)
        q.fillStyle = '#0a0d24'
        x += w + 2
      }
      // 옥상 난간 실루엣
      q.fillStyle = '#05060f'
      q.fillRect(0, H * 0.9, W, H * 0.1)
      q.fillRect(0, H * 0.84, W, 4)
      for (let px = 10; px < W; px += 46) q.fillRect(px, H * 0.84, 4, H * 0.06)
      // 배경은 CSS 이미지로 (오프스크린 캔버스가 GPU 리셋으로 비는 경우 방지)
      c.style.background = `#0b1030 url(${b.toDataURL('image/jpeg', 0.92)}) center / 100% 100% no-repeat`
      S.twinkle = Array.from({ length: 70 }, () => [Math.random() * W, Math.random() * H * 0.8, Math.random() * 6, 0.8 + Math.random() * 1.4])
    }
    resize()
    window.addEventListener('resize', resize)
    const drawSpark = (x, y, r, col, a) => {
      g.save()
      g.globalAlpha = a
      const gr = g.createRadialGradient(x, y, 0, x, y, r * 3.2)
      gr.addColorStop(0, col)
      gr.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = gr
      g.beginPath()
      g.arc(x, y, r * 3.2, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#fff'
      g.beginPath()
      for (let i = 0; i < 8; i++) {
        const rr = i % 2 ? r * 0.32 : r * 1.25
        const an = (i / 8) * Math.PI * 2 - Math.PI / 2
        g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr)
      }
      g.closePath()
      g.fill()
      g.restore()
    }
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const W = innerWidth
      const H = innerHeight
      const t = now / 1000
      g.clearRect(0, 0, W, H)
      S.twinkle.forEach(([x, y, ph, sp]) => {
        const a = 0.35 + 0.65 * Math.abs(Math.sin(t * sp + ph))
        g.fillStyle = `rgba(255,255,255,${a})`
        g.fillRect(x - 1, y - 1, 2, 2)
      })
      // ✨ 소원 별
      let hov = null
      starsRef.current.forEach((s) => {
        const x = s.x * W
        const y = (0.06 + s.y * 0.66) * H
        const h = hash(s.id)
        const born = S.born.get(s.id)
        const bk = born ? Math.min(1, (now - born) / 1400) : 1
        const tw = 0.7 + 0.3 * Math.sin(t * (1.2 + (h & 7) * 0.2) + h)
        const r = 4.6 * (born ? 1 + (1 - bk) * 3 : 1)
        if (born && bk < 1) {
          g.strokeStyle = `rgba(255,236,150,${1 - bk})`
          g.lineWidth = 2
          g.beginPath()
          g.arc(x, y, 10 + bk * 60, 0, Math.PI * 2)
          g.stroke()
        }
        const isH = Math.hypot(S.mx - x, S.my - y) < 14
        if (isH) hov = { s, x, y }
        drawSpark(x, y, isH ? r * 1.5 : r, STAR_COLORS[Math.abs(h) % STAR_COLORS.length], tw)
      })
      if ((hov && hov.s.id) !== (S.hover && S.hover.s.id)) {
        S.hover = hov
        setHover(hov)
      }
      // 🌠 별똥별
      if (!S.caught) {
        S.next -= dt
        if (S.next <= 0) {
          S.next = 1.6 + Math.random() * 2.6
          const sx = W * (0.25 + Math.random() * 0.75)
          const sy = H * (0.02 + Math.random() * 0.3)
          const ang = Math.PI * (0.72 + Math.random() * 0.12)
          const sp = Math.max(W, H) * (0.45 + Math.random() * 0.25)
          S.shoot.push({ x: sx, y: sy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 1.5 + Math.random() * 0.6, t: 0 })
        }
      }
      S.shoot = S.shoot.filter((m) => {
        const slow = S.caught ? 0.06 : 1
        m.t += dt * slow
        m.x += m.vx * dt * slow
        m.y += m.vy * dt * slow
        if (m.t > m.life || m.y > H * 0.85) return false
        const a = Math.sin((m.t / m.life) * Math.PI)
        const tl = 0.16
        const gr = g.createLinearGradient(m.x, m.y, m.x - m.vx * tl, m.y - m.vy * tl)
        gr.addColorStop(0, `rgba(255,255,255,${a})`)
        gr.addColorStop(0.3, `rgba(190,220,255,${a * 0.6})`)
        gr.addColorStop(1, 'rgba(120,160,255,0)')
        g.strokeStyle = gr
        g.lineWidth = 2.6
        g.lineCap = 'round'
        g.beginPath()
        g.moveTo(m.x, m.y)
        g.lineTo(m.x - m.vx * tl, m.y - m.vy * tl)
        g.stroke()
        drawSpark(m.x, m.y, 3.6, '#e7f5ff', a)
        return true
      })
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => (cancelAnimationFrame(raf), window.removeEventListener('resize', resize))
  }, [])
  const onMove = (e) => {
    st.current.mx = e.clientX
    st.current.my = e.clientY
  }
  const onClick = (e) => {
    const S = st.current
    if (S.caught) return
    const x = e.clientX
    const y = e.clientY
    const hit = S.shoot.find((m) => {
      // 머리 + 꼬리 선분 근처 클릭이면 잡힘
      const tx = m.x - m.vx * 0.16
      const ty = m.y - m.vy * 0.16
      const L2 = (m.x - tx) ** 2 + (m.y - ty) ** 2
      const k = Math.max(0, Math.min(1, ((x - tx) * (m.x - tx) + (y - ty) * (m.y - ty)) / L2))
      return Math.hypot(x - (tx + (m.x - tx) * k), y - (ty + (m.y - ty) * k)) < 38
    })
    if (!hit) return
    S.caught = hit
    sparkleSfx()
    const W = innerWidth
    const H = innerHeight
    const p = { x: Math.max(0.03, Math.min(0.97, hit.x / W)), y: Math.max(0, Math.min(1, (hit.y / H - 0.06) / 0.66)) }
    setCaught(p)
  }
  const close = () => {
    st.current.caught = null
    setCaught(null)
    setText('')
  }
  const submit = async () => {
    const v = text.trim()
    if (!v || !caught) return
    await makeWish(v, caught.x, caught.y)
    chime()
    setSent((n) => n + 1)
    close()
  }
  const recent = useMemo(() => stars.slice(-6).reverse(), [stars])
  return (
    <div className="star-sky">
      <canvas ref={cvs} onPointerMove={onMove} onClick={onClick} />
      <div className="ss-top">
        <b>🌠 별똥별을 클릭해서 소원을 빌어 보세요</b>
        <span>✨ 하늘에 걸린 소원 별 {stars.length}개{sent > 0 && ` · 내가 띄운 별 ${sent}개`}</span>
      </div>
      {hover && !caught && (
        <div className="ss-tip" style={{ left: hover.x, top: hover.y - 14 }}>
          <b>“{hover.s.text}”</b>
          <span>{hover.s.by}</span>
        </div>
      )}
      {caught && (
        <div className="ss-wish" onClick={(e) => e.stopPropagation()}>
          <div className="ss-wt">🌠 별똥별을 잡았어요! 소원을 빌어 보세요</div>
          <input
            autoFocus
            maxLength={40}
            value={text}
            placeholder="예) 2027년엔 모두 건강하고 칼퇴하기 ✨"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) submit()
              if (e.key === 'Escape') close()
            }}
          />
          <div className="ss-wb">
            <small>{text.length}/40</small>
            <button onClick={close}>놓아주기</button>
            <button className="go" disabled={!text.trim()} onClick={submit}>
              ✨ 하늘에 별로 띄우기
            </button>
          </div>
        </div>
      )}
      <div className="ss-bottom">
        <div className="ss-feed">
          {recent.map((s) => (
            <span key={s.id}>
              ⭐ {s.text} <i>— {s.by}</i>
            </span>
          ))}
          {!recent.length && <span>아직 하늘에 소원이 없어요. 첫 번째 별을 띄워 주세요 ✨</span>}
        </div>
        <button onClick={() => window.dispatchEvent(new CustomEvent('stand-request'))}>⬆️ 일어나기 (Esc)</button>
      </div>
    </div>
  )
}
