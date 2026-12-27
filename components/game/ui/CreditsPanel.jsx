'use client'

import { useEffect } from 'react'
import { useGame } from '@/lib/game/store'

const CREDITS = [
  {
    h: 'Design, code & direction',
    p: 'The Hollow House is a self-contained browser game built with Next.js, Three.js, React Three Fiber, Drei and the Web Audio API.',
  },
  {
    h: 'Procedural assets',
    p: 'No external models or textures are used. Every wall, board, book, jar, portrait and the ghost’s face are generated at runtime as geometry and canvas textures; the script, notes and portraits are original work made for this game.',
  },
  {
    h: 'Sound',
    p: 'Wind, creaks, footsteps, whispers, heartbeat and the jumpscare are synthesised live with Web Audio and placed in the room with HRTF spatial audio. Three recordings are licensed for the game: “Horror (Long Version)” by Alex-Productions (Chosic.com) plays on the title screen; “female-crying-02” (recording 291097) is the girl crying in another room; “possessed laugh (laugh stereo)” by freesound_community (Freesound #95060) is the ghost’s laugh.',
  },
  {
    h: 'Type & open source',
    p: 'Cormorant Garamond and IBM Plex Mono are served through Google Fonts under the SIL Open Font License. Three.js (MIT), React Three Fiber and Drei (MIT), Zustand (MIT) and Next.js (MIT).',
  },
  {
    h: 'A note on care',
    p: 'Settings include reduced motion and reduced jumpscares. Take breaks — the house will still be here.',
  },
]

export default function CreditsPanel() {
  const setCreditsOpen = useGame((s) => s.setCreditsOpen)
  const close = () => setCreditsOpen(false)

  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Escape') close()
    }
    window.addEventListener('keyup', onKey)
    return () => window.removeEventListener('keyup', onKey)
  }, [])

  return (
    <div
      className="absolute inset-0 z-[80] flex overflow-auto bg-ink/82 px-4 py-5 backdrop-blur-[5px]"
      role="dialog"
      aria-modal="true"
      aria-label="Credits"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="panel anim-note m-auto w-full max-w-xl px-6 py-7 sm:px-9 sm:py-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Credits</p>
            <h2 className="mt-1 font-serif text-3xl font-light text-bone sm:text-4xl">Who built the house.</h2>
          </div>
          <button
            className="font-mono text-[10px] uppercase tracking-[0.24em] text-fog/65 transition-colors hover:text-window"
            onClick={close}
            aria-label="Close credits"
          >
            Close
          </button>
        </div>
        <div className="mt-7 space-y-5">
          {CREDITS.map((c) => (
            <section key={c.h}>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.26em] text-window-dim">{c.h}</h3>
              <p className="mt-1.5 font-serif text-[19px] leading-relaxed text-bone/80">{c.p}</p>
            </section>
          ))}
        </div>
        <p className="mt-7 border-t border-fog/12 pt-4 font-mono text-[9px] uppercase tracking-[0.22em] text-fog/45">
          A single sitting · roughly 15–25 minutes · one house
        </p>
      </div>
    </div>
  )
}
