// 🔫 v25 오피스 서바이벌 — 1층 사무실에서 즐기는 물총 슈팅 모드 (공통 로직)
//
//   · 시점: 3인칭 숄더뷰 + 화면 중앙 조준점 · 마우스로 조준(포인터 잠금) · WASD 이동 · Shift 달리기 · Space 점프 · 클릭 발사 · R 재장전
//   · 엄폐: 벽 · 유리 파티션 · 사무용 파티션(1.35m) · 책상(0.76m) · 기둥 · 가구가 물줄기를 막아요 (높이까지 계산)
//   · 혼자서도: 사무실을 돌아다니는 💧 물총봇 4대 (보이면 쏘고, 파티션 뒤에 숨으면 못 맞혀요)
//   · 같이 하면: 다른 접속자도 모드를 켜면 서로 맞히고 피하기 (HP · 킬/데스 · 점수판 실시간)
//
// Firebase Realtime Database (모두 작고 덮어쓰는 구조라 쌓이지 않아요)
//   /shooter_live/{세션}           { n 이름, hp, k 킬, d 데스, s 점수, at }   — 모드 켠 동안 1초마다 갱신, 끄면 삭제
//   /shooter_shot/{세션}           { q 순번, x,y,z, vx,vy,vz, at }           — 내가 쏜 물줄기 (다른 사람 화면에 그리기용)
//   /shooter_hit/{맞은 세션}/{쏜 세션} { q 순번, dmg, n 쏜 사람, at }          — 판정은 쏜 사람 화면에서 · 맞은 사람이 HP를 깎음
//   /shooter_kill/{쓰러진 세션}     { q, by 쏜 세션, bn 쏜 사람, vn 쓰러진 사람, at } — 킬 로그 · 점수
//   🏆 모드를 끌 때 이번 판 점수를 명예의 전당 'survival' 기록에 저장
import { walls, seats } from '../layout'
import { furniture } from '../furniture'
import { wallThickness, deskRect, isFree, findPath, getNavFloor } from '../nav'
import { useStore, live } from '../store'
import { dbOn, dbSet, dbRemove } from '../db'
import { getSessionKey } from '../net'
import { submitScore, tone, noise } from '../rooftop/arcade/arcade'

/* ───────── 충돌 상자 (3D 축 정렬) ───────── */
const WALL_H = { ext: 2.7, extSide: 2.7, solid: 2.7, extLow: 2.4, glass: 2.4 }
const FURN_H = { pillar: 2.7, bookshelf: 2.0, cabinet: 1.3, rack: 1.8, fridge: 1.8, credenza: 0.9, counter: 0.95, printer: 1.1, sofa: 0.85, boxes: 0.9, xmasTree: 2.2, parcelShelf: 1.6, niroKiosk: 1.4, roulette: 1.2 }
export const BOXES = []
for (const wl of walls) {
  const t = wallThickness(wl.type) / 2 + 0.02
  BOXES.push({ x1: Math.min(wl.a[0], wl.b[0]) - t, x2: Math.max(wl.a[0], wl.b[0]) + t, z1: Math.min(wl.a[1], wl.b[1]) - t, z2: Math.max(wl.a[1], wl.b[1]) + t, y1: 0, y2: wl.type === 'low' ? wl.h ?? 1.35 : WALL_H[wl.type] || 2.7, tall: wl.type !== 'low' })
}
for (const s of seats) BOXES.push({ ...deskRect(s), y1: 0, y2: 0.76 })
for (const f of furniture) {
  if (f.type === 'whiteboard') continue
  BOXES.push({ x1: f.x - f.w / 2, x2: f.x + f.w / 2, z1: f.z - f.d / 2, z2: f.z + f.d / 2, y1: 0, y2: FURN_H[f.type] || 0.78, tall: f.type === 'pillar' })
}
// 선분(a→b)과 상자의 첫 교차 비율 t (0~1) · 없으면 null
export function segBox(ax, ay, az, bx, by, bz, o) {
  let t0 = 0
  let t1 = 1
  const d = [bx - ax, by - ay, bz - az]
  const a = [ax, ay, az]
  const lo = [o.x1, o.y1, o.z1]
  const hi = [o.x2, o.y2, o.z2]
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (a[i] < lo[i] || a[i] > hi[i]) return null
    } else {
      let u = (lo[i] - a[i]) / d[i]
      let v = (hi[i] - a[i]) / d[i]
      if (u > v) [u, v] = [v, u]
      t0 = Math.max(t0, u)
      t1 = Math.min(t1, v)
      if (t0 > t1) return null
    }
  }
  return t0
}
// 벽 · 가구 중 가장 먼저 막는 지점 (없으면 null) · tallOnly: 카메라용(키 큰 벽만)
export function firstBlock(ax, ay, az, bx, by, bz, tallOnly = false) {
  let best = null
  for (const o of BOXES) {
    if (tallOnly && !o.tall) continue
    const t = segBox(ax, ay, az, bx, by, bz, o)
    if (t !== null && (best === null || t < best)) best = t
  }
  if (by < 0 && best === null) best = ay / (ay - by) // 바닥
  return best
}
// 사람(세로로 긴 상자) 판정
const BODY_R = 0.3
const BODY_H = 1.75
export const bodyBox = (x, z, y = 0) => ({ x1: x - BODY_R, x2: x + BODY_R, z1: z - BODY_R, z2: z + BODY_R, y1: y, y2: y + BODY_H })

