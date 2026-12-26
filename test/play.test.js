import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Scene, Texture, Vector3 } from 'three'
import { createGame, scoopDepth, sites, vehicles } from '../src/game.js'
import { craneReachOffset } from '../src/worksite-geometry.js'
import { createWorld } from '../src/world.js'
import { createSandboxSand, pitFloor, sandPatch } from '../src/sandbox-sand.js'
import { createVehicle } from '../src/vehicles.js'
import { createParticles } from '../src/presentation.js'

function driveToWork(game) {
  game.select(game.getState().suggested)
  // A parked vehicle may need to leave the receiving bay first.
  for (let i = 0; i < 900 && game.getState().busy; i++) game.tick(1 / 60)
  const ring = game.marker()
  assert.ok(ring?.parking)
  game.goTo(ring.x, ring.z)
  for (let i = 0; i < 900 && !game.getState().canAct; i++) game.tick(1 / 60)
  assert.equal(game.getState().guidance, 'ready')
  assert.equal(game.direction, null)
}

function answerIfAsked(game) {
  const { puzzle } = game.getState()
  if (puzzle && !puzzle.solved) game.answerPuzzle(puzzle, puzzle.target)
}

function finishStep(game) {
  const { stage } = game.getState()
  driveToWork(game)
  game.action()
  for (let frame = 0; frame < 60 * 18 && game.getState().stage === stage; frame++) {
    answerIfAsked(game)
    game.tick(1 / 60)
  }
  const state = game.getState()
  assert.equal(state.stage, stage + 1)
}

test('each machine keeps its rotating beacon until switched off or the project restarts', () => {
  const game = createGame({}, 'free')
  for (const type of vehicles) {
    game.select(type)
    const rig = createVehicle(type)
    assert.equal(game.getState().beaconOn, false)
    assert.equal(rig.parts.beacon.visible, false)
    game.toggleBeacon()
    rig.update({ time: 0, beaconOn: game.getState().beaconOn })
    assert.equal(rig.parts.beacon.visible, true)
    const angle = rig.parts.beacon.rotation.y
    rig.update({ time: 0.25, beaconOn: game.getState().beaconOn })
    assert.notEqual(rig.parts.beacon.rotation.y, angle)
  }
  game.select('truck')
  assert.equal(game.getState().beaconOn, true)
  game.setPaused(true)
  game.toggleBeacon()
  assert.equal(game.getState().beaconOn, true)
  game.setPaused(false)
  game.toggleBeacon()
  assert.equal(game.getState().beaconOn, false)
  assert.equal(game.fleet.excavator.beaconOn, true)
  game.startLevel('free')
  for (const type of vehicles) assert.equal(game.fleet[type].beaconOn, false)
})

test('the excavator drives around the dug pond and unloads on the bank', () => {
  const game = createGame({}, 'pond')
  finishStep(game)
  const excavator = game.fleet.excavator
  const ring = game.marker()
  assert.ok(game.onSand(ring.x, ring.z), 'the unloading ring must be on dry ground')

  function tickOnBank() {
    answerIfAsked(game)
    game.tick(1 / 60)
    // Measure from the pond center to the nearest point of the rotated track footprint.
    const dx = sites.pond.x - excavator.x, dz = sites.pond.z - excavator.z
    const c = Math.cos(excavator.yaw), s = Math.sin(excavator.yaw)
    const across = Math.max(0, Math.abs(dx * c - dz * s) - 1.43)
    const along = Math.max(0, Math.abs(dx * s + dz * c) - 1.87)
    assert.ok(Math.hypot(across, along) >= 2.2, 'both tracks must stay outside the pond')
  }

  // Tap the far bank so a straight route would cross the water.
  const farX = sites.pond.x + 1.3 * (sites.pond.x - excavator.x)
  const farZ = sites.pond.z + 1.3 * (sites.pond.z - excavator.z)
  game.goTo(farX, farZ)
  for (let i = 0; i < 900; i++) tickOnBank()
  assert.ok(Math.hypot(excavator.x - farX, excavator.z - farZ) < 0.1)
  game.goTo(ring.x, ring.z)
  for (let i = 0; i < 900 && !game.getState().canAct; i++) tickOnBank()
  assert.equal(game.getState().guidance, 'ready')
  game.action()
  for (let i = 0; i < 600 && !game.getState().complete; i++) tickOnBank()
  assert.equal(game.getState().complete, true)
  assert.equal(excavator.loaded, false)
})

