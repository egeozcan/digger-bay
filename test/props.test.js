import test from 'node:test'
import assert from 'node:assert/strict'
import { LinearMipmapLinearFilter, Matrix4, Raycaster, RGFormat, Scene, Vector3 } from 'three'
import { createCargo, createPaintedProp } from '../src/cargo.js'
import { createInteractiveProps } from '../src/interactive-props.js'
import { createWorldInteractions, worldConfigs } from '../src/interactions.js'
import { createLevelScenery } from '../src/level-worlds.js'
import { createOutingScenery } from '../src/outing-scenery.js'
import { bagInterval } from '../src/outings.js'
import { metal, propMaterial, propTextures, timber } from '../src/prop-material.js'
import { loadHeights } from '../src/collisions.js'
import { createPropContacts } from '../src/presentation.js'
import { layer } from '../src/prop-textures.js'
import { cargoFootprints } from '../src/worksite-geometry.js'

test('cargo details stay within lifting clearances and share one mesh per load type', () => {
  for (const [kind, [width, depth]] of Object.entries(cargoFootprints)) {
    const load = createCargo(kind)
    const { geometry, material } = load
    assert.equal(geometry, createCargo(kind).geometry)
    assert.equal(material, createCargo('pallet').material)
    assert.ok(!Array.isArray(material))
    geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox
    assert.ok(Math.max(-min.x, max.x) <= width + 1e-6, kind)
    assert.ok(Math.max(-min.z, max.z) <= depth + 1e-6, kind)
    assert.ok(Math.abs(min.y) < 1e-6, kind)
    assert.ok(max.y <= loadHeights[kind] + 1e-6, kind)
    assert.ok(geometry.index.count / 3 <= 3500, kind)
    const tiles = new Set()
    const { finish } = geometry.attributes
    for (let i = 0; i < finish.count; i++) tiles.add(finish.getX(i))
    if (kind === 'roof') assert.ok(tiles.has(layer.shingle))
    else assert.ok(tiles.has(layer.labels) || tiles.has(layer.badges), kind)
  }
})

test('mixed parts keep their finish and local texture coordinates through rotation and batching', () => {
  const prop = angle => createPaintedProp('test', ({ box, tube, flag }) => {
    box(timber('#bb8351'), 0, 0, 0, 2, 0.1, 0.3, 0, 0, angle)
    tube(metal('#9c9785'), 0, 0, 0, 0.1, 0.1, 0.3, angle)
    flag(0, 1, 0, 1, 0.4, '#df6654')
  })
  const { geometry } = prop(0)
  const { position, propUV, finish } = geometry.attributes
  assert.ok(geometry.index)
  assert.equal(propUV.count, position.count)
  assert.equal(finish.count, position.count)
  assert.deepEqual(propUV.array, prop(0.9).geometry.attributes.propUV.array)
  const layers = new Set()
  for (let i = 0; i < geometry.index.count; i += 3) {
    const tile = finish.getX(geometry.index.getX(i))
    layers.add(tile)
    assert.equal(finish.getX(geometry.index.getX(i + 1)), tile)
    assert.equal(finish.getX(geometry.index.getX(i + 2)), tile)
  }
  assert.deepEqual(layers, new Set([layer.timber, layer.end, layer.steel, layer.canvas]))
})

