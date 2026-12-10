// 🌿 비밀 옥상 정원 화면 (엘리베이터 · 텃밭 · 피아노 · 낙서 칠판 · 멍때리기 · 풍선 비행 · 족욕 · 미니게임)
// ※ 기본 UI·가이드 맵에는 옥상 안내를 넣지 않습니다. 1층 엘리베이터 문을 직접 눌러야만 열려요.
import { useEffect, useRef, useState } from 'react'
import { useStore, live } from '../store'
import { Sheet, sysMsg } from '../UI'
import { OFFICE_ELEVATOR, ROOF_SPOTS } from './layout'
import { goRooftop, goOffice, initRooftop, careGarden, GARDEN_KINDS, STAGES, stageOf, saveBoard, playPiano, startZenMusic, stopZenMusic, sfx } from './roof'
import { SlotModal, DartModal, PoolModal, EyeTestModal, BBQModal, PlaneWriteModal, PlaneReadModal } from './RoofGames'
import { SkyBuildUI } from './SkyBuild'
import { KartHUD, KartStartModal } from './Kart'

const hhmm = (t) => new Date(t).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })

/* ───────── 오브젝트에 도착했을 때 할 일 ───────── */
function onArrive(id) {
  const set = (m) => useStore.getState().set({ modal: m })
  const act = (kind) => window.dispatchEvent(new CustomEvent('roof-activity', { detail: { kind, spot: id } }))
  if (id === 'elevator') return set('elevatorRoof')
  if (id === 'garden') return set('garden')
  if (id === 'piano') return set('piano')
  if (id === 'board') return set('roofBoard')
  if (id === 'skybuild') {
    useStore.getState().set({ roofMode: 'build', modal: null })
    return
  }
  if (id === 'kart') return set('kartStart')
  if (id === 'slot') return set('slot')
  if (id === 'dart') return set('dart')
  if (id === 'pool') return set('pool')
  if (id === 'drafting') return set('eye')
  if (id === 'bbq') return set('bbq')
  if (id === 'plane') return set('planeWrite')
  if (id === 'slide') return goOffice('slide')
  if (id === 'hammock') return act('hammock')
  if (id === 'pyeong') return act('pyeong')
  if (id === 'footbath') return (sfx.splash(), act('footbath'))
  if (id.startsWith('beanbag')) return act('beanbag')
  if (id === 'swing') return act('swing')
  if (id === 'balloon') return act('balloon')
}
const ACTIONS = {
  elevator: { t: '🛗 엘리베이터', b: '🔽 1층 버튼 누르기' },
  slide: { t: '🛝 초고속 미끄럼틀', b: '🛝 타고 내 자리로 슈웅~!' },
  garden: { t: '🌱 우리 회사 반려 식물', b: '🌱 돌보러 가기' },
  hammock: { t: '🪢 해먹', b: '🪢 해먹에 눕기' },
  beanbagA: { t: '🛋️ 빈백', b: '🛋️ 털썩 앉기' },
  beanbagB: { t: '🛋️ 빈백', b: '🛋️ 털썩 앉기' },
  beanbagC: { t: '🛋️ 빈백', b: '🛋️ 털썩 앉기' },
  pyeong: { t: '🛏️ 평상 낮잠 존', b: '🛏️ 평상에 눕기' },
  footbath: { t: '♨️ 따뜻한 족욕탕', b: '♨️ 발 담그기' },
  bbq: { t: '🍖 루프탑 BBQ 파티 존', b: '🍖 고기 굽기' },
  pool: { t: '🎱 미니 당구대', b: '🎱 원샷 포켓볼' },
  slot: { t: '🎰 럭키 과일 슬롯머신', b: '🎰 레버 당기기' },
  skybuild: { t: '🏗️ 하늘 건축 사무소', b: '🏗️ 하늘 마을 짓기' },
  kart: { t: '🏎️ 스카이 카트 정류장', b: '🏎️ 카트 타기' },
  dart: { t: '🎯 벽면 다트', b: '🎯 다트 던지기' },
  drafting: { t: '📐 야외 제도 테이블', b: '📐 도면 눈대중 테스트' },
  plane: { t: '✈️ 도면 이면지함', b: '✈️ 소원 종이비행기 접기' },
  swing: { t: '🪁 하늘 그네', b: '🪁 그네 타기' },
  piano: { t: '🎹 미니 피아노', b: '🎹 연주하기' },
  board: { t: '🖍️ 낙서 칠판', b: '🖍️ 낙서하기' },
  balloon: { t: '🎈 풍선 다발', b: '🎈 풍선 들고 날아오르기' },
}

