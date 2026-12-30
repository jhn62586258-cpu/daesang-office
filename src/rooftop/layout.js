// 🌿 비밀 옥상 정원 배치 (1층과 같은 좌표계: x 0~28.55, z 0~9.6 · 바닥 y=0)
// 이 파일과 rooftop 폴더의 코드는 1층 사무실(layout.js · Office.jsx)과 분리되어 있습니다.
//
//  z 작음(북쪽 · 화면 위) ───────────────────────────────────────────────
//   🎵 리듬  🏆 명예의 전당  🥊 펀치  🔨 두더지   🖍️ 칠판   🪁 그네  🎈 풍선   🛝 놀이터 미끄럼틀
//   🛗 엘리베이터   (🕹️ 아케이드 코너)  🌱 공용 텃밭                 📐 제도 테이블    🏎️ 카트 정류장
//              ♨️ 족욕 존     🌳 ─ 해먹 ─ 🌳   (잔디밭)                 🎣 옥상 낚시터 (+ 피크닉 테이블)
//                           🛏️ 평상          ✈️ 이면지함
//  z 큼(남쪽 · 화면 아래) ───────────────────────────────────────────────

// 난간 안쪽으로 걸을 수 있는 범위
export const ROOF = { x1: 0.75, x2: 27.8, z1: 0.75, z2: 8.85 }

// 1층 엘리베이터 (부출입구 쪽 통로, 변소영 대표님실 벽 동쪽 면)
export const OFFICE_ELEVATOR = { x: 4.82, z: 8.2, stand: { x: 5.65, z: 8.2 } }

// 구역 (바닥 재질)
export const GRASS = { x1: 7.0, x2: 19.0, z1: 4.45, z2: 8.85 } // 🌿 중앙 잔디밭
export const SPA_DECK = { x1: 0.75, x2: 6.4, z1: 5.95, z2: 8.85 } // ♨️ 족욕 존 데크
export const FISH_DECK = { x1: 20.2, x2: 27.8, z1: 5.2, z2: 8.85 } // 🎣 낚시터 데크 (v22: 옛 BBQ 존)