function useTool(game, expectedAction) {
  assert.equal(game.getState().action, expectedAction)
  assert.ok(game.getState().canAct)
  game.action()
  assert.ok(game.getState().busy)
  for (let i = 0; i < 900 && game.getState().busy; i++) game.tick(1 / 60)
  assert.equal(game.getState().busy, false)
}

function soilVolume(sand) {
  return sand.heights.reduce((sum, height) => sum + height, 0) * sandPatch.spacing ** 2
}

test('bucket cuts follow the teeth and grading pushes the recovered volume ahead of the blade', () => {
  const sand = createSandboxSand()
  const initial = soilVolume(sand)
  const cut = { x: 0, z: -7 }, heap = { x: sandPatch.maxX - 0.6, z: 1 }
  let load = 0
  for (let i = 0; i < 5; i++) load += sand.dig(cut, Math.PI / 2, scoopDepth)
  assert.ok(Math.abs(sand.heightAt(cut.x, cut.z) - pitFloor) < 0.01)
  assert.ok(sand.heightAt(cut.x + 1.5, cut.z) < sand.heightAt(cut.x, cut.z + 1.5) - 0.1)
  assert.ok(Math.abs(soilVolume(sand) + load - initial) < 1e-5)

  sand.pile(heap, load)
  const crest = sand.heightAt(heap.x, heap.z), front = sand.heightAt(heap.x, heap.z + 2)
  assert.ok(Math.abs(soilVolume(sand) - initial) < 1e-5)
  sand.grade(heap, 0)
  assert.ok(sand.heightAt(heap.x, heap.z) < crest * 0.3)
  assert.ok(sand.heightAt(heap.x, heap.z + 2) > front + 0.1)
  assert.ok(Math.abs(soilVolume(sand) - initial) < 1e-5)
  assert.equal(sand.heightAt(sandPatch.maxX, heap.z), 0)
})

test('loose backfill slumps the same way below grade while intact banks hold a steeper face', () => {
  const trench = createSandboxSand({ stockpiles: false }), flat = createSandboxSand({ stockpiles: false })
  for (let z = -2; z <= 2; z++)
    for (let x = -2; x <= 2; x++) trench.dig({ x, z }, 0, 3)
  trench.tick(10)
  const initial = soilVolume(trench)
  for (const sand of [trench, flat]) {
    sand.pile({ x: 0, z: 0 }, 0.3, 0.36)
    const crest = sand.heightAt(0, 0)
    sand.tick(1 / 30)
    const sliding = sand.heightAt(0, 0)
    sand.tick(10)
    assert.ok(crest > sliding && sliding > sand.heightAt(0, 0))
    assert.equal(sand.tick(1), false)
  }
  for (let x = -1; x <= 1; x += sandPatch.spacing) {
    assert.ok(Math.abs(trench.heightAt(x, 0) - pitFloor - flat.heightAt(x, 0)) < 1e-8)
  }
  let bankSlope = 0
  for (let x = 1; x < 5; x += sandPatch.spacing) {
    bankSlope = Math.max(bankSlope, (trench.heightAt(x + sandPatch.spacing, 0) - trench.heightAt(x, 0)) / sandPatch.spacing)
  }
  assert.ok(bankSlope > 1 && bankSlope < 1.2)
  assert.ok(Math.abs(soilVolume(trench) - initial - 0.3) < 1e-8)
})

