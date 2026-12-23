// 🕹️ v22 옥상 아케이드 — 화면(UI)
//   도착 처리 · 하단 버튼 문구 · 게임 팝업 · 🏆 명예의 전당 · 공용 작은 부품(TOP3 · 팡파르 · 타격 이펙트)
import { useEffect, useMemo } from 'react'
import { useStore, live } from '../../store'
import { ROOF_SPOTS } from '../layout'
import { Sheet } from '../../UI'
import { fmtMs, SLEDS } from '../Kart'
import { initArcade, fmtScore, MEDALS, RHYTHM_TITLES } from './arcade'
import PunchGame from './PunchGame'
import MoleGame from './MoleGame'
import RhythmGame from './RhythmGame'
import FishingGame from './FishingGame'
import VolleyGame from './VolleyGame'
import DerbyGame from './DerbyGame'
import SpaceGame from './SpaceGame'

/* ───────── 오브젝트에 도착 → 팝업 ───────── */
export function arcadeArrive(id) {
  const MAP = { rhythm: 'arcadeRhythm', fame: 'arcadeFame', punch: 'arcadePunch', mole: 'arcadeMole', fish: 'arcadeFish', volley: 'arcadeVolley', derby: 'arcadeDerby', space: 'arcadeSpace' }
  if (!MAP[id]) return false
  useStore.getState().set({ modal: MAP[id] })
  return true
}
export const ARCADE_ACTIONS = {
  rhythm: { t: '🎵 리듬 스타 게임기', b: '🎵 리듬 게임 하기' },
  fame: { t: '🏆 옥상 명예의 전당', b: '🏆 랭킹 크게 보기' },
  punch: { t: '🥊 펀치 머신', b: '🥊 한 방 날리기' },
  mole: { t: '🔨 두더지잡기', b: '🔨 두더지 잡기' },
  fish: { t: '🎣 옥상 낚시터', b: '🎣 낚싯대 드리우기' },
  volley: { t: '🏐 점프 배구 게임기', b: '🏐 배구 한 판' },
  derby: { t: '⚾ 홈런 더비 게임기', b: '⚾ 타석에 서기' },
  space: { t: '🚀 스페이스 편대전 게임기', b: '🚀 출격하기' },
}
// 명예의 전당에서 [도전] → 해당 게임기로 걸어가기
const goTo = (id) => {
  useStore.getState().set({ modal: null })
  setTimeout(() => window.dispatchEvent(new CustomEvent('roof-approach', { detail: { id } })), 50)
}

