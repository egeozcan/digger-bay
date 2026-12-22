import * as THREE from 'three'
import { mergeParts } from './batch-geometry.js'

// Five paper lanterns, about 1.5 m tall. Each part carries two colours, asleep
// and awake, and how much light shines through it. Waking is one number per
// lantern, so nothing recompiles and no model is swapped.
const TAU = Math.PI * 2
const paper = 1, trim = 0.3, face = 0.5
const dusty = '#7f8fc4', dustier = '#6a79b4', pale = '#a3b0dc', dim = '#5b689f'
const amber = '#ffd27a', coral = '#ff8f6b', teal = '#5fd0bd', gold = '#ffbf3f', cream = '#fff0c8'

const pose = new THREE.Object3D()
const tone = new THREE.Color(), other = new THREE.Color()

function modeler() {
  const parts = []
  // `tint` is [asleep, awake] or a function of the point that returns such a pair.
  function add(geometry, tint, glow, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
    const part = new THREE.BufferGeometry()
    part.setAttribute('position', geometry.attributes.position.clone())
    part.setAttribute('normal', geometry.attributes.normal.clone())
    if (geometry.index) part.setIndex(geometry.index.clone())
    pose.position.set(x, y, z)
    pose.rotation.set(rx, ry, rz)
    pose.scale.set(sx, sy, sz)
    pose.updateMatrix()
    part.applyMatrix4(pose.matrix)
    const { position } = part.attributes
    const color = new Float32Array(position.count * 3), awake = new Float32Array(position.count * 4)
    for (let i = 0; i < position.count; i++) {
      const [night, light] = typeof tint === 'function' ? tint(position.getX(i), position.getY(i), position.getZ(i)) : tint
      tone.set(night).toArray(color, i * 3)
      other.set(light).toArray(awake, i * 4)
      awake[i * 4 + 3] = glow
    }
    part.setAttribute('color', new THREE.BufferAttribute(color, 3))
    part.setAttribute('awake', new THREE.BufferAttribute(awake, 4))
    parts.push(part)
  }
  return {
    add,
    ball: (tint, glow, x, y, z, w, h, d, rx, ry, rz) => add(sphere, tint, glow, x, y, z, w, h, d, rx, ry, rz),
    bead: (tint, glow, x, y, z, w, h, d, rx, ry, rz) => add(bead, tint, glow, x, y, z, w, h, d, rx, ry, rz),
    tube: (tint, glow, x, y, z, r, h, rx, ry, rz) => add(can, tint, glow, x, y, z, r, h, r, rx, ry, rz),
    done: () => mergeParts(parts),
  }
}
const sphere = new THREE.SphereGeometry(1, 26, 18)
const bead = new THREE.SphereGeometry(1, 12, 8)
const can = new THREE.CylinderGeometry(1, 1, 1, 18)
const pin = new THREE.CylinderGeometry(0.62, 1, 1, 14)
const loop = new THREE.TorusGeometry(1, 0.13, 7, 20, Math.PI)
const lid = new THREE.TorusGeometry(1, 0.17, 6, 14, Math.PI * 0.76).rotateZ(Math.PI * 0.12)

