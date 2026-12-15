import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Texture, Vector3 } from 'three'
import { createGame, sites, vehicles } from '../src/game.js'
import { createWorld } from '../src/world.js'
import { createVehicle } from '../src/vehicles.js'
import { createSandboxSand } from '../src/sandbox-sand.js'
import { cargoBody, siteBodies, vehicleBodies, contact, loadHeights } from '../src/collisions.js'
import { createCargo, roofSize } from '../src/cargo.js'
import { outings, createOuting, outingCue, playOuting, advanceOuting } from '../src/outings.js'
import { destinations } from '../src/destinations.js'
import * as crew from '../src/crew-site.js'
import { createWorldInteractions } from '../src/interactions.js'

const dt = 1 / 60

// Follow the hand, answering the two picture orders along the way.
function tap(game) {
  const state = game.getState()
  if (state.puzzle) game.answerPuzzle(state.puzzle, state.puzzle.target)
  else if (state.guidance === 'choose') game.select(state.suggested)
  else if (state.guidance === 'drive') {
    const ring = game.marker()
    if (ring && !state.drivingToRing) game.goTo(ring.x, ring.z)
  } else if (state.canAct) game.action()
}

function play(game, { until = s => s.complete, seconds = 400, onFrame } = {}) {
  for (let frame = 0; frame < seconds * 60; frame++) {
    const state = game.getState()
    if (until(state)) return frame / 60
    onFrame?.(state, frame)
    if (frame % 15 === 0) tap(game)
    game.tick(dt)
  }
  const s = game.getState()
  const poses = vehicles.map(t => `${t}(${game.fleet[t].x.toFixed(1)},${game.fleet[t].z.toFixed(1)},${(game.fleet[t].yaw * 180 / Math.PI).toFixed(0)})`).join(' ')
  assert.fail(`The Fire Station did not reach its goal by tapping alone: stage ${s.stage} guidance ${s.guidance} active ${s.active} busy ${s.busy} canAct ${s.canAct} ring ${JSON.stringify(game.marker())} ${poses}`)
}

function firehouse(extra = {}) {
  const scene = new Scene()
  const world = createWorld(scene, new Texture(), 'firehouse')
  const log = { contacts: [], finishes: [], cargo: null, sand: null }
  const game = createGame({
    contact: action => log.contacts.push(action),
    finish: id => log.finishes.push(id),
    cargo: items => { log.cargo = items; world.setCargo(items) },
    sand: sand => { log.sand = sand; world.setSandboxSand(sand) },
    change: state => world.setProject(state.levelId, state.builtSteps, state.complete, sites, { stage: state.stage }),
    ...extra,
  }, 'firehouse')
  return { game, world, log, scene }
}

test('the whole crew builds the Fire Station with taps alone, and each job changes the site', () => {
  const { game, world, log, scene } = firehouse()
  const used = new Set()
  const labels = new Set()
  let stage = 0, lastStage = 0
  const time = play(game, {
    onFrame(state, frame) {
      used.add(state.active)
      labels.add(state.job)
      if (state.stage !== stage) {
        stage = state.stage
        lastStage = frame
        if (stage === 4) {
          // The slab is poured the moment the driveway is done.
          assert.equal(world.groundHeight(crew.pad.x, crew.pad.z), crew.slabTopHeight)
          assert.equal(game.resultFocus, crew.padFocus)
          assert.equal(game.getState().look, true)
        }
        if (stage === 6) {
          const bricks = log.cargo.find(item => item.kind === 'bricks')
          assert.ok(bricks.consumed)
          // The pallet is gone from the world once its bricks are the walls.
          const meshes = []
          scene.traverse(o => { if (o.userData.cargoId === bricks.id) meshes.push(o) })
          assert.equal(meshes.length, 1)
          assert.equal(meshes[0].visible, false)
        }
      }
      if (!state.guidance && !state.busy && !state.complete) assert.ok(frame - lastStage < 25 * 60, 'stuck waiting at stage ' + stage)
    },
  })
  assert.ok(time < 240, 'run took ' + time + ' s')
  assert.deepEqual(log.contacts, ['dig', 'load', 'tip', 'grade', 'pickup', 'place', 'hoist', 'install'])
  assert.deepEqual([...used].sort(), [...vehicles].sort())
  assert.equal(labels.size >= 8, true)
  assert.deepEqual(log.finishes, ['firehouse'])
  const roof = log.cargo.find(item => item.kind === 'roof')
  assert.deepEqual([roof.x, roof.z, roof.y], [crew.pad.x, crew.pad.z, crew.wallTop])
  const state = game.getState()
  assert.equal(state.nextLevelId, 'free')
  // Finale: five seconds of show with the crew's beacons on, then Next.
  assert.equal(state.busy, true)
  for (const type of vehicles) assert.equal(game.fleet[type].beaconOn, true)
  assert.equal(game.resultFocus.heading !== undefined, true)
})

