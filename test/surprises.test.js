import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGame } from '../src/game.js'
import { PerspectiveCamera } from 'three'
import { createChaseCamera } from '../src/chase-camera.js'
import { stand } from '../src/dino-dig.js'
import { findPlace, findRow } from '../src/places.js'
import { differences, pinnedLevels, recordLevel } from './pins/record.js'

export const levelIds = ['free', 'sandpit', 'pond', 'road', 'depot', 'bridge', 'firehouse']
export function seeded(seed = 7) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
}

test('with the surprises on, every recorded level still plays exactly as before', () => {
  const baseline = JSON.parse(readFileSync(new URL('./pins/baseline.json', import.meta.url), 'utf8'))
  for (const id of pinnedLevels) {
    const drift = differences(baseline.levels[id], recordLevel(id, { surprises: true, random: seeded() }))
    assert.deepEqual(drift, [], id + ' changed:\n' + drift.join('\n'))
  }
})

test('without the option nothing is alive', () => {
  const game = createGame({}, 'free')
  assert.equal(game.surprises, null)
  assert.equal(game.getState().surprise, undefined)
})

test('every level has room for a lantern, a hill and a row of three hills', () => {
  for (const id of levelIds) {
    const game = createGame({}, id, { surprises: true, random: seeded(3) })
    const { yard } = game.surprises
    for (let i = 0; i < 6; i++) {
      const place = findPlace(yard, { min: 8, max: 24 })
      assert.ok(place, id + ' has no open place')
      assert.ok(yard.open(place.x, place.z) && yard.reaches(place.x, place.z))
    }
    assert.equal(findRow(yard)?.spots.length, 3, id + ' has no room for three hills')
  }
})

// A child who taps whatever is on offer, for minutes, with all three alive.
function tapAround(game, seconds, watch = () => {}) {
  const { surprises } = game, { dino, night, mole } = surprises.features
  const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
  for (let frame = 0; frame < seconds * 30; frame++) {
    game.tick(1 / 30)
    watch(frame / 30)
    if (frame % 45 || surprises.holding) continue
    const state = game.getState()
    if (state.puzzle) game.answerPuzzle(state.puzzle, state.puzzle.target)
    else if (state.busy) continue
    else if (surprises.stage.holder === 'dino') {
      const { choice, bone } = dino.view
      if (choice) surprises.tap('dino', 'pick' + choice.picks.findIndex((p) => p.right))
      else if (bone) surprises.tap('dino', 'bone')
    } else if (surprises.stage.holder === 'night') {
      const asleep = night.view.lanterns.filter((l) => l.present && l.state === 'asleep')
        .sort((a, b) => near(a, surprises.yard.body) - near(b, surprises.yard.body))[0]
      if (asleep) surprises.tap('night', asleep.id)
    } else if (surprises.stage.holder === 'mole') {
      if (mole.round === 'hat') surprises.tap('mole', 'hill' + mole.view.hills.findIndex((h) => !h.gone && near(h, mole.view) < 0.1))
      else surprises.tap('mole', mole.view.bump.on ? 'bump' : 'mole')
    } else if (state.guidance === 'choose') game.select(state.suggested)
    else if (state.guidance === 'drive') {
      const ring = game.marker()
      if (ring && !state.drivingToRing) game.goTo(ring.x, ring.z)
    } else if (state.guidance === 'ready') game.action()
  }
}

test('all three can be finished in one visit to Free Play, one invitation at a time', () => {
  for (const seed of [1, 4, 8]) {
    const game = createGame({}, 'free', { surprises: true, random: seeded(seed) })
    const { surprises } = game, { dino, night, mole } = surprises.features
    let longest = 0, held = 0
    game.surprises.toggleNight()
    tapAround(game, 600, () => {
      held = surprises.holding ? held + 1 / 30 : 0
      longest = Math.max(longest, held)
      assert.ok(!(night.view.guide.on && mole.leading), 'two guides at once')
    })
    assert.equal(night.view.awake, 5, seed + ': lanterns')
    assert.equal(dino.view.found, 5, seed + ': bones')
    assert.equal(mole.tile().found, 3, seed + ': rounds')
    assert.ok(longest < 9, seed + ': held for ' + longest)
    assert.equal(surprises.shot, null)
  }
})

test('the moon goes first when the child presses it, whoever else is waiting', () => {
  for (const seed of [2, 6]) {
    const game = createGame({}, 'free', { surprises: true, random: seeded(seed) })
    for (let i = 0; i < 30 * 6; i++) game.tick(1 / 30)
    assert.equal(game.surprises.stage.holder, 'dino')
    game.surprises.toggleNight()
    for (let i = 0; i < 30 * 4; i++) game.tick(1 / 30)
    assert.equal(game.surprises.stage.holder, 'night')
  }
})

test('every building level can be finished at night with all three alive, and Digby follows to the next', () => {
  for (const id of levelIds.slice(1)) {
    const game = createGame({}, id, { surprises: true, random: seeded(5) })
    game.surprises.toggleNight()
    for (let round = 0; round < 60 && !game.getState().complete; round++) tapAround(game, 5)
    assert.ok(game.getState().complete, id + ' is finished')
    tapAround(game, 240)
    assert.equal(game.surprises.features.mole.tile().found, 3, id + ': Digby found three times')
    const next = game.getState().nextLevelId
    if (game.getState().busy) continue
    game.action()
    assert.equal(game.levelId, next)
    assert.equal(game.surprises.features.mole.view.roof, game.active)
    assert.ok(game.surprises.features.night.view.on, 'the night goes on')
  }
})

