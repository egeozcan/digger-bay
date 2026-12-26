import * as THREE from 'three'
import { createPaintedProp, stripedBall, trafficCone, turnedShell } from './cargo.js'
import { cable, enamel, fabric, metal, mineral, rubber, straw, timber } from './prop-material.js'

const tau = Math.PI * 2
const ink = '#29434a', ivory = '#fff3d4', coral = '#e45637'
const steel = metal('#869392'), dark = metal(ink), sides = [-1, 1]

export function coneModel({ block, stripe, shape }) {
  block(rubber('#28383d'), 0, 0.051, 0, 0.56, 0.102, 0.56, 0.04)
  block(rubber('#495355'), 0, 0.099, 0, 0.495, 0.026, 0.495, 0.012)
  for (const s of sides) {
    for (const f of sides) stripe('#f18b44', 0.184 * s, 0.114, 0.184 * f, 0.082, 0.024, -Math.PI / 2, 0, s * f * Math.PI / 4)
  }
  const shell = trafficCone()
  shape(shell, enamel('#ffffff'), 0, 0, 0)
  shell.dispose()
}

export function barrelModel({ shape, tube, box, stripe }) {
  const shell = turnedShell([
    [0, 0.001, ink], [0.348, 0.001, ink], [0.36, 0.03, '#516875'], [0.36, 0.074, ink],
    [0.329, 0.09, '#972d25'], [0.329, 0.27, coral], [0.35, 0.286, '#ff926b'],
    [0.35, 0.32, coral], [0.33, 0.34, '#ab4934'], [0.33, 0.36, coral],
    [0.331, 0.362, ivory], [0.331, 0.598, ivory], [0.33, 0.60, coral],
    [0.33, 0.62, '#af402f'], [0.35, 0.64, coral], [0.35, 0.67, '#ff926b'],
    [0.33, 0.69, coral], [0.33, 0.88, coral], [0.36, 0.89, ink], [0.36, 0.94, ink],
    [0.345, 0.96, '#829094'], [0.32, 0.96, ink], [0.31, 0.93, '#a24432'], [0, 0.93, coral],
  ], 16)
  shape(shell, enamel('#ffffff'), 0, 0, 0)
  shell.dispose()
  // One skewed paint mark flush with every other facet of the drum.
  const inset = 0.331 * Math.cos(Math.PI / 16) + 0.003
  for (let i = 0; i < 16; i += 2) {
    const mid = (i + 0.5) * tau / 16
    stripe(coral, inset * Math.sin(mid), 0.48, inset * Math.cos(mid), 0.074, 0.207, 0, mid, 0, 0.68)
  }
  for (const [x, r] of [[0.171, 0.071], [-0.187, 0.042]]) {
    tube(steel, x, 0.942, 0, r, r + 0.01, 0.025, 0, 0, 0, 8)
    tube(dark, x, 0.959, 0, r * 0.65, r * 0.65, 0.018, 0, 0, 0, 6)
    box(steel, x, 0.97, 0, r * 0.96, 0.009, 0.012)
  }
}

// Caps and reel flanges have their own surface. These sidewalls need no
// hidden end discs and leave a continuous hole through the reel's axle.
function sleeve(shape, finish, x, r, length, sides = 20) {
  const wall = new THREE.CylinderGeometry(r, r, length, sides, 1, true)
  shape(wall, finish, x, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2)
  wall.dispose()
}

function hayBale(radius) {
  return createPaintedProp('Rolling hay bale', ({ shape, face, box }) => {
    const bale = new THREE.CylinderGeometry(radius, radius, 1.36, 24, 4)
    const { position } = bale.attributes
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
      const a = Math.atan2(x, z)
      const size = 1 - 0.039 * (y / 0.68) ** 4 + 0.013 * Math.sin(7 * a + y) + 0.01 * Math.cos(11 * a - y)
      position.setXYZ(i, x * size, y, z * size)
    }
    shape(bale, straw('#e4b75b'), 0, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2)
    bale.dispose()
    for (const s of sides) {
      sleeve(shape, fabric('#67432b'), s * 0.374, radius + 0.017, 0.074, 24)
      sleeve(shape, fabric('#c79655'), s * 0.374, radius + 0.021, 0.032, 24)
      box(fabric('#a1723e'), s * 0.374, radius + 0.017, 0, 0.074, 0.054, 0.123, 0, 0.29)
      for (let i = 0; i < 41; i++) {
        const a = i * 2.4 + s * 0.45
        const tip = radius * (1.004 + 0.049 * Math.cos(i * 3.8))
        const point = (r, angle, x) => [s * x, r * Math.cos(angle), r * Math.sin(angle)]
        const p = point(radius * 0.92, a, 0.673)
        const q = point(radius * 0.94, a + 0.049, 0.687)
        const t = point(tip, a + 0.112, 0.695)
        const color = i % 2 ? '#f5cb6b' : '#c4903e'
        face(color, p, q, t)
        face(color, t, q, p)
      }
    }
  })
}

