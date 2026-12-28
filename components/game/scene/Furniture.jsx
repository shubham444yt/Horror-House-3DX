'use client'

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { tiledBox } from '@/lib/game/geo'
import { getTexture } from '@/lib/game/textures'
import { runtime } from '@/lib/game/runtime'
import { getMaterials } from './materials'

function Box({ s, p, r, m, cast = true, receive = true, tile = 1.6 }) {
  const geo = useMemo(() => tiledBox(s[0], s[1], s[2], tile), [s[0], s[1], s[2], tile])
  const shouldCast = cast && Math.max(s[0], s[1], s[2]) > 0.25
  return <mesh geometry={geo} material={m} position={p} rotation={r} castShadow={shouldCast} receiveShadow={receive} />
}

function Cyl({ rt, rb, h, seg = 12, p, r, m, cast = true, open = false }) {
  const shouldCast = cast && (h > 0.25 || Math.max(rt, rb) > 0.08)
  return (
    <mesh material={m} position={p} rotation={r} castShadow={shouldCast} receiveShadow>
      <cylinderGeometry args={[rt, rb, h, seg, 1, open]} />
    </mesh>
  )
}

function Sph({ rad, p, s, m, cast = false }) {
  return (
    <mesh material={m} position={p} scale={s} castShadow={cast}>
      <sphereGeometry args={[rad, 16, 12]} />
    </mesh>
  )
}

const flameMat = new THREE.MeshBasicMaterial({ color: '#ffd28a', toneMapped: false })
const artMatsCache = new Map()
function artMat(name) {
  if (artMatsCache.has(name)) return artMatsCache.get(name)
  const mat = new THREE.MeshStandardMaterial({
    map: getTexture(name),
    roughness: 0.8,
    metalness: 0.05,
    emissive: '#000000',
  })
  artMatsCache.set(name, mat)
  return mat
}
const portraitMat = () => artMat('portrait')

function Candle({ p, h = 0.14 }) {
  const M = getMaterials()
  return (
    <group position={p}>
      <Cyl rt={0.026} rb={0.03} h={h} seg={10} p={[0, h / 2, 0]} m={M.wax} />
      <mesh material={flameMat} position={[0, h + 0.03, 0]}>
        <coneGeometry args={[0.014, 0.05, 6]} />
      </mesh>
      <Sph rad={0.03} p={[0, h + 0.03, 0]} m={flameMat} s={[1, 1.3, 1]} />
    </group>
  )
}

function PictureFrame({ p, r = [0, 0, 0], w = 0.62, h = 0.5, art = 'art1' }) {
  const M = getMaterials()
  const mat = useMemo(() => artMat(art), [art])
  return (
    <group position={p} rotation={r}>
      <mesh material={M.darkWood} castShadow>
        <boxGeometry args={[w, h, 0.055]} />
      </mesh>
      <mesh material={M.brass} position={[0, 0, 0.03]}>
        <boxGeometry args={[w - 0.08, h - 0.08, 0.01]} />
      </mesh>
      <mesh material={mat} position={[0, 0, 0.044]}>
        <planeGeometry args={[w - 0.16, h - 0.16]} />
      </mesh>
    </group>
  )
}

// ---------------------------------------------------------------------------
// Living room
// ---------------------------------------------------------------------------
function Sofa() {
  const M = getMaterials()
  return (
    <group position={[4.35, 0, 6.75]}>
      <Box s={[2.1, 0.4, 0.92]} p={[0, 0.22, 0]} m={M.fabric} />
      <Box s={[0.98, 0.16, 0.8]} p={[-0.5, 0.49, -0.02]} m={M.fabric} />
      <Box s={[0.98, 0.16, 0.8]} p={[0.5, 0.49, -0.02]} m={M.fabric} />
      <Box s={[2.1, 0.68, 0.22]} p={[0, 0.72, 0.36]} m={M.fabric} />
      <Box s={[0.2, 0.6, 0.92]} p={[-0.96, 0.45, 0]} m={M.fabric} />
      <Box s={[0.2, 0.6, 0.92]} p={[0.96, 0.45, 0]} m={M.fabric} />
      {/* tattered throw over the left arm */}
      <Box s={[0.42, 0.05, 0.86]} p={[-0.94, 0.77, 0.02]} m={M.bedsheet} r={[0, 0, -0.06]} />
      <Box s={[0.06, 0.62, 0.8]} p={[-1.08, 0.45, 0.03]} m={M.bedsheet} r={[0, 0, 0.05]} />
      <Cyl rt={0.035} rb={0.028} h={0.12} p={[-0.9, 0.06, -0.36]} m={M.darkWood} />
      <Cyl rt={0.035} rb={0.028} h={0.12} p={[0.9, 0.06, -0.36]} m={M.darkWood} />
      <Cyl rt={0.035} rb={0.028} h={0.12} p={[-0.9, 0.06, 0.36]} m={M.darkWood} />
      <Cyl rt={0.035} rb={0.028} h={0.12} p={[0.9, 0.06, 0.36]} m={M.darkWood} />
    </group>
  )
}

