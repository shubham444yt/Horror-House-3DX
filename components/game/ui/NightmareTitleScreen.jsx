'use client'

import { useEffect } from 'react'
import { useGame } from '@/lib/game/store'
import { newGame, continueGame, enterNormalTitle } from '@/lib/game/engine'
import { audio } from '@/lib/game/audio'
import { requestMobileImmersive } from '@/lib/game/device'
import { useMobileDevice } from '../useMobileDevice'

const FOOTER = [
  ['Move', 'WASD'],
  ['Sprint', 'Shift'],
  ['Crouch', 'C'],
  ['Interact', 'E'],
  ['Light', 'F'],
  ['Reload', 'R'],
  ['Pause', 'Esc'],
]

// Organic hanging blood drips attached straight to the bottom baseline of the letters.
function AttachedBloodDrips({ width = 100, drips = [], compact = false }) {
  return (
    <svg
      className={
        compact
          ? 'pointer-events-none absolute left-0 top-[76%] h-6 w-full overflow-visible'
          : 'pointer-events-none absolute left-0 top-[74%] h-14 w-full overflow-visible'
      }
      viewBox={`0 0 ${width} 56`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {drips.map((d, i) => (
        <g key={i} className="nm-svg-drip" style={{ animationDelay: d.delay }}>
          <path
            d={`M ${d.x - d.w / 2} 0 Q ${d.x} 4 ${d.x + d.w / 2} 0 L ${d.x + 1.1} ${d.h} L ${d.x - 1.1} ${d.h} Z`}
            fill="#b91318"
          />
          <circle cx={d.x} cy={d.h + 1.6} r={d.r || 2.1} fill="#d61a20" />
        </g>
      ))}
    </svg>
  )
}

const HOLLOW_DRIPS = [
  { x: 11, w: 4, h: 24, r: 1.9, delay: '0s' },
  { x: 25, w: 3.5, h: 16, r: 1.6, delay: '0.8s' },
  { x: 47, w: 4.5, h: 32, r: 2.1, delay: '1.5s' },
  { x: 64, w: 3.5, h: 20, r: 1.7, delay: '0.4s' },
  { x: 85, w: 4.2, h: 28, r: 2.0, delay: '1.1s' },
]

const HOUSE_DRIPS = [
  { x: 12, w: 5, h: 34, r: 2.4, delay: '0.2s' },
  { x: 26, w: 4, h: 22, r: 1.9, delay: '1.3s' },
  { x: 42, w: 4.5, h: 38, r: 2.5, delay: '0.7s' },
  { x: 58, w: 3.8, h: 18, r: 1.8, delay: '1.9s' },
  { x: 74, w: 4.6, h: 30, r: 2.2, delay: '0.5s' },
  { x: 89, w: 3.8, h: 24, r: 1.8, delay: '1.2s' },
]

export default function NightmareTitleScreen() {
  const nightmareSave = useGame((s) => s.nightmareSave)
  const setSettingsOpen = useGame((s) => s.setSettingsOpen)
  const setCreditsOpen = useGame((s) => s.setCreditsOpen)
  const cp = nightmareSave?.checkpoint
  const { mobile } = useMobileDevice()

  const enterNew = () => {
    if (mobile) requestMobileImmersive()
    newGame('nightmare')
  }
  const enterContinue = () => {
    if (mobile) requestMobileImmersive()
    continueGame('nightmare')
  }

  useEffect(() => {
    const start = () => {
      audio.startTitleMusic()
      audio.nightmareWhisper(0, 2.0, 0.35, true)
    }
    window.addEventListener('pointerdown', start)
    window.addEventListener('keydown', start)
    return () => {
      window.removeEventListener('pointerdown', start)
      window.removeEventListener('keydown', start)
    }
  }, [])

  return (
    <section
      className={`nm-title-screen absolute inset-0 z-50 flex flex-col justify-between p-6 sm:p-10 lg:p-14${mobile ? ' overflow-y-auto overflow-x-hidden overscroll-contain' : ''}`}
      style={
        mobile
          ? {
              touchAction: 'pan-y',
              WebkitOverflowScrolling: 'touch',
              paddingTop: 'calc(env(safe-area-inset-top, 0px) + 10px)',
              paddingRight: 'calc(env(safe-area-inset-right, 0px) + 16px)',
              paddingBottom: 'calc(max(env(safe-area-inset-bottom, 0px), 10px) + 14px)',
              paddingLeft: 'calc(env(safe-area-inset-left, 0px) + 16px)',
            }
          : undefined
      }
      aria-label="Nightmare Mode title screen"
    >
      {/* Heavy dark vignette matching Image 3 while keeping the central doorway & right wall clear */}
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(ellipse at 56% 48%, rgba(20,2,4,0.04) 0%, rgba(10,1,2,0.44) 58%, rgba(0,0,0,0.92) 100%)',
        }}
        aria-hidden="true"
      />
      <div className="nm-scanlines pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
      {/* Subtle horizontal VHS/horror glitch line like Image 3 */}
      <div className="nm-glitch-bar pointer-events-none absolute inset-x-0 top-[56%] -z-10 h-[1px]" aria-hidden="true" />

      <header className="flex items-start justify-between gap-6">
        <div className="anim-rise">
          <p className="eyebrow">A night on March Lane</p>
          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.24em] text-fog/75">
            Psychological horror · First person
          </p>
        </div>
        {!mobile && (
          <p
            className="anim-rise hidden max-w-[220px] text-right font-mono text-[10px] uppercase leading-relaxed tracking-[0.22em] text-fog/65 sm:block"
            style={{ animationDelay: '0.4s' }}
          >
            Best played in the dark, with sound.
          </p>
        )}
      </header>

      <div className="flex flex-1 items-center">
        <div className="max-w-2xl">
          <h1
            className="anim-rise font-serif font-light leading-[0.86] tracking-[-0.02em] text-bone"
            style={{
              animationDelay: '0.15s',
              animationDuration: '1.1s',
              fontSize: mobile ? 'clamp(1.75rem, 9dvh, 2.8rem)' : 'clamp(3rem, min(11vw, 15vh), 8.2rem)',
            }}
          >
            <span className="relative inline-block nm-title-glow">
              The Hollow
              <AttachedBloodDrips width={100} drips={HOLLOW_DRIPS} compact={mobile} />
            </span>
            <br />
            <span className="relative inline-block italic text-red-600 nm-title-red">
              House
              <AttachedBloodDrips width={100} drips={HOUSE_DRIPS} compact={mobile} />
            </span>
          </h1>

          <p
            className={
              mobile
                ? 'anim-rise mt-2.5 font-mono text-[9px] uppercase tracking-[0.38em] text-red-500/95'
                : 'anim-rise mt-6 font-mono text-[10px] uppercase tracking-[0.46em] text-red-500/95 sm:mt-7 sm:text-[11px]'
            }
            style={{ animationDelay: '0.35s', textShadow: '0 0 16px rgba(220, 20, 24, 0.8)' }}
          >
            Nightmare Mode
          </p>

          <p
            className={
              mobile
                ? 'anim-rise mt-2 max-w-xs font-serif text-[15px] italic leading-snug text-bone/82'
                : 'anim-rise mt-3 max-w-md font-serif text-[19px] italic leading-snug text-bone/82 sm:text-[23px]'
            }
            style={{ animationDelay: '0.5s', textShadow: '0 2px 18px rgba(0,0,0,0.95)' }}
          >
            Don&apos;t turn around. She&apos;s already behind you.
          </p>

          <nav
            className={
              mobile
                ? 'anim-rise mt-3 flex flex-col items-start gap-0 pl-5'
                : 'anim-rise mt-6 flex flex-col items-start gap-0.5 pl-6 sm:mt-8'
            }
            aria-label="Nightmare menu"
            style={{ animationDelay: '0.7s' }}
          >
            <button className="nm-menu-btn nm-menu-btn-primary" onClick={enterNew}>
              Enter Nightmare
            </button>
            <button className="nm-menu-btn" disabled={!cp} onClick={enterContinue}>
              Continue Nightmare
              {cp && <span className="ml-2 font-mono text-[9px] tracking-[0.18em] text-red-300/60">— {cp.label}</span>}
            </button>
            <button className="nm-menu-btn" onClick={() => setSettingsOpen(true)}>
              Settings
            </button>
            <button className="nm-menu-btn" onClick={() => setCreditsOpen(true)}>
              Credits
            </button>
            <button className="nm-menu-btn mt-1 text-fog/60 hover:text-bone" onClick={() => enterNormalTitle()}>
              Normal Mode
            </button>
          </nav>
        </div>
      </div>

      {mobile ? (
        <footer
          className="anim-fade flex items-end justify-between gap-4 border-t border-red-900/35 pt-2"
          style={{ animationDelay: '1.0s' }}
        >
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-red-300/50">
            Landscape · headphones recommended
          </p>
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-red-300/45">5 shots · Heartbeat active</p>
        </footer>
      ) : (
        <footer
          className="anim-fade flex flex-wrap items-end justify-between gap-4 border-t border-red-900/35 pt-4"
          style={{ animationDelay: '1.0s' }}
        >
          <dl className="flex flex-wrap gap-x-6 gap-y-1 font-mono text-[10px] uppercase tracking-[0.2em]">
            {FOOTER.map(([k, v]) => (
              <div key={k} className="flex gap-2">
                <dt className="text-fog/45">{k}</dt>
                <dd className="text-fog/80">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-fog/45">
            Headphones recommended · sound starts on your first click
          </p>
        </footer>
      )}
    </section>
  )
}
