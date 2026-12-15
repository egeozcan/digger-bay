import * as THREE from 'three'
import { mergeParts, roundedRock } from './batch-geometry.js'
import { brick, fabric, finishPart, metal, mineral, propMaterial, timber } from './prop-material.js'
import { spanHalfLength, spanDeckHeight } from './worksite-geometry.js'

export { spanHalfLength, spanDeckHeight }

const TAU = Math.PI * 2

const boxShape = new THREE.BoxGeometry(1, 1, 1)
const ball = new THREE.SphereGeometry(1, 16, 11)
const bead = new THREE.SphereGeometry(1, 8, 5)
const bulb = new THREE.SphereGeometry(1, 12, 8)
const poles = new Map()
const transform = new THREE.Object3D()

// A single turned shell replaces stacks of cylinders and their hidden end caps.
// Each row gives the radius, height and tint at a ring of the profile.
export function turnedShell(profile, sides = 16) {
  const section = profile.map(([r, y]) => new THREE.Vector2(r, y))
  const shell = new THREE.LatheGeometry(section, sides)
  const colors = profile.map(([, , color]) => new THREE.Color(color))
  const { position, uv } = shell.attributes
  const tint = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3)
  const wraps = Math.max(1, Math.round(TAU * Math.max(...section.map(p => p.x))))
  for (let i = 0; i < position.count; i++) {
    const c = colors[i % profile.length]
    tint.setXYZ(i, c.r, c.g, c.b)
    uv.setXY(i, uv.getX(i) * wraps, position.getY(i))
  }
  shell.setAttribute('color', tint)
  return shell
}

export function trafficCone() {
  const orange = '#f47935', white = '#fff5db'
  return turnedShell([
    [0, 0.095, '#ab4829'], [0.23, 0.095, '#c24b26'], [0.235, 0.13, orange], [0.213, 0.154, '#ff9249'],
    [0.207, 0.158, '#d95821'], [0.164, 0.312, orange], [0.163, 0.314, white], [0.134, 0.416, white],
    [0.133, 0.418, orange], [0.105, 0.516, orange], [0.104, 0.518, white], [0.086, 0.583, white],
    [0.085, 0.585, orange], [0.053, 0.702, orange], [0.049, 0.718, '#ff994f'],
    [0.032, 0.718, '#f78739'], [0.03, 0.709, '#a74626'], [0.03, 0.66, '#612b24'], [0, 0.66, '#612b24'],
  ], 12)
}

export function stripedBall(radius) {
  return createPaintedProp('Striped beach ball', ({ shape, tube }) => {
    const panels = ['#eb6d52', '#fff2d0', '#40ada7', '#fff2d0', '#f4be48', '#fff2d0']
    const angle = TAU / panels.length
    const cap = 0.31
    for (const [i, color] of panels.entries()) {
      const strip = new THREE.SphereGeometry(1, 6, 14, angle * i, angle, cap, Math.PI - 2 * cap)
      shape(strip, color, 0, 0, 0, radius, radius, radius)
      strip.dispose()
    }
    for (const start of [0, Math.PI - cap]) {
      const end = new THREE.SphereGeometry(1, 36, 2, 0, TAU, start, cap)
      shape(end, '#ffda88', 0, 0, 0, radius, radius, radius)
      end.dispose()
    }
    tube('#fff1d2', 0, radius, 0, 0.052, 0.059, 0.012)
    tube('#b36940', 0, radius + 0.009, 0, 0.031, 0.031, 0.009)
  })
}