/* ───────── 전체 묶음 (App에서 한 번 렌더) ───────── */
export function RooftopUI() {
  const joined = useStore((s) => s.joined)
  const floor = useStore((s) => s.floor)
  const modal = useStore((s) => s.modal)
  const zen = useStore((s) => s.zen)
  useEffect(() => {
    if (!joined) return
    initRooftop()
    const arrive = (e) => onArrive(e.detail.id)
    // 1층 엘리베이터 문: 가까이 있을 때만 버튼 패널, 멀면 문 앞까지 걸어가기만
    const officeElev = () => {
      const p = live.player
      const st = useStore.getState()
      if (st.floor !== 'office') return
      if (Math.hypot(p.x - OFFICE_ELEVATOR.stand.x, p.z - OFFICE_ELEVATOR.stand.z) < 1.7) st.set({ modal: 'elevator' })
      else window.dispatchEvent(new CustomEvent('floor-click', { detail: OFFICE_ELEVATOR.stand }))
    }
    window.addEventListener('roof-arrive', arrive)
    window.addEventListener('office-elevator', officeElev)
    return () => (window.removeEventListener('roof-arrive', arrive), window.removeEventListener('office-elevator', officeElev))
  }, [joined])
  const roofMode = useStore((s) => s.roofMode)
  useEffect(() => {
    document.body.classList.toggle('zen', !!zen)
    document.body.classList.toggle('on-roof', floor === 'rooftop')
    document.body.classList.toggle('roof-build', roofMode === 'build')
    document.body.classList.toggle('roof-kart', roofMode === 'kart')
  }, [zen, floor, roofMode])
  // 옥상을 떠나면 특수 모드 정리
  useEffect(() => {
    if (floor !== 'rooftop' && roofMode) useStore.getState().set({ roofMode: null, kartHud: null })
  }, [floor, roofMode])
  if (!joined) return null
  const close = () => useStore.getState().set({ modal: null })
  return (
    <>
      <Transition />
      {floor === 'rooftop' && !zen && !roofMode && <RoofActions />}
      {floor === 'rooftop' && <SkyBuildUI />}
      {floor === 'rooftop' && <KartHUD />}
      {modal === 'kartStart' && (
        <Sheet onClose={close} className="kart-sheet">
          <KartStartModal onClose={close} />
        </Sheet>
      )}
      {floor === 'rooftop' && <ZenLayer />}
      {modal === 'elevator' && <ElevatorPanel onClose={close} />}
      {modal === 'elevatorRoof' && <ElevatorPanel roof onClose={close} />}
      {modal === 'garden' && <GardenModal onClose={close} />}
      {modal === 'piano' && <PianoModal onClose={close} />}
      {modal === 'roofBoard' && <BoardModal onClose={close} />}
      {modal === 'slot' && <SlotModal onClose={close} />}
      {modal === 'dart' && <DartModal onClose={close} />}
      {modal === 'pool' && <PoolModal onClose={close} />}
      {modal === 'eye' && <EyeTestModal onClose={close} />}
      {modal === 'bbq' && <BBQModal onClose={close} />}
      {modal === 'planeWrite' && <PlaneWriteModal onClose={close} />}
      {modal === 'planeRead' && <PlaneReadModal onClose={close} />}
    </>
  )
}

