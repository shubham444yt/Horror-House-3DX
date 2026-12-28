// The Hollow House — multi-storey floorplan data, level-aware collision,
// line of sight, navigation and pickups. Units are metres. +x is east, +z is
// south. The player starts in the original entrance hall looking north.

export const WALL_T = 0.2
export const CEIL_H = 3.0
export const FLOOR_UP = 3.0
export const ROOF_H = 6.0
export const BASE_Y = -3.0
export const DOOR_H = 2.1
export const STAIR_TOP_Z = -3.0
export const STAIR_BOTTOM_Z = -8.5
export const STAIR_X1 = -5.0
export const STAIR_X2 = -1.8
// Grand staircase inside the foyer (ground -> first floor).
export const G_STAIR_X1 = -4.7
export const G_STAIR_X2 = -3.4
export const G_STAIR_Z_BOTTOM = -10.2
export const G_STAIR_Z_TOP = -15.0

export const EYE_STAND = 1.62
export const EYE_CROUCH = 0.95
export const PLAYER_RADIUS = 0.3
export const GHOST_RADIUS = 0.28

export const START = { x: 0, z: 10.35, yaw: 0, pitch: 0 }

// ---------------------------------------------------------------------------
// Floor regions. Flat regions carry `y`; ramp regions interpolate along z.
// Several regions share an id where a room wraps around (e.g. stairwell).
// ---------------------------------------------------------------------------
export const REGIONS = [
  // --- Ground floor (y = 0) ---
  { id: 'hall', name: 'Entrance Hall', x1: -1.8, x2: 1.8, z1: -8.5, z2: 11.5, y: 0 },
  { id: 'living', name: 'Living Room', x1: 1.8, x2: 9.2, z1: -1, z2: 8, y: 0 },
  { id: 'bedroom', name: 'Nursery', x1: -9.2, x2: -1.8, z1: -1, z2: 7.5, y: 0 },
  { id: 'foyer', name: 'Grand Foyer', x1: -5, x2: 5, z1: -18.5, z2: -8.5, y: 0 },
  { id: 'corridor', name: 'Long Gallery', x1: -1.6, x2: 1.6, z1: -32, z2: -18.5, y: 0 },
  { id: 'dining', name: 'Dining Room', x1: -13, x2: -1.6, z1: -26, z2: -18.5, y: 0 },
  { id: 'kitchen', name: 'Kitchen', x1: 1.6, x2: 11.6, z1: -26, z2: -18.5, y: 0 },
  { id: 'library', name: 'Library', x1: -5.6, x2: 5.6, z1: -40, z2: -32, y: 0 },
  { id: 'landing', name: 'Cellar Stairs', x1: -5, x2: -1.8, z1: -3, z2: -1, y: 0 },
  {
    id: 'landing', name: 'Cellar Stairs', x1: -5, x2: -1.8, z1: -8.5, z2: -3,
    ramp: { zA: -3, yA: 0, zB: -8.5, yB: BASE_Y },
  },
  {
    id: 'stairUp', name: 'Grand Staircase', x1: G_STAIR_X1, x2: G_STAIR_X2, z1: G_STAIR_Z_TOP, z2: G_STAIR_Z_BOTTOM,
    ramp: { zA: G_STAIR_Z_BOTTOM, yA: 0, zB: G_STAIR_Z_TOP, yB: FLOOR_UP },
  },
  // --- First floor (y = 3) ---
  { id: 'upperLanding', name: 'Upper Landing', x1: -5, x2: 5, z1: -18.5, z2: -15.0, y: FLOOR_UP },
  { id: 'upperCorridor', name: 'Upper Corridor', x1: -1.6, x2: 1.6, z1: -32, z2: -18.5, y: FLOOR_UP },
  { id: 'bedroom1', name: 'Master Bedroom', x1: -13, x2: -1.6, z1: -26, z2: -18.5, y: FLOOR_UP },
  { id: 'bathroom', name: 'Bathroom', x1: 1.6, x2: 7.8, z1: -24.6, z2: -18.5, y: FLOOR_UP },
  { id: 'bedroom2', name: 'Second Bedroom', x1: 1.6, x2: 11.6, z1: -32, z2: -24.6, y: FLOOR_UP },
  // --- Basement (y = -3) ---
  { id: 'basement', name: 'Storage Room', x1: -9.5, x2: 3, z1: -16, z2: -8.5, y: BASE_Y },
  { id: 'hidden', name: 'Hidden Chamber', x1: 3, x2: 9.5, z1: -16, z2: -8.5, y: BASE_Y },
]

export const ROOMS = REGIONS

function regionContains(r, x, z) {
  return x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2
}

function regionY(r, x, z) {
  if (r.y != null) return r.y
  const { zA, yA, zB, yB } = r.ramp
  const t = Math.max(0, Math.min(1, (z - zA) / (zB - zA)))
  return yA + (yB - yA) * t
}

/**
 * Floor surface at (x, z) nearest to `refY`. Ramps (both staircases) take
 * precedence while the reference is within reach of the stair's height span,
 * so walking up a flight climbs smoothly instead of staying on the floor below.
 */
export function floorY(x, z, refY = 0) {
  const ref = refY == null ? 0 : refY
  let best = null
  let bd = Infinity
  for (const r of REGIONS) {
    if (!r.ramp || !regionContains(r, x, z)) continue
    const lo = Math.min(r.ramp.yA, r.ramp.yB) - 1.0
    const hi = Math.max(r.ramp.yA, r.ramp.yB) + 1.0
    if (ref < lo || ref > hi) continue
    const y = regionY(r, x, z)
    const d = Math.abs(y - ref)
    if (d < bd) {
      bd = d
      best = y
    }
  }
  if (best != null) return best
  for (const r of REGIONS) {
    if (r.ramp || !regionContains(r, x, z)) continue
    const d = Math.abs(r.y - ref)
    if (d < bd) {
      bd = d
      best = r.y
    }
  }
  return best == null ? 0 : best
}

export function roomAt(x, z, refY = 0) {
  const ref = refY == null ? 0 : refY
  let best = null
  let bd = Infinity
  for (const r of REGIONS) {
    if (!regionContains(r, x, z)) continue
    const y = regionY(r, x, z)
    const d = Math.abs(y - ref)
    if (d < bd) {
      bd = d
      best = r.id
    }
  }
  return best || 'hall'
}

export function roomLabel(id) {
  return (REGIONS.find((r) => r.id === id) || { name: '' }).name
}