test('emptying a bucket onto flat sand or an existing heap never raises a temporary spire', () => {
  const sand = createSandboxSand({ stockpiles: false })
  const cut = { x: -6, z: 0 }, outlet = { x: 0, y: 2.53, z: 0 }
  let delivered = 0
  for (let load = 0; load < 2; load++) {
    const volume = sand.dig(cut, 0, scoopDepth)
    delivered += volume
    sand.discharge(outlet, 0, false, volume, 0.3675)
    let peak = 0
    for (let frame = 0; frame < 180; frame++) {
      sand.tick(1 / 60)
      peak = Math.max(peak, sand.heights.reduce((highest, y) => Math.max(highest, y), 0))
    }
    // A cone at the loose slope of 0.67 is the tallest stable heap of this
    // volume on flat ground. Allow a grid cell of overshoot while it flows.
    const coneHeight = Math.cbrt(3 * delivered * 0.67 ** 2 / Math.PI)
    assert.ok(peak <= coneHeight + sandPatch.spacing, `load ${load + 1} rose to ${peak.toFixed(2)} m`)
    assert.equal(sand.grains.length, 0)
    assert.ok(Math.abs(soilVolume(sand)) < 1e-8)
  }
})

test('a discharged bucket finishes settling after switching cabs and pauses with the yard', () => {
  for (const fps of [15, 60]) {
    let sand
    const game = createGame({ sand: terrain => { sand = terrain } }, 'free')
    const initial = soilVolume(sand)
    useTool(game, 'dig')
    const cut = soilVolume(sand)
    game.action('bank')
    for (let i = 0; i < fps * 3 && soilVolume(sand) === cut; i++) game.tick(1 / fps)
    const landing = soilVolume(sand)
    assert.ok(cut < landing && landing < initial)
    game.select('truck')
    game.setPaused(true)
    game.tick(1)
    assert.equal(soilVolume(sand), landing)
    game.setPaused(false)
    for (let i = 0; i < fps; i++) game.tick(1 / fps)
    assert.ok(Math.abs(soilVolume(sand) - initial) < 1e-5)
  }
})

test('free play works from the selected cab and updates controls as it approaches the truck', () => {
  const contacts = [], shown = []
  let sand
  const game = createGame({
    contact: (action, spot) => contacts.push({ action, ...spot }),
    change: state => shown.push(state.action),
    sand: terrain => { sand = terrain },
  }, 'free')
  const initialVolume = soilVolume(sand)
  assert.equal(game.marker(), null)
  assert.equal(game.direction, null)
  assert.equal(game.getState().suggested, undefined)
  game.select('truck')
  assert.equal(game.getState().action, undefined)
  game.action()
  assert.equal(game.getState().busy, false)
  assert.equal(game.active, 'truck')

  game.select('dozer')
  useTool(game, 'grade')
  const graded = contacts.at(-1)
  assert.ok(sand.heightAt(graded.x, graded.z) < 0.1)
  assert.equal(game.fleet.excavator.loaded, false)

  game.select('excavator')
  useTool(game, 'dig')
  const cut = contacts.at(-1)
  const firstDepth = sand.heightAt(cut.x, cut.z)
  assert.ok(firstDepth < -0.5)
  game.steering(1, 0)
  for (let i = 0; i < 9; i++) game.tick(1 / 60)
  game.steering(0, 0)
  useTool(game, 'dig')
  const adjacent = contacts.at(-1)
  assert.ok(Math.hypot(adjacent.x - cut.x, adjacent.z - cut.z) > 0.8)
  assert.ok(sand.heightAt(cut.x, cut.z) < firstDepth)
  assert.ok(sand.heightAt(adjacent.x, adjacent.z) < -0.5)
  assert.equal(contacts.at(-2).action, 'bank')

  const truck = { ...game.fleet.truck }
  game.goTo(5, 1.7)
  for (let i = 0; i < 600; i++) game.tick(1 / 60)
  assert.equal(shown.at(-1), 'load')
  useTool(game, 'load')
  assert.deepEqual(game.fleet.truck, { ...truck, loaded: true })
  game.select('truck')
  useTool(game, 'tip')
  assert.equal(game.getState().canAct, false)
  const dumped = contacts.at(-1)
  // The tailgate stream lands closer to the truck as the pile rises.
  assert.ok(sand.heightAt(dumped.x, dumped.z) > 0.5)
  const crest = Math.max(...[-0.5, -0.25, 0, 0.25, 0.5].map(offset =>
    sand.heightAt(dumped.x + offset * Math.sin(truck.yaw), dumped.z + offset * Math.cos(truck.yaw))))
  assert.ok(crest > sand.heightAt(dumped.x, dumped.z) + 0.1)
  assert.ok(Math.abs(soilVolume(sand) - initialVolume) < 1e-5)

  game.select('excavator')
  useTool(game, 'load') // The empty bucket scoops locally before filling the nearby truck.
  assert.deepEqual(contacts.slice(-2).map(c => c.action), ['dig', 'load'])
  assert.equal(game.getState().stage, 0)
  assert.equal(game.getState().complete, false)
  assert.equal(game.marker(), null)
})