/* ───────── 옥상 하단 버튼 (가까운 오브젝트 · 활동 중) ───────── */
function RoofActions() {
  const near = useStore((s) => s.nearRoof)
  const roofAct = useStore((s) => s.roofAct)
  const modal = useStore((s) => s.modal)
  const [alt, setAlt] = useState(0)
  useEffect(() => {
    if (roofAct !== 'balloon') return
    const t = setInterval(() => setAlt(live.player.y), 200)
    return () => clearInterval(t)
  }, [roofAct])
  if (modal) return null
  const stand = () => window.dispatchEvent(new CustomEvent('stand-request'))
  if (roofAct === 'balloon')
    return (
      <div className="roof-hud balloon">
        <div className="rh-title">🎈 풍선 비행 중 · 고도 {alt.toFixed(1)}m</div>
        <div className="rh-keys">
          <span>
            <kbd>Space</kbd> 상승
          </span>
          <span>
            <kbd>Shift</kbd> 하강
          </span>
          <span>
            <kbd>WASD</kbd>/<kbd>↑↓←→</kbd> 이동
          </span>
        </div>
        <div className="rh-btns">
          <button onPointerDown={() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))} onPointerUp={() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }))} onPointerLeave={() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }))}>
            ⬆️ 상승
          </button>
          <button onPointerDown={() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' }))} onPointerUp={() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft' }))} onPointerLeave={() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft' }))}>
            ⬇️ 하강
          </button>
          <button className="land" onClick={() => window.dispatchEvent(new CustomEvent('roof-land'))}>
            🪂 착지하기
          </button>
        </div>
      </div>
    )
  if (roofAct)
    return (
      <div className="roof-hud">
        <div className="rh-title">{ACT_TITLE[roofAct] || '🛋️ 휴식 중'}</div>
        {roofAct === 'footbath' && <FootbathTimer />}
        <div className="rh-btns">
          {(roofAct === 'hammock' || roofAct === 'pyeong') && (
            <button className="zen-btn" onClick={() => (startZenMusic(), useStore.getState().set({ zen: true }))}>
              🌙 멍때리기 모드
            </button>
          )}
          <button onClick={stand}>⬆️ 일어나기</button>
        </div>
      </div>
    )
  if (!near) return null
  const a = ACTIONS[near]
  return (
    <div className="roof-hud">
      <div className="rh-title">{a.t}</div>
      <div className="rh-btns">
        <button className="main" onClick={() => onArrive(near)}>
          {a.b}
        </button>
      </div>
    </div>
  )
}

const ACT_TITLE = {
  hammock: '🪢 해먹에서 살랑살랑…',
  pyeong: '🛏️ 평상에 누워 솔솔 낮잠…',
  swing: '🪁 하늘 그네 타는 중 ~',
  beanbag: '🛋️ 빈백에서 휴식 중',
  footbath: '♨️ 따끈한 족욕 중… 노곤노곤',
}
// ♨️ 족욕: 몸이 점점 따뜻해지는 게이지
function FootbathTimer() {
  const [t, setT] = useState(0)
  useEffect(() => {
    const t0 = Date.now()
    const iv = setInterval(() => setT((Date.now() - t0) / 1000), 500)
    return () => clearInterval(iv)
  }, [])
  const k = Math.min(1, t / 60)
  const label = k < 0.25 ? '발끝이 따뜻해져요' : k < 0.6 ? '피로가 스르르 풀려요' : k < 1 ? '온몸이 노곤노곤…' : '완전 충전 완료! 🔋'
  return (
    <div className="fb-gauge">
      <i style={{ width: `${Math.round(k * 100)}%` }} />
      <span>
        🌡️ {label} · {Math.floor(t)}초
      </span>
    </div>
  )
}

