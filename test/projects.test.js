import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Scene, Texture, Vector3 } from 'three'
import { sites } from '../src/game.js'
import { createSandboxSand, sandPatch } from '../src/sandbox-sand.js'
import { createWorld } from '../src/world.js'

test('the installed timber deck and its ramps support vehicles above the water', () => {
  const scene = new Scene()
  const world = createWorld(scene, new Texture())
  const { x, z } = sites.bridge.destination
  world.setDig(2, x, z)
  world.setProject('bridge', 1, false, sites)
  assert.ok(world.groundHeight(x, z) < 0)
  world.setProject('bridge', 2, true, sites)
  const deck = world.groundHeight(x, z)
  assert.ok(deck > 0.6)
  for (const side of [-1, 1]) {
    assert.equal(world.groundHeight(x, z + side), deck)
    const ramp = world.groundHeight(x + side * 3, z)
    assert.ok(ramp > 0 && ramp < deck)
  }
  world.resetWorksite()
  assert.equal(world.groundHeight(x, z), 0)
})

test('switching sites restores solid ground and clears delivered material, even mid-job', () => {
  const scene = new Scene()
  const world = createWorld(scene, new Texture())
  const { x, z } = sites.pond
  world.setProject('pond', 1, false, sites)
  const terrain = createSandboxSand({ stockpiles: false })
  const volume = terrain.dig({ x, z }, 0, 0.56)
  terrain.pile(sites.bank, volume)
  terrain.tick(2)
  world.setSandboxSand(terrain)
  assert.ok(world.groundHeight(x, z) < 0)
  assert.ok(world.groundHeight(sites.bank.x, sites.bank.z) > 0)

  world.resetWorksite()
  scene.updateMatrixWorld(true)
  assert.equal(world.groundHeight(x, z), 0)
  const ray = new Raycaster(new Vector3(x + 0.02, 5, z + 0.02), new Vector3(0, -1, 0))
  const dirt = ray.intersectObjects(scene.children, false).filter((hit) => hit.object.visible && hit.object.material.map)
  assert.ok(dirt.some((hit) => Math.abs(hit.point.y) < 0.001))
  assert.ok(!dirt.some((hit) => hit.object.geometry.hasAttribute('pitInterior')))
  assert.equal(world.groundHeight(sites.bank.x, sites.bank.z), 0)
  assert.equal(scene.getObjectByName('Sandbox sand').visible, false)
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
    for (const [i, site] of sites.road.entries()) {
      assert.equal(world.groundHeight(site.x, site.z) > 0.1, i < stage,
        'parking rings follow the surface of each finished road section')
    }
    assert.equal(visible('Rubber duck').length, 0)
  }
  world.setProject('pond', 2, true, sites)
  assert.equal(visible('Rubber duck')[0], duck)
})

test('travelling and replaying restore the destination scenery, then the original Free Play coast', () => {
  const scene = new Scene()
  const world = createWorld(scene, new Texture())
  const coast = scene.getObjectByName('Digger Bay coast')
  const originalFog = scene.fog.color.clone()
  const cameraObstacles = world.cameraObstacles
  const coastalObstacles = [...cameraObstacles]
  let previous
  for (const [id, landmark] of [
    ['sandpit', 'Ferris wheel'], ['pond', 'Windmill sails'], ['road', 'City streetcar'],
    ['depot', 'Departing cargo plane'], ['bridge', 'Cable car'],
  ]) {
    world.resetWorksite(id)
    world.setProject(id, 0, false, sites)
    const prop = scene.getObjectByName(landmark)
    assert.ok(prop)
    assert.equal(coast.visible, false)
    assert.notDeepEqual(cameraObstacles, coastalObstacles)
    if (previous) assert.equal(scene.getObjectByName(previous), undefined)
    if (id === 'depot') {
      world.update(12, 12)
      const runway = prop.position.y
      world.setProject(id, 4, true, sites)
      world.update(4, 16)
      assert.ok(prop.position.y > runway + 1)
      world.resetWorksite(id)
      world.update(0, 16)
      assert.equal(scene.getObjectByName(landmark), prop)
      assert.equal(prop.position.y, runway)
    }
    previous = landmark
  }
  world.resetWorksite('free')
  assert.equal(scene.getObjectByName(previous), undefined)
  assert.equal(coast.visible, true)
  assert.deepEqual(scene.fog.color, originalFog)
  assert.equal(world.cameraObstacles, cameraObstacles)
  assert.deepEqual(cameraObstacles, coastalObstacles)
})

