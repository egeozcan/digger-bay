import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeParts } from './batch-geometry.js'

// The site worker who climbs out of the cab. One skinned body, built from
// smooth swept surfaces over a small skeleton so knees and elbows bend
// without seams, with each garment as its own layer. Every material is a
// single draw. Fabric detail comes from small procedural normal maps that
// are generated once. Faces local +Z like the machines, about 1.9 m to the hat top.

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const TAU = Math.PI * 2
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const lerp = (a, b, t) => a + (b - a) * t
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
}

// ---------- Procedural textures (browser only) ----------
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
// Value noise that wraps every `period` cells, so texture tiles never seam.
function noise(x, y, period = 1e9) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy)
  const w = i => ((i % period) + period) % period
  const h = (a, b) => hash(w(a), w(b))
  return lerp(lerp(h(ix, iy), h(ix + 1, iy), ux), lerp(h(ix, iy + 1), h(ix + 1, iy + 1), ux), uy)
}
// Inputs are in [0, 1) texture space: `scale` must be a whole number of cells.
function fbm(u, v, octaves = 4, scale = 4) {
  let value = 0, a = 0.5, f = scale
  for (let i = 0; i < octaves; i++) { value += a * noise(u * f, v * f, f); f *= 2; a *= 0.5 }
  return value
}
const browser = typeof document !== 'undefined'
function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
// A tiling height field becomes a normal map, optionally with a matching color map.
function fabric(size, height, strength, color) {
  if (!browser) return {}
  const h = new Float32Array(size * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = height(x / size, y / size)
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)]
  const normalCanvas = makeCanvas(size, size)
  const ctx = normalCanvas.getContext('2d')
  const img = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * strength
    const ny = (at(x, y + 1) - at(x, y - 1)) * strength
    const len = Math.hypot(nx, ny, 1)
    const i = (y * size + x) * 4
    img.data[i] = (nx / len * 0.5 + 0.5) * 255
    img.data[i + 1] = (ny / len * 0.5 + 0.5) * 255
    img.data[i + 2] = (1 / len * 0.5 + 0.5) * 255
    img.data[i + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  const normalMap = new THREE.CanvasTexture(normalCanvas)
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping
  let map
  if (color) {
    const colorCanvas = makeCanvas(size, size)
    const cctx = colorCanvas.getContext('2d')
    const cimg = cctx.createImageData(size, size)
    const c = new THREE.Color()
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      color(x / size, y / size, at(x, y), c)
      c.convertLinearToSRGB()
      const i = (y * size + x) * 4
      cimg.data[i] = c.r * 255
      cimg.data[i + 1] = c.g * 255
      cimg.data[i + 2] = c.b * 255
      cimg.data[i + 3] = 255
    }
    cctx.putImageData(cimg, 0, 0)
    map = new THREE.CanvasTexture(colorCanvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.wrapS = map.wrapT = THREE.RepeatWrapping
  }
  return { normalMap, map }
}
const tile = (x, f) => (x * f) % 1

function buildTextures() {
  const denimBase = new THREE.Color('#2f4c7a'), denimLight = new THREE.Color('#6d8db8'), denimDark = new THREE.Color('#1e3357')
  const denim = fabric(128, (u, v) => {
    // 3/1 twill: diagonal ribs crossed by fine weft.
    const rib = 0.5 + 0.5 * Math.sin(TAU * (u * 32 + v * 32))
    const weft = 0.5 + 0.5 * Math.sin(TAU * v * 128)
    return rib * 0.85 + weft * 0.15
  }, 1.1, (u, v, h, c) => {
    // Slubby yarn: thread-scale streaks along the warp, tiling exactly.
    const slub = noise(u * 64, v * 64, 64) * 0.5 + noise(u * 16, v * 32, 16) * 0.5
    c.copy(denimDark).lerp(denimBase, 0.62 + 0.3 * h).lerp(denimLight, smooth(0.55, 0.95, slub) * 0.3)
  })
  const knit = fabric(64, (u, v) => {
    const row = tile(v, 16)
    const col = tile(u + (row < 0.5 ? 0 : 0.5 / 16), 16)
    return Math.sin(Math.PI * col) * Math.sin(Math.PI * row) + fbm(u, v, 2, 32) * 0.15
  }, 1.6)
  const mesh = fabric(64, (u, v) => {
    const cu = tile(u, 12) - 0.5, cv = tile(v + (Math.floor(u * 12) % 2) * 0.5 / 12, 12) - 0.5
    return smooth(0.18, 0.34, Math.hypot(cu, cv))
  }, 2.4)
  const leather = fabric(128, (u, v) => {
    const cell = Math.abs(noise(u * 40, v * 40, 40) - 0.5) * 2
    return fbm(u, v, 3, 8) * 0.5 + smooth(0.0, 0.25, cell) * 0.5
  }, 1.8, (u, v, h, c) => c.set('#7a4a2a').lerp(new THREE.Color('#3f2414'), (1 - h) * 0.45 + fbm(u, v, 3, 4) * 0.2))
  const suede = fabric(64, (u, v) => fbm(u, v, 3, 16), 1.4,
    (_u, _v, h, c) => c.set('#d8b064').lerp(new THREE.Color('#9b7136'), (1 - h) * 0.55))
  const hair = fabric(128, (u, v) => {
    const warp = fbm(u, v, 2, 2) * 0.15
    return noise((u + warp) * 64, v * 3, 64) * 0.6 + noise((u + warp) * 128, v * 6, 128) * 0.4
  }, 0.9, (_u, _v, h, c) => c.set('#4a2e1b').lerp(new THREE.Color('#7a5030'), h * 0.35))
  // Hard-hat shell: dents and scratches, with grime collecting low on the dome.
  const scratch = (u, v) => {
    const a = hash(Math.floor(u * 24), Math.floor(v * 6))
    const d = Math.abs(((u * 24) % 1) - 0.5 + (((v * 6) % 1) - 0.5) * (a - 0.5) * 1.6)
    return a > 0.72 ? smooth(0.05, 0.0, d) : 0
  }
  const shell = fabric(128, (u, v) => fbm(u, v, 4, 4) * 0.2 - scratch(u, v) * 0.25, 1.6, (u, v, _h, c) => {
    const grime = smooth(0.5, 0.75, fbm(u + 0.3, v, 4, 4)) * (0.5 + 0.5 * smooth(0.6, 0.0, v))
    c.setRGB(1, 1, 1).lerp(new THREE.Color(0.55, 0.45, 0.32), grime * 0.55)
    c.lerp(new THREE.Color(1.25, 1.18, 1.05), scratch(u, v) * 0.6)
  })
  return { denim, knit, mesh, leather, suede, hair, shell }
}

// The face is painted once on the head's spherical UVs: blush, a faint
// stubble shadow along the jaw and soft shading around the eyes.
function paintFace(dirOf) {
  if (!browser) return null
  const w = 512, h = 256
  const canvas = makeCanvas(w, h)
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(w, h)
  const base = new THREE.Color('#e3a982'), blush = new THREE.Color('#e5826c'), stubble = new THREE.Color('#957c74')
  const shade = new THREE.Color('#b9775a'), c = new THREE.Color(), d = new THREE.Vector3()
  const near = (dir, x, y, z, r) => Math.exp(-dir.distanceToSquared(d.set(x, y, z).normalize()) / (r * r))
  const dir = new THREE.Vector3()
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    dirOf(x / w, 1 - y / h, dir)
    c.copy(base)
    const cheeks = near(dir, 0.55, -0.25, 0.8, 0.28) + near(dir, -0.55, -0.25, 0.8, 0.28)
    c.lerp(blush, Math.min(0.6, cheeks * 0.6))
    c.lerp(blush, near(dir, 0, -0.05, 1, 0.18) * 0.25)
    const jaw = smooth(-0.15, -0.5, dir.y) * smooth(-0.4, 0.2, dir.z) * (1 - near(dir, 0, -0.35, 0.95, 0.2) * 0.4)
    c.lerp(stubble, jaw * 0.32)
    const sockets = near(dir, 0.4, 0.1, 0.91, 0.16) + near(dir, -0.4, 0.1, 0.91, 0.16)
    c.lerp(shade, Math.min(0.3, sockets * 0.3))
    // Paint the planes of the nose so it reads even in flat front light.
    const noseSides = near(dir, 0.13, -0.02, 0.99, 0.06) + near(dir, -0.13, -0.02, 0.99, 0.06)
    c.lerp(shade, Math.min(0.45, noseSides * 0.45))
    c.lerp(shade, near(dir, 0, -0.24, 0.97, 0.06) * 0.55)
    c.lerp(new THREE.Color('#5a2a1c'), near(dir, 0.075, -0.19, 0.98, 0.028) * 0.8 + near(dir, -0.075, -0.19, 0.98, 0.028) * 0.8)
    c.lerp(blush, near(dir, 0, -0.1, 1, 0.1) * 0.6)
    c.lerp(shade, Math.min(0.5, (near(dir, 0.16, -0.4, 0.92, 0.1) + near(dir, -0.16, -0.4, 0.92, 0.1) + near(dir, 0, -0.38, 0.95, 0.1)) * 0.4))
        c.convertLinearToSRGB()
    const i = (y * w + x) * 4
    img.data[i] = c.r * 255
    img.data[i + 1] = c.g * 255
    img.data[i + 2] = c.b * 255
    img.data[i + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function paintEye() {
  if (!browser) return null
  // The pole faces forward: rows run from the pupil out to the white.
  const canvas = makeCanvas(4, 128)
  const ctx = canvas.getContext('2d')
  const g = ctx.createLinearGradient(0, 0, 0, 128)
  g.addColorStop(0, '#0b0806')
  g.addColorStop(0.085, '#0b0806')
  g.addColorStop(0.095, '#3b2613')
  g.addColorStop(0.14, '#7a5a2e')
  g.addColorStop(0.17, '#4f3a1c')
  g.addColorStop(0.182, '#2a1c10')
  g.addColorStop(0.196, '#f6f2ea')
  g.addColorStop(1, '#e9ddd2')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 4, 128)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

// ---------- Geometry ----------
const boneNames = ['hips', 'spine', 'chest', 'neck', 'head',
  'upperLegL', 'lowerLegL', 'footL', 'upperLegR', 'lowerLegR', 'footR',
  'upperArmL', 'lowerArmL', 'handL', 'upperArmR', 'lowerArmR', 'handR']
const B = Object.fromEntries(boneNames.map((n, i) => [n, i]))
const side = s => (s > 0 ? 'L' : 'R')

function skinAttributes(geometry, weightsOf) {
  const count = geometry.attributes.position.count
  const index = new Uint16Array(count * 4), weight = new Float32Array(count * 4)
  const p = new THREE.Vector3()
  for (let i = 0; i < count; i++) {
    p.fromBufferAttribute(geometry.attributes.position, i)
    const w = weightsOf(p, i).slice().sort((a, b) => b[1] - a[1]).slice(0, 4)
    const total = w.reduce((s, [, x]) => s + x, 0) || 1
    w.forEach(([bone, x], k) => {
      index[i * 4 + k] = bone
      weight[i * 4 + k] = x / total
    })
  }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4))
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4))
  return geometry
}
function clean(geometry) {
  for (const name of Object.keys(geometry.attributes)) {
    if (!['position', 'normal', 'uv', 'skinIndex', 'skinWeight', 'color', 'dust'].includes(name)) geometry.deleteAttribute(name)
  }
  if (!geometry.attributes.dust) {
    geometry.setAttribute('dust', new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count), 1))
  }
  if (!geometry.attributes.color) {
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 3).fill(1), 3))
  }
  if (!geometry.attributes.uv) {
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2))
  }
  return geometry
}
function blendWeights(a, b, t) {
  const map = new Map()
  for (const [bone, w] of a) map.set(bone, (map.get(bone) ?? 0) + w * (1 - t))
  for (const [bone, w] of b) map.set(bone, (map.get(bone) ?? 0) + w * t)
  return [...map]
}

