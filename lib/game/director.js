// The tension director: reacts to player behaviour and progress instead of a
// fixed scare timer. Drives fog/fear, light failures, door creaks, whispers,
// stalking appearances, the basement encounter, and checkpoint events.
import { runtime } from './runtime'
import { useGame } from './store'
import { audio } from './audio'
import { NOTES, DOORS, NAV_NODES, doorPoint, floorY, hasLOS, yawTo } from './plan'
import {
  ghostSpawnStalk, ghostInvestigate, ghostPeekAt, ghostDist, isPlayerLookingAtGhost, soundPan,
} from './ghost'

const WHISPER_LINES = [
  '“…stay a while…”',
  '“…she is still waiting…”',
  '“…you shouldn’t have come back…”',
  '“…don’t look behind you…”',
  '“…the door was never locked…”',
]

// Where the girl can be heard crying while her ghost stays out of sight.
const CRY_SPOTS = [
  { room: 'living', x: 6.6, z: 3.8, y: 0 },
  { room: 'bedroom', x: -6.1, z: 2.8, y: 0 },
  { room: 'basement', x: -3.4, z: -12.6, y: -3 },
  { room: 'landing', x: -3.4, z: -5.4, y: -1.35 },
  { room: 'foyer', x: 1.5, z: -13.5, y: 0 },
  { room: 'dining', x: -7.2, z: -22.3, y: 0 },
  { room: 'corridor', x: 0, z: -27.5, y: 0 },
  { room: 'library', x: 1.0, z: -36.2, y: 0 },
  { room: 'bedroom1', x: -8.4, z: -21.6, y: 3 },
  { room: 'bedroom2', x: 8.4, z: -27.6, y: 3 },
]

function emit(type, data) {
  runtime.events.push({ type, ...data })
}

function cluesCount(prog) {
  return ['letter', 'diary', 'ledger'].filter((k) => prog.clues?.[k]).length
}

function killLight(id, pan = 0) {
  const L = runtime.lights[id]
  if (!L || L.dead) return
  L.dead = true
  audio.lightPop(pan)
}

function dyingLight(d, id, condition, pan = 0) {
  if (!condition) return
  const L = runtime.lights[id]
  if (!L || L.dead) return
  const key = 'dying-' + id
  const t = runtime.time
  if (d.cooldowns[key] == null) {
    d.cooldowns[key] = t
    L.flickerUntil = t + 0.85
    return
  }
  if (t - d.cooldowns[key] > 1.0) killLight(id, pan)
}

function spawnDoorstepPeek() {
  const p = runtime.player
  const candidates = [
    'l0', 'b0', 's0', 'h4', 'h5', 'h6', 'h7', 'h8', 'h2', 'h3', 'c1', 'c2',
    'f1', 'cr1', 'cr3', 'd1', 'd3', 'k1', 'k5', 'lib0', 'libW', 'uc1', 'uc3', 'ub1_1', 'ub2_2', 'ul1', 'hc2',
  ]
  const scored = []
  for (const id of candidates) {
    const n = NAV_NODES[id]
    if (!n) continue
    const ny = n.y ?? 0
    if (Math.abs(ny - p.floor) > 0.8) continue
    const dist = Math.hypot(n.x - p.x, n.z - p.z)
    if (dist < 4.4 || dist > 10.5) continue
    if (!hasLOS(n.x, n.z, p.x, p.z, runtime.doors, { ay: ny, by: p.floor })) continue
    scored.push({ n, dist })
  }
  if (!scored.length) return false
  const pick = scored[Math.floor(Math.random() * scored.length)]
  const yaw = yawTo(pick.n.x, pick.n.z, p.x, p.z)
  ghostPeekAt(pick.n.x, pick.n.z, yaw, { dur: 0.7, y: pick.n.y ?? 0 })
  audio.whisper(soundPan(pick.n.x, pick.n.z) * 0.7, 1.2, 0.35)
  return true
}

