import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { createVehicle } from '../src/vehicles.js'
import { ballRadius } from '../src/beach-ball.js'
import { outingPose } from '../src/outing-motion.js'
import { createGame, vehicles } from '../src/game.js'
import { spaceFocusSelector } from '../src/outing-hud.js'
import { bellPad, kickContact, outings, strikeContact } from '../src/outings.js'

function driveTo(game, check, seconds = 28) {
  for (let frame = 0; frame < seconds * 60; frame++) {
    game.tick(1 / 60)
    if (check()) return
  }
  assert.fail('Vehicle did not reach its outing objective')
}

for (const id of Object.keys(outings)) {
  test(id + ' outing can be finished, replayed and left through the game controls', () => {
    const transitions = []
    const effects = []
    const game = createGame({
      change: state => {
        if (state.outing) transitions.push({ hold: state.outing.hold, round: state.outing.round })
      },
      outingEffect: name => effects.push(name),
    }, id)
    game.startOuting()
    const run = game.getState().outing
    if (id === 'sandpit' || id === 'bridge') {
      driveTo(game, () => run.ready)
      for (let i = 0; i < 3; i++) {
        game.action()
        assert.ok(run.hold > 0)
        game.setPaused(true)
        const held = run.hold
        game.tick(1)
        assert.equal(run.hold, held)
        game.setPaused(false)
        driveTo(game, () => !run.hold)
        assert.deepEqual(transitions.at(-1), { hold: 0, round: i + 1 })
      }
    } else if (id === 'free') {
      driveTo(game, () => run.arrived)
      for (let i = 0; i < 3; i++) {
        driveTo(game, () => !run.hold)
        game.action('serve')
        for (let j = 0; j < 450; j++) game.tick(1 / 60)
        assert.ok(run.ready)
        game.action()
        driveTo(game, () => run.round > i)
      }
    } else {
      for (let stop = 0; stop < run.site.stops.length; stop++) {
        game.action()
        if (id === 'road') driveTo(game, () => run.step > stop || run.done)
        else {
          driveTo(game, () => run.ready)
          game.action()
        }
      }
    }
    assert.ok(run.done)
    assert.equal(effects.filter(name => name === 'finish').length, 1)
    assert.ok(Number.isFinite(run.score))
    assert.equal(game.getState().stage, 0)
    game.action()
    assert.notEqual(game.getState().outing, run)
    assert.equal(game.getState().outing.round, 0)
    game.endOuting()
    assert.equal(game.getState().outing, null)
    assert.equal(game.getState().stage, 0)
  })
}

test('returning from an outing preserves a loaded bucket and the current construction step', () => {
  const game = createGame({}, 'sandpit')
  game.select('excavator')
  const ring = game.marker()
  game.goTo(ring.x, ring.z)
  driveTo(game, () => game.getState().canAct)
  game.action()
  driveTo(game, () => game.getState().stage === 1)
  game.startOuting()
  driveTo(game, () => game.getState().outing.ready)
  game.endOuting()
  assert.equal(game.fleet.excavator.loaded, true)
  assert.equal(game.getState().action, 'load')
  assert.ok(game.marker())
})

test('a second cab can operate the gantry with the first cab parked in the control ring', () => {
  const game = createGame({}, 'bridge')
  game.startOuting()
  driveTo(game, () => game.getState().outing.ready)
  for (let i = 0; i < 180; i++) game.tick(1 / 60)
  game.endOuting()
  game.select('crane')
  game.startOuting()
  const run = game.getState().outing
  driveTo(game, () => run.ready)
  assert.ok(run.approach)
  const { crane, excavator } = game.fleet
  assert.ok(Math.hypot(crane.x - excavator.x, crane.z - excavator.z) > 3.2)
  game.steering(1, 0)
  const before = run.trolley
  for (let i = 0; i < 24; i++) game.tick(1 / 60)
  assert.ok(run.trolley > before + 0.1)
  assert.ok(run.swing < run.trolley)
  game.steering(0, 0)
  game.action()
  assert.equal(run.round, 1)
})

test('ducklings can join out of order and hide elsewhere on the next visit', () => {
  const game = createGame({}, 'pond')
  game.startOuting()
  const run = game.getState().outing
  const stop = run.site.stops[2]
  game.goTo(stop.x, stop.z)
  driveTo(game, () => run.ready && run.target === stop)
  game.action()
  assert.equal(run.followers[0].home, 2)
  game.endOuting()
  game.startOuting()
  assert.notDeepEqual(game.getState().outing.site.stops, run.site.stops)
})

