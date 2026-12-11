import * as THREE from 'three'
import { fabric, metal, timber } from './prop-material.js'
import { createPaintedProp } from './cargo.js'
import { boostStrips, goalLine, marshHides, outings } from './outings.js'

const ivory = '#fff0cc', ink = '#304f56', brass = '#e9b34f', mint = '#559e90', red = '#ce604d'
const wood = timber('#a67954'), plank = timber('#c79768'), steel = metal('#748789')
const tau = Math.PI * 2

export function createOutingScenery(id) {
  const root = new THREE.Group()
  root.name = outings[id].name
  const materials = []
  function prop(name, x, z, draw, yaw = 0) {
    const mesh = createPaintedProp(name, draw)
    mesh.position.set(x, 0, z)
    mesh.rotation.y = yaw
    root.add(mesh)
    return mesh
  }
  function sign(words, x, y, z, width, tint, yaw = 0) {
    prop(words + ' signboard', x, z, ({ box }) => {
      box(wood, 0, y, 0, width + 0.15, width * 0.34 + 0.12, 0.15)
      for (const post of [-1, 1]) box(wood, post * width * 0.36, y * 0.5, 0, 0.12, y, 0.14)
    }, yaw)
    if (typeof document === 'undefined') return
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 160
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = tint
    ctx.fillRect(0, 0, 512, 160)
    ctx.strokeStyle = ivory
    ctx.lineWidth = 3
    ctx.strokeRect(9, 9, 494, 142)
    ctx.fillStyle = ivory
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '900 64px system-ui, sans-serif'
    ctx.fillText(words, 256, 79, 457)
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    const material = new THREE.MeshBasicMaterial({ map })
    materials.push(map, material)
    const face = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 0.34), material)
    face.position.set(x + 0.082 * Math.sin(yaw), y, z + 0.082 * Math.cos(yaw))
    face.rotation.y = yaw
    root.add(face)
  }
  const builders = { sandpit: pierBell, pond: nestingGround, road: sprint, depot: apron, bridge: skyhook, free: pitch }
  const update = builders[id](prop, sign, outings[id].stops)
  // Large ground meshes remain ordinary tap-to-drive surfaces.
  const touchables = root.children.filter(node =>
    !['Timber jetty and waterfront five-a-side pitch', 'Street rally gate', 'Checkered timing arch', 'Rally boost strip', 'Boost arrows'].includes(node.name))

  update(null, 0, 0)
  return {
    root, update, touchables,
    dispose() {
      root.traverse(node => node.geometry?.dispose())
      materials.forEach(resource => resource.dispose())
    },
  }
}

