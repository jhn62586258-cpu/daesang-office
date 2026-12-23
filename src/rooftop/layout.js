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
export const ROOF_SPOTS = {
  elevator: { x: 1.55, z: 4.5, stand: { x: 3.0, z: 4.5 }, r: 1.5 }, // 엘리베이터 탑(문은 동쪽)
  // 🕹️ v22 아케이드 코너 (옛 슬롯 · 다트 · 당구대 · 피아노 자리)
  rhythm: { x: 1.9, z: 1.2, stand: { x: 1.9, z: 2.45 }, r: 1.3 }, // 🎵 리듬 스타 게임기
  fame: { x: 4.15, z: 0.85, stand: { x: 4.15, z: 2.55 }, r: 1.7 }, // 🏆 명예의 전당 전광판
  punch: { x: 6.15, z: 1.2, stand: { x: 6.15, z: 2.45 }, r: 1.25 }, // 🥊 펀치 머신
  mole: { x: 7.95, z: 1.25, stand: { x: 7.95, z: 2.5 }, r: 1.3 }, // 🔨 두더지잡기
  // 🕹️ v25 아케이드 2열 (남쪽을 바라봄)
  volley: { x: 4.6, z: 3.9, stand: { x: 4.6, z: 5.15 }, r: 1.3 }, // 🏐 점프 배구
  derby: { x: 6.15, z: 3.9, stand: { x: 6.15, z: 5.15 }, r: 1.3 }, // ⚾ 홈런 더비
  space: { x: 7.7, z: 3.9, stand: { x: 7.7, z: 5.15 }, r: 1.3 }, // 🚀 스페이스 편대전
  board: { x: 10.9, z: 0.85, stand: { x: 10.9, z: 2.05 }, r: 1.6 }, // 🖍️ 공용 낙서 칠판
  garden: { x: 11.6, z: 3.4, stand: { x: 11.6, z: 4.75 }, r: 1.9 }, // 🌱 공용 반려 텃밭
  swing: { x: 16.6, z: 1.55, stand: { x: 16.6, z: 2.75 }, r: 1.5 }, // 🪁 하늘 그네
  balloon: { x: 19.5, z: 1.05, stand: { x: 19.5, z: 2.15 }, r: 1.3 }, // 🎈 풍선 다발
  drafting: { x: 21.7, z: 3.65, stand: { x: 21.7, z: 4.7 }, r: 1.4 }, // 📐 야외 제도 테이블
  hammock: { x: 13.6, z: 5.6, stand: { x: 13.6, z: 6.6 }, r: 1.4 }, // 🪢 해먹 (나무 사이)
  // 🏮 겨울 간식 포장마차 (v32: 이글루 철거)
  snack: { x: 12.45, z: 8.15, stand: { x: 12.45, z: 7.1 }, r: 1.3 },
  footbath: { x: 3.6, z: 7.75, stand: { x: 3.6, z: 6.55 }, r: 1.6 }, // ♨️ v32 히노끼 노천 족욕탕
  camp: { x: 24.85, z: 2.0, stand: { x: 23.45, z: 2.1 }, r: 1.7 }, // 🔥 v33 캠프파이어 & 마시멜로 (옛 트리하우스 · 미끄럼틀 · 벽난로 자리)
  stars: { x: 18.0, z: 7.35, stand: { x: 18.0, z: 6.3 }, r: 1.6 }, // 🌠 v33 별똥별 소원 빌기 (트리 옆 눈밭 — 낚시터·썰매와 떨어뜨림)
  fish: { x: 26.0, z: 7.05, stand: { x: 23.95, z: 7.05 }, r: 2.0 }, // 🎣 옥상 낚시터 (옛 BBQ 그릴 자리)
  plane: { x: 19.6, z: 8.4, stand: { x: 19.6, z: 7.45 }, r: 1.25 }, // ✈️ 도면 이면지함 (남쪽 난간 옆)
  kart: { x: 26.6, z: 4.1, stand: { x: 25.2, z: 4.1 }, r: 1.4 }, // 🏎️ v19 스카이 카트 정류장
}
export const ROOF_SPAWN = { x: 3.0, z: 4.5, rot: Math.PI / 2 } // 엘리베이터에서 내리면 동쪽을 바라봄
// ⛄ v27 눈싸움 표적 눈사람
export const SNOWMEN = [] // v33: 옥상 눈사람 전부 철거 (눈싸움은 사람끼리)
export const TREES = [
  { x: 11.5, z: 5.6 },
  { x: 15.7, z: 5.6 },
]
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
export const STARMAT = { x: 18.0, z: 7.45, w: 2.2, d: 1.5 }
export const SCOPE = { x: 19.5, z: 6.9 }
export const SNACK = { x: 12.45, z: 8.15, w: 1.6, d: 0.8 }
export const FIRE = { x: 22.95, z: 1.05, w: 1.5, d: 0.6 }
export const COCOA = { x: 21.6, z: 1.25 }
// 족욕탕 (가로 w · 세로 d · 높이 h)
export const FOOTBATH = { x: 3.6, z: 7.75, w: 2.4, d: 1.3, h: 0.45 }
// 피크닉 테이블 (v32 철거 · 호환용 값)
export const PICNIC = { x: 22.0, z: 7.0 }
// 🎣 낚시 연못 (가로 w · 세로 d)
export const POND = { x: 26.05, z: 7.05, w: 2.9, d: 2.9 }

