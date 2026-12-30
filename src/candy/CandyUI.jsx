// ☁️ v60 3층 솜사탕나라 화면 UI — 가까이 가면 카드 · 슈가 러시 남은 시간
import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { CANDY_SPOTS } from './layout'
import { backToRoof, makeCottonCandy, eatCottonCandy, sugarOn } from './candy'

const CARDS = {
  backDoor: { t: '🚪 솜사탕 문', sub: '이 문으로만 옥상에 돌아갈 수 있어요 (다시 오려면 옥상의 그 문을 찾아오세요 🤫)' },
  machine: { t: '🍭 무지개 솜사탕 기계', sub: '위이잉~ 돌리면 몽글몽글 무지개 솜사탕! 한입 먹으면 1분 동안 슈가 러시 💖' },
  pudding: { t: '🍮 탱글탱글 거대 푸딩', sub: '올라가면 찰랑찰랑 통통! 착지 직전에 Space → 콤보로 더 높이 · 5 COMBO면 하늘까지' },
  fountain: { t: '🍫 핑크 초콜릿 분수', sub: '퐁퐁 솟아오르는 딸기 초콜릿… 냄새만 맡아도 달콤해요' },
}

export function CandyUI() {
  const floor = useStore((s) => s.floor)
  const joined = useStore((s) => s.joined)
  useEffect(() => {
    const go = (e) => {
      const sp = CANDY_SPOTS[e.detail && e.detail.id]
      if (!sp || useStore.getState().floor !== 'candy') return
      window.dispatchEvent(new CustomEvent('floor-click', { detail: { x: sp.stand.x, z: sp.stand.z } }))
    }
    window.addEventListener('candy-approach', go)
    return () => window.removeEventListener('candy-approach', go)
  }, [])
  useEffect(() => {
    document.body.classList.toggle('on-candy', floor === 'candy')
  }, [floor])
  if (!joined || floor !== 'candy') return null
  return (
    <>
      <CandyCard />
      <SugarPill />
      <CandyToast />
    </>
  )
}
function CandyCard() {
  const near = useStore((s) => s.nearCandy)
  const holding = useStore((s) => s.holding)
  const modal = useStore((s) => s.modal)
  if (!near || modal || !CARDS[near]) return null
  const c = CARDS[near]
  return (
    <div className="candy-card">
      <h4>{c.t}</h4>
      <p>{c.sub}</p>
      <div className="cc-btns">
        {near === 'backDoor' && <button onClick={backToRoof}>🚪 옥상으로 돌아가기</button>}
        {near === 'machine' && (
          <>
            <button onClick={makeCottonCandy} disabled={holding === 'cottoncandy'}>
              🍭 무지개 솜사탕 만들기
            </button>
            <button className="alt" onClick={eatCottonCandy} disabled={holding !== 'cottoncandy'}>
              😋 한입 먹기
            </button>
          </>
        )}
      </div>
    </div>
  )
}
// 손에 솜사탕을 들고 있으면 어디서든 한입 먹기 · 슈가 러시 남은 시간
function SugarPill() {
  const sugar = useStore((s) => s.sugar)
  const holding = useStore((s) => s.holding)
  const near = useStore((s) => s.nearCandy)
  const [, tick] = useState(0)
  useEffect(() => {
    const iv = setInterval(() => {
      const st = useStore.getState()
      if (st.sugar && !sugarOn(st.sugar.until)) st.set({ sugar: null })
      tick((n) => n + 1)
    }, 1000)
    return () => clearInterval(iv)
  }, [])
  if (sugar && sugarOn(sugar.until)) return <div className="sugar-pill">💖 슈가 러시 {Math.ceil((sugar.until - Date.now()) / 1000)}초</div>
  if (holding === 'cottoncandy' && near !== 'machine')
    return (
      <button className="sugar-pill" style={{ border: 0, cursor: 'pointer', font: 'inherit', fontWeight: 900 }} onClick={eatCottonCandy}>
        😋 솜사탕 한입 먹기
      </button>
    )
  return null
}
// 펫 알림과 같은 자리(petMsg)를 3층에서도 보여 줌
function CandyToast() {
  const msg = useStore((s) => s.petMsg)
  if (!msg) return null
  return (
    <div className="pet-hud">
      <div className="pet-msg">{msg}</div>
    </div>
  )
}