const run = (game, seconds, until = () => false) => {
  for (let t = 0; t < seconds; t += 1 / 30) {
    if (until()) return true
    game.tick(1 / 30)
  }
  return until()
}
const playing = (level, seed) => createGame({}, level, { surprises: true, random: seeded(seed) })

test('a newer choice wins over the lantern tile', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const game = playing('sandpit', seed)
    run(game, 3)
    game.select(game.getState().suggested)
    run(game, 1)
    const ring = game.marker()
    game.surprises.visit('night')
    run(game, 0.6)
    assert.ok(game.goTo(ring.x, ring.z))
    run(game, 12)
    const v = game.fleet[game.active]
    assert.ok(Math.hypot(v.x - ring.x, v.z - ring.z) < 1.5, seed + ': at the ring')

    const free = playing('free', seed), { night, dino } = free.surprises.features
    run(free, 20)
    free.surprises.visit('night')
    run(free, 1)
    free.surprises.visit('dino')
    run(free, 30, () => {
      assert.ok(!(night.view.guide.on && free.surprises.stage.holder === 'dino'), seed + ': one guide at a time')
      return dino.view.found === 1
    })
  }
})

test('the camera comes back for an outing, a walk and a reset', () => {
  const leave = {
    outing: (game) => game.startOuting(),
    walk: (game) => game.hopOff(),
    reset: (game) => game.resetVehicles(),
  }
  for (const [name, go] of Object.entries(leave)) {
    const game = playing('free', 3)
    run(game, 4)
    game.surprises.stage.look({ x: 0, y: 1, z: 0, heading: 0, pitch: 0.5, width: 5, radius: 9, attraction: true })
    go(game)
    assert.equal(game.surprises.focus, null, name)
  }
  // A stick pushed all through a show lets go of it on foot, too.
  const game = playing('free', 3)
  run(game, 4)
  game.hopOff()
  game.surprises.stage.look({ x: 0, y: 1, z: 0, heading: 0, pitch: 0.5, width: 5, radius: 9, attraction: true })
  game.surprises.stage.hold(1)
  game.steering(0, 1)
  run(game, 0.5)
  assert.ok(game.surprises.focus)
  run(game, 1)
  assert.equal(game.surprises.focus, null)
})

test('daylight in the middle of the first star show only puts it off', () => {
  const game = playing('free', 4), { view } = game.surprises.features.night
  game.surprises.toggleNight()
  assert.ok((tapAround(game, 400, () => {
    if (view.show && !view.badge && view.on) game.surprises.toggleNight()
  }), !view.on), 'the show was on')
  assert.ok(!view.show && !view.badge)
  game.surprises.toggleNight()
  assert.ok(run(game, 90, () => view.badge), 'it comes back')
})

test('dusk falls while a puzzle waits', () => {
  const game = playing('sandpit', 1)
  assert.ok((tapAroundUntilPuzzle(game), game.getState().puzzle))
  game.surprises.toggleNight()
  run(game, 3)
  assert.equal(game.surprises.features.night.view.level, 1)
  assert.ok(game.getState().puzzle)
})
function tapAroundUntilPuzzle(game) {
  for (let i = 0; i < 9000 && !game.getState().puzzle; i++) {
    game.tick(1 / 30)
    const state = game.getState()
    if (i % 30 || state.busy) continue
    if (state.guidance === 'choose') game.select(state.suggested)
    else if (state.guidance === 'drive') game.goTo(game.marker().x, game.marker().z)
    else if (state.guidance === 'ready') game.action()
  }
}

test('the camera looks over the museum stand instead of down on the cab', () => {
  const board = { x: stand.x, z: stand.z, radius: stand.radius, height: 4.2, over: true }
  for (const aspect of [1180 / 760, 390 / 844, 844 / 390]) for (const type of ['excavator', 'truck', 'walker']) {
    for (let turn = 0; turn < 24; turn++) for (const away of [4.5, 7, 10, 13]) {
      const bearing = turn * Math.PI / 12, v = { type, yaw: bearing, speed: 0, x: stand.x + away * Math.sin(bearing), z: stand.z + away * Math.cos(bearing) }
      const camera = new PerspectiveCamera(42, 1, 0.1, 400), chase = createChaseCamera(camera, [board])
      chase.resize(aspect)
      for (let i = 0; i < 90; i++) chase.update(v, 1 / 20, 0, { v }, null)
      const back = Math.hypot(camera.position.x - v.x, camera.position.z - v.z), down = Math.atan2(camera.position.y - 1.6, back)
      assert.ok(down < 0.75, `${type} ${away} m in front, ${aspect.toFixed(1)}: looks down ${(down * 57.3) | 0} degrees`)
    }
  }
})

test('the hand leaves a bone alone while Digby has the stage', () => {
  const game = playing('free', 3), { surprises } = game
  run(game, 9)
  surprises.visit('dino')
  assert.ok(run(game, 20, () => game.getState().offered === 'dino'))
  assert.ok(game.getState().surprise.pointing)
  surprises.visit('mole')
  assert.ok(run(game, 20, () => surprises.stage.holder === 'mole'))
  assert.ok(!game.getState().surprise.pointing)
})
