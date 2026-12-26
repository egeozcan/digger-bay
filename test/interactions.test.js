import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Texture } from 'three'
import { createGame } from '../src/game.js'
import { createWorld } from '../src/world.js'
import { inDistrict } from '../src/outings.js'
import { vehicleWeights, worldConfigs } from '../src/interactions.js'
import { explorerIcon } from '../src/explorer-icons.js'
import { flipSignArrow } from '../src/interactive-props.js'
import { icons } from '../src/icons.js'

test('every attraction has a recognisable picture in the explorer', () => {
  for (const id of Object.keys(worldConfigs)) {
    const game = createGame({}, id)
    for (const item of game.interactions.getExplorerItems()) {
      assert.notEqual(explorerIcon(item.icon), icons.star, item.label)
    }
  }
})

test('every world expands its drivable map to reach its new interactive areas', () => {
  const expandedPoints = {
    free: [[29.5, -2.8], [-27.5, -1.5], [-26, -8.5]],
    sandpit: [[20.5, 3.5], [20.5, -16.5], [-1, -18.5]],
    pond: [[21.5, 2.5], [16.5, -2.5], [1, -20.5]],
    road: [[27.5, 6.5], [27.5, -5.5], [12.5, -25.5]],
    depot: [[-24.5, 3.0], [-24.5, -8.5], [15.5, -21.5]],
    bridge: [[26.5, -6.5], [21.0, 2.0], [5.5, -19.5]],
  }
  for (const [id, points] of Object.entries(expandedPoints)) {
    for (const [x, z] of points) {
      assert.ok(inDistrict(id, x, z), `${id} should allow driving to (${x}, ${z})`)
    }
  }
})

test('weighbridge measures machine weight accurately and adds cargo weight when loaded', () => {
  const toasts = []
  const game = createGame({
    interactionEffect: ev => {
      if (ev.type === 'toast') toasts.push(ev.text)
    },
  }, 'free')
  const scale = game.interactions.state.scales[0]
  game.select('forklift')
  Object.assign(game.fleet.forklift, { x: scale.x, z: scale.z, yaw: scale.yaw })
  for (let i = 0; i < 40; i++) game.tick(1 / 60)
  assert.equal(scale.weight, vehicleWeights.forklift)
  assert.ok(scale.depress > 0.04)
  assert.ok(toasts.some(t => t.includes(vehicleWeights.forklift.toFixed(1))))

  game.fleet.forklift.loaded = true
  for (let i = 0; i < 40; i++) game.tick(1 / 60)
  assert.equal(scale.weight, vehicleWeights.forklift + 2.4)
  assert.ok(toasts.at(-1).includes('Loaded!'))
})

test('vehicle wash sprays bubbles and boom gate opens smoothly on approach', () => {
  const effects = []
  const game = createGame({
    interactionEffect: ev => effects.push(ev),
  }, 'free')
  const gate = game.interactions.state.gates[0]
  const wash = game.interactions.state.washes[0]
  game.select('truck')
  Object.assign(game.fleet.truck, { x: gate.x - 2, z: gate.z, yaw: Math.PI / 2 })
  for (let i = 0; i < 60; i++) game.tick(1 / 60)
  assert.ok(gate.open > 0.85, 'boom gate should raise for approaching vehicle')
  assert.ok(effects.some(e => e.type === 'sound' && e.sound === 'gate'))

  Object.assign(game.fleet.truck, { x: wash.x, z: wash.z, yaw: Math.PI / 2 })
  for (let i = 0; i < 30; i++) game.tick(1 / 60)
  assert.ok(wash.active > 0.5)
  assert.ok(effects.some(e => e.type === 'sound' && e.sound === 'wash'))
  assert.ok(effects.some(e => e.type === 'splash'))
})

test('driving across musical xylophone planks plays sequential marimba notes', () => {
  const notes = []
  const game = createGame({
    interactionEffect: ev => {
      if (ev.type === 'marimba') notes.push(ev.note)
    },
  }, 'sandpit')
  const xylo = game.interactions.state.xylophones[0]
  game.select('truck')
  Object.assign(game.fleet.truck, { x: xylo.x, z: xylo.z - 4.2, yaw: 0 })
  game.steering(0, 1)
  for (let i = 0; i < 140; i++) game.tick(1 / 60)
  assert.ok(notes.length >= 5, `expected at least 5 xylophone notes, got ${notes.length}`)
  assert.deepEqual([...new Set(notes)], [...new Set(notes)].sort((a, b) => a - b))
})