/* ───────── 🛗 엘리베이터 버튼 패널 ───────── */
function ElevatorPanel({ roof, onClose }) {
  const [pressed, setPressed] = useState(null)
  const press = (f) => {
    setPressed(f)
    setTimeout(() => (f === 'R' ? goRooftop() : goOffice('elevator')), 450)
  }
  return (
    <Sheet onClose={onClose} className="elev-sheet">
      <div className="elev">
        <div className="elev-disp">
          <span className="arrow">{roof ? '▼' : '▲'}</span>
          <b>{roof ? 'R' : '1'}</b>
        </div>
        <div className="elev-btns">
          {roof ? (
            <>
              <button className={'elev-b' + (pressed === '1' ? ' lit' : '')} onClick={() => press('1')}>
                1
              </button>
              <button className="elev-b lit cur" disabled>
                R
              </button>
            </>
          ) : (
            <>
              <button className="elev-b lit cur" disabled>
                1
              </button>
              <button className={'elev-b' + (pressed === 'R' ? ' lit' : '')} onClick={() => press('R')}>
                R
              </button>
            </>
          )}
        </div>
        {roof ? (
          <button className="elev-go" onClick={() => press('1')}>
            🔽 1층 버튼 누르기
          </button>
        ) : (
          <button className="elev-go" onClick={() => press('R')}>
            🔼 R층 버튼 눌러보기
          </button>
        )}
      </div>
    </Sheet>
  )
}

/* ───────── 화면 전환 (엘리베이터 문 / 미끄럼틀) ───────── */
function Transition() {
  const t = useStore((s) => s.transition)
  useEffect(() => {
    if (!t) return
    const k = t.key
    const h = setTimeout(() => {
      const cur = useStore.getState().transition
      if (cur && cur.key === k) useStore.getState().set({ transition: null })
    }, 1500)
    return () => clearTimeout(h)
  }, [t && t.key])
  if (!t) return null
  if (t.kind === 'slide')
    return (
      <div className="trans slide" key={t.key}>
        <div className="whoosh">
          <span>💨</span>
          <b>슈웅~!</b>
        </div>
      </div>
    )
  return (
    <div className="trans elev-tr" key={t.key}>
      <div className="door l" />
      <div className="door r" />
      <div className="tr-floor">{t.label}</div>
    </div>
  )
}

/* ───────── 🌙 멍때리기 모드 ───────── */
function ZenLayer() {
  const zen = useStore((s) => s.zen)
  const [hint, setHint] = useState(true)
  useEffect(() => {
    if (!zen) return
    setHint(true)
    const h = setTimeout(() => setHint(false), 3500)
    const k = (e) => e.key === 'Escape' && exitZen()
    window.addEventListener('keydown', k)
    return () => (clearTimeout(h), window.removeEventListener('keydown', k))
  }, [zen])
  if (!zen) return null
  return (
    <div className="zen-layer" onClick={exitZen}>
      <div className={'zen-hint' + (hint ? '' : ' off')}>🌙 구름 · 노을 · 별똥별을 바라보는 중… 클릭하거나 ESC를 누르면 돌아가요</div>
    </div>
  )
}
function exitZen() {
  stopZenMusic()
  useStore.getState().set({ zen: false })
}

