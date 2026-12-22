import test from 'node:test'
import assert from 'node:assert/strict'
import { BackSide, PerspectiveCamera, Raycaster, Scene, Sphere, Texture, Vector3 } from 'three'
import { createGame } from '../src/game.js'
import { diggerStars, diggerStrokes, patience, showTimes, skyViews, wakeReach } from '../src/night.js'
import { createNightScenery } from '../src/night-scenery.js'
import { inDistrict } from '../src/outings.js'
import { createVehicle } from '../src/vehicles.js'
import { createWorld } from '../src/world.js'

const levelIds = ['free', 'sandpit', 'pond', 'road', 'depot', 'bridge', 'firehouse']
function seeded(seed = 7) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
}
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

function play(level = 'free', seed = 7, memory = {}) {
  const heard = [], effects = []
  let state
  const game = createGame({
    interactionEffect(ev) {
      effects.push(ev)
      if (ev.type === 'sound') heard.push(ev.sound)
    },
    change(next) { state = next },
  }, level, { surprises: true, random: seeded(seed), memory })
  const { features: { night }, stage, yard } = game.surprises
  const { view } = night
  const wait = (seconds, check) => {
    for (let t = 0; t < seconds; t += 1 / 30) {
      game.tick(1 / 30)
      if (check?.()) return true
    }
    return false
  }
  const dark = () => {
    if (!view.on) game.surprises.toggleNight()
    wait(5)
  }
  const sleepers = () => view.lanterns.filter(lamp => lamp.state !== 'awake')
  const closest = () => sleepers().sort((a, b) => far(a, yard.body) - far(b, yard.body))[0]
  // Wake one by tapping it, again if it tiptoes away.
  const tapAwake = (lamp = closest()) => {
    for (let tries = 0; tries < 6 && lamp.state !== 'awake'; tries++) {
      assert.ok(game.surprises.tap('night', lamp.id), 'a tap on a lantern always answers')
      wait(25, () => lamp.state === 'awake' || (lamp.state === 'sneaking' && lamp.since < 0.05))
      wait(3, () => lamp.state !== 'sneaking')
    }
    assert.equal(lamp.state, 'awake', `${level} ${seed}: ${lamp.kind} woke up`)
  }
  return { game, night, stage, yard, view, wait, dark, sleepers, closest, tapAwake, heard, effects, get state() { return state } }
}

test('the moon button eases the hour and a mashed button only turns it round', () => {
  const { game, view, wait } = play()
  assert.equal(view.level, 0)
  game.surprises.toggleNight()
  wait(1)
  const half = view.level
  assert.ok(half > 0.3 && half < 0.5)
  game.surprises.toggleNight()
  wait(0.5)
  assert.ok(view.level < half && view.level > 0, 'it turns back from where it was')
  let last = view.level
  for (let i = 0; i < 40; i++) {
    game.surprises.toggleNight()
    game.tick(1 / 30)
    assert.ok(Math.abs(view.level - last) < 0.02, 'never a jump')
    last = view.level
  }
  wait(4)
  assert.equal(view.level, view.on ? 1 : 0)
})

test('five lanterns lie around every yard, apart, reachable and off the job', () => {
  for (const level of levelIds) for (const seed of [1, 2, 3]) {
    const { view, dark, yard } = play(level, seed)
    dark()
    assert.equal(view.lanterns.filter(l => l.present).length, 5, `${level} ${seed}`)
    for (const lamp of view.lanterns) {
      assert.ok(inDistrict(level, lamp.x, lamp.z))
      assert.ok(yard.reaches(lamp.x, lamp.z), `${level} ${seed} ${lamp.kind} is reachable`)
      for (const spot of yard.jobSpots) assert.ok(far(spot, lamp) > 4.4, `${level} ${lamp.kind} keeps off the job`)
      for (const other of view.lanterns) if (other !== lamp) assert.ok(far(other, lamp) > 4)
    }
    assert.ok(far(view.sleeper, yard.body) < 16, 'one is close by')
    const spread = Math.max(...view.lanterns.flatMap(a => view.lanterns.map(b => far(a, b))))
    assert.ok(spread > 22, `${level} ${seed}: spread ${spread}`)
  }
})

