import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, PerspectiveCamera, Raycaster, Vector3 } from 'three'
import { createGame } from '../src/game.js'
import { createChaseCamera, manualHold } from '../src/chase-camera.js'
import { createVehicle } from '../src/vehicles.js'

test('right turns the machine in place, then forward and reverse follow its new heading', () => {
  const game = createGame({})
  const machine = game.fleet[game.active]
  const { x, z, yaw } = machine
  const tick = (frames) => {
    for (let i = 0; i < frames; i++) game.tick(1 / 60)
  }
  game.steering(1, 0)
  tick(60)
  assert.deepEqual([machine.x, machine.z], [x, z])
  assert.ok(machine.yaw < yaw - 1.5)
  const heading = machine.yaw
  const distanceAhead = () => (machine.x - x) * Math.sin(heading) + (machine.z - z) * Math.cos(heading)
  game.steering(0, 1)
  tick(33)
  const forwardTravel = distanceAhead()
  assert.ok(forwardTravel > 1)
  game.steering(0, -1)
  tick(75)
  assert.ok(distanceAhead() < forwardTravel - 1)
  assert.ok(machine.speed < -2 && machine.speed > -3)
  assert.equal(machine.yaw, heading)
})

test('crawler shoes counter-rotate during a pivot and retrace the same path when it is reversed', () => {
  for (const type of ['excavator', 'dozer']) {
    const rig = createVehicle(type)
    const pads = rig.root.getObjectByName('moving track pads')
    const matrix = new Matrix4()
    // Sample one shoe on the upper straight run of each belt.
    const indices = [3, pads.count / 2 + 3]
    const positions = () => indices.map(i => {
      pads.getMatrixAt(i, matrix)
      return matrix.elements[14]
    })
    const start = positions()
    for (let frame = 1; frame <= 6; frame++) rig.update({ time: frame / 30, turnRate: 1.1 })
    const turned = positions()
    assert.ok(turned[0] > start[0] + 0.1 && turned[1] < start[1] - 0.1)
    for (let frame = 1; frame <= 12; frame++) rig.update({ time: 0.2 + frame / 60, turnRate: -1.1 })
    positions().forEach((z, i) => assert.ok(Math.abs(z - start[i]) < 1e-6))
  }
})

test('the forklift steers its rear axle and the truck steers its front axle through a reversing turn', () => {
  for (const [type, frontSteers] of [['forklift', false], ['truck', true]]) {
    const rig = createVehicle(type)
    const wheels = rig.root.getObjectsByProperty('name', 'road wheel')
    const turning = wheels.filter(wheel => (wheel.position.z > 0) === frontSteers)
    const fixed = wheels.filter(wheel => !turning.includes(wheel))
    assert.equal(turning.length, 2)
    for (let frame = 1; frame <= 30; frame++) rig.update({ time: frame / 60, motion: 0.7, turnRate: 1 })
    const forwardAngles = turning.map(wheel => wheel.rotation.y)
    assert.ok(forwardAngles.every(angle => (frontSteers ? angle : -angle) > 0.1))
    for (let frame = 31; frame <= 60; frame++) rig.update({ time: frame / 60, motion: -0.7, turnRate: 1 })
    assert.ok(turning.every((wheel, i) => wheel.rotation.y * forwardAngles[i] < 0))
    assert.ok(fixed.every(wheel => wheel.rotation.y === 0))
  }
})

test('the rear chase tracks a half turn and reverse at 30 and 60 fps', () => {
  function drive(fps) {
    const camera = new PerspectiveCamera()
    const chase = createChaseCamera(camera)
    const machine = { type: 'excavator', x: 0, z: 0, yaw: 2.8, speed: 0 }
    const fleet = { excavator: machine }
    chase.resize(1.5)
    chase.update(machine, 0, 0, fleet)
    for (let i = 0; i < 3 * fps; i++) {
      if (i < 2 * fps) {
        machine.yaw = Math.atan2(
          Math.sin(machine.yaw + Math.PI / (2 * fps)),
          Math.cos(machine.yaw + Math.PI / (2 * fps)),
        )
      } else {
        machine.speed = -2.8
        machine.x += (Math.sin(machine.yaw) * machine.speed) / fps
        machine.z += (Math.cos(machine.yaw) * machine.speed) / fps
      }
      chase.update(machine, 1 / fps, 0, fleet)
      const rear =
        (machine.x - camera.position.x) * Math.sin(machine.yaw) +
        (machine.z - camera.position.z) * Math.cos(machine.yaw)
      assert.ok(rear > 10, 'camera stays behind the chassis, including across the ±π wrap')
    }
    return camera.position
  }
  assert.ok(drive(30).distanceTo(drive(60)) < 0.06)
})

