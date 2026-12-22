import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene, Texture, Vector3 } from 'three'
import { outings } from '../src/outings.js'
import { createGame } from '../src/game.js'
import { createChaseCamera } from '../src/chase-camera.js'
import { vehicleBodies } from '../src/collisions.js'
import { createWorld } from '../src/world.js'
import { foundAt, groundKind, honkReach, rounds } from '../src/mole.js'

const building = ['sandpit', 'pond', 'road', 'depot', 'bridge', 'firehouse']
const screens = { tablet: [1180, 760], phone: [390, 844], landscape: [844, 390] }
const seeded = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// A whole game with a child in front of it, and the real camera if asked for.
function play(level, seed = 1, { obstacles } = {}) {
  const heard = []
  const game = createGame({ interactionEffect: (e) => heard.push(e.sound ?? e.type) }, level, { surprises: true, random: seeded(seed) })
  const { surprises } = game, mole = surprises.features.mole, { view } = mole
  const eyes = obstacles ? Object.entries(screens).map(([name, [width, height]]) => {
    const camera = new PerspectiveCamera(42, 1, 0.1, 400), chase = createChaseCamera(camera, obstacles)
    chase.resize(width / height)
    return { name, width, height, camera, chase }
  }) : []
  const child = {
    game, surprises, mole, view, heard, eyes,
    get machine() { return game.fleet[game.active] },
    step(dt = 1 / 30) {
      game.tick(dt)
      const v = game.walker ?? child.machine
      for (const { chase } of eyes) chase.update(v, dt, 0, game.fleet, game.resultFocus, false, game.marker())
    },
    wait(seconds) { for (let t = 0; t < seconds; t += 1 / 30) child.step() },
    until(what, seconds = 60) {
      for (let t = 0; t < seconds; t += 1 / 30) {
        if (what()) return true
        child.step()
      }
      return Boolean(what())
    },
    must(what, seconds, why) { assert.ok(child.until(what, seconds), `${level} ${seed}: ${why ?? what}, but ${view.act} in ${mole.round}`) },
    tap: (what) => surprises.tap('mole', what),
    // Finish the building jobs as fast as a child can tap.
    // `pace` steps between two answers; stops early once `done` says so.
    build(pace = 15, done = () => false) {
      for (let n = 0; !game.getState().complete && n < 40000; n++) {
        if (done()) return
        if (n % pace === 0) {
          const s = game.getState()
          if (s.puzzle) game.answerPuzzle(s.puzzle, s.puzzle.target)
          else if (s.guidance === 'choose') game.select(s.suggested)
          else if (s.guidance === 'drive') {
            const ring = game.marker()
            if (ring && !s.drivingToRing) game.goTo(ring.x, ring.z)
          } else if (s.canAct && !s.offered) game.action()
        }
        child.step(1 / 40)
      }
      assert.ok(game.getState().complete, level + ' is finished')
    },
    // Steer with the stick straight towards something, like an eager child.
    steerTo(target, near, seconds = 30) {
      const body = () => game.walker ?? child.machine
      let from = { ...body() }, steps = 0, round = 0, side = 1
      const done = child.until(() => {
        const p = target(), v = body()
        if (!p || dist(p, v) <= near) return true
        // Run into something: back off, then go round it.
        if (++steps % 45 === 0) {
          if (!round && dist(from, v) < 0.4 && !surprises.holding) round = 75, side = -side
          from = { ...v }
        }
        if (round) {
          round--
          game.steering(round > 45 ? 0 : side * 0.7, round > 45 ? -1 : 1, v.yaw)
          return false
        }
        const way = Math.atan2(p.x - v.x, p.z - v.z)
        if (game.walker) game.steering(0, 1, way)
        else {
          const off = Math.atan2(Math.sin(way - v.yaw), Math.cos(way - v.yaw))
          game.steering(Math.max(-1, Math.min(1, -off * 2)), Math.abs(off) < 1 ? 1 : 0)
        }
        return false
      }, seconds)
      game.steering(0, 0)
      return done
    },
    mine: () => view.hills.findIndex((h) => !h.gone && dist(h, view) < 0.1),
    choosing: () => mole.round === 'hat' && !surprises.holding && ['under', 'tip'].includes(view.act) && child.mine() >= 0,
    // Play whatever round is running, by taps.
    find() {
      const running = () => mole.round === 'bump' && view.bump.on
      const ready = () => mole.round && !surprises.holding && (['wave', 'tired', 'nap'].includes(view.act) || running() || child.choosing())
      child.must(ready, 120, 'he waits to be found')
      const round = mole.round
      if (running()) {
        child.wait(1.2)
        child.tap('bump')
      } else child.tap(child.choosing() ? 'hill' + child.mine() : 'mole')
      child.must(() => mole.round !== round || view.roof, 40, 'found in ' + round)
      return round
    },
    befriend() {
      while (mole.played.size < 3) child.find()
      child.must(() => view.act === 'ride', 20, 'he rides')
    },
  }
  return child
}
const worlds = {}
const obstaclesOf = (level) => {
  worlds[level] ??= createWorld(new Scene(), new Texture(), level).cameraObstacles
  return level === 'firehouse' ? [...worlds[level], { x: -7, z: 6, radius: 2.2, height: 3.6 }] : worlds[level]
}
const point = new Vector3()
function onScreen({ camera, width, height }, x, y, z) {
  camera.updateMatrixWorld()
  point.set(x, y, z).project(camera)
  return { x: (point.x + 1) / 2 * width, y: (1 - point.y) / 2 * height, behind: point.z > 1 }
}
// Does a machine stand between the camera and this point?
function covered({ camera }, game, x, y, z) {
  const from = camera.position
  return Object.values(game.fleet).flatMap((v) => vehicleBodies(v)).some((b) => {
    for (let t = 0.02; t < 0.97; t += 0.02) {
      const px = from.x + (x - from.x) * t - b.x, py = from.y + (y - from.y) * t, pz = from.z + (z - from.z) * t - b.z
      if (py > b.bottom && py < b.top && Math.abs(px * b.c - pz * b.s) < b.w && Math.abs(px * b.s + pz * b.c) < b.l) return true
    }
    return false
  })
}

