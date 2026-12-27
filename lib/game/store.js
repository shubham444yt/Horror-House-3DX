import { create } from 'zustand'
import { loadSettings, saveSettings, loadSave, emptyProgress } from './save'

function samePrompt(a, b) {
  if (a === b) return true
  if (!a || !b) return false
  return a.label === b.label && a.kind === b.kind && a.sub === b.sub
}

export const useGame = create((set, get) => ({
  // 'title' | 'intro' | 'playing' | 'paused' | 'note' | 'jumpscare' | 'gameover' | 'escaped'
  phase: 'title',
  settings: loadSettings(),
  progress: emptyProgress(),
  save: null,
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
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setCreditsOpen: (creditsOpen) => set({ creditsOpen }),
  setFallbackLook: (fallbackLook) => set({ fallbackLook }),
  setFade: (fade) => set({ fade }),
  bumpRun: () => set({ runToken: get().runToken + 1 }),
}))
