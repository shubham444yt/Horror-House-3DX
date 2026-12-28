// Game engine: owns the main simulation tick, phase transitions, checkpoints,
// jumpscares, the ending, and the debug hook used for automated verification.
import {
  runtime, resetDoors, resetLights, resetPlayer, resetGhost, resetDirector, resetGun, resetHeartbeat, hideSpotById,
} from './runtime'
import { useGame } from './store'
import { emptyProgress, normalizeProgress, writeSave, loadSave, countClues } from './save'
import { getModeConfig, isNightmare, MODE_NORMAL, MODE_NIGHTMARE } from './modes'
import { audio } from './audio'
import { input, bindInput, requestPointerLock, releasePointerLock, setInputEnabled, consumePress, clearPressed } from './input'
import {
  DOORS, EYE_STAND, EYE_CROUCH, NOTES, INSPECTS, START, floorY, doorPoint, roomAt, resolveCircle, yawTo, angleDelta, NAV_NODES,
  AMMO_PICKUPS, SPECTRAL_START_AMMO, SPECTRAL_CAP, rayBlockDistance, hasLOS, findPath,
} from './plan'
import { updatePlayer } from './player'
import {
  updateGhost, ghostOnNoise, ghostInvestigate, ghostCooldown, ghostPeekAt, ghostSpawnStalk, ghostChase, ghostOnHit, ghostDefeat, soundPan,
} from './ghost'
import {
  updateNightmareGhost, nightmareGhostOnNoise, nightmareGhostOnHit, nightmareGhostDefeat, nightmareHunt,
} from './nightmareGhost'
import { updateDirector, directorNotify, initDirectorSchedule } from './director'
import { updateNightmareDirector, initNightmareDirector } from './nightmareDirector'
import { updateHeartbeat } from './heartbeat'
import { updateInteraction } from './interaction'

let runToken = 0
let subtitleSeq = 0
let bound = false

function doorMapNum() {
  const m = {}
  for (const id in runtime.doors) m[id] = runtime.doors[id].open
  return m
}

// Unified exit gate rule for BOTH Normal and Nightmare modes:
// any 2 truths + the golden key + banishing the ghost unlock the front door.
const REQUIRED_TRUTHS = 2

function canEscapeHouse(prog) {
  return countClues(prog) >= REQUIRED_TRUTHS && !!prog.hasKey && !!prog.ghostDefeated
}

function missingExitText(prog) {
  const missing = []
  const left = REQUIRED_TRUTHS - countClues(prog)
  if (left > 0) missing.push(`${left} more truth${left === 1 ? '' : 's'}`)
  if (!prog.hasKey) missing.push('the golden key')
  if (!prog.ghostDefeated) missing.push(isNightmare(runtime.mode) ? 'banishing the nightmare' : 'banishing the ghost')
  return missing.join(', ')
}

function maybeUnlockExit(prog) {
  if (!canEscapeHouse(prog)) return false
  const ds = runtime.doors.exit
  if (!ds.locked) return false
  ds.locked = false
  ds.target = 1
  ds.speed = 0.85
  audio.clink(1400, 0.45)
  audio.creak(0, { dur: 1.4, vol: 0.7, f0: 290, f1: 115, rate: 7 })
  showSubtitle('The seals break. The front door unlocks.', 5.0)
  showHint('The front door is unlocked — escape the mansion', 5.5)
  saveCheckpoint('Front door unlocked')
  return true
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj))
}

function showSubtitle(text, dur = 4) {
  subtitleSeq++
  runtime.subtitleUntil = runtime.time + dur
  useGame.getState().setSubtitle({ text, id: subtitleSeq })
}

function showHint(text, dur = 3.2) {
  runtime.hintUntil = runtime.time + dur
  useGame.getState().setHint(text)
}

function syncProgress(prog) {
  useGame.getState().setProgress({
    ...prog,
    clues: { ...prog.clues },
    taken: { ...prog.taken },
    inspected: { ...prog.inspected },
    notesRead: { ...prog.notesRead },
    beats: { ...prog.beats },
  })
}

// ---------------------------------------------------------------------------
// Checkpoints
// ---------------------------------------------------------------------------
export function saveCheckpoint(label) {
  const st = useGame.getState()
  const mode = runtime.mode
  const p = runtime.player
  const checkpoint = {
    label,
    mode,
    runTime: +runtime.runTime.toFixed(1),
    pos: { x: +p.x.toFixed(2), z: +p.z.toFixed(2), yaw: +p.yaw.toFixed(3), floor: +p.floor.toFixed(2) },
    progress: clone(st.progress),
    battery: +runtime.flashlight.battery.toFixed(3),
    flashOn: runtime.flashlight.on,
    savedAt: Date.now(),
  }
  const save = { version: 1, checkpoint }
  writeSave(save, mode)
  if (mode === MODE_NIGHTMARE) st.setNightmareSave(save)
  else st.setSave(save)
}

function applyProgressToWorld(prog) {
  const cfg = getModeConfig(runtime.mode)
  const clues = countClues(prog)
  const L = runtime.lights
  const dead = (id) => {
    if (L[id]) {
      L[id].dead = true
      L[id].alive = 0
      L[id].flickerMul = 0
    }
  }
  if (!isNightmare(runtime.mode)) {
    if (clues >= 1) dead('bed')
    if (clues >= 2) dead('living')
    if (clues >= 3) {
      dead('vest')
      dead('hallA')
    }
    if (prog.hasKey) dead('hallB')
    if (prog.beats.landingEnter) dead('landing')
    const D = runtime.doors
    if (prog.beats.livingEnter) {
      D.vest.open = D.vest.target = 0
      D.living.open = D.living.target = 0.62
    }
    if (prog.beats.bedroomEnter) D.bedroom.open = D.bedroom.target = 0.6
    if (prog.beats.landingEnter) D.landing.open = D.landing.target = 0.6
  }

  // Spectral pistol, ammo, ghost health and the front door lock.
  const gun = runtime.gun
  gun.owned = !!prog.gunOwned
  gun.cap = cfg.ammoCap
  gun.ammo = Math.max(0, Math.min(gun.cap, Number.isFinite(prog.ammo) ? prog.ammo : 0))
  gun.cooldown = 0
  gun.kick = 0
  gun.flash = 0
  gun.reloadT = 0
  gun.reloadDur = cfg.reloadTime ?? RELOAD_TIME
  gun.autoReloadAt = gun.owned && gun.ammo <= 0 ? runtime.time + AUTO_RELOAD_DELAY : 0
  gun.tracers = []
  const D = runtime.doors
  const g = runtime.ghost
  g.maxHp = cfg.ghostHp
  if (prog.ghostDefeated) {
    g.hp = 0
    g.state = 'dead'
    g.opacity = 0
    g.targetOpacity = 0
    g.visible = false
  } else {
    g.hp = Math.max(1, Math.min(cfg.ghostHp, Number.isFinite(prog.ghostHp) ? prog.ghostHp : cfg.ghostHp))
  }
  // Front door stays locked until ALL 3 truths, golden key, and ghost defeat are achieved.
  D.exit.locked = !canEscapeHouse(prog)
}