export function directorNotify(type, data = {}) {
  const d = runtime.director
  const g = runtime.ghost
  const t = runtime.runTime
  if (type === 'clue') {
    const note = NOTES.find((n) => n.id === data.id)
    d.nextStalkAt = Math.min(d.nextStalkAt || Infinity, t + 5)
    if (note && cluesCount(useGame.getState().progress) >= 1) {
      d.pendingInvestigate = { at: t + 2.0, x: note.point.x, z: note.point.z, search: 4.5 }
    }
  } else if (type === 'key') {
    d.pendingInvestigate = { at: t + 1.8, x: 0.7, z: -15.0, search: 5.0 }
    d.nextStalkAt = Math.min(d.nextStalkAt || Infinity, t + 8)
  } else if (type === 'noise') {
    if (g.state === 'idle' && t > (d.cooldowns.noise || 0)) {
      d.cooldowns.noise = t + 12
    }
  } else if (type === 'doorOpened') {
    if (data.loud) {
      d.nextCreakAt = Math.max(d.nextCreakAt || 0, t + 10)
    }
  }
}

export function updateDirector(dt) {
  const d = runtime.director
  const g = runtime.ghost
  const p = runtime.player
  const prog = useGame.getState().progress
  const settings = useGame.getState().settings
  const t = runtime.runTime
  const clues = cluesCount(prog)
  const dist = ghostDist()
  const defeated = !!prog.ghostDefeated || g.hp <= 0 || g.state === 'dead' || g.state === 'dying'

  // --- Fear ---------------------------------------------------------------
  let target = 0.07 + clues * 0.045 + (prog.hasKey ? 0.05 : 0)
  if (defeated) target = 0.04
  const active = !defeated && g.state !== 'idle' && g.state !== 'cooldown'
  if (g.state === 'chasing') target = 1
  else if (g.state === 'investigating' && active) target = Math.max(target, 0.45 + Math.max(0, 1 - dist / 9) * 0.35)
  else if (g.state === 'stalking' && g.opacity > 0.15) target = Math.max(target, isPlayerLookingAtGhost(36, 22) ? 0.78 : 0.48)
  else if (g.state === 'peek' || g.state === 'vanishing') target = Math.max(target, 0.7)
  if (p.hideId) target = Math.max(target, g.hiddenCaught ? 0.95 : 0.55)
  if (p.room === 'basement' || p.room === 'hidden') target += 0.05
  if (defeated) target = Math.min(target, 0.12)
  target = Math.min(1, target)
  const rate = target > d.fear ? 1.9 : 0.45
  d.fear += (target - d.fear) * Math.min(1, dt * rate)
  if (d.fear < 0.001) d.fear = 0

  // --- Fog ----------------------------------------------------------------
  const baseFog = 0.026 + clues * 0.0015 + (p.room === 'basement' ? 0.011 : 0)
  runtime.fog.base = baseFog
  const dens = baseFog + d.fear * 0.022 + (g.state === 'chasing' ? 0.006 : 0)
  runtime.fog.density += (dens - runtime.fog.density) * Math.min(1, dt * 1.3)
  const fc = runtime.fog.color
  const tgt = [0.043 - d.fear * 0.02, 0.082 - d.fear * 0.035, 0.098 - d.fear * 0.038]
  fc[0] += (tgt[0] - fc[0]) * Math.min(1, dt * 1.5)
  fc[1] += (tgt[1] - fc[1]) * Math.min(1, dt * 1.5)
  fc[2] += (tgt[2] - fc[2]) * Math.min(1, dt * 1.5)

  // --- Light flicker & failures --------------------------------------------
  const now = runtime.time
  const baseRate = 0.045 + d.fear * 0.35 + (p.room === 'basement' ? 0.1 : 0)
  for (const id in runtime.lights) {
    const L = runtime.lights[id]
    if (L.dead) {
      L.flickerMul = 0
      continue
    }
    if (!L.flickerUntil || L.flickerUntil < now) {
      L.flickerMul = 1
      if (!id.startsWith('win') && Math.random() < dt * baseRate) {
        L.flickerUntil = now + 0.12 + Math.random() * 0.45
      }
    } else {
      L.flickerMul = Math.sin(now * 53 + L.seed) > -0.05 ? 1 : 0.05
    }
  }
  if (p.room === 'basement' && !runtime.lights.basement.dead && Math.random() < dt * 0.9) {
    runtime.lights.basement.flickerUntil = now + 0.2 + Math.random() * 0.5
  }

  const panFor = (id) => {
    const def = { vest: [0, 9.3], hallA: [0, 5.0], hallB: [0, -2.6], living: [8.55, 6.6], bed: [-5.1, -0.5], landing: [-3.4, -2.1], basement: [-3.0, -12.4] }[id]
    return def ? soundPan(def[0], def[1]) : 0
  }
  dyingLight(d, 'bed', clues >= 1, panFor('bed'))
  dyingLight(d, 'living', clues >= 2, panFor('living'))
  dyingLight(d, 'vest', clues >= 3, panFor('vest'))
  dyingLight(d, 'hallA', clues >= 3, panFor('hallA'))
  dyingLight(d, 'hallB', prog.hasKey, panFor('hallB'))

  // --- Beats ---------------------------------------------------------------
  if (!defeated && !prog.beats.firstSighting && g.state === 'idle' && t > 2.5 && (p.z < 2.7 || t > 26)) {
    prog.beats.firstSighting = true
    ghostSpawnStalk({ node: 'h10', linger: 7.5, by: 'firstSighting' })
    d.nextStalkAt = t + 30
    d.stalkCount++
    emit('subtitle', { text: 'Someone is standing at the end of the hall.', dur: 4.5 })
  } else if (!prog.beats.firstSighting && g.state === 'idle' && t > 9 && t <= 26 && d.nextStalkAt <= t + 2) {
    // don't let the routine stalker pre-empt the scripted first sighting
    d.nextStalkAt = t + 3
  }

  if (!prog.beats.vestWhisper && p.z < 6.9) {
    prog.beats.vestWhisper = true
    audio.whisper(-0.35, 2.0, 0.5)
    emit('subtitle', { text: '“…you came back.”', dur: 4 })
  }

  if (!prog.beats.livingEnter && p.room === 'living') {
    prog.beats.livingEnter = true
    d.pendingPortraitAt = t + 2.3
    const dv = runtime.doors.vest
    if (dv.open > 0.35) {
      dv.target = 0
      dv.speed = 2.6
      dv.slamOnClose = true
    }
    emit('checkpoint', { label: 'Living room' })
  }
  if (d.pendingPortraitAt && t > d.pendingPortraitAt) {
    d.pendingPortraitAt = 0
    d.portraitTarget = 0.17
    audio.creak(soundPan(6.2, 7.4), { dur: 0.8, vol: 0.4, f0: 330, f1: 170 })
    emit('subtitle', { text: 'The portrait is hanging crooked now.', dur: 4 })
  }
  if (!prog.beats.bedroomEnter && p.room === 'bedroom') {
    prog.beats.bedroomEnter = true
    audio.whisper(0.4, 2.4, 0.45)
    emit('subtitle', { text: '“Lily? Is that you, darling?”', dur: 4.5 })
    emit('checkpoint', { label: 'Bedroom' })
  }
  if (!prog.beats.foyerEnter && p.room === 'foyer') {
    prog.beats.foyerEnter = true
    emit('subtitle', { text: 'The foyer climbs two storeys into the dark. The staircase remembers footsteps.', dur: 4.8 })
    emit('checkpoint', { label: 'Grand foyer' })
  }
  if (!prog.beats.galleryEnter && p.room === 'corridor') {
    prog.beats.galleryEnter = true
    emit('subtitle', { text: 'A long gallery, branching left and right. Doors on every side.', dur: 4.4 })
    emit('checkpoint', { label: 'Long gallery' })
  }
  if (!prog.beats.diningEnter && p.room === 'dining') {
    prog.beats.diningEnter = true
    emit('subtitle', { text: 'The table is laid for a family that never sat down.', dur: 4.2 })
    emit('checkpoint', { label: 'Dining room' })
  }
  if (!prog.beats.kitchenEnter && p.room === 'kitchen') {
    prog.beats.kitchenEnter = true
    emit('subtitle', { text: 'Cold coals. Knives left out. Someone was called to supper a long time ago.', dur: 4.4 })
    emit('checkpoint', { label: 'Kitchen' })
  }
  if (!prog.beats.libraryEnter && p.room === 'library') {
    prog.beats.libraryEnter = true
    emit('subtitle', { text: 'A spectral pistol lies on the reading table, still humming.', dur: 4.8 })
    emit('checkpoint', { label: 'Library' })
  }
  if (!prog.beats.bedroom1Enter && p.room === 'bedroom1') {
    prog.beats.bedroom1Enter = true
    emit('subtitle', { text: 'The master bedroom still smells of lilies.', dur: 4.2 })
    emit('checkpoint', { label: 'Master bedroom' })
  }
  if (!prog.beats.bathroomEnter && p.room === 'bathroom') {
    prog.beats.bathroomEnter = true
    emit('subtitle', { text: 'The bath is full of black water. Nothing in it ripples.', dur: 4.4 })
    emit('checkpoint', { label: 'Bathroom' })
  }
  if (!prog.beats.bedroom2Enter && p.room === 'bedroom2') {
    prog.beats.bedroom2Enter = true
    emit('subtitle', { text: 'A narrow bed, made up and never slept in.', dur: 4.2 })
    emit('checkpoint', { label: 'Second bedroom' })
  }
  if (!prog.beats.hiddenEnter && p.room === 'hidden') {
    prog.beats.hiddenEnter = true
    emit('subtitle', { text: 'The air is warm here. The candles have burned for forty years.', dur: 4.6 })
    emit('checkpoint', { label: 'Hidden chamber' })
  }
  if (!prog.beats.landingEnter && p.room === 'landing' && p.z < -1.6) {
    prog.beats.landingEnter = true
    const L = runtime.lights.landing
    L.flickerUntil = now + 0.9
    d.cooldowns['dying-landing'] = now
    emit('subtitle', { text: 'The stairwell light is dying.', dur: 3.5 })
  }
  dyingLight(d, 'landing', !!prog.beats.landingEnter && p.z < -2.6, panFor('landing'))

  if (!prog.beats.basementEnter && p.room === 'basement') {
    prog.beats.basementEnter = true
    const fx = -Math.sin(p.yaw)
    const fz = -Math.cos(p.yaw)
    const px = Math.max(-8.6, Math.min(2.2, p.x + fx * 2.7))
    const pz = Math.max(-15.2, Math.min(-8.8, p.z + fz * 2.7))
    if (!settings.reducedJumpscare) {
      ghostPeekAt(px, pz, yawTo(px, pz, p.x, p.z), { dur: 0.95 })
      audio.jumpscare(false)
      d.fear = 1
      emit('subtitle', { text: 'It was standing right in front of you.', dur: 4.5 })
    } else {
      audio.whisper(0, 2.2, 0.9)
      audio.slam(0.35, 0.45)
      runtime.lights.basement.flickerUntil = now + 1.4
      d.fear = 1
      emit('subtitle', { text: 'Something moved in the dark, very close.', dur: 4.5 })
    }
    d.basementScareDone = true
    emit('checkpoint', { label: 'Cellar stairs' })
  }

  // --- Pending ghost reactions --------------------------------------------
  if (d.pendingInvestigate && t > d.pendingInvestigate.at) {
    const pi = d.pendingInvestigate
    d.pendingInvestigate = null
    if (!defeated && g.state === 'idle') ghostInvestigate(pi.x, pi.z, { search: pi.search })
  }

  // --- Crying in another room ------------------------------------------------
  if (d.cry) {
    const cry = d.cry
    const entered = p.room === cry.room || Math.hypot(p.x - cry.x, p.z - cry.z) < 2.7
    const interrupted = defeated || g.state === 'chasing' || g.state === 'peek' || g.state === 'jumpscare'
    const expired = t > cry.until
    if (entered || interrupted || expired) {
      audio.stopCry(true)
      d.cry = null
      d.nextCryAt = t + 36 + Math.random() * 26
      if (entered && !expired) {
        emit('subtitle', { text: 'The crying stops the moment you step inside.', dur: 4 })
      }
    }
  } else if (!defeated && !d.cryFallback && g.state === 'idle' && !p.hideId && d.fear < 0.5 && t > d.nextCryAt) {
    const options = CRY_SPOTS.filter((c) => c.room !== p.room && Math.hypot(c.x - p.x, c.z - p.z) > 4)
    const spot = options.length ? options[Math.floor(Math.random() * options.length)] : null
    if (spot) {
      const occluded = !hasLOS(spot.x, spot.z, p.x, p.z, runtime.doors, { ay: spot.y ?? 0, by: p.floor })
      const played = audio.playCry(spot.x, spot.z, {
        y: (spot.y ?? 0) + 1.2,
        muffle: occluded ? 0.82 : 0.3,
        vol: 0.95,
        dur: 8 + Math.random() * 4,
      })
      if (played) {
        d.cry = { room: spot.room, x: spot.x, z: spot.z, until: t + 14 }
        if (!d.crySubtitled) {
          d.crySubtitled = true
          emit('subtitle', { text: 'A girl is crying, somewhere beyond the door.', dur: 4.5 })
        }
        d.nextCryAt = t + 42 + Math.random() * 28
      } else if (audio.sampleUsable('cry')) {
        // still decoding — try again shortly
        d.nextCryAt = t + 2.5
      } else {
        // recording unavailable: fall back to a synthesised whisper, never fake crying
        d.cryFallback = true
        audio.whisper(soundPan(spot.x, spot.z) * 0.6, 2.4, 0.28)
      }
    } else {
      d.nextCryAt = t + 6
    }
  }

  // --- Routine stalking ------------------------------------------------------
  if (!defeated && g.state === 'idle' && t > d.nextStalkAt && !p.hideId && t > 6) {
    ghostSpawnStalk({})
    d.stalkCount++
    const gap = Math.max(12, 23 + Math.random() * 9 - clues * 2 - (prog.hasKey ? 3 : 0))
    d.nextStalkAt = t + gap
  }

  // Doorstep peek during quiet stretches
  if (!defeated && !settings.reducedJumpscare && g.state === 'idle' && !p.hideId && t > (d.nextPeekAt || 40) && d.fear < 0.55) {
    if (spawnDoorstepPeek()) {
      d.nextPeekAt = t + 50 + Math.random() * 35
    } else {
      d.nextPeekAt = t + 8
    }
  }

  // Ambient whispers
  if (t > d.nextWhisperAt && d.fear < 0.8 && g.state !== 'chasing') {
    d.nextWhisperAt = t + 24 + Math.random() * 20
    d.whisperSide = Math.random() < 0.5 ? -1 : 1
    audio.whisper(d.whisperSide * (0.45 + Math.random() * 0.4), 1.8 + Math.random() * 1.2, 0.24 + d.fear * 0.25)
    if (Math.random() < 0.55) {
      emit('subtitle', { text: WHISPER_LINES[Math.floor(Math.random() * WHISPER_LINES.length)], dur: 3.6 })
    }
  }

  // Footsteps from an adjacent room
  if (t > d.nextStepsAt && g.state === 'idle' && !p.hideId) {
    d.nextStepsAt = t + 22 + Math.random() * 16
    const side = Math.random() < 0.5 ? -1 : 1
    const pan = side * (0.55 + Math.random() * 0.3)
    const vol = 0.3 + Math.random() * 0.14
    const steps = 4 + Math.floor(Math.random() * 3)
    for (let i = 0; i < steps; i++) {
      d.stepQueue.push({ at: now + 0.25 + i * 0.58, pan, vol })
    }
    emit('subtitle', { text: 'Footsteps in the next room.', dur: 3.6 })
  }
  if (d.stepQueue.length) {
    for (let i = d.stepQueue.length - 1; i >= 0; i--) {
      if (now >= d.stepQueue[i].at) {
        audio.ghostStep(d.stepQueue[i].pan, d.stepQueue[i].vol)
        d.stepQueue.splice(i, 1)
      }
    }
  }

  // A door slowly closing out of sight
  if (t > d.nextCreakAt && g.state !== 'chasing' && !p.hideId) {
    for (const door of DOORS) {
      const st = runtime.doors[door.id]
      if (door.id === 'exit' || !st || st.open < 0.55 || st.target < 0.55) continue
      const pt = doorPoint(door)
      const dd = Math.hypot(pt.x - p.x, pt.z - p.z)
      if (dd < 2.2 || dd > 9.5) continue
      const pan = soundPan(pt.x, pt.z)
      const ang = Math.abs(Math.atan2(-Math.sin(p.yaw), -Math.cos(p.yaw)) - Math.atan2(pt.x - p.x, pt.z - p.z))
      const looking = Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang))) < 1.0
      if (looking) continue
      st.target = 0
      st.speed = 0.24
      audio.creak(pan, { dur: 2.6, vol: 0.45, f0: 380 + Math.random() * 120, f1: 150, rate: 6 })
      d.nextCreakAt = t + 26 + Math.random() * 18
      break
    }
  }

  d.tension = d.fear
}

export function initDirectorSchedule() {
  const d = runtime.director
  const t = runtime.runTime
  d.nextStalkAt = t + 9.5
  d.nextWhisperAt = t + 12
  d.nextCreakAt = t + 20
  d.nextStepsAt = t + 16
  d.nextPeekAt = t + 40
  d.nextCryAt = t + 5.5
  d.cry = null
  d.stepQueue = []
}
