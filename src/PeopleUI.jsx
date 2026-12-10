// v9 화면: 우측 인원 현황 사이드바 · 직원 카드 · 근태/생일 관리 · 칭찬 우체통 · 생일 축하 · 탕비실 재고 · 대청소 알림
import { useEffect, useMemo, useState } from 'react'
import { useStore, STATUSES } from './store'
import { seats } from './layout'
import { Sheet, sysMsg, askConfirm } from './UI'
import { isAdminDept, ADMIN_ONLY_MSG } from './roles'
import { standSpotFor } from './Player'
import { setVacation } from './notes'
import {
  ATT,
  ATT_KEYS,
  activeAtt,
  setAttendance,
  fieldText,
  roster,
  saveTmi,
  saveBirthday,
  todayTmi,
  birthdayState,
  bdText,
  addBirthdayWish,
  sendPraise,
  praiseFrom,
  STOCK_ITEMS,
  reportLow,
  restock,
} from './people'
import { startMusic, stopMusic, playChime, musicMode } from './music'
import { kstNow } from './Ambience'
import { kstToday } from './notes'
import { openDm, initDm, dmUnread } from './dm'
import { goOffice } from './rooftop/roof'
import { SupplyTab, BoardTab, openSideTab } from './SidePanels'
import LeaveCalendar from './LeaveCalendar'
import LeaveYear from './LeaveYear'
import { bonk } from './bonk'
import { visibleSupplies, isMine } from './supplies'

const hhmm = (t) => new Date(t).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
const dateTime = (t) => new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
const seatIdx = (name) => seats.findIndex((s) => s.name === name)
const fail = (e) => (console.warn(e), sysMsg('⚠️ 저장하지 못했어요. (Firebase 보안 규칙을 확인해 주세요)'))

/* ───────── 공용: 직원에게 할 수 있는 일 ───────── */
// 🔨 v19 관리부 전용 뿅망치
async function doBonk(name) {
  try {
    const wait = await bonk(name)
    if (wait) sysMsg(`🔨 뿅망치 충전 중… ${wait}초 뒤에 다시 쓸 수 있어요.`)
  } catch (e) {
    if (String(e.message) === 'admin only') sysMsg(`🔒 ${ADMIN_ONLY_MSG}`)
    else fail(e)
  }
}
export function goToDesk(name) {
  const idx = seatIdx(name)
  if (idx < 0) return
  const st = useStore.getState()
  if (st.floor !== 'office') {
    // 1층으로 먼저 내려간 뒤 이동
    goOffice('elevator')
    setTimeout(() => goToDesk(name), 900)
    return
  }
  st.set({ modal: null })
  if (st.me && st.me.name === name) {
    window.dispatchEvent(new CustomEvent('sit-request', { detail: { idx } }))
    return
  }
  const spot = standSpotFor(idx)
  window.dispatchEvent(new CustomEvent('floor-click', { detail: spot }))
  sysMsg(`🚶 ${name}님 자리로 이동해요.`)
}
export const openNote = (name) => {
  const idx = seatIdx(name)
  if (idx >= 0) useStore.getState().set({ modal: { deskWrite: idx } })
}

function PersonActions({ p, compact }) {
  const set = (m) => useStore.getState().set({ modal: m })
  if (p.isMe)
    return (
      <div className={'pa-row' + (compact ? ' compact' : '')}>
        {p.idx >= 0 && <button onClick={() => goToDesk(p.name)}>🪑 내 자리 앉기</button>}
        <button onClick={() => useStore.getState().set({ modal: null, mePop: true })}>✏️ 한마디·근태</button>
        <button onClick={() => set('praiseBox')}>💐 내 칭찬함</button>
        {p.bd && <button onClick={() => set({ birthday: p.name })}>🎂 축하 보기</button>}
      </div>
    )
  return (
    <div className={'pa-row' + (compact ? ' compact' : '')}>
      <button className="dm" onClick={() => openDm(p.name)} title={p.on ? '지금 접속 중이에요' : '미접속 — 접속하면 알림이 가요'}>
        💬 1:1 대화
      </button>
      {p.idx >= 0 && <button onClick={() => goToDesk(p.name)}>🚶 자리로 이동</button>}
      {p.idx >= 0 && <button onClick={() => openNote(p.name)}>💌 쪽지 남기기</button>}
      <button onClick={() => set({ praise: p.name })}>💐 칭찬</button>
      {isAdminDept(useStore.getState().me) && p.on && (
        <button className="bonk" onClick={() => doBonk(p.name)} title="관리부 전용 · 상대 캐릭터가 띠용~ 해요 (8초에 한 번)">
          🔨 뿅망치
        </button>
      )}
      {p.bd && (
        <button className="bd" onClick={() => set({ birthday: p.name })}>
          🎂 축하 한마디
        </button>
      )}
    </div>
  )
}

function StateBadge({ p }) {
  if (p.field) return <span className="st-badge field">🚗 외근</span>
  if (p.att && ATT[p.att.type] && ATT[p.att.type].leave) return <span className="st-badge leave">{`${ATT[p.att.type].e} ${ATT[p.att.type].l}`}</span>
  if (p.on) return <span className="st-badge on">{p.status ? p.status : '접속 중'}</span>
  return <span className="st-badge off">미접속</span>
}