function CoffeeTable() {
  const M = getMaterials()
  return (
    <group position={[4.35, 0, 4.85]}>
      <Box s={[1.15, 0.06, 0.62]} p={[0, 0.49, 0]} m={M.mahogany} />
      <Box s={[1.0, 0.035, 0.5]} p={[0, 0.2, 0]} m={M.mahogany} />
      <Cyl rt={0.035} rb={0.028} h={0.5} p={[-0.5, 0.25, -0.25]} m={M.darkWood} />
      <Cyl rt={0.035} rb={0.028} h={0.5} p={[0.5, 0.25, -0.25]} m={M.darkWood} />
      <Cyl rt={0.035} rb={0.028} h={0.5} p={[-0.5, 0.25, 0.25]} m={M.darkWood} />
      <Cyl rt={0.035} rb={0.028} h={0.5} p={[0.5, 25 / 100, 0.25]} m={M.darkWood} />
      {/* dusty tumbler */}
      <Cyl rt={0.035} rb={0.03} h={0.11} p={[0.12, 0.58, -0.1]} m={M.glassDark} />
    </group>
  )
}

function Armchair() {
  const M = getMaterials()
  return (
    <group position={[7.9, 0, 5.2]} rotation={[0, Math.PI / 2, 0]}>
      <Box s={[0.98, 0.38, 0.9]} p={[0, 0.22, 0]} m={M.fabricDark} />
      <Box s={[0.82, 0.16, 0.74]} p={[0, 0.48, -0.03]} m={M.fabricDark} />
      <Box s={[0.98, 0.7, 0.2]} p={[0, 0.74, 0.35]} m={M.fabricDark} />
      <Box s={[0.18, 0.56, 0.88]} p={[-0.42, 0.45, 0]} m={M.fabricDark} />
      <Box s={[0.18, 0.56, 0.88]} p={[0.42, 0.45, 0]} m={M.fabricDark} />
      <Cyl rt={0.032} rb={0.026} h={0.12} p={[-0.38, 0.06, -0.34]} m={M.darkWood} />
      <Cyl rt={0.032} rb={0.026} h={0.12} p={[0.38, 0.06, -0.34]} m={M.darkWood} />
      <Cyl rt={0.032} rb={0.026} h={0.12} p={[-0.38, 0.06, 0.34]} m={M.darkWood} />
      <Cyl rt={0.032} rb={0.026} h={0.12} p={[0.38, 0.06, 0.34]} m={M.darkWood} />
    </group>
  )
}

function Fireplace() {
  const M = getMaterials()
  const tilt = useRef(null)
  const pmat = useMemo(() => portraitMat(), [])
  useFrame((_, dt) => {
    if (!tilt.current) return
    const target = runtime.director.portraitTarget
    tilt.current.rotation.z += (target - tilt.current.rotation.z) * Math.min(1, dt * 2.2)
  })
  return (
    <group>
      {/* surround */}
      <Box s={[0.44, 1.4, 0.5]} p={[5.48, 0.7, 7.72]} m={M.darkWood} />
      <Box s={[0.44, 1.4, 0.5]} p={[6.92, 0.7, 7.72]} m={M.darkWood} />
      <Box s={[1.94, 0.2, 0.58]} p={[6.2, 1.46, 7.7]} m={M.mahogany} />
      <Box s={[1.5, 0.12, 0.6]} p={[6.2, 1.28, 7.72]} m={M.darkWood} />
      <Box s={[1.92, 0.07, 0.62]} p={[6.2, 0.035, 7.36]} m={M.concrete} tile={1.2} />
      {/* firebox */}
      <mesh material={M.soot} position={[6.2, 0.62, 7.66]}>
        <boxGeometry args={[0.95, 1.06, 0.3]} />
      </mesh>
      {/* logs + embers */}
      <Cyl rt={0.055} rb={0.06} h={0.6} seg={8} p={[6.14, 0.18, 7.5]} r={[0, 0, Math.PI / 2]} m={M.black} />
      <Cyl rt={0.05} rb={0.055} h={0.55} seg={8} p={[6.24, 0.25, 7.53]} r={[0.1, 0.4, Math.PI / 2]} m={M.black} />
      <Box s={[0.62, 0.06, 0.2]} p={[6.2, 0.1, 7.52]} m={M.ember} cast={false} />
      <Box s={[0.3, 0.05, 0.16]} p={[6.1, 0.14, 7.5]} m={M.ember} cast={false} />
      <Box s={[0.24, 0.05, 0.14]} p={[6.32, 0.15, 7.53]} m={M.ember} cast={false} />
      {/* portrait, hung crooked later by the director */}
      <group ref={tilt} position={[6.2, 2.16, 7.86]}>
        <mesh material={M.darkWood} castShadow>
          <boxGeometry args={[0.94, 1.14, 0.07]} />
        </mesh>
        <mesh material={M.brass} position={[0, 0, 0.038]}>
          <boxGeometry args={[0.86, 1.06, 0.012]} />
        </mesh>
        <mesh material={pmat} position={[0, 0, 0.048]}>
          <planeGeometry args={[0.78, 0.98]} />
        </mesh>
      </group>
    </group>
  )
}