/* ───────── 상태 (매 프레임 갱신 · React 밖) ───────── */
export const S = {
  on: false,
  yaw: Math.PI,
  pitch: 0,
  hp: 100,
  ammo: 20,
  reload: 0,
  fireCd: 0,
  lastHurt: 0,
  dead: 0,
  score: 0,
  kills: 0,
  deaths: 0,
  botKills: 0,
  proj: [], // { x,y,z, vx,vy,vz, life, owner: 'me'|'bot'|'remote', dmg }
  splash: [], // { x,y,z, t }
  bots: [],
  hitMark: 0, // 맞혔을 때 조준점 표시
  hurtDir: null,
  shotQ: 0,
  hitQ: {}, // 상대 세션별 순번
  seenHit: {}, // 받은 피격 순번
  seenShot: {},
  seenKill: {},
  killQ: 0,
  lastFrom: null, // 마지막으로 나를 맞힌 상대 { sk, n }
  feed: [], // { t, text, at }
}
if (typeof window !== 'undefined' && window.__arcadeTest) window.__shS = S // 자동 테스트용 (평소엔 꺼져 있음)
export const MAX_HP = 100
export const MAG = 20
const SPEED_P = 22 // 물줄기 속도 (m/s)
const GRAV_P = 5.5

const meName = () => (useStore.getState().me || {}).name || ''
const hud = () =>
  useStore.getState().set({
    shHud: { hp: Math.max(0, Math.round(S.hp)), ammo: S.ammo, reload: S.reload > 0, score: S.score, kills: S.kills, deaths: S.deaths, botKills: S.botKills, dead: S.dead > 0, feed: S.feed.slice(-5) },
  })
export const pushFeed = (text) => {
  S.feed.push({ text, at: Date.now() })
  if (S.feed.length > 8) S.feed.shift()
  hud()
}