test('starting in a project defers the Free Play coast and reuses it on later visits', () => {
  const scene = new Scene()
  const world = createWorld(scene, new Texture(), 'sandpit')
  assert.ok(scene.getObjectByName('Ferris wheel'))
  assert.equal(scene.getObjectByName('Digger Bay coast'), undefined)
  world.resetWorksite('free')
  const coast = scene.getObjectByName('Digger Bay coast')
  const obstacles = [...world.cameraObstacles]
  assert.ok(coast.visible)
  world.resetWorksite('pond')
  assert.equal(coast.visible, false)
  world.resetWorksite('free')
  assert.equal(scene.getObjectByName('Digger Bay coast'), coast)
  assert.deepEqual(world.cameraObstacles, obstacles)
})

test('flat sand uses fewer triangles and refines both sides of a tile boundary when worked', () => {
  const scene = new Scene()
  const world = createWorld(scene, new Texture(), 'sandpit')
  const terrain = createSandboxSand({ stockpiles: false })
  world.setSandboxSand(terrain)
  const mesh = scene.getObjectByName('Sandbox sand')
  const { index, drawRange, attributes: { position, pitInterior } } = mesh.geometry
  const flat = drawRange.count
  assert.ok(flat < index.count / 4)
  function checkSurface() {
    let area = 0
    for (let i = 0; i < drawRange.count; i += 3) {
      const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2)
      const twiceArea = (position.getZ(b) - position.getZ(a)) * (position.getX(c) - position.getX(a))
        - (position.getX(b) - position.getX(a)) * (position.getZ(c) - position.getZ(a))
      assert.ok(twiceArea > 0)
      area += twiceArea / 2
    }
    const { minX, maxX, minZ, maxZ } = sandPatch
    assert.equal(area, (maxX - minX) * (maxZ - minZ))
  }
  checkSurface()
  terrain.grade({ x: -2, z: 2 }, 0)
  world.setSandboxSand(terrain)
  assert.ok(drawRange.count > flat)
  const used = new Set(index.array.subarray(0, drawRange.count))
  for (let i = 0; i < pitInterior.count; i++) {
    if (terrain.worked[i]) assert.ok(used.has(i))
  }
  const version = index.version
  terrain.dig({ x: -2, z: 2 }, 0, 0.6)
  world.setSandboxSand(terrain)
  assert.equal(index.version, version)
  checkSurface()
  for (const x of [-2.4, -1.6]) for (const z of [1.4, 2.6]) {
    const ray = new Raycaster(new Vector3(x, 3, z), new Vector3(0, -1, 0))
    const [hit] = ray.intersectObject(mesh)
    assert.ok(Math.abs(hit.point.y - terrain.heightAt(x, z)) < 1e-6)
  }
  world.setSandboxSand(createSandboxSand({ stockpiles: false }))
  assert.equal(drawRange.count, flat)
  checkSurface()
})

test('sandbox buffer updates cover local edits, surface-only grading, and a fresh yard', () => {
  const scene = new Scene()
  const world = createWorld(scene, new Texture())
  const terrain = createSandboxSand({ stockpiles: false })
  world.setSandboxSand(terrain)
  const { position, normal, pitInterior } = scene.getObjectByName('Sandbox sand').geometry.attributes
  const attributes = [position, normal, pitInterior]
  const uploaded = attributes.map(attribute => attribute.array.slice())
  for (const attribute of attributes) attribute.onUploadCallback()
  const versions = attributes.map(attribute => attribute.version)
  function uploadChanges() {
    let count = 0
    for (const [i, attribute] of attributes.entries()) {
      if (versions[i] !== attribute.version) {
        for (const { start, count: length } of attribute.updateRanges) {
          uploaded[i].set(attribute.array.subarray(start, start + length), start)
          count += length
        }
        versions[i] = attribute.version
        attribute.clearUpdateRanges()
      }
      assert.deepEqual(uploaded[i], attribute.array)
    }
    return count
  }

  terrain.grade({ x: 0, z: 0 }, 0)
  world.setSandboxSand(terrain)
  assert.equal(position.version, versions[0])
  assert.equal(normal.version, versions[1])
  assert.ok(uploadChanges() > 0)
  assert.ok(uploaded[2].some(value => value > 0))

  terrain.dig({ x: 0, z: 0 }, 0, 0.6)
  world.setSandboxSand(terrain)
  terrain.pile({ x: 4, z: 3 }, 0.8)
  world.setSandboxSand(terrain)
  const count = uploadChanges()
  assert.ok(count > 0 && count < position.array.length)
  world.resetWorksite()
  world.setSandboxSand(createSandboxSand({ stockpiles: false }))
  uploadChanges()
  assert.ok(uploaded[2].every(value => value === 0))
  assert.ok(uploaded[0].every((value, i) => i % 3 !== 1 || value === 0))
})