function bucketPoint(rig, game, progress, point) {
  const v = game.fleet.excavator
  rig.root.position.set(v.x, 0, v.z)
  rig.root.rotation.y = v.yaw
  rig.update({ ...outingPose(game.outing, v), progress })
  return rig.root.getObjectByName('digging bucket').localToWorld(point)
}

test('the shovel winds up, touches all three balls with its back and launches only on contact', () => {
  const events = []
  const game = createGame({ outingEffect: name => events.push(name) }, 'free')
  const rig = createVehicle('excavator')
  game.startOuting()
  const run = game.outing
  for (let i = 0; i < 3; i++) {
    driveTo(game, () => run.ready)
    const { x, z } = game.ball
    const centre = new Vector3(x, ballRadius, z)
    const gap = progress => bucketPoint(rig, game, progress, new Vector3(0, -0.42, -0.53)).distanceTo(centre)
    game.action()
    game.tick(kickContact - 0.05)
    assert.ok(gap(0.25) > gap(0) + 0.7)
    assert.ok(Math.abs(gap(0.5) - ballRadius) < 0.01)
    game.setPaused(true)
    const age = run.shot.age
    game.tick(1)
    assert.equal(run.shot.age, age)
    game.setPaused(false)
    game.action('serve')
    game.action()
    assert.equal(game.ball.z, z)
    assert.equal(game.ball.vz, 0)
    driveTo(game, () => game.ball.height > 0.9)
    assert.equal(events.filter(name => name === 'kick').length, i + 1)
    driveTo(game, () => run.round > i)
    assert.ok(Math.abs(game.ball.x - run.aim) < 0.2)
  }
  assert.ok(run.done)
})

test('the bell strike hits the spring button before the puck reaches the bell', () => {
  const effects = []
  const game = createGame({ outingEffect: name => effects.push(name) }, 'sandpit')
  game.select('excavator')
  game.startOuting()
  driveTo(game, () => game.outing.ready && game.outing.swing > 0.75)
  game.action()
  const contact = bucketPoint(createVehicle('excavator'), game, 0.5, new Vector3(0, -0.88, 0.29))
  assert.ok(contact.distanceTo(new Vector3(bellPad.x, 1.12, bellPad.z)) < 0.01)
  game.tick(strikeContact - 0.05)
  assert.deepEqual(effects, ['start'])
  driveTo(game, () => effects.includes('bell'))
  assert.deepEqual(effects, ['start', 'bonk', 'bell'])
})

for (const id of Object.keys(outings)) test(id + ' stays playable across all five cab changes', () => {
  const effects = []
  const game = createGame({ outingEffect: name => effects.push(name) }, id)
  for (const type of vehicles) {
    game.select(type)
    game.startOuting()
    const run = game.outing
    game.action()
    assert.equal(effects.at(-1), 'toot')
    for (let frame = 0; frame < 60 * 45 && !run.done; frame++) {
      game.tick(1 / 60)
      if (frame % 20 === 0 && run.ready && !run.hold && !run.done) game.action()
    }
    assert.ok(run.done, id + ' with ' + type)
    if (id === 'bridge') assert.deepEqual(run.deliveries, run.landingMarks)
    if (id === 'road') assert.ok(run.strips.size >= 3)
    if (id === 'depot') {
      driveTo(game, () => run.unloaded === 6)
      assert.equal(run.followers.length, 2)
    }
    if (id === 'pond' || id === 'bridge') {
      const score = run.score
      driveTo(game, () => run.finale > 1)
      game.action({ playmate: 2 })
      assert.equal(effects.at(-1), id === 'pond' ? 'quack' : 'boing')
      assert.equal(run.cheers[2], 0)
      assert.equal(run.score, score)
    }
    game.endOuting()
  }
})

test('turbo keeps the route, manual steering takes over and the action button can resume it', () => {
  const game = createGame({}, 'road')
  game.startOuting()
  const run = game.outing
  driveTo(game, () => run.arrived)
  game.action()
  assert.ok(run.boost > 0 && run.guided)
  game.steering(-1, 0)
  game.tick(1 / 60)
  assert.equal(run.guided, false)
  game.steering(0, 0)
  game.action()
  assert.equal(run.guided, true)
  driveTo(game, () => run.done)
})

test('leaving an outing still allows Space to operate the main worksite action', () => {
  // Returning from pause, outings, or workshop programmatically focuses the launcher button.
  assert.match(spaceFocusSelector, /\.outing-launch\b/)
  assert.match(spaceFocusSelector, /\.workshop-launch\b/)
  assert.match(spaceFocusSelector, /\.pause-toggle\b/)
  assert.match(spaceFocusSelector, /\.machine-tile\b/)
  assert.match(spaceFocusSelector, /\.work-button\b/)
})
