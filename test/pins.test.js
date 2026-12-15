import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { differences, recordAll } from './pins/record.js'

// Pinned from the existing levels before Fire Station was added. A level that
// is meant to change gets a new baseline from `node test/pins/generate.js`.
test('the existing levels, Free Play and their ground still behave as recorded', () => {
  const baseline = JSON.parse(readFileSync(new URL('./pins/baseline.json', import.meta.url), 'utf8'))
  const drift = differences(baseline, recordAll())
  assert.deepEqual(drift, [], 'behaviour changed:\n' + drift.join('\n'))
})
