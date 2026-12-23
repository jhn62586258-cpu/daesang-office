// 🍬 v26 탕비실 대작전 — 전용 전체화면 게임 레이어
// 게임은 public/games/pantry.html (단독 HTML) 을 같은 출처 iframe 으로 띄움.
// → 오피스 3D 화면과 입력이 완전히 분리되어 클릭이 게시판·책상으로 새지 않음.
// iframe 이 열려 있는 동안 오피스 3D 렌더링은 멈춤 (Canvas frameloop='never').
import { useEffect, useMemo, useRef } from 'react'
import { useStore } from './store'
import { seats } from './layout'
import { submitScore } from './rooftop/arcade/arcade'
import { dbOn, dbSet, dbRemove } from './db'
import { getSessionKey } from './net'

const MAPS = ['우리 사무실', '택배 물류창고', '옥상 정원']

export function openPantry() {
  const s = useStore.getState()
  if (s.pantry) return
  s.set({ pantry: true, modal: null, mePop: false, dressPop: false })
}

export function PantryButton() {
  return (
    <button className="pill pantry-btn" onClick={openPantry} title="🔫 탕비실 대작전 — 칼퇴팀 vs 야근팀 5분 팀전 (1인칭 전용 게임 화면 · 마우스 시점 고정)">
      🔫 탕비실 대작전
    </button>
  )
}

export function XmasButton() {
  const on = useStore((s) => s.xmasOutfit)
  const toggle = () => {
    const v = !useStore.getState().xmasOutfit
    useStore.getState().set({ xmasOutfit: v })
    try {
      localStorage.setItem('archi-office-3d-xmas', v ? '1' : '0')
    } catch {}
  }
  return (
    <button className={'pill xmas-btn' + (on ? ' on' : '')} onClick={toggle} title="전 직원 크리스마스 한정 복장 (산타 모자·루돌프 머리띠·체크 머플러·산타 망토)">
      🎄 복장 {on ? 'ON' : 'OFF'}
    </button>
  )
}

export function pantryScore({ kills = 0, heads = 0, win = false }) {
  return Math.max(0, Math.round(kills * 100 + heads * 30 + (win ? 300 : 0)))
}