test('in Free Play he turns up after ninety seconds, or with the first bone', () => {
  const slow = play('free', 2)
  assert.equal(slow.until(() => slow.view.visible, 88), false)
  slow.must(() => slow.view.act === 'wave', 12)
  assert.ok(dist(slow.view, slow.machine) > foundAt)
  // Bone after bone, but Digby gets his turn after the first one.
  const quick = play('free', 2), dino = quick.surprises.features.dino.view
  quick.must(() => {
    if (dino.bone && !quick.game.getState().busy && quick.machine.speed === 0) quick.surprises.tap('dino', 'bone')
    return dino.found === 1
  }, 60, 'the first bone')
  quick.must(() => quick.view.act === 'wave', 20)
  assert.equal(dino.found, 1)
})

test('three rounds by taps make a friend who rides on the cab', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const child = play('free', seed)
    const seen = []
    for (let n = 0; n < 3; n++) seen.push(child.find())
    assert.deepEqual(seen, rounds)
    child.must(() => child.view.act === 'ride', 10)
    assert.equal(child.view.roof, child.game.active)
    assert.equal(child.surprises.stage.holder, null)
    assert.equal(child.surprises.focus, null)
    assert.deepEqual(child.mole.tile(), { id: 'mole', met: true, found: 3, total: 3 })
    for (const sound of ['moleSqueak', 'moleGiggle', 'moleDive', 'moleTada', 'moleLeap', 'moleLand']) assert.ok(child.heard.includes(sound), sound)
    child.wait(60)
    assert.equal(child.view.act, 'ride', 'one game a visit')
  }
})

