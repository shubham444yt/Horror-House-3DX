// Ghost AI: idle → stalking → investigating → chasing → cooldown.
// Uses line of sight, distance, noise and nav-graph pathfinding.
import { runtime } from './runtime'
import { audio } from './audio'
import {
  DOORS, GHOST_RADIUS, NAV_NODES, VANTAGES, floorY, hasLOS, findPath, yawTo, angleDelta, resolveCircle, doorPoint,
} from './plan'

const CHASE_SPEED = 3.9
const INVESTIGATE_SPEED = 2.15
const PEEK_TIMES = 0.95

function doorMap() {
  const m = {}
  for (const id in runtime.doors) m[id] = runtime.doors[id].open
  return m
}

export function soundPan(x, z) {
  const p = runtime.player
  const dx = x - p.x
  const dz = z - p.z
  const rx = Math.cos(p.yaw)
  const rz = -Math.sin(p.yaw)
  const d = Math.hypot(dx, dz) || 1
  return Math.max(-1, Math.min(1, (dx * rx + dz * rz) / d))
}

export function ghostDist() {
  const g = runtime.ghost
  const p = runtime.player
  return Math.hypot(g.x - p.x, g.z - p.z)
}

export function isPlayerLookingAtGhost(coneDeg = 30, maxDist = 18) {
  const g = runtime.ghost
  const p = runtime.player
  if (!g.visible && g.opacity < 0.1) return false
  const dx = g.x - p.x
  const dz = g.z - p.z
  const dist = Math.hypot(dx, dz)
  if (dist > maxDist || dist < 0.01) return false
  const fx = -Math.sin(p.yaw)
  const fz = -Math.cos(p.yaw)
  const dot = (dx * fx + dz * fz) / dist
  if (dot < Math.cos((coneDeg * Math.PI) / 180)) return false
  return hasLOS(p.x, p.z, g.x, g.z, runtime.doors, { ay: p.floor, by: g.y })
}

const FAR_NODES = ['c1', 'c4', 'c8', 's3', 'b6', 'b4', 'l3', 'f1', 'cr4', 'libN', 'ulb', 'uc2', 'ub1_4', 'ub2_4', 'hc2']

function setState(state) {
  const g = runtime.ghost
  g.state = state
  g.stateTime = 0
}

function farNodeFromPlayer(minDist = 10) {
  const p = runtime.player
  let best = 'c1'
  let bd = -1
  for (const id of FAR_NODES) {
    const n = NAV_NODES[id]
    if (!n) continue
    const d = Math.hypot(n.x - p.x, n.z - p.z)
    if (d > bd && d >= minDist) {
      bd = d
      best = id
    }
  }
  return NAV_NODES[best]
}

export function ghostCooldown(min = 8, max = 14) {
  const g = runtime.ghost
  if (g.hp <= 0) return
  setState('cooldown')
  g.cooldownT = min + Math.random() * (max - min)
  g.targetOpacity = 0
  g.visible = true
  g.hiddenCaught = false
  g.catchT = 0
  g.path = []
  g.pathIdx = 0
}

