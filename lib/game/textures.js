// Procedural canvas textures — every surface in the house is generated at
// runtime, so the game ships with no external image assets.
import * as THREE from 'three'

const cache = new Map()

function rnd(a, b) {
  return a + Math.random() * (b - a)
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  draw(ctx, w, h)
  return c
}

function toTexture(c, opts = {}) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping
  t.anisotropy = opts.aniso ?? 8
  t.needsUpdate = true
  return t
}

function blotches(ctx, w, h, n, colors, aMin, aMax, rMin, rMax) {
  if (!Number.isFinite(w) || !Number.isFinite(h) || !Number.isFinite(aMax) || !Number.isFinite(rMax)) return
  for (let i = 0; i < n; i++) {
    const x = rnd(0, w)
    const y = rnd(0, h)
    const r = rnd(rMin, rMax)
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    const col = pick(colors)
    g.addColorStop(0, `rgba(${col},${rnd(aMin, aMax)})`)
    g.addColorStop(1, `rgba(${col},0)`)
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

function crack(ctx, x, y, len, ang, color = 'rgba(24,20,16,0.6)', width = 1.2) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x, y)
  let cx = x
  let cy = y
  let a = ang
  for (let i = 0; i < len; i++) {
    a += rnd(-0.45, 0.45)
    cx += Math.cos(a) * rnd(4, 9)
    cy += Math.sin(a) * rnd(4, 9)
    ctx.lineTo(cx, cy)
    if (Math.random() < 0.16) {
      ctx.moveTo(cx, cy)
      const bx = cx + Math.cos(a + rnd(-1, 1)) * rnd(8, 22)
      const by = cy + Math.sin(a + rnd(-1, 1)) * rnd(8, 22)
      ctx.lineTo(bx, by)
      ctx.moveTo(cx, cy)
    }
  }
  ctx.stroke()
}

function grain(ctx, w, h, n, alpha, light = false) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = light ? `rgba(255,240,220,${alpha})` : `rgba(0,0,0,${alpha})`
    ctx.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 3))
  }
}

