'use client'

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { NOTES, KEY_ITEM, BATTERIES, GUN_PICKUP, AMMO_PICKUPS } from '@/lib/game/plan'
import { useGame } from '@/lib/game/store'
import { getTexture } from '@/lib/game/textures'
import { getMaterials } from './materials'
import PistolModel from './PistolModel'

let glowSprite = null
function spriteTex() {
  if (!glowSprite) {
    glowSprite = getTexture('glow').clone()
    glowSprite.wrapS = glowSprite.wrapT = THREE.ClampToEdgeWrapping
    glowSprite.needsUpdate = true
  }
  return glowSprite
}

const NOTE_VISUALS = {
  letter: { y: 0.527, rot: 0.42, kind: 'paper' },
  diary: { y: 0.641, rot: -0.3, kind: 'diary' },
  ledger: { y: -2.13, rot: 0.16, kind: 'book' },
}

const BATTERY_Y = { battery1: 0.797, battery2: -1.884 }

function Marker({ p, color, scale = 0.46, opacityRef }) {
  return (
    <sprite position={p} scale={[scale, scale, 1]}>
      <spriteMaterial
        ref={opacityRef}
        map={spriteTex()}
        color={color}
        transparent
        opacity={0.3}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </sprite>
  )
}

export default function Items() {
  const M = getMaterials()
  const clues = useGame((s) => s.progress.clues)
  const hasKey = useGame((s) => s.progress.hasKey)
  const taken = useGame((s) => s.progress.taken)
  const gunOwned = useGame((s) => s.progress.gunOwned)
  const mode = useGame((s) => s.mode)
  const keyRef = useRef(null)
  const gunRef = useRef(null)
  const markers = useRef([])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (keyRef.current) {
      keyRef.current.rotation.y = t * 0.7
      keyRef.current.position.y = KEY_ITEM.point.y - 0.03 + Math.sin(t * 1.6) * 0.012
    }
    if (gunRef.current) {
      gunRef.current.rotation.y = 2.3 + Math.sin(t * 0.6) * 0.12
      gunRef.current.position.y = GUN_PICKUP.point.y - 0.02 + Math.sin(t * 1.4) * 0.015
    }
    markers.current.forEach((m, i) => {
      if (m) m.opacity = 0.24 + 0.12 * Math.sin(t * 2.1 + i * 1.3)
    })
  })

  let mi = 0
  const nextMarker = () => {
    const idx = mi++
    return (el) => {
      markers.current[idx] = el
    }
  }

  return (
    <group>
      {NOTES.map((n) => {
        if (clues[n.id]) return null
        const v = NOTE_VISUALS[n.id] || { y: n.point.y, rot: 0, kind: 'paper' }
        return (
          <group key={n.id} position={[n.point.x, v.y, n.point.z]}>
            {v.kind === 'paper' && (
              <>
                <mesh material={M.paper} rotation={[-Math.PI / 2, 0, v.rot]}>
                  <planeGeometry args={[0.22, 0.3]} />
                </mesh>
                <mesh material={M.paper} rotation={[-Math.PI / 2, 0, v.rot + 0.5]} position={[0.14, 0.006, 0.06]}>
                  <planeGeometry args={[0.19, 0.26]} />
                </mesh>
              </>
            )}
            {v.kind === 'diary' && (
              <>
                <mesh material={M.drape} rotation={[0, v.rot, 0]}>
                  <boxGeometry args={[0.24, 0.03, 0.31]} />
                </mesh>
                <mesh material={M.paper} rotation={[-Math.PI / 2, 0, v.rot]} position={[0.012, 0.017, 0]}>
                  <planeGeometry args={[0.2, 0.27]} />
                </mesh>
                <mesh material={M.black} rotation={[0, 0, 0]} position={[0.09, 0.02, 0]}>
                  <boxGeometry args={[0.02, 0.008, 0.2]} />
                </mesh>
              </>
            )}
            {v.kind === 'book' && (
              <>
                <mesh material={M.drape} rotation={[0, v.rot, 0]}>
                  <boxGeometry args={[0.28, 0.045, 0.36]} />
                </mesh>
                <mesh material={M.paper} rotation={[-Math.PI / 2, 0, v.rot]} position={[0.012, 0.025, 0.002]}>
                  <planeGeometry args={[0.22, 0.31]} />
                </mesh>
                <mesh material={M.paper} rotation={[-Math.PI / 2, 0, v.rot + 0.35]} position={[0.04, 0.031, 0.02]}>
                  <planeGeometry args={[0.12, 0.2]} />
                </mesh>
              </>
            )}
            <Marker p={[0, 0.2, 0]} color="#bfe3f5" scale={0.5} opacityRef={nextMarker()} />
          </group>
        )
      })}

      {!hasKey && (
        <group ref={keyRef} position={[KEY_ITEM.point.x, KEY_ITEM.point.y - 0.03, KEY_ITEM.point.z]}>
          <mesh material={M.gold}>
            <torusGeometry args={[0.034, 0.009, 8, 18]} />
          </mesh>
          <mesh material={M.gold} position={[0.095, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.008, 0.008, 0.13, 8]} />
          </mesh>
          <mesh material={M.gold} position={[0.145, -0.022, 0]}>
            <boxGeometry args={[0.022, 0.042, 0.012]} />
          </mesh>
          <mesh material={M.gold} position={[0.115, -0.018, 0]}>
            <boxGeometry args={[0.018, 0.032, 0.012]} />
          </mesh>
          <Marker p={[-0.04, 0.08, 0]} color="#ffd489" scale={0.55} opacityRef={nextMarker()} />
        </group>
      )}

      {BATTERIES.map((b) => {
        if (taken[b.id]) return null
        return (
          <group key={b.id} position={[b.point.x, BATTERY_Y[b.id] ?? b.point.y, b.point.z]}>
            <mesh material={M.battery}>
              <cylinderGeometry args={[0.02, 0.02, 0.1, 12]} />
            </mesh>
            <mesh material={M.brass} position={[0, 0.056, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.016, 10]} />
            </mesh>
            <Marker p={[0, 0.1, 0]} color="#c8e8d8" scale={0.32} opacityRef={nextMarker()} />
          </group>
        )
      })}

      {/* World pickup: the spectral pistol on the library reading table */}
      {!gunOwned && !taken.gun && (
        <group ref={gunRef} position={[GUN_PICKUP.point.x, GUN_PICKUP.point.y - 0.02, GUN_PICKUP.point.z]}>
          <group rotation={[0, 0, Math.PI / 2]} scale={1.25}>
            <PistolModel castShadow={false} />
          </group>
          <Marker p={[0, 0.22, 0]} color="#9fe8ff" scale={0.72} opacityRef={nextMarker()} />
        </group>
      )}

      {/* Spectral round caches: kitchen, basement (+ extra Nightmare caches) */}
      {AMMO_PICKUPS.map((a) => {
        if (taken[a.id]) return null
        if (a.nightmareOnly && mode !== 'nightmare') return null
        return (
          <group key={a.id} position={[a.point.x, a.point.y - 0.06, a.point.z]}>
            <mesh material={M.darkWood}>
              <boxGeometry args={[0.2, 0.075, 0.13]} />
            </mesh>
            <mesh material={M.brass} position={[0, 0.042, 0]}>
              <boxGeometry args={[0.2, 0.012, 0.13]} />
            </mesh>
            {[-0.055, 0, 0.055].map((x) => (
              <mesh key={x} position={[x, 0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.016, 0.016, 0.075, 10]} />
                <meshStandardMaterial color="#0c2a33" emissive="#74e8ff" emissiveIntensity={2.2} roughness={0.3} metalness={0.4} />
              </mesh>
            ))}
            <Marker p={[0, 0.16, 0]} color="#8fe3ff" scale={0.46} opacityRef={nextMarker()} />
          </group>
        )
      })}
    </group>
  )
}
