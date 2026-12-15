import * as THREE from 'three'
import { metal, mineral, timber } from './prop-material.js'
import { createPaintedProp as model } from './cargo.js'
import { createFireStation } from './fire-station.js'
import {
  crossingHeight, deckGrade, deckHalfWidth, depotShelter, onRoadSection,
  pavementHeight, rampRun, roadWidth, sectionLength, spanHalfLength,
} from './worksite-geometry.js'

const TAU = Math.PI * 2

// Each prop is painted once and baked into a single mesh. Switching projects
// only moves and reveals existing meshes; road segments share their geometry.
export function createProjects(scene) {
  const scenery = new THREE.Group()
  scenery.name = 'Construction projects'
  scene.add(scenery)

  function project(name) {
    const group = new THREE.Group()
    group.name = name
    group.visible = false
    scenery.add(group)
    return group
  }

  const sandpit = project('Sandbox')
  const flag = model('Sandbox flag', ({ tube, globe, flag }) => {
    tube(timber('#985f36'), -2.27, 0.85, 1.58, 0.045, 0.065, 1.7)
    globe('#efbd5d', -2.27, 1.76, 1.58, 0.085, 0.09, 0.085)
    flag(-2.27, 1.68, 1.58, 0.7, 0.41, '#ed7752')
    tube(timber('#bc9566'), -2.27, 0.09, 1.58, 0.14, 0.18, 0.18)
  })
  sandpit.add(flag)
  const castle = model('Timber sandbox with sandcastle', ({ box, globe, tube, hoop, flag }) => {
    for (const side of [-1, 1]) {
      box(timber('#a86e40'), 0, 0.17, side * 1.5, 4.52, 0.29, 0.19)
      box(timber('#d59b60'), 0, 0.34, side * 1.5, 4.52, 0.065, 0.24)
      box(timber('#af7747'), side * 2.15, 0.17, 0, 0.19, 0.29, 2.88)
      box(timber('#dba770'), side * 2.15, 0.34, 0, 0.24, 0.065, 2.88)
      for (const z of [-1.5, 1.5]) {
        box(timber('#d8a56a'), side * 2.15, 0.23, z, 0.34, 0.39, 0.33)
        box(timber('#e2bd82'), side * 2.15, 0.43, z, 0.39, 0.055, 0.38)
        tube(metal('#7f6851'), side * 2.15, 0.465, z, 0.036, 0.036, 0.016)
      }
    }
    const castleX = -0.48,
      castleZ = 0.4
    box(mineral('#e6b570'), castleX, 0.45, castleZ, 1.27, 0.76, 0.95)
    box(mineral('#efc58a'), castleX, 0.86, castleZ, 1.32, 0.11, 0.99)
    box('#956837', castleX, 0.36, castleZ - 0.485, 0.31, 0.4, 0.038)
    globe('#956837', castleX, 0.55, castleZ - 0.5, 0.156, 0.155, 0.02)
    for (const x of [-0.54, 0.54])
      for (const z of [-0.39, 0.39]) {
        tube(mineral('#e6b369'), castleX + x, 0.58, castleZ + z, 0.255, 0.34, 0.93)
        tube(mineral('#f0c687'), castleX + x, 1.04, castleZ + z, 0.32, 0.28, 0.13)
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU
          box(
            mineral('#e9bc76'),
            castleX + x + 0.218 * Math.cos(a),
            1.16,
            castleZ + z + 0.218 * Math.sin(a),
            0.145,
            0.2,
            0.14,
            0,
            -a,
          )
        }
      }
    tube(mineral('#db9c57'), castleX, 1.1, castleZ, 0.23, 0.27, 0.54)
    tube(mineral('#e9b46b'), castleX, 1.51, castleZ, 0.025, 0.32, 0.32)
    tube(timber('#906540'), castleX, 1.81, castleZ, 0.027, 0.029, 0.44)
    flag(castleX, 2.02, castleZ, 0.43, 0.24, '#ed674b')
    // A hollow coral pail with a curved handle, beside a child's blue spade.
    const bx = 1.12,
      bz = 0.22
    tube('#e56849', bx, 0.32, bz, 0.33, 0.23, 0.48)
    tube('#ff966c', bx, 0.57, bz, 0.355, 0.355, 0.065)
    tube('#963e33', bx, 0.608, bz, 0.281, 0.281, 0.012)
    hoop('#f9c84e', bx, 0.57, bz, 0.313, 0.033, 0, 0, 0, Math.PI)
    box('#2f9295', 1.33, 0.27, -0.46, 0.21, 0.34, 0.075, -0.12, 0, -0.32)
    box(timber('#d3a76a'), 1.45, 0.54, -0.46, 0.062, 0.46, 0.057, 0, 0, -0.32)
    hoop('#37a3a1', 1.54, 0.78, -0.46, 0.084, 0.027, 0, 0, -0.32)
  })
  sandpit.add(castle)

  const pond = project('Duck pond')
  const rim = model('Pond stones and reeds', ({ stone, tube, globe }) => {
    const colors = ['#aca593', '#bda98b', '#9caaa0', '#c7b499']
    for (let i = 0; i < 14; i++) {
      const a = (i * TAU) / 14 + 0.1
      const r = 2.06 + 0.075 * Math.sin(i * 2.8)
      const size = 0.14 + 0.095 * Math.abs(Math.sin(i * 1.4))
      stone(colors[i % 4], Math.cos(a) * r, 0.06, Math.sin(a) * r, size * 1.31, size * 0.72, size, i)
    }
    for (const [x, z] of [
      [-1.68, 1.35],
      [1.55, 1.58],
    ]) {
      for (let i = 0; i < 6; i++) {
        const a = i * 2.36,
          dx = 0.18 * Math.cos(a),
          dz = 0.17 * Math.sin(a)
        const height = 0.55 + 0.19 * Math.sin(i * 1.6)
        tube(
          '#698752',
          x + dx,
          height * 0.49,
          z + dz,
          0.018,
          0.027,
          height,
          0.075 * Math.sin(a),
          0,
          0.085 * Math.cos(a),
          7,
        )
        if (i % 2 === 0) globe('#8f623b', x + dx, height + 0.06, z + dz, 0.048, 0.12, 0.048)
        globe(
          i % 2 ? '#80a75e' : '#679353',
          x + dx * 1.4,
          0.22,
          z + dz * 1.5,
          0.047,
          0.25,
          0.071,
          0.38 * Math.sin(a),
          0,
          0.38 * Math.cos(a),
        )
      }
    }
  })
  pond.add(rim)
  const pool = model('Spring water', ({ tube, hoop, globe }) => {
    // A submerged disk reaches behind the existing pit wall, giving the
    // water an actual shoreline at whichever depth the spring was dug.
    tube('#41b9c9', 0, -0.18, 0, 2.31, 2.31, 0.07, 0, 0, 0, 48)
    for (const [x, z, r] of [
      [-0.1, 0.03, 0.87],
      [0.06, -0.05, 1.35],
    ]) {
      hoop('#91ddd9', x, -0.135, z, r, 0.012, Math.PI / 2, 0, 0.33, r > 1 ? 1.86 : 2.62)
    }
    for (const [x, z, s] of [
      [-0.84, 0.74, 0.19],
      [-1.02, 0.52, 0.11],
      [1.2, -0.44, 0.14],
    ]) {
      globe('#79a66b', x, -0.129, z, s, 0.018, s * 0.82)
    }
  })
  pond.add(pool)
  const duck = model('Rubber duck', ({ globe }) => {
    const yellow = '#ffcf3b',
      light = '#ffdd52'
    globe(yellow, 0, 0.26, 0, 0.44, 0.28, 0.56)
    globe(light, 0, 0.62, 0.27, 0.31, 0.31, 0.3)
    globe('#edb22e', 0, 0.26, -0.46, 0.255, 0.17, 0.255, -0.38)
    globe('#ffc43a', 0, 0.42, -0.5, 0.17, 0.18, 0.22, -0.48)
    for (const side of [-1, 1]) {
      globe(light, side * 0.35, 0.31, -0.025, 0.115, 0.15, 0.28, -0.2)
      globe('#283e47', side * 0.235, 0.68, 0.432, 0.055, 0.061, 0.041)
      globe('#fff7d9', side * 0.254, 0.705, 0.465, 0.017, 0.019, 0.016)
    }
    globe('#ea8035', 0, 0.532, 0.526, 0.18, 0.066, 0.176)
    globe('#f89b42', 0, 0.577, 0.54, 0.183, 0.067, 0.187)
    for (const side of [-1, 1]) globe('#c87939', side * 0.071, 0.635, 0.582, 0.016, 0.009, 0.025)
  })
  pond.add(duck)

  const road = project('City road')
  const unfinished = model('Chalk guides and gravel', ({ box, stone }) => {
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        box('#f6e8c5', side * 1.54, 0.018, -1.23 + i * 0.81, 0.095, 0.02, 0.49)
      }
    stone('#8c8c82', 0, 0.014, 0, 0.94, 0.46, 0.71)
    const gravel = ['#a7a597', '#858980', '#b6a992', '#9c9b8e']
    for (let i = 0; i < 43; i++) {
      const angle = i * 2.4,
        radius = Math.sqrt((i + 0.5) / 43) * 1.12
      const size = 0.083 + 0.069 * Math.abs(Math.sin(i * 1.3))
      const x = Math.cos(angle) * radius * 0.95,
        z = Math.sin(angle) * radius * 0.71
      const y = 0.017 + 0.45 * Math.sqrt(Math.max(0, 1 - radius * radius)) + size * 0.2
      stone(gravel[i % 4], x, y, z, size * 1.47, size * 0.74, size, angle)
    }
  })
  const pavement = model('Freshly paved road with lane markings', ({ box }) => {
    box(mineral('#746f62'), 0, 0.054, 0, 3.55, 0.105, sectionLength)
    box(mineral('#4f6269'), 0, pavementHeight - 0.037, 0, roadWidth, 0.074, sectionLength)
    for (const x of [-1.42, 1.42]) box('#f3e7c7', x, 0.162, 0, 0.082, 0.014, sectionLength)
    box('#f7cd6b', 0, 0.164, 0, 0.105, 0.017, 1.23)
  })
  const sections = Array.from({ length: 3 }, (_, i) => {
    const segment = new THREE.Group()
    const gravel = i === 0 ? unfinished : unfinished.clone(),
      asphalt = i === 0 ? pavement : pavement.clone()
    segment.add(gravel, asphalt)
    road.add(segment)
    return { segment, gravel, asphalt }
  })
  const roadSign = model('Road works sign', ({ box, tube }) => {
    tube(timber('#8e7155'), 1.99, 0.64, 0.76, 0.045, 0.056, 1.28)
    box('#51626a', 1.99, 1.38, 0.76, 0.61, 0.61, 0.095, 0, 0, Math.PI / 4)
    for (const face of [-1, 1]) {
      box('#f8c34a', 1.99, 1.38, 0.76 + 0.062 * face, 0.53, 0.53, 0.036, 0, 0, Math.PI / 4)
      for (const d of [-1, 1]) {
        box('#48545a', 1.99 + d * 0.091, 1.38, 0.76 + 0.085 * face, 0.037, 0.315, 0.019, 0, 0, d * 0.12)
      }
      box('#48545a', 1.99, 1.38, 0.76 + 0.088 * face, 0.024, 0.102, 0.017)
    }
  })
  road.add(roadSign)

  const depot = project('Supply depot')
  function loadingBay(name, tint) {
    return model(name, ({ box }) => {
      // Paint only: the machine and cargo rest directly on the yard.
      for (const x of [-1.12, 1.12])
        for (const z of [-0.9, 0.9]) {
          box(tint, x, 0.018, z * 0.76, 0.083, 0.026, 0.495)
          box(tint, x * 0.81, 0.017, z, 0.49, 0.024, 0.083)
        }
    })
  }
  const pickups = loadingBay('Stock bay corners', '#e6bc55')
  const delivery = loadingBay('Receiving bay corners', '#69aa9d')
  const depotBays = [
    { mesh: pickups, sitesKey: 'sources', index: 0 },
    { mesh: pickups.clone(), sitesKey: 'sources', index: 1 },
    { mesh: delivery, sitesKey: 'destinations', index: 0 },
    { mesh: delivery.clone(), sitesKey: 'destinations', index: 1 },
  ]
  for (const bay of depotBays) depot.add(bay.mesh)
  const shed = model('Depot shelter', ({ box, tube }) => {
    const post = timber('#ab7e51'),
      trim = timber('#e2bc84'),
      steel = metal('#4b737b')
    // The shallow open-sided shed sits behind the receiving bays, leaving
    // both bays accessible from either side with no roof over the driver.
    for (const x of [-2.3, 2.3])
      for (const z of [-0.7, 0.7]) {
        box(mineral('#9c9886'), x, 0.13, z, 0.44, 0.26, 0.43)
        box(post, x, 1.26, z, 0.18, 2.27, 0.18)
      }
    for (const x of [-2.3, 2.3]) box(trim, x, 2.35, 0, 0.23, 0.22, 1.69)
    for (const z of [-0.73, 0.73]) box(trim, 0, 2.38, z, 4.9, 0.2, 0.18)
    box('#537b80', 0, 2.58, 0, 5.25, 0.17, 2.12, -0.06)
    for (let i = 0; i < 18; i++) box('#729297', -2.46 + i * 0.29, 2.69, 0, 0.053, 0.066, 2.12, -0.06)
    box('#5a8690', 0, 1.25, 0.755, 4.5, 2.08, 0.14)
    for (let i = 0; i < 12; i++) box('#6f9297', -2.1 + i * 0.38, 1.25, 0.671, 0.044, 2.06, 0.042)
    box(steel, 0, 1.82, 0.38, 4.64, 0.11, 0.73)
    box(timber('#bd9361'), 0, 0.66, 0.33, 4.64, 0.115, 0.85)
    for (const x of [-1.48, -0.97, 0.94, 1.44]) {
      box(timber('#bc8d57'), x, 0.88, 0.31, 0.43, 0.33, 0.41)
      box(timber('#e0b577'), x, 1.06, 0.31, 0.45, 0.06, 0.43)
    }
    for (const x of [-2.32, 2.32]) {
      tube('#dd9a53', x, 0.51, -0.76, 0.102, 0.107, 1.02)
      tube('#f2d69f', x, 0.73, -0.76, 0.106, 0.106, 0.17)
    }
    // A package pictogram identifies the depot even across the yard.
    box('#e7c283', 0, 2.31, -0.862, 0.74, 0.58, 0.09)
    box('#b8844d', 0, 2.32, -0.919, 0.4, 0.34, 0.031)
    box('#64a19b', 0, 2.32, -0.946, 0.081, 0.345, 0.028)
  })
  depot.add(shed)

  const bridge = project('Bridge crossing')
  const crossing = model('Water and bridge abutments', ({ box, stone, tube, hoop, ramp }) => {
    tube('#56b8be', 0, -0.327, 0, 2.31, 2.31, 0.062, 0, 0, 0, 48)
    for (const [x, z, r, a] of [
      [-0.23, 1.13, 0.37, 1.98],
      [0.31, -1.23, 0.49, 2.73],
      [-0.9, 0.42, 0.25, 1.75],
    ]) {
      hoop('#9edbd4', x, -0.285, z, r, 0.012, Math.PI / 2, 0, 0.31, a)
    }
    for (const sign of [-1, 1]) {
      const px = sign * 2.235
      box(mineral('#a2947e'), px, 0.115, 0, 0.62, 0.49, deckHalfWidth * 2)
      box(mineral('#bcb59c'), px, 0.345, 0, 0.71, 0.12, deckHalfWidth * 2)
      for (const z of [-0.79, 0.79]) box(metal('#566667'), px, 0.4325, z, 0.44, 0.055, 0.35)
      // Tapered wing walls and a timber approach meet the deck at exactly
      // the same height as the shared prefab's road surface.
      const x = sign * (spanHalfLength + rampRun * 0.5)
      ramp(timber('#c59c6d'), x, 0, rampRun, deckGrade, deckHalfWidth * 2, sign)
      const angle = Math.atan2(deckGrade, rampRun),
        topLength = Math.hypot(deckGrade, rampRun)
      for (let i = 0; i < 5; i++) {
        const f = (i + 0.5) / 5
        box(
          timber(i % 2 ? '#deb780' : '#d6aa74'),
          sign * (spanHalfLength + rampRun * f),
          deckGrade * (1 - f) + 0.003,
          0,
          topLength / 5 - 0.013,
          0.012,
          deckHalfWidth * 2,
          0,
          0,
          -sign * angle,
        )
      }
      for (const z of [-deckHalfWidth, deckHalfWidth]) {
        ramp(mineral('#ab9c82'), x, z, rampRun, deckGrade * 0.79, 0.105, sign)
      }
    }
    // Rock and grass at the open sides of the creek frame the water.
    for (let i = 0; i < 9; i++) {
      const sign = i % 2 ? 1 : -1,
        x = 0.83 * Math.sin(i * 2.8),
        z = sign * (1.97 + 0.1 * Math.cos(i))
      const size = 0.13 + 0.072 * Math.abs(Math.sin(i * 1.1))
      stone(['#a0a997', '#b8ac95', '#9f9e89'][i % 3], x, 0.051, z, size * 1.6, size * 0.75, size, i)
      if (i % 3 === 0) {
        tube('#7f975b', x + 0.19, 0.18, z, 0.016, 0.042, 0.38, 0.16, 0, 0.13, 6)
        tube('#90a36a', x + 0.27, 0.14, z + 0.09, 0.009, 0.04, 0.32, -0.16, 0, -0.2, 6)
      }
    }
  })
  bridge.add(crossing)
  const sleepers = model('Bridge staging sleepers', ({ box }) => {
    for (const x of [-1.52, 1.52]) {
      box(timber('#a57d54'), x, 0.09, 0, 0.27, 0.18, deckHalfWidth * 2 + 0.08)
      for (const z of [-0.77 * deckHalfWidth, 0.77 * deckHalfWidth]) box(metal('#7e7360'), x, 0.137, z, 0.276, 0.083, 0.067)
    }
  })
  bridge.add(sleepers)
  const firehouse = createFireStation()
  scenery.add(firehouse.root)
  let spanInstalled = false
  // The Fire Station's slab stands on the level's sand, so the world asks
  // for it before the sand surface.
  function slabHeight(x, z) {
    return firehouse.groundHeight(x, z)
  }
  function groundHeight(x, z) {
    if (road.visible) {
      for (const { asphalt, segment } of sections) {
        if (asphalt.visible && onRoadSection(x, z, segment.position)) return pavementHeight
      }
    }
    if (!bridge.visible) return undefined
    return crossingHeight(x, z, crossing.position, spanInstalled)
  }

  function setProject(levelId, stage = 0, complete = false, sites, progress) {
    firehouse.setProject(levelId === 'firehouse', progress?.stage ?? stage, stage, complete)
    sandpit.visible = levelId === 'sandpit'
    pond.visible = levelId === 'pond'
    road.visible = levelId === 'road'
    depot.visible = levelId === 'depot'
    bridge.visible = levelId === 'bridge'
    spanInstalled = bridge.visible && complete
    if (sandpit.visible) {
      sandpit.position.set(sites.sandpit.x, 0, sites.sandpit.z)
      castle.visible = complete
    } else if (pond.visible) {
      pond.position.set(sites.pond.x, 0, sites.pond.z)
      pool.visible = duck.visible = complete
    } else if (road.visible) {
      for (let i = 0; i < sections.length; i++) {
        const { segment, gravel, asphalt } = sections[i],
          site = sites.road[i]
        segment.position.set(site.x, 0, site.z)
        asphalt.visible = complete || i < stage
        gravel.visible = !asphalt.visible
      }
      const end = sites.road[sites.road.length - 1]
      roadSign.position.set(end.x, 0, end.z)
    } else if (depot.visible) {
      for (const bay of depotBays) {
        const site = sites.depot[bay.sitesKey][bay.index]
        bay.mesh.position.set(site.x, 0, site.z)
      }
      const shelter = depotShelter(sites.depot.destinations)
      shed.position.set(shelter.x, 0, shelter.z)
    } else if (bridge.visible) {
      const { source, destination } = sites.bridge
      sleepers.position.set(source.x, 0, source.z)
      crossing.position.set(destination.x, 0, destination.z)
    }
  }
  function update(time, crew, heightAt) {
    firehouse.update(time, crew, heightAt)
    if (!pond.visible || !duck.visible) return
    duck.position.set(
      -0.42 + Math.sin(time * 0.49) * 0.3,
      -0.13 + Math.sin(time * 1.75) * 0.028,
      0.22 + Math.cos(time * 0.49) * 0.23,
    )
    duck.rotation.set(
      Math.sin(time * 1.53) * 0.035,
      3.52 + Math.sin(time * 0.49) * 0.42,
      Math.sin(time * 1.62) * 0.055,
    )
  }
  return { setProject, update, groundHeight, slabHeight }
}