test('tapped awake one after another, the last one shy, they light the digger in the sky', () => {
  for (const level of levelIds) for (const seed of [4, 11]) {
    const memory = {}
    const run = play(level, seed, memory)
    const { game, view, dark, tapAwake, heard, effects, wait, stage } = run
    dark()
    for (let i = 0; i < 4; i++) tapAwake()
    const shy = run.sleepers()[0]
    assert.equal(shy.hops, 0)
    tapAwake(shy)
    assert.equal(shy.hops, 2, `${level}: the last one tiptoes twice`)
    assert.deepEqual(heard.filter(s => /^lantern/.test(s)), [1, 2, 3, 4, 5].map(n => 'lantern' + n))
    assert.equal(memory.constellation, undefined)
    assert.ok(wait(20, () => view.show), `${level}: the show begins`)
    assert.ok(stage.holding)
    assert.equal(game.surprises.shot, null)
    wait(showTimes.cut + 0.1)
    const { shot } = game.surprises
    assert.ok(shot && shot.y === 4 && skyViews[level].some(v => v.x === shot.x && v.heading === shot.heading))
    assert.equal(run.state.surprise.showtime, true)
    wait(showTimes.drawn)
    assert.equal(memory.constellation, true)
    assert.ok(effects.some(ev => ev.type === 'remember' && ev.key === 'constellation'))
    assert.equal(heard.filter(s => s.startsWith('starline')).length, diggerStrokes.length)
    wait(5)
    assert.equal(game.surprises.shot, null)
    assert.equal(view.show, null)
    assert.equal(effects.filter(ev => ev.type === 'blink').length, 2)
    assert.equal(view.awake, 5, 'they stay awake')
    assert.equal(run.state.surprise.night.badge, true)
    // By day they fold away, and at night they are still awake.
    game.surprises.toggleNight()
    wait(4)
    game.surprises.toggleNight()
    wait(12)
    assert.equal(view.awake, 5)
    assert.equal(view.show, null, 'the show does not repeat by itself')
  }
})

test('steering past a lantern wakes it, and so does walking', () => {
  for (const onFoot of [false, true]) {
    const { game, view, dark, closest, wait, yard } = play('free', 5)
    if (onFoot) {
      game.hopOff()
      wait(1)
      assert.ok(game.walker)
    }
    dark()
    const lamp = closest()
    const woke = wait(60, () => {
      const { body } = yard
      const turn = Math.atan2(lamp.x - body.x, lamp.z - body.z) - body.yaw
      const off = Math.atan2(Math.sin(turn), Math.cos(turn))
      if (onFoot) game.steering(-Math.sin(off), Math.cos(off), body.yaw)
      else game.steering(-Math.max(-1, Math.min(1, off * 2)), Math.abs(off) < 0.6 ? 1 : 0)
      return lamp.state === 'awake'
    })
    assert.ok(woke, onFoot ? 'on foot' : 'by stick')
    assert.ok(far(lamp, yard.body) <= wakeReach + 0.2)
    assert.equal(view.awake, 1)
  }
})

test('while a job waits the lanterns only glow; one guide at a time', () => {
  for (const level of levelIds.slice(1)) {
    const run = play(level, 9)
    const { game, night, view, dark, tapAwake, wait } = run
    dark()
    wait(60, () => {
      assert.ok(!view.guide.on && !night.leading, level + ': the job leads')
    })
    if (run.state.guidance === 'choose') game.select(run.state.suggested)
    wait(1)
    assert.ok(game.direction || run.state.guidance === 'ready')
    tapAwake()
    assert.ok(night.leading)
    wait(0.5)
    assert.ok(view.guide.on)
    assert.equal(game.direction, null)
    assert.equal(run.state.surprise.hush, true)
    // The yellow button, the ring or a machine picture gives the job back its guides.
    const ring = game.marker()
    if (ring) game.goTo(ring.x, ring.z)
    else game.action()
    wait(0.2)
    assert.ok(!night.leading && !view.guide.on, level)
    assert.equal(run.state.surprise.hush, false)
  }
})

test('the firefly gives up after a while without an answer', () => {
  const { night, view, dark, tapAwake, wait } = play('road', 3)
  dark()
  tapAwake()
  assert.ok(night.leading)
  wait(patience - 5)
  assert.ok(night.leading)
  wait(8)
  assert.ok(!night.leading && !view.guide.on)
})

