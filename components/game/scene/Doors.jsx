'use client'

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DOORS, WALL_T } from '@/lib/game/plan'
import { tiledBox } from '@/lib/game/geo'
import { runtime } from '@/lib/game/runtime'
import { getMaterials } from './materials'

function DoorUnit({ d }) {
  const M = getMaterials()
  const leaf = useRef(null)
  const closed = { x: Math.cos(d.baseYaw), z: -Math.sin(d.baseYaw) }
  const jA = { x: d.hinge.x, z: d.hinge.z }
  const jB = { x: d.hinge.x + closed.x * d.width, z: d.hinge.z + closed.z * d.width }
  const cx = (jA.x + jB.x) / 2
  const cz = (jA.z + jB.z) / 2
  const isX = d.axis === 'x'
  const leafW = d.width - 0.05
  const isExit = d.id === 'exit'
  const dy = d.y ?? 0
  const leafMat = isExit ? M.darkWood : M.mahogany
  const slabGeo = useMemo(() => tiledBox(leafW, 2.05, 0.055, 1.5), [leafW])

  useFrame(() => {
    const st = runtime.doors[d.id]
    if (leaf.current && st) leaf.current.rotation.y = d.baseYaw + st.open * d.openDelta
  })

  const panel = (key, x, y, w, h, side) => (
    <mesh key={key} material={M.darkWood} position={[x, y, side * 0.032]} castShadow={false}>
      <boxGeometry args={[w, h, 0.014]} />
    </mesh>
  )

  return (
    <group>
      {/* frame */}
      {isX ? (
        <>
          <mesh material={M.darkWood} position={[jA.x, dy + 1.1, jA.z]} castShadow>
            <boxGeometry args={[0.1, 2.2, WALL_T + 0.08]} />
          </mesh>
          <mesh material={M.darkWood} position={[jB.x, dy + 1.1, jB.z]} castShadow>
            <boxGeometry args={[0.1, 2.2, WALL_T + 0.08]} />
          </mesh>
          <mesh material={M.darkWood} position={[cx, dy + 2.17, cz]} castShadow>
            <boxGeometry args={[d.width + 0.1, 0.11, WALL_T + 0.08]} />
          </mesh>
        </>
      ) : (
        <>
          <mesh material={M.darkWood} position={[jA.x, dy + 1.1, jA.z]} castShadow>
            <boxGeometry args={[WALL_T + 0.08, 2.2, 0.1]} />
          </mesh>
          <mesh material={M.darkWood} position={[jB.x, dy + 1.1, jB.z]} castShadow>
            <boxGeometry args={[WALL_T + 0.08, 2.2, 0.1]} />
          </mesh>
          <mesh material={M.darkWood} position={[cx, dy + 2.17, cz]} castShadow>
            <boxGeometry args={[WALL_T + 0.08, 0.11, d.width + 0.1]} />
          </mesh>
        </>
      )}

      {/* leaf */}
      <group ref={leaf} position={[d.hinge.x, dy, d.hinge.z]} rotation={[0, d.baseYaw, 0]}>
        <mesh geometry={slabGeo} material={leafMat} position={[d.width / 2, 1.03, 0]} castShadow receiveShadow />
        {/* recessed panels both sides */}
        {[1, -1].map((side) =>
          [0.56, 1.5].map((y) =>
            side === 1
              ? panel(`p-${side}-${y}`, d.width / 2, y, leafW - 0.26, y > 1 ? 0.68 : 0.82, side)
              : panel(`p-${side}-${y}`, d.width / 2, y, leafW - 0.26, y > 1 ? 0.68 : 0.82, side),
          ),
        )}
        {/* knobs */}
        {[1, -1].map((side) => (
          <group key={side}>
            <mesh material={M.brass} position={[d.width - 0.14, 1.02, side * 0.05]} castShadow={false}>
              <sphereGeometry args={[0.036, 12, 10]} />
            </mesh>
            <mesh material={M.brass} position={[d.width - 0.14, 1.02, side * 0.032]} castShadow={false}>
              <cylinderGeometry args={[0.045, 0.045, 0.012, 12]} />
            </mesh>
          </group>
        ))}
        {isExit && (
          <>
            {[0.45, 1.1, 1.75].map((y) => (
              <mesh key={y} material={M.iron} position={[d.width / 2, y, 0]} castShadow={false}>
                <boxGeometry args={[leafW - 0.02, 0.075, 0.075]} />
              </mesh>
            ))}
            <mesh material={M.iron} position={[d.width - 0.22, 1.2, 0]} castShadow={false}>
              <boxGeometry args={[0.14, 0.24, 0.075]} />
            </mesh>
            <mesh material={M.iron} position={[d.width - 0.22, 1.14, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow={false}>
              <cylinderGeometry args={[0.028, 0.028, 0.11, 10]} />
            </mesh>
          </>
        )}
      </group>
    </group>
  )
}

export default function Doors() {
  return (
    <group>
      {DOORS.map((d) => (
        <DoorUnit key={d.id} d={d} />
      ))}
    </group>
  )
}