test('switching to a machine facing the other way keeps camera motion continuous', () => {
  const camera = new PerspectiveCamera()
  const chase = createChaseCamera(camera)
  const excavator = { type: 'excavator', x: 0, z: 0, yaw: 0, speed: 0 }
  const truck = { type: 'truck', x: 9, z: -6, yaw: Math.PI, speed: 0 }
  const fleet = { excavator, truck }
  chase.resize(1.7)
  chase.update(excavator, 0, 0, fleet)
  const before = camera.position.clone()
  chase.update(truck, 1 / 60, 0, fleet)
  assert.ok(camera.position.distanceTo(before) < 1)
  for (let i = 0; i < 120; i++) chase.update(truck, 1 / 60, 0, fleet)
  assert.ok(camera.position.z > truck.z + 12)
})

test('orbiting reveals the far side of the cab and holds the view until driving resumes', () => {
  const camera = new PerspectiveCamera()
  const chase = createChaseCamera(camera)
  const truck = { type: 'truck', x: 0, z: 0, yaw: 0, speed: 0 }
  const fleet = { truck }
  chase.resize(0.7)
  const settle = (orbiting = false) => {
    for (let i = 0; i < 180; i++) chase.update(truck, 1 / 60, 0, fleet, null, orbiting)
  }
  settle()
  const rear = camera.position.clone()
  chase.orbit(Math.PI, 0.6)
  settle()
  const front = camera.position.clone()
  assert.ok(front.z > 0 && front.y > rear.y + 4)
  settle()
  assert.ok(camera.position.distanceTo(front) < 0.01)

  truck.speed = 2
  settle(true)
  assert.ok(camera.position.z > 0 && camera.position.y > rear.y + 4)
  // Driving keeps the chosen angle while the view was dragged recently.
  for (let i = 0; i < 60 * (manualHold - 0.5); i++) chase.update(truck, 1 / 60, 0, fleet)
  assert.ok(camera.position.z > 0 && camera.position.y > rear.y + 3, 'holds the dragged view while moving')
  for (let i = 0; i < 60; i++) chase.update(truck, 1 / 60, 0, fleet)
  assert.ok(camera.position.z > 0, 'return starts gradually once the drag has been idle')
  settle()
  settle()
  assert.ok(camera.position.distanceTo(rear) < 0.05)
})

test('a truck turning toward the crane keeps the camera in front of the mast', () => {
  const camera = new PerspectiveCamera()
  const mast = { x: 16.32, z: 3.97, radius: 0.96, height: 8.6 }
  const chase = createChaseCamera(camera, [mast])
  const truck = { type: 'truck', x: 8.4, z: 1.9, yaw: -1.68, speed: 0 }
  const fleet = { truck }
  chase.resize(1.5)
  chase.update(truck, 0, 0, fleet)
  for (let frame = 0; frame < 60; frame++) {
    if (frame < 13) truck.yaw -= 1.62 / 60
    chase.update(truck, 1 / 60, 0, fleet)
  }
  const eyeDistance = Math.hypot(camera.position.x - truck.x, camera.position.z - truck.z)
  const mastDistance = Math.hypot(mast.x - truck.x, mast.z - truck.z)
  assert.ok(eyeDistance > 4 && eyeDistance < mastDistance - mast.radius)
})

test('turning toward the football pitch keeps the parked crane clear of the excavator view', () => {
  const { fleet } = createGame({}, 'free')
  const crane = createVehicle('crane')
  crane.root.position.set(fleet.crane.x, 0, fleet.crane.z)
  crane.root.rotation.y = fleet.crane.yaw
  crane.root.updateMatrixWorld()
  fleet.excavator.yaw = 0.64
  for (const aspect of [0.7, 1.5]) {
    const camera = new PerspectiveCamera()
    const chase = createChaseCamera(camera, [], crane.parts.boomTip)
    chase.resize(aspect)
    chase.update(fleet.excavator, 0, 0, fleet)
    const sight = new Vector3(0, 1.65, 0).sub(camera.position)
    const ray = new Raycaster(camera.position, sight.clone().normalize(), 0, sight.length())
    assert.equal(ray.intersectObject(crane.root).length, 0)
  }
})