test('pausing a scoop holds its pose and repeated taps cannot duplicate cargo', () => {
  let deposits = 0
  const game = createGame({ dig: () => deposits++ })
  driveToWork(game)
  game.action()
  for (let i = 0; i < 240 && !game.work; i++) game.tick(1 / 60)
  for (let i = 0; i < 30; i++) {
    game.action()
    game.tick(1 / 60)
  }
  game.setPaused(true)
  const progress = game.work.progress
  for (let i = 0; i < 180; i++) game.tick(1 / 60)
  assert.equal(game.work.progress, progress)
  assert.equal(deposits, 0)
  game.setPaused(false)
  for (let i = 0; i < 180 && game.getState().stage === 0; i++) game.tick(1 / 60)
  assert.equal(game.getState().stage, 1)
  assert.equal(deposits, 1)
})

test('excavator teeth pull toward the cab through the sand and tip above the truck bed', () => {
  const rig = createVehicle('excavator')
  const bucket = rig.root.getObjectByName('digging bucket')
  function tooth(phase, progress) {
    rig.update({ phase, progress, time: progress, motion: 0, loaded: false })
    rig.root.updateMatrixWorld(true)
    return bucket.localToWorld(new Vector3(0, -0.77, 1.02))
  }
  const rest = tooth('idle', 0)
  assert.ok(rest.z < bucket.getWorldPosition(new Vector3()).z)
  const enter = tooth('dig', 0.43)
  const scoop = tooth('dig', 0.62)
  assert.ok(enter.y < 0 && scoop.y < 0 && scoop.z < enter.z)
  const raised = tooth('dig', 1)
  assert.ok(raised.y > 1)
  const tip = tooth('load', 0.66)
  assert.ok(Math.hypot(tip.x - 4.1, tip.z - 1.5) < 0.15 && tip.y > 2.4)
})

test('bank and truck piles build as the sand lands at different render rates', () => {
  for (const id of ['pond', 'sandpit']) {
    let reference
    for (const fps of [15, 60]) {
      let sand
      const game = createGame({ sand: terrain => { sand = terrain } }, id)
      finishStep(game)
      if (id === 'sandpit') finishStep(game)
      driveToWork(game)
      const cut = soilVolume(sand)
      assert.ok(cut < 0)
      game.action()
      const scene = new Scene()
      const particles = createParticles(scene, sand.heightAt)
      let inFlight = false, landing = false
      for (let frame = 0; frame < 8 * fps; frame++) {
        answerIfAsked(game)
        game.tick(1 / fps)
        particles.tick(1 / fps, null, game.grains)
        const visible = game.grains.filter(g => g.age >= 0)
        assert.equal(scene.children[0].count, visible.length)
        if (!game.grains.length) continue
        const airborne = game.grains.reduce((sum, g) => sum + g.volume, 0)
        const ground = soilVolume(sand)
        assert.ok(Math.abs(ground + airborne) < 1e-8)
        if (visible.length && Math.abs(ground - cut) < 1e-8) inFlight = true
        if (ground > cut + 0.01 && airborne > 0.01) landing = true
      }
      assert.ok(inFlight && landing)
      assert.equal(game.grains.length, 0)
      assert.ok(Math.abs(soilVolume(sand)) < 1e-8)
      if (reference) assert.deepEqual(sand.heights, reference)
      reference = sand.heights.slice()
    }
  }
})