test('three rounds by steering alone', () => {
  let stuck = 0
  for (const seed of [2, 5, 9]) {
    const child = play('free', seed), { view, mole } = child
    child.must(() => view.act === 'wave', 110)
    child.must(() => { child.steerTo(() => view, foundAt - 0.1); return mole.played.has('peek') }, 40)
    child.must(() => view.bump.on && !child.surprises.holding, 10)
    for (let n = 0; n < 6 && !mole.played.has('bump'); n++) {
      child.steerTo(() => mole.played.has('bump') ? null : view, 3.1, 12)
      child.wait(0.2)
    }
    assert.ok(mole.played.has('bump'), `${seed}: caught the bump, not ${view.act} ${dist(view, child.machine)} m off`)
    child.must(child.choosing, 25)
    const mine = child.mine()
    child.steerTo(() => mole.played.has('hat') ? null : view.hills[mine], 3.2)
    // Cargo can stand in the way of a straight drive. A tap on the hill goes round it.
    if (!mole.played.has('hat') && dist(view.hills[mine], child.machine) > 3.5) {
      stuck++
      child.tap('hill' + mine)
      child.must(() => mole.played.has('hat'), 25)
    }
    child.must(() => mole.played.has('hat') || view.hills.some((h) => h.sneeze >= 0), 2)
    child.steerTo(() => mole.played.has('hat') ? null : view.hills[mine], 2.4)
    child.must(() => view.roof, 10)
  }
  assert.ok(stuck <= 1, 'the stick is nearly always enough')
})

test('three rounds on foot', () => {
  const child = play('free', 4), { view, mole, game } = child
  child.must(() => view.act === 'wave', 110)
  assert.ok(game.hopOff())
  child.wait(1)
  child.steerTo(() => mole.played.has('peek') ? null : view, foundAt - 0.2)
  child.must(() => mole.played.has('peek'), 2)
  child.must(() => view.bump.on || view.act === 'tired', 10)
  for (let n = 0; n < 6 && !mole.played.has('bump'); n++) child.steerTo(() => mole.played.has('bump') ? null : view, 3, 12)
  assert.ok(mole.played.has('bump'))
  child.must(child.choosing, 25)
  child.tap('hill' + child.mine())
  child.must(() => mole.played.has('hat'), 30)
  child.must(() => view.act === 'ride', 12)
  // He keeps the seat warm while the child walks about.
  child.wait(5)
  assert.equal(view.roof, game.active)
  assert.ok(view.visible)
})

test('a honk near by is enough, a honk far away is not', () => {
  const child = play('free', 3), { view, mole } = child
  child.must(() => view.act === 'wave', 110)
  child.surprises.honk({ x: view.x + honkReach + 1, z: view.z })
  child.step()
  assert.equal(mole.played.size, 0)
  child.surprises.honk({ x: view.x + honkReach - 0.5, z: view.z })
  assert.ok(mole.played.has('peek'))
})

test('the bump tires after a while and waits to be found', () => {
  const child = play('free', 5), { view, mole } = child
  child.find()
  child.must(() => view.bump.on, 10)
  const from = { ...view.bump }
  child.must(() => view.act === 'tired', 15)
  assert.ok(dist(from, view) > 2)
  child.wait(20)
  assert.equal(view.act, 'tired')
  child.find()
  assert.ok(mole.played.has('bump'))
})

test('a wrong hill sneezes, shows the hat again, and two misses leave only him', () => {
  for (const seed of [1, 7, 8]) {
    const child = play('free', seed), { view, mole } = child
    child.find()
    child.find()
    child.must(child.choosing, 25)
    const total = view.hills.filter((h) => !h.gone).length
    for (let miss = 1; miss < total; miss++) {
      const wrong = view.hills.findIndex((h, i) => !h.gone && i !== child.mine())
      child.tap('hill' + wrong)
      child.must(() => view.hills[wrong].gone, 30, 'the wrong hill sneezes')
      assert.equal(view.hills.filter((h) => h.gone).length, 3 - total + miss, 'only the chosen hill opens')
      child.must(() => view.act === 'tip', 2, 'the hat shows again')
    }
    assert.ok(child.heard.includes('moleAchoo'))
    assert.equal(mole.played.has('hat'), false)
    child.find()
    assert.ok(mole.played.has('hat'))
  }
})

