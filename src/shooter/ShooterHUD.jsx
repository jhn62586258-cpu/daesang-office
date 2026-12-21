// 🔫 v25 오피스 서바이벌 — 화면 UI (상단 버튼 · 조준점 · HP · 탄창 · 점수 · 킬 로그 · 점수판)
import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { S, MAX_HP, MAG, enterShooter, exitShooter } from './shooter'

// 상단 바 버튼 (1층에서만)
export function ShooterButton() {
  const on = useStore((s) => s.shooter)
  const floor = useStore((s) => s.floor)
  const joined = useStore((s) => s.joined)
  if (!joined || floor === 'rooftop') return null
  return (
    <button className={'pill sh-btn' + (on ? ' on' : '')} onClick={() => (on ? exitShooter() : enterShooter())} title={on ? '슈팅 모드 끝내기 (점수는 명예의 전당에 저장)' : '사무실을 무대로 물총 슈팅! (WASD 이동 · 마우스 조준 · 클릭 발사)'}>
      {on ? '🏳️ 서바이벌 종료' : '🔫 오피스 서바이벌'}
    </button>
  )
}

export function ShooterOverlay() {
  const on = useStore((s) => s.shooter)
  const h = useStore((s) => s.shHud)
  const locked = useStore((s) => s.shLocked)
  const board = useStore((s) => s.shBoard)
  const players = useStore((s) => s.shPlayers) || {}
  const me = useStore((s) => s.me)
  const result = useStore((s) => s.shResult)
  const [, tick] = useState(0)
  // 조준점 · 피격 표시는 짧게 바뀌므로 가볍게 다시 그림
  useEffect(() => {
    if (!on) return
    const t = setInterval(() => tick((n) => (n + 1) % 1e6), 100)
    document.body.classList.add('shooter-on')
    return () => (clearInterval(t), document.body.classList.remove('shooter-on'))
  }, [on])
  if (!on) return result ? <ResultToast r={result} /> : null
  if (!h) return null
  const now = performance.now()
  const hitOn = S.hitMark > now
  const hurtOn = now - (S.hurtFlash || 0) < 350
  const rows = [{ n: me ? me.name : '나', k: h.kills, d: h.deaths, s: h.score, hp: h.hp, me: true }, ...Object.values(players).map((p) => ({ n: p.n, k: p.k, d: p.d, s: p.s, hp: p.hp }))].sort((a, b) => b.s - a.s)
  return (
    <div className="sh-ov">
      <div className={'sh-cross' + (hitOn ? ' hit' : '')}>
        <i />
        <i />
        <i />
        <i />
      </div>
      {hurtOn && <div className="sh-hurt" />}
      {h.dead && (
        <div className="sh-dead">
          <b>💦 흠뻑 젖었어요!</b>
          <span>잠시 후 다른 자리에서 부활해요</span>
        </div>
      )}
      {!locked && !h.dead && (
        <div className="sh-lock">
          <b>🖱️ 화면을 클릭하면 조준 시작</b>
          <span>마우스 조준 · 클릭 발사 · WASD 이동 · Shift 달리기 · Space 점프 · R 재장전 · Tab 점수판 · Esc 조준 해제</span>
          <span className="dim">트랙패드라면 Q / E (또는 ← →)로도 돌 수 있어요</span>
        </div>
      )}
      <div className="sh-top">
        <span className="sc">{h.score.toLocaleString('ko-KR')}점</span>
        <span>🤖 {h.botKills}</span>
        <span>💦 {h.kills}킬</span>
        <span>☠️ {h.deaths}</span>
        <span className="dim">{Object.keys(players).length ? `함께 ${Object.keys(players).length}명` : '혼자 · 물총봇 4대'}</span>
      </div>
      <div className="sh-feed">
        {h.feed.map((f) => (
          <div key={f.at + f.text}>{f.text}</div>
        ))}
      </div>
      <div className="sh-bottom">
        <div className="hp">
          <span>HP</span>
          <i>
            <b style={{ width: (h.hp / MAX_HP) * 100 + '%', background: h.hp > 50 ? '#51cf66' : h.hp > 25 ? '#fcc419' : '#ff6b6b' }} />
          </i>
          <em>{h.hp}</em>
        </div>
        <div className="ammo">
          💧 {h.reload ? '재장전 중…' : `${h.ammo} / ${MAG}`}
          <i>
            <b style={{ width: (h.ammo / MAG) * 100 + '%' }} />
          </i>
        </div>
      </div>
      {board && (
        <div className="sh-board">
          <h4>🔫 오피스 서바이벌 점수판</h4>
          <table>
            <thead>
              <tr>
                <th>이름</th>
                <th>점수</th>
                <th>킬</th>
                <th>데스</th>
                <th>HP</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.n} className={r.me ? 'me' : ''}>
                  <td>{r.n}</td>
                  <td>{r.s.toLocaleString('ko-KR')}</td>
                  <td>{r.k}</td>
                  <td>{r.d}</td>
                  <td>{r.hp}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="dim">봇 맞힘 +10 · 봇 격파 +100 · 사람 맞힘 +20 · 사람 쓰러뜨림 +300 · 쓰러지면 -50</p>
        </div>
      )}
      <button className="sh-exit" onClick={() => exitShooter()}>
        🏳️ 그만하기
      </button>
    </div>
  )
}
function ResultToast({ r }) {
  useEffect(() => {
    const t = setTimeout(() => useStore.getState().set({ shResult: null }), 6000)
    return () => clearTimeout(t)
  }, [r])
  return (
    <div className="sh-result">
      <b>🔫 이번 판 {r.score.toLocaleString('ko-KR')}점</b>
      <span>
        봇 {r.botKills} · 킬 {r.kills} · 데스 {r.deaths}
        {r.isBest ? (r.rank <= 3 ? ` · 🏆 ${r.rank}위!` : ' · 개인 최고!') : ''}
      </span>
    </div>
  )
}
