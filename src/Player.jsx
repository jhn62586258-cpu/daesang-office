import { speedMul } from './candy/candy'
import { CANDY_SPOTS, candyZone, PUDDING } from './candy/layout'
import { FxWrap, seedOf, zeroGY, zapActive, dancing } from './rooftop/Chaos'
import { reportJump } from './rooftop/Fun56'
import { MorphWrap, morphScale, makeStepper } from './Morph'
import { ATT, todayTmi, birthdayState } from './people'
import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import Character from './Character'
import { live, useStore } from './store'
import { isFree, findPath, nearestFreePoint } from './nav'
import { TRAMP } from './rooftop/layout'
import { trampLive, boing } from './rooftop/SnowPlay'
import { ROOF, ROOF_SPOTS, SWING, HAMMOCK, PYEONG, FOOTBATH, IGLOO, FIRE, CAMP_SEATS, STARMAT, ONSEN, onsenSeats, roofZone } from './rooftop/layout'
import { Wings } from './rooftop/Flight'
import { ICE_SEAT } from './rooftop/Winter'
import { Balloons } from './rooftop/RooftopScene'
import Bonkable from './BonkFx'
import { KartModel } from './rooftop/Kart'
import { throwSnow } from './rooftop/Snowball'
import { zoneAt, PANTRY, W, D, seats, chairOf, ROULETTE } from './layout'
import { TREE, COFFEE, MODELS, STROLLER, NIRO, STORY, NOTION } from './furniture'
import { Stroller } from './Extras'

const SPEED = 3.6
const RIDE_SPEED = 2.7 // 유모차는 살짝 천천히
const JUMP_V = 5.6 // 점프 초속 (약 0.9m 높이)
const GRAVITY = 17

// 하린이 전용 유모차: 닉네임에 '하린'이 들어가면 탈 수 있음
export const canRide = (name) => typeof name === 'string' && name.includes('하린')
const GLIDE = 2.0
const FLY_SPEED = 2.8 // 🎈 풍선 비행
const FLY_V = 1.9
const FLY_BOUNDS = { x1: -4, x2: 32.5, z1: -4, z2: 13.5, y: 9 }
// 🪽 v33 자유 비행: 걷기의 3.5배 · 부스터 2배
const FREE_FLY = { speed: SPEED * 3.5, boost: 2, v: 4.2, minY: 0.35, maxY: 14, bounds: { x1: -6, x2: 34.5, z1: -6, z2: 15.5 } }
const BOOST_KEYS = ['KeyE', 'ControlLeft', 'ControlRight']
let lastSpace = 0 // Space 두 번 감지 (렌더가 바뀌어도 유지)
const OFFICE_FLAGS = { inPantry: false, nearBoard: false, nearRoulette: false, nearTree: false, nearCoffee: false, nearDday: false, nearStroller: false, nearNiro: false, nearStory: false, nearNotion: false, nearModels: false, nearSeat: null }
const keys = new Set()
const KEYMAP = {
  ArrowUp: 'u', KeyW: 'u',
  ArrowDown: 'd', KeyS: 'd',
  ArrowLeft: 'l', KeyA: 'l',
  ArrowRight: 'r', KeyD: 'r',
}

const typing = () => {
  const el = document.activeElement
  return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
}

// 🚗 외근 행선지 표시: '🚗 과천시청 (~15:30)'
export const outingText = (o) => (o && o.dest ? `🚗 ${o.dest}${o.until ? ` (~${o.until})` : ''}` : '')

export function HeadOverlay({ name, title, bubble, emote, mine, mood, status, outing, sitting, reaction, lift = 1 }) {
  // v10: 앉아 있으면 책상 이름표와 겹치지 않게 머리 위 이름표·배지는 숨기고 말풍선만
  const vac = useStore((s) => s.vacations[name])
  const tmi = useStore((s) => todayTmi(s.profiles[name]))
  const bd = useStore((s) => (s.profiles[name] ? birthdayState(s.profiles[name].birthday) : null))
  return (
    <Html position={[0, lift === 1 ? 2.05 : 2.05 * lift + (lift < 1 ? 0.15 : 0), 0]} center zIndexRange={[50, 0]} style={{ pointerEvents: 'none' }}>
      <div className="head-wrap">
        {/* v11 · 퀵 이모지 리액션: 3초간 둥실 떠오름 */}
        {reaction && (
          <div className="react-float" key={reaction.key}>
            <span>{reaction.e}</span>
          </div>
        )}
        {bubble && (
          <div className="bubble" key={bubble.key}>
            {bubble.text}
          </div>
        )}
        {emote && emote.kind === 'fresh' && (
          <div className="emote fresh" key={emote.key}>
            <span className="e1">😌</span>
            <span className="e2">✨</span>
            <span className="e3">💚</span>
            <div className="fresh-label">개운함 ✨</div>
          </div>
        )}
        {emote && emote.kind !== 'fresh' && (
          <div className="emote" key={emote.key}>
            <span className="e1">{emote.kind === 'coffee' ? '☕' : '🍪'}</span>
            <span className="e2">💖</span>
            <span className="e3">{emote.kind === 'coffee' ? '✨' : '😋'}</span>
          </div>
        )}
        {outing && outing.dest && <div className="outing-bubble">{outingText(outing)}</div>}
        {vac && !sitting && <div className="vac-badge">{ATT[vac.type] ? `${ATT[vac.type].e} ${ATT[vac.type].l}` : '🏖️ 휴가중'}</div>}
        {bd === 'today' && !sitting && (
          <div className="bd-badge">
            <span className="bd-pop">🎉</span>🎂 오늘 생일이에요!<span className="bd-pop r">🎊</span>
          </div>
        )}
        {tmi && !bubble && <div className="tmi-bubble">💬 {tmi}</div>}
        <div className={'head-tag' + (mine ? ' mine' : '') + (sitting ? ' hidden' : '')}>
          {mood && <span className="mood">{mood}</span>}
          {name} <b>{title}</b>
          {status && <span className="status-chip">{status}</span>}
        </div>
      </div>
    </Html>
  )
}

// 의자 뒤쪽의 비어 있는 '일어설 자리' 찾기
export function standSpotFor(idx) {
  const c = chairOf(seats[idx])
  const back = [-c.dir[0], -c.dir[1]]
  const side = [c.dir[1], -c.dir[0]]
  const cands = [0.55, 0.75, 0.95, 0.4].map((k) => [c.x + back[0] * k, c.z + back[1] * k])
  for (const s of [0.5, -0.5, 0.8, -0.8]) cands.push([c.x + back[0] * 0.5 + side[0] * s, c.z + back[1] * 0.5 + side[1] * s])
  for (const [x, z] of cands) if (isFree(x, z)) return { x, z }
  return { x: c.x + back[0] * 0.6, z: c.z + back[1] * 0.6 }
}