// ---------------------------------------------------------------------------
// Walls. axis 'z' runs along z at x = at; axis 'x' runs along x at z = at.
// gaps: type 'door' cuts wall from y0 to y0 + DOOR_H (a door leaf may or may
// not exist), type 'window' cuts g.y0..g.y1. collideOnly walls block movement
// but are rendered as bespoke balustrades instead of plaster.
// ---------------------------------------------------------------------------
export const WALLS = [
  // --- Entrance hall & original rooms ------------------------------------
  {
    id: 'hallW', axis: 'z', at: -1.8, from: -8.5, to: 11.5, y0: 0, y1: 3,
    matPos: 'plasterHall', matNeg: 'plasterHall', wain: ['pos'],
    gaps: [
      { from: -2.7, to: -1.3, type: 'door' },
      { from: 2.6, to: 4.0, type: 'door' },
    ],
  },
  {
    id: 'hallE', axis: 'z', at: 1.8, from: -8.5, to: 11.5, y0: 0, y1: 3,
    matPos: 'plasterHall', matNeg: 'plasterHall', wain: ['neg'],
    gaps: [{ from: 3.2, to: 4.6, type: 'door' }],
  },
  {
    id: 'hallS', axis: 'x', at: 11.5, from: -1.8, to: 1.8, y0: 0, y1: 3,
    matPos: 'plasterHall', matNeg: 'plasterHall', wain: ['neg'],
    gaps: [{ from: -0.85, to: 0.85, type: 'door' }],
  },
  { id: 'vestW', axis: 'x', at: 7.6, from: -1.8, to: -0.8, y0: 0, y1: 3, matPos: 'plasterHall', matNeg: 'plasterHall', wain: ['pos', 'neg'] },
  { id: 'vestE', axis: 'x', at: 7.6, from: 0.8, to: 1.8, y0: 0, y1: 3, matPos: 'plasterHall', matNeg: 'plasterHall', wain: ['pos', 'neg'] },
  {
    id: 'liveN', axis: 'x', at: -1, from: 1.8, to: 9.2, y0: 0, y1: 3,
    matPos: 'paperLiving', matNeg: 'plaster', wain: ['pos'],
    gaps: [{ from: 4.2, to: 6.6, type: 'window', y0: 0.9, y1: 2.6 }],
  },
  {
    id: 'liveE', axis: 'z', at: 9.2, from: -1, to: 8, y0: 0, y1: 3,
    matPos: 'plaster', matNeg: 'paperLiving', wain: ['neg'],
    gaps: [{ from: 2.2, to: 4.6, type: 'window', y0: 0.9, y1: 2.6 }],
  },
  { id: 'liveS', axis: 'x', at: 8, from: 1.8, to: 9.2, y0: 0, y1: 3, matPos: 'plaster', matNeg: 'paperLiving', wain: ['neg'] },
  { id: 'bedS', axis: 'x', at: 7.5, from: -9.2, to: -1.8, y0: 0, y1: 3, matPos: 'plaster', matNeg: 'paperBed', wain: ['neg'] },
  {
    id: 'bedW', axis: 'z', at: -9.2, from: -1, to: 7.5, y0: 0, y1: 3,
    matPos: 'paperBed', matNeg: 'plaster', wain: ['pos'],
    gaps: [{ from: 2.4, to: 4.4, type: 'window', y0: 0.9, y1: 2.6 }],
  },
  { id: 'bedN', axis: 'x', at: -1, from: -9.2, to: -1.8, y0: 0, y1: 3, matPos: 'paperBed', matNeg: 'plaster', wain: ['pos'] },

  // --- Cellar stairs & basement -----------------------------------------
  { id: 'landW', axis: 'z', at: -5.0, from: -8.5, to: -1, y0: -3.2, y1: 3, matPos: 'plaster', matNeg: 'plaster', wain: ['pos'] },
  { id: 'landELow', axis: 'z', at: -1.8, from: -8.5, to: -3, y0: -3.2, y1: -0.04, matPos: 'plaster', matNeg: 'plaster', wain: [] },
  { id: 'baseS_W', axis: 'x', at: -8.5, from: -9.5, to: -5.0, y0: -3.2, y1: -0.2, matPos: 'brick', matNeg: 'brick', wain: [] },
  { id: 'baseS_E', axis: 'x', at: -8.5, from: -1.8, to: 3.0, y0: -3.2, y1: -0.2, matPos: 'brick', matNeg: 'brick', wain: [] },
  { id: 'baseW', axis: 'z', at: -9.5, from: -16, to: -8.5, y0: -3.2, y1: -0.2, matPos: 'brick', matNeg: 'brick', wain: [] },
  { id: 'baseN', axis: 'x', at: -16, from: -9.5, to: 3.0, y0: -3.2, y1: -0.2, matPos: 'brick', matNeg: 'brick', wain: [] },

  // --- Grand foyer (double height) --------------------------------------
  {
    id: 'foyerS', axis: 'x', at: -8.5, from: -5, to: 5, y0: 0, y1: ROOF_H,
    matPos: 'plasterHall', matNeg: 'plasterHall', wain: ['pos', 'neg'],
    gaps: [{ from: -1.25, to: 1.25, type: 'door' }],
  },
  {
    id: 'foyerW', axis: 'z', at: -5, from: -18.5, to: -8.5, y0: 0, y1: ROOF_H,
    matPos: 'plasterHall', matNeg: 'plaster', wain: ['pos'],
    gaps: [{ from: -16.4, to: -13.2, type: 'window', y0: 1.0, y1: 3.0 }],
  },
  {
    id: 'foyerE', axis: 'z', at: 5, from: -18.5, to: -8.5, y0: 0, y1: ROOF_H,
    matPos: 'plaster', matNeg: 'plasterHall', wain: ['neg'],
    gaps: [{ from: -16.0, to: -12.8, type: 'window', y0: 1.0, y1: 3.0 }],
  },
  {
    id: 'northBandS', axis: 'x', at: -18.5, from: -13, to: 11.6, y0: 0, y1: 2.93,
    matPos: 'plasterHall', matNeg: 'plaster', wain: ['pos'],
    gaps: [
      { from: -1.25, to: 1.25, type: 'door' },
      { from: 6.0, to: 10.0, type: 'window', y0: 1.0, y1: 2.4 },
    ],
  },

  // --- Long Gallery (branching corridor), dining, kitchen, library -------
  {
    id: 'corridorW', axis: 'z', at: -1.6, from: -32, to: -18.5, y0: 0, y1: 2.93,
    matPos: 'plasterHall', matNeg: 'paperLiving', wain: ['pos'],
    gaps: [{ from: -23.2, to: -21.8, type: 'door' }],
  },
  {
    id: 'corridorE', axis: 'z', at: 1.6, from: -32, to: -18.5, y0: 0, y1: 2.93,
    matPos: 'paperLiving', matNeg: 'plasterHall', wain: ['neg'],
    gaps: [{ from: -23.2, to: -21.8, type: 'door' }],
  },
  {
    id: 'diningW', axis: 'z', at: -13, from: -26, to: -18.5, y0: 0, y1: 2.93,
    matPos: 'paperLiving', matNeg: 'plaster', wain: ['pos'],
    gaps: [{ from: -24.2, to: -21.2, type: 'window', y0: 0.9, y1: 2.7 }],
  },
  {
    id: 'diningN', axis: 'x', at: -26, from: -13, to: -1.6, y0: 0, y1: 2.93,
    matPos: 'paperLiving', matNeg: 'plaster', wain: ['pos'],
    gaps: [{ from: -11.2, to: -8.2, type: 'window', y0: 0.9, y1: 2.7 }],
  },
  {
    id: 'kitchenN', axis: 'x', at: -26, from: 1.6, to: 11.6, y0: 0, y1: 2.93,
    matPos: 'plaster', matNeg: 'plaster', wain: ['pos'],
    gaps: [{ from: 5.0, to: 8.6, type: 'window', y0: 1.0, y1: 2.4 }],
  },
  { id: 'kitchenE', axis: 'z', at: 11.6, from: -26, to: -18.5, y0: 0, y1: 2.93, matPos: 'plaster', matNeg: 'plaster', wain: ['neg'] },
  {
    id: 'libraryS', axis: 'x', at: -32, from: -5.6, to: 5.6, y0: 0, y1: 2.93,
    matPos: 'plasterHall', matNeg: 'paperBed', wain: ['neg'],
    gaps: [{ from: -0.8, to: 0.8, type: 'door' }],
  },
  {
    id: 'libraryW', axis: 'z', at: -5.6, from: -40, to: -32, y0: 0, y1: 3,
    matPos: 'paperBed', matNeg: 'plaster', wain: ['pos'],
    gaps: [{ from: -37.6, to: -34.4, type: 'window', y0: 0.9, y1: 2.8 }],
  },
  {
    id: 'libraryE', axis: 'z', at: 5.6, from: -40, to: -32, y0: 0, y1: 3,
    matPos: 'plaster', matNeg: 'paperBed', wain: ['neg'],
    gaps: [{ from: -37.6, to: -34.4, type: 'window', y0: 0.9, y1: 2.8 }],
  },
  {
    id: 'libraryN', axis: 'x', at: -40, from: -5.6, to: 5.6, y0: 0, y1: 3,
    matPos: 'paperBed', matNeg: 'plaster', wain: ['pos'],
    gaps: [{ from: -2.4, to: 2.4, type: 'window', y0: 0.9, y1: 2.8 }],
  },

  // --- Hidden chamber (basement east wing) --------------------------------
  {
    id: 'hiddenW', axis: 'z', at: 3, from: -16, to: -8.5, y0: -3.2, y1: -0.2,
    matPos: 'brick', matNeg: 'brick', wain: [],
    gaps: [{ from: -15.6, to: -14.2, type: 'door' }],
  },
  { id: 'hiddenN', axis: 'x', at: -16, from: 3, to: 9.5, y0: -3.2, y1: -0.2, matPos: 'brick', matNeg: 'brick', wain: [] },
  { id: 'hiddenE', axis: 'z', at: 9.5, from: -16, to: -8.5, y0: -3.2, y1: -0.2, matPos: 'brick', matNeg: 'brick', wain: [] },
  { id: 'hiddenS', axis: 'x', at: -8.5, from: 3, to: 9.5, y0: -3.2, y1: -0.2, matPos: 'brick', matNeg: 'brick', wain: [] },

  // --- First floor (y = 3..6) --------------------------------------------
  {
    id: 'upperSouth', axis: 'x', at: -18.5, from: -13, to: 7.8, y0: 2.93, y1: ROOF_H,
    matPos: 'plasterHall', matNeg: 'paperBed', wain: ['pos'],
    gaps: [{ from: -1.25, to: 1.25, type: 'door' }],
  },
  {
    id: 'upperCorridorW', axis: 'z', at: -1.6, from: -32, to: -18.5, y0: FLOOR_UP, y1: ROOF_H,
    matPos: 'plasterHall', matNeg: 'paperBed', wain: ['pos'],
    gaps: [{ from: -23.2, to: -21.8, type: 'door' }],
  },
  {
    id: 'upperCorridorE', axis: 'z', at: 1.6, from: -32, to: -18.5, y0: FLOOR_UP, y1: ROOF_H,
    matPos: 'paperBed', matNeg: 'plasterHall', wain: ['neg'],
    gaps: [
      { from: -22.6, to: -21.2, type: 'door' },
      { from: -29.4, to: -28.0, type: 'door' },
    ],
  },
  {
    id: 'upperNorth', axis: 'x', at: -32, from: -1.6, to: 11.6, y0: FLOOR_UP, y1: ROOF_H,
    matPos: 'plasterHall', matNeg: 'plaster', wain: ['pos'],
    gaps: [{ from: 4.6, to: 8.6, type: 'window', y0: 3.9, y1: 5.6 }],
  },
  {
    id: 'bedroom1W', axis: 'z', at: -13, from: -26, to: -18.5, y0: FLOOR_UP, y1: ROOF_H,
    matPos: 'paperBed', matNeg: 'plaster', wain: ['pos'],
    gaps: [{ from: -24.2, to: -21.2, type: 'window', y0: 3.9, y1: 5.6 }],
  },
  {
    id: 'bedroom1N', axis: 'x', at: -26, from: -13, to: -1.6, y0: FLOOR_UP, y1: ROOF_H,
    matPos: 'paperBed', matNeg: 'plaster', wain: ['pos'],
    gaps: [{ from: -10.6, to: -7.6, type: 'window', y0: 3.9, y1: 5.6 }],
  },
  { id: 'upperMid', axis: 'x', at: -24.6, from: 1.6, to: 11.6, y0: FLOOR_UP, y1: ROOF_H, matPos: 'paperBed', matNeg: 'paperBed', wain: ['neg'] },
  {
    id: 'bathE', axis: 'z', at: 7.8, from: -24.6, to: -18.5, y0: FLOOR_UP, y1: ROOF_H,
    matPos: 'plaster', matNeg: 'paperBed', wain: ['neg'],
    gaps: [{ from: -23.6, to: -22.2, type: 'window', y0: 4.2, y1: 5.4 }],
  },
  {
    id: 'bedroom2E', axis: 'z', at: 11.6, from: -32, to: -24.6, y0: FLOOR_UP, y1: ROOF_H,
    matPos: 'plaster', matNeg: 'paperBed', wain: ['neg'],
    gaps: [{ from: -30.4, to: -27.6, type: 'window', y0: 3.9, y1: 5.6 }],
  },

  // --- Collision-only rails (rendered as balustrades) --------------------
  { id: 'stairSideW', axis: 'z', at: G_STAIR_X1, from: G_STAIR_Z_TOP, to: G_STAIR_Z_BOTTOM, y0: 0, y1: 3.05, collideOnly: true },
  { id: 'stairSideE', axis: 'z', at: G_STAIR_X2, from: G_STAIR_Z_TOP, to: G_STAIR_Z_BOTTOM, y0: 0, y1: 3.05, collideOnly: true },
  { id: 'balconyRail', axis: 'x', at: -15, from: -3.4, to: 5, y0: FLOOR_UP, y1: 4.15, collideOnly: true },
  { id: 'balconyRailW', axis: 'x', at: -15, from: -5, to: -4.7, y0: FLOOR_UP, y1: 4.15, collideOnly: true },
]