test('the finale cannot be interrupted and Next goes to Free Play once it is over', () => {
  const { game } = firehouse()
  play(game)
  const focus = game.resultFocus
  const active = game.getState().active
  game.select(vehicles.find(type => type !== active))
  game.steering(1, 0)
  game.action()
  game.resetVehicles()
  assert.equal(game.getState().active, active)
  assert.equal(game.resultFocus, focus)
  assert.equal(game.getState().levelId, 'firehouse')
  assert.equal(game.getState().canResetVehicles, false)
  game.steering(0, 0)
  let shown = 0
  while (game.getState().busy && shown < 600) {
    game.tick(dt)
    shown++
  }
  assert.ok(Math.abs(shown / 60 - 5) < 0.05, 'show lasted ' + shown / 60)
  assert.equal(game.crew().finaleAt !== undefined, true)
  game.action()
  assert.equal(game.getState().levelId, 'free')
})

test('the pour shot lasts 1.8 s of game time and ends on any tap', () => {
  for (const interrupt of [false, true]) {
    const { game } = firehouse()
    play(game, { until: s => s.stage === 4 })
    assert.equal(game.getState().look, true)
    const pourAt = game.crew().pourAt
    if (interrupt) {
      game.select(game.getState().suggested)
      assert.equal(game.getState().look, false)
      assert.notEqual(game.resultFocus, crew.padFocus)
    } else {
      game.setPaused(true)
      game.tick(3)
      game.setPaused(false)
      assert.equal(game.getState().look, true, 'paused time does not count')
      while (game.getState().look) game.tick(dt)
      assert.ok(Math.abs(game.crew().clock - pourAt - 1.8) < 0.02)
    }
    play(game)
  }
})

test('Reset vehicles at any step leaves the Fire Station finishable by taps', () => {
  for (let at = 0; at < 8; at++) {
    const { game } = firehouse()
    if (at) play(game, { until: s => s.stage === at && !s.busy })
    game.resetVehicles()
    play(game)
    assert.equal(game.getState().complete, true)
  }
})

test('machines parked in the way are moved aside so every job can still be done', () => {
  const seeds = Number(process.env.FIREHOUSE_FUZZ || 8)
  let random = Number(process.env.FIREHOUSE_SEED || 7)
  const rand = () => ((random = (random * 16807) % 2147483647) / 2147483647)
  const bodies = siteBodies('firehouse', createWorldInteractions('firehouse').state, sites)
  for (let seed = 0; seed < seeds; seed++) {
    const at = 1 + (seed % 7)
    const { game, log } = firehouse()
    play(game, { until: s => s.stage === at && !s.busy })
    const stock = log.cargo.filter(item => !item.carried && !item.consumed).map(cargoBody)
    const active = game.getState().active
    for (const type of vehicles) {
      if (type === game.getState().suggested || type === active) continue
      const v = game.fleet[type]
      for (let tries = 0; tries < 40; tries++) {
        const pose = { x: crew.pad.x + (rand() - 0.5) * 16, z: crew.pad.z - 2 + (rand() - 0.5) * 14, yaw: rand() * Math.PI * 2 }
        if (crew.onSlab(pose.x, pose.z, 1.5)) continue
        const test = { ...v, ...pose }
        const others = vehicles.filter(t => t !== type).flatMap(t => vehicleBodies(game.fleet[t]))
        const own = vehicleBodies(test)
        if (own.some(b => [...others, ...bodies, ...stock].some(o => contact(b, o)))) continue
        if (!crew.inYard(pose.x, pose.z)) continue
        Object.assign(v, pose)
        break
      }
    }
    // As if the child had driven them there: they hop into another cab first.
    game.select(vehicles.find(type => type !== game.getState().suggested))
    const parked = vehicles.map(t => `${t}:[${game.fleet[t].x},${game.fleet[t].z},${game.fleet[t].yaw}]`).join(' ')
    try {
      const time = play(game)
      assert.ok(time < 300, `seed ${seed} at stage ${at} took ${time} s`)
    } catch (error) {
      console.log(`seed ${seed} at stage ${at}, parked ${parked}`)
      throw error
    }
  }
})