function SideTableGramophone() {
  const M = getMaterials()
  const disc = useRef(null)
  useFrame((_, dt) => {
    if (disc.current && runtime.phase === 'playing') disc.current.rotation.y += dt * 0.9
  })
  return (
    <group position={[8.7, 0, 3.4]}>
      <Box s={[0.52, 0.05, 0.52]} p={[0, 0.72, 0]} m={M.mahogany} />
      <Cyl rt={0.05} rb={0.07} h={0.68} p={[0, 0.36, 0]} m={M.darkWood} />
      <Box s={[0.4, 0.05, 0.4]} p={[0, 0.03, 0]} m={M.darkWood} />
      {/* gramophone */}
      <Box s={[0.34, 0.13, 0.34]} p={[0, 0.81, 0]} m={M.mahogany} />
      <group ref={disc} position={[0, 0.885, 0]}>
        <Cyl rt={0.15} rb={0.15} h={0.012} seg={24} p={[0, 0, 0]} m={M.black} cast={false} />
        <Cyl rt={0.035} rb={0.035} h={0.014} seg={12} p={[0, 0.006, 0]} m={M.brass} cast={false} />
      </group>
      <Cyl rt={0.02} rb={0.02} h={0.24} p={[-0.12, 1.0, -0.1]} m={M.brass} />
      <Cyl rt={0.02} rb={0.2} h={0.38} seg={18} p={[-0.12, 1.2, -0.1]} r={[0.55, 0, 0.35]} m={M.brass} open />
      <Sph rad={0.035} p={[0.12, 0.9, 0.12]} m={M.iron} s={[1, 1.3, 1]} />
    </group>
  )
}

function Cabinet() {
  const M = getMaterials()
  return (
    <group position={[2.75, 0, -0.535]}>
      <Box s={[1.14, 2.12, 0.56]} p={[0, 1.08, 0]} m={M.darkWood} tile={1.8} />
      <Box s={[1.24, 0.1, 0.64]} p={[0, 2.18, 0]} m={M.mahogany} />
      <Box s={[1.2, 0.08, 0.62]} p={[0, 0.05, 0]} m={M.mahogany} />
      {/* doors, slightly ajar */}
      <group position={[-0.56, 1.06, 0.308]} rotation={[0, -0.05, 0]}>
        <Box s={[0.52, 1.94, 0.035]} p={[0.27, 0, 0]} m={M.mahogany} />
        <Sph rad={0.022} p={[0.47, 0, 0.035]} m={M.brass} />
      </group>
      <group position={[0.56, 1.06, 0.308]} rotation={[0, 0.09, 0]}>
        <Box s={[0.52, 1.94, 0.035]} p={[-0.27, 0, 0]} m={M.mahogany} />
        <Sph rad={0.022} p={[-0.47, 0, 0.035]} m={M.brass} />
      </group>
      <mesh material={M.black} position={[0, 1.06, 0.286]}>
        <planeGeometry args={[1.04, 1.9]} />
      </mesh>
    </group>
  )
}

function Bookshelf() {
  const M = getMaterials()
  const books = useMemo(() => {
    const pal = ['#4a2a24', '#26333a', '#3d3a26', '#5a4a34', '#2c2a3a', '#3c2c22', '#514638', '#1f2a26']
    const out = []
    const rows = [0.42, 0.78, 1.14, 1.5, 1.86]
    let seed = 7
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    rows.forEach((y, ri) => {
      let z = -0.7 + rand() * 0.08
      while (z < 0.66) {
        const w = 0.035 + rand() * 0.035
        const h = 0.2 + rand() * 0.12
        const lean = rand() < 0.1 ? 0.18 * (rand() < 0.5 ? -1 : 1) : 0
        out.push({ key: `${ri}-${z.toFixed(3)}`, c: pal[Math.floor(rand() * pal.length)], z: z + w / 2, y: y + h / 2 + 0.04, h, w, lean })
        z += w + 0.004 + (rand() < 0.12 ? 0.08 : 0)
      }
    })
    return out
  }, [])
  const bookMats = useMemo(() => books.map((b) => new THREE.MeshStandardMaterial({ color: b.c, roughness: 0.9 })), [books])
  return (
    <group position={[8.86, 0, 0.6]}>
      <Box s={[0.34, 2.24, 1.58]} p={[0, 1.12, 0]} m={M.darkWood} tile={1.8} />
      <mesh material={M.black} position={[-0.18, 1.12, 0]}>
        <planeGeometry args={[1.44, 2.08]} />
      </mesh>
      {[0.42, 0.78, 1.14, 1.5, 1.86].map((y) => (
        <Box key={y} s={[0.3, 0.035, 1.48]} p={[-0.02, y, 0]} m={M.mahogany} cast={false} />
      ))}
      {books.map((b, i) => (
        <mesh key={b.key} material={bookMats[i]} position={[-0.13, b.y, b.z]} rotation={[0, 0, b.lean]}>
          <boxGeometry args={[0.2, b.h, b.w]} />
        </mesh>
      ))}
    </group>
  )
}

function FloorLamp() {
  const M = getMaterials()
  return (
    <group position={[8.6, 0, 6.62]}>
      <Cyl rt={0.16} rb={0.18} h={0.04} p={[0, 0.02, 0]} m={M.iron} />
      <Cyl rt={0.022} rb={0.03} h={1.55} p={[0, 0.8, 0]} m={M.iron} />
      <Cyl rt={0.13} rb={0.24} h={0.28} seg={16} p={[0, 1.7, 0]} m={M.fabric} open />
    </group>
  )
}