test('a bowling set shares a draw, skips idle uploads and follows knockdown and reset', () => {
  const interactions = createWorldInteractions('road')
  const props = createInteractiveProps('road', interactions)
  const cones = props.root.getObjectByName('Knockable traffic cone')
  const items = interactions.state.knockables.filter(item => item.kind === 'cone')
  assert.equal(cones.count, items.length)
  props.update(0, 0)
  const idle = cones.instanceMatrix.version
  const rest = cones.instanceMatrix.array.slice()
  props.update(1, 1 / 60)
  assert.equal(cones.instanceMatrix.version, idle)
  const cone = items[0]
  Object.assign(cone, { x: cone.homeX + 8, tilt: Math.PI / 2, knocked: true })
  props.update(2, 1 / 60)
  const pose = new Matrix4()
  cones.getMatrixAt(0, pose)
  const base = new Vector3().setFromMatrixPosition(pose)
  assert.ok(Math.abs(base.x - cone.x) < 1e-5 && base.y > 0)
  assert.ok(cones.boundingSphere.containsPoint(base))
  Object.assign(cone, { x: cone.homeX, tilt: 0, knocked: false })
  props.update(3, 1 / 60)
  assert.deepEqual(cones.instanceMatrix.array, rest)
  props.dispose()
})

test('prop finishes share a mipmapped two-channel array with a bounded footprint', () => {
  const tiles = propTextures()
  const { width, height, depth, data } = tiles.image
  assert.ok(tiles.isDataArrayTexture && tiles.generateMipmaps)
  assert.equal(tiles.format, RGFormat)
  assert.equal(tiles.minFilter, LinearMipmapLinearFilter)
  assert.equal(depth, Object.keys(layer).length)
  assert.equal(data.byteLength, width * height * 2 * depth)
  assert.ok(data.byteLength <= 3 * 1024 * 1024)
  // Canvas-printed graphics are filled in the browser. The material tiles
  // have pigment and relief even in the canvas-free fallback used here.
  const bytes = 2 * width * height
  for (let i = 0; i < layer.labels; i++) {
    const tile = data.subarray(i * bytes, (i + 1) * bytes)
    for (const channel of [0, 1]) {
      assert.ok(tile.some((v, j) => j % 2 === channel && v !== tile[channel]), Object.keys(layer)[i])
    }
  }
  tiles.dispose()
})

test('every level batches its painted props with valid UVs and a single finish per triangle', () => {
  for (const id of Object.keys(worldConfigs)) {
    const groups = [createInteractiveProps(id, createWorldInteractions(id))]
    if (id !== 'free') groups.push(createLevelScenery(id))
    const checked = new Set()
    let triangles = 0, batches = 0
    for (const group of groups) {
      group.root.traverse(mesh => {
        if (mesh.material !== propMaterial) return
        const { geometry, name } = mesh
        const { index, attributes: { position, propUV, finish } } = geometry
        const count = index?.count ?? position.count
        triangles += count / 3 * (mesh.isInstancedMesh ? mesh.count : 1)
        batches++
        if (checked.has(geometry)) return
        checked.add(geometry)
        assert.equal(propUV.count, position.count, name)
        assert.ok(propUV.array.every(Number.isFinite), name)
        const tile = i => finish.getX(index ? index.getX(i) : i)
        for (let i = 0; i < count; i += 3) {
          const first = tile(i)
          assert.ok(first <= layer.badges && first === tile(i + 1) && first === tile(i + 2), name)
        }
      })
      group.dispose()
    }
    // Include all instances, even the ones outside the camera frustum.
    assert.ok(batches > 0 && batches <= 50, `${id}: ${batches} painted batches`)
    assert.ok(triangles <= 115000, `${id}: ${triangles} painted triangles`)
  }
})

test('musical planks share a draw, depress independently and return without idle uploads', () => {
  const interactions = createWorldInteractions('free')
  const props = createInteractiveProps('free', interactions)
  const keys = props.root.getObjectByName('Musical planks')
  const xylo = interactions.state.xylophones[0]
  assert.equal(keys.count, xylo.keys)
  const rest = keys.instanceMatrix.array.slice()
  props.update(0, 0)
  const version = keys.instanceMatrix.version
  xylo.keyStates[3].press = 1
  props.update(1, 0.1)
  assert.equal(keys.instanceMatrix.version, version + 1)
  const expected = rest.slice()
  expected[3 * 16 + 13] = -0.048
  assert.deepEqual(keys.instanceMatrix.array, expected)
  props.update(2, 0.1)
  assert.equal(keys.instanceMatrix.version, version + 1)
  xylo.keyStates[3].press = 0
  props.update(3, 0.1)
  assert.deepEqual(keys.instanceMatrix.array, rest)
  props.dispose()
})