const onSite = (game, rect) => vehicles.filter(type => vehicleBodies(game.fleet[type]).some(b => contact(b, rect)))
const rectBox = (r) => crew.rectBody(r)

test('the walls never rise around a machine left on the slab', () => {
  const { game } = firehouse()
  play(game, { until: s => s.stage === 5 && !s.busy })
  // A child keeps parking the excavator on the slab, more times than make-way trips allow.
  for (let k = 0; k < 4; k++) {
    game.select('excavator')
    Object.assign(game.fleet.excavator, { x: crew.pad.x, z: crew.pad.z, yaw: 0, speed: 0 })
    game.select('forklift')
    for (let f = 0; f < 600 && game.getState().busy; f++) game.tick(dt)
  }
  play(game, { until: s => s.stage === 6 })
  assert.deepEqual(onSite(game, rectBox(crew.footprint)), [])
  play(game)
})

test('the fire engine drives out on a clear driveway', () => {
  const { game } = firehouse()
  play(game, { until: s => s.stage === 7 && !s.busy })
  game.select('truck')
  Object.assign(game.fleet.truck, { x: crew.pad.x + 0.8, z: crew.apron.minZ + 1.2, yaw: Math.PI / 2, speed: 0 })
  play(game)
  const way = rectBox({ ...crew.apron, minZ: crew.apron.minZ - 2 })
  assert.deepEqual(onSite(game, way), [])
  assert.equal(game.resultFocus.pitch, undefined)
})

test('a machine boxed in behind the mixer is still brought to its job by taps', () => {
  const { game } = firehouse()
  play(game, { until: s => s.stage === 2 && !s.busy })
  // Found by fuzzing: the dozer left in the pocket north of the mixer, facing east.
  const parked = { excavator: [-2.5, 5.85, 7.854], truck: [-1, 1, Math.PI], dozer: [-12.389, 9.127, 1.5676], forklift: [-5.924, 1.447, 0.756], crane: [0.299, 8.568, 2.592] }
  for (const type of vehicles) Object.assign(game.fleet[type], { x: parked[type][0], z: parked[type][1], yaw: parked[type][2], speed: 0 })
  game.select('excavator')
  play(game, { seconds: 200 })
})

test('a tap trip that stalls on its first step does not leave the hand pointing for ever', () => {
  const { game } = firehouse()
  play(game, { until: s => s.stage === 1 && !s.busy })
  if (game.getState().active !== 'excavator') game.select('excavator')
  // Found by random tapping: the planner finds a route here, but the first turn clips the brick pallet.
  Object.assign(game.fleet.excavator, { x: -0.58, z: 8.75, yaw: 6.49, speed: 0 })
  play(game, { seconds: 200 })
})

test('tapping Work never stalls for ever after the make-way trips are used up', () => {
  for (const reset of [true, false]) {
    const { game } = firehouse()
    play(game, { until: s => s.stage === 1 && !s.busy })
    // The child keeps driving the truck off; each time it comes back by itself.
    for (let k = 0; k < 3; k++) {
      game.select('truck')
      game.goTo(4, -4)
      for (let f = 0; f < 240; f++) game.tick(dt)
      game.select('excavator')
      for (let f = 0; f < 900 && game.getState().busy; f++) game.tick(dt)
    }
    if (reset) game.resetVehicles()
    else Object.assign(game.fleet.truck, { x: -1.5, z: -5, yaw: Math.PI, speed: 0 })
    for (let f = 0; f < 600 && game.getState().busy; f++) game.tick(dt)
    // Found by a reviewer: from here the excavator's last turn onto the ring clipped the truck.
    Object.assign(game.fleet.excavator, { x: 4.54, z: 5.5, yaw: -Math.PI / 2, speed: 0 })
    play(game, { seconds: 200 })
  }
})

