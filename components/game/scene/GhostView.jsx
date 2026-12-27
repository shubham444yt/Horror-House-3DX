'use client'

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { runtime } from '@/lib/game/runtime'
import { getTexture } from '@/lib/game/textures'

const MIST = [
  [-0.42, 1.9, -0.2, 1.7], [0.5, 1.4, -0.1, 2.0], [-0.1, 2.25, 0.2, 1.5], [0.32, 2.5, -0.2, 1.7],
  [-0.55, 1.1, 0.1, 2.1], [0.1, 1.0, -0.2, 1.9], [-0.22, 2.7, 0.1, 1.6], [0.48, 1.85, 0.2, 1.8],
]

const HEAD_Y = 1.76
const ROOT_SCALE = 1.16

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const mix = (val, target, k) => val + (target - val) * clamp(k, 0, 1)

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
    const a = table[i00]
    const b = table[i10]
    const c = table[i01]
    const d = table[i11]
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
  }
}

function keysAt(keys, v) {
  if (v <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    if (v <= keys[i][0]) {
      const [v0, x0] = keys[i - 1]
      const [v1, x1] = keys[i]
      return x0 + ((v - v0) / (v1 - v0)) * (x1 - x0)
    }
  }
  return keys[keys.length - 1][1]
}

// Paint the drowned, bloodied face directly onto the head sphere's UVs. Every
// mark is placed from the unit-sphere normal, so sockets, brows, the wound and
// the blood stay aligned with the 3D head from every angle.
function makeFaceTexture() {
  const S = 512
  const canvas = document.createElement('canvas')
  canvas.width = S
  canvas.height = S
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(S, S)
  const data = img.data
  const noise = makeNoise(1337)

  for (let py = 0; py < S; py++) {
    // three's SphereGeometry: theta = v * PI, phi = u * 2PI, face centre on -Z
    const theta = ((py + 0.5) / S) * Math.PI
    const st = Math.sin(theta)
    const ny = Math.cos(theta)
    for (let px = 0; px < S; px++) {
      const phi = ((px + 0.5) / S) * Math.PI * 2
      const nx = -Math.cos(phi) * st
      const nz = Math.sin(phi) * st
      const front = Math.max(0, -nz)
      const fw = smooth(0.02, 0.4, front)
      const ax = Math.abs(nx)

      // wet, blue-white drowned skin
      const mott = 0.86 + noise(px * 0.03, py * 0.03) * 0.11 + noise(px * 0.12 + 9, py * 0.12 + 4) * 0.09
      let r = 128 * mott
      let g = 154 * mott
      let b = 168 * mott

      // blood: smeared around the screaming mouth, running off the chin and the eyes
      let blood = 0
      if (fw > 0.001) {
        // hair shadows on the temples, jaw in shadow
        const side = smooth(0.58, 0.95, ax)
        r = mix(r, 18, side * 0.86 * fw)
        g = mix(g, 28, side * 0.86 * fw)
        b = mix(b, 36, side * 0.86 * fw)
        const jaw = smooth(-0.52, -0.98, ny)
        r = mix(r, 38, jaw * 0.64 * fw)
        g = mix(g, 52, jaw * 0.64 * fw)
        b = mix(b, 62, jaw * 0.64 * fw)

        // sunken cheeks and the shadow down the sides of the nose
        const cheek = Math.exp(-(Math.pow((ax - 0.5) / 0.24, 2) + Math.pow((ny + 0.26) / 0.34, 2)) * 1.5) * fw
        r = mix(r, 56, cheek * 0.68)
        g = mix(g, 74, cheek * 0.68)
        b = mix(b, 88, cheek * 0.68)

        const noseSide = Math.exp(-(Math.pow((ax - 0.15) / 0.085, 2) + Math.pow((ny + 0.02) / 0.18, 2))) * fw
        r = mix(r, 104, noseSide * 0.5)
        g = mix(g, 120, noseSide * 0.5)
        b = mix(b, 130, noseSide * 0.5)

        // damp highlights: forehead, nose bridge, cheekbones
        const shine =
          Math.exp(-(Math.pow(nx / 0.24, 2) + Math.pow((ny - 0.56) / 0.14, 2))) * 0.8 +
          Math.exp(-(Math.pow(nx / 0.05, 2) + Math.pow((ny - 0.08) / 0.16, 2))) * 0.9 +
          Math.exp(-(Math.pow((ax - 0.44) / 0.13, 2) + Math.pow((ny - 0.03) / 0.07, 2))) * 0.7
        r += shine * 16 * fw
        g += shine * 18 * fw
        b += shine * 17 * fw

        // eye sockets: bruised plum ring, pitch-black hollow behind the eyes
        for (const sx of [-1, 1]) {
          const ex = (nx - sx * 0.37) / 0.285
          const ey = (ny - 0.18) / 0.34
          const socket = Math.exp(-(ex * ex + ey * ey) * 1.6) * fw
          r = mix(r, 44, socket * 0.94)
          g = mix(g, 16, socket * 0.94)
          b = mix(b, 24, socket * 0.94)
          const core = Math.exp(-(Math.pow((nx - sx * 0.37) / 0.165, 2) + Math.pow((ny - 0.175) / 0.2, 2)) * 1.9) * fw
          r = mix(r, 7, core * 0.97)
          g = mix(g, 4, core * 0.97)
          b = mix(b, 6, core * 0.97)
        }

        // brows: dark, pinched down toward the bridge of the nose
        const browY = 0.415 + (ax - 0.36) * 0.4 + Math.sin(ax * 24) * 0.012
        const brow = (1 - smooth(0.018, 0.055, Math.abs(ny - browY))) * smooth(0.04, 0.14, ax) * (1 - smooth(0.46, 0.6, ax)) * fw
        r = mix(r, 40, brow * 0.85)
        g = mix(g, 30, brow * 0.85)
        b = mix(b, 36, brow * 0.85)

        const w1 = noise(px * 0.032 + 2, py * 0.032 + 5) - 0.5
        const w2 = noise(px * 0.09 + 11, py * 0.09 + 7) - 0.5

        // smear around the mouth, painted lips and philtrum
        const dxm = nx / (0.4 + w1 * 0.15)
        const dym = (ny + 0.34) / (0.29 + w2 * 0.09)
        blood = Math.max(blood, Math.exp(-(dxm * dxm + dym * dym) * 1.15) * 1.15)
        blood = Math.max(blood, Math.exp(-(Math.pow(nx / 0.23, 2) + Math.pow((ny + 0.34) / 0.15, 2)) * 1.4) * 1.35)
        const phil = Math.exp(-Math.pow(nx / 0.085, 2)) * smooth(-0.08, -0.18, ny) * (1 - smooth(-0.27, -0.38, ny))
        blood = Math.max(blood, phil * 0.95)

        // blood spilling off the mouth onto the chin and jaw (visible around
        // the 3D mouth), broken along the jaw line
        const chin = Math.exp(-(Math.pow(nx / (0.44 + w1 * 0.14), 2) + Math.pow((ny + 0.62) / (0.2 + w2 * 0.07), 2)) * 1.1)
        blood = Math.max(blood, chin * 1.3)

        // runs dripping off the mouth, chin and jaw
        const runs = [
          [-0.27, 0.042, 0.62], [-0.13, 0.036, 0.95], [0.03, 0.062, 1.02],
          [0.15, 0.04, 0.9], [0.27, 0.03, 0.68],
        ]
        for (const [x0, w, str] of runs) {
          const drift = Math.sin(ny * 12 + x0 * 50) * 0.016 + (noise(x0 * 77 + 13, py * 0.06) - 0.5) * 0.03
          const t = Math.exp(-Math.pow((nx - x0 - drift) / w, 2) * 1.35)
          blood = Math.max(blood, t * smooth(-0.42, -0.64, ny) * str)
        }

        // splatter across the cheeks and jaw
        const sp = noise(px * 0.05 + 31, py * 0.05 + 17)
        const sp2 = noise(px * 0.14 + 3, py * 0.14 + 9)
        const zone = Math.exp(-(Math.pow(nx / 0.62, 2) + Math.pow((ny + 0.44) / 0.42, 2)) * 1.1)
        blood = Math.max(blood, smooth(0.55, 0.74, sp) * (0.55 + sp2 * 0.45) * zone * 1.4)

        // dark tears streaming from the inner corners of the eyes
        for (const sx of [-1, 1]) {
          const tx = sx * 0.3 + Math.sin(ny * 15) * 0.014
          const tear = Math.exp(-Math.pow((nx - tx) / 0.028, 2) * 1.4) * smooth(0.16, 0.02, ny) * (1 - smooth(-0.34, -0.14, ny))
          blood = Math.max(blood, tear * 0.95)
        }

        blood = smooth(0.2, 0.58, blood - (noise(px * 0.17 + 5, py * 0.17 + 3) - 0.5) * 0.34) * fw

        // ragged wound high on the forehead, with a thin trickle below it
        const wn = noise(px * 0.075 + 41, py * 0.075 + 23)
        const wd = Math.hypot(nx / 0.078, (ny - 0.73) / 0.082) + (wn - 0.5) * 0.6
        const hole = (1 - smooth(0.42, 0.68, wd)) * fw
        const rim = (1 - smooth(0.6, 1.05, wd)) * smooth(0.32, 0.58, wd) * fw
        r = mix(r, 10, hole * 0.97)
        g = mix(g, 4, hole * 0.97)
        b = mix(b, 6, hole * 0.97)
        r = mix(r, 86, rim * 0.9)
        g = mix(g, 12, rim * 0.9)
        b = mix(b, 14, rim * 0.9)
        const trickle =
          Math.exp(-Math.pow((nx - 0.012 * Math.sin(ny * 17)) / 0.022, 2) * 1.3) *
          smooth(0.72, 0.64, ny) * (1 - smooth(0.48, 0.56, ny)) * fw * 0.9
        r = mix(r, 68, trickle)
        g = mix(g, 10, trickle)
        b = mix(b, 12, trickle)
      }

      if (blood > 0.001) {
        const wet = smooth(0.55, 0.95, noise(px * 0.11 + 3, py * 0.035 + 13))
        r = mix(r, 28 + wet * 20, blood)
        g = mix(g, 4 + wet * 4, blood)
        b = mix(b, 5 + wet * 5, blood)
        const crust = smooth(0.25, 0.5, blood) * (1 - smooth(0.6, 0.9, blood))
        r = mix(r, 14, crust * 0.55)
        g = mix(g, 2, crust * 0.55)
        b = mix(b, 3, crust * 0.55)
      }

      const backShade = 0.6 + 0.4 * fw
      const o = (py * S + px) * 4
      data[o] = clamp(r * backShade, 0, 255)
      data[o + 1] = clamp(g * backShade, 0, 255)
      data[o + 2] = clamp(b * backShade, 0, 255)
      data[o + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

// The drowned body: bare blue-white chest and shoulders above a torn ivory
// slip, with a curtain of blood running from the throat down the front of
// the dress. u=0.5 is the front of the lathe, canvas top is the neckline.
function makeBodyTexture() {
  const S = 512
  const canvas = document.createElement('canvas')
  canvas.width = S
  canvas.height = S
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(S, S)
  const data = img.data
  const noise = makeNoise(4242)
  const smear = [
    [0, 0.06], [0.15, 0.1], [0.3, 0.085], [0.45, 0.07], [0.6, 0.1],
    [0.72, 0.14], [0.84, 0.11], [0.93, 0.062], [1, 0.03],
  ]
  const drips = [
    [-0.155, 0.017, 0.56, 0.92, 0.95], [-0.105, 0.013, 0.72, 0.75, 0.9],
    [0.125, 0.015, 0.63, 0.88, 0.96], [0.175, 0.013, 0.48, 0.8, 0.9],
    [-0.06, 0.01, 0.26, 0.66, 1.0], [0.072, 0.011, 0.16, 0.72, 1.0],
    [0.048, 0.008, 0.36, 0.55, 0.9], [-0.032, 0.009, 0.08, 0.5, 1.0],
    [0.205, 0.012, 0.7, 0.6, 0.9], [-0.2, 0.011, 0.64, 0.55, 0.88],
  ]

  for (let py = 0; py < S; py++) {
    const v = 1 - (py + 0.5) / S
    for (let px = 0; px < S; px++) {
      const u = (px + 0.5) / S
      const du = u - 0.5
      const adu = Math.abs(du)
      const front = Math.cos(du * Math.PI * 2)
      const fw = smooth(-0.25, 0.5, front)

      // torn slip neckline: a ragged V that opens over the collarbones
      const jag = (noise(px * 0.055 + 3, 41) - 0.5) * 0.045 + (noise(px * 0.2 + 7, 9) - 0.5) * 0.018
      let edge
      if (adu < 0.2) edge = 0.665 + (adu / 0.2) * 0.2 + jag
      else edge = 0.865 + (front < 0 ? 0.035 : 0) + jag * 0.5
      const dress = 1 - smooth(edge - 0.004, edge + 0.004, v)

      // pale drowned skin
      const mott = 0.86 + noise(px * 0.035 + 3, py * 0.035 + 8) * 0.12 + noise(px * 0.14 + 1, py * 0.14 + 5) * 0.08
      let r = 128 * mott
      let g = 152 * mott
      let b = 166 * mott
      const collar = Math.exp(-(Math.pow((v - 0.92) / 0.028, 2) + Math.pow((adu - 0.075) / 0.07, 2)))
      r = mix(r, 108, collar * 0.4)
      g = mix(g, 124, collar * 0.4)
      b = mix(b, 136, collar * 0.4)
      const sternum = Math.exp(-(Math.pow(du / 0.022, 2) + Math.pow((v - 0.84) / 0.08, 2)))
      r = mix(r, 118, sternum * 0.42)
      g = mix(g, 134, sternum * 0.42)
      b = mix(b, 146, sternum * 0.42)

      // wet ivory slip with folds and a soiled hem
      if (dress > 0.001) {
        const fold = 0.8 + 0.2 * noise(px * 0.045 + 9, py * 0.012 + 2) + 0.07 * Math.sin(u * 70 + Math.sin(v * 18) * 2)
        const grime = 0.68 + 0.32 * smooth(0.02, 0.42, v)
        let fr = 158 * fold * grime
        let fg = 162 * fold * grime
        let fb = 158 * fold * grime
        const hem = 1 - smooth(0, 0.24, v)
        fr = mix(fr, 54, hem * 0.75)
        fg = mix(fg, 56, hem * 0.75)
        fb = mix(fb, 50, hem * 0.75)
        r = mix(r, fr, dress)
        g = mix(g, fg, dress)
        b = mix(b, fb, dress)
        const tear = Math.exp(-Math.pow((v - edge) / 0.012, 2)) * 0.6
        r = mix(r, 46, tear * dress)
        g = mix(g, 50, tear * dress)
        b = mix(b, 58, tear * dress)
      }

      // blood: a curtain of overlapping streams from the throat, broken by
      // pale gaps, plus drips and splashes across the chest
      const n1 = noise(px * 0.05 + 7, py * 0.018 + 3)
      const n3 = noise(px * 0.12 + 5, py * 0.12 + 29)
      const w = keysAt(smear, v)
      const wobble = (n1 - 0.5) * 0.06 + (n3 - 0.5) * 0.03
      const curtain = 1 - smooth(0.2, 1.0, Math.abs(du + wobble) / w)
      const streaks = 0.4 + 0.6 * noise(px * 0.05 + 21, py * 0.012 + 5)
      let blood = curtain * streaks * 1.32

      for (const [x0, dw, vEnd, str, vTop] of drips) {
        const drift = Math.sin(py * 0.06 + x0 * 140) * 0.005 + (noise(px * 0.03 + 21, 13) - 0.5) * 0.014
        const t = Math.exp(-Math.pow((du - x0 - drift) / dw, 2) * 1.3)
        blood = Math.max(blood, t * smooth(vEnd - 0.012, vEnd + 0.012, v) * (1 - smooth(vTop - 0.012, vTop + 0.012, v)) * str)
      }
      const sp = noise(px * 0.045 + 31, py * 0.045 + 17)
      const zone = Math.exp(-(Math.pow(du / 0.2, 2) + Math.pow((v - 0.72) / 0.3, 2)))
      blood = Math.max(blood, smooth(0.62, 0.8, sp) * zone * 1.25)
      blood = smooth(0.18, 0.56, blood * (0.35 + 0.65 * fw) - (noise(px * 0.16 + 7, py * 0.16 + 3) - 0.5) * 0.28)

      if (blood > 0.001) {
        const wet = smooth(0.5, 0.95, noise(px * 0.1 + 13, py * 0.03 + 9))
        r = mix(r, 22 + wet * 14, blood)
        g = mix(g, 3 + wet * 3, blood)
        b = mix(b, 4 + wet * 3, blood)
        const crust = smooth(0.22, 0.48, blood) * (1 - smooth(0.6, 0.9, blood))
        r = mix(r, 13, crust * 0.55)
        g = mix(g, 2, crust * 0.55)
        b = mix(b, 3, crust * 0.55)
      }

      const o = (py * S + px) * 4
      data[o] = clamp(r, 0, 255)
      data[o + 1] = clamp(g, 0, 255)
      data[o + 2] = clamp(b, 0, 255)
      data[o + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

// Blood running down the front of the throat on the neck cylinder.
function makeNeckTexture() {
  const S = 128
  const canvas = document.createElement('canvas')
  canvas.width = S
  canvas.height = S
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(S, S)
  const data = img.data
  const noise = makeNoise(9091)
  for (let py = 0; py < S; py++) {
    const v = 1 - (py + 0.5) / S
    for (let px = 0; px < S; px++) {
      const du = (px + 0.5) / S - 0.5
      const mott = 0.88 + noise(px * 0.09, py * 0.09) * 0.16
      let r = 126 * mott
      let g = 150 * mott
      let b = 164 * mott
      const w = 0.036 + (1 - v) * 0.05
      const wob = (noise(px * 0.09 + 3, py * 0.06 + 7) - 0.5) * 0.04
      let blood = 1 - smooth(0.25, 1.0, Math.abs(du + wob) / w)
      blood = Math.max(blood, (1 - smooth(0.2, 1, Math.abs(du - 0.11 + wob) / 0.02)) * smooth(0.7, 0.5, v) * 0.7)
      blood = Math.max(blood, (1 - smooth(0.2, 1, Math.abs(du + 0.1 + wob) / 0.022)) * smooth(0.8, 0.6, v) * 0.75)
      blood = smooth(0.2, 0.55, blood - (noise(px * 0.22 + 5, py * 0.22 + 3) - 0.5) * 0.25)
      if (blood > 0.001) {
        const wet = smooth(0.5, 0.95, noise(px * 0.16 + 13, py * 0.05 + 9))
        r = mix(r, 28 + wet * 18, blood)
        g = mix(g, 4 + wet * 3, blood)
        b = mix(b, 5 + wet * 4, blood)
      }
      const o = (py * S + px) * 4
      data[o] = clamp(r, 0, 255)
      data[o + 1] = clamp(g, 0, 255)
      data[o + 2] = clamp(b, 0, 255)
      data[o + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  return tex
}

// Rotten ivory teeth on dark gums for the screaming mouth.
function makeTeethTexture() {
  const W = 128
  const H = 32
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#150607'
  ctx.fillRect(0, 0, W, H)
  const count = 6
  const tw = W / count
  for (let i = 0; i < count; i++) {
    const x = i * tw + 1.5
    const w = tw - 3
    const grad = ctx.createLinearGradient(0, 2, 0, H - 2)
    grad.addColorStop(0, '#8d7748')
    grad.addColorStop(0.3, '#d8cda2')
    grad.addColorStop(0.72, '#e3d9b6')
    grad.addColorStop(1, '#5d4c30')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(x, 3)
    ctx.lineTo(x + w, 3)
    ctx.lineTo(x + w, H - 9)
    ctx.quadraticCurveTo(x + w, H - 3, x + w / 2 + (i % 2 ? 1 : -1), H - 3)
    ctx.quadraticCurveTo(x, H - 3, x, H - 9)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = 'rgba(70,10,12,0.5)'
    ctx.fillRect(x + 1, H - 8, w - 2, 2)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.ClampToEdgeWrapping
  return tex
}

// Front/back radius of the lathe body at height y.
function radiusAt(profile, y) {
  if (y <= profile[0].y) return profile[0].x
  for (let i = 1; i < profile.length; i++) {
    if (y <= profile[i].y) {
      const t = (y - profile[i - 1].y) / (profile[i].y - profile[i - 1].y)
      return profile[i - 1].x + (profile[i].x - profile[i - 1].x) * t
    }
  }
  return profile[profile.length - 1].x
}

// A lock of hair that lies on the body: a curved ribbon that follows the
// torso's elliptical contour from the neck down the chest or back.
function makeDrapeGeometry(profile, d) {
  const { x0, x1, yTop, yBot, w, off = 0.012, flare = 0.022, sway = 0, back = false, seg = 16, originY = 1.67 } = d
  const pos = new Float32Array((seg + 1) * 2 * 3)
  const uv = new Float32Array((seg + 1) * 2 * 2)
  const idx = []
  for (let i = 0; i <= seg; i++) {
    const t = i / seg
    const y = yTop + (yBot - yTop) * t
    const r = radiusAt(profile, y)
    const cx = x0 + (x1 - x0) * t + Math.sin(t * Math.PI * 1.4 + x0 * 23) * sway
    const ww = w * (0.72 + 0.28 * Math.sin(t * 4.6 + x0 * 31 + 1.2))
    for (let s = 0; s < 2; s++) {
      const sx = cx + (s ? ww / 2 : -ww / 2)
      const rr = Math.min(Math.abs(sx), r * 0.97)
      const zSurf = 0.82 * Math.sqrt(Math.max(0, r * r - rr * rr))
      const push = off + t * flare
      const z = back ? zSurf + push : -(zSurf + push)
      const k = (i * 2 + s) * 3
      pos[k] = sx
      pos[k + 1] = y - originY
      pos[k + 2] = z
      const u = (i * 2 + s) * 2
      uv[u] = s
      uv[u + 1] = 1 - t
    }
    if (i < seg) {
      const a = i * 2
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

// Clumps of wet strands on black: used as an alpha map so every hair lock and
// ribbon breaks into separate clinging strands with ragged, tapered tips.
function makeHairStrandTexture(seed) {
  const W = 64
  const H = 256
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, W, H)
  let s = seed >>> 0
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
  const strand = (cx, w, bottom, phase, amp) => {
    const steps = 36
    const left = []
    const right = []
    for (let k = 0; k <= steps; k++) {
      const t = k / steps
      const y = t * bottom
      const x = cx + Math.sin(phase + t * 7.5) * amp
      const taper = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1
      const hw = (w * (0.7 + 0.3 * Math.sin(t * 11 + phase)) * taper) / 2
      left.push([x - hw, y])
      right.push([x + hw, y])
    }
    ctx.beginPath()
    for (let k = 0; k < left.length; k++) k ? ctx.lineTo(left[k][0], left[k][1]) : ctx.moveTo(left[k][0], left[k][1])
    for (let k = right.length - 1; k >= 0; k--) ctx.lineTo(right[k][0], right[k][1])
    ctx.closePath()
    const g = 170 + Math.floor(rnd() * 85)
    ctx.fillStyle = `rgb(${g},${g},${g})`
    ctx.fill()
  }
  for (let i = 0; i < 18; i++) strand(rnd() * W, 5 + rnd() * 9, H * (0.55 + rnd() * 0.45), rnd() * 6.28, 1 + rnd() * 2.5)
  for (let i = 0; i < 8; i++) strand(rnd() * W, 1.5 + rnd() * 2.5, H * (0.66 + rnd() * 0.34), rnd() * 6.28, 1 + rnd() * 3)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.NoColorSpace
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
  return tex
}

const mkLock = (a, len, w, r = 0.13, wave = 0) => ({ a, len, w, r, wave })

export default function GhostView() {
  const root = useRef(null)
  const body = useRef(null)
  const armL = useRef(null)
  const armR = useRef(null)
  const head = useRef(null)
  const hairL = useRef(null)
  const hairR = useRef(null)
  const eyeL = useRef(null)
  const eyeR = useRef(null)
  const lidL = useRef(null)
  const lidR = useRef(null)
  const mouthCavity = useRef(null)
  const lips = useRef(null)
  const teethTop = useRef(null)
  const teethBottom = useRef(null)
  const drape = useRef(null)
  const anim = useRef({
    lean: 0,
    arms: 0,
    part: 0,
    mouth: 0,
    reveal: 0,
    lift: 0,
    eyeYaw: 0,
    eyePitch: 0,
    swing: 0,
    swingVel: 0,
    prevYaw: Math.PI,
    blinkClock: 2.4,
    blinkQueue: 0,
    blinkPh: 0,
  })

  const parts = useMemo(() => {
    const feature = (color, roughness) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness: 0,
        transparent: true,
        opacity: 1,
        depthWrite: false,
      })
    const mkStrandHair = (seed) =>
      new THREE.MeshStandardMaterial({
        color: '#05070a',
        roughness: 0.36,
        metalness: 0.22,
        transparent: true,
        opacity: 1,
        side: THREE.DoubleSide,
        alphaMap: makeHairStrandTexture(seed),
        alphaTest: 0.36,
        emissive: '#061117',
        emissiveIntensity: 0.24,
      })
    const mats = {
      body: new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: makeBodyTexture(),
        roughness: 0.76,
        metalness: 0.02,
        transparent: true,
        opacity: 1,
      }),
      neck: new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: makeNeckTexture(),
        roughness: 0.7,
        metalness: 0.02,
        transparent: true,
        opacity: 1,
      }),
      skin: new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: makeFaceTexture(),
        roughness: 0.7,
        metalness: 0.02,
        transparent: true,
        opacity: 1,
      }),
      hairSolid: new THREE.MeshStandardMaterial({
        color: '#030506',
        roughness: 0.36,
        metalness: 0.24,
        transparent: true,
        opacity: 1,
        emissive: '#061117',
        emissiveIntensity: 0.3,
      }),
      hair: mkStrandHair(11),
      hairB: mkStrandHair(77),
      lid: feature('#94a6ad', 0.62),
      nose: feature('#99abb3', 0.62),
      flesh: new THREE.MeshStandardMaterial({
        color: '#82959d',
        roughness: 0.7,
        metalness: 0.01,
        transparent: true,
        opacity: 1,
      }),
      lips: feature('#360a0c', 0.58),
      sclera: feature('#b9bfb4', 0.3),
      iris: feature('#0b1011', 0.16),
      pupil: new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 1, depthWrite: false }),
      socket: new THREE.MeshBasicMaterial({ color: '#080405', transparent: true, opacity: 1, depthWrite: false }),
      mouth: new THREE.MeshBasicMaterial({ color: '#0a0304', transparent: true, opacity: 1, depthWrite: false }),
      teeth: new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: makeTeethTexture(),
        roughness: 0.45,
        metalness: 0,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1,
        depthWrite: false,
      }),
    }
    const tint = {
      lid: new THREE.Color('#94a6ad'),
      nose: new THREE.Color('#99abb3'),
      flesh: new THREE.Color('#82959d'),
    }
    const profile = [
      [0.52, 0], [0.47, 0.1], [0.4, 0.32], [0.32, 0.62], [0.26, 0.86],
      [0.232, 1.02], [0.206, 1.12], [0.234, 1.3], [0.258, 1.38],
      [0.272, 1.45], [0.282, 1.5], [0.262, 1.555], [0.2, 1.6], [0.09, 1.645],
    ].map(([r, y]) => new THREE.Vector2(r, y))
    const bodyGeo = new THREE.LatheGeometry(profile, 30)

    // Wet hair framing the face: short curtains that fall to the shoulders.
    const front = [
      mkLock(-0.64, 0.34, 0.04, 0.128, 0.07),
      mkLock(0.64, 0.36, 0.04, 0.128, -0.07),
      mkLock(-0.8, 0.38, 0.062, 0.131, -0.05),
      mkLock(0.8, 0.36, 0.062, 0.131, 0.05),
      mkLock(-0.97, 0.4, 0.078, 0.133, 0.05),
      mkLock(0.97, 0.38, 0.078, 0.133, -0.06),
      mkLock(-1.14, 0.4, 0.085, 0.132, -0.05),
      mkLock(1.14, 0.42, 0.085, 0.132, 0.06),
      mkLock(-1.32, 0.38, 0.09, 0.129, 0.05),
      mkLock(1.32, 0.4, 0.09, 0.129, -0.05),
      mkLock(-1.5, 0.36, 0.092, 0.126, -0.04),
      mkLock(1.5, 0.38, 0.092, 0.126, 0.04),
    ]
    const back = []
    for (let i = 0; i < 11; i++) {
      const a = 1.62 + (i * (Math.PI * 2 - 3.24)) / 10
      back.push(mkLock(a, 0.36 + (i % 3) * 0.035, 0.105, 0.134, Math.sin(i * 2.3) * 0.05))
    }
    // Long wet hair flowing from the neck down the chest, shoulders and back,
    // built as ribbons that hug the body's contour so it drapes instead of clipping.
    const drapeFront = [
      { x0: -0.045, x1: -0.085, yTop: 1.69, yBot: 0.82, w: 0.082, sway: 0.012 },
      { x0: -0.085, x1: -0.16, yTop: 1.69, yBot: 0.9, w: 0.09, sway: -0.012 },
      { x0: -0.125, x1: -0.21, yTop: 1.68, yBot: 0.96, w: 0.08, sway: 0.01 },
      { x0: -0.03, x1: -0.045, yTop: 1.69, yBot: 0.98, w: 0.046, sway: 0.006 },
      { x0: 0.042, x1: 0.078, yTop: 1.69, yBot: 0.8, w: 0.08, sway: -0.01 },
      { x0: 0.082, x1: 0.15, yTop: 1.69, yBot: 0.92, w: 0.09, sway: 0.012 },
      { x0: 0.12, x1: 0.2, yTop: 1.68, yBot: 0.99, w: 0.08, sway: -0.01 },
      { x0: 0.028, x1: 0.04, yTop: 1.69, yBot: 1.02, w: 0.042, sway: 0.005 },
      { x0: -0.012, x1: -0.02, yTop: 1.69, yBot: 1.1, w: 0.036, sway: -0.006 },
      { x0: 0.01, x1: 0.018, yTop: 1.69, yBot: 1.14, w: 0.034, sway: 0.006 },
    ].map((d) => makeDrapeGeometry(profile, d))
    const drapeBack = [
      { x0: 0, x1: 0.01, yTop: 1.68, yBot: 0.86, w: 0.17, sway: 0.01, back: true },
      { x0: -0.06, x1: -0.13, yTop: 1.68, yBot: 0.92, w: 0.13, sway: -0.01, back: true },
      { x0: 0.06, x1: 0.13, yTop: 1.68, yBot: 0.94, w: 0.13, sway: 0.012, back: true },
      { x0: -0.1, x1: -0.19, yTop: 1.67, yBot: 0.98, w: 0.11, sway: 0.008, back: true },
      { x0: 0.1, x1: 0.19, yTop: 1.67, yBot: 0.96, w: 0.11, sway: -0.008, back: true },
    ].map((d) => makeDrapeGeometry(profile, d))
    return { mats, tint, bodyGeo, front, back, drapeFront, drapeBack }
  }, [])

  const { mats, tint, bodyGeo, front, back, drapeFront, drapeBack } = parts
  const mistMats = useRef([])
  const mistTex = useMemo(() => getTexture('glow'), [])

  useFrame(() => {
    const g = runtime.ghost
    const r = root.current
    if (!r) return
    const vis = g.opacity > 0.02 && g.state !== 'idle' && g.state !== 'dead'
    r.visible = vis
    if (!vis) return
    const t = runtime.time
    const dt = Math.min(0.05, runtime.dt || 0.016)
    const dying = g.state === 'dying'
    const dk = dying ? clamp((g.defeatT || 0) / 2.5, 0, 1) : 0
    const hit = clamp(g.hitFlash || 0, 0, 1)
    r.position.set(g.x, g.y + 0.015, g.z)
    r.rotation.y = g.yaw + dk * 1.8
    r.scale.setScalar(ROOT_SCALE * (1 + dk * 0.3))
    // mist sprites bloom as the body dissolves
    for (let i = 0; i < mistMats.current.length; i++) {
      const mm = mistMats.current[i]
      if (mm) mm.opacity = dk > 0 ? Math.sin(Math.PI * Math.min(1, dk * 1.08)) * 0.85 : 0
    }

    const a = anim.current
    const cam = runtime.camera
    const chasing = g.state === 'chasing'
    const jump = g.state === 'jumpscare'
    const peek = g.state === 'peek'
    const title = g.state === 'title'
    const lunge = jump || peek ? g.lunge || 0 : 0

    // --- body pose ---------------------------------------------------------
    let tl = 0.045
    if (g.state === 'stalking') tl = 0.02
    if (chasing) tl = 0.24
    if (peek) tl = 0.1 + lunge * 0.34
    if (jump) tl = 0.16 + lunge * 0.24
    let ta = 0
    if (chasing) ta = 0.62
    if (peek) ta = 0.5 + lunge * 0.5
    if (jump) ta = 1
    let tp = 0
    if (chasing) tp = 0.42
    if (peek || jump) tp = Math.max(peek ? lunge * 0.9 : 0, g.mouth || 0)
    const ek = Math.min(1, dt * 7)
    a.lean += (tl - a.lean) * ek
    a.arms += (ta - a.arms) * ek
    a.part += (tp - a.part) * Math.min(1, dt * 13)

    // --- where the camera is relative to the face --------------------------
    const faceY = g.y + 0.015 + HEAD_Y * ROOT_SCALE
    const toCamX = cam.x - g.x
    const toCamY = cam.y - faceY
    const toCamZ = cam.z - g.z
    const dxz = Math.hypot(toCamX, toCamZ)
    const dist = dxz

    // flashlight cone test against the face
    const fx = -toCamX
    const fy = faceY - cam.y
    const fz = -toCamZ
    const flen = Math.hypot(fx, fy, fz) || 1
    const cp = Math.cos(cam.pitch)
    const ldx = -Math.sin(cam.yaw) * cp
    const ldy = Math.sin(cam.pitch)
    const ldz = -Math.cos(cam.yaw) * cp
    const dot = (fx * ldx + fy * ldy + fz * ldz) / flen
    const fl = runtime.flashlight
    let lit = 0
    if (fl.on && fl.mult > 0.05) {
      const cone = smooth(0.85, 0.935, dot)
      const reach = clamp(1 - (flen - 1.8) / 7.6, 0, 1)
      lit = cone * reach * clamp(fl.mult, 0, 1)
    }
    const close = smooth(3.6, 1.5, dist)
    const revealTarget = clamp(Math.max(lit, close * 0.92, peek || jump ? 1 : 0), 0, 1)
    a.reveal += (revealTarget - a.reveal) * Math.min(1, dt * (revealTarget > a.reveal ? 2.3 : 1.5))
    const reveal = a.reveal

    // --- close encounter: slowly lift the head and look at the player -------
    const active = chasing || g.state === 'stalking' || g.state === 'investigating' || g.state === 'vanishing'
    const liftTarget = peek || jump ? 1 : title ? 0 : active ? smooth(3.4, 1.6, dist) : 0
    a.lift += (liftTarget - a.lift) * Math.min(1, dt * 1.9)
    const lift = a.lift

    const cy = Math.cos(g.yaw)
    const sy = Math.sin(g.yaw)
    const localX = toCamX * cy - toCamZ * sy
    const localZ = toCamX * sy + toCamZ * cy
    const yawToCam = clamp(Math.atan2(localX, -localZ), -0.55, 0.55)
    const pitchToCam = clamp(Math.atan2(toCamY, Math.hypot(localX, localZ)), -0.34, 0.34)
    const headTurnY = -yawToCam * 0.72 * lift
    const headTurnX = pitchToCam * 0.6 * lift

    // eyes track the player whenever the face can be seen
    const eyeTrack = clamp(Math.max(reveal * 1.15, lift), 0, 1)
    const eyeYawTarget = clamp((-yawToCam - headTurnY) * eyeTrack, -0.55, 0.55)
    const eyePitchTarget = clamp((pitchToCam - headTurnX) * eyeTrack, -0.3, 0.3)
    a.eyeYaw += (eyeYawTarget - a.eyeYaw) * Math.min(1, dt * 7)
    a.eyePitch += (eyePitchTarget - a.eyePitch) * Math.min(1, dt * 7)

    // blink (occasionally twice)
    a.blinkClock -= dt
    if (a.blinkClock <= 0 && a.blinkQueue === 0) {
      a.blinkQueue = Math.random() < 0.22 ? 2 : 1
      a.blinkClock = 2.2 + Math.random() * 3.8
    }
    let blink = 0
    if (a.blinkQueue > 0) {
      a.blinkPh += dt / 0.21
      if (a.blinkPh >= 1) {
        a.blinkPh = 0
        a.blinkQueue--
      }
      blink = Math.sin(Math.PI * Math.min(1, a.blinkPh))
    }

    // mouth: always strained open, stretched into a scream during a lunge
    const laugh = clamp(g.laugh || 0, 0, 1)
    const mouthBase = peek || jump ? Math.max(g.mouth || 0, lunge * 0.85) : chasing ? 0.66 : title || g.state === 'stalking' ? 0.52 : 0.42
    const mouthTarget = clamp(mouthBase + laugh * 0.4, 0, 1)
    a.mouth += (mouthTarget - a.mouth) * Math.min(1, dt * 9)

    // hair lags behind when she turns
    let dyaw = g.yaw - a.prevYaw
    while (dyaw > Math.PI) dyaw -= Math.PI * 2
    while (dyaw < -Math.PI) dyaw += Math.PI * 2
    a.prevYaw = g.yaw
    a.swingVel += -dyaw * 6.5
    a.swingVel += (-a.swing * 40 - a.swingVel * 6.5) * dt
    a.swing = clamp(a.swing + a.swingVel * dt, -0.5, 0.5)

    // --- apply ----------------------------------------------------------------
    if (body.current) {
      body.current.position.y = Math.sin(g.hop) * (chasing ? 0.03 : 0.012) + (g.lift || 0) + (lunge ? lunge * 0.08 : 0)
      body.current.rotation.x = -a.lean - hit * 0.42
      body.current.rotation.z = Math.sin(t * 0.6) * 0.016 + (g.tilt || 0) * 0.4
    }
    if (drape.current) {
      drape.current.rotation.z = a.swing * 0.12 + Math.sin(t * 0.7) * 0.006
      drape.current.rotation.x = -a.lean * 0.25 - a.swing * 0.06
    }
    if (armL.current) {
      armL.current.rotation.x = -a.arms * 1.32
      armL.current.rotation.z = -(0.05 + a.arms * 0.2)
    }
    if (armR.current) {
      armR.current.rotation.x = -a.arms * 1.32
      armR.current.rotation.z = 0.05 + a.arms * 0.2
    }
    if (head.current) {
      head.current.rotation.z =
        (g.tilt || 0) * 1.5 + Math.sin(t * 0.41) * 0.09 * (1 - lift) + (jump ? Math.sin(t * 34) * 0.035 * lunge : 0)
      head.current.rotation.x =
        -0.34 * (1 - lift) + headTurnX - a.arms * 0.05 + (jump ? Math.sin(t * 31) * 0.03 * lunge : 0)
      head.current.rotation.y = headTurnY + Math.sin(t * 0.27) * 0.04 * (1 - lift)
    }
    if (hairL.current) {
      hairL.current.rotation.y = a.part * 0.6 + a.swing * 1.1 + Math.sin(t * 0.8) * 0.018
      hairL.current.rotation.x = -a.swing * 0.4
    }
    if (hairR.current) {
      hairR.current.rotation.y = -a.part * 0.6 + a.swing * 1.1 - Math.sin(t * 0.8) * 0.018
      hairR.current.rotation.x = -a.swing * 0.4
    }
    for (const eye of [eyeL.current, eyeR.current]) {
      if (eye) {
        eye.rotation.y = a.eyeYaw
        eye.rotation.x = a.eyePitch
      }
    }
    for (const lid of [lidL.current, lidR.current]) {
      if (lid) {
        lid.position.y = 0.0125 - blink * 0.017
        lid.scale.y = 0.2 + blink * 0.88
      }
    }
    if (mouthCavity.current) mouthCavity.current.scale.set(1 + a.mouth * 0.1, 0.3 + a.mouth * 1.39, 0.5)
    if (lips.current) lips.current.scale.set(1 + a.mouth * 0.06, 0.56 + a.mouth * 0.84, 1)
    if (teethTop.current) teethTop.current.position.y = 0.007 + a.mouth * 0.02
    if (teethBottom.current) teethBottom.current.position.y = -0.007 - a.mouth * 0.02

    // --- material response to the light ---------------------------------------
    const op = g.opacity
    mats.body.opacity = op
    mats.neck.opacity = op
    mats.skin.opacity = op
    mats.hair.opacity = op
    mats.hairB.opacity = op
    mats.hairSolid.opacity = op
    mats.mouth.opacity = op
    mats.socket.opacity = op
    mats.flesh.opacity = op
    const dw = op > 0.92
    mats.body.depthWrite = dw
    mats.neck.depthWrite = dw
    mats.skin.depthWrite = dw
    mats.hair.depthWrite = dw
    mats.hairB.depthWrite = dw
    mats.hairSolid.depthWrite = dw
    mats.flesh.depthWrite = dw
    // unseen in the dark, pale and bloodied only where the beam or closeness reaches her
    const tone = 0.08 + 0.82 * reveal + hit * 1.6 + (dying ? 0.35 : 0)
    mats.skin.color.setScalar(tone)
    mats.body.color.setScalar(tone)
    mats.neck.color.setScalar(tone)
    mats.flesh.color.copy(tint.flesh).multiplyScalar(tone)
    mats.lid.color.copy(tint.lid).multiplyScalar(tone)
    mats.nose.color.copy(tint.nose).multiplyScalar(tone)
    const fa = op * smooth(0.04, 0.8, reveal)
    mats.lid.opacity = fa
    mats.lips.opacity = fa
    mats.teeth.opacity = fa
    mats.teeth.color.setScalar(0.55 + 0.35 * reveal)
    mats.sclera.opacity = fa
    mats.iris.opacity = fa
    mats.pupil.opacity = fa
    mats.nose.opacity = op
  })

  const lockMesh = (l, i, side) => (
    <mesh
      key={`${side}-${i}`}
      material={i % 2 ? mats.hairB : mats.hair}
      position={[Math.sin(l.a) * l.r, 0.13 - l.len / 2, -Math.cos(l.a) * l.r]}
      rotation={[0, Math.PI - l.a, l.wave]}
      castShadow={false}
    >
      <planeGeometry args={[l.w, l.len]} />
    </mesh>
  )

  return (
    <group ref={root} visible={false} scale={ROOT_SCALE}>
      <group ref={body}>
        {/* drowned body in a torn slip */}
        <mesh geometry={bodyGeo} material={mats.body} scale={[1, 1, 0.82]} castShadow={false} />

        {/* bare pale arms hanging slightly away from the body */}
        <group ref={armL} position={[-0.275, 1.46, 0]}>
          <mesh material={mats.flesh} position={[-0.02, -0.28, 0]} castShadow={false}>
            <capsuleGeometry args={[0.044, 0.54, 4, 10]} />
          </mesh>
          <mesh material={mats.flesh} position={[-0.02, -0.61, 0]} scale={[0.78, 1.45, 0.78]}>
            <sphereGeometry args={[0.04, 10, 8]} />
          </mesh>
        </group>
        <group ref={armR} position={[0.275, 1.46, 0]}>
          <mesh material={mats.flesh} position={[0.02, -0.28, 0]} castShadow={false}>
            <capsuleGeometry args={[0.044, 0.54, 4, 10]} />
          </mesh>
          <mesh material={mats.flesh} position={[0.02, -0.61, 0]} scale={[0.78, 1.45, 0.78]}>
            <sphereGeometry args={[0.04, 10, 8]} />
          </mesh>
        </group>

        {/* blood-streaked throat */}
        <mesh material={mats.neck} position={[0, 1.66, 0]}>
          <cylinderGeometry args={[0.048, 0.064, 0.16, 16, 1, true]} />
        </mesh>

        {/* wet hair hanging down the chest and back */}
        <group ref={drape} position={[0, 1.67, 0]}>
          {drapeFront.map((geo, i) => (
            <mesh key={`f${i}`} geometry={geo} material={i % 2 ? mats.hairB : mats.hair} castShadow={false} />
          ))}
          {drapeBack.map((geo, i) => (
            <mesh key={`k${i}`} geometry={geo} material={i % 2 ? mats.hairB : mats.hair} castShadow={false} />
          ))}
        </group>

        {/* head */}
        <group ref={head} position={[0, HEAD_Y, 0]}>
          <mesh material={mats.skin} scale={[0.9, 1.2, 0.92]}>
            <sphereGeometry args={[0.132, 36, 28]} />
          </mesh>

          {/* sunken sockets behind the eyes */}
          <mesh material={mats.socket} renderOrder={1} position={[-0.046, 0.031, -0.103]} scale={[0.95, 1.1, 0.28]}>
            <sphereGeometry args={[0.023, 16, 12]} />
          </mesh>
          <mesh material={mats.socket} renderOrder={1} position={[0.046, 0.031, -0.103]} scale={[0.95, 1.1, 0.28]}>
            <sphereGeometry args={[0.023, 16, 12]} />
          </mesh>

          {/* eyes: dim sclera, dark iris, pin-prick pupil, heavy lid */}
          <group ref={eyeL} position={[-0.046, 0.032, -0.099]}>
            <mesh material={mats.sclera} renderOrder={2}>
              <sphereGeometry args={[0.0165, 16, 12]} />
            </mesh>
            <mesh material={mats.iris} renderOrder={3} position={[0, 0, -0.0124]}>
              <sphereGeometry args={[0.008, 14, 10]} />
            </mesh>
            <mesh material={mats.pupil} renderOrder={4} position={[0, 0, -0.0172]} scale={[1, 1, 0.5]}>
              <sphereGeometry args={[0.0036, 10, 8]} />
            </mesh>
            <mesh ref={lidL} material={mats.lid} renderOrder={5} position={[0, 0.0125, 0]} scale={[1.1, 0.2, 0.88]}>
              <sphereGeometry args={[0.0195, 16, 10]} />
            </mesh>
          </group>
          <group ref={eyeR} position={[0.046, 0.032, -0.099]}>
            <mesh material={mats.sclera} renderOrder={2}>
              <sphereGeometry args={[0.0165, 16, 12]} />
            </mesh>
            <mesh material={mats.iris} renderOrder={3} position={[0, 0, -0.0124]}>
              <sphereGeometry args={[0.008, 14, 10]} />
            </mesh>
            <mesh material={mats.pupil} renderOrder={4} position={[0, 0, -0.0172]} scale={[1, 1, 0.5]}>
              <sphereGeometry args={[0.0036, 10, 8]} />
            </mesh>
            <mesh ref={lidR} material={mats.lid} renderOrder={5} position={[0, 0.0125, 0]} scale={[1.1, 0.2, 0.88]}>
              <sphereGeometry args={[0.0195, 16, 10]} />
            </mesh>
          </group>

          {/* nose bridge and nostril hollows */}
          <mesh material={mats.nose} renderOrder={1} position={[0, 0.006, -0.112]} scale={[0.34, 1.4, 0.62]}>
            <sphereGeometry args={[0.022, 14, 12]} />
          </mesh>
          <mesh material={mats.socket} renderOrder={1} position={[-0.011, -0.024, -0.123]} scale={[1, 0.75, 0.6]}>
            <sphereGeometry args={[0.006, 8, 6]} />
          </mesh>
          <mesh material={mats.socket} renderOrder={1} position={[0.011, -0.024, -0.123]} scale={[1, 0.75, 0.6]}>
            <sphereGeometry args={[0.006, 8, 6]} />
          </mesh>

          {/* screaming mouth: black throat, rotten teeth, blood-red lips */}
          <group position={[0, -0.048, -0.098]}>
            <mesh ref={mouthCavity} material={mats.mouth} renderOrder={1} position={[0, 0, -0.008]} scale={[1, 0.34, 0.5]}>
              <sphereGeometry args={[0.027, 16, 12]} />
            </mesh>
            <mesh ref={teethTop} material={mats.teeth} renderOrder={2} position={[0, 0.007, -0.024]} rotation={[0.16, 0, 0]}>
              <planeGeometry args={[0.038, 0.011]} />
            </mesh>
            <mesh ref={teethBottom} material={mats.teeth} renderOrder={2} position={[0, -0.007, -0.024]} rotation={[-0.16, 0, 0]}>
              <planeGeometry args={[0.036, 0.01]} />
            </mesh>
            <mesh ref={lips} material={mats.lips} renderOrder={6} position={[0, 0, -0.023]} scale={[1, 0.62, 1]}>
              <torusGeometry args={[0.0245, 0.004, 8, 24]} />
            </mesh>
          </group>

          {/* hair: crown, back, and two front curtains that part */}
          <mesh material={mats.hairSolid} position={[0, 0.02, 0.035]} scale={[1.02, 1.02, 0.98]}>
            <sphereGeometry args={[0.148, 20, 14]} />
          </mesh>
          {back.map((l, i) => lockMesh(l, i, 'b'))}
          <group ref={hairL}>{front.filter((l) => l.a < 0).map((l, i) => lockMesh(l, i, 'l'))}</group>
          <group ref={hairR}>{front.filter((l) => l.a > 0).map((l, i) => lockMesh(l, i, 'r'))}</group>
        </group>
      </group>
      {/* spectral mist that blooms while she dissolves */}
      {MIST.map((m, i) => (
        <sprite key={`mist-${i}`} position={[m[0], m[1], m[2]]} scale={[m[3], m[3] * 0.8, 1]}>
          <spriteMaterial
            ref={(el) => {
              if (el) mistMats.current[i] = el
            }}
            map={mistTex}
            color="#a8e4ff"
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            fog={false}
          />
        </sprite>
      ))}
    </group>
  )
}