// 옥상 오브젝트 위치 · 다가설 자리(stand) · 반응 거리(r)
// 🕹️ v45 감성 루프탑: 밝은 화이트·우드 아케이드 키오스크 2대 + 황금 트로피 (옛 오락실 부스 · 검은 전광판 철거)
// 🕹️ v46 귀여운 미니 오락실: 파스텔 레트로 게임기 3대 + 트로피 진열대 + 정원등
// 🕹️ v47 파스텔 레트로 게임기 딱 1대 (10종 선택 팝업) + 옆에 LED 명예의 전당
export const KIOSKS = [{ id: 'kiosk3', x: 4.35, z: 1.25, color: '#ffc9de', accent: '#f06595' }]
export const TROPHY = { x: 8.25, z: 1.2 } // (v46 진열대 · 호환용 값)
export const BAMBOO = { x: 19.95, z: 7.85, r: 0.78 } // 🎋 v54 대나무숲 이글루 (익명 외침 · 걸어 들어갈 수 있음)
export const ZEROG = { x: 8.75, z: 1.1 } // 🚨 v57 무중력 비상 버튼
export const POTION = { x: 2.75, z: 1.15 } // 🧪 v56 변신 물약 자판기 (분홍 게임기 왼쪽)
export const JUMPSIGN = { x: 18.15, z: 1.15 } // 🏆 v56 오늘의 점프왕 표지판
export const KARTBOARD = { x: 27.15, z: 5.5 } // 🏂 v56 오늘의 보드 랭킹 표지판
export const TRAMP = { x: 16.6, z: 2.2, r: 1.05, h: 0.3 } // 🤸 방방이 (반지름 · 매트 높이)
export const SNOWPLAY = { x: 10.6, z: 1.15 } // 🦆 눈오리 메이커 스테이션
// 🌲 v46 눈 쌓인 아담한 전나무 (구석 · 구역 사이) — s: 크기
export const FIRS = [
  { x: 1.0, z: 1.0, s: 1.0 },
  { x: 13.4, z: 1.0, s: 0.85 },
  { x: 19.9, z: 6.2, s: 0.9 },
  { x: 27.3, z: 1.0, s: 0.95 },
  { x: 27.35, z: 8.45, s: 0.85 },
  { x: 0.95, z: 8.45, s: 0.8 },
  { x: 7.45, z: 8.4, s: 0.75 },
  { x: 15.4, z: 8.35, s: 0.85 },
]
// 💡 v46 따뜻한 정원 가로등
export const LAMPS = [] // v47: 가로등 기둥 전부 철거
export const LAMPS_OLD = [
  [9.3, 1.05],
  [3.3, 3.2],
  [8.7, 5.25],
  [14.4, 4.0],
  [19.7, 3.0],
  [20.35, 7.6],
  [12.6, 6.55],
  [24.95, 5.0],
]
// 🪨 v46 돌 징검다리 길 (구역 사이를 이어 줌)
export const STONE_PATHS = [] // v47: 회색 자갈(징검다리) 전부 철거
export const STONE_PATHS_OLD = [
  [[3.4, 4.85], [6.0, 4.95], [9.6, 4.75], [13.0, 4.85], [16.6, 4.75], [19.2, 4.6], [21.0, 5.35], [23.6, 5.75], [25.6, 6.0]], // 동서 큰길
  [[5.55, 4.7], [5.55, 3.0]], // ↑ 미니 오락실
  [[11.0, 4.9], [11.6, 6.3]], // ↓ 캣타워 · 낮잠 코너
  [[4.6, 4.95], [4.3, 6.05]], // ↓ 노천탕
  [[16.6, 4.7], [16.6, 3.05]], // ↑ 하늘 그네
  [[11.2, 4.75], [11.2, 2.6]], // ↑ 제도 테이블
  [[21.1, 5.3], [22.2, 5.15]], // ↑ 텃밭
  [[22.4, 5.5], [22.4, 6.9]], // ↓ 붕어빵
  [[24.15, 5.75], [24.15, 3.2]], // ↑ 모닥불
]
export const BOOTH = { x: 7.0, z: 3.1, gap: 1.0, back: 0.37 } // (v44 부스 · 호환용 값)
export const ROOF_SPOTS = {
  // 🎮 게임존: 키오스크 2대 + 🏆 트로피
  kiosk3: { x: 4.35, z: 1.25, stand: { x: 4.35, z: 2.4 }, r: 1.1 }, // 🕹️ 파스텔 게임기 (10종)
  fame: { x: 6.75, z: 0.85, stand: { x: 6.75, z: 2.05 }, r: 1.1 }, // 🏆 LED 명예의 전당 (깔끔한 크기)
  // ❄️ v47 눈놀이 스테이션 (눈오리 메이커 바구니 · 샘플 진열 선반) — 버튼은 눈밭 어디서나
  candyDoor: { x: 14.65, z: 0.98, stand: { x: 14.65, z: 2.05 }, r: 0.95 }, // 🚪 (비밀)
  zerog: { x: 8.75, z: 1.1, stand: { x: 8.75, z: 2.2 }, r: 0.95 }, // 🚨 v57 절대 누르지 마시오 (무중력)
  potion: { x: 2.75, z: 1.15, stand: { x: 2.75, z: 2.3 }, r: 1.0 }, // 🧪 v56 수상한 변신 물약 자판기
  snowplay: { x: 10.6, z: 1.15, stand: { x: 10.6, z: 2.3 }, r: 1.2 },
  // 🤸 v47 방방이(트램펄린) — 옛 그네 자리, 올라가면 통통
  tramp: { x: 16.6, z: 2.2, stand: { x: 16.6, z: 3.55 }, r: 1.6 },
  elevator: { x: 1.55, z: 4.5, stand: { x: 3.0, z: 4.5 }, r: 1.5 }, // 엘리베이터 탑(문은 동쪽)
  // 🕹️ v22 아케이드 코너 (옛 슬롯 · 다트 · 당구대 · 피아노 자리)
  board: { x: 21.8, z: 0.85, stand: { x: 21.8, z: 2.05 }, r: 1.5 }, // 🖍️ 공용 낙서 칠판 (v42: 🍢 먹거리 힐링존으로 이사)
  balloon: { x: 19.5, z: 1.05, stand: { x: 19.5, z: 2.15 }, r: 1.3 }, // 🎈 풍선 다발
  // 🏮 겨울 간식 포장마차 (v42: 🍢 먹거리 힐링존으로 이사)
  snack: { x: 22.4, z: 8.15, stand: { x: 22.4, z: 7.1 }, r: 1.3 },
  // ♨️ v42 온천존 (남쪽 한 줄): 바위 노천탕 · 히노끼탕 · 유자탕
  onsenRock: { x: 4.3, z: 7.7, stand: { x: 4.3, z: 6.1 }, r: 1.9 },
  camp: { x: 24.85, z: 2.0, stand: { x: 23.45, z: 2.1 }, r: 1.7 }, // 🔥 v33 캠프파이어 & 마시멜로 (옛 트리하우스 · 미끄럼틀 · 벽난로 자리)
  stars: { x: 25.6, z: 7.35, stand: { x: 25.6, z: 6.3 }, r: 1.6 }, // 🌠 별똥별 소원 빌기 (v42: 옛 얼음 낚시터 자리 · 힐링존)
  kart: { x: 26.6, z: 4.1, stand: { x: 25.2, z: 4.1 }, r: 1.4 }, // 🏎️ v19 스카이 카트 정류장
}
export const ROOF_SPAWN = { x: 3.0, z: 4.5, rot: Math.PI / 2 } // 엘리베이터에서 내리면 동쪽을 바라봄
// ⛄ v27 눈싸움 표적 눈사람
export const SNOWMEN = [] // v33: 옥상 눈사람 전부 철거 (눈싸움은 사람끼리)
export const TREES = [] // v45: 대왕 트리 2그루 철거 (광장을 시원하게)
export const MINI_TREE = { x: 19.35, z: 8.2, s: 0.55 } // 🎄 구석의 아담한 트리 1그루
// 🪵 v45 우드 데크 구역 (왼쪽 아래 휴식 · 오른쪽 테라스)
export const DECK_LEFT = { x1: 1.55, x2: 14.6, z1: 6.25, z2: 8.85 }
export const DECK_RIGHT = { x1: 20.35, x2: 27.75, z1: 0.75, z2: 8.85 }
// 그네 틀
export const SWING = { x: 16.6, z: 1.55, top: 2.45, len: 1.8, half: 0.85 }
// 해먹
export const HAMMOCK = { x: 13.6, z: 5.6, y: 0.62, len: 3.0 }
// 평상 (높이 = 누웠을 때 몸 높이 기준)
export const PYEONG = { x: 10.6, z: 7.75, w: 2.3, d: 1.35, top: 0.42 } // (v28 철거 · 호환용 값)
// ❄️ 이글루 (v32 철거 · 호환용 값)
export const IGLOO = { x: 10.0, z: 7.75, r: 1.0 }
// 🔥 v32 캠프파이어 (통나무 의자 4개: 서 · 동 · 남 · 북서)
export const CAMP = { x: 24.85, z: 2.0, r: 1.05 }
export const CAMP_SEATS = [Math.PI, 0, Math.PI / 2, -Math.PI * 0.62].map((a) => ({ x: CAMP.x + Math.cos(a) * CAMP.r, z: CAMP.z + Math.sin(a) * CAMP.r, rot: Math.atan2(-Math.cos(a), -Math.sin(a)) }))
// 🌠 v32 별 보기 돗자리 + 빈백 · 천체 망원경
export const STARMAT = { x: 25.6, z: 7.45, w: 2.2, d: 1.5 }
export const SCOPE = { x: 24.05, z: 6.75 }
export const SNACK = { x: 22.4, z: 8.15, w: 1.6, d: 0.8 }
export const FIRE = { x: 22.95, z: 1.05, w: 1.5, d: 0.6 }
export const COCOA = { x: 21.6, z: 1.25 }
// 족욕탕 (가로 w · 세로 d · 높이 h)
export const FOOTBATH = { x: 3.6, z: 7.75, w: 2.4, d: 1.3, h: 0.45 } // (v42 온천으로 교체 · 호환용 값)
// ♨️ v42 온천 (가로 w · 세로 d · 테두리 높이 h · 물 높이 water)
export const ONSEN = [{ id: 'onsenRock', style: 'grand', x: 4.3, z: 7.7, w: 4.4, d: 1.85, h: 0.48, water: 0.38 }] // v47: 편백나무 대욕탕 (id는 호환용)
// 🐱🐶 v43 캣타워 & 낮잠 해먹 · 방석 코너 (아래쪽 중앙)
export const PETCORNER = {
  tower: { x: 10.0, z: 7.85 }, // 캣타워 (꼭대기 방석 높이 1.45)
  hammock: { x: 11.75, z: 8.05 }, // 고양이 낮잠 해먹 (높이 0.55)
  cushion: { x: 13.45, z: 7.75 }, // 골디 대형 방석
  cushion2: { x: 11.8, z: 6.95 }, // 작은 방석 (뒹굴뒹굴)
}
// 탕 안 자리 (북쪽 벽에 기대 남쪽을 바라봄)
export const onsenSeats = (p) => {
  const n = Math.max(2, Math.floor((p.w - 0.5) / 0.75))
  return Array.from({ length: n }, (_, i) => ({ x: p.x - ((n - 1) * 0.75) / 2 + i * 0.75, z: p.z - p.d / 2 + 0.45, rot: 0 }))
}
// 피크닉 테이블 (v32 철거 · 호환용 값)
export const PICNIC = { x: 22.0, z: 7.0 }
// 🎣 낚시 연못 (가로 w · 세로 d)
export const POND = { x: 26.05, z: 7.05, w: 2.9, d: 2.9 }