test('in Free Play the firefly invites, rests when ignored, and tells where a sleeper is', () => {
  const { night, stage, view, dark, wait, yard } = play('free', 6)
  dark()
  wait(3)
  assert.equal(stage.holder, 'night')
  assert.ok(view.guide.on)
  assert.ok(!night.leading, 'an invitation hides nothing')
  assert.ok(far(view.sleeper, yard.body) > wakeReach)
  assert.ok(far(view.guide, yard.body) < 8, 'it stays close to the child')
  wait(50)
  assert.notEqual(stage.holder, 'night')
  assert.ok(!view.guide.on)
})

test('a lantern gives way when a job moves to its spot, and nothing blocks it for good', () => {
  const { view, dark, wait, yard, game } = play('free', 8)
  dark()
  const lamp = view.lanterns.find(l => far(l, yard.body) > 15)
  const { x, z } = lamp
  const spare = game.active === 'dozer' ? 'truck' : 'dozer'
  Object.assign(game.fleet[spare], { x, z })
  wait(5)
  assert.ok(far(lamp, { x, z }) > 3, 'it drifted aside')
  assert.ok(yard.reaches(lamp.x, lamp.z))
})

test('the sky waits for a quiet moment: a stroke, an outing or a held show', () => {
  const run = play('free', 2)
  const { game, view, dark, tapAwake, wait } = run
  dark()
  for (let i = 0; i < 5; i++) tapAwake()
  game.startOuting()
  assert.ok(game.outing)
  assert.ok(!wait(15, () => view.show), 'not during an outing')
  game.endOuting()
  assert.ok(wait(6, () => view.show))
  wait(1)
  // Nothing the child does shortens the picture before the last line is drawn.
  const { active } = game
  game.select('crane')
  game.steering(1, 1)
  game.surprises.tap('night', 'sky')
  game.goTo(0, 0)
  wait(1)
  assert.equal(game.active, active)
  assert.ok(view.show && !view.show.closing && game.surprises.shot)
  // Pause freezes it, and it goes on afterwards.
  const { age } = view.show
  game.setPaused(true)
  wait(20)
  assert.equal(view.show.age, age)
  game.setPaused(false)
  game.steering(0, 0)
  assert.ok(wait(4, () => !game.surprises.holding))
  assert.ok(view.show)
  game.surprises.tap('night', 'sky')
  assert.ok(wait(0.5, () => !game.surprises.shot), 'then a tap comes back at once')
})

test('a stick held through the picture takes the child straight back', () => {
  const { game, view, dark, tapAwake, wait } = play('free', 12)
  dark()
  for (let i = 0; i < 5; i++) tapAwake()
  wait(6, () => view.show)
  wait(0.6)
  game.steering(0, 1)
  assert.ok(wait(showTimes.drawn + 1.8, () => !view.show), 'without waiting for the end')
})

test('lanterns are new in the next level, night stays, and a restart starts over', () => {
  const { game, view, dark, tapAwake, wait } = play('sandpit', 3)
  dark()
  tapAwake()
  game.startLevel('pond')
  assert.equal(view.level, 1)
  assert.equal(view.awake, 0)
  wait(5)
  assert.equal(view.lanterns.filter(l => l.present).length, 5)
  tapAwake()
  game.resetWorld()
  assert.equal(view.awake, 0)
  wait(5)
  tapAwake()
  game.resetVehicles()
  assert.equal(view.awake, 1, 'a vehicle reset keeps them awake')
})

test('daylight or a new level in the middle of the show brings the camera home', () => {
  for (const leave of ['day', 'level']) {
    const { game, view, dark, tapAwake, wait } = play('free', 21)
    dark()
    for (let i = 0; i < 5; i++) tapAwake()
    assert.ok(wait(6, () => view.show))
    wait(1)
    if (leave === 'day') game.surprises.toggleNight()
    else game.startLevel('road')
    assert.equal(game.surprises.shot, null)
    assert.equal(view.show, null)
    wait(0.1)
    assert.ok(!game.surprises.holding)
  }
})

test('the Explorer tile makes it night and drives to a sleeper; later it replays the sky', () => {
  const first = play('free', 14)
  const start = { ...first.yard.body }
  first.game.surprises.visit('night')
  assert.ok(first.view.on)
  assert.ok(first.wait(25, () => first.view.awake === 1), 'it drove there by itself')
  assert.ok(far(start, first.yard.body) > 3)
  assert.deepEqual(first.night.tile(), { id: 'night', met: true, found: 1, total: 5 })

  const later = play('road', 14, { constellation: true })
  assert.equal(later.night.tile().met, true)
  later.game.surprises.visit('night')
  assert.ok(later.wait(12, () => later.view.show))
  later.wait(9)
  assert.equal(later.game.surprises.shot, null)
  assert.ok(later.view.guide.on, 'and then the firefly leads to a sleeper')
})