// A soft pillow cut from an outline.
function pillow(points, depth, bevel, curves = 4) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: curves, curveSegments: 6,
  })
  geometry.translate(0, 0, -depth / 2)
  return geometry
}
function starOutline() {
  const corners = Array.from({ length: 10 }, (_, i) => {
    const a = i * TAU / 10, r = i % 2 ? 0.5 : 0.95
    return new THREE.Vector2(r * Math.sin(a), r * Math.cos(a))
  })
  // Round every corner a little: a toy, not a weapon.
  const points = []
  for (let i = 0; i < 10; i++) {
    const p = corners[i], before = corners[(i + 9) % 10], after = corners[(i + 1) % 10]
    const cut = i % 2 ? 0.22 : 0.3
    const curve = new THREE.QuadraticBezierCurve(p.clone().lerp(before, cut), p, p.clone().lerp(after, cut))
    for (const q of curve.getPoints(5)) points.push([q.x, q.y])
  }
  return points
}
// A crescent is a round sausage, fat in the middle and pointed at both ends.
function crescent() {
  const rings = 40, sides = 18, points = [], index = []
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, a = 0.86 + (TAU - 1.72) * t
    const fat = Math.max(0.012, 0.37 * Math.sin(Math.PI * t) ** 0.72)
    // The middle line swings out where it is thin, so the back stays round.
    const r = 0.86 - fat
    for (let j = 0; j < sides; j++) {
      const b = j * TAU / sides
      const out = r + fat * Math.cos(b)
      points.push(out * Math.cos(a), out * Math.sin(a), 0.86 * fat * Math.sin(b))
      if (i < rings) {
        const p = i * sides + j, q = i * sides + (j + 1) % sides
        index.push(p, q, p + sides, q, q + sides, p + sides)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

// The ribbons of paper run round a body in bands of colour.
const bands = (at, tints) => tints[((Math.floor(at) % tints.length) + tints.length) % tints.length]
const asleepBand = (at) => (Math.floor(at) % 2 ? dusty : dustier)

function hanger(m, top, bottom, width = 0.2) {
  const wood = ['#59659c', '#e98a3f']
  m.tube(wood, trim, 0, top, 0, width, 0.1)
  m.add(loop, ['#8c98c9', '#ffe2a0'], trim, 0, top + 0.04, 0, 0.15, 0.17, 0.15)
  m.tube(wood, trim, 0, bottom, 0, width * 0.85, 0.09)
  // A tassel swings below.
  m.bead(['#8f7fcf', coral], trim, 0, bottom - 0.11, 0, 0.065, 0.065, 0.065)
  m.add(pin, ['#7a6cbc', '#ff7a5c'], trim, 0, bottom - 0.27, 0, 0.075, 0.24, 0.075)
}

const kinds = {
  star: {
    front: () => 0.31, eye: 0.2, y: 0.02, size: 0.95, cap: [0.02, 0.83, -0.2],
    build(m) {
      m.add(pillow(starOutline(), 0.24, 0.19, 5), (x, y) => {
        const r = Math.hypot(x, y)
        return r > 0.62 ? [pale, coral] : r > 0.42 ? [dusty, gold] : [dusty, amber]
      }, paper)
      hanger(m, 0.95, -0.62, 0.13)
    },
  },
  fish: {
    front: (x, y) => 0.6 * Math.sqrt(Math.max(0, 1 - (x / 0.72) ** 2 - (y / 0.62) ** 2)), eye: 0.24, y: 0.02, size: 1.05, cap: [-0.12, 0.56, -0.15],
    build(m) {
      m.ball((x, y) => [asleepBand((y + 2) * 5), bands((y + 2) * 5, [coral, '#ffb35c'])], paper, 0, 0, 0, 0.72, 0.62, 0.6)
      // Tail, back fin and two flippers.
      for (const s of [-1, 1]) m.ball([pale, teal], paper, 0.92, 0.2 * s, -0.05, 0.3, 0.15, 0.09, 0, 0, 0.75 * s)
      m.ball([pale, coral], paper, 0.05, 0.62, -0.14, 0.32, 0.2, 0.08, 0, 0, -0.15)
      m.ball([pale, teal], paper, -0.68, -0.18, 0.12, 0.22, 0.13, 0.07, 0, 0, 0.5)
      m.ball([pale, teal], paper, 0.55, -0.32, 0.28, 0.2, 0.12, 0.07, 0, 0, -0.6)
      hanger(m, 0.8, -0.66, 0.17)
    },
  },
  duck: {
    front: (x, y) => 0.02 + 0.45 * Math.sqrt(Math.max(0, 1 - (x / 0.47) ** 2 - ((y - 0.4) / 0.45) ** 2)), eye: 0.18, y: 0.47, size: 0.86, mouth: false, cap: [0, 0.8, -0.06],
    build(m) {
      m.ball((x, y) => [asleepBand((y + 2) * 5.5), bands((y + 2) * 5.5, [amber, '#ffc75c'])], paper, 0, -0.28, -0.05, 0.74, 0.5, 0.62)
      m.ball([dusty, amber], paper, 0, 0.4, 0.02, 0.47, 0.45, 0.45)
      // A broad beak with a smile, two wings and a curly tail.
      m.ball([pale, '#ff9040'], trim, 0, 0.27, 0.47, 0.24, 0.075, 0.2)
      m.ball(['#7685bd', '#ef7433'], trim, 0, 0.2, 0.43, 0.18, 0.05, 0.16)
      for (const s of [-1, 1]) m.ball([pale, cream], paper, 0.7 * s, -0.2, 0.04, 0.13, 0.27, 0.36, 0, 0, 0.35 * s)
      m.ball([pale, coral], paper, 0, 0.1, -0.68, 0.16, 0.24, 0.14, -0.5)
      for (const s of [-1, 1]) m.ball(['#7685bd', '#ff9040'], trim, 0.26 * s, -0.78, 0.18, 0.17, 0.06, 0.22)
      m.add(loop, ['#8c98c9', '#ffe2a0'], trim, 0, 0.86, 0, 0.14, 0.18, 0.14)
      m.tube(['#59659c', '#e98a3f'], trim, 0, 0.85, 0, 0.12, 0.07)
    },
  },
  truck: {
    front: () => 0.42, eye: 0.2, y: 0.2, x: -0.24, size: 0.92, cap: [-0.55, 0.63, -0.02],
    build(m) {
      // Tipping bed full of stars, cab with a window, two fat wheels.
      m.add(pillow([[-0.95, 0.6], [-0.74, -0.2], [0.24, -0.2], [0.36, 0.6]], 0.5, 0.17),
        (x) => [asleepBand((x + 2) * 4), bands((x + 2) * 4, [amber, gold])], paper)
      m.add(pillow([[0.34, 0.42], [0.34, -0.34], [0.92, -0.34], [0.92, 0.02], [0.72, 0.42]], 0.46, 0.13), [dusty, coral], paper)
      m.add(pillow([[0.5, 0.32], [0.5, 0.04], [0.82, 0.04], [0.68, 0.32]], 0.6, 0.05), [pale, cream], paper)
      m.add(pillow([[-0.84, -0.18], [-0.84, -0.38], [0.94, -0.38], [0.94, -0.18]], 0.4, 0.08), [dim, teal], paper)
      for (const x of [-0.46, 0.56]) {
        m.tube(['#4c588f', '#a8562f'], trim, x, -0.45, 0.0, 0.27, 0.86, Math.PI / 2)
        m.tube([pale, cream], paper, x, -0.45, 0.0, 0.14, 0.9, Math.PI / 2)
      }
      for (const [x, y, r] of [[-0.55, 0.66, 0.2], [-0.2, 0.74, 0.23], [0.12, 0.66, 0.18]]) m.ball([pale, cream], paper, x, y, 0, r, r, r)
      hanger(m, 1.0, -0.72, 0.15)
    },
  },
  moon: {
    front: (x, y) => 0.318 * Math.sqrt(Math.max(0, 1 - ((x + 0.49 - y * y * 0.6) / 0.38) ** 2)), eye: 0.155, y: 0.02, x: -0.47, size: 0.74, cap: [-0.42, 0.68, -0.08],
    build(m) {
      m.add(crescent(), (x, y) => [y > 0.42 || y < -0.42 ? pale : dusty, y > 0.42 || y < -0.42 ? gold : amber], paper)
      // A little star swings from the horn.
      const spark = pillow(starOutline(), 0.2, 0.2, 3)
      m.add(spark, [pale, coral], paper, 0.5, -0.02, 0, 0.24)
      m.tube(['#8c98c9', '#ffe2a0'], trim, 0.5, 0.32, 0, 0.014, 0.42)
      m.add(loop, ['#8c98c9', '#ffe2a0'], trim, -0.05, 0.86, 0, 0.14, 0.17, 0.14)
      m.tube(['#59659c', '#e98a3f'], trim, -0.05, 0.85, 0, 0.12, 0.08)
      m.bead(['#8f7fcf', coral], trim, -0.05, -0.93, 0, 0.065, 0.065, 0.065)
      m.add(pin, ['#7a6cbc', '#ff7a5c'], trim, -0.05, -1.09, 0, 0.075, 0.24, 0.075)
    },
  },
}

// Two faces and a nightcap. Only one face is shown at a time.
function drawFace(kind, mood) {
  const m = modeler()
  const { front, eye, y: middle, x: aside = 0, size, mouth = true, cap } = kinds[kind]
  const at = (x, y, lift) => [aside + x, middle + y, front(aside + x, middle + y) + lift]
  const ink = ['#2f3868', '#4a2a1c'], blush = ['#a78fd6', '#ff8d78']
  for (const s of [-1, 1]) {
    const [x, y, z] = at(eye * s, 0.09 * size, 0.012)
    if (mood === 'asleep') {
      // Shut eyes: thick lashes curving down, the way a child draws sleep.
      m.add(lid, ink, face, x, y, z, 0.115 * size, 0.1 * size, 0.16 * size, 0, 0, Math.PI)
      m.bead(ink, face, x + 0.12 * s * size, y - 0.055 * size, z, 0.045 * size, 0.018 * size, 0.02, 0, 0, -0.7 * s)
    } else if (mood === 'happy') {
      m.add(lid, ink, face, x, y - 0.03 * size, z, 0.115 * size, 0.12 * size, 0.16 * size)
    } else {
      m.ball(['#eef2ff', '#fffdf4'], face, x, y, z, 0.135 * size, 0.17 * size, 0.05)
      m.ball(ink, 0, x, y - 0.012 * size, z + 0.03, 0.095 * size, 0.125 * size, 0.045)
      m.bead(['#ffffff', '#ffffff'], paper, x + 0.034 * size, y + 0.045 * size, z + 0.068, 0.036 * size, 0.042 * size, 0.016)
      m.bead(['#ffffff', '#ffffff'], paper, x - 0.034 * size, y - 0.055 * size, z + 0.066, 0.019 * size, 0.019 * size, 0.012)
    }
    const [cx, cy, cz] = at((eye + 0.13 * size) * s, -0.1 * size, 0)
    m.ball(blush, face, cx, cy, cz, 0.085 * size, 0.055 * size, 0.028, 0, 0.4 * s)
  }
  if (mouth) {
    const [x, y, z] = at(0, -0.13 * size, 0.012)
    if (mood === 'asleep') m.add(lid, ink, face, x, y + 0.02, z, 0.07 * size, 0.05 * size, 0.12 * size, 0, 0, Math.PI)
    else {
      m.add(new THREE.CircleGeometry(1, 18, Math.PI, Math.PI), ['#5a2b45', '#8f3322'], 0.2, x, y + 0.045 * size, z + 0.02, 0.125 * size, 0.15 * size, 1)
      m.ball(['#c987b4', '#ff8a7a'], face, x, y - 0.055 * size, z + 0.016, 0.06 * size, 0.032 * size, 0.012)
    }
  }
  if (mood === 'asleep') {
    // A floppy nightcap with a bobble.
    const [x, y, z] = cap
    const stripes = (px, py) => [Math.floor((py - y + 1) * 9) % 2 ? '#c3a6f2' : '#8d73d6', '#ffffff']
    m.add(new THREE.TorusGeometry(0.2, 0.062, 8, 18), ['#e6dcff', '#ffffff'], face, x, y + 0.01, z + 0.16, 1, 1, 1, Math.PI / 2)
    const bends = [[0, 0.02, 0.21], [0.02, 0.14, 0.18], [0.08, 0.26, 0.14], [0.19, 0.33, 0.1], [0.3, 0.31, 0.066], [0.37, 0.22, 0.045]]
    for (const [i, [dx, dy, r]] of bends.entries()) m.ball(stripes, face, x + dx, y + dy, z + 0.16, r * (i > 2 ? 1.15 : 1), i > 2 ? r : 0.12, r)
    m.bead(['#fff6d8', '#ffffff'], face, x + 0.4, y + 0.1, z + 0.18, 0.088, 0.088, 0.088)
  }
  return m.done()
}

function lanternMaterial(wake, flash) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wake = wake
    shader.uniforms.flash = flash
    shader.vertexShader = 'attribute vec4 awake;\nvarying vec4 lit;\nvarying float level;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nlit = awake;\nlevel = position.y;')
    shader.fragmentShader = 'uniform float wake;\nuniform float flash;\nvarying vec4 lit;\nvarying float level;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, lit.rgb, wake);
      // Thin bamboo hoops show through the paper.
      float hoop = abs(fract(level * 5.0) - 0.5) * 2.0;
      float rib = lit.a > 0.8 ? 1.0 - 0.16 * smoothstep(0.80, 0.97, hoop) : 1.0;
      diffuseColor.rgb *= rib;
    `).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // Light comes from the middle, so the rim stays darker and round.
      float core = pow(abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.6);
      vec3 sleepy = diffuseColor.rgb * (0.30 + 0.30 * core);
      vec3 warm = diffuseColor.rgb * vec3(1.0, 0.80, 0.52) * (0.30 + 0.62 * core) * (1.0 + 0.8 * flash);
      totalEmissiveRadiance += mix(sleepy, warm, wake) * mix(0.55, 1.0, lit.a) * step(0.001, lit.a);
    `)
  }
  material.customProgramCacheKey = () => 'paper lantern'
  return material
}