// ---------------------------------------------------------------------------
// Windows (rendered frames + glow). Mirrors the window gaps in WALLS.
// ---------------------------------------------------------------------------
export const WINDOWS = [
  { id: 'liveWinN', axis: 'x', at: -1, from: 4.2, to: 6.6, y0: 0.9, y1: 2.6, cols: 3, rows: 2, glow: 0.72, inside: [0, 1], drapes: true },
  { id: 'liveWinE', axis: 'z', at: 9.2, from: 2.2, to: 4.6, y0: 0.9, y1: 2.6, cols: 2, rows: 2, glow: 0.6, inside: [-1, 0] },
  { id: 'bedWinW', axis: 'z', at: -9.2, from: 2.4, to: 4.4, y0: 0.9, y1: 2.6, cols: 2, rows: 2, glow: 0.58, inside: [1, 0], drapes: true },
  { id: 'foyerWinW', axis: 'z', at: -5, from: -16.4, to: -13.2, y0: 1.0, y1: 3.0, cols: 2, rows: 3, glow: 0.95, inside: [1, 0], drapes: true },
  { id: 'foyerWinE', axis: 'z', at: 5, from: -16.0, to: -12.8, y0: 1.0, y1: 3.0, cols: 2, rows: 3, glow: 0.9, inside: [-1, 0], drapes: true },
  { id: 'diningWinW', axis: 'z', at: -13, from: -24.2, to: -21.2, y0: 0.9, y1: 2.7, cols: 2, rows: 2, glow: 0.78, inside: [1, 0], drapes: true },
  { id: 'diningWinN', axis: 'x', at: -26, from: -11.2, to: -8.2, y0: 0.9, y1: 2.7, cols: 2, rows: 2, glow: 0.72, inside: [0, 1], drapes: true },
  { id: 'kitchenWinN', axis: 'x', at: -26, from: 5.0, to: 8.6, y0: 1.0, y1: 2.4, cols: 3, rows: 1, glow: 0.74, inside: [0, 1] },
  { id: 'kitchenWinS', axis: 'x', at: -18.5, from: 6.0, to: 10.0, y0: 1.0, y1: 2.4, cols: 2, rows: 1, glow: 0.66, inside: [0, -1] },
  { id: 'libraryWinW', axis: 'z', at: -5.6, from: -37.6, to: -34.4, y0: 0.9, y1: 2.8, cols: 2, rows: 3, glow: 0.82, inside: [1, 0], drapes: true },
  { id: 'libraryWinE', axis: 'z', at: 5.6, from: -37.6, to: -34.4, y0: 0.9, y1: 2.8, cols: 2, rows: 3, glow: 0.82, inside: [-1, 0] },
  { id: 'libraryWinN', axis: 'x', at: -40, from: -2.4, to: 2.4, y0: 0.9, y1: 2.8, cols: 3, rows: 3, glow: 0.9, inside: [0, 1], drapes: true },
  { id: 'bed1WinW', axis: 'z', at: -13, from: -24.2, to: -21.2, y0: 3.9, y1: 5.6, cols: 2, rows: 2, glow: 0.72, inside: [1, 0], drapes: true },
  { id: 'bed1WinN', axis: 'x', at: -26, from: -10.6, to: -7.6, y0: 3.9, y1: 5.6, cols: 2, rows: 2, glow: 0.66, inside: [0, 1] },
  { id: 'bed2WinN', axis: 'x', at: -32, from: 4.6, to: 8.6, y0: 3.9, y1: 5.6, cols: 2, rows: 2, glow: 0.7, inside: [0, 1] },
  { id: 'bed2WinE', axis: 'z', at: 11.6, from: -30.4, to: -27.6, y0: 3.9, y1: 5.6, cols: 2, rows: 2, glow: 0.62, inside: [-1, 0] },
  { id: 'bathWinE', axis: 'z', at: 7.8, from: -23.6, to: -22.2, y0: 4.2, y1: 5.4, cols: 1, rows: 2, glow: 0.5, inside: [-1, 0] },
]

// ---------------------------------------------------------------------------
// Doors. Leaf sits along local +x from the hinge; world dir at yaw t is
// (cos t, -sin t). rot = baseYaw + open * openDelta. `y` is the floor height.
// ---------------------------------------------------------------------------
export const DOORS = [
  { id: 'exit', name: 'front door', axis: 'x', hinge: { x: -0.85, z: 11.5 }, width: 1.7, baseYaw: 0, openDelta: Math.PI * 0.48, open: 0, target: 0, y: 0 },
  { id: 'vest', name: 'hall door', axis: 'x', hinge: { x: -0.8, z: 7.6 }, width: 1.6, baseYaw: 0, openDelta: Math.PI * 0.47, open: 0.94, target: 0.94, y: 0 },
  { id: 'living', name: 'living room door', axis: 'z', hinge: { x: 1.8, z: 4.6 }, width: 1.4, baseYaw: Math.PI / 2, openDelta: -Math.PI * 0.47, open: 0.34, target: 0.34, y: 0 },
  { id: 'bedroom', name: 'nursery door', axis: 'z', hinge: { x: -1.8, z: 4.0 }, width: 1.4, baseYaw: Math.PI / 2, openDelta: Math.PI * 0.46, open: 0.15, target: 0.15, y: 0 },
  { id: 'landing', name: 'cellar door', axis: 'z', hinge: { x: -1.8, z: -1.3 }, width: 1.4, baseYaw: Math.PI / 2, openDelta: Math.PI * 0.45, open: 0.06, target: 0.06, y: 0 },
  { id: 'dining', name: 'dining room door', axis: 'z', hinge: { x: -1.6, z: -21.8 }, width: 1.4, baseYaw: Math.PI / 2, openDelta: Math.PI * 0.47, open: 0.2, target: 0.2, y: 0 },
  { id: 'kitchen', name: 'kitchen door', axis: 'z', hinge: { x: 1.6, z: -21.8 }, width: 1.4, baseYaw: Math.PI / 2, openDelta: -Math.PI * 0.47, open: 0.2, target: 0.2, y: 0 },
  { id: 'library', name: 'library door', axis: 'x', hinge: { x: -0.8, z: -32 }, width: 1.6, baseYaw: 0, openDelta: Math.PI * 0.48, open: 0.1, target: 0.1, y: 0 },
  { id: 'hidden', name: 'hidden door', axis: 'z', hinge: { x: 3, z: -14.2 }, width: 1.4, baseYaw: Math.PI / 2, openDelta: -Math.PI * 0.47, open: 0, target: 0, y: BASE_Y },
  { id: 'bedroom1', name: 'master bedroom door', axis: 'z', hinge: { x: -1.6, z: -21.8 }, width: 1.4, baseYaw: Math.PI / 2, openDelta: Math.PI * 0.47, open: 0.15, target: 0.15, y: FLOOR_UP },
  { id: 'bathroom', name: 'bathroom door', axis: 'z', hinge: { x: 1.6, z: -21.2 }, width: 1.4, baseYaw: Math.PI / 2, openDelta: -Math.PI * 0.47, open: 0.1, target: 0.1, y: FLOOR_UP },
  { id: 'bedroom2', name: 'second bedroom door', axis: 'z', hinge: { x: 1.6, z: -28.0 }, width: 1.4, baseYaw: Math.PI / 2, openDelta: -Math.PI * 0.47, open: 0.1, target: 0.1, y: FLOOR_UP },
]

export function doorPoint(d) {
  const ang = d.baseYaw
  return {
    x: d.hinge.x + Math.cos(ang) * d.width * 0.5,
    y: (d.y ?? 0) + 1.08,
    z: d.hinge.z - Math.sin(ang) * d.width * 0.5,
  }
}

export function doorSegment(d, open) {
  const ang = d.baseYaw + open * d.openDelta
  const dx = Math.cos(ang)
  const dz = -Math.sin(ang)
  return {
    x1: d.hinge.x, z1: d.hinge.z, x2: d.hinge.x + dx * d.width, z2: d.hinge.z + dz * d.width,
    y0: d.y ?? 0, y1: (d.y ?? 0) + 2.05,
  }
}

