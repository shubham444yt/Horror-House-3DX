'use client'

import { useMemo } from 'react'
import * as THREE from 'three'
import {
  WALL_PIECES, WINDOWS, WALL_T, BASE_Y, STAIR_X1, STAIR_X2, STAIR_TOP_Z, STAIR_BOTTOM_Z,
  FLOORS_VISUAL, CEILINGS_VISUAL, G_STAIR_X1, G_STAIR_X2, G_STAIR_Z_BOTTOM, G_STAIR_Z_TOP, FLOOR_UP,
} from '@/lib/game/plan'
import { tiledBox, tiledPlane } from '@/lib/game/geo'
import { getTexture } from '@/lib/game/textures'
import { getMaterials } from './materials'

function Floor({ f }) {
  const geo = useMemo(() => tiledPlane(f.x2 - f.x1, f.z2 - f.z1, f.tile), [f])
  const cx = (f.x1 + f.x2) / 2
  const cz = (f.z1 + f.z2) / 2
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: getTexture(f.tex),
        // damp, half-polished boards: lowish roughness + a little metalness gives
        // soft wet highlights from the window and flashlight lights.
        color: f.color,
        roughness: f.tex === 'concrete' ? 0.38 : 0.44,
        metalness: f.tex === 'concrete' ? 0.34 : 0.4,
      }),
    [f],
  )
  return <mesh geometry={geo} material={mat} rotation-x={-Math.PI / 2} position={[cx, f.y, cz]} receiveShadow />
}

function Ceiling({ c, mat }) {
  const geo = useMemo(() => tiledPlane(c.x2 - c.x1, c.z2 - c.z1, 4.6), [c])
  return (
    <mesh
      geometry={geo}
      material={mat}
      rotation-x={Math.PI / 2}
      position={[(c.x1 + c.x2) / 2, c.y, (c.z1 + c.z2) / 2]}
      receiveShadow
    />
  )
}

function WallPiece({ p }) {
  const geo = useMemo(() => tiledBox(p.size[0], p.size[1], p.size[2], 4.4), [p])
  const matsArr = useMemo(() => {
    const M = getMaterials()
    const mPos = M[p.matPos] || M.plaster
    const mNeg = M[p.matNeg] || M.plaster
    const top = M.plasterHall
    const edge = M.plasterHall
    return p.axis === 'z' ? [mPos, mNeg, top, edge, edge, edge] : [edge, edge, top, edge, mPos, mNeg]
  }, [p])
  return <mesh geometry={geo} material={matsArr} position={p.pos} castShadow receiveShadow />
}

function Wainscot({ p }) {
  const geo = useMemo(() => tiledBox(p.size[0], p.size[1], p.size[2], 2.3), [p])
  const mat = useMemo(() => getMaterials().wainscot, [])
  return <mesh geometry={geo} material={mat} position={p.pos} receiveShadow />
}