test('a machine waiting next to its ring is not sent home', () => {
  for (const stage of [4, 6, 7]) {
    const { game } = firehouse()
    play(game, { until: s => s.stage === stage && !s.busy })
    if (game.getState().guidance === 'choose') game.select(game.getState().suggested)
    for (let f = 0; f < 600 && game.getState().busy; f++) game.tick(dt)
    const ring = game.marker()
    assert.ok(ring, 'a ring at stage ' + stage)
    const v = game.fleet[game.getState().active]
    Object.assign(v, { x: ring.x + 0.8, z: ring.z, yaw: v.yaw, speed: 0 })
    for (let f = 0; f < 12 * 60; f++) {
      game.tick(dt)
      assert.ok(Math.hypot(v.x - ring.x - 0.8, v.z - ring.z) < 0.01, `${v.type} moved at stage ${stage}`)
    }
  }
})

test('machines out of the way stay put when the walls rise and the engine rolls out', () => {
  const { game } = firehouse()
  let last = Object.fromEntries(vehicles.map(type => [type, { ...game.fleet[type] }]))
  play(game, {
    until: s => s.complete && !s.busy,
    onFrame() {
      for (const type of vehicles) {
        const v = game.fleet[type], was = last[type]
        assert.ok(Math.hypot(v.x - was.x, v.z - was.z) < 0.5, `${type} jumped at stage ${game.getState().stage}`)
        last[type] = { ...v }
      }
    },
  })
})

test('the start spots do not overlap and keep clear of the mixer, the stock and the village edges', () => {
  const { game } = firehouse()
  const bodies = Object.fromEntries(vehicles.map(type => [type, vehicleBodies(game.fleet[type])]))
  for (const a of vehicles) for (const b of vehicles) {
    if (a < b) assert.ok(!bodies[a].some(x => bodies[b].some(y => contact(x, y))), `${a} touches ${b}`)
  }
  const site = siteBodies('firehouse', createWorldInteractions('firehouse').state, sites)
  for (const type of vehicles) assert.ok(!bodies[type].some(x => site.some(y => contact(x, y))), type + ' touches the site')
  for (const [x, z] of destinations.firehouse.edges) {
    for (const spot of [...Object.values(crew.homes), crew.brickStock, crew.roofStock, crew.pad, crew.mixer]) {
      assert.ok(Math.hypot(spot.x - x, spot.z - z) >= 12)
    }
  }
  for (const stop of outings.firehouse.stops) {
    for (const spot of [crew.pad, crew.roofStock, crew.brickStock, crew.homes.crane]) {
      assert.ok(Math.hypot(stop.basket.x - spot.x, stop.basket.z - spot.z) >= 8)
    }
  }
  assert.ok(outings.firehouse.roads[0][0] <= crew.yard.minX && outings.firehouse.roads[0][1] >= crew.yard.maxX)
  assert.ok(outings.firehouse.roads[0][2] <= crew.yard.minZ && outings.firehouse.roads[0][3] >= crew.yard.maxZ)
})

test('the slab replaces the sand under the building and its edge is a step', () => {
  const { game, world } = firehouse()
  assert.notEqual(world.groundHeight(crew.pad.x, crew.pad.z), crew.slabTopHeight)
  play(game, { until: s => s.stage === 4 })
  assert.equal(world.groundHeight(crew.footprint.minX + 0.05, crew.pad.z), crew.slabTopHeight)
  assert.notEqual(world.groundHeight(crew.footprint.minX - 0.3, crew.pad.z + 3), crew.slabTopHeight)
})

