import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Ray, Vector3 } from 'three'
import { createGame, sites, vehicles } from '../src/game.js'
import { createBeachBall, rollBeachBall } from '../src/beach-ball.js'
import { cargoBody, circleContact, contact, vehicleBodies } from '../src/collisions.js'
import { createVehicle } from '../src/vehicles.js'
import { barriers, crossingHeight, deckGrade, hitGround, vehicleGroundPose } from '../src/worksite-geometry.js'

function tick(game, seconds, fps = 60) {
  for (let i = 0; i < Math.round(seconds * fps); i++) game.tick(1 / fps)
}

function pose(origin, across, along, angle = 0) {
  const c = Math.cos(origin.yaw), s = Math.sin(origin.yaw)
  return { x: origin.x + c * across + s * along, z: origin.z - s * across + c * along, yaw: origin.yaw + angle }
}

test('a truck stops at a rotated barrier, can back away, and glides along the face at a shallow angle', () => {
  const game = createGame({}, 'free')
  game.select('truck')
  const truck = game.fleet.truck
  const wall = barriers[1]
  const along = () => (truck.x - wall.x) * Math.sin(wall.yaw) + (truck.z - wall.z) * Math.cos(wall.yaw)
  Object.assign(truck, pose(wall, 0, -7))
  game.steering(0, 1)
  tick(game, 2)
  assert.ok(Math.abs(along() + 2.78) < 0.01)
  assert.equal(truck.speed, 0)
  game.steering(0, -1)
  tick(game, 0.7)
  assert.ok(along() < -4)
  Object.assign(truck, pose(wall, 0, -3.2, 0.45), { speed: 0 })
  game.steering(0, 1)
  tick(game, 0.6)
  const across = (truck.x - wall.x) * Math.cos(wall.yaw) - (truck.z - wall.z) * Math.sin(wall.yaw)
  assert.ok(across > 0.6)
  assert.ok(along() < -3)
})

test('boosted driving and a held pivot respect the thin race posts at low frame rates', () => {
  for (const fps of [10, 30, 60]) {
    const game = createGame({}, 'road')
    const truck = game.fleet.truck
    game.select('truck')
    const arch = game.interactions.state.arches[0]
    Object.assign(truck, pose(arch, 0, 0), { speed: 5 })
    game.steering(0, 1)
    tick(game, 0.1, fps)
    assert.ok(game.interactions.boostActive)
    Object.assign(truck, { x: 16.4, z: 0, yaw: Math.PI, speed: 9.5 })
    tick(game, 1, fps)
    assert.ok(Math.abs(truck.z - (-8 + 0.17 + 2.45)) < 0.01)
    const start = truck.yaw
    game.steering(1, 0)
    for (let frame = 0; frame < fps; frame++) {
      game.tick(1 / fps)
      assert.ok(!circleContact(16.4, -8, 0.169, vehicleBodies(truck)[0]))
    }
    assert.ok(Math.abs(start - truck.yaw) > 1)
  }
})

test('the blade catches a pallet corner beyond the tracks and tap-to-drive can back out', () => {
  let stock
  const game = createGame({ cargo: items => { stock = items } }, 'free')
  const pallet = stock.find(item => item.kind === 'pallet')
  game.select('dozer')
  const v = game.fleet.dozer
  Object.assign(v, pose(pallet, -2.25, -5))
  game.steering(0, 1)
  tick(game, 1)
  assert.ok(Math.abs(v.z - (pallet.z - 0.7 - 2.68)) < 0.01)
  game.steering(0, 0)
  assert.ok(game.goTo(-16, 5))
  tick(game, 7)
  assert.ok(Math.hypot(v.x + 16, v.z - 5) < 0.01)
})

test('the forklift enters the pipe slots, lifts and releases without trapping the driver', () => {
  let stock
  const game = createGame({ cargo: items => { stock = items } }, 'free')
  game.select('forklift')
  const v = game.fleet.forklift
  const pipes = stock.find(item => item.kind === 'pipes')
  game.steering(0, 1)
  tick(game, 0.3)
  game.steering(0, 0)
  game.action()
  tick(game, 4)
  assert.ok(pipes.carried && v.loaded)
  assert.ok(vehicleBodies(v).some(b => b.part === 'load' && b.bottom > 0.6))
  game.action()
  tick(game, 4)
  assert.ok(!pipes.carried && !v.loaded)
  const start = v.z
  game.steering(0, -1)
  tick(game, 1)
  assert.ok(v.z > start + 2)
  assert.ok(!vehicleBodies(v).some(b => contact(b, cargoBody(pipes))))
})

