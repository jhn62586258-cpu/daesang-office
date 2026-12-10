// 📐 v21 · 설계용역 현황판 데이터 (Firebase Realtime Database)
//   /projects/{id}
//     { name, client(발주처), start, end, periodNote(기간 비고), amount(백만원), amountNote(금액 비고: '1차수 448'·'총차'),
//       partners, engineer(책임기술자·담당PM), status(진행상황·비고),
//       phases: [{ label, start, payLabel, payDate, payAmount, end, amount, memo, startDone, payDone, endDone(완료·청구/수령 체크) }],
//       amendments: [{ no, date, memo }],
//       isDeleted, createdAt, createdBy, updatedAt, updatedBy, deletedAt?, deletedBy? }
//   /projects_history/{id}/{저장시각}   저장할 때마다 그때 내용을 통째로 남기는 변경 기록 (추가만 가능)
//
//   🛡️ 데이터 보호
//     · [삭제]는 isDeleted: true 로 숨기기만 해요 (DB 규칙에서도 완전 삭제를 막아 둠)
//     · 저장할 때마다 변경 기록이 쌓여서 실수로 덮어써도 이전 내용을 되살릴 수 있어요
//     · [엑셀(CSV) 백업 다운로드]로 언제든 컴퓨터에 내려받기
import { useStore } from './store'
import { dbOn, dbSet, newKey } from './db'

const DATE = /^\d{4}-\d{2}-\d{2}$/
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '')
const date = (v) => (typeof v === 'string' && DATE.test(v) ? v : '')
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && isFinite(Number(v.replace(/,/g, ''))) ? Number(v.replace(/,/g, '')) : null)
const list = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map((k) => v[k]) : [])

// v21.1: 모든 차수의 중간 단계 이름을 '선금'으로 통일 (이미 '상환/기성'으로 저장된 기존 데이터도 '선금'으로 표시·백업)
const payName = (v) => { const t = str(v, 20).trim(); return !t || t === '상환/기성' ? '선금' : t }
export const newPhase = (n) => ({ label: `${n}차수`, start: '', payLabel: '선금', payDate: '', payAmount: null, end: '', amount: null, memo: '' })

function clean(id, v) {
  if (!v || typeof v !== 'object' || !str(v.name, 60).trim()) return null
  return {
    id,
    name: str(v.name, 60),
    client: str(v.client, 40),
    start: date(v.start),
    end: date(v.end),
    periodNote: str(v.periodNote, 30),
    amount: num(v.amount),
    amountNote: str(v.amountNote, 30),
    partners: str(v.partners, 100),
    engineer: str(v.engineer, 30),
    status: str(v.status, 100),
    phases: list(v.phases)
      .filter((p) => p && typeof p === 'object')
      .map((p, i) => ({ label: str(p.label, 20) || `${i + 1}차수`, start: date(p.start), payLabel: payName(p.payLabel), payDate: date(p.payDate), payAmount: num(p.payAmount), end: date(p.end), amount: num(p.amount), memo: str(p.memo, 100), startDone: p.startDone === true, payDone: p.payDone === true, endDone: p.endDone === true })),
    amendments: list(v.amendments)
      .filter((a) => a && typeof a === 'object')
      .map((a, i) => ({ no: Math.max(1, Math.min(99, num(a.no) || i + 1)), date: date(a.date), memo: str(a.memo, 100) })),
    isDeleted: v.isDeleted === true,
    createdAt: num(v.createdAt) || 0,
    createdBy: str(v.createdBy, 30),
    updatedAt: num(v.updatedAt) || 0,
    updatedBy: str(v.updatedBy, 30),
    deletedAt: num(v.deletedAt) || 0,
    deletedBy: str(v.deletedBy, 30),
  }
}