export function ghostSpawnStalk(opts = {}) {
  const g = runtime.ghost
  const p = runtime.player
  if (g.hp <= 0 || g.state === 'dying' || g.state === 'dead') return
  const forcedNode = opts.node
  let picked = null
  let bestScore = -Infinity
  for (const id of VANTAGES) {
    const n = NAV_NODES[id]
    if (!n) continue
    const d = Math.hypot(n.x - p.x, n.z - p.z)
    if (forcedNode) {
      if (id === forcedNode) picked = n
      continue
    }
    if (d < 4.6 || d > 12.5) continue
    const sameLevel = Math.abs((n.y ?? 0) - p.floor) < 0.8
    const los = sameLevel && hasLOS(n.x, n.z, p.x, p.z, runtime.doors, { ay: n.y ?? 0, by: p.floor })
    let score = los ? 2.2 : 0.4
    if (!sameLevel) score -= 0.7
    score -= Math.abs(d - 7.5) * 0.18
    if (sameLevel && Math.abs(n.z - p.z) > 5 && Math.abs(n.x - p.x) < 2.2) score += 0.7 // down the hall
    score += Math.random() * 1.1
    if (opts.preferNode && id === opts.preferNode) score += 6
    if (score > bestScore) {
      bestScore = score
      picked = n
    }
  }
  if (!picked) {
    picked = NAV_NODES.h10
  }
  setState('stalking')
  g.x = picked.x
  g.z = picked.z
  g.y = picked.y ?? floorY(g.x, g.z)
  g.faceYaw = yawTo(g.x, g.z, p.x, p.z)
  g.yaw = g.faceYaw
  g.faceYaw = g.yaw
  g.opacity = 0
  g.targetOpacity = 1
  g.visible = true
  g.seen = false
  g.lookAwayT = 0
  g.laughed = false
  g.laugh = 0
  g.lingerT = opts.linger ?? 6.5 + Math.random() * 2.5
  g.spawnedBy = opts.by || 'director'
  g.path = []
  g.pose = 'idle'
  audio.whisper(soundPan(g.x, g.z) * 0.6, 1.8, 0.35)
}

export function ghostInvestigate(x, z, opts = {}) {
  const g = runtime.ghost
  if (g.hp <= 0 || g.state === 'dying' || g.state === 'dead') return
  if (g.state === 'chasing' || g.state === 'peek' || g.state === 'title') return
  const p = runtime.player
  const wasQuiet = g.state === 'idle' || g.state === 'cooldown'
  setState('investigating')
  g.goal = { x, z }
  g.path = findPath(g.x, g.z, x, z, g.y, p.floor)
  g.pathIdx = 0
  g.searchT = 0
  g.targetOpacity = 1
  g.visible = true
  g.pose = 'walk'
  g.lingerT = opts.search ?? 5.5
  if (wasQuiet) {
    // Materialise at a far waypoint so it doesn't pop in view.
    const far = farNodeFromPlayer(6)
    g.x = far.x
    g.z = far.z
    g.y = far.y ?? floorY(g.x, g.z)
    g.path = findPath(g.x, g.z, x, z, g.y, p.floor)
    g.pathIdx = 0
    g.opacity = 0
  }
}

export function ghostChase() {
  const g = runtime.ghost
  const p = runtime.player
  if (g.hp <= 0 || g.state === 'dying' || g.state === 'dead') return
  if (g.state === 'chasing' || g.state === 'peek') return
  setState('chasing')
  g.lastSeen = { x: p.x, z: p.z, t: runtime.runTime, y: p.floor }
  g.lostT = 0
  g.repathT = 0
  g.targetOpacity = 1
  g.visible = true
  g.pose = 'chase'
  g.path = findPath(g.x, g.z, p.x, p.z, g.y, p.floor)
  g.pathIdx = 0
  audio.whisper(0, 1.1, 0.7)
}

export function ghostPeekAt(x, z, faceYaw, opts = {}) {
  const g = runtime.ghost
  if (g.hp <= 0 || g.state === 'dying' || g.state === 'dead') return
  setState('peek')
  g.x = x
  g.z = z
  g.y = opts.y ?? floorY(x, z, runtime.player.floor)
  g.yaw = faceYaw
  g.faceYaw = faceYaw
  g.opacity = 1
  g.targetOpacity = 1
  g.visible = true
  g.pose = 'lunge'
  g.lunge = 0
  g.peekDur = opts.dur ?? PEEK_TIMES
  g.path = []
  g.hiddenCaught = false
}