// 걸어 다닐 때 부딪히는 장애물 (축 정렬 사각형)
const R = (x, z, w, d) => ({ x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2 })
export const roofObstacles = [
  R(1.55, 4.5, 1.7, 2.1), // 엘리베이터 탑
  R(21.6, 0.85, 3.0, 0.4), // 🖍️ 칠판 (v42 힐링존)
  R(10.0, 7.85, 0.9, 0.9), // 🐱 캣타워
  R(11.75, 8.05, 1.5, 0.6), // 🐱 낮잠 해먹 틀
  R(19.5, 0.95, 0.35, 0.35), // 풍선 말뚝
  R(10.6, 1.15, 1.2, 0.6), // 🦆 눈오리 메이커 스테이션
  R(POTION.x, POTION.z, 0.85, 0.6), // 🧪 변신 물약 자판기
  R(ZEROG.x + 0.25, ZEROG.z, 1.1, 0.45), // 🚨 비상 버튼 + 팻말
  R(14.65, 0.93, 1.45, 0.45), // 🚪 (비밀)
  R(JUMPSIGN.x, JUMPSIGN.z, 0.8, 0.2), // 🏆 점프왕 표지판
  R(KARTBOARD.x, KARTBOARD.z, 1.5, 0.2), // 🏂 보드 랭킹 표지판
  R(BAMBOO.x + 1.1, BAMBOO.z, 0.55, 0.95), // 🎋 대나무 (이글루 안은 걸어 들어갈 수 있음)
  R(6.75, 0.85, 2.0, 0.3), // 🏆 LED 명예의 전당 (작게)
  ...KIOSKS.map((k) => R(k.x, k.z, 0.9, 0.75)), // 🕹️ 파스텔 게임기
  ...FIRS.map((f) => R(f.x, f.z, 0.6 * f.s, 0.6 * f.s)), // 🌲 전나무
  ...LAMPS.map(([x, z]) => R(x, z, 0.25, 0.25)), // 💡 정원등
  R(SNACK.x, SNACK.z, SNACK.w, SNACK.d), // 🏮 포장마차
  ...ONSEN.map((p) => R(p.x, p.z, p.w + 0.15, p.d + 0.15)), // ♨️ 온천
  R(1.15, 7.4, 0.6, 2.7), // 족욕 존 나무 벤치(서쪽)
  R(CAMP.x, CAMP.z, 0.75, 0.75), // 🔥 캠프파이어 화로
  R(SCOPE.x, SCOPE.z, 0.5, 0.5), // 🔭 천체 망원경
  R(26.6, 4.1, 1.4, 1.05), // 🛷 눈썰매 출발점
  ...SNOWMEN.map((m) => R(m.x, m.z, 0.75, 0.75)), // ⛄ v27 눈싸움 표적 눈사람
]