function cableReel(radius) {
  return createPaintedProp('Wooden cable spool', ({ shape, tube, stripe, beam, box, stamp }) => {
    const drum = radius * 0.63
    sleeve(shape, cable('#d87533'), 0, drum, 0.842)
    const hub = turnedShell([
      [0.101, 0.55, ink], [0.101, 0, '#0f2227'], [0.101, -0.55, ink],
      [0.144, -0.55, '#94a4a2'], [0.15, -0.531, ink], [0.15, 0.531, ink],
      [0.144, 0.55, '#94a4a2'], [0.101, 0.55, ink],
    ], 16)
    shape(hub, steel, 0, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2)
    hub.dispose()
    const flange = new THREE.RingGeometry(0.124, radius, 24)
    const bearing = new THREE.RingGeometry(0.131, 0.225, 16)
    for (const s of sides) {
      const yaw = s * Math.PI / 2
      sleeve(shape, timber('#976638'), s * 0.469, radius, 0.112, 24)
      for (const edge of [-1, 1]) {
        shape(flange, timber(edge > 0 ? '#dda463' : '#9d6c42'), s * (0.469 + edge * 0.056), 0, 0, 1, 1, 1, 0, edge * yaw)
        sleeve(shape, steel, s * (0.469 + edge * 0.038), radius + 0.003, 0.021, 24)
      }
      for (const y of [-0.45, -0.15, 0.15, 0.45]) {
        const width = 1.965 * Math.sqrt(radius * radius - y * y)
        stripe('#805636', s * 0.527, y, 0, width, 0.012, 0, yaw)
      }
      shape(bearing, dark, s * 0.531, 0, 0, 1, 1, 1, 0, yaw)
      for (let i = 0; i < 6; i++) {
        const a = (i + 0.5) * tau / 6, y = 0.469 * Math.cos(a), z = 0.469 * Math.sin(a)
        tube(dark, s * 0.531, y, z, 0.064, 0.064, 0.014, 0, 0, yaw, 8)
        tube(steel, s * 0.548, y, z, 0.039, 0.039, 0.033, 0, 0, yaw, 6)
      }
      stamp('power', '#fbbb36', s * 0.529, 0.352, 0, 0.203, 0.179, 0, yaw)
      stripe('#207779', s * 0.529, -0.338, 0, 0.297, 0.051, 0, yaw)
      stripe('#207779', s * 0.529, -0.409, 0, 0.19, 0.024, 0, yaw)
    }
    flange.dispose()
    bearing.dispose()
    // The loose end is held against the last coil by a keeper.
    beam(enamel('#e79943'), [0.26, drum, -0.04], [-0.12, drum + 0.02, 0.076], 0.029)
    box(dark, 0.082, drum + 0.012, 0.021, 0.088, 0.102, 0.12, 0, 0.32)
  })
}

function snowball(radius) {
  return createPaintedProp('Giant snowball', ({ shape, stone }) => {
    const snow = new THREE.SphereGeometry(1, 18, 12)
    const { position } = snow.attributes
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
      const scale = 1 + 0.032 * Math.sin(x * 9 + y * 4) * Math.sin(z * 7 - y)
      position.setXYZ(i, x * scale, y * scale, z * scale)
    }
    snow.computeVertexNormals()
    shape(snow, mineral('#edf5ff'), 0, 0, 0, radius, radius, radius)
    snow.dispose()
    for (let i = 0; i < 5; i++) {
      const a = 2.4 * i, r = radius * 0.91
      stone('#d1e4f2', r * Math.sin(a), r * Math.cos(a), Math.sin(a * 2) * 0.167, 0.137, 0.134, 0.185, a)
    }
  })
}

const toys = { ball: stripedBall, hay: hayBale, spool: cableReel, snowball }
export function rollingToy({ kind, radius }) {
  return toys[kind](radius)
}