test('a loaded forklift cannot swing cargo through a neighboring cab or set it down there', () => {
  const game = createGame({}, 'free')
  game.select('forklift')
  game.action()
  tick(game, 4)
  const v = game.fleet.forklift
  Object.assign(v, { x: 0, z: 15, yaw: 0 })
  Object.assign(game.fleet.truck, { x: 2.5, z: 19, yaw: 0 })
  const cab = vehicleBodies(game.fleet.truck)[0]
  game.steering(-1, 0)
  tick(game, 0.6)
  assert.ok(!vehicleBodies(v).some(body => contact(body, cab)))
  Object.assign(game.fleet.truck, pose(v, 0, 4))
  assert.equal(game.getState().canAct, false)
})

test('the excavator automatically raises the visible bucket over a cab and lowers it after reversing', () => {
  const game = createGame({}, 'free')
  const v = game.fleet.excavator
  Object.assign(v, { x: 0, z: 14, yaw: 0 })
  Object.assign(game.fleet.truck, { x: 0, z: 23, yaw: Math.PI / 2 })
  game.steering(0, 1)
  tick(game, 1.1)
  const rig = createVehicle('excavator')
  rig.update({ time: 0, bucketLift: v.bucketLift })
  rig.root.updateMatrixWorld()
  const bounds = new Box3().setFromObject(rig.root.getObjectByName('digging bucket'), true)
  assert.ok(bounds.min.y > 3.04)
  game.steering(0, -1)
  tick(game, 2.8)
  assert.ok(v.bucketLift < 0.1)
})

test('a low blade and raised load follow chassis pitch and height on a ramp', () => {
  const incline = (x, z) => z * 0.2
  for (const type of ['dozer', 'forklift']) {
    const v = { x: 0, z: 0, yaw: 0, type, loaded: true }
    const flat = vehicleBodies(v).at(-1)
    const raised = vehicleBodies(v, incline).at(-1)
    assert.ok(raised.bottom > flat.bottom + 0.39)
  }
})

function completedBridge() {
  const game = createGame({}, 'bridge')
  game.select('crane')
  for (let i = 0; i < 2; i++) {
    const ring = game.marker()
    assert.ok(game.goTo(ring.x, ring.z))
    tick(game, 5)
    game.action()
    tick(game, 5)
    if (i === 1) {
      const { puzzle } = game.getState()
      assert.equal(puzzle.kind, 'span')
      game.answerPuzzle(puzzle, puzzle.target)
      tick(game, 5)
    }
  }
  assert.ok(game.getState().complete)
  game.select('truck')
  return game
}

test('manual crossing catches either ramp, supports both axles and also works in reverse', () => {
  const game = completedBridge()
  const center = sites.bridge.destination
  const truck = game.fleet.truck
  for (const side of [-1, 1]) {
    for (const throttle of [1, -1]) {
      Object.assign(truck, { x: center.x + side * 6, z: center.z + 0.65, yaw: -throttle * side * Math.PI / 2 + 0.1, speed: 0 })
      game.steering(0, throttle)
      let crossed = false
      for (let i = 0; i < 360; i++) {
        game.tick(1 / 60)
        if (Math.abs(truck.x - center.x) < 0.4) {
          const ground = vehicleGroundPose(truck, (x, z) => crossingHeight(x, z, center, true) ?? 0)
          assert.equal(ground.height, deckGrade)
          assert.ok(Math.abs(truck.z - center.z) < 0.16)
          crossed = true
        }
        if (side * (truck.x - center.x) < -5.5) break
      }
      assert.ok(crossed && side * (truck.x - center.x) < -5.5)
    }
  }
})

test('the open basin, deck sides and a cab parked on the crossing stop the truck', () => {
  const center = sites.bridge.destination
  for (const game of [createGame({}, 'bridge'), completedBridge()]) {
    game.select('truck')
    const v = game.fleet.truck
    Object.assign(v, { x: center.x, z: center.z + 7, yaw: Math.PI })
    game.steering(0, 1)
    tick(game, 2)
    assert.ok(v.z - center.z >= 4.66)
    if (game.getState().complete) Object.assign(game.fleet.dozer, { ...center, yaw: -Math.PI / 2 })
    Object.assign(v, { x: center.x + 7, z: center.z, yaw: -Math.PI / 2 })
    tick(game, 2)
    assert.ok(v.x - center.x > 4)
    game.steering(0, -1)
    tick(game, 1)
    assert.ok(v.x - center.x > 6)
  }
})

