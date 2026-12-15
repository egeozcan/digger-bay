import * as THREE from 'three'
import { brick, fabric, glass, metal, mineral, straw, timber } from './prop-material.js'
import { createPaintedProp as model } from './cargo.js'
import { roundedRock } from './batch-geometry.js'
import { destinations } from './destinations.js'
import { sites } from './game.js'
import { inDistrict } from './outings.js'
import { yard } from './crew-site.js'

const tau = Math.PI * 2
const cream = '#fff0d0'
const dark = '#344f59'
const seaGreen = '#398d8a'
const coral = '#df6654'
const gold = '#e9b151'

// Repeated props share one geometry and draw call. Level changes release the outgoing scenery.
export function createLevelScenery(id) {
  const root = new THREE.Group()
  root.name = destinations[id].name
  const obstacles = []
  function place(prop, placements, radius = 0, height = 0) {
    const mesh = placements.length === 1 ? prop : new THREE.InstancedMesh(prop.geometry, prop.material, placements.length)
    mesh.name = prop.name
    mesh.castShadow = mesh.receiveShadow = true
    const pose = new THREE.Object3D()
    placements.forEach(([x, z, yaw = 0, scale = 1, y = 0], i) => {
      pose.position.set(x, y, z)
      pose.rotation.y = yaw
      pose.scale.setScalar(scale)
      pose.updateMatrix()
      if (mesh.isInstancedMesh) mesh.setMatrixAt(i, pose.matrix)
      else mesh.applyMatrix4(pose.matrix)
      if (radius) obstacles.push({ x, z, radius: radius * scale, height: y + height * scale })
    })
    root.add(mesh)
    return mesh
  }
  const builders = { sandpit: pier, pond: marsh, road: city, depot: airport, bridge: mountains, firehouse: maple }
  const update = builders[id](root, place, destinations[id].edges)
  update(0, null)
  const clouds = model('Cloud bank', ({ shape }) => {
    for (const [x, y, w, h] of [[-3, 0, 2.8, 0.9], [-0.8, 0.6, 2.7, 1.65], [1.4, 1, 2.2, 1.95], [3.7, 0, 2.8, 1.1]]) {
      shape(roundedRock, '#fff5df', x, y, 0, w, h, w * 0.72, 0, x)
    }
  })
  place(clouds, Array.from({ length: 16 }, (_, i) => {
    const a = i * tau / 16
    return [112 * Math.cos(a), 112 * Math.sin(a), a, 1.25 + (i % 3) * 0.55, 11 + (i % 4) * 3.2]
  })).castShadow = false
  function dispose() {
    const geometries = new Set()
    root.traverse(node => {
      if (node.isInstancedMesh) node.dispose()
      if (node.geometry) geometries.add(node.geometry)
    })
    geometries.forEach(geo => geo.dispose())
  }
  return { root, obstacles, update, dispose }
}