// ---------------------------------------------------------------------------
// Mode switching (isolated title screens & saves)
// ---------------------------------------------------------------------------
export function enterNightmareTitle() {
  const st = useGame.getState()
  runtime.mode = MODE_NIGHTMARE
  st.setMode(MODE_NIGHTMARE)
  st.setSettingsOpen(false)
  st.setCreditsOpen(false)
  const nmSave = loadSave(MODE_NIGHTMARE)
  if (nmSave) st.setNightmareSave(nmSave)
  audio.ensure()
  audio.setVolumes(st.settings)
  audio.enterTitle()
  audio.nightmareWhisper(0, 2.2, 0.45, true)
  resetDoors()
  resetLights()
  resetDirector()
  resetHeartbeat()
  resetGun(MODE_NIGHTMARE)
  resetGhost('title', MODE_NIGHTMARE)
  resetPlayer({ x: START.x, z: START.z, yaw: START.yaw, pitch: 0 })
  runtime.playing = false
  runtime.fade.value = 0
  runtime.fade.target = 0
  st.setPhase('title')
}

export function enterNormalTitle() {
  const st = useGame.getState()
  runtime.mode = MODE_NORMAL
  st.setMode(MODE_NORMAL)
  st.setSettingsOpen(false)
  st.setCreditsOpen(false)
  const nSave = loadSave(MODE_NORMAL)
  if (nSave) st.setSave(nSave)
  audio.ensure()
  audio.setVolumes(st.settings)
  audio.enterTitle()
  resetDoors()
  resetLights()
  resetDirector()
  resetHeartbeat()
  resetGun(MODE_NORMAL)
  resetGhost('title', MODE_NORMAL)
  resetPlayer({ x: START.x, z: START.z, yaw: START.yaw, pitch: 0 })
  runtime.playing = false
  runtime.fade.value = 0
  runtime.fade.target = 0
  st.setPhase('title')
}

// ---------------------------------------------------------------------------
// Run lifecycle
// ---------------------------------------------------------------------------
export function startRun({ fresh = false, checkpoint = null, mode = runtime.mode } = {}) {
  const st = useGame.getState()
  const settings = st.settings
  const cfg = getModeConfig(mode)
  const nm = isNightmare(mode)
  runtime.mode = mode
  st.setMode(mode)
  runToken++
  runtime.runToken = runToken
  runtime.events = []
  audio.ensure()
  audio.start()
  audio.setVolumes(settings)
  audio.setPaused(false)
  audio.setDuck(1)

  resetDoors()
  resetLights()
  resetDirector()
  resetHeartbeat()
  resetGhost('idle', mode)
  resetGun(mode)
  runtime.debug.ghostFrozen = false
  runtime.stepEvent = null
  runtime.escaping = null
  runtime.ended = false
  runtime.runTime = 0
  runtime.fade.value = 0
  runtime.fade.target = 0
  runtime.fade.speed = 2

  let prog
  let start = { x: START.x, z: START.z, yaw: START.yaw, floor: 0 }
  let battery = 1
  let flashOn = true
  if (!fresh && checkpoint) {
    prog = clone(normalizeProgress(checkpoint.progress, mode))
    if (checkpoint.pos) {
      start = { x: checkpoint.pos.x, z: checkpoint.pos.z, yaw: checkpoint.pos.yaw ?? 0, floor: checkpoint.pos.floor ?? 0 }
    }
    battery = checkpoint.battery ?? 1
    flashOn = checkpoint.flashOn ?? true
  } else {
    prog = emptyProgress(mode)
  }

  resetPlayer({ x: start.x, z: start.z, yaw: start.yaw, pitch: 0 })
  runtime.player.floor = floorY(start.x, start.z, start.floor ?? 0)
  runtime.flashlight.battery = battery
  runtime.flashlight.on = flashOn && battery > 0.02
  runtime.flashlight.mult = runtime.flashlight.on ? 1 : 0

  applyProgressToWorld(prog)
  if (nm) {
    initNightmareDirector()
  } else {
    initDirectorSchedule()
    const d = runtime.director
    d.nextStalkAt = runtime.runTime + (prog.beats.firstSighting ? 8 : 9.5)
    if (prog.beats.firstSighting) d.nextPeekAt = runtime.runTime + 14
  }

  const p = runtime.player
  p.room = roomAt(p.x, p.z, p.floor)
  p.camY = p.floor + EYE_STAND
  p.hideCam = p.hideCam || null

  runtime.camera.x = p.x
  runtime.camera.y = p.camY
  runtime.camera.z = p.z
  runtime.camera.yaw = p.yaw
  runtime.camera.pitch = 0
  runtime.camera.roll = 0
  runtime.camera.fov = 68
  runtime.playing = true
  runtime.jump.active = false
  runtime.jump.done = false
  runtime.activeHide = null
  runtime.prompt = null
  runtime.promptTarget = null
  runtime.subtitleUntil = 0
  runtime.hintUntil = 0

  if (prog.ghostDefeated) {
    // The ghost was already banished: keep her gone.
    const g = runtime.ghost
    g.hp = 0
    g.state = 'dead'
    g.opacity = 0
    g.targetOpacity = 0
    g.visible = false
    runtime.doors.exit.locked = false
  } else if (prog.beats.firstSighting) {
    // Ghost starts far away and inactive after a continue.
    const g = runtime.ghost
    g.x = -3.4
    g.z = -12.4
    g.y = -3
    g.opacity = 0
    g.visible = false
    g.state = 'idle'
  }

  st.setProgress(prog)
  st.setPhase('playing')
  st.setHud(true)
  st.setNote(null)
  st.setHide(null)
  st.setEnding(null)
  st.setHint(null)
  st.setSubtitle(null)
  st.setSettingsOpen(false)
  st.setCreditsOpen(false)
  st.setPrompt(null)

  input.keys.clear()
  clearPressed()
  setInputEnabled(true)
  requestPointerLock()

  if (fresh) {
    saveCheckpoint(nm ? 'Bloody entrance' : 'Entrance hall')
    if (st.settingsOpen) st.setSettingsOpen(false)
  } else {
    showHint(`Continued — ${checkpoint?.label || 'checkpoint'}`, 3.2)
  }
}

export function newGame(mode = runtime.mode) {
  const st = useGame.getState()
  runtime.mode = mode
  st.setMode(mode)
  audio.ensure()
  audio.start()
  audio.setVolumes(st.settings)
  st.setSettingsOpen(false)
  st.setCreditsOpen(false)
  st.setPhase('intro')
  // Make sure the title scene is reset behind the intro
  resetGhost('title', mode)
  resetGun(mode)
  resetHeartbeat()
  resetPlayer({ x: START.x, z: START.z, yaw: START.yaw, pitch: 0 })
  resetDoors()
  resetLights()
  resetDirector()
  runtime.playing = false
  runtime.fade.value = 0
  runtime.fade.target = 0
}

export function beginFromIntro() {
  startRun({ fresh: true, mode: runtime.mode })
}

