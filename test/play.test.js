import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Scene, Texture, Vector3 } from 'three'
import { createGame, scoopDepth } from '../src/game.js'
import { createWorld } from '../src/world.js'
import { createVehicle } from '../src/vehicles.js'

function finishStep(game) {
  const stage = game.getState().stage
  game.action()
  for (let frame = 0; frame < 60 * 18 && game.getState().stage === stage; frame++) game.tick(1 / 60)
  assert.equal(game.getState().stage, (stage + 1) % 4)
}

test('two assisted deliveries keep cargo, holes and finished ground in sync', () => {
  const digs = [],
    fills = []
  const game = createGame({
    dig: (h) => digs.push({ ...h }),
    fill: (state, p) => fills.push({ state, ...p }),
  })
  for (let cycle = 0; cycle < 2; cycle++) {
    // Let a child select a different machine before starting a job.
    game.select('dozer')
    finishStep(game)
    assert.equal(game.fleet.excavator.loaded, true)
    finishStep(game)
    assert.equal(game.fleet.excavator.loaded, false)
    assert.equal(game.fleet.truck.loaded, true)
    finishStep(game)
    assert.equal(game.fleet.truck.loaded, false)
    finishStep(game)
    assert.equal(game.getState().cycles, cycle + 1)
  }
  assert.equal(digs.length, 2)
  assert.deepEqual(
    fills.map((p) => p.state),
    ['pile', 'flat', 'pile', 'flat'],
  )
  assert.notDeepEqual(fills[1], fills[3])
})

test('pausing a scoop holds its pose and repeated taps cannot duplicate cargo', () => {
  let deposits = 0
  const game = createGame({ dig: () => deposits++ })
  game.action()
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