const subLine = (p) => {
  if (p.field && (p.field.dest || p.field.until)) return fieldText(p.field)
  if (p.tmi) return `💬 ${p.tmi}`
  if (p.att && p.att.to && p.att.to !== kstToday() && ATT[p.att.type].leave) return `~ ${p.att.to.slice(5).replace('-', '/')}까지`
  return ''
}

/* ───────────────────── 👥 우측 접이식 인원 현황 ───────────────────── */
const GROUPS = [
  { rank: 0, label: '🟢 접속 중' },
  { rank: 1, label: '🚗 외근·현장' },
  { rank: 2, label: '🏖️ 휴가 (연차·반차)' },
  { rank: 3, label: '⚪ 미접속' },
]
export function PeopleSidebar() {
  const joined = useStore((s) => s.joined)
  const open = useStore((s) => s.sidebarOpen)
  // 명단에 필요한 상태만 구독
  const me = useStore((s) => s.me)
  const remotes = useStore((s) => s.remotes)
  const mood = useStore((s) => s.mood)
  const status = useStore((s) => s.status)
  const outing = useStore((s) => s.outing)
  const attendance = useStore((s) => s.attendance)
  const legacy = useStore((s) => s.legacyVacations)
  const profiles = useStore((s) => s.profiles)
  const dayTick = useStore((s) => s.dayTick)
  const dmInbox = useStore((s) => s.dmInbox)
  const dmRead = useStore((s) => s.dmRead)
  const tab = useStore((s) => s.sbTab)
  const stockN = useStore((s) => Object.keys(s.stock).length)
  const supplies = useStore((s) => s.supplies)
  const [sel, setSel] = useState(null)
  const [q, setQ] = useState('')
  const list = useMemo(
    () => roster({ me, remotes, mood, status, outing, attendance, legacyVacations: legacy, profiles }),
    [me, remotes, mood, status, outing, attendance, legacy, profiles, dayTick]
  )
  useEffect(() => {
    document.body.classList.toggle('sb-open', !!(joined && open))
    return () => document.body.classList.remove('sb-open')
  }, [joined, open])
  if (!joined) return null
  const toggle = () => {
    const v = !useStore.getState().sidebarOpen
    useStore.getState().set({ sidebarOpen: v })
    try {
      localStorage.setItem('archi-office-3d-sidebar', v ? '1' : '0')
    } catch {}
  }
  const count = (r) => list.filter((p) => p.rank === r).length
  const setTab = (t) => {
    useStore.getState().set({ sbTab: t })
    try {
      localStorage.setItem('archi-office-3d-sbtab', t)
    } catch {}
  }
  // 📦 탭 배지: 재고 부족 + (관리부) 처리할 요청 / (직원) 내 진행 중 요청
  const admin = isAdminDept(me)
  const vis = visibleSupplies(supplies)
  const supN = admin ? vis.filter((r) => r.status === 'req').length : vis.filter((r) => isMine(r) && r.status !== 'arrived').length
  const supplyBadge = stockN + supN
  const TABS = [
    { k: 'people', l: '👥 인원', n: count(0) },
    { k: 'supply', l: '📦 비품/택배', n: supplyBadge, warn: stockN > 0 || (admin && supN > 0) },
    { k: 'board', l: '📌 보드/공지' },
  ]
  const HEAD = {
    people: ['👥 인원 현황', `접속 ${count(0)} · 외근 ${count(1)} · 휴가 ${count(2)} · 미접속 ${count(3)}`],
    supply: ['📦 비품 · 택배', `탕비실 재고 부족 ${stockN} · ${admin ? `처리할 요청 ${supN}` : `내 진행 중 요청 ${supN}`}`],
    board: ['📌 보드 · 공지', '마감 D-Day · 노션 서식함 · 자유 게시판'],
  }
  const shown = q.trim() ? list.filter((p) => (p.name + p.title + p.dept + p.tmi).includes(q.trim())) : list
  return (
    <>
      {/* 접혔을 때: 오른쪽 끝의 작은 [👥 인원] 탭 */}
      <button className={'sb-tab' + (open ? ' hide' : '')} onClick={toggle} title="오른쪽 패널 펼치기 (인원 · 비품/택배 · 보드/공지)" tabIndex={open ? -1 : 0}>
        <span>‹</span> 👥 인원 <b>{count(0)}</b>
        {supplyBadge > 0 && <span className="sb-tab-sup">📦{supplyBadge}</span>}
        {Object.keys(dmInbox).some((n) => dmUnread({ dmInbox, dmRead }, n)) && <i className="sb-tab-dm" />}
        {list.some((p) => p.bd) && <span className="sb-tab-bd">🎂</span>}
      </button>
    <aside className={'sidebar' + (open ? '' : ' closed')} aria-label="오른쪽 패널" aria-hidden={!open}>
      <div className="sb-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.k} role="tab" aria-selected={tab === t.k} className={tab === t.k ? 'on' : ''} onClick={() => setTab(t.k)}>
            {t.l}
            {t.n > 0 && <em className={t.warn ? 'warn' : ''}>{t.n}</em>}
          </button>
        ))}
      </div>
      <div className="sb-head">
        <button className="sb-close" onClick={toggle} title="패널 접기 (오른쪽으로 숨기기)">
          ›
        </button>
        <div className="sb-head-txt">
          <b>{HEAD[tab][0]}</b>
          <span className="sb-sum">{HEAD[tab][1]}</span>
        </div>
      </div>
      {tab === 'supply' && <SupplyTab />}
      {tab === 'board' && <BoardTab />}
      {tab === 'people' && <input className="sb-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 이름·부서·한마디 검색" />}
      {tab === 'people' && (
      <div className="sb-list">
        {GROUPS.map((g) => {
          const items = shown.filter((p) => p.rank === g.rank)
          if (!items.length) return null
          return (
            <div key={g.rank} className={'sb-group r' + g.rank}>
              <div className="sb-gtitle">
                {g.label} <em>{items.length}</em>
              </div>
              {items.map((p) => (
                <div key={p.name} className={'sb-item' + (p.on ? ' on' : ' off') + (p.isMe ? ' me' : '') + (sel === p.name ? ' sel' : '')}>
                  <button className="sb-main" onClick={() => setSel(sel === p.name ? null : p.name)}>
                    <span className="sb-ava" style={{ background: p.on ? p.shirt : '#ced4da' }}>
                      {p.name[0]}
                      <i className={'dot ' + (p.field ? 'field' : p.rank === 2 ? 'leave' : p.on ? 'on' : 'off')} />
                    </span>
                    <span className="sb-txt">
                      <span className="sb-name">
                        <b>{p.name}</b> <small>{p.title}</small>
                        {p.isMe && <em className="me-chip">나</em>}
                        {p.bd && <span className={'cake' + (p.bd === 'today' ? ' today' : '')} title={p.bd === 'today' ? '오늘 생일!' : '이번 주 생일'}>🎂</span>}
                        {p.mood && p.on && <span className="sb-mood">{p.mood}</span>}
                        {dmUnread({ dmInbox, dmRead }, p.name) > 0 && <span className="dm-badge" title="읽지 않은 1:1 메시지">💬</span>}
                      </span>
                      <span className="sb-sub">{subLine(p) || <span className="dim">{p.dept}</span>}</span>
                    </span>
                    <StateBadge p={p} />
                  </button>
                  {sel === p.name && <PersonActions p={p} compact />}
                </div>
              ))}
            </div>
          )
        })}
      </div>
      )}
    </aside>
    </>
  )
}

