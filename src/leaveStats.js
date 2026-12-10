// 📊 v17 · 연차 사용량 계산 (연차 캘린더 · 연간 누적표가 함께 사용)
//   연차 1 · 오전/오후 반차 0.5 · 반반차 0.25
//   주말 · 법정 공휴일 · 🏢 회사 휴무로 등록한 날은 빼고 셉니다.
//   1월 1일 ~ 12월 31일 기준으로 해마다 새로 시작(리셋)해요.
import { LEAVE_DAYS, addDays } from './people'
import { HOLIDAYS } from './holidays'

export const DEFAULT_QUOTA = 15 // 부여 연차를 따로 넣지 않은 직원의 기본값
export const FIRST_YEAR = 2027 // 누적 관리 시작 연도 (2026은 시범 운영으로만 표시)
const dow = (d) => new Date(d + 'T00:00:00Z').getUTCDay()

export function offDaysOf(leaves) {
  const off = new Set()
  for (const e of leaves) if (e.type === 'off') for (let d = e.from; d <= e.to; d = addDays(d, 1)) off.add(d)
  return off
}
export const isWorkday = (d, off) => dow(d) !== 0 && dow(d) !== 6 && !HOLIDAYS[d] && !off.has(d)

// 한 일정이 특정 기간(from~to)에 차감하는 일수
export function leaveDays(e, from, to, off) {
  const w = LEAVE_DAYS[e.type]
  if (!w) return 0
  let n = 0
  const s = e.from < from ? from : e.from
  const t = e.to > to ? to : e.to
  for (let d = s; d <= t; d = addDays(d, 1)) if (isWorkday(d, off)) n += w
  return n
}

// 연도별 직원 사용량 { 이름: { days, annual, half, quarter, months[12] } }
export function yearUsage(leaves, year) {
  const off = offDaysOf(leaves)
  const from = `${year}-01-01`
  const to = `${year}-12-31`
  const u = {}
  for (const e of leaves) {
    if (!LEAVE_DAYS[e.type] || e.to < from || e.from > to) continue
    const r = (u[e.name] ||= { days: 0, annual: 0, half: 0, quarter: 0, months: Array(12).fill(0) })
    const s = e.from < from ? from : e.from
    const t = e.to > to ? to : e.to
    for (let d = s; d <= t; d = addDays(d, 1)) {
      if (!isWorkday(d, off)) continue
      const w = LEAVE_DAYS[e.type]
      r.days += w
      r.months[Number(d.slice(5, 7)) - 1] += w
      if (e.type === 'annual') r.annual++
      else if (e.type === 'quarter') r.quarter++
      else r.half++
    }
  }
  return u
}
export const fmtDays = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/0+$/, '').replace(/\.$/, ''))
export const quotaOf = (quotas, year, name) => {
  const q = quotas && quotas[year] && quotas[year][name]
  return typeof q === 'number' ? q : DEFAULT_QUOTA
}
