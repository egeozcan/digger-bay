import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/game.js'
import { createSitePuzzles } from '../src/site-puzzles.js'

const builds = {
  sandpit: [[3, 'grade', 'mould']],
  pond: [[1, 'bank', 'ducks']],
  road: [[1, 'grade', 'paint']],
  depot: [[1, 'place', 'bay']],
  bridge: [[1, 'install', 'span']],
  firehouse: [[2, 'tip', 'flag'], [5, 'place', 'bricks']],
}

test('each order has three distinct choices and changes target and position on replay', () => {
  for (const roll of [0, 0.5, 0.999]) {
    const next = createSitePuzzles(() => roll)
    for (const [level, jobs] of Object.entries(builds)) {
      for (const [stage, , kind] of jobs) {
        let last
        for (let replay = 0; replay < 3; replay++) {
          const order = next(level, stage)
          assert.equal(order.kind, kind)
          assert.equal(order.choices.length, 3)
          assert.equal(new Set(order.choices).size, 3)
          assert.ok(order.choices.includes(order.target))
          if (last) {
            assert.notEqual(order.target, last.target)
            assert.notEqual(order.choices.indexOf(order.target), last.choices.indexOf(last.target))
          }
          last = order
        }
      }
    }
  }
})

test('children can count one through five objects and match all five numerals', () => {
  for (let n = 1; n <= 5; n++) {
    const next = createSitePuzzles(() => (n - 0.5) / 5)
    assert.equal(next('pond', 1).target, n)
    assert.equal(next('firehouse', 5).target, n)
    assert.equal(next('bridge', 1).target, n)
    assert.match(next('depot', 1).target, /^[A-Z]$/)
  }
})

// Operate only the normal job controls, stopping at the first unsolved order.
function followHand(game) {
  for (let i = 0; i < 60 * 180; i++) {
    const state = game.getState()
    if (state.complete || (state.puzzle && !state.puzzle.solved)) return state
    if (i % 15 === 0) {
      if (state.guidance === 'choose') game.select(state.suggested)
      else if (state.guidance === 'drive' && !state.drivingToRing) {
        const ring = game.marker()
        if (ring) game.goTo(ring.x, ring.z)
      } else if (state.canAct) game.action()
    }
    game.tick(1 / 60)
  }
  assert.fail('No puzzle or finish in ' + game.levelId)
}

for (const [level, jobs] of Object.entries(builds)) {
  test(level + ' waits for a correct picture before each scheduled work stroke', () => {
    const contacts = []
    const game = createGame({ contact: action => contacts.push(action) }, level)
    for (const [stage, action, kind] of jobs) {
      const state = followHand(game)
      const { puzzle } = state
      assert.equal(state.stage, stage)
      assert.equal(state.action, action)
      assert.equal(puzzle.kind, kind)
      assert.equal(state.guidance, null)
      assert.equal(state.canAct, false)
      assert.equal(state.busy, true)
      assert.equal(state.preview, false)
      const before = structuredClone(game.fleet)
      const choices = [...puzzle.choices]
      const miss = choices.find(value => value !== puzzle.target)
      for (let i = 0; i < 50; i++) {
        game.action()
        game.tick(0.5)
      }
      game.resetVehicles()
      game.startOuting()
      assert.equal(game.outing, null)
      assert.equal(game.getState().puzzle, puzzle)
      assert.equal(game.getState().stage, stage)
      assert.equal(game.answerPuzzle(puzzle, 'invalid'), undefined)
      assert.equal(puzzle.missed, null)
      assert.equal(game.answerPuzzle(puzzle, miss), false)
      assert.equal(game.answerPuzzle(puzzle, miss), false)
      game.setPaused(true)
      assert.equal(game.answerPuzzle(puzzle, puzzle.target), undefined)
      game.tick(5)
      game.setPaused(false)
      assert.equal(game.getState().puzzle, puzzle)
      assert.equal(puzzle.missed, miss)
      assert.deepEqual(puzzle.choices, choices)
      assert.equal(contacts.length, stage)
      assert.equal(game.getState().builtSteps, stage)
      assert.deepEqual(game.fleet, before)

      assert.equal(game.answerPuzzle(puzzle, puzzle.target), true)
      assert.equal(game.answerPuzzle(puzzle, miss), undefined)
      game.setPaused(true)
      game.tick(5)
      assert.equal(game.getState().puzzle, puzzle)
      game.setPaused(false)
      for (let i = 0; i < 360 && game.getState().stage === stage; i++) game.tick(1 / 60)
      assert.equal(game.getState().stage, stage + 1)
      assert.equal(contacts.length, stage + 1)
      assert.equal(contacts.at(-1), action)
    }
    assert.ok(followHand(game).complete)
  })
}

test('restart discards the old question and a different site or outing carries no puzzle', () => {
  const game = createGame({}, 'pond')
  const first = followHand(game).puzzle
  game.setPaused(true)
  game.resetWorld()
  assert.equal(game.getState().puzzle, undefined)
  const replay = followHand(game).puzzle
  assert.notEqual(first.target, replay.target)
  assert.equal(game.answerPuzzle(first, replay.target), undefined)
  assert.equal(replay.solved, false)
  game.setPaused(true)
  game.startLevel('depot')
  game.startOuting()
  assert.ok(game.outing)
  assert.equal(game.getState().puzzle, undefined)
  game.endOuting()
  game.startLevel('free')
  game.select('excavator')
  game.action()
  game.tick(0.5)
  assert.ok(game.work)
  assert.ok(!game.getState().puzzle)
})
