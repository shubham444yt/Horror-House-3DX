'use client'

import { useEffect } from 'react'
import { useGame } from '@/lib/game/store'
import { closeNote } from '@/lib/game/engine'

export default function NoteReader() {
  const note = useGame((s) => s.note)

  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat) return
      if (e.code === 'KeyE' || e.code === 'Escape') closeNote()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!note) return null

  return (
    <section
      className="absolute inset-0 z-40 flex items-center justify-center bg-ink/80 px-4 py-6 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label={note.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeNote()
      }}
    >
      <article
        className="anim-note relative max-h-[92vh] w-full max-w-[560px] overflow-auto px-7 py-7 text-[#241c13] sm:px-12 sm:py-10"
        style={{
          background: 'radial-gradient(ellipse at 30% 10%, #e4d8bb 0%, #d4c6a5 46%, #b8a884 100%)',
          boxShadow: '0 40px 90px rgba(0,0,0,0.78), inset 0 0 90px rgba(92,66,28,0.36)',
          transform: 'rotate(-0.45deg)',
        }}
      >
        <header className="border-b border-[#3a2c1c]/25 pb-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.32em] text-[#5a4630]">Recovered page</p>
          <h2 className="mt-1 font-serif text-3xl italic leading-tight sm:text-4xl">{note.title}</h2>
        </header>
        <div className="mt-4 space-y-3.5 font-serif text-[19px] leading-[1.5] sm:text-[21.5px]">
          {note.body.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        {note.sign && <p className="mt-6 text-right font-serif text-[20px] italic">{note.sign}</p>}
        <div className="mt-8 flex items-center justify-between gap-4 border-t border-[#3a2c1c]/25 pt-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#5a4630]">E / Esc — put it down</p>
          <button
            className="border border-[#3a2c1c]/55 px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.24em] text-[#2b2015] transition-colors hover:bg-[#3a2c1c]/12"
            onClick={() => closeNote()}
          >
            Close
          </button>
        </div>
      </article>
    </section>
  )
}
