import * as THREE from 'three'
import { createPaintedProp } from './cargo.js'
import { enamel } from './prop-material.js'

const sides = [-1, 1], ink = '#21313f', cream = '#fff5d5'
const tau = Math.PI * 2

export function lilyPad({ shape, face, tube }) {
  // Leave the notch in the leaf open, with veins radiating from the stem.
  const pad = new THREE.CylinderGeometry(0.543, 0.531, 0.035, 18, 1, false, 0.65, tau - 0.41)
  shape(pad, '#539447', 0, 0.025, 0)
  pad.dispose()
  for (let i = 0; i < 9; i++) {
    const a = i * 0.655 + 0.896
    const p = (r, angle) => [r * Math.sin(angle), 0.045, r * Math.cos(angle)]
    face('#86b657', p(0.05, a - 0.171), p(0.447, a), p(0.05, a + 0.171))
  }
  for (let i = 0; i < 7; i++) {
    const a = i * tau / 7
    tube(i % 2 ? '#f8938b' : '#ffc7af', -0.328 + Math.sin(a) * 0.054, 0.099, 0.268 + Math.cos(a) * 0.054,
      0.009, 0.049, 0.139, Math.cos(a) * 0.93, 0, -Math.sin(a) * 0.93, 5)
  }
  tube('#ffd959', -0.328, 0.109, 0.268, 0.035, 0.047, 0.093, 0, 0, 0, 7)
}

export function frog({ globe, beam }) {
  const green = '#73bd47', lime = '#a4d755'
  globe(green, 0, 0.206, -0.015, 0.252, 0.187, 0.292)
  globe('#deeb84', 0, 0.169, 0.115, 0.203, 0.125, 0.188)
  globe(green, 0, 0.302, 0.102, 0.289, 0.143, 0.229)
  for (const s of sides) {
    globe(lime, s * 0.144, 0.409, 0.153, 0.108, 0.115, 0.099)
    globe(cream, s * 0.144, 0.422, 0.192, 0.09, 0.094, 0.079)
    globe(ink, s * 0.131, 0.425, 0.245, 0.059, 0.068, 0.051)
    globe('#ffffff', s * 0.131 - 0.011, 0.448, 0.291, 0.017, 0.02, 0.011)
    globe('#eb974e', s * 0.204, 0.287, 0.258, 0.043, 0.023, 0.014, 0, s * 0.67)
    beam(ink, [0, 0.25, 0.318], [s * 0.078, 0.255, 0.311], 0.009)
    beam(ink, [s * 0.078, 0.255, 0.311], [s * 0.136, 0.276, 0.302], 0.009)
    globe('#559943', s * 0.212, 0.137, -0.124, 0.125, 0.113, 0.175, 0.34)
    globe(green, s * 0.196, 0.14, 0.133, 0.057, 0.107, 0.068, -0.482, 0, s * 0.23)
    for (let i = -1; i <= 1; i++) globe(lime, s * (0.214 + i * 0.042), 0.066, 0.215, 0.029, 0.024, 0.073, 0, s * i * 0.37)
    for (let i = 0; i < 3; i++) globe('#478640', s * 0.111, 0.273 + i * 0.043, -0.218 + i * 0.06, 0.038, 0.017, 0.037)
  }
}

export function pigeon({ globe, tube, box }) {
  globe('#a8b7be', 0, 0.186, -0.018, 0.144, 0.128, 0.215, -0.31)
  globe('#358383', 0, 0.268, 0.112, 0.114, 0.095, 0.102)
  globe('#536d82', 0, 0.347, 0.139, 0.108, 0.112, 0.105)
  tube('#ffc255', 0, 0.32, 0.267, 0.008, 0.052, 0.112, 1.73, 0, 0, 6)
  box('#496273', 0, 0.175, -0.24, 0.183, 0.039, 0.166, 0.17)
  for (const s of sides) {
    globe('#ffc350', s * 0.091, 0.373, 0.187, 0.025, 0.028, 0.026)
    globe(ink, s * 0.105, 0.375, 0.196, 0.017, 0.018, 0.018)
    globe('#829caa', s * 0.12, 0.184, -0.063, 0.054, 0.096, 0.161, -0.098)
    for (const z of [-0.103, -0.05]) box('#445670', s * 0.168, 0.194, z, 0.009, 0.092, 0.023, 0.263)
    tube('#d07846', s * 0.057, 0.061, 0.027, 0.015, 0.016, 0.079, 0, 0, 0, 5)
    box('#ed8b48', s * 0.057, 0.021, 0.052, 0.052, 0.027, 0.091, 0, s * 0.285)
  }
}