/* ───────── 켜기 / 끄기 ───────── */
let offs = []
let beat = 0
export function enterShooter() {
  const st = useStore.getState()
  if (!st.me || st.floor === 'rooftop' || S.on) return
  Object.assign(S, { on: true, hp: MAX_HP, ammo: MAG, reload: 0, dead: 0, score: 0, kills: 0, deaths: 0, botKills: 0, proj: [], splash: [], feed: [], hitQ: {}, lastFrom: null, yaw: live.player.rot || Math.PI, pitch: -0.05 })
  live.sh = { moving: false }
  if (live.player.sitting) window.dispatchEvent(new CustomEvent('stand-request'))
  spawnBots()
  const sk = getSessionKey()
  const t0 = Date.now()
  // 다른 접속자
  offs.push(
    dbOn('shooter_live', (v) => {
      const now = Date.now()
      const out = {}
      for (const [k, e] of Object.entries(v || {})) if (k !== sk && e && typeof e.n === 'string' && now - (e.at || 0) < 15000) out[k] = { n: e.n.slice(0, 10), hp: +e.hp || 0, k: +e.k || 0, d: +e.d || 0, s: +e.s || 0 }
      useStore.getState().set({ shPlayers: out })
    })
  )
  // 다른 사람이 쏜 물줄기 (보이기만 · 판정은 쏜 사람 화면에서)
  offs.push(
    dbOn('shooter_shot', (v) => {
      for (const [k, e] of Object.entries(v || {})) {
        if (k === sk || !e || typeof e.q !== 'number') continue
        if (S.seenShot[k] === undefined) {
          S.seenShot[k] = e.q
          continue
        }
        if (e.q === S.seenShot[k]) continue
        S.seenShot[k] = e.q
        if (Date.now() - (e.at || 0) > 3000) continue
        S.proj.push({ x: +e.x, y: +e.y, z: +e.z, vx: +e.vx, vy: +e.vy, vz: +e.vz, life: 1.6, owner: 'remote', dmg: 0 })
      }
    })
  )
  // 내가 맞은 것
  offs.push(
    dbOn(`shooter_hit/${sk}`, (v) => {
      for (const [k, e] of Object.entries(v || {})) {
        if (!e || typeof e.q !== 'number' || e.at < t0) continue
        if (S.seenHit[k] !== undefined && e.q <= S.seenHit[k]) continue
        S.seenHit[k] = e.q
        hurt(Math.min(40, +e.dmg || 0), { sk: k, n: String(e.n || '').slice(0, 10) })
      }
    })
  )
  // 킬 로그
  offs.push(
    dbOn('shooter_kill', (v) => {
      for (const [k, e] of Object.entries(v || {})) {
        if (!e || typeof e.q !== 'number' || e.at < t0) continue
        if (S.seenKill[k] !== undefined && e.q <= S.seenKill[k]) continue
        S.seenKill[k] = e.q
        if (k === sk) continue // 내가 쓰러진 건 이미 표시
        if (e.by === sk) {
          S.kills++
          S.score += 300
          S.hitMark = performance.now() + 400
          tone(988, 0.12, 'square', 0.08)
          tone(1319, 0.18, 'square', 0.08, 0.1)
          pushFeed(`💦 내가 ${e.vn}님을 물에 흠뻑 적셨어요! +300`)
        } else pushFeed(`💦 ${e.bn} → ${e.vn}`)
      }
    })
  )
  beat = setInterval(publishLive, 1000)
  publishLive()
  useStore.getState().set({ shooter: true, shPlayers: {} })
  hud()
  pushFeed('🔫 오피스 서바이벌 시작! 화면을 클릭하면 조준 모드')
  tone(523, 0.12, 'square', 0.07)
  tone(784, 0.16, 'square', 0.07, 0.12)
}
export async function exitShooter() {
  if (!S.on) return
  S.on = false
  live.sh = null
  clearInterval(beat)
  offs.forEach((f) => f && f())
  offs = []
  const sk = getSessionKey()
  dbRemove(`shooter_live/${sk}`).catch(() => {})
  dbRemove(`shooter_shot/${sk}`).catch(() => {})
  dbRemove(`shooter_hit/${sk}`).catch(() => {})
  S.bots = []
  S.proj = []
  try {
    document.exitPointerLock && document.pointerLockElement && document.exitPointerLock()
  } catch {}
  const result = { score: S.score, kills: S.kills, deaths: S.deaths, botKills: S.botKills }
  useStore.getState().set({ shooter: false, shHud: null, shPlayers: {}, shResult: result })
  if (S.score > 0) {
    try {
      const r = await submitScore('survival', S.score, `봇 ${S.botKills} · 킬 ${S.kills} · 데스 ${S.deaths}`)
      useStore.getState().set({ shResult: { ...result, ...r } })
    } catch (e) {
      console.warn('[shooter] 기록 저장 실패', e)
    }
  }
}
export function publishLive() {
  if (!S.on) return
  dbSet(`shooter_live/${getSessionKey()}`, { n: meName(), hp: Math.max(0, Math.round(S.hp)), k: S.kills, d: S.deaths, s: S.score, at: Date.now() }).catch(() => {})
}

