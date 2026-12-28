// Mutable per-frame game state shared between simulation modules and 3D views.
// React components read from this inside useFrame; discrete UI state lives in store.js.
import { DOORS, LIGHTS, WINDOW_LIGHTS, START, HIDE_SPOTS, SPECTRAL_START_AMMO, SPECTRAL_CAP } from './plan'
import { getModeConfig, MODE_NORMAL, MODE_NIGHTMARE } from './modes'

function freshDoors() {
  const out = {}
  for (const d of DOORS) out[d.id] = { open: d.open, target: d.target, speed: 3.0, locked: d.id === 'exit' }
  return out
}

function freshLights() {
  const out = {}
  for (const l of [...LIGHTS, ...WINDOW_LIGHTS]) {
    out[l.id] = { alive: 1, dead: false, flickerMul: 1, flickerUntil: 0, seed: Math.random() * 100 }
  }
  return out
}

function freshPlayer() {
  return {
    x: START.x,
    z: START.z,
    yaw: START.yaw,
    pitch: START.pitch,
    vx: 0,
    vz: 0,
    stamina: 1,
    staminaDelay: 0,
    crouch: 0,
    crouchToggle: false,
    bobPhase: 0,
    bobAmp: 0,
    stepDist: 0,
    speed: 0,
    moving: false,
    sprinting: false,
    hideId: null,
    hideYawOffset: 0,
    hideBlend: 0,
    hideT: 0,
    inDangerHide: false,
    lastRoom: 'hall',
    roomSince: 0,
    footT: 0,
    exhausted: false,
    camY: null,
    floor: 0,
    room: 'hall',
    hideCam: null,
    hideYaw: 0,
    flashOn: true,
  }
}

function freshGhost(mode = MODE_NORMAL) {
  const cfg = getModeConfig(mode)
  const nm = mode === MODE_NIGHTMARE
  return {
    state: 'title',
    x: 0,
    z: nm ? 3.65 : -7.15,
    y: 0,
    yaw: Math.PI,
    faceYaw: Math.PI,
    opacity: 1,
    targetOpacity: 1,
    visible: true,
    stateTime: 0,
    path: [],
    pathIdx: 0,
    repathT: 0,
    goal: null,
    lastSeen: null,
    lostT: 0,
    searchT: 0,
    cooldownT: 0,
    vanishT: 0,
    seen: false,
    lookAwayT: 0,
    speed: 0,
    pose: 'idle',
    noiseT: 0,
    stepT: 0,
    catchT: 0,
    hop: 0,
    tilt: 0,
    lift: 0,
    mouth: 0,
    laugh: 0,
    laughed: false,
    spawnedBy: null,
    hiddenCaught: false,
    investigateAfter: false,
    lingerT: 0,
    hp: cfg.ghostHp,
    maxHp: cfg.ghostHp,
    hitFlash: 0,
    defeatT: 0,
    // Nightmare-specific animation & AI state
    attackT: 0,
    retreatT: 0,
    huntT: 0,
    snapT: 0,
    snapAngle: 0,
    blinkT: 0,
    twitch: 0,
    screaming: 0,
    growlT: 0,
    breathT: 0,
    flashExposure: 0,
  }
}

function freshGun(mode = MODE_NORMAL) {
  const cfg = getModeConfig(mode)
  return {
    owned: false,
    ammo: 0,
    startAmmo: cfg.startAmmo ?? SPECTRAL_START_AMMO,
    cap: cfg.ammoCap ?? SPECTRAL_CAP,
    cooldown: 0,
    kick: 0,
    flash: 0,
    tracers: [],
    reloadT: 0,
    reloadDur: cfg.reloadTime ?? 1.35,
    autoReloadAt: 0,
    lastShotAt: -100,
  }
}

function freshHeartbeat() {
  return {
    active: false,
    bpm: 64,
    targetBpm: 64,
    intensity: 0,
    phase: 0,
    beatPulse: 0,
    nextBeatAt: 0,
    dist: 99,
    danger: 'calm', // 'calm' | 'approaching' | 'nearby' | 'close' | 'chase'
  }
}

