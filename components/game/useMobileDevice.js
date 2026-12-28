'use client'

import { useEffect, useState } from 'react'
import { isPhoneTouchDevice } from '@/lib/game/device'
import { setTouchMode } from '@/lib/game/input'

// Tracks whether this is a phone-sized touch device, its orientation, and the
// true visible viewport height (--app-h) so mobile browser toolbars never clip controls.
export function useMobileDevice() {
  const [state, setState] = useState({ mobile: false, portrait: false })

  useEffect(() => {
    const syncViewport = () => {
      const vv = window.visualViewport
      const h = Math.round(vv ? vv.height : window.innerHeight)
      if (h > 0) document.documentElement.style.setProperty('--app-h', `${h}px`)
    }
    const update = () => {
      syncViewport()
      const mobile = isPhoneTouchDevice()
      setTouchMode(mobile)
      const portrait = mobile && window.innerHeight > window.innerWidth
      setState((prev) => (prev.mobile === mobile && prev.portrait === portrait ? prev : { mobile, portrait }))
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    const vv = window.visualViewport
    if (vv) {
      vv.addEventListener('resize', syncViewport)
      vv.addEventListener('scroll', syncViewport)
    }
    const coarseQuery = window.matchMedia ? window.matchMedia('(pointer: coarse)') : null
    if (coarseQuery && coarseQuery.addEventListener) coarseQuery.addEventListener('change', update)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
      if (vv) {
        vv.removeEventListener('resize', syncViewport)
        vv.removeEventListener('scroll', syncViewport)
      }
      if (coarseQuery && coarseQuery.removeEventListener) coarseQuery.removeEventListener('change', update)
    }
  }, [])

  return state
}
