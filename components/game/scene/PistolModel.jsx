'use client'

import * as THREE from 'three'
import { getMaterials } from './materials'

let pistolMats = null

// Shared materials so world pickup and held viewmodel reuse the same compiled
// shaders and never allocate/leak materials on pickup or unmount.
export function getPistolMaterials() {
  if (pistolMats) return pistolMats
  pistolMats = {
    glow: new THREE.MeshStandardMaterial({
      color: '#0c2a33',
      emissive: '#74e8ff',
      emissiveIntensity: 2.4,
      roughness: 0.3,
      metalness: 0.35,
    }),
    boneGrip: new THREE.MeshStandardMaterial({
      color: '#a89c82',
      roughness: 0.68,
      metalness: 0.05,
      emissive: '#141d1f',
      emissiveIntensity: 0.35,
    }),
  }
  return pistolMats
}

// A long-barreled, rune-etched revolver whose chamber glows with captured
// spectral light. Local +z is the grip side, the barrel points down -z.
// Deliberately contains NO dynamic pointLight so mounting, hiding or toggling
// visibility never triggers a scene-wide Three.js shader recompilation.
export default function PistolModel({ castShadow = false }) {
  const M = getMaterials()
  const { glow, boneGrip } = getPistolMaterials()
  const g = M.metalDark
  const b = M.brass
  return (
    <group>
      {/* barrel */}
      <mesh material={g} position={[0, 0.035, -0.125]} rotation={[Math.PI / 2, 0, 0]} castShadow={castShadow}>
        <cylinderGeometry args={[0.019, 0.022, 0.25, 12]} />
      </mesh>
      <mesh material={b} position={[0, 0.035, -0.245]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.026, 0.026, 0.035, 12]} />
      </mesh>
      {/* under-barrel rune housing */}
      <mesh material={g} position={[0, -0.008, -0.13]} castShadow={castShadow}>
        <boxGeometry args={[0.036, 0.032, 0.2]} />
      </mesh>
      {[-0.06, -0.13, -0.2].map((z) => (
        <mesh key={z} material={glow} position={[0, -0.008, z]}>
          <boxGeometry args={[0.04, 0.012, 0.022]} />
        </mesh>
      ))}
      {/* top strap + sight */}
      <mesh material={g} position={[0, 0.064, -0.07]} castShadow={castShadow}>
        <boxGeometry args={[0.03, 0.02, 0.18]} />
      </mesh>
      <mesh material={glow} position={[0, 0.082, -0.215]}>
        <boxGeometry args={[0.012, 0.014, 0.02]} />
      </mesh>
      {/* frame */}
      <mesh material={g} position={[0, 0.02, -0.005]} castShadow={castShadow}>
        <boxGeometry args={[0.052, 0.07, 0.13]} />
      </mesh>
      {/* glowing cylinder */}
      <mesh material={glow} position={[0, 0.022, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.047, 0.047, 0.095, 14]} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2
        return (
          <mesh
            key={i}
            material={b}
            position={[Math.cos(a) * 0.038, 0.022 + Math.sin(a) * 0.038, -0.03]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.011, 0.011, 0.1, 8]} />
          </mesh>
        )
      })}
      <mesh material={b} position={[0, 0.022, 0.022]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.03, 10]} />
      </mesh>
      {/* hammer */}
      <mesh material={b} position={[0, 0.075, 0.055]} rotation={[-0.5, 0, 0]}>
        <boxGeometry args={[0.018, 0.05, 0.02]} />
      </mesh>
      {/* trigger guard + trigger */}
      <mesh material={g} position={[0, -0.048, -0.012]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.036, 0.007, 6, 16]} />
      </mesh>
      <mesh material={b} position={[0, -0.036, -0.012]} rotation={[0.3, 0, 0]}>
        <boxGeometry args={[0.012, 0.04, 0.012]} />
      </mesh>
      {/* carved grip */}
      <mesh material={boneGrip} position={[0, -0.068, 0.066]} rotation={[-0.34, 0, 0]} castShadow={castShadow}>
        <boxGeometry args={[0.038, 0.125, 0.056]} />
      </mesh>
      <mesh material={b} position={[0, -0.126, 0.085]} rotation={[-0.34, 0, 0]}>
        <boxGeometry args={[0.044, 0.014, 0.062]} />
      </mesh>
      <mesh material={glow} position={[0, -0.058, 0.037]} rotation={[-0.34, 0, 0]}>
        <boxGeometry args={[0.016, 0.045, 0.008]} />
      </mesh>
    </group>
  )
}
