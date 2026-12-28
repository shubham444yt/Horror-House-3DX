'use client'

import { useGame } from '@/lib/game/store'
import { resumeGame, retryFromCheckpoint, quitToTitle } from '@/lib/game/engine'
import { requestMobileImmersive } from '@/lib/game/device'
import { useMobileDevice } from '../useMobileDevice'

export default function PauseMenu() {
  const setSettingsOpen = useGame((s) => s.setSettingsOpen)
  const progress = useGame((s) => s.progress)
  const mode = useGame((s) => s.mode)
  const save = useGame((s) => (mode === 'nightmare' ? s.nightmareSave : s.save))
  const clues = ['letter', 'diary', 'ledger'].filter((k) => progress.clues[k]).length
  const { mobile } = useMobileDevice()
  const resume = () => {
    if (mobile) requestMobileImmersive()
    resumeGame()
  }
  const retry = () => {
    if (mobile) requestMobileImmersive()
    retryFromCheckpoint()
  }

  return (
    <section
      className="absolute inset-0 z-50 flex items-center justify-center bg-ink/72 px-6 backdrop-blur-[6px]"
      role="dialog"
      aria-modal="true"
      aria-label="Paused"
    >
      <div className="anim-rise w-full max-w-md">
        <p className={mode === 'nightmare' ? 'font-mono text-[10px] uppercase tracking-[0.38em] text-red-500' : 'eyebrow'}>
          {mode === 'nightmare' ? 'Paused · Nightmare Mode' : 'Paused'}
        </p>
        <h2 className="mt-2 font-serif text-4xl font-light text-bone sm:text-5xl">The house waits.</h2>
        <p className="mt-3 font-mono text-[10px] uppercase leading-relaxed tracking-[0.2em] text-fog/70">
          Truths {clues}/3 · {progress.hasKey ? 'key found' : 'no key'} · last checkpoint: {save?.checkpoint?.label || '—'}
        </p>
        <nav className="mt-8 flex flex-col items-start gap-1 pl-6" aria-label="Pause menu">
          <button className="menu-btn" onClick={resume}>
            Resume
          </button>
          <button className="menu-btn" onClick={() => setSettingsOpen(true)}>
            Settings
          </button>
          <button className="menu-btn" onClick={retry}>
            Return to last checkpoint
          </button>
          <button className="menu-btn" onClick={() => quitToTitle()}>
            Quit to title
          </button>
        </nav>
        <p className="mt-8 font-mono text-[9px] uppercase tracking-[0.22em] text-fog/45">
          Esc resumes · settings save automatically
        </p>
      </div>
    </section>
  )
}
