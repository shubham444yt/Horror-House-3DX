'use client'

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LIGHTS, WINDOW_LIGHTS, CEIL_H } from '@/lib/game/plan'
import { runtime } from '@/lib/game/runtime'
import { getTexture } from '@/lib/game/textures'
import { useGame } from '@/lib/game/store'
import { getMaterials } from './materials'

const LOW_SKIP_LIGHTS = new Set([
  'fire', 'bed', 'landing', 'galleryB', 'libraryLamp', 'bed1Candle', 'chamber', 'upperCorridor', 'dining', 'upperLanding',
])
const MEDIUM_SKIP_LIGHTS = new Set(['galleryB', 'bed1Candle', 'chamber', 'upperCorridor'])
const LOW_SPOTS = new Set(['winLiving', 'winFoyer'])
const HIGH_ONLY_SPOTS = new Set(['winKitchen', 'winBed1', 'winBed2'])

export default function Lights() {
  const quality = useGame((s) => s.settings.quality)
  const mode = useGame((s) => s.mode)
  const nm = mode === 'nightmare'
  const pointRefs = useRef({})
  const spotRefs = useRef({})
  const targets = useMemo(() => {
    const o = {}
    for (const w of WINDOW_LIGHTS) {
      const t = new THREE.Object3D()
      t.position.set(w.target[0], w.target[1], w.target[2])
      o[w.id] = t
    }
    return o
  }, [])
  const bulbMats = useRef({})
  const glowMats = useRef({})

  const lowQ = quality === 'low'
  const qf = (lowQ ? 0.72 : quality === 'high' ? 1.06 : 0.95) * (nm ? 0.48 : 1)
  const pMul = nm ? 0.72 : 1
  const warm = '#ffc27a'

  useFrame(() => {
    const t = runtime.time
    // Point lights & their bulbs
    for (const def of LIGHTS) {
      const L = runtime.lights[def.id]
      if (!L) continue
      let mul = L.alive * L.flickerMul
      if (def.id === 'fire') {
        mul = 0.72 + 0.2 * Math.sin(t * 8.7) * Math.sin(t * 5.3 + 1.2) + 0.08 * Math.sin(t * 17.3)
      } else if (def.id === 'basement') {
        mul *= 0.9 + 0.1 * Math.sin(t * 31)
      }
      const light = pointRefs.current[def.id]
      if (light) light.intensity = def.base * mul * pMul
      const bm = bulbMats.current[def.id]
      if (bm) bm.emissiveIntensity = 3.4 * mul
      const gm = glowMats.current[def.id]
      if (gm) gm.opacity = Math.min(1, 0.34 * mul)
    }
    // Window spotlights: gentle breathing + rare dips
    for (const def of WINDOW_LIGHTS) {
      const L = runtime.lights[def.id]
      const light = spotRefs.current[def.id]
      if (!light || !L) continue
      let mul = L.alive * L.flickerMul
      if (def.id === 'winHall') mul *= 0.94 + 0.06 * Math.sin(t * 0.9 + 1.1) + 0.025 * Math.sin(t * 11.3)
      else mul *= 0.92 + 0.08 * Math.sin(t * 0.7 + def.base)
      light.intensity = def.base * qf * mul
    }
  })

  return (
    <group>
      {LIGHTS.map((def) => {
        const lCol = nm ? (def.id === 'chamber' ? '#ff2424' : '#d91f1c') : def.color
        return (
        <group key={def.id}>
          {!(lowQ && LOW_SKIP_LIGHTS.has(def.id)) && !(quality === 'medium' && MEDIUM_SKIP_LIGHTS.has(def.id)) && (
            <pointLight
              ref={(el) => {
                pointRefs.current[def.id] = el
              }}
              position={def.pos}
              color={lCol}
              intensity={def.base * pMul}
              distance={def.distance}
              decay={def.decay}
            />
          )}
          <group>
            <BulbFactory
              def={def}
              colorOverride={nm ? lCol : null}
              onMat={(m) => {
                bulbMats.current[def.id] = m
              }}
            />
          </group>
          <sprite position={[def.pos[0], def.pos[1], def.pos[2]]} scale={[def.id === 'fire' ? 1.1 : 1.5, def.id === 'fire' ? 1.1 : 1.5, 1]}>
            <spriteMaterial
              ref={(m) => {
                if (m) glowMats.current[def.id] = m
              }}
              map={glowTexture()}
              color={lCol}
              transparent
              opacity={0.3}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              fog
            />
          </sprite>
        </group>
        )
      })}

      {WINDOW_LIGHTS.map((def) => {
        if (lowQ && !LOW_SPOTS.has(def.id)) return null
        if (quality !== 'high' && HIGH_ONLY_SPOTS.has(def.id)) return null
        return (
          <group key={def.id}>
            <primitive object={targets[def.id]} />
            <spotLight
              ref={(el) => {
                spotRefs.current[def.id] = el
              }}
              position={def.pos}
              target={targets[def.id]}
              color={nm ? '#a81b20' : def.color}
              intensity={def.base * qf}
              distance={def.distance}
              angle={def.angle}
              penumbra={def.penumbra}
              decay={def.decay}
              castShadow={def.id === 'winHall' && quality === 'high'}
              shadow-mapSize={[1024, 1024]}
              shadow-bias={-0.0005}
              shadow-normalBias={0.045}
              shadow-camera-near={0.5}
              shadow-camera-far={30}
            />
          </group>
        )
      })}
    </group>
  )
}

