import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/game.js'
import { digReach, pieces, show, stand } from '../src/dino-dig.js'

const seeded = (seed = 7) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

function play(seed = 1, level = 'free') {
  const effects = []
  const game = createGame({ interactionEffect: (e) => effects.push(e) }, level, { surprises: true, random: seeded(seed) })
  const { features, yard } = game.surprises, { dino } = features, { view } = dino
  const run = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) game.tick(1 / 30) }
  const until = (done, limit = 30, what = 'something') => {
    for (let t = 0; t < limit; t += 1 / 30) {
      if (done()) return
      game.tick(1 / 30)
    }
    assert.ok(done(), `seed ${seed}: waited ${limit} s for ${what}`)
  }
  const spots = () => view.bone ? [view.bone] : view.choice?.picks ?? []
  const waiting = () => until(() => spots().length && spots().every((s) => s.out || s.gone), 90, 'a clue')
  const heard = (sound) => effects.filter((e) => e.sound === sound).length
  // Tap the bone (or a mound), then the yellow button.
  const dig = (wrong = false) => {
    waiting()
    const i = view.choice ? view.choice.picks.findIndex((p) => p.right !== wrong) : 0
    dino.tap(view.choice ? 'pick' + i : 'bone')
    until(() => game.getState().offered === 'dino' && !yard.driving, 30, 'the dig button')
    assert.equal(game.getState().action, 'bone')
    game.action()
  }
  const find = (count) => {
    while (view.found < count) {
      const before = view.found
      dig()
      until(() => view.found > before, 30, 'the bone to land')
    }
  }
  return { game, effects, features, yard, dino, view, run, until, spots, waiting, heard, dig, find }
}

test('nothing the game places overlaps the museum stand', () => {
  const { game, yard } = play()
  for (const body of Object.values(yard.fleet)) assert.ok(dist(body, stand) > stand.radius + 3, 'a machine is parked there')
  for (const item of game.getState().explorerItems) if (Number.isFinite(item.x)) assert.ok(dist(item, stand) > stand.radius + 1.5)
  for (const load of game.surprises.yard.sites.depot.destinations) assert.ok(dist(load, stand) > stand.radius + 3)
  for (let a = 0; a < 6.28; a += 0.2) {
    const r = stand.radius + 0.55
    assert.ok(yard.open(stand.x + r * Math.sin(a), stand.z + r * Math.cos(a), 0.3), 'something straddles the edge')
  }
  assert.equal(yard.open(stand.x, stand.z), false, 'the stand is solid')
})

test('tapping finds five bones and wakes the T. rex, whatever the luck', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const p = play(seed)
    assert.ok(p.game.surprises.focus, 'opens with a look at the stand')
    p.waiting()
    assert.ok(p.view.prints.length >= 5)
    assert.ok(dist(p.view.bone, p.game.surprises.yard.body) < 14)
    p.find(5)
    assert.deepEqual(p.dino.card(), { found: pieces, choice: null })
    p.until(() => p.view.finale?.t > show.pop, 5, 'the pop')
    assert.ok(p.game.surprises.focus, 'the camera watches')
    p.until(() => !p.view.finale, 20, 'bones again')
    for (const sound of ['bonesRattle', 'boardClap', 'dinoPop', 'dinoRoar', 'dinoSettle']) assert.equal(p.heard(sound), 1, sound)
    assert.ok(p.heard('dinoStomp') > 10)
    p.run(20)
    assert.equal(p.view.clue, null)
    assert.equal(p.game.surprises.stage.holder === 'dino', false)
  }
})

test('footprints lead over open sand to every clue', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const p = play(seed)
    for (let n = 0; n < 5; n++) {
      p.waiting()
      const { prints, choice, bone } = p.view
      for (const [i, print] of prints.entries()) {
        assert.ok(dist(print, stand) > stand.radius)
        if (i) assert.ok(print.at > prints[i - 1].at)
      }
      assert.equal(Boolean(choice), n > 2)
      if (choice) {
        assert.ok(Math.abs(dist(...choice.picks) - 9) < 0.01)
        assert.equal(choice.picks.filter((x) => x.right).length, 1)
      } else assert.ok(dist(prints.at(-1), bone) < 2.4)
      p.find(n + 1)
    }
  }
})