export function roofZone(x, z) {
  if (Math.hypot(x - BAMBOO.x, z - BAMBOO.z) < BAMBOO.r + 0.5) return '🎋 옥상 · 대나무숲 이글루'
  const inR = (r) => x > r.x1 && x < r.x2 && z > r.z1 && z < r.z2
  for (const p of ONSEN) if (Math.abs(x - p.x) < p.w / 2 + 0.8 && Math.abs(z - p.z) < p.d / 2 + 0.9) return `♨️ 옥상 · ${{ rock: '바위 노천탕', hinoki: '히노끼탕', yuzu: '유자탕', grand: '편백나무 대욕탕' }[p.style]}`
  if (x > 20.0) {
    if (Math.hypot(x - CAMP.x, z - CAMP.z) < 2.3) return '🔥 옥상 · 모닥불 불멍존'
    if (Math.hypot(x - SNACK.x, z - SNACK.z) < 1.6) return '🐟 옥상 · 붕어빵 가판대'
    if (Math.abs(x - STARMAT.x) < 1.8 && z > 6.0) return '🌠 옥상 · 별똥별 소원'
    if (x > 24.5 && z > 3.4 && z < 5) return '🛷 옥상 · 눈썰매 출발점'
    return '🍢 옥상 · 먹거리 힐링존'
  }
  if (z > 6.0 && x > 8.6 && x < 14.6) return '🐱 옥상 · 캣타워 & 낮잠 코너'
  if (z > 6.0) return '♨️ 옥상 · 온천존'
  if (z < 4.2 && x < 12.6) return '🕹️ 옥상 · 미니 오락실'
  if (Math.hypot(x - TRAMP.x, z - TRAMP.z) < TRAMP.r + 0.6) return '🤸 옥상 · 방방이'
  if (x < 20.3 && z < 6.25) return '❄️ 옥상 · 눈밭 광장 (눈놀이 OK)'
  if (inR(GRASS)) return '🌿 옥상 · 잔디 쉼터'
  return '🌿 옥상 정원'
}