function WindowUnit({ w }) {
  const M = getMaterials()
  const len = w.to - w.from
  const h = w.y1 - w.y0
  const cy = (w.y0 + w.y1) / 2
  const cc = (w.from + w.to) / 2
  const isX = w.axis === 'x'
  const frameT = 0.085
  const depth = WALL_T + 0.1

  const glowMat = useMemo(() => {
    const g = w.glow
    return new THREE.MeshBasicMaterial({
      map: getTexture('windowGlow'),
      fog: false,
      toneMapped: false,
      color: new THREE.Color().setRGB(1.15 * g, 1.22 * g, 1.3 * g),
    })
  }, [w.glow])

  const parts = []
  const member = (key, u, sizeU, y, sizeY, thick = depth) => {
    if (isX) {
      parts.push(
        <mesh key={key} material={M.mahogany} position={[u, y, w.at]}>
          <boxGeometry args={[sizeU, sizeY, thick]} />
        </mesh>,
      )
    } else {
      parts.push(
        <mesh key={key} material={M.mahogany} position={[w.at, y, u]}>
          <boxGeometry args={[thick, sizeY, sizeU]} />
        </mesh>,
      )
    }
  }
  member('l', w.from + frameT / 2, frameT, cy, h)
  member('r', w.to - frameT / 2, frameT, cy, h)
  member('b', cc, len, w.y0 + frameT / 2, frameT)
  member('t', cc, len, w.y1 - frameT / 2, frameT)
  for (let i = 1; i < w.cols; i++) member(`v${i}`, w.from + (i * len) / w.cols, 0.055, cy, h - frameT * 2, depth - 0.04)
  for (let j = 1; j < w.rows; j++) member(`h${j}`, cc, len - frameT * 2, w.y0 + (j * h) / w.rows, 0.055, depth - 0.04)
  member('sill', cc, len + 0.3, w.y0 - 0.035, 0.075, depth + 0.16)

  const [ix, iz] = w.inside
  const glowPos = isX ? [cc + ix * 0.03, cy, w.at + iz * 0.03] : [w.at + ix * 0.03, cy, cc + iz * 0.03]
  let glowRotY = 0
  if (!isX) glowRotY = ix > 0 ? Math.PI / 2 : -Math.PI / 2
  else glowRotY = iz > 0 ? 0 : Math.PI

  let drapes = null
  if (w.drapes) {
    const off = WALL_T / 2 + 0.09
    const panelH = h + 0.25
    const panelY = (w.y0 + w.y1) / 2 + 0.02
    const rodY = w.y1 + 0.2
    const panelPos = (u) => (isX ? [u, panelY, w.at + iz * off] : [w.at + ix * off, panelY, u])
    const panelSize = isX ? [0.32, panelH, 0.05] : [0.05, panelH, 0.32]
    const rodPos = isX ? [cc, rodY, w.at + iz * (off - 0.02)] : [w.at + ix * (off - 0.02), rodY, cc]
    const rodRot = isX ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0]
    drapes = (
      <group>
        <mesh material={M.drape} position={panelPos(w.from + 0.2)}>
          <boxGeometry args={panelSize} />
        </mesh>
        <mesh material={M.drape} position={panelPos(w.to - 0.2)}>
          <boxGeometry args={panelSize} />
        </mesh>
        <mesh material={M.metalDark} position={rodPos} rotation={rodRot}>
          <cylinderGeometry args={[0.022, 0.022, len + 0.55, 8]} />
        </mesh>
      </group>
    )
  }

  return (
    <group>
      {parts}
      <mesh position={glowPos} rotation-y={glowRotY}>
        <planeGeometry args={[len + 0.16, h + 0.16]} />
        <primitive object={glowMat} attach="material" />
      </mesh>
      {drapes}
    </group>
  )
}

// Cellar stairs: descend from the ground floor (z = -3) to the basement (z = -8.5).
function Staircase() {
  const M = getMaterials()
  const steps = 16
  const rise = (0 - BASE_Y) / steps
  const run = (STAIR_TOP_Z - STAIR_BOTTOM_Z) / steps
  const width = STAIR_X2 - STAIR_X1
  const cx = (STAIR_X1 + STAIR_X2) / 2
  const geoms = useMemo(() => {
    const list = []
    for (let i = 0; i < steps; i++) {
      const top = -(i + 1) * rise
      const zc = STAIR_TOP_Z - (i + 0.5) * run
      const hh = top - BASE_Y
      // Exact `run` avoids coplanar overlapping vertical side faces between steps.
      const geo = tiledBox(width, hh, run, 2.9)
      list.push({ geo, pos: [cx, BASE_Y + hh / 2, zc], key: i })
    }
    return list
  }, [rise, run, width, cx, steps])
  const slopeLen = Math.hypot(STAIR_TOP_Z - STAIR_BOTTOM_Z, 3)
  const balusters = []
  for (let i = 1; i <= 9; i++) {
    const t = i / 10
    const z = STAIR_TOP_Z + (STAIR_BOTTOM_Z - STAIR_TOP_Z) * t
    const floor = BASE_Y * t
    balusters.push(
      <mesh key={i} material={M.darkWood} position={[-4.86, floor + 0.47, z]}>
        <boxGeometry args={[0.035, 0.94, 0.035]} />
      </mesh>,
    )
  }
  return (
    <group>
      {geoms.map((s) => (
        <mesh key={s.key} geometry={s.geo} material={M.woodFloorDim} position={s.pos} castShadow receiveShadow />
      ))}
      {balusters}
      <mesh
        material={M.darkWood}
        position={[-4.86, -0.5, (STAIR_TOP_Z + STAIR_BOTTOM_Z) / 2]}
        rotation={[-(Math.PI / 2 + Math.atan2(3, STAIR_TOP_Z - STAIR_BOTTOM_Z)), 0, 0]}
        castShadow
      >
        <boxGeometry args={[0.075, slopeLen, 0.06]} />
      </mesh>
    </group>
  )
}

