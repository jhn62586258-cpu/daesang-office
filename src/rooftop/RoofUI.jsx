import { goCandy } from '../candy/candy'
import { pressZeroG, summonBolt, startDance, ChaosHUD } from './Chaos'
import { TrampHUD } from './Fun56'
import { drinkPotion } from '../Morph'
import { IglooBar } from './Bamboo'
import { SnowGalleryModal } from './SnowGallery'
import { SnowDecorModal } from './SnowDecor'
import { SnowPlayBar, makeDuck, setSnowTool, clearSnow } from './SnowPlay'
// 🌿 비밀 옥상 정원 화면 (엘리베이터 · 텃밭 · 낙서 칠판 · 멍때리기 · 풍선 비행 · 족욕 · 🕹️ 아케이드)
// ※ 기본 UI·가이드 맵에는 옥상 안내를 넣지 않습니다. 1층 엘리베이터 문을 직접 눌러야만 열려요.
import { useEffect, useRef, useState } from 'react'
import { useStore, live } from '../store'
import { Sheet, sysMsg } from '../UI'
import { OFFICE_ELEVATOR, ROOF_SPOTS } from './layout'
import { goRooftop, goOffice, initRooftop, careGarden, GARDEN_KINDS, STAGES, stageOf, saveBoard, startZenMusic, stopZenMusic, sfx } from './roof'
import { SnowballHUD, initSnowball } from './Snowball'
import { IceFishHUD } from './Winter'
import { initHealing } from './healing'
import { PetHUD, MallowGauge, StarSky } from './HealingUI'
import { EyeTestModal } from './RoofGames'
import { ArcadeModals, arcadeArrive, ARCADE_ACTIONS } from './arcade/ArcadeUI'
import { KartHUD, KartStartModal } from './Kart'

const hhmm = (t) => new Date(t).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })

