import * as THREE from 'three'
import { unlit } from './night-light.js'
import { enamel, fabric, metal, plate, rubber, timber, webbing } from './prop-material.js'
import { createPaintedProp } from './cargo.js'
import { hydrant, suitcase } from './street-props.js'
import { bagInterval, bellPad, dropContact, followerStart, strikeContact, boostStrips, goalLine, marshHides, outings } from './outings.js'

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
    const material = unlit(new THREE.MeshBasicMaterial({ map }))
    materials.push(map, material)
    const face = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 0.34), material)
    face.position.set(x + 0.082 * Math.sin(yaw), y, z + 0.082 * Math.cos(yaw))
    face.rotation.y = yaw
    root.add(face)
  }
  const builders = { sandpit: pierBell, pond: nestingGround, road: sprint, depot: apron, bridge: skyhook, firehouse: fireDrill, free: pitch }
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

// A bevelled enamel star, repeated on the race route, the net and the winch pad.
function prize(prop, x, z, size) {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5
    const r = i % 2 ? 0.5 : 0.94
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r)
  }
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelSize: 0.09, bevelThickness: 0.07, bevelSegments: 3 })
  const star = prop('Golden star', x, z, ({ shape, globe }) => {
    shape(geo, '#e58a15', 0, 0, -0.16, 1, 1, 1.9)
    for (const side of [-1, 1]) {
      shape(geo, '#ffdc39', 0, 0, side > 0 ? 0.05 : -0.21, 0.88, 0.88, 1)
      globe(ivory, -0.16, 0.27, side * 0.276, 0.115, 0.058, 0.038, 0, 0, 0.52)
    }
  })
  geo.dispose()
  star.scale.setScalar(size)
  return star
}