// Sweep an elliptical section along a smooth path. Each control point has
// radii [across, depth] and bone weights. `theta` can leave a gap (vest front).
function sweep({ points, radii, weights, radial = 18, steps = 5, theta = [0, TAU], ref = V(0, 0, 1),
  capStart = false, capEnd = false, closed = false, shape, uvScale = 1, capDepth = 1 }) {
  const pts = points.map(p => (p.isVector3 ? p.clone() : V(...p)))
  if (closed) {
    pts.push(pts[0].clone())
    radii = [...radii, radii[0]]
    weights = [...weights, weights[0]]
  }
  const curve = new THREE.CatmullRomCurve3(closed ? pts.slice(0, -1) : pts, closed, 'centripetal')
  const count = pts.length
  const rings = []
  const total = (count - 1) * steps
  const get = (arr, i) => arr[Math.max(0, Math.min(arr.length - 1, i))]
  let length = 0, prev
  for (let k = 0; k <= total; k++) {
    const t = k / total
    const f = t * (count - 1), i = Math.min(count - 2, Math.floor(f)), a = f - i
    const rx = Math.max(0.0005, catmull(get(radii, i - 1)[0], radii[i][0], radii[i + 1][0], get(radii, i + 2)[0], a))
    const rz = Math.max(0.0005, catmull(get(radii, i - 1)[1], radii[i][1], radii[i + 1][1], get(radii, i + 2)[1], a))
    const c = curve.getPoint(closed ? t % 1 : t)
    const T = curve.getTangent(closed ? t % 1 : t)
    if (prev) length += c.distanceTo(prev)
    prev = c
    rings.push({ c, T, rx, rz, w: blendWeights(weights[i], weights[i + 1], smooth(0, 1, a)), v: length, t })
  }
  function cap(end, dir) {
    const r = rings[end === 0 ? 0 : rings.length - 1]
    const extra = []
    const depth = Math.min(r.rx, r.rz) * capDepth
    for (let k = 1; k <= 5; k++) {
      const ang = (k / 5) * Math.PI / 2
      extra.push({ ...r, c: r.c.clone().addScaledVector(r.T, dir * depth * Math.sin(ang)),
        rx: r.rx * Math.max(0.001, Math.cos(ang)), rz: r.rz * Math.max(0.001, Math.cos(ang)), v: r.v + dir * depth * Math.sin(ang) })
    }
    return extra
  }
  const all = [...(capStart ? cap(0, -1).reverse() : []), ...rings, ...(capEnd ? cap(1, 1) : [])]
  const cols = radial + 1
  const position = [], uv = [], skin = []
  const N = new THREE.Vector3(), Bv = new THREE.Vector3(), p = new THREE.Vector3()
  const perimeter = Math.PI * (rings[0].rx + rings[0].rz) * (theta[1] - theta[0]) / TAU
  for (const ring of all) {
    N.copy(ref).addScaledVector(ring.T, -ref.dot(ring.T))
    if (N.lengthSq() < 1e-8) N.set(1, 0, 0).addScaledVector(ring.T, -ring.T.x)
    N.normalize()
    Bv.crossVectors(ring.T, N).normalize()
    for (let j = 0; j < cols; j++) {
      const th = theta[0] + (theta[1] - theta[0]) * j / radial
      const m = shape ? shape(th, ring.t, ring.c) : 1
      p.copy(ring.c).addScaledVector(N, Math.cos(th) * ring.rz * m).addScaledVector(Bv, Math.sin(th) * ring.rx * m)
      position.push(p.x, p.y, p.z)
      uv.push(j / radial * perimeter * uvScale, ring.v * uvScale)
      skin.push(ring.w)
    }
  }
  const index = []
  for (let k = 0; k < all.length - 1; k++) for (let j = 0; j < radial; j++) {
    const a = k * cols + j, b = (k + 1) * cols + j, c = b + 1, d = a + 1
    index.push(a, b, d, b, c, d)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  // Face outward: compare a middle quad's normal with its radial direction.
  const k = Math.floor(all.length / 2), j = Math.floor(radial / 2)
  const vert = i => V(position[i * 3], position[i * 3 + 1], position[i * 3 + 2])
  const pa = vert(k * cols + j), pb = vert((k + 1) * cols + j), pd = vert(k * cols + j + 1)
  const normal = new THREE.Vector3().crossVectors(pb.clone().sub(pa), pd.clone().sub(pa))
  if (normal.dot(pa.clone().sub(all[k].c)) < 0) {
    for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]]
  }
  g.setIndex(index)
  g.computeVertexNormals()
  // Smooth the UV seam of full tubes.
  if (theta[1] - theta[0] >= TAU - 1e-6) {
    const nrm = g.attributes.normal
    for (let r = 0; r < all.length; r++) {
      const a = r * cols, b = a + radial
      const x = nrm.getX(a) + nrm.getX(b), y = nrm.getY(a) + nrm.getY(b), z = nrm.getZ(a) + nrm.getZ(b)
      const l = Math.hypot(x, y, z) || 1
      nrm.setXYZ(a, x / l, y / l, z / l)
      nrm.setXYZ(b, x / l, y / l, z / l)
    }
  }
  return skinAttributes(g, (_, i) => skin[i])
}

function rigid(geometry, bone, { position = V(0, 0, 0), rotation = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const m = new THREE.Matrix4().compose(position, new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), V(...scale))
  geometry.applyMatrix4(m)
  clean(geometry)
  const w = Array.isArray(bone) ? bone : [[bone, 1]]
  return skinAttributes(geometry, () => w)
}

