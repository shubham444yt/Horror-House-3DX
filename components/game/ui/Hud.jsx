'use client'

import { useEffect, useRef } from 'react'
import { runtime } from '@/lib/game/runtime'
import { useGame } from '@/lib/game/store'
import { input } from '@/lib/game/input'
import { SPECTRAL_CAP, SPECTRAL_START_AMMO } from '@/lib/game/plan'
import { getModeConfig } from '@/lib/game/modes'
import { useMobileDevice } from '../useMobileDevice'
import HeartbeatHud from './HeartbeatHud'

function Marker({ done }) {
  return (
    <span
      className="inline-block h-[7px] w-[7px] shrink-0 rotate-45 border"
      style={{
        borderColor: done ? 'rgba(159,227,255,0.9)' : 'rgba(142,162,166,0.45)',
        background: done ? 'rgba(159,227,255,0.85)' : 'transparent',
        boxShadow: done ? '0 0 10px rgba(159,227,255,0.5)' : 'none',
      }}
    />
  )
}

function Tracker({ progress, hide, mode = 'normal', compact = false }) {
  const nm = mode === 'nightmare'
  const maxHp = getModeConfig(mode).ghostHp
  const clues = ['letter', 'diary', 'ledger'].filter((k) => progress.clues[k]).length
  const hasKey = !!progress.hasKey
  const defeated = !!progress.ghostDefeated
  const canEscape = clues >= 2 && hasKey && defeated
  const hp = defeated ? 0 : Math.max(0, Math.min(maxHp, progress.ghostHp ?? maxHp))
  const rows = [
    { done: clues >= 2, label: `Truths — ${Math.min(clues, 2)} of 2` },
    { done: hasKey, label: hasKey ? 'Golden key found' : 'Find the golden key' },
    { done: defeated, label: defeated ? (nm ? 'Nightmare banished' : 'Ghost banished') : `${nm ? 'Nightmare' : 'Ghost'} — ${hp} of ${maxHp} HP` },
    { done: canEscape, label: canEscape ? 'Front door unlocked' : 'Front door is locked' },
  ]
  const desktopRows = [
    { done: clues >= 2, label: `Truths uncovered — ${Math.min(clues, 2)} of 2` },
    { done: hasKey, label: hasKey ? 'Golden key found' : 'Find the golden key' },
    { done: defeated, label: defeated ? (nm ? 'The nightmare is banished' : 'The ghost is banished') : `${nm ? 'Banish the nightmare' : 'Banish the ghost'} — ${hp} of ${maxHp}` },
    { done: canEscape, label: canEscape ? 'The front door is unlocked' : 'The front door will not open' },
  ]
  const objective = hide ? 'Hold still. Breathe slowly.' : canEscape ? 'Escape the mansion.' : nm ? 'Survive the nightmare.' : 'Get out before dawn.'
  return (
    <div className={compact ? 'pointer-events-none max-w-[162px]' : 'pointer-events-none absolute left-5 top-5 z-20 max-w-[300px] sm:left-7 sm:top-7'}>
      <p
        className={
          compact
            ? `whitespace-nowrap font-mono text-[7px] uppercase tracking-[0.2em] ${nm ? 'text-red-500/90' : 'text-window-dim'}`
            : nm
              ? 'font-mono text-[10px] uppercase tracking-[0.38em] text-red-500/90'
              : 'eyebrow'
        }
      >
        {compact ? (nm ? 'Hollow House · Nightmare' : 'The Hollow House') : nm ? 'The Hollow House · Nightmare' : 'The Hollow House'}
      </p>
      <p className={compact ? 'mt-0.5 font-serif text-[13px] leading-[1.1] text-bone/95' : 'mt-2 font-serif text-[22px] leading-[1.15] text-bone/95 text-pretty sm:text-[25px]'}>
        {objective}
      </p>
      <div className={compact ? 'mt-1 space-y-0.5' : 'mt-4 space-y-2'}>
        {(compact ? rows : desktopRows).map((r) => (
          <div key={r.label} className={compact ? 'flex items-center gap-1.5' : 'flex items-center gap-2'}>
            {compact ? (
              <span
                className="inline-block h-[4.5px] w-[4.5px] shrink-0 rotate-45 border"
                style={{
                  borderColor: r.done ? 'rgba(159,227,255,0.9)' : 'rgba(142,162,166,0.45)',
                  background: r.done ? 'rgba(159,227,255,0.85)' : 'transparent',
                }}
              />
            ) : (
              <Marker done={r.done} />
            )}
            <span
              className={
                compact
                  ? 'whitespace-nowrap font-mono text-[7px] uppercase leading-[1.25] tracking-[0.06em]'
                  : 'font-mono text-[10px] uppercase tracking-[0.18em]'
              }
              style={{ color: r.done ? 'rgba(228,232,225,0.55)' : 'rgba(142,162,166,0.88)' }}
            >
              {r.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function Hud() {
  const phase = useGame((s) => s.phase)
  const mode = useGame((s) => s.mode)
  const nm = mode === 'nightmare'
  const ammoCap = getModeConfig(mode).ammoCap
  const prompt = useGame((s) => s.prompt)
  const hint = useGame((s) => s.hint)
  const subtitle = useGame((s) => s.subtitle)
  const hide = useGame((s) => s.hide)
  const progress = useGame((s) => s.progress)
  const { mobile } = useMobileDevice()

  const staminaRef = useRef(null)
  const breathRowRef = useRef(null)
  const batteryRef = useRef(null)
  const battPctRef = useRef(null)
  const crossRef = useRef(null)
  const lockRef = useRef(null)
  const promptRef = useRef(null)
  const reloadRowRef = useRef(null)
  const reloadBarRef = useRef(null)
  const reloadPromptRef = useRef(null)

  useEffect(() => {
    let raf
    const prev = {}
    const loop = () => {
      const st = useGame.getState()
      const playing = st.phase === 'playing'
      const p = runtime.player
      const f = runtime.flashlight

      const stam = Math.round(p.stamina * 100)
      if (staminaRef.current && prev.stam !== stam) {
        prev.stam = stam
        staminaRef.current.style.width = `${stam}%`
      }
      const showBreath = playing && (p.stamina < 0.995 || p.sprinting) ? '1' : '0.28'
      if (breathRowRef.current && prev.showBreath !== showBreath) {
        prev.showBreath = showBreath
        breathRowRef.current.style.opacity = showBreath
      }
      const batt = Math.round(f.battery * 100)
      const battColor = f.battery < 0.22 ? 'rgba(196,84,70,0.95)' : f.on ? 'rgba(159,227,255,0.85)' : 'rgba(142,162,166,0.4)'
      if (batteryRef.current && (prev.batt !== batt || prev.battColor !== battColor)) {
        prev.batt = batt
        prev.battColor = battColor
        batteryRef.current.style.width = `${batt}%`
        batteryRef.current.style.background = battColor
      }
      const battTxt = f.on ? `${batt}` : 'off'
      if (battPctRef.current && prev.battTxt !== battTxt) {
        prev.battTxt = battTxt
        battPctRef.current.textContent = battTxt
      }
      const crossOp = playing && !p.hideId ? (st.prompt ? '0.95' : '0.34') : '0'
      const crossScale = st.prompt ? 1.5 : 1
      if (crossRef.current && (prev.crossOp !== crossOp || prev.crossScale !== crossScale)) {
        prev.crossOp = crossOp
        prev.crossScale = crossScale
        crossRef.current.style.opacity = crossOp
        crossRef.current.style.transform = `translate(-50%, -50%) scale(${crossScale})`
      }
      const showLock = playing && !input.locked && !mobile
      const lockOp = showLock ? '1' : '0'
      const lockTxt = showLock ? (input.fallback ? 'Hold the right mouse button to look around' : 'Click to look around') : ''
      if (lockRef.current && (prev.lockOp !== lockOp || prev.lockTxt !== lockTxt)) {
        prev.lockOp = lockOp
        prev.lockTxt = lockTxt
        lockRef.current.style.opacity = lockOp
        if (showLock) lockRef.current.textContent = lockTxt
      }
      const gun = runtime.gun
      const reloading = playing && gun.owned && gun.reloadT > 0
      const canReload = playing && gun.owned && !reloading && gun.ammo < SPECTRAL_START_AMMO
      const relOp = reloading ? '1' : '0'
      if (reloadRowRef.current && prev.relOp !== relOp) {
        prev.relOp = relOp
        reloadRowRef.current.style.opacity = relOp
      }
      if (reloadBarRef.current && reloading) {
        const dur = gun.reloadDur || 1.35
        const pct = Math.max(0, Math.min(100, Math.round((1 - gun.reloadT / dur) * 100)))
        if (prev.relPct !== pct) {
          prev.relPct = pct
          reloadBarRef.current.style.width = `${pct}%`
        }
      } else {
        prev.relPct = -1
      }
      const relPromptOp = canReload ? '1' : '0'
      if (reloadPromptRef.current && prev.relPromptOp !== relPromptOp) {
        prev.relPromptOp = relPromptOp
        reloadPromptRef.current.style.opacity = relPromptOp
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [mobile])

  if (phase !== 'playing' && phase !== 'note') return null

  const statusBars = (
    <>
      <div ref={breathRowRef} className={mobile ? 'flex items-center gap-1.5 transition-opacity duration-300' : 'flex items-center gap-2.5 transition-opacity duration-300'}>
        <span className={mobile ? 'eyebrow w-[38px] shrink-0 !text-[7px] !tracking-[0.15em]' : 'eyebrow w-[58px] shrink-0'}>Breath</span>
        <div className="h-[2px] flex-1 bg-fog/20">
          <div ref={staminaRef} className="h-full bg-bone/85" style={{ width: '100%' }} />
        </div>
      </div>
      <div className={mobile ? 'flex items-center gap-1.5' : 'flex items-center gap-2.5'}>
        <span className={mobile ? 'eyebrow w-[38px] shrink-0 !text-[7px] !tracking-[0.15em]' : 'eyebrow w-[58px] shrink-0'}>Light</span>
        <div className="h-[2px] flex-1 bg-fog/20">
          <div ref={batteryRef} className="h-full bg-window/85" style={{ width: '100%' }} />
        </div>
        <span ref={battPctRef} className={mobile ? 'w-5 shrink-0 text-right font-mono text-[7.5px] tracking-wider text-fog' : 'w-7 shrink-0 text-right font-mono text-[10px] tracking-wider text-fog'}>
          100
        </span>
      </div>
    </>
  )

  return (
    <>
      {/* crosshair */}
      <div
        ref={crossRef}
        className="pointer-events-none absolute left-1/2 top-1/2 z-20 h-[5px] w-[5px] rounded-full bg-bone opacity-0 transition-[transform,opacity] duration-150"
        style={{ transform: 'translate(-50%, -50%)', boxShadow: '0 0 6px rgba(0,0,0,0.9)' }}
        aria-hidden="true"
      />

      {phase === 'playing' && (
        <>
          {mobile ? (
            <div
              className="pointer-events-none absolute z-20 flex w-[156px] flex-col gap-1.5"
              style={{
                left: 'calc(max(env(safe-area-inset-left, 0px), 8px) + 4px)',
                top: 'calc(max(env(safe-area-inset-top, 0px), 6px) + 2px)',
              }}
            >
              <Tracker progress={progress} hide={!!hide} mode={mode} compact />
              <div className="w-[126px] space-y-1">{statusBars}</div>
            </div>
          ) : (
            <>
              <Tracker progress={progress} hide={!!hide} mode={mode} />

              {/* status: breath + light */}
              <div className="pointer-events-none absolute bottom-5 left-5 z-20 w-[188px] space-y-2.5 sm:bottom-7 sm:left-7">
                {statusBars}
              </div>
            </>
          )}

          {/* Heartbeat indicator — top-right corner (Nightmare Mode only) */}
          {nm &&
            (mobile ? (
              <div
                className="pointer-events-none absolute z-20"
                style={{
                  right: 'calc(max(env(safe-area-inset-right, 0px), 8px) + 4px)',
                  top: 'calc(max(env(safe-area-inset-top, 0px), 6px) + 52px)',
                }}
              >
                <HeartbeatHud compact />
              </div>
            ) : (
              <div className="pointer-events-none absolute right-7 top-5 z-20 sm:top-7">
                <HeartbeatHud />
              </div>
            ))}

          {/* hint / toast */}
          <div
            className="pointer-events-none absolute inset-x-0 z-20 flex justify-center px-4"
            style={
              mobile
                ? {
                    top: 'calc(env(safe-area-inset-top, 0px) + 10px)',
                    left: 'calc(env(safe-area-inset-left, 0px) + 224px)',
                    right: 'calc(env(safe-area-inset-right, 0px) + 124px)',
                    paddingLeft: 0,
                    paddingRight: 0,
                  }
                : undefined
            }
          >
            {hint && (
              <p
                key={hint}
                className="anim-fade eyebrow text-center text-window"
                style={mobile ? { fontSize: '9px', letterSpacing: '0.2em', lineHeight: 1.6 } : undefined}
                role="status"
              >
                {hint}
              </p>
            )}
          </div>

          {/* spectral rounds — only while the pistol is equipped */}
          {progress.gunOwned &&
            (mobile ? (
              <div
                className="pointer-events-none absolute z-20 text-right"
                style={{
                  right: 'calc(max(env(safe-area-inset-right, 0px), 8px) + 4px)',
                  top: nm ? 'calc(max(env(safe-area-inset-top, 0px), 6px) + 96px)' : 'calc(max(env(safe-area-inset-top, 0px), 6px) + 54px)',
                }}
              >
                <p className={nm ? 'font-mono text-[10px] uppercase tracking-[0.38em] text-red-400/90' : 'eyebrow'}>Spectral pistol</p>
                <p className="mt-1 font-serif text-[26px] leading-none text-window/90" aria-live="polite">
                  {progress.ammo ?? 0}
                  <span className="ml-1 font-mono text-[10px] uppercase tracking-[0.2em] text-fog/60">/ {ammoCap}</span>
                </p>
                <div
                  ref={reloadRowRef}
                  className="mt-1.5 flex items-center justify-end gap-2 opacity-0 transition-opacity duration-150"
                >
                  <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-window/90">Reloading</span>
                  <div className="h-[2px] w-14 bg-fog/25">
                    <div ref={reloadBarRef} className="h-full bg-window/90" style={{ width: '0%' }} />
                  </div>
                </div>
              </div>
            ) : (
              <div className="pointer-events-none absolute bottom-11 right-7 z-20 text-right">
                <p className={nm ? 'font-mono text-[10px] uppercase tracking-[0.38em] text-red-400/90' : 'eyebrow'}>Spectral pistol</p>
                <p className="mt-1 font-serif text-[34px] leading-none text-window/90" aria-live="polite">
                  {progress.ammo ?? 0}
                  <span className="ml-1 font-mono text-[10px] uppercase tracking-[0.2em] text-fog/60">/ {ammoCap}</span>
                </p>
                <div className="relative mt-1.5 h-5">
                  <div
                    ref={reloadRowRef}
                    className="absolute inset-0 flex items-center justify-end gap-2.5 opacity-0 transition-opacity duration-150"
                  >
                    <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-window/90">Reloading…</span>
                    <div className="h-[2px] w-20 bg-fog/25">
                      <div ref={reloadBarRef} className="h-full bg-window/90" style={{ width: '0%' }} />
                    </div>
                  </div>
                  <div
                    ref={reloadPromptRef}
                    className="absolute inset-0 flex items-center justify-end gap-2 opacity-0 transition-opacity duration-150"
                  >
                    <span className="keycap !h-[1.2rem] !min-w-[1.2rem] !text-[9px]">R</span>
                    <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-window/85">Reload</span>
                  </div>
                </div>
              </div>
            ))}

          {/* controls legend */}
          {!mobile && (
            <p className="pointer-events-none absolute bottom-6 right-7 z-20 hidden font-mono text-[10px] uppercase tracking-[0.18em] text-fog/50 lg:block">
              WASD move · Shift sprint · C crouch · E interact · F light · R reload · Left-click fire · Esc pause
            </p>
          )}

          {/* subtitle */}
          {mobile ? (
            <div
              className="pointer-events-none absolute inset-x-0 z-20 flex justify-center px-4"
              style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 86px)' }}
            >
              {subtitle && (
                <p
                  key={subtitle.id}
                  className="anim-fade max-w-[min(30rem,calc(100vw-22rem))] text-center font-serif text-[17px] italic leading-snug text-bone/95"
                  style={{ textShadow: '0 2px 18px rgba(0,0,0,0.95), 0 0 34px rgba(0,0,0,0.7)' }}
                  aria-live="polite"
                >
                  {subtitle.text}
                </p>
              )}
            </div>
          ) : (
            <div className="pointer-events-none absolute inset-x-0 bottom-[8.5rem] z-20 flex justify-center px-6">
              {subtitle && (
                <p
                  key={subtitle.id}
                  className="anim-fade max-w-2xl text-center font-serif text-[22px] italic leading-snug text-bone/95 sm:text-[27px]"
                  style={{ textShadow: '0 2px 18px rgba(0,0,0,0.95), 0 0 34px rgba(0,0,0,0.7)' }}
                  aria-live="polite"
                >
                  {subtitle.text}
                </p>
              )}
            </div>
          )}

          {/* interaction prompt */}
          {mobile ? (
            <div
              className="pointer-events-none absolute inset-x-0 z-20 flex justify-center px-3"
              style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)' }}
            >
              {prompt && (
                <div className="flex max-w-[240px] items-center justify-center border border-window/20 bg-ink/65 px-3 py-1.5 backdrop-blur-sm">
                  <span className="text-center font-mono text-[10px] uppercase leading-snug tracking-[0.14em] text-bone/95">
                    {prompt.label}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="pointer-events-none absolute inset-x-0 bottom-[3.4rem] z-20 flex justify-center px-4">
              {prompt && (
                <div ref={promptRef} className="flex items-center gap-3 border border-window/15 bg-ink/60 px-4 py-2 backdrop-blur-sm">
                  <span className="keycap">{prompt.key}</span>
                  <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-bone/90">{prompt.label}</span>
                </div>
              )}
            </div>
          )}

          {/* pointer lock helper (desktop only) */}
          {!mobile && (
            <div className="pointer-events-none absolute inset-x-0 bottom-[2rem] z-20 flex justify-center">
              <p ref={lockRef} className="font-mono text-[10px] uppercase tracking-[0.3em] text-window/80 opacity-0 transition-opacity duration-300">
                Click to look around
              </p>
            </div>
          )}
        </>
      )}
    </>
  )
}