function pierBell(prop, sign) {
  const x = -26.2, z = 3.5, yaw = Math.PI / 2
  prop('Midway high striker', x, z, ({ box, tube, hoop, globe, beam, flag }) => {
    box(wood, 0, 0.16, 0.47, 3.15, 0.32, 3.45)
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
  // Pair the target on the cabinet with a row of chasing carnival lights.
  const pad = prop('Spring-loaded button', bellPad.x, z, ({ tube, hoop }) => {
    tube(ink, 0, 0.6, 0, 0.51, 0.67, 0.75)
    tube(brass, 0, 0.91, 0, 0.63, 0.63, 0.14)
    tube('#fc4c35', 0, 1.02, 0, 0.54, 0.57, 0.2)
    hoop(ivory, 0, 1.12, 0, 0.33, 0.038, Math.PI / 2)
  })
  const lights = Array.from({ length: 10 }, (_, k) => prop('Marquee lights', x + 0.25, z, ({ globe }) => {
    for (const side of [-1, 1]) globe(k < 5 ? '#6dffb5' : '#ffeb56', 0, 1 + k * 0.49, side * 0.62, 0.145, 0.145, 0.145)
  }))
  const mallet = prop('Pivoting striped mallet', bellPad.x, z + 1.45, ({ box, tube, globe }) => {
    globe(ink, 0, 0, 0, 0.21, 0.21, 0.21)
    tube(wood, 0, 0.69, 0, 0.105, 0.12, 1.47)
    box(red, 0, 1.45, 0, 0.73, 0.59, 0.86)
    for (const side of [-1, 1]) box(ivory, 0, 1.45, side * 0.39, 0.74, 0.61, 0.11)
    box(brass, 0, 1.45, 0, 0.75, 0.61, 0.115)
  })
  mallet.position.y = 1.56
  prop('Mallet fulcrum', bellPad.x, z + 1.45, ({ tube }) => {
    tube(steel, 0, 0.78, 0, 0.11, 0.18, 1.56)
  })
  return (run, time) => {
    const age = run?.hold ? run.actionTime - strikeContact : -1
    const lift = THREE.MathUtils.clamp(age / 0.49, 0, 2)
    const power = run?.lastSwing ?? 0
    const rise = power * lift * (2 - lift)
    puck.position.y = 1.13 + 4.27 * rise
    const ringTime = Math.max(0, age - 0.49)
    bell.rotation.x = power >= 0.85 ? 0.59 * Math.exp(-3.1 * ringTime) * Math.sin(23 * ringTime) : 0
    pad.scale.y = 1 - 0.12 * Math.max(0, 1 - Math.abs(age) * 9)
    const sweep = THREE.MathUtils.smoothstep(age, -0.32, 0) - THREE.MathUtils.smoothstep(age, 0, 0.52)
    mallet.rotation.x = 0.18 - sweep * 1.75
    mallet.visible = !run?.useBucket
    const level = run?.hold ? rise : run?.ready ? run.swing : 0.5 + 0.5 * Math.sin(time * 2.8)
    lights.forEach((lamp, i) => { lamp.visible = i < level * 10 || run?.done })
  }
}

function cheerHop(run, i) {
  const age = run.cheers[i]
  return Math.sin(Math.PI * THREE.MathUtils.clamp(age / 0.59, 0, 1))
}

function nestingGround(prop, sign, stops) {
  marshHides.forEach(stop => {
    const { x, z } = followerStart('pond', stop)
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
    const down = ['#ffc324', '#ffad31', '#ffe158'][i]
    const trim = ['#f75b47', '#328ec6', '#5faa70'][i]
    const duck = prop('Lost duckling', 0, 0, ({ globe, tube, hoop }) => {
      globe(down, 0, 0.51, 0, 0.48, 0.44, 0.61)
      globe(down, 0, 0.6, -0.5, 0.24, 0.18, 0.32, 0.55)
      globe('#fff5b6', 0, 0.48, 0.27, 0.39, 0.365, 0.39)
      globe(down, 0, 1.06, 0.29, 0.477, 0.47, 0.49)
      globe('#ff9128', 0, 0.96, 0.77, 0.239, 0.098, 0.215)
      globe('#e86224', 0, 0.903, 0.78, 0.19, 0.071, 0.185)
      for (const side of [-1, 1]) {
        globe('#30283a', side * 0.266, 1.14, 0.69, 0.078, 0.103, 0.077)
        globe(ivory, side * 0.267 + 0.016, 1.177, 0.75, 0.031, 0.032, 0.03)
        globe('#ff9667', side * 0.37, 1, 0.59, 0.087, 0.044, 0.057, 0, side * 0.68)
      }
      if (i === 0) {
        for (const s of [-1, 1]) globe(trim, s * 0.139, 1.52, 0.37, 0.147, 0.12, 0.074, 0, 0, s * 0.55)
        globe('#ffeb84', 0, 1.52, 0.41, 0.078, 0.078, 0.078)
      } else if (i === 1) {
        tube(trim, 0, 1.493, 0.27, 0.29, 0.24, 0.12)
        tube(ivory, 0, 1.577, 0.27, 0.35, 0.28, 0.1)
        globe(trim, 0, 1.657, 0.27, 0.085, 0.067, 0.085)
      } else {
        for (const side of [-1, 1]) globe(trim, side * 0.12, 1.596, 0.29, 0.082, 0.21, 0.05, 0, 0, -side * 0.9)
      }
      hoop(trim, 0, 0.762, 0.215, 0.36, 0.058, Math.PI / 2)
    })
    duck.userData.playmate = i
    const limbs = [-1, 1].map(s => {
      const wing = prop('Fluffy wing', 0, 0, ({ globe }) => {
        globe('#fff09b', s * 0.09, -0.086, -0.11, 0.16, 0.2, 0.36, -0.19)
      })
      const foot = prop('Webbed foot', 0, 0, ({ globe }) => globe('#ff922f', 0, 0, 0.04, 0.186, 0.075, 0.26))
      duck.add(wing, foot)
      wing.position.set(s * 0.396, 0.667, 0)
      return { s, wing, foot }
    })
    const heart = prop('Happy heart', 0, 0, ({ globe }) => {
      for (const s of [-1, 1]) globe('#ff5267', s * 0.107, 0, 0, 0.155, 0.256, 0.15, 0, 0, -s * 0.66)
    })
    return { duck, limbs, heart }
  })
  const home = { x: 5, z: 18.7 }
  prop('Floating nest island', home.x, home.z + 3.4, ({ stone, hoop, globe, beam }) => {
    stone('#83ae78', 0, 0.12, 0, 2.3, 0.31, 1.63)
    for (let n = 0; n < 10; n++) {
      const a = n * tau / 10
      hoop(n % 2 ? plank : wood, 0.07 * Math.cos(a), 0.41 + 0.024 * n, 0.08 * Math.sin(a), 0.68 + 0.022 * n, 0.046, Math.PI / 2 + 0.13 * Math.sin(a))
    }
    globe('#ae7549', 0, 0.94, 0, 0.78, 0.56, 0.88)
    globe(ivory, 0, 1.35, -0.51, 0.51, 0.16, 0.47)
    globe('#4c826a', 0, 1.79, -0.53, 0.55, 0.54, 0.55)
    globe(brass, 0, 1.73, -1.08, 0.32, 0.105, 0.26)
    for (const s of [-1, 1]) {
      globe('#30283a', s * 0.32, 1.89, -0.961, 0.093, 0.108, 0.073)
      globe(ivory, s * 0.32, 1.93, -1.015, 0.042, 0.042, 0.032)
      globe('#d3965b', s * 0.66, 1.05, 0.06, 0.23, 0.32, 0.65)
    }
    for (const n of [-1, 1]) beam(wood, [n * 1.65, 0.18, -0.52], [n * 1.47, 1, -0.54], 0.075)
  })
  sign('NESTING DOCK', home.x + 3.2, 2.2, home.z + 3.1, 3.3, '#517b5c', Math.PI)
  return (run, time, dt) => ducks.forEach(({ duck, limbs, heart }, i) => {
    const tail = run?.followers.find(f => f.home === i)
    const hide = run?.site.stops[i] ?? stops[i]
    const waiting = !tail && run?.target === hide
    const pose = tail || followerStart('pond', hide)
    let { x, z, yaw } = pose
    if (run?.done) {
      const a = i * 0.98 - 0.98
      x = home.x + 2.08 * Math.sin(a)
      z = home.z + 3.4 - 1.55 * Math.cos(a)
      yaw = Math.PI + a * 0.42
    }
    const moving = Math.hypot(x - duck.position.x, z - duck.position.z) > Math.max(0.03, dt * 0.24)
    const answer = run?.toot && (tail || waiting) ? Math.sin(Math.PI * run.toot / 0.67) * 0.56 : 0
    const hop = run?.done ? cheerHop(run, i) : Math.max(answer, tail ? Math.sin(Math.PI * Math.min(1, tail.age / 0.65)) : 0)
    const beat = time * (moving ? 11 : 4.6) + i * 3
    const flap = waiting || hop > 0 || run?.done
    duck.position.x = run?.done ? THREE.MathUtils.damp(duck.position.x, x, 2.8, dt) : x
    duck.position.z = run?.done ? THREE.MathUtils.damp(duck.position.z, z, 2.8, dt) : z
    duck.position.y = hop * 0.79 + Math.abs(Math.sin(beat)) * (moving ? 0.115 : flap ? 0.08 : 0.021)
    duck.rotation.set(0, yaw + (moving ? 0 : 0.26 * Math.sin(time * 2 + i)), Math.sin(beat) * (moving ? 0.145 : 0.064))
    for (const { s, wing, foot } of limbs) {
      wing.rotation.z = s * (flap ? 0.92 + 0.84 * Math.sin(time * 16) : 0.23)
      foot.position.set(s * 0.2, 0.082, 0.13 + (moving ? s * Math.sin(beat) * 0.205 : 0))
    }
    heart.visible = Boolean(tail && (tail.age < 1.25 || run.done))
    const lift = run?.done && i === 1 ? 1.25 : 0
    heart.position.set(duck.position.x, 2.18 + lift + 0.23 * Math.sin(beat) + hop * 0.5, duck.position.z)
    heart.rotation.y = Math.sin(time * 3) * 0.4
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
  const star = prize(prop, 0, 0, 1.09)
  sign('TIME TRIAL', 6.8, 2.45, -20.9, 3.4, '#376775')
  return (run, t) => {
    const gate = run?.target ?? stops[0]
    star.visible = !!run && !run.done
    star.position.set(gate.x, 2.6 + Math.sin(t * 3.8) * 0.22, gate.z)
    star.rotation.y = [Math.PI / 2, 0, 0, -Math.PI / 2, Math.PI, Math.PI / 2][run?.step ?? 0] + Math.sin(t * 3) * 0.55
    gates.forEach((lights, i) => {
      lights.visible = run?.done || i < (run?.step ?? 0) || (i === ((run?.step ?? 0) % gates.length) && Math.sin(t * 5) > -0.76)
    })
    strips.forEach((arrows, i) => { arrows.visible = !run?.strips.has(boostStrips[i]) })
  }
}

function apron(prop, sign, stops) {
  const carts = stops.slice(0, 2).map((p, i) => {
    const tint = i ? '#ef5740' : '#328ddc'
    const cart = prop('Towable luggage trailer', p.x - 1.7, p.z - 1.7, ({ box, block, tube, beam, stripe, stamp }) => {
      box(metal(ink), 0, 0.48, 0, 1.72, 0.22, 2.19)
      block(enamel(brass), 0, 0.65, 0, 1.86, 0.16, 2.28, 0.045)
      stripe(plate('#839597'), 0, 0.732, 0, 1.689, 1.938, -Math.PI / 2)
      for (const x of [-0.84, 0.84]) for (const z of [-0.76, 0.76]) {
        tube(rubber('#25353c'), x, 0.29, z, 0.29, 0.29, 0.19, 0, 0, Math.PI / 2)
        tube(steel, x * 1.1, 0.29, z, 0.17, 0.17, 0.08, 0, 0, Math.PI / 2, 8)
      }
      for (const side of [-1, 1]) {
        const z = side * 1.04, yaw = side < 0 ? Math.PI : 0
        for (const x of [-0.79, 0.79]) box(steel, x, 0.99, z, 0.08, 0.67, 0.08)
        block(enamel(tint), 0, 1.29, z, 1.67, 0.09, 0.097, 0.024)
        box(enamel(tint), 0, 0.92, z, 1.68, 0.38, 0.102)
        stamp('harbor', brass, 0, 0.921, side * 1.095, 0.34, 0.34, 0, yaw)
        for (const s of [-1, 1]) for (const dx of [0.377, 0.618]) {
          stripe(ivory, s * dx, 0.929, side * 1.095, 0.115, 0.259, 0, yaw, 0, s * side * 1.07)
        }
      }
      beam(steel, [0, 0.51, 1.07], [0, 0.42, 1.78], 0.084)
    })
    const bags = [[-0.4, -0.27, tint], [0.4, -0.27, '#ffb427'], [0, 0.53, '#44b88f']].map(([x, z, color], n) => {
      const bag = prop('Tagged suitcase', 0, 0, tools => {
        suitcase(tools, color, n === 1 ? ink : ivory, 0.55 + n * 0.07, n === 2 ? 'harbor' : 'shipping')
      })
      bag.scale.set(0.83, 1, 0.75)
      return { bag, x, z }
    })
    const wheels = prop('Trailer wheel hubs', 0, 0, ({ box }) => {
      for (const side of [-1, 1]) for (const a of [0, Math.PI / 2])
        box(ivory, side * 0.972, 0, 0, 0.028, 0.315, 0.048, a)
    })
    const rear = wheels.clone()
    cart.add(wheels, rear)
    wheels.position.set(0, 0.29, 0.76)
    rear.position.set(0, 0.29, -0.76)
    return { cart, bags, wheels, rear }
  })
  const p = stops.at(-1), x = p.x + 5.6, z = p.z - 3.4
  prop('Baggage conveyor and sorting shed', x, z, ({ box, tube, beam }) => {
    box('#587d83', 1.39, 1.31, 0, 2.36, 2.62, 3.45)
    box(ink, 0.18, 1.45, 0, 0.09, 1.39, 2.04)
    box(ivory, 1.33, 2.74, 0, 2.73, 0.22, 3.68)
    box(ink, -1.7, 0.95, 0, 3.78, 0.18, 1.23, 0, 0, 0.26)
    for (const side of [-1, 1]) {
      beam(brass, [-3.6, 0.53, side * 0.68], [0.1, 1.52, side * 0.68], 0.093)
      tube(steel, -1, 0.58, side * 0.52, 0.08, 0.11, 1.14)
    }
  })
  sign('BAG DROP', x + 1.36, 3.36, z - 1.8, 2.75, '#3f7380', Math.PI)
  // The travelling hoist lifts each case by its handle, slides over to
  // the belt beside the train and releases it onto the moving slats.
  prop('Baggage transfer gantry', 0, z, ({ box, beam }) => {
    for (const x of [-0.5, 12.35]) {
      box(steel, x, 2.48, -0.85, 0.21, 4.96, 0.22)
      box(brass, x, 0.5, -0.85, 0.44, 1, 0.46)
      beam(steel, [x, 3.4, -0.85], [x, 4.88, 3.7], 0.085)
      box(steel, x, 4.92, 1.53, 0.16, 0.23, 5.2)
    }
    for (const side of [-0.56, 3.95]) box(brass, 5.91, 4.94, side, 13.2, 0.18, 0.18)
  })
  const cross = prop('Baggage cross slide', 0, z, ({ box }) => {
    box(ink, 0, 4.79, 1.65, 0.32, 0.22, 4.95)
    for (const dz of [-0.55, 3.95]) box('#e75039', 0, 4.96, dz, 0.56, 0.38, 0.35)
  })
  const liftHead = prop('Baggage gripper', 0, z, ({ box, hoop }) => {
    box(brass, 0, 0.16, 0, 0.51, 0.23, 0.43)
    hoop(steel, 0, 0.017, 0, 0.091, 0.035, 0, Math.PI / 2)
  })
  const line = prop('Gripper cable', 0, z, ({ tube }) => tube(ink, 0, 0.5, 0, 0.032, 0.032, 1))
  const belt = prop('Conveyor paddles', x, z, ({ box }) => {
    for (let i = 0; i < 13; i++) box(steel, -3.49 + 0.28 * i, 0.59 + i * 0.075, 0, 0.055, 0.045, 1.17)
  })
  return run => {
    const elapsed = run?.unloadTime ?? 0
    const advance = (elapsed * 2.6) % 0.28
    belt.position.set(x + advance, advance * 0.268, z)
    let cx = x - 3.5, cz = z, cy = 3.8
    const index = Math.floor(elapsed / bagInterval)
    carts.forEach(({ cart, bags, wheels, rear }, i) => {
      const tail = run?.followers[i] ?? followerStart('depot', stops[i])
      const c = Math.cos(tail.yaw), s = Math.sin(tail.yaw)
      wheels.rotation.x += (s * (tail.x - cart.position.x) + c * (tail.z - cart.position.z)) / 0.29
      rear.rotation.x = wheels.rotation.x
      cart.position.set(tail.x, 0, tail.z)
      cart.rotation.y = tail.yaw
      bags.forEach(({ bag, x: sx, z: sz }, n) => {
        const age = Math.max(0, elapsed / bagInterval - (3 * i + n))
        const lift = THREE.MathUtils.smoothstep(age, 0.24, 0.4) - THREE.MathUtils.smoothstep(age, 0.71, 0.89)
        const slide = THREE.MathUtils.smoothstep(age, 0.4, 0.71)
        const travel = Math.min(1, Math.max(0, (age - 0.89) * bagInterval / 1.43))
        const startX = tail.x + c * sx + s * sz, startZ = tail.z - s * sx + c * sz
        bag.position.set(
          THREE.MathUtils.lerp(startX, x - 3.5, slide) + 3.72 * travel,
          0.73 + 1.86 * lift - 0.13 * slide + 0.98 * travel,
          THREE.MathUtils.lerp(startZ, z, slide),
        )
        bag.rotation.y = tail.yaw * (1 - slide)
        bag.visible = travel < 1
        if (run?.done && index === 3 * i + n) {
          const seek = THREE.MathUtils.smoothstep(age, 0, 0.15)
          const grip = THREE.MathUtils.smoothstep(age, 0.1, 0.24) - THREE.MathUtils.smoothstep(age, 0.89, 1)
          cx = THREE.MathUtils.lerp(x - 3.5, bag.position.x - 3.72 * travel, seek)
          cz = THREE.MathUtils.lerp(z, bag.position.z, seek)
          cy = THREE.MathUtils.lerp(3.8, bag.position.y + 0.66 + n * 0.07, grip)
        }
      })
    })
    cross.position.x = cx
    liftHead.position.set(cx, cy, cz)
    line.position.set(cx, cy + 0.2, cz)
    line.scale.y = 4.58 - cy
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
  const trolley = prop('Traveling skyhook', 0, z, ({ block, tube, stamp, stripe }) => {
    for (const x of [-0.42, 0.42]) {
      tube(metal(ink), x, 5.67, 0, 0.24, 0.24, 0.18, Math.PI / 2)
      tube(steel, x, 5.67, 0, 0.12, 0.12, 0.22, Math.PI / 2, 0, 0, 8)
    }
    block(enamel(brass), 0, 5.35, 0, 1.44, 0.43, 0.59, 0.062)
    for (const s of [-1, 1]) {
      const yaw = s > 0 ? 0 : Math.PI
      stamp('lift', ivory, 0, 5.35, s * 0.299, 0.313, 0.313, 0, yaw)
      for (const x of [-0.529, -0.337, 0.337, 0.529]) stripe(ink, x, 5.35, s * 0.299, 0.089, 0.225, 0, yaw, 0, 1.16)
    }
  })
  const hook = prop('Freight hook', 0, z, ({ hoop }) => {
    hoop(steel, 0, 0, 0, 0.17, 0.055)
  })
  const cable = prop('Swinging freight cable', 0, z, ({ beam }) => {
    beam(ink, [0, 0, 0], [0, -1.78, 0], 0.048)
  })
  cable.position.y = 5.16
  const colors = ['#ea5143', '#3bb59d', '#4b98e2']
  function parcel(tint, i) {
    const paper = fabric(tint), ribbon = webbing(ivory)
    const base = prop('Ribboned cargo', 0, z, ({ box, stripe }) => {
      // Leave the box open inside so the animal can pop out past the rim.
      box(paper, 0, 0.054, 0, 1.336, 0.108, 1.176)
      for (const s of [-1, 1]) {
        box(paper, s * 0.635, 0.505, 0, 0.08, 0.95, 1.039)
        box(paper, 0, 0.505, s * 0.555, 1.35, 0.95, 0.08)
        box(ribbon, s * 0.675, 0.501, 0, 0.023, 0.941, 0.19)
        box(ribbon, 0, 0.501, s * 0.595, 0.21, 0.941, 0.023)
        for (const x of [-0.398, 0.398]) {
          for (const [dx, y] of [[-0.108, 0.302], [0.105, 0.659]]) {
            stripe('#ffd467', x + dx, y, s * 0.599, 0.091, 0.091, 0, s < 0 ? Math.PI : 0, Math.PI / 4)
          }
        }
      }
    })
    const lid = prop('Hinged gift lid', 0, 0, ({ block, box, hoop, globe }) => {
      block(paper, 0, 0, -0.62, 1.44, 0.16, 1.26, 0.031)
      box(ribbon, 0, 0, -0.62, 1.449, 0.174, 0.19)
      box(ribbon, 0, 0, -0.62, 0.21, 0.183, 1.268)
      for (const side of [-1, 1]) {
        hoop(metal(brass), side * 0.144, 0.184, -0.62, 0.131, 0.04, 0, side * 0.27)
        box(ribbon, side * 0.166, 0.105, -0.768, 0.356, 0.016, 0.091, 0, side * 0.67)
      }
      globe(metal(brass), 0, 0.156, -0.62, 0.107, 0.087, 0.09)
    })
    lid.position.set(0, 1.01, 0.62)
    const toy = prop(['Bunny', 'Bear cub', 'Kitten'][i], 0, 0, ({ globe, tube, beam }) => {
      const fur = ['#fff8eb', '#bb763a', '#ffb144'][i]
      globe(fur, 0, -0.37, 0, 0.41, 0.49, 0.36)
      globe(fur, 0, 0.12, 0, 0.55, 0.51, 0.48)
      globe('#fff1cd', 0, 0, -0.39, 0.234, 0.17, 0.135)
      globe('#483044', 0, 0.061, -0.526, 0.077, 0.064, 0.053)
      for (const s of [-1, 1]) {
        globe('#342636', s * 0.236, 0.2, -0.42, 0.075, 0.10, 0.053)
        globe(ivory, s * 0.23 + 0.019, 0.234, -0.465, 0.028, 0.03, 0.023)
        globe('#ff9380', s * 0.338, 0.076, -0.366, 0.083, 0.048, 0.035, 0, -s * 0.6)
        globe(fur, s * 0.395, -0.363, -0.33, 0.163, 0.157, 0.188)
        if (i === 0) {
          globe(fur, s * 0.224, 0.735, 0, 0.154, 0.429, 0.14, 0, 0, -s * 0.21)
          globe('#ffc3bd', s * 0.24, 0.765, -0.084, 0.09, 0.303, 0.081, 0, 0, -s * 0.21)
        } else if (i === 1) {
          globe(fur, s * 0.39, 0.538, 0, 0.216, 0.216, 0.15)
          globe('#ffc182', s * 0.39, 0.538, -0.088, 0.138, 0.138, 0.095)
        } else {
          tube(fur, s * 0.382, 0.55, 0, 0.04, 0.254, 0.5, 0, 0, -s * 0.38, 6)
          for (const y of [-0.08, 0.042]) beam(ink, [s * 0.21, y, -0.448], [s * 0.54, y * 1.7, -0.414], 0.014)
        }
      }
    })
    base.add(lid, toy)
    base.userData.playmate = i
    return { base, lid, toy }
  }
  const sling = prop('Lifting straps', 0, z, ({ beam, hoop }) => {
    for (const x of [-0.59, 0.59]) beam(ink, [x, 1.09, 0], [0, 1.77, 0], 0.038)
    hoop(brass, 0, 1.8, 0, 0.114, 0.043, 0, Math.PI / 2)
  })
  const boxes = colors.map(parcel)
  const pad = prop('Striped landing pad', 0, z, ({ box }) => {
    box(brass, 0, 0.28, 0, 2.86, 0.08, 3.06)
    for (const yaw of [-0.78, 0.78]) box(ivory, 0, 0.335, 0, 1.57, 0.016, 0.18, 0, yaw)
    for (const x of [-1.25, 1.25]) for (const dz of [-1, 0, 1]) box(ivory, x, 0.336, dz, 0.25, 0.015, 0.56)
  })
  const star = prize(prop, 0, z - 1.38, 0.72)
  const positionX = value => (0.5 - value) * 13.5
  return (run, t) => {
    const age = run?.hold ? run.actionTime : 0
    const round = (run?.round ?? 0) - Number(!!run?.hold)
    const released = age >= dropContact || run?.done
    trolley.position.x = positionX(run?.trolley ?? 0.5)
    const cargoX = positionX(run?.swing ?? 0.5)
    const descent = THREE.MathUtils.smoothstep(age, 0.9, dropContact)
    const retract = THREE.MathUtils.smoothstep(age, dropContact, 2.05)
    const dx = cargoX - trolley.position.x
    const length = 1.52 + 1.54 * (descent - retract)
    const dy = Math.sqrt(Math.max(0, length ** 2 - dx ** 2))
    cable.position.x = trolley.position.x
    cable.rotation.z = Math.atan2(dx, dy)
    cable.scale.y = (length - 0.15) / 1.78
    hook.position.set(cargoX, cable.position.y - dy, z)
    const cargoY = cable.position.y - dy - 1.78
    sling.position.set(cargoX, cargoY, z)
    sling.visible = !released
    boxes.forEach(({ base: box, lid, toy }, i) => {
      const open = run?.done ? THREE.MathUtils.smoothstep(run.finale - 0.19 * i, 0, 0.34) : 0
      lid.rotation.x = open * 2.7
      toy.visible = open > 0.2
      toy.scale.setScalar(open)
      toy.position.y = open * 1.53 + (run?.done ? 0.54 * cheerHop(run, i) : 0)
      toy.rotation.z = Math.sin(t * 3.5 + i) * 0.14
      const delivered = run?.deliveries[i]
      box.visible = delivered !== undefined || i === round
      if (delivered !== undefined) box.position.set(positionX(delivered), 0.32, z)
      else box.position.set(cargoX, cargoY, z)
    })
    pad.visible = star.visible = !run?.done
    pad.position.x = positionX(run?.landingMarks[round] ?? 0.74)
    star.position.x = pad.position.x
    star.position.y = 1.04 + Math.sin(t * 3.84) * 0.12
    star.rotation.y = Math.PI + Math.sin(t * 2.4) * 0.45
    star.visible = star.visible && !run?.hold
  }
}

function fireDrill(prop, sign, stops) {
  const iron = metal('#4d5457')
  const fires = stops.map(({ basket: b }, i) => {
    prop('Fire basket', b.x, b.z, ({ tube, hoop, beam, box }) => {
      for (let k = 0; k < 3; k++) {
        const a = k * tau / 3
        beam(iron, [0.62 * Math.cos(a), 0, 0.62 * Math.sin(a)], [0.42 * Math.cos(a), 0.62, 0.42 * Math.sin(a)], 0.05)
      }
      tube(iron, 0, 0.78, 0, 0.62, 0.38, 0.36, 0, 0, 0, 14)
      hoop(iron, 0, 0.96, 0, 0.62, 0.05, Math.PI / 2)
      for (let k = 0; k < 8; k++) {
        const a = k * tau / 8
        box(iron, 0.62 * Math.cos(a), 1.12, 0.62 * Math.sin(a), 0.05, 0.32, 0.05)
      }
      hoop(iron, 0, 1.28, 0, 0.62, 0.035, Math.PI / 2)
      for (const yaw of [0.3, 1.9]) box(timber('#3b2f2a'), 0, 1.0, 0, 0.95, 0.16, 0.18, 0, yaw)
    }, i * 0.7)
    const flames = prop('Basket flames', b.x, b.z, ({ tube }) => {
      tube('#ff7a2c', 0, 0.55, 0, 0, 0.42, 1.1, 0, 0, 0, 7)
      for (const [x, z, h] of [[0.2, 0.1, 0.8], [-0.18, 0.14, 0.7], [0.02, -0.2, 0.75]]) tube('#ff4f2a', x, 0.4, z, 0, 0.2, h, 0, 0, 0, 6)
      tube('#ffd34a', 0, 0.4, 0, 0, 0.24, 0.72, 0, 0, 0, 6)
    })
    flames.position.y = 0.98
    const smoke = [0, 1, 2].map(k => prop('Smoke puff', b.x, b.z, ({ globe }) => {
      globe(k % 2 ? '#bdb7b0' : '#cfcac3', 0, 0, 0, 0.4, 0.32, 0.4)
      globe('#c6c1ba', 0.3, 0.1, 0.08, 0.3, 0.26, 0.3)
      globe('#d9d5cf', -0.26, 0.14, -0.1, 0.27, 0.24, 0.27)
    }))
    const embers = prop('Doused embers', b.x, b.z, ({ globe }) => {
      for (let k = 0; k < 5; k++) globe(k % 2 ? '#e2532f' : '#ff8a3c', 0.3 * Math.cos(k * 1.3), 1.1, 0.3 * Math.sin(k * 1.3), 0.08, 0.05, 0.08)
    })
    const steam = [0, 1].map(() => prop('Steam wisp', b.x, b.z, ({ globe }) => globe('#f3f6f4', 0, 0, 0, 0.26, 0.22, 0.26)))
    return { b, flames, smoke, embers, steam }
  })
  const first = stops[0].basket
  sign('HYDRANT', first.x + 1.7, 1.95, first.z - 3.3, 2.3, '#c4513d', -Math.PI / 2)
  prop('Sign hydrant', first.x + 1.7, first.z - 4.7, hydrant, -Math.PI / 2).scale.set(0.72, 0.86, 0.72)
  return (run, t) => fires.forEach(({ b, flames, smoke, embers, steam }, i) => {
    const out = Boolean(run && (run.step > i || run.done))
    flames.visible = !out
    embers.visible = out
    flames.scale.set(1 + 0.08 * Math.sin(t * 13 + i), 0.85 + 0.25 * Math.abs(Math.sin(t * 9.5 + i * 2)), 1)
    flames.rotation.y = t * 1.7 + i
    smoke.forEach((puff, k) => {
      const age = (t * 0.45 + k / 3 + i * 0.21) % 1
      puff.visible = !out
      puff.position.set(b.x + 0.5 * age * Math.sin(t * 0.7 + k), 2 + 3.4 * age, b.z + 0.3 * age)
      puff.scale.setScalar(0.6 + 1.3 * age * (1 - 0.45 * age))
    })
    steam.forEach((wisp, k) => {
      const age = (t * 0.35 + k / 2 + i * 0.3) % 1
      wisp.visible = out
      wisp.position.set(b.x + 0.2 * Math.sin(t + k * 2), 1.3 + 1.6 * age, b.z)
      wisp.scale.setScalar((0.6 + age) * (1 - age))
    })
  })
}

function pitch(prop, sign) {
  const deck = timber('#ad8d68')
  prop('Timber jetty and waterfront five-a-side pitch', 0, 0, ({ box, tube, beam, hoop, flag }) => {
    box(wood, 0, -0.23, -22.4, 19.4, 0.32, 22.8)
    for (let n = 0; n < 49; n++) box(n % 4 ? deck : timber('#bc9a73'), 0, -0.052, -11.2 - n * 0.465, 19.4, 0.12, 0.452)
    for (let i = 0; i < 10; i++) {
      box(i % 2 ? '#339888' : '#46aa94', 0, 0.012, -17.8 - 1.59 * i, 16.9, 0.008, 1.59)
    }
    for (const side of [-1, 1]) {
      for (const x of [3.5, 5.5]) box(ivory, side * x, 0.024, -28.35, 0.11, 0.012, 3)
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
    box(ivory, 0, 0.024, -26.85, 11.1, 0.012, 0.12)
    box(ivory, 0, 0.024, goalLine, 7, 0.012, 0.12)
    beam(mint, [-3.5, 3.04, goalLine], [3.5, 3.04, goalLine], 0.14)
  })
  const net = prop('Stretch net', 0, goalLine, ({ shape }) => {
    // One continuous cord per row or column. A ring of vertices at every
    // knot still lets the net flex on impact, without 376 hidden end caps.
    const rope = fabric(ivory)
    const row = new THREE.CylinderGeometry(0.023, 0.023, 7, 5, 14, true)
    const column = new THREE.CylinderGeometry(0.023, 0.023, Math.hypot(2.94, 1.5), 5, 6, true)
    for (let i = -7; i <= 7; i++) shape(column, rope, i / 2, 1.52, -0.8, 1, 1, 1, Math.atan2(1.5, 2.94))
    for (let j = 0; j <= 6; j++) shape(row, rope, 0, 0.05 + j * 0.49, -1.55 + j * 0.25, 1, 1, 1, 0, 0, Math.PI / 2)
    row.dispose()
    column.dispose()
  })
  const vertices = net.geometry.attributes.position
  const rest = vertices.array.slice()
  sign('DOCKSIDE FC', -6.5, 2.55, -32.3, 3.6, '#37786f')
  const lamps = [-1, 0, 1].map((x, i) => prop('Goal lamp', x * 0.76, goalLine, ({ globe }) =>
    globe(['#49efb4', '#ffcf44', '#fc6045'][i], 0, 3.43, 0, 0.31, 0.31, 0.31)))
  const star = prize(prop, 0, goalLine + 0.27, 0.78)
  let impact = 0, lastScore = 0, hitX = 0
  return (run, time, dt, ball) => {
    const score = run?.round ?? 0
    if (score > lastScore) {
      impact = 1
      hitX = ball?.x ?? 0
    }
    lastScore = score
    if (impact > 0) {
      impact = Math.max(0, impact - dt * 1.15)
      const flex = impact ** 2 * Math.sin(18 * (1 - impact))
      for (let i = 0; i < rest.length; i += 3) {
        const x = rest[i], y = rest[i + 1]
        const stretch = Math.exp(-0.49 * (x - hitX) ** 2) * Math.sin(Math.PI * y / 3)
        vertices.array[i + 2] = rest[i + 2] - 1.05 * stretch * flex
      }
      vertices.needsUpdate = true
    }
    lamps.forEach((lamp, i) => { lamp.visible = i < score })
    star.visible = run?.arrived && !run.done && !run.hold
    star.position.x = run?.aim ?? 0
    star.position.y = 1.35 + Math.sin(time * 3.3) * 0.14
    star.rotation.y = 0.53 + Math.sin(time * 2.5) * 0.33
  }
}
