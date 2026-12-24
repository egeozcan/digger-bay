import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { createChaseCamera } from '../src/chase-camera.js'
import { createRollerPrints, printLimit } from '../src/roller-prints.js'
import { createGame, vehicles } from '../src/game.js'

const cab = type => ({ type, x: 0, z: 0, yaw: 0 })

test('roller spacing follows the wheels through forward, reverse and pivot turns', () => {
  function draw(step) {
    const prints = createRollerPrints(() => true)
    const v = cab('truck')
    prints.toggle(v)
    for (let i = 0; i < 10 / step; i++) {
      v.z += step
      prints.tick(step / 5, v)
    }
    return prints.marks.map(m => m.z.toFixed(3))
  }
  assert.deepEqual(draw(0.1), draw(1))
  const v = cab('dozer')
  const prints = createRollerPrints(() => true)
  prints.toggle(v)
  assert.equal(prints.marks.length, 2)
  for (let i = 0; i < 10; i++) prints.tick(0.1, v)
  assert.equal(prints.marks.length, 2)
  for (let i = 0; i < 10; i++) {
    v.z -= 0.3
    prints.tick(0.1, v)
  }
  assert.equal(prints.marks.length, 6)
  for (let i = 0; i < 64; i++) {
    v.yaw += Math.PI / 32
    prints.tick(0.1, v)
  }
  assert.ok(prints.marks.length > 20)
  const count = prints.marks.length
  v.x = 45
  prints.tick(0.1, v)
  assert.equal(prints.marks.length, count)
})

test('crossings make a mixed fountain and one rosette per pair, horn follows drawing order', () => {
  let hints = 0
  const prints = createRollerPrints(() => true, () => hints++)
  for (const type of ['truck','excavator','truck','truck']) prints.toggle(cab(type))
  assert.equal(hints, 1)
  assert.equal(prints.fountains.length, 1)
  assert.equal(prints.marks.filter(m => m.rosette).length, 1)
  assert.equal(prints.marks.find(m => m.rosette).rosette, 'truck')
  prints.tick(1.1, null)
  assert.equal(prints.fountains.length, 0)
  prints.honk()
  assert.ok(prints.marks.every((m, i) => m.bounce === prints.clock + i * 0.025))
})

test('stamps stay on drawable ground, leave the crossing index when dug up and have a fixed limit', () => {
  const prints = createRollerPrints(x => x > 0)
  const v = cab('crane')
  prints.toggle(v)
  assert.equal(prints.marks.length, 1)
  prints.clearHole(prints.marks[0])
  assert.equal(prints.marks.length, 0)
  prints.toggle(cab('truck'))
  assert.equal(prints.fountains.length, 0)
  for (let i = 0; i < 600; i++) {
    v.z += 1
    prints.tick(.2, v)
  }
  assert.equal(prints.marks.length, printLimit)
  prints.toggle(cab('dozer'))
  assert.equal(prints.fountains.length, 0)
})

test('the roller is independent per machine, pauses, keeps art through parking, and resets with Free Play', () => {
  const game = createGame({}, 'free', { surprises: true })
  for (const type of vehicles) {
    game.select(type)
    assert.equal(game.getState().printing, false)
    const before = game.prints.marks.length
    game.toggleRoller()
    assert.equal(game.prints.marks.length, before + 2, type)
    assert.equal(game.getState().printing, true)
    assert.equal(game.getState().beaconOn, false)
  }
  game.select('excavator')
  assert.equal(game.getState().printing, true)
  game.toggleBeacon()
  assert.equal(game.getState().printing, true)
  game.steering(0, 1)
  game.tick(1.4)
  assert.ok(game.prints.marks.length > 10)
  const count = game.prints.marks.length
  const now = game.prints.clock
  game.setPaused(true)
  game.tick(2)
  game.toggleRoller()
  assert.equal(game.prints.clock, now)
  game.setPaused(false)
  game.resetVehicles()
  game.tick(0.1)
  assert.equal(game.prints.marks.length, count)
  game.hopOff()
  game.toggleRoller()
  game.steering(0, 1)
  game.tick(1)
  assert.equal(game.prints.marks.length, count)
  game.hopOn()
  game.startOuting()
  game.tick(2)
  assert.equal(game.prints.marks.length, count)
  game.endOuting()
  game.resetWorld()
  assert.equal(game.prints.marks.length, 0)
  assert.equal(game.getState().printing, false)
  game.startLevel('road')
  game.toggleRoller()
  assert.equal(game.prints, null)
})

test('the first pair clears the machine tray in the short landscape chase view', () => {
  const game = createGame({}, 'free')
  const camera = new PerspectiveCamera(42, 1, 0.1, 400)
  const chase = createChaseCamera(camera)
  chase.resize(390 / 240)
  for (const type of vehicles) {
    game.select(type)
    game.toggleRoller()
    const v = game.fleet[type]
    for (let i = 0; i < 120; i++) chase.update(v, 1 / 60, 0, game.fleet, null, false, null, true)
    camera.updateMatrixWorld()
    for (const mark of game.prints.marks.slice(-2)) {
      const p = new Vector3(mark.x, 0, mark.z).project(camera)
      const y = 120 * (1 - p.y)
      assert.ok(y > 0 && y < 174, type + ' stamp at ' + y)
    }
  }
})