export function continueGame(mode = runtime.mode) {
  const save = loadSave(mode)
  if (!save || !save.checkpoint) return false
  runtime.mode = mode
  const st = useGame.getState()
  st.setMode(mode)
  audio.ensure()
  audio.start()
  if (mode === MODE_NIGHTMARE) st.setNightmareSave(save)
  else st.setSave(save)
  startRun({ checkpoint: save.checkpoint, mode })
  return true
}

export function pauseGame() {
  const st = useGame.getState()
  if (st.phase !== 'playing') return
  releasePointerLock()
  setInputEnabled(false)
  audio.setPaused(true)
  runtime.playing = false
  st.setPhase('paused')
  st.setPrompt(null)
  runtime.prompt = null
  runtime.promptTarget = null
}

export function resumeGame() {
  const st = useGame.getState()
  if (st.phase !== 'paused') return
  audio.setPaused(false)
  runtime.playing = true
  setInputEnabled(true)
  clearPressed()
  input.keys.clear()
  st.setPhase('playing')
  requestPointerLock()
}

export function quitToTitle() {
  releasePointerLock()
  setInputEnabled(false)
  audio.enterTitle()
  resetGhost('title', runtime.mode)
  resetHeartbeat()
  resetPlayer({ x: START.x, z: START.z, yaw: START.yaw, pitch: 0 })
  resetDoors()
  resetLights()
  resetDirector()
  runtime.playing = false
  runtime.jump.active = false
  runtime.runTime = 0
  runtime.fade.value = 0
  runtime.fade.target = 0
  const st = useGame.getState()
  st.setPhase('title')
  st.setPrompt(null)
  st.setHide(null)
  st.setNote(null)
  st.setHint(null)
  st.setSubtitle(null)
  st.setEnding(null)
  st.setHud(false)
  st.setSettingsOpen(false)
  st.setCreditsOpen(false)
}

export function retryFromCheckpoint() {
  const st = useGame.getState()
  const mode = runtime.mode
  const save = mode === MODE_NIGHTMARE ? (st.nightmareSave || loadSave(MODE_NIGHTMARE)) : (st.save || loadSave(MODE_NORMAL))
  audio.setPaused(false)
  if (save?.checkpoint) {
    startRun({ checkpoint: save.checkpoint, mode })
  } else {
    startRun({ fresh: true, mode })
  }
}

// ---------------------------------------------------------------------------
// Notes, items, doors, hiding
// ---------------------------------------------------------------------------
export function openNote(id) {
  const note = NOTES.find((n) => n.id === id)
  if (!note) return
  const st = useGame.getState()
  releasePointerLock()
  setInputEnabled(false)
  audio.pickupPaper()
  const prog = st.progress
  if (!prog.clues[id]) {
    prog.clues[id] = true
    prog.notesRead[id] = true
    syncProgress(prog)
    const n = countClues(prog)
    showHint(n >= REQUIRED_TRUTHS ? `Truth found — ${n} of ${REQUIRED_TRUTHS} (complete)` : `Truth found — ${n} of ${REQUIRED_TRUTHS}`, 3.6)
    saveCheckpoint(`Clue — ${note.title}`)
    directorNotify('clue', { id })
    audio.whisper(0.3, 2.0, 0.35)
    maybeUnlockExit(prog)
  }
  st.setNote({ id, title: note.title, body: note.body, sign: note.sign })
  st.setPhase('note')
  st.setPrompt(null)
  runtime.prompt = null
  runtime.promptTarget = null
}

export function closeNote() {
  const st = useGame.getState()
  if (st.phase !== 'note') return
  st.setNote(null)
  st.setPhase('playing')
  setInputEnabled(true)
  clearPressed()
  input.keys.clear()
  requestPointerLock()
}

function toggleDoor(id) {
  const door = DOORS.find((d) => d.id === id)
  const st = runtime.doors[id]
  if (!door || !st) return
  const pt = doorPoint(door)
  if (st.open > 0.35 || st.target > 0.35) {
    st.target = 0
    st.speed = 2.2
    audio.creak(soundPan(pt.x, pt.z), { dur: 0.55, vol: 0.4, f0: 360, f1: 180, rate: 9 })
    if (st.open > 0.2) runtime.doors[id].slamOnClose = st.open > 0.9
  } else {
    st.target = 1
    st.speed = 2.7
    audio.creak(soundPan(pt.x, pt.z), { dur: 0.7, vol: 0.42, f0: 300 + Math.random() * 120, f1: 520, rate: 10 })
    directorNotify('doorOpened', { loud: false })
  }
}

export function hideInSpot(id) {
  const spot = hideSpotById(id)
  if (!spot) return
  const p = runtime.player
  const g = runtime.ghost
  const wasChasing = g.state === 'chasing'
  const dd = Math.hypot(g.x - spot.point.x, g.z - spot.point.z)
  p.hideId = id
  p.hideYawOffset = 0
  p.hideBlend = 0
  p.hideT = 0
  p.pitch = 0
  p.hideCam = { ...spot.cam, yaw: spot.yaw }
  runtime.activeHide = spot
  g.hiddenCaught = wasChasing && dd < 3.6
  if (wasChasing && g.hiddenCaught) g.catchT = 0
  audio.creak(soundPan(spot.point.x, spot.point.z), { dur: 0.35, vol: 0.32, f0: 300, f1: 210, rate: 12 })
  useGame.getState().setHide({ id: spot.id, name: spot.name })
  showHint('Hold still. Breathe slowly.', 3)
}

export function leaveHide() {
  const p = runtime.player
  if (!p.hideId) return
  if (p.hideCam) p.yaw = p.hideCam.yaw + p.hideYawOffset
  p.hideId = null
  runtime.activeHide = null
  runtime.ghost.hiddenCaught = false
  runtime.ghost.catchT = 0
  useGame.getState().setHide(null)
  audio.creak(soundPan(p.x, p.z), { dur: 0.3, vol: 0.25, f0: 280, f1: 220, rate: 12 })
}

// The front door stays held shut while the ghost exists. Interacting with it
// (or walking through the opened doorway) leads to the victory screen.
function tryExit() {
  const st = useGame.getState()
  const prog = st.progress
  if (!canEscapeHouse(prog)) {
    audio.creak(0, { dur: 0.4, vol: 0.3, f0: 260, f1: 200, rate: 5 })
    showSubtitle(`The front door will not open. Still needed: ${missingExitText(prog)}.`, 4.6)
    return
  }
  const ds = runtime.doors.exit
  if (ds.open > 0.6) {
    finishEscape()
    return
  }
  ds.locked = false
  ds.target = 1
  ds.speed = 1.15
  audio.clink(1400, 0.45)
  audio.creak(0, { dur: 1.7, vol: 0.85, f0: 290, f1: 115, rate: 7 })
  showSubtitle('The lock gives way. Step out into the lane.', 3.6)
}