function pierBell(prop, sign) {
  const x = -26.2, z = 3.5, yaw = Math.PI / 2
  prop('Midway high striker', x, z, ({ box, tube, hoop, globe, beam, flag }) => {
    box(wood, 0, 0.16, 0, 3.15, 0.32, 2.5)
    box(red, 0, 0.58, 0, 1.94, 0.67, 1.38)
    for (const side of [-1, 1]) {
      beam(wood, [side * 1.3, 0.27, -0.83], [side * 0.49, 3.6, 0], 0.12)
      box(ivory, side * 0.61, 3.25, 0, 0.16, 5.2, 0.44)
      for (let k = 0; k < 10; k++) globe(k % 2 ? ivory : brass, side * 0.62, 1 + k * 0.49, 0.24, 0.087, 0.087, 0.078)
      flag(side * 0.6, 5.95, 0, side * 0.86, 0.55, side > 0 ? mint : red)
    }
    box(mint, 0, 3.2, 0, 1.13, 5.55, 0.32)
    box(ink, 0, 3.31, 0.2, 0.18, 4.65, 0.11)
    for (let k = 0; k < 8; k++) box(ivory, -0.31, 1.34 + k * 0.52, 0.18, k % 2 ? 0.2 : 0.38, 0.07, 0.031)
    beam(ink, [-0.59, 6.36, 0.14], [0.59, 6.36, 0.14], 0.065)
    tube(ink, 0, 0.75, 0.84, 0.49, 0.56, 0.4)
    tube(red, 0, 1.03, 0.84, 0.47, 0.5, 0.18)
  }, yaw)
  sign('HIGH STRIKER', x - 0.2, 2.7, z + 2.95, 3.15, '#356a65', yaw)
  const bell = prop('Swinging brass bell', x + 0.14, z, ({ tube, hoop, globe }) => {
    tube(metal(brass), 0, -0.37, 0, 0.33, 0.65, 0.7)
    hoop(metal('#be853a'), 0, -0.71, 0, 0.62, 0.085, Math.PI / 2)
    globe(ink, 0, -0.79, 0, 0.14, 0.14, 0.14)
  }, yaw)
  bell.position.y = 6.34
  const puck = prop('Brass striker puck', x + 0.35, z, ({ tube }) => {
    tube(metal(brass), 0, 0, 0, 0.37, 0.37, 0.27)
    tube(red, 0, 0.16, 0, 0.31, 0.31, 0.07)
  })
  const mallet = prop('Pivoting striped mallet', x + 1.25, z + 0.9, ({ box, tube }) => {
    tube(wood, 0, 0.44, 0, 0.09, 0.1, 1.1)
    box(red, 0, 1.08, 0, 0.57, 0.44, 0.46)
    for (const side of [-1, 1]) box(ivory, side * 0.29, 1.08, 0, 0.083, 0.45, 0.47)
  })
  mallet.position.y = 0.5
  return run => {
    const hit = run?.hold ? Math.max(0, Math.sin(Math.PI * (1 - run.hold / 1.3))) : 0
    const power = run?.lastSwing ?? 0
    puck.position.y = 1.13 + hit * Math.min(4.27, 0.52 + 4.48 * power)
    const ringTime = run?.hold && power >= 0.85 ? Math.max(0, 0.78 - run.hold) : 0
    bell.rotation.x = 0.32 * Math.exp(-3.1 * ringTime) * Math.sin(23 * ringTime)
    mallet.rotation.x = -0.64 - hit * 1.2
  }
}

function nestingGround(prop, sign, stops) {
  marshHides.forEach(stop => {
    const x = stop.x - 1.7, z = stop.z - 1.7
    prop('Reed shelter', x - 1.15, z, ({ beam, globe, stone }) => {
      stone('#8caa68', 0, 0.075, 0, 1.13, 0.16, 0.83)
      for (let n = 0; n < 7; n++) {
        const a = n * 2.4, sx = Math.cos(a) * 0.67, sz = Math.sin(a) * 0.58
        const h = 0.65 + n * 0.091
        beam('#77934b', [sx, 0, sz], [sx + 0.11, h, sz], 0.035)
        globe('#946946', sx + 0.11, h, sz, 0.073, 0.17, 0.073)
      }
    })
  })
  const ducks = stops.slice(0, 3).map((stop, i) => {
    return prop('Lost duckling', stop.x - 1.7, stop.z - 1.7, ({ globe }) => {
      const down = ['#e9b749', '#eaba69', '#e7ac4e'][i]
      globe(down, 0, 0.38, 0, 0.4, 0.35, 0.55)
      globe('#fff1b1', 0, 0.72, 0.32, 0.325, 0.34, 0.32)
      globe('#d67e3e', 0, 0.65, 0.62, 0.18, 0.075, 0.18)
      for (const side of [-1, 1]) {
        globe(ink, side * 0.238, 0.79, 0.505, 0.052, 0.062, 0.05)
        globe('#f7d27b', side * 0.33, 0.43, -0.035, 0.12, 0.17, 0.32)
        globe('#cd894c', side * 0.18, 0.065, 0.06, 0.15, 0.067, 0.21)
      }
    })
  })
  const home = stops.at(-1)
  prop('Floating nest island', home.x, home.z + 3.4, ({ stone, hoop, globe, beam }) => {
    stone('#83ae78', 0, 0.12, 0, 2.3, 0.31, 1.63)
    for (let n = 0; n < 10; n++) {
      const a = n * tau / 10
      hoop(n % 2 ? plank : wood, 0.07 * Math.cos(a), 0.41 + 0.024 * n, 0.08 * Math.sin(a), 0.68 + 0.022 * n, 0.046, Math.PI / 2 + 0.13 * Math.sin(a))
    }
    globe('#b39269', 0, 0.89, 0, 0.49, 0.39, 0.67)
    globe('#4c826a', 0, 1.31, -0.42, 0.34, 0.34, 0.32)
    globe(brass, 0, 1.27, -0.72, 0.22, 0.08, 0.19)
    for (const n of [-1, 1]) beam(wood, [n * 1.65, 0.18, -0.52], [n * 1.47, 1, -0.54], 0.075)
  })
  sign('NESTING DOCK', home.x + 3.2, 2.2, home.z + 3.1, 3.3, '#517b5c', Math.PI)
  return (run, time, dt) => ducks.forEach((duck, i) => {
    let pose = run?.followers.find(f => f.home === i)
    if (run?.done) {
      const a = time * 0.55 + i * tau / 3
      pose = { x: home.x + 1.9 * Math.sin(a), z: home.z + 3.4 + 1.14 * Math.cos(a), yaw: a + Math.PI / 2 }
    }
    const hide = run?.site.stops[i] ?? stops[i]
    const x = pose?.x ?? hide.x - 1.7, z = pose?.z ?? hide.z - 1.7
    const moving = Math.hypot(x - duck.position.x, z - duck.position.z) > dt * 0.24
    duck.position.x = run?.done ? THREE.MathUtils.damp(duck.position.x, x, 2, dt) : x
    duck.position.z = run?.done ? THREE.MathUtils.damp(duck.position.z, z, 2, dt) : z
    duck.position.y = Math.abs(Math.sin(time * (moving ? 9 : 2.1) + i)) * (moving ? 0.12 : 0.025)
    duck.rotation.set(0, pose?.yaw ?? 0.8 + 0.3 * Math.sin(time + i), Math.sin(time * 8 + i) * (moving ? 0.14 : 0.035))
  })
}

