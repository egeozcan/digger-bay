import * as THREE from 'three'
import { mergeParts } from './batch-geometry.js'
import { createPaintedProp } from './cargo.js'
import { loops, paintPicture, pictures } from './dino-card.js'
import { beatSeconds, flightSeconds, pieces, show, stand } from './dino-dig.js'
import {
  boneColor, boneGeometries, createCrewHat, createDinoRig, createFleshMaterial, eyeGeometry, fleshGeometry, stride,
} from './dino-figure.js'
import { glass, metal, mineral, timber } from './prop-material.js'

const TAU = Math.PI * 2
const { clamp, lerp, smoothstep } = THREE.MathUtils
const deck = 0.36, sink = 0.06, boardHeight = 3.95, boardBack = -1.0
const fit = 0.93, alive = 1.1 / fit
const bounce = (t) => 1 - Math.exp(-6 * t) * Math.cos(11 * t)
const ease = (t) => t * t * (3 - 2 * t)

// ---------- The museum stand ----------
function createPlinth() {
  return createPaintedProp('Museum stand', ({ tube, box, globe, hoop, beam }) => {
    tube(mineral('#c9a877'), 0, 0.08, 0, 2.66, 2.69, 0.16, 0, 0, 0, 40)
    tube(mineral('#f0dcb4'), 0, 0.24, 0, 2.56, 2.6, 0.2, 0, 0, 0, 40)
    hoop('#e8a93c', 0, 0.3, 0, 2.58, 0.045, Math.PI / 2)
    // Warm floor boards.
    for (let i = -6; i <= 6; i++) {
      const z = i * 0.37, half = Math.sqrt(2.46 ** 2 - (Math.abs(z) + 0.18) ** 2)
      if (half > 0.3) box(timber(i % 2 ? '#c99058' : '#d7a268'), 0, 0.335, z, half * 2, 0.05, 0.35)
    }
    // The slot the painted board drops into.
    box(mineral('#d9bd8c'), 0, 0.17, boardBack - 0.01, 4.96, 0.34, 0.38)
    box('#3a2c22', 0, 0.35, boardBack, 4.86, 0.03, 0.2)
    // A brass sign with the footprint to follow.
    box(timber('#a36f3f'), 0, 0.36, 2.28, 0.12, 0.5, 0.1)
    box(metal('#e9b64a'), 0, 0.66, 2.27, 0.92, 0.07, 0.66, 0.85)
    const face = (x, y) => [x, 0.705 + y * 0.75, 2.315 - y * 0.66]
    globe('#5a3d25', ...face(0, -0.13), 0.12, 0.05, 0.13, 0.85)
    for (const [x, y] of [[-0.19, 0.09], [0, 0.19], [0.19, 0.09]]) {
      beam('#5a3d25', face(x * 0.3, -0.1), face(x, y), 0.055)
      globe('#5a3d25', ...face(x, y), 0.07, 0.04, 0.09, 0.85)
    }
    // Two little spotlights at the front.
    for (const side of [-1, 1]) {
      const x = side * 1.62, z = 1.72
      tube(metal('#4d5f66'), x, 0.42, z, 0.035, 0.05, 0.14)
      tube('#2f7f86', x - side * 0.04, 0.55, z - 0.05, 0.15, 0.1, 0.27, -0.95, 0, side * 0.45)
      globe(glass('#ffe9a8'), x - side * 0.1, 0.63, z - 0.15, 0.125, 0.06, 0.125, -0.95, 0, side * 0.45)
    }
  })
}

function fern(ctx, x, y, size, lean, color) {
  ctx.strokeStyle = ctx.fillStyle = color
  ctx.lineCap = 'round'
  for (const turn of [-0.95, -0.5, -0.1, 0.3, 0.75]) {
    const angle = turn + lean, length = size * (1 - 0.3 * Math.abs(turn))
    let px = x, py = y, a = angle * 0.35
    for (let i = 0; i < 13; i++) {
      const nx = px + Math.sin(a) * length / 13, ny = py - Math.cos(a) * length / 13
      ctx.lineWidth = 7 - i * 0.4
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(nx, ny)
      ctx.stroke()
      a += angle * 0.115
      px = nx
      py = ny
      const leaf = size * 0.2 * Math.sin(Math.PI * (i + 1.5) / 15)
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.translate(px, py)
        ctx.rotate(a + side * 1.05)
        ctx.beginPath()
        ctx.ellipse(0, -leaf * 0.5, leaf * 0.17, leaf * 0.55, 0, 0, TAU)
        ctx.fill()
        ctx.restore()
      }
    }
  }
}