/* ───────── 피격 · 쓰러짐 · 부활 ───────── */
export function hurt(dmg, from) {
  if (!S.on || S.dead > 0 || dmg <= 0) return
  S.hp -= dmg
  S.lastHurt = performance.now()
  S.hurtFlash = performance.now()
  if (from) S.lastFrom = from
  noise(0.12, 700, 0.25)
  if (S.hp <= 0) {
    S.hp = 0
    S.dead = 3
    S.deaths++
    S.score = Math.max(0, S.score - 50)
    const by = S.lastFrom
    if (by && by.sk && by.sk !== 'bot') {
      S.killQ++
      dbSet(`shooter_kill/${getSessionKey()}`, { q: S.killQ, by: by.sk, bn: by.n || '', vn: meName(), at: Date.now() }).catch(() => {})
      pushFeed(`💦 ${by.n}님에게 당했어요… 3초 뒤 부활`)
    } else pushFeed(`💦 ${by ? by.n : '물총봇'}에게 당했어요… 3초 뒤 부활`)
    tone(330, 0.3, 'sawtooth', 0.08, 0, -200)
  }
  publishLive()
  hud()
}
export function respawn() {
  const p = live.player
  const pt = randomFreePoint(() => true)
  p.x = pt.x
  p.z = pt.z
  p.y = 0
  S.hp = MAX_HP
  S.ammo = MAG
  S.dead = 0
  S.lastFrom = null
  publishLive()
  hud()
}
export function randomFreePoint(ok) {
  for (let i = 0; i < 400; i++) {
    const x = 5.2 + Math.random() * 22.5
    const z = 0.6 + Math.random() * 8.5
    if (isFree(x, z, 0.4) && ok({ x, z })) return { x, z }
  }
  return { x: 15, z: 3.6 }
}

/* ───────── 발사 ───────── */
export function fire(from, aim) {
  if (S.dead > 0 || S.reload > 0) return false
  if (S.ammo <= 0) {
    startReload()
    return false
  }
  if (S.fireCd > 0) return false
  S.fireCd = 0.22
  S.ammo--
  const dx = aim.x - from.x
  const dy = aim.y - from.y
  const dz = aim.z - from.z
  const L = Math.hypot(dx, dy, dz) || 1
  // 거리 보정: 중력으로 떨어지는 만큼 살짝 위로
  const tFly = L / SPEED_P
  const vx = (dx / L) * SPEED_P
  const vy = (dy / L) * SPEED_P + 0.5 * GRAV_P * tFly
  const vz = (dz / L) * SPEED_P
  S.proj.push({ x: from.x, y: from.y, z: from.z, vx, vy, vz, life: 1.6, owner: 'me', dmg: 20 })
  S.shotQ++
  dbSet(`shooter_shot/${getSessionKey()}`, { q: S.shotQ, x: r2(from.x), y: r2(from.y), z: r2(from.z), vx: r2(vx), vy: r2(vy), vz: r2(vz), at: Date.now() }).catch(() => {})
  tone(900, 0.05, 'triangle', 0.05, 0, -500)
  noise(0.06, 3000, 0.08, 0, 'highpass')
  if (S.ammo === 0) startReload()
  hud()
  return true
}
const r2 = (v) => Math.round(v * 100) / 100
export function startReload() {
  if (S.reload > 0 || S.ammo === MAG) return
  S.reload = 1.4
  tone(300, 0.08, 'square', 0.04)
  hud()
}

