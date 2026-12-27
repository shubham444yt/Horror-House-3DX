'use client'

import { useEffect } from 'react'
import { useGame } from '@/lib/game/store'
import { audio } from '@/lib/game/audio'

const QUALITIES = [
  { id: 'low', name: 'Low', note: 'Fastest · no reflections' },
  { id: 'medium', name: 'Medium', note: 'Wet reflections · soft shadows' },
  { id: 'high', name: 'High', note: 'Sharper shadows · higher resolution' },
]

function Slider({ label, hint, value, min, max, step, onChange, display }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-4">
        <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-bone/85">{label}</span>
        <span className="font-mono text-[11px] tabular-nums text-window/85">{display}</span>
      </span>
      <input
        className="range mt-2"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        aria-label={label}
      />
      {hint && <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.18em] text-fog/50">{hint}</span>}
    </label>
  )
}

function Toggle({ label, hint, value, onChange }) {
  return (
    <div className="flex items-start justify-between gap-6">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-bone/85">{label}</p>
        <p className="mt-1 font-mono text-[9px] uppercase leading-relaxed tracking-[0.16em] text-fog/55">{hint}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-label={label}
        onClick={() => onChange(!value)}
        className="relative mt-0.5 h-[22px] w-[46px] shrink-0 border transition-colors duration-200"
        style={{
          borderColor: value ? 'rgba(159,227,255,0.8)' : 'rgba(142,162,166,0.4)',
          background: value ? 'rgba(159,227,255,0.16)' : 'rgba(6,13,17,0.6)',
        }}
      >
        <span
          className="absolute top-[3px] h-[14px] w-[14px] transition-all duration-200"
          style={{
            left: value ? '27px' : '4px',
            background: value ? 'rgba(159,227,255,0.95)' : 'rgba(142,162,166,0.6)',
            boxShadow: value ? '0 0 12px rgba(159,227,255,0.6)' : 'none',
          }}
        />
      </button>
    </div>
  )
}

export default function SettingsPanel() {
  const settings = useGame((s) => s.settings)
  const setSettings = useGame((s) => s.setSettings)
  const setSettingsOpen = useGame((s) => s.setSettingsOpen)

  const close = () => setSettingsOpen(false)

  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Escape') {
        e.stopPropagation()
        close()
      }
    }
    window.addEventListener('keyup', onKey)
    return () => window.removeEventListener('keyup', onKey)
  }, [])

  const patch = (p) => {
    const next = setSettings(p)
    if ('master' in p || 'ambience' in p || 'effects' in p) {
      audio.ensure()
      audio.setVolumes(next)
    }
  }

  const pct = (v) => `${Math.round(v * 100)}%`

  return (
    <div
      className="absolute inset-0 z-[80] flex overflow-auto bg-ink/82 px-4 py-5 backdrop-blur-[5px]"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="panel anim-note m-auto w-full max-w-xl px-6 py-7 sm:px-9 sm:py-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Settings</p>
            <h2 className="mt-1 font-serif text-3xl font-light text-bone sm:text-4xl">Tune the dark.</h2>
          </div>
          <button
            className="font-mono text-[10px] uppercase tracking-[0.24em] text-fog/65 transition-colors hover:text-window"
            onClick={close}
            aria-label="Close settings"
          >
            Close
          </button>
        </div>

        <section className="mt-7 space-y-5" aria-label="Audio">
          <p className="eyebrow">Sound</p>
          <Slider label="Master volume" value={settings.master} min={0} max={1} step={0.01} display={pct(settings.master)} onChange={(v) => patch({ master: v })} />
          <Slider label="Ambience" value={settings.ambience} min={0} max={1} step={0.01} display={pct(settings.ambience)} onChange={(v) => patch({ ambience: v })} />
          <Slider label="Effects" value={settings.effects} min={0} max={1} step={0.01} display={pct(settings.effects)} onChange={(v) => patch({ effects: v })} />
        </section>

        <section className="mt-7 space-y-5 border-t border-fog/12 pt-6" aria-label="Controls">
          <p className="eyebrow">Controls</p>
          <Slider
            label="Look sensitivity"
            value={settings.sensitivity}
            min={0.4}
            max={2}
            step={0.05}
            display={`${settings.sensitivity.toFixed(2)}×`}
            onChange={(v) => patch({ sensitivity: v })}
          />
        </section>

        <section className="mt-7 space-y-5 border-t border-fog/12 pt-6" aria-label="Accessibility">
          <p className="eyebrow">Comfort</p>
          <Toggle
            label="Reduced motion"
            hint="Steadies head-bob, camera sway and view kick."
            value={!!settings.reducedMotion}
            onChange={(v) => patch({ reducedMotion: v })}
          />
          <Toggle
            label="Reduced jumpscares"
            hint="Replaces lunges and strobes with a blackout, a boom and a line of text."
            value={!!settings.reducedJumpscare}
            onChange={(v) => patch({ reducedJumpscare: v })}
          />
        </section>

        <section className="mt-7 border-t border-fog/12 pt-6" aria-label="Graphics quality">
          <p className="eyebrow">Graphics</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {QUALITIES.map((q) => {
              const active = settings.quality === q.id
              return (
                <button
                  key={q.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => patch({ quality: q.id })}
                  className="border px-3 py-3 text-left transition-colors duration-200"
                  style={{
                    borderColor: active ? 'rgba(159,227,255,0.75)' : 'rgba(142,162,166,0.22)',
                    background: active ? 'rgba(159,227,255,0.1)' : 'rgba(6,13,17,0.5)',
                  }}
                >
                  <span className="block font-mono text-[11px] uppercase tracking-[0.24em]" style={{ color: active ? '#c9f1ff' : 'rgba(228,232,225,0.8)' }}>
                    {q.name}
                  </span>
                  <span className="mt-1 block font-mono text-[9px] uppercase leading-relaxed tracking-[0.12em] text-fog/55">{q.note}</span>
                </button>
              )
            })}
          </div>
          <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.18em] text-fog/45">
            Changes apply immediately and are remembered on this device.
          </p>
        </section>
      </div>
    </div>
  )
}
