// Phone detection for the touch control layer. It deliberately combines input
// capabilities (primary coarse pointer + touch points) with phone-sized viewport
// dimensions so touchscreen laptops keep the exact desktop experience.

export function isPhoneTouchDevice() {
  if (typeof window === 'undefined') return false
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  const touchPoints = (typeof navigator !== 'undefined' && navigator.maxTouchPoints) || 0
  const hasTouch = touchPoints > 0 || 'ontouchstart' in window
  const width = window.innerWidth || 0
  const height = window.innerHeight || 0
  const shortSide = Math.min(width, height)
  const longSide = Math.max(width, height)
  return coarse && hasTouch && shortSide > 0 && shortSide <= 540 && longSide <= 1000
}

// Must be called from a user tap/click handler. Fullscreen and orientation lock
// are optional enhancements; every failure is swallowed so play never depends on them.
export function requestMobileImmersive() {
  if (typeof window === 'undefined' || !isPhoneTouchDevice()) return
  const root = document.documentElement
  const lockLandscape = () => {
    try {
      const orientation = window.screen && window.screen.orientation
      if (document.fullscreenElement && orientation && typeof orientation.lock === 'function') {
        const res = orientation.lock('landscape')
        if (res && typeof res.catch === 'function') res.catch(() => {})
      }
    } catch {
      // Orientation lock is unavailable (iOS / unsupported browser): play still works.
    }
  }
  try {
    if (!document.fullscreenElement && typeof root.requestFullscreen === 'function') {
      const res = root.requestFullscreen({ navigationUI: 'hide' })
      if (res && typeof res.then === 'function') res.then(lockLandscape).catch(() => {})
    } else {
      lockLandscape()
    }
  } catch {
    // Fullscreen is unavailable: keep playing in the browser viewport.
  }
}
