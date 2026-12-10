import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { createGame } from '../src/game.js'
import { createChaseCamera } from '../src/chase-camera.js'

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
  chase.update(truck, 1 / 60, 0, fleet)
  assert.ok(camera.position.z > 0, 'return starts gradually on release')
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