// 저장용 (빈 값 정리 · Firebase는 undefined를 못 받음)
function toDb(p) {
  const n = (x) => (x === null || x === undefined || x === '' ? null : Number(x))
  const o = {
    name: p.name.trim().slice(0, 60),
    client: (p.client || '').slice(0, 40),
    start: p.start || '',
    end: p.end || '',
    periodNote: (p.periodNote || '').slice(0, 30),
    amount: n(p.amount),
    amountNote: (p.amountNote || '').slice(0, 30),
    partners: (p.partners || '').slice(0, 100),
    engineer: (p.engineer || '').slice(0, 30),
    status: (p.status || '').slice(0, 100),
    phases: (p.phases || []).map((x) => ({ label: x.label || '', start: x.start || '', payLabel: x.payLabel || '', payDate: x.payDate || '', payAmount: n(x.payAmount), end: x.end || '', amount: n(x.amount), memo: (x.memo || '').slice(0, 100), startDone: !!x.startDone, payDone: !!x.payDone, endDone: !!x.endDone })),
    amendments: (p.amendments || []).map((a) => ({ no: Number(a.no) || 1, date: a.date || '', memo: (a.memo || '').slice(0, 100) })),
    isDeleted: !!p.isDeleted,
    createdAt: p.createdAt || Date.now(),
    createdBy: p.createdBy || '',
    updatedAt: Date.now(),
    updatedBy: meLabel(),
  }
  if (p.isDeleted) {
    o.deletedAt = p.deletedAt || Date.now()
    o.deletedBy = p.deletedBy || meLabel()
  }
  // null 값은 저장하지 않음
  for (const k of Object.keys(o)) if (o[k] === null) delete o[k]
  o.phases.forEach((x) => Object.keys(x).forEach((k) => x[k] === null && delete x[k]))
  return o
}
const meLabel = () => {
  const m = useStore.getState().me
  return m ? `${m.name} ${m.title || ''}`.trim().slice(0, 30) : ''
}

export async function saveProject(p) {
  const id = p.id || newKey()
  const rec = toDb({ ...p, createdBy: p.createdBy || meLabel() })
  await dbSet(`projects/${id}`, rec)
  // 변경 기록 (되살리기용)
  await dbSet(`projects_history/${id}/${rec.updatedAt}`, rec).catch((e) => console.warn('[projects] 기록 저장 실패', e))
  return id
}
export const softDelete = (p) => saveProject({ ...p, isDeleted: true, deletedAt: Date.now(), deletedBy: meLabel() })
export const restoreProject = (p) => saveProject({ ...p, isDeleted: false, deletedAt: 0, deletedBy: '' })

// 📋 기본 설계용역 8건 (화이트보드 기준) · 고정 id라 여러 명이 동시에 열어도 중복으로 생기지 않아요
//   · 접속 시 DB에 없는 기본 용역만 자동으로 채움 (이미 있는 건 · 숨긴 건은 건드리지 않음)
//   · 목록의 [📋 기본 8건 채우기] 버튼으로도 한 번에 등록 가능
const ph = (n, amount) => ({ ...newPhase(n), amount: amount ?? null })
const twoPhases = (first) => [ph(1, first), ph(2)]
const SEEDS = [
  { id: 'seed_B540', name: '23-D-00부대 설계용역 (B540)', start: '2023-04-03', end: '2027-06-30', amount: 887, partners: '씨에이, 한양, 한국종합', engineer: '변소영', status: '공기연장, 수정계약(6차)', phases: twoPhases(), amendments: [1, 2, 3, 4, 5, 6].map((no) => ({ no, date: '', memo: '' })) },
  { id: 'seed_C011', name: '25-M-00연대 초과창고 신축 등 13건 설계용역 (C011)', client: '해병1사단', start: '2025-04-25', end: '2027-03-20', amount: 616, amountNote: '1차수 448', engineer: '변소영', status: '공기연장', phases: twoPhases(448) },
  { id: 'seed_B605', name: '25-B605', start: '2024-12-26', end: '2027-01-25', amount: 523, amountNote: '1차수 249', engineer: '변소영', phases: twoPhases(249) },
  { id: 'seed_B501', name: '26-B501', start: '2026-04-03', end: '2026-11-02', periodNote: '(12.31)', amount: 256, amountNote: '총차', engineer: '변소영', phases: [ph(1)] },
  { id: 'seed_A141', name: '성당 신축 (26062, A141, B552)', start: '2026-05-08', end: '2027-05-07', amount: 228, amountNote: '총차', engineer: '변소영', status: '고시미만', phases: [ph(1)] },
  { id: 'seed_D017', name: '25-F-장비자재통합저장고 신축 등 (3건 설계용역 D017)', client: '8전비', start: '2025-06-12', end: '2026-09-11', amount: 441, amountNote: '1차수 259', engineer: '박', phases: twoPhases(259) },
  { id: 'seed_B527', name: '25-D-00부대 설계용역 (B527)', client: '시설본부', start: '2025-06-23', end: '2026-12-31', amount: 1018, amountNote: '1차수 724', engineer: '박', status: '공기연장 (9/28)', phases: twoPhases(724) },
  { id: 'seed_B572', name: '25-D-00부대 설계용역 (B572)', client: '시설본부', start: '2025-07-14', end: '2027-05-04', amount: 661, amountNote: '1차수 344', engineer: '박', phases: twoPhases(344) },
].map((x) => ({ amendments: [], createdBy: '기본 등록', ...x }))
export const SEED_COUNT = SEEDS.length

