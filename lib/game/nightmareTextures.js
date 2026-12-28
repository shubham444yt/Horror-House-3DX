// Procedural Nightmare Mode textures (lazy-cached on demand so Normal Mode
// never spends memory or startup time generating Nightmare assets).
import * as THREE from 'three'

const cache = new Map()

function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  draw(ctx, w, h)
  return c
}

function makeTex(c) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  t.needsUpdate = true
  return t
}

export function getNightmareTexture(key) {
  if (cache.has(key)) return cache.get(key)
  let tex = null

  if (key === 'bloodHandprint') {
    const c = makeCanvas(256, 256, (ctx) => {
      ctx.clearRect(0, 0, 256, 256)
      ctx.fillStyle = 'rgba(150, 12, 16, 0.92)'
      // Palm splatter
      ctx.beginPath()
      ctx.ellipse(128, 162, 46, 52, -0.05, 0, Math.PI * 2)
      ctx.fill()
      // 5 bloody fingers splayed like the reference image
      const fingers = [
        { x: 74, y: 146, len: 62, ang: -0.95, w: 18 },
        { x: 96, y: 112, len: 76, ang: -0.35, w: 16 },
        { x: 126, y: 102, len: 86, ang: -0.04, w: 17 },
        { x: 156, y: 110, len: 78, ang: 0.25, w: 16 },
        { x: 178, y: 132, len: 58, ang: 0.56, w: 14 },
      ]
      for (const f of fingers) {
        ctx.save()
        ctx.translate(f.x, f.y)
        ctx.rotate(f.ang)
        ctx.beginPath()
        ctx.roundRect(-f.w / 2, -f.len, f.w, f.len + 12, 9)
        ctx.fill()
        ctx.restore()
      }
      // Bloody stipple texture & drips
      for (let i = 0; i < 120; i++) {
        const px = 48 + Math.random() * 160
        const py = 24 + Math.random() * 210
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(92, 4, 6, 0.65)' : 'rgba(190, 20, 22, 0.45)'
        ctx.beginPath()
        ctx.arc(px, py, 1 + Math.random() * 3.5, 0, Math.PI * 2)
        ctx.fill()
      }
      // Gravity drips down from palm
      for (const dx of [98, 118, 140, 158]) {
        const h = 18 + Math.random() * 34
        ctx.fillStyle = 'rgba(120, 6, 10, 0.85)'
        ctx.fillRect(dx, 198, 3 + Math.random() * 3, h)
        ctx.beginPath()
        ctx.arc(dx + 2, 198 + h, 3.2, 0, Math.PI * 2)
        ctx.fill()
      }
    })
    tex = makeTex(c)
  } else if (key === 'bloodPool') {
    const c = makeCanvas(256, 256, (ctx) => {
      ctx.clearRect(0, 0, 256, 256)
      const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 115)
      g.addColorStop(0, 'rgba(68, 4, 6, 0.95)')
      g.addColorStop(0.5, 'rgba(115, 10, 12, 0.78)')
      g.addColorStop(0.82, 'rgba(130, 12, 14, 0.28)')
      g.addColorStop(1, 'rgba(90, 0, 0, 0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(128, 128, 118, 0, Math.PI * 2)
      ctx.fill()
      // Organic splatter drops around the pool
      for (let i = 0; i < 42; i++) {
        const a = Math.random() * Math.PI * 2
        const r = 45 + Math.random() * 72
        ctx.fillStyle = `rgba(${70 + Math.floor(Math.random() * 70)}, 6, 8, ${0.4 + Math.random() * 0.5})`
        ctx.beginPath()
        ctx.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2 + Math.random() * 8, 0, Math.PI * 2)
        ctx.fill()
      }
    })
    tex = makeTex(c)
  } else if (key.startsWith('msg:')) {
    const text = key.slice(4)
    const lines = text.split('\n')
    const c = makeCanvas(512, 256, (ctx) => {
      ctx.clearRect(0, 0, 512, 256)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const fontSize = lines.length >= 3 ? 58 : lines.length === 2 ? 68 : 78
      ctx.font = `700 ${fontSize}px Georgia, "Times New Roman", serif`
      const lineH = fontSize * 1.12
      const startY = 128 - ((lines.length - 1) * lineH) / 2
      lines.forEach((ln, i) => {
        const y = startY + i * lineH
        // Dark dried halo
        ctx.fillStyle = 'rgba(42, 0, 2, 0.9)'
        ctx.fillText(ln, 258, y + 3)
        // Bright blood-red stroke
        ctx.fillStyle = 'rgba(182, 18, 22, 0.96)'
        ctx.fillText(ln, 256, y)
        // Dripping blood streaks beneath random letters
        for (let k = 0; k < 6; k++) {
          const dx = 90 + Math.random() * 332
          const dh = 14 + Math.random() * 36
          ctx.fillStyle = 'rgba(130, 8, 12, 0.88)'
          ctx.fillRect(dx, y + fontSize * 0.34, 2.5 + Math.random() * 2.5, dh)
          ctx.beginPath()
          ctx.arc(dx + 1.5, y + fontSize * 0.34 + dh, 2.5, 0, Math.PI * 2)
          ctx.fill()
        }
      })
    })
    tex = makeTex(c)
  }

  if (tex) cache.set(key, tex)
  return tex
}
