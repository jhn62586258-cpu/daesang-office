// 📦 v14 · 사무용품/비품 요청 · 택배 진행 상황
//   /office_supplies/{id}  { item(1~30자), qty(1~999), note(≤60자), by('이름 직급'), byName, status, at, upAt?, upBy? }
//   status: 'req'(요청됨) → 'ordered'(주문완료) → 'arrived'(도착완료)
//   · 누구나 요청을 올릴 수 있고(처음엔 항상 'req'), 상태 변경은 관리부 화면에서만 (UI 권한)
//   · 요청한 사람은 '요청됨' 상태일 때 취소할 수 있어요
import { useStore } from './store'
import { dbOn, dbSet, dbRemove, newKey } from './db'
import { showAnnouncement } from './notes'
import { isAdminDept } from './roles'

export const SUPPLY_STEPS = [
  { k: 'req', l: '요청됨', e: '📝' },
  { k: 'ordered', l: '주문완료', e: '🛒' },
  { k: 'arrived', l: '도착완료', e: '📦' },
]
export const stepOf = (k) => SUPPLY_STEPS.find((s) => s.k === k) || SUPPLY_STEPS[0]
export const nextStep = (k) => SUPPLY_STEPS[Math.min(2, SUPPLY_STEPS.findIndex((s) => s.k === k) + 1)].k
export const prevStep = (k) => SUPPLY_STEPS[Math.max(0, SUPPLY_STEPS.findIndex((s) => s.k === k) - 1)].k
// 자주 요청하는 비품 (버튼 한 번으로 입력)
export const SUPPLY_PRESETS = ['A4 용지', 'A3 용지', '프린터 토너', '플로터 잉크', '볼펜', '포스트잇', '스테이플러 심', '클립·집게', '파일철', '건전지', '물티슈', '트레이싱지']

const me = () => useStore.getState().me
const meLabel = () => {
  const m = me()
  return m ? `${m.name} ${m.title || ''}`.trim().slice(0, 30) : ''
}
const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '')
const n0 = (v) => (typeof v === 'number' && isFinite(v) ? v : 0)
const STATUS_KEYS = SUPPLY_STEPS.map((x) => x.k)

export async function requestSupply({ item, qty, note }) {
  const m = me()
  const id = newKey()
  await dbSet(`office_supplies/${id}`, {
    item: item.trim().slice(0, 30),
    qty: Math.max(1, Math.min(999, Math.round(Number(qty) || 1))),
    note: (note || '').trim().slice(0, 60),
    by: meLabel(),
    byName: m ? m.name.slice(0, 20) : '',
    status: 'req',
    at: Date.now(),
  })
  return id
}
// 관리부: 상태 변경 (원래 요청 내용은 그대로 두고 상태·변경자만 바꿈)
export async function setSupplyStatus(r, status) {
  if (!STATUS_KEYS.includes(status) || r.status === status) return
  const rec = { item: r.item, qty: r.qty, note: r.note || '', by: r.by, byName: r.byName || '', status, at: r.at, upAt: Date.now(), upBy: meLabel() }
  await dbSet(`office_supplies/${r.id}`, rec)
}
export const removeSupply = (r) => dbRemove(`office_supplies/${r.id}`)
export const isMine = (r) => {
  const m = me()
  return !!m && (r.byName === m.name || r.by === meLabel())
}

let started = false
export function initSupplies() {
  if (started) return
  started = true
  let prev = null // 처음 받은 값은 기준점 (접속 전 변경은 알리지 않음)
  dbOn(
    'office_supplies',
    (v) => {
      const list = Object.entries(v || {})
        .map(([id, r]) =>
          r && typeof r.item === 'string' && r.item.trim()
            ? {
                id,
                item: s(r.item, 30),
                qty: Math.max(1, Math.min(999, n0(r.qty) || 1)),
                note: s(r.note, 60),
                by: s(r.by, 30),
                byName: s(r.byName, 20),
                status: STATUS_KEYS.includes(r.status) ? r.status : 'req',
                at: n0(r.at),
                upAt: n0(r.upAt),
                upBy: s(r.upBy, 30),
              }
            : null
        )
        .filter(Boolean)
        .sort((a, b) => b.at - a.at)
      useStore.getState().set({ supplies: list })
      // 🔔 진행 상황 알림
      if (prev) {
        const m = me()
        const admin = isAdminDept(m)
        list.forEach((r) => {
          const old = prev.get(r.id)
          if (!old) {
            // 새 요청 → 관리부에게
            if (admin && !isMine(r)) showAnnouncement({ kind: 'supply', text: `새 비품 요청: ${r.item} ×${r.qty}${r.note ? ` (${r.note})` : ''}`, sender: r.by, at: r.at || Date.now() })
            return
          }
          if (old === r.status) return
          const st = stepOf(r.status)
          if (isMine(r)) showAnnouncement({ kind: 'supply', text: `요청하신 '${r.item}' → ${st.e} [${st.l}]${r.status === 'arrived' ? ' · 택배 보관함에서 가져가세요!' : ''}`, sender: r.upBy || '관리부', at: r.upAt || Date.now() })
          else if (r.status === 'arrived') useStore.getState().addMessage?.({ id: 'sup' + r.id + r.upAt, system: true, text: `📦 '${r.item}' 택배가 도착했어요 (신청: ${r.by})`, time: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }), at: Date.now() })
        })
      }
      prev = new Map(list.map((r) => [r.id, r.status]))
    },
    { last: 120 }
  )
}

// 목록에 보여 줄 것: 진행 중 전부 + 도착완료는 최근 14일
export function visibleSupplies(list) {
  const cut = Date.now() - 14 * 864e5
  return list.filter((r) => r.status !== 'arrived' || (r.upAt || r.at) > cut)
}
// 3D 택배 보관함에 놓일 상자: 최근 7일 안에 도착한 것
export function shelfParcels(list) {
  const cut = Date.now() - 7 * 864e5
  return list.filter((r) => r.status === 'arrived' && (r.upAt || r.at) > cut)
}