// Grand staircase in the foyer: ascends north from the ground floor to the landing.
function GrandStaircase() {
  const M = getMaterials()
  const steps = 16
  const width = G_STAIR_X2 - G_STAIR_X1
  const cx = (G_STAIR_X1 + G_STAIR_X2) / 2
  const rise = FLOOR_UP / steps
  const run = (G_STAIR_Z_BOTTOM - G_STAIR_Z_TOP) / steps
  const len = G_STAIR_Z_BOTTOM - G_STAIR_Z_TOP
  const { geoms, balusters } = useMemo(() => {
    const list = []
    for (let i = 0; i < steps; i++) {
      const top = (i + 1) * rise
      const zc = G_STAIR_Z_BOTTOM - (i + 0.5) * run
      // Exact `run` avoids coplanar overlapping vertical side faces between steps.
      const geo = tiledBox(width, top, run, 2.6)
      list.push({ geo, pos: [cx, top / 2, zc], key: i })
    }
    const posts = []
    for (const side of [G_STAIR_X1 + 0.06, G_STAIR_X2 - 0.06]) {
      for (let i = 0; i <= 9; i++) {
        const t = i / 9
        const z = G_STAIR_Z_BOTTOM - t * len
        const y = FLOOR_UP * t
        posts.push(
          <mesh key={`${side}-${i}`} material={M.darkWood} position={[side, y + 0.5, z]}>
            <boxGeometry args={[0.05, 1.0, 0.05]} />
          </mesh>,
        )
      }
    }
    return { geoms: list, balusters: posts }
  }, [steps, width, cx, rise, run, len, M.darkWood])

  const slopeLen = Math.hypot(len, FLOOR_UP)
  const slopeAngle = Math.atan2(FLOOR_UP, len)
  const midZ = (G_STAIR_Z_BOTTOM + G_STAIR_Z_TOP) / 2
  const midY = FLOOR_UP / 2 + 1.02
  const newel = (x, y, z) => (
    <group position={[x, y, z]}>
      <mesh material={M.mahogany} position={[0, 0.65, 0]} castShadow>
        <boxGeometry args={[0.16, 1.3, 0.16]} />
      </mesh>
      <mesh material={M.mahogany} position={[0, 1.36, 0]} castShadow>
        <sphereGeometry args={[0.11, 12, 10]} />
      </mesh>
    </group>
  )

  return (
    <group>
      {geoms.map((s) => (
        <mesh key={s.key} geometry={s.geo} material={M.woodFloorDim} position={s.pos} castShadow receiveShadow />
      ))}
      {balusters}
      {[G_STAIR_X1 + 0.06, G_STAIR_X2 - 0.06].map((x) => (
        <mesh
          key={`rail-${x}`}
          material={M.mahogany}
          position={[x, midY, midZ]}
          rotation={[-slopeAngle, 0, 0]}
          castShadow
        >
          <boxGeometry args={[0.09, 0.08, slopeLen + 0.1]} />
        </mesh>
      ))}
      {newel(G_STAIR_X1 + 0.06, 0, G_STAIR_Z_BOTTOM + 0.08)}
      {newel(G_STAIR_X2 - 0.06, 0, G_STAIR_Z_BOTTOM + 0.08)}
      {newel(G_STAIR_X1 + 0.06, FLOOR_UP, G_STAIR_Z_TOP)}
      {newel(G_STAIR_X2 - 0.06, FLOOR_UP, G_STAIR_Z_TOP)}
    </group>
  )
}

