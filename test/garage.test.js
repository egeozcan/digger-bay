import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGarage, customers, parts } from '../src/garage.js'

test('all 81 builds can test drive, replay, refit and welcome another customer', () => {
  for (const wheels of parts.wheels) for (const tool of parts.tool) for (const hat of parts.hat) {
    const garage = createGarage()
    for (const customer of customers) {
      assert.equal(garage.customer, customer)
      assert.deepEqual(garage.selected, {})
      assert.equal(garage.slot, 'wheels')
      for (const item of [wheels, tool, hat]) {
        garage.drive()
        garage.next()
        assert.equal(garage.driving, false)
        garage.fit(item)
      }
      assert.equal(garage.ready, true)
      garage.drive()
      garage.drive()
      assert.equal(garage.driving, true)
      assert.deepEqual(garage.selected, { wheels, tool, hat })
      garage.edit('tool')
      assert.equal(garage.driving, false)
      garage.fit('Scoop')
      assert.deepEqual(garage.selected, { wheels, tool: 'Scoop', hat })
      garage.drive()
      const next = garage.nextCustomer
      garage.next()
      garage.next()
      assert.equal(garage.customer, next)
    }
    assert.equal(garage.customer, customers[0])
  }
})

test('children may start anywhere and repeated or stale choices never skip a slot', () => {
  const garage = createGarage()
  garage.edit('hat')
  garage.fit('Crown')
  garage.fit('Crown')
  assert.equal(garage.slot, 'wheels')
  garage.fit('Tracks')
  garage.fit('Tracks')
  assert.equal(garage.slot, 'tool')
  assert.equal(garage.selected.hat, 'Crown')
  assert.equal(garage.ready, false)
  assert.deepEqual(createGarage().selected, {})
})