test('the digger in the stars has fourteen stars, all joined up', () => {
  assert.equal(diggerStars.length, 14)
  const joined = new Set(diggerStrokes.flat())
  assert.equal(joined.size, 14)
})

test('nothing stands in front of the digger in the sky, at any viewpoint of any level', () => {
  for (const level of levelIds) {
    const scene = new Scene()
    createWorld(scene, new Texture(), level)
    scene.updateMatrixWorld(true)
    const things = []
    scene.traverse((o) => {
      if (!o.isMesh || !o.visible || o.material.side === BackSide) return
      const sphere = new Sphere()
      o.geometry.computeBoundingBox()
      o.geometry.boundingBox.getBoundingSphere(sphere).applyMatrix4(o.matrixWorld)
      // Only what rises above the eye can hide the sky.
      if (o.isInstancedMesh || sphere.center.y + sphere.radius > 8) things.push(o)
    })
    assert.ok(things.length > 5)
    const ray = new Raycaster()
    ray.camera = new PerspectiveCamera()
    ray.far = 168
    for (const { x, z, heading } of skyViews[level]) {
      for (const across of [-9, -4.5, 0, 4.5, 9]) for (const up of [21, 25.5, 30, 34.5, 39]) {
        const a = heading + across * Math.PI / 180, e = up * Math.PI / 180
        ray.set(new Vector3(x, 4, z), new Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)))
        const hit = ray.intersectObjects(things, false)[0]
        assert.ok(!hit, `${level} ${x},${z}: ${hit?.object.name || hit?.object.parent.name} at ${hit?.distance}`)
      }
    }
  }
})

test('the pictures follow the rules: hidden by day, tappable at night, a digger drawn in the sky', () => {
  const run = play('free', 31)
  const { game, view, dark, tapAwake, wait } = run
  const scene = new Scene(), camera = new PerspectiveCamera(45, 0.5)
  camera.position.set(0, 9, -14)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const world = createWorld(scene, new Texture(), 'free')
  const rigs = { excavator: createVehicle('excavator'), truck: createVehicle('truck') }
  for (const type in rigs) scene.add(rigs[type].root)
  const levels = []
  const pictures = createNightScenery({
    scene, camera, world, game, rigs, touch: false, lights: { night: (t) => levels.push(t) },
    renderer: { getPixelRatio: () => 1, domElement: { clientHeight: 760 } },
  }, view)
  scene.add(pictures.root)
  let time = 0
  const frame = () => pictures.update(1 / 60, time += 1 / 60)
  pictures.enter('free')
  frame()
  assert.equal(pictures.root.visible, false)
  assert.equal(levels.at(-1), 0)
  dark()
  for (let i = 0; i < 80; i++) frame()
  assert.ok(pictures.root.visible)
  assert.equal(levels.at(-1), 1)
  let inside
  pictures.daylight(() => { inside = [levels.at(-1), pictures.root.visible] })
  assert.deepEqual(inside, [0, false])
  assert.equal(levels.at(-1), 1)
  const names = new Set()
  for (const mesh of pictures.clickables) {
    let node = mesh
    while (node && node.userData.surprise === undefined) node = node.parent
    names.add(node.userData.surprise)
  }
  assert.deepEqual([...names], [0, 1, 2, 3, 4, 'sky'])
  pictures.root.traverse(o => assert.ok(!o.isLight))
  // The firefly stays inside even a narrow picture.
  tapAwake()
  wait(1)
  for (let i = 0; i < 80; i++) frame()
  const bug = scene.getObjectByName('Firefly guide')
  assert.ok(bug.visible)
  const seen = bug.position.clone().project(camera)
  assert.ok(Math.abs(seen.x) < 0.95 && seen.z < 1, `${seen.x}`)
  while (run.sleepers().length) tapAwake()
  assert.ok(wait(8, () => view.show?.up))
  frame()
  const drawing = pictures.root.children.find(o => o.name === 'Star digger')
  assert.ok(drawing.visible)
  wait(9)
  frame()
  assert.ok(!drawing.visible)
})
