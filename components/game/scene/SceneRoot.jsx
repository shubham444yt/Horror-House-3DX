'use client'

import Simulation from './Simulation'
import House from './House'
import Furniture from './Furniture'
import MansionFurniture from './MansionFurniture'
import Doors from './Doors'
import Lights from './Lights'
import Items from './Items'
import GhostView from './GhostView'
import FlashlightView from './FlashlightView'
import GunView from './GunView'
import { FogController, FogSprites, Dust, LightShafts, MoonPools } from './Atmosphere'

export default function SceneRoot() {
  return (
    <>
      <color attach="background" args={['#04090c']} />
      <fogExp2 attach="fog" args={['#0b1a20', 0.03]} />
      <hemisphereLight args={['#2f4b59', '#050707', 0.22]} />
      <Simulation />
      <FogController />
      <Lights />
      <House />
      <Furniture />
      <MansionFurniture />
      <Doors />
      <Items />
      <GhostView />
      <FlashlightView />
      <GunView />
      <FogSprites />
      <LightShafts />
      <MoonPools />
      <Dust />
    </>
  )
}
