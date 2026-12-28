'use client'

import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { runtime } from '@/lib/game/runtime'
import { useGame } from '@/lib/game/store'

export default function FlashlightView() {
  const spot = useRef(null)
  const target = useRef(null)
  const bounce = useRef(null)
  const quality = useGame((s) => s.settings.quality)
  const mode = useGame((s) => s.mode)
  const nm = mode === 'nightmare'
  const mapSize = quality === 'low' ? 512 : 1024

  useEffect(() => {
    if (spot.current && target.current) spot.current.target = target.current
  }, [])

  useFrame(() => {
    const f = runtime.flashlight
    const c = runtime.camera
    if (!spot.current) return
    const on = f.on && f.mult > 0 && !(nm && !runtime.playing)
    spot.current.intensity = on ? (nm ? 48 : 58) * f.mult : 0
    if (bounce.current) bounce.current.intensity = on ? 0.6 * f.mult : nm && !runtime.playing ? 0.28 : 0.16
    const rx = Math.cos(c.yaw)
    const rz = -Math.sin(c.yaw)
    spot.current.position.set(c.x + rx * 0.15, c.y - 0.17, c.z + rz * 0.15)
    const cp = Math.cos(c.pitch)
    const dx = -Math.sin(c.yaw) * cp
    const dy = Math.sin(c.pitch)
    const dz = -Math.cos(c.yaw) * cp
    if (target.current) target.current.position.set(c.x + dx * 8, c.y + dy * 8, c.z + dz * 8)
    if (bounce.current) bounce.current.position.set(c.x, c.y, c.z)
  })

  return (
    <>
      <spotLight
        ref={spot}
        color={nm ? '#ffdfd0' : '#ffeccb'}
        angle={nm ? 0.44 : 0.5}
        penumbra={0.62}
        distance={nm ? 22 : 27}
        decay={1.45}
        intensity={0}
        castShadow={quality !== 'low'}
        shadow-mapSize={[mapSize, mapSize]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.045}
        shadow-camera-near={0.25}
        shadow-camera-far={28}
      />
      <object3D ref={target} />
      <pointLight ref={bounce} color={nm ? '#6e1e22' : '#a9c9d8'} intensity={0.16} distance={3.4} decay={2} />
    </>
  )
}