// ---------------------------------------------------------------------------
// Furniture colliders (AABB in xz at a given floor height, `y` defaults 0).
// `tall` blocks line of sight and nav smoothing.
// ---------------------------------------------------------------------------
export const BOXES = [
  // Living room (ground)
  { id: 'fireplace', x1: 5.25, x2: 7.15, z1: 7.42, z2: 8.0 },
  { id: 'sofa', x1: 3.3, x2: 5.4, z1: 6.29, z2: 7.21 },
  { id: 'coffee', x1: 3.775, x2: 4.925, z1: 4.55, z2: 5.15 },
  { id: 'armchair', x1: 7.42, x2: 8.38, z1: 4.72, z2: 5.68 },
  { id: 'sidetable', x1: 8.45, x2: 8.95, z1: 3.15, z2: 3.65 },
  { id: 'cabinet', x1: 2.18, x2: 3.32, z1: -0.83, z2: -0.24, tall: true },
  { id: 'bookshelf', x1: 8.66, x2: 9.06, z1: -0.2, z2: 1.4, tall: true },
  { id: 'plant', x1: 2.35, x2: 2.8, z1: 1.45, z2: 1.9 },
  { id: 'floorlamp', x1: 8.4, x2: 8.8, z1: 6.42, z2: 6.82 },
  // Nursery (ground)
  { id: 'bed', x1: -7.43, x2: -5.57, z1: -0.88, z2: 1.28 },
  { id: 'nightstand', x1: -5.38, x2: -4.82, z1: -0.78, z2: -0.32 },
  { id: 'wardrobe', x1: -7.15, x2: -5.45, z1: 6.62, z2: 7.28, tall: true },
  { id: 'dresser', x1: -2.52, x2: -2.0, z1: 4.78, z2: 6.03 },
  { id: 'rocking', x1: -3.16, x2: -2.24, z1: -0.36, z2: 0.56 },
  // Hall
  { id: 'console', x1: 1.14, x2: 1.6, z1: 9.05, z2: 10.15 },
  { id: 'bench', x1: -1.68, x2: -1.22, z1: 9.2, z2: 10.2 },
  // Cellar stairs top
  { id: 'crateTop', x1: -4.88, x2: -4.32, z1: -1.73, z2: -1.17 },
  // Basement (storage room)
  { id: 'boiler', x1: -8.98, x2: -7.42, z1: -15.38, z2: -13.82, y: BASE_Y, tall: true },
  { id: 'shelves', x1: -5.92, x2: -3.28, z1: -15.84, z2: -15.36, y: BASE_Y, tall: true },
  { id: 'workbench', x1: -1.32, x2: 1.72, z1: -15.75, z2: -14.98, y: BASE_Y },
  { id: 'crateBig', x1: -6.92, x2: -5.88, z1: -11.92, z2: -10.88, y: BASE_Y },
  { id: 'crateSmall', x1: -1.27, x2: -0.53, z1: -11.67, z2: -10.93, y: BASE_Y },
  { id: 'cupboard', x1: 2.23, x2: 2.87, z1: -13.15, z2: -11.85, y: BASE_Y, tall: true },

  // --- New ground floor: foyer ---------------------------------------------
  { id: 'foyerConsole', x1: 4.4, x2: 4.86, z1: -11.7, z2: -10.1 },
  { id: 'foyerClock', x1: 4.44, x2: 4.9, z1: -17.1, z2: -16.5, tall: true },
  { id: 'foyerUrn', x1: -1.6, x2: -1.0, z1: -17.6, z2: -17.0 },
  // Long Gallery
  { id: 'galleryConsole', x1: 1.14, x2: 1.5, z1: -27.4, z2: -26.0 },
  { id: 'galleryTable', x1: -1.45, x2: -1.08, z1: -29.6, z2: -28.4 },
  // Dining room
  { id: 'diningTable', x1: -8.9, x2: -5.5, z1: -23.0, z2: -21.65 },
  { id: 'diningChairsN', x1: -8.5, x2: -5.9, z1: -23.9, z2: -23.0 },
  { id: 'diningChairsS', x1: -8.5, x2: -5.9, z1: -21.65, z2: -20.75 },
  { id: 'diningChairE', x1: -5.5, x2: -4.95, z1: -22.75, z2: -21.9 },
  { id: 'diningChairW', x1: -9.5, x2: -8.95, z1: -22.75, z2: -21.9 },
  { id: 'diningSideboard', x1: -11.2, x2: -8.0, z1: -19.1, z2: -18.55, tall: true },
  // Kitchen
  { id: 'kitchenCounterN', x1: 2.0, x2: 11.45, z1: -26, z2: -25.35 },
  { id: 'kitchenCounterE', x1: 10.9, x2: 11.6, z1: -25.35, z2: -21.6 },
  { id: 'kitchenTable', x1: 5.5, x2: 7.5, z1: -22.2, z2: -21.1 },
  { id: 'kitchenShelf', x1: 3.0, x2: 4.8, z1: -19.0, z2: -18.5, tall: true },
  // Library
  { id: 'libraryTable', x1: -0.9, x2: 2.1, z1: -36.8, z2: -35.6 },
  { id: 'libraryChair', x1: 4.2, x2: 5.25, z1: -35.6, z2: -34.6 },
  { id: 'libraryGlobe', x1: -5.0, x2: -4.2, z1: -35.5, z2: -34.7 },
  { id: 'libraryShelfN1', x1: -5.35, x2: -2.7, z1: -40, z2: -39.5, tall: true },
  { id: 'libraryShelfN2', x1: 2.7, x2: 5.35, z1: -40, z2: -39.5, tall: true },
  { id: 'libraryShelfW', x1: -5.6, x2: -5.15, z1: -33.6, z2: -32.4, tall: true },
  { id: 'libraryShelfE', x1: 5.15, x2: 5.6, z1: -33.6, z2: -32.4, tall: true },
  // Hidden chamber (basement level)
  { id: 'pedestal', x1: 6.1, x2: 7.1, z1: -12.7, z2: -11.7, y: BASE_Y },
  { id: 'shrineChest', x1: 8.55, x2: 9.4, z1: -13.8, z2: -10.8, y: BASE_Y },

  // --- First floor (y = 3) --------------------------------------------------
  { id: 'bed1', x1: -12.85, x2: -10.55, z1: -22.65, z2: -20.75, y: FLOOR_UP },
  { id: 'bed1Nightstand', x1: -10.55, x2: -9.95, z1: -22.3, z2: -21.7, y: FLOOR_UP },
  { id: 'bed1Wardrobe', x1: -8.6, x2: -6.2, z1: -26, z2: -25.35, y: FLOOR_UP, tall: true },
  { id: 'bed1Dresser', x1: -9.4, x2: -7.2, z1: -19.1, z2: -18.5, y: FLOOR_UP },
  { id: 'bathTub', x1: 3.0, x2: 4.9, z1: -24.2, z2: -23.2, y: FLOOR_UP },
  { id: 'bathVanity', x1: 6.7, x2: 7.8, z1: -22.0, z2: -20.2, y: FLOOR_UP },
  { id: 'bathToilet', x1: 6.8, x2: 7.8, z1: -24.4, z2: -23.3, y: FLOOR_UP },
  { id: 'bed2', x1: 7.8, x2: 9.9, z1: -31.4, z2: -29.6, y: FLOOR_UP },
  { id: 'bed2Wardrobe', x1: 11.0, x2: 11.6, z1: -29.6, z2: -27.2, y: FLOOR_UP, tall: true },
  { id: 'bed2Dresser', x1: 2.8, x2: 5.4, z1: -25.15, z2: -24.6, y: FLOOR_UP },
  { id: 'bed2Desk', x1: 3.4, x2: 5.0, z1: -32, z2: -31.5, y: FLOOR_UP },
]

// ---------------------------------------------------------------------------
// Hiding spots
// ---------------------------------------------------------------------------
export const HIDE_SPOTS = [
  { id: 'wardrobe', name: 'wardrobe', room: 'bedroom', point: { x: -6.3, y: 1.1, z: 6.3 }, cam: { x: -6.3, y: 1.5, z: 6.82 }, yaw: 0 },
  { id: 'cabinet', name: 'cabinet', room: 'living', point: { x: 2.75, y: 1.1, z: -0.05 }, cam: { x: 2.75, y: 1.5, z: -0.64 }, yaw: Math.PI },
  { id: 'cupboard', name: 'root cellar cupboard', room: 'basement', point: { x: 1.98, y: -2.0, z: -12.5 }, cam: { x: 2.62, y: -1.5, z: -12.5 }, yaw: Math.PI / 2 },
  { id: 'wardrobe2', name: 'bedroom wardrobe', room: 'bedroom1', point: { x: -7.4, y: 4.1, z: -25.2 }, cam: { x: -7.4, y: 4.5, z: -25.55 }, yaw: 0 },
]

// ---------------------------------------------------------------------------
// Interactable items & inspectables
// ---------------------------------------------------------------------------
export const NOTES = [
  {
    id: 'letter',
    title: 'A Letter, Unsent',
    place: 'living',
    point: { x: 4.3, y: 0.56, z: 4.85 },
    sign: '— Margaret',
    body: [
      'Edmund —',
      'She still walks the hall at night. I hear her dress on the boards, back and forth, back and forth, from the front door to the window.',
      'I have hidden the key to the front door in the cellar where he kept his tools. If you ever read this, do not call out to her. Do not let her see you looking.',
      'The house will let you leave. It only asks that you understand what it kept.',
    ],
  },
  {
    id: 'diary',
    title: 'Lily’s Diary',
    place: 'bedroom',
    point: { x: -5.1, y: 0.68, z: -0.52 },
    sign: 'the last page',
    body: [
      'The doctor says I must stay in my room.',
      'Mother stands at the window for hours and never turns around. When I ask her to come to bed she says, “Not yet, my darling. He is coming up the lane.”',
      'Father took her dresses and locked them in the cellar cupboard. I heard him crying through the floor.',
      'If you are reading this, I am sorry she is still waiting for you.',
    ],
  },
  {
    id: 'ledger',
    title: 'The Doctor’s Ledger',
    place: 'hidden',
    point: { x: 6.6, y: -2.05, z: -12.2 },
    sign: 'October 14th',
    body: [
      'Patient: Mrs. E. Thorne, 34.',
      'Failure to accept the death of her daughter. She maintains the child is only sleeping above stairs, and that her husband climbs the lane each evening to fetch them.',
      'She has torn the mirrors from the walls. She describes a tall lady in the glass who will not leave her house.',
      'I have advised the husband to keep the doors locked and the windows dark. There is little more I can do. The house will keep her.',
    ],
  },
]

export const KEY_ITEM = { id: 'key', label: 'iron key', point: { x: 0.7, y: -2.0, z: -15.3 } }

export const BATTERIES = [
  { id: 'battery1', point: { x: 8.72, y: 0.9, z: 3.4 } },
  { id: 'battery2', point: { x: -3.82, y: -1.94, z: -15.28 } },
]

// Spectral pistol on the library reading table, and two caches of rounds.
export const GUN_PICKUP = { id: 'gun', point: { x: 1.45, y: 0.93, z: -36.2 } }
export const AMMO_PICKUPS = [
  { id: 'ammoKitchen', point: { x: 6.5, y: 0.98, z: -21.65 }, amount: 6 },
  { id: 'ammoBasement', point: { x: -0.7, y: -1.98, z: -15.3 }, amount: 6 },
  { id: 'ammoFoyer', point: { x: 4.55, y: 0.95, z: -10.9 }, amount: 6, nightmareOnly: true },
  { id: 'ammoUpper', point: { x: 4.2, y: 3.85, z: -24.85 }, amount: 6, nightmareOnly: true },
]
export const SPECTRAL_START_AMMO = 6
export const SPECTRAL_CAP = 12