/* ───────────────────── 🪪 직원 카드 (책상 클릭) ───────────────────── */
export function PersonModal({ name, onClose }) {
  const st = useStore()
  const p = useMemo(() => roster(st).find((x) => x.name === name), [st.remotes, st.attendance, st.profiles, st.status, st.mood, name])
  if (!p) return null
  return (
    <Sheet onClose={onClose} className="person-sheet">
      <div className="pc-top">
        <span className="pc-ava" style={{ background: p.on ? p.shirt : '#ced4da' }}>
          {p.name[0]}
        </span>
        <div>
          <h2>
            {p.name} <small>{p.title}</small> {p.bd && '🎂'}
          </h2>
          <div className="pc-dept">
            {p.dept} · <StateBadge p={p} />
          </div>
        </div>
      </div>
      <div className="pc-info">
        {p.tmi && <div className="pc-tmi">💬 {p.tmi}</div>}
        {p.field && (p.field.dest || p.field.until) && <div>🚗 {fieldText(p.field).slice(2)}</div>}
        {p.att && ATT[p.att.type].leave && (
          <div>
            {ATT[p.att.type].e} {ATT[p.att.type].l}
            {p.att.to && p.att.to !== kstToday() ? ` · ${p.att.to.slice(5).replace('-', '/')}까지` : ' · 오늘'}
          </div>
        )}
        {p.birthday && (
          <div>
            🎂 생일 {bdText(p.birthday)}
            {p.bd === 'today' ? ' · 오늘이에요!' : p.bd === 'week' ? ' · 이번 주!' : ''}
          </div>
        )}
        {!p.on && !p.att && <div className="dim">지금은 접속하지 않았어요. 쪽지를 남기면 접속했을 때 볼 수 있어요.</div>}
      </div>
      <PersonActions p={p} />
    </Sheet>
  )
}