// DB에 아예 없는 기본 용역 / 숨겨진 기본 용역
export const seedState = (projects) => {
  const byId = Object.fromEntries(projects.map((p) => [p.id, p]))
  return { missing: SEEDS.filter((s) => !byId[s.id]).length, hidden: SEEDS.filter((s) => byId[s.id]?.isDeleted).length }
}
// 없는 것만 새로 등록 (restoreHidden이면 숨긴 기본 용역도 다시 꺼냄) → 등록·복구한 개수
export async function fillSeeds(existing, { restoreHidden = false } = {}) {
  let n = 0
  for (const s of SEEDS) {
    const cur = existing[s.id]
    if (!cur) {
      await saveProject(s)
      n++
    } else if (s.id === 'seed_B540' && cur.createdBy === '샘플' && cur.name === 'B540') {
      // v21 첫 샘플(이름 'B540')은 내용은 그대로 두고 이름만 화이트보드 정식 명칭으로
      const c = clean(s.id, cur)
      if (c) await saveProject({ ...c, name: s.name })
    } else if (restoreHidden && cur.isDeleted === true) {
      const c = clean(s.id, cur)
      if (c) (await restoreProject(c), n++)
    }
  }
  return n
}

let started = false
export function initProjects() {
  if (started) return
  started = true
  let checked = false
  dbOn('projects', (v) => {
    const all = Object.entries(v || {})
      .map(([id, p]) => clean(id, p))
      .filter(Boolean)
      .sort((a, b) => (b.start || '').localeCompare(a.start || '') || a.name.localeCompare(b.name))
    useStore.getState().set({ projects: all, projectsLoaded: true })
    // 첫 응답에서 한 번만: DB에 없는 기본 용역 자동 등록 (B540만 있어도 나머지 7건이 채워짐)
    if (!checked) {
      checked = true
      fillSeeds(v || {})
        .then((n) => n && console.info(`[projects] 기본 설계용역 ${n}건 자동 등록`))
        .catch((e) => console.warn('[projects] 기본 용역 등록 실패', e))
    }
  }, {
    // 읽기 실패(권한·네트워크)를 '비어 있음'으로 착각해 기본 용역을 덮어쓰지 않도록 오류는 따로 처리
    onError: (e) => console.warn('[projects] 현황판을 불러오지 못했어요 (Firebase 보안 규칙 게시 여부를 확인해 주세요)', e),
  })
}

/* ───────── 표시용 ───────── */
export const shortDate = (d) => (d ? `'${d.slice(2, 4)}.${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))}` : '')
export const periodText = (p) => (p.start || p.end ? `${shortDate(p.start) || '?'} ~ ${shortDate(p.end) || '?'}${p.periodNote ? ' ' + p.periodNote : ''}` : '')
export const amountText = (p) => (p.amount === null || p.amount === undefined || p.amount === '' ? '' : money(p.amount) + (p.amountNote ? ` (${p.amountNote})` : ''))
export const money = (v) => (v === null || v === undefined || v === '' ? '' : Number(v).toLocaleString('ko-KR'))

