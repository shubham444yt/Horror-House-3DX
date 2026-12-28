// Dedicated Nightmare Ghost AI — significantly faster, smarter and more
// aggressive than Normal Mode. Implements all 8 states:
//   idle -> stalking -> investigating -> hunting -> chasing -> attacking -> retreating -> dying/dead
// Fair play rule: never teleports directly in front of the player's face.
import { runtime } from './runtime'
import { audio } from './audio'
import { NIGHTMARE_MODE_CONFIG } from './modes'
import {
  DOORS, GHOST_RADIUS, HIDE_SPOTS, NAV_NODES, VANTAGES,
  floorY, hasLOS, findPath, yawTo, angleDelta, resolveCircle, doorPoint,
} from './plan'
import { soundPan, ghostDist, isPlayerLookingAtGhost } from './ghost'

const AI = NIGHTMARE_MODE_CONFIG.ai

function doorMap() {
  const m = {}
  for (const id in runtime.doors) m[id] = runtime.doors[id].open
  return m
}

function setState(state) {
  const g = runtime.ghost
  g.state = state
  g.stateTime = 0
}

// Aggression multiplier scales up as HP drops from 5 -> 1.
function aggressionMul() {
  const g = runtime.ghost
  const missing = Math.max(0, (g.maxHp || 5) - (g.hp ?? 5))
  return 1 + missing * (AI.hpAggressionBonus || 0.24) * 0.45
}

// Choose a flanking/reposition node that is NEVER directly in front of the player.
function pickFlankNode(minDist = 8.5, maxDist = 20) {
  const p = runtime.player
  const fx = -Math.sin(p.yaw)
  const fz = -Math.cos(p.yaw)
  let best = null
  let bestScore = -Infinity
  for (const id of VANTAGES) {
    const n = NAV_NODES[id]
    if (!n) continue
    const d = Math.hypot(n.x - p.x, n.z - p.z)
    if (d < minDist || d > maxDist) continue
    const dx = (n.x - p.x) / (d || 1)
    const dz = (n.z - p.z) / (d || 1)
    const dot = dx * fx + dz * fz
    // Prefer behind/beside the player, never dead-ahead at close range
    if (dot > 0.65 && d < 12) continue
    const sameLevel = Math.abs((n.y ?? 0) - p.floor) < 0.8
    const score = (sameLevel ? 1.8 : 0.8) - dot * 1.4 - Math.abs(d - 12) * 0.08 + Math.random() * 1.6
    if (score > bestScore) {
      bestScore = score
      best = n
    }
  }
  return best || NAV_NODES.f1 || NAV_NODES.h10
}