function pier(root, place, edges) {
  const wheel = new THREE.Group()
  wheel.name = 'Ferris wheel'
  wheel.position.set(-54.5, 0, 4)
  wheel.rotation.y = 1.15
  wheel.scale.setScalar(0.85)
  root.add(wheel)
  const hub = 8.8, radius = 7.6
  wheel.add(model('Wheel trestles', ({ box, beam, tube }) => {
    box(timber('#b78461'), 0, 0.21, 0, 11.6, 0.42, 5.2)
    for (const side of [-1, 1]) {
      for (const foot of [-4.3, 4.3]) {
        box(cream, foot, 0.55, side * 1.95, 1.2, 0.4, 0.92)
        beam(seaGreen, [foot, 0.73, side * 1.95], [0, hub, side * 1.25], 0.24)
      }
      beam('#76bdb0', [-3.1, 2.8, side * 1.76], [3.1, 2.8, side * 1.76], 0.12)
    }
    tube(gold, 0, hub, 0, 0.42, 0.42, 3.3, Math.PI / 2)
  }))
  const rim = model('Wheel spokes', ({ hoop, beam, tube, face }) => {
    for (const z of [-0.76, 0.76]) {
      hoop(coral, 0, 0, z, radius, 0.16)
      hoop(gold, 0, 0, z, radius - 0.68, 0.086)
      const side = Math.sign(z)
      tube(cream, 0, 0, side * 1.65, 1.14, 1.14, 0.14, Math.PI / 2, 0, 0, 24)
      tube(gold, 0, 0, side * 1.74, 0.85, 0.85, 0.13, Math.PI / 2, 0, 0, 24)
      for (let i = 0; i < 12; i++) {
        const a = i * tau / 12
        beam(cream, [0, 0, z], [radius * Math.cos(a), radius * Math.sin(a), z], 0.07)
        if (side > 0) tube(gold, radius * Math.cos(a), radius * Math.sin(a), 0, 0.11, 0.11, 1.8, Math.PI / 2)
        const ray = (r, angle) => [r * Math.cos(angle), r * Math.sin(angle), side * 1.69]
        face(gold, ray(1.09, a - 0.19 * side), ray(1.89, a), ray(1.09, a + 0.19 * side))
      }
    }
    tube(coral, 0, 0, 0, 0.72, 0.72, 2.18, Math.PI / 2)
  })
  rim.position.y = hub
  wheel.add(rim)
  const cabins = [coral, '#59a8aa', gold].map(tint => model('Wheel gondola', ({ box }) => {
    box(tint, 0, -0.75, 0, 1.42, 0.64, 1.28)
    box(cream, 0, -0.46, 0, 1.48, 0.11, 1.33)
    box(dark, 0, -1.08, 0, 1.17, 0.12, 1.08)
    for (const x of [-0.6, 0.6]) for (const z of [-0.52, 0.52]) {
      box(cream, x, -0.21, z, 0.08, 0.61, 0.08)
    }
    box(tint, 0, 0.11, 0, 1.51, 0.14, 1.35)
  }))
  const baskets = Array.from({ length: 12 }, (_, i) => {
    const cabin = cabins[i % 3].clone()
    wheel.add(cabin)
    return cabin
  })
  function booth(color) {
    return model('Striped midway booth', ({ box, tube, globe }) => {
      box(timber(color), 0, 1.05, 0, 3.45, 2.1, 2.3)
      box(dark, 0, 1.48, 1.16, 2.81, 0.93, 0.08)
      box(cream, 0, 1, 1.35, 3.34, 0.13, 0.46)
      box(cream, 0, 0.13, 0, 3.53, 0.19, 2.36)
      for (const x of [-1.57, 1.57]) box(cream, x, 1.14, 1.17, 0.11, 1.94, 0.09)
      for (const x of [-0.72, 0, 0.72]) box(gold, x, 0.58, 1.16, 0.31, 0.31, 0.06, 0, 0, Math.PI / 4)
      for (let i = 0; i < 9; i++) {
        const x = (i - 4) * 0.43
        box(fabric(i % 2 ? color : cream), x, 2.28, 0.1, 0.43, 0.16, 3.1, 0.09)
        box(fabric(i % 2 ? color : cream), x, 2.05, 1.62, 0.43, 0.27, 0.12)
      }
      for (let i = 0; i < 4; i++) globe([gold, coral, '#72bdb8', cream][i], i * 0.52 - 0.78, 1.24, 1.32, 0.17, 0.18, 0.14)
      tube(gold, 0, 2.93, 0, 0.07, 0.07, 1.1)
      tube(cream, 0, 3.54, 0, 0.51, 0.51, 0.16, Math.PI / 2, 0, 0, 16)
      tube(color, 0, 3.54, 0, 0.4, 0.4, 0.19, Math.PI / 2, 0, 0, 16)
      tube(gold, 0, 3.54, 0, 0.21, 0.21, 0.21, Math.PI / 2)
    })
  }
  place(booth(coral), [[-22, 27.5, Math.PI, 1.25], [14, 27.5, Math.PI, 1.25], [-56, -12, 1.5, 1.2], [58.5, 10, -1.6, 1.24], [58.5, -18, -1.6, 1.24]], 2, 3.6)
  place(booth(seaGreen), [[-14, 27.5, Math.PI, 1.25], [22, 27.5, Math.PI, 1.25], [-56, 14, 1.55, 1.2], [58.5, -4, -1.6, 1.24]], 2, 3.6)
  // Lifeguard watchtower & seaside ice cream cart framing the expanded beach loop
  const lifeguard = model('Lifeguard watchtower', ({ box, beam, flag }) => {
    for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) {
      beam(cream, [x * 1.15, 0, z * 1.15], [x * 0.88, 3.2, z * 0.88], 0.1)
    }
    box(cream, 0, 3.25, 0, 2.4, 0.22, 2.4)
    box('#e9eef0', 0, 4.35, 0, 2.0, 2.0, 2.0)
    box(glass('#467a8a'), 0, 4.55, 0, 2.06, 0.72, 1.55)
    box(coral, 0, 5.55, 0, 2.55, 0.26, 2.55)
    flag(0, 6.45, 0, 0.9, 0.5, coral)
  })
  place(lifeguard, [[-32, -41, 0.45]], 1.8, 6.2)
  const iceCream = model('Ice cream cart', ({ box, tube, globe }) => {
    box(cream, 0, 0.75, 0, 1.6, 0.95, 1.05)
    box('#76c3bf', 0, 1.28, 0, 1.72, 0.14, 1.16)
    for (const x of [-0.62, 0.62]) tube(dark, x, 0.34, 0.56, 0.3, 0.3, 0.12, Math.PI / 2)
    tube(gold, 0, 2.1, 0, 0.05, 0.06, 1.8)
    for (let i = 0; i < 6; i++) {
      box(i % 2 ? coral : cream, (i - 2.5) * 0.34, 2.95, 0, 0.34, 0.12, 1.55, 0.08)
    }
    globe('#f9b9c8', -0.25, 1.52, 0, 0.22, 0.24, 0.22)
    globe('#ffdf8a', 0.25, 1.52, 0, 0.22, 0.24, 0.22)
  })
  place(iceCream, [[34, -41, -0.3]], 1.3, 3.1)
  const flags = model('Midway bunting', ({ tube, beam, face, globe }) => {
    for (const x of [-4.8, 4.8]) {
      tube(timber('#bd855c'), x, 2.55, 0, 0.095, 0.13, 5.1)
      globe(gold, x, 5.15, 0, 0.19, 0.19, 0.19)
    }
    const y = x => 4.18 + 0.9 * (x / 4.8) ** 2
    for (let i = 0; i < 9; i++) {
      const x = -4.8 + i * 9.6 / 9, end = x + 9.6 / 9
      beam(dark, [x, y(x), 0], [end, y(end), 0], 0.026)
      const a = [x + 0.15, y(x + 0.15), 0], b = [end - 0.12, y(end - 0.12), 0], c = [x + 0.7, y(x) - 0.79, 0.13]
      const tint = [coral, cream, seaGreen, gold][i % 4]
      face(tint, a, b, c)
      face(tint, c, b, a)
    }
  })
  place(flags, [[-4, 25.8], [6, 25.8], [32, 25.8], [-44, -22, 0.1], [44, -32, -0.1]])
  const islands = model('Barrier island', ({ stone, tube, globe }) => {
    stone('#d1b594', 0, -0.67, 0, 9.5, 1.84, 5.1)
    stone('#91ac8b', -0.5, 0.1, 0.1, 7.8, 1.31, 4.4)
    for (const x of [-3.1, -1, 2.6]) {
      tube('#947a60', x, 1.63, 0, 0.11, 0.18, 1.38)
      globe('#7da389', x, 2.66 + x * 0.12, 0, 1.14, 1.52, 1.12)
    }
  })
  place(islands, [[-102, -38, -0.7, 1.5], [-96, 48, 0.7, 1.5], [-8, 102, 0, 1.3], [88, 62, 0.8, 1.6], [82, -68, 0, 1.4], [-14, -94, 2.1, 1.9]])
  const umbrella = model('Beach parasol', ({ tube, face, box }) => {
    tube(timber('#9c7658'), 0, 1.42, 0, 0.047, 0.067, 2.84)
    tube(gold, 0, 2.85, 0, 0.08, 0.12, 0.12, 0, 0, 0, 8)
    for (let i = 0; i < 10; i++) {
      const a = i * tau / 10, b = (i + 1) * tau / 10
      const edge = angle => [1.32 * Math.cos(angle), 2.24, 1.32 * Math.sin(angle)]
      const canvas = fabric(i % 2 ? coral : cream)
      face(canvas, [0, 2.84, 0], edge(b), edge(a))
      face(canvas, [0, 2.84, 0], edge(a), edge(b))
      const mid = (a + b) / 2
      box(canvas, 1.25 * Math.cos(mid), 2.17, 1.25 * Math.sin(mid), 0.05, 0.15, 0.81, 0, -mid)
    }
    tube(timber('#c9925e'), 0, 1.02, 0, 0.86, 0.86, 0.15)
    for (const x of [-0.9, 0.9]) {
      box(timber('#c7966c'), x, 0.48, 0, 0.42, 0.15, 1.25)
      for (const z of [-0.41, 0.41]) box(timber('#946746'), x, 0.21, z, 0.31, 0.42, 0.12)
    }
  })
  place(umbrella, [...edges, [-24, -36], [14, -38], [44, 15]], 1.32, 2.85)
  return time => {
    const angle = time * 0.115
    rim.rotation.z = angle
    baskets.forEach((cab, i) => {
      const a = angle + i * tau / baskets.length
      cab.position.set(radius * Math.cos(a), hub + radius * Math.sin(a), 0)
    })
  }
}

