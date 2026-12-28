'use client'

import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { runtime } from '@/lib/game/runtime'
import { getTexture } from '@/lib/game/textures'
import { useGame } from '@/lib/game/store'

let glowTex = null
function clampedGlow() {
  if (!glowTex) {
    glowTex = getTexture('glow').clone()
    glowTex.wrapS = glowTex.wrapT = THREE.ClampToEdgeWrapping
    glowTex.needsUpdate = true
  }
  return glowTex
}
let shaftTex = null
function shaftTexture() {
  if (!shaftTex) {
    shaftTex = getTexture('shaft').clone()
    shaftTex.wrapS = shaftTex.wrapT = THREE.ClampToEdgeWrapping
    shaftTex.needsUpdate = true
  }
  return shaftTex
}

export function FogController() {
  const scene = useThree((s) => s.scene)
  useFrame(() => {
    if (!scene.fog) return
    const f = runtime.fog
    scene.fog.density = f.density
    scene.fog.color.setRGB(f.color[0], f.color[1], f.color[2])
    if (scene.background && scene.background.isColor) {
      scene.background.setRGB(f.color[0] * 0.32, f.color[1] * 0.32, f.color[2] * 0.36)
    }
  })
  return null
}

const SPRITES = [
  { p: [0, 1.15, -5.6], s: 7.0, o: 0.3, amp: 0.5, sp: 0.07 },
  { p: [0.1, 1.0, 1.8], s: 7.6, o: 0.3, amp: 0.6, sp: 0.055 },
  { p: [-0.1, 1.3, 8.2], s: 6.0, o: 0.24, amp: 0.4, sp: 0.06 },
  { p: [5.6, 1.1, 4.2], s: 8.0, o: 0.26, amp: 0.7, sp: 0.05 },
  { p: [6.6, 1.0, -0.2], s: 6.0, o: 0.2, amp: 0.5, sp: 0.065 },
  { p: [-6.0, 1.2, 3.6], s: 7.4, o: 0.24, amp: 0.6, sp: 0.05 },
  { p: [-3.4, 0.2, -5.4], s: 6.0, o: 0.28, amp: 0.4, sp: 0.07 },
  { p: [-3.5, -1.5, -11.6], s: 8.0, o: 0.34, amp: 0.7, sp: 0.045 },
  { p: [-6.4, -1.6, -13.6], s: 7.0, o: 0.3, amp: 0.5, sp: 0.05 },
  { p: [0.4, -1.5, -12.6], s: 7.0, o: 0.28, amp: 0.6, sp: 0.055 },
  // foyer, gallery, dining, kitchen, library
  { p: [0.4, 1.9, -13.6], s: 9.5, o: 0.34, amp: 0.7, sp: 0.045 },
  { p: [-0.2, 4.3, -11.8], s: 7.0, o: 0.22, amp: 0.5, sp: 0.055 },
  { p: [0, 1.1, -26.4], s: 6.4, o: 0.3, amp: 0.5, sp: 0.06 },
  { p: [-7.0, 1.2, -22.2], s: 8.4, o: 0.28, amp: 0.6, sp: 0.05 },
  { p: [6.4, 1.3, -22.2], s: 7.6, o: 0.26, amp: 0.6, sp: 0.055 },
  { p: [0.2, 1.3, -36.4], s: 9.0, o: 0.34, amp: 0.6, sp: 0.045 },
  { p: [0, 4.1, -16.7], s: 7.2, o: 0.26, amp: 0.5, sp: 0.05 },
  { p: [-7.0, 4.2, -22.0], s: 8.0, o: 0.24, amp: 0.6, sp: 0.05 },
  { p: [4.7, 4.0, -21.4], s: 6.0, o: 0.24, amp: 0.4, sp: 0.06 },
  { p: [6.5, 4.2, -28.4], s: 8.0, o: 0.24, amp: 0.6, sp: 0.05 },
  { p: [6.5, -1.6, -12.3], s: 7.0, o: 0.3, amp: 0.5, sp: 0.05 },
]