export function ghostOnNoise(x, z, intensity) {
  const g = runtime.ghost
  if (g.hp <= 0) return
  if (g.state === 'chasing' || g.state === 'peek' || g.state === 'title' || g.state === 'vanishing' || g.state === 'cooldown' || g.state === 'dying' || g.state === 'dead') return
  const d = runtime.director
  const p = runtime.player
  const dist = Math.hypot(g.x - x, g.z - z)
  const t = runtime.runTime
  if (Math.abs(g.y - p.floor) > 1.2) return // noise on another storey
  if (g.state === 'investigating') {
    if (dist < 12 && intensity > 0.25) {
      g.goal = { x, z }
      g.path = findPath(g.x, g.z, x, z, g.y, p.floor)
      g.pathIdx = 0
      g.searchT = 0
    }
    return
  }
  if (intensity >= 0.72 && dist < 8.5 && t > (d.cooldowns.noise || 0)) {
    d.cooldowns.noise = t + 11
    ghostInvestigate(x, z)
  } else if (intensity >= 0.34 && dist < 3.4 && t > (d.cooldowns.noise || 0)) {
    d.cooldowns.noise = t + 14
    ghostInvestigate(x, z)
  }
}

function openDoorsNearGhost() {
  const g = runtime.ghost
  for (const d of DOORS) {
    if (d.id === 'exit') continue
    const pt = doorPoint(d)
    const dist = Math.hypot(pt.x - g.x, pt.z - g.z, (d.y ?? 0) - g.y)
    const st = runtime.doors[d.id]
    if (dist < 1.55 && st.target < 0.5) {
      st.target = 1
      st.speed = 2.4
      audio.creak(soundPan(pt.x, pt.z), { dur: 0.75, vol: 0.35, f0: 420, f1: 190, rate: 9 })
    }
  }
}

function followPath(dt, speed) {
  const g = runtime.ghost
  if (!g.path || g.pathIdx >= g.path.length) {
    g.speed = 0
    return true
  }
  const dm = doorMap()
  let remaining = speed * dt
  let guard = 0
  let moved = false
  while (remaining > 0.0001 && g.pathIdx < g.path.length && guard++ < 4) {
    const tgt = g.path[g.pathIdx]
    const tgtY = tgt.y ?? g.y
    const dx = tgt.x - g.x
    const dz = tgt.z - g.z
    const dist = Math.hypot(dx, dz)
    if (dist < 0.22) {
      g.pathIdx++
      continue
    }
    const step = Math.min(dist, remaining)
    const nx = g.x + (dx / dist) * step
    const nz = g.z + (dz / dist) * step
    const res = resolveCircle(nx, nz, GHOST_RADIUS, dm, g.y)
    const actual = Math.hypot(res.x - g.x, res.z - g.z)
    g.x = res.x
    g.z = res.z
    g.y = floorY(g.x, g.z, tgtY)
    remaining -= step
    moved = true
    if (actual < step * 0.25) {
      // Wedged against furniture: skip to the next waypoint.
      g.pathIdx++
      remaining = 0
    } else if (dist - step < 0.05) {
      g.pathIdx++
    }
  }
  g.speed = moved ? speed : 0
  return g.pathIdx >= g.path.length
}

function stepTowardPlayer(dt, speed) {
  const g = runtime.ghost
  const p = runtime.player
  const dx = p.x - g.x
  const dz = p.z - g.z
  const dist = Math.hypot(dx, dz)
  if (dist < 0.001) return
  const step = Math.min(dist, speed * dt)
  const res = resolveCircle(g.x + (dx / dist) * step, g.z + (dz / dist) * step, GHOST_RADIUS, doorMap(), g.y)
  g.x = res.x
  g.z = res.z
  g.y = floorY(g.x, g.z, p.floor)
  g.speed = speed
}

function ghostFootsteps(dt, interval, volumeScale) {
  const g = runtime.ghost
  const p = runtime.player
  const dist = ghostDist()
  if (dist > 13) return
  g.stepT -= dt
  if (g.stepT <= 0) {
    g.stepT = interval
    audio.ghostStep(soundPan(g.x, g.z), Math.max(0, 1 - dist / 13) * volumeScale)
  }
}