const PAINTERS = {
  woodFloor(ctx, w, h) {
    ctx.fillStyle = '#291a10'
    ctx.fillRect(0, 0, w, h)
    const cols = 8
    const cw = w / cols
    const pal = ['#3a2516', '#33200f', '#3f2a19', '#2d1c10', '#42301c', '#362211']
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = pick(pal)
      ctx.fillRect(c * cw, 0, cw, h)
      // grain
      for (let g = 0; g < 46; g++) {
        const gx = c * cw + rnd(3, cw - 3)
        ctx.strokeStyle = Math.random() < 0.5 ? `rgba(0,0,0,${rnd(0.05, 0.2)})` : `rgba(130,92,54,${rnd(0.04, 0.13)})`
        ctx.lineWidth = rnd(0.6, 2.2)
        ctx.beginPath()
        ctx.moveTo(gx, -10)
        let x = gx
        for (let y = 0; y <= h; y += 24) {
          x = gx + Math.sin(y * 0.02 + g) * rnd(0, 4)
          ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      // butt joints
      const joints = Math.random() < 0.7 ? 1 : 2
      for (let j = 0; j < joints; j++) {
        const jy = rnd(40, h - 40)
        ctx.fillStyle = 'rgba(8,5,3,0.75)'
        ctx.fillRect(c * cw, jy, cw, 2)
        ctx.fillStyle = 'rgba(0,0,0,0.8)'
        ctx.beginPath()
        ctx.arc(c * cw + 9, jy + 8, 1.6, 0, Math.PI * 2)
        ctx.arc(c * cw + cw - 9, jy + 8, 1.6, 0, Math.PI * 2)
        ctx.fill()
      }
      // seams
      ctx.fillStyle = 'rgba(6,4,2,0.85)'
      ctx.fillRect(c * cw, 0, 2.5, h)
      ctx.fillStyle = 'rgba(120,85,50,0.12)'
      ctx.fillRect(c * cw + 2.5, 0, 1.5, h)
    }
    // traffic wear + damp
    blotches(ctx, w, h, 12, ['0,0,0', '20,12,6', '60,40,22'], 0.05, 0.16, 40, 120)
    blotches(ctx, w, h, 6, ['90,110,110'], 0.03, 0.07, 60, 150)
    grain(ctx, w, h, 900, 0.05)
  },

  plaster(ctx, w, h) {
    ctx.fillStyle = '#c7c0b0'
    ctx.fillRect(0, 0, w, h)
    blotches(ctx, w, h, 70, ['96,84,66', '140,128,104', '70,66,56', '160,150,128'], 0.04, 0.11, 20, 90)
    // water streaks from the ceiling
    for (let i = 0; i < 16; i++) {
      const x = rnd(0, w)
      const len = rnd(40, 190)
      const g = ctx.createLinearGradient(0, 0, 0, len)
      g.addColorStop(0, `rgba(70,52,32,${rnd(0.1, 0.24)})`)
      g.addColorStop(1, 'rgba(70,52,32,0)')
      ctx.fillStyle = g
      ctx.fillRect(x, 0, rnd(2, 9), len)
    }
    blotches(ctx, w, h, 8, ['60,46,30'], 0.06, 0.14, 14, 40)
    for (let i = 0; i < 4; i++) crack(ctx, rnd(0, w), rnd(0, h * 0.5), rnd(6, 13), rnd(0.5, 2.6), 'rgba(28,24,18,0.4)', 0.9)
    // peeling flakes
    for (let i = 0; i < 7; i++) {
      const x = rnd(0, w)
      const y = rnd(0, h)
      ctx.fillStyle = `rgba(170,160,140,${rnd(0.3, 0.55)})`
      ctx.beginPath()
      ctx.ellipse(x, y, rnd(6, 18), rnd(4, 12), rnd(0, 3), 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(50,40,30,0.35)'
      ctx.lineWidth = 1
      ctx.stroke()
    }
    grain(ctx, w, h, 1400, 0.045)
  },

  ceiling(ctx, w, h) {
    ctx.fillStyle = '#bdb6a6'
    ctx.fillRect(0, 0, w, h)
    blotches(ctx, w, h, 40, ['110,96,72', '150,140,120', '80,70,54'], 0.05, 0.12, 24, 100)
    // water rings
    for (let i = 0; i < 3; i++) {
      const x = rnd(30, w - 30)
      const y = rnd(30, h - 30)
      for (let r = rnd(26, 44); r > 4; r -= rnd(4, 8)) {
        ctx.strokeStyle = `rgba(96,70,38,${rnd(0.08, 0.2)})`
        ctx.lineWidth = rnd(1, 3)
        ctx.beginPath()
        ctx.ellipse(x, y, r, r * 0.75, rnd(0, 3), 0, Math.PI * 2)
        ctx.stroke()
      }
      const g = ctx.createRadialGradient(x, y, 0, x, y, 40)
      g.addColorStop(0, 'rgba(84,60,32,0.28)')
      g.addColorStop(1, 'rgba(84,60,32,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(x, y, 42, 0, Math.PI * 2)
      ctx.fill()
    }
    for (let i = 0; i < 4; i++) crack(ctx, rnd(0, w), rnd(0, h), rnd(6, 14), rnd(0, 6.28), 'rgba(40,32,24,0.45)', 1)
    grain(ctx, w, h, 900, 0.04)
  },

  paperLiving(ctx, w, h) {
    ctx.fillStyle = '#22332d'
    ctx.fillRect(0, 0, w, h)
    // damask motif grid
    const s = 64
    for (let gy = -1; gy <= h / s + 1; gy++) {
      for (let gx = -1; gx <= w / s + 1; gx++) {
        const cx = gx * s + (gy % 2 === 0 ? 0 : s / 2) + s / 2
        const cy = gy * s + s / 2
        ctx.save()
        ctx.translate(cx, cy)
        ctx.fillStyle = '#2c433b'
        ctx.beginPath()
        ctx.moveTo(0, -22)
        ctx.bezierCurveTo(16, -12, 16, 8, 0, 22)
        ctx.bezierCurveTo(-16, 8, -16, -12, 0, -22)
        ctx.fill()
        ctx.strokeStyle = 'rgba(96,128,116,0.42)'
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.beginPath()
        ctx.ellipse(0, -2, 5, 11, 0, 0, Math.PI * 2)
        ctx.fillStyle = '#365248'
        ctx.fill()
        ctx.beginPath()
        ctx.arc(0, 13, 3.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    }
    // grime & streaks
    blotches(ctx, w, h, 26, ['10,16,14', '46,40,26', '70,60,40'], 0.06, 0.2, 18, 70)
    for (let i = 0; i < 12; i++) {
      const x = rnd(0, w)
      const len = rnd(30, 130)
      const g = ctx.createLinearGradient(0, 0, 0, len)
      g.addColorStop(0, `rgba(14,12,8,${rnd(0.16, 0.34)})`)
      g.addColorStop(1, 'rgba(14,12,8,0)')
      ctx.fillStyle = g
      ctx.fillRect(x, 0, rnd(2, 8), len)
    }
    const bottom = ctx.createLinearGradient(0, h * 0.55, 0, h)
    bottom.addColorStop(0, 'rgba(8,10,8,0)')
    bottom.addColorStop(1, 'rgba(8,10,8,0.5)')
    ctx.fillStyle = bottom
    ctx.fillRect(0, 0, w, h)
    // torn patch
    ctx.fillStyle = '#bdb5a2'
    ctx.beginPath()
    ctx.moveTo(170, 80)
    ctx.lineTo(206, 68)
    ctx.lineTo(218, 100)
    ctx.lineTo(196, 126)
    ctx.lineTo(166, 112)
    ctx.closePath()
    ctx.fill()
    grain(ctx, w, h, 1000, 0.05)
  },

  paperBed(ctx, w, h) {
    ctx.fillStyle = '#4a3a3c'
    ctx.fillRect(0, 0, w, h)
    for (let x = 0; x < w; x += 32) {
      ctx.fillStyle = (x / 32) % 2 === 0 ? '#523f43' : '#43343a'
      ctx.fillRect(x, 0, 32, h)
      ctx.fillStyle = 'rgba(120,98,100,0.35)'
      ctx.fillRect(x, 0, 2, h)
    }
    // little scattered diamonds
    for (let y = 16; y < h; y += 48) {
      for (let x = 16; x < w; x += 48) {
        ctx.save()
        ctx.translate(x + (Math.floor(y / 48) % 2) * 24, y)
        ctx.rotate(Math.PI / 4)
        ctx.fillStyle = 'rgba(104,86,92,0.5)'
        ctx.fillRect(-4, -4, 8, 8)
        ctx.restore()
      }
    }
    blotches(ctx, w, h, 24, ['30,22,20', '110,86,60', '60,48,40'], 0.06, 0.18, 18, 70)
    const top = ctx.createLinearGradient(0, 0, 0, 70)
    top.addColorStop(0, 'rgba(20,14,10,0.5)')
    top.addColorStop(1, 'rgba(20,14,10,0)')
    ctx.fillStyle = top
    ctx.fillRect(0, 0, w, 70)
    const bottom = ctx.createLinearGradient(0, h - 70, 0, h)
    bottom.addColorStop(0, 'rgba(20,14,10,0)')
    bottom.addColorStop(1, 'rgba(20,14,10,0.5)')
    ctx.fillStyle = bottom
    ctx.fillRect(0, h - 70, w, 70)
    grain(ctx, w, h, 1100, 0.055)
  },

  wainscot(ctx, w, h) {
    ctx.fillStyle = '#22140c'
    ctx.fillRect(0, 0, w, h)
    const panels = 4
    const pw = w / panels
    for (let p = 0; p < panels; p++) {
      const x = p * pw
      ctx.fillStyle = '#1a0f08'
      ctx.fillRect(x, 0, 6, h)
      // raised panel
      const ix = x + 10
      const iy = 16
      const iw = pw - 20
      const ih = h - 34
      ctx.fillStyle = '#33200f'
      ctx.fillRect(ix, iy, iw, ih)
      ctx.fillStyle = 'rgba(0,0,0,0.55)'
      ctx.fillRect(ix, iy, iw, 4)
      ctx.fillRect(ix, iy, 4, ih)
      ctx.fillStyle = 'rgba(150,105,62,0.22)'
      ctx.fillRect(ix, iy + ih - 3, iw, 3)
      ctx.fillRect(ix + iw - 3, iy, 3, ih)
      // grain inside
      for (let g = 0; g < 16; g++) {
        const gx = ix + rnd(4, iw - 4)
        ctx.strokeStyle = `rgba(0,0,0,${rnd(0.08, 0.24)})`
        ctx.lineWidth = rnd(0.6, 1.8)
        ctx.beginPath()
        ctx.moveTo(gx, iy + 4)
        ctx.lineTo(gx + rnd(-3, 3), iy + ih - 4)
        ctx.stroke()
      }
    }
    // top & bottom rails
    ctx.fillStyle = '#2d1b0e'
    ctx.fillRect(0, 0, w, 10)
    ctx.fillStyle = 'rgba(150,110,70,0.25)'
    ctx.fillRect(0, 10, w, 2)
    ctx.fillStyle = '#1b1009'
    ctx.fillRect(0, h - 14, w, 14)
    blotches(ctx, w, h, 14, ['0,0,0', '90,60,30'], 0.08, 0.22, 10, 40)
    grain(ctx, w, h, 700, 0.06)
  },

  brick(ctx, w, h) {
    ctx.fillStyle = '#35302b'
    ctx.fillRect(0, 0, w, h)
    const bw = 64
    const bh = 26
    const pal = ['#4c3229', '#553a2e', '#402a24', '#5a4537', '#472f27', '#3a2721']
    for (let row = 0; row < Math.ceil(h / bh); row++) {
      const off = row % 2 === 0 ? 0 : -bw / 2
      for (let x = off; x < w; x += bw) {
        ctx.fillStyle = pick(pal)
        if (Math.random() < 0.08) ctx.fillStyle = '#2a211d'
        ctx.fillRect(x + 2, row * bh + 2, bw - 4, bh - 4)
        ctx.fillStyle = 'rgba(255,220,190,0.07)'
        ctx.fillRect(x + 2, row * bh + 2, bw - 4, 3)
        ctx.fillStyle = 'rgba(0,0,0,0.32)'
        ctx.fillRect(x + 2, row * bh + bh - 5, bw - 4, 3)
      }
    }
    blotches(ctx, w, h, 28, ['8,10,10', '40,34,24', '70,60,46'], 0.08, 0.24, 18, 80)
    // efflorescence salt
    blotches(ctx, w, h, 8, ['200,196,182'], 0.04, 0.1, 14, 50)
    const bottom = ctx.createLinearGradient(0, h * 0.5, 0, h)
    bottom.addColorStop(0, 'rgba(4,8,9,0)')
    bottom.addColorStop(1, 'rgba(4,8,9,0.55)')
    ctx.fillStyle = bottom
    ctx.fillRect(0, 0, w, h)
    grain(ctx, w, h, 1400, 0.07)
  },

  darkWood(ctx, w, h) {
    ctx.fillStyle = '#2a1810'
    ctx.fillRect(0, 0, w, h)
    for (let g = 0; g < 120; g++) {
      const y = rnd(0, h)
      ctx.strokeStyle = Math.random() < 0.5 ? `rgba(0,0,0,${rnd(0.06, 0.25)})` : `rgba(130,86,48,${rnd(0.05, 0.16)})`
      ctx.lineWidth = rnd(0.6, 2.4)
      ctx.beginPath()
      ctx.moveTo(0, y)
      for (let x = 0; x <= w; x += 26) ctx.lineTo(x, y + Math.sin(x * 0.03 + g) * rnd(1, 5))
      ctx.stroke()
    }
    blotches(ctx, w, h, 10, ['0,0,0', '80,50,24'], 0.06, 0.18, 16, 70)
  },

  mahogany(ctx, w, h) {
    ctx.fillStyle = '#3b2016'
    ctx.fillRect(0, 0, w, h)
    for (let g = 0; g < 110; g++) {
      const y = rnd(0, h)
      ctx.strokeStyle = Math.random() < 0.5 ? `rgba(0,0,0,${rnd(0.07, 0.24)})` : `rgba(160,100,56,${rnd(0.06, 0.18)})`
      ctx.lineWidth = rnd(0.6, 2.6)
      ctx.beginPath()
      ctx.moveTo(0, y)
      for (let x = 0; x <= w; x += 24) ctx.lineTo(x, y + Math.sin(x * 0.035 + g) * rnd(1, 4))
      ctx.stroke()
    }
    blotches(ctx, w, h, 8, ['0,0,0', '120,70,30'], 0.06, 0.16, 18, 70)
  },

  fabric(ctx, w, h) {
    ctx.fillStyle = '#3d3b2c'
    ctx.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 3) {
      for (let x = (y / 3) % 2 === 0 ? 0 : 2; x < w; x += 4) {
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.2)' : 'rgba(140,132,100,0.14)'
        ctx.fillRect(x, y, 2, 2)
      }
    }
    blotches(ctx, w, h, 12, ['0,0,0', '90,70,40'], 0.08, 0.22, 10, 46)
    grain(ctx, w, h, 500, 0.07)
  },

  bedsheet(ctx, w, h) {
    ctx.fillStyle = '#a29c8e'
    ctx.fillRect(0, 0, w, h)
    blotches(ctx, w, h, 16, ['70,60,44', '52,46,36', '190,184,170'], 0.08, 0.2, 14, 60)
    for (let i = 0; i < 20; i++) {
      ctx.strokeStyle = `rgba(40,34,26,${rnd(0.1, 0.26)})`
      ctx.lineWidth = rnd(0.8, 2)
      ctx.beginPath()
      const x = rnd(0, w)
      ctx.moveTo(x, rnd(0, h))
      ctx.bezierCurveTo(x + rnd(-30, 30), rnd(0, h), x + rnd(-30, 30), rnd(0, h), x + rnd(-20, 20), rnd(0, h))
      ctx.stroke()
    }
    grain(ctx, w, h, 500, 0.05)
  },

  concrete(ctx, w, h) {
    ctx.fillStyle = '#39413f'
    ctx.fillRect(0, 0, w, h)
    blotches(ctx, w, h, 46, ['14,18,18', '70,76,72', '96,92,80', '26,32,34'], 0.06, 0.2, 20, 100)
    for (let i = 0; i < 5; i++) crack(ctx, rnd(0, w), rnd(0, h), rnd(10, 22), rnd(0, 6.28), 'rgba(8,10,10,0.6)', 1.3)
    // wet pools
    for (let i = 0; i < 5; i++) {
      const x = rnd(20, w - 20)
      const y = rnd(20, h - 20)
      const rx = rnd(28, 70)
      const ry = rx * rnd(0.45, 0.8)
      const g = ctx.createRadialGradient(x, y, 0, x, y, rx)
      g.addColorStop(0, 'rgba(8,16,18,0.6)')
      g.addColorStop(0.75, 'rgba(10,20,22,0.42)')
      g.addColorStop(1, 'rgba(10,20,22,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.ellipse(x, y, rx, ry, rnd(0, 3), 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(170,210,215,0.14)'
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
    grain(ctx, w, h, 1200, 0.06)
  },

  rugLiving(ctx, w, h) {
    ctx.fillStyle = '#4c2420'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#1c2a30'
    ctx.lineWidth = 22
    ctx.strokeRect(11, 11, w - 22, h - 22)
    ctx.strokeStyle = 'rgba(150,120,70,0.6)'
    ctx.lineWidth = 3
    ctx.strokeRect(26, 26, w - 52, h - 52)
    ctx.strokeStyle = 'rgba(110,40,34,0.8)'
    ctx.lineWidth = 8
    ctx.strokeRect(40, 40, w - 80, h - 80)
    // lattice + medallions
    ctx.strokeStyle = 'rgba(30,16,14,0.45)'
    ctx.lineWidth = 2
    for (let i = -h; i < w + h; i += 36) {
      ctx.beginPath()
      ctx.moveTo(i, 46)
      ctx.lineTo(i + h, h - 46)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(i + h, 46)
      ctx.lineTo(i, h - 46)
      ctx.stroke()
    }
    for (let y = 64; y < h - 40; y += 64) {
      for (let x = 64; x < w - 40; x += 64) {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(Math.PI / 4)
        ctx.fillStyle = '#7d5c36'
        ctx.fillRect(-13, -13, 26, 26)
        ctx.fillStyle = '#2c1512'
        ctx.fillRect(-6, -6, 12, 12)
        ctx.restore()
      }
    }
    blotches(ctx, w, h, 22, ['0,0,0', '70,50,30', '120,104,90'], 0.07, 0.22, 16, 70)
    grain(ctx, w, h, 1400, 0.07)
  },

  rugBed(ctx, w, h) {
    ctx.fillStyle = '#2c3942'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#584634'
    ctx.lineWidth = 20
    ctx.strokeRect(10, 10, w - 20, h - 20)
    for (let y = 40; y < h - 20; y += 40) {
      ctx.fillStyle = y % 80 === 0 ? 'rgba(120,104,80,0.4)' : 'rgba(18,24,30,0.5)'
      ctx.fillRect(36, y, w - 72, 14)
    }
    blotches(ctx, w, h, 18, ['0,0,0', '70,60,40', '120,110,100'], 0.07, 0.2, 16, 60)
    grain(ctx, w, h, 1000, 0.07)
  },

  windowGlow(ctx, w, h) {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.44, 4, w * 0.5, h * 0.5, w * 0.62)
    g.addColorStop(0, '#f2ffff')
    g.addColorStop(0.22, '#c4efff')
    g.addColorStop(0.5, '#7cc3de')
    g.addColorStop(0.78, '#356d86')
    g.addColorStop(1, '#122b38')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    // fog swirls
    for (let i = 0; i < 26; i++) {
      const x = rnd(0, w)
      const y = rnd(h * 0.25, h)
      const r = rnd(20, 70)
      const gg = ctx.createRadialGradient(x, y, 0, x, y, r)
      gg.addColorStop(0, `rgba(235,252,255,${rnd(0.05, 0.16)})`)
      gg.addColorStop(1, 'rgba(235,252,255,0)')
      ctx.fillStyle = gg
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    // dark tree shapes at the edges
    ctx.fillStyle = 'rgba(6,18,26,0.75)'
    for (let i = 0; i < 8; i++) {
      const x = i < 4 ? rnd(0, w * 0.2) : rnd(w * 0.8, w)
      const bw = rnd(6, 18)
      ctx.beginPath()
      ctx.moveTo(x - bw, h)
      ctx.lineTo(x - bw * 0.3, rnd(h * 0.1, h * 0.5))
      ctx.lineTo(x, rnd(0, h * 0.3))
      ctx.lineTo(x + bw * 0.4, rnd(h * 0.2, h * 0.6))
      ctx.lineTo(x + bw, h)
      ctx.fill()
    }
    const v = ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.72)
    v.addColorStop(0, 'rgba(0,0,0,0)')
    v.addColorStop(1, 'rgba(2,8,12,0.75)')
    ctx.fillStyle = v
    ctx.fillRect(0, 0, w, h)
  },

  glow(ctx, w, h) {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)')
    g.addColorStop(0.6, 'rgba(255,255,255,0.14)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  },

  shaft(ctx, w, h) {
    // vertical falloff with streaky light
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, 'rgba(255,255,255,0.85)')
    g.addColorStop(0.35, 'rgba(255,255,255,0.34)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    // horizontal falloff mask
    const ctx2 = ctx
    ctx2.globalCompositeOperation = 'destination-in'
    const hg = ctx2.createLinearGradient(0, 0, w, 0)
    hg.addColorStop(0, 'rgba(0,0,0,0)')
    hg.addColorStop(0.25, 'rgba(0,0,0,0.75)')
    hg.addColorStop(0.5, 'rgba(0,0,0,1)')
    hg.addColorStop(0.75, 'rgba(0,0,0,0.75)')
    hg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx2.fillStyle = hg
    ctx2.fillRect(0, 0, w, h)
    ctx2.globalCompositeOperation = 'source-over'
    // dust streaks
    for (let i = 0; i < 40; i++) {
      ctx2.fillStyle = `rgba(255,255,255,${rnd(0.02, 0.08)})`
      const x = rnd(w * 0.15, w * 0.85)
      ctx2.fillRect(x, rnd(0, h * 0.5), rnd(1, 4), rnd(30, 140))
    }
  },

  portrait(ctx, w, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#1c1a13')
    g.addColorStop(0.6, '#15130d')
    g.addColorStop(1, '#070705')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    // floor
    ctx.fillStyle = 'rgba(60,42,24,0.5)'
    ctx.fillRect(0, h * 0.82, w, h * 0.18)
    const figure = (cx, top, fw, fh, coat, faceW, faceH, scratch) => {
      ctx.fillStyle = coat
      ctx.beginPath()
      ctx.moveTo(cx - fw * 0.5, top + fh)
      ctx.bezierCurveTo(cx - fw * 0.62, top + fh * 0.35, cx - fw * 0.42, top, cx, top)
      ctx.bezierCurveTo(cx + fw * 0.42, top, cx + fw * 0.62, top + fh * 0.35, cx + fw * 0.5, top + fh)
      ctx.closePath()
      ctx.fill()
      // neck + face
      ctx.fillStyle = '#9c8f78'
      ctx.fillRect(cx - faceW * 0.22, top - faceH * 0.12, faceW * 0.44, faceH * 0.3)
      ctx.beginPath()
      ctx.ellipse(cx, top - faceH * 0.28, faceW * 0.5, faceH * 0.5, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#0e0c0a'
      ctx.beginPath()
      ctx.ellipse(cx, top - faceH * 0.52, faceW * 0.56, faceH * 0.36, 0, Math.PI, Math.PI * 2)
      ctx.fill()
      // eyes
      ctx.fillStyle = 'rgba(20,16,12,0.85)'
      ctx.fillRect(cx - faceW * 0.27, top - faceH * 0.34, faceW * 0.16, 3)
      ctx.fillRect(cx + faceW * 0.11, top - faceH * 0.34, faceW * 0.16, 3)
      if (scratch) {
        ctx.strokeStyle = 'rgba(8,7,6,0.92)'
        ctx.lineWidth = 3
        for (let i = 0; i < 7; i++) {
          const sx = cx - faceW * 0.5 + i * faceW * 0.14
          ctx.beginPath()
          ctx.moveTo(sx, top - faceH * 0.7)
          ctx.lineTo(sx + rnd(-14, 14), top + faceH * 0.08)
          ctx.stroke()
        }
      }
    }
    figure(w * 0.26, h * 0.34, w * 0.26, h * 0.55, '#191713', 34, 46, false)
    figure(w * 0.52, h * 0.3, w * 0.3, h * 0.6, '#5b5647', 36, 48, true)
    figure(w * 0.77, h * 0.52, w * 0.2, h * 0.42, '#2c2a24', 28, 36, false)
    // varnish yellowing + crackle
    blotches(ctx, w, h, 16, ['120,96,40', '0,0,0'], 0.06, 0.2, 30, 90)
    for (let i = 0; i < 12; i++) crack(ctx, rnd(0, w), rnd(0, h), rnd(3, 8), rnd(0, 6.28), 'rgba(0,0,0,0.35)', 0.8)
    grain(ctx, w, h, 1000, 0.07)
  },

  art1(ctx, w, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#1f2a2c')
    g.addColorStop(0.55, '#39453f')
    g.addColorStop(1, '#121411')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    // hills
    ctx.fillStyle = '#101512'
    ctx.beginPath()
    ctx.moveTo(0, h * 0.7)
    for (let x = 0; x <= w; x += 16) ctx.lineTo(x, h * 0.7 + Math.sin(x * 0.03) * 14 + Math.sin(x * 0.011) * 20)
    ctx.lineTo(w, h)
    ctx.lineTo(0, h)
    ctx.fill()
    // house silhouette
    ctx.fillStyle = '#07090a'
    ctx.fillRect(w * 0.58, h * 0.5, 46, 40)
    ctx.beginPath()
    ctx.moveTo(w * 0.58 - 8, h * 0.5)
    ctx.lineTo(w * 0.58 + 23, h * 0.4)
    ctx.lineTo(w * 0.58 + 54, h * 0.5)
    ctx.fill()
    ctx.fillStyle = 'rgba(170,226,240,0.85)'
    ctx.fillRect(w * 0.58 + 18, h * 0.56, 7, 9)
    // moon
    ctx.fillStyle = 'rgba(200,220,210,0.5)'
    ctx.beginPath()
    ctx.arc(w * 0.25, h * 0.25, 16, 0, Math.PI * 2)
    ctx.fill()
    blotches(ctx, w, h, 12, ['0,0,0', '100,90,50'], 0.08, 0.25, 20, 80)
    grain(ctx, w, h, 900, 0.09)
  },

  art2(ctx, w, h) {
    ctx.fillStyle = '#1a1410'
    ctx.fillRect(0, 0, w, h)
    blotches(ctx, w, h, 26, ['90,60,34', '40,50,44', '120,110,90', '10,8,6'], 0.14, 0.35, 24, 90)
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'
    ctx.lineWidth = 5
    ctx.strokeRect(8, 8, w - 16, h - 16)
    grain(ctx, w, h, 900, 0.09)
  },

  notePaper(ctx, w, h) {
    ctx.fillStyle = '#cfc3a2'
    ctx.fillRect(0, 0, w, h)
    blotches(ctx, w, h, 10, ['120,96,60', '80,64,40'], 0.08, 0.22, 16, 60)
    ctx.strokeStyle = 'rgba(38,30,22,0.72)'
    ctx.lineWidth = 1.4
    for (let y = 22; y < h - 16; y += 13) {
      ctx.beginPath()
      const len = rnd(w * 0.45, w * 0.8)
      ctx.moveTo(14, y)
      for (let x = 14; x < 14 + len; x += 6) ctx.lineTo(x, y + rnd(-2.4, 2.4))
      ctx.stroke()
    }
    ctx.fillStyle = 'rgba(90,70,40,0.25)'
    ctx.fillRect(w * 0.49, 0, 2, h)
  },
}

export function getTexture(name) {
  if (cache.has(name)) return cache.get(name)
  const painter = PAINTERS[name] || PAINTERS.plaster
  const size =
    name === 'portrait'
      ? [256, 320]
      : name === 'notePaper' || name === 'shaft'
        ? [128, 160]
        : name === 'art1' || name === 'art2'
          ? [192, 144]
          : name === 'fabric' || name === 'bedsheet' || name === 'glow'
            ? [128, 128]
            : [256, 256]
  const c = makeCanvas(size[0], size[1], painter)
  const t = toTexture(c)
  cache.set(name, t)
  return t
}

/** A cached texture clone with a quantised repeat, so meshes share GPU uploads. */
export function repeated(name, rx = 1, ry = 1) {
  const qx = Math.max(0.5, Math.round(rx * 2) / 2)
  const qy = Math.max(0.5, Math.round(ry * 2) / 2)
  const key = `rep:${name}:${qx}:${qy}`
  if (cache.has(key)) return cache.get(key)
  const base = getTexture(name)
  const t = base.clone()
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(qx, qy)
  t.needsUpdate = true
  cache.set(key, t)
  return t
}

export function getGrainDataURL() {
  const key = 'grainDataUrl'
  if (cache.has(key)) return cache.get(key)
  const c = makeCanvas(96, 96, (ctx, w, h) => {
    const img = ctx.createImageData(w, h)
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(Math.random() * 255)
      img.data[i] = v
      img.data[i + 1] = v
      img.data[i + 2] = v
      img.data[i + 3] = 26
    }
    ctx.putImageData(img, 0, 0)
  })
  const url = c.toDataURL('image/png')
  cache.set(key, url)
  return url
}
