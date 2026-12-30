// ☁️ v60 3층 솜사탕나라 (비밀 공간) — 좌표계는 옥상과 같은 크기 (x 0~28.5, z 0~9.6)
export const CANDY = { x1: 1.0, x2: 27.4, z1: 0.9, z2: 8.7 } // 걸을 수 있는 구름 땅
export const CANDY_SPAWN = { x: 3.0, z: 2.7, rot: 0.6 }
// 🚪 옥상 쪽 비밀 문 (옥상 북쪽 난간 · 전나무 옆) — 옥상 좌표
export const SECRET_DOOR = { x: 14.65, z: 0.98 }
// 솜사탕나라 소품
export const BACK_DOOR = { x: 2.9, z: 1.25 } // 🚪 옥상으로 돌아가는 문
export const MACHINE = { x: 7.4, z: 1.5 } // 🍭 솜사탕 기계
export const FOUNTAIN = { x: 13.9, z: 4.7, r: 1.15 } // 🍫 핑크 초콜릿 분수
export const PUDDING = { x: 21.6, z: 4.2, r: 1.05, h: 0.62 } // 🍮 거대 푸딩 점프대 (올라가면 통통)
export const TABLES = [
  { x: 9.4, z: 6.9, c: '#ffc9de' },
  { x: 17.6, z: 7.1, c: '#c3fae8' },
]
export const LOLLI_LAMPS = [
  [5.0, 3.6, '#ff8fab'],
  [10.8, 2.0, '#74c0fc'],
  [17.0, 2.1, '#b197fc'],
  [24.8, 2.4, '#ffd43b'],
  [6.2, 8.0, '#69db7c'],
  [13.9, 8.2, '#ff922b'],
  [25.6, 6.6, '#f783ac'],
]
export const CLOUD_TREES = [
  [1.9, 7.6, 1.0],
  [12.3, 1.3, 0.85],
  [26.3, 1.6, 0.95],
  [22.8, 8.0, 0.9],
]
export const CANDY_SPOTS = {
  backDoor: { x: BACK_DOOR.x, z: BACK_DOOR.z, stand: { x: BACK_DOOR.x, z: BACK_DOOR.z + 1.15 }, r: 1.0 },
  machine: { x: MACHINE.x, z: MACHINE.z, stand: { x: MACHINE.x, z: MACHINE.z + 1.15 }, r: 1.05 },
  pudding: { x: PUDDING.x, z: PUDDING.z, stand: { x: PUDDING.x, z: PUDDING.z + 1.7 }, r: 1.6 },
  fountain: { x: FOUNTAIN.x, z: FOUNTAIN.z, stand: { x: FOUNTAIN.x, z: FOUNTAIN.z + 1.6 }, r: 1.7 },
}
const R = (x, z, w, d) => ({ x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2 })
export const candyObstacles = [
  R(BACK_DOOR.x, BACK_DOOR.z - 0.05, 1.3, 0.45),
  R(MACHINE.x, MACHINE.z, 1.0, 0.75),
  R(FOUNTAIN.x, FOUNTAIN.z, FOUNTAIN.r * 1.7, FOUNTAIN.r * 1.7),
  ...TABLES.flatMap((t) => [R(t.x, t.z, 0.9, 0.9)]),
  ...LOLLI_LAMPS.map(([x, z]) => R(x, z, 0.3, 0.3)),
  ...CLOUD_TREES.map(([x, z, s]) => R(x, z, 0.5 * s, 0.5 * s)),
]
export function candyZone(x, z) {
  if (Math.hypot(x - PUDDING.x, z - PUDDING.z) < PUDDING.r + 0.6) return '🍮 3층 · 탱글탱글 푸딩 점프대'
  if (Math.hypot(x - MACHINE.x, z - MACHINE.z) < 1.8) return '🍭 3층 · 무지개 솜사탕 기계'
  if (Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) < 2.2) return '🍫 3층 · 핑크 초콜릿 분수'
  return '☁️ 3층 · 솜사탕나라'
}