test('dragging to a high view frames both the cab and a distant task ring', () => {
  const truck = { type: 'truck', x: -7, z: -5, yaw: -1.2, speed: 0 }
  const ring = { x: 7, z: 9, parking: true }
  for (const aspect of [0.6, 1.5]) {
    const camera = new PerspectiveCamera()
    const chase = createChaseCamera(camera)
    chase.resize(aspect)
    chase.orbit(0.7, 0.9)
    for (let i = 0; i < 180; i++) chase.update(truck, 1 / 60, 0, { truck }, null, true, ring)
    camera.updateMatrixWorld()
    for (const p of [truck, ring]) {
      const screen = new Vector3(p.x, 0, p.z).project(camera)
      assert.ok(Math.abs(screen.x) < 0.9 && Math.abs(screen.y) < 0.8)
    }
  }
})

test('a new parking ring eases into view alongside the cab on wide and tall screens', () => {
  const truck = { type: 'truck', x: 0, z: 0, yaw: 0, speed: 0 }
  const fleet = { truck }
  for (const aspect of [390 / 844, 1.6]) {
    const camera = new PerspectiveCamera(42, aspect, 0.13, 230)
    const chase = createChaseCamera(camera)
    chase.resize(aspect)
    const tick = (ring, frames) => {
      for (let i = 0; i < frames; i++) chase.update(truck, 1 / 60, 0, fleet, null, false, ring && { ...ring })
      camera.updateMatrixWorld()
    }
    tick(null, 1)
    const chasePosition = camera.position.clone()
    for (const ring of [{ x: 17, z: -6, parking: true }, { x: -9, z: -16, parking: true }]) {
      const before = camera.position.clone()
      tick(ring, 1)
      assert.ok(camera.position.distanceTo(before) < 1, 'revealing a new ring starts gently')
      tick(ring, 90)
      for (const [x, z] of [[0, 0], [1.55, 0], [-1.55, 0], [0, 1.55], [0, -1.55]]) {
        const p = new Vector3(ring.x + x, 0.07, ring.z + z).project(camera)
        assert.ok(Math.abs(p.x) < 0.9 && Math.abs(p.y) < 0.8 && Math.abs(p.z) < 1)
      }
      const cab = new Vector3(truck.x, 1.65, truck.z).project(camera)
      assert.ok(Math.abs(cab.x) < 0.85 && Math.abs(cab.y) < 0.8 && Math.abs(cab.z) < 1)

      chase.orbit(1.7, -0.8)
      tick(ring, 180)
      const manual = camera.position.clone()
      tick(ring, 60)
      assert.ok(camera.position.distanceTo(manual) < 0.01, 'the same ring respects a parked manual view')
    }
    chase.recenter()
    tick(null, 180)
    assert.ok(camera.position.distanceTo(chasePosition) < 0.05)
  }
})

test('the first scoop ring can be tapped past the excavator bucket', () => {
  const game = createGame({}, 'sandpit')
  game.select('excavator')
  const vehicle = game.fleet.excavator, ring = game.marker()
  const rig = createVehicle(vehicle.type)
  rig.root.position.set(vehicle.x, 0, vehicle.z)
  rig.root.rotation.y = vehicle.yaw
  rig.update({ time: 0 })
  rig.root.updateMatrixWorld()
  const meshes = []
  rig.root.traverseVisible(node => { if (node.isMesh && node.material.depthWrite) meshes.push(node) })
  for (const aspect of [390 / 844, 1.6]) {
    const camera = new PerspectiveCamera()
    const chase = createChaseCamera(camera)
    chase.resize(aspect)
    for (let i = 0; i < 90; i++) chase.update(vehicle, 1 / 60, 0, game.fleet, null, false, ring)
    const toRing = new Vector3(ring.x, ring.y, ring.z).sub(camera.position)
    const ray = new Raycaster(camera.position, toRing.clone().normalize(), 0, toRing.length())
    assert.equal(ray.intersectObjects(meshes, false).length, 0)
  }
})
