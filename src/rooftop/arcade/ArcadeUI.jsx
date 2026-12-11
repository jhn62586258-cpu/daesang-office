// 🕹️ v22 옥상 아케이드 — 화면(UI)
//   도착 처리 · 하단 버튼 문구 · 게임 팝업 · 🏆 명예의 전당 · 공용 작은 부품(TOP3 · 팡파르 · 타격 이펙트)
import { useEffect, useMemo } from 'react'
import { useStore } from '../../store'
import { Sheet } from '../../UI'
import { fmtMs } from '../Kart'
import { initArcade, boardInfo, fmtScore, MEDALS } from './arcade'
import PunchGame from './PunchGame'
import MoleGame from './MoleGame'

/* ───────── 오브젝트에 도착 → 팝업 ───────── */
export function arcadeArrive(id) {
  const MAP = { rhythm: 'arcadeRhythm', fame: 'arcadeFame', punch: 'arcadePunch', mole: 'arcadeMole', fish: 'arcadeFish' }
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
}
// 명예의 전당에서 [도전] → 해당 게임기로 걸어가기
const goTo = (id) => {
  useStore.getState().set({ modal: null })
  setTimeout(() => window.dispatchEvent(new CustomEvent('roof-approach', { detail: { id } })), 50)
}

/* ───────── 팝업 묶음 ───────── */
export function ArcadeModals({ modal, onClose }) {
  useEffect(() => initArcade(), [])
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
  if (modal === 'arcadeRhythm') return <ComingSoon onClose={onClose} e="🎵" t="리듬 스타" lines={['D · F · J · K 4키 낙하 노트', '곡 선택 · Easy / Normal / Crazy · 배속 1x~3x', 'Perfect · Great · Good · Miss 판정 + 콤보', '콤보가 쌓이면 게임기 조명이 번쩍!']} />
  if (modal === 'arcadeFish') return <ComingSoon onClose={onClose} e="🎣" t="옥상 낚시터" lines={['찌를 던지고 ❗ 입질 신호에 챔질', '물고기 크기(cm)로 대물 랭킹', '황금 잉어 · 장화 · 비밀 쪽지 병이 낮은 확률로…']} />
  return null
}
function ComingSoon({ onClose, e, t, lines }) {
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
    const rhythmBoards = Object.keys(best).filter((k) => k.startsWith('rhythm_') && best[k].length)
    const out = [
      { key: 'kart', e: '🏎️', l: '스카이 카트', sub: '3바퀴', spot: 'kart', rows: kart.slice(0, 3).map((r) => ({ by: r.by, v: fmtMs(r.ms), note: r.lap ? `베스트 랩 ${fmtMs(r.lap)}` : '' })) },
      ...(rhythmBoards.length
        ? rhythmBoards.map((b) => ({ key: b, e: '🎵', l: '리듬 스타', sub: boardInfo(b).sub, spot: 'rhythm', rows: rows(b) }))
        : [{ key: 'rhythm', e: '🎵', l: '리듬 스타', sub: '곡별', spot: 'rhythm', rows: [], soon: true }]),
      { key: 'mole', e: '🔨', l: '두더지잡기', sub: '30초', spot: 'mole', rows: rows('mole') },
      { key: 'punch', e: '🥊', l: '펀치 머신', sub: '타이밍', spot: 'punch', rows: rows('punch') },
      { key: 'punchMash', e: '👊', l: '펀치 머신', sub: '연타', spot: 'punch', rows: rows('punchMash') },
      { key: 'fish', e: '🎣', l: '옥상 낚시터', sub: '대물', spot: 'fish', rows: rows('fish'), soon: !(best.fish || []).length },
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
                    <span className="n">{r ? r.by : '도전자를 기다려요'}</span>
                    <b>{r ? r.v : ''}</b>
                  </div>
                )
              })
            )}
            <button className="fame-go" onClick={() => goTo(s.spot)}>
              {s.soon ? '구경 가기' : '도전하러 가기 →'}
            </button>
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
