'use client'

import { useState } from 'react'
import { beginFromIntro, quitToTitle } from '@/lib/game/engine'
import { requestMobileImmersive } from '@/lib/game/device'
import { useGame } from '@/lib/game/store'
import { useMobileDevice } from '../useMobileDevice'

const LINES = [
  'October, 1986.',
  'The letter said the house on March Lane had stood empty for forty years.',
  'It also said that Eleanor Thorne never left it.',
  'You have until dawn. Find the key. Find the truth. Do not let her find you.',
]

const NIGHTMARE_LINES = [
  'NIGHTMARE MODE.',
  'The walls are bleeding. Every door remembers the screaming.',
  'She hears your footsteps, your gunshots, and your racing heart.',
  'Five illuminated shots to banish her. Don’t turn around.',
]

const CONTROLS = [
  ['WASD', 'Move'],
  ['Mouse', 'Look'],
  ['Shift', 'Sprint'],
  ['C / Ctrl', 'Crouch'],
  ['E', 'Interact'],
  ['F', 'Flashlight'],
  ['R', 'Reload'],
  ['Esc', 'Pause'],
]

export default function IntroScreen() {
  const [skipped, setSkipped] = useState(false)
  const mode = useGame((s) => s.mode)
  const nm = mode === 'nightmare'
  const activeLines = nm ? NIGHTMARE_LINES : LINES
  const { mobile } = useMobileDevice()
  const styleFor = (i, base) => (skipped ? { animation: 'none', opacity: 1 } : { animationDelay: `${base + i * 0.95}s`, animationDuration: '1.2s' })
  const enter = () => {
    if (mobile) requestMobileImmersive()
    beginFromIntro()
  }

  return (
    <section
      className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-ink px-6 py-10 text-center"
      style={{
        ...(nm ? { background: 'radial-gradient(ellipse at 50% 45%, #260506 0%, #090102 60%, #000000 100%)' } : {}),
        ...(mobile
          ? {
              paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)',
              paddingRight: 'calc(env(safe-area-inset-right, 0px) + 18px)',
              paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
              paddingLeft: 'calc(env(safe-area-inset-left, 0px) + 18px)',
            }
          : {}),
      }}
      aria-label="Introduction"
    >
      {!skipped && (
        <button
          className="absolute right-6 top-6 font-mono text-[10px] uppercase tracking-[0.28em] text-fog/55 transition-colors hover:text-window"
          onClick={() => setSkipped(true)}
        >
          Skip
        </button>
      )}
      <div className={mobile ? 'max-w-xl space-y-2' : 'max-w-xl space-y-4 sm:space-y-5'}>
        {activeLines.map((l, i) => (
          <p
            key={i}
            className={
              mobile
                ? 'anim-fade font-serif text-[15px] leading-snug text-bone/88'
                : 'anim-fade font-serif text-[22px] leading-snug text-bone/88 sm:text-[30px]'
            }
            style={styleFor(i, 0.35)}
          >
            {i === 3 ? <em className={nm ? 'text-red-500' : 'text-window/90'}>{l}</em> : l}
          </p>
        ))}
      </div>
      <div
        className={mobile ? 'anim-fade mt-4 w-full max-w-xl' : 'anim-fade mt-10 w-full max-w-xl sm:mt-12'}
        style={skipped ? { animation: 'none', opacity: 1 } : { animationDelay: `${0.35 + LINES.length * 0.95}s`, animationDuration: '1.2s' }}
      >
        {mobile ? (
          <p className="font-mono text-[9px] uppercase leading-relaxed tracking-[0.16em] text-fog/70">
            Left thumb moves · right thumb looks · RUN, INTERACT, FIRE, RELOAD and TORCH on screen
          </p>
        ) : (
          <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2 font-mono text-[10px] uppercase tracking-[0.2em] text-fog/70">
            {CONTROLS.map(([k, v]) => (
              <li key={k} className="flex items-baseline gap-2">
                <span className="text-bone/90">{k}</span>
                <span className="text-fog/55">{v}</span>
              </li>
            ))}
          </ul>
        )}
        <div className={mobile ? 'mt-4 flex flex-wrap items-center justify-center gap-5' : 'mt-8 flex flex-wrap items-center justify-center gap-5'}>
          <button className={nm ? 'act-btn border-red-500/80 bg-red-700/80 text-white hover:bg-red-600' : 'act-btn act-btn-primary'} onClick={enter}>
            {nm ? 'Enter the nightmare' : 'Enter the house'}
          </button>
          <button className="menu-btn" onClick={() => quitToTitle()}>
            Back
          </button>
        </div>
      </div>
    </section>
  )
}