test('the hat goes under half-way, comes back after a long think, and the hills change places once', () => {
  const child = play('free', 1), { view, surprises, mole } = child
  child.find()
  child.find()
  child.must(() => mole.round === 'hat' && view.act === 'tip', 20)
  child.wait(0.3)
  const start = { x: view.x, z: view.z }, at = view.age
  child.game.steering(1, 1)
  child.must(() => view.act === 'under', 5)
  assert.ok(at + view.age < 2.5)
  assert.ok(surprises.holding)
  child.must(() => !surprises.holding, 3)
  child.game.steering(0, 0)
  assert.ok(Math.abs(dist(start, view) - 5.5) < 0.2, 'he moved one place along')
  assert.equal(child.mine() >= 0, true)
  child.must(() => view.act === 'tip', 16.5, 'the hat peeks out after a long think')
})

test('nobody has to play: he naps, can still be found, and never nags', () => {
  const child = play('free', 6), { view, surprises, mole } = child
  child.must(() => view.act === 'wave', 110)
  child.must(() => view.act === 'nap', 50)
  assert.equal(surprises.stage.holder, null)
  const squeaks = child.heard.filter((s) => s === 'moleSqueak').length
  child.wait(60)
  assert.equal(child.heard.filter((s) => s === 'moleSqueak').length, squeaks)
  child.tap('mole')
  child.must(() => mole.played.has('peek'), 25)
  child.must(() => view.bump.on, 10)
})

test('pause freezes him and an outing sends him home with nothing lost', () => {
  const child = play('free', 2), { view, game, mole } = child
  child.find()
  child.must(() => view.bump.on, 10)
  game.setPaused(true)
  const before = JSON.stringify(view)
  child.wait(3)
  assert.equal(JSON.stringify(view), before)
  game.setPaused(false)
  child.must(() => view.act === 'tired', 20)
  game.startOuting()
  child.wait(0.5)
  assert.ok(!view.visible && !view.bump.on && view.hills.every((h) => h.gone))
  game.endOuting()
  assert.deepEqual([...mole.played], ['peek'])
  // The dinosaur may have a turn first.
  child.must(() => mole.round === 'bump', 80, 'the next round is the one he was playing')
})

test('on every building level he comes after the work, inside the held picture', () => {
  for (const level of building) for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const child = play(level, seed, { obstacles: obstaclesOf(level) }), { view, game } = child
    child.build()
    child.must(() => view.act === 'wave', 40)
    assert.ok(game.getState().canAct, 'Next still works')
    child.wait(0.5)
    for (const eye of child.eyes) {
      const label = `${level} ${seed} on a ${eye.name} at ${view.x.toFixed(1)}, ${view.z.toFixed(1)}`
      const hat = onScreen(eye, view.x, 1.5, view.z), belly = onScreen(eye, view.x, 0.5, view.z)
      assert.ok(!hat.behind && hat.x > 8 && hat.x < eye.width - 8 && hat.y > 8 && belly.y < eye.height * 0.86, `${label}: in the picture (${hat.x | 0}, ${hat.y | 0})`)
      assert.ok(!covered(eye, game, view.x, 1.3, view.z), label + ': not behind a machine')
    }
  }
})

test('his first wave is in the picture on every screen', () => {
  for (const level of ['free', ...building]) for (const seed of [1, 2, 3]) {
    const child = play(level, seed, { obstacles: obstaclesOf(level) }), { view } = child
    // A first job near the crowd has no room for him: a slow child meets him later.
    if (!child.until(() => view.act === 'wave', level === 'free' ? 110 : 45)) child.build(880, () => view.act === 'wave')
    child.must(() => view.act === 'wave', 40)
    child.wait(0.3)
    for (const eye of child.eyes) {
      const hat = onScreen(eye, view.x, 1.5, view.z)
      assert.ok(!hat.behind && hat.x > 12 && hat.x < eye.width - 12 && hat.y > 8 && hat.y < eye.height * 0.8, `${level} ${seed} on a ${eye.name}: (${hat.x | 0}, ${hat.y | 0})`)
      assert.ok(!covered(eye, child.game, view.x, 1.3, view.z), `${level} ${seed} on a ${eye.name}: not behind a machine`)
    }
  }
})

