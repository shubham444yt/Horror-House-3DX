'use client'

import { Component, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { useGame } from '@/lib/game/store'
import { audio } from '@/lib/game/audio'
import { loadSave } from '@/lib/game/save'
import SceneRoot from './scene/SceneRoot'
import ScreenEffects from './ui/ScreenEffects'
import Hud from './ui/Hud'
import TitleScreen from './ui/TitleScreen'
import NightmareTitleScreen from './ui/NightmareTitleScreen'
import IntroScreen from './ui/IntroScreen'
import PauseMenu from './ui/PauseMenu'
import NoteReader from './ui/NoteReader'
import GameOverScreen from './ui/GameOverScreen'
import EndingScreen from './ui/EndingScreen'
import SettingsPanel from './ui/SettingsPanel'
import CreditsPanel from './ui/CreditsPanel'
import MobileControls from './mobile/MobileControls'
import RotateHint from './mobile/RotateHint'
import { useMobileDevice } from './useMobileDevice'

class SceneBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(err) {
    console.log('[v0] 3D scene error:', err?.message || err)
  }
  render() {
    if (this.state.failed) {
      return (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-ink px-6 text-center">
          <p className="eyebrow">The house will not render</p>
          <h1 className="font-serif text-4xl text-bone">WebGL is unavailable.</h1>
          <p className="max-w-md font-mono text-[11px] uppercase leading-relaxed tracking-[0.2em] text-fog/70">
            This game needs a browser with hardware-accelerated WebGL. Try enabling it, updating your graphics drivers, or
            opening the page in another browser.
          </p>
        </div>
      )
    }
    return this.props.children
  }
}

export default function GameApp() {
  const phase = useGame((s) => s.phase)
  const mode = useGame((s) => s.mode)
  const settingsOpen = useGame((s) => s.settingsOpen)
  const creditsOpen = useGame((s) => s.creditsOpen)
  const quality = useGame((s) => s.settings.quality)
  const master = useGame((s) => s.settings.master)
  const ambience = useGame((s) => s.settings.ambience)
  const effects = useGame((s) => s.settings.effects)
  const [ready, setReady] = useState(false)
  const { mobile, portrait } = useMobileDevice()

  useEffect(() => {
    audio.setVolumes({ master, ambience, effects })
  }, [master, ambience, effects])

  useEffect(() => {
    const t = setTimeout(() => setReady(true), 1100)
    const st = useGame.getState()
    const nSave = loadSave('normal')
    const nmSave = loadSave('nightmare')
    if (nSave) st.setSave(nSave)
    if (nmSave) st.setNightmareSave(nmSave)
    return () => clearTimeout(t)
  }, [])

  const dpr = quality === 'high' ? [1, 1.75] : quality === 'medium' ? [0.85, 1.25] : [0.65, 1]

  return (
    <main
      className={`fixed inset-0 select-none overflow-hidden bg-ink text-bone${mobile ? ' mob-game-root' : ''}`}
      style={{ touchAction: 'none' }}
    >
      <div className="absolute inset-0 z-0">
        <SceneBoundary>
          <Canvas
            shadows={quality !== 'low'}
            dpr={dpr}
            camera={{ fov: 62, near: 0.1, far: 65, position: [0.34, 1.52, 9.9] }}
            gl={{ antialias: quality === 'high', alpha: false, stencil: false, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              gl.toneMapping = THREE.ACESFilmicToneMapping
              gl.toneMappingExposure = 1.04
              gl.setClearColor('#04090c')
            }}
          >
            <SceneRoot />
          </Canvas>
        </SceneBoundary>
      </div>

      <ScreenEffects />
      <Hud />
      {mobile && <MobileControls />}

      {phase === 'title' && (mode === 'nightmare' ? <NightmareTitleScreen /> : <TitleScreen />)}
      {phase === 'intro' && <IntroScreen />}
      {phase === 'note' && <NoteReader />}
      {phase === 'paused' && <PauseMenu />}
      {phase === 'gameover' && <GameOverScreen />}
      {phase === 'escaped' && <EndingScreen />}
      {settingsOpen && <SettingsPanel />}
      {creditsOpen && <CreditsPanel />}
      {mobile && <RotateHint show={portrait} />}

      <div
        className="pointer-events-none absolute inset-0 z-[90] flex items-center justify-center bg-ink transition-opacity duration-1000"
        style={{ opacity: ready ? 0 : 1 }}
        aria-hidden={ready}
      >
        <p className="eyebrow anim-pulse">Entering the house…</p>
      </div>
    </main>
  )
}
