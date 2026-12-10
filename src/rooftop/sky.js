// 🏗️ v19 · 하늘 건축 섬 데이터 (옥상 북쪽 하늘에 떠 있는 섬 · 모두 함께 짓기)
//   /sky_blocks/{x_y_z}  { t: 블록 종류 0~9, by: 지은 사람 }   (x 0~23 · y 0~13 · z 0~13)
//   완성형 집(한옥 · 모던하우스 · 오두막 · 타워 · 벚꽃나무)은 블록 여러 개를 한 번에 놓는 방식이에요.
import { useStore } from '../store'
import { dbOn, dbUpdate, dbRemove } from '../db'

// 섬 격자 (1칸 = 1m) · 옥상 북쪽 하늘 (z -26 ~ -12) · 섬 윗면 높이 y=7
export const SKY = { nx: 24, ny: 14, nz: 14, ox: 2.5, oy: 7, oz: -26 }
export const SKY_CENTER = { x: SKY.ox + SKY.nx / 2, y: SKY.oy + 2, z: SKY.oz + SKY.nz / 2 }
export const MAX_BLOCKS = 2500

export const BLOCKS = [
  { e: '🧱', l: '벽돌', c: '#c2553f' },
  { e: '⬜', l: '흰 벽', c: '#f3f0ea' },
  { e: '🪵', l: '나무', c: '#b9824f' },
  { e: '🪟', l: '유리', c: '#9fd3f0', glass: true },
  { e: '⬛', l: '기와', c: '#3f4a59' },
  { e: '🟩', l: '잔디', c: '#6fbf4e' },
  { e: '🔲', l: '콘크리트', c: '#a5abb1' },
  { e: '🟨', l: '금빛', c: '#f2c94c', glow: true },
  { e: '🌸', l: '벚꽃', c: '#f7b6c8' },
  { e: '🟥', l: '빨간 지붕', c: '#d9480f' },
]
export const keyOf = (x, y, z) => `${x}_${y}_${z}`
export const inGrid = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < SKY.nx && y < SKY.ny && z < SKY.nz
export const cellCenter = (x, y, z) => [SKY.ox + x + 0.5, SKY.oy + y + 0.5, SKY.oz + z + 0.5]

