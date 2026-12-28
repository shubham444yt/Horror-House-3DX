'use client'

import { useMemo } from 'react'
import * as THREE from 'three'
import { getTexture } from '@/lib/game/textures'
import { FLOOR_UP, BASE_Y } from '@/lib/game/plan'
import { getMaterials } from './materials'

function Box({ s, p, r, m, cast = true, receive = true }) {
  const shouldCast = cast && Math.max(s[0], s[1], s[2]) > 0.25
  return <mesh material={m} position={p} rotation={r} castShadow={shouldCast} receiveShadow={receive}><boxGeometry args={s} /></mesh>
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
  return <mesh material={m} position={p} scale={s} castShadow={cast}><sphereGeometry args={[rad, 14, 10]} /></mesh>
}

const flameMat = new THREE.MeshBasicMaterial({ color: '#ffd28a', toneMapped: false })
const spectralMat = new THREE.MeshStandardMaterial({ color: '#0c2a33', emissive: '#74e8ff', emissiveIntensity: 2.0, roughness: 0.35, metalness: 0.3 })
const waterMat = new THREE.MeshStandardMaterial({ color: '#05090a', roughness: 0.08, metalness: 0.65 })
const clothMat = new THREE.MeshStandardMaterial({ color: '#6f2a26', roughness: 1 })

const artCache = new Map()
function artMat(name) {
  if (artCache.has(name)) return artCache.get(name)
  const m = new THREE.MeshStandardMaterial({ map: getTexture(name), roughness: 0.8, metalness: 0.05 })
  artCache.set(name, m)
  return m
}

function Frame({ p, ry = 0, w = 0.7, h = 0.56, art = 'art1' }) {
  const M = getMaterials()
  const mat = useMemo(() => artMat(art), [art])
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <Box s={[w, h, 0.055]} m={M.darkWood} />
      <Box s={[w - 0.08, h - 0.08, 0.01]} p={[0, 0, 0.031]} m={M.brass} cast={false} />
      <mesh material={mat} position={[0, 0, 0.044]}><planeGeometry args={[w - 0.16, h - 0.16]} /></mesh>
    </group>
  )
}

function Candle({ p, h = 0.16, y = 0 }) {
  const M = getMaterials()
  return (
    <group position={[p[0], (p[1] ?? y), p[2]]}>
      <Cyl rt={0.026} rb={0.03} h={h} seg={10} p={[0, h / 2, 0]} m={M.wax} />
      <mesh material={flameMat} position={[0, h + 0.035, 0]}><coneGeometry args={[0.013, 0.05, 6]} /></mesh>
    </group>
  )
}

