// First-person player controller: movement, collision, crouch, sprint stamina,
// head bob, footsteps, flashlight battery.
import { runtime } from './runtime'
import { input, touch, consumeMouse, consumePress } from './input'
import { useGame } from './store'
import { audio } from './audio'
import { PLAYER_RADIUS, floorY, resolveCircle, roomAt } from './plan'

const WALK_SPEED = 3.05
const SPRINT_SPEED = 5.05
const CROUCH_SPEED = 1.45
const ACCEL = 10.5
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

function doorMap() {
  const m = {}
  for (const id in runtime.doors) m[id] = runtime.doors[id].open
  return m
}

function updateStamina(p, dt, sprinting, crouching) {
  if (sprinting) {
    p.stamina = Math.max(0, p.stamina - 0.175 * dt)
    p.staminaDelay = 0.65
    if (p.stamina <= 0) p.exhausted = true
  } else {
    p.staminaDelay = Math.max(0, p.staminaDelay - dt)
    if (p.staminaDelay <= 0) {
      p.stamina = Math.min(1, p.stamina + (crouching ? 0.21 : 0.155) * dt)
      if (p.stamina > 0.32) p.exhausted = false
    }
  }
}

function updateFlashlight(dt, allowToggle) {
  const f = runtime.flashlight
  const p = runtime.player
  if (allowToggle && consumePress('KeyF')) {
    f.on = !f.on
    audio.flashlightClick(f.on)
  }
  // The flashlight is unlimited and stays usable while holding the pistol.
  f.battery = 1
  f.lowT = 0
  f.mult = f.on ? 1 : 0
  p.flashOn = f.on
  void dt
}

export function updatePlayer(dt) {
  const p = runtime.player
  const s = useGame.getState()
  const settings = s.settings
  const mouse = consumeMouse()
  const sens = 0.00215 * (settings.sensitivity ?? 1)

  // Hiding: the body is locked inside a cabinet; only the head turns a little.
  if (p.hideId) {
    if (consumePress('KeyF') === false) {
      // no-op: flashlight can't be toggled while hidden
    }
    p.hideYawOffset = clamp(p.hideYawOffset - mouse.dx * sens * 0.55, -0.62, 0.62)
    p.pitch = clamp(p.pitch - mouse.dy * sens * 0.45, -0.45, 0.35)
    p.hideBlend += (1 - p.hideBlend) * Math.min(1, dt * 6.5)
    p.hideT += dt
    p.vx = 0
    p.vz = 0
    p.speed = 0
    p.moving = false
    p.crouch = 1
    updateStamina(p, dt, false, true)
    updateFlashlight(dt, false)
    // the light is off while hidden so it doesn't give you away
    runtime.flashlight.mult = 0
    return
  }

  if (p.hideBlend > 0) {
    p.hideBlend = Math.max(0, p.hideBlend - dt * 5)
  }
  // Clicking "leave" while hidden also consumes nothing; E is handled by engine.

  p.yaw -= mouse.dx * sens
  p.pitch = clamp(p.pitch - mouse.dy * sens, -1.42, 1.42)
  if (p.yaw > Math.PI * 4 || p.yaw < -Math.PI * 4) p.yaw = Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw))

  // Keyboard axes and the analog touch joystick share the same movement math.
  const k = input.keys
  const fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) + touch.moveY
  const str = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + touch.moveX

  if (consumePress('KeyC')) p.crouchToggle = !p.crouchToggle
  const ctrlHeld = k.has('ControlLeft') || k.has('ControlRight')
  const crouching = p.crouchToggle || ctrlHeld
  p.crouch += ((crouching ? 1 : 0) - p.crouch) * Math.min(1, dt * 9)

  const shift = k.has('ShiftLeft') || k.has('ShiftRight') || touch.sprint
  const canSprint = shift && fwd > 0.35 && !crouching && !p.exhausted && p.stamina > 0.02
  const sprinting = canSprint
  updateStamina(p, dt, sprinting, crouching)

  const maxSpeed = crouching ? CROUCH_SPEED : sprinting ? SPRINT_SPEED : WALK_SPEED
  let dx = 0
  let dz = 0
  const inputMag = Math.hypot(fwd, str)
  if (inputMag > 0.001) {
    const fx = -Math.sin(p.yaw)
    const fz = -Math.cos(p.yaw)
    const rx = Math.cos(p.yaw)
    const rz = -Math.sin(p.yaw)
    // Full keyboard input and full joystick deflection both clamp to speed 1;
    // partial joystick tilt keeps its analog magnitude for finer movement.
    const scale = Math.min(1, inputMag) / inputMag
    dx = (fx * fwd + rx * str) * scale
    dz = (fz * fwd + rz * str) * scale
  }
  const tvx = dx * maxSpeed
  const tvz = dz * maxSpeed
  const a = 1 - Math.exp(-ACCEL * dt)
  p.vx += (tvx - p.vx) * a
  p.vz += (tvz - p.vz) * a
  if (Math.abs(p.vx) < 0.004) p.vx = 0
  if (Math.abs(p.vz) < 0.004) p.vz = 0

  const ox = p.x
  const oz = p.z
  if (p.vx !== 0 || p.vz !== 0) {
    const res = resolveCircle(p.x + p.vx * dt, p.z + p.vz * dt, PLAYER_RADIUS, doorMap(), p.floor)
    p.x = res.x
    p.z = res.z
  }
  const actualSpeed = Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 0.0001)
  p.speed = actualSpeed
  p.sprinting = sprinting
  p.moving = actualSpeed > 0.35
  p.floor = floorY(p.x, p.z, p.floor)
  p.room = roomAt(p.x, p.z, p.floor)

  // Head bob + footsteps
  if (p.moving) {
    const cadence = 5.0 + actualSpeed * 1.18
    p.bobPhase += dt * cadence
    p.stepDist += actualSpeed * dt
    const stride = crouching ? 1.12 : actualSpeed > 4.0 ? 1.9 : 1.5
    if (p.stepDist >= stride) {
      p.stepDist = 0
      const room = p.room
      const surface = room === 'basement' || room === 'hidden' ? 'stone' : room === 'landing' || room === 'stairUp' ? 'stair' : 'wood'
      const vol = crouching ? 0.16 : actualSpeed > 4 ? 0.95 : 0.55
      audio.footstep(surface, vol, (Math.random() - 0.5) * 0.18)
      runtime.stepEvent = {
        x: p.x,
        z: p.z,
        intensity: crouching ? 0.08 : actualSpeed > 4 ? 1.0 : 0.4,
      }
    }
  }
  const bobTarget = p.moving ? Math.min(1, actualSpeed / 4.1) : 0
  p.bobAmp += (bobTarget - p.bobAmp) * Math.min(1, dt * 7)

  updateFlashlight(dt, true)
}
