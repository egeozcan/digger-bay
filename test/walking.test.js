import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/game.js'
import { nearestMachine, reachOf } from '../src/walking.js'

const run = (game, seconds) => {
  for (let i = 0; i < seconds * 60; i++) game.tick(1 / 60)
}

test('the driver hops off beside the cab and walks while the machine stays parked', () => {
  const game = createGame({}, 'free')
  const parked = { ...game.fleet.excavator }
  assert.equal(game.getState().canHop, true)
  assert.ok(game.hopOff())
  const w = game.walker
  assert.ok(w)
  assert.equal(game.getState().onFoot, true)
  assert.ok(reachOf(w, game.fleet.excavator) < 1, 'lands right beside the machine')
  assert.equal(game.getState().action, 'board')
  const start = { x: w.x, z: w.z }
  game.steering(0, 1)
  run(game, 1)
  game.steering(0, 0)
  assert.ok(Math.hypot(w.x - start.x, w.z - start.z) > 2, 'walks forward')
  assert.equal(game.fleet.excavator.x, parked.x)
  assert.equal(game.fleet.excavator.z, parked.z)
  assert.equal(game.fleet.excavator.speed, 0)
  const yaw = w.yaw
  game.steering(1, 0)
  run(game, 0.3)
  game.steering(0, 0)
  assert.ok(w.yaw < yaw, 'right steps off to the right of the view')
})

test('walking into a machine slides along it rather than through it', () => {
  const game = createGame({}, 'free')
  game.hopOff()
  const w = game.walker
  const v = game.fleet.excavator
  w.yaw = Math.atan2(v.x - w.x, v.z - w.z)
  game.steering(0, 1)
  run(game, 2)
  game.steering(0, 0)
  assert.equal(reachOf(w, v) >= 0, true)
  assert.equal(nearestMachine(w, [v], 0.05)?.type, 'excavator', 'stops against the panel')
})

test('the walker climbs back in, or walks to a machine tapped from afar', () => {
  const game = createGame({}, 'free')
  game.hopOff()
  assert.ok(game.hopOn())
  assert.equal(game.walker, null)
  assert.equal(game.active, 'excavator')

  game.hopOff()
  const target = game.fleet.dozer
  assert.ok(!nearestMachine(game.walker, [target]))
  game.hopOn('dozer')
  assert.ok(game.walker.target, 'heads for the dozer')
  run(game, 12)
  assert.equal(game.walker, null)
  assert.equal(game.active, 'dozer')
})

test('the walker can only hop off when the machine is free', () => {
  const game = createGame({}, 'free')
  game.setPaused(true)
  assert.equal(game.hopOff(), false)
  game.setPaused(false)
  game.startOuting()
  assert.equal(game.getState().canHop, false)
  assert.equal(game.hopOff(), false)
  game.endOuting()
  assert.ok(game.hopOff())
  game.resetVehicles()
  assert.equal(game.walker, null)
})

test('choosing a machine picture while walking climbs straight in', () => {
  const game = createGame({}, 'sandpit')
  const before = game.active
  game.hopOff()
  assert.equal(game.marker(), null, 'the parking ring waits for the driver')
  game.select('excavator')
  assert.equal(game.walker, null)
  assert.equal(game.active, 'excavator')
  assert.notEqual(before, undefined)
})

test('the stick walks relative to the camera view', () => {
  const game = createGame({}, 'free')
  game.hopOff()
  const w = game.walker
  w.yaw = 0
  const start = { x: w.x, z: w.z }
  // The camera looks along +z: left on the stick is +x in the world,
  // away from the excavator he climbed down from.
  game.steering(-1, 0, 0)
  run(game, 0.8)
  assert.ok(Math.abs(Math.atan2(Math.sin(w.yaw - Math.PI / 2), Math.cos(w.yaw - Math.PI / 2))) < 0.05, 'faces the camera\'s left')
  assert.ok(w.x > start.x + 1, 'walks to the left of the view')
  // Pulling back walks toward the camera instead of reversing.
  game.steering(0, -1, 0)
  run(game, 0.8)
  game.steering(0, 0, 0)
  assert.ok(Math.abs(Math.atan2(Math.sin(w.yaw - Math.PI), Math.cos(w.yaw - Math.PI))) < 0.05, 'turns round to face the camera')
  assert.ok(w.speed >= 0, 'never walks backwards')
})