function Plant() {
  const M = getMaterials()
  return (
    <group position={[2.57, 0, 1.67]}>
      <Cyl rt={0.15} rb={0.11} h={0.26} p={[0, 0.13, 0]} m={M.darkWood} />
      <Cyl rt={0.13} rb={0.13} h={0.02} p={[0, 0.255, 0]} m={M.soil} cast={false} />
      <Cyl rt={0.012} rb={0.02} h={0.6} p={[0, 0.55, 0]} r={[0.2, 0, 0.1]} m={M.black} />
      <Cyl rt={0.008} rb={0.014} h={0.5} p={[0.08, 0.5, 0.05]} r={[-0.3, 0, 0.6]} m={M.black} />
      <Cyl rt={0.008} rb={0.014} h={0.45} p={[-0.09, 0.48, -0.04]} r={[0.5, 0, -0.5]} m={M.black} />
      <Cyl rt={0.006} rb={0.012} h={0.3} p={[0.02, 0.82, 0.1]} r={[-0.9, 0, 0.2]} m={M.black} />
    </group>
  )
}

// ---------------------------------------------------------------------------
// Bedroom
// ---------------------------------------------------------------------------
function Bed() {
  const M = getMaterials()
  return (
    <group position={[-6.5, 0, 0.2]}>
      <Box s={[1.85, 0.3, 2.15]} p={[0, 0.24, 0]} m={M.darkWood} />
      <Box s={[1.74, 0.22, 2.04]} p={[0, 0.5, 0]} m={M.bedsheet} />
      <Box s={[2.0, 1.2, 0.09]} p={[0, 0.6, -1.07]} m={M.mahogany} />
      <Box s={[1.96, 0.35, 0.08]} p={[0, 0.17, -1.07]} m={M.mahogany} />
      <Box s={[1.9, 0.5, 0.08]} p={[0, 0.25, 1.08]} m={M.mahogany} />
      {/* pillows */}
      <Box s={[0.66, 0.12, 0.4]} p={[-0.4, 0.66, -0.74]} m={M.bedsheet} r={[0.05, 0.06, 0]} />
      <Box s={[0.62, 0.11, 0.38]} p={[0.34, 0.65, -0.76]} m={M.bedsheet} r={[0.04, -0.05, 0.02]} />
      {/* rumpled blanket */}
      <Box s={[1.5, 0.09, 1.15]} p={[0.05, 0.66, 0.32]} m={M.blanket} r={[0, 0.04, 0]} />
      <Box s={[0.95, 0.08, 0.42]} p={[-0.28, 0.72, 0.72]} m={M.blanket} r={[0.05, 0.25, 0.04]} />
      <Box s={[1.1, 0.07, 0.4]} p={[0.3, 0.7, 0.98]} m={M.bedsheet} r={[0, -0.12, 0.02]} />
    </group>
  )
}

function Nightstand() {
  const M = getMaterials()
  return (
    <group position={[-5.1, 0, -0.55]}>
      <Box s={[0.56, 0.56, 0.46]} p={[0, 0.31, 0]} m={M.mahogany} />
      <Box s={[0.63, 0.04, 0.52]} p={[0, 0.61, 0]} m={M.mahogany} />
      <Box s={[0.44, 0.17, 0.02]} p={[0, 0.42, 0.24]} m={M.darkWood} />
      <Box s={[0.44, 0.17, 0.02]} p={[0, 0.2, 0.24]} m={M.darkWood} />
      <Sph rad={0.02} p={[0, 0.42, 0.26]} m={M.brass} />
      <Sph rad={0.02} p={[0, 0.2, 0.26]} m={M.brass} />
      <Candle p={[-0.15, 0.63, -0.02]} h={0.15} />
      {/* medicine bottle */}
      <Cyl rt={0.022} rb={0.026} h={0.1} p={[0.17, 0.68, 0.07]} m={M.glassDark} />
      <Cyl rt={0.012} rb={0.014} h={0.03} p={[0.17, 0.75, 0.07]} m={M.soil} />
    </group>
  )
}

function Wardrobe() {
  const M = getMaterials()
  return (
    <group position={[-6.3, 0, 6.95]}>
      <Box s={[1.68, 2.3, 0.62]} p={[0, 1.16, 0]} m={M.darkWood} tile={1.8} />
      <Box s={[1.78, 0.12, 0.7]} p={[0, 2.36, 0]} m={M.mahogany} />
      <Box s={[1.74, 0.09, 0.68]} p={[0, 0.045, 0]} m={M.mahogany} />
      <Box s={[0.76, 2.02, 0.04]} p={[-0.41, 1.16, -0.33]} m={M.mahogany} />
      <Box s={[0.76, 2.02, 0.04]} p={[0.41, 1.16, -0.33]} m={M.mahogany} />
      <mesh material={M.black} position={[0, 1.16, -0.345]}>
        <planeGeometry args={[0.03, 2.0]} />
      </mesh>
      <Sph rad={0.024} p={[-0.08, 1.16, -0.37]} m={M.brass} />
      <Sph rad={0.024} p={[0.08, 1.16, -0.37]} m={M.brass} />
    </group>
  )
}

