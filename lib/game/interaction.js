// Figures out what the player is looking at (doors, notes, key, batteries,
// the spectral pistol, ammo, inspectables, hiding spots) and publishes a
// single prompt.
import { runtime } from './runtime'
import { useGame } from './store'
import {
  NOTES, KEY_ITEM, BATTERIES, INSPECTS, HIDE_SPOTS, DOORS, GUN_PICKUP, AMMO_PICKUPS,
  doorPoint, hasLOS, floorY,
} from './plan'

const COS_ITEM = Math.cos(0.28)
const COS_DOOR = Math.cos(0.32)

function doorOpenMap() {
  const m = {}
  for (const id in runtime.doors) m[id] = runtime.doors[id]?.open ?? 0
  return m
}

const BONUS = { note: 0.02, key: 0.03, battery: 0.015, gun: 0.04, ammo: 0.03, inspect: 0.012, hide: 0.008, door: 0, exit: 0.015, unhide: 1 }

export function updateInteraction() {
  const p = runtime.player
  const s = useGame.getState()
  const prog = s.progress
  const cam = runtime.camera

  if (p.hideId) {
    const spot = HIDE_SPOTS.find((h) => h.id === p.hideId)
    setPrompt({ key: 'E', label: 'Leave the hiding place', kind: 'unhide', id: spot?.id || '' })
    return
  }

  const fx = -Math.sin(cam.yaw) * Math.cos(cam.pitch)
  const fy = Math.sin(cam.pitch)
  const fz = -Math.cos(cam.yaw) * Math.cos(cam.pitch)
  const ex = cam.x
  const ey = cam.y
  const ez = cam.z

  const cands = []
  const dm = doorOpenMap()
  const add = (kind, id, pt, maxDist, cosMin, opts = {}) => {
    const dx = pt.x - ex
    const dy = pt.y - ey
    const dz = pt.z - ez
    const dist = Math.hypot(dx, dy, dz)
    if (dist > maxDist || dist < 0.25) return
    const dot = (dx * fx + dy * fy + dz * fz) / dist
    if (dot < cosMin) return
    if (!opts.noLOS) {
      const itemFloor = floorY(pt.x, pt.z, (pt.y ?? 1.4) - 1.45)
      if (!hasLOS(p.x, p.z, pt.x, pt.z, dm, { ay: p.floor, by: itemFloor, eye: 1.35 })) return
    }
    cands.push({ kind, id, score: dot + (BONUS[kind] || 0) - dist * 0.01, label: opts.label })
  }

  for (const n of NOTES) {
    if (prog.clues[n.id]) continue
    add('note', n.id, n.point, 3.0, COS_ITEM, { label: `Read “${n.title}”` })
  }
  if (!prog.hasKey) add('key', 'key', KEY_ITEM.point, 2.5, COS_ITEM, { label: 'Take the golden key' })

  // World pickup: the spectral pistol in the library.
  if (!prog.gunOwned && !prog.taken.gun) {
    add('gun', 'gun', GUN_PICKUP.point, 2.8, COS_ITEM, { label: 'Pick up spectral pistol' })
  }
  for (const a of AMMO_PICKUPS) {
    if (prog.taken[a.id]) continue
    if (a.nightmareOnly && s.mode !== 'nightmare') continue
    add('ammo', a.id, a.point, 2.5, COS_ITEM, { label: 'Take spectral rounds' })
  }
  for (const b of BATTERIES) {
    if (prog.taken[b.id]) continue
    add('battery', b.id, b.point, 2.3, COS_ITEM, { label: 'Take the battery' })
  }
  for (const it of INSPECTS) {
    add('inspect', it.id, it.point, 2.9, COS_DOOR, { label: `Examine ${it.label}` })
  }
  for (const d of DOORS) {
    const pt = doorPoint(d)
    if (d.id === 'exit') {
      const open = runtime.doors.exit.open > 0.6
      const clues = ['letter', 'diary', 'ledger'].filter((k) => prog.clues[k]).length
      const unlocked = clues >= 2 && !!prog.hasKey && !!prog.ghostDefeated
      const label = unlocked ? (open ? 'Walk out of the house' : 'Open the front door') : 'Try the front door'
      add('exit', 'exit', pt, 2.6, COS_DOOR, { label, noLOS: true })
    } else if (d.id === 'hidden') {
      const st = runtime.doors[d.id]
      const open = st.open > 0.35
      add('door', d.id, pt, 2.3, COS_DOOR, { label: open ? 'Close the hidden door' : 'Open the hidden door', noLOS: true })
    } else {
      const st = runtime.doors[d.id]
      const open = st.open > 0.35
      add('door', d.id, pt, 2.4, COS_DOOR, { label: open ? `Close the ${d.name}` : `Open the ${d.name}`, noLOS: true })
    }
  }
  for (const h of HIDE_SPOTS) {
    add('hide', h.id, h.point, 2.3, COS_DOOR, { label: `Hide in the ${h.name}`, noLOS: true })
  }

  if (!cands.length) {
    setPrompt(null)
    return
  }
  cands.sort((a, b) => b.score - a.score)
  const best = cands[0]
  setPrompt({ key: 'E', label: best.label, kind: best.kind, id: best.id })
}

function setPrompt(prompt) {
  runtime.prompt = prompt
  runtime.promptTarget = prompt
  useGame.getState().setPrompt(prompt)
}
