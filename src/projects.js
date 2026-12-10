// 📐 v21 · 설계용역 현황판 데이터 (Firebase Realtime Database)
//   /projects/{id}
//     { name, start, end, amount(백만원), partners, engineer, status,
//       phases: [{ label, start, payLabel, payDate, payAmount, end, amount, memo }],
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
    start: date(v.start),
    end: date(v.end),
    amount: num(v.amount),
    partners: str(v.partners, 100),
    engineer: str(v.engineer, 30),
    status: str(v.status, 100),
    phases: list(v.phases)
      .filter((p) => p && typeof p === 'object')
      .map((p, i) => ({ label: str(p.label, 20) || `${i + 1}차수`, start: date(p.start), payLabel: payName(p.payLabel), payDate: date(p.payDate), payAmount: num(p.payAmount), end: date(p.end), amount: num(p.amount), memo: str(p.memo, 100) })),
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
    start: p.start || '',
    end: p.end || '',
    amount: n(p.amount),
    partners: (p.partners || '').slice(0, 100),
    engineer: (p.engineer || '').slice(0, 30),
    status: (p.status || '').slice(0, 100),
    phases: (p.phases || []).map((x) => ({ label: x.label || '', start: x.start || '', payLabel: x.payLabel || '', payDate: x.payDate || '', payAmount: n(x.payAmount), end: x.end || '', amount: n(x.amount), memo: (x.memo || '').slice(0, 100) })),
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

// 처음 비어 있을 때 샘플 (고정 id라 여러 명이 동시에 열어도 하나만 생김)
const SEED_ID = 'seed_B540'
function seed() {
  return {
    id: SEED_ID,
    name: 'B540',
    start: '2023-04-03',
    end: '2027-06-30',
    amount: 887,
    partners: '씨에이, 한양, 한국종합',
    engineer: '변소영',
    status: '공기연장, 수정계약(6차)',
    phases: [newPhase(1), newPhase(2)],
    amendments: [1, 2, 3, 4, 5, 6].map((no) => ({ no, date: '', memo: '' })),
    createdBy: '샘플',
  }
}

let started = false
export function initProjects() {
  if (started) return
  started = true
  let seeded = false
  dbOn('projects', (v) => {
    const all = Object.entries(v || {})
      .map(([id, p]) => clean(id, p))
      .filter(Boolean)
      .sort((a, b) => (b.start || '').localeCompare(a.start || '') || a.name.localeCompare(b.name))
    useStore.getState().set({ projects: all, projectsLoaded: true })
    if (!all.length && !seeded && (v === null || v === undefined)) {
      seeded = true
      saveProject(seed()).catch((e) => console.warn('[projects] 샘플 생성 실패', e))
    }
  })
}

/* ───────── 표시용 ───────── */
export const shortDate = (d) => (d ? `'${d.slice(2, 4)}.${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))}` : '')
export const periodText = (p) => (p.start || p.end ? `${shortDate(p.start) || '?'} ~ ${shortDate(p.end) || '?'}` : '')
export const money = (v) => (v === null || v === undefined || v === '' ? '' : Number(v).toLocaleString('ko-KR'))

/* ───────── 📥 엑셀(CSV) 백업 ───────── */
export function downloadCsv(projects) {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const head = ['구분', '용역명', '기간', '시작일', '종료일', '금액(백만원)', '분담업체', '책임기술자', '진행상황', '차수/회차', '단계', '날짜', '단계 금액(백만원)', '메모', '숨김(삭제)', '최종 수정', '수정한 사람']
  const rows = [head]
  for (const p of projects) {
    const base = [p.name, periodText(p), p.start, p.end, p.amount ?? '', p.partners, p.engineer, p.status]
    const tail = [p.isDeleted ? '숨김' : '', p.updatedAt ? new Date(p.updatedAt).toLocaleString('ko-KR') : '', p.updatedBy]
    rows.push(['용역', ...base, '', '', '', '', '', ...tail])
    rows.push(['계약', p.name, '', '', '', '', '', '', '', '', '계약', p.start, p.amount ?? '', '', ...tail])
    p.phases.forEach((ph) => {
      rows.push(['차수', p.name, '', '', '', '', '', '', '', ph.label, `${ph.label} 착수`, ph.start, ph.amount ?? '', ph.memo, ...tail])
      rows.push(['차수', p.name, '', '', '', '', '', '', '', ph.label, ph.payLabel, ph.payDate, ph.payAmount ?? '', '', ...tail])
      rows.push(['차수', p.name, '', '', '', '', '', '', '', ph.label, `${ph.label} 준공`, ph.end, '', '', ...tail])
    })
    p.amendments.forEach((a) => rows.push(['수정계약', p.name, '', '', '', '', '', '', '', `${a.no}차`, '수정계약', a.date, '', a.memo, ...tail]))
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
