import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import { spanHalfLength } from './worksite-geometry.js'

export { spanHalfLength }

const TAU = Math.PI * 2

const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 })
const boxShape = new THREE.BoxGeometry(1, 1, 1)
const ball = new THREE.SphereGeometry(1, 16, 11)
const pebble = new THREE.IcosahedronGeometry(1, 1)
const poles = new Map()
const transform = new THREE.Object3D()

export function createPaintedProp(name, draw) {
  const parts = []
  function shape(geometry, color, x, y, z, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry.clone()
    part.deleteAttribute('uv')
    transform.position.set(x, y, z)
    transform.scale.set(w, h, d)
    transform.rotation.set(rx, ry, rz)
    transform.updateMatrix()
    part.applyMatrix4(transform.matrix)
    const tone = new THREE.Color(color)
    const colors = new Float32Array(part.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) tone.toArray(colors, i)
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    parts.push(part)
  }
  function box(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    shape(boxShape, color, x, y, z, w, h, d, rx, ry, rz)
  }
  function globe(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    shape(ball, color, x, y, z, w, h, d, rx, ry, rz)
  }
  function stone(color, x, y, z, w, h, d, spin = 0) {
    shape(pebble, color, x, y, z, w, h, d, 0, spin)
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
    const torus = new THREE.TorusGeometry(rad, width, 6, 32, arc)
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
    shape(cloth, color, x, y, z)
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
  draw({ box, globe, stone, tube, hoop, flag, ramp, beam, face })
  const geometry = mergeGeometries(parts, false)
  parts.forEach((part) => part.dispose())
  const mesh = new THREE.Mesh(geometry, paint)
  mesh.name = name
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

export const spanDeckHeight = 0.24

function palletBase(box) {
  // Forks pass between the three runners under the slatted top.
  for (const z of [-0.57, 0, 0.57]) box('#926540', 0, 0.025, z, 1.58, 0.05, 0.22)
  for (const x of [-0.67, 0, 0.67]) box('#a77648', x, 0.105, 0, 0.17, 0.12, 1.4)
  for (let i = 0; i < 6; i++)
    box(i % 2 ? '#c08c55' : '#d19f68', 0, 0.196, -0.588 + i * 0.235, 1.6, 0.064, 0.205)
}

function pallet() {
  return createPaintedProp('Strapped supply pallet', ({ box }) => {
    palletBase(box)
    const honey = '#dea964',
      light = '#eabf85',
      edge = '#aa7546',
      binding = '#478a8a'
    box('#af7d4b', 0, 0.744, 0, 1.4, 1.035, 1.12)
    for (let i = 0; i < 5; i++) {
      const y = 0.335 + i * 0.206
      for (const s of [-1, 1]) {
        box(i % 2 ? honey : '#d6a165', 0, y, s * 0.571, 1.43, 0.197, 0.038)
        box(i % 2 ? '#c8955f' : '#d39b61', s * 0.711, y, 0, 0.04, 0.197, 1.13)
      }
    }
    for (const x of [-0.673, 0.673])
      for (const z of [-0.553, 0.553]) {
        box(light, x, 0.748, z, 0.105, 1.065, 0.105)
      }
    for (const z of [-0.597, 0.597]) {
      box(edge, 0, 0.282, z, 1.46, 0.096, 0.065)
      box(light, 0, 1.208, z, 1.46, 0.101, 0.065)
      box('#dfb47b', 0, 0.747, z, 1.42, 0.105, 0.055, 0, 0, 0.555)
    }
    for (let i = 0; i < 5; i++) box(i % 2 ? honey : light, -0.57 + i * 0.285, 1.284, 0, 0.268, 0.062, 1.183)
    for (const x of [-0.425, 0.425]) {
      for (const side of [-1, 1]) {
        box(binding, x, 0.77, side * 0.638, 0.075, 1.082, 0.031)
        box('#d7d1b3', x, 0.7, side * 0.658, 0.108, 0.13, 0.021)
        box('#5a7370', x, 0.7, side * 0.673, 0.076, 0.068, 0.013)
      }
      box(binding, x, 1.329, 0, 0.076, 0.028, 1.296)
    }
    for (const sign of [-1, 1]) {
      // A simple handle recess lets the child recognize the wooden crate.
      box('#8b603e', sign * 0.733, 0.993, 0, 0.016, 0.096, 0.276)
      box('#d4a970', sign * 0.742, 0.929, 0, 0.029, 0.043, 0.31)
    }
  })
}

function bridgeSpan() {
  return createPaintedProp('Prefabricated bridge span', ({ box, tube }) => {
    const length = spanHalfLength * 2
    for (const z of [-0.78, 0, 0.78]) {
      box('#4d7174', 0, 0.067, z, length, 0.134, 0.145)
      box('#709094', 0, 0.018, z, length, 0.036, 0.218)
    }
    for (const x of [-2.18, -1.1, 0, 1.1, 2.18]) box('#5c8280', x, 0.122, 0, 0.105, 0.068, 1.9)
    box('#9c7951', 0, spanDeckHeight - .030, 0, length, .044, 1.96)
    for (let i = 0; i < 16; i++) {
      const width = length / 16
      box(
        ['#dbb27a', '#e3be87', '#d1a26e'][i % 3],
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
        tube('#f0b37b', x, 0.628, z, 0.051, 0.054, 0.032, 0, 0, 0, 8)
      }
    }
    for (const x of [-1.65, 1.65])
      for (const z of [-0.81, 0.81]) {
        box('#8b9b8d', x, 0.255, z, 0.19, 0.03, 0.13)
        tube('#516b6a', x, 0.278, z, 0.038, 0.045, 0.02, 0, 0, 0, 8)
      }
  })
}

function pipePallet() {
  return createPaintedProp('Drainpipe pallet', ({ box, tube, hoop }) => {
    palletBase(box)
    for (const [x, y] of [[-0.42, 0.45], [0, 0.45], [0.42, 0.45], [-0.21, 0.81], [0.21, 0.81]]) {
      tube('#529c9b', x, y, 0, 0.205, 0.205, 1.48, Math.PI / 2)
      for (const sign of [-1, 1]) {
        tube('#284d56', x, y, sign * 0.745, 0.163, 0.163, 0.012, Math.PI / 2)
        hoop('#92c7bb', x, y, sign * 0.745, 0.18, 0.023)
      }
    }
    for (const z of [-0.43, 0.43]) {
      box('#dfad48', 0, 1.01, z, 0.53, 0.04, 0.075)
      for (const sign of [-1, 1]) box('#dfad48', sign * 0.45, 0.69, z, 0.04, 0.76, 0.075, 0, 0, sign * 0.51)
    }
  })
}

function timberPallet() {
  return createPaintedProp('Banded lumber pallet', ({ box }) => {
    palletBase(box)
    for (let layer = 0; layer < 5; layer++) {
      for (let i = 0; i < 4; i++) {
        const color = ['#d58f52', '#e7b979', '#c78851'][(i + layer) % 3]
        box(color, (i - 1.5) * 0.32, 0.31 + layer * 0.15, 0.025 * ((i + layer) % 2), 0.305, 0.14, 1.9)
      }
    }
    for (const z of [-0.55, 0.55]) {
      box('#486c75', 0, 1, z, 1.29, 0.035, 0.09)
      for (const sign of [-1, 1]) box('#486c75', sign * 0.64, 0.62, z, 0.034, 0.76, 0.09)
    }
  })
}

const cargoModels = { pallet, span: bridgeSpan, pipes: pipePallet, timber: timberPallet }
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