export function ghostSeesPlayer() {
  const g = runtime.ghost
  const p = runtime.player
  const f = runtime.flashlight
  if (p.hideId) return false
  const dist = ghostDist()
  let range = 7.4
  if (f.on) range += 2.4
  if (p.crouch > 0.5) range -= 1.6
  if (g.state === 'chasing') range = 14
  if (dist > range) return false
  return hasLOS(g.x, g.z, p.x, p.z, runtime.doors, { ay: g.y, by: p.floor })
}

// Returns 'caught' when the ghost reaches the player.
export function updateGhost(dt) {
  const g = runtime.ghost
  const p = runtime.player
  const d = runtime.director
  g.stateTime += dt
  g.stepT = g.stepT || 0
  g.hitFlash = Math.max(0, g.hitFlash || 0, 0) - dt
  if (g.hitFlash < 0) g.hitFlash = 0
  g.laugh = Math.max(0, (g.laugh || 0) - dt * 0.5)
  g.hop += dt * (g.state === 'chasing' ? 6.2 : 1.5)
  g.lift += ((g.state === 'chasing' ? 0.05 : 0.0) - g.lift) * Math.min(1, dt * 3)

  // Defeated: the body comes apart into mist and drifts up through the ceiling.
  if (g.state === 'dead') {
    g.opacity = 0
    g.visible = false
    g.speed = 0
    return null
  }
  if (g.state === 'dying') {
    g.defeatT = (g.defeatT || 0) + dt
    g.targetOpacity = 0
    g.opacity = Math.max(0, g.opacity - dt * 0.52)
    g.visible = g.opacity > 0.015
    g.y += dt * 0.52
    g.lift = 0.35
    g.pose = 'idle'
    g.speed = 0
    g.mouth = Math.max(0, g.mouth - dt * 0.4)
    g.tilt = Math.sin(runtime.time * 2.4) * 0.25
    g.yaw += dt * 0.5
    if (g.defeatT > 2.5) {
      g.state = 'dead'
      g.opacity = 0
      g.visible = false
      g.path = []
    }
    return null
  }

  if (g.state === 'title') {
    g.targetOpacity = 1
    g.opacity = 1
    g.visible = true
    g.faceYaw = Math.PI
    g.yaw += angleDelta(g.yaw, g.faceYaw) * Math.min(1, dt * 1.2)
    g.x = 0 + Math.sin(runtime.time * 0.21) * 0.04
    g.z = -7.15
    g.y = 0
    g.tilt = Math.sin(runtime.time * 0.33) * 0.05
    return null
  }

  // Fade
  const fadeRate = g.state === 'vanishing' ? 2.6 : 3.2
  g.opacity += (g.targetOpacity - g.opacity) * Math.min(1, dt * fadeRate)
  g.visible = g.opacity > 0.015

  if (g.state === 'idle') {
    g.opacity = 0
    g.visible = false
    return null
  }

  if (g.state === 'cooldown') {
    g.cooldownT -= dt
    g.targetOpacity = 0
    if (g.cooldownT <= 0) {
      const far = farNodeFromPlayer(11)
      g.x = far.x
      g.z = far.z
      g.y = far.y ?? floorY(g.x, g.z, g.y)
      g.opacity = 0
      g.visible = false
      g.path = []
      setState('idle')
    }
    return null
  }

  if (g.state === 'vanishing') {
    g.targetOpacity = 0
    if (g.stateTime > 0.9) {
      ghostCooldown(7, 12)
    }
    return null
  }

  if (g.state === 'stalking') {
    g.targetOpacity = 1
    g.faceYaw = yawTo(g.x, g.z, p.x, p.z)
    g.yaw += angleDelta(g.yaw, g.faceYaw) * Math.min(1, dt * 2.4)
    g.tilt = Math.sin(runtime.time * 0.8) * 0.045
    const looking = isPlayerLookingAtGhost(34, 20)
    const dist = ghostDist()
    if (looking) {
      g.seen = true
      g.lookAwayT = 0
    } else if (g.seen) {
      g.lookAwayT += dt
      // Turned your back on her: a quiet chuckle from where she stood.
      if (!g.laughed && g.lookAwayT > 0.28) {
        g.laughed = true
        if (audio.playLaugh(g.x, g.y + 1.65, { muffle: 0.35, vol: 0.42, dur: 3.2 })) g.laugh = 1
      }
    }
    const vanish = (g.seen && g.lookAwayT > 0.5) || g.stateTime > g.lingerT || dist < 2.3
    if (vanish) {
      setState('vanishing')
      g.vanishT = 0.9
      let laughed = g.laughed
      if (g.seen && !g.laughed) {
        g.laughed = true
        laughed = audio.playLaugh(g.x, g.y + 1.65, { muffle: 0.15, vol: 0.6 })
        if (laughed) g.laugh = 1
      }
      audio.whisper(soundPan(g.x, g.z) * 0.7, 1.6, laughed ? 0.24 : g.seen ? 0.55 : 0.3)
      d.lastStalkEnd = runtime.runTime
      d.cooldowns.stalk = runtime.runTime
    }
    return null
  }

  if (g.state === 'peek') {
    g.targetOpacity = 1
    g.lunge = Math.min(1, g.stateTime / (g.peekDur * 0.7))
    if (g.stateTime > g.peekDur) {
      setState('vanishing')
      g.vanishT = 0.9
      ghostCooldown(11, 16)
    }
    return null
  }

  if (g.state === 'investigating') {
    g.targetOpacity = 1
    g.pose = g.speed > 0.2 ? 'walk' : 'search'
    openDoorsNearGhost()
    if (ghostSeesPlayer()) {
      ghostChase()
      return null
    }
    const arrived = followPath(dt, INVESTIGATE_SPEED)
    if (!arrived && g.speed > 0.2) {
      g.searchBase = null
      g.searchT = 0
      g.faceYaw = g.path[g.pathIdx] ? yawTo(g.x, g.z, g.path[g.pathIdx].x, g.path[g.pathIdx].z) : g.yaw
      g.yaw += angleDelta(g.yaw, g.faceYaw) * Math.min(1, dt * 4)
    } else {
      if (g.searchBase == null) {
        g.searchBase = g.yaw
        g.searchT = 0
      }
      g.searchT += dt
      g.yaw = g.searchBase + Math.sin(g.searchT * 1.15) * 0.9
      g.tilt = Math.sin(g.searchT * 2.1) * 0.06
      if (g.searchT > (g.lingerT || 5.5)) {
        ghostCooldown(8, 13)
        return null
      }
    }
    ghostFootsteps(dt, 0.62, 0.55)
    return null
  }

  if (g.state === 'chasing') {
    g.targetOpacity = 1
    const dist = ghostDist()
    const hidden = !!p.hideId
    const sees = !hidden && ghostSeesPlayer()
    const hears = !hidden && dist < 2.9
    if (sees || hears) {
      g.lastSeen = { x: p.x, z: p.z, t: runtime.runTime, y: p.floor }
      g.lostT = 0
    } else {
      g.lostT += dt
    }
    openDoorsNearGhost()

    if (hidden) {
      if (g.hiddenCaught) {
        // It saw where you went. It is coming to the hiding place.
        const spot = runtime.activeHide
        if (spot) {
          g.goal = { x: spot.point.x, z: spot.point.z }
          g.repathT -= dt
          if (g.repathT <= 0) {
            const hy = spot.cam ? spot.cam.y - 1.5 : p.floor
            g.path = findPath(g.x, g.z, spot.point.x, spot.point.z, g.y, hy)
            g.pathIdx = 0
            g.repathT = 0.4
          }
          followPath(dt, CHASE_SPEED)
          g.faceYaw = yawTo(g.x, g.z, p.x, p.z)
          g.yaw += angleDelta(g.yaw, g.faceYaw) * Math.min(1, dt * 7)
          ghostFootsteps(dt, 0.34, 0.85)
          const dd = Math.hypot(g.x - spot.point.x, g.z - spot.point.z)
          if (dd < 1.25) g.catchT += dt
          if (g.catchT > 0.85) return 'caught'
        }
        return null
      }
      if (g.lostT > 0.5) {
        const ls = g.lastSeen || { x: g.x, z: g.z }
        ghostInvestigate(ls.x, ls.z, { search: 5.0 })
        return null
      }
    }

    // Steer
    g.repathT -= dt
    if (sees && dist < 1.9) {
      stepTowardPlayer(dt, CHASE_SPEED)
    } else {
      if (g.repathT <= 0 || !g.path || g.pathIdx >= g.path.length) {
        const goal = g.lastSeen || { x: p.x, z: p.z, y: p.floor }
        g.path = findPath(g.x, g.z, goal.x, goal.z, g.y, goal.y ?? p.floor)
        g.pathIdx = 0
        g.repathT = 0.28
      }
      const done = followPath(dt, CHASE_SPEED)
      if (done && g.path && g.path.length) {
        // reached last known position; head straight for the player if visible
        if (sees) {
          g.path = [{ x: p.x, z: p.z, y: p.floor }]
          g.pathIdx = 0
        }
      }
    }
    const lookX = g.lastSeen ? g.lastSeen.x : p.x
    const lookZ = g.lastSeen ? g.lastSeen.z : p.z
    g.faceYaw = yawTo(g.x, g.z, lookX, lookZ)
    g.yaw += angleDelta(g.yaw, g.faceYaw) * Math.min(1, dt * 7)
    ghostFootsteps(dt, 0.34, 0.9)

    if (!hidden && dist < 1.0) return 'caught'

    if (!hidden && g.lostT > 3.4) {
      const ls = g.lastSeen || { x: g.x, z: g.z }
      ghostInvestigate(ls.x, ls.z, { search: 5.5 })
      return null
    }
    return null
  }

  return null
}