export const INSPECTS = [
  { id: 'portrait', point: { x: 6.2, y: 1.95, z: 7.4 }, label: 'the portrait', line: 'A family portrait. Three faces, painted with unusual care. Someone has scratched out the mother’s eyes.' },
  { id: 'mirror', point: { x: -2.14, y: 1.55, z: 5.4 }, label: 'the mirror', line: 'A hairline crack runs through your reflection. For half a second, it does not move when you do.' },
  { id: 'gramophone', point: { x: 8.7, y: 1.12, z: 3.4 }, label: 'the gramophone', line: 'The needle is down. The record is still turning. It is making no sound.' },
  { id: 'doll', point: { x: -2.7, y: 0.92, z: 0.12 }, label: 'the doll', line: 'A porcelain doll, dressed for a funeral. Its lashes are wet.' },
  { id: 'staircase', point: { x: -4.05, y: 1.5, z: -10.3 }, label: 'the grand staircase', line: 'Ten generations of feet have worn the treads thin. The dust on the balustrade is undisturbed except for one handprint, very small.' },
  { id: 'foyerMirror', point: { x: 4.7, y: 1.85, z: -13.6 }, label: 'the hall mirror', line: 'The glass is silvered black with age. In it, the foyer stretches deeper than the house allows.' },
  { id: 'shrine', point: { x: 8.9, y: -2.08, z: -12.3 }, label: 'the wax shrine', line: 'Dozens of candles melted into one another around a child’s christening gown. None of them are lit, yet the wax is warm.' },
  { id: 'bathMirror', point: { x: 7.65, y: 4.75, z: -21.1 }, label: 'the bathroom mirror', line: 'Words have been scratched into the glass from the inside: SHE IS STILL UPSTAIRS.' },
]

// ---------------------------------------------------------------------------
// Lights (gameplay-flickerable). base is the intensity when fully alive.
// ---------------------------------------------------------------------------
export const LIGHTS = [
  { id: 'vest', type: 'point', pos: [0, 2.42, 9.3], color: '#ffab63', base: 1.45, distance: 7.5, decay: 2, fails: true, bulb: 'pendant' },
  { id: 'hallA', type: 'point', pos: [0, 2.55, 5.0], color: '#ffb673', base: 2.2, distance: 9, decay: 2, fails: true, bulb: 'pendant' },
  { id: 'hallB', type: 'point', pos: [0, 2.55, -2.6], color: '#ffb673', base: 1.7, distance: 8.5, decay: 2, fails: true, bulb: 'pendant' },
  { id: 'living', type: 'point', pos: [8.55, 1.78, 6.6], color: '#ffa85c', base: 1.6, distance: 8, decay: 2, fails: true, bulb: 'shade' },
  { id: 'fire', type: 'point', pos: [6.2, 0.35, 7.5], color: '#ff7a2a', base: 1.15, distance: 5, decay: 2, bulb: 'embers' },
  { id: 'bed', type: 'point', pos: [-5.24, 0.86, -0.55], color: '#ffab63', base: 1.15, distance: 5, decay: 2, fails: true, bulb: 'candle' },
  { id: 'landing', type: 'point', pos: [-3.4, 2.5, -2.1], color: '#ffc182', base: 1.4, distance: 6.5, decay: 2, fails: true, bulb: 'bulb' },
  { id: 'basement', type: 'point', pos: [-3.0, -1.18, -12.4], color: '#ffcf95', base: 2.0, distance: 9, decay: 2, fails: true, bulb: 'bulb' },
  // New rooms
  { id: 'foyer', type: 'point', pos: [0, 4.55, -12.6], color: '#ffbe7d', base: 2.7, distance: 14, decay: 2, fails: true, bulb: 'chandelier' },
  { id: 'galleryA', type: 'point', pos: [0, 2.5, -22.5], color: '#ffb673', base: 1.6, distance: 7.5, decay: 2, fails: true, bulb: 'pendant' },
  { id: 'galleryB', type: 'point', pos: [0, 2.5, -28.6], color: '#ffb673', base: 1.35, distance: 7.5, decay: 2, fails: true, bulb: 'pendant' },
  { id: 'dining', type: 'point', pos: [-7.2, 2.42, -22.3], color: '#ffb26c', base: 2.2, distance: 10, decay: 2, fails: true, bulb: 'chandelier' },
  { id: 'kitchen', type: 'point', pos: [6.6, 2.45, -23.3], color: '#ffc98e', base: 3.0, distance: 11.5, decay: 2, fails: true, bulb: 'pendant' },
  { id: 'libraryLamp', type: 'point', pos: [2.0, 1.28, -36.6], color: '#ffb069', base: 1.6, distance: 6.5, decay: 2, bulb: 'candle' },
  { id: 'libraryCeil', type: 'point', pos: [-2.6, 2.5, -36.4], color: '#ffc182', base: 1.35, distance: 8.5, decay: 2, fails: true, bulb: 'pendant' },
  { id: 'upperLanding', type: 'point', pos: [-1.6, 5.2, -16.7], color: '#ffbe7d', base: 1.9, distance: 9, decay: 2, fails: true, bulb: 'bulb' },
  { id: 'upperCorridor', type: 'point', pos: [0, 5.35, -25.5], color: '#ffb673', base: 1.5, distance: 9, decay: 2, fails: true, bulb: 'bulb' },
  { id: 'bed1', type: 'point', pos: [-6.6, 5.25, -22.0], color: '#ffbe7d', base: 1.8, distance: 9, decay: 2, fails: true, bulb: 'pendant' },
  { id: 'bed1Candle', type: 'point', pos: [-10.2, 3.86, -21.9], color: '#ffab63', base: 0.95, distance: 4.5, decay: 2, bulb: 'candle' },
  { id: 'bath', type: 'point', pos: [4.6, 4.62, -21.5], color: '#cfe8d8', base: 1.3, distance: 6.5, decay: 2, fails: true, bulb: 'bulb' },
  { id: 'bed2', type: 'point', pos: [6.5, 5.25, -28.3], color: '#ffbe7d', base: 1.65, distance: 9, decay: 2, fails: true, bulb: 'pendant' },
  { id: 'chamber', type: 'point', pos: [6.6, -0.95, -12.6], color: '#a9dcff', base: 3.2, distance: 10.5, decay: 2, bulb: 'candle' },
]

export const WINDOW_LIGHTS = [
  { id: 'winLiving', pos: [5.4, 2.5, -4.0], target: [5.0, 0.4, 2.4], color: '#9fd9f2', base: 26, angle: 0.5, penumbra: 0.9, distance: 16, decay: 1.3 },
  { id: 'winLivingE', pos: [12.4, 2.4, 3.4], target: [5.6, 0.4, 4.0], color: '#9fd9f2', base: 15, angle: 0.52, penumbra: 0.9, distance: 14, decay: 1.3 },
  { id: 'winBed', pos: [-12.2, 2.4, 3.4], target: [-5.0, 0.4, 4.2], color: '#9fd9f2', base: 26, angle: 0.5, penumbra: 0.9, distance: 15, decay: 1.3 },
  { id: 'winFoyer', pos: [-8.8, 3.3, -14.8], target: [0.5, 0.5, -12.4], color: '#9fd9f2', base: 36, angle: 0.5, penumbra: 0.9, distance: 21, decay: 1.3 },
  { id: 'winDining', pos: [-16.8, 2.8, -22.7], target: [-7.0, 0.5, -22.2], color: '#9fd9f2', base: 26, angle: 0.5, penumbra: 0.9, distance: 17, decay: 1.3 },
  { id: 'winLibrary', pos: [-0.4, 3.4, -44.8], target: [0.6, 0.4, -36.5], color: '#9fd9f2', base: 34, angle: 0.5, penumbra: 0.9, distance: 19, decay: 1.3 },
  { id: 'winKitchen', pos: [6.8, 2.9, -30.2], target: [6.8, 0.6, -22.0], color: '#9fd9f2', base: 20, angle: 0.5, penumbra: 0.9, distance: 15, decay: 1.3 },
  { id: 'winBed1', pos: [-6.0, 6.6, -30.6], target: [-6.4, 3.6, -22.0], color: '#9fd9f2', base: 24, angle: 0.5, penumbra: 0.9, distance: 16, decay: 1.3 },
  { id: 'winBed2', pos: [6.6, 6.7, -36.2], target: [6.8, 3.6, -28.3], color: '#9fd9f2', base: 22, angle: 0.5, penumbra: 0.9, distance: 15, decay: 1.3 },
]

