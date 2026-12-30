// ❄️ v47 눈밭 놀이 3종 + 🤸 방방이(트램펄린)
//   🦆 눈오리 찍기 · ⛄ 눈사람 만들기 · ✍️ 눈 위에 글씨 새기기 · 🧹 눈밭 정리 — 모두에게 같이 보임
//   Firebase  /roof_snowplay/{id} { k: 'duck'|'man'|'text', x, z, r(방향), t(글씨 ≤12), by, at }
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, live } from '../store'
import { dbOn, dbSet, dbRemove, dbUpdate, newKey, myUid } from '../db'
import { squashCheck, Floaty } from './Chaos'
import { ROOF, TRAMP, SNOWPLAY, roofObstacles } from './layout'

const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif'
const ptr = {
  onPointerOver: (e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer')),
  onPointerOut: () => (document.body.style.cursor = ''),
}

/* ───────── 데이터 ───────── */
// v49: 내가 만든 눈오리 · 눈덩이 · 눈사람 · 글씨는 '내 화면에 먼저' 올리고 DB 에도 저장
//   (DB 응답이 늦거나 규칙 미배포로 거절돼도 내 눈밭에서 사라지지 않음)
let started = false
let dbItems = []
const localItems = new Map() // id → item (DB 에서 아직 확인 안 된 것)
const removedIds = new Set() // 합체 · 정리로 지운 것 (DB 반영 전 깜빡임 방지)
// 🧱 v58 눈밭 조형물 · 스탬프 (눈오리와 함께 누구나 정리 가능) — v59: 눈토끼 · 눈천사 버튼은 없앰 (예전에 찍힌 것도 [🧹 눈밭 정리]로 지워짐)
export const STAMPS = ['rabbit', 'angel', 'brick', 'paw']
const PUBLIC_CLEAN = ['duck', ...STAMPS]
function normalize(id, e) {
  if (!(e && ['duck', 'man', 'text', 'ball', 'stroke', ...STAMPS].includes(e.k) && isFinite(e.x) && isFinite(e.z))) return null
  const it = {
    id,
    k: e.k,
    x: +e.x,
    z: +e.z,
    r: +e.r || 0,
    t: typeof e.t === 'string' ? e.t.slice(0, 12) : '',
    lv: Math.max(0, Math.min(5, Math.round(+e.lv || 0))), // 🧱 v58 눈벽돌 층
    s: clampR(+e.s), // 눈덩이 반지름
    b: +e.b ? clampR(+e.b) : 0, // 눈사람 몸통 반지름
    h: +e.h ? clampR(+e.h) : 0, // 눈사람 머리 반지름
    p: e.k === 'stroke' ? (Array.isArray(e.p) ? e.p : typeof e.p === 'string' ? parseStroke(e.p) : null) : null, // ✍️ 손글씨 궤적
    by: typeof e.by === 'string' ? e.by.slice(0, 20) : '',
    u: typeof e.u === 'string' ? e.u.slice(0, 64) : '', // v52 만든 사람 uid (내 것만 정리 · 삭제)
    at: +e.at || 0,
  }
  if (e.k === 'man' && +e.dv) {
    // 🎨 v51 눈사람 꾸미기
    it.dv = +e.dv
    it.hat = DECOR.hat.some((o) => o.id === e.hat) ? e.hat : 'none'
    it.scf = DECOR.scf.some((o) => o.id === e.scf) ? e.scf : 'red'
    it.fp = DECOR.fp.some((o) => o.id === e.fp) ? e.fp : 'basic'
    it.hd = DECOR.hd.some((o) => o.id === e.hd) ? e.hd : 'stick'
    it.nm = typeof e.nm === 'string' ? e.nm.replace(/[\n\r]/g, ' ').trim().slice(0, 12) : '' // 🏷️ v53 눈사람 이름
    it.f = typeof e.f === 'string' && e.f.startsWith('data:image/') && e.f.length < 80000 ? e.f : ''
  }
  return it.k === 'stroke' && !(it.p && it.p.length > 1) ? null : it
}
const localPatches = new Map() // id → 꾸미기 패치 (DB 반영 전까지 내 화면 우선)
function publish() {
  const seen = new Set(dbItems.map((e) => e.id))
  for (const id of seen) localItems.delete(id) // DB 에 올라왔으면 로컬 사본은 정리
  for (const e of dbItems) if (localPatches.has(e.id) && e.dv === localPatches.get(e.id).dv) localPatches.delete(e.id)
  const list = [...dbItems, ...localItems.values()]
    .map((e) => (localPatches.has(e.id) ? normalize(e.id, { ...e, ...localPatches.get(e.id) }) || e : e)).filter((e) => !removedIds.has(e.id)).sort((a, b) => a.at - b.at).slice(-400)
  useStore.getState().set({ snowPlay: list })
}
// 새 물건: 화면에 즉시 → DB 저장 (실패해도 화면에는 남음)
// 👤 v52 내 것인지: uid 로 판단 (예전 물건은 이름으로)
export const isMine = (e) => (e.u ? e.u === myUid() : !!e.by && e.by === myName())
function putItem(raw) {
  raw = { ...raw, u: myUid() || undefined }
  if (!raw.u) delete raw.u
  const id = newKey()
  const it = normalize(id, raw)
  if (!it) return null
  localItems.set(id, it)
  publish()
  const data = { ...raw }
  if (Array.isArray(data.p)) data.p = data.p.map(([a, b]) => a + ',' + b).join(';')
  Promise.resolve(dbSet(`roof_snowplay/${id}`, data))
    .then(() => useStore.getState().snowShareErr && useStore.getState().set({ snowShareErr: null }))
    .catch((err) => shareFail('저장', err))
  return it
}
// v50: 서버(Firebase)가 저장 · 읽기를 막으면 → 눈놀이 바에 '🔒 나만 보여요' 경고 + 안내
function shareFail(what, err) {
  console.warn(`[눈놀이] ${what} 실패 — Firebase 콘솔 > Realtime Database > 규칙에 database.rules.json 의 roof_snowplay 를 게시해 주세요`, err)
  if (useStore.getState().snowShareErr) return
  useStore.getState().set({ snowShareErr: String(err?.code || err?.message || err).slice(0, 80) })
  toast('🔒 눈밭 공유가 서버 규칙에 막혀 있어요 — 지금은 나만 보여요')
}
// 🎨 눈사람 꾸미기 저장: 내 화면 즉시 → DB
export function decorateSnowman(id, d) {
  const patch = { hat: d.hat, scf: d.scf, fp: d.fp, hd: d.hd, f: d.f || '', nm: String(d.nm || '').trim().slice(0, 12), dv: Date.now() }
  localPatches.set(id, patch)
  publish()
  Promise.resolve(dbUpdate(`roof_snowplay/${id}`, patch)).catch((err) => shareFail('꾸미기 저장', err))
}
export const DECOR = {
  hat: [
    { id: 'santa', l: '🎅 산타 모자' },
    { id: 'beanie', l: '🧶 털모자' },
    { id: 'pot', l: '🍲 양은냄비' },
    { id: 'antler', l: '🦌 루돌프 뿔' },
    { id: 'none', l: '없음' },
  ],
  scf: [
    { id: 'red', l: '빨강', c: '#e03131' },
    { id: 'green', l: '초록', c: '#2f9e44' },
    { id: 'blue', l: '파랑', c: '#1c7ed6' },
    { id: 'yellow', l: '노랑', c: '#fcc419' },
    { id: 'rainbow', l: '무지개', c: 'linear-gradient(90deg,#ff6b6b,#ffd43b,#69db7c,#4dabf7,#b197fc)' },
  ],
  fp: [
    { id: 'basic', l: '✏️ 기본 (그린 얼굴만)' },
    { id: 'carrot', l: '🥕 입체 당근코' },
    { id: 'glasses', l: '🕶️ 선글라스' },
    { id: 'blush', l: '😊 볼터치' },
  ],
  hd: [
    { id: 'stick', l: '🌿 나뭇가지' },
    { id: 'broom', l: '🧹 빗자루' },
    { id: 'coffee', l: '☕ 커피잔' },
  ],
}
export const openSnowDecor = (id) => useStore.getState().set({ modal: 'snowDecor', snowDecor: id })
function dropItem(id) {
  removedIds.add(id)
  localItems.delete(id)
  publish()
  Promise.resolve(dbRemove(`roof_snowplay/${id}`)).catch(() => {})
}
export function initSnowPlay() {
  if (started) return
  started = true
  dbOn(
    'roof_snowplay',
    (v) => {
      dbItems = Object.entries(v || {})
        .map(([id, e]) => normalize(id, e))
        .filter(Boolean)
      for (const id of [...removedIds]) if (!dbItems.some((e) => e.id === id)) removedIds.delete(id)
      publish()
    },
    { last: 400, onError: (e) => (shareFail('읽기', e), (dbItems = []), publish()) }
  )
}
const clampR = (v) => (isFinite(v) ? Math.min(8, Math.max(0.06, v)) : 0.1) // v57: 초대형 눈덩이 (최대 반지름 8m)
function parseStroke(str) {
  const out = []
  for (const pair of str.split(';')) {
    const [x, z] = pair.split(',').map(Number)
    if (isFinite(x) && isFinite(z)) out.push([x, z])
  }
  return out.slice(0, 400)
}
const myName = () => {
  const me = useStore.getState().me
  return me ? `${me.name} ${me.title || ''}`.trim().slice(0, 20) : ''
}
const onSnow = (x, z, pad = 0.1) =>
  x > ROOF.x1 + pad && x < ROOF.x2 - pad && z > ROOF.z1 + pad && z < ROOF.z2 - pad && !roofObstacles.some((o) => x > o.x1 - pad && x < o.x2 + pad && z > o.z1 - pad && z < o.z2 + pad) && Math.hypot(x - TRAMP.x, z - TRAMP.z) > TRAMP.r + 0.15
// 지금 하고 있는 눈놀이 모드: null · 'draw'(✍️ 글씨) · 'roll'(⛄ 눈덩이 굴리기)
export const snowLive = { stroke: null, ball: null, drawing: false }
export function setSnowTool(tool) {
  const st = useStore.getState()
  if (st.snowTool === 'roll' && tool !== 'roll') dropBall()
  if (tool === 'roll') {
    const sp = frontSpot(0.55)
    if (!sp) return toast('❄️ 앞이 막혀 있어요 — 빈 눈밭에서 눈덩이를 만들어 볼까요?')
    snowLive.ball = { x: sp.x, z: sp.z, r: 0.09, spin: 0, ax: 1, az: 0 }
    roll()
    toast('⛄ WASD로 움직이면 눈덩이가 데굴데굴 커져요!')
  }
  if (tool === 'draw') toast('✍️ 눈밭을 마우스로 꾹 누른 채 드래그해서 써 보세요')
  st.set({ snowTool: tool, ...(tool ? { snowMode: false } : {}) })
}
// 발 앞 0.65m 눈밭 (장애물 · 난간 밖이면 안 됨)
function frontSpot(dist = 0.65) {
  const p = live.player
  const x = p.x + Math.sin(p.rot) * dist
  const z = p.z + Math.cos(p.rot) * dist
  if (x < ROOF.x1 + 0.2 || x > ROOF.x2 - 0.2 || z < ROOF.z1 + 0.2 || z > ROOF.z2 - 0.2) return null
  if (roofObstacles.some((o) => x > o.x1 - 0.1 && x < o.x2 + 0.1 && z > o.z1 - 0.1 && z < o.z2 + 0.1)) return null
  if (Math.hypot(x - TRAMP.x, z - TRAMP.z) < TRAMP.r + 0.2) return null
  return { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, r: Math.round(p.rot * 100) / 100 }
}
function toast(text) {
  useStore.getState().set({ petMsg: text })
  clearTimeout(toast.t)
  toast.t = setTimeout(() => useStore.getState().set({ petMsg: null }), 2600)
}
function add(k, extra = {}) {
  const st = useStore.getState()
  if (st.floor !== 'rooftop') return false
  const sp = frontSpot(k === 'text' ? 1.1 : 0.6) || frontSpot(0.4) || frontSpot(0.85) // 바로 앞이 막혔으면 조금 가깝게 / 멀게
  if (!sp) return toast('❄️ 앞이 막혀 있어요 — 빈 눈밭 쪽을 보고 다시 눌러 주세요'), false
  // 같은 자리에 또 누르면 옆으로 한 칸씩 줄 세우기
  const list = st.snowPlay || []
  let { x, z } = sp
  const p = live.player
  const sx = Math.cos(p.rot) * 0.3
  const sz = -Math.sin(p.rot) * 0.3
  if (k === 'brick') {
    // 🧱 같은 자리에 또 찍으면 위로 쌓기 (최대 6층) → 꽉 차면 옆으로
    for (let n = 0; n < 8; n++) {
      const here = list.filter((e) => e.k === 'brick' && Math.hypot(e.x - x, e.z - z) < 0.16)
      if (here.length < 6) return !!putItem({ k, x, z, r: Math.round(p.rot / (Math.PI / 2)) * (Math.PI / 2), lv: here.length, by: myName(), at: Date.now() })
      x = r2(x + sx * 1.1)
      z = r2(z + sz * 1.1)
    }
    return false
  }
  const solid = (e) => e.k === 'duck' || e.k === 'ball' || e.k === 'man' || e.k === 'rabbit'
  if (k === 'duck' || k === 'rabbit') for (let n = 0; n < 8 && list.some((e) => solid(e) && Math.hypot(e.x - x, e.z - z) < 0.24); n++) (x = r2(x + sx)), (z = r2(z + sz))
  return !!putItem({ k, x, z, r: sp.r, ...extra, by: myName(), at: Date.now() })
}
export const makeDuck = () => {
  const ok = add('duck')
  if (ok) pop(), toast('🦆 뿅! 눈오리 한 마리 완성')
  return Promise.resolve(ok)
}
// 🧱 눈벽돌
export const makeBrick = () => {
  const ok = add('brick')
  if (ok) tone(330, 0.08, 'square', 0.05, 260), toast('🧱 툭! 눈벽돌 — 같은 자리를 또 누르면 위로 쌓여요')
  return Promise.resolve(ok)
}
// 🐾 젤리 발바닥 도장 (강아지 · 고양이 번갈아, 왼발 · 오른발 지그재그)
let pawN = 0
export const makePaw = () => {
  const p = live.player
  const side = pawN % 2 ? 1 : -1
  const kind = Math.floor(pawN / 2) % 2 ? 'cat' : 'dog'
  pawN++
  const st = useStore.getState()
  if (st.floor !== 'rooftop') return Promise.resolve(false)
  const sp = frontSpot(0.45 + (pawN % 4) * 0.12) || frontSpot(0.4)
  if (!sp) return toast('❄️ 앞이 막혀 있어요 — 빈 눈밭 쪽을 보고 다시 눌러 주세요'), Promise.resolve(false)
  const x = r2(sp.x + Math.cos(p.rot) * 0.1 * side)
  const z = r2(sp.z - Math.sin(p.rot) * 0.1 * side)
  const ok = !!putItem({ k: 'paw', x, z, r: sp.r, t: kind, by: myName(), at: Date.now() })
  if (ok) tone(kind === 'dog' ? 520 : 760, 0.06, 'sine', 0.05, kind === 'dog' ? 420 : 900)
  return Promise.resolve(ok)
}
export const carveText = (t) => (add('text', { t: String(t).trim().slice(0, 12) }) && toast('✍️ 눈 위에 꾹꾹 새겼어요'), Promise.resolve())
export function clearSnow() {
  snowLive.stroke = null
  snowLive.drawing = false
  live.camLock = false
  // v55: 지금 굴리던 미완성 눈덩이는 그냥 사라짐 (눈사람 모드 해제)
  if (useStore.getState().snowTool === 'roll' || snowLive.ball) {
    snowLive.ball = null
    useStore.getState().set({ snowTool: null })
  }
  // v55: 정리 대상은 오직 내 손글씨 · 내 눈오리 · 내 미완성 눈덩이 (+ 주인 없는 예전 것) — 완성된 눈사람은 누구 것이든 절대 지우지 않음
  // v58: 눈오리 · 조형물 4종은 누가 만들었든 전부 + 내 눈글씨 · 내 미완성 눈덩이 (완성된 눈사람은 절대 그대로)
  const CLEARABLE = ['stroke', 'text', 'ball']
  const list = useStore.getState().snowPlay || []
  const mine = list.filter((e) => e.k !== 'man' && (PUBLIC_CLEAN.includes(e.k) || (CLEARABLE.includes(e.k) && (isMine(e) || (!e.u && !e.by)))))
  for (const e of mine) {
    removedIds.add(e.id)
    localItems.delete(e.id)
    localPatches.delete(e.id)
    Promise.resolve(dbRemove(`roof_snowplay/${e.id}`)).catch((err) => shareFail('정리', err))
  }
  publish()
  useStore.getState().set({ snowStrokeV: (useStore.getState().snowStrokeV || 0) + 1 })
  toast('🧹 눈밭을 정리했어요 — 눈오리·조형물 전부 + 내 눈글씨·눈덩이 (완성된 눈사람은 유지됩니다)')
}
// 🗑️ 내 눈사람 하나만 삭제
export function deleteSnowman(id) {
  const e = (useStore.getState().snowPlay || []).find((x) => x.id === id)
  if (!e || !isMine(e)) return toast('🔒 내가 만든 눈사람만 지울 수 있어요')
  dropItem(id)
  toast('🗑️ 눈사람을 녹였어요… 안녕 ⛄')
}

/* ───────── ❤️ 눈사람 좋아요 (roof_snowlikes/{눈사람id}/{uid}: true) ───────── */
let likesStarted = false
const likePatch = new Map() // 'man|uid' → true/false (DB 반영 전 내 화면 우선)
let likesDb = {}
function publishLikes() {
  const out = {}
  for (const [m, v] of Object.entries(likesDb || {})) out[m] = { ...(v || {}) }
  for (const [k, v] of likePatch) {
    const [m, u] = k.split('|')
    out[m] ||= {}
    if (v) out[m][u] = true
    else delete out[m][u]
  }
  useStore.getState().set({ snowLikes: out })
}
export function initSnowLikes() {
  if (likesStarted) return
  likesStarted = true
  dbOn('roof_snowlikes', (v) => {
    likesDb = v && typeof v === 'object' ? v : {}
    for (const [k, val] of [...likePatch]) {
      const [m, u] = k.split('|')
      if (!!likesDb?.[m]?.[u] === val) likePatch.delete(k)
    }
    publishLikes()
  })
}
export function toggleLike(manId) {
  const u = myUid()
  if (!u) return
  const on = !useStore.getState().snowLikes?.[manId]?.[u]
  likePatch.set(manId + '|' + u, on)
  publishLikes()
  if (on) pop()
  Promise.resolve(on ? dbSet(`roof_snowlikes/${manId}/${u}`, true) : dbRemove(`roof_snowlikes/${manId}/${u}`)).catch((err) => shareFail('좋아요', err))
}
export const likeCount = (likes, id) => Object.keys(likes?.[id] || {}).length
// 👑 베스트 눈사람: 좋아요 1개 이상 중 최다 (동점이면 먼저 만든 눈사람)
export function bestSnowmanId(list, likes) {
  let best = null
  let bc = 0
  for (const e of list) {
    if (e.k !== 'man') continue
    const c = likeCount(likes, e.id)
    if (c > bc || (c === bc && c > 0 && best && e.at < best.at)) (best = e), (bc = c)
  }
  return best ? best.id : null
}
// 📍 찾아가기: 눈사람 정면 앞으로 순간이동 + 위에 화살표 표시
export function visitSnowman(id) {
  const e = (useStore.getState().snowPlay || []).find((x) => x.id === id)
  if (!e) return
  const p = live.player
  // 눈사람 옆(오른쪽 → 막혔으면 왼쪽 → 앞)에 서서 바라보기 — 카메라에 얼굴이 가리지 않게
  const off = e.b + 0.7
  const spots = [[e.x + off, e.z + 0.15], [e.x - off, e.z + 0.15], [e.x, e.z + off + 0.2], [e.x, e.z - off]]
  const [x, z] = spots.find(([a, b]) => onSnow(a, b, 0.05)) || spots[0]
  Object.assign(p, { x, z, rot: Math.atan2(e.x - x, e.z - z), vy: 0, y: 0 })
  live.target = null
  useStore.getState().set({ modal: null, snowFocus: { id, at: Date.now() } })
}

/* ───────── ⛄ 눈덩이 굴리기 → 두 덩이 합체 ───────── */
// 굴리던 눈덩이를 내려놓기 (근처에 다른 눈덩이가 있으면 바로 합체)
export async function dropBall() {
  const b = snowLive.ball
  snowLive.ball = null
  if (useStore.getState().snowTool === 'roll') useStore.getState().set({ snowTool: null })
  if (!b) return
  if (tryMerge(b)) return
  // 굴린 크기 · 위치 그대로 눈밭에 고정 (바닥 밖이면 난간 안쪽으로만 살짝 당김)
  const x = Math.min(ROOF.x2 - b.r - 0.05, Math.max(ROOF.x1 + b.r + 0.05, b.x))
  const z = Math.min(ROOF.z2 - b.r - 0.05, Math.max(ROOF.z1 + b.r + 0.05, b.z))
  putItem({ k: 'ball', x: r2(x), z: r2(z), s: r2(b.r), by: myName(), at: Date.now() })
  tone(260, 0.12, 'triangle', 0.05, 160)
  toast('⬇️ 몸통 눈덩이를 내려놨어요 — [⛄ 눈사람]으로 머리를 굴려 와서 갖다 대 보세요!')
}
const r2 = (v) => Math.round(v * 100) / 100
// 굴리는 눈덩이가 내려놓은 눈덩이에 닿으면 → 큰 쪽이 몸통 · 작은 쪽이 머리
function tryMerge(b) {
  const list = useStore.getState().snowPlay || []
  const other = list.find((e) => e.k === 'ball' && Math.hypot(e.x - b.x, e.z - b.z) < e.s + b.r + 0.12)
  if (!other) return false
  const body = Math.max(other.s, b.r)
  const head = Math.max(0.07, Math.min(other.s, b.r))
  const at = Date.now()
  dropItem(other.id)
  const p = live.player
  const man = putItem({ k: 'man', x: other.x, z: other.z, r: 0, b: r2(body), h: r2(Math.min(head, body * 0.72)), by: myName(), at })
  if (man) setTimeout(() => !useStore.getState().modal && openSnowDecor(man.id), 750) // 🎨 완성 순간 꾸미기 창
  snowLive.ball = null
  useStore.getState().set({ snowTool: null })
  pop()
  setTimeout(pop, 120)
  toast('⛄ 영차! 눈사람 완성 — 얼굴을 그리고 꾸며 보세요!')
  return true
}
// 매 프레임: 캐릭터가 움직인 만큼 눈덩이가 앞에서 굴러가며 커짐
const lastP = { x: 0, z: 0, ok: false }
function stepBall(dt) {
  const b = snowLive.ball
  const p = live.player
  if (!b) {
    if (useStore.getState().rollBall) useStore.getState().set({ rollBall: null })
    return (lastP.ok = false)
  }
  // ☃️ v57 동료에게도 보이게 (0.15초마다)
  const nowMs = performance.now()
  if (nowMs - (stepBall.sent || 0) > 150) {
    stepBall.sent = nowMs
    useStore.getState().set({ rollBall: [Math.round(b.x * 100) / 100, Math.round(b.z * 100) / 100, Math.round(b.r * 100) / 100] })
  }
  if (!lastP.ok) (lastP.x = p.x), (lastP.z = p.z), (lastP.ok = true)
  const moved = Math.hypot(p.x - lastP.x, p.z - lastP.z)
  lastP.x = p.x
  lastP.z = p.z
  const fx = p.x + Math.sin(p.rot) * (0.38 + b.r)
  const fz = p.z + Math.cos(p.rot) * (0.38 + b.r)
  const k = 1 - Math.exp(-14 * dt)
  const nx = b.x + (fx - b.x) * k
  const nz = b.z + (fz - b.z) * k
  const d = Math.hypot(nx - b.x, nz - b.z)
  if (d > 1e-4) {
    b.ax = (nz - b.z) / d // 굴러가는 축
    b.az = -(nx - b.x) / d
    b.spin += d / b.r
  }
  b.x = nx
  b.z = nz
  if (moved > 0 && moved < 1) b.dist = (b.dist || 0) + moved
  // ☃️ v57 합체하지 않고 계속 굴리면 끝없이 커짐 (커질수록 더 빨리 · 최대 지름 16m)
  const inRoof = b.x > ROOF.x1 - 1 && b.x < ROOF.x2 + 1 && b.z > ROOF.z1 - 1 && b.z < ROOF.z2 + 1
  if (moved > 0 && moved < 1 && (b.r > 0.5 ? inRoof : onSnow(b.x, b.z, 0))) b.r = Math.min(8, b.r + moved * (b.r < 0.42 ? 0.05 * (0.5 / (b.r + 0.2)) : 0.06 * (1 + b.r * 0.5)))
  squashCheck(b) // 📄 집채만 한 눈덩이로 동료를 꾹
  if (b.r >= 0.1 && (b.dist || 0) > 0.5 && tryMerge(b)) return // 조금이라도 굴린 뒤 갖다 대면 합체
}

/* ───────── 효과음 ───────── */
let actx = null
function tone(f, d, type = 'sine', vol = 0.06, f2, delay = 0) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)()
    const t = actx.currentTime + 0.01 + delay
    const o = actx.createOscillator()
    const g = actx.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(g).connect(actx.destination)
    o.start(t)
    o.stop(t + d + 0.03)
  } catch {}
}
const pop = () => (tone(700, 0.08, 'sine', 0.07, 1400), tone(1400, 0.1, 'triangle', 0.04, 1800, 0.07))
const roll = () => [0, 0.25, 0.5, 0.75].forEach((d) => tone(180, 0.18, 'triangle', 0.04, 120, d))
export const boing = (k = 1) => (tone(220 * k, 0.28, 'sine', 0.08, 520 * k), tone(330 * k, 0.2, 'triangle', 0.03, 660 * k, 0.03))

