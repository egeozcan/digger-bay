import * as THREE from 'three'
import { createPaintedProp, trafficCone, turnedShell } from './cargo.js'
import { mergeParts } from './batch-geometry.js'
import { fabric, metal, mineral, propMaterial, straw } from './prop-material.js'
import { layer } from './prop-textures.js'

// Digby the mole: one soft skinned body for every level, seven hats, his
// hills and hatches, the travelling bump, dandelion fluff and squeak rings.
// He faces local +Z. One model unit is his height without a hat.

const TAU = Math.PI * 2
const { clamp, lerp, smoothstep, damp } = THREE.MathUtils
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const glossy = (color) => ({ color, tile: layer.paint, scale: 1.2, roughness: 0.24, metalness: 0 })
const skin = (color) => ({ color, tile: layer.paint, scale: 1.4, roughness: 0.6, metalness: 0 })
const fine = new THREE.SphereGeometry(1, 24, 16)
const groundSize = 1.36, roofSize = 0.94

const plum = new THREE.Color('#76526f'), plumDark = new THREE.Color('#583b55')
const cream = new THREE.Color('#f3dfbd'), muzzleTone = new THREE.Color('#b190ac'), blush = new THREE.Color('#e58d97')

// ---------- Bones ----------
const bonePlan = {
  root: [null, 0, 0, 0],
  body: ['root', 0, 0, 0],
  head: ['body', 0, 0.5, 0],
  cheeks: ['head', 0, 0.655, 0.16],
  pupils: ['head', 0, 0.78, 0.3],
  lidL: ['head', 0.152, 0.925, 0.27],
  lidR: ['head', -0.152, 0.925, 0.27],
  mouth: ['head', 0, 0.575, 0.36],
  nose: ['head', 0, 0.69, 0.42],
  armL: ['body', 0.335, 0.53, 0.1],
  pawL: ['armL', 0.335, 0.27, 0.1],
  armR: ['body', -0.335, 0.53, 0.1],
  pawR: ['armR', -0.335, 0.27, 0.1],
  footL: ['body', 0.2, 0.07, 0.24],
  footR: ['body', -0.2, 0.07, 0.24],
  hat: ['head', 0, 0.97, -0.05],
}
const boneNames = Object.keys(bonePlan)
const B = Object.fromEntries(boneNames.map((name, i) => [name, i]))

function skinned(geometry, weigh) {
  const { position } = geometry.attributes, n = position.count
  const index = new Uint16Array(n * 4), weight = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) {
    const list = typeof weigh === 'string' ? [[B[weigh], 1]] : weigh(position.getX(i), position.getY(i), position.getZ(i))
    list.forEach(([bone, w], k) => {
      index[i * 4 + k] = bone
      weight[i * 4 + k] = w
    })
  }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4))
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4))
  return geometry
}