function marsh(root, place, edges) {
  const willow = model('Willow tree', ({ tube, beam, stone }) => {
    tube(timber('#80684b'), 0, 2.1, 0, 0.27, 0.51, 4.2, 0, 0, 0.07)
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4, x = 1.45 * Math.cos(a), z = 1.45 * Math.sin(a)
      beam(timber('#826a4e'), [0, 2.1, 0], [x, 4.2, z], 0.14)
      stone(['#78964e', '#93ac5d', '#a8bb67'][i % 3], x, 4.55 + 0.45 * Math.sin(i), z, 1.75, 1.36, 1.5, a)
      stone('#88a45b', x * 1.55, 3.35, z * 1.53, 0.62, 1.38, 0.65, a)
    }
  })
  const trees = [[-46, 20], [-48, -24], [48, 24], [52, -16], [-32, -50], [34, -50], [44, -38]]
  for (let i = 0; i < 40; i++) {
    const a = i * tau / 40
    trees.push([68 * Math.cos(a), 66 * Math.sin(a), a, 0.95 + (i % 4) * 0.24])
  }
  place(willow, trees, 2.7, 6)
  const reeds = model('Cattail bed', ({ stone, beam, globe }) => {
    stone('#859d66', 0, 0.09, 0, 1.47, 0.22, 1.12)
    for (let i = 0; i < 11; i++) {
      const x = Math.cos(i * 2.4) * (0.25 + i * 0.066), z = Math.sin(i * 2.4) * 0.75
      const y = 1 + 0.38 * Math.sin(i)
      beam('#698547', [x, 0.1, z], [x + 0.12, y, z], 0.033)
      globe('#8e6243', x + 0.12, y, z, 0.075, 0.18, 0.075)
      beam('#94ac55', [x, 0.1, z], [x - 0.32, y * 0.65, z + 0.16], 0.059)
    }
  })
  place(reeds, [...edges, ...Array.from({ length: 40 }, (_, i) => {
    const a = i * tau / 40
    const rx = 56 * Math.cos(a), rz = 50 * Math.sin(a) - 6
    return [rx, rz, a, 0.9 + 0.18 * (i % 3)]
  }).filter(([x, z]) => !inDistrict('pond', x, z))])
  const mill = new THREE.Group()
  mill.position.set(-54, 0, 4)
  mill.rotation.y = 1.28
  mill.scale.setScalar(0.95)
  root.add(mill)
  mill.add(model('Marsh drainage mill', ({ tube, box }) => {
    tube(brick('#c99e78'), 0, 3.5, 0, 1.59, 2.37, 7, 0, 0, 0, 16)
    tube(coral, 0, 7.75, 0, 0.12, 2.06, 1.75)
    for (const y of [2.4, 4.7]) {
      box(cream, 0, y, 1.95 - y * 0.09, 0.67, 0.81, 0.33)
      box(glass('#568187'), 0, y, 2.12 - y * 0.09, 0.47, 0.58, 0.08)
    }
    tube('#8b6950', 0, 1.04, 0, 2.48, 2.51, 0.25)
  }))
  const waterwheel = model('Mill waterwheel', ({ hoop, box, tube }) => {
    for (const x of [-0.36, 0.36]) hoop(timber('#8e6846'), x, 0, 0, 1.55, 0.11, 0, Math.PI / 2)
    tube(timber('#6d5139'), 0, 0, 0, 0.18, 0.18, 1.1, 0, 0, Math.PI / 2)
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * tau
      box(timber('#b5885c'), 0, Math.sin(a) * 1.48, Math.cos(a) * 1.48, 0.78, 0.14, 0.36, -a)
    }
  })
  waterwheel.position.set(-2.55, 1.55, 0)
  mill.add(waterwheel)
  const sails = model('Windmill sails', ({ beam, box, globe }) => {
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a)
      beam(timber('#836548'), [0, 0, 0], [c * 4.8, s * 4.8, 0], 0.087)
      box(cream, c * 3.11 - s * 0.31, s * 3.11 + c * 0.31, 0, 3.35, 0.65, 0.12, 0, 0, a)
      for (let j = 0; j < 5; j++) {
        const r = 1.68 + j * 0.69
        box(timber('#c19b6d'), c * r - s * 0.31, s * r + c * 0.31, 0.07, 0.055, 0.65, 0.08, 0, 0, a)
      }
    }
    globe(gold, 0, 0, 0.16, 0.4, 0.4, 0.24)
  })
  sails.position.set(0, 6.7, 2.28)
  mill.add(sails)
  const walk = model('Marsh boardwalk', ({ box, tube }) => {
    for (let i = -10; i <= 10; i++) box(timber(i % 3 ? '#af8c61' : '#c29c72'), i * 0.49, 0.63, 0, 0.46, 0.19, 1.94)
    for (const x of [-4.9, 0, 4.9]) for (const z of [-0.92, 0.92]) tube(timber('#916e4f'), x, 0.91, z, 0.075, 0.095, 1.82)
    box(timber('#c9a677'), 0, 1.64, 0.92, 10.1, 0.09, 0.09)
  })
  place(walk, [[-51.8, 12, Math.PI / 2], [-51.8, -6, Math.PI / 2], [10, 29], [22, 29]])
  const ducks = model('Marsh mallards', ({ globe }) => {
    for (const [x, z, s] of [[0, 0, 1], [-1, -0.75, 0.72], [-1.6, 0.25, 0.68]]) {
      globe('#ab8966', x, 0.2 * s, z, 0.56 * s, 0.27 * s, 0.29 * s)
      globe('#46806d', x + 0.37 * s, 0.52 * s, z, 0.23 * s, 0.26 * s, 0.22 * s)
      globe(gold, x + 0.6 * s, 0.48 * s, z, 0.16 * s, 0.055 * s, 0.09 * s)
    }
  })
  root.add(ducks)
  return time => {
    sails.rotation.z = time * 0.32
    waterwheel.rotation.x = -time * 0.85
    ducks.position.set(6 + 9.5 * Math.sin(time * 0.11), 0.02, 37 + 2.4 * Math.cos(time * 0.11))
    ducks.rotation.y = Math.atan2(2.4 * Math.sin(time * 0.11), 9.5 * Math.cos(time * 0.11))
  }
}