function paintBoard() {
  const canvas = document.createElement('canvas')
  const w = canvas.width = 1024, h = canvas.height = 808
  const ctx = canvas.getContext('2d')
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#1b5561')
  sky.addColorStop(0.75, '#2b7985')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  // A big pale moon behind his head.
  for (const [r, color] of [[205, '#2c7a86'], [160, '#358894']]) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(700, 235, r, 0, TAU)
    ctx.fill()
  }
  // The volcano puffs at the back.
  ctx.fillStyle = '#3b8c97'
  for (const [x, y, r] of [[232, 178, 44], [262, 128, 34], [222, 92, 26], [264, 62, 18]]) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()
  }
  ctx.fillStyle = '#184853'
  ctx.beginPath()
  ctx.moveTo(20, 690)
  ctx.quadraticCurveTo(150, 470, 192, 235)
  ctx.lineTo(282, 235)
  ctx.quadraticCurveTo(330, 480, 480, 690)
  ctx.fill()
  ctx.fillStyle = '#ff9a4d'
  ctx.beginPath()
  ctx.moveTo(192, 235)
  ctx.lineTo(282, 235)
  ctx.quadraticCurveTo(292, 300, 268, 292)
  ctx.quadraticCurveTo(262, 400, 246, 392)
  ctx.quadraticCurveTo(238, 300, 226, 330)
  ctx.quadraticCurveTo(212, 350, 208, 285)
  ctx.quadraticCurveTo(190, 290, 192, 235)
  ctx.fill()
  // Far hills and the ground he walks on.
  ctx.fillStyle = '#1b4f5b'
  ctx.beginPath()
  ctx.moveTo(0, 640)
  ctx.bezierCurveTo(300, 560, 620, 720, w, 590)
  ctx.lineTo(w, h)
  ctx.lineTo(0, h)
  ctx.fill()
  ctx.fillStyle = '#153f49'
  ctx.fillRect(0, 716, w, 100)
  fern(ctx, 905, 772, 300, -0.12, '#3f9c86')
  fern(ctx, 975, 780, 210, 0.1, '#57b596')
  fern(ctx, 88, 776, 215, 0.12, '#3f9c86')
  // A timber frame.
  ctx.lineJoin = 'round'
  for (const [inset, width, color] of [[18, 40, '#a86f3d'], [16, 26, '#c98f56'], [37, 5, '#7c4d28']]) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.roundRect(inset, inset, w - 2 * inset, h - 2 * inset, 62)
    ctx.stroke()
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function createBoard() {
  const w = 4.8, h = boardHeight, r = 0.34
  const outline = new THREE.Shape()
  outline.moveTo(-w / 2, 0)
  outline.lineTo(w / 2, 0)
  outline.lineTo(w / 2, h - r)
  outline.quadraticCurveTo(w / 2, h, w / 2 - r, h)
  outline.lineTo(-w / 2 + r, h)
  outline.quadraticCurveTo(-w / 2, h, -w / 2, h - r)
  const geometry = new THREE.ExtrudeGeometry(outline, { depth: 0.13, bevelEnabled: false, curveSegments: 8 })
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h)
  const map = paintBoard()
  // A little light of its own: the front of the stand faces away from the sun.
  const board = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map, roughness: 0.8, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.16 }))
  board.name = 'Museum board'
  board.castShadow = board.receiveShadow = true
  board.position.z = boardBack - 0.065
  return board
}

