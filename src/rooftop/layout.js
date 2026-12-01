// 🌿 비밀 옥상 정원 배치 (1층과 같은 좌표계: x 0~28.55, z 0~9.6 · 바닥 y=0)
// 이 파일과 rooftop 폴더의 코드는 1층 사무실(layout.js · Office.jsx)과 분리되어 있습니다.

// 난간 안쪽으로 걸을 수 있는 범위
export const ROOF = { x1: 0.75, x2: 27.8, z1: 0.75, z2: 8.85 }

// 1층 엘리베이터 (부출입구 쪽 통로, 변소영 대표님실 벽 동쪽 면)
export const OFFICE_ELEVATOR = { x: 4.82, z: 8.2, stand: { x: 5.65, z: 8.2 } }

// 옥상 오브젝트 위치 · 다가설 자리(stand) · 클릭 후 할 일(act)
export const ROOF_SPOTS = {
  elevator: { x: 3.7, z: 8.0, stand: { x: 5.5, z: 7.95 }, r: 1.6 }, // 엘리베이터 탑(문은 동쪽)
  slide: { x: 26.7, z: 4.9, stand: { x: 25.2, z: 4.9 }, r: 1.7 }, // 초고속 미끄럼틀
  garden: { x: 8.5, z: 2.0, stand: { x: 8.5, z: 3.35 }, r: 1.9 }, // 공용 텃밭
  hammock: { x: 14.8, z: 7.9, stand: { x: 14.8, z: 6.95 }, r: 1.5 }, // 해먹 (나무 사이)
  beanbagA: { x: 13.5, z: 5.75, stand: { x: 13.5, z: 4.95 }, r: 1.0 },
  beanbagB: { x: 16.1, z: 5.75, stand: { x: 16.1, z: 4.95 }, r: 1.0 },
  swing: { x: 20.0, z: 1.55, stand: { x: 20.0, z: 2.75 }, r: 1.5 }, // 하늘 그네 (북쪽 난간 옆)
  piano: { x: 22.6, z: 8.0, stand: { x: 22.6, z: 7.0 }, r: 1.4 }, // 미니 피아노
  board: { x: 12.2, z: 0.85, stand: { x: 12.2, z: 2.05 }, r: 1.8 }, // 공용 낙서 칠판
  balloon: { x: 24.4, z: 1.05, stand: { x: 24.4, z: 2.15 }, r: 1.4 }, // 풍선 다발
}
export const ROOF_SPAWN = { x: 5.5, z: 7.95, rot: Math.PI / 2 } // 엘리베이터에서 내리면 동쪽을 바라봄
export const TREES = [
  { x: 12.9, z: 7.9 },
  { x: 16.7, z: 7.9 },
]
// 그네 틀
export const SWING = { x: 20.0, z: 1.55, top: 2.45, len: 1.8, half: 0.85 }
// 해먹
export const HAMMOCK = { x: 14.8, z: 7.9, y: 0.62, len: 2.4 }

// 걸어 다닐 때 부딪히는 장애물 (축 정렬 사각형)
const R = (x, z, w, d) => ({ x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2 })
export const roofObstacles = [
  R(3.7, 8.0, 2.3, 2.3), // 엘리베이터 탑
  R(26.7, 4.9, 1.5, 1.5), // 미끄럼틀 탑
  R(8.5, 2.0, 3.0, 1.4), // 텃밭
  R(TREES[0].x, TREES[0].z, 1.0, 1.0),
  R(TREES[1].x, TREES[1].z, 1.0, 1.0),
  R(14.8, 7.9, 2.6, 0.7), // 해먹
  R(13.5, 5.75, 0.75, 0.75), // 빈백
  R(16.1, 5.75, 0.75, 0.75),
  R(19.12, 1.55, 0.18, 0.5), // 그네 기둥
  R(20.88, 1.55, 0.18, 0.5),
  R(22.6, 8.05, 1.5, 0.7), // 피아노
  R(12.2, 0.85, 3.0, 0.4), // 칠판
  R(24.4, 0.95, 0.35, 0.35), // 풍선 말뚝
  R(1.6, 2.0, 1.2, 1.2), // 화분들
  R(1.6, 5.0, 1.0, 1.0),
  R(19.0, 8.4, 2.2, 0.8), // 벤치
]

export function roofZone(x, z) {
  if (Math.hypot(x - ROOF_SPOTS.garden.x, z - ROOF_SPOTS.garden.z) < 2.6) return '🌿 옥상 · 텃밭'
  if (x > 12 && x < 17.6 && z > 4.8) return '🌿 옥상 · 해먹 쉼터'
  if (x > 24.6 && z > 3.4 && z < 6.4) return '🌿 옥상 · 미끄럼틀'
  return '🌿 옥상 정원'
}