/**
 * A valid spectral round found its mark. Recoils the ghost, provokes it into
 * a chase and flashes the hit reaction. Returns true when the hit was the
 * third and final one (the caller is responsible for ghostDefeat()).
 */
export function ghostOnHit() {
  const g = runtime.ghost
  const p = runtime.player
  g.hitFlash = 0.85
  g.laugh = 1
  const dx = g.x - p.x
  const dz = g.z - p.z
  const d = Math.hypot(dx, dz) || 1
  const res = resolveCircle(g.x + (dx / d) * 0.4, g.z + (dz / d) * 0.4, GHOST_RADIUS, doorMap(), g.y)
  g.x = res.x
  g.z = res.z
  if (g.state === 'stalking' || g.state === 'vanishing' || g.state === 'idle' || g.state === 'cooldown' || g.state === 'investigating' || g.state === 'peek') {
    g.state = 'idle'
    ghostChase()
  }
  return g.hp <= 0
}

/** Begin the mist-dissolve. Stops AI, attacks and all further spawns. */
export function ghostDefeat() {
  const g = runtime.ghost
  const p = runtime.player
  if (g.state === 'dying' || g.state === 'dead') return false
  g.hp = 0
  setState('dying')
  g.defeatT = 0
  g.targetOpacity = 0
  g.visible = true
  g.path = []
  g.pathIdx = 0
  g.laugh = 0
  g.pose = 'idle'
  g.lift = 0.35
  g.hiddenCaught = false
  g.catchT = 0
  g.yaw = yawTo(g.x, g.z, p.x, p.z)
  g.faceYaw = g.yaw
  return true
}

export function anyGhostActive() {
  const s = runtime.ghost.state
  return s === 'chasing' || s === 'investigating' || s === 'stalking' || s === 'peek' || s === 'vanishing' || s === 'dying'
}
