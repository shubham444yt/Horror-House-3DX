'use client'

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { runtime } from '@/lib/game/runtime'
import { getTexture } from '@/lib/game/textures'

// Nightmare Ghost 3D character matched directly to the reference close-up (Image 2)
// and title-screen composition (Image 3):
//   - Stark bone-white vertical oval 3D face (never blocked by the hood!)
//   - Deep, wide pitch-black hollow eye sockets with glowing cyan-white eyes & crimson rim
//   - Crisp vertical black/crimson tear streaks down from hairline and sockets
//   - Huge vertically stretched pitch-black screaming mouth (opens dynamically)
//   - Sharp angular black hood framing the face + spiky shoulder hair tufts
//   - Wide pure-black triangular ragged gown silhouette with sawtooth bottom hem
//   - Elongated pale-white skeletal 5-fingered claw hand reaching forward (viewer-left on title)
//   - Subtle red/cyan chromatic aberration fringe + dark-red death particles

const ROOT_SCALE = 1.06
const HEAD_Y = 1.72
const DEATH_PARTICLES = 44

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

function makeNoise(seed) {
  let s = seed >>> 0
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
  const table = new Float32Array(64 * 64)
  for (let i = 0; i < table.length; i++) table[i] = rnd()
  return (x, y) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const xf = x - xi
    const yf = y - yi
    const i00 = ((yi & 63) << 6) | (xi & 63)
    const i10 = ((yi & 63) << 6) | ((xi + 1) & 63)
    const i01 = (((yi + 1) & 63) << 6) | (xi & 63)
    const i11 = (((yi + 1) & 63) << 6) | ((xi + 1) & 63)
    const u = xf * xf * (3 - 2 * xf)
    const v = yf * yf * (3 - 2 * yf)
    return (
      table[i00] * (1 - u) * (1 - v) +
      table[i10] * u * (1 - v) +
      table[i01] * (1 - u) * v +
      table[i11] * u * v
    )
  }
}

