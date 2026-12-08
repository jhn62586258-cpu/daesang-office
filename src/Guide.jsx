// v11 · 🧭 가상 오피스 가이드 맵 — 상단 바 [?] 또는 첫 접속 때 자동으로 열림
import { useEffect } from 'react'
import { useStore, live, REACTIONS } from './store'
import { walls, seats, roomLabels, W, D, ROULETTE } from './layout'
import { COFFEE, MODELS, DDAY, STORY, NOTION, NIRO } from './furniture'
import { Sheet, sysMsg } from './UI'
import { goToDesk } from './PeopleUI'
import { goOffice } from './rooftop/roof'

const SEEN_KEY = 'archi-office-3d-guide-seen'

// 각 구역: 대표 이동 위치(go) + 지도에 찍을 핀들
const ZONES = [
  {
    n: 1,
    icon: '☕',
    title: '탕비실',
    color: '#e8590c',
    items: ['🎰 점심 룰렛', '🗳️ 간식 투표', '📦 비품(재고) 부족 알림'],
    tip: '커피머신이나 📦 재고 사인을 클릭해도 돼요.',
    go: { x: COFFEE.x - 0.3, z: COFFEE.z - 0.25 },
    pins: [
      { x: COFFEE.x, z: COFFEE.z + 0.3, l: '커피·재고' },
      { x: ROULETTE.x, z: ROULETTE.z - 0.2, l: '룰렛' },
    ],
  },
  {
    n: 2,
    icon: '📐',
    title: '회의 테이블 · 전광판',
    color: '#1971c2',
    items: ['📐 진행 중인 프로젝트 모형', '📅 마감 D-Day 전광판 (칭찬 띠 포함)', '🏛️ 오늘의 건축 이야기 (다목적실 보드 · 책장)'],
    tip: '전광판·보드·책장을 클릭하면 바로 열려요.',
    go: { x: MODELS.x, z: MODELS.z + 0.95 },
    pins: [
      { x: MODELS.x, z: MODELS.z, l: '모형' },
      { x: DDAY.x, z: DDAY.z + 0.5, l: 'D-Day', go: { x: DDAY.x, z: 1.2 } },
      { x: STORY.x, z: STORY.z + 0.5, l: '건축 이야기', go: { x: STORY.x, z: 1.35 } },
    ],
  },
  {
    n: 3,
    icon: '🪑',
    title: '내 자리 · 동료 책상',
    color: '#2b8a3e',
    items: ['🪑 자리에 앉기', '💌 비밀 쪽지 · 📞 부재중 전화 메모', '💐 칭찬 + ☕ 커피 쿠폰'],
    tip: '동료 책상을 클릭하면 직원 카드가 열려요.',
    mySeat: true,
  },
  {
    n: 4,
    icon: '📌',
    title: '관리부',
    color: '#5f3dc4',
    items: ['📌 사내 공지·서식함 (Notion)', '🚗 니로 법인차량 운행일지 (주출입구 키박스)', '🧹 매월 마지막 주 금요일 16:30 대청소'],
    tip: '노션 사인을 클릭하면 새 탭으로 열려요.',
    go: { x: NOTION.x + 0.75, z: NOTION.z },
    pins: [
      { x: NOTION.x, z: NOTION.z, l: '노션' },
      { x: NIRO.x, z: NIRO.z - 0.25, l: '니로', go: { x: NIRO.x, z: NIRO.z - 0.6 } },
    ],
  },
  {
    n: 5,
    icon: '👥',
    title: '오른쪽 패널 (3탭)',
    color: '#c2255c',
    items: ['👥 인원: 근태·생일·1:1 대화', '📦 비품/택배: 재고·비품 요청·진행 상황', '📌 보드/공지: D-Day·노션·자유 게시판'],
    tip: '캐릭터를 움직이지 않아도 오른쪽 탭에서 바로 확인·등록할 수 있어요.',
    sidebar: true,
  },
]

function moveTo(p, label) {
  if (useStore.getState().floor !== 'office') {
    goOffice('elevator')
    setTimeout(() => moveTo(p, label), 900)
    return
  }
  useStore.getState().set({ modal: null, overview: false })
  window.dispatchEvent(new CustomEvent('floor-click', { detail: { x: p.x, z: p.z } }))
  sysMsg(`🧭 ${label}(으)로 이동해요.`)
}
function runZone(z) {
  const st = useStore.getState()
  if (z.sidebar) {
    st.set({ modal: null, sidebarOpen: true })
    try {
      localStorage.setItem('archi-office-3d-sidebar', '1')
    } catch {}
    return
  }
  if (z.mySeat) {
    if (st.me && seats.some((s) => s.name === st.me.name)) return goToDesk(st.me.name)
    return moveTo({ x: 15.2, z: 3.4 }, '설계실')
  }
  moveTo(z.go, z.title)
}

