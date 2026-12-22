import * as THREE from 'three'

// Soft toy shapes. A figure is described as a handful of overlapping balls,
// eggs and limbs; they melt together into one smooth skin (surface nets over
// a distance field), so there are no seams at the hips or the neck. Every
// part names the bone it hangs on, which gives the skin weights.

export function ball(bone, [x, y, z], r, more) {
  return { bone, kind: 0, x, y, z, r, wide: r, ...more }
}
export function egg(bone, [x, y, z], [rx, ry, rz], { tilt = 0, ...more } = {}) {
  return { bone, kind: 1, x, y, z, rx, ry, rz, c: Math.cos(tilt), s: Math.sin(tilt), wide: Math.max(rx, ry, rz), ...more }
}
// A capsule whose radius may change along its length.
export function limb(bone, [x, y, z], [x2, y2, z2], r, r2 = r, more) {
  const dx = x2 - x, dy = y2 - y, dz = z2 - z
  return { bone, kind: 2, x, y, z, dx, dy, dz, span: dx * dx + dy * dy + dz * dz, r, dr: r2 - r, wide: Math.max(r, r2), ...more }
}
// The same part on both sides of the body.
export function pair(make) {
  return [1, -1].flatMap((side) => make(side, side > 0 ? 'L' : 'R'))
}

function measure(p, x, y, z) {
  x -= p.x
  y -= p.y
  z -= p.z
  if (p.kind === 0) return Math.sqrt(x * x + y * y + z * z) - p.r
  if (p.kind === 2) {
    let t = (x * p.dx + y * p.dy + z * p.dz) / p.span
    t = t < 0 ? 0 : t > 1 ? 1 : t
    x -= p.dx * t
    y -= p.dy * t
    z -= p.dz * t
    return Math.sqrt(x * x + y * y + z * z) - p.r - p.dr * t
  }
  const u = (p.c * x + p.s * y) / p.rx, v = (p.c * y - p.s * x) / p.ry, w = z / p.rz
  const k0 = Math.sqrt(u * u + v * v + w * w)
  const k1 = Math.sqrt((u / p.rx) ** 2 + (v / p.ry) ** 2 + (w / p.rz) ** 2)
  return k1 ? k0 * (k0 - 1) / k1 : -p.wide
}

// `solids` melt together by `soft` metres, then `holes` are scooped out.
export function distanceField(solids, holes = [], soft = 0.12, edge = 0.05) {
  return (x, y, z, only = solids) => {
    let d = 1e3
    for (let i = 0; i < only.length; i++) {
      const p = only[i], e = measure(p, x, y, z), k = p.soft ?? soft
      const h = k - Math.abs(d - e)
      d = (d < e ? d : e) - (h > 0 ? h * h / (4 * k) : 0)
    }
    for (let i = 0; i < holes.length; i++) {
      const e = -measure(holes[i], x, y, z), h = edge - Math.abs(d - e)
      d = (d > e ? d : e) + (h > 0 ? h * h / (4 * edge) : 0)
    }
    return d
  }
}

