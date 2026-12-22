import * as THREE from 'three'
import { unlit } from './night-light.js'
import { brick, bristles, cable, fabric, glass, metal, mineral, plate, straw, timber } from './prop-material.js'
import { createPaintedProp, stripedBall, trafficCone, turnedShell } from './cargo.js'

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

  function addProp(name, x, z, draw, yaw = 0, parent = root, landmarkId = null) {
    const mesh = createPaintedProp(name, draw)
    mesh.position.set(x, 0, z)
    mesh.rotation.y = yaw
    parent.add(mesh)
    return track(mesh, landmarkId)
  }

  // Free Play gets East Harbor Service Pier and West Fun Deck timber structures over the bay.
  let tugboat = null
  if (levelId === 'free') {
    const deck = timber('#ad8d68')
    addProp('East Harbor Service Pier', 0, 0, ({ box, tube, flag }) => {
      // Wide timber pier emerging cleanly from the eastern shoreline (x: 20..54, z: -13..9)
      box(wood, 37.0, -0.23, -2.0, 34.4, 0.32, 22.4)
      for (let i = 0; i < 68; i++) box(i % 4 ? deck : timber('#bc9a73'), 20.1 + i * 0.502, -0.052, -2.0, 0.47, 0.12, 22.2)
      // Clean transition curb where the sandy lane meets the pier planks
      box(timber('#926a48'), 19.9, 0.012, -2.0, 0.34, 0.08, 22.3)
      // Pilings and bollards around the perimeter
      for (const x of [21.0, 27.6, 34.2, 40.8, 47.4, 53.6]) {
        for (const z of [-12.9, 8.9]) {
          tube(wood, x, -0.62, z, 0.2, 0.25, 2.9)
          tube(cream, x, 0.85, z, 0.22, 0.22, 0.13)
        }
      }
      for (const z of [-12.9, -5.6, 1.7, 8.9]) {
        tube(wood, 53.6, -0.62, z, 0.2, 0.25, 2.9)
        tube(cream, 53.6, 0.85, z, 0.22, 0.22, 0.13)
      }
      // Harbor shack & lobster traps at NE corner (51.2, 5.5)
      box('#5e8f8a', 51.2, 1.15, 5.5, 2.8, 2.3, 2.4)
      box(cream, 51.2, 2.38, 5.5, 3.05, 0.18, 2.65)
      box(coral, 51.2, 2.62, 5.5, 3.2, 0.22, 2.8, 0.08)
      box(glass('#416972'), 49.78, 1.35, 5.5, 0.08, 0.9, 1.05)
      box(gold, 50.1, 0.32, 3.85, 0.72, 0.55, 0.62)
      box(coral, 50.7, 0.32, 3.75, 0.58, 0.48, 0.56)
      tube(wood, 53.2, 1.65, -12.3, 0.06, 0.08, 3.2)
      flag(53.2, 3.2, -12.3, -1.1, 0.62, teal)
    })

    // Bobbing harbor tugboat moored beside the East Pier
    tugboat = addProp('Harbor tugboat', 57.4, -4.5, ({ box, tube, globe }) => {
      box(coral, 0, 0.35, 0, 2.3, 0.85, 5.2)
      box(cream, 0, 0.82, 0, 2.36, 0.14, 5.26)
      box('#3a6168', 0, 1.48, -0.35, 1.55, 1.25, 2.1)
      box(cream, 0, 2.15, -0.35, 1.72, 0.16, 2.28)
      box(glass('#7bb8c2'), 0, 1.66, 0.72, 1.18, 0.55, 0.08)
      tube(gold, 0, 2.75, -0.7, 0.24, 0.28, 1.15)
      tube(ink, 0, 3.35, -0.7, 0.26, 0.26, 0.22)
      for (const s of [-1, 1]) globe(ink, s * 1.16, 0.42, 0.9, 0.16, 0.24, 0.32)
    }, 0.18)
    tugboat.position.y = -2.18

    // West Quarry & Fun Pier emerging cleanly from the western shoreline (x: -54..-20, z: -14..9)
    addProp('West Quarry Fun Deck', 0, 0, ({ box, tube, flag }) => {
      box(wood, -37.0, -0.23, -2.5, 34.4, 0.32, 23.4)
      for (let i = 0; i < 68; i++) box(i % 4 ? deck : timber('#bc9a73'), -53.9 + i * 0.502, -0.052, -2.5, 0.47, 0.12, 23.2)
      box(timber('#926a48'), -19.9, 0.012, -2.5, 0.34, 0.08, 23.3)
      for (const x of [-53.6, -47.0, -40.4, -33.8, -27.2, -20.8]) {
        for (const z of [-13.9, 8.9]) {
          tube(wood, x, -0.62, z, 0.2, 0.25, 2.9)
          tube(cream, x, 0.85, z, 0.22, 0.22, 0.13)
        }
      }
      for (const z of [-13.9, -6.3, 1.3, 8.9]) {
        tube(wood, -53.6, -0.62, z, 0.2, 0.25, 2.9)
        tube(cream, -53.6, 0.85, z, 0.22, 0.22, 0.13)
      }
      // Painted bowling lane stripes
      for (const z of [-2.4, 1.4]) box(cream, -26.4, 0.02, z, 9.2, 0.015, 0.11)
      tube(wood, -53.0, 1.65, 8.2, 0.06, 0.08, 3.2)
      flag(-53.0, 3.2, 8.2, 1.1, 0.62, gold)
    })
  }

  // Painted directional trail signposts guiding players toward the expanded attractions
  function trailSign(words, x, z, yaw, tint) {
    addProp(words + ' signpost', x, z, ({ box }) => {
      box(wood, 0, 1.15, 0, 0.14, 2.3, 0.14)
      box(wood, 0, 2.08, 0, 2.75, 0.88, 0.15)
    }, yaw)
    if (typeof document === 'undefined') return
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 160
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = tint
    ctx.fillRect(0, 0, 512, 160)
    ctx.strokeStyle = cream
    ctx.lineWidth = 6
    ctx.strokeRect(10, 10, 492, 140)
    ctx.fillStyle = cream
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '900 50px system-ui, sans-serif'
    ctx.fillText(words, 256, 82, 464)
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    const mat = unlit(new THREE.MeshBasicMaterial({ map }))
    const geo = new THREE.PlaneGeometry(2.58, 0.78)
    disposables.push(map, mat, geo)
    for (const faceDir of [-1, 1]) {
      const plane = new THREE.Mesh(geo, mat)
      plane.position.set(x + faceDir * 0.085 * Math.sin(yaw), 2.08, z + faceDir * 0.085 * Math.cos(yaw))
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
      ['PUDDLES & FROGS →', 15.2, 7.6, -Math.PI / 2, '#4d7c58'],
      ['MEADOW TRAIL →', 4.8, -14.8, 0.25, '#6e7e4f'],
    ],
    road: [
      ['FOUNTAIN PLAZA →', -8.8, -20.2, 0.22, '#386d79'],
      ['WASH & SCALE →', 23.4, -15.8, -0.35, '#c26b4a'],
    ],
    depot: [
      ['← CARGO SCALE & WASH', -16.8, 5.2, Math.PI / 2, '#366c8b'],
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
    addProp('Vehicle wash frame', 0, 0, ({ box, tube, globe, hoop }) => {
      // Base curbs
      for (const s of [-1, 1]) {
        box(mineral('#7c8e91'), s * 2.95, 0.12, 0, 0.56, 0.24, 4.6)
        box(teal, s * 2.95, 2.45, 0, 0.36, 4.65, 0.46)
        box(cream, s * 2.95, 2.45, 0, 0.4, 0.52, 0.5)
        box(ink, s * 2.95, 0.45, 0, 0.46, 0.45, 0.54)
        box(steel, s * 2.71, 3.95, 0, 0.67, 0.22, 0.23)
        tube(ink, s * 2.22, 0.1, 0, 0.15, 0.21, 0.18)
        tube(teal, s * 2.22, 0.23, 0, 0.14, 0.14, 0.13)
        box(ink, s * 1.83, 0.03, 0, 0.42, 0.02, 3.56)
        for (let k = -7; k <= 7; k++) box(steel, s * 1.83, 0.045, k * 0.24, 0.4, 0.015, 0.13)
      }
      box(teal, 0, 4.75, 0, 6.4, 0.46, 0.7)
      box(gold, 0, 5.06, 0, 4.9, 0.26, 0.44)
      // A bubble badge reads from either approach, above the tallest cab.
      tube(ink, 0, 4.96, 0, 0.53, 0.53, 0.79, Math.PI / 2, 0, 0, 20)
      for (const z of [-0.4, 0.4]) {
        hoop(cream, -0.07, 4.89, z, 0.21, 0.042)
        hoop('#8ce1e2', 0.19, 5.13, z, 0.1, 0.031)
        globe(cream, -0.2, 5.21, z, 0.06, 0.06, 0.06)
      }
      // Overhead spray nozzles
      for (let i = -3; i <= 3; i++) tube(steel, i * 0.65, 4.44, 0, 0.05, 0.08, 0.22)
      // Wet glossy floor mat with wheel guide lines
      box(plate('#589ea4'), 0, 0.018, 0, 5.1, 0.024, 4.4)
      for (const z of [-1.95, 1.95]) box(cream, 0, 0.032, z, 4.9, 0.01, 0.12)
      for (const s of [-1, 1]) {
        box(gold, s * 1.15, 0.034, 0, 0.12, 0.01, 4.0)
        globe('#7df0e6', s * 2.95, 4.98, 0, 0.18, 0.18, 0.18)
      }
    }, 0, g, w.id)

    const brushes = [-2.22, 2.22].map(x => {
      const brush = addProp('Wash roller brush', x, 0, ({ tube }) => {
        tube(steel, 0, 2.3, 0, 0.09, 0.09, 4.3)
        for (let k = 0; k < 10; k++) {
          tube(bristles(k % 2 ? '#44bacc' : cream), 0, 0.62 + k * 0.35, 0, 0.4, 0.4, 0.3, 0, 0, 0, 10)
        }
      }, 0, g)
      return brush
    })
    const topBrush = addProp('Top wash roller', 0, 0, ({ tube }) => {
      tube(steel, 0, 0, 0, 0.08, 0.08, 4.5, 0, 0, Math.PI / 2)
      for (let k = -5; k <= 5; k++) {
        tube(bristles(k % 2 ? '#44bacc' : cream), k * 0.36, 0, 0, 0.32, 0.32, 0.3, 0, 0, Math.PI / 2, 10)
      }
    }, 0, g)
    topBrush.position.y = 3.95
    return { data: w, brushes, topBrush }
  })

  // 2. Heavy-Duty Weighbridges
  const scaleRigs = interactions.state.scales.map(s => {
    const g = new THREE.Group()
    g.position.set(s.x, 0, s.z)
    g.rotation.y = s.yaw
    root.add(g)
    // Outer frame & scale dial tower
    addProp('Weighbridge frame and dial', 0, 0, ({ box, tube, hoop, globe }) => {
      for (const side of [-1, 1]) {
        box(gold, side * 2.28, 0.07, 0, 0.28, 0.14, 5.2)
        for (let k = -3; k <= 3; k++) box(ink, side * 2.28, 0.145, k * 0.7, 0.29, 0.014, 0.24)
      }
      // Tall analog scale tower on the side
      box(mineral('#889896'), 2.95, 0.13, 0, 0.84, 0.26, 0.9)
      box(steel, 2.95, 1.35, 0, 0.47, 2.45, 0.42)
      for (const y of [0.43, 2.33]) box(gold, 2.95, y, 0, 0.52, 0.14, 0.49)
      tube(ink, 2.95, 3.15, 0, 0.73, 0.73, 0.38, Math.PI / 2, 0, 0, 24)
      tube(cream, 2.95, 3.15, 0, 0.61, 0.61, 0.42, Math.PI / 2, 0, 0, 24)
      hoop(coral, 2.95, 3.15, 0.22, 0.58, 0.065)
      hoop(coral, 2.95, 3.15, -0.22, 0.58, 0.065)
      // Tick marks around dial face
      for (let i = 0; i <= 16; i++) {
        const a = Math.PI * 0.85 - (i / 16) * Math.PI * 1.35
        const tint = i > 13 ? coral : i < 5 ? teal : ink
        box(tint, 2.95 + Math.cos(a) * 0.46, 3.15 + Math.sin(a) * 0.46,
          0, i % 2 ? 0.054 : 0.11, i % 2 ? 0.026 : 0.045, 0.438, 0, 0, a)
      }
      tube(steel, 2.95, 4.08, 0, 0.05, 0.06, 0.55)
      globe(gold, 2.95, 4.42, 0, 0.17, 0.17, 0.17)
    }, 0, g, s.id)
    const deck = addProp('Weighbridge steel deck', 0, 0, ({ box }) => {
      box(metal('#5d6e73'), 0, 0.06, 0, 4.15, 0.12, 4.9)
      for (let i = -3; i <= 3; i++) box(plate('#788a8f'), 0, 0.125, i * 0.65, 3.85, 0.016, 0.28)
    }, 0, g)
    const needle = new THREE.Group()
    needle.position.set(2.95, 3.15, 0)
    g.add(needle)
    addProp('Scale gauge needle', 0, 0, ({ box, globe }) => {
      for (const z of [-0.25, 0.25]) {
        box(coral, 0.22, 0, z, 0.48, 0.075, 0.03)
        globe(ink, 0, 0, z, 0.085, 0.085, 0.04)
      }
    }, 0, needle)
    const greenLamp = addProp('Scale ready lamp', 2.95, 0, ({ globe }) => {
      globe('#76eb9c', 0, 4.42, 0, 0.22, 0.22, 0.22)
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
    addProp('Xylophone frame rails', 0, 0, ({ box }) => {
      for (const side of [-1, 1]) box(wood, side * 2.15, 0.055, 0, 0.24, 0.11, span + 0.35)
    }, 0, g)
    const keys = Array.from({ length: xylo.keys }, (_, i) => {
      const z = -((xylo.keys - 1) * spacing) / 2 + i * spacing
      const width = 4.1 - i * 0.12
      const key = addProp('Musical plank ' + i, 0, z, ({ box, globe }) => {
        box(timber(xyloColors[i % xyloColors.length]), 0, 0.085, 0, width, 0.095, 0.72)
        for (const side of [-1, 1]) globe(gold, side * (width * 0.42), 0.135, 0, 0.07, 0.035, 0.07)
      }, 0, g)
      return key
    })
    return { data: xylo, keys }
  })

  // 4. Automated Boom Gates
  const gateRigs = interactions.state.gates.map(gate => {
    const g = new THREE.Group()
    g.position.set(gate.x, 0, gate.z)
    g.rotation.y = gate.yaw
    root.add(g)
    addProp('Boom gate housing', 0, 0, ({ box, tube }) => {
      box(mineral('#7d8784'), -2.55, 0.12, 0, 0.85, 0.24, 0.85)
      box(gold, -2.55, 0.82, 0, 0.54, 1.24, 0.54)
      box(ink, -2.55, 1.48, 0, 0.62, 0.16, 0.62)
      // Catch post on the opposite side + flanking bollard curbs to ground the gate visually
      tube(steel, 2.55, 0.58, 0, 0.08, 0.1, 1.16)
      box(gold, 2.55, 1.18, 0, 0.24, 0.14, 0.24)
      for (const s of [-1, 1]) {
        box(mineral('#8a928e'), s * 3.35, 0.1, 0, 1.35, 0.2, 0.54)
        tube(coral, s * 3.75, 0.52, 0, 0.11, 0.12, 0.84)
        tube(cream, s * 3.75, 0.7, 0, 0.116, 0.116, 0.16)
      }
    }, 0, g, gate.id)
    const arm = new THREE.Group()
    arm.position.set(-2.55, 1.16, 0)
    g.add(arm)
    addProp('Boom gate arm', 0, 0, ({ box }) => {
      box(ink, -0.45, 0, 0, 0.9, 0.18, 0.18)
      for (let i = 0; i < 8; i++) {
        box(i % 2 ? cream : coral, 0.35 + i * 0.61, 0, 0, 0.61, 0.14, 0.1)
      }
    }, 0, arm)
    const lamp = addProp('Gate beacon lamp', -2.55, 0, ({ globe }) => {
      globe('#ffc242', 0, 1.69, 0, 0.16, 0.16, 0.16)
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
      addProp('Alpine cowbell arch', 0, 0, ({ box, tube, beam, flag }) => {
        for (const s of [-1, 1]) {
          box(mineral('#7a7d78'), s * 2.65, 0.2, 0, 0.68, 0.4, 0.68)
          box(wood, s * 2.65, 2.45, 0, 0.34, 4.4, 0.34)
          beam(plank, [s * 2.5, 3.2, 0], [s * 1.45, 4.45, 0], 0.11)
        }
        box(wood, 0, 4.55, 0, 6.2, 0.34, 0.46)
        box(coral, 0, 4.85, 0, 6.5, 0.24, 0.85, 0.14)
        box('#eef3ee', 0, 5.01, 0, 6.56, 0.11, 0.88, 0.14)
        for (const s of [-1, 1]) flag(s * 2.65, 5.35, 0, -s * 0.72, 0.44, coral)
      }, 0, g, arch.id)
      const bells = [-1.25, 0, 1.25].map(bx => {
        const pivot = new THREE.Group()
        pivot.position.set(bx, 4.35, 0)
        g.add(pivot)
        addProp('Brass alpine cowbell', 0, 0, ({ box, tube, globe }) => {
          box(coral, 0, -0.18, 0, 0.16, 0.36, 0.08)
          tube(metal(gold), 0, -0.56, 0, 0.18, 0.31, 0.48, 0, 0, 0, 10)
          globe(ink, 0, -0.82, 0, 0.09, 0.09, 0.09)
        }, 0, pivot)
        return pivot
      })
      return { data: arch, bells }
    } else {
      addProp('Stunt boost ramp and arch', 0, 0, ({ box, flag, globe }) => {
        // Smooth timber ramp sloping cleanly along local Z (high at z = 0, meeting y = 0 at z = ±3.1)
        // Matches interactions.groundHeight(): y(z) = 0.56 * u^2 * (3 - 2u) where u = 1 - |z|/3.1
        const steps = 14
        const halfLen = 3.1
        const segLen = (halfLen * 2) / steps
        for (let i = 0; i < steps; i++) {
          const z = -halfLen + (i + 0.5) * segLen
          const u = 1 - Math.abs(z) / halfLen
          const h = Math.max(0.03, 0.56 * u * u * (3 - 2 * u))
          const prevZ = z - segLen * 0.5, nextZ = z + segLen * 0.5
          const hPrev = 0.56 * Math.max(0, 1 - Math.abs(prevZ) / halfLen) ** 2 * (3 - 2 * Math.max(0, 1 - Math.abs(prevZ) / halfLen))
          const hNext = 0.56 * Math.max(0, 1 - Math.abs(nextZ) / halfLen) ** 2 * (3 - 2 * Math.max(0, 1 - Math.abs(nextZ) / halfLen))
          const slopeAngle = Math.atan2(hNext - hPrev, segLen)
          // Solid underside support + sloped plank top
          box(wood, 0, h * 0.45, z, 4.3, h * 0.9, segLen * 0.96)
          box(i % 2 ? plank : timber('#d6a674'), 0, h, z, 4.36, 0.055, segLen * 1.06, -slopeAngle)
          // Raised side timber curbs following the ramp contour
          for (const s of [-1, 1]) {
            box(coral, s * 2.16, h + 0.08, z, 0.14, 0.14, segLen * 1.05, -slopeAngle)
          }
        }
        // Bright gold boost chevron strip across the crest
        box(gold, 0, 0.59, 0, 4.18, 0.024, 0.62)
        for (const s of [-1, 1]) {
          box(coral, s * 2.48, 2.35, 0, 0.34, 4.7, 0.36)
          box(cream, s * 2.48, 1.25, 0, 0.37, 0.42, 0.39)
          box(cream, s * 2.48, 2.8, 0, 0.37, 0.42, 0.39)
          flag(s * 2.48, 5.05, 0, -s * 0.88, 0.54, gold)
        }
        box(ink, 0, 4.7, 0, 5.5, 0.56, 0.34)
        for (let i = -4; i <= 4; i++) {
          box(i % 2 ? cream : gold, i * 0.54, 4.7, 0.18, 0.48, 0.34, 0.04)
          box(i % 2 ? cream : gold, i * 0.54, 4.7, -0.18, 0.48, 0.34, 0.04)
        }
        for (const x of [-1.8, 0, 1.8]) globe(gold, x, 5.08, 0, 0.17, 0.17, 0.17)
      }, 0, g, arch.id)
      return { data: arch, bells: [] }
    }
  })

  // 6. Knockable Cones & Barrels
  const coneTemplate = () => createPaintedProp('Knockable traffic cone', ({ box, shape }) => {
    box('#374449', 0, 0.044, 0, 0.56, 0.088, 0.56)
    box('#5a5850', 0, 0.092, 0, 0.515, 0.035, 0.515)
    const shell = trafficCone()
    shape(shell, '#ffffff', 0, 0, 0)
    shell.dispose()
  })
  const barrelTemplate = () => createPaintedProp('Knockable worksite barrel', ({ shape, tube }) => {
    const shell = turnedShell([
      [0, 0.01, ink], [0.35, 0.01, ink], [0.36, 0.03, ink], [0.36, 0.08, ink],
      [0.33, 0.09, '#a73629'], [0.33, 0.27, coral], [0.35, 0.29, '#ff926b'],
      [0.35, 0.32, coral], [0.33, 0.34, '#ab4934'], [0.33, 0.36, coral],
      [0.331, 0.362, cream], [0.331, 0.598, cream], [0.33, 0.60, coral],
      [0.33, 0.62, '#af402f'], [0.35, 0.64, coral], [0.35, 0.67, '#ff926b'],
      [0.33, 0.69, coral], [0.33, 0.88, coral], [0.36, 0.89, ink], [0.36, 0.94, ink],
      [0.345, 0.96, '#607478'], [0.32, 0.96, ink], [0.31, 0.93, '#a24432'], [0, 0.93, coral],
    ])
    shape(shell, '#ffffff', 0, 0, 0)
    shell.dispose()
    tube(steel, 0.16, 0.938, 0, 0.074, 0.082, 0.022)
    tube(ink, 0.16, 0.95, 0, 0.047, 0.047, 0.019, 0, 0, 0, 6)
  })
  const knockableRigs = []
  for (const kind of ['cone', 'barrel']) {
    const items = interactions.state.knockables.filter(k => k.kind === kind)
    if (!items.length) continue
    const prop = kind === 'cone' ? coneTemplate() : barrelTemplate()
    const batch = new THREE.InstancedMesh(prop.geometry, prop.material, items.length)
    batch.name = prop.name
    batch.castShadow = batch.receiveShadow = true
    root.add(batch)
    disposables.push(batch)
    knockableRigs.push({ items, batch, radius: kind === 'cone' ? 0.28 : 0.36, moving: true })
  }

  // 7. Pushable Rolling Toys
  const toyRigs = interactions.state.toys.map(t => {
    let mesh
    if (t.kind === 'ball') {
      mesh = stripedBall(t.radius)
    } else if (t.kind === 'hay') {
      mesh = createPaintedProp('Rolling hay bale', ({ tube }) => {
        tube(straw('#d8ab54'), 0, 0, 0, t.radius, t.radius, 1.35, 0, 0, Math.PI / 2, 20)
        tube(straw('#ce9849'), 0, 0, 0, t.radius * 0.88, t.radius * 0.88, 1.37, 0, 0, Math.PI / 2, 20)
        for (const x of [-0.38, 0.38]) tube(fabric('#8f6841'), x, 0, 0, t.radius + 0.014, t.radius + 0.014, 0.061, 0, 0, Math.PI / 2, 20)
      })
    } else if (t.kind === 'spool') {
      mesh = createPaintedProp('Wooden cable spool', ({ tube }) => {
        tube(cable('#c97f42'), 0, 0, 0, t.radius * 0.62, t.radius * 0.62, 1.0, 0, 0, Math.PI / 2, 14)
        for (const x of [-0.46, 0.46]) {
          tube(plank, x, 0, 0, t.radius, t.radius, 0.12, 0, 0, Math.PI / 2, 16)
          tube(steel, x, 0, 0, 0.225, 0.225, 0.144, 0, 0, Math.PI / 2, 12)
          tube(ink, x, 0, 0, 0.136, 0.136, 0.15, 0, 0, Math.PI / 2)
          for (let i = 0; i < 6; i++) {
            const a = i * TAU / 6
            tube(steel, x, 0.4 * Math.cos(a), 0.4 * Math.sin(a), 0.041, 0.041, 0.148, 0, 0, Math.PI / 2, 6)
          }
        }
      })
    } else {
      mesh = createPaintedProp('Giant snowball', ({ stone }) => {
        stone('#eef4f6', 0, 0, 0, t.radius, t.radius * 0.96, t.radius, 0.5)
        stone('#dbe7ec', 0.12, 0.08, -0.05, t.radius * 0.92, t.radius * 0.88, t.radius * 0.94, 1.8)
      })
    }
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
      addProp('Carousel deck', 0, 0, ({ tube, box }) => {
        tube(teal, 0, 0.18, 0, 3.65, 3.85, 0.36, 0, 0, 0, 32)
        tube(metal(gold), 0, 0.32, 0, 3.73, 3.76, 0.08, 0, 0, 0, 32)
        tube(timber('#f5ca91'), 0, 0.4, 0, 3.56, 3.64, 0.12, 0, 0, 0, 32)
        tube(teal, 0, 2.63, 0, 0.7, 0.7, 4.4, 0, 0, 0, 12)
        for (const y of [0.61, 4.38]) {
          tube(coral, 0, y, 0, 0.85, 0.85, 0.3)
          tube(metal(gold), 0, y, 0, 0.88, 0.88, 0.095)
        }
        for (let i = 0; i < 12; i++) {
          const a = i * TAU / 12
          box(cream, 0.69 * Math.cos(a), 2.5, 0.69 * Math.sin(a), 0.12, 3.52, 0.09, 0, -a)
        }
      }, 0, g, l.id)
      const spinner = new THREE.Group()
      g.add(spinner)
      // Striped canopy roof
      addProp('Carousel canopy', 0, 0, ({ box, tube, face, globe }) => {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU
          const pA = [3.7 * Math.cos(a), 4.4, 3.7 * Math.sin(a)]
          const pB = [3.7 * Math.cos(b), 4.4, 3.7 * Math.sin(b)]
          const tint = i % 2 ? coral : cream
          face(fabric(tint), [0, 6.0, 0], pB, pA)
          face(fabric(tint), [0, 6.0, 0], pA, pB)
          const mid = (a + b) / 2
          box(teal, 3.55 * Math.cos(mid), 4.26, 3.55 * Math.sin(mid), 0.11, 0.33, 1.91, 0, -mid)
          box(gold, 3.56 * Math.cos(mid), 4.1, 3.56 * Math.sin(mid), 0.13, 0.067, 1.91, 0, -mid)
          globe(cream, 3.63 * Math.cos(mid), 4.27, 3.63 * Math.sin(mid), 0.11, 0.11, 0.11)
          // The six poles turn with the roof. Only the horses move independently.
          if (i % 2 === 0) {
            const x = 2.35 * Math.cos(a), z = 2.35 * Math.sin(a)
            tube(metal(gold), x, 2.6, z, 0.055, 0.055, 4.45, 0, 0, 0, 8)
            for (const y of [0.54, 4.72]) tube(metal(gold), x, y, z, 0.125, 0.125, 0.16, 0, 0, 0, 8)
          }
        }
        tube(teal, 0, 4.73, 0, 2.57, 2.6, 0.17, 0, 0, 0, 24)
        tube(gold, 0, 6.35, 0, 0.06, 0.12, 0.75)
        globe(coral, 0, 6.82, 0, 0.25, 0.25, 0.25)
      }, 0, spinner, l.id)
      // 6 painted bobbing carousel horses on brass poles
      const horseColors = ['#f5e3bf', '#d97659', '#6eb4b1', '#f3c15b', '#e7d6c1', '#c78360']
      const horses = horseColors.map((tint, i) => {
        const a = (i / 6) * TAU
        const pole = new THREE.Group()
        pole.position.set(2.35 * Math.cos(a), 0, 2.35 * Math.sin(a))
        pole.rotation.y = Math.PI - a
        spinner.add(pole)
        const horse = addProp('Carousel horse', 0, 0, ({ box, globe, tube }) => {
          const mane = '#653e38'
          globe(tint, 0, 0, 0, 0.235, 0.26, 0.55)
          globe(i % 2 ? teal : coral, 0, 0.12, -0.05, 0.244, 0.174, 0.285)
          globe(mane, 0, 0.3, -0.05, 0.2, 0.065, 0.225)
          tube(tint, 0, 0.32, 0.38, 0.146, 0.22, 0.6, 0.38, 0, 0, 8)
          globe(mane, 0, 0.44, 0.277, 0.113, 0.31, 0.103, 0.42)
          globe(mane, 0, -0.085, -0.55, 0.095, 0.32, 0.11, 0.52)
          globe(tint, 0, 0.6, 0.55, 0.178, 0.18, 0.26, 0.28)
          globe(cream, 0, 0.54, 0.74, 0.134, 0.115, 0.14)
          for (const side of [-1, 1]) {
            tube(tint, side * 0.1, 0.78, 0.47, 0.014, 0.068, 0.19, -0.21, 0, -side * 0.19, 6)
            globe(ink, side * 0.154, 0.642, 0.616, 0.028, 0.042, 0.04)
            for (const end of [-1, 1]) {
              const pitch = end * (0.32 + side * 0.29)
              box(tint, side * 0.132, -0.287, end * 0.369, 0.114, 0.422, 0.125, -pitch)
              box(mane, side * 0.132, -0.287 - 0.22 * Math.cos(pitch),
                end * 0.369 + 0.22 * Math.sin(pitch), 0.13, 0.105, 0.158, -pitch)
            }
          }
        }, 0, pole, l.id)
        horse.position.y = 1.65
        return horse
      })
      landmarkRigs.push({ data: l, spinner, horses, angle: 0 })
    } else if (l.kind === 'fountain') {
      const g = new THREE.Group()
      g.position.set(l.x, 0, l.z)
      root.add(g)
      addProp('Town square fountain', 0, 0, ({ tube, hoop }) => {
        tube(mineral('#c7beab'), 0, 0.4, 0, 2.65, 2.85, 0.8, 0, 0, 0, 20)
        tube('#5bc1cb', 0, 0.68, 0, 2.35, 2.35, 0.18, 0, 0, 0, 20)
        hoop(mineral('#ded6c3'), 0, 0.82, 0, 2.52, 0.18, Math.PI / 2)
        tube(mineral('#c2b9a5'), 0, 1.35, 0, 0.45, 0.62, 1.35, 0, 0, 0, 14)
        tube(mineral('#d3cbb8'), 0, 2.02, 0, 1.35, 0.55, 0.36, 0, 0, 0, 16)
        tube('#6ed0d8', 0, 2.18, 0, 1.15, 1.15, 0.08, 0, 0, 0, 16)
        tube(gold, 0, 2.55, 0, 0.12, 0.18, 0.68, 0, 0, 0, 10)
      }, 0, g, l.id)
      // Animated fountain water droplets
      const dropGeo = new THREE.SphereGeometry(0.11, 8, 6)
      const dropMat = unlit(new THREE.MeshBasicMaterial({ color: '#b4f1f5' }))
      const dropCount = 32
      const drops = new THREE.InstancedMesh(dropGeo, dropMat, dropCount)
      drops.frustumCulled = false
      g.add(drops)
      disposables.push(dropGeo, dropMat, drops)
      landmarkRigs.push({ data: l, drops, dropCount })
    } else if (l.kind === 'snowman') {
      const g = new THREE.Group()
      g.position.set(l.x, 0, l.z)
      root.add(g)
      const body = new THREE.Group()
      g.add(body)
      addProp('Jolly snowman', 0, 0, ({ globe, tube, box }) => {
        globe('#f4f8fa', 0, 0.72, 0, 0.96, 0.86, 0.96)
        globe('#f7fafb', 0, 1.66, 0, 0.72, 0.68, 0.72)
        globe('#ffffff', 0, 2.42, 0, 0.52, 0.5, 0.52)
        // Scarf & hat
        tube(fabric(coral), 0, 2.08, 0, 0.48, 0.51, 0.22, 0, 0, 0, 14)
        box(fabric(coral), 0.42, 1.82, 0.38, 0.22, 0.58, 0.12, 0.15, 0, -0.22)
        tube(ink, 0, 2.86, 0, 0.62, 0.62, 0.09, 0, 0, 0, 14)
        tube(ink, 0, 3.22, 0, 0.4, 0.44, 0.64, 0, 0, 0, 14)
        tube(gold, 0, 2.95, 0, 0.445, 0.45, 0.1, 0, 0, 0, 14)
        // Carrot nose & coal eyes/buttons
        tube('#ef7b38', 0, 2.43, 0.62, 0.02, 0.1, 0.42, Math.PI / 2)
        for (const s of [-1, 1]) globe(ink, s * 0.18, 2.55, 0.44, 0.06, 0.06, 0.05)
        for (const y of [1.45, 1.72, 1.95]) globe(ink, 0, y, 0.68, 0.065, 0.065, 0.05)
      }, 0, body, l.id)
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
        // Lily pad underneath
        addProp('Lily pad', 0, 0, ({ tube }) => {
          tube('#589457', 0, 0.025, 0, 0.54, 0.54, 0.035, 0, 0, 0, 14)
        }, 0, fg)
        const frog = addProp('Marsh frog', 0, 0, ({ globe }) => {
          globe('#6cb34f', 0, 0.18, 0, 0.26, 0.19, 0.31)
          for (const s of [-1, 1]) {
            globe('#83c85d', s * 0.13, 0.34, 0.14, 0.085, 0.085, 0.085)
            globe(ink, s * 0.14, 0.36, 0.19, 0.04, 0.04, 0.04)
            globe('#5c9d43', s * 0.22, 0.11, -0.1, 0.12, 0.1, 0.18)
          }
        }, i * 1.4, fg, l.id)
        return { frog, phaseOffset: i * 1.9 }
      })
      landmarkRigs.push({ data: l, frogs })
    } else if (l.kind === 'pigeons') {
      const birds = Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * TAU
        const bg = new THREE.Group()
        bg.position.set(l.x + Math.cos(a) * 1.6, 0, l.z + Math.sin(a) * 1.4)
        root.add(bg)
        const bird = addProp('Plaza pigeon', 0, 0, ({ globe }) => {
          globe('#8fa0a8', 0, 0.17, 0, 0.16, 0.14, 0.24)
          globe('#6c848f', 0, 0.3, 0.14, 0.095, 0.1, 0.1)
          globe(gold, 0, 0.29, 0.24, 0.04, 0.03, 0.08)
        }, a + 1, bg, l.id)
        return { bird, baseX: bg.position.x, baseZ: bg.position.z, angle: a }
      })
      landmarkRigs.push({ data: l, birds })
    } else if (l.kind === 'gazebo') {
      const g = new THREE.Group()
      g.position.set(l.x, 0, l.z)
      root.add(g)
      addProp('Marsh picnic gazebo', 0, 0, ({ tube, box, face }) => {
        tube(timber('#a8805a'), 0, 0.16, 0, 2.35, 2.5, 0.32, 0, 0, 0, 8)
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU
          tube(wood, 1.95 * Math.cos(a), 1.45, 1.95 * Math.sin(a), 0.09, 0.11, 2.5)
        }
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU, b = ((i + 1) / 6) * TAU
          const pA = [2.45 * Math.cos(a), 2.7, 2.45 * Math.sin(a)]
          const pB = [2.45 * Math.cos(b), 2.7, 2.45 * Math.sin(b)]
          face('#5d8968', [0, 3.95, 0], pB, pA)
          face('#5d8968', [0, 3.95, 0], pA, pB)
        }
        // Picnic table inside
        box(plank, 0, 0.85, 0, 1.5, 0.1, 1.1)
        box(coral, 0, 0.91, 0, 0.72, 0.02, 1.14)
      }, 0, g, l.id)
      const lantern = new THREE.Group()
      lantern.position.set(0, 2.75, 0)
      g.add(lantern)
      addProp('Gazebo hanging lantern', 0, 0, ({ tube, globe }) => {
        tube(ink, 0, -0.18, 0, 0.025, 0.025, 0.36)
        globe('#ffe070', 0, -0.45, 0, 0.22, 0.28, 0.22)
      }, 0, lantern)
      landmarkRigs.push({ data: l, group: g, lantern })
    } else if (l.kind === 'seagulls' && levelId === 'sandpit') {
      // Circling coastal seagulls visible over Sunwheel Pier & boardwalk
      const gulls = Array.from({ length: 5 }, (_, i) => {
        const gg = new THREE.Group()
        root.add(gg)
        const leftWing = addProp('Seagull left wing', 0, 0, ({ box }) => {
          box(cream, -0.34, 0, 0, 0.62, 0.05, 0.18, 0, 0, 0.18)
          box('#6b7f82', -0.68, 0.02, -0.02, 0.24, 0.04, 0.13, 0, 0, -0.2)
        }, 0, gg, l.id)
        const rightWing = addProp('Seagull right wing', 0, 0, ({ box }) => {
          box(cream, 0.34, 0, 0, 0.62, 0.05, 0.18, 0, 0, -0.18)
          box('#6b7f82', 0.68, 0.02, -0.02, 0.24, 0.04, 0.13, 0, 0, 0.2)
        }, 0, gg, l.id)
        leftWing.castShadow = rightWing.castShadow = false
        return { group: gg, leftWing, rightWing, cx: l.x + (i - 2) * 5.2, cz: l.z + (i % 2 ? 4 : -4), h: 6.2 + (i % 3) * 1.4, phase: i * 1.35 }
      })
      landmarkRigs.push({ data: l, gulls })
    } else if (l.kind === 'firestation') {
      const g = new THREE.Group()
      g.position.set(l.x, 0, l.z)
      g.rotation.y = Math.PI / 2
      root.add(g)
      addProp('Airport fire station', 0, 0, ({ box, tube }) => {
        box(brick('#c95848'), 0, 1.75, 0, 4.6, 3.5, 3.8)
        box(cream, 0, 3.6, 0, 4.88, 0.26, 4.1)
        box('#4a626a', 0, 1.35, 1.94, 3.1, 2.45, 0.08)
        for (let k = 0; k < 5; k++) box(cream, 0, 0.4 + k * 0.48, 1.99, 2.95, 0.12, 0.04)
        box(gold, 0, 2.95, 1.94, 3.6, 0.28, 0.1)
      }, 0, g, l.id)
      const beacon = addProp('Fire station roof beacon', 0, 0, ({ globe }) => {
        globe('#ff5b3a', 0, 3.98, 0.8, 0.34, 0.34, 0.34)
      }, 0, g)
      landmarkRigs.push({ data: l, beacon })
    }
  }

  // 9. Ambient world life:
  //    - Summit Pass falling snow flurries
  //    - Willow Marsh fluttering dragonflies
  //    - Skylark Airport circling overhead prop plane
  let snowMesh = null, snowSeeds = null
  if (levelId === 'bridge') {
    const count = 140
    const geo = new THREE.OctahedronGeometry(0.08, 0)
    const mat = unlit(new THREE.MeshBasicMaterial({ color: '#ffffff' }))
    snowMesh = new THREE.InstancedMesh(geo, mat, count)
    snowMesh.frustumCulled = false
    root.add(snowMesh)
    disposables.push(geo, mat, snowMesh)
    snowSeeds = Array.from({ length: count }, (_, i) => ({
      x: ((i * 37) % 104) - 52,
      z: ((i * 53) % 86) - 48,
      y: ((i * 19) % 14) + 1,
      speed: 0.9 + (i % 5) * 0.24,
      drift: i * 1.7,
    }))
  }

  let dragonflies = null
  if (levelId === 'pond') {
    dragonflies = Array.from({ length: 10 }, (_, i) => {
      const df = addProp('Marsh butterfly', 0, 0, ({ box }) => {
        box(i % 2 ? '#ffd25a' : '#7ae2dd', -0.11, 0, 0, 0.18, 0.02, 0.14)
        box(i % 2 ? '#ffd25a' : '#7ae2dd', 0.11, 0, 0, 0.18, 0.02, 0.14)
      })
      df.castShadow = false
      return { mesh: df, cx: -28 + (i % 5) * 18, cz: -36 + Math.floor(i / 5) * 44, phase: i * 1.3 }
    })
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
    disposables.push(geo, mat)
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
      needle.rotation.z = Math.PI * 0.85 - fraction * Math.PI * 1.35
      greenLamp.visible = data.occupied
    }

    // Musical Xylophones
    for (const { data, keys } of xyloRigs) {
      for (let i = 0; i < keys.length; i++) {
        keys[i].position.y = -0.048 * data.keyStates[i].press
      }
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
      mesh.rotation.set(data.rollX, 0, data.rollZ)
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
          const r = u * (1.85 * (0.75 + 0.25 * (i % 3)))
          const h = 2.65 + (2.4 * geyser) * u - 3.6 * u * u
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
        rig.birds.forEach((b, i) => {
          if (data.excited > 0) {
            const lift = Math.sin(Math.min(1, data.excited / 3.2) * Math.PI) * 3.8
            const orbit = time * 2.4 + b.angle
            b.bird.position.set(Math.cos(orbit) * 2.2, lift + Math.sin(time * 14 + i) * 0.14, Math.sin(orbit) * 2.2)
            b.bird.rotation.y = -orbit
          } else {
            b.bird.position.set(0, Math.abs(Math.sin(time * 3.2 + i)) * 0.05, 0)
          }
        })
      } else if (data.kind === 'gazebo') {
        const amp = data.excited > 0 ? 0.45 : 0.07
        rig.lantern.rotation.z = Math.sin(time * (data.excited > 0 ? 7.5 : 1.8)) * amp
        rig.lantern.scale.setScalar(data.excited > 0 ? 1.25 : 1.0)
      } else if (data.kind === 'seagulls' && rig.gulls) {
        const fast = data.excited > 0
        for (const g of rig.gulls) {
          const flap = Math.sin(time * (fast ? 9.0 : 2.6) + g.phase) * (fast ? 0.56 : 0.28)
          g.leftWing.rotation.z = -flap
          g.rightWing.rotation.z = flap
          const orbit = time * (fast ? 0.95 : 0.34) + g.phase
          const r = fast ? 6.5 : 4.2
          g.group.position.set(g.cx + Math.cos(orbit) * r, g.h + Math.sin(time * (fast ? 2.8 : 0.9) + g.phase) * (fast ? 0.9 : 0.3), g.cz + Math.sin(orbit) * r)
          g.group.rotation.y = -orbit
        }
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
    if (dragonflies) {
      for (const df of dragonflies) {
        const t = time * 1.15 + df.phase
        df.mesh.position.set(
          df.cx + Math.sin(t) * 2.6,
          1.35 + Math.sin(t * 2.3) * 0.45,
          df.cz + Math.cos(t * 0.8) * 2.4,
        )
        df.mesh.rotation.y = t + Math.PI / 2
        df.mesh.rotation.z = Math.sin(time * 18 + df.phase) * 0.45
      }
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
    root.traverse(node => node.geometry?.dispose())
    for (const item of disposables) item.dispose?.()
  }

  return { root, clickables, update, dispose }
}
