import CandyScene from './candy/CandyScene'
import { CandyUI } from './candy/CandyUI'
import { Footprints, MorphButton } from './Morph'
import { useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import Office from './Office'
import { Player, RemotePlayer, ClickMarker, CameraRig } from './Player'
import { EntryModal, ActionPanel, Modals, HUD, LunchAlerts, ConfirmDialog, CoffeeToasts, JumpButton, AnnouncementToast } from './UI'
import { initWeather } from './weather'
import { Chat } from './ChatPanel'
import { initNet } from './net'
import { initData } from './notes'
import { PeopleSidebar, CleanupWatcher, CleanupBanner, DmToast } from './PeopleUI'
import { ReactionKeys } from './ChatPanel'
import { GuideModalHost } from './Guide'
import { initChat } from './chat'
import { Ambience } from './Ambience'
import { useStore } from './store'
import { START } from './layout'
import RooftopScene from './rooftop/RooftopScene'
import { RooftopUI } from './rooftop/RoofUI'
import { FlyButton } from './rooftop/Flight'
import { PantryOverlay } from './PantryGame'
import { DoorPortal, OpenWorldOverlay } from './OpenWorld'

function Remotes() {
  const remotes = useStore((s) => s.remotes)
  const floor = useStore((s) => s.floor)
  // v12: 같은 층에 있는 동료만 3D로 보임
  return Object.values(remotes)
    .filter((r) => r.name && (r.floor || 'office') === floor)
    .map((r) => <RemotePlayer key={r.id} r={r} />)
}

let started = false
export default function App() {
  const joined = useStore((s) => s.joined)
  const floor = useStore((s) => s.floor)
  const pantry = useStore((s) => s.pantry) // 🍬 게임 중엔 오피스 3D 렌더링을 멈춤
  const outside = useStore((s) => s.outside) // 🏘️ 동편마을 외출 중에도 멈춤
  const kpiGame = useStore((s) => s.kpiGame) // 🏸⚾ 엑셀 스포츠 중에도 멈춤
  useEffect(() => {
    if (started) return
    started = true
    initNet() // 캐릭터 위치·상태 (presence)
    initData() // 게시판·쪽지·보관함·간식 투표·룰렛 식당
    initChat() // 전체 채팅 + 그룹 채팅
    initWeather() // 🌤️ 과천시 실시간 날씨
  }, [])
  return (
    <>
      <Canvas
        shadows
        frameloop={pantry || outside || kpiGame ? 'never' : 'always'}
        dpr={[1, 2]}
        camera={{ fov: 45, position: [START.x, 14, START.z + 12], near: 0.1, far: 200 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
        onCreated={({ scene }) => {
          scene.background = new THREE.Color('#e9e2d6')
          scene.fog = new THREE.Fog('#e9e2d6', 38, 75)
        }}
      >
        <Ambience />
        {floor === 'rooftop' ? <RooftopScene /> : floor === 'candy' ? <CandyScene /> : <Office />}
        <ClickMarker />
        {joined && <Player />}
        <Remotes />
        <Footprints />
        <CameraRig />
      </Canvas>
      <HUD />
      <Chat />
      <LunchAlerts />
      <CoffeeToasts />
      <AnnouncementToast />
      <PeopleSidebar />
      <CleanupWatcher />
      <CleanupBanner />
      <DmToast />
      <ReactionKeys />
      <GuideModalHost />
      <ActionPanel />
      <RooftopUI />
      <CandyUI />
      <JumpButton />
      {joined && <MorphButton />}
      <FlyButton />
      <Modals />
      <EntryModal />
      <ConfirmDialog />
      <PantryOverlay />
      {/* 🏘️ v36 주출입구 → 동편마을 오픈월드 */}
      <DoorPortal />
      <OpenWorldOverlay />
    </>
  )
}