/* ───────── 오브젝트에 도착했을 때 할 일 ───────── */
function onArrive(id) {
  const set = (m) => useStore.getState().set({ modal: m })
  const act = (kind) => window.dispatchEvent(new CustomEvent('roof-activity', { detail: { kind, spot: id } }))
  if (id === 'elevator') return set('elevatorRoof')
  if (id === 'garden') return set('garden')
  if (id === 'board') return set('roofBoard')
  if (id === 'kart') return set('kartStart')
  // ❄️ v28 겨울 체험
  if (id === 'camp') return act('camp') // 🔥 v32 캠프파이어 & 마시멜로
  if (id === 'stars') return act('stargaze') // 🌠 v32 별똥별 소원 빌기
  if (id === 'potion') return drinkPotion() // 🧪 v56
  if (id === 'candyDoor') return goCandy() // 🚪 v60 (비밀)
  if (id === 'zerog') return pressZeroG() // 🚨 v57
  if (id === 'snack' || id === 'snowplay' || id === 'tramp') return
  if (arcadeArrive(id)) return // 🕹️ v22 리듬 · 명예의 전당 · 펀치 · 두더지 · 낚시터
  if (id === 'drafting') return set('eye')
  if (id === 'hammock') return act('hammock')
  if (id === 'pyeong') return act('pyeong')
  if (id === 'footbath') return (sfx.splash(), act('footbath'))
  if (id.startsWith('onsen')) return (sfx.splash(), useStore.getState().set({ sheep: true }), act('onsen')) // ♨️ v47 대욕탕 입장 = 양머리 자동 착용
  if (id === 'swing') return act('swing')
  if (id === 'balloon') return act('balloon')
}
const ACTIONS = {
  elevator: { t: '🛗 엘리베이터', b: '🔽 1층 버튼 누르기' },
  garden: { t: '🌱 우리 회사 반려 식물', b: '🌱 돌보러 가기' },
  hammock: { t: '🪢 해먹', b: '🪢 해먹에 눕기' },
  onsenRock: { t: '🌲 편백나무 대욕탕', sub: '노란 오리들이 둥둥 · 들어가면 수건 양머리 착용!', b: '♨️ 온천욕 하기', extra: [{ b: '🐑 양머리 쓰기 / 벗기', run: () => toggleSheep() }] },
  snowplay: {
    t: '🦆 눈오리 메이커 & 눈놀이',
    sub: '눈밭 어디서나 위쪽 ❄️ 눈놀이 버튼으로도 할 수 있어요',
    buttons: [
      { b: '🦆 눈오리 찍기', run: () => makeDuck() },
      { b: '⛄ 눈덩이 굴리기', run: () => setSnowTool('roll') },
      { b: '✍️ 눈에 글씨 쓰기', run: () => setSnowTool('draw') },
      { b: '🧹 눈밭 정리', run: () => clearSnow() },
    ],
  },
  tramp: { t: '🎪 방방이 (트램펄린)', sub: '올라서면 자동으로 통통! 착지 직전에 Space → 콤보 · 5 COMBO면 구름 위까지 ☁️', buttons: [] },
  potion: {
    t: '🧪 수상한 변신 물약 자판기',
    sub: '🐜 소인국 · 🦖 거인 · 👻 투명인간 중 하나로 3분 동안 변신! (동료들도 다 봐요)',
    b: '🧪 변신 물약 뽑기',
    extra: [
      { b: '⚡ 번개 소환', run: () => summonBolt() },
      { b: '🪩 미러볼 터뜨리기', run: () => startDance('burst') },
    ],
  },
  candyDoor: { t: '🚪 수상한 솜사탕 문', sub: '문틈으로 달콤한 냄새가 솔솔… 이 문은 어디로 이어질까요?', b: '🚪 솜사탕 비밀 문 열기' },
  zerog: { t: '🚨 절대 누르지 마시오', sub: '…정말 누를 거예요? 옥상 전체가 15초 동안 무중력이 됩니다', b: '🔴 그래도 누른다' },
  onsenHinoki: { t: '🌲 히노끼탕', b: '♨️ 온천욕 하기' },
  onsenYuzu: { t: '🍋 유자탕', b: '♨️ 온천욕 하기' },
  camp: { t: '🔥 캠프파이어 & 마시멜로', b: '🍡 통나무 의자에 앉아 마시멜로 굽기', extra: [{ b: '🍫 핫초코 들기', run: () => holdSnack('cocoa') }] },
  stars: { t: '🌠 별 보기 빈백 & 천체 망원경', b: '🌠 별똥별 보기 & 소원 빌기' },
  kart: { t: '🛷 눈썰매 레이싱 출발점', b: '🛷 눈썰매 타기' },
  drafting: { t: '📐 야외 제도 테이블', b: '📐 도면 눈대중 테스트' },
  swing: { t: '🪁 하늘 그네', b: '🪁 그네 타기' },
  board: { t: '🖍️ 낙서 칠판', b: '🖍️ 낙서하기' },
  balloon: { t: '🎈 풍선 다발', b: '🎈 풍선 들고 날아오르기' },
  ...ARCADE_ACTIONS,
  // ❄️ v28 겨울 체험
  snack: {
    t: '🏮 붕어빵 포장마차',
    buttons: [
      { b: '🐟 붕어빵 들기', run: () => holdSnack('fishbread') },
      { b: '🍠 군고구마 들기', run: () => holdSnack('goguma') },
    ],
  },
}
export function toggleSheep() {
  const st = useStore.getState()
  st.set({ sheep: !st.sheep })
}
function holdSnack(kind) {
  useStore.getState().set({ holding: kind, holdUntil: Date.now() + 180000 })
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
    initSnowball() // ❄️ v27 옥상 눈싸움
    initHealing() // 🌠 v32 별똥별 소원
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
  const roofAct = useStore((s) => s.roofAct)
  useEffect(() => {
    document.body.classList.toggle('zen', !!zen)
    document.body.classList.toggle('on-roof', floor === 'rooftop')
    document.body.classList.toggle('roof-build', roofMode === 'build')
    document.body.classList.toggle('roof-kart', roofMode === 'kart')
  }, [zen, floor, roofMode])
  // 옥상을 떠나면 특수 모드 정리
  useEffect(() => {
    if (floor !== 'rooftop' && roofMode) useStore.getState().set({ roofMode: null, kartHud: null })
    if (floor !== 'rooftop' && useStore.getState().snowMode) useStore.getState().set({ snowMode: false })
  }, [floor, roofMode])
  if (!joined) return null
  const close = () => useStore.getState().set({ modal: null })
  return (
    <>
      <Transition />
      {floor === 'rooftop' && !zen && !roofMode && <RoofActions />}
      {floor === 'rooftop' && !zen && !roofMode && roofAct !== 'stargaze' && <SnowballHUD />}
      {floor === 'rooftop' && !zen && !roofMode && !modal && <PetHUD />}
      {floor === 'rooftop' && !zen && !roofMode && !modal && !roofAct && <SnowPlayBar />}
      {floor === 'rooftop' && <SnowDecorModal />}
      {floor === 'rooftop' && <SnowGalleryModal />}
      {floor === 'rooftop' && !modal && <IglooBar />}
      {floor === 'rooftop' && <TrampHUD />}
      {floor === 'rooftop' && <ChaosHUD />}
      {floor === 'rooftop' && roofAct === 'stargaze' && <StarSky />}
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
      {modal === 'roofBoard' && <BoardModal onClose={close} />}
      {modal === 'eye' && <EyeTestModal onClose={close} />}
      <ArcadeModals modal={modal} onClose={close} />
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
  if (roofAct === 'stargaze') return null // 🌠 밤하늘 화면이 버튼을 대신함
  if (roofAct)
    return (
      <div className="roof-hud">
        <div className="rh-title">{ACT_TITLE[roofAct] || '🛋️ 휴식 중'}</div>
        {(roofAct === 'footbath' || roofAct === 'onsen') && <FootbathTimer />}
        {roofAct === 'onsen' && <SheepBtn />}
        {roofAct === 'camp' && <MallowGauge />}
        {roofAct === 'icefish' && <IceFishHUD />}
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
      {a.sub && <div className="rh-sub">{a.sub}</div>}
      <div className="rh-btns">
        {a.buttons ? (
          a.buttons.map((x, i) => (
            <button key={i} className="main" onClick={x.run}>
              {x.b}
            </button>
          ))
        ) : (
          <button className="main" onClick={() => onArrive(near)}>
            {a.label ? a.label() : a.b}
          </button>
        )}
        {a.extra &&
          a.extra.map((x, i) => (
            <button key={'x' + i} onClick={x.run}>
              {x.b}
            </button>
          ))}
      </div>
    </div>
  )
}

const ACT_TITLE = {
  hammock: '🪢 해먹에서 살랑살랑…',
  pyeong: '🛏️ 평상에 누워 솔솔 낮잠…',
  swing: '🪁 하늘 그네 타는 중 ~',
  beanbag: '🛋️ 빈백에서 휴식 중',
  footbath: '♨️ 히노끼 노천탕에 발 담그고 노곤노곤…',
  onsen: '♨️ 편백나무 대욕탕에서 노곤노곤…',
  camp: '🔥 타닥타닥 모닥불 앞에서 마시멜로 굽는 중',
  icefish: '🎣 얼음 구멍에 낚싯줄 드리우는 중…',
  fire: '🔥 벽난로 앞에서 불멍 중… 따뜻해요',
}
// ♨️ 족욕: 몸이 점점 따뜻해지는 게이지
function SheepBtn() {
  const sheep = useStore((s) => s.sheep)
  return (
    <button className={'sheep-btn' + (sheep ? ' on' : '')} onClick={toggleSheep}>
      🐑 {sheep ? '양머리 벗기' : '양머리 쓰기'}
    </button>
  )
}
function FootbathTimer() {
  const [t, setT] = useState(0)
  useEffect(() => {
    const t0 = Date.now()
    const iv = setInterval(() => setT((Date.now() - t0) / 1000), 500)
    return () => clearInterval(iv)
  }, [])
  const k = Math.min(1, t / 60)
  const label = k < 0.25 ? '몸이 따뜻해져요' : k < 0.6 ? '피로가 스르르 풀려요' : k < 1 ? '온몸이 노곤노곤…' : '완전 충전 완료! 🔋'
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
  if (t.kind === 'candy')
    return (
      <div className="trans candy-tr" key={t.key}>
        <div className="ct-swirl" />
        <div className="ct-txt">{t.label === '🌿' ? '🌿 옥상으로 퐁!' : '🍭 솜사탕나라로 퐁!'}</div>
      </div>
    )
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