// ---------- Soft fur, poured from a few round blobs ----------
const blob = (x, y, z, rx, ry, rz) => (p) => {
  const dx = (p.x - x) / rx, dy = (p.y - y) / ry, dz = (p.z - z) / rz
  const a = Math.hypot(dx, dy, dz), b = Math.hypot(dx / rx, dy / ry, dz / rz)
  return b ? a * (a - 1) / b : -Math.min(rx, ry, rz)
}
const melt = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}
// Shoots out from the middle of a star-shaped blob until it leaves the fur.
function pour(middle, inside, paint, rows, columns) {
  const geometry = new THREE.SphereGeometry(1, columns, rows)
  const { position, normal } = geometry.attributes
  const color = new Float32Array(position.count * 3)
  const p = V(0, 0, 0), way = V(0, 0, 0), q = V(0, 0, 0), tone = new THREE.Color(), e = 0.004
  for (let i = 0; i < position.count; i++) {
    way.fromBufferAttribute(position, i).normalize()
    let far = 0
    for (let k = 0; k < 60; k++) {
      const d = inside(p.copy(middle).addScaledVector(way, far))
      if (d > -0.0004) break
      far -= d * 0.9
    }
    position.setXYZ(i, p.x, p.y, p.z)
    const at = (x, y, z) => inside(q.set(p.x + x, p.y + y, p.z + z))
    q.set(at(e, 0, 0) - at(-e, 0, 0), at(0, e, 0) - at(0, -e, 0), at(0, 0, e) - at(0, 0, -e))
    const [nx, ny, nz] = [q.x, q.y, q.z], l = Math.hypot(nx, ny, nz) || 1
    normal.setXYZ(i, nx / l, ny / l, nz / l)
    paint(p, tone)
    color.set([tone.r, tone.g, tone.b], i * 3)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  geometry.deleteAttribute('uv')
  return geometry
}
const spot = (p, x, y, z, r) => Math.exp(-((p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2) / (r * r))

function furBody() {
  const parts = [
    blob(0, 0.36, 0, 0.42, 0.375, 0.38), blob(0, 0.755, 0.015, 0.35, 0.295, 0.315),
    blob(0, 0.665, 0.27, 0.15, 0.115, 0.17), blob(0.185, 0.645, 0.19, 0.13, 0.11, 0.12), blob(-0.185, 0.645, 0.19, 0.13, 0.11, 0.12),
  ]
  const shape = (p) => {
    let d = melt(parts[0](p), parts[1](p), 0.17)
    d = melt(d, parts[2](p), 0.11)
    return melt(melt(d, parts[3](p), 0.08), parts[4](p), 0.08)
  }
  const paint = (p, tone) => {
    tone.copy(plum).lerp(plumDark, clamp(0.55 - p.y * 0.55, 0, 0.6))
    const belly = 1 - smoothstep(Math.hypot(p.x / 0.27, (p.y - 0.3) / 0.27), 0.86, 1.04)
    if (p.z > 0) tone.lerp(cream, belly)
    if (p.z > 0) tone.lerp(muzzleTone, Math.min(1, 1.15 * spot(p, 0, 0.63, 0.42, 0.17)))
    tone.lerp(blush, 0.75 * Math.min(1, spot(p, 0.25, 0.64, 0.27, 0.075) + spot(p, -0.25, 0.64, 0.27, 0.075)))
  }
  return skinned(pour(V(0, 0.55, 0.03), shape, paint, 46, 60), (x, y, z) => {
    const top = smoothstep(y, 0.4, 0.62)
    const puff = 0.85 * top * Math.min(1, 1.2 * Math.exp(-((Math.abs(x) - 0.22) ** 2 + (y - 0.645) ** 2 + (z - 0.22) ** 2) / 0.018))
    return [[B.body, 1 - top], [B.head, top - puff], [B.cheeks, puff]]
  })
}
function furArm(side) {
  const x = 0.335 * side, upper = blob(x, 0.5, 0.1, 0.115, 0.13, 0.115), lower = blob(x, 0.33, 0.1, 0.1, 0.13, 0.1)
  const name = side > 0 ? 'L' : 'R'
  return skinned(pour(V(x, 0.42, 0.1), (p) => melt(upper(p), lower(p), 0.12), (p, tone) => tone.copy(plumDark).lerp(plum, 0.5 + p.y), 14, 16), (_, y) => {
    const hand = 1 - smoothstep(y, 0.24, 0.32)
    return [[B['arm' + name], 1 - hand], [B['paw' + name], hand]]
  })
}

// ---------- The painted parts: glasses, nose, paws, feet ----------
function trimmings() {
  const parts = []
  const add = (bone, draw) => parts.push(skinned(createPaintedProp(bone, draw).geometry, bone))
  const pink = skin('#ff9fa0'), pinkDeep = skin('#f07f88'), claw = glossy('#fff1d8'), frame = glossy('#23495c')
  const eyeX = 0.152, eyeY = 0.785, eyeZ = 0.322, out = 0.2
  add('head', ({ shape, hoop, tube, box, beam }) => {
    for (const s of [-1, 1]) {
      // Thick round glasses make his eyes enormous.
      shape(fine, glossy('#fffdf4'), s * eyeX, eyeY, eyeZ, 0.128, 0.128, 0.05, 0, s * out)
      hoop(frame, s * eyeX, eyeY, eyeZ + 0.022, 0.136, 0.033, 0, s * out)
      beam(frame, [s * 0.275, eyeY + 0.02, eyeZ - 0.01], [s * 0.335, eyeY + 0.03, 0.05], 0.02)
      for (const [dy, dz] of [[0.03, 0.09], [-0.012, 0.1]]) {
        beam(fabric('#4b3450'), [s * 0.1, 0.655 + dy * 0.4, 0.37], [s * 0.29, 0.66 + dy * 2, 0.33 + dz * 0.3], 0.0065)
      }
    }
    tube(frame, 0, eyeY + 0.012, eyeZ + 0.04, 0.024, 0.024, 0.07, 0, 0, Math.PI / 2, 8)
    // A little smile and two buck teeth.
    hoop(fabric('#4a2c42'), 0, 0.648, 0.418, 0.088, 0.013, 0.42, 0, Math.PI + 0.3, Math.PI - 0.6)
    for (const s of [-1, 1]) box(glossy('#fffaf0'), s * 0.021, 0.545, 0.43, 0.037, 0.05, 0.02, 0.2)
  })
  add('pupils', ({ shape }) => {
    const globe = (...args) => shape(fine, ...args)
    for (const s of [-1, 1]) {
      const x = s * (eyeX - 0.022), z = eyeZ + 0.05
      globe(glossy('#2b1a30'), x, eyeY - 0.008, z, 0.066, 0.075, 0.02, 0, s * out * 0.6)
      globe(glossy('#ffffff'), x + 0.024, eyeY + 0.024, z + 0.016, 0.024, 0.026, 0.01)
      globe(glossy('#ffffff'), x - 0.02, eyeY - 0.034, z + 0.016, 0.011, 0.012, 0.008)
    }
  })
  for (const s of [-1, 1]) {
    add(s > 0 ? 'lidL' : 'lidR', ({ shape, hoop }) => {
      shape(fine, fabric('#b288ac'), s * eyeX, eyeY, eyeZ + 0.012, 0.134, 0.136, 0.068, 0, s * out)
      hoop(fabric('#3f2844'), s * eyeX, eyeY + 0.03, eyeZ + 0.052, 0.092, 0.017, 0.25, s * out, Math.PI + 0.35, Math.PI - 0.7)
    })
    const name = s > 0 ? 'L' : 'R', x = 0.335 * s
    // Big digging paws: a round palm, four fat fingers and blunt nails.
    add('paw' + name, ({ shape }) => {
      const globe = (...args) => shape(fine, ...args)
      globe(pink, x, 0.185, 0.105, 0.138, 0.125, 0.07)
      globe(pinkDeep, x, 0.18, 0.156, 0.07, 0.058, 0.024)
      for (let i = 0; i < 4; i++) {
        const a = (i - 1.5) * 0.4
        globe(pink, x + 0.14 * Math.sin(a), 0.185 - 0.135 * Math.cos(a), 0.107, 0.045, 0.072, 0.05, 0, 0, a)
        globe(claw, x + 0.196 * Math.sin(a), 0.185 - 0.19 * Math.cos(a), 0.116, 0.027, 0.034, 0.03, 0, 0, a)
      }
      globe(pink, x - s * 0.128, 0.22, 0.12, 0.043, 0.068, 0.046, 0, 0, -s * 1.1)
    })
    add('foot' + name, ({ shape }) => {
      const globe = (...args) => shape(fine, ...args)
      globe(pink, s * 0.2, 0.075, 0.33, 0.1, 0.075, 0.17)
      globe(pinkDeep, s * 0.2, 0.09, 0.478, 0.055, 0.05, 0.03)
      for (const i of [-1, 0, 1]) globe(pink, s * 0.2 + i * 0.062, 0.115 - Math.abs(i) * 0.012, 0.475, 0.036, 0.042, 0.04)
    })
  }
  add('nose', ({ shape }) => {
    const globe = (...args) => shape(fine, ...args)
    globe(glossy('#ff8f96'), 0, 0.705, 0.455, 0.082, 0.07, 0.068)
    globe(glossy('#ffffff'), 0.024, 0.735, 0.51, 0.022, 0.014, 0.012)
  })
  add('mouth', ({ shape }) => {
    shape(fine, fabric('#6d2b40'), 0, 0.548, 0.392, 0.082, 0.078, 0.05, 0.3)
    shape(fine, skin('#ff8b94'), 0, 0.51, 0.41, 0.05, 0.036, 0.04, 0.3)
  })
  add('body', ({ tube }) => tube(pink, 0, 0.17, -0.41, 0.016, 0.04, 0.17, -1.9, 0, 0, 8))
  const geometry = mergeParts(parts)
  parts.forEach((part) => part.dispose())
  return geometry
}

// ---------- Seven hats. The origin sits on the crown of his head. ----------
const hats = {
  // Hard hat
  free: ({ shape, box, tube, globe }) => {
    const yellow = '#ffc638', deep = '#e9a21e'
    const dome = turnedShell([[0.4, -0.04, deep], [0.405, 0.02, yellow], [0.39, 0.12, yellow], [0.33, 0.25, yellow], [0.21, 0.345, '#ffd35e'], [0.08, 0.38, '#ffd76c'], [0, 0.385, '#ffd76c']], 24)
    shape(dome, '#ffffff', 0, 0, 0)
    tube(yellow, 0, -0.03, 0, 0.47, 0.49, 0.045, 0, 0, 0, 24)
    globe(yellow, 0, -0.035, 0.36, 0.34, 0.03, 0.26, 0.12)
    for (const [x, r] of [[-0.15, 0.9], [0, 1], [0.15, 0.9]]) {
      for (let i = 0; i < 7; i++) {
        const a = (i - 3) * 0.36
        box(x ? yellow : '#ffd76c', x, 0.02 + 0.375 * r * Math.cos(a), 0.375 * r * Math.sin(a), 0.075, 0.05, 0.16, a)
      }
    }
    globe('#fff4d6', 0, 0.13, 0.385, 0.085, 0.085, 0.035, -0.25)
    globe('#38a79f', 0, 0.13, 0.41, 0.052, 0.052, 0.025, -0.25)
  },
  // Straw boater
  sandpit: ({ tube, box, shape }) => {
    const hay = straw('#f2d07f'), edge = straw('#d9a94f')
    const brim = turnedShell([[0.27, -0.03, '#e7c06c'], [0.5, -0.035, '#dfb35a'], [0.52, -0.01, '#c99440'], [0.5, 0.018, '#f0cd7c'], [0.27, 0.025, '#f5d78e']], 28)
    shape(brim, straw('#ffffff'), 0, 0, 0)
    tube(hay, 0, 0.12, 0, 0.31, 0.325, 0.24, 0, 0, 0, 24)
    tube(edge, 0, 0.238, 0, 0.3, 0.318, 0.026, 0, 0, 0, 24)
    tube(fabric('#e85d4a'), 0, 0.075, 0, 0.332, 0.334, 0.095, 0, 0, 0, 24)
    tube(fabric('#fff2d8'), 0, 0.075, 0, 0.337, 0.339, 0.03, 0, 0, 0, 24)
    for (const s of [-1, 1]) {
      box(fabric('#e85d4a'), 0.335, 0.085 + s * 0.012, -0.02 + s * 0.075, 0.045, 0.1, 0.13, s * 0.35)
      box(fabric('#d24a3b'), 0.35, -0.03, -0.02 + s * 0.05, 0.025, 0.17, 0.07, s * 0.35)
    }
    box(fabric('#c33f33'), 0.35, 0.08, -0.02, 0.05, 0.07, 0.06)
  },
  // Lily pad, with a passenger
  pond: ({ shape, globe, beam }) => {
    const pad = new THREE.CircleGeometry(1, 40, 0.3, TAU - 0.6)
    pad.rotateX(-Math.PI / 2)
    pad.rotateY(-0.5)
    const { position } = pad.attributes
    const ring = []
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i), r = Math.hypot(x, z)
      position.setY(i, r > 0.5 ? 0.1 + 0.035 * Math.sin(6 * Math.atan2(z, x)) : 0)
      if (r > 0.5) ring.push([x, position.getY(i), z])
    }
    const under = pad.clone()
    under.setIndex([...pad.index.array].reverse())
    pad.computeVertexNormals()
    under.computeVertexNormals()
    const green = fabric('#5fb04c')
    shape(pad, green, 0, 0.03, 0, 0.54, 1, 0.54)
    shape(under, fabric('#3f8a45'), 0, 0.005, 0, 0.545, 1, 0.545)
    ring.forEach(([x, y, z], i) => {
      if (i) beam(fabric('#8fd069'), [ring[i - 1][0] * 0.54, ring[i - 1][1] + 0.022, ring[i - 1][2] * 0.54], [x * 0.54, y + 0.022, z * 0.54], 0.026)
      if (i % 5 === 2) beam(fabric('#92cf6c'), [0, 0.04, 0], [x * 0.5, y + 0.03, z * 0.5], 0.012)
    })
    // A water lily behind and a tiny frog in front.
    for (let layerOf = 0; layerOf < 2; layerOf++) for (let i = 0; i < 7; i++) {
      const a = (i + layerOf * 0.5) * TAU / 7, r = layerOf ? 0.06 : 0.11
      globe(layerOf ? '#ffd3dd' : '#ff9db8', -0.2 + r * Math.sin(a), 0.13 + layerOf * 0.045, -0.17 + r * Math.cos(a), 0.045, 0.026, 0.085, layerOf ? -1 : -0.6, a, 0)
    }
    globe('#ffd152', -0.2, 0.18, -0.17, 0.045, 0.04, 0.045)
    const frog = glossy('#a5d63f')
    globe(frog, 0.13, 0.15, 0.13, 0.115, 0.095, 0.115)
    globe(frog, 0.14, 0.225, 0.17, 0.1, 0.07, 0.085)
    globe('#f2f2b4', 0.145, 0.15, 0.205, 0.07, 0.07, 0.045)
    for (const s of [-1, 1]) {
      globe(frog, 0.14 + s * 0.055, 0.29, 0.18, 0.04, 0.042, 0.038)
      globe(glossy('#fffdf0'), 0.143 + s * 0.056, 0.295, 0.206, 0.028, 0.03, 0.018)
      globe(glossy('#26313a'), 0.145 + s * 0.054, 0.294, 0.223, 0.014, 0.017, 0.008)
      globe(frog, 0.13 + s * 0.11, 0.1, 0.13, 0.045, 0.045, 0.08, 0, s * 0.5)
      globe(frog, 0.135 + s * 0.075, 0.07, 0.235, 0.04, 0.018, 0.045)
    }
  },
  // Traffic cone
  road: ({ shape, box }) => {
    const cone = trafficCone()
    shape(cone, '#ffffff', 0, -0.13, 0, 1.4, 1.22, 1.4)
    box('#e2602a', 0, -0.03, 0, 0.8, 0.07, 0.8)
    box('#ff8c45', 0, 0.018, 0, 0.7, 0.035, 0.7)
    for (const x of [-1, 1]) for (const z of [-1, 1]) box('#3b4a50', x * 0.33, -0.075, z * 0.33, 0.12, 0.04, 0.12)
  },
  // Flying cap and goggles
  depot: ({ shape, globe, hoop, tube, box, beam }) => {
    const leather = fabric('#9a5a35'), fleece = fabric('#fff0d3')
    const cap = turnedShell([[0.395, -0.14, '#8a4d2d'], [0.405, -0.02, '#a3623a'], [0.37, 0.12, '#a8663d'], [0.27, 0.225, '#ad6a40'], [0.12, 0.275, '#b37146'], [0, 0.285, '#b37146']], 24)
    shape(cap, fabric('#ffffff'), 0, 0, -0.03, 1, 1, 0.98)
    beam(fabric('#7a4327'), [0, 0.262, 0.1], [0, 0.262, -0.16], 0.02)
    for (let i = 0; i < 15; i++) {
      const a = (i - 7) * 0.2 + Math.PI
      globe(fleece, 0.4 * Math.sin(a), -0.125, -0.03 + 0.39 * Math.cos(a), 0.062, 0.055, 0.055)
    }
    for (const s of [-1, 1]) {
      globe(leather, s * 0.4, -0.3, 0.0, 0.065, 0.2, 0.15)
      globe(fleece, s * 0.385, -0.44, 0.01, 0.07, 0.075, 0.12)
      globe(fleece, s * 0.41, -0.2, 0.13, 0.05, 0.13, 0.045)
      // Goggles pushed up on the brow
      tube(metal('#f0b93a'), s * 0.155, 0.06, 0.375, 0.155, 0.165, 0.12, Math.PI / 2 - 0.35, 0, 0, 20)
      globe(glossy('#7fd3ee'), s * 0.155, 0.083, 0.425, 0.118, 0.118, 0.035, -0.35)
      globe(glossy('#ffffff'), s * 0.155 + 0.04, 0.135, 0.447, 0.036, 0.022, 0.012, -0.35, 0, -0.5)
      hoop(fabric('#5b3524'), s * 0.155, 0.075, 0.42, 0.135, 0.022, -0.35)
      box(fabric('#4c2f24'), s * 0.345, 0.03, 0.17, 0.05, 0.085, 0.3, 0, -s * 0.35)
    }
    tube(metal('#f0b93a'), 0, 0.07, 0.4, 0.028, 0.028, 0.08, 0, 0, Math.PI / 2, 8)
  },
  // Bobble hat
  bridge: ({ shape, globe }) => {
    const red = '#e2574c', white = '#fff3dc', teal = '#3aa39c'
    const knit = turnedShell([[0.385, -0.02, red], [0.39, 0.06, red], [0.388, 0.065, white], [0.37, 0.14, white], [0.368, 0.145, teal], [0.335, 0.215, teal],
      [0.332, 0.22, white], [0.28, 0.29, white], [0.278, 0.295, red], [0.18, 0.375, red], [0.06, 0.41, red], [0, 0.415, red]], 26)
    shape(knit, fabric('#ffffff'), 0, 0, 0)
    for (let i = 0; i < 22; i++) {
      const a = i * TAU / 22
      globe(fabric(i % 2 ? '#fff6e4' : '#f3e2c4'), 0.395 * Math.sin(a), -0.045, 0.395 * Math.cos(a), 0.062, 0.095, 0.05, 0, a)
    }
    // Nobody can miss the bobble.
    for (let i = 0; i < 26; i++) {
      const y = 1 - 2 * (i + 0.5) / 26, r = Math.sqrt(1 - y * y), a = i * 2.39996
      globe(fabric(i % 3 ? '#fff8ea' : '#ffe3d6'), 0.115 * r * Math.cos(a), 0.52 + 0.115 * y, 0.115 * r * Math.sin(a), 0.072, 0.072, 0.072)
    }
    globe(fabric('#ffeedd'), 0, 0.52, 0, 0.135, 0.135, 0.135)
  },
  // Fire helmet
  firehouse: ({ shape, box, globe, tube }) => {
    const red = '#d9402f', gold = metal('#f4bd3d')
    const dome = turnedShell([[0.375, -0.03, '#b93325'], [0.375, 0.05, red], [0.35, 0.17, red], [0.27, 0.285, '#e2503d'], [0.14, 0.355, '#e85f4a'], [0, 0.375, '#e85f4a']], 24)
    shape(dome, '#ffffff', 0, 0, 0)
    tube(gold, 0, 0.0, 0, 0.386, 0.392, 0.05, 0, 0, 0, 24)
    globe(red, 0, -0.035, -0.07, 0.49, 0.03, 0.56)
    globe('#b93325', 0, -0.052, -0.07, 0.475, 0.024, 0.545)
    globe(red, 0, -0.1, -0.5, 0.27, 0.03, 0.17, -0.5)
    for (let i = 0; i < 9; i++) {
      const a = (i - 4) * 0.33
      box(gold, 0, 0.03 + 0.37 * Math.cos(a), 0.375 * Math.sin(a), 0.055, 0.1, 0.15, a)
    }
    // The badge: a gold shield and a flame.
    box(gold, 0, 0.17, 0.375, 0.25, 0.22, 0.035, -0.32)
    globe(gold, 0, 0.065, 0.41, 0.125, 0.09, 0.02, -0.32)
    globe('#fff2d2', 0, 0.165, 0.395, 0.09, 0.105, 0.02, -0.32)
    globe('#ff8a3c', 0, 0.15, 0.415, 0.052, 0.07, 0.016, -0.32)
    globe('#ffd34f', 0, 0.135, 0.43, 0.028, 0.04, 0.012, -0.32)
  },
}