/* ───────── 3D: 눈오리 · 눈사람 · 새긴 글씨 ───────── */
const SNOW = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 })
const SNOW2 = new THREE.MeshStandardMaterial({ color: '#f1f5fb', roughness: 0.95 })
function SnowDuck({ e }) {
  const ref = useRef()
  useFrame(() => {
    if (!ref.current) return
    const k = Math.min(1, (Date.now() - e.at) / 350)
    const s = k < 1 ? 1.25 * Math.sin(k * Math.PI * 0.5) + (k > 0.8 ? (1 - k) * 0.5 : 0) : 1
    ref.current.scale.setScalar(Math.max(0.01, s))
  })
  return (
    <group position={[e.x, 0.05, e.z]} rotation={[0, e.r, 0]} scale={e.sc || 1.45}>
    <group ref={ref}>
      <mesh position={[0, 0.08, 0]} scale={[1, 0.75, 1.25]} material={SNOW} castShadow>
        <sphereGeometry args={[0.11, 14, 10]} />
      </mesh>
      <mesh position={[0, 0.18, 0.1]} material={SNOW} castShadow>
        <sphereGeometry args={[0.065, 12, 10]} />
      </mesh>
      {/* 납작 부리 · 꼬리 */}
      {/* 🥕 당근 부리 */}
      <mesh position={[0, 0.17, 0.185]} rotation={[Math.PI / 2, 0, 0]} scale={[1.25, 1, 0.6]}>
        <coneGeometry args={[0.024, 0.07, 10]} />
        <meshStandardMaterial color="#ff8a1e" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.13, -0.15]} rotation={[-0.6, 0, 0]} material={SNOW2}>
        <coneGeometry args={[0.035, 0.08, 6]} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.028, 0.2, 0.152]}>
          <sphereGeometry args={[0.009, 6, 6]} />
          <meshBasicMaterial color="#343a40" />
        </mesh>
      ))}
    </group>
    </group>
  )
}
function MiniSnowman({ e }) {
  const base = useRef()
  const mid = useRef()
  const head = useRef()
  useFrame(() => {
    const t = (Date.now() - e.at) / 1000
    // 0~1.4초: 눈덩이 굴리며 커지기 · 1.4~2.2초: 몸통 · 머리 차례로 얹기
    const k1 = Math.min(1, t / 1.4)
    const k2 = Math.min(1, Math.max(0, (t - 1.4) / 0.4))
    const k3 = Math.min(1, Math.max(0, (t - 1.8) / 0.4))
    if (base.current) {
      base.current.scale.setScalar(Math.max(0.05, k1))
      base.current.rotation.x = k1 < 1 ? t * 8 : 0
    }
    if (mid.current) (mid.current.visible = k2 > 0), (mid.current.position.y = 0.3 + (1 - k2) * 0.4)
    if (head.current) (head.current.visible = k3 > 0), (head.current.position.y = 0.47 + (1 - k3) * 0.4)
  })
  return (
    <group position={[e.x, 0.05, e.z]} rotation={[0, e.r, 0]} scale={e.sc || 1.5}>
      <mesh ref={base} position={[0, 0.13, 0]} material={SNOW} castShadow>
        <sphereGeometry args={[0.15, 14, 12]} />
      </mesh>
      <mesh ref={mid} position={[0, 0.3, 0]} material={SNOW} castShadow>
        <sphereGeometry args={[0.105, 14, 12]} />
      </mesh>
      <group ref={head} position={[0, 0.47, 0]}>
        <mesh material={SNOW} castShadow>
          <sphereGeometry args={[0.075, 14, 12]} />
        </mesh>
        <mesh position={[0, 0, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.014, 0.06, 6]} />
          <meshStandardMaterial color="#ff922b" />
        </mesh>
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * 0.025, 0.02, 0.066]}>
            <sphereGeometry args={[0.009, 6, 6]} />
            <meshBasicMaterial color="#212529" />
          </mesh>
        ))}
        <mesh position={[0, 0.07, 0]}>
          <cylinderGeometry args={[0.05, 0.055, 0.06, 12]} />
          <meshStandardMaterial color="#e03131" />
        </mesh>
      </group>
      {/* 나뭇가지 팔 */}
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.15, 0.33, 0]} rotation={[0, 0, k * -1.0]}>
          <cylinderGeometry args={[0.007, 0.009, 0.16, 5]} />
          <meshStandardMaterial color="#6b4a2f" />
        </mesh>
      ))}
    </group>
  )
}
const textCache = new Map()
function carvedTex(t) {
  if (textCache.has(t)) return textCache.get(t)
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const g = c.getContext('2d')
  g.font = `900 84px "Nanum Pen Script", ${FONT}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  // 움푹 파인 느낌: 아래쪽 밝은 테두리 + 위쪽 그늘 + 파인 바닥
  g.fillStyle = 'rgba(255,255,255,.95)'
  g.fillText(t, 256 + 3, 64 + 4)
  g.fillStyle = 'rgba(120,140,175,.55)'
  g.fillText(t, 256 - 2, 64 - 3)
  g.fillStyle = 'rgba(176,192,218,.9)'
  g.fillText(t, 256, 64)
  const tx = new THREE.CanvasTexture(c)
  tx.colorSpace = THREE.SRGBColorSpace
  tx.anisotropy = 4
  textCache.set(t, tx)
  return tx
}
function CarvedText({ e }) {
  const map = useMemo(() => carvedTex(e.t), [e.t])
  const w = Math.min(2.2, 0.35 + e.t.length * 0.2)
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[e.x, 0.056, e.z]}>
      <planeGeometry args={[w * 1.25, 0.55]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} />
    </mesh>
  )
}
/* ───────── 🐰 v58 눈토끼 · 🧱 눈벽돌 · 👼 천사 자국 · 🐾 젤리 발바닥 ───────── */
function popScale(ref, at) {
  if (!ref.current) return
  const k = Math.min(1, (Date.now() - at) / 350)
  const s = k < 1 ? 1.25 * Math.sin(k * Math.PI * 0.5) + (k > 0.8 ? (1 - k) * 0.5 : 0) : 1
  ref.current.scale.setScalar(Math.max(0.01, s))
}
function SnowRabbit({ e }) {
  const ref = useRef()
  const ears = useRef()
  useFrame(({ clock }) => {
    popScale(ref, e.at)
    if (ears.current) ears.current.rotation.x = Math.sin(clock.elapsedTime * 2 + e.x) * 0.08
  })
  return (
    <group position={[e.x, 0.05, e.z]} rotation={[0, e.r, 0]} scale={1.45}>
      <group ref={ref}>
        <mesh position={[0, 0.075, -0.01]} scale={[1, 0.85, 1.2]} material={SNOW} castShadow>
          <sphereGeometry args={[0.095, 14, 10]} />
        </mesh>
        <mesh position={[0, 0.16, 0.07]} material={SNOW} castShadow>
          <sphereGeometry args={[0.06, 12, 10]} />
        </mesh>
        <group ref={ears} position={[0, 0.2, 0.06]}>
          {[-1, 1].map((k) => (
            <group key={k} position={[k * 0.025, 0, 0]} rotation={[-0.25, 0, k * 0.18]}>
              <mesh position={[0, 0.06, 0]} scale={[0.5, 1.6, 0.35]} material={SNOW} castShadow>
                <sphereGeometry args={[0.04, 10, 8]} />
              </mesh>
              <mesh position={[0, 0.06, 0.01]} scale={[0.25, 1.2, 0.2]}>
                <sphereGeometry args={[0.04, 8, 6]} />
                <meshStandardMaterial color="#ffc9de" roughness={0.9} />
              </mesh>
            </group>
          ))}
        </group>
        {/* 빨간 눈 (남천 열매) */}
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * 0.026, 0.175, 0.122]}>
            <sphereGeometry args={[0.011, 8, 6]} />
            <meshStandardMaterial color="#e03131" emissive="#c92a2a" emissiveIntensity={0.3} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[0, 0.155, 0.128]}>
          <sphereGeometry args={[0.007, 6, 6]} />
          <meshStandardMaterial color="#ff8fab" />
        </mesh>
        {/* 꼬리 · 앞발 */}
        <mesh position={[0, 0.07, -0.125]} material={SNOW2}>
          <sphereGeometry args={[0.03, 8, 6]} />
        </mesh>
        {[-1, 1].map((k) => (
          <mesh key={'f' + k} position={[k * 0.035, 0.02, 0.08]} scale={[1, 0.6, 1.3]} material={SNOW2}>
            <sphereGeometry args={[0.022, 8, 6]} />
          </mesh>
        ))}
        {/* 초록 잎 귀 장식 */}
        <mesh position={[0.05, 0.215, 0.04]} rotation={[0.3, 0, -0.6]} scale={[0.35, 1, 0.08]}>
          <sphereGeometry args={[0.04, 8, 6]} />
          <meshStandardMaterial color="#2f9e44" />
        </mesh>
      </group>
    </group>
  )
}
const BRICK = { w: 0.3, h: 0.14, d: 0.18 }
function SnowBrick({ e }) {
  const ref = useRef()
  useFrame(() => popScale(ref, e.at))
  const y = 0.035 + BRICK.h / 2 + e.lv * BRICK.h
  return (
    <group position={[e.x, y, e.z]} rotation={[0, e.r + (e.lv % 2 ? 0.04 : -0.03), 0]}>
      <group ref={ref}>
        <mesh material={SNOW} castShadow receiveShadow>
          <boxGeometry args={[BRICK.w, BRICK.h, BRICK.d]} />
        </mesh>
        {/* 모서리 살짝 둥글게 보이는 그늘 줄 */}
        <mesh position={[0, -BRICK.h / 2 + 0.004, 0]}>
          <boxGeometry args={[BRICK.w + 0.004, 0.008, BRICK.d + 0.004]} />
          <meshStandardMaterial color="#d7e3f2" roughness={1} />
        </mesh>
      </group>
    </group>
  )
}
// 바닥에 꾹 찍힌 자국 (손글씨처럼 움푹 파인 느낌)
const decalCache = {}
function decalTex(kind) {
  if (decalCache[kind]) return decalCache[kind]
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  const shape = (dx, dy, fill) => {
    g.save()
    g.translate(128 + dx, 128 + dy)
    g.fillStyle = fill
    if (kind === 'angel') {
      // 날개(위아래로 크게 쓸어낸 팔) + 치마(다리 쓸기) + 머리
      g.beginPath()
      g.ellipse(0, -78, 22, 22, 0, 0, Math.PI * 2)
      g.fill()
      for (const k of [-1, 1]) {
        g.beginPath()
        g.moveTo(k * 14, -40)
        g.bezierCurveTo(k * 70, -110, k * 122, -60, k * 112, -10)
        g.bezierCurveTo(k * 104, 20, k * 60, 10, k * 22, -6)
        g.closePath()
        g.fill()
      }
      g.beginPath()
      g.moveTo(-24, -48)
      g.lineTo(24, -48)
      g.lineTo(78, 108)
      g.quadraticCurveTo(0, 124, -78, 108)
      g.closePath()
      g.fill()
    } else {
      // 젤리 발바닥: 큰 패드 + 발가락 4개 (고양이는 동글, 강아지는 갸름 + 발톱)
      const cat = kind === 'cat'
      g.beginPath()
      g.ellipse(0, 30, cat ? 46 : 42, cat ? 38 : 40, 0, 0, Math.PI * 2)
      g.fill()
      ;[
        [-56, -22, -0.5],
        [-22, -58, -0.15],
        [22, -58, 0.15],
        [56, -22, 0.5],
      ].forEach(([x, y, a]) => {
        g.beginPath()
        g.ellipse(x, y, cat ? 20 : 17, cat ? 22 : 26, a, 0, Math.PI * 2)
        g.fill()
        if (!cat) {
          g.beginPath()
          g.ellipse(x * 1.12, y - 32, 5, 9, a, 0, Math.PI * 2)
          g.fill()
        }
      })
    }
    g.restore()
  }
  shape(3, 5, 'rgba(255,255,255,.95)')
  shape(-2, -4, 'rgba(118,138,178,.5)')
  shape(0, 0, kind === 'angel' ? 'rgba(190,206,230,.92)' : 'rgba(184,198,226,.95)')
  if (kind !== 'angel') {
    // 젤리 분홍빛
    g.globalAlpha = 0.28
    shape(0, 0, '#ff9fbd')
    g.globalAlpha = 1
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  decalCache[kind] = t
  return t
}
function SnowDecal({ e, kind }) {
  const map = useMemo(() => decalTex(kind), [kind])
  const size = kind === 'angel' ? 1.5 : 0.17
  const ref = useRef()
  useFrame(() => {
    if (!ref.current) return
    const k = Math.min(1, (Date.now() - e.at) / 300)
    ref.current.material.opacity = k
  })
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, kind === 'angel' ? e.r : e.r + Math.PI]} position={[e.x, 0.045 + (kind === 'angel' ? 0 : 0.002), e.z]} renderOrder={1}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-1} />
    </mesh>
  )
}

/* ───────── ⛄ 눈덩이 · 합체 눈사람 ───────── */
let snowBumpTex = null
const getSnowBump = () =>
  (snowBumpTex ||= (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, 128, 128)
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(190,205,228,${0.15 + Math.random() * 0.25})`
      g.beginPath()
      g.arc(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 3, 0, Math.PI * 2)
      g.fill()
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    return t
  })())