function DresserMirror() {
  const M = getMaterials()
  return (
    <group>
      <group position={[-2.25, 0, 5.4]}>
        <Box s={[0.48, 0.92, 1.24]} p={[0, 0.47, 0]} m={M.mahogany} tile={1.8} />
        <Box s={[0.56, 0.045, 1.32]} p={[0, 0.955, 0]} m={M.mahogany} />
        {[0.22, 0.48, 0.75].map((y) => (
          <group key={y}>
            <Box s={[0.025, 0.2, 1.08]} p={[-0.245, y, 0]} m={M.darkWood} />
            <Sph rad={0.022} p={[-0.265, y, -0.36]} m={M.brass} />
            <Sph rad={0.022} p={[-0.265, y, 0.36]} m={M.brass} />
          </group>
        ))}
        {/* little trinkets: music box + hairbrush */}
        <Box s={[0.22, 0.09, 0.3]} p={[0.02, 1.0, 0.3]} m={M.darkWood} />
        <Box s={[0.1, 0.03, 0.24]} p={[-0.05, 1.0, -0.25]} m={M.mahogany} />
      </group>
      {/* mirror on the wall above */}
      <mesh material={M.darkWood} position={[-1.95, 1.68, 5.4]} castShadow>
        <boxGeometry args={[0.06, 1.02, 0.86]} />
      </mesh>
      <mesh material={M.mirror} position={[-1.912, 1.68, 5.4]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.7, 0.86]} />
      </mesh>
      {/* crack */}
      <mesh material={M.black} position={[-1.904, 1.68, 5.4]} rotation={[0.75, 0, 0.2]}>
        <boxGeometry args={[0.004, 0.035, 0.95]} />
      </mesh>
      <mesh material={M.black} position={[-1.904, 1.62, 5.62]} rotation={[0.1, 0, 0.4]}>
        <boxGeometry args={[0.004, 0.03, 0.5]} />
      </mesh>
    </group>
  )
}

function DollWithChair() {
  const M = getMaterials()
  const rock = useRef(null)
  useFrame((state) => {
    if (!rock.current) return
    rock.current.rotation.x = Math.sin(state.clock.elapsedTime * 1.25) * 0.035
  })
  return (
    <group position={[-2.7, 0, 0.12]} rotation={[0, 2.36, 0]}>
      <group ref={rock} position={[0, 0.5, 0]}>
        <group position={[0, -0.5, 0]}>
          <Box s={[0.06, 0.06, 0.92]} p={[-0.26, 0.05, 0]} m={M.darkWood} />
          <Box s={[0.06, 0.06, 0.92]} p={[0.26, 0.05, 0]} m={M.darkWood} />
          <Box s={[0.52, 0.05, 0.5]} p={[0, 0.45, 0]} m={M.mahogany} />
          <Box s={[0.52, 0.74, 0.05]} p={[0, 0.86, 0.25]} m={M.mahogany} r={[-0.14, 0, 0]} />
          <Box s={[0.05, 0.04, 0.5]} p={[-0.28, 0.68, 0.02]} m={M.mahogany} />
          <Box s={[0.05, 0.04, 0.5]} p={[0.28, 0.68, 0.02]} m={M.mahogany} />
          <Cyl rt={0.022} rb={0.022} h={0.42} p={[-0.28, 0.24, -0.2]} m={M.darkWood} />
          <Cyl rt={0.022} rb={0.022} h={0.42} p={[0.28, 0.24, -0.2]} m={M.darkWood} />
          <Cyl rt={0.022} rb={0.022} h={0.42} p={[-0.28, 0.24, 0.22]} m={M.darkWood} />
          <Cyl rt={0.022} rb={0.022} h={0.42} p={[0.28, 0.24, 0.22]} m={M.darkWood} />
          {/* the doll */}
          <group position={[0, 0.47, -0.02]}>
            <Cyl rt={0.07} rb={0.15} h={0.34} seg={14} p={[0, 0.17, 0]} m={M.drape} />
            <Cyl rt={0.075} rb={0.06} h={0.16} p={[0, 0.38, 0]} m={M.porcelain} />
            <Sph rad={0.082} p={[0, 0.53, 0]} s={[1, 1.1, 1]} m={M.porcelain} cast />
            <Sph rad={0.086} p={[0, 0.56, 0.02]} s={[1, 0.86, 1]} m={M.black} />
            <Cyl rt={0.028} rb={0.035} h={0.24} p={[-0.12, 0.26, -0.06]} r={[0.6, 0, 0.5]} m={M.porcelain} />
            <Cyl rt={0.028} rb={0.035} h={0.24} p={[0.12, 0.26, -0.06]} r={[0.6, 0, -0.5]} m={M.porcelain} />
            {/* dark eye smudges */}
            <Sph rad={0.012} p={[-0.03, 0.545, -0.076]} s={[1, 1.3, 0.5]} m={M.soot} />
            <Sph rad={0.012} p={[0.03, 0.545, -0.076]} s={[1, 1.3, 0.5]} m={M.soot} />
          </group>
        </group>
      </group>
    </group>
  )
}

// ---------------------------------------------------------------------------
// Hall
// ---------------------------------------------------------------------------
function ConsoleTable() {
  const M = getMaterials()
  return (
    <group position={[1.38, 0, 9.6]}>
      <Box s={[0.44, 0.05, 1.14]} p={[0, 0.84, 0]} m={M.mahogany} />
      <Box s={[0.36, 0.03, 1.0]} p={[0, 0.3, 0]} m={M.mahogany} />
      <Cyl rt={0.028} rb={0.022} h={0.82} p={[-0.16, 0.42, -0.5]} m={M.darkWood} />
      <Cyl rt={0.028} rb={0.022} h={0.82} p={[0.16, 0.42, -0.5]} m={M.darkWood} />
      <Cyl rt={0.028} rb={0.022} h={0.82} p={[-0.16, 0.42, 0.5]} m={M.darkWood} />
      <Cyl rt={0.028} rb={0.022} h={0.82} p={[0.16, 0.42, 0.5]} m={M.darkWood} />
      <Candle p={[0.02, 0.865, -0.36]} h={0.15} />
      <Candle p={[0.08, 0.865, -0.24]} h={0.1} />
      {/* a china bowl, long dry */}
      <Cyl rt={0.12} rb={0.07} h={0.07} seg={16} p={[0, 0.9, 0.26]} m={M.porcelain} open />
      {/* dead flowers in a vase */}
      <Cyl rt={0.04} rb={0.055} h={0.24} p={[0, 0.99, 0.04]} m={M.darkWood} />
      <Cyl rt={0.006} rb={0.012} h={0.34} p={[0.02, 1.2, 0.03]} r={[0.3, 0, 0.25]} m={M.black} />
      <Cyl rt={0.005} rb={0.01} h={0.3} p={[-0.03, 1.18, 0.05]} r={[0.5, 0, -0.35]} m={M.black} />
    </group>
  )
}

