'use client'

import { useEffect, useRef } from 'react'
import { runtime } from '@/lib/game/runtime'
import { useGame } from '@/lib/game/store'

// Realistic P-QRS-T ECG wave height for beat phase u in [0, 1).
function ecgSample(u) {
  if (u > 0.08 && u < 0.16) return Math.sin(((u - 0.08) / 0.08) * Math.PI) * 0.22 // P wave
  if (u > 0.2 && u < 0.24) return -Math.sin(((u - 0.2) / 0.04) * Math.PI) * 0.26 // Q dip
  if (u >= 0.24 && u < 0.29) return Math.sin(((u - 0.24) / 0.05) * Math.PI) * 1.0 // R spike
  if (u >= 0.29 && u < 0.34) return -Math.sin(((u - 0.29) / 0.05) * Math.PI) * 0.44 // S dip
  if (u > 0.46 && u < 0.62) return Math.sin(((u - 0.46) / 0.16) * Math.PI) * 0.28 // T wave
  return 0
}

export default function HeartbeatHud({ compact = false }) {
  const mode = useGame((s) => s.mode)
  const phase = useGame((s) => s.phase)
  const canvasRef = useRef(null)
  const bpmRef = useRef(null)
  const heartRef = useRef(null)
  const boxRef = useRef(null)

  useEffect(() => {
    if (mode !== 'nightmare' || phase !== 'playing') return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const w = canvas.width
    const h = canvas.height
    const midY = h * 0.56
    const history = new Float32Array(w)
    let raf
    let lastBpm = -1
    let lastPhase = 0

    const loop = () => {
      const hb = runtime.heartbeat
      const bpm = Math.round(hb.bpm || 64)
      const pulse = hb.beatPulse || 0
      const intensity = hb.intensity || 0

      // Scroll waveform left by 2 pixels per frame, sampling actual beat phase
      const step = 2
      history.copyWithin(0, step)
      const p0 = lastPhase
      const p1 = hb.phase || 0
      for (let i = 0; i < step; i++) {
        const u = p0 <= p1 ? p0 + ((p1 - p0) * (i + 1)) / step : p1
        history[w - step + i] = ecgSample(u)
      }
      lastPhase = p1

      ctx.clearRect(0, 0, w, h)
      // Subtle baseline
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.22)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(0, midY)
      ctx.lineTo(w, midY)
      ctx.stroke()

      // Live crimson ECG trace
      ctx.strokeStyle = intensity > 0.65 ? '#ff3b30' : '#d92626'
      ctx.lineWidth = compact ? 1.5 : 1.9
      ctx.shadowColor = 'rgba(255, 40, 40, 0.85)'
      ctx.shadowBlur = 4 + intensity * 6
      ctx.beginPath()
      for (let x = 0; x < w; x++) {
        const y = midY - history[x] * (h * 0.42)
        if (x === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
      ctx.shadowBlur = 0

      if (bpmRef.current && lastBpm !== bpm) {
        lastBpm = bpm
        bpmRef.current.textContent = String(bpm)
      }
      if (heartRef.current) {
        const s = 1 + pulse * 0.28
        heartRef.current.style.transform = `scale(${s.toFixed(3)})`
        heartRef.current.style.filter = `drop-shadow(0 0 ${Math.round(4 + pulse * 10)}px rgba(255,36,36,${(0.55 + pulse * 0.45).toFixed(2)}))`
      }
      if (boxRef.current) {
        boxRef.current.style.borderColor = `rgba(220, 38, 38, ${(0.28 + intensity * 0.42 + pulse * 0.2).toFixed(2)})`
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [mode, phase, compact])

  if (mode !== 'nightmare' || phase !== 'playing') return null

  return (
    <div
      ref={boxRef}
      className={
        compact
          ? 'pointer-events-none flex items-center gap-1.5 border border-red-600/35 bg-black/65 px-2 py-1 backdrop-blur-sm'
          : 'pointer-events-none flex items-center gap-3 border border-red-600/40 bg-black/65 px-3.5 py-2 backdrop-blur-sm'
      }
      style={{
        boxShadow: '0 0 22px rgba(180, 16, 20, 0.28), inset 0 0 14px rgba(120, 10, 14, 0.22)',
      }}
      aria-label="Heartbeat monitor"
    >
      <svg
        ref={heartRef}
        viewBox="0 0 24 24"
        className={compact ? 'h-4 w-4 shrink-0 text-red-500' : 'h-5 w-5 shrink-0 text-red-500'}
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      </svg>
      <canvas
        ref={canvasRef}
        width={compact ? 64 : 112}
        height={compact ? 22 : 30}
        className="block shrink-0"
        aria-hidden="true"
      />
      <div className="min-w-[34px] text-right leading-none">
        <span
          ref={bpmRef}
          className={
            compact
              ? 'block font-serif text-[18px] leading-none text-red-400'
              : 'block font-serif text-[26px] leading-none text-red-400'
          }
          style={{ textShadow: '0 0 12px rgba(255, 36, 36, 0.65)' }}
          aria-live="polite"
        >
          64
        </span>
        <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-red-300/65">BPM</span>
      </div>
    </div>
  )
}