export function Player() {
  const me = useStore((s) => s.me)
  const bubble = useStore((s) => s.bubble)
  const emote = useStore((s) => s.emote)
  const holding = useStore((s) => s.holding)
  const holdUntil = useStore((s) => s.holdUntil)
  const flying = useStore((s) => s.flying)
  const flyTilt = useRef(0)
  const accessory0 = useStore((s) => s.accessory)
  const sheep = useStore((s) => s.sheep && s.floor === 'rooftop') // 🐑 v47 온천 양머리
  const zapAt = useStore((s) => (s.zap && s.zap.until > Date.now() ? s.zap.at : 0)) // ⚡ v57 폭탄머리
  const danceU = useStore((s) => (s.dance ? s.dance.until : 0)) // 🕺 v57 막춤
  const squashU = useStore((s) => (s.squash ? s.squash.until : 0)) // 📄 v57 종잇장
  const angelU = useStore((s) => s.angelUntil || 0) // 👼 v58 눈 천사
  const sugarU = useStore((s) => (s.floor === 'candy' && s.sugar ? s.sugar.until : 0)) // 🍭 v60 하트 오라
  const accessory = zapAt ? 'afro' : sheep ? 'sheep' : accessory0
  const outfit = useStore((s) => s.outfit) // 👘 v54
  const morphK = useStore((s) => (s.morph && s.morph.until > Date.now() ? s.morph.k : null)) // 🧪 v56
  const stepper = useRef(null)
  const mood = useStore((s) => s.mood)
  const status = useStore((s) => s.status)
  const outing = useStore((s) => s.outing)
  const sittingIdx = useStore((s) => s.sitting)
  const reaction = useStore((s) => s.reaction)
  useEffect(() => {
    if (!reaction) return
    const t = setTimeout(() => {
      const cur = useStore.getState().reaction
      if (cur && cur.key === reaction.key) useStore.getState().set({ reaction: null })
    }, Math.max(0, reaction.until - Date.now()))
    return () => clearTimeout(t)
  }, [reaction && reaction.key])
  const group = useRef()
  const anim = useRef({ moving: false, sitting: false })
  const path = useRef(null)
  const idle = useRef(0)
  const pendingSit = useRef(null) // 걸어가는 중인 좌석
  const glide = useRef(null) // { x, z, rot, then }
  const seatInfo = useRef(null) // 앉아 있는 동안 { idx, stand }
  const afterStand = useRef(null) // 일어난 뒤 이어서 할 클릭 이동
  const strollerAnim = useRef({ moving: false })
  const riding = useStore((s) => s.riding)
  const roofAct = useStore((s) => s.roofAct)
  const pendingAct = useRef(null) // 🌿 옥상 오브젝트로 걸어가는 중

  useEffect(() => {
    const goTo = (x, z) => {
      const p = live.player
      const pts = findPath(p.x, p.z, x, z)
      if (pts && pts.length) {
        path.current = pts
        const last = pts[pts.length - 1]
        live.target = { x: last[0], z: last[1] }
        return true
      }
      return false
    }
    const standUp = (then) => {
      if (!seatInfo.current) return
      const { stand } = seatInfo.current
      seatInfo.current = null
      live.player.sitting = false
      useStore.getState().set({ sitting: null })
      glide.current = { x: stand.x, z: stand.z, then: 'stand' }
      afterStand.current = then || null
    }
    // 🪽 v33 자유 비행 켜기 / 끄기
    const setFly = (on) => {
      const p = live.player
      const st = useStore.getState()
      if (on) {
        if (p.flying || st.floor !== 'rooftop' || st.roofMode || st.zen || p.activity || seatInfo.current) return
        path.current = null
        glide.current = null
        pendingAct.current = null
        pendingSit.current = null
        live.target = null
        p.riding = false
        p.flying = true
        p.flyTo = null
        p.y = Math.max(p.y, 0.6)
        p.vy = 4.5 // 붕~ 떠오르기
        st.set({ flying: true, riding: false })
      } else {
        if (!p.flying) return
        p.flying = false
        p.flyTo = null
        p.boosting = false
        keys.delete('up')
        keys.delete('dn')
        keys.delete('boost')
        // 난간 밖 하늘이나 장애물 위에서 내리면 가장 가까운 옥상 빈자리로
        let x = THREE.MathUtils.clamp(p.x, ROOF.x1 + 0.35, ROOF.x2 - 0.35)
        let z = THREE.MathUtils.clamp(p.z, ROOF.z1 + 0.35, ROOF.z2 - 0.35)
        if (!isFree(x, z)) {
          const q = nearestFreePoint(x, z)
          if (q) (x = q.x), (z = q.z)
        }
        p.x = x
        p.z = z
        p.vy = 0
        st.set({ flying: false })
      }
    }
    const flyToggle = () => setFly(!live.player.flying)
    const down = (e) => {
      if (typing() || useStore.getState().modal || useStore.getState().zen || useStore.getState().roofMode) return // v19 건축가·카트 모드는 각자 키를 씀
      // 🪽 Space 두 번 빠르게 → 자유 비행 켜기/끄기 (옥상)
      if (e.code === 'Space' && !e.repeat) {
        const now = performance.now()
        if (now - lastSpace < 320 && useStore.getState().floor === 'rooftop' && !live.player.activity && !seatInfo.current) {
          lastSpace = 0
          e.preventDefault()
          setFly(!live.player.flying)
          if (live.player.flying) keys.add('up')
          return
        }
        lastSpace = now
      }
      if (live.player.flying) {
        if (e.code === 'Space') return void (e.preventDefault(), keys.add('up'))
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') return void keys.add('dn')
        if (BOOST_KEYS.includes(e.code)) return void (e.preventDefault(), keys.add('boost'))
      }
      const act = live.player.activity
      if (act && act.kind === 'balloon') {
        // 🎈 Space 상승 · Shift 하강
        if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          e.preventDefault()
          keys.add(e.code === 'Space' ? 'up' : 'dn')
          return
        }
      } else if (act && KEYMAP[e.code]) {
        e.preventDefault()
        endActivity()
        return
      }
      if (e.code === 'Space') {
        e.preventDefault() // 포커스된 버튼이 눌리거나 화면이 스크롤되지 않게
        if (!e.repeat) jump()
        return
      }
      const k = KEYMAP[e.code]
      if (k) {
        e.preventDefault()
        if (seatInfo.current) standUp()
        keys.add(k)
        path.current = null
        pendingSit.current = null
        live.target = null
      }
    }
    const up = (e) => {
      const k = KEYMAP[e.code]
      if (k) keys.delete(k)
      if (e.code === 'Space') keys.delete('up')
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.delete('dn')
      if (BOOST_KEYS.includes(e.code)) keys.delete('boost')
    }
    const blur = () => keys.clear()
    const click = (e) => {
      const { x, z } = e.detail
      if (useStore.getState().roofMode) return
      // ❄️ v27 눈싸움 ON: 옥상 눈밭 클릭 = 그쪽으로 눈덩이 던지기 (이동은 WASD)
      if (useStore.getState().snowMode && useStore.getState().floor === 'rooftop' && !live.player.activity && !seatInfo.current) return void throwSnow(x, z)
      if (live.player.flying) {
        live.player.flyTo = { x, z }
        return
      }
      const act = live.player.activity
      if (act && act.kind === 'balloon') return // 비행 중에는 [착지하기]로
      if (act) return endActivity({ x, z })
      pendingAct.current = null
      if (seatInfo.current) return standUp({ x, z })
      if (glide.current) {
        if (glide.current.then === 'stand') afterStand.current = { x, z }
        else glide.current = null // 앉으러 가던 중이면 취소하고 새 목적지로
        if (afterStand.current) return
      }
      pendingSit.current = null
      goTo(x, z)
    }
    const sit = (e) => {
      const idx = e.detail.idx
      if (seatInfo.current || glide.current) return
      const p = live.player
      const spot = standSpotFor(idx)
      pendingSit.current = { idx, spot }
      if (Math.hypot(p.x - spot.x, p.z - spot.z) < 0.15 || !goTo(spot.x, spot.z)) {
        path.current = null
        live.target = null
      }
    }
    const stand = () => (live.player.activity ? endActivity() : standUp())
    /* ───── 🌿 옥상 활동 ───── */
    const endActivity = (then) => {
      const p = live.player
      const a = p.activity
      if (!a) return
      if (a.kind === 'kart') {
        // 🏎️ 카트는 정류장으로 바로 돌아오기 (하늘 레일에서 걸어오지 않게)
        p.activity = null
        p.y = 0
        p.vy = 0
        p.x = ROOF_SPOTS.kart.stand.x
        p.z = ROOF_SPOTS.kart.stand.z
        useStore.getState().set({ roofAct: null, roofMode: null, kartHud: null })
        return
      }
      p.activity = null
      useStore.getState().set({ roofAct: null })
      if (a.kind === 'balloon') {
        // 착지: 걸을 수 있는 곳이면 그 자리, 아니면 가장 가까운 바닥으로
        p.y = 0
        p.vy = 0
        if (!isFree(p.x, p.z)) {
          const n = nearestFreePoint(p.x, p.z)
          if (n) glide.current = { x: n.x, z: n.z, then: 'stand' }
        }
      } else {
        p.y = 0
        const sp = ROOF_SPOTS[a.spot]
        glide.current = { x: sp.stand.x, z: sp.stand.z, then: 'stand' }
      }
      afterStand.current = then || null
    }
    const startActivity = (e) => {
      const { kind, spot } = e.detail
      const p = live.player
      if (p.activity || seatInfo.current) return
      path.current = null
      live.target = null
      pendingAct.current = null
      if (kind === 'balloon') {
        p.activity = { kind, spot, t0: performance.now() }
        p.vy = 0
        useStore.getState().set({ roofAct: kind })
        return
      }
      const sp = ROOF_SPOTS[spot]
      const to =
        kind === 'hammock'
          ? { x: HAMMOCK.x + 0.62, z: HAMMOCK.z, rot: Math.PI / 2 }
          : kind === 'pyeong'
            ? { x: PYEONG.x + 0.55, z: PYEONG.z, rot: Math.PI / 2 }
            : kind === 'footbath'
              ? { x: footbathSeatX(), z: FOOTBATH.z - FOOTBATH.d / 2 - 0.02, rot: 0 }
              : kind === 'onsen'
                ? onsenSeat(spot) // ♨️ v42 온천 안 빈자리
              : kind === 'swing'
                ? { x: SWING.x, z: SWING.z, rot: Math.PI }
                : kind === 'igloo'
                  ? { x: IGLOO.x, z: IGLOO.z + 0.2, rot: Math.PI } // ❄️ 이글루 안 쿠션 (문 쪽을 바라봄)
                  : kind === 'icefish'
                    ? { x: ICE_SEAT.x, z: ICE_SEAT.z, rot: Math.PI / 2 } // 🎣 얼음 구멍 앞 낚시 의자
                    : kind === 'camp'
                      ? campSeat() // 🔥 v32 빈 통나무 의자 (모닥불을 바라봄)
                      : kind === 'stargaze'
                        ? starSeat() // 🌠 v32 별 보기 빈백에 눕기
                    : kind === 'fire'
                      ? { x: FIRE.x, z: FIRE.z + 0.9, rot: Math.PI } // 🔥 벽난로 앞 러그
                      : kind === 'photo'
                        ? { x: sp.stand.x, z: sp.stand.z - 0.55, rot: 0 } // 📸 포토존 (카메라를 바라봄)
                        : { x: sp.x, z: sp.z, rot: 0 }
      glide.current = { x: to.x, z: to.z, rot: to.rot, then: 'act', act: { kind, spot, t0: 0 } }
    }
    // 오브젝트 클릭 → 가까우면 바로, 멀면 걸어가서 도착하면 실행
    const approach = (e) => {
      const id = e.detail.id
      const sp = ROOF_SPOTS[id]
      const p = live.player
      if (!sp) return
      if (p.flying) setFly(false) // 🪽 비행 중이면 내려와서 걸어가기
      // 일어나는 중이거나 다른 활동 중이면 끝난 뒤 이어서 가기
      if (p.activity) return endActivity({ approach: id })
      if (glide.current) {
        if (glide.current.then === 'stand') afterStand.current = { approach: id }
        return
      }
      if (seatInfo.current) return standUp({ approach: id })
      if (Math.hypot(p.x - sp.stand.x, p.z - sp.stand.z) < 0.6 || Math.hypot(p.x - sp.x, p.z - sp.z) < sp.r) {
        window.dispatchEvent(new CustomEvent('roof-arrive', { detail: { id } }))
        return
      }
      pendingSit.current = null
      if (goTo(sp.stand.x, sp.stand.z)) pendingAct.current = id
    }
    const land = () => {
      const p = live.player
      if (p.activity && p.activity.kind === 'balloon') p.activity.landing = true
    }
    const reset = () => {
      path.current = null
      glide.current = null
      seatInfo.current = null
      pendingSit.current = null
      pendingAct.current = null
      afterStand.current = null
      keys.clear()
      live.player.flying = false
      live.player.boosting = false
      useStore.getState().set({ ...OFFICE_FLAGS, nearRoof: null, flying: false })
    }
    // 🦘 점프: 바닥에 있을 때만 (의자에 앉아 있거나 옥상 활동 중에는 불가)
    //   v19: 🍼 유모차를 탄 채로도 점프! (유모차째 붕~ 살짝 더 높이)
    const jump = () => {
      const p = live.player
      // 🎪 v56 방방이 콤보: 내려오다 착지 직전(0.25초 이내)에 누르면 콤보!
      const T = onTramp(p)
      if (T) {
        const above = p.y - T.h
        if ((p.vy || 0) <= 0 && (above < 0.6 || above / Math.max(1, -(p.vy || 0)) < 0.25)) p.trampArm = true // 착지 0.25초 전부터 OK
        return
      }
      if (p.flying || p.y > 0.001 || p.sitting || p.activity || glide.current) return
      p.vy = p.riding ? JUMP_V * 1.12 : JUMP_V
      if (p.riding) playBoing()
      p.jumpCount = (p.jumpCount || 0) + 1
    }
    // 🍼 유모차 타기 / 내리기
    const ride = () => {
      const p = live.player
      if (p.riding || seatInfo.current || glide.current) return
      path.current = null
      live.target = null
      glide.current = { x: STROLLER.x, z: STROLLER.z, rot: STROLLER.rot, then: 'ride' }
    }
    const unride = () => {
      const p = live.player
      if (!p.riding) return
      p.riding = false
      useStore.getState().set({ riding: false })
    }
    window.addEventListener('roof-activity', startActivity)
    window.addEventListener('roof-approach', approach)
    window.addEventListener('fly-toggle', flyToggle)
    window.addEventListener('roof-land', land)
    window.addEventListener('floor-reset', reset)
    window.addEventListener('jump-request', jump)
    window.addEventListener('ride-request', ride)
    window.addEventListener('unride-request', unride)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    window.addEventListener('floor-click', click)
    window.addEventListener('sit-request', sit)
    window.addEventListener('stand-request', stand)
    return () => {
      window.removeEventListener('fly-toggle', flyToggle)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      window.removeEventListener('floor-click', click)
      window.removeEventListener('sit-request', sit)
      window.removeEventListener('stand-request', stand)
      window.removeEventListener('roof-activity', startActivity)
      window.removeEventListener('roof-approach', approach)
      window.removeEventListener('roof-land', land)
      window.removeEventListener('floor-reset', reset)
      window.removeEventListener('jump-request', jump)
      window.removeEventListener('ride-request', ride)
      window.removeEventListener('unride-request', unride)
    }
  }, [])

  // 말풍선 / 이모트 / 손에 든 물건 타이머
  useEffect(() => {
    if (!bubble) return
    const t = setTimeout(() => useStore.getState().clearBubble(), bubble.until - Date.now())
    return () => clearTimeout(t)
  }, [bubble])
  useEffect(() => {
    if (!emote) return
    const t = setTimeout(() => useStore.getState().clearEmote(), Math.max(1000, emote.until - Date.now()))
    return () => clearTimeout(t)
  }, [emote])
  useEffect(() => {
    if (!holding) return
    // 커피는 3분, 간식은 25초 뒤 자동으로 내려놓음 (커피는 [반납] 버튼으로도)
    const t = setTimeout(() => useStore.getState().clearHolding(), Math.max(1000, (holdUntil || Date.now() + 25000) - Date.now()))
    return () => clearTimeout(t)
  }, [holding, holdUntil])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const p = live.player
    let moving = false

    if (glide.current) {
      // 의자에 앉거나 일어날 때의 부드러운 이동 (충돌 무시)
      const g = glide.current
      const dx = g.x - p.x
      const dz = g.z - p.z
      const dist = Math.hypot(dx, dz)
      const step = GLIDE * dt
      if (g.rot !== undefined) p.rot = dampAngle(p.rot, g.rot, 10, dt)
      if (dist <= step) {
        p.x = g.x
        p.z = g.z
        glide.current = null
        if (g.then === 'sit') {
          p.sitting = true
          seatInfo.current = { idx: g.idx, stand: g.stand }
          useStore.getState().set({ sitting: g.idx })
        } else if (g.then === 'act') {
          p.activity = { ...g.act, t0: performance.now() }
          useStore.getState().set({ roofAct: g.act.kind })
        } else if (g.then === 'ride') {
          p.riding = true
          useStore.getState().set({ riding: true })
        } else if (g.then === 'stand' && afterStand.current) {
          const t = afterStand.current
          afterStand.current = null
          if (t.approach) window.dispatchEvent(new CustomEvent('roof-approach', { detail: { id: t.approach } }))
          else window.dispatchEvent(new CustomEvent('floor-click', { detail: t }))
        }
      } else {
        p.x += (dx / dist) * step
        p.z += (dz / dist) * step
      }
    } else if (p.flying) {
      // 🪽 자유 비행: WASD 이동 · Space 상승 · Shift 하강 · E/Ctrl 부스터
      let vx = 0
      let vz = 0
      if (!typing() && !useStore.getState().modal) {
        if (keys.has('u')) vz -= 1
        if (keys.has('d')) vz += 1
        if (keys.has('l')) vx -= 1
        if (keys.has('r')) vx += 1
      }
      const boost = keys.has('boost')
      const sp = FREE_FLY.speed * (boost ? FREE_FLY.boost : 1)
      if (vx || vz) p.flyTo = null
      else if (p.flyTo) {
        const dx = p.flyTo.x - p.x
        const dz = p.flyTo.z - p.z
        const d = Math.hypot(dx, dz)
        if (d < 0.15) p.flyTo = null
        else (vx = dx / d), (vz = dz / d)
      }
      if (vx || vz) {
        const len = Math.hypot(vx, vz)
        const B = FREE_FLY.bounds
        let step = sp * dt
        if (p.flyTo) step = Math.min(step, Math.hypot(p.flyTo.x - p.x, p.flyTo.z - p.z))
        p.x = THREE.MathUtils.clamp(p.x + (vx / len) * step, B.x1, B.x2)
        p.z = THREE.MathUtils.clamp(p.z + (vz / len) * step, B.z1, B.z2)
        p.rot = dampAngle(p.rot, Math.atan2(vx, vz), 12, dt)
        moving = true
      }
      let target = 0
      if (keys.has('up')) target = FREE_FLY.v * (boost ? FREE_FLY.boost : 1)
      else if (keys.has('dn')) target = -FREE_FLY.v * (boost ? FREE_FLY.boost : 1)
      p.vy = THREE.MathUtils.damp(p.vy || 0, target, 5, dt)
      p.y = THREE.MathUtils.clamp(p.y + p.vy * dt + (target === 0 ? Math.sin(performance.now() / 380) * 0.003 : 0), FREE_FLY.minY, FREE_FLY.maxY)
      p.boosting = boost && moving
      flyTilt.current = THREE.MathUtils.damp(flyTilt.current, moving ? (boost ? 0.95 : 0.6) : 0.08, 6, dt)
    } else if (p.activity) {
      roofActivityFrame(p, dt)
      moving = p.activity && p.activity.kind === 'balloon' && p.activity.moving
    } else if (seatInfo.current) {
      const c = chairOf(seats[seatInfo.current.idx])
      p.rot = dampAngle(p.rot, c.rot, 10, dt)
    } else {
      let vx = 0
      let vz = 0
      if (!typing() && !useStore.getState().modal) {
        if (keys.has('u')) vz -= 1
        if (keys.has('d')) vz += 1
        if (keys.has('l')) vx -= 1
        if (keys.has('r')) vx += 1
      }
      if (vx || vz) {
        const len = Math.hypot(vx, vz)
        const sp = (p.riding ? RIDE_SPEED : SPEED) * speedMul() // 🍭 v60 슈가 러시
        vx = (vx / len) * sp * dt
        vz = (vz / len) * sp * dt
        if (isFree(p.x + vx, p.z)) p.x += vx
        if (isFree(p.x, p.z + vz)) p.z += vz
        p.rot = dampAngle(p.rot, Math.atan2(vx, vz), 14, dt)
        moving = true
      } else if (path.current && path.current.length) {
        const [tx, tz] = path.current[0]
        const dx = tx - p.x
        const dz = tz - p.z
        const dist = Math.hypot(dx, dz)
        const step = (p.riding ? RIDE_SPEED : SPEED) * speedMul() * dt
        if (dist <= step) {
          p.x = tx
          p.z = tz
          path.current.shift()
          if (!path.current.length) {
            path.current = null
            live.target = null
          }
        } else {
          p.x += (dx / dist) * step
          p.z += (dz / dist) * step
        }
        if (dist > 0.01) p.rot = dampAngle(p.rot, Math.atan2(dx, dz), 12, dt)
        moving = true
      } else if (pendingAct.current) {
        const id = pendingAct.current
        pendingAct.current = null
        window.dispatchEvent(new CustomEvent('roof-arrive', { detail: { id } }))
      } else if (pendingSit.current) {
        // 의자 뒤에 도착 → 의자로 미끄러지듯 앉기
        const { idx, spot } = pendingSit.current
        pendingSit.current = null
        const c = chairOf(seats[idx])
        glide.current = { x: c.x + c.dir[0] * 0.05, z: c.z + c.dir[1] * 0.05, rot: c.rot, then: 'sit', idx, stand: spot }
      }
    }

    // 🦘 점프 물리 (옥상 활동 중에는 높이를 활동이 직접 정함)
    // 🤸 v47 방방이: 올라서면 자동으로 통통 · 점프 버튼이면 더 높이
    const TP = onTramp(p) // 🎪 방방이 · 🍮 v60 푸딩 점프대
    if (TP) {
      p.vy = (p.vy || 0) - GRAVITY * 0.8 * dt
      p.y += p.vy * dt
      p.trampPeak = Math.max(p.trampPeak || 0, p.y)
      if (p.trampSky) {
        // ☁️ 구름 점프 중엔 방방이 한가운데로 돌아오게
        p.x = THREE.MathUtils.damp(p.x, TP.x, 1.5, dt)
        p.z = THREE.MathUtils.damp(p.z, TP.z, 1.5, dt)
        live.target = null
      }
      if (p.y <= TP.h) {
        const peak = (p.trampPeak || TP.h) - TP.h
        p.trampPeak = TP.h
        const st2 = useStore.getState()
        const was = p.trampJumpCombo || 0
        const king = TP.kind === 'tramp' && peak > 0.5 && reportJump(peak, was)
        let combo = p.trampCombo || 0
        let miss = false
        if (p.trampSky) {
          combo = 0
          p.trampSky = false
        } else if (p.trampArm) combo += 1
        else if (combo > 0) (miss = true), (combo = 0)
        p.trampArm = false
        p.trampCombo = combo
        p.trampJumpCombo = combo
        p.y = TP.h
        const sky = combo >= 5
        p.vy = sky ? 21 : combo > 0 ? 5.6 + combo * 1.5 : 4.4
        if (sky) p.trampSky = true
        trampLive.dip = 1
        boing(sky ? 1.7 : combo > 0 ? 1.1 + combo * 0.12 : 0.9 + Math.random() * 0.2)
        p.jumpCount = (p.jumpCount || 0) + 1
        const msg = king && peak > 1 ? `🏆 오늘의 점프왕 갱신! ${peak.toFixed(1)}m` : sky ? '☁️ 5 COMBO! 구름 위까지 슈웅~' : miss ? '착지 직전에 Space를 눌러 보세요' : combo === 0 ? '' : combo === 4 ? '한 번만 더! 다음엔 구름까지 ☁️' : ''
        if (combo > 0 || miss || msg) {
          st2.set({ trampHud: { combo, miss, msg, sky, at: Date.now() } })
          clearTimeout(trampHudT)
          trampHudT = setTimeout(() => useStore.getState().set({ trampHud: null }), 2400)
        }
      }
    } else if (!p.activity && !p.flying && (p.y > 0 || p.vy > 0)) {
      p.vy -= GRAVITY * dt
      p.y = Math.max(0, p.y + p.vy * dt)
      if (p.y === 0) p.vy = 0
    }
    // 👣 v56 투명인간: 걸을 때 발자국
    {
      const ms = useStore.getState().morph
      if (ms && ms.k === 'ghost' && !p.activity && p.y < 0.05) (stepper.current ||= makeStepper())(p.x, p.z, p.rot, useStore.getState().floor)
    }
    const ak = p.activity ? p.activity.kind : null
    const lying = ak === 'hammock' || ak === 'pyeong' || ak === 'stargaze'
    anim.current.air = p.y > 0.02 && !ak

    p.moving = moving || !!glide.current
    anim.current.moving = p.moving && !p.sitting && !ak
    anim.current.sitting = p.sitting || p.riding || ak === 'beanbag' || ak === 'swing' || ak === 'footbath' || ak === 'onsen' || ak === 'kart' || ak === 'igloo' || ak === 'icefish' || ak === 'fire' || ak === 'camp'
    anim.current.cheer = ak === 'photo' || (ak === 'icefish' && !!p.cheer) || dancing(useStore.getState().dance?.until)
    idle.current = p.moving || p.sitting || p.riding || ak ? 0 : idle.current + dt
    if (idle.current > 1.4 && !live.overview) p.rot = dampAngle(p.rot, 0, 3, dt)
    if (group.current) {
      group.current.position.set(p.x, p.y + zeroGY(seedOf(me.name)), p.z) // 🌌 v57 무중력
      // 해먹: 눕기 · 그네: 앞뒤로 기울기
      group.current.rotation.set(p.flying ? flyTilt.current : p.riding && p.y > 0.02 ? -0.18 * Math.sign(p.vy || 1) : lying ? -Math.PI / 2 : ak === 'swing' ? p.activity.tilt || 0 : ak === 'footbath' || ak === 'onsen' ? p.activity.tilt || 0 : 0, p.rot, 0, 'YXZ')
    }
    // 🕹️ v23 아케이드 포즈: 🎵 리듬 게임 중엔 게임기를 보고 박자에 맞춰 들썩 · 🎣 낚시 중엔 연못 쪽을 바라봄
    const ap = live.arcade
    if (ap && group.current && !ak && !p.sitting) {
      if (performance.now() > ap.until) live.arcade = null
      else {
        idle.current = 0
        p.rot = dampAngle(p.rot, ap.rot, 8, dt)
        if (ap.kind === 'dance') {
          const beats = Math.max(0, ((performance.now() - ap.t0) / 60000) * ap.bpm)
          const ph = beats % 1
          const pw = ap.power || 0
          group.current.position.y = p.y + Math.exp(-ph * 7) * (0.05 + pw * 0.09)
          group.current.rotation.z = Math.sin(beats * Math.PI) * (0.05 + pw * 0.12)
        } else if (ap.kind === 'fish') {
          group.current.rotation.x = ap.lean || 0
        }
      }
    }
    strollerAnim.current.moving = p.moving

    // 주변 상호작용 판정
    const st = useStore.getState()
    if (st.floor === 'candy') {
      // ☁️ v60 3층 솜사탕나라
      st.setIf('zone', candyZone(p.x, p.z))
      let best = null
      let bd = Infinity
      if (!p.activity)
        for (const [id, sp] of Object.entries(CANDY_SPOTS)) {
          const d = Math.min(Math.hypot(p.x - sp.x, p.z - sp.z), Math.hypot(p.x - sp.stand.x, p.z - sp.stand.z) + 0.3)
          if (d < sp.r && d < bd) (bd = d), (best = id)
        }
      st.setIf('nearCandy', best)
      return
    }
    if (st.floor === 'rooftop') {
      // 🌿 옥상: 가장 가까운 오브젝트
      st.setIf('zone', roofZone(p.x, p.z))
      let best = null
      let bd = Infinity
      if (!p.activity && !glide.current && !(p.flying && p.y > 1.3)) // 🪽 높이 날고 있을 땐 버튼 숨김
        for (const [id, sp] of Object.entries(ROOF_SPOTS)) {
          const d = Math.min(Math.hypot(p.x - sp.x, p.z - sp.z), Math.hypot(p.x - sp.stand.x, p.z - sp.stand.z) + 0.3)
          if (d < sp.r && d < bd) (bd = d), (best = id)
        }
      st.setIf('nearRoof', best)
      return
    }
    st.setIf('zone', zoneAt(p.x, p.z))
    st.setIf('inPantry', p.x > PANTRY.x1 && p.z > PANTRY.z1)
    st.setIf('nearBoard', p.x > 6.9 && p.x < 10.1 && p.z > 2.6 && p.z < 4.7)
    st.setIf('nearRoulette', Math.hypot(p.x - ROULETTE.x, p.z - ROULETTE.z) < 1.6)
    st.setIf('nearTree', false) // v54: 🎄 트리 철거
    st.setIf('nearCoffee', Math.hypot(p.x - COFFEE.x, p.z - COFFEE.z) < 1.35)
    st.setIf('nearDday', p.x > 20.2 && p.x < 23.4 && p.z < 2.7)
    st.setIf('nearStroller', !p.riding && Math.hypot(p.x - STROLLER.x, p.z - STROLLER.z) < 1.5)
    st.setIf('nearNiro', Math.hypot(p.x - NIRO.x, p.z - NIRO.z) < 1.6)
    st.setIf('nearStory', p.x > 24.5 && p.z < 3.2 && Math.abs(p.x - STORY.x) < 2.2)
    st.setIf('nearNotion', Math.hypot(p.x - (NOTION.x + 0.75), p.z - NOTION.z) < 1.4)
    st.setIf('nearModels', Math.abs(p.x - MODELS.x) < 1.6 && Math.abs(p.z - MODELS.z) < 2.6)
    let near = null
    if (!p.sitting && !glide.current) {
      let best = 1.3
      seats.forEach((s, i) => {
        const c = chairOf(s)
        const d = Math.hypot(p.x - c.x, p.z - c.z)
        if (d < best) {
          best = d
          near = i
        }
      })
    }
    st.setIf('nearSeat', near)
  })

  if (!me) return null
  return (
    <group ref={group}>
      <FxWrap seed={seedOf(me.name)} danceUntil={danceU} squashUntil={squashU} zapAt={zapAt} lieUntil={angelU} auraUntil={sugarU}>
      <MorphWrap kind={morphK}>
      <Bonkable name={me.name}>
      {riding ? (
        <>
          <Stroller anim={strollerAnim} />
          <group position={[0, 0.36, -0.06]} scale={0.72}>
            <Character anim={anim} shirt={me.shirt} hair={me.hair} pants={me.pants} holding={roofAct === 'camp' ? 'marshmallow' : holding} accessory={accessory} name={me.name} outfit={outfit} />
          </group>
        </>
      ) : (
        <Character anim={anim} shirt={me.shirt} hair={me.hair} pants={me.pants} holding={roofAct === 'camp' ? 'marshmallow' : holding} accessory={accessory} name={me.name} outfit={outfit} />
      )}
      </Bonkable>
      </MorphWrap>
      </FxWrap>
      {roofAct === 'balloon' && <Balloons />}
      {flying && <Wings boost={() => live.player.boosting} />}
      <HeadOverlay name={me.name} title={me.title} bubble={bubble} emote={emote} mood={mood.e} status={`${status.e} ${status.l}`} outing={status.e === '🚗' ? outing : null} sitting={sittingIdx !== null || (!!roofAct && roofAct !== 'balloon')} reaction={reaction && reaction.until > Date.now() ? reaction : null} mine lift={morphScale(morphK)} />
    </group>
  )
}

