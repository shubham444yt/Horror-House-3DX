'use client'

import dynamic from 'next/dynamic'

// The whole game — including Three.js — loads only in the browser.
const GameApp = dynamic(() => import('@/components/game/GameApp'), {
  ssr: false,
  loading: () => (
    <main className="fixed inset-0 flex items-center justify-center bg-ink text-bone">
      <p className="eyebrow anim-pulse">Entering the house…</p>
    </main>
  ),
})

export default function Page() {
  return <GameApp />
}