/* ───────────────────── 💐 칭찬 보내기 ───────────────────── */
const PRAISE_PRESETS = ['도면 검토 도와주셔서 감사해요!', '오늘 회의 진행 최고였어요 👍', '야근 같이 해줘서 고마워요', '덕분에 마감 무사히 끝냈어요!', '현장 대응 정말 든든했어요']
export function PraiseModal({ to, onClose }) {
  const me = useStore((s) => s.me)
  const seat = seats.find((s) => s.name === to)
  const [text, setText] = useState('')
  const [anon, setAnon] = useState(false)
  const [coupon, setCoupon] = useState(true)
  const [busy, setBusy] = useState(false)
  const send = async (e) => {
    e.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    try {
      await sendPraise({ to, text, anon, coupon })
      sysMsg(`💐 ${to}님께 ${anon ? '익명으로 ' : ''}칭찬${coupon ? '과 ☕ 커피 쿠폰' : ''}을 보냈어요!`)
      onClose()
    } catch (e2) {
      fail(e2)
      setBusy(false)
    }
  }
  return (
    <Sheet onClose={onClose}>
      <h2>💐 {to}님께 칭찬 보내기</h2>
      <p className="sub">
        {seat ? `${seat.dept} · ${seat.title}` : ''} · 받은 칭찬은 칭찬 우체통과 다목적실 전광판에 표시돼요
      </p>
      <form onSubmit={send} className="praise-form">
        <div className="chips">
          {PRAISE_PRESETS.map((t) => (
            <button type="button" key={t} className="chip" onClick={() => setText(t)}>
              {t}
            </button>
          ))}
        </div>
        <div className="praise-card">
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={80} placeholder="고마웠던 일을 짧게 적어 주세요" autoFocus />
          <div className="pc-foot">
            <span>- {anon ? '익명의 동료' : `${me.name} ${me.title}`}</span>
            <span className="cnt">{text.length}/80</span>
          </div>
          {coupon && <span className="coupon-stamp">☕ 커피 쿠폰</span>}
        </div>
        <div className="praise-opts">
          <div className="seg2">
            <button type="button" className={!anon ? 'on' : ''} onClick={() => setAnon(false)}>
              🙋 실명
            </button>
            <button type="button" className={anon ? 'on' : ''} onClick={() => setAnon(true)}>
              🎭 익명
            </button>
          </div>
          <label className="coupon-toggle">
            <input type="checkbox" checked={coupon} onChange={(e) => setCoupon(e.target.checked)} /> ☕ 가상 커피 쿠폰 함께 보내기
          </label>
        </div>
        <button className="go" disabled={!text.trim() || busy}>
          {busy ? '보내는 중…' : '💐 칭찬 보내기'}
        </button>
      </form>
    </Sheet>
  )
}

/* ───────────────────── 💐 내 칭찬 우체통 ───────────────────── */
export function PraiseBox({ onClose }) {
  const me = useStore((s) => s.me)
  const praises = useStore((s) => s.praises)
  const mine = praises.filter((p) => p.to === me.name)
  const coupons = mine.filter((p) => p.coupon).length
  return (
    <Sheet onClose={onClose} wide>
      <h2>💐 내 칭찬 우체통</h2>
      <div className="praise-sum">
        <div>
          <b>{mine.length}</b>
          <span>받은 칭찬</span>
        </div>
        <div>
          <b>☕ {coupons}</b>
          <span>커피 쿠폰</span>
        </div>
      </div>
      <div className="praise-list">
        {!mine.length && <div className="room-empty">아직 받은 칭찬이 없어요. 먼저 동료에게 칭찬을 보내 볼까요? (오른쪽 인원 현황 → 💐 칭찬)</div>}
        {mine.map((p) => (
          <div key={p.id} className="praise-item">
            <div className="pi-text">“{p.text}”</div>
            <div className="pi-meta">
              - {praiseFrom(p)} · {dateTime(p.at)}
              {p.coupon && <span className="coupon-chip">☕ 커피 쿠폰</span>}
            </div>
          </div>
        ))}
      </div>
    </Sheet>
  )
}

/* ───────────────────── 🎂 생일 축하 ───────────────────── */
export function BirthdayModal({ name, onClose }) {
  const me = useStore((s) => s.me)
  const prof = useStore((s) => s.profiles[name])
  const wishes = useStore((s) => s.bdayWishes[name] || [])
  const seat = seats.find((s) => s.name === name)
  const bd = prof ? birthdayState(prof.birthday) : null
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const isMe = me && me.name === name
  const send = async (e) => {
    e.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    try {
      await addBirthdayWish(name, text)
      setText('')
      sysMsg(`🎂 ${name}님께 생일 축하 한마디를 남겼어요!`)
    } catch (e2) {
      fail(e2)
    }
    setBusy(false)
  }
  return (
    <Sheet onClose={onClose} className="bday-sheet">
      <div className="bday-hero">
        <div className="bh-cake">🎂</div>
        <h2>
          {name} {seat ? seat.title : ''}님 {bd === 'today' ? '생일 축하해요!' : '생일 주간이에요!'}
        </h2>
        <p className="sub">{prof && prof.birthday ? `${bdText(prof.birthday)} · ` : ''}올해 받은 축하 {wishes.length}개</p>
      </div>
      <div className="wish-wall">
        {!wishes.length && <div className="room-empty">첫 번째 축하 한마디를 남겨 주세요 🎉</div>}
        {wishes.map((w, i) => (
          <div key={w.id} className={'wish-card c' + (i % 4)}>
            <p>{w.text}</p>
            <span>
              - {w.from} {w.fromTitle}
            </span>
          </div>
        ))}
      </div>
      {!isMe && (
        <form className="wish-form" onSubmit={send}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={60} placeholder="생일 축하 한마디 (60자)" />
          <button className="go small" disabled={!text.trim() || busy}>
            🎉 남기기
          </button>
        </form>
      )}
    </Sheet>
  )
}

