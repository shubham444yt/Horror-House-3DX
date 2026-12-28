'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { runtime } from '@/lib/game/runtime'
import { useGame } from '@/lib/game/store'
import { addTouchLook, resetTouchInput, setTouchMove, setTouchSprint, touchPress } from '@/lib/game/input'
import { pauseGame } from '@/lib/game/engine'
import { SPECTRAL_START_AMMO } from '@/lib/game/plan'

const JOYSTICK_DEADZONE = 0.14
const JOYSTICK_TRAVEL_SHARE = 0.62 // max knob travel as a share of the base radius
const TOUCH_LOOK_GAIN = 1.5 // extra look pixels per dragged pixel (then scaled by settings.sensitivity)

// Releases whatever the player is holding whenever the page loses focus or rotates.
function useReleaseOnInterruption(reset) {
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) reset()
    }
    const onOrientation = () => reset()
    // Some browsers resize the viewport on rotation without firing
    // orientationchange, so also release when the orientation side flips.
    let lastLandscape = window.innerWidth > window.innerHeight
    const onResize = () => {
      const landscape = window.innerWidth > window.innerHeight
      if (landscape !== lastLandscape) {
        lastLandscape = landscape
        reset()
      }
    }
    const orientation = window.screen && window.screen.orientation
    window.addEventListener('blur', onOrientation)
    window.addEventListener('pagehide', onOrientation)
    window.addEventListener('orientationchange', onOrientation)
    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', onVisibility)
    if (orientation && orientation.addEventListener) orientation.addEventListener('change', onOrientation)
    return () => {
      window.removeEventListener('blur', onOrientation)
      window.removeEventListener('pagehide', onOrientation)
      window.removeEventListener('orientationchange', onOrientation)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibility)
      if (orientation && orientation.removeEventListener) orientation.removeEventListener('change', onOrientation)
    }
  }, [reset])
}

function Joystick() {
  const zoneRef = useRef(null)
  const baseRef = useRef(null)
  const knobRef = useRef(null)
  const activeRef = useRef(null)
  const moveRef = useRef({ x: 0, y: 0 })

  const applyPointer = useCallback((clientX, clientY) => {
    const g = activeRef.current
    if (!g) return
    let dx = clientX - g.cx
    let dy = clientY - g.cy
    const dist = Math.hypot(dx, dy)
    if (dist > g.radius) {
      dx = (dx / dist) * g.radius
      dy = (dy / dist) * g.radius
    }
    if (knobRef.current) knobRef.current.style.transform = `translate3d(${dx}px, ${dy}px, 0)`
    const nx = dx / g.radius
    const ny = dy / g.radius
    const mag = Math.min(1, Math.hypot(nx, ny))
    let out = 0
    if (mag > JOYSTICK_DEADZONE) {
      const t = (mag - JOYSTICK_DEADZONE) / (1 - JOYSTICK_DEADZONE)
      // The existing sensitivity setting shapes the joystick response curve:
      // higher values reach full deflection with less thumb travel.
      const sensitivity = Math.max(0.25, useGame.getState().settings.sensitivity ?? 1)
      out = Math.pow(t, 1 / sensitivity)
    }
    if (out > 0.001 && mag > 0.001) {
      moveRef.current = { x: (nx / mag) * out, y: (-ny / mag) * out }
    } else {
      moveRef.current = { x: 0, y: 0 }
    }
    setTouchMove(moveRef.current.x, moveRef.current.y)
  }, [])

  const release = useCallback(() => {
    if (!activeRef.current) return
    activeRef.current = null
    moveRef.current = { x: 0, y: 0 }
    setTouchMove(0, 0)
    if (knobRef.current) {
      knobRef.current.style.transition = ''
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0)'
    }
    if (baseRef.current) {
      baseRef.current.style.left = ''
      baseRef.current.style.top = ''
      baseRef.current.style.bottom = ''
      baseRef.current.style.opacity = ''
    }
  }, [])

  useReleaseOnInterruption(release)

  useEffect(
    () => () => {
      setTouchMove(0, 0)
    },
    []
  )

  const onPointerDown = (e) => {
    if (activeRef.current) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    const zone = zoneRef.current
    const base = baseRef.current
    if (!zone || !base) return
    const zoneRect = zone.getBoundingClientRect()
    const baseRect = base.getBoundingClientRect()
    const half = baseRect.width / 2
    const radius = Math.max(22, half * JOYSTICK_TRAVEL_SHARE)
    // Position joystick center straight under the finger anywhere in the bottom-left zone.
    const cx = Math.max(zoneRect.left + half + 4, Math.min(zoneRect.right - half - 4, e.clientX))
    const cy = Math.max(zoneRect.top + half + 4, Math.min(zoneRect.bottom - half - 4, e.clientY))
    activeRef.current = { id: e.pointerId, cx, cy, radius }
    base.style.left = `${cx - zoneRect.left - half}px`
    base.style.top = `${cy - zoneRect.top - half}px`
    base.style.bottom = 'auto'
    base.style.opacity = '1'
    try {
      zone.setPointerCapture(e.pointerId)
    } catch {
      // Pointer capture is best-effort; window-level movement still tracks the pointer.
    }
    if (knobRef.current) knobRef.current.style.transition = 'none'
    applyPointer(e.clientX, e.clientY)
  }

  const onPointerMove = (e) => {
    if (!activeRef.current || activeRef.current.id !== e.pointerId) return
    applyPointer(e.clientX, e.clientY)
  }

  const onPointerEnd = (e) => {
    if (!activeRef.current || activeRef.current.id !== e.pointerId) return
    release()
  }

  return (
    <div
      ref={zoneRef}
      className="mob-joystick-zone"
      role="group"
      aria-label="Movement joystick area"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div ref={baseRef} className="mob-joystick" aria-hidden="true">
        <span className="mob-joystick-ring" />
        <span ref={knobRef} className="mob-joystick-knob" />
      </div>
    </div>
  )
}