test('the Free Play ramp matches the drivable rise and leaves all seven keys clear', () => {
  const interactions = createWorldInteractions('free')
  const props = createInteractiveProps('free', interactions)
  props.update(0, 0)
  props.root.updateMatrixWorld()
  const ramp = props.root.getObjectByName('Stunt boost ramp and arch')
  const keys = props.root.getObjectByName('Musical planks')
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
  const { x, z } = interactions.state.arches[0]
  for (let i = -6; i <= 6; i++) {
    const along = i * 0.45
    ray.ray.origin.set(x + along, 1, z)
    const surface = ray.intersectObject(ramp)[0].point.y
    assert.ok(Math.abs(surface - interactions.groundHeight(x + along, z)) < 0.045)
  }
  for (let i = 0; i < keys.count; i++) {
    const key = new Matrix4()
    keys.getMatrixAt(i, key)
    ray.ray.origin.setFromMatrixPosition(key).applyMatrix4(keys.matrixWorld)
    ray.ray.origin.y = 1
    assert.equal(ray.intersectObject(ramp).length, 0)
  }
  props.dispose()
})

test('animated flocks share geometry and remain tappable throughout a reaction', () => {
  for (const [id, name, kind] of [['road', 'Plaza pigeon', 'pigeons'], ['sandpit', 'Seagull', 'seagulls']]) {
    const interactions = createWorldInteractions(id)
    const props = createInteractiveProps(id, interactions)
    const birds = props.root.getObjectByName(name)
    const landmark = interactions.state.landmarks.find(l => l.kind === kind)
    assert.equal(birds.count, 5)
    assert.ok(props.clickables.includes(birds))
    assert.equal(birds.userData.interactiveId, landmark.id)
    assert.equal(birds.material, propMaterial)
    const previous = Array.from({ length: birds.count }, () => new Vector3())
    const pose = new Matrix4(), center = new Vector3()
    let peak = 0
    // Take off at a nonzero game time, startle them again on the way down
    // and watch them all the way through the end of the second reaction.
    for (let frame = 0; frame <= 390; frame++) {
      if (frame === 1 || frame === 158) landmark.excited = 3.2
      props.update(8 + frame / 60, 1 / 60)
      landmark.excited = Math.max(0, landmark.excited - 1 / 60)
      for (let j = 0; j < birds.count; j++) {
        birds.getMatrixAt(j, pose)
        center.setFromMatrixPosition(pose)
        assert.ok(birds.boundingSphere.containsPoint(center), name)
        if (frame) assert.ok(previous[j].distanceTo(center) < 0.2, `${name} jumped at frame ${frame}`)
        peak = Math.max(peak, center.y)
        previous[j].copy(center)
      }
    }
    if (kind === 'pigeons') {
      assert.ok(peak > 3.5)
      assert.ok(previous.every(p => p.y <= 0.051))
    }
    props.dispose()
  }
})

test('prop contact shadows follow terrain, movement, knockdowns and hidden cargo in one draw', () => {
  const scene = new Scene()
  const contacts = createPropContacts(scene)
  const shadows = scene.getObjectByName('Prop contact shadows')
  const level = createWorldInteractions('free')
  const pallet = createCargo('pallet')
  pallet.userData.kind = 'pallet'
  const cargo = new Map([['crate', pallet]])
  const ball = { x: 4, z: 5, height: 0 }
  contacts(level, cargo, ball, 0.39)
  const { count, instanceMatrix } = shadows
  assert.ok(count > level.state.knockables.length && count <= instanceMatrix.count)
  const idle = instanceMatrix.version
  const pose = new Matrix4()
  shadows.getMatrixAt(count - 1, pose)
  assert.ok(Math.abs(pose.elements[13] - 0.406) < 1e-5)
  contacts(level, cargo, ball, 0.39)
  assert.equal(instanceMatrix.version, idle)
  level.state.knockables[0].tilt = Math.PI / 2
  contacts(level, cargo, ball, 0.39)
  assert.equal(instanceMatrix.version, idle + 1)
  pallet.visible = false
  ball.height = 1.3
  contacts(level, cargo, ball, 0.39)
  assert.equal(shadows.count, count - 2)
  contacts(null, new Map(), null)
  assert.equal(shadows.count, 0)
})