function Bench() {
  const M = getMaterials()
  return (
    <group position={[-1.45, 0, 9.7]}>
      <Box s={[0.42, 0.06, 0.98]} p={[0, 0.45, 0]} m={M.darkWood} />
      <Box s={[0.36, 0.04, 0.86]} p={[0, 0.15, 0]} m={M.darkWood} />
      <Box s={[0.05, 0.44, 0.05]} p={[-0.15, 0.22, -0.42]} m={M.darkWood} />
      <Box s={[0.05, 0.44, 0.05]} p={[0.15, 0.22, -0.42]} m={M.darkWood} />
      <Box s={[0.05, 0.44, 0.05]} p={[-0.15, 0.22, 0.42]} m={M.darkWood} />
      <Box s={[0.05, 0.44, 0.05]} p={[0.15, 0.22, 0.42]} m={M.darkWood} />
      {/* folded grey cloth left behind */}
      <Box s={[0.32, 0.07, 0.36]} p={[0, 0.51, -0.22]} m={M.fabricDark} />
    </group>
  )
}

// ---------------------------------------------------------------------------
// Stairwell & basement
// ---------------------------------------------------------------------------
function Crates() {
  const M = getMaterials()
  return (
    <group>
      <group position={[-4.6, 0, -1.45]} rotation={[0, 0.14, 0]}>
        <Box s={[0.54, 0.54, 0.54]} p={[0, 0.27, 0]} m={M.paleWood} />
        <Box s={[0.58, 0.04, 0.06]} p={[0, 0.14, 0.27]} m={M.darkWood} />
        <Box s={[0.58, 0.04, 0.06]} p={[0, 0.42, 0.27]} m={M.darkWood} />
        <group position={[0.06, 0.585, 0.02]} rotation={[0, 0.3, 0]}>
          <Box s={[0.34, 0.32, 0.34]} p={[0, 0.16, 0]} m={M.paleWood} />
        </group>
      </group>
      {/* big cellar crates */}
      <group position={[-6.4, -3, -11.4]} rotation={[0, -0.08, 0]}>
        <Box s={[1.0, 1.0, 1.0]} p={[0, 0.5, 0]} m={M.paleWood} tile={1.4} />
        <Box s={[1.04, 0.07, 0.06]} p={[0, 0.25, 0.51]} m={M.darkWood} />
        <Box s={[1.04, 0.07, 0.06]} p={[0, 0.75, 0.51]} m={M.darkWood} />
        <group position={[0.08, 1.0, 0]} rotation={[0, 0.22, 0]}>
          <Box s={[0.66, 0.6, 0.66]} p={[0, 0.3, 0]} m={M.darkWood} tile={1.4} />
        </group>
      </group>
      <group position={[-0.9, -3, -11.3]} rotation={[0, 0.1, 0]}>
        <Box s={[0.72, 0.68, 0.72]} p={[0, 0.34, 0]} m={M.paleWood} tile={1.4} />
        <group position={[-0.05, 0.68, 0.03]} rotation={[0, 0.4, 0]}>
          <Box s={[0.42, 0.36, 0.42]} p={[0, 0.18, 0]} m={M.paleWood} />
        </group>
      </group>
    </group>
  )
}

function Boiler() {
  const M = getMaterials()
  return (
    <group position={[-8.2, -3, -14.6]}>
      <Cyl rt={0.7} rb={0.74} h={2.2} seg={20} p={[0, 1.15, 0]} m={M.iron} />
      <Sph rad={0.7} p={[0, 2.25, 0]} s={[1, 0.5, 1]} m={M.iron} cast />
      <Cyl rt={0.76} rb={0.76} h={0.12} seg={20} p={[0, 0.06, 0]} m={M.soot} />
      <Cyl rt={0.07} rb={0.07} h={1.6} p={[0.25, 2.9, 0]} m={M.iron} />
      <Cyl rt={0.055} rb={0.055} h={1.2} p={[-0.3, 2.8, 0.1]} m={M.iron} />
      <Cyl rt={0.06} rb={0.06} h={1.6} p={[-0.6, 2.85, 0]} r={[0, 0, Math.PI / 2]} m={M.iron} />
      {/* fire door with a slit of dying glow */}
      <Box s={[0.5, 0.44, 0.08]} p={[0.1, 0.75, 0.69]} m={M.soot} />
      <Box s={[0.3, 0.04, 0.02]} p={[0.1, 0.72, 0.735]} m={M.ember} cast={false} />
      <Sph rad={0.11} p={[0.05, 1.72, 0.69]} m={M.brass} s={[1, 1, 0.35]} />
      <Cyl rt={0.035} rb={0.035} h={0.3} p={[0.45, 1.5, 0.62]} m={M.iron} r={[0, 0, 0.9]} />
    </group>
  )
}