export function createPaintedProp(name, draw) {
  const parts = []
  function shape(geometry, color, x, y, z, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
    const part = new THREE.BufferGeometry().copy(geometry)
    transform.position.set(x, y, z)
    transform.scale.set(w, h, d)
    finishPart(part, geometry, color, transform.scale, parts.length)
    transform.rotation.set(rx, ry, rz)
    transform.updateMatrix()
    part.applyMatrix4(transform.matrix)
    parts.push(part)
  }
  function box(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    shape(boxShape, color, x, y, z, w, h, d, rx, ry, rz)
  }
  function globe(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const radius = Math.max(w, h, d)
    shape(radius <= 0.18 ? bead : radius <= 0.4 ? bulb : ball, color, x, y, z, w, h, d, rx, ry, rz)
  }
  function stone(color, x, y, z, w, h, d, spin = 0) {
    shape(roundedRock, mineral(color), x, y, z, w, h, d, 0, spin)
  }
  function tube(color, x, y, z, top, bottom, height, rx = 0, ry = 0, rz = 0, sides = 12) {
    const key = top + '/' + bottom + '/' + sides
    if (!poles.has(key)) poles.set(key, new THREE.CylinderGeometry(top, bottom, 1, sides))
    shape(poles.get(key), color, x, y, z, 1, height, 1, rx, ry, rz)
  }
  function beam(color, a, b, radius) {
    const dir = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a))
    const length = dir.length()
    const rotation = new THREE.Euler().setFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()),
    )
    tube(color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2,
      radius, radius, length, rotation.x, rotation.y, rotation.z, 7)
  }
  function face(color, a, b, c) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3))
    geo.computeVertexNormals()
    shape(geo, color, 0, 0, 0)
    geo.dispose()
  }
  function hoop(color, x, y, z, rad, width, rx = 0, ry = 0, rz = 0, arc = TAU) {
    const segments = rad < 0.15 ? 12 : rad < 0.35 ? 16 : 32
    const torus = new THREE.TorusGeometry(rad, width, 6, segments, arc)
    shape(torus, color, x, y, z, 1, 1, 1, rx, ry, rz)
    torus.dispose()
  }
  function flag(x, y, z, width, height, color) {
    // The folded diamond profile reads from either side of the pole.
    const cloth = new THREE.BufferGeometry()
    const a = [0, 0, 0],
      b = [0, -height, 0],
      c = [width * 0.49, -height * 0.2, -width * 0.08]
    const e = [width * 0.49, -height * 0.7, -width * 0.08],
      f = [width, -height * 0.5, width * 0.07]
    const face = [a, b, c, b, e, c, c, e, f]
    const back = [...face].reverse()
    cloth.setAttribute('position', new THREE.Float32BufferAttribute([...face, ...back].flat(), 3))
    cloth.computeVertexNormals()
    shape(cloth, fabric(color), x, y, z)
    cloth.dispose()
  }
  // The slope starts high at local -X and reaches the sand at +X.
  function ramp(color, x, z, length, height, depth, direction) {
    const geometry = new THREE.BufferGeometry()
    const vertices = [
      [-0.5, 0, -0.5],
      [-0.5, 1, -0.5],
      [0.5, 0, -0.5],
      [-0.5, 0, 0.5],
      [-0.5, 1, 0.5],
      [0.5, 0, 0.5],
    ]
    const indices = [0, 1, 2, 3, 5, 4, 0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2, 0, 2, 5, 0, 5, 3]
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        indices.flatMap((i) => vertices[i]),
        3,
      ),
    )
    geometry.computeVertexNormals()
    shape(geometry, color, x, 0, z, length, height, depth, 0, direction > 0 ? 0 : Math.PI)
    geometry.dispose()
  }
  draw({ box, globe, stone, tube, hoop, flag, ramp, beam, face, shape })
  const geometry = mergeParts(parts)
  parts.forEach((part) => part.dispose())
  const mesh = new THREE.Mesh(geometry, propMaterial)
  mesh.name = name
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function palletBase(box) {
  // Forks pass between the three runners under the slatted top.
  for (const z of [-0.57, 0, 0.57]) box(timber('#926540'), 0, 0.025, z, 1.58, 0.05, 0.22)
  for (const x of [-0.67, 0, 0.67]) box(timber('#a77648'), x, 0.105, 0, 0.17, 0.12, 1.4)
  for (let i = 0; i < 6; i++)
    box(timber(i % 2 ? '#c08c55' : '#d19f68'), 0, 0.196, -0.588 + i * 0.235, 1.6, 0.064, 0.205)
}

