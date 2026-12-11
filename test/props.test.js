import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Vector3 } from 'three'
import { createCargo, createPaintedProp } from '../src/cargo.js'
import { createInteractiveProps } from '../src/interactive-props.js'
import { createWorldInteractions } from '../src/interactions.js'
import { metal, timber } from '../src/prop-material.js'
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