function LookSurface() {
  const activeRef = useRef(null)

  const release = useCallback(() => {
    activeRef.current = null
  }, [])

  useReleaseOnInterruption(release)

  const onPointerDown = (e) => {
    if (activeRef.current) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    activeRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // ignore
    }
  }

  const onPointerMove = (e) => {
    const a = activeRef.current
    if (!a || a.id !== e.pointerId) return
    const dx = e.clientX - a.x
    const dy = e.clientY - a.y
    a.x = e.clientX
    a.y = e.clientY
    if (dx || dy) addTouchLook(dx * TOUCH_LOOK_GAIN, dy * TOUCH_LOOK_GAIN)
  }

  const onPointerEnd = (e) => {
    if (activeRef.current && activeRef.current.id === e.pointerId) activeRef.current = null
  }

  return (
    <div
      className="mob-look"
      aria-hidden="true"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onContextMenu={(e) => e.preventDefault()}
    />
  )
}

function RunButton() {
  const activeRef = useRef(null)
  const [held, setHeld] = useState(false)

  const reset = useCallback(() => {
    activeRef.current = null
    setTouchSprint(false)
    setHeld(false)
  }, [])

  useReleaseOnInterruption(reset)

  useEffect(() => () => setTouchSprint(false), [])

  const start = (id) => {
    if (activeRef.current != null) return
    activeRef.current = id
    setTouchSprint(true)
    setHeld(true)
  }

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    if (activeRef.current != null) return
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // ignore
    }
    start(e.pointerId)
  }

  const onPointerEnd = (e) => {
    if (activeRef.current === e.pointerId) reset()
  }

  const onKeyDown = (e) => {
    if (e.repeat || (e.key !== ' ' && e.key !== 'Enter')) return
    e.preventDefault()
    start('key')
  }

  const onKeyUp = (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && activeRef.current === 'key') reset()
  }

  return (
    <button
      type="button"
      className="mob-btn mob-btn--run"
      data-pressed={held ? 'true' : 'false'}
      aria-pressed={held}
      aria-label="Hold to run"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      RUN
    </button>
  )
}