function sprint(prop, sign, stops) {
  const gates = stops.slice(0, -1).map((p, i) => {
    const yaw = [Math.PI / 2, 0, 0, -Math.PI / 2, Math.PI][i]
    const span = 3.6
    prop(i ? 'Street rally gate' : 'Checkered timing arch', p.x, p.z, ({ box, tube, flag }) => {
      for (const side of [-1, 1]) {
        const x = side * span
        tube(ink, x, 0.12, 0, 0.44, 0.52, 0.24)
        tube(ivory, x, 1.68, 0, 0.085, 0.16, 3.23)
        for (const y of [0.7, 1.33, 1.96]) tube(i ? mint : red, x, y, 0, 0.14, 0.15, 0.29)
        flag(x, 3.19, 0, -side * 0.81, 0.68, i ? mint : brass)
      }
      for (let n = -7; n < 7; n++) for (let j = 0; j < 2; j++) {
        box((n + j) % 2 ? ivory : ink, (n + 0.5) * 0.48, 0.031, (j - 0.5) * 0.41, 0.48, 0.024, 0.41)
      }
      if (!i) {
        box(ink, 0, 5.04, 0, 7.5, 0.64, 0.36)
        for (const side of [-1, 1]) box(mint, side * span, 4.14, 0, 0.18, 2.1, 0.2)
        for (let n = -5; n <= 5; n++) box(n % 2 ? ivory : ink, n * 0.59, 5.08, -0.19, 0.58, 0.33, 0.045)
      }
    }, yaw)
    return prop('Rally signal lamps', p.x, p.z, ({ globe }) => {
      for (const side of [-1, 1]) globe('#a8ef95', side * span, 3.48, 0, 0.29, 0.26, 0.29)
    }, yaw)
  })
  const strips = boostStrips.map(p => {
    prop('Rally boost strip', p.x, p.z, ({ box }) => {
      box('#396761', 0, 0.031, 0, 3.38, 0.036, 3.55)
      for (const side of [-1, 1]) box(ivory, side * 1.64, 0.055, 0, 0.073, 0.018, 3.55)
    }, p.yaw)
    return prop('Boost arrows', p.x, p.z, ({ box }) => {
      for (const z of [-1.03, 0, 1.03]) for (const side of [-1,1]) {
        box('#ffd565', side * 0.57, 0.068, z, 1.44, 0.015, 0.29, 0, side * 0.47)
      }
    }, p.yaw)
  })
  sign('TIME TRIAL', 6.8, 2.45, -20.9, 3.4, '#376775')
  return (run, t) => {
    gates.forEach((lights, i) => {
      lights.visible = run?.done || i < (run?.step ?? 0) || (i === ((run?.step ?? 0) % gates.length) && Math.sin(t * 5) > -0.76)
    })
    strips.forEach((arrows, i) => { arrows.visible = !run?.strips.has(boostStrips[i]) })
  }
}

