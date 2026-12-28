'use client'

import { useEffect, useMemo, useRef } from 'react'
import { runtime } from '@/lib/game/runtime'
import { useGame } from '@/lib/game/store'
import { getGrainDataURL } from '@/lib/game/textures'

export default function ScreenEffects() {
  const grain = useMemo(() => getGrainDataURL(), [])
  const vigRef = useRef(null)
  const fearRef = useRef(null)
  const fadeRef = useRef(null)
  const flashRef = useRef(null)
  const hideRef = useRef(null)

  useEffect(() => {
    let raf
    const loop = () => {
      const phase = useGame.getState().phase
      const fear = runtime.director.fear
      const active = phase === 'playing' || phase === 'paused' || phase === 'note' || phase === 'jumpscare'
      if (vigRef.current) vigRef.current.style.opacity = String(active ? 0.8 + fear * 0.2 : 0.92)
      if (fearRef.current) {
        if (runtime.mode === 'nightmare') {
          const hb = runtime.heartbeat
          const closeK = Math.max(0, (hb.bpm - 110) / 80)
          const pulse = hb.beatPulse || 0
          const v = Math.max(0, (fear - 0.15) * 0.95) + closeK * (0.42 + pulse * 0.52)
          fearRef.current.style.opacity = String(Math.min(1, v))
        } else {
          const pulse = 0.72 + 0.28 * Math.sin(runtime.time * (1.5 + fear * 2.3))
          const v = Math.max(0, fear - 0.32) * 1.45 * pulse
          fearRef.current.style.opacity = String(Math.min(1, v))
        }
      }
      if (fadeRef.current) fadeRef.current.style.opacity = String(runtime.fade.value)
      if (hideRef.current) {
        const b = runtime.player.hideBlend
        hideRef.current.style.opacity = String(phase === 'playing' ? Math.min(1, b) : 0)
      }
      if (flashRef.current) {
        const j = runtime.jump
        if (phase === 'jumpscare' && !j.reduced) {
          const f = Math.sin(j.t * 58) > 0.25 ? 0.2 : 0.02
          flashRef.current.style.opacity = String(Math.min(0.32, f * Math.max(0, 1 - j.t / 1.3)))
        } else {
          flashRef.current.style.opacity = '0'
        }
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <>
      <div
        ref={vigRef}
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            'radial-gradient(ellipse at 50% 48%, rgba(2,5,7,0) 30%, rgba(2,5,7,0.42) 66%, rgba(0,0,0,0.9) 100%)',
        }}
        aria-hidden="true"
      />
      <div
        ref={fearRef}
        className="pointer-events-none absolute inset-0 z-10 opacity-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 32%, rgba(16,5,7,0.5) 76%, rgba(46,8,10,0.86) 100%)',
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 z-10 opacity-[0.45] mix-blend-overlay"
        style={{
          backgroundImage: `url(${grain})`,
          backgroundRepeat: 'repeat',
          animation: 'grain-shift 0.9s steps(5) infinite',
        }}
        aria-hidden="true"
      />
      {/* view from inside a cabinet */}
      <div
        ref={hideRef}
        className="pointer-events-none absolute inset-0 z-[15] opacity-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.84) 28%, rgba(0,0,0,0.26) 45%, rgba(0,0,0,0.26) 55%, rgba(0,0,0,0.86) 74%, rgba(0,0,0,0.97) 100%), repeating-linear-gradient(90deg, rgba(0,0,0,0.92) 0px, rgba(0,0,0,0.92) 26px, rgba(22,32,36,0.16) 36px, rgba(0,0,0,0.92) 46px)',
        }}
        aria-hidden="true"
      />
      <div ref={flashRef} className="pointer-events-none absolute inset-0 z-[16] bg-window opacity-0" aria-hidden="true" />
      <div ref={fadeRef} className="pointer-events-none absolute inset-0 z-[60] bg-black opacity-0" aria-hidden="true" />
    </>
  )
}