// ---------------------------------------------------------------------------
// Navigation graph (waypoints) across all three levels. Each node stores its
// floor height; edges pass through doorways (the ghost opens doors itself)
// and stair flights connect the levels.
// ---------------------------------------------------------------------------
const NAV_NODE_LIST = {
  // entrance hall
  h0: [0, 10.3, 0], h1: [0, 8.3, 0], h2: [0, 6.5, 0], h3: [0, 5.0, 0], h4: [0, 3.9, 0], h5: [0, 2.0, 0],
  h6: [0, 0.0, 0], h7: [0, -2.0, 0], h8: [0, -4.0, 0], h9: [0, -6.0, 0], h10: [0, -7.6, 0],
  // living room
  l0: [2.6, 3.9, 0], l1: [4.35, 3.7, 0], l2: [6.6, 3.9, 0], l3: [6.6, 6.3, 0], l4: [2.65, 5.4, 0], l5: [4.35, 5.7, 0],
  // nursery
  b0: [-2.65, 3.3, 0], b1: [-4.3, 3.4, 0], b2: [-6.4, 3.3, 0], b3: [-6.4, 5.5, 0], b4: [-8.5, 4.9, 0], b5: [-4.2, 5.6, 0], b6: [-8.5, 6.4, 0], b7: [-3.6, 1.3, 0],
  // cellar stairs
  s0: [-2.6, -2.0, 0], s1: [-4.1, -2.1, 0], s2: [-3.4, -4.3, -0.71], s3: [-3.4, -7.4, -2.4], s4: [-3.4, -9.8, -3],
  // basement storage room
  c1: [-3.4, -11.2, -3], c2: [-3.6, -13.2, -3], c3: [-6.4, -12.9, -3], c4: [-8.0, -12.0, -3], c5: [-0.8, -13.6, -3],
  c6: [0.9, -13.0, -3], c7: [1.8, -13.2, -3], c8: [-4.6, -14.4, -3], c9: [2.1, -15.2, -3],
  // hidden chamber
  hc0: [4.4, -15.1, -3], hc1: [5.5, -13.6, -3], hc2: [5.5, -10.2, -3], hc3: [8.0, -10.2, -3], hc4: [8.0, -13.7, -3], hc5: [6.8, -14.7, -3],
  // grand foyer & grand staircase
  f0: [0, -9.7, 0], f1: [0, -13.2, 0], f2: [0, -17.3, 0], fsb: [-4.05, -9.3, 0],
  fs0: [-4.05, -10.7, 0.31], fs1: [-4.05, -12.6, 1.5], fs2: [-4.05, -14.6, 2.75],
  // long gallery
  cr0: [0, -19.8, 0], cr1: [0, -22.5, 0], cr2: [0, -25.0, 0], cr3: [0, -27.2, 0], cr4: [0, -29.2, 0], cr5: [0, -31.0, 0],
  // dining room
  d0: [-2.9, -22.5, 0], d1: [-4.4, -22.5, 0], d2: [-4.6, -20.0, 0], d3: [-8.2, -20.0, 0], d4: [-11.4, -20.4, 0], d5: [-11.6, -22.5, 0], d6: [-11.4, -24.8, 0], d7: [-8.2, -24.8, 0], d8: [-4.6, -24.8, 0],
  // kitchen
  k0: [2.9, -22.5, 0], k1: [4.6, -22.5, 0], k2: [4.6, -20.0, 0], k3: [7.2, -19.9, 0], k4: [9.6, -19.9, 0], k5: [9.9, -23.2, 0], k6: [6.5, -24.4, 0], k7: [4.6, -24.4, 0],
  // library
  lib0: [0, -33.9, 0], libW: [-3.2, -34.2, 0], libNW: [-3.8, -37.6, 0], libN: [-1.2, -38.5, 0], libNE: [1.9, -38.5, 0], libE: [3.7, -37.0, 0], libSE: [3.7, -33.9, 0],
  // upper landing & corridor (first floor)
  ul0: [-4.05, -15.7, 3], ul1: [-1.8, -16.4, 3], ul2: [0, -17.3, 3], ulb: [2.6, -16.0, 3],
  uc0: [0, -19.9, 3], uc1: [0, -22.5, 3], uc2: [0, -25.4, 3], uc3: [0, -28.7, 3], uc4: [0, -30.9, 3],
  // master bedroom
  ub1_0: [-3.0, -22.5, 3], ub1_1: [-6.4, -22.5, 3], ub1_2: [-9.2, -23.9, 3], ub1_3: [-9.2, -19.7, 3], ub1_4: [-12.2, -19.5, 3], ub1_5: [-6.6, -19.6, 3],
  // bathroom
  bat0: [2.9, -21.9, 3], bat1: [3.3, -20.4, 3], bat2: [5.6, -20.3, 3], bat3: [5.6, -22.6, 3],
  // second bedroom
  ub2_0: [2.9, -28.7, 3], ub2_1: [4.7, -28.6, 3], ub2_2: [6.0, -26.3, 3], ub2_3: [9.6, -26.2, 3], ub2_4: [10.55, -30.8, 3], ub2_4b: [10.55, -28.9, 3], ub2_5: [8.6, -28.0, 3], ub2_6: [5.6, -30.8, 3],
}

const NAV_EDGE_LIST = [
  // hall
  ['h0', 'h1'], ['h1', 'h2'], ['h2', 'h3'], ['h3', 'h4'], ['h4', 'h5'], ['h5', 'h6'], ['h6', 'h7'], ['h7', 'h8'], ['h8', 'h9'], ['h9', 'h10'],
  // living
  ['h4', 'l0'], ['l0', 'l1'], ['l1', 'l2'], ['l2', 'l3'], ['l0', 'l4'], ['l4', 'l5'], ['l5', 'l3'],
  // nursery
  ['h4', 'b0'], ['b0', 'b1'], ['b1', 'b2'], ['b1', 'b5'], ['b2', 'b3'], ['b3', 'b4'], ['b4', 'b6'], ['b3', 'b6'], ['b1', 'b7'], ['b0', 'b7'],
  // cellar stairs & basement
  ['h7', 's0'], ['s0', 's1'], ['s0', 's2'], ['s2', 's3'], ['s3', 's4'],
  ['s4', 'c1'], ['c1', 'c2'], ['c1', 'c3'], ['c3', 'c4'], ['c3', 'c8'], ['c8', 'c2'], ['c8', 'c5'], ['c2', 'c5'], ['c2', 'c6'], ['c6', 'c7'], ['c7', 'c1'], ['s4', 'c5'],
  ['c6', 'c9'], ['c9', 'hc0'], ['hc0', 'hc1'], ['hc1', 'hc2'], ['hc2', 'hc3'], ['hc3', 'hc4'], ['hc4', 'hc5'], ['hc5', 'hc0'],
  // foyer & grand staircase
  ['h10', 'f0'], ['f0', 'f1'], ['f1', 'f2'], ['f0', 'fsb'], ['fsb', 'fs0'], ['fs0', 'fs1'], ['fs1', 'fs2'], ['fs2', 'ul0'],
  ['f2', 'cr0'],
  // gallery
  ['cr0', 'cr1'], ['cr1', 'cr2'], ['cr2', 'cr3'], ['cr3', 'cr4'], ['cr4', 'cr5'], ['cr5', 'lib0'],
  // dining
  ['cr1', 'd0'], ['d0', 'd1'], ['d1', 'd2'], ['d2', 'd3'], ['d3', 'd4'], ['d4', 'd5'], ['d5', 'd6'], ['d6', 'd7'], ['d7', 'd8'], ['d8', 'd1'],
  // kitchen
  ['cr1', 'k0'], ['k0', 'k1'], ['k1', 'k2'], ['k2', 'k3'], ['k3', 'k4'], ['k4', 'k5'], ['k5', 'k6'], ['k6', 'k7'], ['k7', 'k1'],
  // library
  ['lib0', 'libW'], ['libW', 'libNW'], ['libNW', 'libN'], ['libN', 'libNE'], ['libNE', 'libE'], ['libE', 'libSE'], ['libSE', 'lib0'],
  // upper landing & corridor
  ['ul0', 'ul1'], ['ul1', 'ul2'], ['ul1', 'ulb'], ['ul2', 'ulb'], ['ul2', 'uc0'],
  ['uc0', 'uc1'], ['uc1', 'uc2'], ['uc2', 'uc3'], ['uc3', 'uc4'],
  // master bedroom
  ['uc1', 'ub1_0'], ['ub1_0', 'ub1_1'], ['ub1_1', 'ub1_2'], ['ub1_2', 'ub1_3'], ['ub1_3', 'ub1_4'], ['ub1_4', 'ub1_5'], ['ub1_5', 'ub1_1'],
  // bathroom
  ['uc1', 'bat0'], ['bat0', 'bat1'], ['bat1', 'bat2'], ['bat2', 'bat3'], ['bat3', 'bat0'],
  // second bedroom
  ['uc3', 'ub2_0'], ['ub2_0', 'ub2_1'], ['ub2_1', 'ub2_2'], ['ub2_2', 'ub2_3'], ['ub2_3', 'ub2_4b'], ['ub2_4b', 'ub2_4'], ['ub2_4b', 'ub2_5'], ['ub2_5', 'ub2_6'], ['ub2_6', 'ub2_0'],
]

export const NAV_NODES = Object.fromEntries(Object.entries(NAV_NODE_LIST).map(([id, [x, z, y]]) => [id, { id, x, z, y }]))
export const NAV_EDGES = NAV_EDGE_LIST

const NAV_ADJ = {}
for (const [a, b] of NAV_EDGE_LIST) {
  ;(NAV_ADJ[a] ||= []).push(b)
  ;(NAV_ADJ[b] ||= []).push(a)
}

// Vantage points where the ghost likes to stand (all levels).
export const VANTAGES = [
  'h10', 'h9', 'h8', 'h4', 'h2', 'h1', 'l3', 'l2', 'b6', 'b4', 's0', 's2', 'c7', 'c4', 'c1',
  'f1', 'f2', 'cr2', 'cr4', 'd1', 'd3', 'd7', 'k1', 'k3', 'k5', 'libW', 'libN', 'libSE',
  'ulb', 'uc1', 'uc3', 'ub1_1', 'ub1_4', 'bat2', 'ub2_2', 'ub2_4', 'hc2', 'hc4',
]

// ---------------------------------------------------------------------------
// Visual floors & ceilings for House.jsx
// ---------------------------------------------------------------------------
export const FLOORS_VISUAL = [
  { id: 'hall', x1: -1.8, x2: 1.8, z1: -8.5, z2: 11.5, y: 0, tex: 'woodFloor', color: '#ab9c90', tile: 2.9 },
  { id: 'living', x1: 1.8, x2: 9.2, z1: -1, z2: 8, y: 0, tex: 'woodFloor', color: '#a2948a', tile: 2.9 },
  { id: 'bedroom', x1: -9.2, x2: -1.8, z1: -1, z2: 7.5, y: 0, tex: 'woodFloor', color: '#a0928a', tile: 2.9 },
  { id: 'landing', x1: -5.0, x2: -1.8, z1: -3, z2: -1, y: 0, tex: 'woodFloor', color: '#95887f', tile: 2.9 },
  { id: 'foyer', x1: -5, x2: 5, z1: -18.5, z2: -8.5, y: 0, tex: 'woodFloor', color: '#9a8a7e', tile: 2.6 },
  { id: 'corridor', x1: -1.6, x2: 1.6, z1: -32, z2: -18.5, y: 0, tex: 'woodFloor', color: '#97897f', tile: 2.9 },
  { id: 'dining', x1: -13, x2: -1.6, z1: -26, z2: -18.5, y: 0, tex: 'woodFloor', color: '#9d8c80', tile: 2.9 },
  { id: 'kitchen', x1: 1.6, x2: 11.6, z1: -26, z2: -18.5, y: 0, tex: 'concrete', color: '#a8a39a', tile: 3.2 },
  { id: 'library', x1: -5.6, x2: 5.6, z1: -40, z2: -32, y: 0, tex: 'woodFloor', color: '#8f8077', tile: 2.9 },
  { id: 'upperLanding', x1: -5, x2: 5, z1: -18.5, z2: -15.0, y: FLOOR_UP, tex: 'woodFloor', color: '#9c8c81', tile: 2.9 },
  { id: 'upperCorridor', x1: -1.6, x2: 1.6, z1: -32, z2: -18.5, y: FLOOR_UP, tex: 'woodFloor', color: '#97897f', tile: 2.9 },
  { id: 'bedroom1', x1: -13, x2: -1.6, z1: -26, z2: -18.5, y: FLOOR_UP, tex: 'woodFloor', color: '#a2948a', tile: 2.9 },
  { id: 'bathroom', x1: 1.6, x2: 7.8, z1: -24.6, z2: -18.5, y: FLOOR_UP, tex: 'concrete', color: '#94a1a1', tile: 1.7 },
  { id: 'bedroom2', x1: 1.6, x2: 11.6, z1: -32, z2: -24.6, y: FLOOR_UP, tex: 'woodFloor', color: '#a0928a', tile: 2.9 },
  { id: 'basement', x1: -9.5, x2: 3.0, z1: -16, z2: -8.5, y: BASE_Y, tex: 'concrete', color: '#a8b2b2', tile: 3.6 },
  { id: 'hidden', x1: 3.0, x2: 9.5, z1: -16, z2: -8.5, y: BASE_Y, tex: 'concrete', color: '#8d9a9e', tile: 3.2 },
]