function apron(prop, sign, stops) {
  const carts = stops.slice(0, 2).map((p, i) => {
    const tint = i ? red : '#488798'
    const cart = prop('Towable luggage trailer', p.x - 1.7, p.z - 1.7, ({ box, tube, beam }) => {
      box(ink, 0, 0.48, 0, 1.72, 0.22, 2.19)
      box(brass, 0, 0.65, 0, 1.86, 0.16, 2.28)
      for (const x of [-0.84, 0.84]) for (const z of [-0.76, 0.76]) {
        tube(ink, x, 0.29, z, 0.29, 0.29, 0.19, 0, 0, Math.PI / 2)
        tube(steel, x * 1.1, 0.29, z, 0.13, 0.13, 0.08, 0, 0, Math.PI / 2)
      }
      for (const z of [-1.04, 1.04]) {
        for (const x of [-0.79, 0.79]) box(steel, x, 0.99, z, 0.08, 0.67, 0.08)
        box(tint, 0, 1.29, z, 1.67, 0.09, 0.08)
      }
      beam(steel, [0, 0.51, 1.07], [0, 0.42, 1.78], 0.084)
    })
    const bags = [[-0.4, -0.27, tint], [0.4, -0.27, '#ce984a'], [0, 0.53, '#73977f']].map(([x, z, color], n) => {
      const bag = prop('Tagged suitcase', 0, 0, ({ box, hoop }) => {
        const height = 0.55 + n * 0.07
        box(fabric(color), 0, height / 2, 0, 0.69, height, 0.64)
        box(ivory, -0.12, height / 2, 0, 0.067, height + 0.015, 0.66)
        hoop(ink, 0, height, 0, 0.11, 0.025)
      })
      return { bag, x, z }
    })
    return { cart, bags }
  })
  const p = stops.at(-1), x = p.x + 5.6, z = p.z
  prop('Baggage conveyor and sorting shed', x, z, ({ box, tube, beam }) => {
    box('#587d83', 1.39, 1.31, 0, 2.36, 2.62, 3.45)
    box(ink, 0.18, 1.45, 0, 0.09, 1.39, 2.04)
    box(ivory, 1.33, 2.74, 0, 2.73, 0.22, 3.68)
    box(ink, -1.7, 0.95, 0, 3.78, 0.18, 1.23, 0, 0, 0.26)
    for (const side of [-1, 1]) {
      beam(brass, [-3.6, 0.53, side * 0.68], [0.1, 1.52, side * 0.68], 0.093)
      tube(steel, -1, 0.58, side * 0.52, 0.08, 0.11, 1.14)
    }
    for (let i = 0; i < 13; i++) box(steel, -3.49 + 0.28 * i, 0.59 + i * 0.075, 0, 0.055, 0.045, 1.17)
  })
  sign('BAG DROP', x + 1.36, 3.36, z - 1.8, 2.75, '#3f7380', Math.PI)
  let unloadedAt
  return (run, t) => {
    if (!run?.done) unloadedAt = undefined
    else unloadedAt ??= t
    carts.forEach(({ cart, bags }, i) => {
      const tail = run?.followers[i]
      cart.position.set(tail?.x ?? stops[i].x - 1.7, 0, tail?.z ?? stops[i].z - 1.7)
      cart.rotation.y = tail?.yaw ?? 0
      const c = Math.cos(cart.rotation.y), s = Math.sin(cart.rotation.y)
      bags.forEach(({ bag, x: sx, z: sz }, n) => {
        const age = unloadedAt === undefined ? 0 : Math.max(0, t - unloadedAt - 0.55 * (3 * i + n))
        const lift = Math.min(1, age / 0.8), belt = Math.min(1, Math.max(0, (age - 0.8) / 1.45))
        const fromX = cart.position.x + c * sx + s * sz, fromZ = cart.position.z - s * sx + c * sz
        bag.position.set(
          THREE.MathUtils.lerp(fromX, x - 3.5, lift) + 3.72 * belt,
          0.73 + 1.43 * Math.sin(Math.PI * lift) - 0.13 * lift + 0.98 * belt,
          THREE.MathUtils.lerp(fromZ, z, lift),
        )
        bag.rotation.y = cart.rotation.y * (1 - lift)
        bag.visible = belt < 1
      })
    })
  }
}

