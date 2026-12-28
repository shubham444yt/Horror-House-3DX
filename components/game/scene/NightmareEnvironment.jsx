'use client'

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { runtime } from '@/lib/game/runtime'
import { getNightmareTexture } from '@/lib/game/nightmareTextures'
import { BASE_Y, FLOOR_UP } from '@/lib/game/plan'

// Nightmare Mode visual transformation layer. Only mounted when mode === 'nightmare'.
// Never touches Normal Mode geometry or materials.

// Floor blood stains across every major mansion area
const BLOOD_POOLS = [
  { p: [0.1, 0.024, 5.2], s: [1.5, 2.1], r: 0.4 },        // Entrance hallway
  { p: [-0.35, 0.024, -1.8], s: [1.8, 1.4], r: -0.6 },    // Hall north
  { p: [4.6, 0.024, 2.6], s: [2.2, 1.7], r: 1.1 },        // Living room
  { p: [-5.8, 0.024, 2.2], s: [1.9, 1.9], r: 0.2 },       // Nursery
  { p: [0.2, 0.024, -12.8], s: [2.6, 2.2], r: 0.8 },      // Foyer
  { p: [-0.1, 0.024, -24.5], s: [1.4, 2.5], r: 0.1 },     // Gallery corridor
  { p: [-7.4, 0.024, -20.6], s: [1.9, 1.5], r: -0.5 },    // Dining room
  { p: [6.4, 0.024, -23.0], s: [2.4, 2.0], r: 0.7 },      // Kitchen
  { p: [0.2, 0.024, -35.4], s: [2.2, 1.8], r: -0.3 },     // Library
  { p: [-2.8, BASE_Y + 0.024, -12.4], s: [2.5, 2.2], r: 0.5 }, // Basement
  { p: [6.4, BASE_Y + 0.024, -13.2], s: [2.0, 2.0], r: -0.8 }, // Hidden chamber
  { p: [-6.8, FLOOR_UP + 0.024, -22.2], s: [2.1, 1.8], r: 0.9 }, // Master bedroom
  { p: [4.6, FLOOR_UP + 0.024, -21.2], s: [1.8, 1.5], r: -0.4 }, // Bathroom
  { p: [6.2, FLOOR_UP + 0.024, -28.0], s: [2.0, 1.9], r: 0.3 },  // Second bedroom
  { p: [-1.0, FLOOR_UP + 0.024, -16.8], s: [1.7, 1.4], r: 0.2 }, // Upper landing
]

// Bloody handprints on walls & doors (including the 3 iconic prints on the Title Screen right wall!)
const HANDPRINTS = [
  // Entrance vestibule right wall — directly visible on Nightmare Title Screen (matching Image 3!)
  // z = 7.742 clears vestE plaster (7.70) and wainscot (7.728) + dark slate overlay (7.734).
  { p: [1.05, 1.3, 7.742], ry: 0, rz: 0.26, s: 0.46 },
  { p: [1.56, 1.44, 7.742], ry: 0, rz: -0.22, s: 0.34 },
  { p: [1.38, 0.92, 7.742], ry: 0, rz: -0.14, s: 0.39 },
  // Entrance hall walls
  { p: [-1.68, 1.45, 5.2], ry: Math.PI / 2, s: 0.34 },
  { p: [1.68, 1.32, 1.4], ry: -Math.PI / 2, s: 0.32 },
  { p: [-1.68, 1.5, -5.8], ry: Math.PI / 2, s: 0.35 },
  // Living room, nursery, kitchen, library
  { p: [9.08, 1.4, 2.2], ry: -Math.PI / 2, s: 0.38 },
  { p: [-9.08, 1.35, 3.0], ry: Math.PI / 2, s: 0.36 },
  { p: [11.48, 1.42, -22.2], ry: -Math.PI / 2, s: 0.38 },
  { p: [-5.48, 1.48, -36.4], ry: Math.PI / 2, s: 0.36 },
  { p: [0.2, 1.45, -39.86], ry: 0, s: 0.42 },
  // Basement & hidden chamber
  { p: [-9.38, BASE_Y + 1.45, -12.5], ry: Math.PI / 2, s: 0.42 },
  { p: [9.38, BASE_Y + 1.45, -12.2], ry: -Math.PI / 2, s: 0.42 },
  // Second floor
  { p: [-12.88, FLOOR_UP + 1.45, -22.0], ry: Math.PI / 2, s: 0.38 },
  { p: [11.48, FLOOR_UP + 1.42, -27.5], ry: -Math.PI / 2, s: 0.38 },
]