test('the hat trick shows every hill, large and clear, for every machine and screen', () => {
  let rows = 0
  for (const level of ['free', ...building]) for (const type of ['excavator', 'truck', 'dozer', 'forklift', 'crane']) {
    const child = play(level, 11, { obstacles: obstaclesOf(level) }), { view, game, mole, surprises } = child
    mole.played.add('peek').add('bump')
    if (level !== 'free') child.build()
    if (!game.select(type)) child.until(() => game.select(type) || game.active === type, 10)
    child.must(() => mole.round === 'hat' || mole.round && view.bump.on, 130)
    if (surprises.focus === null) continue
    child.must(() => view.act === 'tip', 20)
    child.wait(0.3)
    const hills = view.hills.filter((h) => !h.gone)
    rows += hills.length === 3
    for (const eye of child.eyes) {
      const label = `${level} ${type} on a ${eye.name}`
      for (const h of hills) for (const side of [-1.2, 1.2]) {
        const { heading } = surprises.focus
        const p = onScreen(eye, h.x + side * Math.cos(heading), 0.3, h.z - side * Math.sin(heading))
        assert.ok(p.x > -4 && p.x < eye.width + 4 && p.y > 0 && p.y < eye.height * 0.85, `${label}: hill in the picture (${p.x | 0}, ${p.y | 0})`)
        assert.ok(!covered(eye, game, h.x, 0.5, h.z), label + ': hill not behind a machine')
      }
      const right = surprises.focus.heading
      const a = onScreen(eye, view.x - 0.65 * Math.cos(right), 0.8, view.z + 0.65 * Math.sin(right))
      const b = onScreen(eye, view.x + 0.65 * Math.cos(right), 0.8, view.z - 0.65 * Math.sin(right))
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 28, `${label}: the hat is ${Math.hypot(a.x - b.x, a.y - b.y) | 0} px`)
    }
  }
  assert.ok(rows >= 24, rows + ' rows of three')
})

test('Next always works, whatever he is doing, and he comes along', () => {
  const moments = [
    ['waving', (c) => c.must(() => c.view.act === 'wave', 40)],
    ['laughing', (c) => { c.must(() => c.view.act === 'wave', 40); c.tap('mole'); c.must(() => c.view.act === 'giggle', 30) }],
    ['shuffling', (c) => { c.mole.played.add('peek').add('bump'); c.must(() => c.surprises.holding && c.view.act === 'tip', 60) }],
    ['leaping', (c) => { c.mole.played.add('peek').add('bump'); c.must(c.choosing, 60); c.tap('hill' + c.mine()); c.must(() => c.view.act === 'leap', 30) }],
  ]
  for (const [name, reach] of moments) {
    const child = play('sandpit', 3), { game, view, mole } = child
    child.build()
    reach(child)
    const played = [...mole.played]
    game.action()
    assert.notEqual(game.levelId, 'sandpit', name + ': on to the next level')
    assert.equal(view.roof, game.active, name)
    assert.equal(view.act, 'ride')
    assert.deepEqual([...mole.played], played)
    assert.equal(child.surprises.holding, false)
    assert.ok(view.hills.every((h) => h.gone) && !view.bump.on)
    child.wait(20)
    assert.equal(mole.round, null, 'the new job comes first')
    assert.equal(game.getState().surprise?.hush ?? false, false)
    child.build()
    child.must(() => mole.round, 60)
    assert.equal(mole.round, rounds.find((r) => !played.includes(r)) ?? mole.round)
  }
})

test('after all three he plays one round a level, a different one each time', () => {
  const child = play('free', 2), { mole, view, game } = child
  child.befriend()
  const seen = []
  for (const level of ['sandpit', 'pond', 'bridge']) {
    game.startLevel(level)
    assert.equal(view.roof, game.active)
    child.build()
    child.must(() => mole.round, 60)
    seen.push(child.find())
    child.must(() => view.act === 'ride', 30)
    child.wait(30)
    assert.equal(mole.round, null)
  }
  assert.deepEqual([...seen].sort(), [...rounds].sort())
})