function city(root, place, edges) {
  const fronts = ['#ce846b', '#e3b66b', '#89a9a0', '#a28f9d']
  function shop(i) {
    return model('Tramway shopfront', ({ box, tube }) => {
      const wall = fronts[i], floors = 2 + i % 2, h = 2.85 + floors * 1.65
      box(brick(wall), 0, h / 2, 0, 5.85, h, 5.1)
      box(cream, 0, h, 0, 6.05, 0.25, 5.35)
      box(wall, 0, h + 0.26, 0, 5.76, 0.31, 5.02)
      box('#ccbba5', 1.2, h + 0.58, -0.5, 1.46, 0.5, 1.1)
      for (let floor = 0; floor < floors; floor++) {
        const y = 3.49 + floor * 1.64
        for (const x of [-1.87, 0, 1.87]) {
          box('#f1d9ae', x, y, 2.56, 1.17, 1.32, 0.12)
          box(glass('#526e79'), x, y, 2.635, 0.93, 1.13, 0.065)
          box('#e4cda9', x, y + 0.15, 2.68, 0.94, 0.076, 0.065)
          box(cream, x, y - 0.66, 2.65, 1.31, 0.12, 0.23)
        }
      }
      box('#f1dfb8', 0, 1.12, 2.59, 5.36, 2.23, 0.13)
      box(glass('#577b82'), -0.67, 1.21, 2.69, 3.42, 1.35, 0.11)
      box(glass('#476772'), 1.72, 0.98, 2.7, 0.96, 1.95, 0.11)
      for (let j = 0; j < 10; j++) {
        const tint = j % 2 ? ['#a65040', '#587b67', '#477e8c', '#9d6d51'][i] : cream
        box(fabric(tint), (j - 4.5) * 0.55, 2.49, 2.89, 0.55, 0.13, 1.06, 0.21)
        box(fabric(tint), (j - 4.5) * 0.55, 2.28, 3.39, 0.55, 0.22, 0.1)
      }
      tube('#8e715a', -2.12, h + 0.6, -1.32, 0.16, 0.16, 0.96)
    })
  }
  for (let i = 0; i < 4; i++) {
    place(shop(i), [
      [-46 + i * 10.5, 31, Math.PI], [10 + i * 11, 31, Math.PI],
      [57.5, -38 + i * 16, -Math.PI / 2], [-54, -38 + i * 16, Math.PI / 2],
      [-38 + i * 10.5, -54, 0], [11 + i * 10.5, -54, 0],
    ], 3.4, 8)
  }
  // City clock tower overlooking the expanded Town Square Fountain Plaza
  const clockTower = new THREE.Group()
  clockTower.position.set(0, 0, -54)
  root.add(clockTower)
  clockTower.add(model('City clock tower', ({ box, tube, globe }) => {
    box(brick('#c49876'), 0, 5.2, 0, 3.6, 10.4, 3.6)
    box(cream, 0, 10.5, 0, 4.0, 0.36, 4.0)
    box('#5b7980', 0, 11.7, 0, 3.4, 2.2, 3.4)
    tube('#4a6970', 0, 13.7, 0, 0.15, 2.35, 2.0, 0, Math.PI / 4, 0, 4)
    globe(gold, 0, 14.9, 0, 0.24, 0.24, 0.24)
    tube(dark, 0, 8.2, 1.8, 1.19, 1.19, 0.12, Math.PI / 2, 0, 0, 24)
    tube(cream, 0, 8.2, 1.86, 1.05, 1.05, 0.08, Math.PI / 2, 0, 0, 24)
    for (let i = 0; i < 12; i++) {
      const a = i * tau / 12
      box(dark, Math.cos(a) * 0.88, 8.2 + Math.sin(a) * 0.88, 1.91, 0.17, 0.072, 0.04, 0, 0, a)
    }
    tube(dark, 0, 8.2, 1.89, 0.09, 0.09, 0.06, Math.PI / 2)
  }))
  const clockHand = model('Clock tower hand', ({ box }) => {
    box(dark, 0, 0.36, 0, 0.09, 0.78, 0.06)
  })
  clockHand.position.set(0, 8.2, 1.92)
  clockTower.add(clockHand)
  const hourHand = model('Clock hour hand', ({ box }) => box(dark, 0, 0.23, 0, 0.12, 0.52, 0.06))
  hourHand.position.set(0, 8.2, 1.93)
  clockTower.add(hourHand)
  // Café umbrellas & benches around the square
  const bench = model('Park bench', ({ box }) => {
    for (const z of [-0.2, 0, 0.2]) box(timber('#a97d56'), 0, 0.44, z, 1.9, 0.1, 0.175)
    for (const y of [0.72, 0.96]) box(timber('#b5865c'), 0, y, -0.24, 1.9, 0.205, 0.1)
    for (const x of [-0.78, 0.78]) {
      box(dark, x, 0.2, 0, 0.12, 0.4, 0.52)
      box(dark, x, 0.68, -0.3, 0.11, 0.69, 0.09)
    }
  })
  place(bench, destinations.road.benches)
  for (let i = 0; i < 3; i++) {
    const tower = model('Downtown skyline', ({ box, tube }) => {
      const h = 11 + i * 3.5, w = 5.7 + i
      box(['#84949f', '#9a979a', '#7e9ca4'][i], 0, h / 2, 0, w, h, w)
      box('#a7acaa', 0, h + 0.9, 0, w - 0.9, 1.8, w - 0.9)
      box('#879398', 0, h + 2.1, 0, w - 2.1, 1, w - 2.1)
      for (let y = 1.5; y < h; y += 1.7) {
        for (const side of [-1, 1]) {
          box(glass('#607d8b'), 0, y, side * w / 2, w - 0.7, 0.65, 0.09)
          box(glass('#6e8793'), side * w / 2, y, 0, 0.09, 0.65, w - 0.7)
        }
      }
      if (i === 2) tube('#75828a', 0, h + 4.1, 0, 0.055, 0.12, 3.8)
    })
    place(tower, Array.from({ length: 12 }, (_, j) => {
      const a = (3 * j + i) * tau / 36
      return [84 * Math.cos(a), 80 * Math.sin(a), a, 0.95 + (j % 4) * 0.14]
    }))
  }
  const planter = model('Street planter', ({ box, stone, tube }) => {
    box(mineral('#aba69a'), 0, 0.25, 0, 1.9, 0.5, 1.65)
    box(mineral('#d3cbbb'), 0, 0.53, 0, 2, 0.12, 1.75)
    box('#815f46', 0, 0.60, 0, 1.72, 0.035, 1.48)
    tube('#8e7056', 0, 1.36, 0, 0.115, 0.15, 1.68)
    stone('#659572', 0, 2.56, 0, 1.11, 1.27, 1.05)
    stone('#84aa78', -0.24, 3.14, 0.04, 0.85, 0.93, 0.77)
  })
  place(planter, [...edges, [-34, 15], [38, 15], [38, -12], [-34, -12]], 1.15, 4)
  const rail = model('Streetcar rails', ({ box }) => {
    for (const z of [-0.73, 0.73]) {
      box(metal('#50575a'), 0, 0.017, z, 178, 0.034, 0.16)
      box(metal('#b1b1a6'), 0, 0.04, z, 178, 0.03, 0.07)
    }
  })
  place(rail, [[0, 22.95]])
  const tram = model('City streetcar', ({ box, tube, beam }) => {
    box('#354f50', 0, 0.47, 0, 6.5, 0.53, 1.8)
    box(coral, 0, 1.42, 0, 6.95, 1.49, 2.05)
    box(cream, 0, 2.18, 0, 6.79, 1.12, 1.99)
    box('#614f4a', 0, 2.8, 0, 7.16, 0.2, 2.21)
    box('#aba496', 0, 2.96, 0, 4.75, 0.18, 1.41)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) box(glass('#4b7078'), (i - 3) * 0.88, 2.21, side, 0.72, 0.8, 0.045)
      box(glass('#54717b'), side * 3.41, 2.22, 0, 0.08, 0.79, 1.52)
      box(gold, 0, 1.58, side * 1.04, 6.85, 0.1, 0.046)
      tube(cream, side * 3.49, 1.17, 0, 0.16, 0.16, 0.09, 0, 0, Math.PI / 2)
    }
    beam(dark, [-0.8, 3.07, 0], [1.01, 4.35, 0], 0.056)
    beam(dark, [1.01, 4.35, 0], [-0.55, 4.93, 0], 0.056)
  })
  root.add(tram)
  const pole = model('Tram wire mast', ({ tube, beam }) => {
    tube(metal('#657675'), 0, 2.68, 0, 0.081, 0.14, 5.36)
    beam(metal('#616d6d'), [0, 5.3, 0], [0, 5, -2.5], 0.065)
  })
  place(pole, [[-72, 25.4], [-54, 25.4], [-36, 25.4], [-18, 25.4], [0, 25.4], [18, 25.4], [36, 25.4], [54, 25.4], [72, 25.4]])
  place(model('Tram contact wire', ({ box }) => box('#736f66', 0, 4.95, 0, 178, 0.038, 0.036)), [[0, 22.95]])
  const crossings = [[sites.road[0].x - 2.8, -12.9], [sites.road[0].x + 2.8, 17.4, Math.PI]]
  place(model('Crossing signals', ({ tube, box }) => {
    tube('#5d706b', 0, 1.34, 0, 0.085, 0.14, 2.68)
    box(dark, 0, 2.87, 0, 0.58, 1.39, 0.42)
    for (const y of [2.51, 2.87, 3.23]) tube('#293f45', 0, y, 0.218, 0.154, 0.154, 0.07, Math.PI / 2)
  }), crossings)
  const lamps = [[gold, 2.87], ['#73d99b', 2.51]].map(([color, y]) =>
    place(model('Crossing light', ({ globe }) => globe(color, 0, y, 0.27, 0.14, 0.14, 0.065)), crossings))
  const tramLamp = model('Streetcar bell flash', ({ globe }) => {
    for (const side of [-1, 1]) globe('#ffe77a', side * 3.56, 1.17, 0, 0.25, 0.25, 0.16)
    globe('#ffdf6b', 0, 3.35, 0, 0.26, 0.26, 0.26)
  })
  tram.add(tramLamp)
  tramLamp.visible = false
  return (time, finishedAt, interactions) => {
    const tramExcited = interactions?.state.landmarks.find(l => l.kind === 'tram')?.excited > 0
    tram.position.set(64 * Math.sin(time * 0.065), tramExcited ? Math.abs(Math.sin(time * 14)) * 0.14 : 0, 22.95)
    tramLamp.visible = tramExcited && Math.sin(time * 18) > -0.3
    clockHand.rotation.z = -time * 0.35
    hourHand.rotation.z = 1.05 + clockHand.rotation.z / 12
    lamps[0].visible = finishedAt === null
    lamps[1].visible = finishedAt !== null
  }
}

