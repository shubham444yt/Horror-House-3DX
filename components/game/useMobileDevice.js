'use client'

import { useEffect, useState } from 'react'
import { isPhoneTouchDevice } from '@/lib/game/device'
import { setTouchMode } from '@/lib/game/input'

// Tracks whether this is a phone-sized touch device and its orientation.
export function useMobileDevice() {
  const [state, setState] = useState({ mobile: false, portrait: false })

  useEffect(() => {
    const update = () => {
      const mobile = isPhoneTouchDevice()
      setTouchMode(mobile)
      const portrait = mobile && window.innerHeight > window.innerWidth
      setState((prev) => (prev.mobile === mobile && prev.portrait === portrait ? prev : { mobile, portrait }))
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    const coarseQuery = window.matchMedia ? window.matchMedia('(pointer: coarse)') : null
    if (coarseQuery && coarseQuery.addEventListener) coarseQuery.addEventListener('change', update)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
      if (coarseQuery && coarseQuery.removeEventListener) coarseQuery.removeEventListener('change', update)
    }
  }, [])

  return state
}
