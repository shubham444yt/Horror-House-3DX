'use client'

import { useEffect } from 'react'
import { useGame } from '@/lib/game/store'
import { newGame, continueGame, enterNightmareTitle } from '@/lib/game/engine'
import { audio } from '@/lib/game/audio'
import { requestMobileImmersive } from '@/lib/game/device'
import { useMobileDevice } from '../useMobileDevice'

const FOOTER = [
  ['Move', 'WASD'],
  ['Sprint', 'Shift'],
  ['Crouch', 'C'],
  ['Interact', 'E'],
  ['Light', 'F'],
  ['Pause', 'Esc'],
]

export default function TitleScreen() {
  const save = useGame((s) => s.save)
  const setSettingsOpen = useGame((s) => s.setSettingsOpen)
  const setCreditsOpen = useGame((s) => s.setCreditsOpen)
  const cp = save?.checkpoint
  const { mobile } = useMobileDevice()

  const enterNew = () => {
    if (mobile) requestMobileImmersive()
    newGame()
  }
  const enterContinue = () => {
    if (mobile) requestMobileImmersive()
    continueGame()
  }

  // Browsers only allow sound after a gesture: the theme starts on the first click or key.
  useEffect(() => {
    const start = () => audio.startTitleMusic()
    window.addEventListener('pointerdown', start)
    window.addEventListener('keydown', start)
    return () => {
      window.removeEventListener('pointerdown', start)
      window.removeEventListener('keydown', start)
    }
  }, [])

  return (
    <section
      className={`absolute inset-0 z-50 flex flex-col justify-between p-6 sm:p-10 lg:p-14${mobile ? ' overflow-y-auto overflow-x-hidden overscroll-contain' : ''}`}
      style={
        mobile
          ? {
              touchAction: 'pan-y',
              WebkitOverflowScrolling: 'touch',
              paddingTop: 'calc(env(safe-area-inset-top, 0px) + 10px)',
              paddingRight: 'calc(env(safe-area-inset-right, 0px) + 16px)',
              paddingBottom: 'calc(max(env(safe-area-inset-bottom, 0px), 10px) + 10px)',
              paddingLeft: 'calc(env(safe-area-inset-left, 0px) + 16px)',
            }
          : undefined
      }
      aria-label="Title screen"
    >
      <header className="flex items-start justify-between gap-6">
        <div className="anim-rise">
          <p className="eyebrow">A night on March Lane</p>
          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.24em] text-fog/70">
            Psychological horror · First person
          </p>
        </div>
        {!mobile && (
          <p
            className="anim-rise hidden max-w-[220px] text-right font-mono text-[10px] uppercase leading-relaxed tracking-[0.22em] text-fog/60 sm:block"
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
              animationDuration: '1.2s',
              fontSize: mobile ? 'clamp(1.85rem, 9.5dvh, 3.0rem)' : 'clamp(3rem, min(11vw, 15.5vh), 8.6rem)',
            }}
          >
            <span className="block text-shadow-title" style={{ animation: 'title-breathe 7s ease-in-out infinite' }}>
              The Hollow
            </span>
            <span className="block italic text-window/90">House</span>
          </h1>
          <p
            className={
              mobile
                ? 'anim-rise mt-2 max-w-xs font-serif text-[15px] italic leading-snug text-bone/75'
                : 'anim-rise mt-5 max-w-md font-serif text-[19px] italic leading-snug text-bone/75 sm:text-[23px]'
            }
            style={{ animationDelay: '0.5s' }}
          >
            She has been standing at the window for forty years. Tonight, the door is unlocked.
          </p>

          <nav
            className={
              mobile
                ? 'anim-rise mt-3 flex flex-col items-start gap-0 pl-5'
                : 'anim-rise mt-7 flex flex-col items-start gap-0.5 pl-6 sm:mt-9'
            }
            aria-label="Main menu"
            style={{ animationDelay: '0.75s' }}
          >
            <button className="menu-btn" onClick={enterNew}>
              New Game
            </button>
            <button className="menu-btn" disabled={!cp} onClick={enterContinue}>
              Continue
              {cp && <span className="ml-2 font-mono text-[9px] tracking-[0.18em] text-fog/55">— {cp.label}</span>}
            </button>
            <button
              className="menu-btn nm-entry-btn"
              onClick={() => enterNightmareTitle()}
            >
              Nightmare Mode
              <span className="nm-entry-drips" aria-hidden="true">
                <span className="nm-entry-drip" style={{ left: '16%', animationDelay: '0s' }} />
                <span className="nm-entry-drip" style={{ left: '48%', animationDelay: '0.9s' }} />
                <span className="nm-entry-drip" style={{ left: '80%', animationDelay: '1.6s' }} />
              </span>
            </button>
            <button className="menu-btn" onClick={() => setSettingsOpen(true)}>
              Settings
            </button>
            <button className="menu-btn" onClick={() => setCreditsOpen(true)}>
              Credits
            </button>
          </nav>
          {!cp && !mobile && (
            <p
              className="anim-rise mt-5 pl-6 font-mono text-[9px] uppercase tracking-[0.22em] text-fog/40"
              style={{ animationDelay: '0.95s' }}
            >
              No saved night yet — progress saves at checkpoints.
            </p>
          )}
        </div>
      </div>

      {mobile ? (
        <footer
          className="anim-fade flex items-end justify-between gap-4 border-t border-fog/10 pt-2"
          style={{ animationDelay: '1.1s' }}
        >
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-fog/45">
            Landscape · headphones recommended
          </p>
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-fog/45">Touch controls in the house</p>
        </footer>
      ) : (
        <footer
          className="anim-fade flex flex-wrap items-end justify-between gap-4 border-t border-fog/10 pt-4"
          style={{ animationDelay: '1.1s' }}
        >
          <dl className="flex flex-wrap gap-x-6 gap-y-1 font-mono text-[10px] uppercase tracking-[0.2em]">
            {FOOTER.map(([k, v]) => (
              <div key={k} className="flex gap-2">
                <dt className="text-fog/40">{k}</dt>
                <dd className="text-fog/75">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-fog/40">
            Headphones recommended · sound starts on your first click
          </p>
        </footer>
      )}
    </section>
  )
}
