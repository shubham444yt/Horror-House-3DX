'use client'

// Phone-only portrait hint. It never traps input, so a device with rotation
// lock enabled can still reach the menus underneath.
export default function RotateHint({ show }) {
  if (!show) return null
  return (
    <div className="mob-rotate" role="status" aria-live="polite">
      <div className="mob-rotate-card">
        <div className="mob-rotate-phone" aria-hidden="true" />
        <p className="eyebrow">Landscape required</p>
        <p className="font-serif text-[26px] italic leading-tight text-bone">Turn the phone sideways.</p>
        <p className="font-mono text-[10px] uppercase leading-relaxed tracking-[0.2em] text-fog/70">
          The Hollow House is played in landscape
        </p>
      </div>
    </div>
  )
}