const BALL_MAT = () => new THREE.MeshStandardMaterial({ color: '#ffffff', map: getSnowBump(), roughness: 0.95 })
let ballMat = null
function SnowBall({ x, z, r, refFn }) {
  ballMat ||= BALL_MAT()
  return (
    <mesh ref={refFn} position={[x, 0.035 + r * 0.92, z]} scale={r} material={ballMat} castShadow receiveShadow>
      <sphereGeometry args={[1, 22, 16]} />
    </mesh>
  )
}
// ☃️ v57 동료가 굴리고 있는 눈덩이 (presence rb: [x, z, r])
function RemoteBalls() {
  const balls = useStore((s) =>
    Object.entries(s.remotes || {})
      .filter(([, r]) => r && r.floor === 'rooftop' && r.rollBall)
      .map(([k, r]) => [k, ...r.rollBall].join(','))
      .join('|')
  )
  ballMat ||= BALL_MAT()
  if (!balls) return null
  return balls.split('|').map((s) => {
    const [k, x, z, r] = s.split(',')
    return (
      <mesh key={k} position={[+x, 0.035 + +r * 0.92, +z]} scale={+r} material={ballMat} castShadow>
        <sphereGeometry args={[1, 22, 16]} />
      </mesh>
    )
  })
}
// 지금 굴리고 있는 내 눈덩이 (매 프레임 위치 · 크기 · 회전)
function RollingBall() {
  const tool = useStore((s) => s.snowTool)
  const ref = useRef()
  const q = useMemo(() => new THREE.Quaternion(), [])
  const axis = useMemo(() => new THREE.Vector3(), [])
  const last = useRef(0)
  useFrame((_, dt) => {
    stepBall(Math.min(dt, 0.05))
    const b = snowLive.ball
    const m = ref.current
    if (!m) return
    m.visible = !!b
    if (!b) return
    m.position.set(b.x, 0.035 + b.r * 0.92, b.z)
    m.scale.setScalar(b.r)
    const dSpin = b.spin - last.current
    last.current = b.spin
    if (dSpin > 0) {
      axis.set(b.ax, 0, b.az).normalize()
      q.setFromAxisAngle(axis, dSpin)
      m.quaternion.premultiply(q)
    }
  })
  if (tool !== 'roll') return null
  ballMat ||= BALL_MAT()
  return (
    <mesh ref={ref} material={ballMat} castShadow>
      <sphereGeometry args={[1, 22, 16]} />
    </mesh>
  )
}
// 두 눈덩이가 합쳐진 눈사람 — 클릭하면 🎨 꾸미기 · 꾸민 뒤엔 그린 얼굴 · 파츠 · 이름표
const BROWN = '#6b4a2f'
const faceTexCache = new Map()
function faceTex(url) {
  if (!url) return null
  if (faceTexCache.has(url)) return faceTexCache.get(url)
  const img = new Image()
  const t = new THREE.Texture(img)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  img.onload = () => (t.needsUpdate = true)
  img.src = url
  if (faceTexCache.size > 60) faceTexCache.delete(faceTexCache.keys().next().value)
  faceTexCache.set(url, t)
  return t
}
const nameTexCache = new Map()
function nameTex(by, crown, nm) {
  const key = (crown ? '👑' : '') + by + '|' + (nm || '')
  if (nameTexCache.has(key)) return nameTexCache.get(key)
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 96
  const g = c.getContext('2d')
  const txt = nm ? `${crown ? '👑 ' : '⛄ '}${nm} · ${by}` : `${crown ? '👑 ' : '⛄ '}${by}의 눈사람`
  g.font = `800 38px ${FONT}`
  const w = Math.min(500, g.measureText(txt).width + 44)
  g.fillStyle = crown ? 'rgba(255,249,219,0.97)' : 'rgba(255,255,255,0.94)'
  g.strokeStyle = crown ? '#fcc419' : '#a5d8ff'
  g.lineWidth = 5
  g.beginPath()
  g.roundRect(256 - w / 2, 14, w, 66, 33)
  g.fill()
  g.stroke()
  g.fillStyle = '#1c4f82'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(txt, 256, 49, 470)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  if (nameTexCache.size > 80) nameTexCache.delete(nameTexCache.keys().next().value)
  nameTexCache.set(key, t)
  return t
}
const RAINBOW = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc']
function BuiltSnowman({ e }) {
  const ref = useRef()
  const draft = useStore((s) => (s.snowDecorDraft && s.snowDecorDraft.id === e.id ? s.snowDecorDraft : null))
  const d = draft || (e.dv ? e : null) // 꾸미는 중이면 미리보기, 아니면 저장된 꾸미기
  const best = useStore((s) => s.snowBest === e.id)
  const focus = useStore((s) => s.snowFocus && s.snowFocus.id === e.id && Date.now() - s.snowFocus.at < 6000)
  const B = e.b
  const H = e.h
  const headY = B * 1.84 + H * 0.88
  useFrame(() => {
    if (!ref.current) return
    const k = Math.min(1, (Date.now() - Math.max(e.at, e.dv || 0)) / 450)
    const sq = k < 1 ? 1 + Math.sin(k * Math.PI) * 0.18 : 1 // 합체 · 꾸미기 완성할 때 뿅 하고 출렁
    ref.current.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq))
  })
  ballMat ||= BALL_MAT()
  const face = d ? faceTex(d.f) : null
  const hat = d ? d.hat : 'beanie'
  const scfColor = d ? DECOR.scf.find((o) => o.id === d.scf)?.c : '#4dabf7'
  const hatTop = { santa: 1.75, beanie: 1.6, pot: 1.45, antler: 1.7, none: 1.15 }[hat] || 1.3
  const click = (ev) => {
    ev.stopPropagation()
    if (isMine(e)) openSnowDecor(e.id)
    else useStore.getState().set({ modal: 'snowGallery', snowGalleryFocus: e.id }) // 남의 눈사람은 구경 · 좋아요
  }
  return (
    <group position={[e.x, 0.035, e.z]} rotation={[0, e.r, 0]}>
      <group ref={ref} onClick={click} {...ptr}>
        <mesh position={[0, B * 0.92, 0]} scale={B} material={ballMat} castShadow receiveShadow>
          <sphereGeometry args={[1, 22, 16]} />
        </mesh>
        <group position={[0, headY, 0]}>
          <mesh scale={H} material={ballMat} castShadow>
            <sphereGeometry args={[1, 20, 14]} />
          </mesh>
          {!d && (
            <>
              {/* 🥕 기본 당근 코 · 숯 눈 · 웃는 입 */}
              <mesh position={[0, -H * 0.05, H * 0.98]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[H * 0.13, H * 0.7, 10]} />
                <meshStandardMaterial color="#ff8a1e" roughness={0.6} />
              </mesh>
              {[-1, 1].map((k) => (
                <mesh key={k} position={[k * H * 0.33, H * 0.28, H * 0.88]}>
                  <sphereGeometry args={[H * 0.09, 8, 6]} />
                  <meshStandardMaterial color="#212529" roughness={0.9} />
                </mesh>
              ))}
              {[-2, -1, 0, 1, 2].map((k) => (
                <mesh key={'m' + k} position={[k * H * 0.15, -H * 0.38 + Math.abs(k) * H * 0.07, H * 0.86]}>
                  <sphereGeometry args={[H * 0.045, 6, 5]} />
                  <meshStandardMaterial color="#343a40" />
                </mesh>
              ))}
            </>
          )}
          {/* ✏️ 직접 그린 얼굴 (머리 앞쪽에 붙는 그림) */}
          {face && (
            <mesh renderOrder={2}>
              <sphereGeometry args={[H * 1.012, 32, 24, Math.PI / 2 - 0.95, 1.9, Math.PI / 2 - 0.95, 1.9]} />
              <meshStandardMaterial map={face} transparent depthWrite={false} roughness={0.9} polygonOffset polygonOffsetFactor={-2} />
            </mesh>
          )}
          {d?.fp === 'carrot' && (
            <mesh position={[0, -H * 0.05, H * 0.98]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[H * 0.14, H * 0.8, 12]} />
              <meshStandardMaterial color="#ff8a1e" roughness={0.6} />
            </mesh>
          )}
          {d?.fp === 'glasses' && (
            <group position={[0, H * 0.22, H * 0.93]}>
              {[-1, 1].map((k) => (
                <mesh key={k} position={[k * H * 0.33, 0, 0]} scale={[1, 0.8, 0.35]}>
                  <sphereGeometry args={[H * 0.25, 16, 12]} />
                  <meshStandardMaterial color="#111" metalness={0.6} roughness={0.15} />
                </mesh>
              ))}
              <mesh>
                <boxGeometry args={[H * 0.25, H * 0.05, H * 0.05]} />
                <meshStandardMaterial color="#111" />
              </mesh>
              {[-1, 1].map((k) => (
                <mesh key={'a' + k} position={[k * H * 0.62, 0.0, -H * 0.3]} rotation={[0, k * 0.9, 0]}>
                  <boxGeometry args={[H * 0.04, H * 0.04, H * 0.6]} />
                  <meshStandardMaterial color="#111" />
                </mesh>
              ))}
            </group>
          )}
          {d?.fp === 'blush' &&
            [-1, 1].map((k) => (
              <mesh key={k} position={[k * H * 0.52, -H * 0.12, H * 0.83]} rotation={[0, k * 0.6, 0]} scale={[1, 0.62, 0.2]}>
                <sphereGeometry args={[H * 0.17, 14, 10]} />
                <meshStandardMaterial color="#ff8fab" transparent opacity={0.85} roughness={1} />
              </mesh>
            ))}
          <SnowHat kind={hat} H={H} />
        </group>
        {/* 단추 */}
        {[0.35, 0.7, 1.05].map((k) => (
          <mesh key={k} position={[0, B * (0.6 + k * 0.6), Math.sqrt(Math.max(0, 1 - (k * 0.6 - 0.32) ** 2)) * B * 0.98]}>
            <sphereGeometry args={[B * 0.07, 8, 6]} />
            <meshStandardMaterial color="#212529" />
          </mesh>
        ))}
        {/* 팔 · 손 소품 */}
        {[-1, 1].map((k) => (
          <group key={k} position={[k * B * 0.82, B * 1.25, 0]} rotation={[0, 0, k * -0.85]}>
            <mesh position={[0, B * 0.45, 0]}>
              <cylinderGeometry args={[B * 0.03, B * 0.045, B * 0.95, 6]} />
              <meshStandardMaterial color={BROWN} roughness={1} />
            </mesh>
            <mesh position={[k * B * 0.08, B * 0.72, 0]} rotation={[0, 0, k * -0.7]}>
              <cylinderGeometry args={[B * 0.02, B * 0.025, B * 0.3, 5]} />
              <meshStandardMaterial color={BROWN} roughness={1} />
            </mesh>
            {k === 1 && d?.hd === 'broom' && (
              <group position={[0, B * 0.9, B * 0.05]} rotation={[0, 0, 0.85]}>
                <mesh>
                  <cylinderGeometry args={[B * 0.035, B * 0.035, B * 2.1, 8]} />
                  <meshStandardMaterial color="#c08a4a" roughness={0.8} />
                </mesh>
                <mesh position={[0, -B * 1.15, 0]}>
                  <coneGeometry args={[B * 0.28, B * 0.55, 12]} />
                  <meshStandardMaterial color="#e9c46a" roughness={1} />
                </mesh>
                <mesh position={[0, -B * 0.9, 0]}>
                  <torusGeometry args={[B * 0.12, B * 0.03, 6, 14]} />
                  <meshStandardMaterial color="#c92a2a" />
                </mesh>
              </group>
            )}
            {k === 1 && d?.hd === 'coffee' && (
              <group position={[0, B * 0.95, B * 0.02]} rotation={[0, 0, 0.85]}>
                <mesh>
                  <cylinderGeometry args={[B * 0.15, B * 0.12, B * 0.3, 14]} />
                  <meshStandardMaterial color="#fff" roughness={0.4} />
                </mesh>
                <mesh position={[0, -B * 0.02, 0]}>
                  <cylinderGeometry args={[B * 0.155, B * 0.13, B * 0.12, 14]} />
                  <meshStandardMaterial color="#c8a27a" roughness={0.9} />
                </mesh>
                <mesh position={[0, B * 0.155, 0]}>
                  <cylinderGeometry args={[B * 0.13, B * 0.13, B * 0.01, 14]} />
                  <meshStandardMaterial color="#5c3a1e" />
                </mesh>
                <mesh position={[B * 0.17, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <torusGeometry args={[B * 0.07, B * 0.02, 6, 12, Math.PI]} />
                  <meshStandardMaterial color="#fff" />
                </mesh>
                <CoffeeSteam y={B * 0.3} s={B} />
              </group>
            )}
          </group>
        ))}
        {/* 목도리 */}
        {d?.scf === 'rainbow' ? (
          RAINBOW.map((c, i) => (
            <mesh key={c} position={[0, B * 1.84 - H * 0.05, 0]} rotation={[Math.PI / 2, 0, (i / RAINBOW.length) * Math.PI * 2]}>
              <torusGeometry args={[H * 0.82, H * 0.17, 8, 8, (Math.PI * 2) / RAINBOW.length + 0.02]} />
              <meshStandardMaterial color={c} roughness={1} />
            </mesh>
          ))
        ) : (
          <mesh position={[0, B * 1.84 - H * 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[H * 0.82, H * 0.16, 8, 20]} />
            <meshStandardMaterial color={scfColor || '#4dabf7'} roughness={1} />
          </mesh>
        )}
        {d && (
          <mesh position={[H * 0.45, B * 1.84 - H * 0.45, H * 0.6]} rotation={[0.3, 0, 0.15]}>
            <boxGeometry args={[H * 0.28, H * 0.6, H * 0.08]} />
            <meshStandardMaterial color={d.scf === 'rainbow' ? '#b197fc' : scfColor} roughness={1} />
          </mesh>
        )}
      </group>
      {/* 🏷️ 만든 사람 이름표 */}
      {e.by && (
        <sprite position={[0, headY + H * hatTop + 0.17, 0]} scale={[1.05, 0.2, 1]} renderOrder={5}>
          <spriteMaterial map={nameTex(e.by, best, (draft ? draft.nm : e.nm) || '')} transparent depthWrite={false} />
        </sprite>
      )}
      {focus && <FocusArrow y={headY + H * hatTop + 0.45} />}
    </group>
  )
}
function FocusArrow({ y }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!ref.current) return
    ref.current.position.y = y + Math.abs(Math.sin(clock.elapsedTime * 4)) * 0.12
    ref.current.rotation.y = clock.elapsedTime * 2
    const f = useStore.getState().snowFocus
    if (!f || Date.now() - f.at > 6000) useStore.getState().set({ snowFocus: null })
  })
  return (
    <mesh ref={ref} rotation={[Math.PI, 0, 0]}>
      <coneGeometry args={[0.09, 0.2, 4]} />
      <meshStandardMaterial color="#ff6b6b" emissive="#ff6b6b" emissiveIntensity={0.5} />
    </mesh>
  )
}
function SnowHat({ kind, H }) {
  if (kind === 'santa')
    return (
      <group position={[0, H * 0.62, 0]} rotation={[-0.15, 0, 0.12]}>
        <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[H * 0.72, H * 0.13, 8, 22]} />
          <meshStandardMaterial color="#fff" roughness={1} />
        </mesh>
        <mesh position={[0, H * 0.48, 0]}>
          <coneGeometry args={[H * 0.7, H * 1.0, 18]} />
          <meshStandardMaterial color="#e03131" roughness={0.8} />
        </mesh>
        <mesh position={[H * 0.1, H * 1.0, 0]}>
          <sphereGeometry args={[H * 0.16, 10, 8]} />
          <meshStandardMaterial color="#fff" roughness={1} />
        </mesh>
      </group>
    )
  if (kind === 'beanie')
    return (
      <group>
        <mesh position={[0, H * 0.72, 0]}>
          <sphereGeometry args={[H * 0.72, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshStandardMaterial color="#e03131" roughness={1} />
        </mesh>
        <mesh position={[0, H * 0.72, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[H * 0.72, H * 0.08, 6, 20]} />
          <meshStandardMaterial color="#fff5f5" roughness={1} />
        </mesh>
        <mesh position={[0, H * 1.45, 0]}>
          <sphereGeometry args={[H * 0.2, 10, 8]} />
          <meshStandardMaterial color="#fff" />
        </mesh>
      </group>
    )
  if (kind === 'pot')
    return (
      <group position={[0, H * 0.78, 0]} rotation={[0.08, 0, -0.1]}>
        <mesh>
          <cylinderGeometry args={[H * 0.66, H * 0.62, H * 0.42, 22, 1, true]} />
          <meshStandardMaterial color="#e8c35a" metalness={0.85} roughness={0.25} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, H * 0.21, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[H * 0.66, H * 0.035, 6, 24]} />
          <meshStandardMaterial color="#f3d27a" metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[0, -H * 0.2, 0]}>
          <cylinderGeometry args={[H * 0.62, H * 0.62, H * 0.02, 22]} />
          <meshStandardMaterial color="#d9b04a" metalness={0.85} roughness={0.25} />
        </mesh>
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * H * 0.76, H * 0.08, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[H * 0.1, H * 0.03, 6, 12, Math.PI]} />
            <meshStandardMaterial color="#c9a13e" metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
      </group>
    )
  if (kind === 'antler')
    return (
      <group position={[0, H * 0.75, 0]}>
        {[-1, 1].map((k) => (
          <group key={k} position={[k * H * 0.4, 0, 0]} rotation={[0, 0, k * -0.35]}>
            <mesh position={[0, H * 0.35, 0]}>
              <cylinderGeometry args={[H * 0.05, H * 0.07, H * 0.7, 6]} />
              <meshStandardMaterial color="#8b5a2b" roughness={0.9} />
            </mesh>
            <mesh position={[k * H * 0.13, H * 0.5, 0]} rotation={[0, 0, k * -0.9]}>
              <cylinderGeometry args={[H * 0.035, H * 0.045, H * 0.32, 6]} />
              <meshStandardMaterial color="#8b5a2b" roughness={0.9} />
            </mesh>
            <mesh position={[-k * H * 0.1, H * 0.3, 0]} rotation={[0, 0, k * 0.9]}>
              <cylinderGeometry args={[H * 0.03, H * 0.04, H * 0.24, 6]} />
              <meshStandardMaterial color="#8b5a2b" roughness={0.9} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, -H * 0.72, H * 1.0]}>
          <sphereGeometry args={[H * 0.13, 12, 10]} />
          <meshStandardMaterial color="#ff3b3b" emissive="#ff2020" emissiveIntensity={0.5} />
        </mesh>
      </group>
    )
  return null
}
function CoffeeSteam({ y, s }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!ref.current) return
    ref.current.children.forEach((m, i) => {
      const t = (clock.elapsedTime * 0.6 + i / 3) % 1
      m.position.set(Math.sin(t * 6 + i) * s * 0.04, y + t * s * 0.5, 0)
      m.material.opacity = 0.5 * (1 - t)
      m.scale.setScalar(0.6 + t)
    })
  })
  return (
    <group ref={ref}>
      {[0, 1, 2].map((i) => (
        <mesh key={i}>
          <sphereGeometry args={[s * 0.05, 8, 6]} />
          <meshBasicMaterial color="#fff" transparent opacity={0.4} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

/* ───────── ✍️ 마우스 드래그 손글씨 (눈밭 전체 = 한 장의 캔버스) ───────── */
const PPM = 72 // 1m 당 픽셀
const CW = Math.round((ROOF.x2 - ROOF.x1) * PPM)
const CH = Math.round((ROOF.z2 - ROOF.z1) * PPM)
function grooveStroke(g, pts) {
  if (!pts || pts.length < 2) return
  const path = (dx, dy) => {
    g.beginPath()
    pts.forEach(([x, z], i) => {
      const u = (x - ROOF.x1) * PPM + dx
      const v = (z - ROOF.z1) * PPM + dy
      i ? g.lineTo(u, v) : g.moveTo(u, v)
    })
  }
  g.lineCap = g.lineJoin = 'round'
  // 아래쪽(카메라 쪽) 벽은 밝게, 위쪽 벽은 그늘 → 움푹 파인 느낌
  g.lineWidth = 9
  g.strokeStyle = 'rgba(255,255,255,0.95)'
  path(0, 2.5)
  g.stroke()
  g.strokeStyle = 'rgba(120,140,178,0.55)'
  path(0, -2.5)
  g.stroke()
  g.lineWidth = 6.5
  g.strokeStyle = 'rgba(178,196,224,0.95)'
  path(0, 0)
  g.stroke()
  g.lineWidth = 2
  g.strokeStyle = 'rgba(150,170,205,0.6)'
  path(0, -0.8)
  g.stroke()
}
function StrokeCanvas({ list }) {
  const ver = useStore((s) => s.snowStrokeV)
  const { tex, g } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = CW
    c.height = CH
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return { tex: t, g: c.getContext('2d') }
  }, [])
  const strokes = list.filter((e) => e.k === 'stroke')
  const key = strokes.map((e) => e.id).join(',') + '#' + ver
  const drawn = useRef(0)
  useEffect(() => {
    g.clearRect(0, 0, CW, CH)
    strokes.forEach((e) => grooveStroke(g, e.p))
    tex.needsUpdate = true
    drawn.current = 0
  }, [key])
  // 그리는 중인 획은 실시간으로 덧그림
  useFrame(() => {
    const st = snowLive.stroke
    if (!st || st.length < 2 || drawn.current === st.length) return
    grooveStroke(g, st.slice(Math.max(0, drawn.current - 1)))
    drawn.current = st.length
    tex.needsUpdate = true
  })
  useEffect(() => {
    if (!snowLive.stroke) drawn.current = 0
  })
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(ROOF.x1 + ROOF.x2) / 2, 0.04, (ROOF.z1 + ROOF.z2) / 2]} renderOrder={1}>
      <planeGeometry args={[ROOF.x2 - ROOF.x1, ROOF.z2 - ROOF.z1]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  )
}
// 글씨 모드일 때만 눈밭 위에 투명한 '종이'를 깔아 드래그를 받음 (걷기 · 클릭 이동 · 카메라 잠금)
function DrawSurface() {
  const tool = useStore((s) => s.snowTool)
  if (tool !== 'draw') return null
  const add = (pt) => {
    const st = snowLive.stroke
    const x = pt.x
    const z = pt.z
    if (!onSnow(x, z, 0.02)) return
    const last = st[st.length - 1]
    if (last && Math.hypot(last[0] - x, last[1] - z) < 0.035) return
    st.push([r2(x), r2(z)])
    if (st.length >= 300) (finish(), (snowLive.stroke = [[r2(x), r2(z)]]), (snowLive.drawing = true)) // 너무 긴 획은 나눠서 저장
  }
  const finish = () => {
    const st = snowLive.stroke
    snowLive.drawing = false
    live.camLock = false
    if (!st || st.length < 2) return (snowLive.stroke = null)
    const pts = st.slice()
    const at = Date.now()
    // 바로 내 목록에 넣어 깜빡임 없이 유지 → DB 저장
    snowLive.stroke = null
    putItem({ k: 'stroke', x: pts[0][0], z: pts[0][1], p: pts, by: myName(), at })
  }
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[(ROOF.x1 + ROOF.x2) / 2, 0.09, (ROOF.z1 + ROOF.z2) / 2]}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.stopPropagation()
        e.target.setPointerCapture?.(e.pointerId)
        snowLive.stroke = []
        snowLive.drawing = true
        live.camLock = true
        add(e.point)
        scratch()
      }}
      onPointerMove={(e) => {
        if (!snowLive.drawing) return
        e.stopPropagation()
        add(e.point)
      }}
      onPointerUp={(e) => {
        e.stopPropagation()
        e.target.releasePointerCapture?.(e.pointerId)
        if (snowLive.drawing) finish()
      }}
      onPointerCancel={() => snowLive.drawing && finish()}
      onClick={(e) => e.stopPropagation()}
      onPointerOver={() => (document.body.style.cursor = 'crosshair')}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      <planeGeometry args={[ROOF.x2 - ROOF.x1, ROOF.z2 - ROOF.z1]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
    </mesh>
  )
}
const scratch = () => tone(900, 0.06, 'triangle', 0.02, 600)

