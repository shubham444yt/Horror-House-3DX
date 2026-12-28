'use client'

import { useGame } from '@/lib/game/store'
import { retryFromCheckpoint, quitToTitle } from '@/lib/game/engine'

export default function GameOverScreen() {
  const mode = useGame((s) => s.mode)
  const save = useGame((s) => (mode === 'nightmare' ? s.nightmareSave : s.save))
  const cp = save?.checkpoint

  return (
    <section
      className="absolute inset-0 z-[65] flex flex-col items-center justify-center px-6 text-center"
      style={{ background: 'radial-gradient(ellipse at 50% 42%, #1c0708 0%, #070c10 55%, #000000 100%)' }}
      role="alertdialog"
      aria-modal="true"
      aria-label="Game over"
    >
      <p className="anim-fade eyebrow text-blood">The house keeps what it takes</p>
      <h2 className="anim-rise mt-4 font-serif text-[clamp(3.1rem,9.5vw,6.8rem)] font-light leading-none text-bone">
        She found you<span className="text-blood">.</span>
      </h2>
      <p
        className="anim-rise mt-5 max-w-md font-serif text-xl italic leading-snug text-bone/65"
        style={{ animationDelay: '0.35s' }}
      >
        The light gutters out in the hallway. Somewhere above you, the boards begin to creak again.
      </p>
      <div className="anim-rise mt-10 flex flex-wrap items-center justify-center gap-4" style={{ animationDelay: '0.6s' }}>
        <button className="act-btn act-btn-primary" onClick={() => retryFromCheckpoint()}>
          {cp ? `Wake at: ${cp.label}` : 'Try again'}
        </button>
        <button className="act-btn" onClick={() => quitToTitle()}>
          Abandon · Title
        </button>
      </div>
    </section>
  )
}