function pallet() {
  return createPaintedProp('Strapped supply pallet', ({ box, tube, face }) => {
    palletBase(box)
    const honey = timber('#dea964'),
      light = timber('#eabf85'),
      edge = timber('#aa7546'),
      binding = fabric('#358483')
    box(timber('#af7d4b'), 0, 0.744, 0, 1.4, 1.035, 1.12)
    for (let i = 0; i < 5; i++) {
      const y = 0.335 + i * 0.206
      for (const s of [-1, 1]) {
        box(i % 2 ? honey : timber('#d6a165'), 0, y, s * 0.571, 1.43, 0.197, 0.038)
        box(timber(i % 2 ? '#c8955f' : '#d39b61'), s * 0.711, y, 0, 0.04, 0.197, 1.13)
      }
    }
    for (const x of [-0.673, 0.673])
      for (const z of [-0.553, 0.553]) {
        box(light, x, 0.748, z, 0.105, 1.065, 0.105)
      }
    for (const z of [-0.597, 0.597]) {
      box(edge, 0, 0.282, z, 1.46, 0.096, 0.065)
      box(light, 0, 1.208, z, 1.46, 0.101, 0.065)
      box(timber('#dfb47b'), 0, 0.747, z, 1.42, 0.105, 0.055, 0, 0, 0.555)
    }
    for (let i = 0; i < 5; i++) box(i % 2 ? honey : light, -0.57 + i * 0.285, 1.284, 0, 0.268, 0.062, 1.183)
    for (const x of [-0.425, 0.425]) {
      for (const side of [-1, 1]) {
        box(binding, x, 0.77, side * 0.638, 0.075, 1.082, 0.031)
        box(metal('#d7d1b3'), x, 0.7, side * 0.658, 0.108, 0.13, 0.021)
        box(metal('#5a7370'), x, 0.7, side * 0.673, 0.076, 0.068, 0.013)
      }
      box(binding, x, 1.329, 0, 0.076, 0.028, 1.296)
    }
    for (const sign of [-1, 1]) {
      // A simple handle recess lets the child recognize the wooden crate.
      box(timber('#8b603e'), sign * 0.733, 0.993, 0, 0.016, 0.096, 0.276)
      box(timber('#d4a970'), sign * 0.742, 0.929, 0, 0.029, 0.043, 0.31)
      for (const x of [-0.654, 0.654]) for (const y of [0.28, 1.21]) {
        tube(metal('#786556'), x, y, sign * 0.633, 0.021, 0.021, 0.015, Math.PI / 2, 0, 0, 6)
      }
      // This-way-up stamp, clear of the straps and diagonal brace.
      const ink = '#28575b'
      box('#fff1cd', 0.18, 0.548, sign * 0.598, 0.32, 0.26, 0.014)
      box(ink, 0.18, 0.46, sign * 0.608, 0.26, 0.018, 0.007)
      for (const x of [0.117, 0.243]) {
        box(ink, x, 0.53, sign * 0.608, 0.035, 0.11, 0.007)
        const z = sign * 0.612
        face(ink, [x - sign * 0.056, 0.58, z], [x + sign * 0.056, 0.58, z], [x, 0.65, z])
      }
    }
  })
}

function bridgeSpan() {
  return createPaintedProp('Prefabricated bridge span', ({ box, tube }) => {
    const length = spanHalfLength * 2
    for (const z of [-0.78, 0, 0.78]) {
      box(metal('#4d7174'), 0, 0.067, z, length, 0.134, 0.145)
      box(metal('#709094'), 0, 0.018, z, length, 0.036, 0.218)
    }
    for (const x of [-2.18, -1.1, 0, 1.1, 2.18]) box(metal('#5c8280'), x, 0.122, 0, 0.105, 0.068, 1.9)
    box(timber('#9c7951'), 0, spanDeckHeight - .030, 0, length, .044, 1.96)
    for (let i = 0; i < 16; i++) {
      const width = length / 16
      box(
        timber(['#dbb27a', '#e3be87', '#d1a26e'][i % 3]),
        -spanHalfLength + width * (i + 0.5),
        spanDeckHeight - 0.047,
        0,
        width - 0.012,
        0.094,
        1.96,
      )
    }
    // Shallow vermilion steel guards and diagonals frame the pale timber deck.
    for (const z of [-0.945, 0.945]) {
      box('#b96b4a', 0, 0.192, z, length, 0.091, 0.11)
      box('#d98356', 0, 0.585, z, length, 0.074, 0.091)
      for (let i = 0; i < 6; i++) {
        const x = -2.24 + i * 0.896
        box('#ba6745', x, 0.394, z, 0.083, 0.46, 0.085)
        if (i < 5) box('#e39761', x + 0.448, 0.391, z, 0.963, 0.054, 0.072, 0, 0, (i % 2 ? 1 : -1) * 0.36)
        tube(metal('#f0b37b'), x, 0.628, z, 0.051, 0.054, 0.032, 0, 0, 0, 8)
        box('#934836', x, 0.308, z, 0.13, 0.16, 0.099)
        tube(metal('#eac486'), x, 0.314, z, 0.034, 0.034, 0.108, Math.PI / 2, 0, 0, 6)
      }
    }
    for (const x of [-1.65, 1.65])
      for (const z of [-0.81, 0.81]) {
        box(metal('#8b9b8d'), x, 0.255, z, 0.19, 0.03, 0.13)
        tube(metal('#516b6a'), x, 0.278, z, 0.038, 0.045, 0.02, 0, 0, 0, 8)
      }
  })
}