/* ───────── 팝업 묶음 ───────── */
const MODAL_SPOT = { arcadeRhythm: 'rhythm', arcadePunch: 'punch', arcadeMole: 'mole', arcadeFish: 'fish', arcadeVolley: 'volley', arcadeDerby: 'derby', arcadeSpace: 'space' }
export function ArcadeModals({ modal, onClose }) {
  useEffect(() => initArcade(), [])
  // 게임기 앞 '서는 자리'까지 마저 걸어가기 (멀리서 바로 열었거나 길찾기가 조금 앞에서 멈춘 경우)
  useEffect(() => {
    const sp = ROOF_SPOTS[MODAL_SPOT[modal]]
    if (!sp) return
    const p = live.player
    const d = Math.hypot(p.x - sp.stand.x, p.z - sp.stand.z)
    if (d > 0.35 && d < 6) window.dispatchEvent(new CustomEvent('floor-click', { detail: { x: sp.stand.x, z: sp.stand.z } }))
  }, [modal])
  if (modal === 'arcadeFame') return <FameModal onClose={onClose} />
  if (modal === 'arcadePunch')
    return (
      <Sheet onClose={onClose} wide className="ag-sheet">
        <h2>🥊 펀치 머신</h2>
        <PunchGame />
      </Sheet>
    )
  if (modal === 'arcadeMole')
    return (
      <Sheet onClose={onClose} wide className="ag-sheet">
        <h2>🔨 두더지잡기</h2>
        <MoleGame />
      </Sheet>
    )
  if (modal === 'arcadeRhythm')
    return (
      <Sheet onClose={onClose} wide className="ag-sheet rg-sheet">
        <h2>🎵 리듬 스타</h2>
        <RhythmGame />
      </Sheet>
    )
  if (modal === 'arcadeVolley')
    return (
      <Sheet onClose={onClose} wide className="ag-sheet vg-sheet">
        <h2>🏐 점프 배구</h2>
        <VolleyGame />
      </Sheet>
    )
  if (modal === 'arcadeDerby')
    return (
      <Sheet onClose={onClose} wide className="ag-sheet vg-sheet">
        <h2>⚾ 홈런 더비</h2>
        <DerbyGame />
      </Sheet>
    )
  if (modal === 'arcadeSpace')
    return (
      <Sheet onClose={onClose} wide className="ag-sheet sg-sheet">
        <h2>🚀 스페이스 편대전</h2>
        <SpaceGame />
      </Sheet>
    )
  if (modal === 'arcadeFish')
    return (
      <Sheet onClose={onClose} wide className="ag-sheet fg-sheet">
        <h2>🎣 옥상 낚시터</h2>
        <FishingGame />
      </Sheet>
    )
  return null
}
// (예비) 준비 중 안내 — 새 게임기를 먼저 설치할 때 사용
export function ComingSoon({ onClose, e, t, lines }) {
  return (
    <Sheet onClose={onClose} className="ag-soon">
      <div className="big">{e}</div>
      <h2>{t} — 설치 중이에요!</h2>
      <p className="dim">다음 업데이트에서 오픈해요. 미리 보는 기능:</p>
      <ul>
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      <div className="sheet-foot">
        <button className="go" onClick={onClose}>
          기대할게요!
        </button>
      </div>
    </Sheet>
  )
}

/* ───────── 🏆 명예의 전당 (카트 + 미니게임 TOP 3) ───────── */
// 전광판 · 팝업이 같은 목록을 씀 → [{ key, e, l, sub, spot, rows:[{by, v, note}], soon }]
export function useFameSections() {
  const best = useStore((s) => s.arcadeBest)
  const kart = useStore((s) => s.kartRank)
  return useMemo(() => {
    const rows = (b) => (best[b] || []).slice(0, 3).map((r) => ({ by: r.by, who: r.who, v: fmtScore(b, r.score), note: r.note }))
    const out = [
      { key: 'kart', e: '🛷', l: '눈썰매 레이싱', sub: '3바퀴', spot: 'kart', rows: kart.slice(0, 3).map((r) => ({ by: r.by, v: fmtMs(r.ms), vehE: r.sled && SLEDS[r.sled] ? SLEDS[r.sled].e : '', veh: r.sled && SLEDS[r.sled] ? `${SLEDS[r.sled].e} ${SLEDS[r.sled].name}` : '차량 기록 전 (v29 이전)', note: [r.sled && SLEDS[r.sled] ? `${SLEDS[r.sled].e} ${SLEDS[r.sled].name}` : '', r.lap ? `베스트 랩 ${fmtMs(r.lap)}` : ''].filter(Boolean).join(' · ') })) },
      ...Object.entries(RHYTHM_TITLES).map(([id, t]) => ({ key: `rhythm_${id}`, e: '🎵', l: '리듬 스타', sub: t, spot: 'rhythm', rows: rows(`rhythm_${id}`) })),
      { key: 'mole', e: '🔨', l: '두더지잡기', sub: '30초', spot: 'mole', rows: rows('mole') },
      { key: 'punch', e: '🥊', l: '펀치 머신', sub: '타이밍', spot: 'punch', rows: rows('punch') },
      { key: 'punchMash', e: '👊', l: '펀치 머신', sub: '연타', spot: 'punch', rows: rows('punchMash') },
      { key: 'fish', e: '🎣', l: '옥상 낚시터', sub: '대물', spot: 'fish', rows: rows('fish') },
      { key: 'volley', e: '🏐', l: '점프 배구', sub: 'AI 대전', spot: 'volley', rows: rows('volley') },
      { key: 'derby', e: '⚾', l: '홈런 더비', sub: '10아웃', spot: 'derby', rows: rows('derby') },
      { key: 'space', e: '🚀', l: '스페이스 편대전', sub: '하이스코어', spot: 'space', rows: rows('space') },
      { key: 'pantry', e: '🍬', l: '탕비실 대작전', sub: '5분 팀전', spot: null, rows: rows('pantry') },
      { key: 'pantryClear', e: '🏁', l: '탕비실 대작전', sub: '100킬 클리어', spot: null, rows: rows('pantryClear') },
    ]
    return out
  }, [best, kart])
}
function FameModal({ onClose }) {
  const secs = useFameSections()
  const me = useStore((s) => s.me)
  const mine = (by) => me && by && by.startsWith(me.name)
  return (
    <Sheet onClose={onClose} wide className="fame-sheet">
      <h2>🏆 옥상 명예의 전당</h2>
      <p className="dim">각자 편할 때 도전해서 최고 기록을 갈아치워 보세요! TOP 3에 들면 채팅방에 자동으로 소문나요.</p>
      <div className="fame-grid">
        {secs.map((s) => (
          <div key={s.key} className={'fame-card' + (s.soon ? ' soon' : '')}>
            <div className="fame-h">
              <span className="e">{s.e}</span>
              <b>{s.l}</b>
              <em>{s.sub}</em>
            </div>
            {s.soon ? (
              <div className="fame-soon">COMING SOON</div>
            ) : (
              [0, 1, 2].map((i) => {
                const r = s.rows[i]
                return (
                  <div key={i} className={'fame-row' + (r && mine(r.by) ? ' me' : '')} title={r && r.note ? r.note : ''}>
                    <span className="m">{MEDALS[i]}</span>
                    <span className="n">
                      {r ? r.by : '도전자를 기다려요'}
                      {r && r.veh && <small className="fame-veh">{r.veh}</small>}
                    </span>
                    <b>{r ? r.v : ''}</b>
                  </div>
                )
              })
            )}
            {s.spot && <button className="fame-go" onClick={() => goTo(s.spot)}>
              {s.soon ? '구경 가기' : '도전하러 가기 →'}
            </button>}
            {!s.spot && <div className="fame-note">상단 [🍬 탕비실 대작전]에서 도전</div>}
          </div>
        ))}
      </div>
    </Sheet>
  )
}