// Disturbing handwritten messages in dripping blood
const MESSAGES = [
  // Iconic Title Screen wall message directly above the 3 bloody handprints!
  { text: "DON'T\nTURN\nAROUND", p: [1.3, 2.04, 7.742], ry: 0, w: 0.98, h: 0.6 },
  { text: 'SHE IS\nWATCHING', p: [-1.67, 1.72, 2.2], ry: Math.PI / 2, w: 1.35, h: 0.72 },
  { text: 'NO WAY\nOUT', p: [9.07, 1.78, 5.2], ry: -Math.PI / 2, w: 1.4, h: 0.75 },
  { text: 'FIVE SHOTS', p: [0.0, 1.85, -39.84], ry: 0, w: 1.65, h: 0.65 },
  { text: 'RUN', p: [-1.47, 1.85, -26.4], ry: Math.PI / 2, w: 1.0, h: 0.55 },
  { text: 'BEHIND YOU', p: [-9.37, BASE_Y + 1.78, -10.8], ry: Math.PI / 2, w: 1.5, h: 0.62 },
  { text: "DON'T LOOK", p: [6.4, FLOOR_UP + 1.85, -24.72], ry: Math.PI, w: 1.55, h: 0.68 },
  { text: 'SHE WAITS', p: [-12.87, FLOOR_UP + 1.75, -20.2], ry: Math.PI / 2, w: 1.4, h: 0.65 },
]

// Broken planks & debris props exclusive to Nightmare Mode
const DEBRIS = [
  { p: [0.65, 0.04, 4.4], s: [0.85, 0.04, 0.14], r: [0.04, 0.5, 0.08] },
  { p: [-0.72, 0.03, 1.2], s: [0.7, 0.04, 0.12], r: [0, -0.7, 0.04] },
  { p: [3.2, 0.04, 1.8], s: [0.9, 0.04, 0.15], r: [0.05, 1.1, -0.06] },
  { p: [-3.8, 0.04, 2.6], s: [0.8, 0.04, 0.14], r: [0, 0.35, 0.05] },
  { p: [2.4, 0.04, -14.2], s: [1.0, 0.05, 0.16], r: [0.04, -0.4, 0.03] },
  { p: [-4.2, BASE_Y + 0.04, -10.8], s: [0.9, 0.05, 0.15], r: [0.05, 0.8, 0] },
  { p: [5.4, FLOOR_UP + 0.04, -29.2], s: [0.75, 0.04, 0.14], r: [0, -0.5, 0.04] },
]

// Occasional distant shadow figures moving in dark corridors
const SHADOW_PATHS = [
  { x0: 0, z0: -28.0, y: 0, amp: 1.1, speed: 0.35 },
  { x0: -2.0, z0: -16.8, y: FLOOR_UP, amp: 2.2, speed: 0.28 },
  { x0: -6.2, z0: -14.2, y: BASE_Y, amp: 1.8, speed: 0.25 },
]