function skyhook(prop, sign) {
  const z = 20.7
  prop('Timber freight cableway', 0, z, ({ box, beam, tube, flag }) => {
    for (const side of [-1, 1]) {
      const x = 8.5 * side
      for (const dz of [-1, 1]) {
        box(wood, x, 2.68, dz * 0.86, 0.39, 5.36, 0.37)
        box(steel, x, 0.29, dz * 0.86, 0.69, 0.56, 0.63)
      }
      beam(plank, [x, 1.14, -0.86], [x, 3.9, 0.86], 0.14)
      box(wood, x, 5.25, 0, 0.77, 0.48, 2.32)
      flag(x, 6.05, 0, side, 0.57, red)
      tube(steel, x, 5.44, 0, 0.36, 0.36, 0.33, Math.PI / 2)
    }
    beam(ink, [-8.5, 5.52, 0], [8.5, 5.52, 0], 0.064)
    box(wood, 0, 0.09, 0, 16.9, 0.18, 3.14)
    for (let i = -16; i <= 16; i++) box(i % 3 ? plank : timber('#b68a62'), i * 0.5, 0.21, 0, 0.47, 0.08, 3.1)
  })
  sign('SKY FREIGHT', -8.55, 3.65, z - 1.05, 3.2, '#776380', Math.PI)
  const trolley = prop('Traveling skyhook', 0, z, ({ box, tube, beam, hoop }) => {
    for (const x of [-0.42, 0.42]) tube(ink, x, 5.67, 0, 0.24, 0.24, 0.18, Math.PI / 2)
    box(brass, 0, 5.35, 0, 1.44, 0.43, 0.59)
  })
  const cable = prop('Swinging freight hook', 0, z, ({ beam, hoop }) => {
    beam(ink, [0, 0, 0], [0, -1.78, 0], 0.048)
    hoop(steel, 0, -1.93, 0, 0.17, 0.055)
  })
  cable.position.y = 5.16
  function parcel(name, tint) {
    return prop(name, 0, z, ({ box, beam }) => {
      box(tint, 0, 0.54, 0, 1.35, 1.08, 1.19)
      for (const x of [-0.44, 0.44]) box(ivory, x, 0.54, 0, 0.12, 1.1, 1.22)
      for (const x of [-0.59, 0.59]) beam(ink, [x, 1.09, 0], [0, 1.77, 0], 0.038)
    })
  }
  const crate = parcel('Freight in sling', timber('#bb875e'))
  const landed = Array.from({ length: 3 }, (_, i) => parcel('Delivered freight', [red, mint, brass][i]))
  const pad = prop('Striped landing pad', 0, z, ({ box }) => {
    box(brass, 0, 0.28, 0, 2.86, 0.08, 3.06)
    for (const yaw of [-0.78, 0.78]) box(ivory, 0, 0.335, 0, 1.57, 0.016, 0.18, 0, yaw)
    for (const x of [-1.25, 1.25]) for (const dz of [-1, 0, 1]) box(ivory, x, 0.336, dz, 0.25, 0.015, 0.56)
  })
  let lastRun
  return run => {
    if (lastRun !== run) {
      landed.forEach(p => { p.visible = false })
      lastRun = run
    }
    trolley.position.x = (0.5 - (run?.trolley ?? 0.5)) * 13.5
    const drop = run?.hold ? Math.min(1, (1.3 - run.hold) / 0.54) : 0
    let position = run?.swing ?? 0.5
    if (run?.hold || run?.done) position = THREE.MathUtils.lerp(run.dropFrom, run.lastSwing, run.done ? 1 : drop)
    const cargoX = (0.5 - position) * 13.5
    cable.position.x = trolley.position.x
    cable.rotation.z = Math.atan2(-13.5 * (run?.sway ?? 0), 1.93)
    const arcLift = 1.93 * (1 - Math.cos(cable.rotation.z))
    crate.position.set(cargoX, 1.45 + arcLift * (1-drop) - 1.13 * drop * drop, z)
    crate.visible = !run?.done && drop < 1
    if (run?.round && (drop === 1 || run.done)) {
      const delivered = landed[run.round - 1]
      delivered.visible = true
      delivered.position.set(cargoX, 0.31, z + 0.72 * (run.round - 2))
    }
    const round = Math.max(0, Math.min(2, (run?.round ?? 0) - Number(Boolean(run?.hold || run?.done))))
    pad.position.x = (0.5 - (run?.landingMarks[round] ?? 0.72)) * 13.5
  }
}

