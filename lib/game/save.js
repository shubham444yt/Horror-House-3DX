// Local persistence for settings and checkpoint saves.
const SAVE_KEY = 'hollow-house-save-v1'
const SETTINGS_KEY = 'hollow-house-settings-v1'

export const DEFAULT_SETTINGS = {
  master: 0.8,
  ambience: 0.75,
  effects: 0.9,
  sensitivity: 1,
  quality: 'medium',
  reducedMotion: false,
  reducedJumpscare: false,
}

function readJSON(key) {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeJSON(key, value) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be unavailable (private mode / quota). Game still works unsaved.
  }
}

export function loadSettings() {
  const stored = readJSON(SETTINGS_KEY)
  return { ...DEFAULT_SETTINGS, ...(stored && typeof stored === 'object' ? stored : {}) }
}

export function saveSettings(settings) {
  writeJSON(SETTINGS_KEY, settings)
}

export function loadSave() {
  const s = readJSON(SAVE_KEY)
  if (!s || s.version !== 1 || !s.checkpoint || !s.checkpoint.pos) return null
  return s
}

export function writeSave(save) {
  writeJSON(SAVE_KEY, save)
}

export function clearSave() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(SAVE_KEY)
  } catch {
    // ignore
  }
}

export function emptyProgress() {
  return {
    clues: { letter: false, diary: false, ledger: false },
    hasKey: false,
    taken: { battery1: false, battery2: false, ammoKitchen: false, ammoBasement: false, gun: false },
    inspected: {},
    notesRead: {},
    beats: {},
    gunOwned: false,
    ammo: 0,
    ghostHp: 3,
    ghostDefeated: false,
  }
}

export function normalizeProgress(p) {
  const base = emptyProgress()
  if (!p) return base
  const merged = {
    ...base,
    ...p,
    clues: { ...base.clues, ...(p.clues || {}) },
    taken: { ...base.taken, ...(p.taken || {}) },
    inspected: { ...(p.inspected || {}) },
    notesRead: { ...(p.notesRead || {}) },
    beats: { ...(p.beats || {}) },
  }
  merged.ghostHp = Math.max(0, Math.min(3, Number.isFinite(p.ghostHp) ? p.ghostHp : base.ghostHp))
  merged.ammo = Math.max(0, Math.min(12, Number.isFinite(p.ammo) ? p.ammo : base.ammo))
  merged.gunOwned = !!p.gunOwned
  merged.ghostDefeated = !!p.ghostDefeated || merged.ghostHp <= 0
  if (merged.ghostDefeated) merged.ghostHp = 0
  return merged
}

export function countClues(progress) {
  return Object.values(progress?.clues || {}).filter(Boolean).length
}
