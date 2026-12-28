import { create } from 'zustand'
import { loadSettings, saveSettings, emptyProgress } from './save'
import { MODE_NORMAL } from './modes'

function samePrompt(a, b) {
  if (a === b) return true
  if (!a || !b) return false
  return a.label === b.label && a.kind === b.kind && a.sub === b.sub
}

export const useGame = create((set, get) => ({
  // 'title' | 'intro' | 'playing' | 'paused' | 'note' | 'jumpscare' | 'gameover' | 'escaped'
  phase: 'title',
  // 'normal' | 'nightmare'
  mode: MODE_NORMAL,
  settings: loadSettings(),
  progress: emptyProgress(MODE_NORMAL),
  save: null,
  nightmareSave: null,
  prompt: null,
  hint: null,
  subtitle: null,
  note: null,
  hide: null,
  ending: null,
  settingsOpen: false,
  creditsOpen: false,
  fallbackLook: false,
  fade: 0,
  hudVisible: false,
  runToken: 0,

  setPhase: (phase) => set({ phase }),
  setMode: (mode) => set({ mode }),
  setHud: (hudVisible) => set({ hudVisible }),
  setSettings: (patch) => {
    const s = { ...get().settings, ...patch }
    saveSettings(s)
    set({ settings: s })
    return s
  },
  setPrompt: (prompt) => {
    if (samePrompt(get().prompt, prompt)) return
    set({ prompt })
  },
  setHint: (hint) => set({ hint }),
  setSubtitle: (subtitle) => set({ subtitle }),
  setNote: (note) => set({ note }),
  setHide: (hide) => set({ hide }),
  setEnding: (ending) => set({ ending }),
  setProgress: (progress) => set({ progress }),
  setSave: (save) => set({ save }),
  setNightmareSave: (nightmareSave) => set({ nightmareSave }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setCreditsOpen: (creditsOpen) => set({ creditsOpen }),
  setFallbackLook: (fallbackLook) => set({ fallbackLook }),
  setFade: (fade) => set({ fade }),
  bumpRun: () => set({ runToken: get().runToken + 1 }),
}))