export function SnowPlayLayer() {
  const list = useStore((s) => s.snowPlay) || []
  useEffect(() => (initSnowPlay(), initSnowLikes()), [])
  const likes = useStore((s) => s.snowLikes)
  const bestId = useMemo(() => bestSnowmanId(list, likes), [list, likes])
  useEffect(() => {
    if (useStore.getState().snowBest !== bestId) useStore.getState().set({ snowBest: bestId })
  }, [bestId])
  return (
    <group>
      {list.map((e, i) =>
        e.k === 'duck' ? (
          <Floaty key={e.id} seed={i}>
            <SnowDuck e={e} />
          </Floaty>
        ) : e.k === 'man' ? (
          <Floaty key={e.id} seed={i}>
            {e.b ? <BuiltSnowman e={e} /> : <MiniSnowman e={e} />}
          </Floaty>
        ) : e.k === 'ball' ? (
          <Floaty key={e.id} seed={i}>
            <SnowBall x={e.x} z={e.z} r={e.s} />
          </Floaty>
        ) : e.k === 'text' ? (
          <CarvedText key={e.id} e={e} />
        ) : e.k === 'rabbit' || e.k === 'brick' ? (
          <Floaty key={e.id} seed={i}>
            {e.k === 'rabbit' ? <SnowRabbit e={e} /> : <SnowBrick e={e} />}
          </Floaty>
        ) : e.k === 'angel' ? (
          <SnowDecal key={e.id} e={e} kind="angel" />
        ) : e.k === 'paw' ? (
          <SnowDecal key={e.id} e={e} kind={e.t === 'cat' ? 'cat' : 'dog'} />
        ) : null
      )}
      <RemoteBalls />
      <StrokeCanvas list={list} />
      <DrawSurface />
      <RollingBall />
      <DuckStation />
    </group>
  )
}

