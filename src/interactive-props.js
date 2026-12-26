import * as THREE from 'three'
import { unlit } from './night-light.js'
import { metal, mineral, rubber, timber } from './prop-material.js'
import { createPaintedProp } from './cargo.js'
import { barrelModel, coneModel, rollingToy } from './rolling-props.js'
import { alpineArch, boostArch, cowbell, gateArm, gateHouse, scaleDeck, washFrame, washRoller, weighbridge } from './site-equipment.js'
import { airportStation, fountain, gazebo, hangingLantern, snowman } from './landmarks.js'
import { butterfly, frog as marshFrog, gullFlock, lilyPad, pigeon } from './wildlife.js'
import { canopy, deck as carouselDeck, pony } from './carousel.js'
import { pier, tug } from './harbor.js'
import { mergeParts } from './batch-geometry.js'

const TAU = Math.PI * 2
const cream = '#fff1d0'
const ink = '#2e4a52'
const coral = '#df6654'
const gold = '#eeb74c'
const teal = '#449994'
const wood = timber('#9f734e')
const plank = timber('#c69566')
const steel = metal('#6e8185')
const xyloColors = ['#e6684f', '#f29a49', '#f4c84d', '#68b578', '#4fa4a8', '#5683b5', '#916aa6']

export function flipSignArrow(words) {
  if (words.startsWith('← ')) return words.slice(2) + ' →'
  if (words.endsWith(' →')) return '← ' + words.slice(0, -2)
  return words
}