/* ───────────────────── 내 상태 팝업: 오늘의 한마디 · 근태 · 생일 ───────────────────── */
const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))
const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'))
export function MyDayPanel() {
  const me = useStore((s) => s.me)
  const prof = useStore((s) => s.profiles[me.name])
  const att = useStore((s) => activeAtt(s.attendance, me.name))
  const status = useStore((s) => s.status)
  const [tmi, setTmi] = useState(() => todayTmi(prof))
  const [bm, setBm] = useState(prof && prof.birthday ? prof.birthday.slice(0, 2) : '')
  const [bdd, setBdd] = useState(prof && prof.birthday ? prof.birthday.slice(3) : '')
  useEffect(() => {
    if (prof && prof.birthday && !bm) (setBm(prof.birthday.slice(0, 2)), setBdd(prof.birthday.slice(3)))
  }, [prof && prof.birthday])
  const saveT = async (e) => {
    e.preventDefault()
    try {
      await saveTmi(me.name, tmi)
      sysMsg(tmi.trim() ? `💬 ${me.name}님의 오늘의 한마디: "${tmi.trim()}"` : '💬 오늘의 한마디를 지웠어요.')
    } catch (e2) {
      fail(e2)
    }
  }
  const pickAtt = async (type) => {
    try {
      if (!type || (att && att.type === type)) {
        await setAttendance(me.name, null)
        if (status.e === '🚗') useStore.getState().set({ status: STATUSES[0] })
        sysMsg(`🗓️ ${me.name}님 근태 표시를 해제했어요.`)
        return
      }
      if (type === 'field') {
        useStore.getState().set({ status: STATUSES.find((s) => s.e === '🚗') })
        const o = useStore.getState().outing
        await setAttendance(me.name, 'field', o || {})
      } else {
        await setAttendance(me.name, type)
        if (status.e === '🚗') useStore.getState().set({ status: STATUSES[0] })
      }
      sysMsg(`${ATT[type].e} ${me.name}님 오늘 ${ATT[type].l}`)
    } catch (e2) {
      fail(e2)
    }
  }
  const saveB = async () => {
    try {
      await saveBirthday(me.name, bm && bdd ? `${bm}-${bdd}` : '')
      sysMsg(bm && bdd ? `🎂 생일을 ${Number(bm)}월 ${Number(bdd)}일로 저장했어요.` : '🎂 생일 정보를 지웠어요.')
    } catch (e2) {
      fail(e2)
    }
  }
  return (
    <div className="myday">
      <form className="tmi-form" onSubmit={saveT}>
        <div className="mp-title">💬 오늘의 한마디 (TMI)</div>
        <div className="tf-row">
          <input value={tmi} onChange={(e) => setTmi(e.target.value)} maxLength={30} placeholder="예: 오늘 점심 국밥 땡김 · 도면 마감 집중 모드" />
          <button className="of-save">{todayTmi(prof) && todayTmi(prof) === tmi.trim() ? '✓' : '저장'}</button>
        </div>
      </form>
      <div className="mp-title">🗓️ 오늘 근태</div>
      <div className="att-row">
        {ATT_KEYS.map((k) => (
          <button key={k} className={att && att.type === k ? 'on' : ''} onClick={() => pickAtt(k)} style={{ '--c': ATT[k].color }}>
            <span>{ATT[k].e}</span>
            {ATT[k].l}
          </button>
        ))}
      </div>
      <div className="mp-title">🎂 내 생일</div>
      <div className="bd-row">
        <select value={bm} onChange={(e) => setBm(e.target.value)}>
          <option value="">월</option>
          {MONTHS.map((m) => (
            <option key={m} value={m}>
              {Number(m)}월
            </option>
          ))}
        </select>
        <select value={bdd} onChange={(e) => setBdd(e.target.value)}>
          <option value="">일</option>
          {DAYS.map((d) => (
            <option key={d} value={d}>
              {Number(d)}일
            </option>
          ))}
        </select>
        <button className="of-save" onClick={saveB}>
          저장
        </button>
      </div>
    </div>
  )
}