// The bore darkens towards the middle, even when contact shadows are off.
export function drainpipe(radius, length) {
  const end = length / 2, bevel = 0.06 * radius, inside = 0.8 * radius
  const lip = [
    [inside, end - radius, '#21454e'], [inside, end - bevel, '#336269'],
    [inside + bevel / 2, end, '#89c8bd'], [radius - bevel / 2, end, '#9ed6c7'],
    [radius, end - bevel, '#529c9b'],
  ]
  const other = lip.map(([r, z, tint]) => [r, -z, tint])
  return turnedShell([...other, ...lip.reverse(), other[0]])
}

function pipePallet() {
  return createPaintedProp('Drainpipe pallet', ({ box, shape }) => {
    palletBase(box)
    const pipe = drainpipe(0.205, 1.504)
    for (const [x, y] of [[-0.42, 0.45], [0, 0.45], [0.42, 0.45], [-0.21, 0.81], [0.21, 0.81]]) {
      shape(pipe, '#ffffff', x, y, 0, 1, 1, 1, Math.PI / 2)
    }
    pipe.dispose()
    // Follow the common tangent of the two rows instead of cutting through the tubes.
    const strap = fabric('#e2aa36')
    const path = [[0.24, 1.03], [0.35, 0.99], [0.405, 0.92], [0.616, 0.56], [0.642, 0.46], [0.642, 0.22]]
    for (const z of [-0.43, 0.43]) {
      box(strap, 0, 1.03, z, 0.49, 0.024, 0.075)
      for (let i = 1; i < path.length; i++) {
        const [x, y] = path[i - 1], [xx, yy] = path[i]
        for (const sign of [-1, 1]) {
          box(strap, sign * (x + xx) / 2, (y + yy) / 2, z, Math.hypot(xx - x, yy - y) + 0.009,
            0.024, 0.075, 0, 0, sign * Math.atan2(yy - y, xx - x))
        }
      }
    }
  })
}

function timberPallet() {
  return createPaintedProp('Banded lumber pallet', ({ box }) => {
    palletBase(box)
    for (let layer = 0; layer < 5; layer++) {
      for (let i = 0; i < 4; i++) {
        const color = ['#d58f52', '#e7b979', '#c78851'][(i + layer) % 3]
        box(timber(color), (i - 1.5) * 0.32, 0.31 + layer * 0.15, 0.025 * ((i + layer) % 2), 0.305, 0.14, 1.9)
      }
    }
    for (const z of [-0.55, 0.55]) {
      box(fabric('#486c75'), 0, 1, z, 1.29, 0.035, 0.09)
      for (const sign of [-1, 1]) box(fabric('#486c75'), sign * 0.64, 0.62, z, 0.034, 0.76, 0.09)
    }
  })
}

// Fire Station: a pallet of honey-yellow bricks, strapped in two bands.
function brickPallet() {
  return createPaintedProp('Brick pallet', ({ box }) => {
    palletBase(box)
    const tints = ['#e3b35e', '#d9a24f', '#ecc272', '#cf9645']
    for (let course = 0; course < 8; course++) {
      const y = 0.228 + 0.0675 + course * 0.135
      const offset = course % 2 ? 0.115 : 0
      for (let i = 0; i < 6; i++) {
        const x = -0.575 + i * 0.23 + offset
        const width = i === 5 && offset ? 0.105 : 0.22
        for (const z of [-0.29, 0.29]) {
          box(brick(tints[(i + course * 3 + (z > 0 ? 1 : 0)) % 4]), x - (width < 0.2 ? 0.0575 : 0), y, z, width, 0.125, 0.55)
        }
      }
      if (offset) for (const z of [-0.29, 0.29]) box(brick(tints[course % 4]), -0.6325, y, z, 0.105, 0.125, 0.55)
    }
    // Mortar-grey shrink wrap at the top and two red bands keep the stack together.
    box(fabric('#d8d1c2'), 0, 1.31, 0, 1.4, 0.02, 1.14)
    for (const x of [-0.42, 0.42]) {
      box(fabric('#c4513d'), x, 1.325, 0, 0.08, 0.02, 1.16)
      for (const z of [-0.585, 0.585]) box(fabric('#c4513d'), x, 0.77, z, 0.08, 1.1, 0.02)
    }
  })
}