export function FogSprites() {
  const mode = useGame((s) => s.mode)
  const nm = mode === 'nightmare'
  const refs = useRef([])
  const matRefs = useRef([])
  const tex = useMemo(() => clampedGlow(), [])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const fogK = Math.max(0.45, Math.min(1.9, runtime.fog.density / 0.04 + runtime.director.fear * 0.5))
    SPRITES.forEach((sp, i) => {
      const s = refs.current[i]
      if (s) {
        s.position.x = sp.p[0] + Math.sin(t * sp.sp + i * 1.7) * sp.amp
        s.position.z = sp.p[2] + Math.cos(t * sp.sp * 0.8 + i * 2.3) * sp.amp * 0.8
      }
      const m = matRefs.current[i]
      if (m) m.opacity = sp.o * fogK * (0.82 + 0.18 * Math.sin(t * sp.sp * 3 + i))
    })
  })
  return (
    <group>
      {SPRITES.map((sp, i) => (
        <sprite
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          position={sp.p}
          scale={[sp.s, sp.s * 0.75, 1]}
        >
          <spriteMaterial
            ref={(m) => {
              matRefs.current[i] = m
            }}
            map={tex}
            color={nm ? '#7a191c' : '#6a8e9b'}
            transparent
            opacity={sp.o}
            depthWrite={false}
          />
        </sprite>
      ))}
    </group>
  )
}