test('each scoop leaves a solid dirt floor at the depth used by the vehicles', () => {
  const scene = new Scene()
  const world = createWorld(scene, new Texture())
  const x = -1.87,
    z = 4.2
  const down = new Raycaster(new Vector3(x + 0.02, 5, z + 0.02), new Vector3(0, -1, 0))
  for (const scoops of [1, 2, 3, 3]) {
    world.setDig(scoops, x, z)
    scene.updateMatrixWorld(true)
    const floor = down
      .intersectObjects(scene.children, true)
      .find((hit) => hit.object.geometry.hasAttribute('pitInterior'))
    assert.ok(floor, 'A ray into the excavation must hit dirt')
    assert.ok(Math.abs(floor.point.y + scoopDepth * scoops) < 0.01)
    assert.ok(Math.abs(world.groundHeight(x, z) - floor.point.y) < 0.01)
  }
})

test('every project previews its jobs and requires the player to choose and drive before working', () => {
  const jobs = [],
    completed = []
  const game = createGame({
    contact: (action, spot) => jobs.push({ action, spot }),
    finish: (id) => completed.push(id),
  })
  for (const [id, actions, next] of [
    ['sandpit', ['dig', 'load', 'tip', 'grade'], 'pond'],
    ['pond', ['dig', 'bank'], 'road'],
    ['road', ['grade', 'grade', 'grade'], 'depot'],
    ['depot', ['pickup', 'place', 'pickup', 'place'], 'bridge'],
    ['bridge', ['hoist', 'install'], 'firehouse'],
    ['firehouse', ['dig', 'load', 'tip', 'grade', 'pickup', 'place', 'hoist', 'install'], 'free'],
  ]) {
    assert.equal(game.getState().levelId, id)
    jobs.length = 0
    for (const action of actions) {
      // The Fire Station's pour shot and make-way trips may still be running.
      for (let frame = 0; frame < 600 && game.getState().busy; frame++) game.tick(1 / 60)
      assert.equal(game.getState().action, action)
      assert.equal(game.getState().preview, true)
      game.select(game.getState().suggested)
      if (id !== 'firehouse') {
        assert.equal(game.getState().guidance, 'drive')
        game.action()
        assert.equal(game.getState().busy, false)
      }
      finishStep(game)
    }
    assert.deepEqual(
      jobs.map((entry) => entry.action),
      actions,
    )
    if (id === 'pond')
      assert.deepEqual(
        jobs.map((entry) => entry.spot),
        [sites.pond, sites.bank],
      )
    if (id === 'road')
      assert.deepEqual(
        jobs.map((entry) => entry.spot),
        sites.road,
      )
    // The Fire Station's finale holds the crew for 5 s before Next.
    for (let frame = 0; frame < (id === 'firehouse' ? 360 : 180); frame++) game.tick(1 / 60)
    assert.equal(game.getState().complete, true)
    assert.equal(game.marker(), null)
    assert.ok(game.resultFocus)
    if (id === 'sandpit') {
      const dozer = game.fleet.dozer
      assert.ok(Math.hypot(dozer.x - sites.sandpit.x, dozer.z - sites.sandpit.z) >= 3.74)
    }
    game.steering(1, 0)
    assert.equal(game.resultFocus, null)
    game.steering(0, 0)
    game.action()
    assert.equal(game.getState().levelId, next)
    assert.equal(game.getState().stage, 0)
  }
  assert.deepEqual(completed, ['sandpit', 'pond', 'road', 'depot', 'bridge', 'firehouse'])
})