function TorchButton() {
  const [on, setOn] = useState(runtime.flashlight.on)

  useEffect(() => {
    let raf
    const loop = () => {
      const next = runtime.flashlight.on
      setOn((prev) => (prev === next ? prev : next))
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const toggle = () => touchPress('KeyF')

  return (
    <button
      type="button"
      className="mob-btn mob-btn--small"
      aria-label={on ? 'Torch on' : 'Torch off'}
      aria-pressed={on}
      onPointerDown={(e) => {
        e.preventDefault()
        toggle()
      }}
      onClick={(e) => {
        if (e.detail === 0) toggle()
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span>TORCH</span>
      <span className="mob-btn-dot" data-on={on ? 'true' : 'false'} aria-hidden="true" />
    </button>
  )
}

function PauseButton() {
  const press = () => pauseGame()

  return (
    <button
      type="button"
      className="mob-btn mob-btn--small"
      aria-label="Pause game"
      onPointerDown={(e) => {
        e.preventDefault()
        press()
      }}
      onClick={(e) => {
        if (e.detail === 0) press()
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      PAUSE
    </button>
  )
}

function InteractButton({ label }) {
  const press = () => touchPress('KeyE')
  return (
    <button
      type="button"
      className={`mob-btn mob-btn--interact${label ? ' mob-btn--ready' : ''}`}
      aria-label={label ? `Interact: ${label}` : 'Interact'}
      onPointerDown={(e) => {
        e.preventDefault()
        press()
      }}
      onClick={(e) => {
        if (e.detail === 0) press()
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      INTERACT
    </button>
  )
}

function ReloadButton({ owned }) {
  const [state, setState] = useState({ reloading: false, ammo: runtime.gun.ammo, pct: 0 })

  useEffect(() => {
    if (!owned) return undefined
    let raf
    const loop = () => {
      const g = runtime.gun
      const reloading = g.reloadT > 0
      const dur = g.reloadDur || 1.35
      const pct = reloading ? Math.max(0, Math.min(100, Math.round((1 - g.reloadT / dur) * 100))) : 0
      setState((prev) =>
        prev.reloading === reloading && prev.ammo === g.ammo && prev.pct === pct
          ? prev
          : { reloading, ammo: g.ammo, pct },
      )
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [owned])

  if (!owned) return null
  const ready = !state.reloading && state.ammo < SPECTRAL_START_AMMO
  const press = () => touchPress('KeyR')

  return (
    <button
      type="button"
      className={`mob-btn mob-btn--reload${ready ? ' mob-btn--ready' : ''}`}
      disabled={!ready}
      aria-label={state.reloading ? 'Reloading spectral pistol' : 'Reload spectral pistol'}
      onPointerDown={(e) => {
        e.preventDefault()
        press()
      }}
      onClick={(e) => {
        if (e.detail === 0) press()
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span>{state.reloading ? `${state.pct}%` : 'RELOAD'}</span>
      {state.reloading && (
        <span className="mob-btn-reload-track" aria-hidden="true">
          <span className="mob-btn-reload-fill" style={{ width: `${state.pct}%` }} />
        </span>
      )}
    </button>
  )
}

function FireButton({ owned }) {
  const press = () => touchPress('Mouse0')
  return (
    <button
      type="button"
      className="mob-btn mob-btn--fire"
      disabled={!owned}
      aria-label="Fire spectral pistol"
      onPointerDown={(e) => {
        e.preventDefault()
        press()
      }}
      onClick={(e) => {
        if (e.detail === 0) press()
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      FIRE
    </button>
  )
}

// Phone-only gameplay overlay. It only mounts while the phase is 'playing',
// so menus, notes, cutscenes, jumpscares and endings never show these controls.
export default function MobileControls() {
  const phase = useGame((s) => s.phase)
  const prompt = useGame((s) => s.prompt)
  const gunOwned = useGame((s) => s.progress.gunOwned)
  const playing = phase === 'playing'
  const rootRef = useRef(null)

  useEffect(() => {
    if (!playing) {
      resetTouchInput()
      return undefined
    }
    const root = rootRef.current
    if (!root) return undefined
    const block = (e) => e.preventDefault()
    root.addEventListener('touchmove', block, { passive: false })
    root.addEventListener('gesturestart', block)
    root.addEventListener('gesturechange', block)
    return () => {
      root.removeEventListener('touchmove', block)
      root.removeEventListener('gesturestart', block)
      root.removeEventListener('gesturechange', block)
      resetTouchInput()
    }
  }, [playing])

  if (!playing) return null

  return (
    <div ref={rootRef} className="mob-controls" role="group" aria-label="Touch controls">
      <LookSurface />
      <Joystick />
      <div className="mob-top-actions">
        <TorchButton />
        <PauseButton />
      </div>
      <div className="mob-actions">
        <div className="mob-actions-stack">
          <ReloadButton owned={!!gunOwned} />
          <InteractButton label={prompt ? prompt.label : null} />
        </div>
        <div className="mob-actions-stack">
          <RunButton />
          <FireButton owned={!!gunOwned} />
        </div>
      </div>
    </div>
  )
}
