// Nightmare Mode tension director: crimson fog, aggressive light flickers,
// doors slamming, distant screams, demonic whispers, behind-the-player laughs,
// and constant unpredictable horror pacing.
import { runtime } from './runtime'
import { useGame } from './store'
import { audio } from './audio'
import { NIGHTMARE_MODE_CONFIG } from './modes'
import { DOORS, doorPoint, hasLOS } from './plan'
import { ghostDist, soundPan } from './ghost'
import { nightmareSpawnStalk, nightmareHunt, nightmareInvestigate, nightmareChase } from './nightmareGhost'

const NM_WHISPER_LINES = [
  '“…don’t turn around…”',
  '“…she’s right behind you…”',
  '“…five shots won’t save you…”',
  '“…your heart is so loud…”',
  '“…there is no way out…”',
  '“…look at the walls…”',
]

const CRY_SPOTS = [
  { room: 'living', x: 6.6, z: 3.8, y: 0 },
  { room: 'bedroom', x: -6.1, z: 2.8, y: 0 },
  { room: 'basement', x: -3.4, z: -12.6, y: -3 },
  { room: 'foyer', x: 1.5, z: -13.5, y: 0 },
  { room: 'dining', x: -7.2, z: -22.3, y: 0 },
  { room: 'library', x: 1.0, z: -36.2, y: 0 },
  { room: 'bedroom1', x: -8.4, z: -21.6, y: 3 },
  { room: 'bedroom2', x: 8.4, z: -27.6, y: 3 },
]

function emit(type, data) {
  runtime.events.push({ type, ...data })
}

export function initNightmareDirector() {
  const d = runtime.director
  const t = runtime.runTime
  d.nextStalkAt = t + 5.5
  d.nextWhisperAt = t + 8
  d.nextCreakAt = t + 11
  d.nextStepsAt = t + 10
  d.nextPeekAt = t + 18
  d.nextCryAt = t + 4.5
  d.nextScreamAt = t + 22
  d.nextLaughAt = t + 16
  d.cry = null
  d.stepQueue = []
}

