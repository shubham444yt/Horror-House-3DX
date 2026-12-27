// Keyboard, mouse, pointer-lock and mobile touch handling.
import { isPhoneTouchDevice } from './device'

export const input = {
  keys: new Set(),
  pressed: new Set(),
  dx: 0,
  dy: 0,
  locked: false,
  fallback: false,
  enabled: false,
  dragged: false,
  touchMode: false,
}

// Analog state written by the mobile touch controls and read by player.js.
export const touch = {
  moveX: 0,
  moveY: 0,
  sprint: false,
}

const clampAxis = (v) => Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0))

export function setTouchMode(v) {
  input.touchMode = !!v
}

export function setTouchMove(x, y) {
  touch.moveX = clampAxis(x)
  touch.moveY = clampAxis(y)
}

export function setTouchSprint(v) {
  touch.sprint = !!v
}

export function resetTouchInput() {
  touch.moveX = 0
  touch.moveY = 0
  touch.sprint = false
}

// Touch look deltas feed the same accumulator the mouse uses.
export function addTouchLook(dx, dy) {
  if (!input.enabled) return
  input.dx += dx
  input.dy += dy
}

// Queues a momentary action on the same pressed-set the keyboard/mouse use.
export function touchPress(code) {
  if (!input.enabled) return
  input.pressed.add(code)
}

let canvasEl = null
let callbacks = {}
let cleanupFns = []

export function bindInput(canvas, cbs = {}) {
  unbindInput()
  canvasEl = canvas
  callbacks = cbs
  input.keys.clear()
  input.pressed.clear()
  input.dx = 0
  input.dy = 0
  resetTouchInput()

  const onKeyDown = (e) => {
    if (e.code === 'Escape') {
      if (!input.locked && callbacks.onEscape) callbacks.onEscape()
      return
    }
    if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyF', 'KeyC', 'KeyR', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'KeyQ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      if (canvasEl && document.activeElement !== canvasEl && input.enabled) canvasEl.focus({ preventScroll: true })
    }
    if (!input.enabled) return
    input.keys.add(e.code)
    if (!e.repeat) input.pressed.add(e.code)
  }
  const onKeyUp = (e) => {
    input.keys.delete(e.code)
  }
  const onMouseMove = (e) => {
    if (!input.enabled) return
    if (input.locked) {
      input.dx += e.movementX || 0
      input.dy += e.movementY || 0
    } else if (input.fallback) {
      // Fallback when pointer lock is unavailable: hold right mouse (or drag) to look.
      if (input.dragged) {
        input.dx += e.movementX || 0
        input.dy += e.movementY || 0
      }
    }
  }
  const onMouseDown = (e) => {
    if (!canvasEl) return
    if (e.target !== canvasEl) return
    if (!input.enabled) return
    // Phones use the touch controls; never ask for pointer lock or fire from
    // compatibility mouse events there.
    if (input.touchMode || isPhoneTouchDevice()) return
    if (e.button === 2) {
      input.dragged = true
      if (!input.locked) callbacks.onClickCanvas?.()
      return
    }
    if (e.button === 0) {
      if (input.locked) {
        // Pointer is captured and gameplay is active: this is a trigger pull.
        input.pressed.add('Mouse0')
        return
      }
      if (input.fallback) input.dragged = true
      requestPointerLock()
      callbacks.onClickCanvas?.()
    }
  }
  const onMouseUp = () => {
    input.dragged = false
  }
  const onContextMenu = (e) => {
    if (canvasEl && e.target === canvasEl) e.preventDefault()
  }
  const onPointerLockChange = () => {
    const locked = !!canvasEl && document.pointerLockElement === canvasEl
    const was = input.locked
    input.locked = locked
    if (locked) {
      input.fallback = false
      callbacks.onLockChange?.(true)
    } else if (was) {
      input.keys.clear()
      input.pressed.delete('Mouse0')
      input.dragged = false
      callbacks.onLockChange?.(false)
    }
  }
  const onPointerLockError = () => {
    input.fallback = true
    callbacks.onLockError?.()
  }
  const onBlur = () => {
    input.keys.clear()
    input.dragged = false
    resetTouchInput()
  }
  const onVisibility = () => {
    if (document.hidden) {
      input.keys.clear()
      resetTouchInput()
      callbacks.onEscape?.()
    }
  }

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('mousemove', onMouseMove)
  window.addEventListener('mousedown', onMouseDown)
  window.addEventListener('mouseup', onMouseUp)
  window.addEventListener('blur', onBlur)
  document.addEventListener('pointerlockchange', onPointerLockChange)
  document.addEventListener('pointerlockerror', onPointerLockError)
  document.addEventListener('visibilitychange', onVisibility)
  canvas.addEventListener('contextmenu', onContextMenu)

  cleanupFns = [
    () => window.removeEventListener('keydown', onKeyDown),
    () => window.removeEventListener('keyup', onKeyUp),
    () => window.removeEventListener('mousemove', onMouseMove),
    () => window.removeEventListener('mousedown', onMouseDown),
    () => window.removeEventListener('mouseup', onMouseUp),
    () => window.removeEventListener('blur', onBlur),
    () => document.removeEventListener('pointerlockchange', onPointerLockChange),
    () => document.removeEventListener('pointerlockerror', onPointerLockError),
    () => document.removeEventListener('visibilitychange', onVisibility),
    () => canvas.removeEventListener('contextmenu', onContextMenu),
  ]
}

export function unbindInput() {
  for (const fn of cleanupFns) fn()
  cleanupFns = []
  canvasEl = null
  callbacks = {}
  input.locked = false
  input.keys.clear()
  resetTouchInput()
}

export function setInputEnabled(v) {
  input.enabled = v
  resetTouchInput()
  if (!v) {
    input.keys.clear()
    input.pressed.clear()
    input.dragged = false
    input.dx = 0
    input.dy = 0
  }
}

export function requestPointerLock() {
  // Phones never use pointer lock; touch controls drive look and actions instead.
  if (input.touchMode || isPhoneTouchDevice()) return
  if (!canvasEl || document.pointerLockElement === canvasEl) return
  try {
    const res = canvasEl.requestPointerLock()
    if (res && typeof res.catch === 'function') {
      res.catch(() => {
        input.fallback = true
        callbacks.onLockError?.()
      })
    }
  } catch {
    input.fallback = true
    callbacks.onLockError?.()
  }
}

export function releasePointerLock() {
  try {
    if (document.pointerLockElement) document.exitPointerLock()
  } catch {
    // ignore
  }
}

export function consumeMouse() {
  const r = { dx: input.dx, dy: input.dy }
  input.dx = 0
  input.dy = 0
  return r
}

export function consumePress(code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code)
    return true
  }
  return false
}

export function clearPressed() {
  input.pressed.clear()
}
