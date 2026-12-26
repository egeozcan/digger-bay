import * as THREE from 'three'
import { enamel, fabric, metal, timber } from './prop-material.js'

const tau = Math.PI * 2
const coral = '#df503c', teal = '#168886', gold = '#ffb841', cream = '#fff1cc'
const brass = metal(gold), sides = [-1, 1]

export function deck({ tube, box, shape, shell, stripe }) {
  shell(enamel(teal), [
    [3.85, 0, '#154956'], [3.85, 0.091, '#215865'], [3.798, 0.13, teal],
    [3.766, 0.29, teal], [3.789, 0.305, '#dd8624'], [3.762, 0.366, '#ffdc86'],
    [3.57, 0.371, '#a8743f'],
  ], 36)
  tube(timber('#eebd81'), 0, 0.401, 0, 3.567, 3.639, 0.12, 0, 0, 0, 36)
  for (const [radius, width, tint] of [[3.46, 0.072, teal], [3.29, 0.077, coral], [1.371, 0.044, teal], [1.253, 0.173, coral]]) {
    const ring = new THREE.RingGeometry(radius - width, radius, 36)
    shape(ring, tint, 0, 0.465, 0, 1, 1, 1, -Math.PI / 2)
    ring.dispose()
  }
  tube(enamel(teal), 0, 2.63, 0, 0.705, 0.705, 4.4, 0, 0, 0, 12)
  for (const y of [0.61, 4.38]) {
    tube(enamel(coral), 0, y, 0, 0.851, 0.851, 0.3)
    tube(brass, 0, y, 0, 0.877, 0.877, 0.089)
  }
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12, b = a + tau / 24
    box(cream, 0.693 * Math.cos(a), 2.495, 0.693 * Math.sin(a), 0.114, 3.514, 0.076, 0, -a)
    for (const y of [1.27, 3.605]) stripe(gold, 0.688 * Math.sin(b), y, 0.688 * Math.cos(b), 0.194, 0.194, 0, b, Math.PI / 4)
    stripe(coral, 3.067 * Math.cos(a), 0.465, 3.067 * Math.sin(a), 0.185, 0.185, -Math.PI / 2, 0, -a + Math.PI / 4)
  }
}

export function canopy({ box, tube, face, globe, beam, flag, stripe }) {
  const peak = [0, 6, 0]
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12, b = (i + 1) * tau / 12, mid = (a + b) / 2
    const edge = angle => [3.7 * Math.cos(angle), 4.4, 3.7 * Math.sin(angle)]
    const p = edge(a), q = edge(b), tint = fabric(i % 2 ? coral : cream)
    face(tint, peak, q, p)
    face(tint, peak, p, q)
    beam(brass, p, peak, 0.028)
    const x = Math.cos(mid), z = Math.sin(mid)
    box(teal, 3.554 * x, 4.248, 3.554 * z, 0.119, 0.331, 1.912, 0, -mid)
    for (const y of [4.402, 4.098]) box(brass, 3.571 * x, y, 3.571 * z, 0.137, 0.063, 1.924, 0, -mid)
    globe(cream, 3.613 * x, 4.251, 3.613 * z, 0.111, 0.123, 0.111)
    for (const s of sides) {
      stripe(gold, 3.621 * x - s * 0.569 * z, 4.247, 3.621 * z + s * 0.569 * x, 0.138, 0.138, 0, Math.PI / 2 - mid, Math.PI / 4)
    }
    // Alternating scallops hang below the brass rim. Use both faces so
    // they are also visible from the saddle and through the opposite side.
    const hem = t => [p[0] + (q[0] - p[0]) * t, 4.092 - Math.sin(Math.PI * t) * 0.26, p[2] + (q[2] - p[2]) * t]
    for (let k = 1; k < 6; k++) {
      const first = hem(0), last = hem(k / 6), next = hem((k + 1) / 6)
      face(tint, first, last, next)
      face(tint, next, last, first)
    }
    if (i % 2 === 0) {
      const x = 2.35 * Math.cos(a), z = 2.35 * Math.sin(a)
      tube(brass, x, 2.601, z, 0.053, 0.053, 4.451, 0, 0, 0, 8)
      for (const y of [0.541, 4.72]) tube(brass, x, y, z, 0.125, 0.125, 0.161, 0, 0, 0, 8)
    }
  }
  tube(teal, 0, 4.73, 0, 2.57, 2.6, 0.17, 0, 0, 0, 24)
  tube(brass, 0, 5.968, 0, 0.123, 0.467, 0.281, 0, 0, 0, 16)
  tube(brass, 0, 6.399, 0, 0.053, 0.117, 0.796)
  globe(enamel(coral), 0, 6.827, 0, 0.179, 0.179, 0.179)
  flag(0, 6.666, 0, 0.939, 0.506, teal)
}

