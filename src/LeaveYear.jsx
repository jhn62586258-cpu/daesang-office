// 📊 v17 · 관리부 전용 연간 연차 누적표
//   직원별 부여 · 사용 · 잔여를 한눈에 · 1월 1일마다 새 연도로 리셋 (2027년부터 관리, 2026년은 시범)
import { useMemo, useState } from 'react'
import { useStore } from './store'
import { seats } from './layout'
import { kstToday } from './notes'
import { saveQuota } from './people'
import { sysMsg } from './UI'
import { yearUsage, quotaOf, fmtDays, DEFAULT_QUOTA, FIRST_YEAR } from './leaveStats'

const MONTHS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']

export default function LeaveYear({ onPick }) {
  const leaves = useStore((s) => s.leaves)
  const quotas = useStore((s) => s.leaveQuota)
  const thisYear = Number(kstToday().slice(0, 4))
  const years = useMemo(() => {
    const ys = [2026]
    for (let y = FIRST_YEAR; y <= Math.max(FIRST_YEAR, thisYear) + 1; y++) ys.push(y)
    return ys
  }, [thisYear])
  const [year, setYear] = useState(Math.max(FIRST_YEAR, thisYear))
  const [sort, setSort] = useState('dept') // dept | used | left
  const [busy, setBusy] = useState(null)
  const usage = useMemo(() => yearUsage(leaves, year), [leaves, year])
  const rows = useMemo(() => {
    const r = seats.map((s) => {
      const u = usage[s.name] || { days: 0, annual: 0, half: 0, quarter: 0, months: Array(12).fill(0) }
      const q = quotaOf(quotas, year, s.name)
      return { ...s, u, q, left: q - u.days }
    })
    if (sort === 'used') r.sort((a, b) => b.u.days - a.u.days)
    if (sort === 'left') r.sort((a, b) => a.left - b.left)
    return r
  }, [usage, quotas, year, sort])
  const total = rows.reduce((a, r) => ({ q: a.q + r.q, u: a.u + r.u.days }), { q: 0, u: 0 })
  const curMonth = year === thisYear ? Number(kstToday().slice(5, 7)) - 1 : year < thisYear ? 11 : -1
  const setQ = async (name, v) => {
    if (v === '' || isNaN(Number(v))) return
    setBusy(name)
    try {
      await saveQuota(year, name, v)
    } catch (e) {
      console.warn(e)
      sysMsg('⚠️ 저장하지 못했어요. (Firebase 보안 규칙을 확인해 주세요)')
    }
    setBusy(null)
  }
  let lastDept = null
  return (
    <div className="ly">
      <div className="ly-bar">
        <div className="ly-years">
          {years.map((y) => (
            <button key={y} className={year === y ? 'on' : ''} onClick={() => setYear(y)}>
              {y}년{y < FIRST_YEAR ? ' (시범)' : ''}
            </button>
          ))}
        </div>
        <div className="ly-sort">
          {[
            ['dept', '부서순'],
            ['used', '많이 쓴 순'],
            ['left', '잔여 적은 순'],
          ].map(([k, l]) => (
            <button key={k} className={sort === k ? 'on' : ''} onClick={() => setSort(k)}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <div className="ly-sum">
        <span>
          📅 기준 기간 <b>{year}.01.01 ~ {year}.12.31</b> {year === thisYear ? '(올해)' : year > thisYear ? '(예정 일정 포함)' : ''}
        </span>
        <span>
          전체 사용 <b>{fmtDays(total.u)}일</b> / 부여 {fmtDays(total.q)}일
        </span>
        <span className="dim">부여 칸을 바꾸면 바로 저장돼요 · 비워 두면 기본 {DEFAULT_QUOTA}일 · 1월 1일에 새 연도로 리셋</span>
      </div>
      <div className="ly-scroll">
        <table className="ly-table">
          <thead>
            <tr>
              <th className="nm">직원</th>
              <th>부여</th>
              <th>사용</th>
              <th>잔여</th>
              <th className="bar">사용률</th>
              <th className="bk">연차 · 반차 · 반반차</th>
              {MONTHS.map((m, i) => (
                <th key={m} className={'mo' + (i === curMonth ? ' cur' : '')}>
                  {m}월
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const head = sort === 'dept' && r.dept !== lastDept
              lastDept = r.dept
              const pct = r.q > 0 ? Math.min(100, (r.u.days / r.q) * 100) : 0
              const tone = r.left < 0 ? 'over' : r.left <= 2 ? 'low' : ''
              return [
                head && (
                  <tr key={'h' + r.dept} className="ly-dept">
                    <td colSpan={18}>{r.dept}</td>
                  </tr>
                ),
                <tr key={r.name} className={tone}>
                  <td className="nm">
                    <button className="ly-name" onClick={() => onPick && onPick(r.name, year)} title="연차 캘린더에서 이 직원 일정 보기">
                      {r.name} <small>{r.title}</small>
                    </button>
                  </td>
                  <td>
                    <input
                      key={year + r.name + r.q}
                      className="ly-q"
                      type="number"
                      min={0}
                      max={60}
                      step={0.5}
                      defaultValue={r.q}
                      disabled={busy === r.name}
                      onBlur={(e) => Number(e.target.value) !== r.q && setQ(r.name, e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    />
                  </td>
                  <td className="num">
                    <b>{fmtDays(r.u.days)}</b>
                  </td>
                  <td className={'num left ' + tone}>{fmtDays(r.left)}</td>
                  <td className="bar">
                    <div className="ly-bar-bg">
                      <i style={{ width: pct + '%' }} />
                    </div>
                  </td>
                  <td className="bk">
                    {r.u.annual}회 · {r.u.half}회 · {r.u.quarter}회
                  </td>
                  {r.u.months.map((v, i) => (
                    <td key={i} className={'mo' + (v ? ' has' : '') + (i === curMonth ? ' cur' : '')}>
                      {v ? fmtDays(v) : ''}
                    </td>
                  ))}
                </tr>,
              ]
            })}
          </tbody>
        </table>
      </div>
      <p className="ly-foot dim">
        사용 일수 = 연차 1 · 반차 0.5 · 반반차 0.25 (주말·공휴일·회사 휴무 제외) · 앞으로 예정된 일정도 포함해서 계산해요 · 🔴 부여 초과 · 🟠 잔여 2일 이하
      </p>
    </div>
  )
}