function finishEscape() {
  const st = useGame.getState()
  if (st.phase !== 'playing' && st.phase !== 'note') return
  const prog = st.progress
  releasePointerLock()
  setInputEnabled(false)
  const ds = runtime.doors.exit
  ds.locked = false
  ds.target = 1
  const clues = countClues(prog)
  audio.setDuck(0.35)
  st.setEnding({ clues, trueEnding: clues >= 3, time: runtime.runTime })
  st.setPhase('escaped')
  st.setPrompt(null)
  st.setHide(null)
  st.setNote(null)
  runtime.prompt = null
  runtime.promptTarget = null
  runtime.escaping = { t: 0 }
  runtime.fade.target = 1
  runtime.fade.speed = 0.85
  runtime.playing = false
}

// ---------------------------------------------------------------------------
// Spectral pistol
// ---------------------------------------------------------------------------
function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, radius) {
  const lx = ox - cx
  const ly = oy - cy
  const lz = oz - cz
  const b = lx * dx + ly * dy + lz * dz
  const c = lx * lx + ly * ly + lz * lz - radius * radius
  const disc = b * b - c
  if (disc < 0) return null
  const t = -b - Math.sqrt(disc)
  return t > 0.1 ? t : null
}

function ghostIsTargetable(g) {
  return (
    g.hp > 0 &&
    g.visible &&
    g.opacity > 0.1 &&
    g.state !== 'idle' &&
    g.state !== 'cooldown' &&
    g.state !== 'title' &&
    g.state !== 'dying' &&
    g.state !== 'dead'
  )
}

// The ghost is only vulnerable while she is caught in the flashlight beam.
function isGhostIlluminated(g) {
  const f = runtime.flashlight
  if (!f.on || f.mult <= 0.05) return false
  const cam = runtime.camera
  const p = runtime.player
  const cx = g.x
  const cy = g.y + 1.15
  const cz = g.z
  const tx = cx - cam.x
  const ty = cy - cam.y
  const tz = cz - cam.z
  const dist = Math.hypot(tx, ty, tz)
  if (dist > 16 || dist < 0.2) return false
  const cp = Math.cos(cam.pitch)
  const fx = -Math.sin(cam.yaw) * cp
  const fy = Math.sin(cam.pitch)
  const fz = -Math.cos(cam.yaw) * cp
  const dot = (tx * fx + ty * fy + tz * fz) / dist
  if (dot < 0.86) return false
  return hasLOS(p.x, p.z, g.x, g.z, doorMapNum(), { ay: p.floor, by: g.y, eye: 1.2 })
}

function onGhostDefeated() {
  const st = useGame.getState()
  const prog = st.progress
  const nm = isNightmare(runtime.mode)
  prog.ghostDefeated = true
  prog.ghostHp = 0
  prog.ammo = runtime.gun.ammo
  syncProgress(prog)
  audio.stopAttackSounds()
  if (nm) audio.nightmareDeath()
  else audio.ghostDissolve()
  audio.setDuck(0.7)
  runtime.director.fear = Math.min(runtime.director.fear, 0.2)
  runtime.director.cry = null
  if (canEscapeHouse(prog)) {
    const ds = runtime.doors.exit
    ds.locked = false
    ds.target = 1
    ds.speed = 0.85
    showSubtitle(
      nm
        ? 'A final shriek shatters into crimson smoke. The front door unlocks.'
        : 'She comes apart like breath on cold glass. The front door unlocks.',
      5.4,
    )
    showHint('The front door is unlocked — escape the mansion', 5.5)
    saveCheckpoint(nm ? 'Nightmare banished' : 'Ghost banished')
  } else {
    runtime.doors.exit.locked = true
    showSubtitle(
      nm
        ? `A final shriek shatters into crimson smoke — but the door stays sealed. Still needed: ${missingExitText(prog)}.`
        : `She comes apart like breath on cold glass — but the door stays sealed. Still needed: ${missingExitText(prog)}.`,
      5.8,
    )
    showHint(`Ghost banished · Still needed: ${missingExitText(prog)}`, 5.5)
    saveCheckpoint(nm ? 'Nightmare banished' : 'Ghost banished')
  }
}

const RELOAD_TIME = 1.35
const AUTO_RELOAD_DELAY = 0.35

function startReload({ manual = false } = {}) {
  const st = useGame.getState()
  const g = runtime.gun
  const p = runtime.player
  if (!g.owned || st.phase !== 'playing' || !runtime.playing || p.hideId) return false
  if (g.reloadT > 0) return false
  if (g.ammo >= SPECTRAL_START_AMMO) {
    if (manual) showHint('Cylinder is already loaded', 1.8)
    return false
  }
  g.autoReloadAt = 0
  g.reloadDur = RELOAD_TIME
  g.reloadT = RELOAD_TIME
  g.cooldown = Math.max(g.cooldown, 0.25)
  audio.gunReload()
  showHint('Reloading…', RELOAD_TIME + 0.1)
  return true
}

function finishReload() {
  const st = useGame.getState()
  const g = runtime.gun
  const prog = st.progress
  g.reloadT = 0
  g.autoReloadAt = 0
  g.ammo = Math.max(g.ammo, SPECTRAL_START_AMMO)
  prog.ammo = g.ammo
  syncProgress(prog)
  audio.gunReloadComplete()
  showHint(`Reloaded — ${g.ammo} rounds`, 2.0)
}

function updateGun(dt) {
  const g = runtime.gun
  const p = runtime.player
  g.cooldown = Math.max(0, g.cooldown - dt)
  g.kick = Math.max(0, g.kick - dt * 6.5)
  g.flash = Math.max(0, g.flash - dt)
  if (g.reloadT > 0) {
    g.reloadT = Math.max(0, g.reloadT - dt)
    if (g.reloadT === 0) finishReload()
  } else if (g.autoReloadAt > 0 && runtime.time >= g.autoReloadAt && g.owned && g.ammo <= 0 && !p.hideId) {
    startReload()
  }
  if (g.tracers.length) {
    for (const tr of g.tracers) tr.t += dt
    g.tracers = g.tracers.filter((tr) => tr.t < tr.life)
  }
}