/* ───────── 🌱 공용 텃밭 ───────── */
const cool = {}
function GardenModal({ onClose }) {
  const garden = useStore((s) => s.garden)
  const me = useStore((s) => s.me)
  const [cheer, setCheer] = useState('')
  const [askCheer, setAskCheer] = useState(false)
  const [busy, setBusy] = useState(false)
  const i = stageOf(garden.count)
  const st = STAGES[i]
  const next = STAGES[i + 1]
  const prog = next ? (garden.count - st.at) / (next.at - st.at) : 1
  const doIt = async (k) => {
    if (cool[k] && Date.now() - cool[k] < 15000) return sysMsg(`${GARDEN_KINDS[k].e} 조금 전에 했어요. 잠시 후에 다시 해 주세요!`)
    setBusy(true)
    try {
      await careGarden(k, cheer)
      cool[k] = Date.now()
      sysMsg(`${GARDEN_KINDS[k].e} ${me.name}님이 반려 식물에게 ${GARDEN_KINDS[k].done}.`)
      setCheer('')
      setAskCheer(false)
    } catch (e) {
      console.warn(e)
      sysMsg('⚠️ 저장하지 못했어요. (Firebase 보안 규칙을 확인해 주세요)')
    }
    setBusy(false)
  }
  return (
    <Sheet onClose={onClose} className="garden-sheet">
      <div className="gd-hero">
        <div className="gd-stage">{st.e}</div>
        <div>
          <div className="gd-k">우리 회사 반려 식물 · {i + 1}단계</div>
          <h2>{st.l}</h2>
          <div className="gd-bar">
            <i style={{ width: `${Math.round(prog * 100)}%` }} />
          </div>
          <div className="gd-sub">
            함께 돌본 횟수 {garden.count}번 · {next ? `${next.at - garden.count}번 더 돌보면 '${next.l}'` : '활짝 피어 열매까지 맺었어요! 🍅'}
          </div>
        </div>
      </div>
      <div className="gd-steps">
        {STAGES.map((s, k) => (
          <span key={k} className={k <= i ? 'on' : ''}>
            {s.e} {s.l}
          </span>
        ))}
      </div>
      <div className="gd-btns">
        <button disabled={busy} onClick={() => doIt('water')}>
          💧 물 주기
        </button>
        <button disabled={busy} onClick={() => doIt('sun')}>
          ☀️ 햇빛 쬐어주기
        </button>
        <button disabled={busy} className={askCheer ? 'on' : ''} onClick={() => setAskCheer(!askCheer)}>
          💬 응원 한마디
        </button>
      </div>
      {askCheer && (
        <form
          className="gd-cheer"
          onSubmit={(e) => {
            e.preventDefault()
            doIt('cheer')
          }}
        >
          <input value={cheer} onChange={(e) => setCheer(e.target.value)} maxLength={30} placeholder="무럭무럭 자라라! 🌱" autoFocus />
          <button disabled={busy}>보내기</button>
        </form>
      )}
      <div className="gd-log">
        {garden.recent.length === 0 && <div className="dim">아직 아무도 돌보지 않았어요. 첫 번째로 물을 줘 볼까요?</div>}
        {garden.recent.map((r) => (
          <div key={r.id}>
            {GARDEN_KINDS[r.k].e} <b>{r.by}</b>님 {r.k === 'cheer' ? `“${r.text}”` : GARDEN_KINDS[r.k].done} <span>{hhmm(r.at)}</span>
          </div>
        ))}
      </div>
    </Sheet>
  )
}

