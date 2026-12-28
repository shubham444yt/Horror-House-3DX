// Mode definitions: completely separate configs for Normal and Nightmare Mode.
// Normal Mode preserves the original game's exact tuning, visuals, ghost and saves.

export const MODE_NORMAL = 'normal'
export const MODE_NIGHTMARE = 'nightmare'

export const NORMAL_MODE_CONFIG = {
  id: MODE_NORMAL,
  label: 'Normal Mode',
  ghostHp: 3,
  startAmmo: 6,
  ammoCap: 12,
  reloadTarget: 6,
  reloadTime: 1.35,
  saveKey: 'hollow-house-save-v1',
  hasHeartbeat: false,
  fogBase: 0.026,
  fogColor: [0.043, 0.082, 0.098],
  titleFogColor: [0.043, 0.082, 0.098],
  titleFogDensity: 0.028,
  bgColor: '#04090c',
  hemiSky: '#2f4b59',
  hemiGround: '#050707',
  hemiIntensity: 0.22,
  flashlightColor: '#ffeccb',
  flashlightIntensity: 58,
  flashlightDistance: 27,
  lightColorOverride: null,
  lightIntensityMul: 1,
  windowIntensityMul: 1,
  dustColor: '#d5edf5',
  fogSpriteColor: '#6a8e9b',
  shaftColor: '#a6e0f6',
  poolColor: '#8ccde6',
  ai: {
    investigateSpeed: 2.15,
    chaseSpeed: 3.9,
    sightRange: 7.4,
    flashlightSightBonus: 2.4,
  },
}

export const NIGHTMARE_MODE_CONFIG = {
  id: MODE_NIGHTMARE,
  label: 'Nightmare Mode',
  ghostHp: 5,
  startAmmo: 6,
  ammoCap: 15,
  reloadTarget: 6,
  reloadTime: 1.2,
  saveKey: 'hollow-house-nightmare-save-v1',
  hasHeartbeat: true,
  fogBase: 0.046,
  fogColor: [0.11, 0.014, 0.018],
  titleFogColor: [0.14, 0.014, 0.016],
  titleFogDensity: 0.048,
  bgColor: '#070102',
  hemiSky: '#3b0e12',
  hemiGround: '#060101',
  hemiIntensity: 0.16,
  flashlightColor: '#ffdfd0',
  flashlightIntensity: 48,
  flashlightDistance: 22,
  lightColorOverride: '#ff2b24',
  lightIntensityMul: 0.72,
  windowIntensityMul: 0.48,
  dustColor: '#ff7066',
  fogSpriteColor: '#7a191c',
  shaftColor: '#c92a2a',
  poolColor: '#a61e22',
  ai: {
    stalkSpeed: 1.35,
    huntSpeed: 2.75,
    investigateSpeed: 3.15,
    chaseSpeed: 4.85,
    attackRange: 1.55,
    attackDuration: 0.65,
    catchRange: 1.15,
    sightRange: 11.0,
    flashlightSightBonus: 4.5,
    retreatMin: 4.5,
    retreatMax: 8.5,
    hpAggressionBonus: 0.24, // per HP lost (5 -> 1)
  },
}

export function getModeConfig(mode) {
  return mode === MODE_NIGHTMARE ? NIGHTMARE_MODE_CONFIG : NORMAL_MODE_CONFIG
}

export function isNightmare(mode) {
  return mode === MODE_NIGHTMARE
}