// 걸어 다닐 때 부딪히는 장애물 (축 정렬 사각형)
const R = (x, z, w, d) => ({ x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2 })
export const roofObstacles = [
  R(1.55, 4.5, 1.7, 2.1), // 엘리베이터 탑
  R(1.9, 1.2, 1.05, 0.85), // 🎵 리듬 게임기
  R(4.15, 0.85, 2.7, 0.35), // 🏆 명예의 전당
  R(6.15, 1.2, 0.95, 0.85), // 🥊 펀치 머신
  R(7.95, 1.25, 1.15, 0.95), // 🔨 두더지잡기
  R(4.6, 3.9, 1.05, 0.85), // 🏐 점프 배구
  R(6.15, 3.9, 1.05, 0.85), // ⚾ 홈런 더비
  R(7.7, 3.9, 1.05, 0.85), // 🚀 스페이스 편대전
  R(10.9, 0.85, 3.0, 0.4), // 칠판
  R(11.6, 3.4, 3.5, 1.45), // 텃밭
  R(15.72, 1.55, 0.18, 0.5), // 그네 기둥
  R(17.48, 1.55, 0.18, 0.5),
  R(19.5, 0.95, 0.35, 0.35), // 풍선 말뚝
  R(21.7, 3.6, 1.5, 1.0), // 제도 테이블
  R(TREES[0].x, TREES[0].z, 1.0, 1.0),
  R(TREES[1].x, TREES[1].z, 1.0, 1.0),
  R(13.6, 5.6, 3.0, 0.7), // 해먹
  R(SNACK.x, SNACK.z, SNACK.w, SNACK.d), // 🏮 포장마차
  R(FOOTBATH.x, FOOTBATH.z, FOOTBATH.w + 0.1, FOOTBATH.d + 0.1), // 족욕탕
  R(1.15, 7.4, 0.6, 2.7), // 족욕 존 나무 벤치(서쪽)
  R(POND.x, POND.z, POND.w + 0.1, POND.d + 0.1), // 🎣 낚시 연못
  R(CAMP.x, CAMP.z, 0.75, 0.75), // 🔥 캠프파이어 화로
  R(SCOPE.x, SCOPE.z, 0.5, 0.5), // 🔭 천체 망원경
  R(21.6, 5.35, 2.4, 0.32), // 꽃 화단 (낚시터 가는 길은 비워 둠)
  R(19.6, 8.5, 0.8, 0.5), // 이면지함
  R(8.85, 3.5, 0.9, 0.9), // 화분 (아케이드 코너 동쪽 끝)
  R(9.35, 5.35, 0.7, 0.7), // 랜턴 화분 (v25: 아케이드 2열 자리를 비켜 동쪽으로)
  R(26.6, 4.1, 1.4, 1.05), // 🛷 눈썰매 출발점
  ...SNOWMEN.map((m) => R(m.x, m.z, 0.75, 0.75)), // ⛄ v27 눈싸움 표적 눈사람
]

export function roofZone(x, z) {
  const inR = (r) => x > r.x1 && x < r.x2 && z > r.z1 && z < r.z2
  if (Math.hypot(x - CAMP.x, z - CAMP.z) < 2.3) return '🔥 옥상 · 캠프파이어'
  if (x > 16.6 && x < 19.9 && z > 6.2) return '🌠 옥상 · 별똥별 소원 빌기'
  if (Math.hypot(x - SNACK.x, z - SNACK.z) < 1.6) return '🏮 옥상 · 겨울 간식 포장마차'
  if (inR(SPA_DECK)) return '♨️ 옥상 · 히노끼 노천 족욕탕'
  if (inR(FISH_DECK)) return '🌿 옥상 · 낚시터'
  if (Math.hypot(x - ROOF_SPOTS.garden.x, z - ROOF_SPOTS.garden.z) < 2.6) return '🌿 옥상 · 텃밭'
  if (inR(GRASS)) return '🌿 옥상 · 잔디 쉼터'
  if (x < 9 && z < 3.2) return '🌿 옥상 · 🕹️ 아케이드'
  if (x > 3.9 && x < 8.5 && z < 5.6) return '🌿 옥상 · 🕹️ 아케이드 2열'
  if (x > 24.5 && z > 3.4 && z < 5) return '🌿 옥상 · 눈썰매 출발점'
  return '🌿 옥상 정원'
}