test('tap assistance fits a dozer through the gate and wash and stops if the route becomes occupied', () => {
  const game = createGame({}, 'free')
  game.select('dozer')
  const v = game.fleet.dozer
  const wash = game.interactions.state.washes[0]
  assert.ok(game.goTo(wash.x, wash.z, wash.yaw))
  tick(game, 14)
  assert.ok(wash.inside)
  assert.ok(game.goTo(34, wash.z))
  Object.assign(game.fleet.truck, { x: 30, z: wash.z, yaw: 0 })
  tick(game, 5)
  assert.ok(v.x < 27 && v.speed === 0)
  assert.ok(!game.getState().busy)
  game.steering(0, -1)
  tick(game, 1)
  assert.ok(v.x < 25)
})

test('a flying ball clears timber, lands on its top, and bounces off its side when rolling', () => {
  const load = cargoBody({ x: 0, z: 0, yaw: 0, kind: 'timber' })
  const roll = (ball, frames) => {
    for (let i = 0; i < frames; i++) rollBeachBall(ball, 1 / 60, () => 0, [load])
  }
  const ball = { ...createBeachBall(), x: -2, z: 0, height: 1.3, vy: 2.5, vx: 10 }
  roll(ball, 24)
  assert.ok(ball.x > 1.9 && ball.vx === 10)
  Object.assign(ball, { x: 0, height: 2, vx: 0, vy: 0 })
  roll(ball, 120)
  assert.ok(Math.abs(ball.height - load.top) < 0.001 && ball.x === 0 && ball.z === 0)
  Object.assign(ball, { x: -2, height: 0, vx: 5 })
  roll(ball, 12)
  assert.ok(ball.vx < 0 && ball.x < -1.47)
})

test('a ball in flight keeps its world altitude and speed over uneven ground', () => {
  const ramp = x => 0.3 * x
  const ball = { ...createBeachBall(), x: 0, z: 0, height: 2, vx: 5, vy: 2 }
  for (let i = 0; i < 24; i++) rollBeachBall(ball, 1 / 60, ramp, [])
  assert.ok(Math.abs(ball.height + ramp(ball.x) - (2 + 2 * 0.4 - 4.9 * 0.4 ** 2)) < 1e-6)
  assert.equal(ball.vx, 5)
})

test('after steering into a tight corner a child can tap the pond ring to get back on task', () => {
  const game = createGame({}, 'pond')
  game.select('excavator')
  const ring = game.marker()
  game.steering(1, 0)
  tick(game, 42 / 60)
  game.steering(0, 1)
  tick(game, 1.5)
  game.steering(0, 0)
  assert.ok(game.goTo(ring.x, ring.z))
  tick(game, 10)
  assert.deepEqual(game.marker(), ring)
  assert.ok(game.getState().canAct)
})

test('the first loaded excavator can drive straight between the cut and the truck', () => {
  const game = createGame({}, 'sandpit')
  game.select('excavator')
  for (const action of ['dig', 'load']) {
    const ring = game.marker()
    assert.ok(game.goTo(ring.x, ring.z))
    tick(game, 3)
    assert.equal(game.getState().action, action)
    assert.ok(game.getState().canAct)
    game.action()
    tick(game, 3)
  }
  assert.ok(game.fleet.truck.loaded)
})

test('Explorer drives every machine through the discovery trigger at arches, gates and washes', () => {
  for (const id of ['sandpit', 'bridge', 'road', 'depot', 'free']) {
    const game = createGame({}, id)
    const { arches, gates, washes } = game.interactions.state
    for (const lane of [...arches, ...gates, ...washes]) {
      const item = game.getState().explorerItems.find(i => i.key === lane.id)
      for (const type of Object.keys(game.fleet)) {
        game.resetWorld()
        game.select(type)
        assert.ok(game.goTo(item.x, item.z, item.yaw), type + ' to ' + item.key)
        tick(game, 18, 30)
        const reached = game.getState().explorerItems.find(i => i.key === item.key)
        assert.ok(reached.discovered, type + ' missed ' + item.key)
      }
    }
  }
})