// ---------------------------------------------------------------------------
// Grand foyer
// ---------------------------------------------------------------------------
function Foyer() {
  const M = getMaterials()
  const rug = useMemo(() => new THREE.MeshStandardMaterial({ map: getTexture('rugLiving'), color: '#7f6f6a', roughness: 1 }), [])
  return (
    <group>
      <mesh material={rug} position={[0.2, 0.018, -13.0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[5.6, 6.4]} />
      </mesh>
      {/* console table against the east wall */}
      <group position={[4.6, 0, -10.9]}>
        <Box s={[0.42, 0.07, 1.6]} p={[0, 0.86, 0]} m={M.mahogany} />
        <Box s={[0.36, 0.04, 1.4]} p={[0, 0.26, 0]} m={M.mahogany} />
        <Box s={[0.06, 0.8, 0.06]} p={[-0.15, 0.43, -0.68]} m={M.darkWood} />
        <Box s={[0.06, 0.8, 0.06]} p={[0.15, 0.43, -0.68]} m={M.darkWood} />
        <Box s={[0.06, 0.8, 0.06]} p={[-0.15, 0.43, 0.68]} m={M.darkWood} />
        <Box s={[0.06, 0.8, 0.06]} p={[0.15, 0.43, 0.68]} m={M.darkWood} />
        <Cyl rt={0.11} rb={0.07} h={0.26} seg={14} p={[0, 1.03, -0.35]} m={M.porcelain} />
        <Candle p={[0.05, 0.9, 0.3]} h={0.2} />
        <Candle p={[-0.05, 0.9, 0.52]} h={0.14} />
      </group>
      {/* grandfather clock in the north-east corner */}
      <group position={[4.67, 0, -16.8]}>
        <Box s={[0.42, 2.15, 0.56]} p={[0, 1.1, 0]} m={M.mahogany} />
        <Box s={[0.46, 0.14, 0.6]} p={[0, 2.22, 0]} m={M.darkWood} />
        <Cyl rt={0.19} rb={0.19} h={0.04} seg={20} p={[-0.22, 1.78, 0]} r={[0, 0, Math.PI / 2]} m={M.brass} />
        <Box s={[0.03, 0.62, 0.3]} p={[-0.225, 0.95, 0]} m={M.black} cast={false} />
        <Cyl rt={0.012} rb={0.012} h={0.5} seg={6} p={[-0.245, 0.85, 0.06]} r={[0.2, 0, 0]} m={M.brass} />
        <Cyl rt={0.016} rb={0.016} h={0.26} seg={8} p={[-0.252, 0.72, -0.04]} m={M.brass} />
      </group>
      {/* porcelain urn by the gallery arch */}
      <group position={[-1.3, 0, -17.3]}>
        <Cyl rt={0.22} rb={0.3} h={0.5} seg={16} p={[0, 0.62, 0]} m={M.porcelain} />
        <Cyl rt={0.3} rb={0.24} h={0.12} seg={16} p={[0, 0.3, 0]} m={M.darkWood} />
        <Sph rad={0.22} p={[0, 0.9, 0]} s={[1, 0.5, 1]} m={M.porcelain} />
      </group>
      {/* wall art on the foyer walls */}
      <Frame p={[-4.86, 1.95, -17.6]} ry={Math.PI / 2} w={0.8} h={1.0} art="portrait" />
      <Frame p={[4.86, 1.95, -9.4]} ry={-Math.PI / 2} w={0.72} h={0.62} art="art1" />
      <Frame p={[-3.0, 2.0, -8.62]} ry={Math.PI} w={0.85} h={0.72} art="art2" />
      <Frame p={[3.2, 2.0, -8.62]} ry={Math.PI} w={0.85} h={0.72} art="art1" />
      {/* upper landing wall art */}
      <Frame p={[-4.86, 4.55, -17.0]} ry={Math.PI / 2} w={0.6} h={0.5} art="art2" />
      <Frame p={[4.86, 4.55, -16.8]} ry={-Math.PI / 2} w={0.6} h={0.5} art="art1" />
    </group>
  )
}

// ---------------------------------------------------------------------------
// Long Gallery (branching corridor)
// ---------------------------------------------------------------------------
function Gallery() {
  const M = getMaterials()
  const runner = useMemo(() => new THREE.MeshStandardMaterial({ map: getTexture('rugBed'), color: '#6d6a68', roughness: 1 }), [])
  // Explicit wall placements that stay clear of the dining/kitchen doors (z: -23.2..-21.8).
  const frameDefs = [
    { p: [-1.472, 1.72, -20.2], ry: Math.PI / 2, art: 'portrait' },
    { p: [1.472, 1.72, -20.2], ry: -Math.PI / 2, art: 'art1' },
    { p: [-1.472, 1.72, -24.8], ry: Math.PI / 2, art: 'art2' },
    { p: [1.472, 1.72, -26.3], ry: -Math.PI / 2, art: 'portrait' },
    { p: [-1.472, 1.72, -27.8], ry: Math.PI / 2, art: 'art1' },
    { p: [1.472, 1.72, -29.3], ry: -Math.PI / 2, art: 'art2' },
    { p: [-1.472, 1.72, -30.8], ry: Math.PI / 2, art: 'portrait' },
  ]
  const frames = frameDefs.map((f, i) => (
    <Frame key={i} p={f.p} ry={f.ry} w={0.52} h={0.62} art={f.art} />
  ))
  return (
    <group>
      <mesh material={runner} position={[0, 0.016, -25.6]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[1.5, 12.4]} />
      </mesh>
      {/* console against the east wall */}
      <group position={[1.33, 0, -26.7]}>
        <Box s={[0.36, 0.06, 1.4]} p={[0, 0.84, 0]} m={M.mahogany} />
        <Box s={[0.06, 0.8, 0.06]} p={[-0.12, 0.42, -0.6]} m={M.darkWood} />
        <Box s={[0.06, 0.8, 0.06]} p={[0.12, 0.42, -0.6]} m={M.darkWood} />
        <Box s={[0.06, 0.8, 0.06]} p={[-0.12, 0.42, 0.6]} m={M.darkWood} />
        <Box s={[0.06, 0.8, 0.06]} p={[0.12, 0.42, 0.6]} m={M.darkWood} />
        <Cyl rt={0.07} rb={0.09} h={0.2} seg={12} p={[0, 0.97, 0.36]} m={M.porcelain} />
        <Candle p={[-0.02, 0.87, -0.3]} h={0.16} />
      </group>
      {/* narrow side table on the west wall */}
      <group position={[-1.28, 0, -29.0]}>
        <Box s={[0.34, 0.05, 0.9]} p={[0, 0.8, 0]} m={M.mahogany} />
        <Box s={[0.06, 0.78, 0.06]} p={[0, 0.4, -0.36]} m={M.darkWood} />
        <Box s={[0.06, 0.78, 0.06]} p={[0, 0.4, 0.36]} m={M.darkWood} />
        <Candle p={[0.02, 0.83, 0.18]} h={0.14} />
      </group>
      {frames}
      {/* far door at the end of the gallery is the library: arch motif above */}
      <Box s={[2.0, 0.16, 0.12]} p={[0, 2.72, -31.82]} m={M.darkWood} />
    </group>
  )
}

// ---------------------------------------------------------------------------
// Dining room
// ---------------------------------------------------------------------------
function DiningChair({ p, ry = 0 }) {
  const M = getMaterials()
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <Box s={[0.44, 0.06, 0.44]} p={[0, 0.46, 0]} m={M.darkWood} />
      <Box s={[0.44, 0.62, 0.06]} p={[0, 0.8, -0.2]} m={M.mahogany} />
      <Box s={[0.38, 0.05, 0.38]} p={[0, 0.5, 0]} m={M.fabricDark} cast={false} />
      {[[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].map(([x, z]) => (
        <Box key={`${x}-${z}`} s={[0.045, 0.46, 0.045]} p={[x, 0.23, z]} m={M.darkWood} />
      ))}
    </group>
  )
}

function Dining() {
  const M = getMaterials()
  const rug = useMemo(() => new THREE.MeshStandardMaterial({ map: getTexture('rugLiving'), color: '#77625c', roughness: 1 }), [])
  const cx = -7.2
  const cz = -22.32
  const chairs = []
  for (let i = 0; i < 3; i++) {
    const x = cx - 1.0 + i * 1.0
    chairs.push(<DiningChair key={`n${i}`} p={[x, 0, cz - 0.96]} />)
    chairs.push(<DiningChair key={`s${i}`} p={[x, 0, cz + 0.96]} ry={Math.PI} />)
  }
  chairs.push(<DiningChair key="e" p={[cx + 2.0, 0, cz]} ry={-Math.PI / 2} />)
  chairs.push(<DiningChair key="w" p={[cx - 2.0, 0, cz]} ry={Math.PI / 2} />)
  return (
    <group>
      <mesh material={rug} position={[cx, 0.018, cz]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[5.6, 3.9]} />
      </mesh>
      {/* long table */}
      <group position={[cx, 0, cz]}>
        <Box s={[3.4, 0.09, 1.32]} p={[0, 0.76, 0]} m={M.mahogany} />
        <Box s={[3.1, 0.02, 0.44]} p={[0, 0.815, 0]} m={clothMat} />
        {[[-1.5, -0.52], [1.5, -0.52], [-1.5, 0.52], [1.5, 0.52]].map(([x, z]) => (
          <Box key={`${x}-${z}`} s={[0.12, 0.72, 0.12]} p={[x, 0.36, z]} m={M.darkWood} />
        ))}
        {/* candelabra and place settings */}
        <Cyl rt={0.06} rb={0.14} h={0.08} seg={10} p={[0, 0.85, 0]} m={M.brass} />
        <Cyl rt={0.018} rb={0.03} h={0.42} seg={8} p={[0, 1.08, 0]} m={M.brass} />
        <Candle p={[0, 1.28, 0]} h={0.2} />
        <Candle p={[-0.16, 1.18, 0]} h={0.14} />
        <Candle p={[0.16, 1.18, 0]} h={0.14} />
        {[-1.1, -0.38, 0.38, 1.1].map((x) => (
          <Cyl key={x} rt={0.11} rb={0.09} h={0.018} seg={16} p={[x, 0.81, -0.36]} m={M.porcelain} />
        ))}
        {[-1.1, -0.38, 0.38, 1.1].map((x) => (
          <Cyl key={`p${x}`} rt={0.11} rb={0.09} h={0.018} seg={16} p={[x, 0.81, 0.36]} m={M.porcelain} />
        ))}
      </group>
      {chairs}
      {/* sideboard against the south wall */}
      <group position={[-9.6, 0, -18.82]}>
        <Box s={[3.2, 0.92, 0.56]} p={[0, 0.48, 0]} m={M.mahogany} />
        <Box s={[3.3, 0.06, 0.62]} p={[0, 0.97, 0]} m={M.darkWood} />
        {[-1.0, 0, 1.0].map((x) => (
          <Box key={x} s={[0.72, 0.62, 0.03]} p={[x, 0.5, 0.295]} m={M.darkWood} cast={false} />
        ))}
        <Sph rad={0.12} p={[0.9, 1.12, 0]} s={[1, 0.8, 1]} m={M.porcelain} />
        <Cyl rt={0.16} rb={0.1} h={0.04} seg={18} p={[0.9, 1.03, 0]} m={M.porcelain} />
        <Candle p={[-1.2, 1.0, 0]} h={0.22} />
        <Candle p={[-1.42, 1.0, 0]} h={0.16} />
      </group>
      <Frame p={[-9.6, 2.05, -18.63]} ry={0} w={0.95} h={0.78} art="portrait" />
      <Frame p={[-1.74, 1.85, -20.6]} ry={-Math.PI / 2} w={0.6} h={0.5} art="art2" />
      <Frame p={[-1.74, 1.85, -24.6]} ry={-Math.PI / 2} w={0.6} h={0.5} art="art1" />
    </group>
  )
}

// ---------------------------------------------------------------------------
// Kitchen
// ---------------------------------------------------------------------------
function Kitchen() {
  const M = getMaterials()
  const doors = []
  for (let i = 0; i < 9; i++) {
    const x = 2.45 + i * 1.0
    doors.push(<Box key={i} s={[0.86, 0.72, 0.03]} p={[x, 0.48, -25.38]} m={M.paleWood} cast={false} />)
  }
  return (
    <group>
      {/* north run of counters */}
      <group>
        <Box s={[9.45, 0.88, 0.62]} p={[6.72, 0.44, -25.68]} m={M.paleWood} />
        <Box s={[9.55, 0.07, 0.68]} p={[6.72, 0.92, -25.66]} m={M.concrete} />
        {doors}
        {Array.from({ length: 9 }).map((_, i) => (
          <Box key={`k${i}`} s={[0.045, 0.05, 0.04]} p={[2.5 + i * 1.0, 0.62, -25.33]} m={M.brass} cast={false} />
        ))}
        {/* stone sink under the north window */}
        <Box s={[1.1, 0.04, 0.52]} p={[6.8, 0.955, -25.66]} m={M.black} cast={false} />
        <mesh material={waterMat} position={[6.8, 0.985, -25.66]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[0.92, 0.38]} />
        </mesh>
        <Cyl rt={0.022} rb={0.026} h={0.3} seg={8} p={[6.8, 1.13, -25.88]} m={M.brass} />
        <Cyl rt={0.018} rb={0.018} h={0.26} seg={8} p={[6.8, 1.27, -25.76]} r={[Math.PI / 2, 0, 0]} m={M.brass} />
        {/* cast-iron range */}
        <Box s={[1.6, 0.94, 0.66]} p={[3.1, 0.47, -25.66]} m={M.iron} />
        <Box s={[1.3, 0.05, 0.6]} p={[3.1, 0.97, -25.66]} m={M.black} cast={false} />
        {[-0.42, 0, 0.42].map((x) => (
          <Cyl key={x} rt={0.15} rb={0.15} h={0.02} seg={14} p={[3.1 + x, 1.01, -25.66]} m={M.metalDark} cast={false} />
        ))}
        <Cyl rt={0.21} rb={0.17} h={0.2} seg={14} p={[2.88, 1.1, -25.66]} m={M.iron} />
        <Cyl rt={0.24} rb={0.2} h={0.03} seg={14} p={[2.88, 1.22, -25.66]} m={M.iron} />
        <Cyl rt={0.15} rb={0.12} h={0.14} seg={14} p={[3.5, 1.09, -25.66]} m={M.iron} />
        {/* chimney hood */}
        <Box s={[1.9, 0.85, 0.5]} p={[3.1, 1.48, -25.78]} m={M.plasterHall} />
        <Box s={[2.0, 0.12, 0.56]} p={[3.1, 1.94, -25.76]} m={M.darkWood} />
      </group>
      {/* east run */}
      <group position={[11.25, 0, -23.45]}>
        <Box s={[0.62, 0.88, 3.65]} p={[0, 0.44, 0]} m={M.paleWood} />
        <Box s={[0.68, 0.07, 3.75]} p={[0, 0.92, 0]} m={M.concrete} />
        {[-1.4, -0.46, 0.48, 1.42].map((z) => (
          <Box key={z} s={[0.03, 0.72, 0.8]} p={[-0.32, 0.48, z]} m={M.paleWood} cast={false} />
        ))}
        {/* hanging copper pots above */}
        {[-1.0, -0.35, 0.3].map((z) => (
          <group key={z} position={[-0.1, 1.75, z]}>
            <Cyl rt={0.008} rb={0.008} h={0.35} seg={6} p={[0, 0.18, 0]} m={M.metalDark} cast={false} />
            <Cyl rt={0.13} rb={0.13} h={0.04} seg={14} p={[0, -0.02, 0]} r={[Math.PI / 2, 0, 0]} m={M.brass} />
          </group>
        ))}
      </group>
      {/* central work table */}
      <group position={[6.5, 0, -21.65]}>
        <Box s={[2.0, 0.08, 1.1]} p={[0, 0.86, 0]} m={M.mahogany} />
        <Box s={[0.1, 0.84, 0.1]} p={[-0.86, 0.42, -0.44]} m={M.darkWood} />
        <Box s={[0.1, 0.84, 0.1]} p={[0.86, 0.42, -0.44]} m={M.darkWood} />
        <Box s={[0.1, 0.84, 0.1]} p={[-0.86, 0.42, 0.44]} m={M.darkWood} />
        <Box s={[0.1, 0.84, 0.1]} p={[0.86, 0.42, 0.44]} m={M.darkWood} />
        <Box s={[0.48, 0.03, 0.32]} p={[-0.45, 0.915, 0.18]} m={M.paleWood} />
        <Cyl rt={0.07} rb={0.09} h={0.22} seg={12} p={[-0.6, 1.01, -0.28]} m={M.porcelain} />
        <Box s={[0.34, 0.02, 0.1]} p={[0.5, 0.91, -0.3]} m={M.metalDark} cast={false} />
      </group>
      {/* pantry shelves on the south wall */}
      <group position={[3.9, 0, -18.76]}>
        <Box s={[1.8, 2.2, 0.44]} p={[0, 1.1, 0]} m={M.darkWood} />
        {[0.45, 0.9, 1.35, 1.8].map((y) => (
          <Box key={y} s={[1.66, 0.035, 0.4]} p={[0, y, 0.02]} m={M.paleWood} cast={false} />
        ))}
        {[0.52, 1.28, 1.72].map((y) =>
          [-0.55, -0.2, 0.25, 0.58].map((x, i) => (
            <Cyl key={`${y}-${x}`} rt={0.07} rb={0.07} h={0.2 + (i % 2) * 0.08} seg={10} p={[x, y + 0.12, 0.06]} m={i % 2 ? M.glassDark : M.porcelain} />
          )),
        )}
      </group>
      <Frame p={[10.75, 1.9, -18.63]} ry={0} w={0.62} h={0.52} art="art2" />
    </group>
  )
}

// ---------------------------------------------------------------------------
// Library
// ---------------------------------------------------------------------------
function Bookcase({ p, ry = 0, w = 2.6, h = 2.5 }) {
  const M = getMaterials()
  const rows = 5
  const shelves = []
  for (let r = 0; r < rows; r++) {
    const y = 0.32 + r * 0.46
    shelves.push(<Box key={r} s={[w - 0.08, 0.035, 0.4]} p={[0, y, 0.0]} m={M.darkWood} cast={false} />)
    const n = Math.floor(w / 0.17)
    for (let i = 0; i < n; i++) {
      const bh = 0.24 + ((i * 37 + r * 13) % 5) * 0.018
      const bw = 0.085 + ((i * 11 + r * 7) % 3) * 0.018
      const x = -w / 2 + 0.14 + i * ((w - 0.28) / n)
      const col = (i + r) % 4
      shelves.push(
        <Box
          key={`${r}-${i}`}
          s={[bw, bh, 0.24]}
          p={[x, y + 0.018 + bh / 2, 0.06 + ((i + r) % 3) * 0.012]}
          r={[0, 0, col === 3 ? 0.08 : 0]}
          m={col === 0 ? M.drape : col === 1 ? M.fabricDark : col === 2 ? M.bone : M.soil}
          cast={false}
        />,
      )
    }
  }
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <Box s={[w, h, 0.08]} p={[0, h / 2, -0.2]} m={M.darkWood} />
      <Box s={[0.09, h, 0.46]} p={[-w / 2 + 0.045, h / 2, 0]} m={M.mahogany} />
      <Box s={[0.09, h, 0.46]} p={[w / 2 - 0.045, h / 2, 0]} m={M.mahogany} />
      <Box s={[w + 0.14, 0.12, 0.52]} p={[0, h + 0.02, 0]} m={M.mahogany} />
      {shelves}
    </group>
  )
}

