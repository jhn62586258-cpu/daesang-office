// 📅 v16 · 관리부 전용 연차 캘린더 (노션 캘린더처럼 월 단위로 보기 · 날짜 칸을 눌러 바로 등록)
//   🗓️ 근태·생일 관리 창의 첫 번째 탭으로 열려요. (관리부가 아니면 창 자체가 잠겨 있어요)
import { useMemo, useState } from 'react'
import { useStore } from './store'
import { seats } from './layout'
import { kstToday } from './notes'
import { LEAVE_TYPES, LEAVE_DAYS, saveLeave, removeLeave, addDays } from './people'
import { HOLIDAYS } from './holidays'
import { sysMsg, askConfirm } from './UI'
import { yearUsage, quotaOf, fmtDays, leaveDays, offDaysOf } from './leaveStats'

const WEEK = ['일', '월', '화', '수', '목', '금', '토']
const TYPE_ORDER = ['annual', 'am', 'pm', 'quarter', 'field', 'off']
const short = { annual: '연차', am: '오전 반차', pm: '오후 반차', quarter: '반반차', field: '외근', off: '휴무' }
const ym = (d) => d.slice(0, 7)
const dow = (d) => new Date(d + 'T00:00:00Z').getUTCDay()
const isWorkday = (d, offDays) => dow(d) !== 0 && dow(d) !== 6 && !HOLIDAYS[d] && !offDays.has(d)