/* ───────── 🎹 미니 피아노 (A~K 흰 건반 · W E T Y U 검은 건반) ───────── */
const WHITE = [
  { k: 'KeyA', l: 'A', n: '도', m: 0 },
  { k: 'KeyS', l: 'S', n: '레', m: 2 },
  { k: 'KeyD', l: 'D', n: '미', m: 4 },
  { k: 'KeyF', l: 'F', n: '파', m: 5 },
  { k: 'KeyG', l: 'G', n: '솔', m: 7 },
  { k: 'KeyH', l: 'H', n: '라', m: 9 },
  { k: 'KeyJ', l: 'J', n: '시', m: 11 },
  { k: 'KeyK', l: 'K', n: '도', m: 12 },
]
const BLACK = [
  { k: 'KeyW', l: 'W', m: 1, after: 0 },
  { k: 'KeyE', l: 'E', m: 3, after: 1 },
  { k: 'KeyT', l: 'T', m: 6, after: 3 },
  { k: 'KeyY', l: 'Y', m: 8, after: 4 },
  { k: 'KeyU', l: 'U', m: 10, after: 5 },
]
const SONGS = [
  { t: '학교종', keys: 'G G H H G G D G G D D S' },
  { t: '반짝반짝 작은별', keys: 'A A G G H H G F F D D S S A' },
  { t: '생일 축하', keys: 'G G H G K J G G H G S K' },
]
function PianoModal({ onClose }) {
  const [oct, setOct] = useState(0)
  const [down, setDown] = useState({})
  const octRef = useRef(0)
  octRef.current = oct
  const hit = (m) => playPiano(60 + octRef.current * 12 + m)
  useEffect(() => {
    const all = [...WHITE, ...BLACK]
    const kd = (e) => {
      if (e.repeat) return
      if (e.code === 'KeyZ') return setOct((o) => Math.max(-1, o - 1))
      if (e.code === 'KeyX') return setOct((o) => Math.min(1, o + 1))
      const key = all.find((x) => x.k === e.code)
      if (!key) return
      e.preventDefault()
      hit(key.m)
      setDown((d) => ({ ...d, [key.k]: true }))
    }
    const ku = (e) => setDown((d) => ({ ...d, [e.code]: false }))
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    return () => (window.removeEventListener('keydown', kd), window.removeEventListener('keyup', ku))
  }, [])
  const tap = (key) => {
    hit(key.m)
    setDown((d) => ({ ...d, [key.k]: true }))
    setTimeout(() => setDown((d) => ({ ...d, [key.k]: false })), 160)
  }
  return (
    <Sheet onClose={onClose} wide className="piano-sheet">
      <h2>🎹 옥상 미니 피아노</h2>
      <p className="sub">
        키보드 <kbd>A</kbd>~<kbd>K</kbd> 흰 건반 · <kbd>W</kbd> <kbd>E</kbd> <kbd>T</kbd> <kbd>Y</kbd> <kbd>U</kbd> 검은 건반 · <kbd>Z</kbd>/<kbd>X</kbd> 옥타브 내리기/올리기
      </p>
      <div className="pn-oct">
        <button onClick={() => setOct((o) => Math.max(-1, o - 1))}>◀</button>
        <span>옥타브 {oct > 0 ? `+${oct}` : oct}</span>
        <button onClick={() => setOct((o) => Math.min(1, o + 1))}>▶</button>
      </div>
      <div className="pn-keys">
        {WHITE.map((w) => (
          <button key={w.k} className={'pn-w' + (down[w.k] ? ' down' : '')} onPointerDown={() => tap(w)}>
            <span className="n">{w.n}</span>
            <kbd>{w.l}</kbd>
          </button>
        ))}
        {BLACK.map((b) => (
          <button key={b.k} className={'pn-b' + (down[b.k] ? ' down' : '')} style={{ left: `calc(${(b.after + 1) * 12.5}% - 3.4%)` }} onPointerDown={() => tap(b)}>
            <kbd>{b.l}</kbd>
          </button>
        ))}
      </div>
      <div className="pn-songs">
        {SONGS.map((s) => (
          <span key={s.t}>
            🎵 <b>{s.t}</b> {s.keys}
          </span>
        ))}
      </div>
    </Sheet>
  )
}

