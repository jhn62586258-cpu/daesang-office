// 🎮 v43 게임존 새 게임기 7대 — 각 게임은 public/games/ 의 단독 HTML (전체 화면 iframe)
//   file 이 서버에 없으면 "게임 파일을 기다리는 중" 안내가 뜸 (업로드하면 바로 실행)
export const NEW_GAMES = [
  { id: 'gWarr', e: '🧱', t: '와르르 수정', sub: '굴러오는 수정요청 뭉치를 쏘며 100m 준공까지 오르기', file: 'warr.html', body: '#e8590c', accent: '#ffe066' },
  { id: 'gPlane', e: '✈️', t: '납품 비행', sub: '도면 종이비행기로 발주처까지 날아가는 레이스', file: 'delivery-flight.html', body: '#1c7ed6', accent: '#ffffff' },
  { id: 'gBrawl', e: '🏃', t: '칼퇴 난투', sub: '50인 난투! 끝까지 살아남아 칼퇴하라', file: 'kaltoe-brawl.html', body: '#c92a2a', accent: '#ffd43b' },
  { id: 'gFlower', e: '🌺', t: '도면꽃이 피었습니다', led: '도면꽃', sub: '100명이 겨루는 경주 · 평촌자이아이파크 맵 포함', file: 'dobyeon-flower.html', body: '#d6336c', accent: '#fff0f6' },
  { id: 'gToegeun', e: '🏠', t: '퇴근 대작전', sub: '모바일용 방치형 서바이벌 · 무사히 퇴근하기', file: 'toegeun.html', body: '#5f3dc4', accent: '#e5dbff' },
  { id: 'gSnow', e: '🏂', t: '스노우보드', sub: '하얀 설원을 가르며 내려가는 스노우보드 활강', file: 'snowboard.html', body: '#4dabf7', accent: '#ffffff' },
  { id: 'gJet', e: '🛩️', t: '전투기 격추', sub: '하늘을 지켜라! 적 전투기를 격추하는 공중전', file: 'jet.html', body: '#343a40', accent: '#ff922b' },
]
export const GAME_BY_ID = Object.fromEntries(NEW_GAMES.map((g) => [g.id, g]))

// 🕹️ v44 게임기 머리 위 LED 이름표 · 다가가면 흐르는 한 줄 설명
export const LED = {
  volley: { e: '🏸', t: '배드민턴', c: '#4dabf7', d: '관리부 vs 설계부! 셔틀콕 스매시로 11점 먼저 내면 승리' },
  derby: { e: '⚾', t: '야구', c: '#51cf66', d: '9회말 2아웃 · 마무리 투수 또는 끝내기 타자로 승부' },
  space: { e: '🚀', t: '갤럭시', c: '#ff6b6b', d: '고전 편대 슈팅! 급강하하는 외계 편대를 모두 격추하라' },
  ...Object.fromEntries(NEW_GAMES.map((g) => [g.id, { e: g.e, t: g.led || g.t, c: g.accent === '#ffffff' ? '#74c0fc' : g.accent === '#fff0f6' ? '#f783ac' : g.accent === '#e5dbff' ? '#b197fc' : g.accent, d: g.sub }])),
}