// 🔥 v32 캠프파이어: 다른 사람이 안 앉은 통나무 의자
function campSeat() {
  const others = Object.values(useStore.getState().remotes || {}).filter((r) => r && r.act === 'camp' && r.floor === 'rooftop')
  const me = live.player
  const free = CAMP_SEATS.filter((s) => others.every((r) => Math.hypot(r.x - s.x, r.z - s.z) > 0.35))
  const list = free.length ? free : CAMP_SEATS
  return list.reduce((a, b) => (Math.hypot(me.x - a.x, me.z - a.z) <= Math.hypot(me.x - b.x, me.z - b.z) ? a : b))
}
// 🌠 v32 별 보기 빈백 (두 자리)
function starSeat() {
  const others = Object.values(useStore.getState().remotes || {}).filter((r) => r && r.act === 'stargaze' && r.floor === 'rooftop')
  const slots = [STARMAT.z - 0.33, STARMAT.z + 0.37].map((z) => ({ x: STARMAT.x + 0.25, z, rot: Math.PI / 2 }))
  return slots.find((s) => others.every((r) => Math.abs(r.z - s.z) > 0.3)) || slots[0]
}
// ♨️ 족욕탕: 여러 명이 나란히 앉도록 내 자리 x를 정함 (이미 앉은 사람과 겹치지 않게)
// ♨️ v42 온천: 고른 탕에서 다른 사람이 안 앉은 자리
let trampHudT = null
const TRAMP_PAD = { ...TRAMP, kind: 'tramp' }
const PUD_PAD = { x: PUDDING.x, z: PUDDING.z, r: PUDDING.r * 0.82 + 0.12, h: PUDDING.h + 0.08, kind: 'pudding' }
function onTramp(p) {
  if (p.activity || p.flying || p.sitting || p.riding) return null
  const fl = useStore.getState().floor
  const T = fl === 'rooftop' ? TRAMP_PAD : fl === 'candy' ? PUD_PAD : null
  return T && Math.hypot(p.x - T.x, p.z - T.z) < T.r - 0.12 ? T : null
}
function onsenSeat(spot) {
  const me = live.player
  const pool = ONSEN.find((o) => o.id === spot) || ONSEN.reduce((a, b) => (Math.hypot(me.x - a.x, me.z - a.z) <= Math.hypot(me.x - b.x, me.z - b.z) ? a : b))
  const others = Object.values(useStore.getState().remotes || {}).filter((r) => r && r.act === 'onsen' && r.floor === 'rooftop')
  const seats = onsenSeats(pool)
  const free = seats.filter((s) => others.every((r) => Math.hypot(r.x - s.x, r.z - s.z) > 0.35))
  const list = free.length ? free : seats
  return list.reduce((a, b) => (Math.abs(me.x - a.x) <= Math.abs(me.x - b.x) ? a : b))
}
function footbathSeatX() {
  const others = useStore.getState().remotes || {}
  const taken = Object.values(others).filter((r) => r && r.act === 'footbath' && r.floor === 'rooftop').map((r) => r.x)
  const slots = [-0.75, 0, 0.75].map((d) => FOOTBATH.x + d)
  return slots.find((x) => taken.every((t) => Math.abs(t - x) > 0.4)) ?? FOOTBATH.x
}