function Library() {
  const M = getMaterials()
  const rug = useMemo(() => new THREE.MeshStandardMaterial({ map: getTexture('rugLiving'), color: '#5f5d57', roughness: 1 }), [])
  return (
    <group>
      <mesh material={rug} position={[0.6, 0.018, -36.2]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[5.2, 3.4]} />
      </mesh>
      <Bookcase p={[-4.0, 0, -39.86]} w={2.65} />
      <Bookcase p={[4.0, 0, -39.86]} w={2.65} />
      <Bookcase p={[-5.47, 0, -33.0]} ry={Math.PI / 2} w={1.2} h={2.2} />
      <Bookcase p={[5.47, 0, -33.0]} ry={-Math.PI / 2} w={1.2} h={2.2} />
      {/* reading table */}
      <group position={[0.6, 0, -36.2]}>
        <Box s={[3.0, 0.08, 1.2]} p={[0, 0.78, 0]} m={M.mahogany} />
        <Box s={[2.7, 0.02, 0.72]} p={[0, 0.825, 0]} m={M.fabricDark} cast={false} />
        <Box s={[0.12, 0.76, 0.12]} p={[-1.34, 0.38, -0.46]} m={M.darkWood} />
        <Box s={[0.12, 0.76, 0.12]} p={[1.34, 0.38, -0.46]} m={M.darkWood} />
        <Box s={[0.12, 0.76, 0.12]} p={[-1.34, 0.38, 0.46]} m={M.darkWood} />
        <Box s={[0.12, 0.76, 0.12]} p={[1.34, 0.38, 0.46]} m={M.darkWood} />
        {/* banker's lamp */}
        <Cyl rt={0.1} rb={0.13} h={0.03} seg={14} p={[1.4, 0.835, -0.45]} m={M.brass} />
        <Cyl rt={0.016} rb={0.016} h={0.34} seg={8} p={[1.4, 1.0, -0.45]} m={M.brass} />
        <Cyl rt={0.16} rb={0.2} h={0.14} seg={16} p={[1.4, 1.24, -0.45]} m={spectralMat} />
        {/* open, ruined books */}
        <Box s={[0.36, 0.035, 0.26]} p={[-1.1, 0.85, 0.2]} r={[0, 0.3, 0]} m={M.drape} />
        <Box s={[0.32, 0.02, 0.22]} p={[-1.1, 0.875, 0.2]} r={[0, 0.3, 0]} m={M.fabricDark} cast={false} />
        <Box s={[0.3, 0.05, 0.22]} p={[0.1, 0.86, -0.35]} r={[0, -0.15, 0]} m={M.soil} />
        <Box s={[0.22, 0.04, 0.16]} p={[0.42, 0.85, -0.3]} r={[0, 0.5, 0]} m={M.drape} />
      </group>
      {/* two reading chairs */}
      <group position={[-0.2, 0, -35.05]} rotation={[0, 0, 0]}>
        <Box s={[0.5, 0.06, 0.48]} p={[0, 0.46, 0]} m={M.darkWood} />
        <Box s={[0.5, 0.66, 0.07]} p={[0, 0.82, 0.21]} m={M.mahogany} />
        <Box s={[0.44, 0.05, 0.42]} p={[0, 0.5, 0]} m={M.fabricDark} cast={false} />
        {[[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].map(([x, z]) => (
          <Box key={`${x}-${z}`} s={[0.045, 0.46, 0.045]} p={[x, 0.23, z]} m={M.darkWood} />
        ))}
      </group>
      <group position={[1.5, 0, -35.05]}>
        <Box s={[0.5, 0.06, 0.48]} p={[0, 0.46, 0]} m={M.darkWood} />
        <Box s={[0.5, 0.66, 0.07]} p={[0, 0.82, 0.21]} m={M.mahogany} />
        <Box s={[0.44, 0.05, 0.42]} p={[0, 0.5, 0]} m={M.fabricDark} cast={false} />
        {[[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].map(([x, z]) => (
          <Box key={`${x}-${z}`} s={[0.045, 0.46, 0.045]} p={[x, 0.23, z]} m={M.darkWood} />
        ))}
      </group>
      {/* leather armchair in the reading nook */}
      <group position={[4.72, 0, -35.1]} rotation={[0, -Math.PI / 2, 0]}>
        <Box s={[0.98, 0.38, 0.9]} p={[0, 0.22, 0]} m={M.fabricDark} />
        <Box s={[0.82, 0.16, 0.74]} p={[0, 0.48, -0.03]} m={M.fabricDark} />
        <Box s={[0.98, 0.72, 0.2]} p={[0, 0.76, 0.36]} m={M.mahogany} />
        <Box s={[0.18, 0.56, 0.88]} p={[-0.42, 0.45, 0]} m={M.fabricDark} />
        <Box s={[0.18, 0.56, 0.88]} p={[0.42, 0.45, 0]} m={M.fabricDark} />
      </group>
      {/* globe on a stand */}
      <group position={[-4.6, 0, -35.1]}>
        <Cyl rt={0.06} rb={0.2} h={0.08} seg={14} p={[0, 0.06, 0]} m={M.darkWood} />
        <Cyl rt={0.04} rb={0.05} h={0.62} seg={10} p={[0, 0.4, 0]} m={M.darkWood} />
        <Sph rad={0.28} p={[0, 0.98, 0]} s={[1, 1, 1]} m={M.soil} cast />
        <Cyl rt={0.3} rb={0.3} h={0.02} seg={18} p={[0, 0.98, 0]} r={[Math.PI / 2, 0, 0.4]} m={M.brass} />
      </group>
      {/* rolling ladder */}
      <group position={[-3.0, 0, -39.2]} rotation={[0.24, 0, 0]}>
        <Box s={[0.06, 2.7, 0.06]} p={[-0.26, 1.3, 0]} m={M.darkWood} />
        <Box s={[0.06, 2.7, 0.06]} p={[0.26, 1.3, 0]} m={M.darkWood} />
        {[0.3, 0.66, 1.02, 1.38, 1.74, 2.1, 2.44].map((y) => (
          <Box key={y} s={[0.52, 0.05, 0.05]} p={[0, y, 0]} m={M.mahogany} />
        ))}
      </group>
    </group>
  )
}

// ---------------------------------------------------------------------------
// Hidden chamber (basement level)
// ---------------------------------------------------------------------------
function HiddenChamber() {
  const M = getMaterials()
  const y = BASE_Y
  const ring = []
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    ring.push(<Candle key={i} p={[6.6 + Math.cos(a) * 1.25, y, -12.2 + Math.sin(a) * 1.25]} h={0.12 + (i % 3) * 0.07} />)
  }
  return (
    <group>
      {/* pedestal holding the ledger */}
      <group position={[6.6, y, -12.2]}>
        <Box s={[0.8, 0.16, 0.8]} p={[0, 0.08, 0]} m={M.darkWood} />
        <Cyl rt={0.22} rb={0.3} h={0.62} seg={12} p={[0, 0.47, 0]} m={M.brick} />
        <Box s={[0.9, 0.08, 0.9]} p={[0, 0.82, 0]} m={M.marble || M.mahogany} />
        <mesh material={spectralMat} position={[0, 0.9, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.22, 0.27, 24]} />
        </mesh>
      </group>
      {ring}
      {/* shrine chest along the east wall */}
      <group position={[8.95, y, -12.3]}>
        <Box s={[0.85, 0.72, 2.9]} p={[0, 0.36, 0]} m={M.darkWood} />
        <Box s={[0.9, 0.08, 3.0]} p={[0, 0.76, 0]} m={M.mahogany} />
        {[-1.0, -0.2, 0.55, 1.15].map((z, i) => (
          <Candle key={z} p={[-0.18, 0.8, z]} h={0.2 + (i % 2) * 0.14} />
        ))}
        {/* christening gown laid out */}
        <Box s={[0.42, 0.05, 0.62]} p={[0.05, 0.83, -0.3]} m={M.bedsheet} />
        <Box s={[0.26, 0.05, 0.26]} p={[0.05, 0.85, -0.62]} m={M.bedsheet} />
        {/* wax-drowned porcelain doll */}
        <Sph rad={0.09} p={[0.08, 0.92, 0.2]} s={[0.9, 1, 0.9]} m={M.porcelain} cast />
        <Box s={[0.2, 0.08, 0.4]} p={[0.08, 0.86, 0.46]} m={M.drape} />
      </group>
      {/* chains hanging from the ceiling */}
      {[[4.2, -15.0], [4.9, -11.0], [8.2, -15.2], [8.4, -9.8]].map(([x, z], i) => (
        <group key={i} position={[x, -0.35, z]}>
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={k} material={M.iron} position={[0, -k * 0.22, 0]} rotation={[k % 2 ? Math.PI / 2 : 0, 0, k % 2 ? 0 : Math.PI / 2]}>
              <torusGeometry args={[0.05, 0.014, 6, 10]} />
            </mesh>
          ))}
          <mesh material={M.iron} position={[0, -1.42, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.07, 0.2, 8]} />
          </mesh>
        </group>
      ))}
      {/* old strongbox */}
      <group position={[4.35, y, -9.4]} rotation={[0, 0.4, 0]}>
        <Box s={[0.9, 0.5, 0.6]} p={[0, 0.25, 0]} m={M.darkWood} />
        <Box s={[0.96, 0.08, 0.66]} p={[0, 0.54, 0]} m={M.iron} />
      </group>
    </group>
  )
}