test('starting the same world again starts the rounds again, but he stays a friend', () => {
  const child = play('free', 3), { mole, view, game } = child
  child.befriend()
  game.resetWorld()
  assert.equal(mole.played.size, 0)
  assert.equal(view.roof, game.active)
  const other = play('free', 3)
  other.find()
  other.game.resetWorld()
  assert.equal(other.mole.played.size, 0)
  assert.equal(other.view.visible, false)
})

test('he hops across to the next machine and ducks under the wash', () => {
  const child = play('free', 1), { view, game } = child
  child.befriend()
  for (const type of ['truck', 'dozer', 'forklift', 'crane', 'excavator']) {
    child.must(() => game.select(type) || game.active === type, 10)
    child.must(() => view.roof === type && view.act === 'ride', 8)
  }
  const [wash] = game.interactions.state.washes
  Object.assign(child.machine, { x: wash.x, z: wash.z })
  child.step()
  assert.equal(view.duck, true)
  Object.assign(child.machine, { x: 0, z: 0 })
  child.step()
  assert.equal(view.duck, false)
  assert.ok(child.tap('roof'))
  assert.equal(view.act, 'giggle')
})

test('from the roof he shows the way, but not while a job waits', () => {
  const child = play('free', 1), { view, surprises, game } = child
  child.befriend()
  surprises.features.dino.view.clue = { x: child.machine.x + 6, z: child.machine.z }
  child.step()
  assert.deepEqual(view.point, surprises.features.dino.view.clue)
  assert.ok(view.near)
  surprises.features.dino.view.clue = null
  child.step()
  assert.equal(view.point, null)
  game.startLevel('sandpit')
  surprises.features.dino.view.clue = { x: 1, z: 1 }
  child.step()
  assert.equal(view.point, null)
})

test('between jobs he only waves, once a job, away from the work, and holds no stage', () => {
  let all = 0
  for (const level of building) for (const seed of [1, 2]) {
    const child = play(level, seed), { view, surprises, game } = child
    let waves = 0, last = 'under'
    for (let t = 0; t < 70; t += 1 / 30) {
      child.step()
      if (view.act === 'wave' && last !== 'wave') {
        waves++
        for (const p of surprises.yard.jobSpots) assert.ok(dist(p, view) >= 4, level + ': clear of the job')
      }
      last = view.act
      assert.equal(surprises.stage.holder, null)
      assert.equal(surprises.holding, false)
      assert.equal(game.resultFocus === surprises.focus && surprises.focus !== null, false)
    }
    assert.ok(waves <= 1, `${level} ${seed}: one wave, not ${waves}`)
    all += waves
    assert.equal(view.visible, false)
  }
  assert.ok(all >= 10, all + ' waves on twelve levels')
})

test('his Explorer tile brings him over', () => {
  const child = play('free', 8), { surprises, view } = child
  assert.deepEqual(child.mole.tile(), { id: 'mole', met: false, found: 0, total: 3 })
  surprises.visit('mole')
  child.must(() => view.act === 'wave', 8)
  assert.equal(child.mole.tile().met, true)
})

test('with no room for hills he runs instead, and the game still ends', () => {
  const child = play('free', 4), { mole, view, surprises } = child
  mole.played.add('peek').add('bump')
  const open = surprises.yard.open
  child.must(() => view.act === 'under' && surprises.stage.holder === null, 1)
  surprises.yard.open = (x, z, room) => (room === 1.5 ? false : open(x, z, room))
  child.must(() => mole.round === 'hat', 110)
  child.must(() => view.bump.on, 20)
  child.must(() => view.act === 'tired', 20)
  child.tap('mole')
  child.must(() => view.act === 'ride', 30)
  assert.ok(mole.played.has('hat'))
})

test('earth heaps up on soft ground and hatches open on hard ground', () => {
  assert.equal(groundKind('free', 0, 0), 'sand')
  assert.equal(groundKind('free', 26, 0), 'wood')
  assert.equal(groundKind('road', 0, 0), 'paving')
  assert.equal(groundKind('depot', 0, 0), 'paving')
  assert.equal(groundKind('firehouse', -7, 6), 'soil')
})