// 🍼 유모차 점프 효과음 (뾰잉~)
let boingCtx = null
function playBoing() {
  try {
    boingCtx ||= new (window.AudioContext || window.webkitAudioContext)()
    const c = boingCtx
    const t = c.currentTime + 0.01
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(220, t)
    o.frequency.exponentialRampToValueAtTime(880, t + 0.18)
    o.frequency.exponentialRampToValueAtTime(440, t + 0.35)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.15, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4)
    o.connect(g).connect(c.destination)
    o.start(t)
    o.stop(t + 0.42)
  } catch {}
}

// 🌿 옥상 활동 한 프레임
function roofActivityFrame(p, dt) {
  const a = p.activity
  const t = (performance.now() - (a.t0 || 0)) / 1000
  if (a.kind === 'hammock') {
    // 해먹에 누워 살랑살랑
    p.y = HAMMOCK.y + 0.1 + Math.sin(t * 1.3) * 0.025
    p.rot = Math.PI / 2
    p.x = HAMMOCK.x + 0.62 + Math.sin(t * 1.3) * 0.02
  } else if (a.kind === 'pyeong') {
    // 평상에 누워 새근새근 (숨 쉬듯 아주 살짝)
    p.y = PYEONG.top + 0.12 + Math.sin(t * 1.1) * 0.006
    p.rot = Math.PI / 2
  } else if (a.kind === 'footbath') {
    // ♨️ 족욕탕 가장자리에 앉아 발 담그기: 몸을 천천히 좌우로 흔들며 노곤노곤
    p.y = 0.02
    p.rot = 0
    a.tilt = -0.08 + Math.sin(t * 0.9) * 0.035
  } else if (a.kind === 'onsen') {
    // ♨️ 탕 안에 앉아 어깨까지 담그기 (물결 따라 살짝 일렁)
    p.y = -0.24 + Math.sin(t * 1.1) * 0.012
    p.rot = 0
    a.tilt = -0.1 + Math.sin(t * 0.7) * 0.03
  } else if (a.kind === 'camp') {
    // 🔥 통나무 의자에 앉아 마시멜로 꼬치를 불 쪽으로
    p.y = 0.0
  } else if (a.kind === 'stargaze') {
    // 🌠 빈백에 비스듬히 누워 밤하늘 바라보기
    p.y = 0.3 + Math.sin(t * 0.9) * 0.004
    p.rot = Math.PI / 2
  } else if (a.kind === 'igloo' || a.kind === 'fire') {
    // ❄️ 이글루 쿠션 · 🔥 벽난로 앞에 앉아 쉬기
    p.y = -0.12
    p.rot = Math.PI
  } else if (a.kind === 'icefish') {
    // 🎣 얼음 위 낚시 의자
    p.y = 0.12
    p.rot = Math.PI / 2
  } else if (a.kind === 'photo') {
    p.y = 0
    p.rot = 0
  } else if (a.kind === 'beanbag') {
    p.y = -0.12
  } else if (a.kind === 'swing') {
    // 진자 운동: 처음엔 작게 시작해서 부드럽게 커짐
    const amp = 0.52 * Math.min(1, t / 3)
    const th = amp * Math.sin(t * 2.05)
    p.rot = Math.PI
    p.x = SWING.x
    p.z = SWING.z - Math.sin(th) * SWING.len
    p.y = SWING.top - Math.cos(th) * SWING.len - 0.45
    a.tilt = th
  } else if (a.kind === 'balloon') {
    let vx = 0
    let vz = 0
    if (!typing() && !useStore.getState().modal) {
      if (keys.has('u')) vz -= 1
      if (keys.has('d')) vz += 1
      if (keys.has('l')) vx -= 1
      if (keys.has('r')) vx += 1
    }
    a.moving = false
    if (vx || vz) {
      const len = Math.hypot(vx, vz)
      p.x = THREE.MathUtils.clamp(p.x + (vx / len) * FLY_SPEED * dt, FLY_BOUNDS.x1, FLY_BOUNDS.x2)
      p.z = THREE.MathUtils.clamp(p.z + (vz / len) * FLY_SPEED * dt, FLY_BOUNDS.z1, FLY_BOUNDS.z2)
      p.rot = dampAngle(p.rot, Math.atan2(vx, vz), 8, dt)
      a.moving = true
    }
    // 위아래: Space 상승 · Shift 하강 · 아무것도 안 누르면 둥실둥실 떠 있기
    let target = 0
    if (a.landing) target = -FLY_V * 1.3
    else if (keys.has('up')) target = FLY_V
    else if (keys.has('dn')) target = -FLY_V
    p.vy = THREE.MathUtils.damp(p.vy || 0, target, 4, dt)
    const floorY = 0
    p.y = Math.min(FLY_BOUNDS.y, p.y + p.vy * dt + (target === 0 ? Math.sin(t * 2) * 0.002 : 0))
    if (p.y <= floorY) {
      p.y = floorY
      p.vy = 0
      // 난간 밖 하늘에서는 바닥 아래로 내려가지 않고 옥상 높이에 멈춤
      if (a.landing) window.dispatchEvent(new CustomEvent('stand-request'))
    }
  }
}