function tryFire() {
  const st = useGame.getState()
  const g = runtime.gun
  const p = runtime.player
  const prog = st.progress
  if (!g.owned || st.phase !== 'playing' || !runtime.playing || p.hideId) return
  if (g.reloadT > 0) return
  if (g.cooldown > 0) return
  if (g.ammo <= 0) {
    audio.gunEmpty()
    startReload()
    return
  }
  g.ammo -= 1
  prog.ammo = g.ammo
  g.cooldown = 0.42
  g.kick = 1
  g.flash = 0.08
  g.lastShotAt = runtime.time
  if (g.ammo <= 0) g.autoReloadAt = runtime.time + AUTO_RELOAD_DELAY
  audio.gunShot()
  const nm = isNightmare(runtime.mode)
  if (nm) nightmareGhostOnNoise(p.x, p.z, 1.0)

  // climbing recoil on the view
  p.pitch = Math.min(1.42, p.pitch + 0.03)
  p.yaw += (Math.random() - 0.5) * 0.008

  const cam = runtime.camera
  const cp = Math.cos(cam.pitch)
  const dx = -Math.sin(cam.yaw) * cp
  const dy = Math.sin(cam.pitch)
  const dz = -Math.cos(cam.yaw) * cp
  const ox = cam.x
  const oy = cam.y
  const oz = cam.z

  const gx = runtime.ghost
  let ghostT = Infinity
  if (ghostIsTargetable(gx)) {
    for (const cy of [gx.y + 0.55, gx.y + 1.2, gx.y + 1.85]) {
      const t = raySphere(ox, oy, oz, dx, dy, dz, gx.x, cy, gx.z, 0.55)
      if (t != null && t < ghostT) ghostT = t
    }
  }
  const blockT = rayBlockDistance(ox, oy, oz, dx, dy, dz, 48, doorMapNum())
  const hitGhost = ghostT < blockT && ghostT < 48
  const hitT = hitGhost ? ghostT : blockT

  // Muzzle position and a spectral tracer to the impact point.
  const rx = Math.cos(cam.yaw)
  const rz = -Math.sin(cam.yaw)
  const mx = ox + dx * 0.55 + rx * 0.16
  const my = oy + dy * 0.55 - 0.13
  const mz = oz + dz * 0.55 + rz * 0.16
  const endT = Math.min(hitT, 42)
  g.tracers.push({
    x1: mx, y1: my, z1: mz,
    x2: ox + dx * endT, y2: oy + dy * endT, z2: oz + dz * endT,
    t: 0, life: 0.16,
    hit: hitGhost,
  })
  if (g.tracers.length > 6) g.tracers.shift()

  if (hitGhost) {
    const lit = isGhostIlluminated(gx)
    if (!lit) {
      gx.hitFlash = 0.25
      audio.gunWard()
      showHint('The shot sputters off her — catch her in the flashlight beam', 3)
      syncProgress(prog)
      return
    }
    const maxHp = gx.maxHp || getModeConfig(runtime.mode).ghostHp
    const hp = Math.max(0, gx.hp - 1)
    gx.hp = hp
    prog.ghostHp = hp
    prog.ammo = g.ammo
    if (hp <= 0) {
      if (nm) nightmareGhostDefeat()
      else ghostDefeat()
      syncProgress(prog)
      onGhostDefeated()
    } else {
      if (nm) {
        nightmareGhostOnHit()
        showHint(`Direct hit — ${hp} of ${maxHp} remaining`, 2.6)
      } else {
        ghostOnHit()
        audio.gunHit()
        audio.ghostHurt()
        showHint(`She recoils — ${hp} of ${maxHp}`, 2.6)
      }
      syncProgress(prog)
      runtime.director.fear = Math.min(1, runtime.director.fear + 0.08)
      saveCheckpoint('Spectral hit')
    }
  } else {
    syncProgress(prog)
  }
}

function handleAction(target) {
  if (!target) return
  const st = useGame.getState()
  const prog = st.progress
  switch (target.kind) {
    case 'note':
      openNote(target.id)
      break
    case 'key': {
      if (prog.hasKey) break
      prog.hasKey = true
      syncProgress(prog)
      audio.clink(1750, 0.5)
      audio.clink(2380, 0.22)
      showHint('Golden key taken', 3.2)
      saveCheckpoint('Golden key')
      directorNotify('key', {})
      maybeUnlockExit(prog)
      break
    }
    case 'battery': {
      if (prog.taken[target.id]) break
      prog.taken[target.id] = true
      syncProgress(prog)
      runtime.flashlight.battery = 1
      audio.clink(860, 0.32)
      showHint('Spare battery taken — the light never dims', 3)
      break
    }
    case 'gun': {
      if (prog.gunOwned || prog.taken.gun) break
      prog.taken.gun = true
      prog.gunOwned = true
      runtime.gun.owned = true
      const gunCap = runtime.gun.cap || SPECTRAL_CAP
      runtime.gun.ammo = Math.min(gunCap, Math.max(SPECTRAL_START_AMMO, prog.ammo || 0))
      runtime.gun.reloadT = 0
      runtime.gun.autoReloadAt = 0
      prog.ammo = runtime.gun.ammo
      syncProgress(prog)
      audio.gunPickup()
      showHint(`Spectral pistol equipped — ${runtime.gun.ammo} rounds · R to reload · auto-reloads when empty`, 4.2)
      if (isNightmare(runtime.mode) && !prog.ghostDefeated) {
        audio.nightmareScream(runtime.player.x, runtime.player.floor + 1.5, runtime.player.z - 8, 0.8)
        showSubtitle('She senses the pistol. Now she will not stop.', 4.6)
        if (runtime.ghost.state === 'idle' || runtime.ghost.state === 'retreating') nightmareHunt()
      }
      saveCheckpoint('Spectral pistol')
      break
    }
    case 'ammo': {
      if (prog.taken[target.id]) break
      const pak = AMMO_PICKUPS.find((a) => a.id === target.id)
      prog.taken[target.id] = true
      const ammoCap = runtime.gun.cap || SPECTRAL_CAP
      runtime.gun.ammo = Math.min(ammoCap, runtime.gun.ammo + (pak?.amount || 6))
      if (runtime.gun.ammo >= SPECTRAL_START_AMMO) {
        runtime.gun.reloadT = 0
        runtime.gun.autoReloadAt = 0
      }
      prog.ammo = runtime.gun.ammo
      syncProgress(prog)
      audio.clink(980, 0.38)
      audio.clink(1480, 0.2)
      showHint(`Spectral rounds — ${runtime.gun.ammo}${runtime.gun.owned ? '' : ' (pick up the pistol in the library)'}`, 3.4)
      saveCheckpoint('Spectral rounds')
      break
    }
    case 'inspect': {
      const it = INSPECTS.find((i) => i.id === target.id)
      if (!it) break
      prog.inspected[it.id] = true
      showSubtitle(it.line, 6.4)
      audio.uiClick()
      break
    }
    case 'door':
      toggleDoor(target.id)
      break
    case 'exit':
      tryExit()
      break
    case 'hide':
      hideInSpot(target.id)
      break
    case 'unhide':
      leaveHide()
      break
    default:
      break
  }
}

// ---------------------------------------------------------------------------
// Jumpscare / catch
// ---------------------------------------------------------------------------
function triggerCatch() {
  const st = useGame.getState()
  const settings = st.settings
  const p = runtime.player
  const g = runtime.ghost
  releasePointerLock()
  setInputEnabled(false)
  const j = runtime.jump
  j.active = true
  j.t = 0
  j.done = false
  j.kind = 'caught'
  j.reduced = !!settings.reducedJumpscare
  j.x = p.x
  j.z = p.z
  st.setPrompt(null)
  runtime.prompt = null
  runtime.promptTarget = null
  audio.setDuck(0.5)
  if (j.reduced) {
    audio.jumpscare(true)
    runtime.fade.target = 1
    runtime.fade.speed = 2.2
  } else {
    const nm = isNightmare(runtime.mode)
    if (nm) audio.nightmareAttack()
    else audio.jumpscare(false)
    const fx = -Math.sin(p.yaw)
    const fz = -Math.cos(p.yaw)
    const res = resolveCircle(p.x + fx * 1.2, p.z + fz * 1.2, 0.25, doorMapNum(), p.floor)
    j.x = res.x
    j.z = res.z
    g.state = 'jumpscare'
    g.x = res.x
    g.z = res.z
    g.y = floorY(res.x, res.z, p.floor)
    g.yaw = yawTo(res.x, res.z, p.x, p.z)
    g.faceYaw = g.yaw
    g.opacity = 1
    g.targetOpacity = 1
    g.visible = true
    g.pose = 'lunge'
    g.lunge = 0
    g.mouth = 0
    g.laugh = 0
    audio.playLaugh(g.x, g.z, { y: g.y + 1.5, force: true, vol: 0.9, muffle: 0, dur: 4.2 })
  }
  runtime.director.fear = 1
  st.setPhase('jumpscare')
  runtime.playing = false
}