// ---------- Earth and hatches ----------
const rough = (x, z, k) => 0.5 * Math.sin(x * 9.1 * k + 1.3) * Math.sin(z * 8.3 * k + 0.4) + 0.5 * Math.sin(x * 15.7 * k - z * 13.1 * k + 2.1)
function crumble(geometry, amount) {
  const { position } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    if (y < 0.02) continue
    const n = 1 + amount * rough(x, z, 1)
    position.setXYZ(i, x * n, y * (1 + amount * 1.6 * rough(z + 2, x, 1.3)), z * n)
  }
  geometry.computeVertexNormals()
  return geometry
}
export const rimHeight = { sand: 0.5, soil: 0.5, grass: 0.5, snow: 0.5, paving: 0.36, wood: 0.36 }
const earthy = (color) => ({ color, tile: layer.mineral, scale: 0.8, roughness: 0.97, metalness: 0 })
function earthRing() {
  return createPaintedProp('Molehill', ({ shape, stone }) => {
    const ring = crumble(turnedShell([[1.3, -0.03, '#ffffff'], [1.22, 0.07, '#fbf3e8'], [1.05, 0.23, '#f4e9dc'], [0.9, 0.4, '#eadccd'], [0.78, 0.5, '#f5ebdf'],
      [0.68, 0.5, '#d8c4b0'], [0.6, 0.4, '#8d745f'], [0.55, 0.2, '#4b382c'], [0.45, 0.05, '#33251e'], [0, 0.03, '#2b1f1a']], 30), 0.055)
    shape(ring, earthy('#ffffff'), 0, 0, 0)
    for (let i = 0; i < 17; i++) {
      const a = i * 2.39996, r = 0.86 + 0.42 * ((i * 0.618) % 1), y = 0.5 * clamp((1.3 - r) / 0.5, 0, 1)
      const s = 0.05 + 0.055 * ((i * 0.37) % 1)
      stone(i % 3 ? '#efe2d2' : '#cdb9a5', r * Math.sin(a), y, r * Math.cos(a), s * 1.2, s, s, a)
    }
  }).geometry
}
function earthMound() {
  return createPaintedProp('Loose earth', ({ shape, stone }) => {
    const dome = crumble(turnedShell([[1, -0.04, '#fdf6ec'], [0.93, 0.2, '#f3e7d9'], [0.76, 0.55, '#ecdfd0'], [0.5, 0.84, '#e4d4c3'], [0.22, 0.98, '#e9dbcb'], [0, 1, '#e9dbcb']], 20), 0.09)
    shape(dome, earthy('#ffffff'), 0, 0, 0)
    for (let i = 0; i < 10; i++) {
      const a = i * 2.39996, r = 0.25 + 0.7 * ((i * 0.618) % 1), y = Math.sqrt(1 - r * r * 0.95)
      const s = 0.1 + 0.08 * ((i * 0.41) % 1)
      stone(i % 2 ? '#d8c6b2' : '#c0a88f', r * Math.sin(a), y, r * Math.cos(a), s * 1.2, s, s, a)
    }
  }).geometry
}
function hatchRing() {
  return createPaintedProp('Round hatch', ({ shape, tube }) => {
    const ring = turnedShell([[1.25, -0.02, '#4d7d80'], [1.22, 0.07, '#69a3a2'], [1.0, 0.2, '#7cb7b1'], [0.86, 0.34, '#6ea9a6'], [0.79, 0.365, '#f3bd45'],
      [0.69, 0.365, '#ffd367'], [0.66, 0.33, '#b98227'], [0.63, 0.1, '#27363c'], [0, 0.04, '#1c272c']], 30)
    shape(ring, metal('#ffffff'), 0, 0, 0)
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10
      tube(metal('#ffe2a0'), 1.08 * Math.sin(a), 0.165, 1.08 * Math.cos(a), 0.05, 0.06, 0.06, 0, 0, 0, 8)
    }
  }).geometry
}
function hatchLid() {
  return createPaintedProp('Hatch lid', ({ shape, tube, hoop, box }) => {
    const lid = turnedShell([[0, -0.03, '#3d6468'], [0.69, -0.03, '#3d6468'], [0.72, 0.02, '#e59a38'], [0.69, 0.055, '#ffc353'], [0.6, 0.075, '#4f8d8f'], [0.35, 0.115, '#61a3a2'], [0, 0.13, '#6cb0ad']], 28)
    shape(lid, metal('#ffffff'), 0, 0, 0)
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8
      box(metal('#3f787b'), 0.42 * Math.sin(a), 0.112, 0.42 * Math.cos(a), 0.06, 0.035, 0.28, 0.12, a)
    }
    tube(metal('#ffc353'), 0, 0.135, 0, 0.15, 0.17, 0.05, 0, 0, 0, 16)
    hoop(metal('#fff0c0'), 0, 0.17, 0, 0.09, 0.022, Math.PI / 2)
  }).geometry
}
function dandelion() {
  return createPaintedProp('Dandelion seed', ({ beam, globe }) => {
    beam(fabric('#e9d9b0'), [0, -0.5, 0], [0, 0, 0], 0.03)
    globe(fabric('#a8803f'), 0, -0.55, 0, 0.05, 0.12, 0.05)
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8, up = i % 2 ? 0.32 : 0.12
      beam(fabric('#fffdf2'), [0, 0, 0], [0.5 * Math.sin(a), up, 0.5 * Math.cos(a)], 0.028)
    }
  }).geometry
}