function Shelving() {
  const M = getMaterials()
  const jars = useMemo(() => {
    const out = []
    let seed = 13
    const rand = () => {
      seed = (seed * 48271) % 2147483647
      return seed / 2147483647
    }
    const levels = [-2.48, -1.98, -1.48, -0.98]
    levels.forEach((y, li) => {
      for (let i = 0; i < 7; i++) {
        if (li === 1 && (i === 1 || i === 2)) continue // room for the ledger
        if (li === 1 && (i === 5 || i === 6)) continue // room for the battery
        if (rand() < 0.25) continue
        const x = -5.7 + i * 0.37 + rand() * 0.06
        const isJar = rand() < 0.55
        if (isJar) out.push({ key: `${li}-${i}`, kind: 'jar', x, y, h: 0.16 + rand() * 0.14, r: 0.055 + rand() * 0.025 })
        else out.push({ key: `${li}-${i}`, kind: 'box', x, y, w: 0.22 + rand() * 0.1, h: 0.12 + rand() * 0.1 })
      }
    })
    return out
  }, [])
  return (
    <group>
      {[-5.88, -3.32].map((x) => (
        <Box key={x} s={[0.07, 2.1, 0.44]} p={[x, -1.96, -15.6]} m={M.darkWood} tile={1.6} />
      ))}
      {[-2.96, -2.46, -1.96, -1.46, -0.96].map((y) => (
        <Box key={y} s={[2.6, 0.05, 0.46]} p={[-4.6, y, -15.6]} m={M.darkWood} tile={1.6} />
      ))}
      <mesh material={M.soot} position={[-4.6, -1.96, -15.84]}>
        <planeGeometry args={[2.56, 2.08]} />
      </mesh>
      {jars.map((j) =>
        j.kind === 'jar' ? (
          <group key={j.key} position={[j.x, j.y, -15.52]}>
            <Cyl rt={j.r * 0.8} rb={j.r} h={j.h} seg={10} p={[0, j.h / 2, 0]} m={M.glassDark} />
            <Cyl rt={j.r * 0.6} rb={j.r * 0.6} h={0.025} p={[0, j.h + 0.012, 0]} m={M.iron} />
          </group>
        ) : (
          <Box key={j.key} s={[j.w, j.h, 0.3]} p={[j.x, j.y + j.h / 2, -15.52]} m={M.paleWood} />
        ),
      )}
      {/* hanging tools / rags on the wall under the shelves */}
      <Box s={[0.5, 0.62, 0.04]} p={[-5.3, -2.62, -15.7]} m={M.fabricDark} />
      <Box s={[0.22, 0.4, 0.04]} p={[-4.1, -2.7, -15.7]} m={M.drape} />
    </group>
  )
}

function Workbench() {
  const M = getMaterials()
  return (
    <group position={[0.2, -3, -15.35]}>
      <Box s={[3.0, 0.09, 0.72]} p={[0, 0.93, 0]} m={M.paleWood} tile={1.8} />
      <Box s={[2.8, 0.05, 0.6]} p={[0, 0.28, 0]} m={M.darkWood} />
      {[-1.38, 1.38].map((x) => (
        <group key={x}>
          <Box s={[0.1, 0.9, 0.1]} p={[x, 0.45, -0.28]} m={M.darkWood} />
          <Box s={[0.1, 0.9, 0.1]} p={[x, 0.45, 0.28]} m={M.darkWood} />
        </group>
      ))}
      {/* tools & clutter */}
      <Box s={[0.5, 0.16, 0.26]} p={[-1.0, 1.06, -0.08]} m={M.darkWood} />
      <Box s={[0.06, 0.36, 0.06]} p={[-0.35, 1.16, 0.06]} m={M.darkWood} r={[0, 0, 0.35]} />
      <Box s={[0.3, 0.06, 0.08]} p={[-0.25, 1.33, 0.06]} m={M.iron} r={[0, 0, 0.35]} />
      <Cyl rt={0.05} rb={0.06} h={0.2} p={[1.35, 1.08, -0.12]} m={M.iron} />
      <Cyl rt={0.012} rb={0.012} h={0.3} p={[1.35, 1.3, -0.12]} m={M.iron} r={[0, 0, 0.6]} />
      <Cyl rt={0.07} rb={0.07} h={0.24} p={[-1.25, 1.1, 0.16]} m={M.glassDark} />
      <group position={[1.05, 0.975, 0.16]}>
        {[0, 1, 2].map((i) => (
          <Box key={i} s={[0.14, 0.02, 0.04]} p={[0, i * 0.022, 0]} m={M.iron} r={[0, i * 0.4, 0]} />
        ))}
      </group>
      {/* pegboard on the wall above */}
      <mesh material={M.darkWood} position={[0, 1.9, -0.47]}>
        <boxGeometry args={[2.9, 0.9, 0.05]} />
      </mesh>
      {[-1.1, -0.7, -0.25, 0.35, 0.8, 1.2].map((x, i) => (
        <Box key={x} s={[0.07, 0.34 + (i % 2) * 0.12, 0.05]} p={[x, 1.92, -0.42]} m={i % 2 ? M.iron : M.darkWood} />
      ))}
    </group>
  )
}

