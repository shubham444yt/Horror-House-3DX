'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { runtime } from '@/lib/game/runtime'
import { getTexture } from '@/lib/game/textures'
import PistolModel, { getPistolMaterials } from './PistolModel'

const MAX_TRAILS = 6
const UP = new THREE.Vector3(0, 1, 0)
const tmpDir = new THREE.Vector3()
const tmpMid = new THREE.Vector3()
const colIdle = new THREE.Color('#7fe6ff')
const colFlash = new THREE.Color('#9fe8ff')

// First-person held pistol, muzzle flash and spectral shot tracers.
export default function GunView() {
  const mount = useRef(null)
  const gun = useRef(null)
  const muzzle = useRef(null)
  const flashMat = useRef(null)
  const gunLight = useRef(null)
  const trailRefs = useRef([])
  const trailMats = useRef([])
  const glowTex = useMemo(() => {
    const t = getTexture('glow')
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
    return t
  }, [])
  const trailGeo = useMemo(() => new THREE.CylinderGeometry(0.008, 0.008, 1, 6, 1, true), [])

  useEffect(() => () => trailGeo.dispose(), [trailGeo])

  useFrame(() => {
    const m = mount.current
    if (!m) return
    const st = runtime.gun
    const p = runtime.player
    const cam = runtime.camera
    const owned = st.owned
    const visible = owned && !p.hideId && runtime.playing
    const { glow } = getPistolMaterials()

    m.visible = visible
    for (let i = 0; i < MAX_TRAILS; i++) {
      const mesh = trailRefs.current[i]
      if (mesh) mesh.visible = false
    }

    // Keep gunLight ALWAYS mounted and visible so Three.js never recompiles
    // scene shaders on pickup, firing, hiding or pausing — only modulate intensity.
    const light = gunLight.current
    if (!visible) {
      if (light) light.intensity = 0
      if (muzzle.current) muzzle.current.visible = false
      if (!owned) glow.emissiveIntensity = 2.4
      return
    }

    // Follow the eye exactly — the gun lives in camera space.
    m.position.set(cam.x, cam.y, cam.z)
    m.rotation.set(cam.pitch, cam.yaw, cam.roll, 'YXZ')

    const t = runtime.time
    const bob = p.bobAmp || 0
    const kick = st.kick || 0
    const swayX = Math.sin(p.bobPhase) * 0.008 * bob
    const swayY = Math.abs(Math.sin(p.bobPhase * 2)) * 0.006 * bob

    // Reload dip / tilt animation.
    let reloadDip = 0
    let reloadProgress = 0
    if (st.reloadT > 0) {
      const dur = st.reloadDur || 1.35
      reloadProgress = Math.max(0, Math.min(1, 1 - st.reloadT / dur))
      reloadDip = Math.sin(reloadProgress * Math.PI)
    }

    if (gun.current) {
      gun.current.position.set(
        0.255 + swayX,
        -0.235 - swayY + Math.sin(t * 1.25) * 0.003 - reloadDip * 0.12,
        -0.56 + kick * 0.07 + reloadDip * 0.05,
      )
      gun.current.rotation.set(
        -0.04 - kick * 0.28 - reloadDip * 0.52,
        0.08 + reloadDip * 0.22,
        0.04 + swayX * 0.6 + reloadDip * 0.65,
      )
    }

    // Diegetic chamber glow: dim when empty, charging pulse while reloading.
    if (st.reloadT > 0) {
      glow.emissiveIntensity = 0.7 + reloadProgress * 3.1 + Math.sin(t * 18) * 0.35
    } else if (st.ammo <= 0) {
      glow.emissiveIntensity = 0.45 + Math.sin(t * 4) * 0.12
    } else {
      glow.emissiveIntensity = 2.4
    }

    const flashK = st.flash > 0 ? Math.min(1, st.flash / 0.08) : 0
    if (muzzle.current) {
      muzzle.current.visible = flashK > 0.01
      muzzle.current.scale.setScalar(0.7 + flashK * 0.9)
    }
    if (flashMat.current) flashMat.current.opacity = flashK * 0.95

    if (light) {
      const cp = Math.cos(cam.pitch)
      const fx = -Math.sin(cam.yaw) * cp
      const fy = Math.sin(cam.pitch)
      const fz = -Math.cos(cam.yaw) * cp
      const rx = Math.cos(cam.yaw)
      const rz = -Math.sin(cam.yaw)
      const forward = flashK > 0.01 ? 0.68 : 0.48
      light.position.set(
        cam.x + fx * forward + rx * 0.2,
        cam.y + fy * forward - 0.17,
        cam.z + fz * forward + rz * 0.2,
      )
      if (flashK > 0.01) {
        light.color.copy(colFlash)
        light.distance = 9
        light.intensity = 0.35 + flashK * 9
      } else {
        light.color.copy(colIdle)
        light.distance = 3.0
        const glowMul = st.reloadT > 0 ? 0.45 + reloadProgress * 0.55 : st.ammo <= 0 ? 0.12 : 0.35
        light.intensity = glowMul
      }
    }

    // world-space tracers
    const tracers = st.tracers
    for (let i = 0; i < MAX_TRAILS; i++) {
      const mesh = trailRefs.current[i]
      const mat = trailMats.current[i]
      if (!mesh || !mat) continue
      const tr = tracers[i]
      if (!tr) {
        mesh.visible = false
        continue
      }
      tmpDir.set(tr.x2 - tr.x1, tr.y2 - tr.y1, tr.z2 - tr.z1)
      const len = tmpDir.length()
      if (len < 0.01) {
        mesh.visible = false
        continue
      }
      tmpDir.divideScalar(len)
      tmpMid.set((tr.x1 + tr.x2) / 2, (tr.y1 + tr.y2) / 2, (tr.z1 + tr.z2) / 2)
      mesh.position.copy(tmpMid)
      mesh.quaternion.setFromUnitVectors(UP, tmpDir)
      mesh.scale.set(1, len, 1)
      mesh.visible = true
      const k = Math.max(0, 1 - tr.t / tr.life)
      mat.opacity = k * (tr.hit ? 0.95 : 0.7)
      if (runtime.mode === 'nightmare' && tr.hit) mat.color.set('#ff3b3b')
      else mat.color.set(tr.hit ? '#d9fbff' : '#7fd8ff')
    }
  })

  return (
    <group>
      {/* Always-mounted, always-visible light for spectral glow & muzzle flash */}
      <pointLight ref={gunLight} color="#7fe6ff" intensity={0} distance={3.0} decay={2} />

      <group ref={mount} visible={false}>
        <group ref={gun} position={[0.255, -0.235, -0.56]} rotation={[-0.04, 0.08, 0.04]}>
          <group scale={0.8}>
            <PistolModel castShadow={false} />
          </group>
          <group ref={muzzle} position={[0, 0.035, -0.3]} visible={false}>
            <sprite scale={[0.34, 0.34, 1]}>
              <spriteMaterial
                ref={flashMat}
                map={glowTex}
                color="#bfefff"
                transparent
                opacity={0}
                depthWrite={false}
                depthTest={false}
                blending={THREE.AdditiveBlending}
                fog={false}
                toneMapped={false}
              />
            </sprite>
          </group>
        </group>
      </group>
      {Array.from({ length: MAX_TRAILS }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            trailRefs.current[i] = el
          }}
          geometry={trailGeo}
          visible={false}
          frustumCulled={false}
        >
          <meshBasicMaterial
            ref={(m) => {
              if (m) trailMats.current[i] = m
            }}
            color="#7fd8ff"
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            fog={false}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  )
}