// Builds a geometry with position, normal, color, skinIndex and skinWeight.
// `paint(point, normal, part, color, depth)` colours a point: `part` is the
// nearest one, `depth` how far a hole has cut below the original skin.
// A generator, so a big figure can be made a little in every frame.
export function* softShape({ solids, holes = [], soft = 0.12, edge, cell = 0.05, paint, bones, blend = 0.22 }) {
  const field = distanceField(solids, holes, soft, edge), whole = distanceField(solids, [], soft)
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
  for (const p of solids) {
    for (const t of p.kind === 2 ? [0, 1] : [0]) {
      const end = [p.x + (p.dx ?? 0) * t, p.y + (p.dy ?? 0) * t, p.z + (p.dz ?? 0) * t]
      for (let i = 0; i < 3; i++) {
        low[i] = Math.min(low[i], end[i] - p.wide - 2 * cell)
        high[i] = Math.max(high[i], end[i] + p.wide + 2 * cell)
      }
    }
  }
  const [nx, ny, nz] = low.map((v, i) => Math.ceil((high[i] - v) / cell) + 1)
  const layer = nx * ny
  const values = new Float32Array(layer * nz)
  // Most of the box is far from the skin: test a block at a time.
  const size = 5, reach = size * cell * 0.87
  for (let bk = 0; bk < nz; bk += size) {
    for (let bj = 0; bj < ny; bj += size) for (let bi = 0; bi < nx; bi += size) {
      const cx = low[0] + (bi + size / 2) * cell, cy = low[1] + (bj + size / 2) * cell, cz = low[2] + (bk + size / 2) * cell
      const middle = field(cx, cy, cz)
      const near = Math.abs(middle) < reach * 1.5 + soft * 0.5
      const only = near && solids.filter(p => measure(p, cx, cy, cz) < reach * 2 + soft + Math.max(0, middle))
      for (let k = bk; k < Math.min(nz, bk + size); k++) for (let j = bj; j < Math.min(ny, bj + size); j++) {
        for (let i = bi; i < Math.min(nx, bi + size); i++) {
          values[k * layer + j * nx + i] = near ? field(low[0] + i * cell, low[1] + j * cell, low[2] + k * cell, only) : middle
        }
      }
    }
    yield
  }

  const slots = new Int32Array(values.length).fill(-1)
  const position = [], index = []
  // The twelve edges of a cell, as pairs of its corners.
  const edges = []
  for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) edges.push([a, a | bit])
  const step = [0, 1, nx, nx + 1, layer, layer + 1, layer + nx, layer + nx + 1]
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const at = k * layer + j * nx + i
      let inside = 0
      for (let n = 0; n < 8; n++) if (values[at + step[n]] < 0) inside++
      if (!inside || inside === 8) continue
      let count = 0, x = 0, y = 0, z = 0
      for (const [a, b] of edges) {
        const va = values[at + step[a]], vb = values[at + step[b]]
        if (va < 0 === vb < 0) continue
        const t = va / (va - vb)
        x += (a & 1) + ((b & 1) - (a & 1)) * t
        y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t
        z += (a >> 2) + ((b >> 2) - (a >> 2)) * t
        count++
      }
      slots[at] = position.length / 3
      position.push(low[0] + (i + x / count) * cell, low[1] + (j + y / count) * cell, low[2] + (k + z / count) * cell)
    }
  }
  const axes = [[1, nx, layer], [nx, layer, 1], [layer, 1, nx]]
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const at = k * layer + j * nx + i, here = values[at] < 0
    for (const [along, u, v] of axes) {
      if (here === values[at + along] < 0) continue
      const a = slots[at - u - v], b = slots[at - v], c = slots[at], d = slots[at - u]
      if (here) index.push(a, b, c, a, c, d)
      else index.push(a, c, b, a, d, c)
    }
  }
  yield

  // Slide every point onto the true surface and take its normal from the field.
  const count = position.length / 3
  const normals = new Float32Array(count * 3), colors = new Float32Array(count * 3)
  const skinIndex = new Uint16Array(count * 4), skinWeight = new Float32Array(count * 4)
  const point = new THREE.Vector3(), normal = new THREE.Vector3(), color = new THREE.Color()
  const h = cell * 0.2, pull = new Float32Array(bones.length)
  let near
  function slope(value) {
    const { x, y, z } = point
    normal.set(field(x + h, y, z, near) - value, field(x, y + h, z, near) - value, field(x, y, z + h, near) - value)
    return normal.length() / h || 1
  }
  for (let i = 0; i < count; i++) {
    if (i % 150 === 149) yield
    point.fromArray(position, i * 3)
    near = solids.filter(p => measure(p, point.x, point.y, point.z) < 3 * cell + soft + blend)
    let value = field(point.x, point.y, point.z, near)
    const steep = slope(value)
    point.addScaledVector(normal.normalize(), -THREE.MathUtils.clamp(value / steep, -cell * 0.7, cell * 0.7))
    value = field(point.x, point.y, point.z, near)
    slope(value)
    normal.normalize()
    point.toArray(position, i * 3)
    normal.toArray(normals, i * 3)
    let part = near[0], least = Infinity
    for (const p of near) {
      const d = p.gap = measure(p, point.x, point.y, point.z)
      if (d < least) {
        least = d
        part = p
      }
    }
    color.setRGB(1, 1, 1)
    paint?.(point, normal, part, color, holes.length ? -whole(point.x, point.y, point.z, near) : 0)
    color.toArray(colors, i * 3)
    pull.fill(0)
    for (const p of near) {
      const w = Math.max(0, 1 - (p.gap - least) / blend), bone = bones.indexOf(p.bone)
      pull[bone] = Math.max(pull[bone], w * w)
    }
    let total = 0
    for (let n = 0; n < 4; n++) {
      let best = 0
      for (let b = 1; b < pull.length; b++) if (pull[b] > pull[best]) best = b
      skinIndex[i * 4 + n] = pull[best] ? best : 0
      skinWeight[i * 4 + n] = pull[best]
      total += pull[best]
      pull[best] = 0
    }
    for (let n = 0; n < 4; n++) skinWeight[i * 4 + n] /= total
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4))
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4))
  geometry.setIndex(index)
  return geometry
}