// Loft rounded-rectangle sections along +z. `at(u)` gives each section's z,
// half width, bottom and top; `round` sets how boxy the sides are and
// `flat` how flat the underside stays. Ends close with a fan.
function loft({ rings, radial, at, tint }) {
  const pos = [], col = [], uv = [], idx = []
  const se = (v, k) => Math.sign(v) * Math.abs(v) ** k
  for (let i = 0; i <= rings; i++) {
    const u = i / rings, { z, w, bottom, top, round, flat } = at(u)
    const mid = (bottom + top) / 2, half = (top - bottom) / 2
    const c = tint ? tint(u) : 1
    for (let j = 0; j < radial; j++) {
      const a = j / radial * TAU, sn = Math.sin(a)
      pos.push(w * se(Math.cos(a), round), mid + half * se(sn, sn < 0 ? flat : round), z)
      col.push(c, c, c)
      uv.push(j / radial * 4, u * 3)
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < radial; j++) {
    const a = i * radial + j, b = i * radial + (j + 1) % radial
    idx.push(a, b, a + radial, b, b + radial, a + radial)
  }
  for (const [ring, flip] of [[0, true], [rings, false]]) {
    const centre = pos.length / 3, { z, bottom, top } = at(ring / rings)
    pos.push(0, (bottom + top) / 2, z)
    col.push(...col.slice(ring * radial * 3, ring * radial * 3 + 3))
    uv.push(0, 0)
    for (let j = 0; j < radial; j++) {
      const a = ring * radial + j, b = ring * radial + (j + 1) % radial
      flip ? idx.push(centre, b, a) : idx.push(centre, a, b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function createWalkerFigure() {
  const tex = browser ? buildTextures() : {}
  const rep = (t, r) => {
    if (!t) return null
    const c = t.clone()
    c.repeat.set(r, r)
    c.needsUpdate = true
    return c
  }
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...o })
  const materials = {
    skin: new THREE.MeshPhysicalMaterial({ color: '#e3a67d', roughness: 0.55, sheen: 0.4, sheenColor: '#ff9f80', sheenRoughness: 0.55, emissive: '#5a1d0c', emissiveIntensity: 0.18 }),
    face: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.52, sheen: 0.4, sheenColor: '#ff9f80', sheenRoughness: 0.55, emissive: '#5a1d0c', emissiveIntensity: 0.18 }),
    shirt: std({ color: '#4a7b83', roughness: 0.97, envMapIntensity: 0.6, normalMap: rep(tex.knit?.normalMap, 30), normalScale: new THREE.Vector2(0.5, 0.5), side: THREE.DoubleSide }),
    vest: std({ color: '#ff7f10', roughness: 0.6, normalMap: rep(tex.mesh?.normalMap, 18), normalScale: new THREE.Vector2(0.7, 0.7), side: THREE.DoubleSide,
      emissive: '#ff5a00', emissiveIntensity: 0.12 }),
    reflective: new THREE.MeshPhysicalMaterial({ color: '#b9bec0', roughness: 0.5, metalness: 0.2, clearcoat: 0.2, sheen: 0.4, sheenColor: '#ffffff', emissive: '#4a5053', emissiveIntensity: 0.3 }),
    trim: std({ color: '#3b3a3d', roughness: 0.85, side: THREE.DoubleSide }),
    denim: std({ color: tex.denim ? '#c4ccdc' : '#355276', map: rep(tex.denim?.map, 9), normalMap: rep(tex.denim?.normalMap, 9), normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.9 }),
    stitch: std({ color: '#b98a4a', roughness: 0.8 }),
    leather: std({ color: tex.leather ? '#ffffff' : '#6b4126', map: rep(tex.leather?.map, 6), normalMap: rep(tex.leather?.normalMap, 6), normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.55 }),
    sole: std({ color: '#4a3e33', roughness: 0.9 }),
    glove: std({ color: tex.suede ? '#d6ae86' : '#d9b56d', map: rep(tex.suede?.map, 14), normalMap: rep(tex.suede?.normalMap, 14), roughness: 0.95 }),
    hat: new THREE.MeshPhysicalMaterial({ color: '#ffb000', map: rep(tex.shell?.map, 3), roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.2,
      normalMap: rep(tex.shell?.normalMap, 3), normalScale: new THREE.Vector2(0.45, 0.45), side: THREE.DoubleSide }),
    hair: std({ color: tex.hair ? '#ffffff' : '#4a2e1b', map: rep(tex.hair?.map, 12), normalMap: rep(tex.hair?.normalMap, 12), normalScale: new THREE.Vector2(0.3, 0.3),
      roughness: 0.95, envMapIntensity: 0.25 }),
    eye: new THREE.MeshPhysicalMaterial({ map: paintEye(), roughness: 0.4, clearcoat: 0.25, clearcoatRoughness: 0.3, envMapIntensity: 0.25 }),
    metal: std({ color: '#c9b27a', roughness: 0.3, metalness: 0.85 }),
    lips: std({ color: '#a4584c', roughness: 0.5 }),
    wood: std({ color: '#b5864f', roughness: 0.75 }),
    green: std({ color: '#25a35a', roughness: 0.5 }),
    glint: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  }
  // Vertex colors carry baked occlusion and tints. A cool fresnel rim
  // separates the figure from the sand, as in stylized game shading.
  for (const [name, m] of Object.entries(materials)) {
    if (name === 'glint') continue
    m.vertexColors = true
    if (name === 'eye') continue
    const strength = name === 'face' || name === 'skin' ? 0.4 : name === 'hair' ? 0.06 : name === 'reflective' ? 0.7 : 0.32
    // A baked dust amount blends the albedo toward the site's sand colour.
    m.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', 'attribute float dust;\nvarying float vDust;\n#include <common>')
        .replace('#include <begin_vertex>', 'vDust = dust;\n#include <begin_vertex>')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', 'varying float vDust;\n#include <common>')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.5, 0.36), vDust);')
        .replace('#include <opaque_fragment>',
          `outgoingLight += vec3(0.62, 0.8, 1.0) * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 4.0) * ${strength.toFixed(2)};
          #include <opaque_fragment>`)
    }
    m.customProgramCacheKey = () => 'walker-dust-rim-' + strength
  }
  const parts = Object.fromEntries(Object.keys(materials).map(k => [k, []]))
  const add = (material, geometry, tint = 1) => {
    clean(geometry)
    if (tint !== 1) {
      const c = geometry.attributes.color
      for (let i = 0; i < c.array.length; i++) c.array[i] *= tint
    }
    parts[material].push(geometry)
  }

  // ---- Skeleton (bind pose: standing, arms relaxed at the sides) ----
  const bonePos = {
    hips: V(0, 0.95, 0), spine: V(0, 1.07, 0), chest: V(0, 1.24, 0), neck: V(0, 1.49, 0.005), head: V(0, 1.575, 0.01),
  }
  for (const s of [1, -1]) {
    bonePos['upperLeg' + side(s)] = V(s * 0.095, 0.93, 0)
    bonePos['lowerLeg' + side(s)] = V(s * 0.098, 0.51, 0.012)
    bonePos['foot' + side(s)] = V(s * 0.1, 0.105, -0.005)
    bonePos['upperArm' + side(s)] = V(s * 0.195, 1.445, -0.012)
    bonePos['lowerArm' + side(s)] = V(s * 0.232, 1.175, -0.03)
    bonePos['hand' + side(s)] = V(s * 0.25, 0.935, -0.005)
  }
  const parent = {
    spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
    upperLegL: 'hips', lowerLegL: 'upperLegL', footL: 'lowerLegL', upperLegR: 'hips', lowerLegR: 'upperLegR', footR: 'lowerLegR',
    upperArmL: 'chest', lowerArmL: 'upperArmL', handL: 'lowerArmL', upperArmR: 'chest', lowerArmR: 'upperArmR', handR: 'lowerArmR',
  }
  const bones = boneNames.map(name => {
    const b = new THREE.Bone()
    b.name = name
    return b
  })
  for (const [i, name] of boneNames.entries()) {
    const b = bones[i]
    if (parent[name]) {
      bones[B[parent[name]]].add(b)
      b.position.copy(bonePos[name]).sub(bonePos[parent[name]])
    } else b.position.copy(bonePos[name])
  }

  // ---- Torso shirt ----
  const torso = [
    [0.86, 0.15, 0.104, 0], [0.92, 0.157, 0.107, 0], [1.0, 0.151, 0.103, 0.005], [1.1, 0.159, 0.108, 0.008],
    [1.22, 0.177, 0.118, 0.01], [1.33, 0.19, 0.117, 0.006], [1.41, 0.188, 0.105, -0.004], [1.47, 0.168, 0.094, -0.008],
    [1.51, 0.1, 0.074, -0.004], [1.535, 0.058, 0.054, 0],
  ]
  function section(y) {
    let i = 0
    while (i < torso.length - 2 && torso[i + 1][0] < y) i++
    const a = Math.min(1, Math.max(0, (y - torso[i][0]) / (torso[i + 1][0] - torso[i][0])))
    const g = k => catmull(torso[Math.max(0, i - 1)][k], torso[i][k], torso[i + 1][k], torso[Math.min(torso.length - 1, i + 2)][k], a)
    return { rx: g(1), rz: g(2), z: g(3) }
  }
  const torsoWeights = y => {
    if (y < 0.98) return [[B.hips, 1]]
    if (y < 1.12) return blendWeights([[B.hips, 1]], [[B.spine, 1]], smooth(0.98, 1.12, y))
    if (y < 1.3) return blendWeights([[B.spine, 1]], [[B.chest, 1]], smooth(1.12, 1.3, y))
    return blendWeights([[B.chest, 1]], [[B.neck, 1]], smooth(1.49, 1.56, y) * 0.5)
  }
  // A garment shell following the torso between two heights.
  function shell(y0, y1, offset, { theta, rings = 10, radial = 28, capEnd = false, capStart = false, uvScale = 1, shape, capDepth } = {}) {
    const points = [], radii = [], weights = []
    for (let i = 0; i <= rings; i++) {
      const y = lerp(y0, y1, i / rings)
      const s = section(y)
      points.push(V(0, y, s.z))
      radii.push([s.rx + offset, s.rz + offset])
      weights.push(torsoWeights(y))
    }
    return sweep({ points, radii, weights, radial, steps: 2, theta, capEnd, capStart, uvScale, shape, capDepth })
  }
  function surface(y, th, offset = 0) {
    const s = section(y)
    return V(Math.sin(th) * (s.rx + offset), y, s.z + Math.cos(th) * (s.rz + offset))
  }
  // Tucked-in folds bunch above the belt.
  add('shirt', shell(0.9, 1.535, 0, { rings: 22, radial: 40, capEnd: true,
    shape: (th, _t, c) => 1 + 0.035 * Math.abs(Math.sin(th * 6 + Math.sin(th * 3))) * smooth(0.99, 1.03, c.y) * smooth(1.12, 1.04, c.y) }))
  // Buttons in the narrow front opening of the vest.
  for (let i = 0; i < 5; i++) {
    const y = 1.03 + i * 0.1
    add('metal', rigid(new THREE.SphereGeometry(0.0085, 10, 6), torsoWeights(y)[0][0], { position: surface(y, 0, 0.004), scale: [1, 1, 0.55] }))
  }
  // Ribbed crew neckline rolled around the base of the neck.
  {
    const ring = Array.from({ length: 16 }, (_, i) => {
      const a = i / 16 * TAU
      return V(Math.sin(a) * 0.066, 1.515 - 0.01 * Math.cos(a), 0.004 + Math.cos(a) * 0.062)
    })
    add('shirt', sweep({ points: ring, radii: ring.map(() => [0.011, 0.011]), weights: ring.map(() => [[B.chest, 0.75], [B.neck, 0.25]]),
      closed: true, radial: 10, steps: 3, ref: V(0, 1, 0) }), 0.92)
  }

  // ---- Hi-vis vest ----
  const gap = 0.11, vestTheta = [gap, TAU - gap]
  add('vest', shell(0.965, 1.37, 0.014, { theta: vestTheta, rings: 10, radial: 30 }))
  add('vest', shell(0.965, 1.37, 0.007, { theta: vestTheta, rings: 6, radial: 24 }), 0.5)
  for (const [a, b] of [[1.055, 1.1], [1.165, 1.21]]) {
    add('reflective', shell(a, b, 0.019, { theta: vestTheta, rings: 3, radial: 30, shape: (_th, t) => 1 + 0.012 * Math.sin(t * Math.PI) }))
  }
  // Dark binding around the hem, the top edge and the front opening.
  const edge = (y, th, off = 0.016) => surface(y, th, off)
  for (const y of [0.965, 1.37]) {
    const pts = Array.from({ length: 13 }, (_, i) => edge(y, lerp(gap, TAU - gap, i / 12)))
    add('trim', sweep({ points: pts, radii: pts.map(() => [0.0085, 0.0085]), weights: pts.map(() => torsoWeights(y)), radial: 6, steps: 3, ref: V(0, 1, 0) }))
  }
  for (const th of [gap, -gap]) {
    const ys = [0.965, 1.1, 1.24, 1.37]
    add('trim', sweep({ points: ys.map(y => edge(y, th, 0.012)), radii: ys.map(() => [0.0085, 0.0085]), weights: ys.map(torsoWeights), radial: 6, steps: 4 }))
  }
  for (const s of [1, -1]) {
    // Shoulder straps carry a reflective stripe over to the back.
    const strap = [V(s * 0.1, 1.35, 0.122), V(s * 0.118, 1.46, 0.085), V(s * 0.12, 1.515, -0.004), V(s * 0.118, 1.46, -0.094), V(s * 0.1, 1.35, -0.12)]
    const outward = (p, d) => {
      const s2 = section(p.y)
      return p.clone().add(V(p.x * 0.3, Math.max(0, p.y - 1.44) * 1.4, p.z - s2.z).normalize().multiplyScalar(d))
    }
    const w = strap.map(() => [[B.chest, 1]])
    add('vest', sweep({ points: strap, radii: strap.map(() => [0.006, 0.05]), weights: w, ref: V(1, 0, 0), radial: 12, steps: 5 }))
    add('reflective', sweep({ points: strap.map(p => outward(p, 0.006)), radii: strap.map(() => [0.003, 0.021]), weights: w, ref: V(1, 0, 0), radial: 10, steps: 5 }))
    // Vertical stripes down the front and back panels.
    for (const back of [0, 1]) {
      const th = back ? Math.PI - s * 0.5 : s * 0.52
      const ys = [0.975, 1.1, 1.22, 1.35]
      const flat = V(Math.cos(th), 0, -Math.sin(th))
      add('reflective', sweep({ points: ys.map(y => surface(y, th, 0.019)), radii: ys.map(() => [0.003, 0.02]),
        weights: ys.map(torsoWeights), ref: flat, radial: 8, steps: 3 }))
    }
    // Lower pockets with flaps.
    const th = s * 0.95
    add('vest', rigid(new RoundedBoxGeometry(0.08, 0.075, 0.014, 2, 0.005), B.spine, { position: surface(1.035, th, 0.018), rotation: [0, th, 0] }))
    add('vest', rigid(new RoundedBoxGeometry(0.084, 0.024, 0.016, 2, 0.006), B.spine, { position: surface(1.075, th, 0.023), rotation: [0.25, th, 0] }), 0.78)
    add('stitch', rigid(new THREE.BoxGeometry(0.078, 0.002, 0.002), B.spine, { position: surface(1.064, th, 0.032), rotation: [0, th, 0] }), 0.6)
  }
  // A pen in the chest pocket.
  add('vest', rigid(new RoundedBoxGeometry(0.07, 0.06, 0.012, 2, 0.004), B.chest, { position: surface(1.29, -0.62, 0.02), rotation: [0, -0.62, 0] }), 0.82)
  add('metal', rigid(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 6), B.chest, { position: surface(1.33, -0.55, 0.026) }))

  // ---- Arms, sleeves and gloves ----
  for (const s of [1, -1]) {
    const S = side(s), up = B['upperArm' + S], low = B['lowerArm' + S], hand = B['hand' + S]
    add('skin', sweep({
      points: [V(s * 0.172, 1.45, -0.012), V(s * 0.205, 1.39, -0.015), V(s * 0.22, 1.28, -0.022), V(s * 0.232, 1.175, -0.03),
        V(s * 0.24, 1.06, -0.02), V(s * 0.248, 0.975, -0.01), V(s * 0.25, 0.935, -0.005)],
      radii: [[0.06, 0.06], [0.06, 0.06], [0.056, 0.058], [0.043, 0.045], [0.052, 0.056], [0.043, 0.041], [0.04, 0.037]],
      weights: [[[B.chest, 0.3], [up, 0.7]], [[up, 1]], [[up, 1]], [[up, 0.5], [low, 0.5]], [[low, 1]], [[low, 1]], [[low, 0.5], [hand, 0.5]]],
      radial: 16, steps: 5, capStart: true,
    }))
    add('shirt', sweep({
      points: [V(s * 0.16, 1.475, -0.012), V(s * 0.205, 1.405, -0.015), V(s * 0.222, 1.3, -0.02), V(s * 0.226, 1.245, -0.023)],
      radii: [[0.06, 0.064], [0.066, 0.066], [0.069, 0.069], [0.076, 0.076]],
      weights: [[[B.chest, 0.5], [up, 0.5]], [[up, 1]], [[up, 1]], [[up, 1]]], radial: 20, steps: 4, capStart: true,
    }))
    // Turned-up sleeve hem.
    add('shirt', sweep({ points: [V(s * 0.224, 1.27, -0.021), V(s * 0.227, 1.24, -0.023)], radii: [[0.077, 0.077], [0.079, 0.079]],
      weights: [[[up, 1]], [[up, 1]]], radial: 20, steps: 2 }))
    // Glove, built in a hand frame: fingers hang down, the palm faces the hip.
    const W = bonePos['hand' + S]
    const at = (x, y, z) => V(W.x + s * x, W.y + y, W.z + z)
    add('glove', sweep({ points: [at(0, 0.02, 0), at(0, -0.03, 0.002)], radii: [[0.039, 0.036], [0.036, 0.034]],
      weights: [[[hand, 1]], [[hand, 1]]], radial: 16, steps: 2 }))
    add('glove', rigid(new RoundedBoxGeometry(0.032, 0.085, 0.078, 3, 0.014), hand, { position: at(0, -0.068, 0.004) }))
    const lengths = [0.05, 0.056, 0.053, 0.043]
    lengths.forEach((L, i) => {
      const z = 0.029 - i * 0.0195
      add('glove', sweep({ points: [at(0.002, -0.1, z), at(-0.016, -0.1 - L * 0.45, z), at(-0.055, -0.1 - L * 0.55, z + 0.002)],
        radii: [[0.0102, 0.0098], [0.0095, 0.009], [0.0085, 0.008]], weights: [[[hand, 1]], [[hand, 1]], [[hand, 1]]],
        radial: 10, steps: 3, capEnd: true, ref: V(s, 0, 0) }))
    })
    add('glove', sweep({ points: [at(-0.008, -0.035, 0.032), at(-0.016, -0.065, 0.05), at(-0.022, -0.092, 0.052)],
      radii: [[0.013, 0.012], [0.011, 0.0105], [0.0095, 0.009]], weights: [[[hand, 1]], [[hand, 1]], [[hand, 1]]],
      radial: 10, steps: 3, capEnd: true, capStart: true, ref: V(s, 0, 0) }))
    add('trim', rigid(new RoundedBoxGeometry(0.008, 0.026, 0.07, 1, 0.003), hand, { position: at(0.019, -0.018, 0.002) }))
    add('stitch', rigid(new THREE.BoxGeometry(0.002, 0.06, 0.002), hand, { position: at(0.017, -0.07, 0.012) }))
    add('stitch', rigid(new THREE.BoxGeometry(0.002, 0.06, 0.002), hand, { position: at(0.017, -0.07, -0.012) }))
  }

  // ---- Jeans, belt and tools ----
  add('denim', shell(0.82, 1.0, 0.012, { rings: 8, radial: 30, capStart: true, capDepth: 0.35 }))
  add('denim', shell(0.975, 1.0, 0.017, { rings: 2, radial: 30 }))
  add('leather', shell(0.982, 1.018, 0.022, { rings: 2, radial: 32 }))
  add('metal', rigid(new RoundedBoxGeometry(0.058, 0.044, 0.012, 2, 0.006), B.hips, { position: surface(1.0, 0, 0.03) }))
  add('leather', rigid(new RoundedBoxGeometry(0.034, 0.024, 0.008, 1, 0.003), B.hips, { position: surface(1.0, 0, 0.037) }))
  for (const th of [0.7, -0.7, 1.75, -1.75, Math.PI]) {
    add('denim', rigid(new RoundedBoxGeometry(0.014, 0.05, 0.008, 1, 0.003), B.hips, { position: surface(0.995, th, 0.031), rotation: [0, th, 0] }))
  }
  for (const s of [1, -1]) {
    const th = Math.PI - s * 0.42
    add('denim', rigid(new RoundedBoxGeometry(0.075, 0.08, 0.006, 2, 0.006), B.hips, { position: surface(0.91, th, 0.014), rotation: [0, th, 0] }))
    add('stitch', rigid(new THREE.BoxGeometry(0.06, 0.002, 0.002), B.hips, { position: surface(0.94, th, 0.019), rotation: [0, th, 0] }))
  }
  // Tool pouch with a hammer on the right hip, tape measure on the left.
  {
    const th = -1.45
    add('leather', rigid(new RoundedBoxGeometry(0.11, 0.14, 0.055, 2, 0.012), B.hips, { position: surface(0.93, th, 0.05), rotation: [0, th, 0] }))
    add('leather', rigid(new RoundedBoxGeometry(0.115, 0.04, 0.06, 2, 0.01), B.hips, { position: surface(1.0, th, 0.052), rotation: [0, th, 0] }))
    for (const dz of [-0.035, 0.035]) {
      const p = surface(0.99, th, 0.083)
      p.x += dz * Math.sin(th + Math.PI / 2)
      p.z += dz * Math.cos(th + Math.PI / 2)
      add('metal', rigid(new THREE.SphereGeometry(0.005, 8, 6), B.hips, { position: p }))
    }
    const handle = surface(0.96, th - 0.35, 0.07)
    add('wood', rigid(new THREE.CylinderGeometry(0.011, 0.014, 0.24, 10), B.hips, { position: handle.clone().add(V(0, -0.03, 0)), rotation: [0, 0, 0.05] }))
    add('metal', rigid(new RoundedBoxGeometry(0.03, 0.028, 0.1, 2, 0.008), B.hips, { position: handle.clone().add(V(0, 0.095, 0)), rotation: [0, th, 0] }))
    const tape = surface(0.95, 1.55, 0.045)
    add('hat', rigid(new RoundedBoxGeometry(0.035, 0.075, 0.075, 3, 0.02), B.hips, { position: tape, rotation: [0, 1.55, 0] }))
    add('sole', rigid(new THREE.CylinderGeometry(0.022, 0.022, 0.038, 16), B.hips, { position: tape, rotation: [0, 0, Math.PI / 2] }))
  }
  for (const s of [1, -1]) {
    const S = side(s), up = B['upperLeg' + S], low = B['lowerLeg' + S], foot = B['foot' + S]
    const pts = [V(s * 0.092, 0.98, 0), V(s * 0.096, 0.8, 0.008), V(s * 0.098, 0.64, 0.012), V(s * 0.098, 0.51, 0.014),
      V(s * 0.099, 0.37, -0.002), V(s * 0.1, 0.31, 0), V(s * 0.1, 0.275, 0)]
    const radii = [[0.088, 0.093], [0.084, 0.088], [0.074, 0.077], [0.066, 0.07], [0.066, 0.074], [0.059, 0.061], [0.063, 0.063]]
    const weights = [[[B.hips, 0.45], [up, 0.55]], [[up, 1]], [[up, 1]], [[up, 0.5], [low, 0.5]], [[low, 1]], [[low, 1]], [[low, 1]]]
    add('denim', sweep({ points: pts, radii, weights, radial: 22, steps: 5, capEnd: true }))
    // Outer side seam and the rolled cuff.
    add('stitch', sweep({ points: pts.slice(1).map((p, i) => p.clone().add(V(s * (radii[i + 1][0] + 0.0015), 0, 0))),
      radii: pts.slice(1).map(() => [0.0013, 0.0013]), weights: weights.slice(1), radial: 4, steps: 4 }), 0.8)
    // The hem stacks in soft folds over the boot.
    for (const [y, r, tilt] of [[0.34, 0.066, 0.008], [0.29, 0.074, -0.006]]) {
      add('denim', sweep({ points: [V(s * 0.1, y + 0.02 + tilt, 0.01), V(s * 0.1, y, 0), V(s * 0.1, y - 0.02 - tilt, -0.01)],
        radii: [[r - 0.004, r - 0.004], [r, r], [r - 0.004, r - 0.004]], weights: [[[low, 1]], [[low, 1]], [[low, 1]]], radial: 22, steps: 2 }))
    }

    // Work boots.
    const F = bonePos['foot' + S]
    const bp = (x, y, z) => V(F.x + s * x, y, F.z + z)
    add('leather', sweep({ points: [bp(0, 0.27, -0.008), bp(0, 0.18, -0.01), bp(0, 0.1, -0.008)], radii: [[0.058, 0.06], [0.06, 0.062], [0.066, 0.068]],
      weights: [[[low, 1]], [[low, 0.5], [foot, 0.5]], [[foot, 1]]], radial: 18, steps: 3 }))
    // Padded collar at the top of the boot.
    add('leather', sweep({ points: [bp(0, 0.262, -0.008), bp(0, 0.24, -0.009)], radii: [[0.066, 0.068], [0.066, 0.068]],
      weights: [[[low, 1]], [[low, 1]]], radial: 18, steps: 2 }), 0.7)
    // The foot is a flat-bottomed loft: a rounded footprint, a high toe box and
    // a chunky rubber sole that sits flush under the leather.
    const heel = -0.07, toe = 0.125, len = toe - heel
    const halfWidth = u => 0.044 + 0.012 * smooth(0.1, 0.62, u) - 0.004 * smooth(0.8, 1, u)
    const soleTop = u => 0.034 - 0.006 * smooth(0.55, 0.9, u) + 0.012 * smooth(0.86, 1, u) ** 2
    const upperTop = u => lerp(0.135, 0.084, smooth(0.25, 0.8, u)) - 0.012 * smooth(0.85, 1, u)
    const ends = u => Math.pow(Math.max(0, 1 - Math.abs(2 * u - 1) ** 5), 1 / 5)
    add('leather', rigid(loft({ rings: 26, radial: 28, at: u => {
      const e = ends(u), bottom = soleTop(u) - 0.004, top = upperTop(u)
      return { z: lerp(heel, toe, u), w: halfWidth(u) * e, bottom, top: bottom + (top - bottom) * Math.sqrt(e), round: 0.7, flat: 0.25 }
    }, tint: u => lerp(1, 0.68, smooth(0.7, 0.78, u)) }), foot, { position: bp(0, 0, 0) }))
    add('sole', rigid(loft({ rings: 24, radial: 24, at: u => {
      const e = ends(u)
      return { z: lerp(heel - 0.006, toe + 0.007, u), w: (halfWidth(u) + 0.006) * e, bottom: 0.012 * smooth(0.84, 1, u) ** 2, top: soleTop(u), round: 0.35, flat: 0.15 }
    } }), foot, { position: bp(0, 0, 0) }))
    // Stitched welt where the leather meets the sole.
    const welt = Array.from({ length: 40 }, (_, i) => {
      const t = i / 40 * TAU, u = 0.5 - 0.5 * Math.cos(t)
      const side = Math.sin(t) >= 0 ? 1 : -1
      return bp(side * (halfWidth(u) + 0.004) * ends(u) * Math.abs(Math.sin(t)) ** 0.15, soleTop(u) + 0.002, lerp(heel - 0.003, toe + 0.004, u))
    })
    add('stitch', sweep({ points: welt, radii: welt.map(() => [0.003, 0.003]), weights: welt.map(() => [[foot, 1]]),
      closed: true, radial: 5, steps: 1 }), 0.75)
    const instep = z => upperTop((z - heel) / len)
    // Laces across the tongue, with brass eyelets.
    add('leather', rigid(new RoundedBoxGeometry(0.04, 0.012, 0.075, 2, 0.005), foot,
      { position: bp(0, instep(0.03) + 0.002, 0.03), rotation: [0.45, 0, 0] }), 0.85)
    for (let i = 0; i < 3; i++) {
      const z = 0.006 + i * 0.022, y = instep(z) + 0.004
      for (const d of [-1, 1]) {
        add('trim', rigid(new THREE.BoxGeometry(0.05, 0.005, 0.006), foot, { position: bp(0, y + 0.004, z), rotation: [0.45, d * 0.45, 0] }))
        add('metal', rigid(new THREE.TorusGeometry(0.0042, 0.0016, 4, 8), foot, { position: bp(d * 0.024, y, z), rotation: [Math.PI / 2 + 0.45, 0, 0] }))
      }
    }
  }

  // ---- Neck and head ----
  add('skin', sweep({ points: [V(0, 1.47, 0.0), V(0, 1.55, 0.008), V(0, 1.63, 0.014)], radii: [[0.053, 0.05], [0.05, 0.048], [0.048, 0.047]],
    weights: [[[B.chest, 1]], [[B.neck, 1]], [[B.head, 1]]], radial: 16, steps: 4 }))
  const headCenter = V(0, 1.705, 0.014), headScale = V(0.106, 0.124, 0.116)
  // Sculpt with stretched bumps: [direction, size along x/y/z, amount].
  const bumps = [
    [V(0.5, -0.28, 0.82), [0.24, 0.2, 0.25], 0.13], [V(-0.5, -0.28, 0.82), [0.24, 0.2, 0.25], 0.13], // round cheeks
    [V(0, 0.27, 0.96), [0.55, 0.09, 0.2], 0.1], // brow shelf
    [V(0.35, 0.04, 0.93), [0.16, 0.11, 0.3], -0.08], [V(-0.35, 0.04, 0.93), [0.16, 0.11, 0.3], -0.08], // eye sockets
    [V(0, 0.05, 1), [0.07, 0.14, 0.3], 0.12], // nose bridge
    [V(0, -0.11, 1), [0.15, 0.12, 0.3], 0.44], // round nose tip
    [V(0.1, -0.16, 0.99), [0.07, 0.05, 0.3], 0.13], [V(-0.1, -0.16, 0.99), [0.07, 0.05, 0.3], 0.13], // nostril wings
    [V(0, -0.2, 1), [0.04, 0.04, 0.3], -0.05], // under the tip
    [V(0, -0.37, 0.96), [0.25, 0.06, 0.3], 0.04], // upper lip under the moustache
    [V(0, -0.78, 0.6), [0.45, 0.2, 0.3], 0.11], // broad chin
    [V(0.6, -0.6, 0.5), [0.28, 0.28, 0.3], 0.11], [V(-0.6, -0.6, 0.5), [0.28, 0.28, 0.3], 0.11], // jaw corners
    [V(0, 0.1, -1), [0.6, 0.6, 0.6], 0.05], // back of skull
  ].map(([d, size, a]) => [d.normalize(), size, a])
  function headRadius(d) {
    let r = 1
    for (const [b, [sx, sy, sz], a] of bumps) {
      const dx = (d.x - b.x) / sx, dy = (d.y - b.y) / sy, dz = (d.z - b.z) / sz
      r += a * Math.exp(-(dx * dx + dy * dy + dz * dz))
    }
    // A square, friendly jaw: widen the lower face slightly.
    return r * (1 + 0.06 * smooth(-0.1, -0.7, d.y) * Math.abs(d.x))
  }
  const headPoint = (d, out = 0) => {
    const n = d.clone().normalize()
    const r = headRadius(n)
    return V(n.x * headScale.x * r, n.y * headScale.y * r, n.z * headScale.z * r).add(headCenter).addScaledVector(n, out)
  }
  function sculpt(geometry, grow = 0) {
    const p = geometry.attributes.position
    const d = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      d.fromBufferAttribute(p, i).normalize()
      const q = headPoint(d, grow)
      p.setXYZ(i, q.x, q.y, q.z)
    }
    geometry.computeVertexNormals()
    return geometry
  }
  // Sphere UV to direction, for painting the face map.
  const sphereDir = (u, v, out) => {
    const phi = u * TAU, theta = (1 - v) * Math.PI
    return out.set(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta))
  }
  materials.face.map = paintFace(sphereDir)
  add('face', rigid(sculpt(new THREE.SphereGeometry(1, 48, 36)), B.head))
  // Nose, ears and lips.
  for (const s of [1, -1]) {
    const ear = headPoint(V(s, -0.05, -0.05), 0.002)
    add('skin', rigid(new THREE.SphereGeometry(1, 16, 12), B.head, { position: ear, scale: [0.014, 0.04, 0.028], rotation: [0, s * 0.55, 0] }))
    add('skin', rigid(new THREE.TorusGeometry(0.017, 0.0045, 6, 16, Math.PI * 1.4), B.head,
      { position: ear.clone().add(V(s * 0.008, 0.004, 0)), rotation: [0, s * Math.PI / 2, -0.6], scale: [1, 1.35, 1] }))
  }
  // Eyes in their sockets, with lids and brows.
  for (const s of [1, -1]) {
    const dir = V(s * 0.35, 0.04, 0.93).normalize()
    const r = 0.029
    const eye = headPoint(dir, -0.013)
    const look = V(s * 0.08, 0.02, 1).normalize()
    const rot = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), look))
    add('eye', rigid(new THREE.SphereGeometry(r, 24, 16), B.head, { position: eye, rotation: [rot.x, rot.y, rot.z] }))
    add('glint', rigid(new THREE.SphereGeometry(r * 0.095, 8, 6), B.head,
      { position: eye.clone().addScaledVector(look, r * 0.93).add(V(-0.3 * r, 0.38 * r, 0)), scale: [1, 1, 0.4] }))
    const lid = 1.0, lidTilt = -0.16
    add('face', rigid(new THREE.SphereGeometry(r * 1.13, 24, 8, 0, TAU, 0, lid), B.head, { position: eye, rotation: [lidTilt, 0, 0] }), 0.88)
    add('face', rigid(new THREE.SphereGeometry(r * 1.17, 24, 4, 0, TAU, 0.25, 0.25), B.head, { position: eye, rotation: [lidTilt, 0, 0] }), 0.72)
    add('face', rigid(new THREE.SphereGeometry(r * 1.06, 24, 6, 0, TAU, Math.PI - 0.85, 0.85), B.head, { position: eye, rotation: [0.15, 0, 0] }))
    // Lash line along the lid edge.
    const tilt = new THREE.Euler(lidTilt, 0, 0)
    const lash = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 6 - 0.5) * 2.4
      return V(Math.sin(lid) * Math.sin(a), Math.cos(lid), Math.sin(lid) * Math.cos(a)).multiplyScalar(r * 1.14).applyEuler(tilt).add(eye)
    })
    add('hair', sweep({ points: lash, radii: lash.map((_, i) => [0.0022 + 0.0012 * Math.sin(i / 6 * Math.PI), 0.0022]),
      weights: lash.map(() => [[B.head, 1]]), radial: 6, steps: 3 }), 0.35)
    const brow = [V(s * 0.12, 0.33, 0.95), V(s * 0.31, 0.41, 0.88), V(s * 0.52, 0.33, 0.8)].map(d => headPoint(d, 0.003))
    add('hair', sweep({ points: brow, radii: [[0.007, 0.005], [0.011, 0.007], [0.005, 0.004]], weights: brow.map(() => [[B.head, 1]]),
      radial: 8, steps: 4, capStart: true, capEnd: true, ref: V(0, 1, 0.2).normalize() }))
  }
  // A big friendly moustache: three curled tufts a side over a smile.
  for (const s of [1, -1]) {
    const tufts = [
      { pts: [[0.03, -0.26], [0.14, -0.27], [0.27, -0.31], [0.38, -0.27], [0.42, -0.21]], r: 0.017, tint: 1.2, out: 0.012 },
      { pts: [[0.05, -0.3], [0.15, -0.32], [0.26, -0.36], [0.34, -0.36]], r: 0.014, tint: 1.0, out: 0.009 },
      { pts: [[0.02, -0.235], [0.1, -0.24], [0.2, -0.26]], r: 0.011, tint: 1.45, out: 0.014 },
    ]
    for (const { pts, r, tint: t, out } of tufts) {
      const line = pts.map(([x, y]) => headPoint(V(s * x, y, 0.96 - x * 0.35), out))
      const n = line.length
      add('hair', sweep({ points: line, radii: line.map((_, i) => {
        const k = Math.sin(Math.PI * (0.25 + 0.75 * i / (n - 1))) * 0.85 + 0.15
        return [r * k, r * 0.8 * k]
      }), weights: line.map(() => [[B.head, 1]]), radial: 10, steps: 4, capStart: true, capEnd: true, ref: V(0, 0, 1) }), t)
    }
  }
  // Lower lip under the smile.
  {
    const lower = [V(-0.18, -0.555, 0.88), V(0, -0.58, 0.9), V(0.18, -0.555, 0.88)].map(d => headPoint(d, -0.002))
    add('face', sweep({ points: lower, radii: [[0.004, 0.003], [0.009, 0.006], [0.004, 0.003]], weights: lower.map(() => [[B.head, 1]]),
      radial: 8, steps: 4, capStart: true, capEnd: true }), 0.85)
  }
  const mouth = [V(-0.3, -0.43, 0.88), V(-0.16, -0.5, 0.92), V(0, -0.52, 0.93), V(0.16, -0.5, 0.92), V(0.3, -0.43, 0.88)].map(d => headPoint(d, -0.001))
  add('lips', sweep({ points: mouth, radii: [[0.002, 0.002], [0.004, 0.003], [0.0048, 0.0035], [0.004, 0.003], [0.002, 0.002]], weights: mouth.map(() => [[B.head, 1]]),
    radial: 8, steps: 4, capStart: true, capEnd: true }))
  // Hair at the back and sides, below the hard hat.
  {
    const g = sculpt(new THREE.SphereGeometry(1, 40, 28), 0.006)
    const p = g.attributes.position, d = new THREE.Vector3()
    const keep = i => {
      d.fromBufferAttribute(p, i).sub(headCenter).divide(headScale).normalize()
      const nape = -0.45 + 0.07 * Math.sin(Math.atan2(d.x, d.z) * 9)
      return d.y > nape && d.y < 0.5 && (d.z < -0.2 || (d.y > 0.12 && d.z < 0.15)) && d.z < 0.35
    }
    const idx = g.index.array, kept = []
    for (let i = 0; i < idx.length; i += 3) if (keep(idx[i]) && keep(idx[i + 1]) && keep(idx[i + 2])) kept.push(idx[i], idx[i + 1], idx[i + 2])
    g.setIndex(kept)
    add('hair', rigid(g, B.head))
    // Chunky locks break the edge below the hat.
    for (let i = 0; i < 15; i++) {
      const phi = Math.PI + (i / 14 - 0.5) * 2.4 + 0.05 * Math.sin(i * 7.3)
      const y = -0.28 - 0.08 * Math.cos((i / 14 - 0.5) * Math.PI)
      const d = V(Math.sin(phi), y, Math.cos(phi)).normalize()
      const at = headPoint(d, 0.003)
      const len = 0.18 + 0.08 * ((i * 5) % 3) / 2
      const tip = headPoint(V(Math.sin(phi + 0.1 * Math.sin(i * 2.1)), y - len, Math.cos(phi + 0.1 * Math.sin(i * 2.1))), 0.012)
      const lock = [at.clone().add(V(0, 0.035, 0)), at, tip]
      add('hair', sweep({ points: lock, radii: [[0.02, 0.012], [0.018, 0.011], [0.004, 0.003]], weights: lock.map(() => [[B.head, 1]]),
        radial: 10, steps: 3, capStart: true, capEnd: true, ref: V(Math.sin(phi), 0, Math.cos(phi)) }), 0.8 + 0.25 * (i % 3) / 2)
    }
    // A second, darker row higher up breaks the back of the head into clumps.
    for (let i = 0; i < 9; i++) {
      const phi = Math.PI + (i / 8 - 0.5) * 1.9
      const top = headPoint(V(Math.sin(phi), 0.15, Math.cos(phi)), 0.006)
      const tip = headPoint(V(Math.sin(phi + 0.06), -0.18, Math.cos(phi + 0.06)), 0.014)
      const lock = [top, top.clone().lerp(tip, 0.5).add(V(0, 0, 0)), tip]
      add('hair', sweep({ points: lock, radii: [[0.024, 0.01], [0.024, 0.013], [0.006, 0.004]], weights: lock.map(() => [[B.head, 1]]),
        radial: 10, steps: 3, capStart: true, capEnd: true, ref: V(Math.sin(phi), 0, Math.cos(phi)) }), 0.72 + 0.2 * (i % 2))
    }
    // A short fringe peeks out under the front of the brim.
    for (let i = 0; i < 6; i++) {
      const x = (i / 5 - 0.5) * 1.15, lean = x * 0.25
      const root = headPoint(V(x, 0.6, 0.78 - Math.abs(x) * 0.3), 0.002)
      const tip = headPoint(V(x + lean, 0.47 - Math.abs(x) * 0.05, 0.86 - Math.abs(x) * 0.3), 0.009)
      const lock = [root, root.clone().lerp(tip, 0.5).add(V(0, 0, 0.004)), tip]
      add('hair', sweep({ points: lock, radii: [[0.02, 0.01], [0.016, 0.009], [0.004, 0.003]], weights: lock.map(() => [[B.head, 1]]),
        radial: 8, steps: 3, capStart: true, capEnd: true, ref: V(0, 0, 1) }), 0.8 + 0.2 * (i % 2))
    }
    for (const s of [1, -1]) {
      add('hair', rigid(new THREE.SphereGeometry(1, 10, 8), B.head,
        { position: headPoint(V(s * 0.95, 0.1, 0.18), 0.002), rotation: [0, s * 1.3, 0], scale: [0.011, 0.034, 0.016] }))
    }
  }

  // ---- Hard hat ----
  {
    const base = V(0, 1.758, 0.008), tilt = -0.11
    const R = 0.142, H = 0.152, rows = 18, cols = 72
    const pos = [], uv = [], index = []
    for (let i = 0; i <= rows; i++) {
      const a = i / rows, ang = a * Math.PI / 2
      for (let j = 0; j <= cols; j++) {
        const phi = j / cols * TAU
        const crest = 0.1 * Math.exp(-(Math.sin(phi) ** 2) / 0.02) * smooth(0.05, 0.5, a)
        const ribs = 0.022 * (Math.exp(-((Math.sin(phi) - 0.42) ** 2) / 0.002) + Math.exp(-((Math.sin(phi) + 0.42) ** 2) / 0.002)) * smooth(0.05, 0.4, a) * (1 - a)
        const r = R * Math.cos(ang) ** 0.85 * (1 + ribs) + crest * 0.04
        const y = H * Math.sin(ang) * (1 + crest * (1 - 0.8 * a))
        pos.push(Math.sin(phi) * r, y, Math.cos(phi) * r * 1.12)
        uv.push(j / cols * 3, a)
      }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j, b = a + cols + 1
      index.push(a, a + 1, b, b, a + 1, b + 1)
    }
    const dome = new THREE.BufferGeometry()
    dome.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    dome.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    dome.setIndex(index)
    dome.computeVertexNormals()
    add('hat', rigid(dome, B.head, { position: base, rotation: [tilt, 0, 0] }))
    // Brim with a front peak, rolled at the edge.
    const brimPos = [], brimUv = [], brimIdx = [], edgePts = []
    const outer = phi => 0.168 + 0.055 * Math.max(0, Math.cos(phi)) ** 2.5
    const droopOf = phi => -0.012 - 0.01 * Math.max(0, Math.cos(phi))
    for (let j = 0; j <= cols; j++) {
      const phi = j / cols * TAU
      brimPos.push(Math.sin(phi) * (R - 0.004), 0.004, Math.cos(phi) * (R - 0.004) * 1.12)
      brimPos.push(Math.sin(phi) * outer(phi), droopOf(phi), Math.cos(phi) * outer(phi) * 1.08)
      brimUv.push(j / cols * 3, 0, j / cols * 3, 1)
      if (j < cols) edgePts.push(V(Math.sin(phi) * outer(phi), droopOf(phi), Math.cos(phi) * outer(phi) * 1.08))
    }
    for (let j = 0; j < cols; j++) {
      const a = j * 2
      brimIdx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
    }
    const brim = new THREE.BufferGeometry()
    brim.setAttribute('position', new THREE.Float32BufferAttribute(brimPos, 3))
    brim.setAttribute('uv', new THREE.Float32BufferAttribute(brimUv, 2))
    brim.setIndex(brimIdx)
    brim.computeVertexNormals()
    add('hat', rigid(brim, B.head, { position: base, rotation: [tilt, 0, 0] }))
    const rim = sweep({ points: edgePts, radii: edgePts.map(() => [0.013, 0.01]), weights: edgePts.map(() => [[B.head, 1]]),
      closed: true, radial: 8, steps: 1, ref: V(0, 1, 0) })
    add('hat', rigid(rim, B.head, { position: base, rotation: [tilt, 0, 0] }))
    // Suspension headband inside, reflective side decals and a green cross badge.
    add('hat', rigid(new THREE.CylinderGeometry(0.118, 0.118, 0.025, 32, 1, true), B.head,
      { position: base.clone().add(V(0, 0.006, 0)), rotation: [tilt, 0, 0], scale: [1, 1, 1.12] }), 0.45)
    for (const s of [1, -1]) {
      const dec = new THREE.SphereGeometry(0.1445, 12, 4, Math.PI / 2 - s * Math.PI / 2 - 0.35, 0.7, Math.PI / 2 - 0.62, 0.2)
      add('reflective', rigid(dec, B.head, { position: base.clone().add(V(0, -0.006, 0)), rotation: [tilt, 0, 0], scale: [1, 1.04, 1.12] }))
    }
    const badge = V(0, H * 0.6, R * 0.8 * 1.12 + 0.012).applyEuler(new THREE.Euler(tilt, 0, 0)).add(base)
    for (const r of [0, Math.PI / 2]) {
      add('green', rigid(new RoundedBoxGeometry(0.064, 0.02, 0.007, 1, 0.003), B.head, { position: badge, rotation: [tilt - 0.85, 0, r] }))
    }
  }

  // ---- Baked occlusion: creases, the inner legs and the ground falloff ----
  const tint = new THREE.Color()
  let dirt = 0
  function shadeAt(name, p, n) {
    let k = 0.82 + 0.18 * smooth(0.04, 1.0, p.y)
    tint.setRGB(1, 1, 1)
    dirt = 0
    // Site grime darkens; sand dust blends the albedo toward the ground colour.
    const dust = (amount, r, g, b) => tint.lerp(new THREE.Color(r, g, b), amount)
    const sand = amount => { dirt = Math.max(dirt, Math.min(0.8, amount)) }
    const blotch = smooth(0.45, 0.7, fbm(p.x * 3 + p.z * 2 + 0.5, p.y * 3, 4, 4))
    if (name === 'denim') {
      const knee = smooth(0.1, 0.0, Math.abs(p.y - 0.53)) * smooth(0.3, 0.9, n.z)
      sand(0.3 * knee * blotch * 1.4)
      sand(0.38 * smooth(0.45, 0.27, p.y) * blotch * 1.3 * smooth(-0.3, 0.6, n.z))
    }
    if (name === 'leather' || name === 'sole') {
      sand((name === 'sole' ? 0.3 : 0.35 * smooth(0.06, 0.03, p.y)) * (0.5 + 0.5 * blotch))
    }
    if (name === 'glove') {
      dust(0.6 * smooth(0.86, 0.79, p.y), 0.62, 0.52, 0.4)
      dust(0.75 * smooth(0.1, -0.6, n.x * (Math.sign(p.x) || 1)), 0.5, 0.4, 0.3)
    }
    if (name === 'vest' || name === 'reflective') {
      dust(0.6 * smooth(1.08, 0.97, p.y) * (0.5 + 0.5 * blotch), 0.66, 0.58, 0.48)
      sand(0.25 * smooth(1.04, 0.97, p.y) * blotch)
      dust(0.3 * blotch, 0.78, 0.7, 0.6)
    }
    if (name === 'shirt') dust(0.25 * blotch, 0.8, 0.76, 0.7)
    // Where the vest edge meets the shirt.
    if (name === 'shirt' && p.y > 0.96 && p.y < 1.38 && Math.abs(p.x) < 0.075 && n.z > 0) k *= 0.84
    const ax = Math.abs(p.x), sx = Math.sign(p.x) || 1
    if (name === 'denim') {
      if (p.y < 0.93 && ax < 0.105 && n.x * sx < -0.15) k *= 0.74
      if (p.y > 0.93 && p.y < 0.99) k *= 0.82
      // A soft, uneven fade down the thigh fronts.
      k *= 1 + 0.12 * smooth(0.25, 0.9, n.z) * smooth(0.95, 0.6, p.y) * smooth(0.3, 0.55, p.y)
    }
    if ((name === 'skin' || name === 'shirt') && p.y > 1.22 && p.y < 1.46 && ax > 0.12 && ax < 0.25 && n.x * sx < 0) k *= 0.72
    if ((name === 'shirt' || name === 'vest' || name === 'reflective') && p.y > 1.12 && p.y < 1.42 && Math.abs(n.x) > 0.55) k *= 0.86
    if (name === 'shirt' && p.y < 1.0) k *= 0.78
    if (name === 'skin' && p.y > 1.48 && p.y < 1.64 && ax < 0.07) k *= lerp(1, 0.7, smooth(1.53, 1.6, p.y) * smooth(-0.2, 0.5, n.z + 0.3))
    // The brim shades the forehead and the top of the eyes.
    if ((name === 'face' || name === 'hair' || name === 'skin' || name === 'eye') && p.y > 1.66) k *= lerp(1, 0.6, smooth(1.68, 1.76, p.y))
    if (name === 'glove' && n.x * sx < 0) k *= 0.86
    return k
  }

  // ---- Stylize: re-proportion the figure per bone, skeleton included ----
  // Bigger head and hands, shorter legs and arms, broader shoulders and boots.
  const legScale = 0.64, drop = bonePos.hips.y * (1 - legScale)
  // The torso shortens a little above the hips; the head scales about the chin.
  const torsoY = y => bonePos.hips.y - drop + (y - bonePos.hips.y) * 0.9
  const chestT = p => V(p.x * 1.32, torsoY(p.y), p.z * 1.4)
  const chin = V(0, 1.6, 0.01), chin2 = V(0, torsoY(1.6), 0.01)
  const transforms = {
    hips: p => V(p.x * 1.12, torsoY(p.y), p.z * 1.22),
    spine: p => V(p.x * 1.26, torsoY(p.y), p.z * 1.42 + (p.z > 0 ? 0.012 : 0)),
    chest: chestT,
    neck: p => V(p.x * 1.3, torsoY(p.y), p.z * 1.28),
    head: p => p.clone().sub(chin).multiplyScalar(1.72).add(chin2),
  }
  for (const s of [1, -1]) {
    const S = side(s), hx = s * 0.095
    // Boots keep most of their height; the shin and thigh take up the shortening.
    const bootTop = 0.28, legY = y => y <= bootTop ? y * 0.94 : bootTop * 0.94 + (y - bootTop) * (bonePos.hips.y * legScale - bootTop * 0.94) / (bonePos.hips.y - bootTop)
    const legT = p => V(hx * 1.12 + (p.x - hx) * 1.32, legY(p.y), p.z * 1.32)
    transforms['upperLeg' + S] = transforms['lowerLeg' + S] = legT
    const ankle = legT(bonePos['foot' + S])
    transforms['foot' + S] = p => {
      const q = legT(p)
      return V(ankle.x + (q.x - ankle.x) * 1.12, q.y * 1.06, ankle.z + (q.z - ankle.z) * 1.04)
    }
    const sh = bonePos['upperArm' + S], sh2 = chestT(sh)
    const armT = p => V(sh2.x * 1.06 + (p.x - sh.x) * 1.36, sh2.y + (p.y - sh.y) * 0.8, sh2.z + (p.z - sh.z) * 1.32)
    transforms['upperArm' + S] = transforms['lowerArm' + S] = armT
    const wrist = bonePos['hand' + S], wrist2 = armT(wrist)
    transforms['hand' + S] = p => p.clone().sub(wrist).multiplyScalar(1.45).add(wrist2)
  }
  const boneT = boneNames.map(n => transforms[n])
  function finish(name, geometry) {
    const pos = geometry.attributes.position, nrm = geometry.attributes.normal, col = geometry.attributes.color
    const si = geometry.attributes.skinIndex, sw = geometry.attributes.skinWeight
    const p = new THREE.Vector3(), n = new THREE.Vector3(), out = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i)
      n.fromBufferAttribute(nrm, i)
      const k = shadeAt(name, p, n)
      col.setXYZ(i, col.getX(i) * k * tint.r, col.getY(i) * k * tint.g, col.getZ(i) * k * tint.b)
      geometry.attributes.dust.setX(i, dirt)
      out.set(0, 0, 0)
      for (let j = 0; j < 4; j++) {
        const w = sw.getComponent(i, j)
        if (w) out.addScaledVector(boneT[si.getComponent(i, j)](p), w)
      }
      pos.setXYZ(i, out.x, out.y, out.z)
    }
    return geometry
  }
  const styled = Object.fromEntries(boneNames.map(n => [n, transforms[n](bonePos[n])]))
  for (const [i, name] of boneNames.entries()) {
    bones[i].position.copy(styled[name])
    if (parent[name]) bones[i].position.sub(styled[parent[name]])
  }

  // ---- Assemble one skinned mesh per material ----
  const root = new THREE.Group()
  root.name = 'walker'
  root.add(bones[B.hips])
  root.updateMatrixWorld(true)
  const skeleton = new THREE.Skeleton(bones)
  let triangles = 0
  for (const [name, geometries] of Object.entries(parts)) {
    if (!geometries.length) continue
    const geometry = mergeParts(geometries.map(g => finish(name, clean(g))))
    geometry.computeBoundingSphere()
    triangles += (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3
    const mesh = new THREE.SkinnedMesh(geometry, materials[name])
    mesh.name = 'walker ' + name
    mesh.castShadow = !['eye', 'lips', 'stitch', 'glint'].includes(name)
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.bind(skeleton)
    root.add(mesh)
    for (const g of geometries) g.dispose()
  }
  root.userData.triangles = triangles

  // ---- Animation ----
  const bone = name => bones[B[name]]
  const legs = ['L', 'R'].map(S => ({ hip: bone('upperLeg' + S), knee: bone('lowerLeg' + S), ankle: bone('foot' + S), s: S === 'L' ? 1 : -1 }))
  const arms = ['L', 'R'].map(S => ({ shoulder: bone('upperArm' + S), elbow: bone('lowerArm' + S), hand: bone('hand' + S), s: S === 'L' ? 1 : -1 }))
  const hips = bone('hips'), spine = bone('spine'), chest = bone('chest'), neck = bone('neck'), head = bone('head')
  const hipsRest = hips.position.y
  // Heel and toe under each sole, in the foot's own space, for planting the feet.
  root.updateMatrixWorld(true)
  const soles = legs.map(({ ankle }) => {
    const c = ankle.getWorldPosition(V(0, 0, 0))
    return [V(c.x, 0, c.z - 0.07), V(c.x, 0.006, c.z + 0.12)].map(q => ankle.worldToLocal(q))
  })
  const sole = new THREE.Vector3()
  let phase = 0, stride = 0, lastSpeed = 0
  function update({ speed = 0, dt = 0, time = 0, hop = 0, turn = 0 }) {
    // Turning on the spot shuffles the feet with short steps.
    const shuffle = 0.35 * Math.min(1, Math.abs(turn) / 4)
    const pace = Math.max(Math.min(1, Math.abs(speed) / 2.7), shuffle)
    stride += (pace - stride) * (1 - Math.exp(-9 * dt))
    const direction = Math.sign(speed || lastSpeed || 1)
    if (speed) lastSpeed = speed
    // Cadence follows ground speed so the planted foot does not skate:
    // one full cycle covers two steps of about 0.7 m at full stride.
    const cycle = 0.5 + 0.95 * stride
    phase += dt * TAU * (Math.abs(speed) / cycle + shuffle * 2.4) * direction
    const sin = Math.sin(phase), cos = Math.cos(phase)
    const jump = hop > 0 ? Math.sin((hop / 0.38) * Math.PI) : 0
    const rest = 1 - stride
    // Legs: negative X swings forward. The knee folds while that leg swings through.
    // At rest the weight sits on the right leg, so the left knee relaxes and the hip drops.
    for (const leg of legs) {
      const swing = -leg.s * sin * 0.68 * stride
      const through = Math.max(0, leg.s * cos * direction)
      const relaxed = leg.s > 0 ? rest : 0
      const bend = stride * (0.14 + 1.0 * through) + jump * 0.9 + rest * 0.05 + relaxed * 0.26
      leg.hip.rotation.set(0, leg.s * 0.12 * rest, leg.s * (0.015 + 0.03 * rest))
      leg.knee.rotation.x = bend
      // Heel strike when the leg reaches forward, toe-off as it trails behind.
      const forward = Math.max(0, -swing), behind = Math.max(0, swing)
      const pitch = stride * (forward * 0.55 - behind * 0.5 * (1 - through)) - relaxed * 0.06
      const hip = swing - jump * 0.45 - rest * 0.03 - relaxed * 0.14
      leg.hip.rotation.x = hip
      // The ankle cancels the leg so the sole stays level, then adds the stride pitch.
      leg.ankle.rotation.set(-(hip + bend) - pitch, leg.s * 0.1 * rest, 0)
    }
    // Arms counter the legs with relaxed, bent elbows. Gloved hands trail a little.
    const breathe = Math.sin(time * 1.7) * rest
    for (const arm of arms) {
      const swing = arm.s * sin * 0.8 * stride
      arm.shoulder.rotation.set(swing - jump * 0.6 + 0.04 * rest, -arm.s * (0.45 * rest + 0.15 * stride), arm.s * (0.07 + 0.015 * breathe + jump * 0.5))
      arm.elbow.rotation.x = -(0.32 + 0.38 * rest + 0.55 * stride * Math.max(0, -swing / 0.5) + 0.12 * stride)
      arm.hand.rotation.set(-0.12 - 0.15 * stride, -arm.s * 0.15 * rest, arm.s * 0.08)
    }
    // Torso twists against the pelvis. The head bobs gently and looks around at rest.
    hips.rotation.set(0, sin * 0.2 * stride + 0.08 * rest, -0.1 * rest + Math.sin(time * 0.7) * 0.012 * rest - sin * 0.07 * stride)
    hips.position.y = hipsRest + (Math.abs(cos) - 0.65) * 0.07 * stride - jump * 0.05 - rest * 0.012
    hips.position.x = sin * 0.022 * stride - 0.04 * rest
    spine.rotation.set(0.14 * stride * direction, -sin * 0.14 * stride, sin * 0.05 * stride + 0.03 * rest)
    chest.rotation.set(0.03 * stride + 0.02 * breathe, -sin * 0.18 * stride, -sin * 0.03 * stride + 0.1 * rest)
    chest.scale.setScalar(1 + 0.012 * breathe)
    neck.rotation.set(-0.04 * stride + 0.03 * Math.abs(cos) * stride, -chest.rotation.y - spine.rotation.y * 0.5, -0.03 * rest)
    head.rotation.set(-0.03 * stride + 0.04 * (Math.abs(cos) - 0.5) * stride,
      (0.15 + 0.35 * Math.sin(time * 0.45) * Math.max(0, Math.sin(time * 0.17))) * rest, 0.06 * rest)
    // Plant the lower foot on the ground so the stance foot never floats or sinks.
    if (!jump) {
      root.updateMatrixWorld(true)
      let low = Infinity
      legs.forEach((leg, i) => {
        for (const q of soles[i]) low = Math.min(low, root.worldToLocal(sole.copy(q).applyMatrix4(leg.ankle.matrixWorld)).y)
      })
      hips.position.y -= low
    }
    root.position.y += jump * 0.38
  }
  update({})
  return { root, update }
}