export const CEILINGS_VISUAL = [
  { id: 'hall', x1: -1.8, x2: 1.8, z1: -8.5, z2: 11.5, y: 2.985, mat: 'ceiling' },
  { id: 'living', x1: 1.8, x2: 9.2, z1: -1, z2: 8, y: 2.985, mat: 'ceiling' },
  { id: 'bedroom', x1: -9.2, x2: -1.8, z1: -1, z2: 7.5, y: 2.985, mat: 'ceiling' },
  { id: 'landingTop', x1: -5.0, x2: -1.8, z1: -3, z2: -1, y: 2.985, mat: 'ceiling' },
  { id: 'corridor', x1: -1.6, x2: 1.6, z1: -32, z2: -18.5, y: 2.92, mat: 'ceiling' },
  { id: 'dining', x1: -13, x2: -1.6, z1: -26, z2: -18.5, y: 2.92, mat: 'ceiling' },
  { id: 'kitchen', x1: 1.6, x2: 11.6, z1: -26, z2: -18.5, y: 2.92, mat: 'ceiling' },
  { id: 'library', x1: -5.6, x2: 5.6, z1: -40, z2: -32, y: 2.92, mat: 'ceiling' },
  { id: 'foyerHigh', x1: -5, x2: 5, z1: -18.5, z2: -8.5, y: ROOF_H, mat: 'ceiling' },
  { id: 'upperCorridor', x1: -1.6, x2: 1.6, z1: -32, z2: -18.5, y: ROOF_H, mat: 'ceiling' },
  { id: 'bedroom1', x1: -13, x2: -1.6, z1: -26, z2: -18.5, y: ROOF_H, mat: 'ceiling' },
  { id: 'bathroom', x1: 1.6, x2: 7.8, z1: -24.6, z2: -18.5, y: ROOF_H, mat: 'ceiling' },
  { id: 'bedroom2', x1: 1.6, x2: 11.6, z1: -32, z2: -24.6, y: ROOF_H, mat: 'ceiling' },
  { id: 'basement', x1: -9.5, x2: 3.0, z1: -16, z2: -8.5, y: -0.2, mat: 'ceilingDark' },
  { id: 'hidden', x1: 3.0, x2: 9.5, z1: -16, z2: -8.5, y: -0.2, mat: 'ceilingDark' },
]

// ---------------------------------------------------------------------------
// Wall piece generation for rendering
// ---------------------------------------------------------------------------
function makeWallPieces() {
  const pieces = []
  for (const w of WALLS) {
    if (w.collideOnly) continue
    const gaps = [...(w.gaps || [])].sort((a, b) => a.from - b.from)
    const spans = []
    const full = []
    let cur = w.from
    const spanZ = (a, b, y0, y1, kind) => {
      if (b - a < 0.02 || y1 - y0 < 0.02) return
      const isZ = w.axis === 'z'
      const len = b - a
      spans.push({
        id: `${w.id}-${kind}-${a.toFixed(2)}-${y0.toFixed(2)}`,
        wall: w.id,
        axis: w.axis,
        pos: isZ ? [w.at, (y0 + y1) / 2, (a + b) / 2] : [(a + b) / 2, (y0 + y1) / 2, w.at],
        size: isZ ? [WALL_T, y1 - y0, len] : [len, y1 - y0, WALL_T],
        matPos: w.matPos,
        matNeg: w.matNeg,
        y0,
        y1,
      })
      if (kind === 'full') full.push([a, b])
    }
    for (const g of gaps) {
      spanZ(cur, g.from, w.y0, w.y1, 'full')
      if (g.type === 'door') {
        spanZ(g.from, g.to, Math.min(w.y1, w.y0 + DOOR_H), w.y1, 'lintel')
      } else if (g.type === 'window') {
        spanZ(g.from, g.to, w.y0, g.y0, 'sill')
        spanZ(g.from, g.to, g.y1, w.y1, 'head')
      }
      cur = g.to
    }
    spanZ(cur, w.to, w.y0, w.y1, 'full')
    pieces.push(...spans)

    // Wainscot panels on the requested sides of full-height spans.
    for (const side of w.wain || []) {
      const dir = side === 'pos' ? 1 : -1
      for (const [a, b] of full) {
        if (w.y1 - w.y0 < 1.8) continue
        // Tuck inner face 8mm inside the wall and project outer face 28mm
        // proud on the intended side (`dir`) so neither face is coplanar with the wall.
        const off = (WALL_T / 2 + 0.01) * dir
        const h = Math.min(1.08, w.y1 - w.y0)
        const isZ = w.axis === 'z'
        pieces.push({
          id: `${w.id}-wain-${side}-${a.toFixed(2)}`,
          wainscot: true,
          wall: w.id,
          pos: isZ ? [w.at + off, w.y0 + h / 2 + 0.01, (a + b) / 2] : [(a + b) / 2, w.y0 + h / 2 + 0.01, w.at + off],
          size: isZ ? [0.036, h, b - a - 0.02] : [b - a - 0.03, h, 0.036],
        })
      }
    }
  }
  return pieces
}

export const WALL_PIECES = makeWallPieces()

// ---------------------------------------------------------------------------
// Collision segments (walls without door gaps; windows and rails stay solid)
// ---------------------------------------------------------------------------
function makeSegments() {
  const segs = []
  for (const w of WALLS) {
    const gaps = [...(w.gaps || [])].filter((g) => g.type === 'door').sort((a, b) => a.from - b.from)
    let cur = w.from
    for (const g of gaps) {
      if (g.from - cur > 0.02) segs.push(segFor(w, cur, g.from))
      cur = g.to
    }
    if (w.to - cur > 0.02) segs.push(segFor(w, cur, w.to))
  }
  return segs
}

function segFor(w, a, b) {
  const base = { y0: w.y0, y1: w.y1, wall: w.id }
  return w.axis === 'z'
    ? { ...base, x1: w.at, z1: a, x2: w.at, z2: b }
    : { ...base, x1: a, z1: w.at, x2: b, z2: w.at }
}

export const SEGMENTS = makeSegments()

const TALL_BOXES = BOXES.filter((b) => b.tall)

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

function boxBase(b) {
  return b.y ?? 0
}

function pushOutOfSegment(p, s, r) {
  const vx = s.x2 - s.x1
  const vz = s.z2 - s.z1
  const l2 = vx * vx + vz * vz
  let t = l2 > 0 ? ((p.x - s.x1) * vx + (p.z - s.z1) * vz) / l2 : 0
  t = Math.max(0, Math.min(1, t))
  const cx = s.x1 + vx * t
  const cz = s.z1 + vz * t
  let dx = p.x - cx
  let dz = p.z - cz
  const d2 = dx * dx + dz * dz
  if (d2 >= r * r) return
  let d = Math.sqrt(d2)
  if (d < 1e-5) {
    const len = Math.sqrt(l2) || 1
    dx = -vz / len
    dz = vx / len
    d = 1e-5
  }
  const push = r - d
  p.x += (dx / d) * push
  p.z += (dz / d) * push
}

function pushOutOfBox(p, b, r) {
  const cx = Math.max(b.x1, Math.min(b.x2, p.x))
  const cz = Math.max(b.z1, Math.min(b.z2, p.z))
  let dx = p.x - cx
  let dz = p.z - cz
  const d2 = dx * dx + dz * dz
  if (d2 >= r * r) return
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2)
    p.x += (dx / d) * (r - d)
    p.z += (dz / d) * (r - d)
    return
  }
  const left = p.x - b.x1
  const right = b.x2 - p.x
  const top = p.z - b.z1
  const bottom = b.z2 - p.z
  const m = Math.min(left, right, top, bottom)
  if (m === left) p.x = b.x1 - r
  else if (m === right) p.x = b.x2 + r
  else if (m === top) p.z = b.z1 - r
  else p.z = b.z2 + r
}

/**
 * Resolve a circle (x, z, r) at floor height `refY` against walls, closed doors
 * and furniture on that level.
 */
export function resolveCircle(x, z, r, doorStates, refY = 0) {
  const p = { x, z }
  const wallR = r + 0.06
  const bodyLo = refY + 0.18
  const bodyHi = refY + 1.55
  for (let iter = 0; iter < 3; iter++) {
    for (const s of SEGMENTS) {
      if (s.y1 <= bodyLo || s.y0 >= bodyHi) continue
      pushOutOfSegment(p, s, wallR)
    }
    for (const b of BOXES) {
      if (Math.abs(boxBase(b) - refY) > 1.3) continue
      pushOutOfBox(p, b, r + 0.02)
    }
    if (doorStates) {
      for (const d of DOORS) {
        const open = doorStates[d.id] ?? 0
        if (open >= 0.5) continue
        const dy = d.y ?? 0
        if (dy > refY + 1.4 || dy + 2.05 < bodyLo) continue
        pushOutOfSegment(p, doorSegment(d, open), r + 0.04)
      }
    }
  }
  return p
}