test('pallets and the bridge change hands once, stay aboard between turns, and reset on replay', () => {
  for (const [level, type] of [
    ['depot', 'forklift'],
    ['bridge', 'crane'],
  ]) {
    let items,
      transfers = 0
    const game = createGame(
      {
        cargo(stock) {
          items = stock
          transfers++
        },
      },
      level,
    )
    const [item] = items
    const origin = { x: item.x, z: item.z }
    finishStep(game)
    assert.ok(item.carried && game.fleet[type].loaded)
    game.select('truck')
    assert.ok(item.carried && game.fleet[type].loaded)
    const truck = game.fleet.truck
    const expectedStop = level === 'bridge' ? { x: truck.x, z: truck.z } : item.destination
    game.goTo(item.destination.x, item.destination.z)
    for (let i = 0; i < 700; i++) game.tick(1 / 60)
    assert.ok(Math.hypot(truck.x - expectedStop.x, truck.z - expectedStop.z) < 0.1)
    game.action()
    assert.equal(game.active, 'truck')
    assert.equal(game.getState().busy, false)
    driveToWork(game)
    game.action()
    for (let i = 0; i < 1800 && game.getState().busy; i++) {
      answerIfAsked(game)
      game.action()
      game.tick(1 / 60)
    }
    assert.equal(game.getState().stage, 2)
    assert.equal(transfers, 3)
    assert.equal(item.carried, false)
    assert.equal(game.fleet[type].loaded, false)
    assert.deepEqual({ x: item.x, z: item.z }, item.destination)
    if (level === 'bridge') {
      assert.equal(item.y, 0.46)
      assert.deepEqual({ x: game.fleet.crane.x, z: game.fleet.crane.z }, sites.bridge.pad)
    }
    game.startLevel(level)
    assert.equal(game.getState().stage, 0)
    assert.deepEqual({ x: items[0].x, z: items[0].z }, origin)
  }
})

test('free-play carriers lift nearby props and put the same load down at the current tool', () => {
  let items
  const game = createGame({ cargo: stock => { items = stock } }, 'free')
  const pipes = items.find(item => item.kind === 'pipes')
  const timber = items.find(item => item.kind === 'timber')
  game.select('forklift')
  useTool(game, 'pickup')
  assert.ok(pipes.carried)
  game.select('crane')
  useTool(game, 'hoist')
  game.select('forklift')
  game.goTo(5, 13)
  for (let i = 0; i < 600; i++) game.tick(1 / 60)
  useTool(game, 'place')
  assert.ok(!pipes.carried && game.fleet.crane.loaded)
  assert.ok(Math.hypot(pipes.x - pipes.source.x, pipes.z - pipes.source.z) > 2)
  Object.assign(game.fleet.forklift, { x: timber.x, z: timber.z - 2.8, yaw: 0 })
  useTool(game, 'pickup')
  assert.equal(game.fleet.forklift.cargoKind, 'timber')
  assert.ok(timber.carried && !pipes.carried)
  game.select('crane')
  useTool(game, 'install')
  Object.assign(game.fleet.crane, { x: 10, z: 0 })
  assert.equal(game.getState().canAct, false)
})

