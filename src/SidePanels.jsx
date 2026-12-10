// v14 · 우측 패널 탭: [📦 비품/택배] · [📌 보드/공지]
//   3D 공간을 돌아다니지 않아도 오른쪽 패널에서 바로 확인·등록할 수 있어요.
import { useMemo, useState } from 'react'
import { useStore } from './store'
import { sysMsg, askConfirm, openNotion, NOTE_COLORS } from './UI'
import { isAdminDept, ADMIN_ONLY_MSG } from './roles'
import { STOCK_ITEMS, reportLow, restock } from './people'
import { addNote, deleteNote, noteAuthor, saveDday, removeDday, ddayLabel, kstToday, saveNotionUrl } from './notes'
import { myUid } from './db'
import { LEAVE_TYPES, addDays } from './people'
import { HOLIDAYS } from './holidays'
import { SUPPLY_STEPS, SUPPLY_PRESETS, stepOf, nextStep, prevStep, requestSupply, setSupplyStatus, removeSupply, isMine, visibleSupplies } from './supplies'

const fail = (e) => (console.warn(e), sysMsg('⚠️ 저장하지 못했어요. (Firebase 보안 규칙을 확인해 주세요)'))
const hhmm = (t) => new Date(t).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
const md = (t) => {
  const d = new Date(t)
  const today = new Date()
  return d.toDateString() === today.toDateString() ? `오늘 ${hhmm(t)}` : `${d.getMonth() + 1}/${d.getDate()} ${hhmm(t)}`
}

// 어디서든 우측 패널의 특정 탭을 열기 (3D 오브젝트 클릭 · 알림 버튼에서 사용)
export function openSideTab(tab) {
  useStore.getState().set({ sidebarOpen: true, sbTab: tab, modal: null })
  try {
    localStorage.setItem('archi-office-3d-sidebar', '1')
    localStorage.setItem('archi-office-3d-sbtab', tab)
  } catch {}
}

function Section({ icon, title, right, children, className = '' }) {
  return (
    <section className={'sp-sec ' + className}>
      <div className="sp-sec-h">
        <b>
          {icon} {title}
        </b>
        {right}
      </div>
      {children}
    </section>
  )
}