function CellarCupboard() {
  const M = getMaterials()
  return (
    <group position={[2.56, -3, -12.5]}>
      <Box s={[0.6, 2.0, 1.28]} p={[0, 1.0, 0]} m={M.darkWood} tile={1.8} />
      <Box s={[0.66, 0.08, 1.34]} p={[0, 2.02, 0]} m={M.mahogany} />
      <Box s={[0.64, 0.06, 1.32]} p={[0, 0.03, 0]} m={M.mahogany} />
      {[-0.32, 0.32].map((z) => (
        <group key={z}>
          <Box s={[0.04, 1.84, 0.58]} p={[-0.31, 1.0, z]} m={M.mahogany} />
          {[0.55, 0.8, 1.05, 1.3].map((y) => (
            <mesh key={y} material={M.soot} position={[-0.335, y, z]}>
              <boxGeometry args={[0.01, 0.035, 0.36]} />
            </mesh>
          ))}
          <Sph rad={0.024} p={[-0.35, 1.02, z + (z < 0 ? 0.2 : -0.2)]} m={M.brass} />
        </group>
      ))}
    </group>
  )
}

function Chains() {
  const M = getMaterials()
  const chains = [
    [-1.4, -12.6, 1.5],
    [0.3, -13.9, 1.1],
    [-7.1, -12.9, 1.8],
    [-5.2, -10.2, 0.9],
  ]
  const hooks = []
  for (let i = 0; i < 14; i++) {
    const idx = i % 4
    const [x, z, len] = chains[idx]
    const y = -0.25 - (i / 4) * (len / 3.5)
    hooks.push(
      <mesh key={i} material={M.iron} position={[x + (i % 2 ? 0.02 : -0.02), y, z]} rotation={[i % 2 ? 0 : Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.045, 0.011, 6, 10]} />
      </mesh>,
    )
  }
  return (
    <group>
      {chains.map(([x, z, len], i) => (
        <mesh key={i} material={M.iron} position={[x, -0.25 - len / 2, z]}>
          <cylinderGeometry args={[0.014, 0.014, len, 6]} />
        </mesh>
      ))}
      {hooks}
      {/* ceiling pipes */}
      <Cyl rt={0.055} rb={0.055} h={11.5} p={[-3.3, -0.52, -14.9]} r={[0, 0, Math.PI / 2]} m={M.iron} seg={8} />
      <Cyl rt={0.04} rb={0.04} h={7.2} p={[-7.2, -0.56, -12.6]} r={[Math.PI / 2, 0, 0]} m={M.iron} seg={8} />
      <Cyl rt={0.04} rb={0.04} h={7.2} p={[1.6, -0.6, -12.2]} r={[Math.PI / 2, 0, 0]} m={M.iron} seg={8} />
      {/* two heavy timber posts */}
      <Box s={[0.2, 2.75, 0.2]} p={[-9.25, -1.62, -12.2]} m={M.darkWood} />
      <Box s={[0.2, 2.75, 0.2]} p={[2.76, -1.62, -9.25]} m={M.darkWood} />
    </group>
  )
}

function Rugs() {
  const M = getMaterials()
  return (
    <group>
      <mesh material={M.rugLiving} position={[5.5, 0.018, 4.7]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[3.6, 2.9]} />
      </mesh>
      <mesh material={M.rugBed} position={[-5.0, 0.018, 4.1]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[2.8, 1.9]} />
      </mesh>
      <mesh material={M.rugBed} position={[0, 0.016, 1.6]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[1.05, 8.6]} />
      </mesh>
    </group>
  )
}

function WallArt() {
  return (
    <group>
      {/* hall */}
      <PictureFrame p={[1.685, 1.74, 2.0]} r={[0, -Math.PI / 2, 0]} art="art1" />
      <PictureFrame p={[1.685, 1.72, -0.6]} r={[0, -Math.PI / 2, 0.03]} art="art2" w={0.5} h={0.62} />
      <PictureFrame p={[-1.685, 1.76, 0.75]} r={[0, Math.PI / 2, -0.02]} art="art2" />
      <PictureFrame p={[-1.685, 1.72, -4.4]} r={[0, Math.PI / 2, 0.04]} art="art1" w={0.55} h={0.44} />
      {/* living */}
      <PictureFrame p={[1.915, 1.8, 6.2]} r={[0, Math.PI / 2, 0]} art="art1" w={0.7} h={0.56} />
      {/* bedroom */}
      <PictureFrame p={[-8.35, 1.8, -0.885]} r={[0, 0, 0.02]} art="art2" w={0.5} h={0.66} />
      <PictureFrame p={[-8.35, 1.76, 7.385]} r={[0, Math.PI, -0.04]} art="art1" w={0.72} h={0.56} />
    </group>
  )
}

export default function Furniture() {
  return (
    <group>
      <Rugs />
      <WallArt />
      {/* living room */}
      <Sofa />
      <CoffeeTable />
      <Armchair />
      <Fireplace />
      <SideTableGramophone />
      <Cabinet />
      <Bookshelf />
      <FloorLamp />
      <Plant />
      {/* bedroom */}
      <Bed />
      <Nightstand />
      <Wardrobe />
      <DresserMirror />
      <DollWithChair />
      {/* hall */}
      <ConsoleTable />
      <Bench />
      {/* stairs & cellar */}
      <Crates />
      <Boiler />
      <Shelving />
      <Workbench />
      <CellarCupboard />
      <Chains />
    </group>
  )
}