function updateJumpscare(dt) {
  const j = runtime.jump
  const p = runtime.player
  const g = runtime.ghost
  const cam = runtime.camera
  j.t += dt
  const dur = j.reduced ? 0.6 : 1.25
  if (!j.reduced) {
    const eye = { x: p.x, y: cam.y, z: p.z }
    const gy = g.y + 1.68
    const dx = g.x - p.x
    const dz = g.z - p.z
    const dy = gy - eye.y
    const yaw = Math.atan2(-dx, -dz)
    const pitch = Math.atan2(dy, Math.hypot(dx, dz) || 0.001)
    const k = Math.min(1, j.t / 0.2)
    const amp = k * 0.03
    cam.x = p.x + (Math.random() - 0.5) * amp
    cam.y = eye.y + (Math.random() - 0.5) * amp
    cam.z = p.z + (Math.random() - 0.5) * amp
    cam.yaw = yaw + (Math.random() - 0.5) * 0.03 * k
    cam.pitch = pitch
    cam.roll = (Math.random() - 0.5) * 0.08 * k
    cam.fov = 62 + k * 24
    // the ghost rushes the lens
    const rush = Math.min(1, j.t / (dur * 0.72))
    const dist = 1.35 - rush * 0.62
    const fx = -Math.sin(yaw)
    const fz = -Math.cos(yaw)
    g.x = p.x + fx * dist
    g.z = p.z + fz * dist
    g.y = floorY(g.x, g.z, p.floor)
    g.lunge = rush
    g.mouth = rush
    g.yaw = yawTo(g.x, g.z, p.x, p.z)
    g.faceYaw = g.yaw
    g.opacity = 1
    g.tilt = Math.sin(j.t * 40) * 0.06
  }
  if (j.t >= dur && !j.done) {
    j.done = true
    runtime.fade.target = 1
    runtime.fade.speed = 3.2
    runtime.fade.value = Math.max(runtime.fade.value, 0.0)
    useGame.getState().setPhase('gameover')
    runtime.playing = false
    audio.setPaused(true)
    if (runtime.hintUntil) useGame.getState().setHint(null)
  }
}

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------
function updateTitleCamera() {
  const tt = runtime.title.t
  const cam = runtime.camera
  const x = 0.32 + Math.sin(tt * 0.07) * 0.1
  const y = 1.5 + Math.sin(tt * 0.13) * 0.02
  const z = 9.7 + Math.sin(tt * 0.045) * 0.32
  const tx = 0
  const ty = 1.42
  const tz = -8.5
  const dx = tx - x
  const dy = ty - y
  const dz = tz - z
  cam.x = x
  cam.y = y
  cam.z = z
  cam.yaw = Math.atan2(-dx, -dz)
  cam.pitch = Math.atan2(dy, Math.hypot(dx, dz))
  cam.roll = 0
  cam.fov = 57
}

function updatePlayingCamera(dt, settings) {
  const p = runtime.player
  const cam = runtime.camera
  const reduced = !!settings.reducedMotion
  const eyeY = p.floor + EYE_STAND + (EYE_CROUCH - EYE_STAND) * p.crouch
  if (p.camY == null) p.camY = eyeY
  p.camY += (eyeY - p.camY) * (1 - Math.exp(-13 * dt))

  const rx = Math.cos(p.yaw)
  const rz = -Math.sin(p.yaw)
  let bobY = 0
  let bobX = 0
  let roll = 0
  if (!reduced && !p.hideId) {
    bobY = Math.sin(p.bobPhase * 2) * 0.03 * p.bobAmp
    bobX = Math.sin(p.bobPhase) * 0.02 * p.bobAmp
    roll = Math.sin(p.bobPhase) * 0.007 * p.bobAmp
  }
  let x = p.x + rx * bobX
  let y = p.camY + bobY
  let z = p.z + rz * bobX
  let yaw = p.yaw
  let pitch = p.pitch
  let fov = 68

  if (p.hideBlend > 0.0005 && p.hideCam) {
    const b = p.hideBlend * p.hideBlend * (3 - 2 * p.hideBlend)
    x += (p.hideCam.x - x) * b
    y += (p.hideCam.y - y) * b
    z += (p.hideCam.z - z) * b
    yaw += angleDelta(yaw, p.hideCam.yaw + p.hideYawOffset) * b
  }

  const fear = runtime.director.fear
  if (!reduced) {
    fov += (p.sprinting ? 2.5 : 0) + fear * 1.6
    roll += Math.sin(runtime.time * 1.7) * 0.004 * fear
  }

  cam.x = x
  cam.y = y
  cam.z = z
  cam.yaw = yaw
  cam.pitch = pitch
  cam.roll = roll
  cam.fov = fov
}

// ---------------------------------------------------------------------------
// Doors animation
// ---------------------------------------------------------------------------
function updateDoors(dt) {
  for (const d of DOORS) {
    const st = runtime.doors[d.id]
    if (!st) continue
    const diff = st.target - st.open
    if (Math.abs(diff) > 0.0005) {
      const step = st.speed * dt
      st.open = Math.abs(diff) <= step ? st.target : st.open + Math.sign(diff) * step
      if (st.open === 0 && st.target === 0 && st.slamOnClose) {
        st.slamOnClose = false
        const pt = doorPoint(d)
        audio.slam(soundPan(pt.x, pt.z), 0.9)
        runtime.director.fear = Math.min(1, runtime.director.fear + 0.22)
        ghostOnNoise(pt.x, pt.z, 0.8)
      }
    }
  }
}

function processEvents() {
  if (!runtime.events.length) return
  const evs = runtime.events
  runtime.events = []
  for (const ev of evs) {
    if (ev.type === 'subtitle') showSubtitle(ev.text, ev.dur)
    else if (ev.type === 'checkpoint') saveCheckpoint(ev.label)
    else if (ev.type === 'hint') showHint(ev.text, ev.dur)
  }
}