// readOnly: 일반 직원용 보기 전용 (등록·수정 불가 · 사용량은 내 것만)
export default function LeaveCalendar({ pick, readOnly = false }) {
  const me = useStore((s) => s.me)
  const leaves = useStore((s) => s.leaves)
  const quotas = useStore((s) => s.leaveQuota)
  const today = kstToday()
  const [month, setMonth] = useState(pick ? pick.month : ym(today)) // 'YYYY-MM'
  const [form, setForm] = useState(null) // { id?, name, type, from, to, note }
  const [who, setWho] = useState(pick ? pick.who : '') // 사람 필터
  const [busy, setBusy] = useState(false)
  const names = seats.map((s) => s.name)
  const titleOf = (n) => (seats.find((s) => s.name === n) || {}).title || ''

  // 이번 달 6주 칸 (일요일 시작)
  const days = useMemo(() => {
    const first = month + '-01'
    const start = addDays(first, -dow(first))
    return Array.from({ length: 42 }, (_, i) => addDays(start, i))
  }, [month])
  const lastRow = days.slice(35).every((d) => ym(d) !== month) ? 35 : 42
  const shown = useMemo(() => leaves.filter((e) => !who || e.name === who || e.type === 'off'), [leaves, who])
  const byDay = useMemo(() => {
    const m = {}
    for (const e of shown) {
      if (e.to < days[0] || e.from > days[lastRow - 1]) continue
      for (let d = e.from < days[0] ? days[0] : e.from; d <= e.to && d <= days[lastRow - 1]; d = addDays(d, 1)) {
        // 주말·공휴일에는 연차를 굳이 그리지 않음 (회사 휴무는 그대로)
        if (e.type !== 'off' && e.type !== 'field' && (dow(d) === 0 || dow(d) === 6 || HOLIDAYS[d])) continue
        ;(m[d] ||= []).push(e)
      }
    }
    for (const d in m) m[d].sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || a.name.localeCompare(b.name))
    return m
  }, [shown, days, lastRow])

  // 이번 달 사람별 사용 일수 (평일 · 공휴일·회사 휴무 제외)
  const usage = useMemo(() => {
    const off = new Set()
    for (const e of leaves) if (e.type === 'off') for (let d = e.from; d <= e.to; d = addDays(d, 1)) off.add(d)
    const u = {}
    for (const e of leaves) {
      if (!LEAVE_DAYS[e.type]) continue
      for (let d = e.from; d <= e.to; d = addDays(d, 1)) if (ym(d) === month && isWorkday(d, off)) u[e.name] = (u[e.name] || 0) + LEAVE_DAYS[e.type]
    }
    return Object.entries(u).sort((a, b) => b[1] - a[1])
  }, [leaves, month])
  const yearOfView = month.slice(0, 4)
  const yUse = useMemo(() => yearUsage(leaves, yearOfView), [leaves, yearOfView])

  const move = (n) => {
    const [y, m] = month.split('-').map(Number)
    const d = new Date(Date.UTC(y, m - 1 + n, 1))
    setMonth(d.toISOString().slice(0, 7))
  }
  const openNew = (d) => !readOnly && setForm({ name: who || names[0], type: 'annual', from: d, to: d, note: '' })
  const openEdit = (e, ev) => {
    ev.stopPropagation()
    if (readOnly) return
    setForm({ ...e })
  }
  const save = async (ev) => {
    ev.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      await saveLeave(form)
      sysMsg(`📅 ${form.type === 'off' ? '회사 휴무' : `${form.name} ${titleOf(form.name)}님 ${short[form.type]}`} 일정을 ${form.id ? '수정' : '등록'}했어요 (${form.from}${form.to !== form.from ? ` ~ ${form.to}` : ''})`)
      setForm(null)
    } catch (e) {
      console.warn(e)
      sysMsg('⚠️ 저장하지 못했어요. (Firebase 보안 규칙을 확인해 주세요)')
    }
    setBusy(false)
  }
  const del = () =>
    askConfirm({
      title: `🗑️ ${form.type === 'off' ? '회사 휴무' : `${form.name}님 ${short[form.type]}`} 일정을 지울까요?`,
      okText: '삭제',
      danger: true,
      onOk: async () => {
        await removeLeave(form.id)
        setForm(null)
      },
    })
  const [y, m] = month.split('-').map(Number)
  return (
    <div className="lc">
      <div className="lc-bar">
        <b className="lc-title">
          {y}년 {m}월
        </b>
        <select value={who} onChange={(e) => setWho(e.target.value)} title="사람별로 보기">
          <option value="">👥 전체 직원</option>
          {names.map((n) => (
            <option key={n} value={n}>
              {n} {titleOf(n)}
            </option>
          ))}
        </select>
        <span className="lc-nav">
          <button onClick={() => setMonth(ym(today))}>오늘</button>
          <button onClick={() => move(-1)} aria-label="이전 달">
            ‹
          </button>
          <button onClick={() => move(1)} aria-label="다음 달">
            ›
          </button>
        </span>
        {readOnly ? (
          <span className="lc-ro">👀 보기 전용 · 등록·수정은 관리부</span>
        ) : (
          <button className="go small" onClick={() => openNew(month === ym(today) ? today : month + '-01')}>
            + 새로 만들기
          </button>
        )}
      </div>
      <div className="lc-legend">
        {TYPE_ORDER.map((k) => (
          <span key={k}>
            <i style={{ background: LEAVE_TYPES[k].color }} /> {short[k]}
          </span>
        ))}
        <span>
          <i style={{ background: '#fa5252' }} /> 공휴일
        </span>
      </div>
      <div className="lc-grid">
        {WEEK.map((w, i) => (
          <div key={w} className={'lc-wd' + (i === 0 ? ' sun' : i === 6 ? ' sat' : '')}>
            {w}
          </div>
        ))}
        {days.slice(0, lastRow).map((d) => {
          const out = ym(d) !== month
          const wk = dow(d)
          const hol = HOLIDAYS[d]
          const list = byDay[d] || []
          const dd = Number(d.slice(8))
          return (
            <div key={d} className={'lc-day' + (list.length > 4 ? ' dense' : '') + (out ? ' out' : '') + (wk === 0 || wk === 6 ? ' wkend' : '') + (d === today ? ' today' : '') + (hol ? ' hol' : '')} onClick={() => openNew(d)} title={readOnly ? '' : '눌러서 이 날짜에 일정 등록'} data-ro={readOnly ? '1' : undefined}>
              <div className="lc-num">
                <span>{dd === 1 ? `${Number(d.slice(5, 7))}월 1일` : dd}</span>
              </div>
              {hol && <div className="lc-hol">{hol}</div>}
              {/* v21.4: '+N명 더'로 접지 않고 전원 표시 (5명 이상이면 칸 높이가 늘어나고 글씨를 조금 촘촘하게) */}
              {list.map((e) => (
                <button key={e.id} className={'lc-ev t-' + e.type} style={{ '--c': LEAVE_TYPES[e.type].color }} onClick={(ev) => openEdit(e, ev)} title={`${e.type === 'off' ? '' : `${e.name} ${titleOf(e.name)} · `}${LEAVE_TYPES[e.type].l}${e.note ? ` · ${e.note}` : ''}\n${e.from}${e.to !== e.from ? ` ~ ${e.to}` : ''} · 등록 ${e.by}`}>
                  {e.type === 'off' ? `🏢 ${e.note || '회사 휴무'}` : `${e.name} (${short[e.type]})`}
                </button>
              ))}
            </div>
          )
        })}
      </div>
      {readOnly ? <MyUsage me={me} leaves={leaves} quotas={quotas} month={month} /> : (
      <div className="lc-usage">
        <b>📊 {m}월 사용</b>
        {usage.length === 0 ? (
          <span className="dim">이번 달 등록된 연차가 없어요</span>
        ) : (
          usage.map(([n, v]) => (
            <button key={n} className={who === n ? 'on' : ''} onClick={() => setWho(who === n ? '' : n)} title="눌러서 이 사람만 보기">
              {n} <em>{fmtDays(v)}일</em>
              <small>
                {' '}
                · {yearOfView} 누적 {fmtDays((yUse[n] || { days: 0 }).days)}/{fmtDays(quotaOf(quotas, yearOfView, n))}
              </small>
            </button>
          ))
        )}
        <span className="dim lc-note">연차 1 · 반차 0.5 · 반반차 0.25 (주말·공휴일·회사 휴무 제외)</span>
      </div>
      )}
      {form && (
        <div className="lc-form-bg" onMouseDown={(e) => e.target === e.currentTarget && setForm(null)}>
          <form className="lc-form" onSubmit={save}>
            <h3>{form.id ? '✏️ 일정 수정' : '📅 새 일정'}</h3>
            <div className="lc-types">
              {TYPE_ORDER.map((k) => (
                <button type="button" key={k} className={form.type === k ? 'on' : ''} style={{ '--c': LEAVE_TYPES[k].color }} onClick={() => setForm({ ...form, type: k })}>
                  {LEAVE_TYPES[k].e} {short[k]}
                </button>
              ))}
            </div>
            {form.type !== 'off' && (
              <label>
                직원
                <select value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}>
                  {seats.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name} {s.title} · {s.dept}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="lc-dates">
              <label>
                시작일
                <input type="date" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value, to: form.to < e.target.value ? e.target.value : form.to })} required />
              </label>
              <span>~</span>
              <label>
                마지막 날
                <input type="date" value={form.to} min={form.from} onChange={(e) => setForm({ ...form, to: e.target.value })} required />
              </label>
            </div>
            <label>
              {form.type === 'field' ? '행선지' : form.type === 'off' ? '휴무 이름' : '메모 (선택)'}
              <input value={form.note || ''} maxLength={30} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder={form.type === 'field' ? '예: 과천 현장' : form.type === 'off' ? '예: 창립기념일' : '예: 가족 여행'} />
            </label>
            {form.type !== 'off' && LEAVE_DAYS[form.type] && <FormQuota form={form} leaves={leaves} quotas={quotas} />}
            <p className="dim">오늘이 포함된 일정은 책상 팻말·이름표·인원 현황에도 자동으로 표시돼요. (근태 탭에서 직접 바꾼 상태가 있으면 그게 우선)</p>
            <div className="sheet-foot">
              {form.id && (
                <button type="button" className="ghost danger" onClick={del}>
                  🗑️ 삭제
                </button>
              )}
              <button type="button" className="ghost" onClick={() => setForm(null)}>
                취소
              </button>
              <button className="go small" disabled={busy}>
                {form.id ? '저장' : '등록'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

// 등록 전에 이 직원의 올해 누적 → 등록 후 누적 · 잔여 미리보기
function FormQuota({ form, leaves, quotas }) {
  const year = form.from.slice(0, 4)
  const others = leaves.filter((e) => e.id !== form.id)
  const before = (yearUsage(others, year)[form.name] || { days: 0 }).days
  const add = leaveDays(form, `${year}-01-01`, `${year}-12-31`, offDaysOf(leaves))
  const q = quotaOf(quotas, year, form.name)
  const after = before + add
  return (
    <div className={'lc-quota' + (after > q ? ' over' : q - after <= 2 ? ' low' : '')}>
      📊 {form.name}님 {year}년 누적 <b>{fmtDays(before)}일</b> → 이 일정 <b>+{fmtDays(add)}일</b> → <b>{fmtDays(after)}</b> / {fmtDays(q)}일
      <span> (잔여 {fmtDays(q - after)}일)</span>
    </div>
  )
}

// 👤 직원용: 내 이번 달 · 올해 누적 연차만 보여 줌 (다른 사람 사용량은 관리부만)
function MyUsage({ me, leaves, quotas, month }) {
  if (!me) return null
  const year = month.slice(0, 4)
  const mine = leaves.filter((e) => e.name === me.name)
  const y = (yearUsage(mine.concat(leaves.filter((e) => e.type === 'off')), year)[me.name] || { days: 0, months: Array(12).fill(0) })
  const q = quotaOf(quotas, year, me.name)
  const m = y.months[Number(month.slice(5, 7)) - 1] || 0
  const left = q - y.days
  return (
    <div className={'lc-usage mine' + (left < 0 ? ' over' : left <= 2 ? ' low' : '')}>
      <b>🙋 내 연차</b>
      <span>
        {Number(month.slice(5, 7))}월 사용 <em>{fmtDays(m)}일</em>
      </span>
      <span>
        {year}년 누적 <em>{fmtDays(y.days)}일</em> / 부여 {fmtDays(q)}일
      </span>
      <span>
        잔여 <em className="left">{fmtDays(left)}일</em>
      </span>
      <span className="dim lc-note">예정된 연차 포함 · 1월 1일에 새로 시작 · 숫자가 다르면 관리부에 문의해 주세요</span>
    </div>
  )
}