function airport(root, place, edges) {
  const tower = model('Airport control tower', ({ box, tube, globe }) => {
    tube('#bbc4be', 0, 4.6, 0, 1.1, 1.56, 9.2, 0, 0, 0, 8)
    tube(seaGreen, 0, 7.51, 0, 1.23, 1.27, 0.39, 0, 0, 0, 8)
    tube(cream, 0, 9.39, 0, 2.35, 1.18, 0.82, 0, 0, 0, 8)
    tube('#518694', 0, 10.51, 0, 2.59, 2.22, 1.51, 0, 0, 0, 8)
    tube('#eef1dc', 0, 11.39, 0, 2.72, 2.8, 0.31, 0, 0, 0, 8)
    tube('#648089', 0, 11.63, 0, 2.18, 2.72, 0.21, 0, 0, 0, 8)
    for (let i = 0; i < 8; i++) {
      const a = i * tau / 8
      box('#d7e2d7', 2.34 * Math.sin(a), 10.53, 2.34 * Math.cos(a), 0.12, 1.6, 0.2, 0, a)
    }
    tube(dark, 0.57, 12.45, -0.4, 0.049, 0.089, 1.7)
    globe(coral, 0.57, 13.31, -0.4, 0.13, 0.13, 0.13)
  })
  place(tower, [[-7.9, 36.1, 0, 0.78]], 2.8, 13.4)
  // Rotating air-traffic radar dish on top of the control tower
  const radarDish = model('Control tower radar', ({ box, tube }) => {
    tube(dark, 0, 0.35, 0, 0.12, 0.16, 0.7)
    box(cream, 0, 0.88, 0, 2.3, 0.56, 0.16)
    box(coral, 0, 0.88, 0.09, 2.1, 0.16, 0.06)
  })
  radarDish.position.set(-7.9, 9.25, 36.1)
  const radarPing = model('Radar ping beacon', ({ globe }) => {
    globe('#7cf29f', 0, 1.48, 0, 0.32, 0.32, 0.32)
  })
  radarDish.add(radarPing)
  radarPing.visible = false
  root.add(radarDish)
  const terminal = model('Glass terminal', ({ box, tube }) => {
    box('#afc6c6', 0, 2.28, 0, 17.4, 4.53, 5.9)
    box(glass('#588895'), 0, 2.74, 0, 17.55, 2.96, 5.98)
    for (let i = -8; i <= 8; i++) {
      for (const side of [-1, 1]) box('#cde0d9', i, 2.74, side * 3, 0.095, 3.01, 0.12)
    }
    for (let i = -3; i <= 3; i++) {
      box(cream, i * 2.64, 4.8 + 0.16 * (i % 2), 0, 2.77, 0.25, 7.5, 0, 0, i % 2 ? 0.1 : -0.1)
    }
    for (const x of [-6.6, 0, 6.6]) {
      box('#94adb0', x, 2.44, -4.01, 1.48, 1.16, 3.2)
      box(glass('#577782'), x, 2.5, -5.68, 1.52, 1.21, 0.46)
      tube('#738688', x, 1.05, -5.4, 0.19, 0.25, 2.1)
    }
  })
  place(terminal, [[20, 43], [-64, -18, 0.87]], 9, 5.2)
  const hangar = model('Aircraft hangar', ({ box }) => {
    box('#849aa1', 0, 2.05, 0, 7.7, 4.1, 6.1)
    box('#576f7c', 0, 1.95, 3.09, 6.17, 3.8, 0.07)
    for (let i = 0; i < 7; i++) box('#728a95', 0, 0.33 + i * 0.52, 3.16, 5.95, 0.43, 0.04)
    for (const sign of [-1, 1]) box(cream, sign * 2.04, 4.57, 0, 4.35, 0.23, 6.62, 0, 0, -sign * 0.19)
    box(gold, 0, 3.83, 3.18, 7.26, 0.24, 0.11)
  })
  place(hangar, [[57, 10, -Math.PI / 2], [57, -6, -Math.PI / 2], [-58, 12, Math.PI / 2], [24, -52], [-26, -52]], 4.8, 5.2)
  // Airport aviation fuel spheres south of the taxiway
  const fuelDepot = model('Aviation fuel tanks', ({ tube, box }) => {
    box(mineral('#868d8c'), 0, 0.15, 0, 6.8, 0.3, 3.4)
    for (const x of [-1.8, 1.8]) {
      tube(cream, x, 1.55, 0, 1.15, 1.15, 2.4, 0, 0, 0, 16)
      tube(coral, x, 2.0, 0, 1.18, 1.18, 0.35, 0, 0, 0, 16)
      tube('#d8e2de', x, 2.8, 0, 0.85, 1.15, 0.3, 0, 0, 0, 16)
    }
  })
  place(fuelDepot, [[-6, -50, 0]], 3.6, 3.1)
  const trolley = model('Baggage cart', ({ box, tube }) => {
    box('#d7ad55', 0, 0.53, 0, 2.05, 0.2, 1.21)
    for (const x of [-0.71, 0.71]) for (const z of [-0.59, 0.59]) tube(dark, x, 0.28, z, 0.24, 0.24, 0.16, Math.PI / 2)
    box('#63989b', -0.44, 0.98, 0, 0.84, 0.72, 0.81)
    box('#c48152', 0.46, 0.86, 0, 0.77, 0.48, 0.86)
    for (const x of [-0.65, -0.22]) box(cream, x, 1.35, 0, 0.07, 0.035, 0.81)
  })
  place(trolley, edges)
  const jet = model('Skylark airliner', ({ globe, box, face, tube }) => {
    globe('#f6f1dc', 0, 1.27, 0, 5.65, 0.94, 0.99)
    globe('#527f92', 4.46, 1.49, 0, 0.65, 0.35, 0.66)
    for (const [x, z] of [[3.65, 0], [-0.75, -0.78], [-0.75, 0.78]]) {
      box('#708187', x, 0.45, z, 0.1, 0.47, 0.1)
      tube(dark, x, 0.24, z, 0.24, 0.24, 0.22, Math.PI / 2)
    }
    for (const side of [-1, 1]) {
      for (let i = -3; i <= 3; i++) globe('#537788', i * 0.71, 1.57, side * (0.94 - i * i * 0.012), 0.18, 0.17, 0.06)
      const wing = (x, y, span, chord, sweep, color) => {
        const a = [x, y, 0], b = [x - chord, y, 0], tip = [x - sweep, y + 0.25, side * span]
        face(color, a, b, tip)
        face(color, tip, b, a)
      }
      wing(1.7, 1.03, 5.83, 3.35, 3.92, '#d6ded9')
      wing(-3.23, 1.37, 2.22, 1.37, 2.07, seaGreen)
      globe(seaGreen, -0.1, 0.88, side * 2.57, 1.06, 0.38, 0.38)
      tube(dark, 0.83, 0.88, side * 2.57, 0.24, 0.24, 0.055, 0, 0, Math.PI / 2)
      box(coral, -2.12, 1.37, side * 5.55, 0.5, 0.45, 0.10, 0, 0, -0.29)
    }
    const a = [-2.74, 1.56, 0], b = [-4.94, 1.45, 0], c = [-5.24, 3.88, 0]
    face(seaGreen, a, b, c)
    face(seaGreen, c, b, a)
    globe(gold, -4.68, 2.69, 0, 0.22, 0.24, 0.035)
  })
  place(jet.clone(), [[22, 36.5, 0.23, 0.82], [-46, 36.5, 0.18, 0.76]])
  const hills = model('Distant farmland', ({ stone, tube }) => {
    stone('#83a57c', 0, -0.55, 0, 12.6, 3.1, 7.4)
    for (const [x, z, y] of [[-5, 1, 2.3], [0, -1.6, 2.55], [2, 0.5, 2.5]]) {
      tube('#769477', x, y + 0.94, z, 0, 0.93, 2.1, 0, 0, 0, 7)
    }
  })
  place(hills, Array.from({ length: 24 }, (_, i) => {
    const a = i * tau / 24
    return [104 * Math.cos(a), 100 * Math.sin(a), -a + 1.57, 1.05 + (i % 4) * 0.26]
  }))
  const lights = model('Runway edge lights', ({ tube, globe }) => {
    for (const z of [-4.25, 4.25]) {
      tube('#536976', 0, 0.21, z, 0.09, 0.13, 0.42)
      globe(gold, 0, 0.46, z, 0.16, 0.1, 0.16)
    }
  })
  place(lights, Array.from({ length: 29 }, (_, i) => [(i - 14) * 5, 30]))
  jet.name = 'Departing cargo plane'
  root.add(jet)
  let radarAngle = 0, lastAirportTime = 0
  return (time, finishedAt, interactions) => {
    const stepDt = Math.max(0, time - lastAirportTime)
    lastAirportTime = time
    const radarExcited = interactions?.state.landmarks.find(l => l.kind === 'radar')?.excited > 0
    radarAngle += stepDt * (radarExcited ? 4.8 : 1.15)
    radarDish.rotation.y = radarAngle
    radarPing.visible = radarExcited && Math.sin(time * 16) > 0
    // Taxi into position, then accelerate from that exact spot when the last pallet arrives.
    const taxiX = -23 + 15 * (1 - Math.exp(-(finishedAt ?? time) / 8))
    const roll = finishedAt === null ? 0 : (time - finishedAt) ** 2 * 1.3
    jet.visible = roll < 138
    if (!jet.visible) return
    const lift = Math.max(0, roll - 7) * 0.22
    jet.position.set(taxiX + roll, 0.025 + lift, 29.8)
    jet.rotation.z = Math.min(0.16, roll * 0.009)
  }
}

