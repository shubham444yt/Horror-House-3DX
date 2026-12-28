// Dynamic Heartbeat System for Nightmare Mode ONLY.
// Calculates real BPM strictly from the Nightmare Ghost's actual world distance
// and AI danger state, synchronizing visual pulse + ECG waveform + Web Audio lub-dub.
import { runtime } from './runtime'
import { audio } from './audio'
import { isNightmare } from './modes'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export function updateHeartbeat(dt) {
  const hb = runtime.heartbeat
  if (!isNightmare(runtime.mode) || !runtime.playing) {
    hb.active = false
    hb.intensity = 0
    hb.beatPulse = Math.max(0, hb.beatPulse - dt * 5)
    return
  }

  hb.active = true
  const g = runtime.ghost
  const p = runtime.player
  const defeated = g.hp <= 0 || g.state === 'dead' || g.state === 'dying'

  // True 3D-weighted world distance (floor changes count extra)
  const dist = defeated
    ? 99
    : Math.hypot(g.x - p.x, g.z - p.z, (g.y - p.floor) * 1.8)
  hb.dist = dist

  // Determine danger tier and exact target BPM strictly from distance & state:
  //   Very far away       : 60-70 BPM
  //   Approaching         : 80-100 BPM
  //   Nearby              : 110-130 BPM
  //   Very close          : 140-160 BPM
  //   Chasing / attacking : 170-190 BPM
  let targetBpm = 64
  let danger = 'calm'

  if (defeated || g.state === 'idle' || g.state === 'cooldown') {
    targetBpm = 60 + clamp((24 - Math.min(24, dist)) / 24, 0, 1) * 10
    danger = 'calm'
  } else if (g.state === 'attacking') {
    targetBpm = 188
    danger = 'chase'
  } else if (g.state === 'chasing') {
    const closeness = clamp(1 - dist / 14, 0, 1)
    targetBpm = 170 + closeness * 20
    danger = 'chase'
  } else if (dist < 6) {
    const closeness = clamp(1 - dist / 6, 0, 1)
    targetBpm = 140 + closeness * 20
    danger = 'close'
  } else if (dist < 11) {
    const closeness = clamp(1 - (dist - 6) / 5, 0, 1)
    targetBpm = 110 + closeness * 20
    danger = 'nearby'
  } else if (dist < 18) {
    const closeness = clamp(1 - (dist - 11) / 7, 0, 1)
    targetBpm = 80 + closeness * 20
    danger = 'approaching'
  } else {
    targetBpm = 62 + clamp(1 - (dist - 18) / 14, 0, 1) * 8
    danger = 'calm'
  }

  // Slight elevation when hiding while the ghost is nearby/hunting
  if (p.hideId && !defeated && g.state !== 'idle' && g.state !== 'cooldown' && dist < 12) {
    targetBpm = Math.min(190, Math.max(targetBpm, 128))
  }

  hb.targetBpm = targetBpm
  hb.danger = danger
  // Smooth BPM transition (ramps up fast on danger, recovers gradually when safe)
  const rate = targetBpm > hb.bpm ? 4.2 : 1.4
  hb.bpm += (targetBpm - hb.bpm) * Math.min(1, dt * rate)

  const intensity = clamp((hb.bpm - 62) / 128, 0, 1)
  hb.intensity = intensity

  // Advance beat phase synchronized to actual BPM
  const beatsPerSec = hb.bpm / 60
  const prevPhase = hb.phase
  hb.phase = (hb.phase + dt * beatsPerSec) % 1

  // Trigger synchronized lub-dub audio & peak visual pulse on beat wrap
  if (hb.phase < prevPhase) {
    hb.beatPulse = 1
    if (intensity > 0.08) {
      const vol = clamp(0.16 + intensity * 0.78, 0.16, 0.94)
      audio.playNightmareHeartbeat(vol, hb.bpm)
    }
  } else {
    hb.beatPulse = Math.max(0, hb.beatPulse - dt * (3.2 + beatsPerSec * 1.4))
  }
}