// Balcony balustrade overlooking the foyer (upper landing south edge).
function BalconyRail() {
  const M = getMaterials()
  const posts = []
  for (let x = -3.3; x <= 4.95; x += 0.38) {
    posts.push(
      <mesh key={x} material={M.darkWood} position={[x, FLOOR_UP + 0.48, -15]}>
        <boxGeometry args={[0.04, 0.95, 0.04]} />
      </mesh>,
    )
  }
  return (
    <group>
      <mesh material={M.mahogany} position={[0.8, FLOOR_UP + 0.99, -15]} castShadow>
        <boxGeometry args={[8.4, 0.09, 0.12]} />
      </mesh>
      <mesh material={M.darkWood} position={[0.8, FLOOR_UP + 0.08, -15]}>
        <boxGeometry args={[8.4, 0.08, 0.1]} />
      </mesh>
      {posts}
      <mesh material={M.mahogany} position={[-4.85, FLOOR_UP + 0.99, -15]} castShadow>
        <boxGeometry args={[0.3, 0.09, 0.12]} />
      </mesh>
      <mesh material={M.darkWood} position={[-4.85, FLOOR_UP + 0.48, -15]} castShadow>
        <boxGeometry args={[0.06, 0.95, 0.06]} />
      </mesh>
    </group>
  )
}

function StairOpeningBeam() {
  const M = getMaterials()
  return (
    <mesh material={M.darkWood} position={[(STAIR_X1 + STAIR_X2) / 2, -0.11, -8.5]} castShadow>
      <boxGeometry args={[STAIR_X2 - STAIR_X1 + 0.2, 0.24, 0.26]} />
    </mesh>
  )
}

function SlopedCeiling() {
  const M = getMaterials()
  const run = STAIR_TOP_Z - STAIR_BOTTOM_Z
  const len = Math.hypot(run, 3)
  const a = Math.atan2(3, run)
  const geo = useMemo(() => tiledPlane(STAIR_X2 - STAIR_X1, len, 4.6), [len])
  return (
    <mesh
      geometry={geo}
      material={M.ceilingDouble}
      position={[(STAIR_X1 + STAIR_X2) / 2, 1.5, (STAIR_TOP_Z + STAIR_BOTTOM_Z) / 2]}
      rotation={[Math.PI / 2 - a, 0, 0]}
      receiveShadow
    />
  )
}

function Joists() {
  const M = getMaterials()
  const beams = []
  for (let i = 0; i < 8; i++) {
    const z = -15.2 + i * 0.95
    beams.push(
      <mesh key={i} material={M.darkWood} position={[-3.25, -0.36, z]} castShadow={false} receiveShadow>
        <boxGeometry args={[12.3, 0.2, 0.16]} />
      </mesh>,
    )
  }
  return <group>{beams}</group>
}

export default function House() {
  const M = getMaterials()
  return (
    <group>
      {FLOORS_VISUAL.map((f) => (
        <Floor key={`${f.id}-${f.y}`} f={f} />
      ))}
      {CEILINGS_VISUAL.map((c) => (
        <Ceiling key={c.id} c={c} mat={M[c.mat]} />
      ))}
      <SlopedCeiling />
      <StairOpeningBeam />
      <Joists />
      <Staircase />
      <GrandStaircase />
      <BalconyRail />
      {WALL_PIECES.map((p) => (p.wainscot ? <Wainscot key={p.id} p={p} /> : <WallPiece key={p.id} p={p} />))}
      {WINDOWS.map((w) => (
        <WindowUnit key={w.id} w={w} />
      ))}
    </group>
  )
}