/* ───────── 🦆 눈오리 메이커 바구니 & 샘플 진열 선반 ───────── */
function DuckStation() {
  const sign = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 320
    c.height = 96
    const g = c.getContext('2d')
    g.fillStyle = '#fff9db'
    g.beginPath()
    g.roundRect(4, 4, 312, 88, 18)
    g.fill()
    g.strokeStyle = '#fab005'
    g.lineWidth = 5
    g.stroke()
    g.fillStyle = '#7a5300'
    g.font = `900 32px ${FONT}`
    g.textAlign = 'center'
    g.fillText('🦆 눈오리 메이커', 160, 46)
    g.font = `700 20px ${FONT}`
    g.fillStyle = '#e67700'
    g.fillText('눈밭 어디서나 뿅뿅!', 160, 76)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  const go = (e) => {
    e.stopPropagation()
    window.dispatchEvent(new CustomEvent('roof-approach', { detail: { id: 'snowplay' } }))
  }
  const S = SNOWPLAY
  const wood = '#d6a46b'
  return (
    <group position={[S.x, 0.05, S.z]} onClick={go} {...ptr}>
      {/* 진열 선반 (샘플 눈오리 · 눈사람) */}
      <group position={[-0.25, 0, -0.05]}>
        {[0.04, 0.42, 0.8].map((y) => (
          <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.8, 0.04, 0.32]} />
            <meshStandardMaterial color={wood} roughness={0.7} />
          </mesh>
        ))}
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * 0.39, 0.42, 0]}>
            <boxGeometry args={[0.03, 0.84, 0.32]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
        ))}
        {[-0.22, 0, 0.22].map((x, i) => (
          <SnowDuck key={x} e={{ x, z: 0, r: 0.3 * (i - 1), at: 0, sc: 1 }} />
        ))}
        <group position={[0, 0.38, 0]}>
          <SnowDuck e={{ x: -0.2, z: 0, r: 0, at: 0, sc: 1 }} />
          <group scale={0.65}>
            <MiniSnowman e={{ x: 0.25, z: 0, r: 0, at: 0, sc: 1 }} />
          </group>
        </group>
      </group>
      {/* 눈오리 집게가 꽂힌 바구니 */}
      <group position={[0.45, 0, 0.05]}>
        <mesh position={[0, 0.13, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.13, 0.26, 14, 1, true]} />
          <meshStandardMaterial color="#e8b86d" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.13, 0.13, 0.02, 14]} />
          <meshStandardMaterial color="#c99a52" />
        </mesh>
        {[[-0.05, 0.03, 0.3, '#ffd43b'], [0.06, -0.02, -0.25, '#74c0fc'], [0, 0.06, 0.05, '#ff8787']].map(([x, z, a, c], i) => (
          <group key={i} position={[x, 0.3, z]} rotation={[a, 0, a * 0.6]}>
            <mesh>
              <boxGeometry args={[0.03, 0.22, 0.02]} />
              <meshStandardMaterial color={c} />
            </mesh>
            <mesh position={[0, 0.12, 0.02]} scale={[1, 0.8, 1]}>
              <sphereGeometry args={[0.04, 8, 6]} />
              <meshStandardMaterial color={c} />
            </mesh>
          </group>
        ))}
      </group>
      <mesh position={[0, 1.08, 0]}>
        <planeGeometry args={[0.8, 0.24]} />
        <meshStandardMaterial map={sign} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

