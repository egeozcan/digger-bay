import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createClubhouse, rooms, roofs } from '../src/clubhouse.js'

test('any four rooms, including repeats, can have any roof', () => {
  for (const roof of roofs) {
    const tower = createClubhouse()
    tower.add(roof)
    assert.deepEqual(tower.stack, [])
    for (const room of [...rooms, rooms[0]]) tower.add(room)
    tower.add(rooms[2])
    assert.deepEqual(tower.choices, roofs)
    tower.add(roof)
    assert.deepEqual(tower.stack, [...rooms, rooms[0], roof])
    assert.deepEqual(tower.choices, roofs)
    tower.add(roofs[1])
    assert.deepEqual(tower.stack, [...rooms, rooms[0], roofs[1]])
    tower.undo()
    assert.deepEqual(tower.choices, roofs)
    tower.undo()
    assert.deepEqual(tower.choices, rooms)
  }
})

test('demolition restores the whole tower until another one begins', () => {
  const tower = createClubhouse()
  for (const part of [...rooms, 'Mole', 'Rocket']) tower.add(part)
  tower.knockDown()
  tower.knockDown()
  assert.deepEqual(tower.stack, [])
  assert.ok(tower.restoring)
  tower.undo()
  assert.deepEqual(tower.stack, [...rooms, 'Mole', 'Rocket'])
  tower.knockDown()
  tower.add('Rabbit')
  tower.undo()
  tower.undo()
  assert.deepEqual(tower.stack, [])
  assert.equal(tower.restoring, false)
  assert.equal(createClubhouse().restoring, false)
})