test('steering there works too: the button appears by itself within reach', () => {
  for (const seed of [1, 2, 5]) {
    const p = play(seed)
    p.waiting()
    const v = p.yard.fleet.excavator
    p.until(() => {
      const off = Math.atan2(p.view.bone.x - v.x, p.view.bone.z - v.z) - v.yaw
      p.game.steering(-2 * Math.sin(off), Math.cos(off) > 0.6 ? 1 : 0)
      return p.game.getState().offered === 'dino'
    }, 25, 'the button while steering')
    assert.ok(dist(v, p.view.bone) <= digReach)
    p.game.steering(0, 0)
    p.game.action()
    p.until(() => p.view.found === 1, 25, 'the bone')
  }
})

test('on foot one press climbs in and digs', () => {
  const p = play(3)
  p.waiting()
  assert.ok(p.game.hopOff())
  const spot = { ...p.view.bone }
  p.dino.tap('bone')
  p.until(() => p.game.getState().offered === 'dino', 30, 'the button on foot')
  p.game.action()
  assert.equal(p.yard.walker, null)
  p.until(() => p.view.found === 1, 40, 'the bone')
  assert.ok(dist(p.yard.fleet.excavator, spot) < 7)
})

test('another machine is asked to make way for the excavator', () => {
  const p = play(2)
  p.waiting()
  assert.equal(p.game.getState().surprise.nudge, null)
  p.game.select('truck')
  p.run(0.5)
  assert.equal(p.game.getState().surprise.nudge, 'excavator')
  p.dino.tap('bone')
  p.until(() => p.game.getState().offered === 'dino', 30, 'the button from the truck')
  p.game.action()
  p.until(() => p.view.found === 1, 40, 'the bone')
  assert.equal(p.yard.active, 'excavator')
})

test('a wrong mound is a joke, never a loss', () => {
  for (const seed of [1, 4]) {
    const p = play(seed)
    for (const [count, name, sound] of [[3, 'boot', 'bootHop'], [4, 'fish', 'fishFlop']]) {
      p.find(count)
      p.dig(true)
      p.until(() => p.view.wrong, 20, 'the joke')
      assert.equal(p.view.wrong.name, name)
      assert.equal(p.heard(sound), 1)
      assert.equal(p.view.found, count)
      assert.ok(p.view.choice.helpAt < p.view.clock + 2, 'the right picture soon jumps')
      const right = p.view.choice.picks.find((x) => x.right)
      assert.equal(right.gone, false)
      p.find(count + 1)
    }
  }
})

test('the choice is sticky between the two mounds', () => {
  const p = play(1)
  p.find(3)
  p.waiting()
  const [a, b] = p.view.choice.picks, v = p.yard.fleet.excavator
  const stand = (t) => Object.assign(v, { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, speed: 0 })
  const look = (t) => { stand(t); p.dino.tick(1 / 30); return p.view.near }
  assert.equal(look(0.4), 0)
  assert.equal(look(0.55), 0)
  assert.equal(look(0.62), 1)
  assert.equal(look(0.45), 1)
})

test('a digger that gets stuck on its way makes the bone move on', () => {
  const p = play(1)
  p.waiting()
  p.dino.tap('bone')
  p.until(() => p.game.getState().offered === 'dino', 30, 'the button')
  const old = p.view.clue
  p.yard.digTreasure = () => true
  p.game.action()
  p.run(0.2)
  assert.notEqual(p.view.clue, old)
  assert.equal(p.heard('boneHide'), 1)
})

