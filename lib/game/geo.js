import * as THREE from 'three'

// World-space tiling for BoxGeometry: scales the 0..1 UVs of each face by the
// face's real dimensions so one shared material covers any box size.
export function tileBoxUV(geo, sx, sy, sz, tile = 2.4) {
  const uv = geo.attributes.uv
  if (!uv || uv.count < 24) return geo
  const dims = [
    [sz, sy], // +x
    [sz, sy], // -x
    [sx, sz], // +y
    [sx, sz], // -y
    [sx, sy], // +z
    [sx, sy], // -z
  ]
  for (let f = 0; f < 6; f++) {
    const [du, dv] = dims[f]
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i
      uv.setXY(idx, uv.getX(idx) * (du / tile), uv.getY(idx) * (dv / tile))
    }
  }
  uv.needsUpdate = true
  return geo
}

export function tiledBox(sx, sy, sz, tile = 2.4) {
  return tileBoxUV(new THREE.BoxGeometry(sx, sy, sz), sx, sy, sz, tile)
}

// World-space tiling for a PlaneGeometry(w, h).
export function tiledPlane(w, h, tile = 2.4) {
  const geo = new THREE.PlaneGeometry(w, h)
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * (w / tile), uv.getY(i) * (h / tile))
  }
  uv.needsUpdate = true
  return geo
}
