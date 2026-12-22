import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGame } from '../src/game.js'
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