export function createInteractiveProps(levelId, interactions) {
  const root = new THREE.Group()
  root.name = 'Interactive props'
  const disposables = []
  const clickables = []

  function track(mesh, landmarkId = null) {
    if (landmarkId) {
      mesh.userData.interactiveId = landmarkId
      clickables.push(mesh)
    }
    return mesh
  }

  // Repeated bells, frogs and gates share geometry within the level.
  // Each copy still has its own pose and can be tapped independently.
  const templates = new Map()
  function addProp(name, x, z, draw, yaw = 0, parent = root, landmarkId = null) {
    if (!templates.has(draw)) templates.set(draw, createPaintedProp(name, draw))
    const mesh = templates.get(draw).clone()
    mesh.position.set(x, 0, z)
    mesh.rotation.y = yaw
    parent.add(mesh)
    return track(mesh, landmarkId)
  }

  function instances(name, draw, count, parent = root, landmarkId = null) {
    const { geometry, material } = createPaintedProp(name, draw)
    const mesh = new THREE.InstancedMesh(geometry, material, count)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    disposables.push(mesh)
    return track(mesh, landmarkId)
  }

  // Free Play gets East Harbor Service Pier and West Fun Deck timber structures over the bay.
  let tugboat = null
  if (levelId === 'free') {
    addProp('East Harbor Service Pier', 0, 0, pier(true))
    addProp('West Quarry Fun Deck', 0, 0, pier(false))
    tugboat = addProp('Harbor tugboat', 57.4, -4.5, tug, 0.18)
    tugboat.position.y = -2.18
  }

  // Painted directional trail signposts guiding players toward the expanded attractions
  function signFaceMaterial(label, tint) {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 160
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = tint
    ctx.fillRect(0, 0, 512, 160)
    const varnish = ctx.createLinearGradient(0, 0, 0, 160)
    varnish.addColorStop(0, '#fff3cd3b')
    varnish.addColorStop(0.52, '#fff3cd00')
    varnish.addColorStop(1, '#1b273d4d')
    ctx.fillStyle = varnish
    ctx.fillRect(0, 0, 512, 160)
    ctx.strokeStyle = cream
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.roundRect(7, 7, 498, 146, 13)
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '900 55px "Nunito Variable", system-ui, sans-serif'
    const left = label.startsWith('←'), direction = left ? -1 : 1
    const text = label.replace(/[←→]/, '').trim()
    const center = 256 - direction * 34
    ctx.fillStyle = '#1f343f80'
    ctx.fillText(text, center, 87, 377)
    ctx.fillStyle = cream
    ctx.fillText(text, center, 83, 377)
    ctx.translate(256 + direction * 203, 80)
    ctx.scale(direction, 1)
    ctx.fillStyle = '#ffda76'
    ctx.fill(new Path2D('M-29 -10H0V-29L30 0L0 29V10H-29Z'))
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    const mat = unlit(new THREE.MeshBasicMaterial({ map }))
    disposables.push(map, mat)
    return mat
  }

  function trailSign(words, x, z, yaw, tint) {
    addProp(words + ' signpost', x, z, ({ box, block, tube }) => {
      box(wood, 0, 0.864, 0, 0.175, 1.728, 0.175)
      block(mineral('#938f80'), 0, 0.105, 0, 0.47, 0.21, 0.455, 0.045)
      for (const y of [0.254, 1.55]) box(steel, 0, y, 0, 0.221, 0.129, 0.221)
      block(timber('#8f5e3b'), 0, 2.08, 0, 2.8, 0.92, 0.165, 0.074)
      box(plank, 0, 2.526, 0, 2.786, 0.071, 0.218)
      for (const sx of [-1, 1]) for (const y of [1.777, 2.388]) {
        tube(metal('#beb39a'), sx * 1.221, y, 0, 0.026, 0.026, 0.202, Math.PI / 2, 0, 0, 6)
      }
    }, yaw)
    if (typeof document === 'undefined') return
    const geo = new THREE.PlaneGeometry(2.58, 0.78)
    disposables.push(geo)
    const frontMat = signFaceMaterial(words, tint)
    const flipped = flipSignArrow(words)
    const backMat = flipped === words ? frontMat : signFaceMaterial(flipped, tint)
    for (const faceDir of [-1, 1]) {
      const plane = new THREE.Mesh(geo, faceDir > 0 ? frontMat : backMat)
      plane.position.set(x + faceDir * 0.088 * Math.sin(yaw), 2.08, z + faceDir * 0.088 * Math.cos(yaw))
      plane.rotation.y = faceDir > 0 ? yaw : yaw + Math.PI
      root.add(plane)
    }
  }
  const signpostsByWorld = {
    free: [
      ['WASH & SCALE →', 14.4, -6.1, -Math.PI / 2, '#357978'],
      ['← BOWLING & RAMP', -14.8, -8.5, Math.PI / 2, '#b35743'],
    ],
    sandpit: [
      ['CAROUSEL & PIER →', 16.5, -10.8, -0.35, '#c45947'],
      ['← BEACH RAMP', 5.6, -13.6, 0.25, '#367c78'],
    ],
    pond: [
      ['← PUDDLES & FROGS', 15.2, 7.6, -Math.PI / 2, '#4d7c58'],
      ['← MEADOW TRAIL', 4.8, -14.8, 0.25, '#6e7e4f'],
    ],
    road: [
      ['FOUNTAIN PLAZA →', -8.8, -20.2, 0.22, '#386d79'],
      ['WASH & SCALE →', 23.4, -15.8, -0.35, '#c26b4a'],
    ],
    depot: [
      ['CARGO SCALE & WASH →', -16.8, 5.2, Math.PI / 2, '#366c8b'],
      ['SLALOM TAXIWAY →', -6.8, -16.2, 0.25, '#9c6c42'],
    ],
    bridge: [
      ['COWBELL PASS →', 16.8, -3.5, -Math.PI / 2, '#7d5f82'],
      ['SNOWMAN CLEARING →', -8.8, -14.2, 0.28, '#467482'],
    ],
    firehouse: [
      ['FIRE DRILL →', 9.4, 16.2, Math.PI / 4, '#c4513d'],
      ['← VILLAGE GREEN', 9.3, 20.2, Math.PI / 4, '#5d7f4a'],
    ],
  }
  for (const [words, sx, sz, yaw, tint] of signpostsByWorld[levelId] || []) {
    trailSign(words, sx, sz, yaw, tint)
  }

  // 1. Vehicle Wash Gantries (wide, generous clearance for all 5 machines)
  const washRigs = interactions.state.washes.map(w => {
    const g = new THREE.Group()
    g.position.set(w.x, 0, w.z)
    g.rotation.y = w.yaw
    root.add(g)
    addProp('Vehicle wash frame', 0, 0, washFrame, 0, g, w.id)
    const left = addProp('Wash roller brush', -2.22, 0, washRoller(false), 0, g)
    const right = left.clone()
    right.position.x = 2.22
    g.add(right)
    const brushes = [left, right]
    const topBrush = addProp('Top wash roller', 0, 0, washRoller(true), 0, g)
    topBrush.position.y = 3.95
    return { data: w, brushes, topBrush }
  })

  // 2. Heavy-Duty Weighbridges
  const scaleRigs = interactions.state.scales.map(s => {
    const g = new THREE.Group()
    g.position.set(s.x, 0, s.z)
    g.rotation.y = s.yaw
    root.add(g)
    addProp('Weighbridge frame and dial', 0, 0, weighbridge, 0, g, s.id)
    const deck = addProp('Weighbridge steel deck', 0, 0, scaleDeck, 0, g)
    const needle = new THREE.Group()
    needle.position.set(2.95, 3.15, 0)
    g.add(needle)
    addProp('Scale gauge needle', 0, 0, ({ tube, face, box }) => {
      for (const s of [-1, 1]) {
        const z = s * 0.271
        face(coral, [-0.059, -s * 0.072, z], [0.529, 0, z], [-0.059, s * 0.072, z])
        box(ink, -0.088, 0, z, 0.17, 0.057, 0.028)
      }
      tube(ink, 0, 0, 0, 0.089, 0.089, 0.587, Math.PI / 2)
      tube(metal(gold), 0, 0, 0, 0.056, 0.056, 0.617, Math.PI / 2)
    }, 0, needle)
    const greenLamp = addProp('Scale ready lamp', 2.95, 0, ({ globe }) => {
      globe('#76eb9c', 0, 4.346, 0, 0.193, 0.222, 0.193)
    }, 0, g)
    greenLamp.visible = false
    return { data: s, deck, needle, greenLamp }
  })

  // 3. Musical Xylophone Planks
  const xyloRigs = interactions.state.xylophones.map(xylo => {
    const g = new THREE.Group()
    g.position.set(xylo.x, 0, xylo.z)
    g.rotation.y = xylo.yaw
    root.add(g)
    const spacing = 0.92
    const span = xylo.keys * spacing
    const width = i => 4.1 - i * 0.12
    const offset = i => (i - (xylo.keys - 1) / 2) * spacing
    // Each plank slides on a pair of fixed brass pins. The housing and
    // fittings share one draw, the independently depressed keys another.
    addProp('Xylophone frame rails', 0, 0, ({ box, tube, block }) => {
      for (const side of [-1, 1]) {
        box(wood, side * 2.15, 0.055, 0, 0.24, 0.11, span + 0.35)
        box(plank, 0, 0.04, side * span * 0.5, 4.26, 0.08, 0.17)
        for (const s of [-1, 1]) block(steel, side * 2.15, 0.064, s * span * 0.5, 0.261, 0.128, 0.29, 0.033)
        for (let i = 0; i < xylo.keys; i++) {
          const x = side * width(i) * 0.415, z = offset(i)
          box(rubber(ink), x, 0.026, z, 0.33, 0.052, 0.782)
          tube(ink, x, 0.117, z, 0.095, 0.085, 0.079, 0, 0, 0, 8)
          tube(metal(gold), x, 0.162, z, 0.061, 0.078, 0.032, 0, 0, 0, 8)
        }
      }
    }, 0, g)
    const keys = instances('Musical planks', ({ box, stripe }) => {
      box(timber('#ffffff'), 0, 0.085, 0, 4.1, 0.095, 0.72)
      for (const side of [-1, 1]) {
        stripe('#9d9690', side * 1.913, 0.135, 0, 0.048, 0.705, -Math.PI / 2)
        stripe('#645853', side * 1.913, 0.136, 0, 0.018, 0.705, -Math.PI / 2)
      }
    }, xylo.keys, g)
    const transform = new THREE.Matrix4()
    for (let i = 0; i < xylo.keys; i++) {
      keys.setMatrixAt(i, transform.makeScale(width(i) / width(0), 1, 1).setPosition(0, 0, offset(i)))
      keys.setColorAt(i, new THREE.Color(xyloColors[i % xyloColors.length]))
    }
    return { data: xylo, keys }
  })

  // 4. Automated Boom Gates
  const gateRigs = interactions.state.gates.map(gate => {
    const g = new THREE.Group()
    g.position.set(gate.x, 0, gate.z)
    g.rotation.y = gate.yaw
    root.add(g)
    addProp('Boom gate housing', 0, 0, gateHouse, 0, g, gate.id)
    const arm = new THREE.Group()
    arm.position.set(-2.55, 1.16, 0)
    g.add(arm)
    addProp('Boom gate arm', 0, 0, gateArm, 0, arm)
    const lamp = addProp('Gate beacon lamp', -2.55, 0, ({ globe }) => {
      globe('#ffcb40', 0, 1.726, 0, 0.174, 0.185, 0.174)
    }, 0, g)
    return { data: gate, arm, lamp }
  })

  // 5. Stunt Boost Arches & Alpine Cowbell Arches
  const archRigs = interactions.state.arches.map(arch => {
    const g = new THREE.Group()
    g.position.set(arch.x, 0, arch.z)
    g.rotation.y = arch.yaw
    root.add(g)
    if (arch.kind === 'cowbell') {
      addProp('Alpine cowbell arch', 0, 0, alpineArch, 0, g, arch.id)
      const bells = [-1.25, 0, 1.25].map(bx => {
        const pivot = new THREE.Group()
        pivot.position.set(bx, 4.35, 0)
        g.add(pivot)
        addProp('Brass alpine cowbell', 0, 0, cowbell, 0, pivot)
        return pivot
      })
      return { data: arch, bells }
    } else {
      addProp('Stunt boost ramp and arch', 0, 0, boostArch, 0, g, arch.id)
      return { data: arch, bells: [] }
    }
  })

  // 6. Knockable Cones & Barrels
  const knockableRigs = []
  for (const kind of ['cone', 'barrel']) {
    const items = interactions.state.knockables.filter(k => k.kind === kind)
    if (!items.length) continue
    const batch = kind === 'cone'
      ? instances('Knockable traffic cone', coneModel, items.length)
      : instances('Knockable worksite barrel', barrelModel, items.length)
    knockableRigs.push({ items, batch, radius: kind === 'cone' ? 0.28 : 0.36, moving: true })
  }

  // 7. Pushable Rolling Toys
  const toyModels = new Map()
  const toyRigs = interactions.state.toys.map(t => {
    const key = t.kind + '/' + t.radius
    if (!toyModels.has(key)) toyModels.set(key, rollingToy(t))
    const mesh = toyModels.get(key).clone()
    mesh.position.set(t.x, t.radius, t.z)
    root.add(mesh)
    return { data: t, mesh }
  })

  // 8. Interactive Landmarks
  const landmarkRigs = []
  for (const l of interactions.state.landmarks) {
    if (l.kind === 'carousel') {
      const g = new THREE.Group()
      g.position.set(l.x, 0, l.z)
      root.add(g)
      // Base platform
      addProp('Carousel deck', 0, 0, carouselDeck, 0, g, l.id)
      const spinner = new THREE.Group()
      g.add(spinner)
      // Striped canopy roof
      addProp('Carousel canopy', 0, 0, canopy, 0, spinner, l.id)
      // 6 painted bobbing carousel horses on brass poles
      const horseColors = ['#f5e3bf', '#d97659', '#6eb4b1', '#f3c15b', '#e7d6c1', '#c78360']
      const horses = horseColors.map((tint, i) => {
        const a = (i / 6) * TAU
        const pole = new THREE.Group()
        pole.position.set(2.35 * Math.cos(a), 0, 2.35 * Math.sin(a))
        pole.rotation.y = Math.PI - a
        spinner.add(pole)
        const horse = addProp('Carousel horse', 0, 0, pony(tint, i % 2 ? teal : coral), 0, pole, l.id)
        horse.position.y = 1.65
        return horse
      })
      landmarkRigs.push({ data: l, spinner, horses, angle: 0 })
    } else if (l.kind === 'fountain') {
      const g = new THREE.Group()
      g.position.set(l.x, 0, l.z)
      root.add(g)
      addProp('Town square fountain', 0, 0, fountain, 0, g, l.id)
      // Animated fountain water droplets
      const dropGeo = new THREE.SphereGeometry(0.089, 6, 4)
      const dropMat = unlit(new THREE.MeshBasicMaterial({ color: '#b4f1f5' }))
      const dropCount = 32
      const drops = new THREE.InstancedMesh(dropGeo, dropMat, dropCount)
      drops.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.5, 0), 3.3)
      g.add(drops)
      disposables.push(dropMat, drops)
      landmarkRigs.push({ data: l, drops, dropCount })
    } else if (l.kind === 'snowman') {
      const g = new THREE.Group()
      g.position.set(l.x, 0, l.z)
      root.add(g)
      const body = new THREE.Group()
      g.add(body)
      addProp('Jolly snowman', 0, 0, snowman, 0, body, l.id)
      const arms = [-1, 1].map(side => {
        const pivot = new THREE.Group()
        pivot.position.set(side * 0.62, 1.76, 0)
        body.add(pivot)
        addProp('Snowman twig arm', 0, 0, ({ beam }) => {
          beam(timber('#7b573c'), [0, 0, 0], [side * 0.95, 0.35, 0], 0.055)
          beam(timber('#7b573c'), [side * 0.65, 0.24, 0], [side * 0.85, 0.56, 0.08], 0.035)
        }, 0, pivot)
        return { pivot, side }
      })
      landmarkRigs.push({ data: l, body, arms })
    } else if (l.kind === 'frogs') {
      const frogs = [-0.85, 0.65].map((off, i) => {
        const fg = new THREE.Group()
        fg.position.set(l.x + off, 0, l.z + (i ? 0.55 : -0.45))
        root.add(fg)
        addProp('Lily pad', 0, 0, lilyPad, i * 1.4, fg)
        const frog = addProp('Marsh frog', 0, 0, marshFrog, i * 1.4, fg, l.id)
        return { frog, phaseOffset: i * 1.9 }
      })
      landmarkRigs.push({ data: l, frogs })
    } else if (l.kind === 'pigeons') {
      const birds = instances('Plaza pigeon', pigeon, 5, root, l.id)
      birds.boundingSphere = new THREE.Sphere(new THREE.Vector3(l.x, 2, l.z), 5)
      landmarkRigs.push({ data: l, birds, flight: 0, angle: 0 })
    } else if (l.kind === 'gazebo') {
      const g = new THREE.Group()
      g.position.set(l.x, 0, l.z)
      root.add(g)
      addProp('Marsh picnic gazebo', 0, 0, gazebo, 0, g, l.id)
      const lantern = new THREE.Group()
      lantern.position.set(0, 2.75, 0)
      g.add(lantern)
      addProp('Gazebo hanging lantern', 0, 0, hangingLantern, 0, lantern)
      landmarkRigs.push({ data: l, group: g, lantern })
    } else if (l.kind === 'seagulls' && levelId === 'sandpit') {
      const flock = gullFlock(root, 5, new THREE.Sphere(new THREE.Vector3(l.x, 7.5, l.z), 20))
      for (const mesh of flock.meshes) {
        track(mesh, l.id)
        disposables.push(mesh)
      }
      landmarkRigs.push({ data: l, flock })
    } else if (l.kind === 'firestation') {
      const g = new THREE.Group()
      g.position.set(l.x, 0, l.z)
      g.rotation.y = Math.PI / 2
      root.add(g)
      addProp('Airport fire station', 0, 0, airportStation, 0, g, l.id)
      const beacon = addProp('Fire station roof beacon', 0, 0, ({ globe }) => {
        globe('#ff5b3a', 0, 3.978, 0.8, 0.277, 0.327, 0.277)
      }, 0, g)
      landmarkRigs.push({ data: l, beacon })
    }
  }

  // 9. Ambient world life:
  //    - Summit Pass falling snow flurries
  //    - Willow Marsh fluttering butterflies
  //    - Skylark Airport circling overhead prop plane
  let snowMesh = null, snowSeeds = null
  if (levelId === 'bridge') {
    const count = 140
    const geo = new THREE.OctahedronGeometry(0.08, 0)
    const mat = unlit(new THREE.MeshBasicMaterial({ color: '#ffffff' }))
    snowMesh = new THREE.InstancedMesh(geo, mat, count)
    snowMesh.frustumCulled = false
    root.add(snowMesh)
    disposables.push(mat, snowMesh)
    snowSeeds = Array.from({ length: count }, (_, i) => ({
      x: ((i * 37) % 104) - 52,
      z: ((i * 53) % 86) - 48,
      y: ((i * 19) % 14) + 1,
      speed: 0.9 + (i % 5) * 0.24,
      drift: i * 1.7,
    }))
  }

  let butterflies
  if (levelId === 'pond') {
    butterflies = instances('Marsh butterfly', butterfly, 10)
    butterflies.castShadow = false
    butterflies.boundingSphere = new THREE.Sphere(new THREE.Vector3(8, 1.35, -14), 47)
    for (let i = 0; i < butterflies.count; i++) butterflies.setColorAt(i, new THREE.Color(i % 2 ? '#ffd25a' : '#7ae2dd'))
  }

  let skyPlane = null
  if (levelId === 'depot') {
    skyPlane = addProp('Circling prop plane', 0, 0, ({ box, globe, tube }) => {
      globe(coral, 0, 0, 0, 0.32, 0.28, 1.35)
      box(cream, 0, 0.06, 0.1, 3.2, 0.08, 0.55)
      box(coral, 0, 0.08, -1.12, 1.1, 0.06, 0.3)
      box(cream, 0, 0.38, -1.12, 0.07, 0.62, 0.35)
      tube(gold, 0, 0, 1.36, 0.34, 0.34, 0.04, Math.PI / 2, 0, 0, 8)
    })
    skyPlane.castShadow = false
  }

  // 10. Expanding Horn Wave Rings (up to 4 simultaneous)
  const waveRings = Array.from({ length: 4 }, () => {
    const geo = new THREE.RingGeometry(0.88, 1.0, 32)
    geo.rotateX(-Math.PI / 2)
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffe06b',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.y = 0.22
    mesh.visible = false
    root.add(mesh)
    disposables.push(mat)
    return mesh
  })

  const dummy = new THREE.Object3D()
  const pose = new THREE.Object3D()

  function update(time, dt) {
    if (tugboat) {
      tugboat.position.y = -2.18 + Math.sin(time * 1.45) * 0.09
      tugboat.rotation.z = Math.sin(time * 1.1) * 0.045
      tugboat.rotation.x = Math.cos(time * 0.9) * 0.025
    }

    // Washes
    for (const { data, brushes, topBrush } of washRigs) {
      const spinSpeed = data.active > 0 ? 9.5 : 0.45
      brushes[0].rotation.y += spinSpeed * dt
      brushes[1].rotation.y -= spinSpeed * dt
      topBrush.rotation.x += spinSpeed * dt
    }

    // Weighbridges
    for (const { data, deck, needle, greenLamp } of scaleRigs) {
      deck.position.y = -data.depress
      const fraction = Math.min(1, data.displayWeight / 20)
      needle.rotation.z = Math.PI * (1.25 - fraction * 1.5)
      greenLamp.visible = data.occupied
    }

    // Musical Xylophones
    for (const { data, keys } of xyloRigs) {
      const matrix = keys.instanceMatrix
      let changed = false
      for (let i = 0; i < keys.count; i++) {
        const press = data.keyStates[i].press
        const y = press ? Math.fround(-0.048 * press) : 0
        if (matrix.array[16 * i + 13] === y) continue
        matrix.array[16 * i + 13] = y
        changed = true
      }
      if (changed) matrix.needsUpdate = true
    }

    // Boom gates
    for (const { data, arm, lamp } of gateRigs) {
      arm.rotation.z = data.open * 1.35
      lamp.visible = data.opening ? Math.sin(time * 11) > 0 : Math.sin(time * 2.5) > 0.7
    }

    // Cowbell arches
    for (const { data, bells } of archRigs) {
      for (let i = 0; i < bells.length; i++) {
        bells[i].rotation.x = data.swing * 0.14 * (1 + i * 0.15)
        bells[i].rotation.z = Math.sin(time * 1.4 + i) * 0.04
      }
    }

    // Upload each bowling set once at rest, while it falls, and once on reset.
    for (const rig of knockableRigs) {
      const { batch, items, radius } = rig
      const moving = items.some(item => item.knocked)
      if (!moving && !rig.moving) continue
      rig.moving = moving
      for (let i = 0; i < items.length; i++) {
        const k = items[i]
        pose.position.set(k.x, radius * Math.sin(k.tilt), k.z)
        pose.rotation.set(k.tilt, k.fallDir, 0, 'YXZ')
        pose.updateMatrix()
        batch.setMatrixAt(i, pose.matrix)
      }
      batch.instanceMatrix.needsUpdate = true
      batch.computeBoundingSphere()
    }

    // Pushable rolling toys
    for (const { data, mesh } of toyRigs) {
      mesh.position.set(data.x, data.radius + (data.ground ?? 0), data.z)
      mesh.rotation.set(data.rollX, data.heading, data.rollZ, 'YXZ')
    }

    // Interactive Landmarks
    for (const rig of landmarkRigs) {
      const { data } = rig
      if (data.kind === 'carousel') {
        const speed = data.excited > 0 ? 1.55 : 0.34
        rig.angle += speed * dt
        rig.spinner.rotation.y = rig.angle
        rig.horses.forEach((h, i) => {
          h.position.y = 1.62 + Math.sin(rig.angle * 3 + i * 1.05) * (data.excited > 0 ? 0.42 : 0.24)
        })
      } else if (data.kind === 'fountain') {
        const geyser = data.excited > 0 ? 1.85 : 1.0
        for (let i = 0; i < rig.dropCount; i++) {
          const u = ((time * (0.95 + (i % 4) * 0.12) + i / rig.dropCount) % 1)
          const a = (i / rig.dropCount) * TAU * 3
          const r = u * (1.71 + 0.247 * (i % 3))
          const h = 2.754 + (2.97 * geyser) * u * (1 - u) - 1.991 * u * u
          dummy.position.set(Math.cos(a) * r, Math.max(0.7, h), Math.sin(a) * r)
          const s = (0.7 + 0.6 * Math.sin(u * Math.PI)) * (data.excited > 0 ? 1.25 : 1)
          dummy.scale.setScalar(s)
          dummy.updateMatrix()
          rig.drops.setMatrixAt(i, dummy.matrix)
        }
        rig.drops.instanceMatrix.needsUpdate = true
      } else if (data.kind === 'snowman') {
        const wobble = data.excited > 0 ? Math.sin(time * 16) * Math.min(1, data.excited / 2) * 0.24 : Math.sin(time * 1.5) * 0.02
        rig.body.rotation.z = wobble
        rig.arms.forEach(({ pivot, side }) => {
          pivot.rotation.z = data.excited > 0 ? side * Math.sin(time * 22) * 0.55 : side * Math.sin(time * 2) * 0.06
        })
      } else if (data.kind === 'frogs') {
        rig.frogs.forEach(({ frog, phaseOffset }) => {
          const hop = data.excited > 0
            ? Math.abs(Math.sin((time * 4.5 + phaseOffset) * Math.PI * 0.6)) * 1.05
            : Math.max(0, Math.sin(time * 1.6 + phaseOffset) - 0.72) * 1.2
          frog.position.y = hop
        })
      } else if (data.kind === 'pigeons') {
        // Keep the five birds spaced around the plaza even if a second
        // honk catches them mid-flight. Ease down over the last second.
        const target = Math.min(1, data.excited)
        rig.flight += THREE.MathUtils.clamp(target - rig.flight, -dt, dt)
        const lift = THREE.MathUtils.smoothstep(rig.flight, 0, 1)
        rig.angle += dt * 2.4 * lift
        for (let i = 0; i < rig.birds.count; i++) {
          const a = i * TAU / rig.birds.count + rig.angle
          const hop = Math.abs(Math.sin(time * 3.2 + i)) * 0.05
          const high = 3.8 + Math.sin(time * 14 + i) * 0.14
          pose.position.set(data.x + Math.cos(a) * (1.6 + 2.2 * lift),
            THREE.MathUtils.lerp(hop, high, lift), data.z + Math.sin(a) * (1.4 + 2.2 * lift))
          pose.rotation.set(0, 1 - lift - a, 0)
          pose.updateMatrix()
          rig.birds.setMatrixAt(i, pose.matrix)
        }
        rig.birds.instanceMatrix.needsUpdate = true
      } else if (data.kind === 'gazebo') {
        const amp = data.excited > 0 ? 0.45 : 0.07
        rig.lantern.rotation.z = Math.sin(time * (data.excited > 0 ? 7.5 : 1.8)) * amp
        rig.lantern.scale.setScalar(data.excited > 0 ? 1.25 : 1.0)
      } else if (data.kind === 'seagulls') {
        const { energy, burst } = rig.flock.advance(dt, data.excited > 0)
        const radius = 4.2 + 2.3 * energy
        for (let i = 0; i < rig.flock.count; i++) {
          const phase = i * 1.35, orbit = time * 0.34 + burst * 0.61 + phase
          const flap = Math.sin(time * 2.6 + burst * 6.4 + phase) * (0.28 + 0.28 * energy)
          rig.flock.set(i,
            data.x + (i - 2) * 5.2 + Math.cos(orbit) * radius,
            6.2 + (i % 3) * 1.4 + Math.sin(time * 0.9 + burst * 1.9 + phase) * (0.3 + 0.6 * energy),
            data.z + (i % 2 ? 4 : -4) + Math.sin(orbit) * radius,
            -orbit, flap)
        }
        rig.flock.upload()
      } else if (data.kind === 'firestation') {
        rig.beacon.visible = data.excited > 0 ? Math.sin(time * 16) > 0 : Math.sin(time * 3) > 0.6
      }
    }

    // Falling snow in Summit Pass
    if (snowMesh && snowSeeds) {
      for (let i = 0; i < snowSeeds.length; i++) {
        const s = snowSeeds[i]
        const y = ((s.y - time * s.speed) % 14 + 14) % 14 + 0.3
        dummy.position.set(
          s.x + Math.sin(time * 0.9 + s.drift) * 0.85,
          y,
          s.z + Math.cos(time * 0.7 + s.drift) * 0.85,
        )
        dummy.rotation.set(time + i, time * 0.7, i)
        dummy.scale.setScalar(0.85 + 0.35 * (i % 3))
        dummy.updateMatrix()
        snowMesh.setMatrixAt(i, dummy.matrix)
      }
      snowMesh.instanceMatrix.needsUpdate = true
    }

    // Marsh butterflies
    if (butterflies) {
      for (let i = 0; i < butterflies.count; i++) {
        const phase = i * 1.3, t = time * 1.15 + phase
        pose.position.set(
          -28 + (i % 5) * 18 + Math.sin(t) * 2.6,
          1.35 + Math.sin(t * 2.3) * 0.45,
          -36 + Math.floor(i / 5) * 44 + Math.cos(t * 0.8) * 2.4,
        )
        pose.rotation.set(0, t + Math.PI / 2, Math.sin(time * 18 + phase) * 0.45)
        pose.updateMatrix()
        butterflies.setMatrixAt(i, pose.matrix)
      }
      butterflies.instanceMatrix.needsUpdate = true
    }

    // Circling prop plane at Skylark Airport
    if (skyPlane) {
      const a = time * 0.2
      skyPlane.position.set(Math.cos(a) * 52, 16.5 + Math.sin(a * 2) * 1.2, Math.sin(a) * 42)
      skyPlane.rotation.set(0, -a, 0.22)
    }

    // Horn sound-wave rings
    const waves = interactions.state.hornWaves
    for (let i = 0; i < waveRings.length; i++) {
      const ring = waveRings[i]
      const w = waves[i]
      if (!w) {
        ring.visible = false
        continue
      }
      ring.visible = true
      const u = w.age / w.maxAge
      ring.position.set(w.x, 0.24, w.z)
      ring.scale.setScalar(1.6 + u * 13.5)
      ring.material.opacity = (1 - u) * 0.78
    }
  }

  function dispose() {
    const geometries = new Set()
    root.traverse(node => { if (node.geometry) geometries.add(node.geometry) })
    geometries.forEach(geo => geo.dispose())
    for (const item of disposables) item.dispose?.()
  }

  return { root, clickables, update, dispose }
}