let _glowTex = null
function glowTexture() {
  if (!_glowTex) {
    _glowTex = getTexture('glow')
    _glowTex.wrapS = _glowTex.wrapT = THREE.ClampToEdgeWrapping
  }
  return _glowTex
}

// Bulb meshes with their own emissive material so brightness can follow the light.
function BulbFactory({ def, colorOverride = null, onMat }) {
  const M = getMaterials()
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: colorOverride ? '#280708' : '#2a1d12',
      emissive: colorOverride || (def.id === 'basement' || def.id === 'landing' ? '#ffe0b0' : def.color),
      emissiveIntensity: 3,
      roughness: 0.8,
      transparent: false,
    })
    onMat(m)
    return m
  }, [def, colorOverride, onMat])

  const [x, y, z] = def.pos
  const topY = def.hang ?? (y > CEIL_H + 0.4 ? 6.0 : CEIL_H)
  const cordLen = Math.max(0.1, topY - y - 0.06)

  if (def.bulb === 'chandelier') {
    const arms = []
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      const ax = Math.cos(a) * 0.46
      const az = Math.sin(a) * 0.46
      arms.push(
        <group key={i}>
          <mesh material={M.brass} position={[x + ax * 0.5, y + 0.06, z + az * 0.5]} rotation={[0, -a, 1.15]}>
            <cylinderGeometry args={[0.014, 0.014, 0.5, 6]} />
          </mesh>
          <mesh material={M.brass} position={[x + ax, y + 0.02, z + az]}>
            <cylinderGeometry args={[0.045, 0.03, 0.05, 8]} />
          </mesh>
          <mesh material={mat} position={[x + ax, y + 0.09, z + az]}>
            <cylinderGeometry args={[0.016, 0.022, 0.1, 6]} />
          </mesh>
        </group>,
      )
    }
    return (
      <group>
        <mesh material={M.metalDark} position={[x, y + cordLen / 2 + 0.28, z]}>
          <cylinderGeometry args={[0.012, 0.012, cordLen - 0.2, 6]} />
        </mesh>
        <mesh material={M.brass} position={[x, y + 0.2, z]}>
          <cylinderGeometry args={[0.05, 0.16, 0.26, 12]} />
        </mesh>
        <mesh material={M.brass} position={[x, y + 0.02, z]}>
          <torusGeometry args={[0.46, 0.022, 6, 24]} />
        </mesh>
        {arms}
        <mesh material={mat} position={[x, y + 0.06, z]}>
          <sphereGeometry args={[0.07, 12, 10]} />
        </mesh>
      </group>
    )
  }

  if (def.bulb === 'pendant') {
    return (
      <>
        <mesh material={M.metalDark} position={[x, y + cordLen / 2 + 0.09, z]}>
          <cylinderGeometry args={[0.011, 0.011, cordLen, 6]} />
        </mesh>
        <mesh material={M.metalDark} position={[x, y + 0.09, z]}>
          <cylinderGeometry args={[0.045, 0.18, 0.17, 16, 1, true]} />
        </mesh>
        <mesh material={mat} position={[x, y - 0.01, z]}>
          <sphereGeometry args={[0.055, 12, 10]} />
        </mesh>
      </>
    )
  }
  if (def.bulb === 'bulb') {
    return (
      <>
        <mesh material={M.metalDark} position={[x, y + cordLen / 2 + 0.08, z]}>
          <cylinderGeometry args={[0.01, 0.01, cordLen, 6]} />
        </mesh>
        <mesh material={M.metalDark} position={[x, y + 0.1, z]}>
          <cylinderGeometry args={[0.026, 0.03, 0.07, 8]} />
        </mesh>
        <mesh material={mat} position={[x, y, z]}>
          <sphereGeometry args={[0.05, 12, 10]} />
        </mesh>
      </>
    )
  }
  if (def.bulb === 'shade') {
    return (
      <mesh material={mat} position={[x, y - 0.02, z]}>
        <sphereGeometry args={[0.045, 10, 8]} />
      </mesh>
    )
  }
  // candle / embers glow node
  return (
    <mesh material={mat} position={[x, y, z]}>
      <sphereGeometry args={[0.022, 8, 6]} />
    </mesh>
  )
}