/* ───────── 매 프레임: 발사체 · 봇 · 회복 ───────── */
export function stepWorld(dt) {
  if (!S.on) return
  const p = live.player
  S.fireCd = Math.max(0, S.fireCd - dt)
  if (S.reload > 0) {
    S.reload -= dt
    if (S.reload <= 0) {
      S.reload = 0
      S.ammo = MAG
      tone(600, 0.06, 'square', 0.05)
      hud()
    }
  }
  if (S.dead > 0) {
    S.dead -= dt
    if (S.dead <= 0) respawn()
  } else if (S.hp < MAX_HP && performance.now() - S.lastHurt > 5000) {
    const before = Math.round(S.hp)
    S.hp = Math.min(MAX_HP, S.hp + 15 * dt)
    if (Math.round(S.hp) !== before && Math.round(S.hp) % 5 === 0) hud()
  }
  // 발사체
  const remotes = useStore.getState().remotes
  const shPlayers = useStore.getState().shPlayers || {}
  for (const pr of S.proj) {
    pr.life -= dt
    const nx = pr.x + pr.vx * dt
    const ny = pr.y + pr.vy * dt - 0.5 * GRAV_P * dt * dt
    const nz = pr.z + pr.vz * dt
    pr.vy -= GRAV_P * dt
    let tHit = firstBlock(pr.x, pr.y, pr.z, nx, ny, nz)
    let target = null
    // 사람 판정
    if (pr.owner === 'me') {
      for (const b of S.bots) {
        if (b.dead > 0) continue
        const t = segBox(pr.x, pr.y, pr.z, nx, ny, nz, bodyBox(b.x, b.z))
        if (t !== null && (tHit === null || t < tHit)) ((tHit = t), (target = { bot: b }))
      }
      for (const sk in shPlayers) {
        const r = remotes[sk]
        if (!r || (r.floor || 'office') !== 'office' || shPlayers[sk].hp <= 0) continue
        const t = segBox(pr.x, pr.y, pr.z, nx, ny, nz, bodyBox(r.x, r.z, r.y || 0))
        if (t !== null && (tHit === null || t < tHit)) ((tHit = t), (target = { sk, n: shPlayers[sk].n }))
      }
    } else if (pr.owner === 'bot' && S.dead <= 0) {
      const t = segBox(pr.x, pr.y, pr.z, nx, ny, nz, bodyBox(p.x, p.z, p.y || 0))
      if (t !== null && (tHit === null || t < tHit)) ((tHit = t), (target = { me: true }))
    }
    if (tHit !== null) {
      const hx = pr.x + (nx - pr.x) * tHit
      const hy = pr.y + (ny - pr.y) * tHit
      const hz = pr.z + (nz - pr.z) * tHit
      S.splash.push({ x: hx, y: Math.max(0.03, hy), z: hz, t: 0.45, big: !!target })
      pr.life = 0
      if (target) onHit(target, pr)
      continue
    }
    pr.x = nx
    pr.y = ny
    pr.z = nz
  }
  S.proj = S.proj.filter((pr) => pr.life > 0)
  S.splash = S.splash.filter((s) => (s.t -= dt) > 0)
  stepBots(dt)
}
function onHit(target, pr) {
  if (target.me) return hurt(pr.dmg, { sk: 'bot', n: pr.from || '물총봇' })
  S.hitMark = performance.now() + 220
  tone(1500, 0.04, 'square', 0.05)
  if (target.bot) {
    const b = target.bot
    b.hp -= pr.dmg
    b.hurt = performance.now()
    b.alert = 4 // 맞으면 나를 쫓아옴
    S.score += 10
    if (b.hp <= 0) {
      b.dead = 5
      S.botKills++
      S.score += 100
      tone(784, 0.1, 'square', 0.07)
      tone(1047, 0.16, 'square', 0.07, 0.1)
      pushFeed(`🤖 ${b.name} 격파! +100`)
    }
    hud()
    return
  }
  // 다른 접속자 → 맞은 사람에게 알림
  const sk = target.sk
  S.hitQ[sk] = (S.hitQ[sk] || 0) + 1
  S.score += 20
  dbSet(`shooter_hit/${sk}/${getSessionKey()}`, { q: S.hitQ[sk], dmg: pr.dmg, n: meName(), at: Date.now() }).catch(() => {})
  hud()
}