// Fire Station roof: a red hip roof with a cream fascia and four lifting eyes
// at the eaves. The origin is its underside, so it sits on the wall tops.
export const roofSize = { halfWidth: 2.3, halfDepth: 1.8, fascia: 0.15, ridgeHeight: 1.1, ridgeHalf: 0.7 }
function hipRoof() {
  return createPaintedProp('Fire station roof', ({ box, tube, hoop, shape }) => {
    const { halfWidth, halfDepth, fascia, ridgeHeight, ridgeHalf } = roofSize
    box(timber('#f1e3c2'), 0, fascia / 2, 0, halfWidth * 2, fascia, halfDepth * 2)
    box(timber('#7e3d2c'), 0, 0.006, 0, halfWidth * 2 - 0.1, 0.012, halfDepth * 2 - 0.1)
    const w = halfWidth - 0.04, d = halfDepth - 0.04, y = fascia
    const a = [-w, y, -d], b = [w, y, -d], c = [w, y, d], e = [-w, y, d]
    const p = [-ridgeHalf, ridgeHeight, 0], q = [ridgeHalf, ridgeHeight, 0]
    const triangles = [[a, b, q], [a, q, p], [c, e, p], [c, p, q], [b, c, q], [e, a, p]]
    const centre = [0, y + 0.3, 0]
    const vertices = []
    for (const [u, v, t] of triangles) {
      const ab = u.map((n, i) => v[i] - n), at = u.map((n, i) => t[i] - n)
      const normal = [ab[1] * at[2] - ab[2] * at[1], ab[2] * at[0] - ab[0] * at[2], ab[0] * at[1] - ab[1] * at[0]]
      const out = [0, 1, 2].map(i => (u[i] + v[i] + t[i]) / 3 - centre[i])
      const outward = normal[0] * out[0] + normal[1] * out[1] + normal[2] * out[2] > 0
      vertices.push(...(outward ? [u, v, t] : [u, t, v]).flat())
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geometry.computeVertexNormals()
    shape(geometry, '#c4513d', 0, 0, 0)
    geometry.dispose()
    // Dark ridge and hip caps read as tiles from the play camera.
    tube('#8f3328', 0, ridgeHeight, 0, 0.05, 0.05, ridgeHalf * 2, 0, 0, Math.PI / 2, 8)
    for (const end of [p, q]) {
      const sx = Math.sign(end[0])
      for (const sz of [-1, 1]) {
        const corner = [sx * w, y, sz * d]
        const dx = corner[0] - end[0], dy = corner[1] - end[1], dz = corner[2] - end[2]
        const length = Math.hypot(dx, dy, dz)
        const dir = new THREE.Vector3(dx, dy, dz).normalize()
        const rotation = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir))
        tube('#8f3328', (end[0] + corner[0]) / 2, (end[1] + corner[1]) / 2 + 0.02, (end[2] + corner[2]) / 2, 0.04, 0.04, length, rotation.x, rotation.y, rotation.z, 6)
      }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      hoop(metal('#e9c34b'), sx * 2.2, 0.22, sz * 1.7, 0.07, 0.016, 0, Math.PI / 4)
    }
  })
}

const cargoModels = { pallet, span: bridgeSpan, pipes: pipePallet, timber: timberPallet, bricks: brickPallet, roof: hipRoof }
const templates = new Map()
// Both the yard and a machine clone the same painted mesh. Its origin is the
// center of the resting underside, so attaching or releasing keeps the pose.
export function createCargo(kind) {
  if (!templates.has(kind)) {
    if (!Object.hasOwn(cargoModels, kind)) throw new RangeError('Unknown construction load: ' + kind)
    templates.set(kind, cargoModels[kind]())
  }
  return templates.get(kind).clone()
}