export function PantryOverlay() {
  const open = useStore((s) => s.pantry)
  const me = useStore((s) => s.me)
  const frame = useRef(null)

  const src = useMemo(() => {
    if (!open) return ''
    const myName = me?.name || ''
    const staff = seats.filter((s) => s.name).map((s) => [s.name, s.title || '']) // 나 포함 전 직원 (게임이 출근자=나로 고정)
    // v=빌드 시각 → 배포할 때마다 게임 파일을 새로 받음 (예전 게임이 캐시에 남는 문제 방지)
    const q = new URLSearchParams({ me: myName, staff: JSON.stringify(staff), v: typeof __BUILD__ !== 'undefined' ? __BUILD__ : '35' })
    return `${import.meta.env.BASE_URL || '/'}games/pantry.html?${q.toString()}`
  }, [open, me?.name])

  useEffect(() => {
    if (!open) return
    document.body.classList.add('pantry-on')
    try {
      if (document.pointerLockElement) document.exitPointerLock()
    } catch {}
    window.dispatchEvent(new PointerEvent('pointerup')) // 오피스 카메라 드래그가 남아 있지 않도록
    // 👥 v30 멀티모드 중계: 게임(iframe) ⇄ DB  /pantry_live/{세션} 내 상태 · /pantry_ev/{세션} 최근 이벤트 묶음
    const sk = getSessionKey()
    const post = (m) => frame.current?.contentWindow?.postMessage(m, location.origin)
    let lastState = null
    let stateDirty = false
    let evBuf = []
    let q = 0
    let peers = {}
    const seenQ = {}
    const flush = setInterval(() => {
      if (stateDirty && lastState) {
        stateDirty = false
        dbSet(`pantry_live/${sk}`, { ...lastState, at: Date.now() }).catch(() => {})
      }
      if (evBuf.length) {
        const evs = evBuf.splice(0, 60)
        dbSet(`pantry_ev/${sk}`, { q: ++q, evs, at: Date.now() }).catch(() => {})
      }
    }, 110)
    const sendPeers = () => {
      const now = Date.now()
      const live = {}
      for (const [k, v] of Object.entries(peers)) if (k !== sk && v && now - (v.at || 0) < 5000) live[k] = v
      post({ type: 'pantry:peers', peers: live })
    }
    const refresh = setInterval(sendPeers, 1000)
    const offLive = dbOn('pantry_live', (v) => {
      peers = v || {}
      sendPeers()
    })
    const offEv = dbOn('pantry_ev', (v) => {
      const now = Date.now()
      for (const [k, e] of Object.entries(v || {})) {
        if (k === sk || !e || typeof e.q !== 'number') continue
        if (seenQ[k] === e.q) continue
        const first = seenQ[k] === undefined
        seenQ[k] = e.q
        if ((first && now - (e.at || 0) > 1500) || now - (e.at || 0) > 5000) continue
        const evs = Array.isArray(e.evs) ? e.evs : Object.values(e.evs || {})
        post({ type: 'pantry:evs', from: k, evs })
      }
    })
    const leave = () => {
      lastState = null
      stateDirty = false
      dbRemove(`pantry_live/${sk}`).catch(() => {})
    }
    window.addEventListener('beforeunload', leave)
    const onMsg = (e) => {
      if (e.origin !== location.origin || !e.data || typeof e.data !== 'object') return
      if (e.source !== frame.current?.contentWindow) return
      if (e.data.type === 'pantry:ready') post({ type: 'pantry:hello', sk })
      if (e.data.type === 'pantry:state' && e.data.s) {
        lastState = e.data.s
        stateDirty = true
      }
      if (e.data.type === 'pantry:ev' && Array.isArray(e.data.evs)) evBuf.push(...e.data.evs.slice(0, 60))
      if (e.data.type === 'pantry:leave') leave()
      if (e.data.type === 'pantry:exit') useStore.getState().set({ pantry: false })
      if (e.data.type === 'pantry:end') {
        const { kills = 0, deaths = 0, heads = 0, win = false, map = 0 } = e.data
        if (kills <= 0) return
        const score = pantryScore({ kills, heads, win })
        const note = `${kills}킬 ${deaths}데스 · 헤드 ${heads} · ${MAPS[map] || ''}${win ? ' · 퇴근 성공' : ''}`
        submitScore('pantry', score, note).catch?.(() => {})
        // 🏁 v29 100킬 클리어 기록 (클리어 시간 · 죽은 횟수)
        if (e.data.cleared && typeof e.data.clearMs === 'number') {
          const tenths = Math.min(2999, Math.max(1, Math.round(e.data.clearMs / 100)))
          const d = Math.min(299, Math.max(0, deaths | 0))
          const sec = tenths / 10
          setTimeout(() => submitScore('pantryClear', (3000 - tenths) * 300 + (299 - d), `${Math.floor(sec / 60)}분 ${(sec % 60).toFixed(1)}초 · ${d}번 쓰러짐 · ${MAPS[map] || ''}`).catch?.(() => {}), 400)
        }
      }
    }
    window.addEventListener('message', onMsg)
    const t = setTimeout(() => frame.current?.focus(), 120)
    return () => {
      document.body.classList.remove('pantry-on')
      window.removeEventListener('message', onMsg)
      window.removeEventListener('beforeunload', leave)
      clearTimeout(t)
      clearInterval(flush)
      clearInterval(refresh)
      offLive && offLive()
      offEv && offEv()
      leave()
    }
  }, [open])

  if (!open) return null
  return (
    <div className="pantry-layer" onContextMenu={(e) => e.preventDefault()}>
      <iframe ref={frame} className="pantry-frame" src={src} title="탕비실 대작전" allow="fullscreen; autoplay" onLoad={() => frame.current?.contentWindow?.postMessage({ type: 'pantry:hello', sk: getSessionKey() }, location.origin)} />
    </div>
  )
}