/* ───────── 🤖 물총봇 ───────── */
const BOT_NAMES = ['물총봇 하나', '물총봇 둘', '물총봇 셋', '물총봇 넷']
const BOT_COLORS = ['#ffa94d', '#69db7c', '#b197fc', '#ff8787']
export function spawnBots() {
  const p = live.player
  S.bots = BOT_NAMES.map((name, i) => {
    const pt = randomFreePoint((q) => Math.hypot(q.x - p.x, q.z - p.z) > 7)
    return { id: i, name, color: BOT_COLORS[i], x: pt.x, z: pt.z, rot: 0, hp: 60, dead: 0, path: null, think: Math.random(), cd: 1.5 + Math.random(), moving: false, alert: 0, hurt: 0 }
  })
}
export const BOT_EYE = 1.35
export function canSee(ax, az, bx, bz, ay = BOT_EYE, by = 1.2) {
  return firstBlock(ax, ay, az, bx, by, bz) === null
}
function stepBots(dt) {
  const p = live.player
  for (const b of S.bots) {
    if (b.dead > 0) {
      b.dead -= dt
      if (b.dead <= 0) {
        const pt = randomFreePoint((q) => Math.hypot(q.x - p.x, q.z - p.z) > 8)
        Object.assign(b, { x: pt.x, z: pt.z, hp: 60, path: null, alert: 0 })
      }
      continue
    }
    const dx = p.x - b.x
    const dz = p.z - b.z
    const dist = Math.hypot(dx, dz)
    b.alert = Math.max(0, b.alert - dt)
    b.think -= dt
    const sees = S.dead <= 0 && dist < 12 && canSee(b.x, b.z, p.x, p.z)
    if (sees) {
      // 나를 보면 멈춰서 조준 → 발사 (조금 빗나가게)
      b.rot = Math.atan2(dx, dz)
      b.cd -= dt
      if (b.cd <= 0) {
        b.cd = 1.2 + Math.random() * 1.1
        const spread = 0.07 + dist * 0.008
        const a = Math.atan2(dx, dz) + (Math.random() - 0.5) * spread * 2
        const fx = b.x + Math.sin(b.rot) * 0.4
        const fz = b.z + Math.cos(b.rot) * 0.4
        const tFly = dist / 15
        S.proj.push({ x: fx, y: 1.2, z: fz, vx: Math.sin(a) * 15, vy: (1.1 - 1.2) / tFly + 0.5 * GRAV_P * tFly + (Math.random() - 0.5) * 0.8, vz: Math.cos(a) * 15, life: 1.6, owner: 'bot', dmg: 9, from: b.name })
        tone(700, 0.04, 'triangle', 0.02)
      }
      // 가까우면 옆걸음
      if (dist < 4) moveBot(b, Math.cos(b.rot) * Math.sin(performance.now() / 700 + b.id), -Math.sin(b.rot) * Math.sin(performance.now() / 700 + b.id), 1.0, dt)
      else b.moving = false
      b.path = null
      continue
    }
    if (!b.path || !b.path.length || b.think <= 0) {
      b.think = 3 + Math.random() * 4
      let tgt
      if (b.alert > 0 || (dist < 14 && Math.random() < 0.45)) tgt = { x: p.x + (Math.random() - 0.5) * 3, z: p.z + (Math.random() - 0.5) * 3 }
      else tgt = randomFreePoint(() => true)
      b.path = getNavFloor() === 'office' ? findPath(b.x, b.z, tgt.x, tgt.z) : null
    }
    if (b.path && b.path.length) {
      const [tx, tz] = b.path[0]
      const ddx = tx - b.x
      const ddz = tz - b.z
      const d = Math.hypot(ddx, ddz)
      const sp = 1.7 * dt
      if (d <= sp) {
        b.x = tx
        b.z = tz
        b.path.shift()
      } else {
        b.x += (ddx / d) * sp
        b.z += (ddz / d) * sp
      }
      b.rot = Math.atan2(ddx, ddz)
      b.moving = true
    } else b.moving = false
  }
}
function moveBot(b, vx, vz, sp, dt) {
  const nx = b.x + vx * sp * dt
  const nz = b.z + vz * sp * dt
  if (isFree(nx, b.z, 0.3)) b.x = nx
  if (isFree(b.x, nz, 0.3)) b.z = nz
  b.moving = true
}