/* ───────────────────── 🗓️ 근태·생일 관리 (관리부) ───────────────────── */
export function AttendanceModal({ onClose }) {
  const me = useStore((s) => s.me)
  const attendance = useStore((s) => s.attendanceRaw) // 직접 입력한 근태 원본 (캘린더 일정은 📅 탭에서)
  const legacy = useStore((s) => s.legacyVacations)
  const profiles = useStore((s) => s.profiles)
  const leaveN = useStore((s) => s.leaves.filter((e) => e.to >= kstToday()).length)
  const [tab, setTab] = useState('cal')
  const [calPick, setCalPick] = useState(null) // 누적표에서 이름을 누르면 캘린더로 이동 { who, month }
  const [busy, setBusy] = useState(null)
  if (!isAdminDept(me))
    return (
      <Sheet onClose={onClose} className="lock-sheet">
        <div className="lock-big">🔒</div>
        <h2>{ADMIN_ONLY_MSG}</h2>
      </Sheet>
    )
  const groups = {}
  for (const st of seats) (groups[st.dept] ||= []).push(st)
  const run = async (name, fn) => {
    setBusy(name)
    try {
      await fn()
    } catch (e) {
      fail(e)
    }
    setBusy(null)
  }
  const today = kstToday()
  const onCount = Object.keys(attendance).filter((n) => activeAtt(attendance, n)).length + Object.keys(legacy).length
  return (
    <Sheet onClose={onClose} wide className={"att-sheet" + (tab === "cal" || tab === "year" ? " cal-wide" : "")}>
      <h2>🗓️ 직원 근태·생일 관리</h2>
      <div className="tabs2">
        <button className={tab === 'cal' ? 'on' : ''} onClick={() => setTab('cal')}>
          📅 연차 캘린더 <em>{leaveN}</em>
        </button>
        <button className={tab === 'year' ? 'on' : ''} onClick={() => setTab('year')}>
          📊 연차 누적
        </button>
        <button className={tab === 'att' ? 'on' : ''} onClick={() => setTab('att')}>
          🏖️ 근태 (연차·반차·외근) <em>{onCount}</em>
        </button>
        <button className={tab === 'bd' ? 'on' : ''} onClick={() => setTab('bd')}>
          🎂 생일
        </button>
      </div>
      {tab === 'cal' && <LeaveCalendar key={calPick ? calPick.key : 'cal'} pick={calPick} />}
      {tab === 'year' && <LeaveYear onPick={(who, y) => (setCalPick({ who, month: `${y}-${kstToday().slice(0, 4) == y ? kstToday().slice(5, 7) : '01'}`, key: Date.now() }), setTab('cal'))} />}
      {tab === 'cal' || tab === 'year' ? null : tab === 'att' ? (
        <p className="sub">상태를 고르면 바로 저장돼요. 기간이 여러 날이면 ‘마지막 날’을 바꿔 주세요. 책상 팻말·이름표·인원 현황에 실시간으로 표시돼요.</p>
      ) : (
        <p className="sub">생일(월/일)을 입력하면 생일 주간에 책상에 케이크가 놓이고, 당일엔 축하 이펙트가 떠요. 직원 본인도 ‘오늘의 상태/기분’에서 입력할 수 있어요.</p>
      )}
      {tab !== 'cal' && tab !== 'year' && (
      <div className="att-scroll">
        {Object.entries(groups).map(([dept, list]) => (
          <div key={dept} className="vac-group">
            <div className="mp-title">{dept}</div>
            {list.map((st) => {
              const a = activeAtt(attendance, st.name) || (attendance[st.name] && attendance[st.name].from > today ? attendance[st.name] : null)
              const lg = legacy[st.name]
              const prof = profiles[st.name]
              if (tab === 'bd')
                return (
                  <BdRow key={st.name} st={st} prof={prof} busy={busy === st.name} onSave={(v) => run(st.name, () => saveBirthday(st.name, v))} />
                )
              return (
                <div key={st.name} className={'att-line' + (a || lg ? ' set' : '')}>
                  <span className="pn">
                    {st.name} <small>{st.title}</small>
                  </span>
                  <select
                    value={a ? a.type : lg ? 'legacy' : ''}
                    disabled={busy === st.name}
                    onChange={(e) =>
                      run(st.name, async () => {
                        const v = e.target.value
                        if (v === 'legacy') return
                        if (lg) await setVacation(st.name, false)
                        await setAttendance(st.name, v || null, { from: a ? a.from : today, to: a ? a.to : today, dest: a ? a.dest : '' })
                      })
                    }
                  >
                    <option value="">💻 정상 근무</option>
                    {lg && <option value="legacy">🏖️ 휴가중 (v8 표시)</option>}
                    {ATT_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {ATT[k].e} {ATT[k].l}
                      </option>
                    ))}
                  </select>
                  {a && (
                    <>
                      <input
                        type="date"
                        title="시작일"
                        value={a.from}
                        onChange={(e) => run(st.name, () => setAttendance(st.name, a.type, { ...a, from: e.target.value, to: a.to < e.target.value ? e.target.value : a.to }))}
                      />
                      <span className="tilde">~</span>
                      <input type="date" title="마지막 날" value={a.to} min={a.from} onChange={(e) => run(st.name, () => setAttendance(st.name, a.type, { ...a, to: e.target.value }))} />
                      {a.type === 'field' && (
                        <input
                          className="dest"
                          defaultValue={a.dest}
                          maxLength={20}
                          placeholder="행선지"
                          onBlur={(e) => e.target.value !== a.dest && run(st.name, () => setAttendance(st.name, 'field', { ...a, dest: e.target.value }))}
                        />
                      )}
                    </>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>
      )}
    </Sheet>
  )
}
function BdRow({ st, prof, busy, onSave }) {
  const cur = prof && prof.birthday ? prof.birthday : ''
  const [m, setM] = useState(cur.slice(0, 2))
  const [d, setD] = useState(cur.slice(3))
  const dirty = (m && d ? `${m}-${d}` : '') !== cur
  return (
    <div className={'att-line' + (cur ? ' set' : '')}>
      <span className="pn">
        {st.name} <small>{st.title}</small> {cur && birthdayState(cur) && '🎂'}
      </span>
      <select value={m} onChange={(e) => setM(e.target.value)}>
        <option value="">월</option>
        {MONTHS.map((x) => (
          <option key={x} value={x}>
            {Number(x)}월
          </option>
        ))}
      </select>
      <select value={d} onChange={(e) => setD(e.target.value)}>
        <option value="">일</option>
        {DAYS.map((x) => (
          <option key={x} value={x}>
            {Number(x)}일
          </option>
        ))}
      </select>
      <button className="of-save" disabled={!dirty || busy || (!!m !== !!d)} onClick={() => onSave(m && d ? `${m}-${d}` : '')}>
        {dirty ? '저장' : cur ? '✓' : '-'}
      </button>
    </div>
  )
}

/* ───────────────────── 📦 탕비실 재고 체크 ───────────────────── */
export function StockModal({ onClose }) {
  const me = useStore((s) => s.me)
  const stock = useStore((s) => s.stock)
  const [busy, setBusy] = useState(null)
  const admin = isAdminDept(me)
  const run = async (k, fn, msg) => {
    setBusy(k)
    try {
      await fn()
      if (msg) sysMsg(msg)
    } catch (e) {
      fail(e)
    }
    setBusy(null)
  }
  const lows = Object.keys(stock).length
  return (
    <Sheet onClose={onClose} wide>
      <h2>📦 탕비실 재고 체크</h2>
      <p className="sub">떨어진 비품을 누르면 관리부와 전 직원 화면에 바로 알림이 가요. {lows ? `지금 부족한 품목 ${lows}개` : '지금은 모두 충분해요 👍'}</p>
      <div className="stock-grid">
        {STOCK_ITEMS.map((it) => {
          const low = stock[it.k]
          const mineReport = low && me && low.by.startsWith(me.name)
          return (
            <div key={it.k} className={'stock-card' + (low ? ' low' : '')}>
              <div className="sc-ic">{it.e}</div>
              <b>{it.l}</b>
              {low ? (
                <>
                  <span className="sc-state">
                    🚨 부족 · {low.by} · {hhmm(low.at)}
                  </span>
                  <button className="sc-btn ok" disabled={busy === it.k || !(admin || mineReport)} onClick={() => run(it.k, () => restock(it.k), `✅ ${it.l} 채웠어요!`)}>
                    {admin || mineReport ? '✅ 채워놨어요' : '관리부 확인 중'}
                  </button>
                </>
              ) : (
                <>
                  <span className="sc-state ok">충분해요</span>
                  <button className="sc-btn" disabled={busy === it.k} onClick={() => run(it.k, () => reportLow(it.k))}>
                    🚨 {it.l} 부족해요!
                  </button>
                </>
              )}
            </div>
          )
        })}
      </div>
    </Sheet>
  )
}
export function StockChip() {
  const n = useStore((s) => Object.keys(s.stock).length)
  const joined = useStore((s) => s.joined)
  if (!joined || !n) return null
  return (
    <button className="pill stock-pill" onClick={() => openSideTab('supply')}>
      📦 탕비실 재고 부족 {n}
    </button>
  )
}

/* ───────────────────── 🧹 매월 마지막 주 금요일 16:30 대청소 ───────────────────── */
// KST 기준 '마지막 주 금요일' = 그 달의 마지막 금요일 (다음 주 금요일이 다음 달)
export function isLastFridayKST(k = kstNow()) {
  const y = k.getUTCFullYear()
  const m = k.getUTCMonth()
  const dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  return k.getUTCDay() === 5 && k.getUTCDate() + 7 > dim
}
export async function startCleanup(preview = false) {
  const k = kstNow()
  // 실제: 17:00까지 / 미리보기: 2분
  const end = preview ? Date.now() + 120e3 : Date.now() + Math.max(60e3, (17 * 60 - (k.getUTCHours() * 60 + k.getUTCMinutes())) * 60e3 - k.getUTCSeconds() * 1e3)
  const st = useStore.getState()
  st.set({ cleanup: { until: end, preview, key: Date.now(), wasMusic: st.musicOn }, modal: 'cleanup' })
  playChime()
  sysMsg(preview ? '🧹 [미리보기] 대청소 알림을 띄웠어요. (2분 뒤 자동 종료)' : '🧹 매월 마지막 주 금요일 16:30! 대청소 시간이에요. 17:00까지 다 함께 정리해요!')
  try {
    await startMusic('clean')
  } catch {}
}
export function endCleanup() {
  const st = useStore.getState()
  const c = st.cleanup
  if (!c) return
  st.set({ cleanup: null, modal: st.modal === 'cleanup' ? null : st.modal })
  if (musicMode() === 'clean') {
    if (c.wasMusic || st.musicOn) startMusic('xmas').catch(() => {})
    else stopMusic()
  }
  sysMsg('✨ 대청소 끝! 모두 수고하셨어요.')
}
export function CleanupWatcher() {
  const joined = useStore((s) => s.joined)
  const cleanup = useStore((s) => s.cleanup)
  useEffect(() => {
    if (!joined) return
    const check = () => {
      const k = kstNow()
      const mins = k.getUTCHours() * 60 + k.getUTCMinutes()
      if (!isLastFridayKST(k) || mins < 16 * 60 + 30 || mins >= 17 * 60) return
      const day = k.toISOString().slice(0, 10)
      let last = null
      try {
        last = localStorage.getItem('archi-office-3d-cleanup')
      } catch {}
      if (last === day || useStore.getState().cleanup) return
      try {
        localStorage.setItem('archi-office-3d-cleanup', day)
      } catch {}
      startCleanup(false)
    }
    check()
    const t = setInterval(check, 10000)
    return () => clearInterval(t)
  }, [joined])
  useEffect(() => {
    if (!cleanup) return
    const t = setTimeout(endCleanup, Math.max(0, cleanup.until - Date.now()))
    return () => clearTimeout(t)
  }, [cleanup && cleanup.key])
  return null
}
const CHECKS = ['🗂️ 내 책상 위 서류·도면 정리', '♻️ 쓰레기 분리수거 · 휴지통 비우기', '☕ 탕비실 컵·싱크대 정리', '📐 다목적실 모형·자료 제자리', '🪟 창문 열고 5분 환기']
export function CleanupModal({ onClose }) {
  const cleanup = useStore((s) => s.cleanup)
  const [done, setDone] = useState({})
  const [mm, setMm] = useState(musicMode())
  const [left, setLeft] = useState(0)
  useEffect(() => {
    const t = setInterval(() => {
      setMm(musicMode())
      if (cleanup) setLeft(Math.max(0, cleanup.until - Date.now()))
    }, 500)
    return () => clearInterval(t)
  }, [cleanup && cleanup.key])
  if (!cleanup) return null
  const n = Object.values(done).filter(Boolean).length
  const toggleMusic = async () => {
    if (mm === 'clean') stopMusic()
    else
      try {
        await startMusic('clean')
      } catch {}
    setTimeout(() => setMm(musicMode()), 200)
  }
  const m = Math.floor(left / 60000)
  const s = Math.floor((left % 60000) / 1000)
  return (
    <Sheet onClose={onClose} className="cleanup-sheet">
      <div className="cl-hero">
        <div className="cl-broom">🧹</div>
        <div>
          <div className="cl-kicker">{cleanup.preview ? '미리보기 · ' : ''}매월 마지막 주 금요일 16:30</div>
          <h2>대청소 시간이에요!</h2>
          <p>30분만 다 함께 사무실을 정리해요. 깨끗한 사무실에서 즐거운 주말 맞이 ✨</p>
        </div>
      </div>
      <div className="cl-checks">
        {CHECKS.map((c, i) => (
          <label key={i} className={done[i] ? 'on' : ''}>
            <input type="checkbox" checked={!!done[i]} onChange={(e) => setDone({ ...done, [i]: e.target.checked })} />
            {c}
          </label>
        ))}
      </div>
      <div className="cl-foot">
        <span className="cl-prog">
          ✅ {n}/{CHECKS.length} · 남은 시간 {m}:{String(s).padStart(2, '0')}
        </span>
        <button className={'cl-music' + (mm === 'clean' ? ' on' : '')} onClick={toggleMusic}>
          {mm === 'clean' ? '🎵 청소 음악 재생 중' : '🔇 청소 음악 켜기'}
        </button>
        <button className="go small" onClick={endCleanup}>
          ✨ 청소 끝!
        </button>
      </div>
    </Sheet>
  )
}
export function CleanupBanner() {
  const cleanup = useStore((s) => s.cleanup)
  const modal = useStore((s) => s.modal)
  if (!cleanup || modal === 'cleanup') return null
  return (
    <button className="cleanup-banner" onClick={() => useStore.getState().set({ modal: 'cleanup' })}>
      🧹 대청소 시간 · {cleanup.preview ? '미리보기' : '17:00까지'} <b>체크리스트 보기</b>
    </button>
  )
}

/* ───────────────────── v11 · 💬 1:1 메시지 도착 토스트 ───────────────────── */
export function DmToast() {
  const joined = useStore((s) => s.joined)
  const t = useStore((s) => s.dmToast)
  useEffect(() => {
    if (joined) initDm()
  }, [joined])
  useEffect(() => {
    if (!t) return
    const k = t.key
    const h = setTimeout(() => {
      const cur = useStore.getState().dmToast
      if (cur && cur.key === k) useStore.getState().set({ dmToast: null })
    }, 6000)
    return () => clearTimeout(h)
  }, [t && t.key])
  if (!joined || !t) return null
  const seat = seats.find((x) => x.name === t.from)
  return (
    <div className="dm-toast" key={t.key} role="status">
      <button className="dmt-main" onClick={() => openDm(t.from)}>
        <span className="dmt-ic">💬</span>
        <span className="dmt-body">
          <b>
            {t.from}
            {seat ? ` ${seat.title}` : ''}님이 1:1 메시지를 보냈습니다
          </b>
          <span>{t.text}</span>
        </span>
      </button>
      <button className="dmt-x" onClick={() => useStore.getState().set({ dmToast: null })} aria-label="닫기">
        ✕
      </button>
    </div>
  )
}