const mane = '#613a31', hoof = '#452d2c', ink = '#222735'
const carving = new THREE.SphereGeometry(1, 10, 6)

export function pony(tint, saddle) {
  return ({ shape, globe, tube, box, beam }) => {
    const coat = tint
    shape(carving, coat, 0, 0, 0, 0.254, 0.267, 0.567)
    shape(carving, fabric(saddle), 0, 0.128, -0.037, 0.277, 0.183, 0.319)
    shape(carving, mane, 0, 0.286, -0.051, 0.217, 0.061, 0.245)
    tube(coat, 0, 0.322, 0.371, 0.144, 0.221, 0.635, 0.384, 0, 0, 9)
    tube(fabric(saddle), 0, 0.291, 0.357, 0.189, 0.199, 0.085, 0.384, 0, 0, 9)
    shape(carving, mane, 0, 0.449, 0.264, 0.138, 0.334, 0.112, 0.421)
    shape(carving, mane, 0, -0.085, -0.566, 0.104, 0.338, 0.124, 0.539)
    shape(carving, coat, 0, 0.6, 0.555, 0.191, 0.189, 0.272, 0.28)
    globe(cream, 0, 0.544, 0.766, 0.139, 0.118, 0.145)
    tube(saddle, 0, 0.556, 0.717, 0.148, 0.16, 0.058, Math.PI / 2 + 0.221, 0, 0, 10)
    for (const s of sides) {
      tube(coat, s * 0.101, 0.776, 0.465, 0.013, 0.069, 0.196, -0.21, 0, -s * 0.19, 6)
      globe(ink, s * 0.174, 0.64, 0.612, 0.03, 0.043, 0.041)
      globe(cream, s * 0.198, 0.651, 0.627, 0.009, 0.014, 0.013)
      globe(mane, s * 0.093, 0.563, 0.863, 0.015, 0.021, 0.018)
      beam(saddle, [s * 0.147, 0.55, 0.722], [s * 0.193, 0.536, 0.495], 0.014)
      beam(saddle, [s * 0.193, 0.536, 0.495], [s * 0.111, 0.736, 0.427], 0.016)
      tube(brass, s * 0.193, 0.535, 0.499, 0.041, 0.041, 0.027, 0, 0, Math.PI / 2, 7)
      box(fabric(saddle), s * 0.24, 0.012, -0.036, 0.034, 0.254, 0.256)
      box(gold, s * 0.263, 0.019, -0.036, 0.014, 0.103, 0.103, Math.PI / 4)
      for (const end of sides) {
        const pitch = end * (0.32 + s * 0.29), x = s * 0.132, z = end * 0.369
        tube(coat, x, -0.287, z, 0.084, 0.053, 0.409, -pitch, 0, 0, 7)
        tube(cream, x, -0.287 - 0.181 * Math.cos(pitch), z + 0.181 * Math.sin(pitch),
          0.064, 0.063, 0.071, -pitch, 0, 0, 7)
        box(hoof, x, -0.287 - 0.249 * Math.cos(pitch), z + 0.249 * Math.sin(pitch), 0.138, 0.101, 0.161, -pitch)
      }
    }
  }
}