// ---------------------------------------------------------------------------
// First floor rooms
// ---------------------------------------------------------------------------
function Bedroom1() {
  const M = getMaterials()
  const y = FLOOR_UP
  const rug = useMemo(() => new THREE.MeshStandardMaterial({ map: getTexture('rugBed'), color: '#8b8f95', roughness: 1 }), [])
  return (
    <group>
      <mesh material={rug} position={[-8.4, y + 0.018, -21.9]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[3.4, 2.8]} />
      </mesh>
      {/* four-poster bed against the west wall */}
      <group position={[-11.7, y, -21.7]}>
        <Box s={[2.3, 0.32, 1.9]} p={[0, 0.26, 0]} m={M.darkWood} />
        <Box s={[2.18, 0.2, 1.78]} p={[0, 0.52, 0]} m={M.bedsheet} />
        <Box s={[1.5, 0.12, 1.74]} p={[0.3, 0.66, 0]} m={M.blanket} />
        <Box s={[0.22, 1.45, 1.9]} p={[-1.14, 0.78, 0]} m={M.mahogany} />
        <Box s={[0.36, 0.16, 0.66]} p={[-0.82, 0.68, -0.44]} m={M.bedsheet} />
        <Box s={[0.36, 0.16, 0.66]} p={[-0.82, 0.68, 0.44]} m={M.bedsheet} />
        {[[-1.08, -0.88], [1.08, -0.88], [-1.08, 0.88], [1.08, 0.88]].map(([x, z]) => (
          <Box key={`${x}-${z}`} s={[0.09, 2.05, 0.09]} p={[x, 1.02, z]} m={M.mahogany} />
        ))}
        <Box s={[2.3, 0.08, 0.1]} p={[0, 2.03, -0.88]} m={M.mahogany} />
        <Box s={[0.1, 0.08, 1.9]} p={[-1.08, 2.03, 0]} m={M.mahogany} />
        <Box s={[0.1, 0.08, 1.9]} p={[1.08, 2.03, 0]} m={M.mahogany} />
        {/* tattered canopy */}
        <Box s={[2.1, 0.04, 1.7]} p={[0, 1.97, 0.04]} m={M.drape} />
      </group>
      {/* nightstand + candle */}
      <group position={[-10.25, y, -22.0]}>
        <Box s={[0.56, 0.58, 0.56]} p={[0, 0.29, 0]} m={M.mahogany} />
        <Box s={[0.62, 0.05, 0.62]} p={[0, 0.6, 0]} m={M.darkWood} />
        <Box s={[0.44, 0.2, 0.03]} p={[0, 0.4, 0.29]} m={M.darkWood} cast={false} />
        <Sph rad={0.05} p={[0.18, 0.68, 0.14]} s={[1, 1.2, 1]} m={M.glassDark} />
        <Candle p={[-0.14, 0.63, -0.12]} h={0.13} />
      </group>
      {/* wardrobe on the north wall */}
      <group position={[-7.4, y, -25.66]}>
        <Box s={[2.4, 2.25, 0.64]} p={[0, 1.12, 0]} m={M.mahogany} />
        <Box s={[2.52, 0.14, 0.72]} p={[0, 2.3, 0]} m={M.darkWood} />
        <Box s={[1.08, 1.9, 0.03]} p={[-0.57, 1.08, 0.33]} m={M.darkWood} cast={false} />
        <Box s={[1.08, 1.9, 0.03]} p={[0.57, 1.08, 0.33]} m={M.darkWood} cast={false} />
        <Sph rad={0.04} p={[-0.08, 1.1, 0.36]} m={M.brass} />
        <Sph rad={0.04} p={[0.08, 1.1, 0.36]} m={M.brass} />
      </group>
      {/* dresser with mirror on the south wall */}
      <group position={[-8.3, y, -18.82]}>
        <Box s={[2.2, 0.95, 0.56]} p={[0, 0.48, 0]} m={M.mahogany} />
        <Box s={[2.28, 0.06, 0.62]} p={[0, 0.98, 0]} m={M.darkWood} />
        {[0.3, 0.62].map((yy) => [-0.6, 0, 0.6].map((x) => <Box key={`${x}-${yy}`} s={[0.56, 0.24, 0.03]} p={[x, yy, 0.29]} m={M.darkWood} cast={false} />))}
        {[-0.6, 0, 0.6].map((x) => <Sph key={x} rad={0.03} p={[x, 0.62, 0.32]} m={M.brass} />)}
        <Box s={[1.3, 0.9, 0.05]} p={[0, 1.85, -0.22]} m={M.darkWood} />
        <mesh material={M.mirror} position={[0, 1.85, -0.19]}>
          <planeGeometry args={[1.16, 0.76]} />
        </mesh>
      </group>
      {/* a chest at the foot of the bed */}
      <group position={[-9.5, y, -20.1]}>
        <Box s={[0.7, 0.44, 0.46]} p={[0, 0.22, 0]} m={M.darkWood} />
        <Box s={[0.74, 0.06, 0.5]} p={[0, 0.46, 0]} m={M.iron} />
      </group>
      <Frame p={[-6.1, y + 1.85, -25.86]} ry={0} w={0.74} h={0.6} art="portrait" />
      <Frame p={[-1.73, y + 1.85, -20.4]} ry={-Math.PI / 2} w={0.58} h={0.48} art="art2" />
      <Frame p={[-1.73, y + 1.85, -23.8]} ry={-Math.PI / 2} w={0.58} h={0.48} art="art1" />
    </group>
  )
}