export function createLantern(kind) {
  const root = new THREE.Group()
  root.name = 'Sleepy lantern ' + kind
  const wake = { value: 0 }, flash = { value: 0 }
  const material = lanternMaterial(wake, flash)
  const m = modeler()
  kinds[kind].build(m)
  const body = new THREE.Mesh(m.done(), material)
  const faces = {}
  for (const mood of ['asleep', 'happy', 'open']) {
    faces[mood] = new THREE.Mesh(drawFace(kind, mood), material)
    faces[mood].visible = false
    root.add(faces[mood])
  }
  root.add(body)
  let shown
  return {
    root, body, wake, flash,
    mood(name) {
      if (shown === name) return
      if (shown) faces[shown].visible = false
      faces[shown = name].visible = true
    },
  }
}

// The guide: a round firefly with big eyes, two feelers and a lamp for a tail.
export function createFirefly() {
  const root = new THREE.Group()
  root.name = 'Firefly guide'
  const material = lanternMaterial({ value: 1 }, { value: 0.15 })
  const m = modeler()
  const plum = ['#6b5296', '#7a5bb0'], lamp = ['#e6ff7a', '#e9ff7d'], ink = ['#241a3a', '#241a3a'], white = ['#ffffff', '#ffffff']
  m.ball(lamp, paper, 0, -0.2, -0.06, 0.2, 0.24, 0.2)
  for (const y of [-0.12, -0.24]) m.add(new THREE.TorusGeometry(1, 0.09, 5, 20), ['#8fae3c', '#b4d64a'], 0.4, 0, y, -0.06, 0.2 - Math.abs(y + 0.2) * 0.12, 0.2, 0.2, Math.PI / 2)
  m.ball(plum, face, 0, 0.14, 0, 0.25, 0.22, 0.22)
  for (const s of [-1, 1]) {
    m.ball(white, face, 0.095 * s, 0.17, 0.17, 0.085, 0.1, 0.05)
    m.bead(ink, 0, 0.085 * s, 0.16, 0.212, 0.052, 0.064, 0.025)
    m.bead(white, paper, 0.1 * s, 0.185, 0.232, 0.018, 0.02, 0.01)
    m.tube(plum, face, 0.1 * s, 0.39, 0.02, 0.013, 0.2, 0, 0, -0.35 * s)
    m.bead(['#ffd27a', '#ffd27a'], paper, 0.14 * s, 0.49, 0.02, 0.04, 0.04, 0.04)
    m.bead(['#ff9d8a', '#ff9d8a'], face, 0.17 * s, 0.085, 0.14, 0.036, 0.024, 0.03)
  }
  m.add(lid, ink, face, 0, 0.09, 0.2, 0.05, 0.04, 0.07, 0, 0, Math.PI)
  const wings = modeler()
  for (const s of [-1, 1]) wings.ball(['#dcecff', '#dcecff'], 0, 0.3 * s, 0.13, -0.12, 0.26, 0.13, 0.03, 0, 0, 0.5 * s)
  const flutter = new THREE.Mesh(wings.done(), new THREE.MeshBasicMaterial({ color: '#cfe2ff', transparent: true, opacity: 0.55, depthWrite: false }))
  root.add(new THREE.Mesh(m.done(), material), flutter)
  return {
    root,
    fly(x, y, z, camera, time, size) {
      root.position.set(x, y, z)
      root.scale.setScalar(size * 1.25)
      root.rotation.set(0.12, Math.atan2(camera.position.x - x, camera.position.z - z) + 0.35 * Math.sin(time * 0.8), 0.16 * Math.sin(time * 4), 'YXZ')
      flutter.scale.y = 0.4 + 0.6 * Math.abs(Math.sin(time * 31))
    },
  }
}
