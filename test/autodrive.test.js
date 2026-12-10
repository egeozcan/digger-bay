import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Scene, Texture, Vector3 } from 'three'
import { OBB } from 'three/addons/math/OBB.js'
import { createGame, sites } from '../src/game.js'
import { createWorld } from '../src/world.js'
import { createVehicle } from '../src/vehicles.js'

function operate(game, tick) {
  const state = game.getState()
  game.select(state.suggested)
  if (state.levelId !== 'free') {
    const ring = game.marker()
    assert.ok(ring?.parking)
    game.goTo(ring.x, ring.z)
    for (let i = 0; i < 1500 && !game.getState().canAct; i++) tick()
  }
  assert.equal(game.getState().canAct, true)
  game.action()
  assert.equal(game.getState().busy, true)
  for (let i = 0; i < 1500 && game.getState().busy; i++) tick()
  assert.equal(game.getState().busy, false)
}

for (const level of ['sandpit', 'free']) {
  test(level + ' keeps the sand delivery vehicles on solid ground throughout automatic driving', () => {
    let pit
    const game = createGame(
      {
        dig: (p) => {
          pit = p
        },
      },
      level,
    )
    const tick = () => {
      game.tick(1 / 60)
      if (!pit) return
      for (const [type, width, length] of [
        ['excavator', 1.43, 1.87],
        ['truck', 1.25, 2.45],
        ['dozer', 1.31, 1.55],
      ]) {
        const v = game.fleet[type]
        const dx = pit.x - v.x,
          dz = pit.z - v.z
        const c = Math.cos(v.yaw),
          s = Math.sin(v.yaw)
        const across = Math.max(0, Math.abs(dx * c - dz * s) - width)
        const along = Math.max(0, Math.abs(dx * s + dz * c) - length)
        assert.ok(Math.hypot(across, along) >= 2.2, type + ' entered the excavation')
      }
    }
    const cycles = level === 'free' ? 6 : 1
    for (let stage = 0; stage < 4 * cycles; stage++) operate(game, tick)
    assert.equal(game.getState().cycles, cycles)
  })
}

test('all four crane stabilizers stand on the bank while installing the bridge', () => {
  const world = createWorld(new Scene(), new Texture())
  const game = createGame({ dig: (p) => world.setDig(p.depth, p.x, p.z) }, 'bridge')
  world.setProject('bridge', 1, false, sites)
  const rig = createVehicle('crane')
  operate(game, () => game.tick(1 / 60))
  let checked = false
  operate(game, () => {
    game.tick(1 / 60)
    if (checked || !game.work || game.work.progress < 0.5) return
    const crane = game.fleet.crane
    rig.root.position.set(crane.x, 0, crane.z)
    rig.root.rotation.y = crane.yaw
    rig.update({ phase: 'install', progress: 0.5, yaw: crane.yaw, loaded: true })
    const jacks = rig.root.getObjectsByProperty('name', 'stabilizer jack')
    assert.equal(jacks.length, 4)
    for (const jack of jacks) {
      for (const x of [-0.2, 0.2])
        for (const z of [-0.16, 0.16]) {
          const foot = jack.localToWorld(new Vector3(x, 0, z))
          assert.ok(Math.abs(world.groundHeight(foot.x, foot.z)) < 0.01, 'jack is off the level bank')
        }
    }
    checked = true
  })
  assert.equal(checked, true)
})

test('the completed bridge can be approached from the bank and driven across', () => {
  const game = createGame({}, 'bridge')
  const tick = () => game.tick(1 / 60)
  operate(game, tick)
  operate(game, tick)
  game.select('truck')
  const truck = game.fleet.truck
  const center = sites.bridge.destination
  function driveAcross(x) {
    game.goTo(x, center.z)
    for (let i = 0; i < 1200; i++) {
      tick()
      if (Math.hypot(truck.x - center.x, truck.z - center.z) < 2.2) {
        assert.ok(Math.abs(truck.z - center.z) < 0.16, 'truck must be on the deck over water')
      }
    }
    assert.ok(Math.hypot(truck.x - x, truck.z - center.z) < 0.01)
  }
  driveAcross(center.x)
  driveAcross(center.x - 6)
})

test('the forklift enters a stocked pallet straight through its slots', () => {
  let stock
  const game = createGame(
    {
      cargo: (items) => {
        stock = items
      },
    },
    'depot',
  )
  const fork = game.fleet.forklift,
    pallet = stock[0]
  let entered = false
  operate(game, () => {
    game.tick(1 / 60)
    if (pallet.carried || Math.hypot(fork.x - pallet.x, fork.z - pallet.z) > 3) return
    assert.ok(Math.abs(Math.sin(fork.yaw - pallet.yaw)) < 0.025, 'forks turned while entering the pallet')
    assert.ok(Math.abs(fork.x - pallet.x) < 0.02)
    entered = true
  })
  assert.ok(entered)
})

test('the excavator keeps its tracks clear of the truck during loading', () => {
  const game = createGame({}, 'sandpit')
  operate(game, () => game.tick(1 / 60))
  const tracks = new OBB(new Vector3(), new Vector3(1.43, 1, 1.87))
  const chassis = new OBB(new Vector3(), new Vector3(1.25, 1, 2.45))
  const orientation = new Matrix4()
  function update(box, vehicle) {
    box.center.set(vehicle.x, 0, vehicle.z)
    box.rotation.setFromMatrix4(orientation.makeRotationY(vehicle.yaw))
  }
  operate(game, () => {
    game.tick(1 / 60)
    update(tracks, game.fleet.excavator)
    update(chassis, game.fleet.truck)
    assert.equal(tracks.intersectsOBB(chassis), false)
  })
})