/* ───────── 🤸 방방이 (트램펄린): 낮은 원형 · 올라가면 매트가 출렁 ───────── */
export const trampLive = { dip: 0 } // Player 가 착지할 때 출렁임 세기
export function Trampoline() {
  const mat = useRef()
  const T = TRAMP
  useFrame((_, dt) => {
    trampLive.dip = THREE.MathUtils.damp(trampLive.dip, 0, 6, dt)
    if (mat.current) {
      mat.current.position.y = T.h - 0.02 - trampLive.dip * 0.12
      mat.current.scale.y = 1 - trampLive.dip * 0.5
    }
  })
  const pads = ['#ffc9de', '#c3fae8', '#fff3bf', '#d0ebff', '#e5dbff', '#ffd8a8']
  return (
    <group position={[T.x, 0.04, T.z]}>
      {/* 짧은 다리 */}
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * (T.r - 0.05), T.h / 2, Math.sin(a) * (T.r - 0.05)]}>
            <cylinderGeometry args={[0.025, 0.025, T.h, 6]} />
            <meshStandardMaterial color="#adb5bd" metalness={0.6} roughness={0.3} />
          </mesh>
        )
      })}
      {/* 알록달록 패드 테두리 */}
      {pads.map((c, i) => {
        const a0 = (i / pads.length) * Math.PI * 2
        return (
          <mesh key={c} position={[0, T.h, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[T.r - 0.16, T.r + 0.02, 20, 1, a0, (Math.PI * 2) / pads.length]} />
            <meshStandardMaterial color={c} roughness={0.6} side={THREE.DoubleSide} />
          </mesh>
        )
      })}
      <mesh position={[0, T.h - 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[T.r + 0.02, 0.035, 8, 40]} />
        <meshStandardMaterial color="#ffffff" roughness={0.5} />
      </mesh>
      {/* 출렁이는 매트 */}
      <mesh ref={mat} position={[0, T.h - 0.02, 0]}>
        <cylinderGeometry args={[T.r - 0.16, T.r - 0.16, 0.02, 36]} />
        <meshStandardMaterial color="#343a40" roughness={0.8} />
      </mesh>
      <mesh position={[0, T.h - 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.18, 0.24, 24]} />
        <meshBasicMaterial color="#ffd43b" />
      </mesh>
    </group>
  )
}