test('resetting vehicles keeps the yard and carried loads, while resetting the world restores the sandbox', () => {
  const scene = new Scene()
  const world = createWorld(scene, new Texture())
  let sand, items
  const game = createGame({
    levelStart: () => world.resetWorksite(),
    sand(terrain) {
      sand = terrain
      world.setSandboxSand(terrain)
    },
    cargo(stock) {
      items = stock
      world.setCargo(stock)
    },
  }, 'free')
  const home = structuredClone(game.fleet)
  const initialSand = sand.heights.slice()
  game.select('forklift')
  useTool(game, 'pickup')
  game.select('excavator')
  useTool(game, 'dig')
  const cut = { x: 4.6 * Math.sin(home.excavator.yaw), z: 4.6 * Math.cos(home.excavator.yaw) }
  game.select('truck')
  game.goTo(3, 5)
  for (let i = 0; i < 12; i++) game.tick(1 / 60)
  game.resetVehicles()
  for (let i = 0; i < 120; i++) game.tick(1 / 60)
  assert.equal(game.active, 'truck')
  assert.equal(game.fleet.forklift.loaded, true)
  assert.equal(items.find(item => item.kind === 'pipes').carried, true)
  assert.equal(game.fleet.excavator.loaded, true)
  for (const type of vehicles) {
    assert.equal(game.fleet[type].x, home[type].x)
    assert.equal(game.fleet[type].z, home[type].z)
    assert.equal(game.fleet[type].yaw, home[type].yaw)
  }
  assert.ok(world.groundHeight(cut.x, cut.z) < -0.5)
  scene.updateMatrixWorld(true)
  const ray = new Raycaster(new Vector3(cut.x, 3, cut.z), new Vector3(0, -1, 0))
  const hit = ray.intersectObject(scene.getObjectByName('Sandbox sand'))[0]
  assert.ok(Math.abs(hit.point.y - world.groundHeight(cut.x, cut.z)) < 0.001)
  game.select('excavator')
  game.action()
  game.tick(0.1)
  game.setPaused(true)
  game.resetWorld()
  assert.equal(game.getState().paused, false)
  assert.equal(game.work, null)
  assert.deepEqual(game.fleet, home)
  assert.deepEqual(sand.heights, initialSand)
  assert.ok(items.every(item => !item.carried && item.x === item.source.x && item.z === item.source.z))
  assert.equal(world.groundHeight(cut.x, cut.z), 0)
  game.startLevel('depot')
  assert.equal(scene.getObjectByName('Sandbox sand').visible, false)
  assert.equal(world.groundHeight(-6, 5.2), 0)
})

test('resetting the fleet during a project keeps its load and replans the current task', () => {
  const game = createGame({}, 'depot')
  finishStep(game)
  driveToWork(game)
  game.resetVehicles()
  assert.equal(game.getState().stage, 1)
  assert.equal(game.getState().action, 'place')
  assert.equal(game.fleet.forklift.loaded, true)
  finishStep(game)
  assert.equal(game.getState().stage, 2)
  assert.equal(game.fleet.forklift.loaded, false)
})

test('a vehicle can push the ball, park, and find it where it rolled', () => {
  const game = createGame({}, 'free')
  const start = { ...game.ball }
  Object.assign(game.fleet.excavator, { x: start.x, z: start.z - 4.5, yaw: 0 })
  game.steering(0, 1)
  for (let i = 0; i < 80; i++) game.tick(1 / 60)
  assert.ok(game.ball.z > start.z + 2 && game.ball.rollX > 0)
  const moved = { ...game.ball }
  game.resetVehicles()
  assert.deepEqual(game.ball, moved)
  game.setPaused(true)
  game.tick(1)
  assert.deepEqual(game.ball, moved)
  game.resetWorld()
  assert.deepEqual(game.ball, start)
})

test('lifting tools meet the stock at the same position as its ground model', () => {
  for (const [type, phase, progress, x, y, z] of [
    ['forklift', 'pickup', 0.32, 0, 0, 2.1],
    ['forklift', 'place', 0.68, 0, 0, 2.1],
    ['crane', 'hoist', 0.32, -craneReachOffset, 0.18, craneReachOffset],
    ['crane', 'install', 0.68, craneReachOffset, 0.46, craneReachOffset],
  ]) {
    const rig = createVehicle(type)
    const yaw = 0.72
    rig.root.rotation.y = yaw
    rig.update({ phase, progress, loaded: true, baseY: y, yaw })
    const position = rig.parts.cargo.getWorldPosition(new Vector3())
    const expected = new Vector3(x, y, z).applyAxisAngle(new Vector3(0, 1, 0), yaw)
    assert.ok(position.distanceTo(expected) < 0.01)
    if (type === 'crane') assert.ok(rig.parts.cargo.getWorldDirection(new Vector3()).z > 0.999)
  }
})