test('raising the ground between frames does not raise a ball already in flight', () => {
  const ball = { ...createBeachBall(), height: 2, vy: 1 }
  rollBeachBall(ball, 1 / 60, () => 0, [])
  rollBeachBall(ball, 1 / 60, () => 1, [])
  assert.ok(Math.abs(ball.height + 1 - (2 + 1 / 30 - 4.9 / 900)) < 1e-6)
})

test('the depot shelter blocks a straight drive but the truck can tap around it', () => {
  const game = createGame({}, 'depot')
  game.select('truck')
  const truck = game.fleet.truck
  Object.assign(truck, { x: -3.45, z: 6, yaw: 0 })
  game.steering(0, 1)
  tick(game, 2)
  assert.ok(Math.abs(truck.z - 8.8) < 0.01)
  game.steering(0, 0)
  assert.ok(game.goTo(-1, 18))
  tick(game, 10)
  assert.ok(Math.hypot(truck.x + 1, truck.z - 18) < 0.01)
})

test('knockables ignore near misses beside the truck but respond once at a fork tip', () => {
  const effects = []
  const game = createGame({ interactionEffect: e => effects.push(e.sound) }, 'depot')
  const cone = game.interactions.state.knockables[0]
  Object.assign(game.fleet.truck, { x: cone.x - 1.8, z: cone.z, yaw: 0 })
  tick(game, 0.1)
  assert.ok(!cone.knocked)
  game.select('forklift')
  Object.assign(game.fleet.forklift, { x: cone.x + 0.44, z: cone.z - 2.95, yaw: 0 })
  tick(game, 0.5)
  assert.ok(cone.knocked)
  assert.equal(effects.filter(sound => sound === 'bonk').length, 1)
})

test('the low excavator bucket nudges the ball before the tracks arrive', () => {
  const game = createGame({}, 'free')
  Object.assign(game.fleet.excavator, { x: 0, z: 14, yaw: 0 })
  Object.assign(game.ball, { x: 0.38, z: 20 })
  game.steering(0, 1)
  tick(game, 0.4)
  assert.ok(game.fleet.excavator.z < 16)
  assert.ok(game.ball.z > 20.5 && game.ball.vz > 0)
})

test('every initial parking bay clears the other cabs, blades and forks', () => {
  for (const id of ['sandpit', 'pond', 'road', 'depot', 'bridge', 'free']) {
    const game = createGame({}, id)
    const parked = []
    for (const machine of Object.values(game.fleet)) {
      const parts = vehicleBodies(machine)
      for (const part of parts) {
        for (const other of parked) assert.ok(!contact(part, other), id + ' ' + machine.type + ' hit ' + other.owner.type)
      }
      parked.push(...parts)
    }
  }
})

test('shallow taps hit the raised deck and the bottom of worked ground', () => {
  const center = sites.bridge.destination
  const surface = (x, z) => crossingHeight(x, z, center, true) ?? 0
  const eye = new Vector3(20, 6, 18)
  for (const [height, heightAt] of [[deckGrade, surface], [-1.4, () => -1.4]]) {
    const aim = new Vector3(center.x, height, center.z)
    const ray = new Ray(eye, aim.clone().sub(eye).normalize())
    const point = new Vector3()
    assert.ok(hitGround(ray, heightAt, point))
    assert.ok(point.distanceTo(aim) < 0.001)
  }
  assert.ok(!hitGround(new Ray(eye, new Vector3(0, 1, 0)), surface, new Vector3()))
})

test('every machine can tap either edge of the completed deck and leave by the opposite ramp', () => {
  const { x, z } = sites.bridge.destination
  for (const type of vehicles) {
    for (const side of [-1, 1]) {
      const game = completedBridge()
      game.select(type)
      const v = game.fleet[type]
      const exit = x + (v.x < x ? 7 : -7)
      assert.ok(game.goTo(x, z + side * 1.4), type + ' approach')
      tick(game, 12)
      assert.ok(Math.hypot(v.x - x, v.z - z) < 0.01, type + ' deck')
      assert.ok(game.goTo(exit, z), type + ' departure')
      tick(game, 6)
      assert.ok(Math.hypot(v.x - exit, v.z - z) < 0.01, type + ' bank')
    }
  }
})