// Paint the stark bone-white streaked screaming face directly onto the 3D head
// sphere UVs (front faces -Z). Matched closely to Image 2!
function makeNightmareFaceTexture() {
  const S = 512
  const canvas = document.createElement('canvas')
  canvas.width = S
  canvas.height = S
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(S, S)
  const data = img.data
  const noise = makeNoise(4421)

  // Vertical blood/ink streaks matching Image 2
  const streaks = [
    { x: -0.36, w: 0.04, top: 0.55, bot: -0.65, crimson: 0.45, str: 0.85 },
    { x: -0.24, w: 0.055, top: 0.65, bot: -0.82, crimson: 0.35, str: 0.92 },
    { x: -0.14, w: 0.028, top: 0.52, bot: -0.45, crimson: 0.65, str: 0.78 },
    { x: -0.05, w: 0.024, top: 0.68, bot: -0.18, crimson: 0.8, str: 0.72 },
    { x: 0.05, w: 0.026, top: 0.64, bot: -0.22, crimson: 0.75, str: 0.76 },
    { x: 0.14, w: 0.032, top: 0.56, bot: -0.5, crimson: 0.55, str: 0.82 },
    { x: 0.25, w: 0.055, top: 0.62, bot: -0.85, crimson: 0.35, str: 0.92 },
    { x: 0.37, w: 0.038, top: 0.5, bot: -0.68, crimson: 0.42, str: 0.85 },
  ]

  for (let py = 0; py < S; py++) {
    const theta = ((py + 0.5) / S) * Math.PI
    const st = Math.sin(theta)
    const ny = Math.cos(theta)
    for (let px = 0; px < S; px++) {
      const phi = ((px + 0.5) / S) * Math.PI * 2
      const nx = -Math.cos(phi) * st
      const nz = Math.sin(phi) * st
      const front = Math.max(0, -nz)
      const ax = Math.abs(nx)

      // Sharp inverted-V hair parting framing the bright pale oval face
      const partTop = 0.78 - ax * 0.72
      const faceMask =
        smooth(0.18, 0.34, front) *
        smooth(partTop + 0.06, partTop - 0.06, ny) *
        smooth(0.58, 0.44, ax) *
        smooth(-0.92, -0.78, ny)

      // Stark pale ghostly white-cyan bone skin
      const n1 = noise(px * 0.04, py * 0.04)
      const n2 = noise(px * 0.16 + 7, py * 0.06 + 3)
      const pale = 232 + n1 * 18 - (1 - n2) * 14
      let r = pale * 0.95
      let g = pale * 1.0
      let b = pale * 1.02

      // Faint subtle edge darkening around jawline & temples
      const cheekShade = smooth(0.28, 0.54, ax) * 0.28
      r *= 1 - cheekShade
      g *= 1 - cheekShade * 0.9
      b *= 1 - cheekShade * 0.86

      // Crisp vertical black & dried-crimson streaks running down the white face
      for (const s of streaks) {
        const dx = Math.abs(nx - s.x)
        if (dx > s.w * 2) continue
        if (ny > s.top || ny < s.bot) continue
        const band = Math.exp(-Math.pow(dx / (s.w * 0.75), 2))
        const vFade = smooth(s.top, s.top - 0.15, ny) * smooth(s.bot, s.bot + 0.18, ny)
        const streakNoise = 0.55 + noise(px * 0.25, py * 0.045) * 0.45
        const k = clamp(band * vFade * streakNoise * s.str, 0, 0.94)
        // Dark ink mixed with subtle blood-red hue
        r = r * (1 - k) + s.crimson * 85 * k
        g = g * (1 - k) + 6 * k
        b = b * (1 - k) + 8 * k
      }

      // Massive deep black eye sockets (centered around ax = 0.25, ny = 0.19)
      const eyeD = Math.hypot((ax - 0.24) / 0.175, (ny - 0.19) / 0.24)
      const socketHalo = smooth(1.22, 0.82, eyeD)
      // Subtle crimson rim halo right around the black socket (exact look of Image 2!)
      const rim = smooth(1.28, 0.98, eyeD) * smooth(0.75, 0.95, eyeD) * 0.55
      r = r * (1 - socketHalo * 0.97) + rim * 120
      g = g * (1 - socketHalo * 0.97)
      b = b * (1 - socketHalo * 0.96)

      // Giant vertically stretched pitch-black screaming mouth (lower face)
      const mouthD = Math.hypot(ax / 0.2, (ny + 0.4) / 0.36)
      const mouth = smooth(1.08, 0.74, mouthD)
      r *= 1 - mouth * 0.98
      g *= 1 - mouth * 0.98
      b *= 1 - mouth * 0.98

      // Blend cleanly to pure black hood/hair outside the oval face mask
      r *= faceMask
      g *= faceMask
      b *= faceMask

      const idx = (py * S + px) * 4
      data[idx] = clamp(r, 0, 255)
      data[idx + 1] = clamp(g, 0, 255)
      data[idx + 2] = clamp(b, 0, 255)
      data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

// Wide, pure-black triangular ragged shroud/cloak silhouette with jagged hem.
function makeCloakGeometry() {
  const pts = [
    [0.01, 1.64],
    [0.2, 1.6],
    [0.36, 1.48],
    [0.44, 1.24],
    [0.49, 0.9],
    [0.54, 0.52],
    [0.58, 0.14],
    [0.6, 0.0],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const geo = new THREE.LatheGeometry(pts, 32)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const ang = Math.atan2(z, x)
    const hemK = smooth(0.45, 0.0, y)
    const saw = hemK * (Math.abs(Math.sin(ang * 5.0)) * 0.16 + Math.abs(Math.cos(ang * 9.0)) * 0.06)
    const fold = Math.sin(ang * 6) * 0.028 * (0.3 + hemK)
    const rr = Math.hypot(x, z)
    if (rr > 0.05) {
      const s = (rr + fold) / rr
      pos.setX(i, x * s)
      pos.setZ(i, z * s * 0.62)
    }
    pos.setY(i, y + saw)
  }
  geo.computeVertexNormals()
  return geo
}

// Large, pale skeletal reaching claw hand matching Image 3 (arched curved fingers).
function SkeletalClaw({ mat, side = 1, scale = 1 }) {
  // Arched claw fingers pointing toward viewer-right (inward toward doorway)
  const fingers = [
    { y: 0.16, len: 0.25, curlZ: -0.22 * side, spread: 0.14 },
    { y: 0.08, len: 0.29, curlZ: -0.14 * side, spread: 0.05 },
    { y: 0.0, len: 0.28, curlZ: -0.06 * side, spread: -0.05 },
    { y: -0.08, len: 0.24, curlZ: 0.06 * side, spread: -0.15 },
    { y: -0.16, len: 0.17, curlZ: 0.22 * side, spread: -0.3 }, // curled lower thumb/pinky
  ]
  return (
    <group scale={scale}>
      {/* Bony palm ridge */}
      <mesh material={mat} position={[-0.08 * side, 0, 0]} scale={[0.55, 1.45, 0.28]}>
        <boxGeometry args={[0.18, 0.22, 0.12]} />
      </mesh>
      {fingers.map((f, i) => (
        <group key={i} position={[0, f.y, 0]} rotation={[0.08, 0, f.spread * side]}>
          {/* proximal bone */}
          <mesh material={mat} position={[0.09 * side, 0, -0.02]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.017, 0.014, f.len * 0.62, 6]} />
          </mesh>
          {/* sharp hooked fingertip bending sharply inward */}
          <group position={[0.17 * side, 0, -0.035]} rotation={[0.25, -0.35 * side, -0.78 * side + f.curlZ]}>
            <mesh material={mat} position={[0.08 * side, 0, 0]} rotation={[0, 0, -Math.PI / 2 * side]}>
              <coneGeometry args={[0.016, f.len * 0.62, 6]} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  )
}

export default function NightmareGhostView() {
  const root = useRef(null)
  const body = useRef(null)
  const head = useRef(null)
  const jaw = useRef(null)
  const eyeL = useRef(null)
  const eyeR = useRef(null)
  const lidL = useRef(null)
  const lidR = useRef(null)
  const armL = useRef(null)
  const armR = useRef(null)
  const titleClawRef = useRef(null)
  const hairRef = useRef(null)
  const auraRef = useRef(null)
  const auraMat = useRef(null)
  const particleRefs = useRef([])
  const particleMats = useRef([])

  const faceTex = useMemo(() => makeNightmareFaceTexture(), [])
  const cloakGeo = useMemo(() => makeCloakGeometry(), [])
  const glowTex = useMemo(() => {
    const t = getTexture('glow')
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
    return t
  }, [])

  const mats = useMemo(
    () => ({
      // Strong self-illumination so the stark pale face cuts right through darkness like Image 2!
      face: new THREE.MeshBasicMaterial({
        map: faceTex,
        color: '#f2f6f8',
        transparent: true,
        opacity: 1,
        fog: false,
      }),
      socket: new THREE.MeshBasicMaterial({
        color: '#010101',
        transparent: true,
        opacity: 1,
        fog: false,
      }),
      mouthVoid: new THREE.MeshBasicMaterial({
        color: '#010101',
        transparent: true,
        opacity: 1,
        fog: false,
      }),
      eyeGlow: new THREE.MeshBasicMaterial({
        color: '#e8feff',
        transparent: true,
        opacity: 1,
        toneMapped: false,
        fog: false,
      }),
      eyeHalo: new THREE.MeshBasicMaterial({
        color: '#ff2828',
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
      lid: new THREE.MeshBasicMaterial({
        color: '#040406',
        transparent: true,
        opacity: 1,
        fog: false,
      }),
      // Pure pitch-black ragged shroud — stark silhouette against the crimson mist behind her!
      cloak: new THREE.MeshBasicMaterial({
        color: '#030203',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1,
      }),
      claw: new THREE.MeshBasicMaterial({
        color: '#bcc7cc',
        transparent: true,
        opacity: 1,
        fog: false,
      }),
      clawRed: new THREE.MeshBasicMaterial({
        color: '#9e1c22',
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    }),
    [faceTex],
  )

  // Angular sharp hood framing the LEFT, RIGHT, and TOP of her face (strictly BEHIND the face plane z >= -0.02!).
  const shoulderSpikes = useMemo(
    () => [
      { pos: [-0.24, 1.56, 0.04], rot: [0, 0, 1.12], s: [0.05, 0.38, 0.04] },
      { pos: [-0.28, 1.5, 0.05], rot: [0, 0, 1.28], s: [0.04, 0.36, 0.04] },
      { pos: [-0.22, 1.62, 0.03], rot: [0, 0, 0.92], s: [0.045, 0.3, 0.04] },
      { pos: [0.24, 1.56, 0.04], rot: [0, 0, -1.12], s: [0.05, 0.38, 0.04] },
      { pos: [0.28, 1.5, 0.05], rot: [0, 0, -1.28], s: [0.04, 0.36, 0.04] },
      { pos: [0.22, 1.62, 0.03], rot: [0, 0, -0.92], s: [0.045, 0.3, 0.04] },
    ],
    [],
  )

  // Precomputed death particle velocities (black smoke + crimson embers).
  const particles = useMemo(() => {
    const list = []
    for (let i = 0; i < DEATH_PARTICLES; i++) {
      const a = (i / DEATH_PARTICLES) * Math.PI * 2 + (i % 5) * 0.37
      const sp = 0.65 + ((i * 37) % 100) / 55
      const vy = 0.55 + ((i * 19) % 100) / 60
      const red = i % 3 !== 0
      list.push({
        x0: Math.cos(a) * 0.18,
        y0: 0.4 + ((i * 29) % 100) / 65,
        z0: Math.sin(a) * 0.18,
        vx: Math.cos(a) * sp,
        vy,
        vz: Math.sin(a) * sp,
        size: red ? 0.065 + (i % 4) * 0.02 : 0.24 + (i % 3) * 0.08,
        red,
      })
    }
    return list
  }, [])

  useFrame((state, delta) => {
    const r = root.current
    if (!r) return
    const g = runtime.ghost
    const t = state.clock.elapsedTime
    const dt = Math.min(delta, 0.05)

    const vis = g.visible && g.opacity > 0.01
    r.visible = vis
    if (!vis) return

    r.position.set(g.x, g.y + (g.lift || 0), g.z)
    r.rotation.set(0, g.yaw, 0)

    const op = clamp(g.opacity, 0, 1)
    const maxHp = g.maxHp || 5
    const missingHp = clamp(maxHp - (g.hp ?? maxHp), 0, maxHp)
    const instab = missingHp / maxHp
    const isTitle = g.state === 'title'
    const isAttack = g.state === 'attacking'
    const isChase = g.state === 'chasing'
    const isHunt = g.state === 'hunting' || g.state === 'investigating'
    const isDying = g.state === 'dying'
    const isIdle = g.state === 'idle' || g.state === 'stalking'
    const hit = g.hitFlash || 0

    // Random creepy twitching — escalates with damage
    const twitchRate = 1 + instab * 2.4 + (isChase || isAttack ? 1.2 : 0)
    const twitch =
      (Math.sin(t * 27 * twitchRate) * Math.sin(t * 11.3) > 0.92 ? 1 : 0) *
      (0.03 + instab * 0.1 + hit * 0.16)

    if (body.current) {
      const swayX = isTitle
        ? Math.sin(t * 0.55) * 0.012
        : isIdle
          ? Math.sin(t * 0.7) * 0.018
          : Math.sin(t * (isChase ? 11 : 3.0)) * (isChase ? 0.06 : 0.03)
      const hunch = isAttack ? 0.28 : isChase ? 0.2 : isHunt ? 0.08 : 0.02
      const bob = isDying
        ? Math.sin(t * 18) * 0.06
        : isChase
          ? Math.abs(Math.sin(t * 11)) * 0.065
          : Math.sin(t * 1.4) * 0.02
      body.current.position.set(
        swayX + twitch,
        bob,
        isAttack ? -0.32 * Math.min(1, (g.attackT || 0) * 3) : 0,
      )
      body.current.rotation.set(hunch + (isDying ? -0.2 : 0), twitch * 0.5, (g.tilt || 0) + swayX * 0.5)
    }

    if (head.current) {
      const titleTilt = isTitle ? Math.sin(t * 0.45) * 0.045 - 0.03 : 0
      const baseTilt = (g.tilt || 0) * 1.6 + titleTilt + Math.sin(t * 1.8) * 0.035
      const snapYaw = (g.snapAngle || 0) + twitch * (Math.sin(t * 37) > 0 ? 1 : -1) * 1.4
      head.current.rotation.set(isAttack ? -0.18 : isChase ? -0.12 : isDying ? 0.42 : 0, snapYaw, baseTilt)
    }

    // Dynamic wide-open vertically stretched screaming mouth
    if (jaw.current) {
      const openK = isDying
        ? 1.0
        : isAttack
          ? 0.96
          : isChase
            ? 0.78 + Math.sin(t * 16) * 0.14
            : g.screaming > 0.1 || g.laugh > 0.1
              ? 0.85 + Math.sin(t * 22) * 0.14
              : isTitle
                ? 0.52 + Math.sin(t * 0.85) * 0.06
                : 0.4 + instab * 0.3
      jaw.current.scale.set(0.86, 0.8 + openK * 0.65, 0.35)
      jaw.current.position.y = -0.066 - openK * 0.018
    }

    // Eye blinking & subtle darting
    g.blinkT = (g.blinkT || 0) - dt
    let lidClose = 0
    if (g.blinkT <= 0) {
      if (g.blinkT < -0.11) g.blinkT = 2.6 + Math.random() * 4.5
      else lidClose = 1
    }
    if (lidL.current) lidL.current.scale.y = 0.04 + lidClose * 1.3
    if (lidR.current) lidR.current.scale.y = 0.04 + lidClose * 1.3

    const eyeDX = Math.sin(t * 0.7) * 0.003
    const eyeDY = Math.cos(t * 0.5) * 0.002
    if (eyeL.current) eyeL.current.position.set(-0.042 + eyeDX, 0.036 + eyeDY, -0.126)
    if (eyeR.current) eyeR.current.position.set(0.042 + eyeDX, 0.036 + eyeDY, -0.126)

    // Arms & dramatic title-screen reaching skeletal claw on viewer-LEFT (matching Image 3!)
    if (titleClawRef.current) {
      titleClawRef.current.visible = isTitle
      if (isTitle) {
        titleClawRef.current.position.set(0.42 + Math.sin(t * 0.7) * 0.02, 1.32 + Math.cos(t * 0.9) * 0.025, -0.58)
        titleClawRef.current.rotation.set(0.05, 0.18 + Math.sin(t * 0.5) * 0.04, -0.08 + Math.sin(t * 0.8) * 0.03)
      }
    }
    if (armL.current && armR.current) {
      armL.current.visible = !isTitle
      armR.current.visible = !isTitle
      if (isAttack) {
        const lk = Math.sin(clamp((g.attackT || 0) / 0.65, 0, 1) * Math.PI)
        armR.current.rotation.set(-1.3 - lk * 0.45, -0.25, -0.25)
        armL.current.rotation.set(-1.2 - lk * 0.45, 0.25, 0.25)
      } else if (isChase) {
        armR.current.rotation.set(-0.95 + Math.sin(t * 10) * 0.2, 0.15, -0.22)
        armL.current.rotation.set(-0.95 - Math.sin(t * 10) * 0.2, -0.15, 0.22)
      } else {
        const sway = Math.sin(t * (isHunt ? 3.2 : 1.1)) * (isHunt ? 0.14 : 0.04)
        armR.current.rotation.set(-0.12 + sway, 0, -0.08)
        armL.current.rotation.set(-0.1 - sway, 0, 0.08)
      }
    }

    if (hairRef.current) {
      hairRef.current.rotation.z = Math.sin(t * (isChase ? 12 : 2.1)) * (isChase ? 0.08 : 0.015)
    }

    // Opacity & crimson hit flash reactions
    const hitPulse = hit > 0 ? Math.min(1, hit * 2.5) : 0
    mats.face.opacity = op
    mats.cloak.opacity = op
    mats.claw.opacity = op
    mats.socket.opacity = op
    mats.mouthVoid.opacity = op
    mats.lid.opacity = op
    mats.eyeGlow.opacity = isDying ? Math.max(0, op * 1.2) : op
    mats.eyeHalo.opacity = op * (isTitle ? 0.62 : 0.48 + instab * 0.35 + hitPulse * 0.45)

    // Stark bone white shifts sharp crimson on bullet hit
    mats.face.color.setRGB(0.95, 0.96 - hitPulse * 0.68, 0.97 - hitPulse * 0.72)
    mats.eyeGlow.color.setRGB(0.92 + hitPulse * 0.08, 0.99 - hitPulse * 0.65, 1.0 - hitPulse * 0.7)

    if (auraMat.current) {
      auraMat.current.opacity = op * (isTitle ? 0.62 : 0.34 + instab * 0.28 + (isChase ? 0.25 : 0) + hitPulse * 0.45)
    }
    if (auraRef.current) {
      const s = isTitle ? 2.5 : 2.1 + Math.sin(t * 2.4) * 0.14 + instab * 0.35
      auraRef.current.scale.set(s, s * 1.2, 1)
    }

    // Unique Nightmare death burst: black smoke + glowing crimson-red shards
    for (let i = 0; i < DEATH_PARTICLES; i++) {
      const mesh = particleRefs.current[i]
      const mat = particleMats.current[i]
      if (!mesh || !mat) continue
      if (!isDying) {
        mesh.visible = false
        continue
      }
      const pd = particles[i]
      const dtDeath = g.defeatT || 0
      const prog = clamp(dtDeath / 2.6, 0, 1)
      mesh.visible = true
      mesh.position.set(
        pd.x0 + pd.vx * dtDeath * (0.7 + prog * 0.6),
        pd.y0 + pd.vy * dtDeath * 0.85,
        pd.z0 + pd.vz * dtDeath * (0.7 + prog * 0.6),
      )
      const scale = pd.size * (pd.red ? 1 - prog * 0.55 : 0.8 + prog * 1.8)
      mesh.scale.setScalar(Math.max(0.01, scale))
      mat.opacity = Math.max(0, (1 - prog) * (pd.red ? 0.95 : 0.68))
    }
  })

  return (
    <group ref={root} visible={false} scale={ROOT_SCALE}>
      {/* Rich dark-red aura glowing right behind her black silhouette (matches Image 2 & 3!) */}
      <sprite ref={auraRef} position={[0, 1.38, 0.35]} scale={[2.5, 3.0, 1]}>
        <spriteMaterial
          ref={auraMat}
          map={glowTex}
          color="#a31018"
          transparent
          opacity={0.55}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>

      <group ref={body}>
        {/* Wide pure-black triangular ragged shroud */}
        <mesh geometry={cloakGeo} material={mats.cloak} castShadow={false} />

        {/* Jagged black spiky shoulder hair silhouette matching Image 2 */}
        <group ref={hairRef}>
          {shoulderSpikes.map((sp, i) => (
            <mesh key={i} material={mats.cloak} position={sp.pos} rotation={sp.rot} scale={sp.s}>
              <boxGeometry args={[1, 1, 1]} />
            </mesh>
          ))}
        </group>

        {/* Massive hovering skeletal claw reaching forward on viewer-LEFT (title screen pose, Image 3!) */}
        <group ref={titleClawRef} position={[0.42, 1.32, -0.58]} visible={false}>
          <SkeletalClaw mat={mats.claw} side={-1} scale={1.15} />
          {/* Subtle red chromatic fringe behind claw */}
          <group position={[-0.018, 0.008, 0.018]}>
            <SkeletalClaw mat={mats.clawRed} side={-1} scale={1.17} />
          </group>
        </group>

        {/* Gameplay reaching elongated arms + skeletal claw hands */}
        <group ref={armL} position={[-0.3, 1.44, 0]}>
          <mesh material={mats.cloak} position={[-0.04, -0.28, -0.06]}>
            <cylinderGeometry args={[0.055, 0.036, 0.62, 8]} />
          </mesh>
          <group position={[-0.06, -0.62, -0.1]} rotation={[0.4, 0, 1.2]}>
            <SkeletalClaw mat={mats.claw} side={-1} scale={0.72} />
          </group>
        </group>
        <group ref={armR} position={[0.3, 1.44, 0]}>
          <mesh material={mats.cloak} position={[0.04, -0.28, -0.06]}>
            <cylinderGeometry args={[0.055, 0.036, 0.62, 8]} />
          </mesh>
          <group position={[0.06, -0.62, -0.1]} rotation={[0.4, 0, -1.2]}>
            <SkeletalClaw mat={mats.claw} side={1} scale={0.72} />
          </group>
        </group>

        {/* Sculpted 3D head & angular hood framing strictly behind the stark white face */}
        <group ref={head} position={[0, HEAD_Y, 0]}>
          {/* Angular dark black hood panels strictly BEHIND the face plane (z >= 0.0) so face is 100% clear! */}
          <mesh material={mats.cloak} position={[0, 0.04, 0.06]} scale={[1.28, 1.38, 0.9]}>
            <boxGeometry args={[0.28, 0.28, 0.16]} />
          </mesh>
          <mesh material={mats.cloak} position={[0, 0.22, 0.05]} rotation={[0, 0, Math.PI / 4]} scale={[1.0, 1.0, 0.85]}>
            <boxGeometry args={[0.2, 0.2, 0.16]} />
          </mesh>

          {/* Stark pale bone-white sculpted 3D oval face */}
          <mesh material={mats.face} scale={[0.92, 1.34, 0.96]}>
            <sphereGeometry args={[0.136, 36, 28]} />
          </mesh>

          {/* Deep hollow 3D black eye sockets */}
          <mesh material={mats.socket} position={[-0.042, 0.035, -0.115]} scale={[1.0, 1.25, 0.35]}>
            <sphereGeometry args={[0.029, 14, 12]} />
          </mesh>
          <mesh material={mats.socket} position={[0.042, 0.035, -0.115]} scale={[1.0, 1.25, 0.35]}>
            <sphereGeometry args={[0.029, 14, 12]} />
          </mesh>

          {/* Subtle red chromatic glow right inside each hollow socket (Image 2 signature look!) */}
          <mesh material={mats.eyeHalo} position={[-0.048, 0.036, -0.123]}>
            <sphereGeometry args={[0.015, 10, 8]} />
          </mesh>
          <mesh material={mats.eyeHalo} position={[0.036, 0.036, -0.123]}>
            <sphereGeometry args={[0.015, 10, 8]} />
          </mesh>

          {/* Bright glowing white-cyan eyes */}
          <mesh ref={eyeL} material={mats.eyeGlow} position={[-0.042, 0.036, -0.126]}>
            <sphereGeometry args={[0.0095, 12, 10]} />
          </mesh>
          <mesh ref={eyeR} material={mats.eyeGlow} position={[0.042, 0.036, -0.126]}>
            <sphereGeometry args={[0.0095, 12, 10]} />
          </mesh>

          {/* Blinking eyelids */}
          <mesh ref={lidL} material={mats.lid} position={[-0.042, 0.048, -0.13]} scale={[1, 0.04, 0.35]}>
            <boxGeometry args={[0.042, 0.028, 0.02]} />
          </mesh>
          <mesh ref={lidR} material={mats.lid} position={[0.042, 0.048, -0.13]} scale={[1, 0.04, 0.35]}>
            <boxGeometry args={[0.042, 0.028, 0.02]} />
          </mesh>

          {/* Huge vertically stretched pitch-black screaming mouth */}
          <mesh ref={jaw} material={mats.mouthVoid} position={[0, -0.068, -0.118]} scale={[0.86, 1.15, 0.35]}>
            <sphereGeometry args={[0.044, 16, 14]} />
          </mesh>
        </group>
      </group>

      {/* Death explosion: black smoke + glowing crimson-red shards */}
      {particles.map((pd, i) => (
        <mesh
          key={i}
          ref={(el) => {
            particleRefs.current[i] = el
          }}
          visible={false}
        >
          {pd.red ? <octahedronGeometry args={[1, 0]} /> : <sphereGeometry args={[1, 8, 6]} />}
          <meshBasicMaterial
            ref={(m) => {
              if (m) particleMats.current[i] = m
            }}
            color={pd.red ? '#ff2a2a' : '#080506'}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  )
}