export function updateNightmareDirector(dt) {
  const d = runtime.director
  const g = runtime.ghost
  const p = runtime.player
  const prog = useGame.getState().progress
  const t = runtime.runTime
  const dist = ghostDist()
  const defeated = !!prog.ghostDefeated || g.hp <= 0 || g.state === 'dead' || g.state === 'dying'

  // --- Fear & Crimson Fog --------------------------------------------------
  let targetFear = defeated ? 0.08 : 0.25
  if (!defeated) {
    if (g.state === 'chasing' || g.state === 'attacking') targetFear = 1
    else if (g.state === 'hunting' || g.state === 'investigating') targetFear = Math.max(targetFear, 0.55 + Math.max(0, 1 - dist / 12) * 0.35)
    else if (g.state === 'stalking') targetFear = Math.max(targetFear, 0.72)
    if (p.hideId) targetFear = Math.max(targetFear, 0.75)
  }
  d.fear += (targetFear - d.fear) * Math.min(1, dt * (targetFear > d.fear ? 2.4 : 0.6))

  const baseFog = NIGHTMARE_MODE_CONFIG.fogBase + (p.room === 'basement' || p.room === 'hidden' ? 0.015 : 0)
  runtime.fog.base = baseFog
  const dens = defeated ? 0.025 : baseFog + d.fear * 0.024 + (g.state === 'chasing' ? 0.008 : 0)
  runtime.fog.density += (dens - runtime.fog.density) * Math.min(1, dt * 1.4)
  const fc = runtime.fog.color
  const baseC = defeated ? [0.06, 0.02, 0.025] : NIGHTMARE_MODE_CONFIG.fogColor
  fc[0] += (baseC[0] + d.fear * 0.045 - fc[0]) * Math.min(1, dt * 1.5)
  fc[1] += (baseC[1] * (1 - d.fear * 0.3) - fc[1]) * Math.min(1, dt * 1.5)
  fc[2] += (baseC[2] * (1 - d.fear * 0.3) - fc[2]) * Math.min(1, dt * 1.5)

  // --- Aggressive flickering crimson lights --------------------------------
  const now = runtime.time
  const flickerRate = 0.25 + d.fear * 0.85
  for (const id in runtime.lights) {
    const L = runtime.lights[id]
    if (L.dead) {
      L.flickerMul = 0
      continue
    }
    if (!L.flickerUntil || L.flickerUntil < now) {
      L.flickerMul = 0.92 + Math.sin(now * 2.7 + L.seed) * 0.08
      if (!id.startsWith('win') && Math.random() < dt * flickerRate) {
        L.flickerUntil = now + 0.14 + Math.random() * 0.55
      }
    } else {
      L.flickerMul = Math.sin(now * 67 + L.seed) > 0.05 ? 1.05 : 0.06
    }
  }

  // --- First scripted Nightmare appearance ---------------------------------
  // Rushes straight down the hallway toward the player at the start to scare
  // them, then vanishes harmlessly (because the player doesn't have the gun yet).
  if (!defeated && !prog.beats.firstSighting && g.state === 'idle' && t > 1.8) {
    prog.beats.firstSighting = true
    nightmareSpawnStalk({ node: 'h10', linger: 1.5 })
    g.opacity = 0.85
    nightmareChase()
    emit('subtitle', { text: 'Something is rushing toward you—!', dur: 3.4 })
    d.nextStalkAt = t + 18
  }

  // --- Room checkpoints ----------------------------------------------------
  if (!prog.beats.foyerEnter && p.room === 'foyer') {
    prog.beats.foyerEnter = true
    emit('checkpoint', { label: 'Bloody foyer' })
  }
  if (!prog.beats.libraryEnter && p.room === 'library') {
    prog.beats.libraryEnter = true
    emit('subtitle', { text: 'Take the spectral pistol. In Nightmare Mode, she takes five hits.', dur: 5.0 })
    emit('checkpoint', { label: 'Library' })
  }
  if (!prog.beats.basementEnter && p.room === 'basement') {
    prog.beats.basementEnter = true
    audio.nightmareScream(p.x, p.floor + 1.5, p.z - 5, 0.78)
    emit('checkpoint', { label: 'Crimson cellar' })
  }

  if (defeated) {
    d.tension = d.fear
    return
  }

  // --- Escalating encounters -----------------------------------------------
  if (g.state === 'idle' && !p.hideId && t > d.nextStalkAt) {
    if (runtime.gun.owned) {
      // Once armed, she becomes relentlessly aggressive and hunts/attacks!
      if (Math.random() < 0.7) nightmareHunt()
      else nightmareSpawnStalk({})
      d.nextStalkAt = t + 8 + Math.random() * 6
    } else {
      // Before the gun: periodic harmless scare rushes & stalking appearances.
      if (Math.random() < 0.5) nightmareSpawnStalk({})
      else nightmareHunt()
      d.nextStalkAt = t + 15 + Math.random() * 9
    }
  }

  // --- Positional screaming / distorted laugh / reversed whispers ----------
  if (t > (d.nextScreamAt || 22) && g.state !== 'chasing' && g.state !== 'attacking') {
    d.nextScreamAt = t + 26 + Math.random() * 22
    const ang = Math.random() * Math.PI * 2
    const rad = 10 + Math.random() * 8
    audio.nightmareScream(p.x + Math.cos(ang) * rad, p.floor + 1.4, p.z + Math.sin(ang) * rad, 0.62)
  }

  if (t > (d.nextLaughAt || 16) && g.state !== 'chasing') {
    d.nextLaughAt = t + 22 + Math.random() * 18
    // Occasionally laughs right behind the player!
    const bx = p.x + Math.sin(p.yaw) * 4.5
    const bz = p.z + Math.cos(p.yaw) * 4.5
    if (audio.nightmareLaugh(bx, bz, { y: p.floor + 1.65, vol: 0.68 })) {
      if (Math.random() < 0.5) emit('subtitle', { text: 'Something laughs directly behind you.', dur: 3.4 })
    }
  }

  if (t > d.nextWhisperAt) {
    d.nextWhisperAt = t + 14 + Math.random() * 14
    const reversed = Math.random() < 0.5
    audio.nightmareWhisper((Math.random() < 0.5 ? -1 : 1) * (0.55 + Math.random() * 0.4), 2.0 + Math.random(), 0.52, reversed)
    if (Math.random() < 0.6) {
      emit('subtitle', { text: NM_WHISPER_LINES[Math.floor(Math.random() * NM_WHISPER_LINES.length)], dur: 3.6 })
    }
  }

  // --- Crying in distant rooms ---------------------------------------------
  if (d.cry) {
    const cry = d.cry
    if (p.room === cry.room || Math.hypot(p.x - cry.x, p.z - cry.z) < 3.0 || g.state === 'chasing' || t > cry.until) {
      audio.stopCry(true)
      d.cry = null
      d.nextCryAt = t + 22 + Math.random() * 16
    }
  } else if (g.state !== 'chasing' && t > d.nextCryAt) {
    const spot = CRY_SPOTS[Math.floor(Math.random() * CRY_SPOTS.length)]
    if (spot && spot.room !== p.room) {
      const occ = !hasLOS(spot.x, spot.z, p.x, p.z, runtime.doors, { ay: spot.y, by: p.floor })
      if (audio.nightmareCry(spot.x, spot.z, { y: spot.y + 1.3, muffle: occ ? 0.6 : 0.2, vol: 0.9, dur: 8.5 })) {
        d.cry = { room: spot.room, x: spot.x, z: spot.z, until: t + 12 }
      }
      d.nextCryAt = t + 24 + Math.random() * 18
    }
  }

  // --- Environmental horror: slamming doors --------------------------------
  if (t > d.nextCreakAt && g.state !== 'chasing') {
    d.nextCreakAt = t + 15 + Math.random() * 14
    for (const door of DOORS) {
      if (door.id === 'exit') continue
      const st = runtime.doors[door.id]
      if (!st || st.open < 0.4) continue
      const pt = doorPoint(door)
      const dd = Math.hypot(pt.x - p.x, pt.z - p.z)
      if (dd < 3.0 || dd > 13) continue
      st.target = 0
      st.speed = 4.6
      st.slamOnClose = true
      audio.slam(soundPan(pt.x, pt.z), 0.72)
      nightmareInvestigate(pt.x, pt.z, { search: 4.5 })
      break
    }
  }

  // --- Heavy nearby ghost footsteps ----------------------------------------
  if (t > d.nextStepsAt && g.state === 'idle' && !p.hideId) {
    d.nextStepsAt = t + 16 + Math.random() * 12
    const pan = (Math.random() < 0.5 ? -1 : 1) * (0.55 + Math.random() * 0.35)
    for (let i = 0; i < 4; i++) {
      d.stepQueue.push({ at: now + 0.15 + i * 0.42, pan, vol: 0.52 })
    }
  }
  if (d.stepQueue.length) {
    for (let i = d.stepQueue.length - 1; i >= 0; i--) {
      if (now >= d.stepQueue[i].at) {
        audio.nightmareHeavyStep(d.stepQueue[i].pan, d.stepQueue[i].vol)
        d.stepQueue.splice(i, 1)
      }
    }
  }

  d.tension = d.fear
}