/* ───────── 공용 부품 ───────── */
export function BoardTop3({ board }) {
  const list = useStore((s) => s.arcadeBest[board] || [])
  const me = useStore((s) => s.me)
  const myIdx = me ? list.findIndex((e) => e.who === me.name) : -1
  return (
    <div className="ag-top3">
      <div className="t">🏆 TOP 3</div>
      {[0, 1, 2].map((i) => {
        const r = list[i]
        return (
          <div key={i} className={'row' + (i === myIdx ? ' me' : '')}>
            <span>{MEDALS[i]}</span>
            <span className="n">{r ? r.by : '—'}</span>
            <b>{r ? fmtScore(board, r.score) : ''}</b>
          </div>
        )
      })}
      {myIdx >= 3 && (
        <div className="row me">
          <span>{myIdx + 1}위</span>
          <span className="n">{list[myIdx].by}</span>
          <b>{fmtScore(board, list[myIdx].score)}</b>
        </div>
      )}
    </div>
  )
}
export function Confetti({ k }) {
  const bits = useMemo(() => Array.from({ length: 40 }, (_, i) => ({ l: Math.random() * 100, d: Math.random() * 0.6, c: ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc', '#f783ac'][i % 6], r: Math.random() * 360 })), [k])
  return (
    <div className="ag-confetti" aria-hidden>
      {bits.map((b, i) => (
        <i key={i} style={{ left: b.l + '%', animationDelay: b.d + 's', background: b.c, transform: `rotate(${b.r}deg)` }} />
      ))}
    </div>
  )
}
export function Burst() {
  const bits = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * 360, d: 60 + Math.random() * 50 })), [])
  return (
    <div className="ag-burst" aria-hidden>
      {bits.map((b, i) => (
        <i key={i} style={{ '--a': b.a + 'deg', '--d': b.d + 'px' }} />
      ))}
    </div>
  )
}