test('knocking down all bowling cones triggers a strike and resets them upright', () => {
  const sounds = []
  const game = createGame({
    interactionEffect: ev => {
      if (ev.type === 'sound') sounds.push(ev.sound)
    },
  }, 'free')
  const cones = game.interactions.state.knockables
  assert.equal(cones.length, 6)
  game.select('dozer')
  for (const c of cones) {
    Object.assign(game.fleet.dozer, { x: c.x, z: c.z, speed: 4 })
    game.tick(1 / 60)
  }
  assert.ok(cones.every(c => c.knocked))
  assert.ok(sounds.includes('bonk'))
  assert.ok(sounds.includes('strike'))
  // Wait for auto-reset after strike celebration
  Object.assign(game.fleet.dozer, { x: 0, z: 0, speed: 0 })
  for (let i = 0; i < 240; i++) game.tick(1 / 60)
  assert.ok(cones.every(c => !c.knocked))
})

test('stunt arch ramp elevates ground height, boosts speed, and cowbell arch rings', () => {
  const sounds = []
  const game = createGame({
    interactionEffect: ev => {
      if (ev.type === 'sound') sounds.push(ev.sound)
    },
  }, 'sandpit')
  const arch = game.interactions.state.arches[0]
  assert.ok(game.interactions.groundHeight(arch.x, arch.z) > 0.35)
  assert.equal(game.interactions.groundHeight(0, 0), 0)
  game.select('truck')
  Object.assign(game.fleet.truck, { x: arch.x - 1.5, z: arch.z, yaw: Math.PI / 2 })
  game.steering(0, 1)
  for (let i = 0; i < 40; i++) game.tick(1 / 60)
  assert.ok(game.interactions.boostActive)
  assert.ok(sounds.includes('boost'))

  // Switch to Summit Pass and drive under the alpine cowbell arch
  sounds.length = 0
  game.startLevel('bridge')
  const cowbell = game.interactions.state.arches[0]
  game.select('truck')
  Object.assign(game.fleet.truck, { x: cowbell.x - 1.5, z: cowbell.z, yaw: Math.PI / 2 })
  game.steering(0, 1)
  for (let i = 0; i < 40; i++) game.tick(1 / 60)
  assert.ok(Math.abs(cowbell.swing) > 0.05)
  assert.ok(sounds.includes('cowbell'))
})

test('horn excites world landmarks and nearby parked vehicles answer with echo-honk', () => {
  const effects = []
  const game = createGame({
    interactionEffect: ev => effects.push(ev),
  }, 'road')
  const fountain = game.interactions.state.landmarks.find(l => l.kind === 'fountain')
  game.select('truck')
  Object.assign(game.fleet.truck, { x: 0, z: -20 })
  // Place excavator nearby to trigger neighbor echo-honk
  Object.assign(game.fleet.excavator, { x: 4, z: -20 })
  game.honk()
  assert.ok(fountain.excited > 3, 'fountain should erupt when honked nearby')
  assert.ok(game.interactions.state.hornWaves.length === 1)
  assert.ok(game.interactions.state.echoFlashes.has('excavator'))
  assert.ok(effects.some(e => e.type === 'echoHorn' && e.vehicleType === 'excavator'))
  assert.ok(game.getState().discoveries.found >= 1)
})

test('pushable rolling toys roll when pushed and puddle splashes when driven through', () => {
  const effects = []
  const game = createGame({
    interactionEffect: ev => effects.push(ev),
  }, 'pond')
  const puddle = game.interactions.state.puddles[0]
  const hay = game.interactions.state.toys[0]
  game.select('dozer')
  Object.assign(game.fleet.dozer, { x: puddle.x, z: puddle.z - 1.2, yaw: 0 })
  game.steering(0, 1)
  for (let i = 0; i < 30; i++) game.tick(1 / 60)
  assert.ok(effects.some(e => e.type === 'splash'))
  assert.ok(effects.some(e => e.type === 'sound' && e.sound === 'splash'))

  const startZ = hay.z
  Object.assign(game.fleet.dozer, { x: hay.x, z: hay.z - 3.0, yaw: 0 })
  game.steering(0, 1)
  for (let i = 0; i < 60; i++) game.tick(1 / 60)
  assert.ok(hay.z > startZ + 1.0, 'hay bale should roll forward when pushed')
})

