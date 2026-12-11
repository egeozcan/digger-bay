import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/game.js'
import { outings } from '../src/outings.js'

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