/* ───────── ⏰ v21.3 일정 계산 (착수 · 선금 · 준공 + 완료 체크) ───────── */
const DAY = 864e5
export const dday = (d, today) => Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / DAY)
export const ddayText = (n) => (n === 0 ? 'D-DAY' : n > 0 ? `D-${n}` : `D+${-n}`)
const shortPhase = (label) => label.replace(/차수$/, '차')
// 용역 하나의 모든 단계 (순서대로)
export function projectSteps(p) {
  const out = []
  p.phases.forEach((ph, i) => {
    const s = shortPhase(ph.label)
    out.push({ phase: i, key: 'start', name: `${s} 착수`, date: ph.start, done: !!ph.startDone })
    out.push({ phase: i, key: 'pay', name: `${s} ${ph.payLabel || '선금'}`, date: ph.payDate, done: !!ph.payDone })
    out.push({ phase: i, key: 'end', name: `${s} 준공`, date: ph.end, done: !!ph.endDone })
  })
  return out
}
// 목록 '진행상황' 자동 표시: 지난 날짜인데 미완료 → 확인필요(빨강) / 다음 예정 단계 D-n (30일 이내 주황)
export function progressOf(p, today) {
  const st = projectSteps(p)
  if (!st.length) return { kind: 'none', text: '단계 없음' }
  const late = st.filter((x) => x.date && !x.done && x.date < today).sort((a, b) => a.date.localeCompare(b.date))
  if (late.length) {
    const x = late[0]
    return { kind: 'late', text: `확인필요 · ${x.name} ${ddayText(dday(x.date, today))}`, step: x, more: late.length - 1, sortKey: -1e6 + dday(x.date, today) }
  }
  const next = st.filter((x) => x.date && !x.done && x.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0]
  if (next) {
    const n = dday(next.date, today)
    return { kind: n <= 30 ? 'soon' : 'next', text: `${next.name} ${ddayText(n)}`, step: next, sortKey: n }
  }
  if (st.every((x) => x.done)) return { kind: 'done', text: '전 단계 완료', sortKey: 1e6 }
  return { kind: 'none', text: '일정 미입력', sortKey: 1e6 - 1 }
}
// 다가오는 일정 (D-limit 이내 · 미완료) + 지났는데 미완료 → 날짜순
export function upcomingSteps(projects, today, limit = 30) {
  const out = []
  for (const p of projects) {
    if (p.isDeleted) continue
    for (const x of projectSteps(p)) {
      if (!x.date || x.done) continue
      const n = dday(x.date, today)
      if (n <= limit) out.push({ ...x, n, project: p })
    }
  }
  return out.sort((a, b) => a.n - b.n)
}

/* ───────── 📥 엑셀(CSV) 백업 ───────── */
export function downloadCsv(projects) {
  const d0 = new Date(Date.now() + 9 * 3600e3)
  const today = d0.toISOString().slice(0, 10) // KST
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const head = ['구분', '용역명', '발주처', '기간', '시작일', '종료일', '기간 비고', '금액(백만원)', '금액 비고', '분담업체', '책임기술자(담당PM)', '진행상황(비고)', '차수/회차', '단계', '날짜', '단계 금액(백만원)', '메모', '완료(청구/수령)', '다음 일정(자동)', '숨김(삭제)', '최종 수정', '수정한 사람']
  const rows = [head]
  for (const p of projects) {
    const base = [p.name, p.client, periodText(p), p.start, p.end, p.periodNote, p.amount ?? '', p.amountNote, p.partners, p.engineer, p.status]
    const E = ['', '', '', '', '', '', '', '', '', ''] // 용역명 뒤 기본 정보 빈칸 10개
    const tail = [p.isDeleted ? '숨김' : '', p.updatedAt ? new Date(p.updatedAt).toLocaleString('ko-KR') : '', p.updatedBy]
    rows.push(['용역', ...base, '', '', '', '', '', '', progressOf(p, today).text, ...tail])
    rows.push(['계약', p.name, ...E, '', '계약', p.start, p.amount ?? '', '', '', '', ...tail])
    p.phases.forEach((ph) => {
      rows.push(['차수', p.name, ...E, ph.label, `${ph.label} 착수`, ph.start, ph.amount ?? '', ph.memo, ph.startDone ? 'O' : '', '', ...tail])
      rows.push(['차수', p.name, ...E, ph.label, ph.payLabel, ph.payDate, ph.payAmount ?? '', '', ph.payDone ? 'O' : '', '', ...tail])
      rows.push(['차수', p.name, ...E, ph.label, `${ph.label} 준공`, ph.end, '', '', ph.endDone ? 'O' : '', '', ...tail])
    })
    p.amendments.forEach((a) => rows.push(['수정계약', p.name, ...E, `${a.no}차`, '수정계약', a.date, '', a.memo, '', '', ...tail]))
  }
  // 엑셀에서 한글이 깨지지 않도록 BOM + CRLF
  const csv = '﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  a.href = URL.createObjectURL(blob)
  a.download = `설계용역현황_백업_${ymd}.csv`
  document.body.appendChild(a)
  a.click()
  setTimeout(() => (URL.revokeObjectURL(a.href), a.remove()), 1000)
  return rows.length - 1
}
