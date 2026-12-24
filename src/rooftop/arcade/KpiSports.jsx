// 🏸⚾ v41 옥상 게임기 — 3D 배드민턴 · 야구 (public/games/kpi-sports.html, 엑셀 화면 없이 게임만)
//   입장 시 직원 명단에서 내 이름 체크 · 관리부 vs 설계부 · 야구 선수 전원 직원
//   🏸 배드민턴 게임기(옛 점프 배구 자리) → ?s=1  ·  ⚾ 야구 게임기(옛 홈런 더비 자리) → ?s=2
//   경기가 끝나면 게임이 결과를 보내 줌 → 명예의 전당 기록
//     badminton = 승리 시 10000 + 난이도×1000 + 최고 스매시 km/h · 패배 시 최고 스매시 km/h
//     baseball  = 성공(세이브·끝내기) 시 10000 + 난이도×1000 + 삼진×10 + (마무리 1 · 타자 2) · 실패 시 삼진×10 + 모드
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { submitScore } from './arcade'

export const KPI_LV = ['쉬움', '보통', '어려움']

export default function KpiSports({ sheet, onClose }) {
  const frame = useRef(null)
  const [msg, setMsg] = useState('')
  // office=1 → 엑셀 화면 없이 게임만 · me = 명단에서 내 이름 미리 체크
  const meName = useStore((st) => (st.me && st.me.name) || '')
  const src = `${import.meta.env.BASE_URL || '/'}games/kpi-sports.html?office=1&s=${sheet}&me=${encodeURIComponent(meName)}&v=${typeof __BUILD__ !== 'undefined' ? __BUILD__ : '41'}`
  useEffect(() => {
    useStore.getState().set({ kpiGame: true })
    document.body.classList.add('pantry-on')
    try {
      if (document.pointerLockElement) document.exitPointerLock()
    } catch {}
    const onMsg = async (e) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return
      const d = e.data
      if (!d || d.type !== 'kpi:over') return
      const lv = Math.max(0, Math.min(2, d.lv | 0))
      let r = null
      if (d.sport === 'bm') {
        const max = Math.max(0, Math.min(999, d.max | 0))
        const score = d.win ? 10000 + lv * 1000 + max : max
        r = await submitScore('badminton', score, `${d.win ? '승' : '패'} ${d.a | 0}:${d.b | 0} · ${KPI_LV[lv]} · 최장 랠리 ${d.rally | 0}`)
      } else if (d.sport === 'bb') {
        const k = Math.max(0, Math.min(99, d.k | 0))
        const m = d.mode === 'P' ? 1 : 2
        const score = (d.win ? 10000 + lv * 1000 : 0) + k * 10 + m
        r = await submitScore('baseball', score, `${m === 1 ? '마무리 투수' : '끝내기 타자'} · ${d.win ? '성공' : d.tie ? '동점' : '실패'} · 청룡 ${d.our | 0}:${d.their | 0} 백호`)
      }
      if (r && r.isBest) {
        setMsg(r.rank && r.rank <= 3 ? `🏆 명예의 전당 ${r.rank}위 기록!` : '✨ 내 최고 기록 갱신!')
        setTimeout(() => setMsg(''), 3500)
      }
    }
    window.addEventListener('message', onMsg)
    const t = setTimeout(() => frame.current?.focus(), 200)
    return () => {
      clearTimeout(t)
      window.removeEventListener('message', onMsg)
      document.body.classList.remove('pantry-on')
      useStore.getState().set({ kpiGame: false })
    }
  }, [])
  return (
    <div className="pantry-layer kpi-layer" onContextMenu={(e) => e.preventDefault()}>
      <iframe ref={frame} className="pantry-frame" src={src} title={sheet === 1 ? '배드민턴' : '야구'} allow="fullscreen; autoplay; gamepad" />
      <button className="kpi-back" onClick={onClose}>
        ✕ 옥상으로
      </button>
      {msg && <div className="kpi-msg">{msg}</div>}
    </div>
  )
}