// ---------------------------------------------------------------------------
// Main tick — called once per frame from the R3F simulation component.
// ---------------------------------------------------------------------------
export function tick(dt) {
  runtime.time += dt
  runtime.title.t += dt
  runtime.dt = dt
  audio.setListener(runtime.camera.x, runtime.camera.y, runtime.camera.z, runtime.camera.yaw)

  // Fade animation always runs
  if (runtime.fade.value !== runtime.fade.target) {
    const diff = runtime.fade.target - runtime.fade.value
    const step = runtime.fade.speed * dt
    runtime.fade.value = Math.abs(diff) <= step ? runtime.fade.target : runtime.fade.value + Math.sign(diff) * step
  }

  const st = useGame.getState()
  const phase = st.phase
  const settings = st.settings

  if (phase === 'title' || phase === 'intro') {
    updateTitleCamera()
    const cfg = getModeConfig(runtime.mode)
    const td = cfg.titleFogDensity + Math.sin(runtime.time * 0.2) * 0.002
    runtime.fog.density += (td - runtime.fog.density) * Math.min(1, dt * 1.5)
    const fc = runtime.fog.color
    const tc = cfg.titleFogColor
    fc[0] += (tc[0] - fc[0]) * Math.min(1, dt * 1.5)
    fc[1] += (tc[1] - fc[1]) * Math.min(1, dt * 1.5)
    fc[2] += (tc[2] - fc[2]) * Math.min(1, dt * 1.5)
    return
  }

  if (phase === 'playing') {
    const nm = isNightmare(runtime.mode)
    runtime.runTime += dt
    updatePlayer(dt)
    if (runtime.stepEvent) {
      const ev = runtime.stepEvent
      runtime.stepEvent = null
      if (nm) nightmareGhostOnNoise(ev.x, ev.z, ev.intensity)
      else ghostOnNoise(ev.x, ev.z, ev.intensity)
    }
    updatePlayingCamera(dt, settings)
    updateGun(dt)
    updateInteraction()
    if (consumePress('KeyE')) {
      handleAction(runtime.promptTarget)
      if (useGame.getState().phase !== 'playing') return
    }
    if (consumePress('KeyR')) startReload({ manual: true })
    if (consumePress('Mouse0')) tryFire()
    // Defeated ghost + unlocked door: walking out through the doorway ends the night.
    {
      const ex = runtime.doors.exit
      const pp = runtime.player
      if (canEscapeHouse(st.progress) && ex.open > 0.55 && pp.z > 11.68 && Math.abs(pp.x) < 1.05) {
        finishEscape()
        if (useGame.getState().phase !== 'playing') return
      }
    }
    updateDoors(dt)
    const res = runtime.debug.ghostFrozen ? null : nm ? updateNightmareGhost(dt) : updateGhost(dt)
    if (res === 'caught') {
      triggerCatch()
      return
    }
    if (nm) updateNightmareDirector(dt)
    else updateDirector(dt)
    updateHeartbeat(dt)
    processEvents()

    if (runtime.subtitleUntil && runtime.time > runtime.subtitleUntil) {
      runtime.subtitleUntil = 0
      st.setSubtitle(null)
    }
    if (runtime.hintUntil && runtime.time > runtime.hintUntil) {
      runtime.hintUntil = 0
      st.setHint(null)
    }
    const gh = runtime.ghost
    const near = gh.visible && gh.opacity > 0.08 && gh.state !== 'idle' && gh.state !== 'cooldown' && gh.state !== 'title'
    const ghostDist = near ? Math.hypot(gh.x - runtime.player.x, gh.z - runtime.player.z) : null
    audio.update(dt, {
      fear: runtime.director.fear,
      room: runtime.player.room,
      alive: true,
      roomPan: runtime.player.room === 'living' ? 0.55 : 0,
      ghostDist,
    })
    return
  }

  if (phase === 'jumpscare') {
    updateJumpscare(dt)
    audio.update(dt, { fear: 1, room: runtime.player.room, alive: true, ghostDist: 0.8 })
    return
  }

  if (phase === 'escaped') {
    updateDoors(dt)
    const cam = runtime.camera
    const p = runtime.player
    if (runtime.escaping) {
      runtime.escaping.t += dt
      const k = Math.min(1, runtime.escaping.t / 1.6)
      cam.x = p.x
      cam.y += (p.floor + EYE_STAND - cam.y) * Math.min(1, dt * 4)
      cam.z = p.z + k * 1.5
      cam.pitch += (0 - cam.pitch) * Math.min(1, dt * 3)
      cam.roll *= 0.9
      cam.fov = 68
    }
    runtime.director.fear += (0 - runtime.director.fear) * Math.min(1, dt * 1.2)
    audio.update(dt, { fear: runtime.director.fear * 0.5, room: runtime.player.room, alive: true })
  }
}

// ---------------------------------------------------------------------------
// Input binding (called once from the R3F canvas component)
// ---------------------------------------------------------------------------
export function attachEngineInput(canvas) {
  if (bound) return
  bound = true
  bindInput(canvas, {
    onEscape: () => {
      const phase = useGame.getState().phase
      if (phase === 'playing' && !input.locked) pauseGame()
      else if (phase === 'paused') resumeGame()
      else if (phase === 'note') closeNote()
    },
    onLockChange: (locked) => {
      const phase = useGame.getState().phase
      if (locked) {
        useGame.getState().setFallbackLook(false)
        return
      }
      if (phase === 'playing' && runtime.playing && !runtime.escaping) {
        pauseGame()
      }
    },
    onLockError: () => {
      useGame.getState().setFallbackLook(true)
      showHint('Pointer lock unavailable — hold right mouse to look around', 4.5)
    },
    onClickCanvas: () => {
      const phase = useGame.getState().phase
      if (phase === 'playing' && !input.locked && !input.fallback && runtime.playing) {
        requestPointerLock()
      }
    },
  })
}

export function detachEngineInput() {
  bound = false
}

