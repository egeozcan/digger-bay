import test from 'node:test'
import assert from 'node:assert/strict'
import { createRenderQuality, createYardRenderer } from '../src/render.js'

function play(quality, fps, seconds) {
  let resizes = 0
  for (let i = 0; i < fps * seconds; i++) {
    if (quality.sample(1 / fps)) resizes++
  }
  return resizes
}

test('touch rendering limits pixels in either orientation and recovers gradually after slow frames', () => {
  const quality = createRenderQuality(true)
  const initial = quality.scale
  assert.equal(play(quality, 30, 1), 0)
  quality.reset() // pause, rotation or a level change starts a fresh window
  assert.equal(play(quality, 30, 1), 0)
  assert.equal(play(quality, 30, 1), 1)
  assert.ok(quality.scale < initial)
  assert.equal(play(quality, 30, 10), 2)
  assert.equal(quality.scale, 0.6)
  assert.equal(play(quality, 60, 4), 0)
  assert.equal(play(quality, 60, 1), 1)
  assert.equal(play(quality, 50, 5), 0)
  play(quality, 60, 40)
  assert.equal(quality.scale, 1)
  for (const [w, h] of [[820, 1180], [1366, 1024], [1024, 1366], [2560, 1600]]) {
    const ratio = quality.pixelRatio(w, h, 3)
    assert.ok(Math.floor(w * ratio) * Math.floor(h * ratio) <= 1600000)
    assert.equal(ratio, quality.pixelRatio(h, w, 3))
  }
  assert.equal(quality.pixelRatio(1024, 768, 1), 1)
})

test('desktop resolution stays stable through short stalls and moderate frame rates', () => {
  const quality = createRenderQuality(false)
  assert.equal(quality.sample(4), false)
  assert.equal(play(quality, 40, 5), 0)
  assert.equal(quality.scale, 1)
  assert.equal(quality.pixelRatio(1024, 768, 2), 1.65)
  assert.equal(play(quality, 24, 10), 3)
  assert.equal(quality.scale, 0.72)
})

test('touch devices render directly even when floating-point targets are available', () => {
  const calls = []
  const renderer = { extensions: { has: () => true }, render: (...args) => calls.push(args) }
  const scene = {}, camera = {}
  const yard = createYardRenderer(renderer, scene, camera, true)
  yard.resize(1400, 1050, 1)
  yard.render()
  assert.deepEqual(calls, [[scene, camera]])
})