test('sand dug away under a sleeping Digby sends him home without a show', () => {
  const child = play('free', 3), { view, mole, surprises } = child
  child.find()
  child.must(() => mole.round === 'bump' && view.bump.on, 12)
  mole.rested()
  child.must(() => view.act === 'nap' || view.act === 'tired', 25)
  mole.rested()
  const at = { x: view.x, z: view.z }, { heightAt } = surprises.yard
  surprises.yard.heightAt = (x, z) => (dist(at, { x, z }) < 2 ? -0.6 : heightAt(x, z))
  for (let t = 0; t < 10; t += 1 / 30) {
    child.step()
    assert.ok(!surprises.holding, 'nothing is held')
  }
  assert.equal(mole.round, null)
  assert.deepEqual([...mole.played], ['peek'], 'and nothing is lost')
})

test('at the airport neither the gantry nor the sorting shed covers a hill', () => {
  const list = outings.depot.tall
  let rounds = 0
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) for (const [x, z] of [[4, 12], [14, 9], [8, 26], [20, 20]]) {
    const child = play('depot', seed, { obstacles: obstaclesOf('depot') }), { view, game, mole, surprises } = child
    mole.played.add('peek').add('bump')
    child.build()
    if (!game.goTo(x, z)) continue
    child.wait(6)
    if (!child.until(() => mole.round === 'hat' && surprises.focus && view.act === 'tip', 60)) continue
    child.wait(0.3)
    rounds++
    for (const eye of child.eyes) for (const h of view.hills.filter((h) => !h.gone)) {
      const from = eye.camera.position
      for (let t = 0.02; t < 0.97; t += 0.01) {
        const px = from.x + (h.x - from.x) * t, py = from.y + (0.5 - from.y) * t, pz = from.z + (h.z - from.z) * t
        const hit = list.some(([ax, az, bx, bz, radius, height]) => {
          const long = Math.hypot(bx - ax, bz - az) || 1
          const along = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (pz - az) * (bz - az)) / long ** 2))
          return py < height && Math.hypot(px - ax - (bx - ax) * along, pz - az - (bz - az) * along) < radius
        })
        assert.ok(!hit, `${seed} from ${x}, ${z} on a ${eye.name}: hill at ${h.x.toFixed(1)}, ${h.z.toFixed(1)} is covered`)
      }
    }
  }
  assert.ok(rounds >= 16, rounds + ' rounds seen')
})

test('the running bump stays clear of the buttons on every screen', () => {
  let seen = 0, low = 0
  for (const level of ['sandpit', 'depot', 'firehouse', 'bridge']) for (const seed of [1, 2, 3, 4]) for (const type of ['crane', 'forklift']) {
    const child = play(level, seed, { obstacles: obstaclesOf(level) }), { view, mole, game } = child
    mole.played.add('peek')
    child.build()
    child.until(() => game.select(type) || game.active === type, 10)
    // He shows himself first, then dives and runs.
    if (!child.until(() => view.act === 'dive', 60) || !child.until(() => view.bump.on, 5)) continue
    // The camera needs a moment to come back from laughing with him.
    child.wait(1.5)
    while (view.bump.on) {
      child.wait(0.5)
      for (const eye of child.eyes) {
        const p = onScreen(eye, view.x, 0.3, view.z)
        seen++
        low += p.behind || p.y > eye.height * 0.84 || p.x < 0 || p.x > eye.width
      }
    }
    child.wait(1.5)
    for (const eye of child.eyes) {
      const p = onScreen(eye, view.x, 0.7, view.z)
      assert.ok(!p.behind && p.y < eye.height * 0.86 && p.x > 0 && p.x < eye.width, `${level} ${seed} ${type} on a ${eye.name}: he comes up at ${p.x | 0}, ${p.y | 0}`)
    }
  }
  assert.ok(seen > 300 && low / seen < 0.05, `${low} of ${seen} moments out of the picture`)
})