// ---------------------------------------------------------------------------
// Debug / verification hook
// ---------------------------------------------------------------------------
function guessNodeFloor(x, z) {
  let best = 0
  let bd = Infinity
  for (const id in NAV_NODES) {
    const n = NAV_NODES[id]
    const d = Math.hypot(n.x - x, n.z - z)
    if (d < bd) {
      bd = d
      best = n.y ?? 0
    }
  }
  return best
}
export function installDebug() {
  if (typeof window === 'undefined') return
  const api = {
    runtime,
    store: useGame,
    state: () => {
      const st = useGame.getState()
      return {
        phase: st.phase,
        clues: st.progress.clues,
        hasKey: st.progress.hasKey,
        beats: { ...st.progress.beats },
        progress: st.progress,
        settings: st.settings,
        ending: st.ending,
        prompt: st.prompt,
        hide: st.hide,
        note: st.note ? st.note.id : null,
        save: st.save,
        player: { x: +runtime.player.x.toFixed(2), z: +runtime.player.z.toFixed(2), floor: +runtime.player.floor.toFixed(2), yaw: +runtime.player.yaw.toFixed(2), room: runtime.player.room, hideId: runtime.player.hideId, stamina: +runtime.player.stamina.toFixed(2), battery: +runtime.flashlight.battery.toFixed(2), flashOn: runtime.flashlight.on },
        ghost: { state: runtime.ghost.state, x: +runtime.ghost.x.toFixed(2), z: +runtime.ghost.z.toFixed(2), y: +runtime.ghost.y.toFixed(2), hp: runtime.ghost.hp, opacity: +runtime.ghost.opacity.toFixed(2), seen: runtime.ghost.seen, hiddenCaught: runtime.ghost.hiddenCaught },
        gun: {
          owned: runtime.gun.owned,
          ammo: runtime.gun.ammo,
          cooldown: +runtime.gun.cooldown.toFixed(2),
          reloading: runtime.gun.reloadT > 0,
          reloadT: +runtime.gun.reloadT.toFixed(2),
        },
        ghostDefeated: !!st.progress.ghostDefeated,
        exitLocked: runtime.doors.exit.locked,
        doors: Object.fromEntries(Object.entries(runtime.doors).map(([k, v]) => [k, +v.open.toFixed(2)])),
        lights: Object.fromEntries(Object.entries(runtime.lights).map(([k, v]) => [k, v.dead ? 'dead' : +(+v.flickerMul).toFixed(2)])),
        fear: +runtime.director.fear.toFixed(2),
        audio: audio.status(),
        cry: runtime.director.cry ? { ...runtime.director.cry } : null,
        runTime: +runtime.runTime.toFixed(1),
        fog: +runtime.fog.density.toFixed(4),
        cam: { x: +runtime.camera.x.toFixed(2), y: +runtime.camera.y.toFixed(2), z: +runtime.camera.z.toFixed(2), yaw: +runtime.camera.yaw.toFixed(2), pitch: +runtime.camera.pitch.toFixed(2) },
      }
    },
    teleport: (x, z, yaw, floorRef) => {
      const p = runtime.player
      p.x = x
      p.z = z
      if (yaw != null) p.yaw = yaw
      p.vx = 0
      p.vz = 0
      p.floor = floorY(x, z, floorRef ?? 0)
      p.room = roomAt(x, z, p.floor)
      p.camY = p.floor + (p.hideId ? (p.hideCam ? p.hideCam.y - p.floor : EYE_STAND) : EYE_STAND)
      runtime.camera.x = p.x
      runtime.camera.y = p.camY
      runtime.camera.z = p.z
    },
    lookAt: (x, y, z) => {
      const cam = runtime.camera
      const dx = x - cam.x
      const dy = y - cam.y
      const dz = z - cam.z
      runtime.player.yaw = Math.atan2(-dx, -dz)
      runtime.player.pitch = Math.atan2(dy, Math.hypot(dx, dz))
    },
    giveClue: (id) => openNote(id),
    closeNote,
    giveKey: () => {
      const st = useGame.getState()
      st.progress.hasKey = true
      syncProgress(st.progress)
    },
    spawnStalk: (node, linger) => {
      runtime.ghost.state = 'idle'
      ghostSpawnStalk({ node, linger })
    },
    markClue: (id) => {
      const st = useGame.getState()
      const prog = st.progress
      prog.clues[id] = true
      prog.notesRead[id] = true
      syncProgress(prog)
      saveCheckpoint(`Clue — ${id}`)
      directorNotify('clue', { id })
    },
    investigate: (x, z) => ghostInvestigate(x, z),
    chase: (x, z, floorRef) => {
      const p = runtime.player
      runtime.ghost.state = 'idle'
      if (typeof x === 'number' && typeof z === 'number') {
        runtime.ghost.x = x
        runtime.ghost.z = z
      } else {
        runtime.ghost.x = p.x
        runtime.ghost.z = p.z - 5.5
      }
      runtime.ghost.y = floorY(runtime.ghost.x, runtime.ghost.z, floorRef ?? guessNodeFloor(runtime.ghost.x, runtime.ghost.z))
      runtime.ghost.opacity = 1
      runtime.ghost.targetOpacity = 1
      runtime.ghost.visible = true
      ghostChase()
    },
    cooldown: (a = 2, b = 3) => ghostCooldown(a, b),
    catchMe: () => triggerCatch(),
    setGhostPos: (x, z, floorRef) => {
      runtime.ghost.x = x
      runtime.ghost.z = z
      runtime.ghost.y = floorY(x, z, floorRef ?? guessNodeFloor(x, z))
    },
    freezeGhost: (v) => {
      runtime.debug.ghostFrozen = !!v
    },
    setBattery: (v) => {
      runtime.flashlight.battery = v
    },
    floorY: (x, z, ref = 0) => floorY(x, z, ref),
    navPath: (ax, az, ay, bx, bz, by) => findPath(ax, az, bx, bz, ay, by),
    roomAt: (x, z, ref = 0) => roomAt(x, z, ref),
    los: (ax, az, bx, bz, opts = {}) => hasLOS(ax, az, bx, bz, doorMapNum(), opts),
    giveGun: (ammo = SPECTRAL_START_AMMO) => {
      const st = useGame.getState()
      const prog = st.progress
      prog.taken.gun = true
      prog.gunOwned = true
      runtime.gun.owned = true
      runtime.gun.ammo = Math.min(SPECTRAL_CAP, ammo)
      prog.ammo = runtime.gun.ammo
      syncProgress(prog)
    },
    fire: () => tryFire(),
    reload: () => startReload({ manual: true }),
    setGhostHp: (hp) => {
      const st = useGame.getState()
      runtime.ghost.hp = hp
      st.progress.ghostHp = hp
      syncProgress(st.progress)
    },
    defeatGhost: () => {
      if (runtime.ghost.state === 'dead') return
      runtime.ghost.hp = 1
      if (runtime.ghost.state === 'idle' || runtime.ghost.state === 'cooldown') {
        const p = runtime.player
        runtime.ghost.x = p.x
        runtime.ghost.z = p.z - 2.2
        runtime.ghost.y = p.floor
        runtime.ghost.opacity = 1
        runtime.ghost.targetOpacity = 1
        runtime.ghost.visible = true
        runtime.ghost.state = 'stalking'
      }
      ghostDefeat()
      const st = useGame.getState()
      st.progress.ghostHp = 0
      syncProgress(st.progress)
      onGhostDefeated()
    },
    escape: () => {
      const st = useGame.getState()
      if (!st.progress.ghostDefeated) {
        runtime.doors.exit.locked = false
        st.progress.ghostDefeated = true
        st.progress.ghostHp = 0
        syncProgress(st.progress)
      }
      runtime.doors.exit.open = 1
      runtime.doors.exit.target = 1
      finishEscape()
    },
    quickStart: () => startRun({ fresh: true }),
    continueRun: () => continueGame(),
    advance: (seconds) => {
      const n = Math.max(1, Math.round(seconds * 30))
      for (let i = 0; i < n; i++) tick(1 / 30)
    },
    pause: pauseGame,
    resume: resumeGame,
    closeAll: () => {
      useGame.getState().setSettingsOpen(false)
      useGame.getState().setCreditsOpen(false)
    },
    forceNote: openNote,
    clearSave: () => writeSave({ version: 0 }),
  }
  window.__hollow = api
  return api
}

// Keep a reference so callers can silence unused warnings if needed.
export const _internals = { ghostPeekAt, audio, runtime }