test('on foot the walker plays the xylophone, knocks cones and opens gates', () => {
  const effects = []
  const game = createGame({ interactionEffect: e => effects.push(e) }, 'free')
  game.hopOff()
  const w = game.walker
  const { xylophones, knockables, gates } = game.interactions.state
  const xylo = xylophones[0]
  Object.assign(w, { x: xylo.x - Math.sin(xylo.yaw) * 3.4, z: xylo.z - Math.cos(xylo.yaw) * 3.4, yaw: xylo.yaw })
  game.steering(0, 1, xylo.yaw)
  run(game, 3)
  assert.ok(effects.filter(e => e.type === 'marimba').length >= 4, 'steps play the planks')

  const cone = knockables[0]
  Object.assign(w, { x: cone.x - 1.2, z: cone.z, yaw: Math.PI / 2, target: null })
  game.steering(0, 1, Math.PI / 2)
  run(game, 1)
  assert.ok(cone.knocked, 'walking into a cone knocks it over')

  game.steering(0, 0)
  const gate = gates[0]
  const machinesFar = Object.values(game.fleet).every(v => Math.hypot(v.x - gate.x, v.z - gate.z) > 7)
  if (machinesFar) {
    Object.assign(w, { x: gate.x - 3, z: gate.z })
    run(game, 1)
    assert.ok(gate.open > 0.8, 'the boom gate lifts for a person too')
  }
})

test('tapping a machine on the far side of a parked machine walks around it and climbs in', () => {
  for (const id of ['sandpit', 'pond', 'road', 'depot', 'bridge', 'firehouse', 'free']) {
    const game = createGame({}, id)
    for (const type of ['excavator', 'truck', 'dozer', 'forklift', 'crane']) {
      game.select(type)
      assert.ok(game.hopOff(), `${id} ${type} should allow hopping off`)
      const other = type === 'excavator' ? 'truck' : 'excavator'
      assert.ok(game.hopOn(other), `${id} should start walking from ${type} to ${other}`)
      for (let i = 0; i < 60 * 18 && game.walker; i++) game.tick(1 / 60)
      assert.equal(game.walker, null, `${id}: walker should walk around obstacles from ${type} to board ${other}`)
      assert.equal(game.active, other)
    }
  }
})

test('walking to a tapped machine boards it even when another machine is parked closer', () => {
  const game = createGame({}, 'free')
  Object.assign(game.fleet.truck, { x: 20, z: 20, yaw: 0 })
  Object.assign(game.fleet.dozer, { x: 24.5, z: 20, yaw: 0 })
  game.select('truck')
  game.hopOff()
  // Stand between truck and dozer, slightly closer to truck, within boardReach of both
  Object.assign(game.walker, { x: 22.15, z: 20, yaw: Math.PI / 2 })
  assert.equal(nearestMachine(game.walker, Object.values(game.fleet))?.type, 'truck')
  assert.ok(nearestMachine(game.walker, [game.fleet.dozer]), 'also within boardReach of dozer')
  game.walkTo(game.fleet.dozer)
  run(game, 1)
  assert.equal(game.walker, null, 'should climb into the tapped dozer despite truck being closer')
  assert.equal(game.active, 'dozer')
})

test('walking to a tapped ground spot clears the target once arrived', () => {
  const game = createGame({}, 'free')
  game.hopOff()
  const dest = { x: game.walker.x + 2.5, z: game.walker.z }
  assert.ok(game.walkTo(dest))
  run(game, 3)
  assert.equal(game.walker.target, null)
  assert.ok(Math.hypot(game.walker.x - dest.x, game.walker.z - dest.z) < 0.15)
})