function MiniMap() {
  const me = useStore((s) => s.me)
  const p = live.player
  const sc = 30 // 1m = 30px
  return (
    <svg className="gm-map" viewBox={`-6 -6 ${W * sc + 12} ${D * sc + 12}`} role="img" aria-label="사무실 미니맵">
      <rect x="0" y="0" width={W * sc} height={D * sc} rx="8" className="gm-floor" />
      {walls.map((w, i) => (
        <line key={i} x1={w.a[0] * sc} y1={w.a[1] * sc} x2={w.b[0] * sc} y2={w.b[1] * sc} className={'gm-wall ' + w.type} />
      ))}
      {seats.map((s) => (
        <rect
          key={s.name}
          x={s.x * sc - 14}
          y={s.z * sc - 9}
          width="28"
          height="18"
          rx="3"
          className={'gm-desk' + (me && me.name === s.name ? ' mine' : '')}
        />
      ))}
      {roomLabels.map((r) => (
        <text key={r.text} x={r.x * sc} y={r.z * sc} className={'gm-room' + (r.big ? ' big' : '')}>
          {r.text}
        </text>
      ))}
      {/* 핀 */}
      {ZONES.filter((z) => z.pins).map((z) =>
        z.pins.map((pin, i) => (
          <g key={z.n + '-' + i} className="gm-pin" transform={`translate(${pin.x * sc} ${pin.z * sc})`} onClick={() => moveTo(pin.go || z.go, pin.l)}>
            <title>{`${z.title} · ${pin.l} — 클릭하면 이동`}</title>
            <circle r={i === 0 ? 15 : 11} fill={z.color} />
            <text y="5" className="gm-pin-n">
              {i === 0 ? z.n : '•'}
            </text>
            <text y={i === 0 ? -20 : -16} className="gm-pin-l">
              {pin.l}
            </text>
          </g>
        ))
      )}
      {/* ③ 내 자리 */}
      {me &&
        seats
          .filter((s) => s.name === me.name)
          .map((s) => (
            <g key="myseat" className="gm-pin" transform={`translate(${s.x * sc} ${s.z * sc})`} onClick={() => runZone(ZONES[2])}>
              <title>내 자리 — 클릭하면 이동해서 앉기</title>
              <circle r="15" fill={ZONES[2].color} />
              <text y="5" className="gm-pin-n">
                3
              </text>
              <text y="-20" className="gm-pin-l">
                내 자리
              </text>
            </g>
          ))}
      {/* 현재 내 위치 */}
      <g transform={`translate(${p.x * sc} ${p.z * sc})`}>
        <circle r="10" className="gm-me-pulse" />
        <circle r="6" className="gm-me" />
      </g>
    </svg>
  )
}

export function GuideModal({ onClose }) {
  return (
    <Sheet onClose={onClose} wide className="guide-sheet">
      <div className="gm-head">
        <h2>🧭 가상 오피스 가이드 맵</h2>
        <p className="sub">처음 오셨나요? 사무실 5대 구역과 기본 조작을 한눈에 정리했어요. [이곳으로 이동]을 누르면 캐릭터가 걸어가요.</p>
      </div>
      <div className="gm-keys">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd>
          <kbd>←</kbd>
          <kbd>→</kbd>/<kbd>WASD</kbd> 이동
        </span>
        <span>🖱️ 바닥 클릭 → 걸어가기</span>
        <span>
          <kbd>Space</kbd> 점프
        </span>
        <span>🖱️ 휠 확대/축소</span>
        <span>
          <kbd>Enter</kbd> 채팅
        </span>
        <span>
          <kbd>1</kbd>~<kbd>5</kbd> {REACTIONS.join(' ')} 리액션
        </span>
      </div>
      <MiniMap />
      <div className="gm-legend">
        <span className="gm-me-dot" /> 지금 내 위치 · 숫자 핀을 누르면 그곳으로 걸어가요
      </div>
      <div className="gm-cards">
        {ZONES.map((z) => (
          <div key={z.n} className="gm-card" style={{ '--c': z.color }}>
            <div className="gm-card-top">
              <span className="gm-num">{z.n}</span>
              <b>
                {z.icon} {z.title}
              </b>
            </div>
            <ul>
              {z.items.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <div className="gm-tip">{z.tip}</div>
            <button className="gm-go" onClick={() => runZone(z)}>
              {z.sidebar ? '👥 인원 현황 열기' : z.mySeat ? '🪑 내 자리로 이동' : '🚶 이곳으로 이동'}
            </button>
          </div>
        ))}
      </div>
    </Sheet>
  )
}

// 처음 접속한 사람에게는 한 번 자동으로 보여 줌
export function GuideModalHost() {
  const joined = useStore((s) => s.joined)
  const modal = useStore((s) => s.modal)
  useEffect(() => {
    if (!joined) return
    let seen = true
    try {
      seen = localStorage.getItem(SEEN_KEY) === '1'
    } catch {}
    if (seen) return
    const t = setTimeout(() => {
      if (!useStore.getState().modal) useStore.getState().set({ modal: 'guide' })
      try {
        localStorage.setItem(SEEN_KEY, '1')
      } catch {}
    }, 1800)
    return () => clearTimeout(t)
  }, [joined])
  if (modal !== 'guide') return null
  return <GuideModal onClose={() => useStore.getState().set({ modal: null })} />
}
