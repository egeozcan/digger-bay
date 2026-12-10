import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Scene, Texture, Vector3 } from 'three'
import { sites } from '../src/game.js'
import { createWorld } from '../src/world.js'

test('switching sites restores solid ground and clears delivered material, even mid-job', () => {
  const scene = new Scene()
  const world = createWorld(scene, new Texture())
  const { x, z } = sites.pond
  world.setProject('pond', 1, false, sites)
  world.setDig(1, x, z)
  world.setFill('flat', -7, 6)
  world.setFill('pile', 4.8, 0.35)
  assert.ok(world.groundHeight(x, z) < 0)
  assert.equal(scene.getObjectByName('Graded sand').count, 1)
  assert.equal(scene.getObjectByName('Delivered sand').visible, true)

  world.resetWorksite()
  scene.updateMatrixWorld(true)
  assert.equal(world.groundHeight(x, z), 0)
  const ray = new Raycaster(new Vector3(x + 0.02, 5, z + 0.02), new Vector3(0, -1, 0))
  const dirt = ray.intersectObjects(scene.children, false).filter((hit) => hit.object.material.map)
  assert.ok(dirt.some((hit) => Math.abs(hit.point.y) < 0.001))
  assert.ok(!dirt.some((hit) => hit.object.geometry.hasAttribute('pitInterior')))
  assert.equal(scene.getObjectByName('Graded sand').count, 0)
  assert.equal(scene.getObjectByName('Delivered sand').visible, false)
  assert.ok(scene.getObjectByName('Construction projects').children.every((part) => !part.visible))
})

test('scenery shows each built section, retains the completed project, and reuses the same props', () => {
  const scene = new Scene()
  const world = createWorld(scene, new Texture())
  const visible = (name) => {
    const found = []
    scene.traverseVisible((node) => {
      if (node.name === name) found.push(node)
    })
    return found
  }
  world.setProject('sandpit', 0, false, sites)
  assert.equal(visible('Sandbox flag').length, 1)
  assert.equal(visible('Timber sandbox with sandcastle').length, 0)
  world.setProject('sandpit', 4, true, sites)
  assert.equal(visible('Timber sandbox with sandcastle').length, 1)
  world.resetWorksite()
  world.setProject('pond', 1, false, sites)
  assert.equal(visible('Rubber duck').length, 0)
  world.setProject('pond', 2, true, sites)
  const [duck] = visible('Rubber duck')
  world.update(0.016, 1)
  const before = duck.position.clone()
  world.update(0.016, 1.3)
  assert.ok(before.distanceTo(duck.position) > 0.001)
  assert.equal(visible('Spring water').length, 1)
  world.resetWorksite()
  for (let stage = 0; stage <= 3; stage++) {
    world.setProject('road', stage, stage === 3, sites)
    world.setProject('road', stage, stage === 3, sites)
    assert.equal(visible('Chalk guides and gravel').length, 3 - stage)
    assert.equal(visible('Freshly paved road with lane markings').length, stage)
    assert.equal(visible('Rubber duck').length, 0)
  }
  world.setProject('pond', 2, true, sites)
  assert.equal(visible('Rubber duck')[0], duck)
})