export function circleBlocked(x, z, r, doorStates, refY = 0) {
  const p = resolveCircle(x, z, r, doorStates, refY)
  return Math.abs(p.x - x) > 1e-4 || Math.abs(p.z - z) > 1e-4
}

// ---------------------------------------------------------------------------
// 2D segment intersection / line of sight
// ---------------------------------------------------------------------------
function cross(ax, az, bx, bz, cx, cz) {
  return (bx - ax) * (cz - az) - (bz - az) * (cx - ax)
}

function segsCross(a, b) {
  const d1 = cross(b.x1, b.z1, b.x2, b.z2, a.x1, a.z1)
  const d2 = cross(b.x1, b.z1, b.x2, b.z2, a.x2, a.z2)
  const d3 = cross(a.x1, a.z1, a.x2, a.z2, b.x1, b.z1)
  const d4 = cross(a.x1, a.z1, a.x2, a.z2, b.x2, b.z2)
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
}

function segHitsBox(s, b) {
  let t0 = 0
  let t1 = 1
  const dx = s.x2 - s.x1
  const dz = s.z2 - s.z1
  const p = [-dx, dx, -dz, dz]
  const q = [s.x1 - b.x1, b.x2 - s.x1, s.z1 - b.z1, b.z2 - s.z1]
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false
    } else {
      const r = q[i] / p[i]
      if (p[i] < 0) t0 = Math.max(t0, r)
      else t1 = Math.min(t1, r)
      if (t0 > t1) return false
    }
  }
  return true
}

/**
 * Line of sight between two floor positions. `opts.ay` / `opts.by` are the
 * floor heights of each point (defaults to floorY at those coordinates).
 */
export function hasLOS(ax, az, bx, bz, doorStates, opts = {}) {
  const ay = opts.ay ?? floorY(ax, az, opts.ayRef ?? 0)
  const by = opts.by ?? floorY(bx, bz, opts.byRef ?? 0)
  if (!opts.ignoreLevels && Math.abs(ay - by) > 0.95) return false
  const eye = opts.eye ?? 1.4
  const eA = ay + eye
  const eB = by + eye
  const lo = Math.min(eA, eB) - 0.15
  const hi = Math.max(eA, eB) + 0.15
  const s = { x1: ax, z1: az, x2: bx, z2: bz }
  for (const seg of SEGMENTS) {
    if (seg.y1 <= lo || seg.y0 >= hi) continue
    if (segsCross(s, seg)) return false
  }
  if (!opts.ignoreDoors && doorStates) {
    for (const d of DOORS) {
      const open = doorStates[d.id] ?? 0
      if (open >= 0.4) continue
      const dy = d.y ?? 0
      if (dy + 2.05 <= lo || dy >= hi) continue
      if (segsCross(s, doorSegment(d, open))) return false
    }
  }
  for (const b of TALL_BOXES) {
    const by0 = boxBase(b)
    if (by0 + 2.4 <= lo || by0 >= hi) continue
    if (segHitsBox(s, b)) return false
  }
  return true
}

export const raySegHitsBox = segHitsBox

/**
 * Distance along a 3D ray to the first blocking wall, closed door or tall
 * piece of furniture (up to maxDist). Returns maxDist when nothing blocks.
 * Used by the spectral pistol so shots cannot pass through walls.
 */
export function rayBlockDistance(ox, oy, oz, dx, dy, dz, maxDist, doorStates) {
  let best = maxDist
  const check2D = (x1, z1, x2, z2, y0, y1) => {
    const vx = x2 - x1
    const vz = z2 - z1
    const denom = dx * vz - dz * vx
    if (Math.abs(denom) < 1e-7) return
    const t = ((x1 - ox) * vz - (z1 - oz) * vx) / denom
    if (t < 0.05 || t >= best) return
    const u = ((x1 - ox) * dz - (z1 - oz) * dx) / denom
    if (u < 0 || u > 1) return
    const y = oy + dy * t
    if (y < y0 || y > y1) return
    best = t
  }
  for (const seg of SEGMENTS) check2D(seg.x1, seg.z1, seg.x2, seg.z2, seg.y0, seg.y1)
  if (doorStates) {
    for (const d of DOORS) {
      const open = doorStates[d.id] ?? 0
      if (open >= 0.5) continue
      const s = doorSegment(d, open)
      check2D(s.x1, s.z1, s.x2, s.z2, s.y0, s.y1)
    }
  }
  for (const b of TALL_BOXES) {
    const by0 = boxBase(b)
    // Slab test in xz (Liang–Barsky on the 2D ray), then verify height.
    let t0 = 0
    let t1 = best
    let ok = true
    const axes = [
      [-dx, ox - b.x1], [dx, b.x2 - ox],
      [-dz, oz - b.z1], [dz, b.z2 - oz],
    ]
    for (const [p, q] of axes) {
      if (Math.abs(p) < 1e-7) {
        if (q < 0) { ok = false; break }
        continue
      }
      const r = q / p
      if (p < 0) t0 = Math.max(t0, r)
      else t1 = Math.min(t1, r)
      if (t0 > t1) { ok = false; break }
    }
    if (!ok) continue
    const yA = oy + dy * t0
    const yB = oy + dy * t1
    if (Math.max(yA, yB) < by0 || Math.min(yA, yB) > by0 + 2.4) continue
    if (t0 > 0.05) best = Math.min(best, t0)
  }
  return best
}

// ---------------------------------------------------------------------------
// Navigation helpers
// ---------------------------------------------------------------------------
export function nearestNode(x, z, refY = 0) {
  let best = 'h0'
  let bd = Infinity
  for (const id in NAV_NODES) {
    const n = NAV_NODES[id]
    const d = (n.x - x) ** 2 + (n.z - z) ** 2 + ((n.y ?? 0) - refY) ** 2 * 6
    if (d < bd) {
      bd = d
      best = id
    }
  }
  return best
}

function dijkstra(fromId, toId) {
  const dist = { [fromId]: 0 }
  const prev = {}
  const open = new Set([fromId])
  const done = new Set()
  while (open.size) {
    let cur = null
    let cd = Infinity
    for (const id of open) {
      if ((dist[id] ?? Infinity) < cd) {
        cd = dist[id]
        cur = id
      }
    }
    if (cur === null) break
    open.delete(cur)
    done.add(cur)
    if (cur === toId) break
    for (const nb of NAV_ADJ[cur] || []) {
      if (done.has(nb)) continue
      const a = NAV_NODES[cur]
      const b = NAV_NODES[nb]
      const nd = cd + Math.hypot(a.x - b.x, a.z - b.z, (a.y ?? 0) - (b.y ?? 0))
      if (nd < (dist[nb] ?? Infinity)) {
        dist[nb] = nd
        prev[nb] = cur
        open.add(nb)
      }
    }
  }
  if (!(toId in dist)) return null
  const path = []
  let cur = toId
  while (cur) {
    path.unshift(cur)
    cur = prev[cur]
  }
  return path
}

const STAIR_BOXES = [
  { x1: STAIR_X1 - 0.1, x2: STAIR_X2 + 0.1, z1: STAIR_BOTTOM_Z - 0.2, z2: -1.0 },
  { x1: G_STAIR_X1 - 0.1, x2: G_STAIR_X2 + 0.1, z1: G_STAIR_Z_TOP - 0.4, z2: G_STAIR_Z_BOTTOM + 0.4 },
]

function onSameStair(ax, az, bx, bz) {
  return STAIR_BOXES.some(
    (s) =>
      ax >= s.x1 && ax <= s.x2 && az >= s.z1 && az <= s.z2 &&
      bx >= s.x1 && bx <= s.x2 && bz >= s.z1 && bz <= s.z2,
  )
}

function navLOS(ax, az, ay, bx, bz, by) {
  if (Math.abs(ay - by) > 0.7 && !onSameStair(ax, az, bx, bz)) return false
  if (!hasLOS(ax, az, bx, bz, null, { ignoreDoors: true, ignoreLevels: true, ay, by, eye: 0.9 })) return false
  // Keep paths clear of bulky furniture too.
  if (Math.abs(ax - bx) + Math.abs(az - bz) > 30) return false
  const s = { x1: ax, z1: az, x2: bx, z2: bz }
  for (const b of BOXES) {
    if (Math.abs(boxBase(b) - ay) > 1.3) continue
    if (segHitsBox(s, b)) return false
  }
  return true
}

/**
 * Path between two world points across the nav graph (any level), smoothed
 * with nav line-of-sight. Doors are treated as passable.
 */
export function findPath(fromX, fromZ, toX, toZ, fromY = 0, toY = 0) {
  const a = nearestNode(fromX, fromZ, fromY)
  const b = nearestNode(toX, toZ, toY)
  const ids = dijkstra(a, b) || [a]
  const raw = ids.map((id) => ({ x: NAV_NODES[id].x, z: NAV_NODES[id].z, y: NAV_NODES[id].y ?? 0 }))
  const out = []
  let anchor = { x: fromX, z: fromZ, y: fromY }
  let i = 0
  while (i < raw.length) {
    let j = raw.length - 1
    while (j > i && !navLOS(anchor.x, anchor.z, anchor.y, raw[j].x, raw[j].z, raw[j].y)) j--
    out.push(raw[j])
    anchor = raw[j]
    i = j + 1
  }
  const dest = { x: toX, z: toZ, y: toY }
  const last = out.length ? out[out.length - 1] : { x: fromX, z: fromZ, y: fromY }
  if (navLOS(last.x, last.z, last.y, dest.x, dest.z, dest.y)) {
    if (Math.hypot(last.x - toX, last.z - toZ) > 0.3) out.push(dest)
  } else {
    const n = NAV_NODES[b]
    if (Math.hypot(last.x - n.x, last.z - n.z) > 0.3) out.push({ x: n.x, z: n.z, y: n.y ?? 0 })
  }
  return out
}

export function yawTo(fromX, fromZ, toX, toZ) {
  return Math.atan2(-(toX - fromX), -(toZ - fromZ))
}

export function angleDelta(a, b) {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return d
}