// ---------- The missing pieces: one glowing drawing ----------
// Ordered by piece, so a found one simply drops off the front.
function createGhost() {
  const parts = [], starts = [0]
  pieces.forEach((name, i) => {
    const z = name === 'legL' ? 0.46 : name === 'legR' ? -0.46 : 0
    const made = []
    for (const shape of name === 'skull' ? [...loops.skull, ...loops.jaw] : loops[name]) {
      const points = shape.map(([x, y]) => new THREE.Vector3(x / 100, y / 100, z))
      const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal')
      made.push([new THREE.TubeGeometry(curve, Math.max(16, shape.length * 2), 0.036, 5, true), 1])
    }
    for (const sheet of name === 'skull' ? [loops.skull, loops.jaw] : [loops[name]]) {
      const [outer, ...holes] = sheet.map(shape => shape.map(([x, y]) => new THREE.Vector2(x / 100, y / 100)))
      const fill = new THREE.Shape(outer)
      fill.holes = holes.map(points => new THREE.Path(points))
      made.push([new THREE.ShapeGeometry(fill).translate(0, 0, z), 0])
    }
    for (const [geometry, line] of made) {
      const count = geometry.attributes.position.count
      geometry.deleteAttribute('uv')
      geometry.setAttribute('part', new THREE.BufferAttribute(new Float32Array(count * 2).map((_, n) => n % 2 ? line : i), 2))
      parts.push(geometry)
    }
    starts.push(starts[i] + made.reduce((sum, [g]) => sum + g.index.count, 0))
  })
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { next: { value: 0 }, pulse: { value: 0 }, tint: { value: new THREE.Color('#bff0ff') } },
    vertexShader: `attribute vec2 part; uniform float next, pulse; varying float vLine, vGlow;
      void main() {
        vLine = part.y;
        vGlow = pulse * (1.0 - step(0.5, abs(part.x - next)));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * vLine * 0.03 * vGlow, 1.0);
      }`,
    fragmentShader: `uniform vec3 tint; varying float vLine, vGlow;
      void main() {
        gl_FragColor = vec4(mix(tint, vec3(1.0, 1.0, 0.92), vGlow * 0.6), mix(0.13 + 0.3 * vGlow, 0.75 + 0.25 * vGlow, vLine));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const ghost = new THREE.Mesh(mergeParts(parts), material)
  ghost.name = 'Missing bones'
  ghost.position.y = -sink
  ghost.renderOrder = 3
  return { ghost, starts }
}

// ---------- Footprints ----------
// Pressed into the sand: darker inside, with a pushed-up rim that catches the sun.
function createPrints(capacity) {
  const size = 128
  const toes = [[-0.29, 0.2, 0.085], [0, 0.4, 0.095], [0.29, 0.2, 0.085]]
  const depth = (x, y) => {
    let d = Math.hypot(x, (y + 0.2) * 0.9) - 0.16
    for (const [tx, ty, r] of toes) {
      const bx = tx * 0.9, by = ty + 0.2
      const t = clamp((x * bx + (y + 0.2) * by) / (bx * bx + by * by), 0, 1)
      const e = Math.hypot(x - bx * t, y + 0.2 - by * t) - lerp(0.11, r, t) * (t > 0.96 ? 1.05 : 1)
      const h = Math.max(0, 0.07 - Math.abs(d - e)) / 0.07
      d = Math.min(d, e) - h * h * 0.0175
    }
    return d
  }
  const heights = new Float32Array(size * size), edge = new Float32Array(size * size)
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const d = depth(i / size - 0.5, 0.5 - j / size), n = j * size + i
    edge[n] = d
    heights[n] = -smoothstep(-d, -0.005, 0.06) + 0.55 * Math.exp(-(((d - 0.022) / 0.02) ** 2))
  }
  const paint = document.createElement('canvas'), relief = document.createElement('canvas')
  paint.width = paint.height = relief.width = relief.height = size
  const a = paint.getContext('2d'), b = relief.getContext('2d')
  const colors = a.createImageData(size, size), normals = b.createImageData(size, size)
  const at = (i, j) => heights[clamp(j, 0, size - 1) * size + clamp(i, 0, size - 1)]
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const n = j * size + i, d = edge[n]
    const inside = smoothstep(-d, -0.004, 0.012), rim = (1 - inside) * (1 - smoothstep(d, 0.02, 0.058))
    const deep = smoothstep(-d, 0, 0.085)
    colors.data.set([
      lerp(244, lerp(166, 118, deep), inside), lerp(208, lerp(115, 76, deep), inside), lerp(150, lerp(66, 41, deep), inside),
      255 * Math.max(inside * 0.93, rim * 0.72),
    ], n * 4)
    const dx = (at(i - 1, j) - at(i + 1, j)) * 1.6, dy = (at(i, j + 1) - at(i, j - 1)) * 1.6
    const length = Math.hypot(dx, dy, 1)
    normals.data.set([(dx / length * 0.5 + 0.5) * 255, (dy / length * 0.5 + 0.5) * 255, (0.5 / length + 0.5) * 255, 255], n * 4)
  }
  a.putImageData(colors, 0, 0)
  b.putImageData(normals, 0, 0)
  const map = new THREE.CanvasTexture(paint)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const material = new THREE.MeshStandardMaterial({
    map, normalMap: new THREE.CanvasTexture(relief), normalScale: new THREE.Vector2(1.3, 1.3),
    roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  })
  // Flat on the sand, toes towards local +Z.
  const geometry = new THREE.PlaneGeometry(1.36, 1.44).rotateX(-Math.PI / 2).rotateY(Math.PI)
  const prints = new THREE.InstancedMesh(geometry, material, capacity)
  prints.name = 'Footprints'
  prints.count = 0
  prints.frustumCulled = false
  prints.receiveShadow = true
  prints.renderOrder = 2
  prints.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  prints.setColorAt(0, new THREE.Color('#ffffff'))
  return prints
}

// ---------- In the sand ----------
function createBoneTip() {
  return createPaintedProp('Wiggling bone', ({ tube, globe }) => {
    tube(mineral(boneColor), 0, 0.35, 0, 0.15, 0.19, 1.0)
    for (const side of [-1, 1]) globe(mineral('#fff6df'), side * 0.19, 0.93, 0, 0.25, 0.25, 0.22)
    globe(mineral(boneColor), 0, 0.78, 0, 0.21, 0.16, 0.19)
  })
}
function createMounds() {
  const heap = createPaintedProp('Sand mound', ({ globe, stone }) => {
    globe(mineral('#d9ad72'), 0, 0, 0, 1.15, 0.34, 1.1)
    globe(mineral('#e6bd83'), 0.1, 0.1, 0.05, 0.75, 0.36, 0.72)
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, r = 0.75 + 0.35 * ((i * 7) % 5) / 5
      stone(i % 3 ? '#c99c63' : '#e9c58e', r * Math.sin(a), 0.09, r * Math.cos(a), 0.12 + 0.05 * (i % 3), 0.1, 0.12, a)
    }
  })
  const mounds = new THREE.InstancedMesh(heap.geometry, heap.material, 2)
  mounds.name = 'Sand mounds'
  mounds.receiveShadow = true
  mounds.frustumCulled = false
  return mounds
}
function createBoot() {
  return createPaintedProp('Hopping boot', ({ tube, globe, box, hoop }) => {
    const leather = '#a8683f'
    tube(leather, 0, 0.62, -0.18, 0.27, 0.25, 0.72)
    globe(leather, 0, 0.25, 0.18, 0.28, 0.25, 0.52)
    globe('#bd7a4b', 0, 0.24, 0.5, 0.27, 0.22, 0.24)
    globe('#ffd9a0', 0.12, 0.34, 0.62, 0.09, 0.07, 0.07)
    box('#5e6f78', 0, 0.05, 0.16, 0.56, 0.12, 1.12)
    box('#4c5b63', 0, 0.02, -0.26, 0.52, 0.16, 0.3)
    hoop('#d9a066', 0, 0.98, -0.18, 0.27, 0.07, Math.PI / 2)
    for (let i = 0; i < 3; i++) {
      box('#ffe9bd', 0, 0.86 - i * 0.17, 0.09 + i * 0.05, 0.3, 0.05, 0.05, -0.35, 0, i % 2 ? 0.25 : -0.25)
    }
  })
}
function createFish() {
  return createPaintedProp('Flopping fish bones', ({ tube, globe, beam, box }) => {
    const bone = mineral(boneColor)
    beam(bone, [0, 0.42, 0.25], [0, 0.42, -0.72], 0.06)
    for (const [z, size] of [[0.05, 0.36], [-0.2, 0.31], [-0.43, 0.23]]) {
      for (const side of [-1, 1]) beam(bone, [0, 0.42, z], [0, 0.42 + side * size, z - 0.14], 0.055)
    }
    globe(bone, 0, 0.44, 0.52, 0.17, 0.34, 0.36)
    for (const side of [-1, 1]) {
      globe('#3a4d52', side * 0.14, 0.53, 0.55, 0.055, 0.1, 0.1)
      globe('#ffffff', side * 0.185, 0.57, 0.58, 0.02, 0.03, 0.03)
      beam(bone, [0, 0.42, -0.7], [0, 0.42 + side * 0.32, -1.0], 0.075)
    }
    box('#6b5031', 0, 0.33, 0.8, 0.3, 0.05, 0.2, 0.25)
    tube(bone, 0, 0.42, -0.92, 0.05, 0.1, 0.18, Math.PI / 2)
  })
}

// A big round picture over a mound, bright enough to read across the yard.
function paintSign(name) {
  const size = 512, canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d'), middle = size / 2
  const halo = ctx.createRadialGradient(middle, middle, 175, middle, middle, middle)
  halo.addColorStop(0, 'rgba(255,244,190,.95)')
  halo.addColorStop(1, 'rgba(255,236,160,0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, size, size)
  for (const [r, color] of [[208, '#fffaf0'], [186, '#1f5f6b'], [178, '#2a7681']]) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(middle, middle, r, 0, TAU)
    ctx.fill()
  }
  paintPicture(ctx, name, size, 0.64)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// Round cartoon puffs: dust at every step and the cloud that hides the change.
function createPuffs() {
  const capacity = 72
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9),
    new THREE.MeshStandardMaterial({ roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.12 }), capacity)
  mesh.name = 'Dust puffs'
  mesh.count = 0
  mesh.visible = false
  mesh.frustumCulled = false
  mesh.setColorAt(0, new THREE.Color())
  const pool = Array.from({ length: capacity }, () => ({ life: 0, age: 0, color: new THREE.Color() }))
  const pose = new THREE.Object3D()
  return {
    mesh,
    add(x, y, z, vx, vy, vz, size, life, color, weight = 0) {
      const p = pool.find(q => q.age >= q.life)
      if (!p) return
      Object.assign(p, { x, y, z, vx, vy, vz, size, life, weight, age: 0 })
      p.color.set(color)
    },
    clear() { for (const p of pool) p.life = p.age = 0 },
    update(dt) {
      let count = 0
      for (const p of pool) {
        if (p.age >= p.life) continue
        p.age += dt
        if (p.age >= p.life) continue
        const t = p.age / p.life, slow = p.weight ? p.age : (1 - Math.exp(-3 * p.age)) / 3
        pose.position.set(p.x + p.vx * slow, Math.max(0.02, p.y + p.vy * slow - p.weight * p.age * p.age), p.z + p.vz * slow)
        // Swell quickly, then shrink away.
        pose.scale.setScalar(p.size * Math.min(1, t * 5) ** 0.5 * (1 - t * t))
        pose.updateMatrix()
        mesh.setMatrixAt(count, pose.matrix)
        mesh.setColorAt(count++, p.color)
      }
      mesh.count = count
      mesh.visible = count > 0
      if (!count) return
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor.needsUpdate = true
    },
  }
}

export function createDinoScenery(context, view) {
  const { camera, world } = context
  const root = new THREE.Group()
  root.name = 'Dino Dig'
  root.visible = false
  const clickables = []
  const unseen = new THREE.MeshBasicMaterial({ visible: false })
  function touchArea(what, radius, height, parent) {
    const area = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 10), unseen)
    area.position.y = height / 2
    area.userData.surprise = what
    parent.add(area)
    clickables.push(area)
    return area
  }

  let ready = false, plinth, board, place, figure, rig, ghost, starts, prints, tip, mounds, ring, puffs, lights
  let bonesMesh, flying, flesh, eyes, hat
  const signs = [], hits = [], toys = {}
  let building = null, warm = 0, wasReset = -1

  function build() {
    ready = true
    place = new THREE.Group()
    place.position.set(stand.x, 0, stand.z)
    place.rotation.y = stand.yaw
    root.add(place)
    plinth = createPlinth()
    board = createBoard()
    figure = new THREE.Group()
    figure.position.y = deck
    rig = createDinoRig()
    figure.add(rig.bones.hips)
    ;({ ghost, starts } = createGhost())
    const drawing = new THREE.Group()
    drawing.position.y = deck
    drawing.add(ghost)
    // A touch smaller than drawn, so tail and nose stay inside the frame.
    const rack = new THREE.Group()
    rack.scale.setScalar(fit)
    rack.position.y = deck * (1 - fit)
    rack.add(figure, drawing)
    place.add(plinth, board, rack)
    touchArea('stand', 2.5, 3.6, place)

    // Light in the empty eyes just before he wakes.
    const glint = new THREE.SphereGeometry(0.13, 14, 10)
    lights = new THREE.Mesh(mergeParts([1, -1].map(s => glint.clone().translate(0.27, 0.45, s * 0.36))), new THREE.MeshBasicMaterial({ color: '#9ff4ff' }))
    lights.visible = false
    rig.bones.head.add(lights)

    prints = createPrints(40)
    tip = new THREE.Group()
    tip.add(createBoneTip())
    mounds = createMounds()
    puffs = createPuffs()
    toys.boot = createBoot()
    toys.fish = createFish()
    ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.19, 48), new THREE.MeshBasicMaterial({ color: '#ffc52e', transparent: true, depthWrite: false }))
    ring.renderOrder = 5
    root.add(prints, tip, mounds, puffs.mesh, toys.boot, toys.fish)
    for (let i = 0; i < 2; i++) {
      const sign = new THREE.Mesh(new THREE.CircleGeometry(1.42, 40), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }))
      sign.visible = false
      sign.renderOrder = 4
      signs.push(sign)
      const group = new THREE.Group()
      hits.push(touchArea('pick' + i, 1.5, 4.2, group))
      root.add(sign, group)
    }
    root.add(ring)
    touchArea('bone', 1.3, 1.9, tip)
    building = figures()
  }

  // The skeleton and the living animal take a while to model, so they are
  // made a few milliseconds a frame while the first footprints appear.
  function* figures() {
    const shapes = yield* boneGeometries()
    const geometry = mergeParts(pieces.map(name => shapes[name]))
    geometry.userData.starts = pieces.reduce((list, name) => [...list, list.at(-1) + shapes[name].index.count], [0])
    const bone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, emissive: boneColor, emissiveIntensity: 0.1 })
    const skinned = (shape, material, name) => {
      const mesh = new THREE.SkinnedMesh(shape, material)
      mesh.name = name
      mesh.castShadow = mesh.receiveShadow = true
      mesh.frustumCulled = false
      mesh.visible = false
      mesh.bind(rig.skeleton, new THREE.Matrix4())
      return mesh
    }
    const parts = skinned(geometry, bone, 'Dinosaur bones')
    // The bone in the air is the same model with its own way of being placed,
    // so it lands exactly where it belongs.
    const loose = new THREE.BufferGeometry()
    for (const [name, attribute] of Object.entries(geometry.attributes)) loose.setAttribute(name, attribute)
    loose.setIndex(geometry.index)
    const flight = skinned(loose, bone, 'Flying bone')
    flight.bindMode = THREE.DetachedBindMode
    flight.matrixAutoUpdate = false
    yield
    bonesMesh = parts
    flying = flight
    figure.add(bonesMesh)
    root.add(flying)
    const skin = skinned(yield* fleshGeometry(), createFleshMaterial(), 'Living T. rex')
    eyes = new THREE.Mesh(eyeGeometry(), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.08 }))
    hat = createCrewHat()
    rig.bones.head.add(eyes, hat)
    eyes.visible = hat.visible = false
    figure.add(skin)
    flesh = skin
    // Draw one crumb of everything for a moment: the shaders are then ready
    // before the big surprise instead of hitching in the middle of it.
    warm = 3
  }
  function model(budget) {
    const until = performance.now() + budget
    while (building && performance.now() < until) if (building.next().done) building = null
  }

  // ---------- Poses ----------
  function still() {
    for (const [name, joint] of Object.entries(rig.bones)) {
      joint.rotation.set(0, 0, 0)
      joint.position.copy(rig.rest[name])
    }
  }
  function skeletonPose(run, time) {
    still()
    const j = rig.bones
    figure.scale.setScalar(1)
    figure.rotation.set(0, 0, 0)
    figure.position.set(0, deck, 0)
    j.hips.position.y -= sink
    for (const side of ['L', 'R']) {
      j['leg' + side].rotation.z = stride['leg' + side]
      j['foot' + side].rotation.z = -stride['leg' + side]
    }
    // Every bone that clicks in rattles the rest.
    const since = view.clock - view.clickedAt
    if (since < 1.2) {
      const kick = Math.exp(-4 * since)
      figure.scale.set(1 + 0.05 * kick * Math.sin(since * 26), 1 - 0.07 * kick * Math.cos(since * 26), 1)
      j.tail1.rotation.y = 0.16 * kick * Math.sin(since * 31)
      j.head.rotation.z = 0.1 * kick * Math.sin(since * 28)
    }
    const complete = view.found === pieces.length
    if (complete && !run) {
      // Old bones with a secret: now and then the jaw clacks and the tail twitches.
      const beat = time % 7
      if (beat < 0.6) j.jaw.rotation.z = -0.2 * Math.abs(Math.sin(beat * 10.5))
      if (beat > 3 && beat < 4) j.tail2.rotation.y = 0.25 * Math.sin((beat - 3) * TAU)
    }
    if (!run) return
    // Sand shakes off, harder and harder.
    const shake = smoothstep(run.t, show.shake, show.pop - 0.1) * (run.t < show.pop ? 1 : 0)
    if (shake > 0) {
      const wild = 0.035 * shake
      figure.rotation.x = wild * Math.sin(run.t * 61)
      figure.rotation.z = wild * Math.sin(run.t * 53)
      figure.position.y += 0.05 * shake * Math.abs(Math.sin(run.t * 34))
      j.head.rotation.y = 0.22 * shake * Math.sin(run.t * 45)
      j.jaw.rotation.z = -0.24 * shake * Math.abs(Math.sin(run.t * 38))
      j.tail1.rotation.y = 0.3 * shake * Math.sin(run.t * 40)
      // A deep crouch just before the pop.
      const crouch = smoothstep(run.t, show.pop - 0.28, show.pop)
      figure.scale.set(1 + 0.1 * crouch, 1 - 0.22 * crouch, 1 + 0.1 * crouch)
    }
  }

  function livingPose(run) {
    still()
    const j = rig.bones, t = run.t, d = t - show.pop
    // 0.7 -> 1.08 -> 1, stretching up and squashing down like a rubber toy.
    const grow = lerp(0.7, 1, bounce(d * 1.15))
    let squash = 0.16 * Math.exp(-4.6 * d) * Math.sin(d * 15)
    let y = 0, turn = -0.8 * smoothstep(d, 0, 0.5), nod = 0, lean = 0, twist = 0, tilt = 0
    let jaw = 0.1, lids = 0.3 + 0.05 * Math.sin(d * 3), wag = 0, arms = 0.15, flap = 0
    const lift = { L: 0, R: 0 }

    // The roar: a breath in, then head up, arms out and a mouth like a cave.
    const breath = smoothstep(t, show.roar - 0.35, show.roar - 0.05) * (1 - smoothstep(t, show.roar, show.roar + 0.14))
    const roar = smoothstep(t, show.roar, show.roar + 0.16) * (1 - smoothstep(t, show.dance - 0.45, show.dance - 0.1))
    squash += -0.13 * breath + 0.07 * roar
    nod += -0.3 * breath + (0.42 + 0.025 * Math.sin(t * 70)) * roar
    jaw += 0.05 * breath - (0.5 + 0.05 * Math.sin(t * 42)) * roar
    arms += -0.5 * breath + 0.95 * roar
    flap += roar * 0.45 * Math.sin(t * 30)
    lids += -1.25 * roar
    wag += roar * 0.12 * Math.sin(t * 40)

    // The dance: a stomp on every beat, hips, head and tail each a little later.
    const beats = (t - show.dance) / beatSeconds
    const into = smoothstep(beats, -0.6, 0.2) * (1 - smoothstep(t, show.settle - 0.6, show.settle - 0.3))
    if (into > 0) {
      const beat = Math.max(0, Math.floor(beats)), f = beats - beat
      const side = beat % 2 ? 1 : -1, wave = Math.sin(beats * Math.PI)
      const up = Math.sin(Math.PI * clamp(f, 0, 1)) ** 0.8
      lift[side > 0 ? 'L' : 'R'] = up * into
      const thump = Math.exp(-7 * Math.max(0, f)) * Math.cos(f * 16)
      squash += into * (-0.12 * thump + 0.05 * up)
      lean += into * side * 0.17 * up
      twist += into * 0.24 * wave
      tilt += into * -side * 0.2 * up
      nod += into * (0.1 * Math.cos(beats * TAU) - 0.02)
      wag += into * 0.6 * Math.sin(beats * Math.PI + 0.8)
      arms += into * (0.45 + 0.4 * Math.cos(beats * TAU))
      flap += into * 0.35 * wave
      jaw += into * -0.16 * (0.5 + 0.5 * Math.cos(beats * TAU))
      turn += into * 0.3 * Math.sin(beats * Math.PI / 4)
      // Twice in the dance he spins right round, in the air.
      for (const start of [5, 10]) {
        const spin = clamp((beats - start) / 2, 0, 1)
        if (spin <= 0 || spin >= 1) continue
        turn += TAU * ease(spin)
        y += 0.62 * Math.sin(Math.PI * spin)
        arms += 0.6 * Math.sin(Math.PI * spin)
        lift.L = lift.R = 0.35 * Math.sin(Math.PI * spin)
        squash += 0.12 * Math.sin(Math.PI * spin)
      }
    }
    // Ta-da! A bow to the child and a wink, before he turns back to bones.
    const tada = smoothstep(t, show.settle - 0.75, show.settle - 0.5)
    arms += tada * 0.8
    tilt += tada * 0.28
    jaw += tada * -0.12
    const gone = smoothstep(t, show.settle - 0.16, show.settle)
    // Blink every now and then, and wink at the end.
    const blink = [0.75, 2.9, 5.3, 7.7].some(at => Math.abs(d - at) < 0.075)
    lids += blink ? -2.15 : 0

    const size = alive * grow * (1 - 0.35 * gone)
    figure.scale.set(size * (1 - squash * 0.6 + 0.2 * gone), size * (1 + squash) * (1 - 0.3 * gone), size * (1 - squash * 0.6 + 0.2 * gone))
    figure.position.set(0, deck + y, 0)
    figure.rotation.set(0, turn, 0)
    j.hips.rotation.set(lean, twist, 0.03 * Math.sin(d * 5))
    j.hips.position.y += 0.05 * Math.max(lift.L, lift.R)
    j.chest.rotation.set(-lean * 0.5, -twist * 0.7, nod * 0.25)
    j.neck.rotation.set(0, twist * 0.2, nod * 0.45)
    j.head.rotation.set(tilt, -twist * 0.35, nod * 0.6)
    j.jaw.rotation.z = Math.min(0.14, jaw)
    j.lids.rotation.z = lids - tada * 0.15
    for (const [S, s] of [['L', 1], ['R', -1]]) {
      j['leg' + S].rotation.set(-lean * 0.8 + s * 0.1 * lift[S], 0, 0.55 * lift[S])
      j['leg' + S].position.y += 0.2 * lift[S]
      j['foot' + S].rotation.z = -0.75 * lift[S]
      j['arm' + S].rotation.set(s * 0.25 * arms, s * -0.5 * arms, arms + s * flap)
    }
    j.tail1.rotation.set(0, wag * 0.7, 0.06 * Math.sin(d * 6))
    j.tail2.rotation.y = 0.8 * (wag * 0.6 + 0.2 * Math.sin(d * 6.28 - 0.7) * into)
    j.tail3.rotation.y = 0.9 * (wag * 0.5 + 0.3 * Math.sin(d * 6.28 - 1.5) * into)
    // The crew hat drops onto his head a moment after he does.
    const drop = clamp((d - 0.32) / 0.3, 0, 1)
    hat.position.set(-0.24, 0.93 + 2.2 * (1 - drop) ** 2 + 0.12 * Math.abs(Math.sin(clamp((d - 0.62) * 5, 0, 1) * Math.PI)), 0.02)
    hat.rotation.set(0.12, 0, 0.3 + 0.5 * (1 - drop))
    hat.visible = d > 0.32
  }

  // ---------- Every frame ----------
  const pose = new THREE.Object3D(), air = new THREE.Object3D(), color = new THREE.Color()
  const from = new THREE.Vector3(), centre = new THREE.Vector3(), turnBack = new THREE.Matrix4()
  let shownPrints = null, fade = 0, lastClock = 0, stepped = 0, nextGlint = 0, popped = 0
  const cloud = (x, y, z, count, reach, size, life, tint = '#fff3dc') => {
    for (let i = 0; i < count; i++) {
      const a = i * 2.4, up = ((i * 0.755) % 1)
      puffs.add(x + 0.4 * reach * Math.sin(a), y * (0.15 + 0.85 * up), z + 0.4 * reach * Math.cos(a),
        reach * 1.7 * Math.sin(a) * (1.1 - up * 0.5), reach * 0.9 * (up - 0.15), reach * 1.7 * Math.cos(a) * (1.1 - up * 0.5),
        size * (0.7 + 0.6 * ((i * 0.37) % 1)), life * (0.7 + 0.5 * ((i * 0.73) % 1)), i % 3 ? tint : '#f1cf98')
    }
  }

  function drawPrints(dt) {
    const list = view.prints
    if (list.length) {
      if (shownPrints !== list) fade = view.leading ? 1 : 0
      shownPrints = list
    }
    fade = clamp(fade + (view.leading && list.length ? dt * 2.5 : -dt * 1.2), 0, 1)
    if (!shownPrints || fade <= 0) {
      prints.count = 0
      prints.visible = false
      if (!list.length) shownPrints = null
      return
    }
    prints.visible = true
    prints.material.opacity = fade
    let count = 0
    const last = shownPrints.at(-1).at
    for (const [i, print] of shownPrints.entries()) {
      if (print.at > view.clock || count >= 40) break
      const age = view.clock - print.at
      // A quick heavy press, then settled.
      const press = age < 0.24 ? 0.55 + 0.7 * Math.sin(Math.min(1, age / 0.16) * Math.PI / 2) - 0.25 * smoothstep(age, 0.1, 0.24) : 1
      pose.position.set(print.x, 0.022, print.z)
      pose.rotation.y = print.yaw
      pose.scale.setScalar(press)
      pose.updateMatrix()
      prints.setMatrixAt(count, pose.matrix)
      // A soft glow keeps running along the trail towards the bone.
      const run = view.clock > last + 1.5 ? ((view.clock - last) * 7) % (shownPrints.length + 22) - i : 99
      const warmth = Math.max(Math.exp(-age * 3), Math.exp(-run * run * 0.25))
      prints.setColorAt(count++, color.setRGB(1 + 1.9 * warmth, 1 + 1.25 * warmth, 1 + 0.35 * warmth))
      if (i >= stepped) {
        stepped = i + 1
        if (view.leading) cloud(print.x, 0.22, print.z, 5, 0.42, 0.15, 0.55, '#f3dcb0')
      }
    }
    prints.count = count
    prints.instanceMatrix.needsUpdate = true
    prints.instanceColor.needsUpdate = true
  }

  function drawClue(time) {
    const { bone, choice } = view
    const up = bone ? view.clock - bone.upAt : -1
    tip.visible = up > 0
    if (tip.visible) {
      const rise = bounce(up * 1.3)
      tip.position.set(bone.x, -1.05 + 1.13 * rise, bone.z)
      // It waves: a few quick wiggles, a rest, and again.
      const beat = view.clock % 2.6, wiggle = beat < 1.5 ? Math.sin(beat * 15) * Math.sin(beat / 1.5 * Math.PI) : 0
      const near = view.near >= 0 ? 1.4 : 1
      tip.rotation.set(0.14 + 0.1 * wiggle * near, bone.yaw, 0.34 * wiggle * near)
      if (time > nextGlint) {
        nextGlint = time + 0.55
        const a = time * 9
        puffs.add(bone.x + 0.5 * Math.sin(a), 0.7, bone.z + 0.5 * Math.cos(a), 0, 1.5, 0, 0.075, 0.9, '#ffe27a')
      }
    }
    let count = 0
    const heap = (x, z, scale) => {
      pose.position.set(x, 0, z)
      pose.rotation.y = x * 3
      pose.scale.setScalar(scale)
      pose.updateMatrix()
      mounds.setMatrixAt(count++, pose.matrix)
    }
    if (tip.visible) heap(bone.x, bone.z, 0.72 * Math.min(1, up * 5))
    ring.visible = false
    for (let i = 0; i < 2; i++) {
      const pick = choice?.picks[i], sign = signs[i], age = pick ? view.clock - pick.upAt : -1
      const left = pick?.gone ? view.clock - pick.goneAt : 0
      hits[i].parent.visible = sign.visible = age > 0 && left < 0.3
      if (!pick || age <= 0) continue
      if (!pick.gone) heap(pick.x, pick.z, (1 + 0.03 * Math.sin(time * 9 + i)) * Math.min(1, age * 4))
      if (!sign.visible) continue
      hits[i].parent.position.set(pick.x, 0, pick.z)
      if (sign.userData.picture !== pick.name) {
        sign.userData.picture = pick.name
        sign.material.map = signMaps[pick.name] ??= paintSign(pick.name)
        sign.material.needsUpdate = true
      }
      // After a miss, or a long think, the right picture jumps for attention.
      const help = pick.right && view.clock > choice.helpAt
      const hop = help ? Math.abs(Math.sin((view.clock - choice.helpAt) * 4.2)) : 0
      const chosen = view.near === i
      const size = bounce(age * 1.2) * (1 - left / 0.3) * (chosen ? 1.12 : 1) * (1 + 0.16 * hop)
      sign.position.set(pick.x, 3.0 + 0.12 * Math.sin(time * 2.3 + i * 2) + 0.65 * hop, pick.z)
      sign.quaternion.copy(camera.quaternion)
      sign.scale.setScalar(Math.max(0.001, size))
      if (!chosen) continue
      ring.visible = true
      ring.position.copy(sign.position)
      ring.quaternion.copy(camera.quaternion)
      ring.translateZ(0.06)
      ring.scale.setScalar(size * (1.04 + 0.035 * Math.sin(time * 7)))
    }
    mounds.count = count
    mounds.visible = count > 0
    if (count) mounds.instanceMatrix.needsUpdate = true
  }
  const signMaps = {}

  function drawWrong() {
    const { wrong } = view
    toys.boot.visible = toys.fish.visible = false
    if (!wrong) return
    const t = view.clock - wrong.at, hop = wrong.name === 'boot' ? 0.62 : 0.5, leave = 4.4
    if (t > leave) {
      if (t - leave < 0.05) cloud(wrong.x + wrong.dx * 10, 0.3, wrong.z + wrong.dz * 10, 7, 0.6, 0.2, 0.6)
      return
    }
    const toy = toys[wrong.name], hops = t / hop, f = hops % 1, n = Math.floor(hops)
    const along = 10 * t / leave
    toy.visible = true
    toy.position.set(wrong.x + wrong.dx * along, (n ? 1.05 : 2) * 4 * f * (1 - f), wrong.z + wrong.dz * along)
    const heading = Math.atan2(wrong.dx, wrong.dz)
    const land = Math.exp(-9 * f) * Math.cos(f * 18)
    if (wrong.name === 'boot') {
      toy.rotation.set(0.5 * Math.cos(f * Math.PI), heading + 0.25 * Math.sin(n * 2), 0.2 * Math.sin(n * 3))
      toy.scale.set(1.25 * (1 + 0.16 * land), 1.25 * (1 - 0.22 * land), 1.25 * (1 + 0.16 * land))
    } else {
      // On its side, over and over: flip, flop.
      toy.rotation.set(0.25 * Math.sin(t * 17), heading + 0.3 * Math.sin(t * 13), Math.PI / 2 + (n + ease(f)) * Math.PI)
      toy.position.y += 0.2
      toy.scale.setScalar(1.3)
    }
  }

  function drawFlight() {
    const { flight } = view
    if (flying) flying.visible = Boolean(flight)
    if (!flight || !flying) return
    const i = pieces.indexOf(flight.piece), t = clamp((view.clock - flight.at) / flightSeconds, 0, 1)
    flying.geometry.setDrawRange(starts3d()[i], starts3d()[i + 1] - starts3d()[i])
    const [x, y, w, h] = pictures[flight.piece].box
    centre.set((x + w / 2) / 100, -(y + h / 2) / 100 - sink, flight.piece === 'legL' ? 0.46 : flight.piece === 'legR' ? -0.46 : 0)
    figure.updateWorldMatrix(true, false)
    figure.localToWorld(centre)
    from.set(flight.x, 0.4, flight.z)
    const go = t * t * (3 - 2 * t) * 0.6 + t * 0.4
    const spin = (1 - t) ** 1.6
    air.position.lerpVectors(from, centre, go)
    air.position.y += 6.5 * 4 * t * (1 - t) * (1 - 0.25 * t)
    air.rotation.set(spin * 9, spin * 7, spin * 13)
    air.scale.setScalar(t < 0.18 ? lerp(0.35, 1.35, t / 0.18) : lerp(1.35, 1, smoothstep(t, 0.5, 1)))
    air.updateMatrix()
    flying.matrix.copy(air.matrix).multiply(turnBack.makeTranslation(-centre.x, -centre.y, -centre.z))
    flying.matrixWorldNeedsUpdate = true
    puffs.add(air.position.x, air.position.y, air.position.z, 0, -0.4, 0, 0.13, 0.55, '#ffe58c')
  }
  const starts3d = () => bonesMesh.geometry.userData.starts

  function drawDinosaur(dt, time) {
    const run = view.finale, t = run?.t ?? 0
    const living = Boolean(run && flesh && t >= show.pop && t < show.settle)
    // The board drops straight into its slot, and slides up again afterwards.
    const down = run ? smoothstep(t, show.drop, show.clap) ** 1.5 - ease(clamp((t - show.rise) / (show.end - show.rise), 0, 1)) : 0
    board.position.y = deck - 0.02 - (boardHeight + deck) * Math.max(0, down)
    board.visible = down < 0.99
    const shown = view.found
    if (bonesMesh) {
      bonesMesh.visible = shown > 0 && !living
      bonesMesh.geometry.setDrawRange(0, starts3d()[shown])
    }
    ghost.parent.visible = shown < pieces.length
    if (ghost.parent.visible) {
      ghost.geometry.setDrawRange(starts[shown], Infinity)
      ghost.material.uniforms.next.value = shown
      ghost.material.uniforms.pulse.value = view.flight ? 1 : 0.5 + 0.5 * Math.sin(time * (view.choice ? 5 : 3))
    }
    lights.visible = Boolean(run) && t > show.shake + 0.35 && t < show.pop
    if (lights.visible) lights.scale.setScalar(smoothstep(t, show.shake + 0.35, show.shake + 0.6))
    if (flesh) {
      flesh.visible = eyes.visible = living
      if (!living) hat.visible = false
    }
    if (living) livingPose(run)
    else skeletonPose(run, time)
    if (!run) { popped = 0; return }
    // Sand trickles off the old bones.
    if (t > show.shake && t < show.pop && !living) {
      const a = t * 97
      centre.set(2 * Math.sin(a), 1.4 + 1.6 * Math.abs(Math.sin(a * 1.7)), 0.5 * Math.cos(a * 2.3))
      place.localToWorld(centre)
      puffs.add(centre.x, centre.y, centre.z, 0.4 * Math.sin(a), 0.2, 0.4 * Math.cos(a), 0.085, 0.7, '#e3bd84', 3)
    }
    // A cloud of sand covers both changes.
    if (popped < 1 && t >= show.pop - 0.07) { popped = 1; cloud(stand.x, 3.6, stand.z, 34, 1.75, 0.95, 0.75) }
    if (popped < 2 && t >= show.settle - 0.1) { popped = 2; cloud(stand.x, 3.4, stand.z, 30, 1.5, 0.95, 0.8) }
  }

  function enter(levelId) {
    root.visible = levelId === 'free'
    if (!root.visible) return
    if (!ready) build()
    // The camera looks over the board. Moving in front of it would leave the
    // child with the roof of the cab.
    world.cameraObstacles.push({ x: stand.x, z: stand.z, radius: stand.radius, height: 4.2, over: true })
  }

  function update(dt, time) {
    if (!root.visible) return
    if (view.reset !== wasReset) {
      wasReset = view.reset
      puffs.clear()
      shownPrints = null
      stepped = popped = 0
    }
    if (view.printsAt !== lastClock) {
      lastClock = view.printsAt
      stepped = 0
    }
    // Finish at once if the child is already that far.
    if (building) model(view.finale || view.flight || (view.found && !bonesMesh) ? 1e9 : 5)
    drawPrints(dt)
    drawClue(time)
    drawWrong()
    drawDinosaur(dt, time)
    drawFlight()
    puffs.update(dt)
    if (view.finale && warm) {
      warm = 0
      flesh.geometry.setDrawRange(0, Infinity)
      eyes.scale.setScalar(1)
      hat.scale.setScalar(1)
    }
    if (warm > 0) {
      warm--
      const drawn = [bonesMesh, flying, flesh].filter(mesh => !mesh.visible)
      for (const mesh of drawn) {
        mesh.visible = true
        mesh.geometry.setDrawRange(0, 3)
      }
      eyes.visible = hat.visible = true
      eyes.scale.setScalar(warm ? 1e-3 : 1)
      hat.scale.setScalar(warm ? 1e-3 : 1)
      if (!warm) {
        for (const mesh of drawn) mesh.visible = false
        flesh.geometry.setDrawRange(0, Infinity)
        eyes.visible = hat.visible = false
      }
    }
  }

  return { root, clickables, enter, update }
}