function dampAngle(a, b, lambda, dt) {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * (1 - Math.exp(-lambda * dt))
}

const STATUS_LABEL = { '💻': '업무중', '☕': '탕비실', '🚗': '외근/현장', '🏗️': '외근/현장', '🏃': '칼퇴대기' }

// 다른 동료 아바타
export function RemotePlayer({ r }) {
  const group = useRef()
  const anim = useRef({ moving: false, sitting: false })
  const strollerAnim = useRef({ moving: false })
  const pos = useRef({ x: r.x, z: r.z, rot: r.rot })
  const rStep = useRef(null) // 👣 v56
  const jumpSim = useRef({ y: 0, vy: 0, seen: r.jp }) // 점프는 신호를 받으면 내 화면에서 같은 궤적으로 재생 (부드럽게)
  const [bubble, setBubble] = useState(null)
  const [reaction, setReaction] = useState(null)
  const rxTimer = useRef(null)
  useEffect(() => {
    // 상대 presence에서 리액션이 사라져도(null) 타이머를 취소하지 않도록 ref로 관리
    if (!r.reaction || !r.reaction.key) return
    setReaction(r.reaction)
    clearTimeout(rxTimer.current)
    rxTimer.current = setTimeout(() => setReaction(null), 3000)
  }, [r.reaction && r.reaction.key])
  useEffect(() => () => clearTimeout(rxTimer.current), [])
  const [, force] = useState(0)
  useEffect(() => {
    if (!r.bubble) return
    setBubble(r.bubble)
    const t = setTimeout(() => setBubble(null), 5000)
    return () => clearTimeout(t)
  }, [r.bubble?.key])
  const emote = r.emote && r.emote.until > Date.now() ? r.emote : null
  useEffect(() => {
    if (!emote) return
    const t = setTimeout(() => force((n) => n + 1), emote.until - Date.now() + 50)
    return () => clearTimeout(t)
  }, [emote?.key])
  const actT0 = useRef(0)
  useEffect(() => {
    actT0.current = performance.now()
  }, [r.act])
  useFrame((_, dt) => {
    const p = pos.current
    p.x = THREE.MathUtils.damp(p.x, r.x, 10, dt)
    p.z = THREE.MathUtils.damp(p.z, r.z, 10, dt)
    p.rot = dampAngle(p.rot, r.rot, 10, dt)
    // 🌿 옥상 활동 (그네는 내 화면에서 직접 진자 운동을 계산해 부드럽게)
    let tilt = 0
    let actY = null
    if (r.act === 'swing') {
      const t = (performance.now() - actT0.current) / 1000
      const th = 0.52 * Math.min(1, t / 3) * Math.sin(t * 2.05)
      p.x = SWING.x
      p.z = SWING.z - Math.sin(th) * SWING.len
      p.rot = Math.PI
      actY = SWING.top - Math.cos(th) * SWING.len - 0.45
      tilt = th
    } else if (r.act === 'hammock' || r.act === 'pyeong' || r.act === 'stargaze') {
      tilt = -Math.PI / 2
      p.rot = Math.PI / 2
      actY = r.y
    } else if (r.act === 'onsen') {
      tilt = -0.1 + Math.sin(performance.now() / 1000 * 0.7) * 0.03
      p.rot = 0
      actY = -0.24
    } else if (r.act === 'footbath') {
      tilt = -0.08 + Math.sin(performance.now() / 1000 * 0.9) * 0.035
      p.rot = 0
      actY = 0.02
    } else if (r.act) actY = r.act === 'beanbag' ? -0.12 : r.y
    if (r.flying && !r.act) {
      // 🪽 자유 비행 중인 동료
      actY = r.y
      tilt = r.moving ? 0.6 : 0.08
    }
    // 🦘 점프
    const j = jumpSim.current
    if (r.jp !== j.seen) {
      j.seen = r.jp
      if (j.y <= 0.001) j.vy = JUMP_V
    }
    if (j.y > 0 || j.vy > 0) {
      j.vy -= GRAVITY * Math.min(dt, 0.05)
      j.y = Math.max(0, j.y + j.vy * Math.min(dt, 0.05))
      if (j.y === 0) j.vy = 0
    } else if (r.y > 0.05) j.y = THREE.MathUtils.damp(j.y, r.y, 14, dt) // 신호를 놓친 경우 높이값으로 보정
    if (actY !== null) {
      j.vy = 0
      j.y = r.act === 'swing' ? actY : THREE.MathUtils.damp(j.y, actY, 8, dt)
    }
    anim.current.moving = r.moving && !r.sitting && !r.riding && !r.act
    anim.current.sitting = r.sitting || r.riding || r.act === 'beanbag' || r.act === 'swing' || r.act === 'footbath' || r.act === 'onsen' || r.act === 'kart' || r.act === 'igloo' || r.act === 'icefish' || r.act === 'fire' || r.act === 'camp'
    anim.current.cheer = r.act === 'photo' || dancing(r.dance)
    anim.current.air = j.y > 0.02 && !r.act
    strollerAnim.current.moving = r.moving
    // 👣 v56 투명인간 동료의 발자국
    if (r.morph === 'ghost' && r.moving && !r.act) (rStep.current ||= makeStepper())(p.x, p.z, p.rot, r.floor)
    if (group.current) {
      group.current.position.set(p.x, j.y + zeroGY(seedOf(r.name)), p.z) // 🌌 v57 무중력
      group.current.rotation.set(r.riding && j.y > 0.02 ? -0.18 * Math.sign(j.vy || 1) : tilt, p.rot, 0, 'YXZ')
    }
  })
  const statusText = r.status ? `${r.status} ${STATUS_LABEL[r.status] || ''}`.trim() : null
  return (
    <group ref={group}>
      <FxWrap seed={seedOf(r.name)} danceUntil={r.dance} squashUntil={r.squashUntil} zapAt={zapActive(r.zapAt) ? r.zapAt : 0} auraUntil={r.floor === 'candy' ? r.sugar : 0}>
      <MorphWrap kind={r.morph}>
      <Bonkable name={r.name}>
      {r.riding ? (
        <>
          <Stroller anim={strollerAnim} />
          <group position={[0, 0.36, -0.06]} scale={0.72}>
            <Character anim={anim} shirt={r.shirt} hair={r.hair} pants={r.pants} holding={r.act === 'camp' ? 'marshmallow' : r.holding} accessory={zapActive(r.zapAt) ? 'afro' : r.accessory} name={r.name} outfit={r.outfit} />
          </group>
        </>
      ) : (
        <Character anim={anim} shirt={r.shirt} hair={r.hair} pants={r.pants} holding={r.act === 'camp' ? 'marshmallow' : r.holding} accessory={zapActive(r.zapAt) ? 'afro' : r.accessory} name={r.name} outfit={r.outfit} />
      )}
      </Bonkable>
      </MorphWrap>
      </FxWrap>
      {r.act === 'balloon' && <Balloons />}
      {r.flying && !r.act && <Wings />}
      {r.act === 'kart' && (
        <group position={[0, -0.18, 0]}>
          <KartModel kind={r.sled || 'santa'} color={r.shirt || '#4dabf7'} />
        </group>
      )}
      <HeadOverlay name={r.name} title={r.title} bubble={bubble} emote={emote} mood={r.mood} status={statusText} outing={r.outing} sitting={(!!r.sitting && !r.riding) || (!!r.act && r.act !== 'balloon')} reaction={reaction} lift={morphScale(r.morph)} />
    </group>
  )
}