export default function NightmareEnvironment() {
  const handTex = useMemo(() => getNightmareTexture('bloodHandprint'), [])
  const poolTex = useMemo(() => getNightmareTexture('bloodPool'), [])
  const msgMats = useMemo(() => {
    const out = {}
    for (const m of MESSAGES) {
      out[m.text] = new THREE.MeshBasicMaterial({
        map: getNightmareTexture('msg:' + m.text),
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      })
    }
    return out
  }, [])
  const debrisMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#211512', roughness: 0.95, metalness: 0.05 }),
    [],
  )
  const shadowMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#050102', transparent: true, opacity: 0.72, depthWrite: false }),
    [],
  )

  const ghostLightRef = useRef(null)
  const shadowRefs = useRef([])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const g = runtime.ghost
    // Single always-mounted crimson aura pointLight tracking the Nightmare Ghost
    if (ghostLightRef.current) {
      if (g.visible && g.opacity > 0.05) {
        ghostLightRef.current.position.set(g.x, g.y + 1.45, g.z)
        const flick = g.state === 'chasing' || g.state === 'attacking' ? 0.85 + Math.sin(t * 28) * 0.25 : 1
        ghostLightRef.current.intensity = (g.state === 'title' ? 2.6 : 1.9 * g.opacity) * flick
      } else {
        ghostLightRef.current.intensity = 0
      }
    }
    // Distant drifting shadow silhouettes
    SHADOW_PATHS.forEach((sp, i) => {
      const m = shadowRefs.current[i]
      if (!m) return
      const wave = Math.sin(t * sp.speed + i * 2.1)
      m.position.x = sp.x0 + wave * sp.amp
      m.visible = runtime.playing && wave > -0.2
    })
  })

  return (
    <group>
      {/* Always-mounted crimson Nightmare Ghost aura light (zero shader recompile) */}
      <pointLight ref={ghostLightRef} color="#ff1e24" intensity={0} distance={7.5} decay={2} />

      {/* Blood pools on wooden floors */}
      {BLOOD_POOLS.map((b, i) => (
        <mesh key={`pool-${i}`} position={b.p} rotation={[-Math.PI / 2, 0, b.r]}>
          <planeGeometry args={b.s} />
          <meshBasicMaterial
            map={poolTex}
            transparent
            opacity={0.9}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
          />
        </mesh>
      ))}

      {/* Moody dark slate-grey overlay on vestibule right wall for crisp Image 3 title contrast */}
      <mesh position={[1.3, 1.5, 7.734]}>
        <planeGeometry args={[1.06, 2.95]} />
        <meshBasicMaterial color="#1d2022" transparent opacity={0.86} depthWrite={false} polygonOffset polygonOffsetFactor={-1} />
      </mesh>

      {/* Bloody handprints on walls & doors */}
      {HANDPRINTS.map((h, i) => (
        <mesh key={`hand-${i}`} position={h.p} rotation={[0, h.ry, h.rz || 0]}>
          <planeGeometry args={[h.s, h.s]} />
          <meshBasicMaterial
            map={handTex}
            transparent
            opacity={0.94}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
          />
        </mesh>
      ))}

      {/* Disturbing handwritten crimson wall messages */}
      {MESSAGES.map((m, i) => (
        <mesh key={`msg-${i}`} position={m.p} rotation={[0, m.ry, 0]} material={msgMats[m.text]}>
          <planeGeometry args={[m.w, m.h]} />
        </mesh>
      ))}

      {/* Broken wooden planks / debris */}
      {DEBRIS.map((d, i) => (
        <mesh key={`deb-${i}`} position={d.p} rotation={d.r} material={debrisMat} receiveShadow>
          <boxGeometry args={d.s} />
        </mesh>
      ))}

      {/* Distant shadow silhouettes moving through dark corridors */}
      {SHADOW_PATHS.map((sp, i) => (
        <mesh
          key={`sh-${i}`}
          ref={(el) => {
            shadowRefs.current[i] = el
          }}
          position={[sp.x0, sp.y + 1.05, sp.z0]}
          material={shadowMat}
          visible={false}
        >
          <capsuleGeometry args={[0.26, 1.45, 4, 8]} />
        </mesh>
      ))}
    </group>
  )
}