test('changing projects from pause clears partial work, cargo and steering', () => {
  const game = createGame({})
  finishStep(game)
  assert.ok(game.fleet.excavator.loaded)
  driveToWork(game)
  game.action()
  game.tick(0.1)
  game.setPaused(true)
  game.startLevel('road')
  const start = { ...game.fleet.dozer }
  for (let frame = 0; frame < 180; frame++) game.tick(1 / 60)
  assert.deepEqual(game.fleet.dozer, start)
  assert.equal(game.getState().paused, false)
  assert.equal(game.getState().busy, false)
  assert.equal(game.fleet.excavator.loaded, false)
  assert.equal(game.fleet.truck.loaded, false)
  assert.equal(game.getState().action, 'grade')
  assert.equal(game.getState().preview, true)
  assert.equal(game.getState().guidance, 'choose')
  assert.equal(game.marker(), null)
})

test('the drive hint can wait for automatic parking and return on manual takeover', () => {
  let state
  const game = createGame({ change: next => { state = next } }, 'pond')
  game.select(state.suggested)
  const ring = game.marker()
  assert.equal(state.guidance, 'drive')
  assert.equal(state.drivingToRing, false)
  game.goTo(ring.x, ring.z)
  assert.equal(state.drivingToRing, true)
  game.setPaused(true)
  game.setPaused(false)
  assert.equal(state.drivingToRing, true)
  game.steering(1, 0)
  assert.equal(state.drivingToRing, false)
  game.steering(0, 0)
  game.goTo(ring.x, ring.z)
  for (let frame = 0; frame < 600 && state.drivingToRing; frame++) game.tick(1 / 60)
  assert.equal(state.drivingToRing, false)
  assert.equal(state.guidance, 'ready')
  assert.equal(state.canAct, true)
})

test('stalled players see the current task again, and pausing freezes its reminder', () => {
  const game = createGame({}, 'depot')
  const advance = (seconds) => {
    for (let i = 0; i < seconds * 60; i++) game.tick(1 / 60)
  }
  assert.equal(game.getState().guidance, 'choose')
  assert.equal(game.direction, null)
  for (let i = 0; i < 90; i++) {
    game.action()
    game.tick(1 / 60)
  }
  assert.equal(game.getState().stage, 0)
  assert.equal(game.active, 'excavator')
  advance(5)
  assert.equal(game.getState().preview, false)
  game.setPaused(true)
  advance(20)
  game.setPaused(false)
  assert.equal(game.getState().preview, false)
  advance(6)
  assert.equal(game.getState().preview, true)
  assert.equal(game.getState().reminder, true)
  assert.equal(game.getState().suggested, 'forklift')
  game.select('forklift')
  assert.ok(game.direction)
  const ring = game.marker()
  advance(11)
  const v = game.fleet.forklift
  game.goTo((v.x + ring.x) / 2, (v.z + ring.z) / 2)
  advance(3)
  assert.equal(game.getState().guidance, 'drive')
  assert.equal(game.getState().preview, false)
  advance(12)
  assert.equal(game.getState().preview, true)
  driveToWork(game)
  game.goTo(0, -5.5)
  advance(4)
  assert.equal(game.getState().canAct, false)
  game.action()
  advance(4)
  assert.equal(game.getState().stage, 0)
  assert.equal(game.fleet.forklift.loaded, false)
})

test('finishing the sandpit retreats the bulldozer clear of the timber sandbox frame', () => {
  const game = createGame({}, 'sandpit')
  for (let step = 0; step < 4; step++) finishStep(game)
  assert.equal(game.getState().complete, true)
  const dozer = game.fleet.dozer
  const c = Math.cos(dozer.yaw), s = Math.sin(dozer.yaw)
  // Check both front corners and center of the bulldozer blade against the 4.52 x 3.0 m sandbox frame
  for (const [lx, lz] of [[-1.58, 2.68], [0, 2.68], [1.58, 2.68]]) {
    const wx = dozer.x + c * lx + s * lz
    const wz = dozer.z - s * lx + c * lz
    const insideSandbox = Math.abs(wx - sites.sandpit.x) < 2.32 && Math.abs(wz - sites.sandpit.z) < 1.58
    assert.equal(insideSandbox, false, `dozer blade point (${wx.toFixed(2)}, ${wz.toFixed(2)}) should clear timber sandbox`)
  }
})