test('steering away cancels a dig and the button simply returns', () => {
  const p = play(1)
  p.waiting()
  const v = p.yard.fleet.excavator, old = p.view.clue, far = dist(v, old)
  Object.assign(v, { x: old.x + (v.x - old.x) * 5.9 / far, z: old.z + (v.z - old.z) * 5.9 / far, yaw: v.yaw + 2 })
  p.run(0.1)
  p.game.action()
  p.run(0.1)
  assert.ok(p.yard.driving && p.yard.busy, 'it lines up first')
  p.game.steering(0.5, 0)
  p.run(0.1)
  p.game.steering(0, 0)
  p.run(1)
  assert.equal(p.view.clue, old)
  assert.equal(p.heard('boneHide'), 0)
  assert.equal(p.game.getState().offered, 'dino')
})

test('ignored, it goes quiet but can still be dug up', () => {
  const p = play(2)
  p.waiting()
  p.until(() => !p.view.leading, 60, 'giving up')
  assert.ok(p.view.bone)
  p.find(1)
})

test('pause freezes everything; an outing only hides the hints', () => {
  const p = play(1)
  p.waiting()
  p.game.setPaused(true)
  const { clock } = p.view
  p.run(3)
  assert.equal(p.view.clock, clock)
  p.game.setPaused(false)
  p.game.startOuting()
  assert.ok(p.game.outing)
  p.run(1)
  assert.equal(p.view.leading, false)
  assert.equal(p.game.getState().offered, undefined)
  p.game.endOuting()
  p.find(2)
  p.game.resetVehicles()
  p.run(1)
  assert.equal(p.view.found, 2)
})

test('bones wait while another level is played; starting over loses them', () => {
  const p = play(4)
  p.find(2)
  p.game.startLevel('sandpit')
  assert.equal(p.view.visible, false)
  assert.equal(p.dino.card(), null)
  p.run(20)
  assert.equal(p.view.clue, null)
  p.game.startLevel('free')
  assert.equal(p.view.found, 2)
  p.find(3)
  p.game.startLevel('free')
  assert.equal(p.view.found, 0)
  p.find(1)
})

test('a bone in the air still counts when the child leaves', () => {
  const p = play(1)
  p.dig()
  p.until(() => p.view.flight, 20, 'the flight')
  p.game.startLevel('pond')
  p.game.startLevel('free')
  assert.equal(p.view.found, 1)
})

test('a covered clue moves and new footprints lead there', () => {
  const p = play(5)
  p.waiting()
  const old = p.view.clue
  Object.assign(p.yard.fleet.truck, { x: old.x, z: old.z, speed: 0 })
  p.until(() => p.view.clue !== old, 12, 'the clue to move')
  p.waiting()
  assert.ok(dist(old, p.view.clue) > 2)
  p.find(1)
})

test('honking or tapping the stand asks for another dance, after a rest', () => {
  const p = play(3)
  p.find(5)
  p.until(() => p.view.finale, 5, 'the finale')
  p.until(() => !p.view.finale, 20, 'the end')
  p.dino.tap('stand')
  assert.equal(p.view.finale, null)
  p.run(12.5)
  p.dino.honk({ x: stand.x + 20, z: stand.z })
  assert.equal(p.view.finale, null)
  p.dino.honk({ x: stand.x + 8, z: stand.z })
  assert.ok(p.view.finale)
  p.until(() => !p.view.finale, 20, 'the end')
  p.run(12.5)
  p.dino.tap('stand')
  assert.ok(p.view.finale)
})

test('the Explorer picture drives to the clue, or to the dance', () => {
  const p = play(2)
  assert.deepEqual(p.dino.tile(), { id: 'dino', met: false, found: 0, total: 5 })
  p.game.select('dozer')
  p.dino.visit()
  p.until(() => p.game.getState().offered === 'dino', 40, 'arriving')
  assert.equal(p.yard.active, 'excavator')
  p.game.action()
  p.until(() => p.view.found === 1, 20, 'the bone')
  assert.deepEqual(p.dino.tile(), { id: 'dino', met: true, found: 1, total: 5 })
})