function mountains(root, place, edges) {
  function peak(variant) {
    return model('Snowcapped ridge', ({ face }) => {
      const rock = ['#818393', '#8f8d96', '#787f8a', '#a2999b'], snow = ['#e5e9e9', '#f9f4e7', '#d2dce4']
      const foot = [], belt = [], cap = []
      const tip = [1.5 - variant, 13 + variant * 1.45, variant - 1]
      for (let i = 0; i < 10; i++) {
        const a = i * tau / 10, r = 0.87 + 0.15 * Math.cos(i * 3 + variant)
        const x = 14 * Math.cos(a) * r, z = 12 * Math.sin(a) * r
        foot.push([x, -0.5, z])
        belt.push([x * 0.73, 4.3 + 0.7 * Math.cos(i), z * 0.72])
        const t = 0.48 + 0.11 * Math.sin(i * 2.4 + variant)
        cap.push([tip[0] * t + x * (1 - t), tip[1] * t, tip[2] * t + z * (1 - t)])
      }
      for (let i = 0; i < 10; i++) {
        const j = (i + 1) % 10
        face('#838e87', foot[i], belt[i], foot[j])
        face('#94988c', foot[j], belt[i], belt[j])
        face(rock[i % 4], belt[i], cap[i], belt[j])
        face(rock[(i + 1) % 4], belt[j], cap[i], cap[j])
        face(snow[i % 3], tip, cap[j], cap[i])
      }
    })
  }
  for (let k = 0; k < 3; k++) {
    place(peak(k), Array.from({ length: 9 }, (_, j) => {
      const i = j * 3 + k, a = i * tau / 27
      return [(92 + (i % 3) * 7) * Math.cos(a), (88 + (i % 4) * 5) * Math.sin(a), a, 1.1 + 0.18 * (i % 4)]
    }))
  }
  const pine = model('Silver fir', ({ tube }) => {
    tube(timber('#81674e'), 0, 0.92, 0, 0.14, 0.23, 1.84)
    for (let j = 0; j < 3; j++) {
      const r = 1.38 - j * 0.29, h = 2.72 - j * 0.39, y = 2.03 + j * 0.97
      tube(['#3f7468', '#508a77', '#6c9b82'][j], 0, y, 0, 0, r, h, 0, 0.3 * j, 0, 7)
      tube('#d7e3da', 0, y + h * 0.22, 0, 0, r * 0.58, h * 0.57, 0, 0.3 * j, 0, 7)
    }
  })
  const trees = []
  for (let i = 0; i < 128; i++) {
    const a = i * 2.4, r = 48 + (i % 10) * 2.6
    const tx = r * Math.cos(a), tz = r * Math.sin(a) - 6
    // Keep the expanded alpine valley, overlook, and snow clearing unobstructed.
    if (inDistrict('bridge', tx, tz) || inDistrict('bridge', tx + 3, tz) || inDistrict('bridge', tx - 3, tz) || inDistrict('bridge', tx, tz + 3) || inDistrict('bridge', tx, tz - 3)) continue
    trees.push([tx, tz, a, 0.82 + (i % 5) * 0.24])
  }
  place(pine, trees, 1.25, 4.9)
  const cairn = model('Trail cairn', ({ stone, box }) => {
    stone('#989591', 0, 0.25, 0, 1.19, 0.59, 0.91)
    stone('#a7a5a0', -0.09, 0.87, 0, 0.81, 0.48, 0.65, 0.7)
    stone('#b4b1a6', 0.04, 1.35, 0, 0.57, 0.31, 0.49, 1.6)
    box(cream, 0.06, 1.28, 0.43, 0.32, 0.13, 0.055)
    box(coral, 0.06, 1.39, 0.43, 0.32, 0.1, 0.055)
  })
  place(cairn, edges)
  const chalet = model('Alpine lift station', ({ box, tube }) => {
    box(timber('#a57755'), 0, 1.67, 0, 5.8, 3.34, 3.63)
    for (let i = 0; i < 6; i++) box(timber('#b78a64'), 0, i * 0.5 + 0.25, 0, 5.93, 0.15, 3.72)
    for (const sign of [-1, 1]) {
      box(timber('#8b695c'), 0, 3.84, sign * 1.11, 6.62, 0.33, 2.66, sign * 0.41)
      box('#e4e6d9', 0, 4.03, sign * 1.11, 6.67, 0.17, 2.68, sign * 0.41)
      box(cream, sign * 1.65, 1.85, 1.88, 1.25, 1.23, 0.12)
      box(glass('#567d86'), sign * 1.65, 1.85, 1.961, 1.01, 0.99, 0.06)
    }
    box(timber('#695947'), 0, 1.06, 1.92, 1.02, 2.12, 0.12)
    tube('#9a8979', -1.7, 4.39, 0.7, 0.23, 0.27, 1.69, 0, 0, 0, 6)
  })
  place(chalet, destinations.bridge.chalets, 3.4, 5)
  // Scenic alpine overlook deck with brass telescope at the eastern edge
  const overlook = model('Summit overlook deck', ({ box, tube, globe }) => {
    box(timber('#a8805a'), 0, 0.14, 0, 3.2, 0.28, 6.2)
    for (const z of [-2.8, 0, 2.8]) tube(timber('#8b6748'), 1.45, 0.72, z, 0.09, 0.11, 1.2)
    box(timber('#c6996b'), 1.45, 1.28, 0, 0.14, 0.12, 5.8)
    tube(dark, 0.65, 0.88, 0, 0.08, 0.12, 1.45)
    tube(gold, 0.85, 1.65, 0, 0.12, 0.16, 1.15, 0, 0, -1.38)
    globe(cream, 0.35, 1.55, 0, 0.13, 0.13, 0.13)
  })
  place(overlook, [[54.5, 2.0, 0]], 2.1, 2.0)
  // Mountain road tunnel portal west of the snow clearing — clear stone archway facing +X
  const tunnel = model('Mountain tunnel portal', ({ box, stone, globe }) => {
    // Rocky hillside behind the masonry face (never overlapping x >= 0)
    stone('#7d848d', -4.2, 3.1, 0, 3.9, 4.3, 5.4, 0.4)
    stone('#8a9096', -3.6, 2.3, -2.5, 2.4, 3.0, 2.6, 1.2)
    stone('#8a9096', -3.6, 2.3, 2.5, 2.4, 3.0, 2.6, 2.1)
    stone('#e8efec', -3.8, 5.85, 0, 3.6, 1.15, 4.6, 0.9)
    // Concrete masonry portal frame standing cleanly in front of the rock
    box(mineral('#9aa0a3'), 0.15, 2.55, -2.65, 1.25, 5.1, 1.45)
    box(mineral('#9aa0a3'), 0.15, 2.55, 2.65, 1.25, 5.1, 1.45)
    box(mineral('#a7aca9'), 0.2, 4.65, 0, 1.35, 1.15, 6.85)
    box('#eef3ef', 0.2, 5.32, 0, 1.42, 0.22, 6.95)
    // Deep recessed dark tunnel interior
    box('#1d282e', -0.25, 2.05, 0, 1.1, 4.1, 4.0)
    // Warning chevron lintel & warm entrance lamps
    box(gold, 0.88, 4.35, 0, 0.08, 0.34, 4.2)
    for (let i = -3; i <= 3; i += 2) box(dark, 0.93, 4.35, i * 0.54, 0.04, 0.34, 0.36)
    for (const z of [-2.35, 2.35]) {
      box(dark, 0.84, 3.45, z, 0.22, 0.28, 0.22)
      globe('#ffe07a', 0.96, 3.45, z, 0.16, 0.16, 0.16)
    }
  })
  place(tunnel, [[-52, -22, 0]], 3.6, 5.6)
  const liftZ = 27.5, reach = 36
  const cableY = x => 6.4 + 2.1 * (x / reach) ** 2
  const line = model('Cableway', ({ tube, beam, box }) => {
    for (const x of [-reach, reach]) {
      tube(metal('#667e79'), x, 4.15, 0, 0.17, 0.38, 8.3)
      box(metal('#81918a'), x, 8.25, 0, 0.78, 0.36, 2.49)
    }
    for (const z of [-0.95, 0.95]) {
      for (let i = 0; i < 36; i++) {
        const x = -reach + 2 * i
        beam('#4d5e60', [x, cableY(x), z], [x + 2, cableY(x + 2), z], 0.055)
      }
    }
  })
  place(line, [[0, liftZ]])
  const cars = [coral, '#428c8d'].map(tint => {
    const car = model('Cable car', ({ box, beam }) => {
      box(tint, 0, -1.99, 0, 1.8, 0.79, 1.53)
      box(glass('#426b79'), 0, -1.2, 0, 1.74, 0.85, 1.47)
      for (const x of [-0.83, 0, 0.83]) for (const z of [-0.73, 0.73]) box(cream, x, -1.18, z, 0.068, 0.86, 0.08)
      box(tint, 0, -0.75, 0, 1.91, 0.19, 1.62)
      beam(dark, [0, -0.67, 0], [0, 0, 0], 0.083)
    })
    root.add(car)
    return car
  })
  return time => cars.forEach((car, i) => {
    const side = i ? -1 : 1, x = side * reach * Math.sin(time * 0.095 + 0.42)
    car.position.set(x, cableY(x), liftZ + side * 0.95)
  })
}

