'use client'

import Simulation from './Simulation'
import House from './House'
import Furniture from './Furniture'
import MansionFurniture from './MansionFurniture'
import Doors from './Doors'
import Lights from './Lights'
import Items from './Items'
import GhostView from './GhostView'
import NightmareGhostView from './NightmareGhostView'
import NightmareEnvironment from './NightmareEnvironment'
import FlashlightView from './FlashlightView'
import GunView from './GunView'
import { FogController, FogSprites, Dust, LightShafts, MoonPools } from './Atmosphere'
import { useGame } from '@/lib/game/store'
import { getModeConfig } from '@/lib/game/modes'

export default function SceneRoot() {
  const mode = useGame((s) => s.mode)
  const nm = mode === 'nightmare'
  const cfg = getModeConfig(mode)
  return (
    <>
      <color attach="background" args={[cfg.bgColor]} />
      <fogExp2 attach="fog" args={[nm ? '#1c0305' : '#0b1a20', nm ? cfg.titleFogDensity : 0.03]} />
      <hemisphereLight args={[cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity]} />
      <Simulation />
      <FogController />
      <Lights />
      <House />
      <Furniture />
      <MansionFurniture />
      <Doors />
      <Items />
      {nm ? <NightmareGhostView /> : <GhostView />}
      {nm && <NightmareEnvironment />}
      <FlashlightView />
      <GunView />
      <FogSprites />
      <LightShafts />
      <MoonPools />
      <Dust />
    </>
  )
}