function Bathroom() {
  const M = getMaterials()
  const y = FLOOR_UP
  return (
    <group>
      {/* clawfoot tub along the north wall */}
      <group position={[3.95, y, -23.7]}>
        <Box s={[1.9, 0.62, 0.96]} p={[0, 0.42, 0]} m={M.porcelain} />
        <Box s={[1.98, 0.08, 1.04]} p={[0, 0.75, 0]} m={M.porcelain} />
        <Box s={[1.7, 0.04, 0.76]} p={[0, 0.785, 0]} m={M.black} cast={false} />
        <mesh material={waterMat} position={[0, 0.812, 0]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[1.64, 0.7]} />
        </mesh>
        {[[-0.82, -0.38], [0.82, -0.38], [-0.82, 0.38], [0.82, 0.38]].map(([x, z]) => (
          <Sph key={`${x}-${z}`} rad={0.1} p={[x, 0.08, z]} s={[1, 0.9, 1]} m={M.brass} cast />
        ))}
        <Cyl rt={0.024} rb={0.03} h={0.72} seg={10} p={[-0.98, 0.6, 0]} m={M.brass} />
        <Cyl rt={0.02} rb={0.02} h={0.26} seg={8} p={[-0.86, 0.94, 0]} r={[0, 0, Math.PI / 2]} m={M.brass} />
      </group>
      {/* vanity + mirror on the east wall */}
      <group position={[7.24, y, -21.1]}>
        <Box s={[1.06, 0.82, 1.7]} p={[0, 0.41, 0]} m={M.paleWood} />
        <Box s={[1.12, 0.06, 1.8]} p={[0, 0.85, 0]} m={M.porcelain} />
        <Cyl rt={0.24} rb={0.2} h={0.12} seg={18} p={[-0.04, 0.93, 0]} m={M.porcelain} />
        <mesh material={waterMat} position={[-0.04, 0.995, 0]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.2, 18]} />
        </mesh>
        <Cyl rt={0.02} rb={0.024} h={0.24} seg={8} p={[0.3, 1.0, 0]} m={M.brass} />
        <Cyl rt={0.016} rb={0.016} h={0.18} seg={8} p={[0.2, 1.1, 0]} r={[0, 0, Math.PI / 2]} m={M.brass} />
        <Box s={[0.05, 1.0, 1.15]} p={[0.42, 1.72, 0]} m={M.darkWood} />
        <mesh material={M.mirror} position={[0.385, 1.72, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[1.0, 0.86]} />
        </mesh>
        <Cyl rt={0.03} rb={0.035} h={0.12} seg={10} p={[-0.2, 0.93, 0.62]} m={M.glassDark} />
      </group>
      {/* toilet in the north-east corner */}
      <group position={[7.25, y, -23.85]}>
        <Box s={[0.62, 0.76, 0.24]} p={[0.1, 0.38, -0.35]} m={M.porcelain} />
        <Cyl rt={0.24} rb={0.17} h={0.42} seg={16} p={[-0.06, 0.21, 0.06]} m={M.porcelain} />
        <Box s={[0.46, 0.05, 0.52]} p={[-0.06, 0.44, 0.06]} m={M.porcelain} />
        <mesh material={waterMat} position={[-0.06, 0.468, 0.06]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.19, 16]} />
        </mesh>
      </group>
      {/* towel rail */}
      <Box s={[0.05, 0.05, 1.0]} p={[1.83, y + 1.35, -23.4]} m={M.brass} />
      <Box s={[0.06, 0.72, 0.36]} p={[1.88, y + 1.0, -23.5]} m={M.bedsheet} />
    </group>
  )
}