/* ───────── 완성형 집 (기준점 = 왼쪽 앞 아래 칸) ───────── */
const B = { brick: 0, white: 1, wood: 2, glass: 3, tile: 4, grass: 5, concrete: 6, gold: 7, sakura: 8, red: 9 }
function box(out, x0, y0, z0, x1, y1, z1, t, hollow = false) {
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++) {
        if (hollow && x > x0 && x < x1 && z > z0 && z < z1) continue
        out.push([x, y, z, t])
      }
}
export const PREFABS = [
  {
    k: 'hanok',
    e: '🏯',
    l: '한옥',
    size: [9, 7, 7],
    build() {
      const o = []
      box(o, 1, 0, 1, 7, 0, 5, B.concrete) // 기단
      for (let y = 1; y <= 2; y++)
        for (let x = 1; x <= 7; x++)
          for (let z = 1; z <= 5; z++) {
            const edge = x === 1 || x === 7 || z === 1 || z === 5
            if (!edge) continue
            if (z === 1 && x === 4) continue // 대문
            const post = (x === 1 || x === 4 || x === 7) && (z === 1 || z === 5)
            o.push([x, y, z, post || ((x === 1 || x === 7) && z === 3) ? B.wood : B.white])
          }
      box(o, 0, 3, 0, 8, 3, 6, B.tile) // 처마
      box(o, 1, 4, 1, 7, 4, 5, B.tile)
      box(o, 2, 5, 2, 6, 5, 4, B.tile)
      box(o, 2, 6, 3, 6, 6, 3, B.gold) // 용마루
      return o
    },
  },
  {
    k: 'modern',
    e: '🏠',
    l: '모던하우스',
    size: [7, 7, 6],
    build() {
      const o = []
      for (let y = 0; y <= 2; y++)
        for (let x = 0; x <= 6; x++)
          for (let z = 0; z <= 5; z++) {
            const edge = x === 0 || x === 6 || z === 0 || z === 5
            if (!edge) continue
            if (z === 0 && x >= 2 && x <= 4 && y <= 1) {
              if (x === 3) continue // 현관
              o.push([x, y, z, B.glass])
              continue
            }
            o.push([x, y, z, z === 0 && y === 2 && x > 0 && x < 6 ? B.glass : B.white])
          }
      box(o, 0, 3, 0, 6, 3, 5, B.concrete)
      for (let y = 4; y <= 5; y++)
        for (let x = 2; x <= 6; x++)
          for (let z = 2; z <= 5; z++) {
            const edge = x === 2 || x === 6 || z === 2 || z === 5
            if (edge) o.push([x, y, z, z === 2 ? B.glass : B.white])
          }
      box(o, 2, 6, 2, 6, 6, 5, B.concrete)
      box(o, 0, 4, 0, 1, 4, 1, B.grass) // 옥상 정원
      return o
    },
  },
  {
    k: 'cabin',
    e: '🛖',
    l: '오두막',
    size: [5, 6, 5],
    build() {
      const o = []
      for (let y = 0; y <= 2; y++)
        for (let x = 0; x <= 4; x++)
          for (let z = 0; z <= 4; z++) {
            const edge = x === 0 || x === 4 || z === 0 || z === 4
            if (!edge || (z === 0 && x === 2 && y < 2)) continue
            o.push([x, y, z, (x === 0 || x === 4) && z === 2 && y === 1 ? B.glass : B.wood])
          }
      box(o, 0, 3, 0, 4, 3, 4, B.red)
      box(o, 1, 4, 1, 3, 4, 3, B.red)
      o.push([2, 5, 2, B.red])
      o.push([3, 4, 3, B.brick], [3, 5, 3, B.brick]) // 굴뚝
      return o
    },
  },
  {
    k: 'tower',
    e: '🏢',
    l: '타워',
    size: [3, 12, 3],
    build() {
      const o = []
      for (let y = 0; y <= 10; y++)
        for (let x = 0; x <= 2; x++)
          for (let z = 0; z <= 2; z++) {
            if (x === 1 && z === 1 && y > 0 && y < 10) continue
            o.push([x, y, z, x === 1 || z === 1 ? (y % 2 ? B.glass : B.concrete) : B.concrete])
          }
      o.push([1, 11, 1, B.gold])
      return o
    },
  },
  {
    k: 'tree',
    e: '🌸',
    l: '벚꽃나무',
    size: [3, 5, 3],
    build() {
      const o = []
      box(o, 1, 0, 1, 1, 2, 1, B.wood)
      box(o, 0, 3, 0, 2, 3, 2, B.sakura)
      box(o, 0, 4, 1, 2, 4, 1, B.sakura)
      box(o, 1, 4, 0, 1, 4, 2, B.sakura)
      return o
    },
  },
]

/* ───────── 데이터 ───────── */
const meName = () => {
  const m = useStore.getState().me
  return m ? m.name.slice(0, 20) : ''
}
let started = false
export function initSky() {
  if (started) return
  started = true
  dbOn('sky_blocks', (v) => {
    const map = {}
    for (const [k, b] of Object.entries(v || {})) {
      const m = /^(\d{1,2})_(\d{1,2})_(\d{1,2})$/.exec(k)
      if (!m || !b || typeof b.t !== 'number' || b.t < 0 || b.t >= BLOCKS.length) continue
      const x = +m[1]
      const y = +m[2]
      const z = +m[3]
      if (!inGrid(x, y, z)) continue
      map[k] = { x, y, z, t: b.t | 0, by: typeof b.by === 'string' ? b.by.slice(0, 20) : '' }
    }
    useStore.getState().set({ skyBlocks: map })
  })
}
// 내 작업 기록 (되돌리기용)
const history = []
export async function placeBlocks(list) {
  const cur = useStore.getState().skyBlocks
  const room = MAX_BLOCKS - Object.keys(cur).length
  const up = {}
  const done = []
  for (const [x, y, z, t] of list) {
    if (!inGrid(x, y, z)) continue
    const k = keyOf(x, y, z)
    if (cur[k] || up[k]) continue
    if (done.length >= room) break
    up[k] = { t, by: meName() }
    done.push(k)
  }
  if (!done.length) return 0
  history.push({ add: done })
  await dbUpdate('sky_blocks', up)
  return done.length
}
export async function removeBlock(x, y, z) {
  const k = keyOf(x, y, z)
  const b = useStore.getState().skyBlocks[k]
  if (!b) return
  history.push({ del: [[k, { t: b.t, by: b.by }]] })
  await dbRemove(`sky_blocks/${k}`)
}
export async function undoSky() {
  const h = history.pop()
  if (!h) return false
  const up = {}
  if (h.add) h.add.forEach((k) => (up[k] = null))
  if (h.del) h.del.forEach(([k, v]) => (up[k] = v))
  await dbUpdate('sky_blocks', up)
  return true
}
export const clearSky = () => dbRemove('sky_blocks')