/* ───────── ❄️ 눈놀이 버튼 바 (옥상 눈밭 어디서나) ───────── */
export function SnowPlayBar() {
  const tool = useStore((s) => s.snowTool)
  const shareErr = useStore((s) => s.snowShareErr)
  const [busy, setBusy] = useState(false)
  const [size, setSize] = useState(0)
  useEffect(() => {
    if (tool !== 'roll') return
    const iv = setInterval(() => setSize(snowLive.ball ? snowLive.ball.r : 0), 150)
    return () => clearInterval(iv)
  }, [tool])
  // 옥상을 떠나거나 활동을 시작하면 모드 해제
  useEffect(() => () => (useStore.getState().snowTool && setSnowTool(null)), [])
  const once = (fn) => async () => {
    if (busy) return
    setBusy(true)
    await fn()
    setTimeout(() => setBusy(false), 450)
  }
  return (
    <div className="snowplay-wrap">
      <div className="snowplay-bar">
        <span className="sp-t">❄️ 눈놀이</span>
        <button onClick={once(makeDuck)}>🐥 눈오리 찍기</button>
        <button className="stamp" onClick={once(makeBrick)} title="누를 때마다 눈벽돌 하나 · 같은 자리는 위로 쌓기">
          🧱 눈벽돌
        </button>
        <button className="stamp" onClick={() => makePaw()} title="강아지 · 고양이 젤리 발바닥 도장">
          🐾 발자국
        </button>
        <button className={tool === 'roll' ? 'on' : ''} onClick={() => setSnowTool(tool === 'roll' ? null : 'roll')}>
          ⛄ 눈사람
        </button>
        <button className={tool === 'draw' ? 'on' : ''} onClick={() => setSnowTool(tool === 'draw' ? null : 'draw')}>
          ✍️ 글씨
        </button>
        <button className="gallery" onClick={() => useStore.getState().set({ modal: 'snowGallery', snowGalleryFocus: null })}>
          👀 눈사람 구경하기
        </button>
        <button className="clear" onClick={once(clearSnow)} title="내가 만든 눈글씨 · 눈오리 · 미완성 눈덩이만 정리돼요 (완성된 눈사람은 그대로)">
          🧹 눈밭 정리
        </button>
        {shareErr && (
          <span className="sp-lock" title={`Firebase 규칙(roof_snowplay)이 게시되지 않아 다른 사람에게 공유되지 않아요\n${shareErr}`}>
            🔒 나만 보여요
          </span>
        )}
      </div>
      {tool === 'roll' && (
        <div className="sp-hint">
          <span>
            ⛄ WASD로 굴려서 키우기 · 크기 <b>{size >= 0.5 ? `${(size * 2).toFixed(1)}m` : `${Math.round(size * 200)}cm`}</b>{size >= 1 ? ' ☃️ 동료에게 굴리면 종잇장!' : ''}
          </span>
          <button onClick={() => dropBall()}>⬇️ 내려놓기</button>
          <em>큰 몸통을 내려놓고, 작은 머리를 굴려서 갖다 대면 합체!</em>
        </div>
      )}
      {tool === 'draw' && (
        <div className="sp-hint">
          <span>✍️ 눈밭을 마우스로 꾹 누른 채 드래그해서 써 보세요 (카메라 고정)</span>
          <button onClick={() => setSnowTool(null)}>✅ 다 썼어요</button>
        </div>
      )}
    </div>
  )
}