// ---------- Light effects: the hat's glow and the squeak rings ----------
// One flat square that always turns to the camera draws both.
function sparkleMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { glow: { value: 0 }, squeak: { value: 1 }, time: { value: 0 } },
    vertexShader: 'varying vec2 at; void main(){at=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 at; uniform float glow, squeak, time;
    void main(){
      float r=length(at), a=atan(at.x,at.y);
      float halo=glow*(.95+.1*sin(time*5.))*pow(max(0.,1.-r/.72),1.6);
      float rays=glow*.3*(.5+.5*cos(a*10.+time*.7))*smoothstep(.95,.25,r);
      float ring=0.;
      for(int i=0;i<3;i++){
        float s=squeak*1.5-float(i)*.2;
        if(s<=0.||s>=1.) continue;
        float w=.034*(1.-.45*s);
        ring=max(ring,(1.-smoothstep(w*.55,w,abs(r-(.3+.62*s))))*(1.-s*s));
      }
      // Rings leave from both sides of his head, like in a comic.
      ring*=smoothstep(.30,.42,abs(at.x)/max(r,.001))*smoothstep(-.75,-.35,at.y/max(r,.001));
      vec3 color=mix(vec3(1.,.80,.30),vec3(1.,.97,.80),ring);
      gl_FragColor=vec4(color,clamp(halo+rays+ring*.95,0.,1.));
      #include <colorspace_fragment>
    }`,
  })
}

const tints = { sand: '#f0c183', soil: '#c49a6f', grass: '#a87c55', snow: '#f7fbff' }
// Where he sits, found from the shape of each cab roof: the group that turns
// with the cab, and a place clear of the beacon, boom and mast.
const seats = {
  excavator: ['slewing house', -0.62, 2.045, 0.4],
  truck: [null, -0.06, 2.62, 0.84],
  dozer: [null, 0.06, 2.83, -0.52],
  forklift: [null, 0.08, 2.74, -0.03],
  crane: ['crane slewing house', -0.68, 1.77, 0.55],
}

export function createMolePicture(context, view) {
  const { rigs, world, camera } = context
  const root = new THREE.Group()
  root.name = 'Digby'

  // ---------- Digby ----------
  const figure = new THREE.Group()
  root.add(figure)
  const bones = boneNames.map((name) => Object.assign(new THREE.Bone(), { name }))
  const bone = Object.fromEntries(boneNames.map((name, i) => [name, bones[i]]))
  const rest = {}
  for (const [name, [parent, x, y, z]] of Object.entries(bonePlan)) {
    bone[name].position.set(x, y, z)
    if (parent) {
      const [, px, py, pz] = bonePlan[parent]
      bone[name].position.sub(V(px, py, pz))
      bone[parent].add(bone[name])
    }
    rest[name] = bone[name].position.clone()
  }
  figure.add(bone.root)
  figure.updateMatrixWorld(true)
  const skeleton = new THREE.Skeleton(bones)
  const velvet = new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.95, sheen: 1, sheenRoughness: 0.42, sheenColor: '#d3a0c6',
  })
  const fur = mergeParts([furBody(), furArm(1), furArm(-1)])
  for (const [geometry, material, name] of [[fur, velvet, 'Digby fur'], [trimmings(), propMaterial, 'Digby glasses and paws']]) {
    const mesh = new THREE.SkinnedMesh(geometry, material)
    mesh.name = name
    mesh.castShadow = material === velvet
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.bind(skeleton)
    figure.add(mesh)
  }
  const hatMeshes = new Map()
  let hat
  function wear(levelId) {
    if (!hatMeshes.has(levelId)) {
      const mesh = createPaintedProp('Digby hat', hats[levelId] ?? hats.free)
      mesh.frustumCulled = false
      hatMeshes.set(levelId, mesh)
      bone.hat.add(mesh)
    }
    for (const [id, mesh] of hatMeshes) mesh.visible = id === levelId
    hat = hatMeshes.get(levelId)
  }

  // ---------- Hills, lids and the travelling bump ----------
  const trailLength = 16
  const batch = (geometry, count, tinted) => {
    const mesh = new THREE.InstancedMesh(geometry, propMaterial, count)
    mesh.frustumCulled = false
    mesh.castShadow = mesh.receiveShadow = true
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    if (tinted) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3)
    root.add(mesh)
    return mesh
  }
  const earth = batch(earthRing(), 3, true), loose = batch(earthMound(), 4 + trailLength, true)
  const hatch = batch(hatchRing(), 3), lids = batch(hatchLid(), 4)
  const fluff = batch(dandelion(), 30)
  fluff.castShadow = false
  const seeds = Array.from({ length: 30 }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, age: 9, size: 0 }))
  const crumbs = Array.from({ length: trailLength }, () => ({ x: 0, z: 0, age: 9, size: 0, kind: 'sand' }))
  let nextSeed = 0, nextCrumb = 0, crumbGap = 0

  const gold = new THREE.MeshBasicMaterial({ color: '#ffd23e', transparent: true, opacity: 0.95, depthWrite: false })
  const mark = new THREE.Mesh(new THREE.RingGeometry(1.36, 1.62, 48), gold)
  mark.rotation.x = -Math.PI / 2
  mark.renderOrder = 2
  root.add(mark)
  const sparkle = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), sparkleMaterial())
  sparkle.renderOrder = 3
  root.add(sparkle)
  const zed = createPaintedProp('Snore', ({ box }) => {
    const blue = fabric('#fff6d8')
    box(blue, 0, 0.36, 0, 0.7, 0.16, 0.12)
    box(blue, 0, -0.36, 0, 0.7, 0.16, 0.12)
    box(blue, 0, 0, 0, 0.18, 0.86, 0.1, 0, 0, -0.72)
  }).geometry
  const snores = batch(zed, 3)
  snores.castShadow = false

  // ---------- Fingers are bigger than moles ----------
  const unseen = new THREE.MeshBasicMaterial({ visible: false })
  const easy = new THREE.SphereGeometry(1, 10, 8)
  const target = (name) => {
    const mesh = new THREE.Mesh(easy, unseen)
    mesh.userData.surprise = name
    mesh.visible = false
    root.add(mesh)
    return mesh
  }
  const touchMole = target('mole'), touchBump = target('bump')
  const touchHills = [0, 1, 2].map((i) => target('hill' + i))

  // ---------- Motion ----------
  const spring = (stiff, loose) => ({ x: 0, v: 0, step(dt, aim) {
    this.v += ((aim - this.x) * stiff - this.v * loose) * dt
    this.x += this.v * dt
    return this.x
  } })
  const squash = spring(190, 11), hatTilt = spring(120, 7), hatRoll = spring(120, 7), hatLift = spring(150, 10)
  const leanX = spring(70, 9), leanZ = spring(70, 9)
  const springs = [squash, hatTilt, hatRoll, hatLift, leanX, leanZ]
  // Every pose is a list of targets; the bones chase them, so moods melt together.
  const channels = ['headX', 'headY', 'headZ', 'bodyX', 'bodyZ', 'armLX', 'armLZ', 'armLY', 'armRX', 'armRZ', 'armRY', 'pawL', 'pawR',
    'mouth', 'lid', 'wink', 'cheeks', 'lookX', 'lookY', 'feet', 'flat']
  const now = Object.fromEntries(channels.map((name) => [name, 0])), aim = { ...now }
  const seatNode = {}, seatAt = V(0, 0, 0), seatWas = V(0, 0, 0), seatSpeed = V(0, 0, 0), speedWas = V(0, 0, 0)
  const ends = [V(0, 0, 0), V(0, 0, 0)]
  const up = V(0, 1, 0), tilt = new THREE.Quaternion(), turning = new THREE.Quaternion(), seatTurn = new THREE.Quaternion()
  const way = V(0, 0, 0), down = V(0, -1, 0), pointTurn = new THREE.Quaternion(), hatAt = V(0, 0, 0)
  const dummy = new THREE.Object3D(), tone = new THREE.Color()
  let lastAct = '', squeaks = 0, squeakAge = 9, blink = 2, yaw = 0, sway = 0, fresh = 2, wasRoof = null, pointing = 0, snore = 0
  let sunk = -1.5, roll = 0
  const puffs = [0, 0, 0]

  function seat(type, out) {
    const [name, x, y, z] = seats[type]
    const node = seatNode[type] ??= name ? rigs[type].root.getObjectByName(name) : rigs[type].root
    node.updateWorldMatrix(true, false)
    seatTurn.setFromRotationMatrix(node.matrixWorld)
    return out.set(x, y, z).applyMatrix4(node.matrixWorld)
  }
  const ground = (x, z) => world.groundHeight(x, z)
  const toCamera = (p) => Math.atan2(camera.position.x - p.x, camera.position.z - p.z)
  const nearer = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

  function pose(dt, time) {
    const { act, age } = view, beat = Math.sin
    for (const name of channels) aim[name] = 0
    // Paws rest on the rim, or in his lap on a roof.
    const riding = Boolean(view.roof)
    aim.armLX = aim.armRX = riding ? -0.75 : -1.05
    aim.armLZ = riding ? 0.12 : 0.5
    aim.armRZ = -aim.armLZ
    aim.armLY = 0
    aim.pawL = aim.pawR = riding ? 0 : 0.5
    let hop = 0, stretch = 0, rate = 13
    const wave = (side, height = 2.55) => {
      const s = side > 0 ? 'L' : 'R'
      aim[`arm${s}X`] = -0.2
      aim[`arm${s}Z`] = side * (height + 0.42 * beat(age * 10.5))
      aim[`paw${s}`] = 0
      aim[`arm${s}Y`] = side * 0.35 * beat(age * 10.5 - 0.9)
    }
    switch (act) {
      case 'pop':
        aim.armLX = aim.armRX = -0.3
        aim.armLZ = 2.5
        aim.armRZ = -2.5
        aim.mouth = 0.8
        rate = 18
        break
      case 'wave': {
        const side = Math.floor(age / 2.7) % 2 ? -1 : 1
        wave(-side)
        aim.headZ = side * 0.16 + 0.05 * beat(age * 5)
        aim.bodyZ = side * (0.07 + 0.05 * beat(age * 5.25))
        aim.headX = -0.05
        aim.mouth = 0.35
        hop = 0.03 * Math.abs(beat(age * 5.25))
        break
      }
      case 'giggle':
        // Paws to his mouth, eyes shut, shaking all over.
        aim.armLX = aim.armRX = -2.05
        aim.armLZ = -0.5
        aim.armRZ = 0.5
        aim.lid = 1
        aim.headX = 0.14
        aim.headZ = 0.13 * beat(age * 15)
        aim.bodyZ = -0.07 * beat(age * 15)
        aim.cheeks = 0.3
        hop = 0.035 * Math.abs(beat(age * 19))
        rate = 20
        break
      case 'breath':
        aim.cheeks = 1
        aim.armLZ = 1.15
        aim.armRZ = -1.15
        aim.armLX = aim.armRX = -0.4
        aim.headX = -0.16
        stretch = 0.1
        hop = 0.09
        aim.lookY = 0.4
        break
      case 'dive':
        aim.cheeks = 1
        aim.lid = 1
        aim.armLX = aim.armRX = -0.2
        aim.armLZ = 2.9
        aim.armRZ = -2.9
        rate = 24
        break
      case 'tired':
        aim.lid = 0.5
        aim.mouth = 0.75
        aim.headZ = 0.2 + 0.03 * beat(age * 5)
        aim.headX = 0.16
        aim.armLX = aim.armRX = -1.35
        aim.armLZ = 0.35
        aim.armRZ = -0.35
        stretch = 0.045 * beat(age * 7.5)
        // Now and then he wipes his brow.
        if (age % 4 > 2.6) {
          aim.armRX = -2.5
          aim.armRZ = 0.3 + 0.25 * beat(age * 6)
        }
        break
      case 'nap':
        aim.lid = 1
        aim.headX = 0.3
        aim.headZ = 0.24
        aim.armLX = aim.armRX = -1.45
        aim.armLZ = -0.1
        aim.armRZ = 0.1
        stretch = 0.04 * beat(age * 1.9)
        hop = -0.12
        rate = 5
        break
      case 'tada':
      case 'cheer':
        aim.armLX = aim.armRX = -0.15
        aim.armLZ = 2.45 + 0.35 * beat(age * 13)
        aim.armRZ = -2.45 + 0.35 * beat(age * 13)
        aim.mouth = 1
        aim.headX = -0.14
        aim.bodyZ = 0.09 * beat(age * 6.5)
        aim.feet = 0.5 * beat(age * 13)
        hop = (riding ? 0.1 : 0.2) * Math.abs(beat(age * 6.5))
        break
      case 'crouch':
        stretch = -0.26
        aim.lid = 0.2
        aim.armLZ = 0.8
        aim.armRZ = -0.8
        aim.armLX = aim.armRX = 0.6
        rate = 20
        break
      case 'leap':
        aim.armLZ = 2.2
        aim.armRZ = -2.2
        aim.mouth = 1
        aim.feet = 0.8
        rate = 18
        break
      case 'land':
        aim.armLZ = 1.3
        aim.armRZ = -1.3
        aim.lid = age < 0.2 ? 1 : 0
        break
    }
    if (riding && act === 'ride') {
      const mood = time * 0.37 % 1
      // A little wave to the child now and then when nothing else is going on.
      if (sway < 0.6 && mood > 0.72) {
        aim.armLX = -0.2
        aim.armLZ = 2.35 + 0.4 * beat(time * 10)
        aim.headZ = -0.14
        aim.mouth = 0.4
      } else {
        aim.headY = 0.35 * beat(time * 0.6) * (1 - sway * 0.5)
        aim.lookX = 0.7 * beat(time * 0.6)
      }
      if (sway > 0.3) {
        // Holds on to his hat in the wind.
        aim.armRX = -0.5
        aim.armRZ = -2.72
        aim.armLX = -0.5
        aim.armLZ = 0.55
        aim.mouth = 0.55
        aim.feet = 0.25 * beat(time * 9) * sway
      } else aim.feet = 0.3 * beat(time * 2.2)
      stretch += 0.012 * beat(time * 2.4)
    }
    const showing = riding && view.point && act === 'ride'
    if (showing) {
      aim.mouth = 0.6
      aim.headZ = 0.08
      if (view.near) {
        hop = 0.13 * Math.abs(beat(time * 7))
        aim.armRZ = -2.3 - 0.4 * beat(time * 14)
      }
    }
    if (view.duck) {
      for (const name of channels) aim[name] = 0
      aim.flat = 1
      aim.lid = 1
      aim.armLX = aim.armRX = -0.4
      aim.armLZ = 2.7
      aim.armRZ = -2.7
      hop = 0
      rate = 22
    }
    // Blinks, sometimes twice.
    blink -= dt
    if (blink < 0) blink = 1.6 + 2.4 * ((time * 7.13) % 1)
    if (blink < 0.12 || (blink > 0.24 && blink < 0.32)) aim.lid = 1
    if (squeakAge < 0.34) aim.mouth = 1
    const k = 1 - Math.exp(-rate * dt), quick = 1 - Math.exp(-34 * dt)
    for (const name of channels) now[name] += (aim[name] - now[name]) * (name === 'lid' ? quick : k)

    squash.step(dt, stretch)
    const flat = 1 - 0.55 * now.flat
    const tall = clamp((1 + squash.x) * flat, 0.4, 1.35), wide = 1 / Math.sqrt(tall) * (1 - 0.1 * now.flat)
    bone.body.scale.set(wide, tall, wide)
    bone.body.rotation.set(now.bodyX + leanX.x, 0, now.bodyZ + leanZ.x)
    bone.body.position.y = hop
    bone.head.rotation.set(now.headX - leanX.x * 0.45, now.headY, now.headZ - leanZ.x * 0.45)
    bone.cheeks.scale.set(1 + 0.42 * now.cheeks, 1 + 0.24 * now.cheeks, 1 + 0.2 * now.cheeks)
    bone.pupils.position.set(rest.pupils.x + 0.022 * now.lookX, rest.pupils.y + 0.022 * now.lookY, rest.pupils.z)
    bone.lidL.scale.set(1, Math.max(0.001, now.lid), Math.min(1, 0.02 + now.lid * 4))
    bone.lidR.scale.copy(bone.lidL.scale)
    bone.mouth.scale.setScalar(Math.max(0.001, now.mouth))
    bone.nose.position.y = rest.nose.y + 0.006 * beat(time * 13) * Math.max(0, beat(time * 0.9))
    bone.armL.rotation.set(now.armLX, now.armLY, now.armLZ, 'ZXY')
    bone.armR.rotation.set(now.armRX, now.armRY, now.armRZ, 'ZXY')
    bone.pawL.rotation.set(-now.pawL, 0, 0)
    bone.pawR.rotation.set(-now.pawR, 0, 0)
    bone.footL.rotation.x = -0.12 + now.feet
    bone.footR.rotation.x = -0.12 - now.feet
    pointing = damp(pointing, showing ? 1 : 0, 9, dt)
    return hop
  }
  // One paw stretched out straight at the bone or lantern.
  function point() {
    if (pointing < 0.02 || !view.point) return
    way.set(view.point.x - figure.position.x, 0.4 - figure.position.y * 0.25, view.point.z - figure.position.z).normalize()
    figure.getWorldQuaternion(turning).invert()
    way.applyQuaternion(turning)
    const arm = way.x > 0 ? bone.armL : bone.armR
    way.applyQuaternion(pointTurn.copy(bone.body.quaternion).invert())
    arm.quaternion.slerp(pointTurn.setFromUnitVectors(down, way.normalize()), pointing)
  }

  function placeFigure(dt, time) {
    const { act, age, roof, leap } = view
    if (act !== lastAct) {
      if (act === 'pop') Object.assign(squash, { x: 0.32, v: 1 })
      if (act === 'land') Object.assign(squash, { x: -0.34, v: -2 }), hatLift.v = 4
      if (act === 'giggle' || act === 'cheer') squash.v += 1.4
      if (act === 'pop') hatLift.v = 6
      if (act === 'wave' || act === 'breath') hatRoll.v += 2
      lastAct = act
    }
    if (view.squeaks !== squeaks) {
      squeaks = view.squeaks
      squeakAge = 0
      squash.v += 1.5
      hatLift.v += 1.6
    }
    squeakAge += dt
    let size = roof ? roofSize : groundSize
    roll = 0
    if (roof) {
      seat(roof, seatAt)
      // The bumps of the ride reach him through a soft spring.
      if (wasRoof === roof && dt > 0) {
        seatSpeed.subVectors(seatAt, seatWas).divideScalar(dt)
        way.subVectors(seatSpeed, speedWas)
        if (way.lengthSq() < 30) {
          const s = Math.sin(yaw), c = Math.cos(yaw)
          leanX.v -= 0.42 * (way.x * s + way.z * c)
          leanZ.v += 0.42 * (way.x * c - way.z * s)
          squash.v -= 0.5 * way.y
        }
        speedWas.copy(seatSpeed)
      } else speedWas.set(0, 0, 0)
      seatWas.copy(seatAt)
      const speed = Math.min(1, Math.hypot(seatSpeed.x, seatSpeed.z) / 4)
      sway = damp(sway, speed, 3, dt)
      // At rest he faces the child. On the move he half turns to the road.
      const ahead = rigs[roof].root.rotation.y, back = toCamera(seatAt)
      const want = back - nearer(ahead, back) * 0.3 * sway
      yaw = wasRoof === roof ? yaw + nearer(yaw, want) * (1 - Math.exp(-5 * dt)) : want
      figure.position.copy(seatAt)
      tilt.setFromUnitVectors(up, way.set(0, 1, 0).applyQuaternion(seatTurn))
    } else {
      wasRoof = null
      sway = 0
      tilt.identity()
      if (act === 'leap') {
        const { from, to, ax, az, bx, bz, t } = leap
        from ? seat(from, ends[0]) : ends[0].set(ax, ground(ax, az) + 0.05, az)
        to ? seat(to, ends[1]) : ends[1].set(bx, ground(bx, bz) - 1.2, bz)
        const far = Math.hypot(ends[1].x - ends[0].x, ends[1].z - ends[0].z)
        figure.position.lerpVectors(ends[0], ends[1], t)
        figure.position.y += (1.5 + 0.09 * far) * 4 * t * (1 - t)
        size = lerp(from ? roofSize : groundSize, to ? roofSize : groundSize, t)
        const head = Math.atan2(ends[1].x - ends[0].x, ends[1].z - ends[0].z)
        yaw += nearer(yaw, far > 1 ? head : yaw) * (1 - Math.exp(-9 * dt))
        // One proud somersault on the way up, or a header into the ground.
        roll = to ? TAU * smoothstep(t, 0.12, 0.82) : 2.7 * smoothstep(t, 0.25, 0.95)
      } else {
        const { bump } = view
        yaw = bump.on ? bump.yaw + 0.25 * Math.sin(time * 9) : view.yaw
        const base = ground(view.x, view.z), rim = rimHeight[view.hills[view.home].kind]
        const crown = 0.955 * groundSize
        // Heights of his feet: standing in the hole, hat tip only, or gone.
        const standing = rim - 0.42, tip = rim - crown + 0.12, gone = rim - crown - 0.95
        if (act === 'pop') {
          const t = Math.min(1, age / 0.42)
          const back = 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2
          sunk = lerp(gone, standing, back)
        } else if (act === 'dive') {
          const t = age / 0.42
          sunk = t < 0.3 ? standing + 0.5 * t : lerp(standing + 0.15, gone, ((t - 0.3) / 0.7) ** 2)
        } else {
          const goal = act === 'tip' ? tip + 0.05 * Math.sin(time * 6) : act === 'under' ? gone : standing
          sunk = damp(sunk, goal, act === 'under' ? 5 : 9, dt)
        }
        figure.position.set(view.x, base + sunk, view.z)
        // Only his hat rides along on the travelling bump.
        if (bump.on) {
          sunk = gone
          figure.position.set(bump.x, ground(bump.x, bump.z) + (isHard(bump.kind) ? 0.12 : 0.42) - crown + 0.05 * Math.sin(time * 11), bump.z)
        }
      }
    }
    wasRoof = roof
    pose(dt, time)
    leanX.step(dt, 0)
    leanZ.step(dt, 0)
    turning.setFromAxisAngle(up, yaw)
    figure.quaternion.copy(tilt).multiply(turning)
    figure.scale.setScalar(size)
    // The somersault turns about his middle, not his feet.
    bone.root.rotation.x = roll
    bone.root.position.set(0, 0.5 - 0.5 * Math.cos(roll), -0.5 * Math.sin(roll))
    point()
    // The hat follows late: it tips, rolls and hops on his head.
    hatTilt.step(dt, -0.19 - 0.5 * now.headX - 0.12 * sway)
    hatRoll.step(dt, -0.11 - 0.7 * now.headZ - 0.5 * now.bodyZ + (act === 'tip' ? 0.16 * Math.sin(time * 9) : 0))
    hatLift.step(dt, act === 'leap' ? 0.12 : 0)
    bone.hat.rotation.set(hatTilt.x + leanX.x * 0.5, 0, hatRoll.x + leanZ.x * 0.6)
    bone.hat.position.y = rest.hat.y + Math.max(-0.02, hatLift.x * 0.5)
  }

  // ---------- Hills and small things ----------
  function put(mesh, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    dummy.position.set(x, y, z)
    dummy.scale.set(sx, sy, sz)
    dummy.rotation.set(rx, ry, rz, 'YXZ')
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    mesh.instanceMatrix.needsUpdate = true
  }
  function tint(mesh, i, kind) {
    mesh.setColorAt(i, tone.set(tints[kind] ?? '#c9c3b2'))
    mesh.instanceColor.needsUpdate = true
  }
  const isHard = (kind) => kind === 'paving' || kind === 'wood'
  function drawHills(dt, time) {
    let rings = 0, mounds = 0, plates = 0, covers = 0
    view.hills.forEach((h, i) => {
      if (h.puff !== puffs[i]) {
        if (h.puff > puffs[i]) sneeze(h)
        puffs[i] = h.puff
      }
      if (h.size <= 0) return
      const base = ground(h.x, h.z)
      // Hills come up with a wobble and go down with a sigh.
      const s = h.gone ? h.size : h.size + 0.16 * Math.sin(h.size * Math.PI)
      const shake = h.sneeze >= 0 && h.sneeze < 0.35 ? 1 + 0.22 * Math.sin(h.sneeze * 40) : 1
      if (isHard(h.kind)) {
        put(hatch, plates++, h.x, base, h.z, s, s * shake, s, 0, h.yaw, 0)
        // The lid swings back on its hinge, away from the child.
        const swing = 1.95 * h.open, facing = toCamera(h) + h.yaw
        dummy.position.set(0, 0, 0)
        const rim = 0.375 * s, r = 0.7 * s
        put(lids, covers++, h.x - Math.sin(facing) * (r - r * Math.cos(swing)), base + rim + r * Math.sin(swing), h.z - Math.cos(facing) * (r - r * Math.cos(swing)),
          s, s, s, -swing, facing, 0)
      } else {
        tint(earth, rings, h.kind)
        put(earth, rings++, h.x, base, h.z, s, s * shake, s, 0, i * 1.7 + h.yaw, 0)
        const lid = 1 - h.open
        if (lid > 0.02) {
          tint(loose, mounds, h.kind)
          put(loose, mounds++, h.x, base + s * (0.1 + 0.26 * lid), h.z, 0.66 * s, 0.34 * s * lid, 0.66 * s, 0, i * 2.3, 0)
        }
      }
    })
    const { bump } = view
    if (bump.on) {
      const base = ground(bump.x, bump.z), shiver = Math.sin(time * 34)
      if (isHard(bump.kind)) {
        // On planks and paving a round lid scoots along, rattling.
        put(lids, covers++, bump.x, base + 0.13 + 0.05 * Math.abs(Math.sin(time * 17)), bump.z, 1.05, 1.5, 1.05, 0.13 * shiver, bump.yaw, 0.13 * Math.sin(time * 27))
      } else {
        tint(loose, mounds, bump.kind)
        put(loose, mounds++, bump.x, base, bump.z, 0.95 + 0.03 * shiver, 0.6 - 0.04 * shiver, 1.15, 0, bump.yaw, 0)
        if ((crumbGap -= dt * Math.max(1, bump.speed)) <= 0) {
          crumbGap = 0.42
          const c = crumbs[nextCrumb++ % trailLength]
          Object.assign(c, { x: bump.x - 0.4 * Math.sin(bump.yaw), z: bump.z - 0.4 * Math.cos(bump.yaw), age: 0, size: 0.75 + 0.3 * ((nextCrumb * 0.618) % 1), kind: bump.kind })
        }
      }
    }
    for (const c of crumbs) {
      c.age += dt
      const left = 1 - c.age / 3.2
      if (left <= 0) continue
      tint(loose, mounds, c.kind)
      put(loose, mounds++, c.x, ground(c.x, c.z) - 0.02, c.z, 0.5 * c.size, 0.27 * left * c.size, 0.5 * c.size, 0, c.size * 40, 0)
    }
    for (const [mesh, count] of [[earth, rings], [loose, mounds], [hatch, plates], [lids, covers]]) {
      mesh.count = count
      mesh.visible = count > 0
    }
  }
  // A-choo! The wrong hill blows dandelion fluff into the air.
  function sneeze(h) {
    const base = ground(h.x, h.z) + 0.5
    for (let i = 0; i < 24; i++) {
      const a = i * 2.39996, r = 0.35 + 0.65 * ((i * 0.618) % 1)
      Object.assign(seeds[nextSeed++ % seeds.length], {
        x: h.x, y: base, z: h.z, vx: 2.6 * r * Math.sin(a), vy: 3.4 + 2.6 * ((i * 0.37) % 1), vz: 2.6 * r * Math.cos(a), spin: a, age: -0.012 * i, size: 0.36 + 0.24 * ((i * 0.71) % 1),
      })
    }
  }
  function drawFluff(dt, time) {
    let count = 0
    for (const s of seeds) {
      s.age += dt
      if (s.age < 0 || s.age > 3.4) continue
      const drag = Math.exp(-2.6 * dt)
      s.vx = s.vx * drag + 0.5 * dt
      s.vz *= drag
      s.vy = s.vy * drag - 0.55 * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.z += s.vz * dt
      const size = s.size * Math.min(1, s.age * 7) * Math.min(1, (3.4 - s.age) * 1.6)
      put(fluff, count++, s.x + 0.12 * Math.sin(time * 2 + s.spin), s.y, s.z, size, size, size, 0.4 * Math.sin(time * 2.3 + s.spin), s.spin + time, 0.35 * Math.sin(time * 1.9 + s.spin * 2))
    }
    fluff.count = count
    fluff.visible = count > 0
  }
  function drawSparkles(dt, time) {
    const shown = figure.visible, { glow, squeak, time: clock } = sparkle.material.uniforms
    bone.hat.getWorldPosition(hatAt)
    const out = view.act === 'under' || view.act === 'dive' ? 0 : 1
    glow.value = damp(glow.value, view.glow * out, 6, dt)
    squeak.value = Math.min(1, squeakAge / 0.95)
    clock.value = time
    sparkle.visible = shown && !view.duck && (glow.value > 0.02 || squeak.value < 1)
    if (sparkle.visible) {
      sparkle.quaternion.copy(camera.quaternion)
      way.set(0, 0, -0.75).applyQuaternion(camera.quaternion)
      sparkle.position.copy(hatAt).add(way)
      sparkle.scale.setScalar(figure.scale.x * (view.roof ? 0.8 : 1))
    }
    const marked = view.hills[view.marked]
    mark.visible = Boolean(marked) && marked.size > 0.5
    if (mark.visible) {
      mark.position.set(marked.x, ground(marked.x, marked.z) + 0.05, marked.z)
      mark.scale.setScalar(1 + 0.05 * Math.sin(time * 6))
    }
    snores.visible = view.act === 'nap' && shown
    if (snores.visible) {
      snore += dt
      for (let i = 0; i < 3; i++) {
        const t = (snore * 0.32 + i / 3) % 1, size = 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.6 * (0.5 + 0.6 * t)
        dummy.position.set(hatAt.x, hatAt.y, hatAt.z)
        way.set(0.55 + 0.75 * t + 0.12 * Math.sin(t * 9), 0.15 + 1.35 * t, 0.2).applyQuaternion(camera.quaternion)
        dummy.position.add(way)
        dummy.quaternion.copy(camera.quaternion)
        dummy.scale.setScalar(size)
        dummy.updateMatrix()
        snores.setMatrixAt(i, dummy.matrix)
      }
      snores.instanceMatrix.needsUpdate = true
    }
  }
  function placeTargets() {
    const onRoof = Boolean(view.roof), up = !['under', 'dive', 'leap'].includes(view.act)
    touchMole.visible = figure.visible && up && view.act !== 'tip'
    touchMole.userData.surprise = onRoof ? 'roof' : 'mole'
    touchMole.position.copy(figure.position)
    touchMole.position.y += onRoof ? 0.6 : 0.9
    touchMole.scale.setScalar(onRoof ? 0.7 : 1.5)
    touchBump.visible = view.bump.on
    touchBump.position.set(view.bump.x, ground(view.bump.x, view.bump.z) + 0.3, view.bump.z)
    touchBump.scale.setScalar(2)
    touchHills.forEach((mesh, i) => {
      const h = view.hills[i]
      mesh.visible = !h.gone && h.size > 0.5 && !touchMole.visible
      mesh.position.set(h.x, ground(h.x, h.z) + 0.6, h.z)
      mesh.scale.setScalar(2)
    })
    for (const mesh of clickables) if (mesh.visible) mesh.updateMatrixWorld()
  }
  const clickables = [touchMole, touchBump, ...touchHills]

  return {
    root,
    clickables,
    enter(levelId) {
      wear(levelId)
      for (const s of springs) s.x = s.v = 0
      for (const s of [...seeds, ...crumbs]) s.age = 9
      wasRoof = null
      lastAct = ''
      squeaks = view.squeaks
      squeakAge = 9
      sunk = -1.5
      // The first frame photographs the yard for the cab windows, and warms up
      // every shader while nobody can see it.
      fresh = 1
    },
    update(dt, time) {
      if (fresh > 0) {
        fresh--
        for (const part of root.children) part.visible = false
        for (const part of [figure, earth, sparkle]) {
          part.visible = true
          part.scale.setScalar(1e-4)
          part.position.copy(camera.position)
        }
        earth.count = 1
        return
      }
      earth.scale.setScalar(1)
      earth.position.set(0, 0, 0)
      figure.visible = view.bump.on || view.visible && (view.act !== 'under' || view.glow > 0) || Boolean(view.roof)
      if (figure.visible) placeFigure(dt, time)
      else lastAct = view.act
      drawHills(dt, time)
      drawFluff(dt, time)
      drawSparkles(dt, time)
      placeTargets()
    },
  }
}