function gull({ globe, tube, box }) {
  globe(cream, 0, -0.018, 0, 0.091, 0.081, 0.178)
  globe(cream, 0, 0.026, 0.166, 0.071, 0.068, 0.081)
  tube('#efa32c', 0, 0.009, 0.274, 0.009, 0.034, 0.114, 1.711, 0, 0, 5)
  box(cream, 0, 0.019, -0.183, 0.125, 0.016, 0.116, 0.181)
  for (const s of sides) globe(ink, 0.063 * s, 0.039, 0.183, 0.014, 0.014, 0.014)
}

function gullWing(s) {
  return ({ face }) => {
    const a = [0, 0, 0.105], b = [0, 0, -0.086]
    const c = [s * 0.369, 0.087, 0.098], d = [s * 0.432, 0.094, -0.104]
    const e = [s * 0.654, 0.011, -0.032], f = [s * 0.59, 0.038, -0.127]
    const tip = [s * 0.813, -0.072, -0.168]
    for (const [tint, p, q, r] of [[cream, a, b, c], [cream, b, c, d], ['#d3dedc', c, d, e], ['#d3dedc', d, e, f], [ink, e, f, tip]]) {
      face(tint, p, q, r)
      face(tint, r, q, p)
    }
  }
}

// A flock costs three draws, regardless of the number of birds. Keep the
// body level while the two wing batches pivot independently at the shoulder.
export function gullFlock(parent, count, bounds) {
  function batch(name, draw) {
    const { geometry, material } = createPaintedProp(name, draw)
    const mesh = new THREE.InstancedMesh(geometry, material, count)
    mesh.name = name
    mesh.boundingSphere = bounds
    parent.add(mesh)
    return mesh
  }
  const body = batch('Seagull', gull)
  const left = batch('Seagull left wing', gullWing(-1))
  const right = batch('Seagull right wing', gullWing(1))
  const pose = new THREE.Object3D()
  // Integrate the extra speed from a horn blast. Switching the multiplier
  // on the whole game clock would teleport the flock around its orbit.
  const flight = { energy: 0, burst: 0 }
  function advance(dt, startled) {
    flight.energy = THREE.MathUtils.damp(flight.energy, startled ? 1 : 0, 3.2, dt)
    flight.burst += dt * flight.energy
    return flight
  }
  function set(i, x, y, z, yaw, flap, scale = 1) {
    pose.position.set(x, y, z)
    pose.rotation.set(0, yaw, 0)
    pose.scale.setScalar(scale)
    pose.updateMatrix()
    body.setMatrixAt(i, pose.matrix)
    pose.rotation.z = -flap
    pose.updateMatrix()
    left.setMatrixAt(i, pose.matrix)
    pose.rotation.z = flap
    pose.updateMatrix()
    right.setMatrixAt(i, pose.matrix)
  }
  const meshes = [body, left, right]
  function upload() {
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true
  }
  return { meshes, count, advance, set, upload }
}

export function butterfly({ face, tube }) {
  tube(ink, 0, 0, 0, 0.017, 0.009, 0.222, Math.PI / 2, 0, 0, 5)
  for (const s of sides) {
    const root = [0, 0, 0]
    const points = [[0, 0.069], [0.179, 0.128], [0.205, 0.055], [0.118, -0.013], [0.139, -0.094], [0.079, -0.113], [0, -0.048]]
    const wing = (i, k) => [s * points[i][0] * k, points[i][0] * k * 0.4, points[i][1] * k]
    for (let i = 1; i < points.length; i++) {
      const a = wing(i - 1, 1), b = wing(i, 1), c = wing(i - 1, 0.83), d = wing(i, 0.83)
      for (const [color, p, q, r] of [[enamel('#ffffff'), root, c, d], [ink, a, b, c], [ink, b, c, d]]) {
        face(color, p, q, r)
        face(color, r, q, p)
      }
    }
  }
}