test('cylindrical toys turn and spin around a level axle even when pushed sideways', () => {
  for (const id of ['free', 'pond']) {
    const level = createWorldInteractions(id)
    const props = createInteractiveProps(id, level)
    const toy = level.state.toys[0]
    const mesh = props.root.getObjectByName(id === 'free' ? 'Wooden cable spool' : 'Rolling hay bale')
    const truck = { x: 0, z: 0, type: 'truck', yaw: 0, speed: 0 }
    toy.vx = 3.2
    for (let i = 0; i < 40; i++) {
      level.tick(1 / 60, { truck }, 'truck', [], () => 0)
      props.update(i / 60, 1 / 60)
      const axle = new Vector3(1, 0, 0).applyQuaternion(mesh.quaternion)
      assert.ok(Math.abs(axle.y) < 1e-6)
    }
    assert.ok(toy.heading > 1 && toy.rollX > 1)
    level.resetProps()
    props.update(1, 0)
    assert.ok(mesh.quaternion.angleTo(mesh.quaternion.clone().identity()) < 1e-6)
    props.dispose()
  }
})

test('all six tagged cases fit the trailers and still meet the hoist at the handle', () => {
  const apron = createOutingScenery('depot')
  const cases = apron.root.children.filter(mesh => mesh.name === 'Tagged suitcase')
  const hoist = apron.root.getObjectByName('Baggage gripper')
  assert.equal(cases.length, 6)
  for (const [i, bag] of cases.entries()) {
    bag.geometry.computeBoundingBox()
    const { min, max } = bag.geometry.boundingBox.clone().applyMatrix4(new Matrix4().makeScale(...bag.scale))
    assert.ok(max.x - min.x < 0.72 && max.z - min.z < 0.68)
    assert.ok(Math.abs(min.y) < 0.002)
    apron.update({ done: true, followers: [], unloadTime: (i + 0.54) * bagInterval })
    assert.ok(bag.visible && bag.position.y > 2)
    assert.equal(bag.position.x, hoist.position.x)
    assert.equal(bag.position.z, hoist.position.z)
    assert.ok(Math.abs(bag.position.y + max.y - hoist.position.y) < 0.025)
  }
  apron.update({ done: true, followers: [], unloadTime: 6 * bagInterval + 1.5 })
  assert.ok(cases.every(bag => !bag.visible))
  apron.dispose()
})

test('the net flexes at the impact point and settles back without rebuilding the cords', () => {
  const pitch = createOutingScenery('free')
  const { geometry } = pitch.root.getObjectByName('Stretch net')
  const { position } = geometry.attributes
  const rest = position.array.slice()
  assert.ok(geometry.index.count / 3 <= 2000)
  pitch.update({ round: 1 }, 0.1, 0.1, { x: 1.5 })
  const displacement = x => {
    let peak = 0
    for (let i = 0; i < position.count; i++) {
      if (Math.abs(position.getX(i) - x) < 0.05) peak = Math.max(peak, rest[i * 3 + 2] - position.getZ(i))
    }
    return peak
  }
  assert.ok(displacement(1.5) > 0.5 && displacement(-3.5) < 0.01)
  for (let i = 1; i <= 60; i++) pitch.update({ round: 1 }, 0.1 + i / 60, 1 / 60)
  assert.deepEqual(position.array, rest)
  pitch.dispose()
})