/* ═════════════════════ 📦 비품/택배 탭 ═════════════════════ */
export function SupplyTab() {
  const me = useStore((s) => s.me)
  const stock = useStore((s) => s.stock)
  const supplies = useStore((s) => s.supplies)
  const admin = isAdminDept(me)
  const [item, setItem] = useState('')
  const [qty, setQty] = useState(1)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(null)
  const [filter, setFilter] = useState('all') // all | mine | active
  const lows = Object.keys(stock).length
  const list = useMemo(() => {
    let l = visibleSupplies(supplies)
    if (filter === 'mine') l = l.filter(isMine)
    if (filter === 'active') l = l.filter((r) => r.status !== 'arrived')
    // 진행 중(요청됨 → 주문완료) 먼저, 도착완료는 아래로
    const rank = { req: 0, ordered: 1, arrived: 2 }
    return [...l].sort((a, b) => rank[a.status] - rank[b.status] || b.at - a.at)
  }, [supplies, filter])
  const counts = useMemo(() => {
    const c = { req: 0, ordered: 0, arrived: 0 }
    visibleSupplies(supplies).forEach((r) => c[r.status]++)
    return c
  }, [supplies])
  const run = async (key, fn, msg) => {
    setBusy(key)
    try {
      await fn()
      if (msg) sysMsg(msg)
    } catch (e) {
      fail(e)
    }
    setBusy(null)
  }
  const submit = (e) => {
    e.preventDefault()
    const t = item.trim()
    if (!t || busy) return
    run('new', async () => {
      await requestSupply({ item: t, qty, note })
      setItem('')
      setQty(1)
      setNote('')
    }, `📝 비품 요청을 올렸어요: ${t} ×${qty} · 관리부가 확인하면 알려 드릴게요!`)
  }
  const advance = (r, to) => {
    if (!admin) return sysMsg(`🔒 ${ADMIN_ONLY_MSG}`)
    run(r.id, () => setSupplyStatus(r, to), `${stepOf(to).e} '${r.item}' → [${stepOf(to).l}]`)
  }
  const cancel = (r) =>
    askConfirm({
      title: admin && !isMine(r) ? `🗑️ '${r.item}' 요청을 목록에서 지울까요?` : `↩️ '${r.item}' 요청을 취소할까요?`,
      okText: admin && !isMine(r) ? '삭제' : '요청 취소',
      danger: true,
      onOk: () => run(r.id, () => removeSupply(r)),
    })
  return (
    <div className="sp-body">
      {/* 탕비실 재고 (기존 기능 연동) */}
      <Section icon="☕" title="탕비실 재고" right={<span className={'sp-pill' + (lows ? ' warn' : ' ok')}>{lows ? `부족 ${lows}` : '모두 충분'}</span>}>
        <div className="sp-stock">
          {STOCK_ITEMS.map((it) => {
            const low = stock[it.k]
            const mine = low && me && low.by.startsWith(me.name)
            return (
              <button
                key={it.k}
                className={'sp-st' + (low ? ' low' : '')}
                disabled={busy === it.k || (low && !(admin || mine))}
                title={low ? `🚨 ${low.by} · ${hhmm(low.at)} 신고${admin || mine ? ' · 누르면 [채워놨어요]' : ' · 관리부 확인 중'}` : `${it.l} 부족 신고하기`}
                onClick={() => (low ? run(it.k, () => restock(it.k), `✅ ${it.l} 채웠어요!`) : run(it.k, () => reportLow(it.k)))}
              >
                <span className="e">{it.e}</span>
                <span className="l">{it.l}</span>
                {low && <i>부족</i>}
              </button>
            )
          })}
        </div>
        <p className="sp-hint">떨어진 품목을 누르면 전 직원에게 알림 · 다시 누르면 {admin ? '[채워놨어요]' : '(신고한 사람·관리부만) 해제'}</p>
      </Section>

      {/* 비품 요청 폼 */}
      <Section icon="📝" title="사무용품·비품 요청">
        <form className="sp-form" onSubmit={submit}>
          <div className="sp-presets">
            {SUPPLY_PRESETS.map((p) => (
              <button type="button" key={p} className={item === p ? 'on' : ''} onClick={() => setItem(p)}>
                {p}
              </button>
            ))}
          </div>
          <div className="sp-row">
            <input value={item} onChange={(e) => setItem(e.target.value)} maxLength={30} placeholder="품목 (예: A4 용지)" />
            <div className="sp-qty">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))}>
                −
              </button>
              <input value={qty} onChange={(e) => setQty(Math.max(1, Math.min(999, parseInt(e.target.value.replace(/\D/g, '')) || 1)))} inputMode="numeric" aria-label="수량" />
              <button type="button" onClick={() => setQty((q) => Math.min(999, q + 1))}>
                +
              </button>
            </div>
          </div>
          <div className="sp-row">
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={60} placeholder="메모 (선택 · 규격·색상·급한 정도 등)" />
            <button className="go small" disabled={!item.trim() || busy === 'new'}>
              요청
            </button>
          </div>
        </form>
      </Section>

      {/* 요청 내역 */}
      <Section
        icon="🚚"
        title="요청·택배 현황"
        right={
          <div className="sp-filter">
            {[
              ['all', '전체'],
              ['active', '진행 중'],
              ['mine', '내 요청'],
            ].map(([k, l]) => (
              <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>
                {l}
              </button>
            ))}
          </div>
        }
      >
        <div className="sp-steps-sum">
          {SUPPLY_STEPS.map((s) => (
            <span key={s.k} className={'st-' + s.k}>
              {s.e} {s.l} <b>{counts[s.k]}</b>
            </span>
          ))}
        </div>
        {list.length === 0 && <p className="sp-empty">{filter === 'mine' ? '아직 내가 요청한 비품이 없어요.' : '요청된 비품이 없어요 · 필요한 게 있으면 위에서 요청해 주세요!'}</p>}
        <ul className="sp-list">
          {list.map((r) => {
            const st = stepOf(r.status)
            const idx = SUPPLY_STEPS.findIndex((s) => s.k === r.status)
            const mine = isMine(r)
            return (
              <li key={r.id} className={'sp-req st-' + r.status + (mine ? ' mine' : '')}>
                <div className="sp-req-top">
                  <b className="it">
                    {r.item} <small>×{r.qty}</small>
                  </b>
                  <button
                    className={'sp-badge st-' + r.status + (admin ? ' can' : '')}
                    disabled={busy === r.id || (admin && r.status === 'arrived')}
                    onClick={() => admin && r.status !== 'arrived' && advance(r, nextStep(r.status))}
                    title={admin ? (r.status === 'arrived' ? '도착완료' : `클릭 → [${stepOf(nextStep(r.status)).l}]`) : '관리부가 진행 상황을 바꿔요'}
                  >
                    {st.e} {st.l}
                    {admin && r.status !== 'arrived' && <em> ▸</em>}
                  </button>
                </div>
                {/* 3단계 진행 막대 */}
                <div className="sp-track">
                  {SUPPLY_STEPS.map((s, i) => (
                    <i key={s.k} className={i <= idx ? 'on' : ''} />
                  ))}
                </div>
                {r.note && <div className="sp-note">💬 {r.note}</div>}
                <div className="sp-meta">
                  <span>
                    {mine ? '🙋 내 요청' : r.by} · {md(r.at)}
                  </span>
                  {r.upAt > 0 && (
                    <span>
                      · {st.l} {md(r.upAt)}
                    </span>
                  )}
                  <span className="sp-acts">
                    {admin && r.status !== 'req' && (
                      <button disabled={busy === r.id} onClick={() => advance(r, prevStep(r.status))} title="이전 단계로 되돌리기">
                        ↶
                      </button>
                    )}
                    {((mine && r.status === 'req') || admin) && (
                      <button disabled={busy === r.id} onClick={() => cancel(r)} title={mine && r.status === 'req' ? '요청 취소' : '삭제'}>
                        ✕
                      </button>
                    )}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
        <p className="sp-hint">
          {admin ? '🔑 관리부: 상태 뱃지를 누르면 다음 단계로 바뀌고, 신청자에게 바로 알림이 가요. (↶ 되돌리기)' : '관리부가 상태를 바꾸면 내 화면에 알림이 떠요 · 도착한 택배는 주출입구 옆 📦 택배 보관함에!'}
        </p>
      </Section>
    </div>
  )
}

/* ═════════════════════ 📌 보드/공지 탭 ═════════════════════ */
export function BoardTab() {
  const me = useStore((s) => s.me)
  const admin = isAdminDept(me)
  return (
    <div className="sp-body">
      <AnnounceSec admin={admin} />
      <LeaveSec />
      <DdaySec admin={admin} me={me} />
      <NotionSec admin={admin} />
      <NotesSec admin={admin} me={me} />
    </div>
  )
}

function AnnounceSec({ admin }) {
  const a = useStore((s) => s.lastAnnouncement)
  return (
    <Section
      icon="📣"
      title="최근 전체 공지"
      right={
        admin && (
          <button className="sp-link" onClick={() => useStore.getState().set({ modal: 'announce' })}>
            + 공지 보내기
          </button>
        )
      }
    >
      {a ? (
        <div className="sp-ann">
          <p>{a.text}</p>
          <span>
            {a.sender} · {md(a.at)}
          </span>
        </div>
      ) : (
        <p className="sp-empty">아직 전체 공지가 없어요.</p>
      )}
    </Section>
  )
}

function DdaySec({ admin, me }) {
  const ddays = useStore((s) => s.ddays)
  const [edit, setEdit] = useState(null) // null | 'new' | 항목
  const [name, setName] = useState('')
  const [date, setDate] = useState(kstToday())
  const [busy, setBusy] = useState(false)
  const [all, setAll] = useState(false)
  const sorted = useMemo(
    () =>
      [...ddays]
        .map((p) => ({ ...p, d: ddayLabel(p.date) }))
        .sort((a, b) => (a.d.diff < 0) - (b.d.diff < 0) || (a.d.diff < 0 ? b.d.diff - a.d.diff : a.d.diff - b.d.diff)),
    [ddays]
  )
  const shown = all ? sorted : sorted.filter((p) => p.d.diff >= 0).slice(0, 5)
  const start = (p) => {
    if (!admin) return sysMsg(`🔒 ${ADMIN_ONLY_MSG}`)
    setEdit(p || 'new')
    setName(p ? p.name : '')
    setDate(p ? p.date : kstToday())
  }
  const save = async (e) => {
    e.preventDefault()
    if (!name.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date) || busy) return
    setBusy(true)
    try {
      await saveDday({ id: edit !== 'new' ? edit.id : null, name, date })
      sysMsg(`📅 ${me.name} ${me.title}님이 마감을 ${edit === 'new' ? '등록' : '수정'}했어요: ${name.trim()} (${ddayLabel(date).text})`)
      setEdit(null)
    } catch (e2) {
      fail(e2)
    }
    setBusy(false)
  }
  const del = (p) =>
    askConfirm({
      title: `🗑️ '${p.name}' 마감 일정을 지울까요?`,
      okText: '삭제',
      danger: true,
      onOk: () => removeDday(p).catch(fail),
    })
  return (
    <Section
      icon="📅"
      title="프로젝트 마감 D-Day"
      right={
        admin ? (
          <button className="sp-link" onClick={() => start(null)}>
            + 일정 등록
          </button>
        ) : (
          <span className="sp-lock">🔒 등록은 관리부</span>
        )
      }
    >
      {edit && (
        <form className="sp-form inline" onSubmit={save}>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="프로젝트명 (예: 과천 지식정보타운 설계 마감)" autoFocus />
          <div className="sp-row">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <button type="button" className="ghost small" onClick={() => setEdit(null)}>
              취소
            </button>
            <button className="go small" disabled={busy || !name.trim()}>
              {edit === 'new' ? '등록' : '저장'}
            </button>
          </div>
        </form>
      )}
      {shown.length === 0 && <p className="sp-empty">다가오는 마감이 없어요 🎉</p>}
      <ul className="sp-dday">
        {shown.map((p) => {
          const tone = p.d.diff < 0 ? 'past' : p.d.diff <= 3 ? 'hot' : p.d.diff <= 7 ? 'warm' : 'cool'
          return (
            <li key={p.id} className={tone}>
              <span className="dd">{p.d.text}</span>
              <span className="nm">
                <b>{p.name}</b>
                <small>{p.date.replace(/-/g, '.')}</small>
              </span>
              {admin && (
                <span className="sp-acts">
                  <button onClick={() => start(p)} title="수정">
                    ✏️
                  </button>
                  <button onClick={() => del(p)} title="삭제">
                    ✕
                  </button>
                </span>
              )}
            </li>
          )
        })}
      </ul>
      {sorted.length > 5 || sorted.some((p) => p.d.diff < 0) ? (
        <button className="sp-more" onClick={() => setAll(!all)}>
          {all ? '다가오는 일정만 보기' : `지난 일정 포함 전체 ${sorted.length}개 보기`}
        </button>
      ) : null}
    </Section>
  )
}

function NotionSec({ admin }) {
  const url = useStore((s) => s.notionUrl)
  const [edit, setEdit] = useState(false)
  const [v, setV] = useState('')
  const [busy, setBusy] = useState(false)
  let host = ''
  try {
    host = url ? new URL(url).hostname.replace(/^www\./, '') : ''
  } catch {}
  const save = async (e) => {
    e.preventDefault()
    const t = v.trim()
    if (!/^https?:\/\//.test(t)) return sysMsg('ℹ️ 링크는 http:// 또는 https:// 로 시작해야 해요.')
    setBusy(true)
    try {
      await saveNotionUrl(t)
      sysMsg('📌 노션 사내 공지·서식함 링크를 바꿨어요.')
      setEdit(false)
    } catch (e2) {
      fail(e2)
    }
    setBusy(false)
  }
  return (
    <Section
      icon="📌"
      title="사내 공지·서식함 (Notion)"
      right={
        admin && !edit ? (
          <button
            className="sp-link"
            onClick={() => {
              setV(url || '')
              setEdit(true)
            }}
          >
            ⚙️ 링크 수정
          </button>
        ) : null
      }
    >
      {edit ? (
        <form className="sp-form inline" onSubmit={save}>
          <input value={v} onChange={(e) => setV(e.target.value)} maxLength={500} placeholder="https://www.notion.so/..." autoFocus />
          <div className="sp-row end">
            <button type="button" className="ghost small" onClick={() => setEdit(false)}>
              취소
            </button>
            <button className="go small" disabled={busy}>
              저장
            </button>
          </div>
        </form>
      ) : (
        <button className="sp-notion" onClick={openNotion}>
          <span className="ic">N</span>
          <span className="tx">
            <b>노션 열기</b>
            <small>{host ? `${host} · 새 탭으로 열려요` : '아직 링크가 등록되지 않았어요'}</small>
          </span>
          <span className="arr">↗</span>
        </button>
      )}
    </Section>
  )
}

function NotesSec({ admin, me }) {
  const notes = useStore((s) => s.notes)
  const [text, setText] = useState('')
  const [color, setColor] = useState(NOTE_COLORS[0].c)
  const [anon, setAnon] = useState(false)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  const [more, setMore] = useState(false)
  const uid = myUid()
  const sorted = useMemo(() => [...notes].sort((a, b) => (b.at || 0) - (a.at || 0)), [notes])
  const shown = more ? sorted : sorted.slice(0, 8)
  const submit = async (e) => {
    e.preventDefault()
    const t = text.trim()
    if (!t || busy) return
    setBusy(true)
    try {
      await addNote({ text: t, color, anon })
      sysMsg(`📌 자유 게시판에 포스트잇을 붙였어요${anon ? ' (익명)' : ''}.`)
      setText('')
      setOpen(false)
    } catch (e2) {
      fail(e2)
    }
    setBusy(false)
  }
  const del = (n) =>
    askConfirm({
      title: '🗑️ 이 포스트잇을 뗄까요?',
      okText: '떼기',
      danger: true,
      onOk: () => deleteNote(n).catch(fail),
    })
  return (
    <Section
      icon="📝"
      title={`사내 자유 게시판 · ${notes.length}`}
      right={
        <button className="sp-link" onClick={() => setOpen(!open)}>
          {open ? '닫기' : '+ 포스트잇'}
        </button>
      }
    >
      {open && (
        <form className="sp-form inline" onSubmit={submit}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={60} rows={2} placeholder="자유롭게 남겨 주세요 (60자)" autoFocus style={{ background: color }} />
          <div className="sp-row">
            <div className="sp-colors">
              {NOTE_COLORS.map((c) => (
                <button type="button" key={c.c} className={color === c.c ? 'on' : ''} style={{ background: c.c }} onClick={() => setColor(c.c)} title={c.n} />
              ))}
            </div>
            <label className="sp-anon">
              <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} /> 익명
            </label>
            <button className="go small" disabled={busy || !text.trim()}>
              붙이기
            </button>
          </div>
        </form>
      )}
      {sorted.length === 0 && <p className="sp-empty">아직 포스트잇이 없어요. 첫 메모를 붙여 보세요!</p>}
      <div className="sp-notes">
        {shown.map((n) => {
          const canDel = admin || (n.authorId && n.authorId === uid)
          return (
            <div key={n.id} className="sp-pi" style={{ background: n.color }}>
              <p>{n.text}</p>
              <span>
                {noteAuthor(n)} · {n.at ? md(n.at) : ''}
              </span>
              {canDel && (
                <button onClick={() => del(n)} title="떼기">
                  ✕
                </button>
              )}
            </div>
          )
        })}
      </div>
      {sorted.length > 8 && (
        <button className="sp-more" onClick={() => setMore(!more)}>
          {more ? '접기' : `전체 ${sorted.length}개 보기`}
        </button>
      )}
      <button className="sp-more" onClick={() => useStore.getState().set({ modal: 'board' })}>
        🖼️ 코르크 보드 크게 보기
      </button>
    </Section>
  )
}

// 📅 v18 · 오늘 · 이번 주 연차 (전 직원 공개) + 연차 캘린더 열기
const SHORT = { annual: '연차', am: '오전 반차', pm: '오후 반차', quarter: '반반차', field: '외근', off: '휴무' }
function LeaveSec() {
  const leaves = useStore((s) => s.leaves)
  const today = kstToday()
  const week = useMemo(() => {
    // 오늘부터 7일 동안 평일 기준
    const out = []
    for (let i = 0; i < 7; i++) {
      const d = addDays(today, i)
      const w = new Date(d + 'T00:00:00Z').getUTCDay()
      if (w === 0 || w === 6) continue
      const list = leaves.filter((e) => e.from <= d && e.to >= d)
      if (HOLIDAYS[d] || list.length) out.push({ d, w, hol: HOLIDAYS[d], list })
    }
    return out.slice(0, 5)
  }, [leaves, today])
  const W = ['일', '월', '화', '수', '목', '금', '토']
  return (
    <Section
      icon="📅"
      title="연차 · 휴무"
      right={
        <button className="sp-link" onClick={() => useStore.getState().set({ modal: 'leaveCal' })}>
          캘린더 보기
        </button>
      }
    >
      {week.length === 0 && <p className="sp-empty">앞으로 일주일 동안 연차·휴무가 없어요.</p>}
      <ul className="sp-leave">
        {week.map((x) => (
          <li key={x.d} className={x.d === today ? 'today' : ''}>
            <span className="dt">
              {x.d === today ? '오늘' : `${Number(x.d.slice(5, 7))}/${Number(x.d.slice(8))}(${W[x.w]})`}
            </span>
            <span className="who">
              {x.hol && <i className="hol">🎌 {x.hol}</i>}
              {x.list.map((e) => (
                <i key={e.id} style={{ '--c': LEAVE_TYPES[e.type].color }}>
                  {e.type === 'off' ? `🏢 ${e.note || '회사 휴무'}` : `${e.name} ${SHORT[e.type]}`}
                </i>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  )
}