function pitch(prop, sign) {
  const deck = timber('#ad8d68')
  prop('Timber jetty and waterfront five-a-side pitch', 0, 0, ({ box, tube, beam, hoop, flag }) => {
    box(wood, 0, -0.23, -22.4, 19.4, 0.32, 22.8)
    for (let n = 0; n < 49; n++) box(n % 4 ? deck : timber('#bc9a73'), 0, -0.052, -11.2 - n * 0.465, 19.4, 0.12, 0.452)
    for (const side of [-1, 1]) {
      for (let n = 0; n < 7; n++) {
        const z = -12.2 - n * 3.35
        tube(wood, side * 9.55, -0.58, z, 0.18, 0.24, 2.8)
        tube(ivory, side * 9.55, 0.86, z, 0.2, 0.2, 0.13)
        if (n) beam('#d9c198', [side * 9.55, 0.55, z], [side * 9.55, 0.55, z + 3.35], 0.036)
      }
      box(ivory, side * 8.4, 0.018, -25, 0.12, 0.015, 15.9)
      flag(side * 8.4, 1.93, -32.9, -side * 0.74, 0.56, side > 0 ? red : mint)
      tube(wood, side * 8.4, 0.96, -32.9, 0.048, 0.076, 1.93)
    }
    for (const z of [-32.9, -17.1, -24.4]) box(ivory, 0, 0.019, z, 16.8, 0.014, 0.09)
    hoop(ivory, 0, 0.022, -24.4, 1.6, 0.048, Math.PI / 2)
    for (const side of [-1, 1]) {
      tube(mint, side * 3.5, 1.52, goalLine, 0.13, 0.13, 3.04)
      for (let n = 0; n < 3; n++) tube(ivory, side * 3.5, 0.5 + n, goalLine, 0.137, 0.137, 0.36)
      beam(steel, [side * 3.5, 3.04, goalLine], [side * 3.5, 0.06, goalLine - 1.55], 0.072)
    }
    beam(mint, [-3.5, 3.04, goalLine], [3.5, 3.04, goalLine], 0.14)
    for (let i = -7; i <= 7; i++) beam(ivory, [i / 2, 2.98, goalLine], [i / 2, 0.05, goalLine - 1.55], 0.021)
    for (let i = 0; i < 7; i++) beam(ivory, [-3.5, i * 0.48 + 0.05, goalLine - 1.55 + i * 0.25], [3.5, i * 0.48 + 0.05, goalLine - 1.55 + i * 0.25], 0.023)
  })
  sign('DOCKSIDE FC', -6.5, 2.55, -32.3, 3.6, '#37786f')
  const lamps = [-1, 0, 1].map((x, i) => prop('Goal lamp', x * 0.62, goalLine, ({ globe }) =>
    globe([mint, brass, red][i], 0, 3.34, 0, 0.23, 0.23, 0.23)))
  return run => lamps.forEach((lamp, i) => { lamp.visible = i < (run?.round ?? 0) })
}