function freshDirector() {
  return {
    fear: 0,
    tension: 0,
    nextStalkAt: 0,
    nextWhisperAt: 0,
    nextCreakAt: 0,
    nextStepsAt: 0,
    nextPeekAt: 0,
    cooldowns: {},
    lightsOut: 0,
    portraitTilt: 0,
    portraitTarget: 0,
    stalkCount: 0,
    flickerSeed: Math.random() * 1000,
    whisperSide: 1,
    lastScare: -100,
    basementScareDone: false,
    roomEvents: {},
    stepQueue: [],
    pendingPortraitAt: 0,
    pendingInvestigate: null,
    lastStalkEnd: 0,
    nextCryAt: 0,
    cry: null,
    crySubtitled: false,
    cryFallback: false,
  }
}

export const runtime = {
  time: 0,
  dt: 0,
  mode: MODE_NORMAL,
  runToken: 0,
  runTime: 0,
  playing: false,
  player: freshPlayer(),
  ghost: freshGhost(MODE_NORMAL),
  gun: freshGun(MODE_NORMAL),
  heartbeat: freshHeartbeat(),
  doors: freshDoors(),
  lights: freshLights(),
  director: freshDirector(),
  flashlight: { on: true, battery: 1, mult: 1, lowT: 0, clickT: 0 },
  prompt: null,
  promptTarget: null,
  subtitleUntil: 0,
  hintUntil: 0,
  events: [],
  stepEvent: null,
  escaping: null,
  ended: false,
  jump: { active: false, t: 0, kind: null, done: false, x: 0, z: 0, yaw: 0, lookX: 0, lookZ: 0 },
  camera: { x: 0.34, y: 1.52, z: 9.9, yaw: 0.02, pitch: -0.015, roll: 0, fov: 62, mode: 'title', shake: 0 },
  fade: { value: 0, target: 0, speed: 1.6 },
  fog: { base: 0.03, density: 0.03, color: [0.043, 0.082, 0.098] },
  title: { t: 0 },
  activeHide: null,
  debug: { ghostFrozen: false },
}

export const hideSpotById = (id) => HIDE_SPOTS.find((h) => h.id === id) || null

export function resetDoors() {
  runtime.doors = freshDoors()
}

export function resetLights() {
  runtime.lights = freshLights()
}

export function resetGun(mode = runtime.mode) {
  runtime.gun = freshGun(mode)
}

export function resetHeartbeat() {
  runtime.heartbeat = freshHeartbeat()
}

export function resetPlayer(start) {
  runtime.player = freshPlayer()
  if (start) {
    runtime.player.x = start.x
    runtime.player.z = start.z
    runtime.player.yaw = start.yaw ?? 0
    runtime.player.pitch = start.pitch ?? 0
  }
  runtime.flashlight = { on: true, battery: 1, mult: 1, lowT: 0, clickT: 0 }
  runtime.activeHide = null
}

export function resetGhost(initial, mode = runtime.mode) {
  const nm = mode === MODE_NIGHTMARE
  runtime.ghost = freshGhost(mode)
  if (initial === 'title') {
    runtime.ghost.state = 'title'
    runtime.ghost.x = nm ? 0.04 : 0
    runtime.ghost.z = nm ? 3.65 : -7.15
    runtime.ghost.y = 0
    runtime.ghost.opacity = 1
    runtime.ghost.targetOpacity = 1
    runtime.ghost.visible = true
    runtime.ghost.faceYaw = Math.PI
    runtime.ghost.yaw = Math.PI
  } else {
    runtime.ghost.state = 'idle'
    runtime.ghost.visible = false
    runtime.ghost.opacity = 0
    runtime.ghost.targetOpacity = 0
    runtime.ghost.x = 0
    runtime.ghost.z = -7.15
    runtime.ghost.faceYaw = Math.PI
    runtime.ghost.yaw = Math.PI
  }
}

export function resetDirector() {
  runtime.director = freshDirector()
  runtime.jump = { active: false, t: 0, kind: null, done: false, x: 0, z: 0, yaw: 0, lookX: 0, lookZ: 0 }
  runtime.prompt = null
  runtime.promptTarget = null
  runtime.subtitleUntil = 0
  runtime.fade = { value: 0, target: 0, speed: 1.6 }
  runtime.fog.density = runtime.fog.base
}