function Bedroom2() {
  const M = getMaterials()
  const y = FLOOR_UP
  const rug = useMemo(() => new THREE.MeshStandardMaterial({ map: getTexture('rugBed'), color: '#8d8a84', roughness: 1 }), [])
  return (
    <group>
      <mesh material={rug} position={[6.6, y + 0.018, -28.0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[3.2, 3.0]} />
      </mesh>
      {/* narrow bed */}
      <group position={[8.85, y, -30.5]}>
        <Box s={[2.1, 0.3, 1.8]} p={[0, 0.24, 0]} m={M.darkWood} />
        <Box s={[2.0, 0.2, 1.7]} p={[0, 0.49, 0]} m={M.bedsheet} />
        <Box s={[1.3, 0.12, 1.66]} p={[-0.3, 0.62, 0]} m={M.blanket} />
        <Box s={[0.2, 1.2, 1.8]} p={[1.02, 0.66, 0]} m={M.mahogany} />
        <Box s={[0.34, 0.14, 0.6]} p={[0.74, 0.64, -0.44]} m={M.bedsheet} />
        <Box s={[0.34, 0.14, 0.6]} p={[0.74, 0.64, 0.44]} m={M.bedsheet} />
      </group>
      {/* wardrobe against the east wall */}
      <group position={[11.28, y, -28.4]}>
        <Box s={[0.64, 2.2, 2.3]} p={[0, 1.1, 0]} m={M.mahogany} />
        <Box s={[0.72, 0.14, 2.42]} p={[0, 2.24, 0]} m={M.darkWood} />
        <Box s={[0.03, 1.86, 1.04]} p={[-0.33, 1.06, -0.56]} m={M.darkWood} cast={false} />
        <Box s={[0.03, 1.86, 1.04]} p={[-0.33, 1.06, 0.56]} m={M.darkWood} cast={false} />
        <Sph rad={0.04} p={[-0.36, 1.1, -0.08]} m={M.brass} />
        <Sph rad={0.04} p={[-0.36, 1.1, 0.08]} m={M.brass} />
      </group>
      {/* dresser on the south wall */}
      <group position={[4.1, y, -24.87]}>
        <Box s={[2.5, 0.92, 0.54]} p={[0, 0.46, 0]} m={M.mahogany} />
        <Box s={[2.58, 0.06, 0.6]} p={[0, 0.95, 0]} m={M.darkWood} />
        {[0.3, 0.62].map((yy) => [-0.8, 0, 0.8].map((x) => <Box key={`${x}-${yy}`} s={[0.7, 0.24, 0.03]} p={[x, yy, 0.28]} m={M.darkWood} cast={false} />))}
        {/* a music box and dead flowers */}
        <Box s={[0.28, 0.16, 0.2]} p={[-0.7, 1.06, 0]} m={M.darkWood} />
        <Cyl rt={0.08} rb={0.06} h={0.2} seg={12} p={[0.75, 1.08, 0]} m={M.glassDark} />
        <Cyl rt={0.015} rb={0.015} h={0.34} seg={6} p={[0.75, 1.3, 0]} r={[0.2, 0, 0.1]} m={M.soil} />
      </group>
      {/* writing desk on the north wall */}
      <group position={[4.2, y, -31.74]}>
        <Box s={[1.6, 0.07, 0.52]} p={[0, 0.78, 0]} m={M.mahogany} />
        <Box s={[0.06, 0.74, 0.46]} p={[-0.7, 0.38, 0]} m={M.darkWood} />
        <Box s={[0.06, 0.74, 0.46]} p={[0.7, 0.38, 0]} m={M.darkWood} />
        <Box s={[0.72, 0.12, 0.46]} p={[0.3, 0.68, 0]} m={M.mahogany} />
        <Cyl rt={0.03} rb={0.04} h={0.1} seg={10} p={[-0.4, 0.87, 0.08]} m={M.brass} />
        <Candex />
      </group>
      <Box s={[0.46, 0.06, 0.44]} p={[4.2, y + 0.46, -30.95]} m={M.darkWood} />
      <Box s={[0.46, 0.7, 0.07]} p={[4.2, y + 0.82, -30.73]} m={M.mahogany} />
      {[[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].map(([x, z]) => (
        <Box key={`${x}-${z}`} s={[0.045, 0.46, 0.045]} p={[4.2 + x, y + 0.23, -30.95 + z]} m={M.darkWood} />
      ))}
      {/* toy chest */}
      <group position={[2.4, y, -31.4]}>
        <Box s={[0.8, 0.46, 0.5]} p={[0, 0.23, 0]} m={M.paleWood} />
        <Box s={[0.84, 0.06, 0.54]} p={[0, 0.48, 0]} m={M.darkWood} />
      </group>
      <Frame p={[10.4, y + 1.9, -24.73]} ry={0} w={0.66} h={0.54} art="art1" />
      <Frame p={[1.73, y + 1.85, -26.4]} ry={Math.PI / 2} w={0.56} h={0.46} art="art2" />
      <Frame p={[6.6, y + 1.9, -24.73]} ry={0} w={0.6} h={0.44} art="art2" />
    </group>
  )
}

function Candex() {
  const M = getMaterials()
  return (
    <group position={[-0.1, 0.82, -0.06]}>
      <Cyl rt={0.025} rb={0.03} h={0.12} seg={10} p={[0, 0.06, 0]} m={M.wax} />
      <mesh material={flameMat} position={[0, 0.155, 0]}>
        <coneGeometry args={[0.012, 0.045, 6]} />
      </mesh>
    </group>
  )
}

export default function MansionFurniture() {
  return (
    <group>
      <Foyer />
      <Gallery />
      <Dining />
      <Kitchen />
      <Library />
      <HiddenChamber />
      <Bedroom1 />
      <Bathroom />
      <Bedroom2 />
    </group>
  )
}