export function Dust() {
  const quality = useGame((s) => s.settings.quality)
  const reduced = useGame((s) => s.settings.reducedMotion)
  const mode = useGame((s) => s.mode)
  const nm = mode === 'nightmare'
  const count = quality === 'low' ? 150 : quality === 'high' ? 420 : 280
  const { positions, base, phases, geo } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const base = new Float32Array(count * 3)
    const phases = new Float32Array(count)
    const vols = [
      { x: [-1.75, 1.75], y: [0.15, 2.85], z: [-8.3, 11.2], w: 0.35 },
      { x: [2.0, 9.0], y: [0.15, 2.85], z: [-0.8, 7.8], w: 0.14 },
      { x: [-9.0, -2.0], y: [0.15, 2.85], z: [-0.8, 7.3], w: 0.1 },
      { x: [-9.3, 2.8], y: [-2.85, -0.35], z: [-15.8, -8.7], w: 0.1 },
      { x: [-4.8, 4.8], y: [0.2, 5.6], z: [-18.3, -8.8], w: 0.12 },
      { x: [-1.4, 1.4], y: [0.2, 2.8], z: [-31.8, -18.8], w: 0.08 },
      { x: [-12.8, -1.8], y: [0.2, 2.8], z: [-25.8, -18.8], w: 0.06 },
      { x: [1.8, 11.4], y: [0.2, 2.8], z: [-25.8, -18.8], w: 0.06 },
      { x: [-5.4, 5.4], y: [0.2, 2.8], z: [-39.8, -32.2], w: 0.06 },
      { x: [-12.8, 11.4], y: [3.2, 5.8], z: [-31.8, -18.8], w: 0.1 },
      { x: [3.2, 9.3], y: [-2.85, -0.4], z: [-15.8, -8.7], w: 0.06 },
    ]
    const total = vols.reduce((a, v) => a + v.w, 0)
    for (let i = 0; i < count; i++) {
      let r = Math.random() * total
      let v = vols[0]
      for (const vol of vols) {
        r -= vol.w
        if (r <= 0) {
          v = vol
          break
        }
      }
      const x = v.x[0] + Math.random() * (v.x[1] - v.x[0])
      const y = v.y[0] + Math.random() * (v.y[1] - v.y[0])
      const z = v.z[0] + Math.random() * (v.z[1] - v.z[0])
      base[i * 3] = x
      base[i * 3 + 1] = y
      base[i * 3 + 2] = z
      positions[i * 3] = x
      positions[i * 3 + 1] = y
      positions[i * 3 + 2] = z
      phases[i] = Math.random() * Math.PI * 2
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return { positions, base, phases, geo }
  }, [count])
  const matRef = useRef()
  const accRef = useRef(0)

  useFrame((state, delta) => {
    // Throttle particle vertex updates (~20 Hz) to eliminate per-frame bufferSubData stutter.
    accRef.current += delta
    if (accRef.current < 0.05) return
    accRef.current = 0
    const t = state.clock.elapsedTime
    const amp = reduced ? 0.35 : 1
    const pos = geo.attributes.position
    for (let i = 0; i < count; i++) {
      const ph = phases[i]
      pos.array[i * 3] = base[i * 3] + Math.sin(t * 0.13 + ph) * 0.28 * amp
      pos.array[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.09 + ph * 1.7) * 0.2 * amp
      pos.array[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.11 + ph * 0.6) * 0.28 * amp
    }
    pos.needsUpdate = true
    if (matRef.current) matRef.current.opacity = 0.32 + runtime.director.fear * 0.2
  })

  return (
    <points geometry={geo} frustumCulled={false}>
      <pointsMaterial
        ref={matRef}
        map={clampedGlow()}
        color={nm ? '#ff5c57' : '#d5edf5'}
        size={0.038}
        sizeAttenuation
        transparent
        opacity={0.4}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

const SHAFTS = [
  { at: [5.4, 0, -1], yaw: 0, local: [0, 1.14, 1.5], tilt: -0.93, w: 2.1, l: 3.6, op: 0.24 },
  { at: [-9.2, 0, 3.4], yaw: Math.PI / 2, local: [0, 1.14, 2.0], tilt: -0.99, w: 1.8, l: 3.7, op: 0.2 },
  { at: [-5, 0, -14.8], yaw: Math.PI / 2, local: [0, 2.0, 2.6], tilt: -1.05, w: 2.4, l: 5.4, op: 0.3 },
  { at: [0, 0, -40], yaw: 0, local: [0, 2.0, 3.0], tilt: -1.05, w: 2.8, l: 5.6, op: 0.26 },
  { at: [-13, 0, -22.7], yaw: Math.PI / 2, local: [0, 1.15, 1.9], tilt: -0.95, w: 2.1, l: 3.6, op: 0.2 },
]

export function LightShafts() {
  const mode = useGame((s) => s.mode)
  const nm = mode === 'nightmare'
  const mats = useRef([])
  const tex = useMemo(() => shaftTexture(), [])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    mats.current.forEach((m, i) => {
      if (m) m.opacity = SHAFTS[i].op * (0.9 + 0.1 * Math.sin(t * 0.6 + i * 2.1)) * (1 + runtime.director.fear * 0.25)
    })
  })
  return (
    <group>
      {SHAFTS.map((s, i) => (
        <group key={i} position={s.at} rotation-y={s.yaw}>
          <mesh position={s.local} rotation-x={s.tilt}>
            <planeGeometry args={[s.w, s.l]} />
            <meshBasicMaterial
              ref={(m) => {
                mats.current[i] = m
              }}
              map={tex}
              color={nm ? '#b8252a' : '#a6e0f6'}
              transparent
              opacity={s.op}
              depthWrite={false}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              fog={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

const POOLS = [
  { p: [5.4, 0.026, 1.9], s: [2.9, 2.7], o: 0.13 },
  { p: [-7.0, 0.026, 3.5], s: [2.5, 2.5], o: 0.12 },
  { p: [-1.2, 0.026, -13.4], s: [3.6, 4.6], o: 0.16 },
  { p: [0.3, 0.026, -36.6], s: [3.4, 3.2], o: 0.14 },
  { p: [-9.4, 0.026, -22.3], s: [2.8, 3.2], o: 0.12 },
  { p: [-6.6, 3.026, -22.0], s: [2.6, 2.6], o: 0.1 },
  { p: [6.6, 3.026, -28.6], s: [2.6, 2.4], o: 0.1 },
]

// Elongated cold reflections that read as window light smeared across damp boards.
// Separate y slightly per entry so overlapping streaks (e.g. s0 and s2) never z-fight.
const STREAKS = [
  { p: [5.4, 0.032, 0.9], s: [2.3, 3.7], o: 0.14 },
  { p: [-7.8, 0.034, 3.4], s: [3.8, 2.2], o: 0.14 },
  { p: [7.7, 0.036, 3.4], s: [3.2, 1.9], o: 0.12 },
  { p: [-1.6, 0.038, -12.6], s: [2.2, 5.4], o: 0.14 },
  { p: [0, 0.04, -35.4], s: [2.6, 4.8], o: 0.13 },
  { p: [-9.8, 0.042, -22.4], s: [3.6, 2.0], o: 0.11 },
]

export function MoonPools() {
  const mode = useGame((s) => s.mode)
  const nm = mode === 'nightmare'
  const tex = useMemo(() => clampedGlow(), [])
  return (
    <group>
      {STREAKS.map((p, i) => (
        <mesh key={`s-${i}`} position={p.p} rotation-x={-Math.PI / 2}>
          <planeGeometry args={p.s} />
          <meshBasicMaterial
            map={tex}
            color={nm ? '#a61e22' : '#93d4ec'}
            transparent
            opacity={p.o}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
      {POOLS.map((p, i) => (
        <mesh key={i} position={p.p} rotation-x={-Math.PI / 2}>
          <planeGeometry args={p.s} />
          <meshBasicMaterial
            map={tex}
            color={nm ? '#8c1418' : '#8ccde6'}
            transparent
            opacity={p.o}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  )
}
