// Local persistence for settings and per-mode checkpoint saves.
// Normal Mode and Nightmare Mode store their saves under separate keys so
// switching modes never overwrites or corrupts the other mode's progress.
import { getModeConfig, MODE_NORMAL } from './modes'

const SAVE_KEY = 'hollow-house-save-v1'
const NIGHTMARE_SAVE_KEY = 'hollow-house-nightmare-save-v1'
const SETTINGS_KEY = 'hollow-house-settings-v1'

export function saveKeyForMode(mode = MODE_NORMAL) {
  return mode === 'nightmare' ? NIGHTMARE_SAVE_KEY : SAVE_KEY
}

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

export function loadSave(mode = MODE_NORMAL) {
  const s = readJSON(saveKeyForMode(mode))
  if (!s || s.version !== 1 || !s.checkpoint || !s.checkpoint.pos) return null
  return s
}

export function writeSave(save, mode = MODE_NORMAL) {
  writeJSON(saveKeyForMode(mode), save)
}

export function clearSave(mode = MODE_NORMAL) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(saveKeyForMode(mode))
  } catch {
    // ignore
  }
}

export function emptyProgress(mode = MODE_NORMAL) {
  const cfg = getModeConfig(mode)
  return {
    clues: { letter: false, diary: false, ledger: false },
    hasKey: false,
    taken: {
      battery1: false,
      battery2: false,
      ammoKitchen: false,
      ammoBasement: false,
      ammoFoyer: false,
      ammoUpper: false,
      gun: false,
    },
    inspected: {},
    notesRead: {},
    beats: {},
    gunOwned: false,
    ammo: 0,
    ghostHp: cfg.ghostHp,
    ghostDefeated: false,
  }
}

export function normalizeProgress(p, mode = MODE_NORMAL) {
  const cfg = getModeConfig(mode)
  const base = emptyProgress(mode)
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
  merged.ghostHp = Math.max(0, Math.min(cfg.ghostHp, Number.isFinite(p.ghostHp) ? p.ghostHp : base.ghostHp))
  merged.ammo = Math.max(0, Math.min(cfg.ammoCap, Number.isFinite(p.ammo) ? p.ammo : base.ammo))
  merged.gunOwned = !!p.gunOwned
  merged.ghostDefeated = !!p.ghostDefeated || merged.ghostHp <= 0
  if (merged.ghostDefeated) merged.ghostHp = 0
  return merged
}

export function countClues(progress) {
  return Object.values(progress?.clues || {}).filter(Boolean).length
}