test('3D interactive props mount, animate, and dispose cleanly across all six worlds', () => {
  const scene = new Scene()
  const world = createWorld(scene, new Texture())
  for (const id of Object.keys(worldConfigs)) {
    const game = createGame({
      levelStart: lvl => world.resetWorksite(lvl),
      interactions: inst => world.setInteractions(inst),
    }, id)
    world.update(1 / 60, 1.5, game.ball, game.outingScene)
    const group = scene.getObjectByName('Interactive props')
    assert.ok(group && group.children.length > 0, `${id} should mount 3D interactive props`)
    if (id === 'sandpit') {
      assert.ok(scene.getObjectByName('Seagull left wing'), 'Sunwheel Pier should render 3D seagulls')
      const ramp = scene.getObjectByName('Stunt boost ramp and arch')
      assert.ok(ramp)
      ramp.geometry.computeBoundingBox()
      const bb = ramp.geometry.boundingBox
      // Ramp must run along local Z (length ~6.2) with arch width along local X (<= 6.5), never sideways!
      assert.ok(bb.max.z - bb.min.z >= 5.5, 'stunt ramp must slope along local Z driving axis')
      assert.ok(bb.max.x - bb.min.x <= 6.8, 'stunt ramp must not protrude sideways along X')
    }
  }
})

test('driving up to local landmarks triggers proximity reaction and discovering all plays finish fanfare', () => {
  const effects = []
  const game = createGame({
    interactionEffect: ev => effects.push(ev),
  }, 'sandpit')
  const carousel = game.interactions.state.landmarks.find(l => l.kind === 'carousel')
  game.select('truck')
  Object.assign(game.fleet.truck, { x: carousel.x - 5.4, z: carousel.z, speed: 3 })
  game.tick(1 / 60)
  assert.ok(carousel.excited > 3, 'approaching carousel should excite it automatically')
  assert.ok(game.interactions.state.discoveries.has('carousel'))

  // Trigger remaining attractions to verify all-discovered fanfare
  const items = game.interactions.getExplorerItems()
  for (const item of items) {
    if (item.landmarkId) game.interactLandmark(item.landmarkId)
  }
  const xylo = game.interactions.state.xylophones[0]
  Object.assign(game.fleet.truck, { x: xylo.x, z: xylo.z, speed: 4 })
  game.tick(1 / 60)
  const scale = game.interactions.state.scales[0]
  Object.assign(game.fleet.truck, { x: scale.x, z: scale.z, speed: 0 })
  game.tick(1 / 60)
  const arch = game.interactions.state.arches[0]
  game.interactLandmark(arch.id)
  const cone = game.interactions.state.knockables[0]
  Object.assign(game.fleet.truck, { x: cone.x, z: cone.z, speed: 4 })
  game.tick(1 / 60)
  const ball = game.interactions.state.toys[0]
  Object.assign(game.fleet.truck, { x: ball.x + 3.3, z: ball.z, yaw: -Math.PI / 2, speed: 5 })
  game.steering(0, 1)
  for (let i = 0; i < 20; i++) game.tick(1 / 60)

  assert.equal(game.getState().discoveries.found, game.getState().discoveries.total)
  assert.ok(effects.some(e => e.type === 'sound' && e.sound === 'finish'))
})

