'use client'

import { useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { tick, attachEngineInput, installDebug } from '@/lib/game/engine'
import { runtime } from '@/lib/game/runtime'

export default function Simulation() {
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)

  useEffect(() => {
    camera.rotation.order = 'YXZ'
    attachEngineInput(gl.domElement)
    installDebug()
    return () => {
      camera.rotation.order = 'XYZ'
    }
  }, [camera, gl])

  useFrame((_, delta) => {
    tick(Math.min(delta, 0.05))
    const c = runtime.camera
    camera.position.set(c.x, c.y, c.z)
    camera.rotation.set(c.pitch, c.yaw, c.roll, 'YXZ')
    if (Math.abs(camera.fov - c.fov) > 0.01) {
      camera.fov = c.fov
      camera.updateProjectionMatrix()
    }
  })

  return null
}