test('spreading keeps the dirt on the driveway and levelling keeps its volume', () => {
  const sand = createSandboxSand()
  sand.discharge?.({ x: crew.tipSpot.x, z: crew.tipSpot.z }, 2.4)
  const total = () => sand.heights.reduce((a, b) => a + b, 0)
  const before = total()
  for (let i = 0; i < 40; i++) sand.level(crew.driveway, 0.2)
  assert.ok(Math.abs(total() - before) < 1e-6 * Math.max(1, Math.abs(before)))
  let low = Infinity, high = -Infinity
  for (let x = crew.apron.minX + 0.2; x < crew.apron.maxX - 0.2; x += 0.25) {
    for (let z = crew.apron.minZ + 0.2; z < crew.apron.maxZ - 0.2; z += 0.25) {
      const h = sand.heightAt(x, z)
      low = Math.min(low, h)
      high = Math.max(high, h)
    }
  }
  assert.ok(high - low < 0.05, 'driveway uneven by ' + (high - low))
})

test('the crane lifts its empty hook clear of the roof after setting it down', () => {
  // The install berth, as the natural run ends there.
  const crane = createVehicle('crane')
  crane.root.position.set(-10.7, 0, 9.7)
  crane.root.rotation.y = Math.PI / 2
  const mount = crane.parts.cargoMount
  const ridge = crew.wallTop + roofSize.ridgeHeight
  const point = new Vector3()
  let overRoof = 0
  for (let i = 0; i <= 40; i++) {
    const t = i / 40
    crane.update({ time: 0, motion: 0, phase: 'install', progress: t, loaded: false, baseY: crew.wallTop, rigKind: 'roof', yaw: Math.PI / 2 })
    crane.root.updateMatrixWorld(true)
    mount.getWorldPosition(point)
    const above = Math.abs(point.x - crew.pad.x) < roofSize.halfWidth + 0.3 && Math.abs(point.z - crew.pad.z) < roofSize.halfDepth + 0.3
    if (above) overRoof++
    if (t >= 0.7 && above) assert.ok(point.y + 2.05 >= ridge + 0.3, `hook at ${(point.y + 2.05).toFixed(2)} m at t=${t}`)
  }
  assert.ok(overRoof > 5, 'the hook should set the roof down over the walls')
  // The span keeps its rig.
  crane.update({ time: 0, motion: 0, phase: 'idle', progress: 0, loaded: true, rigKind: 'span' })
  assert.ok(Math.abs(mount.position.y + 1.63) < 1e-9)
})

test('brick and roof loads sit inside their footprints and the roof is a red hip roof', () => {
  const roof = createCargo('roof')
  roof.geometry.computeBoundingBox()
  const box = roof.geometry.boundingBox
  assert.ok(box.max.y > 1 && box.max.y <= loadHeights.roof)
  assert.ok(box.max.x <= roofSize.halfWidth + 1e-6)
  const bricks = createCargo('bricks')
  bricks.geometry.computeBoundingBox()
  assert.ok(bricks.geometry.boundingBox.max.y <= loadHeights.bricks)
})

test('the Fire drill sprays three baskets and finishes with Fires out!', () => {
  const run = createOuting('firehouse')
  const signals = []
  const signal = name => signals.push(name)
  assert.equal(run.site.directions.length, run.site.stops.length)
  for (let i = 0; i < 3; i++) {
    const v = { ...run.target, type: 'truck' }
    playOuting(run, v, null, signal)
    assert.equal(signals.filter(s => s === 'spray').length, i, 'no spray before arriving')
    advanceOuting(run, dt, v, null, signal)
    assert.ok(run.ready)
    assert.deepEqual(outingCue(run), { text: 'Spray the fire!', button: 'Spray', icon: 'water' })
    playOuting(run, v, null, signal)
    assert.equal(signals.filter(s => s === 'spray').length, i + 1)
  }
  assert.ok(run.done)
  assert.equal(run.message, 'Fires out!')
})

test('other levels keep their own pictures and the picker keeps every cell', async () => {
  const { pictureCells } = await import('../src/menu.js').catch(() => ({}))
  if (pictureCells) {
    assert.deepEqual(pictureCells, { sandpit: [0, 0], pond: [1, 0], road: [0, 1], depot: [1, 1], bridge: [0, 2], free: [1, 2] })
  }
  const { levelNames } = await import('../src/icons.js')
  assert.deepEqual(Object.keys(levelNames), ['sandpit', 'pond', 'road', 'depot', 'bridge', 'firehouse', 'free'])
  assert.deepEqual(Object.keys(outings), ['sandpit', 'pond', 'road', 'depot', 'bridge', 'firehouse', 'free'])
})