/* ───────── 🖍️ 공용 낙서 칠판 ───────── */
const BW = 960
const BH = 480
const CHALKS = ['#ffffff', '#ffe066', '#ffa8c5', '#a5d8ff', '#b2f2bb']
function BoardModal({ onClose }) {
  const board = useStore((s) => s.roofBoard)
  const cv = useRef()
  const [color, setColor] = useState(CHALKS[0])
  const [size, setSize] = useState(6)
  const [erase, setErase] = useState(false)
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const drawing = useRef(null)
  const bg = (g) => {
    g.fillStyle = '#2f4f3e'
    g.fillRect(0, 0, BW, BH)
  }
  useEffect(() => {
    const g = cv.current.getContext('2d')
    bg(g)
    if (board && board.img) {
      const img = new Image()
      img.onload = () => g.drawImage(img, 0, 0, BW, BH)
      img.src = board.img
    }
  }, [])
  const pt = (e) => {
    const r = cv.current.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * BW, ((e.clientY - r.top) / r.height) * BH]
  }
  const stroke = (a, b) => {
    const g = cv.current.getContext('2d')
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.strokeStyle = erase ? '#2f4f3e' : color
    g.globalAlpha = erase ? 1 : 0.88
    g.lineWidth = erase ? size * 4 : size
    g.beginPath()
    g.moveTo(a[0], a[1])
    g.lineTo(b[0], b[1])
    g.stroke()
    if (!erase) {
      // 분필 가루 느낌
      g.globalAlpha = 0.25
      g.fillStyle = color
      for (let i = 0; i < 3; i++) g.fillRect(b[0] + (Math.random() - 0.5) * size * 1.6, b[1] + (Math.random() - 0.5) * size * 1.6, 1.4, 1.4)
    }
    g.globalAlpha = 1
  }
  const down = (e) => {
    e.preventDefault()
    cv.current.setPointerCapture(e.pointerId)
    const p = pt(e)
    drawing.current = p
    stroke(p, [p[0] + 0.1, p[1] + 0.1])
    setDirty(true)
  }
  const move = (e) => {
    if (!drawing.current) return
    const p = pt(e)
    stroke(drawing.current, p)
    drawing.current = p
  }
  const up = () => (drawing.current = null)
  const clearAll = () => {
    bg(cv.current.getContext('2d'))
    setDirty(true)
  }
  const save = async () => {
    setBusy(true)
    try {
      let q = 0.78
      let img = cv.current.toDataURL('image/jpeg', q)
      while (img.length > 380000 && q > 0.3) img = cv.current.toDataURL('image/jpeg', (q -= 0.12))
      await saveBoard(img)
      sysMsg('🖍️ 낙서를 옥상 칠판에 걸었어요!')
      onClose()
    } catch (e) {
      console.warn(e)
      sysMsg('⚠️ 칠판에 저장하지 못했어요. (Firebase 보안 규칙을 확인해 주세요)')
      setBusy(false)
    }
  }
  return (
    <Sheet onClose={onClose} wide className="board-sheet">
      <h2>🖍️ 공용 낙서 칠판</h2>
      <p className="sub">
        마우스(터치)로 그려 보세요. [칠판에 걸기]를 누르면 옥상의 큰 칠판에 실시간으로 걸려요.
        {board && board.by ? ` · 마지막 낙서: ${board.by} ${hhmm(board.at)}` : ''}
      </p>
      <div className="bd-tools">
        {CHALKS.map((c) => (
          <button key={c} className={'chalk' + (!erase && color === c ? ' on' : '')} style={{ background: c }} onClick={() => (setColor(c), setErase(false))} title="분필" />
        ))}
        <span className="sep" />
        {[3, 6, 12].map((s) => (
          <button key={s} className={'size' + (size === s ? ' on' : '')} onClick={() => setSize(s)} title="굵기">
            <i style={{ width: s + 2, height: s + 2 }} />
          </button>
        ))}
        <span className="sep" />
        <button className={'tool' + (erase ? ' on' : '')} onClick={() => setErase(!erase)}>
          🧽 지우개
        </button>
        <button className="tool" onClick={clearAll}>
          🗑️ 전체 지우기
        </button>
      </div>
      <canvas ref={cv} width={BW} height={BH} className="bd-canvas" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div className="sheet-foot">
        <button className="ghost" onClick={onClose}>
          닫기
        </button>
        <button className="go small" disabled={busy || !dirty} onClick={save}>
          {busy ? '거는 중…' : '🖼️ 칠판에 걸기'}
        </button>
      </div>
    </Sheet>
  )
}