export function ClickMarker() {
  const ref = useRef()
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    const t = live.target
    m.visible = !!t
    if (t) {
      m.position.set(t.x, 0.02, t.z)
      const s = 1 + Math.sin(clock.elapsedTime * 6) * 0.12
      m.scale.set(s, s, s)
    }
  })
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.18, 0.26, 32]} />
      <meshBasicMaterial color="#f2a516" transparent opacity={0.9} depthWrite={false} />
    </mesh>
  )
}

export function CameraRig() {
  const { camera, gl } = useThree()
  const look = useRef(new THREE.Vector3(live.player.x, 0.8, live.player.z))
  useEffect(() => {
    const wheel = (e) => {
      live.zoom = THREE.MathUtils.clamp(live.zoom + e.deltaY * 0.0012, 0.45, 1.8)
    }
    gl.domElement.addEventListener('wheel', wheel, { passive: true })
    return () => gl.domElement.removeEventListener('wheel', wheel)
  }, [gl])
  useFrame((_, dt) => {
    const p = live.player
    if (live.camLock) return // ✍️ v48 눈밭에 글씨 쓰는 동안 카메라 고정
    if (useStore.getState().zen || useStore.getState().roofMode) return // 🌙 멍때리기 · 🏗️ 건축가 · 🏎️ 카트 모드는 옥상 장면이 카메라를 맡음
    let tx, ty, tz, lx, lz
    const fy = (p.activity && p.activity.kind === 'balloon') || p.flying ? p.y : 0 // 🎈 풍선 · 🪽 비행 높이 따라가기
    const ck = p.flying ? 6 : 4
    if (live.overview) {
      const aspect = camera.aspect || 1.6
      const vfov = THREE.MathUtils.degToRad(camera.fov)
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect)
      const dist = Math.max((W / 2 + 1.2) / Math.tan(hfov / 2), (D / 2 + 2.5) / Math.tan(vfov / 2) / 0.62) * 1.04
      tx = W / 2
      ty = dist * 0.88
      tz = D / 2 + dist * 0.47
      lx = W / 2
      lz = D / 2 + 1.6
    } else if (p.trampSky && p.y > 2.5) {
      // ☁️ v56 5 COMBO 구름 점프: 옥상 전체가 한눈에 내려다보이게
      tx = p.x * 0.5 + 14 * 0.5
      ty = p.y + 5
      tz = p.z + 12
      lx = (p.x + 14) / 2
      lz = 3.5
    } else {
      const z = live.zoom
      tx = p.x
      ty = 8.2 * z + 1.2 + fy * 0.9
      tz = p.z + 6.6 * z + 0.6
      lx = p.x
      lz = p.z - 0.4
    }
    camera.position.x = THREE.MathUtils.damp(camera.position.x, tx, ck, dt)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, ty, ck, dt)
    camera.position.z = THREE.MathUtils.damp(camera.position.z, tz, ck, dt)
    look.current.x = THREE.MathUtils.damp(look.current.x, lx, 5, dt)
    look.current.y = THREE.MathUtils.damp(look.current.y, p.trampSky && p.y > 2.5 ? Math.max(0.5, p.y * 0.45) : 0.8 + fy, 5, dt)
    look.current.z = THREE.MathUtils.damp(look.current.z, lz, 5, dt)
    camera.lookAt(look.current)
  })
  return null
}