test('every world provides expansive drivable room across outer regions and routes cleanly there', () => {
  const outerExploration = {
    free: [[-30, 34], [30, 34], [48, -4], [-48, -4]],
    sandpit: [[-46, 18], [50, 18], [38, -36], [-30, -34]],
    pond: [[-44, 10], [46, 18], [32, -44], [-34, -44]],
    road: [[-44, 16], [46, 16], [44, -42], [-44, -42]],
    depot: [[-48, 18], [48, 18], [46, -40], [-46, -40]],
    bridge: [[-42, 22], [44, 22], [42, -40], [-42, -40]],
  }
  for (const [id, points] of Object.entries(outerExploration)) {
    const game = createGame({}, id)
    game.select('truck')
    for (const [x, z] of points) {
      assert.ok(inDistrict(id, x, z), `${id} should include expanded point (${x}, ${z})`)
      assert.ok(game.goTo(x, z), `${id} should route cleanly to expanded point (${x}, ${z})`)
    }
  }
})

test('free play supports digging across the expanded sandbox and rolling the beach ball past the old yard edge', () => {
  const game = createGame({}, 'free')
  // Excavator can dig far north in the expanded sandy yard
  game.select('excavator')
  Object.assign(game.fleet.excavator, { x: 18, z: 24, yaw: 0 })
  assert.equal(game.getState().action, 'dig')
  assert.equal(game.getState().canAct, true)

  // Beach ball rolls cleanly beyond the old z=15.4 / x=13.4 limits
  Object.assign(game.ball, { x: 24, z: 28, vx: 6, vz: 6 })
  for (let i = 0; i < 30; i++) game.tick(1 / 60)
  assert.ok(game.ball.x > 25 && game.ball.z > 29, 'beach ball should roll freely across expanded Free Play yard')
})

test('directional trail signposts point toward their attractions from the worksite', () => {
  const targets = {
    free: {
      'WASH & SCALE': { x: 23, z: -2.8 },
      'BOWLING & RAMP': { x: -26, z: -4.5 },
    },
    sandpit: {
      'CAROUSEL & PIER': { x: 28.5, z: -5.5 },
      'BEACH RAMP': { x: -1, z: -18.5 },
    },
    pond: {
      'PUDDLES & FROGS': { x: 21.5, z: 2.5 },
      'MEADOW TRAIL': { x: 1, z: -20.5 },
    },
    road: {
      'FOUNTAIN PLAZA': { x: 0, z: -25.5 },
      'WASH & SCALE': { x: 27.5, z: 6.5 },
    },
    depot: {
      'CARGO SCALE & WASH': { x: -24.5, z: -3.0 },
      'SLALOM TAXIWAY': { x: 1, z: -22 },
    },
    bridge: {
      'COWBELL PASS': { x: 21.0, z: 2.0 },
      'SNOWMAN CLEARING': { x: -5, z: -20.5 },
    },
  }
  const scene = new Scene()
  const world = createWorld(scene, new Texture())
  for (const [id, expected] of Object.entries(targets)) {
    createGame({
      levelStart: lvl => world.resetWorksite(lvl),
      interactions: inst => world.setInteractions(inst),
    }, id)
    const group = scene.getObjectByName('Interactive props')
    const signs = group.children.filter(c => c.name.endsWith(' signpost'))
    assert.equal(signs.length, Object.keys(expected).length, `${id} should have expected signposts`)
    for (const sign of signs) {
      const label = sign.name.replace(' signpost', '')
      const key = label.replace(/[←→]/g, '').trim()
      const target = expected[key]
      assert.ok(target, `unexpected signpost "${label}" in ${id}`)
      const yaw = sign.rotation.y
      const nx = Math.sin(yaw), nz = Math.cos(yaw)
      const facingOrigin = (nx * -sign.position.x + nz * -sign.position.z) > 0
      const faceYaw = facingOrigin ? yaw : yaw + Math.PI
      const arrowDir = label.includes('→') ? 1 : -1
      const ax = Math.cos(faceYaw) * arrowDir, az = -Math.sin(faceYaw) * arrowDir
      const tx = target.x - sign.position.x, tz = target.z - sign.position.z
      const dot = (ax * tx + az * tz) / Math.hypot(tx, tz)
      assert.ok(dot > 0.1, `${id} "${label}" should point toward ${key} (dot=${dot.toFixed(2)})`)
      const reversed = flipSignArrow(label)
      assert.notEqual(reversed, label, `back face of "${label}" should flip its arrow`)
      assert.equal(flipSignArrow(reversed), label, 'flipping twice restores the original label')
    }
  }
})