function maple(root, place, edges) {
  // Scenery stays 3 m off the drill streets, and so out of the building yard inside them.
  const clear = (x, z, m = 3) => ![[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].some(([dx, dz]) =>
    inDistrict('firehouse', x + dx, z + dz) || (x + dx >= yard.minX && x + dx <= yard.maxX && z + dz >= yard.minZ && z + dz <= yard.maxZ))
  const leaves = ['#e0632f', '#c8432f', '#eea53b', '#d97a2b', '#f2c04a', '#b9472f']
  const tree = model('Autumn maple', ({ tube, beam, stone }) => {
    tube(timber('#76573f'), 0, 1.55, 0, 0.21, 0.36, 3.1)
    stone(leaves[4], 0, 5.15, 0, 2.05, 1.7, 1.95)
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4, x = 1.45 * Math.cos(a), z = 1.4 * Math.sin(a)
      beam(timber('#7b5b43'), [0, 2.7, 0], [x * 0.75, 3.9, z * 0.75], 0.11)
      stone(leaves[i], x, 4.25 + 0.35 * Math.sin(i * 1.7), z, 1.7, 1.45, 1.6, a)
    }
  })
  const homes = [
    [-42, 44, Math.PI], [-28, 44, Math.PI], [-14, 44, Math.PI], [26, 44, Math.PI], [40, 44, Math.PI],
    [-22, -22, 0], [-8, -22, 0], [6, -22, 0], [20, -22, 0],
    [38, -6, -Math.PI / 2], [38, 8, -Math.PI / 2], [38, 22, -Math.PI / 2],
    [-38, -4, Math.PI / 2], [-38, 8, Math.PI / 2],
  ]
  const tower = { x: -41, z: -21 }
  const roomy = (x, z) => clear(x, z) && Math.hypot(x - tower.x, z - tower.z) > 6 && homes.every(([hx, hz]) => Math.hypot(x - hx, z - hz) > 5.5)
  const trees = [
    [-36, 21, 0.4, 1.1], [-41, 30, 1.2, 1.25], [-35, 32, 2.1, 0.95], [-44, 23, 2.9, 1.05], [-47, 31, 0.8, 1.2],
    [3, 43, 1.7, 1], [19, 43.5, 0.3, 1.15], [11, 47, 2.5, 1.3], [-34, -14, 1.1, 1.05], [34, 33, 2.2, 1.1],
  ]
  for (let i = 0; i < 40; i++) {
    const a = i * tau / 40, r = 54 + (i % 4) * 4
    trees.push([r * Math.cos(a), r * Math.sin(a) + 8, a, 0.95 + (i % 5) * 0.16])
  }
  for (let i = 0; i < 26; i++) {
    const a = (i + 0.5) * tau / 26
    trees.push([84 * Math.cos(a), 80 * Math.sin(a) + 6, a, 1.5 + (i % 3) * 0.3])
  }
  place(tree, trees.filter(([x, z]) => roomy(x, z)), 1.5, 6.4)
  const walls = ['#ebc684', '#dc7c5e', '#a2bba6']
  function house(i) {
    return model('Village house', ({ box, face, tube }) => {
      const wall = walls[i], roof = ['#8d4b3b', '#5f6e78', '#a65a3c'][i]
      box(timber(wall), 0, 1.75, 0, 6, 3.5, 5)
      for (let y = 0.45; y < 3.4; y += 0.5) box(timber(wall), 0, y, 0, 6.08, 0.07, 5.08)
      for (const side of [-1, 1]) {
        box(roof, 0, 4.43, side * 1.35, 6.7, 0.24, 3.45, side * 0.62)
        face(wall, [side * 3, 3.5, -2.5], [side * 3, 3.5, 2.5], [side * 3, 5.3, 0])
        face(wall, [side * 3, 5.3, 0], [side * 3, 3.5, 2.5], [side * 3, 3.5, -2.5])
        box(cream, side * 1.75, 1.95, 2.53, 1.25, 1.25, 0.1)
        box(glass('#557985'), side * 1.75, 1.95, 2.58, 1.01, 1.01, 0.06)
        box(cream, side * 1.75, 1.95, 2.62, 0.08, 1.01, 0.04)
        box(['#c95848', '#4f7e78', '#d9a441'][i], side * 2.55, 1.95, 2.56, 0.3, 1.3, 0.06)
        box(cream, side * 1.2, 2.9, -2.53, 1.1, 1.0, 0.08)
        box(glass('#557985'), side * 1.2, 2.9, -2.58, 0.88, 0.8, 0.06)
      }
      box(cream, 0, 1.12, 2.53, 1.3, 2.3, 0.1)
      box(['#3f6c73', '#c4513d', '#566b46'][i], 0, 1.08, 2.58, 1.06, 2.12, 0.06)
      tube(gold, 0.36, 1.05, 2.63, 0.05, 0.05, 0.05, Math.PI / 2)
      box(mineral('#c9bda5'), 0, 0.12, 3.05, 1.9, 0.24, 1)
      box(roof, 0, 2.62, 2.95, 1.9, 0.12, 0.9, 0.2)
      box(brick('#a85a46'), 1.9, 5, -1.05, 0.62, 1.7, 0.62)
    })
  }
  for (let i = 0; i < 3; i++) place(house(i), homes.filter((_, j) => j % 3 === i), 3.3, 5.3)
  const fence = model('Picket fence', ({ box, tube }) => {
    for (const y of [0.34, 0.74]) box(timber('#f2e8d4'), 0, y, -0.04, 4, 0.09, 0.05)
    for (let i = 0; i < 10; i++) {
      const x = -1.8 + i * 0.4
      box(timber('#fbf4e4'), x, 0.5, 0.01, 0.15, 1, 0.04)
      tube('#fbf4e4', x, 1.06, 0.01, 0, 0.107, 0.13, 0, Math.PI / 4, 0, 4)
    }
  })
  // The east fence opens on the gate by the first smoking basket.
  const pickets = [
    ...[-10, -6, -2, 6, 10, 14, 18, 22, 26, 30, 34].map(z => [31.6, z, Math.PI / 2]),
    ...[-10, -6, -2, 2, 6, 10, 14].map(z => [-31.6, z, Math.PI / 2]),
    ...[-26, -22, -18, -14, -10, -6, 6, 10, 14, 18, 22, 26].map(x => [x, -15.6]),
    ...[-26, -22, -18, -14, 22, 26].map(x => [x, 37.6]),
  ]
  place(fence, pickets)
  const bale = model('Round hay bale', ({ tube }) => {
    tube(straw('#ddb35c'), 0, 0.72, 0, 0.72, 0.72, 1.25, 0, 0, Math.PI / 2, 18)
    tube(straw('#cc9a4b'), 0, 0.72, 0, 0.62, 0.62, 1.27, 0, 0, Math.PI / 2, 18)
    for (const x of [-0.36, 0.36]) tube(fabric('#8f6841'), x, 0.72, 0, 0.735, 0.735, 0.06, 0, 0, Math.PI / 2, 18)
  })
  place(bale, [...edges, [-46, -11, 0.4], [-49, -14.5, 1.3], [-50, -8.5, 2.6], [46, 30, 0.9], [49, 26.5, 2.2]], 1, 1.45)
  const hydrant = model('Fire hydrant', ({ tube, globe }) => {
    tube(mineral('#bab3a5'), 0, 0.06, 0, 0.32, 0.36, 0.12)
    tube(coral, 0, 0.5, 0, 0.17, 0.2, 0.78)
    tube(coral, 0, 0.92, 0, 0.25, 0.25, 0.1)
    globe(coral, 0, 1, 0, 0.18, 0.16, 0.18)
    tube(gold, 0, 1.17, 0, 0.04, 0.07, 0.1)
    for (const s of [-1, 1]) tube(gold, s * 0.24, 0.62, 0, 0.075, 0.075, 0.16, 0, 0, Math.PI / 2)
    tube(gold, 0, 0.6, 0.24, 0.1, 0.1, 0.14, Math.PI / 2)
  })
  place(hydrant, [[33.4, 5.2, -Math.PI / 2], [33.4, -1.2, -Math.PI / 2], [-33.4, 18.5, Math.PI / 2], [1.5, 39.4, Math.PI], [-2, -17.6], [14, -17.6]])
  // The water tower on Maple Hill carries a rooster vane and a pinwheel.
  const landmark = new THREE.Group()
  landmark.name = 'Maple Hill water tower'
  landmark.position.set(tower.x, 0, tower.z)
  landmark.rotation.y = 0.7
  root.add(landmark)
  landmark.add(model('Village water tower', ({ tube, beam, hoop, box }) => {
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      beam(timber('#8b6447'), [x * 2.3, 0, z * 2.3], [x * 1.6, 7.1, z * 1.6], 0.17)
      tube(mineral('#b3aa98'), x * 2.3, 0.2, z * 2.3, 0.36, 0.42, 0.4)
    }
    for (const y of [2.2, 4.7]) {
      const r = 2.3 - 0.7 * y / 7.1
      for (const [a, b] of [[[-r, y, -r], [r, y, -r]], [[r, y, -r], [r, y, r]], [[r, y, r], [-r, y, r]], [[-r, y, r], [-r, y, -r]]]) {
        beam(timber('#9a7150'), a, b, 0.08)
      }
    }
    tube(timber('#a87a55'), 0, 7.2, 0, 3.1, 3.1, 0.18, 0, 0, 0, 20)
    hoop(timber('#c59468'), 0, 8.05, 0, 3.05, 0.045, Math.PI / 2)
    for (let i = 0; i < 12; i++) {
      const a = i * tau / 12
      tube(timber('#c59468'), 3.05 * Math.cos(a), 7.65, 3.05 * Math.sin(a), 0.035, 0.035, 0.85, 0, 0, 0, 6)
    }
    tube(timber('#c4513d'), 0, 9.25, 0, 2.6, 2.6, 3.9, 0, 0, 0, 20)
    tube(cream, 0, 9.25, 0, 2.63, 2.63, 0.55, 0, 0, 0, 20)
    for (const y of [7.65, 8.55, 10.0, 10.95]) hoop(metal('#545f63'), 0, y, 0, 2.62, 0.055, Math.PI / 2)
    tube('#6a4b3f', 0, 12.0, 0, 0.12, 2.95, 1.6, 0, 0, 0, 20)
    tube(gold, 0, 12.95, 0, 0.05, 0.08, 0.7)
    for (const yaw of [0, Math.PI / 2]) box(dark, 0, 13.1, 0, 1.1, 0.04, 0.04, 0, yaw)
    tube(cream, 0, 8.75, 3.1, 0.03, 0.03, 1.4)
    for (const x of [-0.3, 0.3]) beam(metal('#5e6a6c'), [x, 0.2, 2.45], [x, 7.2, 1.72], 0.04)
    for (let k = 1; k < 14; k++) {
      const t = k / 14
      box(metal('#5e6a6c'), 0, 0.2 + 7 * t, 2.45 - 0.73 * t, 0.6, 0.04, 0.05)
    }
  }))
  const vane = model('Weathervane rooster', ({ box, face, globe }) => {
    box(dark, 0, 0, 0, 0.05, 0.05, 1.6)
    face(dark, [0, 0, 0.8], [0, 0.22, 0.6], [0, -0.22, 0.6])
    face(dark, [0, -0.22, 0.6], [0, 0.22, 0.6], [0, 0, 0.8])
    face(gold, [0, 0, -0.55], [0, 0.32, -0.85], [0, -0.06, -0.85])
    face(gold, [0, -0.06, -0.85], [0, 0.32, -0.85], [0, 0, -0.55])
    globe(gold, 0, 0.38, 0.05, 0.1, 0.22, 0.32)
    globe(gold, 0, 0.66, 0.3, 0.1, 0.13, 0.13)
    globe(coral, 0, 0.8, 0.3, 0.05, 0.07, 0.08)
  })
  vane.position.y = 13.4
  landmark.add(vane)
  const pinwheel = model('Water tower pinwheel', ({ face, globe }) => {
    const tints = [coral, gold, seaGreen, cream]
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a)
      const tip = [c * 0.95, s * 0.95, 0], side = [-s * 0.5 + c * 0.45, c * 0.5 + s * 0.45, 0.18]
      face(tints[i], [0, 0, 0], tip, side)
      face(tints[i], side, tip, [0, 0, 0])
    }
    globe(gold, 0, 0, 0.05, 0.11, 0.11, 0.08)
  })
  pinwheel.position.set(0, 9.4, 3.18)
  landmark.add(pinwheel)
  return time => {
    vane.rotation.y = 0.7 * Math.sin(time * 0.23) + 0.25 * Math.sin(time * 0.91)
    pinwheel.rotation.z = -time * 2.6
  }
}