function openDoorsNearGhost() {
  const g = runtime.ghost
  for (const d of DOORS) {
    if (d.id === 'exit') continue
    const pt = doorPoint(d)
    const dist = Math.hypot(pt.x - g.x, pt.z - g.z, (d.y ?? 0) - g.y)
    const st = runtime.doors[d.id]
    if (dist < 1.85 && st.target < 0.5) {
      st.target = 1
      st.speed = 3.8
      audio.creak(soundPan(pt.x, pt.z), { dur: 0.55, vol: 0.55, f0: 360, f1: 140, rate: 11 })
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
  while (remaining > 0.0001 && g.pathIdx < g.path.length && guard++ < 5) {
    const tgt = g.path[g.pathIdx]
    const tgtY = tgt.y ?? g.y
    const dx = tgt.x - g.x
    const dz = tgt.z - g.z
    const dist = Math.hypot(dx, dz)
    if (dist < 0.24) {
      g.pathIdx++
      continue
    }
    const step = Math.min(dist, remaining)
    const res = resolveCircle(g.x + (dx / dist) * step, g.z + (dz / dist) * step, GHOST_RADIUS, dm, g.y)
    const actual = Math.hypot(res.x - g.x, res.z - g.z)
    g.x = res.x
    g.z = res.z
    g.y = floorY(g.x, g.z, tgtY)
    remaining -= step
    moved = true
    if (actual < step * 0.22) {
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

function isFlashlightOnGhost() {
  const f = runtime.flashlight
  if (!f.on || f.mult <= 0.1) return false
  return isPlayerLookingAtGhost(24, 16)
}

export function nightmareGhostSeesPlayer() {
  const g = runtime.ghost
  const p = runtime.player
  const f = runtime.flashlight
  if (p.hideId) return false
  const dist = ghostDist()
  let range = AI.sightRange
  if (f.on) range += AI.flashlightSightBonus
  if (p.crouch > 0.5) range -= 1.8
  if (g.state === 'chasing' || g.state === 'hunting') range = 18
  if (dist > range) return false
  return hasLOS(g.x, g.z, p.x, p.z, runtime.doors, { ay: g.y, by: p.floor })
}

export function nightmareRetreat(min = AI.retreatMin, max = AI.retreatMax) {
  const g = runtime.ghost
  if (g.hp <= 0 || g.state === 'dying' || g.state === 'dead') return
  setState('retreating')
  const agg = aggressionMul()
  g.retreatT = (min + Math.random() * (max - min)) / agg
  g.targetOpacity = 0
  g.hiddenCaught = false
  g.catchT = 0
  g.path = []
  g.pathIdx = 0
}

export function nightmareSpawnStalk(opts = {}) {
  const g = runtime.ghost
  const p = runtime.player
  if (g.hp <= 0 || g.state === 'dying' || g.state === 'dead') return
  let picked = null
  if (opts.node && NAV_NODES[opts.node]) {
    picked = NAV_NODES[opts.node]
  } else {
    picked = pickFlankNode(6.5, 14)
  }
  setState('stalking')
  g.x = picked.x
  g.z = picked.z
  g.y = picked.y ?? floorY(g.x, g.z)
  g.yaw = yawTo(g.x, g.z, p.x, p.z)
  g.faceYaw = g.yaw
  g.opacity = 0
  g.targetOpacity = 1
  g.visible = true
  g.seen = false
  g.lookAwayT = 0
  g.laughed = false
  g.flashExposure = 0
  g.lingerT = opts.linger ?? 6 + Math.random() * 4
  g.path = []
  g.pose = 'idle'
  audio.nightmareWhisper(soundPan(g.x, g.z) * 0.7, 2.1, 0.55, true)
}

export function nightmareInvestigate(x, z, opts = {}) {
  const g = runtime.ghost
  if (g.hp <= 0 || g.state === 'dying' || g.state === 'dead') return
  if (g.state === 'chasing' || g.state === 'attacking' || g.state === 'title') return
  const p = runtime.player
  const wasHidden = g.state === 'idle' || g.state === 'retreating' || g.state === 'cooldown'
  setState('investigating')
  g.goal = { x, z }
  if (wasHidden) {
    const flank = pickFlankNode(opts.minSpawn ?? 9, 19)
    g.x = flank.x
    g.z = flank.z
    g.y = flank.y ?? floorY(g.x, g.z)
    g.opacity = 0.05
  }
  g.path = findPath(g.x, g.z, x, z, g.y, opts.y ?? p.floor)
  g.pathIdx = 0
  g.searchT = 0
  g.targetOpacity = 1
  g.visible = true
  g.lingerT = opts.search ?? 5.5
  audio.nightmareGrowl(g.x, g.y + 1.6, g.z, 0.55)
}

export function nightmareHunt() {
  const g = runtime.ghost
  const p = runtime.player
  if (g.hp <= 0 || g.state === 'dying' || g.state === 'dead') return
  if (g.state === 'chasing' || g.state === 'attacking') return
  setState('hunting')
  g.huntT = 0
  g.repathT = 0
  g.targetOpacity = 1
  g.visible = true
  if (g.opacity < 0.05) {
    const flank = pickFlankNode(10, 20)
    g.x = flank.x
    g.z = flank.z
    g.y = flank.y ?? floorY(g.x, g.z)
  }
  g.path = findPath(g.x, g.z, p.x, p.z, g.y, p.floor)
  g.pathIdx = 0
  audio.nightmareBreathing(soundPan(g.x, g.z), 0.55)
}

export function nightmareChase() {
  const g = runtime.ghost
  const p = runtime.player
  if (g.hp <= 0 || g.state === 'dying' || g.state === 'dead') return
  if (g.state === 'chasing' || g.state === 'attacking') return
  setState('chasing')
  g.lastSeen = { x: p.x, z: p.z, y: p.floor, t: runtime.runTime }
  g.lostT = 0
  g.repathT = 0
  g.targetOpacity = 1
  g.visible = true
  g.screaming = 1
  g.path = findPath(g.x, g.z, p.x, p.z, g.y, p.floor)
  g.pathIdx = 0
  audio.nightmareScream(g.x, g.y + 1.7, g.z, 0.82)
}

export function nightmareGhostOnNoise(x, z, intensity) {
  const g = runtime.ghost
  if (g.hp <= 0) return
  if (g.state === 'chasing' || g.state === 'attacking' || g.state === 'title' || g.state === 'dying' || g.state === 'dead') return
  const dist = Math.hypot(g.x - x, g.z - z)
  const d = runtime.director
  const t = runtime.runTime
  // Nightmare Ghost hears gunshots and loud noises across the entire house!
  if (intensity >= 0.85) {
    nightmareInvestigate(x, z, { search: 7.5 })
    return
  }
  if (intensity >= 0.55 && dist < 16 && t > (d.cooldowns.nmNoise || 0)) {
    d.cooldowns.nmNoise = t + 4.5
    nightmareInvestigate(x, z, { search: 6.0 })
  } else if (intensity >= 0.3 && dist < 7 && t > (d.cooldowns.nmNoise || 0)) {
    d.cooldowns.nmNoise = t + 6.5
    nightmareInvestigate(x, z, { search: 5.0 })
  }
}

export function nightmareGhostOnHit() {
  const g = runtime.ghost
  const p = runtime.player
  g.hitFlash = 1.0
  g.screaming = 1.0
  g.laugh = 0.8
  // Recoil away slightly from the shot
  const dx = g.x - p.x
  const dz = g.z - p.z
  const d = Math.hypot(dx, dz) || 1
  const res = resolveCircle(g.x + (dx / d) * 0.65, g.z + (dz / d) * 0.65, GHOST_RADIUS, doorMap(), g.y)
  g.x = res.x
  g.z = res.z
  audio.nightmareHit()
  // Either enrage into chase OR briefly retreat when hurt at 2+ remaining HP
  if (g.hp > 0 && g.hp <= 2 && Math.random() < 0.4) {
    nightmareRetreat(2.6, 4.2)
  } else if (g.state !== 'chasing' && g.state !== 'attacking') {
    g.state = 'idle'
    nightmareChase()
  }
  return g.hp <= 0
}

export function nightmareGhostDefeat() {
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
  g.screaming = 1
  g.hiddenCaught = false
  g.catchT = 0
  g.yaw = yawTo(g.x, g.z, p.x, p.z)
  g.faceYaw = g.yaw
  audio.nightmareDeath()
  return true
}

function ghostFootsteps(dt, interval, vol) {
  const g = runtime.ghost
  const dist = ghostDist()
  if (dist > 18) return
  g.stepT = (g.stepT || 0) - dt
  if (g.stepT <= 0) {
    g.stepT = interval
    audio.nightmareHeavyStep(soundPan(g.x, g.z), Math.max(0.08, 1 - dist / 18) * vol)
  }
}

export function updateNightmareGhost(dt) {
  const g = runtime.ghost
  const p = runtime.player
  const agg = aggressionMul()
  g.stateTime += dt
  g.hitFlash = Math.max(0, (g.hitFlash || 0) - dt * 1.4)
  g.screaming = Math.max(0, (g.screaming || 0) - dt * 0.65)
  g.laugh = Math.max(0, (g.laugh || 0) - dt * 0.45)

  // Sudden creepy head-snap twitch toward player
  g.snapT = (g.snapT || 0) - dt
  if (g.snapT <= 0) {
    g.snapT = 1.6 + Math.random() * 3.8
    g.snapAngle = Math.random() < 0.35 ? (Math.random() < 0.5 ? -0.35 : 0.35) : 0
  } else {
    g.snapAngle *= Math.pow(0.08, dt)
  }

  if (g.state === 'dead') {
    g.opacity = 0
    g.visible = false
    g.speed = 0
    return null
  }

  if (g.state === 'dying') {
    g.defeatT = (g.defeatT || 0) + dt
    g.opacity = Math.max(0, 1 - g.defeatT / 2.6)
    g.visible = g.defeatT < 2.7
    g.y += dt * 0.25
    g.speed = 0
    if (g.defeatT >= 2.7) {
      g.state = 'dead'
      g.opacity = 0
      g.visible = false
    }
    return null
  }

  if (g.state === 'title') {
    g.opacity = 1
    g.targetOpacity = 1
    g.visible = true
    g.x = 0.04 + Math.sin(runtime.time * 0.25) * 0.03
    g.z = 3.65
    g.y = 0
    g.yaw = Math.PI
    g.faceYaw = Math.PI
    g.tilt = Math.sin(runtime.time * 0.42) * 0.04
    return null
  }

  // Smooth fade toward targetOpacity
  const fadeRate = g.state === 'retreating' ? 3.0 : 4.2
  g.opacity += (g.targetOpacity - g.opacity) * Math.min(1, dt * fadeRate)
  g.visible = g.opacity > 0.015

  // IDLE: stands motionless until director or proximity wakes her
  if (g.state === 'idle') {
    g.opacity = 0
    g.visible = false
    if (g.stateTime > 4.5 / agg) {
      nightmareHunt()
    }
    return null
  }

  // RETREATING: fades out and repositions fairly via flanking route
  if (g.state === 'retreating') {
    g.targetOpacity = 0
    g.retreatT -= dt
    if (g.retreatT <= 0) {
      const flank = pickFlankNode(9.5, 20)
      g.x = flank.x
      g.z = flank.z
      g.y = flank.y ?? floorY(g.x, g.z)
      g.opacity = 0
      g.visible = false
      if (Math.random() < 0.65) nightmareHunt()
      else setState('idle')
    }
    return null
  }

  // STALKING: slow creepy approach, reacts violently to flashlight or prolonged stare
  if (g.state === 'stalking') {
    g.targetOpacity = 1
    const dist = ghostDist()
    const yawT = yawTo(g.x, g.z, p.x, p.z)
    g.yaw += angleDelta(g.yaw, yawT) * Math.min(1, dt * 3.5)
    g.tilt = Math.sin(runtime.time * 1.1) * 0.09

    const lit = isFlashlightOnGhost()
    if (lit) g.flashExposure = (g.flashExposure || 0) + dt
    else g.flashExposure = Math.max(0, (g.flashExposure || 0) - dt * 0.5)

    // Unnatural slow glide closer when not watched
    if (!isPlayerLookingAtGhost(42, 20) && dist > 3.5) {
      stepTowardPlayer(dt, AI.stalkSpeed * agg)
    }

    if (dist < 4.5 || g.flashExposure > 1.2 || g.stateTime > g.lingerT) {
      if (Math.random() < 0.72 || lit || dist < 5.5) {
        nightmareChase()
      } else {
        audio.nightmareLaugh(g.x, g.z, { y: g.y + 1.7, vol: 0.65 })
        nightmareRetreat()
      }
    }
    return null
  }

  // INVESTIGATING: moves fast to gunshots, footsteps, doors
  if (g.state === 'investigating') {
    g.targetOpacity = 1
    openDoorsNearGhost()
    if (nightmareGhostSeesPlayer()) {
      nightmareChase()
      return null
    }
    const arrived = followPath(dt, AI.investigateSpeed * agg)
    if (!arrived && g.speed > 0.2) {
      const tgt = g.path[g.pathIdx]
      if (tgt) {
        g.faceYaw = yawTo(g.x, g.z, tgt.x, tgt.z)
        g.yaw += angleDelta(g.yaw, g.faceYaw) * Math.min(1, dt * 6)
      }
    } else {
      g.searchT = (g.searchT || 0) + dt
      g.yaw += Math.sin(g.searchT * 2.2) * dt * 2.0
      if (g.searchT > (g.lingerT || 5.0)) {
        nightmareHunt()
        return null
      }
    }
    ghostFootsteps(dt, 0.45, 0.75)
    return null
  }

  // HUNTING: actively patrols player's area & checks nearby hiding spots
  if (g.state === 'hunting') {
    g.targetOpacity = 1
    g.huntT = (g.huntT || 0) + dt
    openDoorsNearGhost()
    if (nightmareGhostSeesPlayer()) {
      nightmareChase()
      return null
    }
    g.repathT -= dt
    if (g.repathT <= 0 || !g.path || g.pathIdx >= g.path.length) {
      // Intelligently search nearby hiding spots occasionally
      let goal = { x: p.x, z: p.z, y: p.floor }
      if (Math.random() < 0.35 && HIDE_SPOTS.length) {
        const hs = HIDE_SPOTS[Math.floor(Math.random() * HIDE_SPOTS.length)]
        goal = { x: hs.point.x, z: hs.point.z, y: hs.cam ? hs.cam.y - 1.5 : p.floor }
      }
      g.path = findPath(g.x, g.z, goal.x, goal.z, g.y, goal.y)
      g.pathIdx = 0
      g.repathT = 2.4 / agg
    }
    followPath(dt, AI.huntSpeed * agg)
    const tgt = g.path[g.pathIdx]
    if (tgt) {
      g.faceYaw = yawTo(g.x, g.z, tgt.x, tgt.z)
      g.yaw += angleDelta(g.yaw, g.faceYaw) * Math.min(1, dt * 5)
    }
    ghostFootsteps(dt, 0.48, 0.72)
    if (g.huntT > 22) {
      nightmareRetreat()
    }
    return null
  }

  // CHASING: relentless high-speed pursuit
  if (g.state === 'chasing') {
    g.targetOpacity = 1
    const dist = ghostDist()
    const hidden = !!p.hideId
    const sees = !hidden && nightmareGhostSeesPlayer()
    const hears = !hidden && dist < 4.5
    if (sees || hears) {
      g.lastSeen = { x: p.x, z: p.z, y: p.floor, t: runtime.runTime }
      g.lostT = 0
    } else {
      g.lostT += dt
    }
    openDoorsNearGhost()

    if (hidden) {
      if (g.hiddenCaught && runtime.activeHide) {
        const spot = runtime.activeHide
        g.repathT -= dt
        if (g.repathT <= 0) {
          g.path = findPath(g.x, g.z, spot.point.x, spot.point.z, g.y, spot.cam ? spot.cam.y - 1.5 : p.floor)
          g.pathIdx = 0
          g.repathT = 0.35
        }
        followPath(dt, AI.chaseSpeed * agg)
        g.yaw += angleDelta(g.yaw, yawTo(g.x, g.z, p.x, p.z)) * Math.min(1, dt * 9)
        ghostFootsteps(dt, 0.26, 0.95)
        if (Math.hypot(g.x - spot.point.x, g.z - spot.point.z) < 1.35) {
          if (!runtime.gun.owned) {
            // Before the player obtains the gun: scare only, vanish harmlessly.
            audio.nightmareScream(g.x, g.y + 1.6, g.z, 0.72)
            g.hitFlash = 0.45
            g.screaming = 1
            nightmareRetreat(7.5, 12.0)
            return null
          }
          g.catchT += dt
          if (g.catchT > 0.65) {
            setState('attacking')
            g.attackT = 0
            audio.nightmareAttack()
          }
        }
        return null
      }
      if (g.lostT > 1.2) {
        const ls = g.lastSeen || { x: g.x, z: g.z, y: g.y }
        nightmareInvestigate(ls.x, ls.z, { search: 6.5, y: ls.y })
        return null
      }
    }

    const spd = AI.chaseSpeed * agg
    g.repathT -= dt
    if (sees && dist < 2.5) {
      stepTowardPlayer(dt, spd)
    } else if (g.repathT <= 0 || !g.path || g.pathIdx >= g.path.length) {
      const goal = g.lastSeen || { x: p.x, z: p.z, y: p.floor }
      g.path = findPath(g.x, g.z, goal.x, goal.z, g.y, goal.y ?? p.floor)
      g.pathIdx = 0
      g.repathT = 0.24
      followPath(dt, spd)
    } else {
      followPath(dt, spd)
    }

    const lookX = g.lastSeen ? g.lastSeen.x : p.x
    const lookZ = g.lastSeen ? g.lastSeen.z : p.z
    g.yaw += angleDelta(g.yaw, yawTo(g.x, g.z, lookX, lookZ)) * Math.min(1, dt * 9)
    ghostFootsteps(dt, 0.27, 1.0)

    if (!hidden && !runtime.gun.owned && dist < 2.45 && Math.abs(g.y - p.floor) < 1.2) {
      // Pre-gun encounter: rush close to terrify the player, then vanish harmlessly.
      g.screaming = 1
      g.hitFlash = 0.55
      audio.nightmareScream(g.x, g.y + 1.7, g.z, 0.78)
      audio.nightmareLaugh(g.x, g.z, { y: g.y + 1.7, vol: 0.62, force: true })
      if (!g.preGunScareDone) {
        g.preGunScareDone = true
        runtime.events.push({
          type: 'subtitle',
          text: 'She vanishes before she can touch you. Find the pistol in the library.',
          dur: 4.8,
        })
      }
      nightmareRetreat(7.5, 12.5)
      return null
    }

    if (!hidden && runtime.gun.owned && dist < AI.attackRange && Math.abs(g.y - p.floor) < 1.1) {
      setState('attacking')
      g.attackT = 0
      g.screaming = 1
      audio.nightmareAttack()
      return null
    }
    if (!hidden && g.lostT > 5.0) {
      const ls = g.lastSeen || { x: g.x, z: g.z, y: g.y }
      nightmareInvestigate(ls.x, ls.z, { search: 6.0, y: ls.y })
    }
    return null
  }

  // ATTACKING: brief terrifying close-range lunge before game over (only lethal once armed)
  if (g.state === 'attacking') {
    if (!runtime.gun.owned) {
      nightmareRetreat(7.5, 12.5)
      return null
    }
    g.targetOpacity = 1
    g.attackT = (g.attackT || 0) + dt
    g.yaw = yawTo(g.x, g.z, p.x, p.z)
    if (g.attackT < AI.attackDuration) {
      stepTowardPlayer(dt, 2.2)
      return null
    }
    return 'caught'
  }

  return null
}
