'use client'

import { useGame } from '@/lib/game/store'
import { newGame, quitToTitle } from '@/lib/game/engine'

const TRUE_ENDING = [
  'The door gives way all at once, as if something had been leaning on it from the other side. Beyond it a lane lies silver with fog, and you step over the threshold into air that tastes of rain instead of dust.',
  'You know her name now — Eleanor Thorne — and you know what she was waiting for. Forty years at a tall window, watching a lane nobody walked up.',
  'At the gate you look back. The window is dark for the first time. Nobody is standing in it. You walk until the rooftops of March Lane are only a smudge against the morning.',
  'The house let you leave. It only asked that you understand what it kept.',
]

const PARTIAL_ENDING = [
  'The door gives way, and the hall gives you up to a lane silver with fog. You do not look back until the gate is behind you.',
  'You never learned what she was waiting for. Somewhere in that house a page is still lying open on a table, a candle is still burning, and a tall figure has returned to the window.',
  'You will dream of the hallway. You will keep the iron key in a drawer, and some nights you will check that the front door is locked.',
  'There is more of her story still inside. Come back for it.',
]

function fmtTime(t) {
  const m = Math.floor(t / 60)
  const s = Math.floor(t % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function EndingScreen() {
  const ending = useGame((s) => s.ending) || { clues: 0, trueEnding: false, time: 0 }
  const mode = useGame((s) => s.mode)
  const nm = mode === 'nightmare'
  const trueEnd = !!ending.trueEnding
  const paragraphs = trueEnd ? TRUE_ENDING : PARTIAL_ENDING
  const missing = 3 - (ending.clues || 0)

  return (
    <section
      className="absolute inset-0 z-[70] flex overflow-auto bg-ink px-6 py-10"
      aria-label="Escape ending"
    >
      <div className="m-auto w-full max-w-2xl" style={{ animation: 'fade-in 1.9s ease 1.1s both' }}>
        <p className={nm ? 'font-mono text-[10px] uppercase tracking-[0.38em] text-red-500' : 'eyebrow'}>
          {nm ? 'Dawn · Nightmare Survived' : 'Dawn · March Lane'}
        </p>
        <h2 className="mt-3 font-serif text-[clamp(2.7rem,7.5vw,5.2rem)] font-light leading-[0.95] text-bone text-balance">
          {trueEnd ? (
            <>
              You left the <span className="italic text-window/90">Hollow House</span>.
            </>
          ) : (
            <>
              You got out<span className="text-window">.</span>
            </>
          )}
        </h2>
        <div className="mt-6 space-y-4 font-serif text-[20px] leading-relaxed text-bone/82 sm:text-[22px]">
          {paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-2 border-y border-fog/15 py-4 font-mono text-[10px] uppercase tracking-[0.22em] text-fog/75">
          <div className="flex gap-3">
            <dt className="text-fog/45">Truths</dt>
            <dd>{ending.clues || 0} of 3</dd>
          </div>
          <div className="flex gap-3">
            <dt className="text-fog/45">Time inside</dt>
            <dd>{fmtTime(ending.time || 0)}</dd>
          </div>
          <div className="flex gap-3">
            <dt className="text-fog/45">The haunting</dt>
            <dd>Banished</dd>
          </div>
        </dl>
        {!trueEnd && (
          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-window-dim">
            {missing > 0 ? `${missing} truth${missing === 1 ? ' is' : 's are'} still hidden in the house — find all three for the whole story.` : 'One page was left unread.'}
          </p>
        )}
        <div className="mt-8 flex flex-wrap items-center gap-5">
          <button className="act-btn act-btn-primary" onClick={() => newGame()}>
            Spend another night
          </button>
          <button className="menu-btn" onClick={() => quitToTitle()}>
            Title
          </button>
        </div>
      </div>
    </section>
  )
}
