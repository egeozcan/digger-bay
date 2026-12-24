import { MathUtils, Vector3 } from 'three'

const chasePitch = Math.atan(0.4)
const parkingPitch = chasePitch + 0.4
export const manualHold = 2.5

function parkingYaw(vehicle, shoulder, driving, dx, dz) {
  const separation = Math.hypot(dx, dz)
  const directionScale = Math.max(separation, 1)
  const bearing = vehicle.yaw + shoulder
  const lateral = (dx * Math.cos(bearing) - dz * Math.sin(bearing)) / directionScale
  // Lean toward a distant ring without flipping sides as it passes behind the chassis.
  const turnAhead = 0.65 * lateral * MathUtils.smoothstep(separation, 3, 12)
  // For a nearby ring in front, look past the tool so the bucket or blade clears the tap target.
  const forward = (dx * Math.sin(vehicle.yaw) + dz * Math.cos(vehicle.yaw)) / directionScale
  const besideTool = MathUtils.smoothstep(forward, 0.45, 0.9) *
    (1 - MathUtils.smoothstep(separation, 6, 10)) * (1 - driving)
  return MathUtils.lerp(turnAhead, 1.2 - shoulder, besideTool)
}

export function createChaseCamera(camera, scenery = [], craneTip) {
  const anchor = new Vector3()
  const tip = new Vector3()
  const target = new Vector3()
  const velocity = new Vector3()
  const offset = new Vector3()
  const spring = new Vector3()
  let heading
  let shoulder
  let distanceFromCab
  let extraRadius = 0
  let previousRing
  let previousVehicle, previousYaw
  let lift = 0
  let paintView = 0
  let resultView = 0, attractionView = 0, attractionRadiusOverride = 0
  let craneView
  let footView
  let footSettle = 0, previousTarget
  let orbitYaw = 0
  let pitch = chasePitch
  let automatic = true
  // Seconds since the player last dragged the view. Moving keeps a chosen
  // angle until the mouse or finger has been idle for a little while.
  let sinceOrbit = Infinity

  function orbit(yawDelta, pitchDelta) {
    const yaw = orbitYaw + yawDelta
    orbitYaw = Math.atan2(Math.sin(yaw), Math.cos(yaw))
    pitch = MathUtils.clamp(pitch + pitchDelta, Math.PI / 14, Math.PI * 0.38)
    automatic = false
    sinceOrbit = 0
  }

  function recenter() {
    automatic = true
  }

  function resize(aspect) {
    camera.aspect = aspect
    camera.fov = aspect < 0.95 ? 49 : 42
    camera.updateProjectionMatrix()
  }

  function update(vehicle, dt, height, fleet, result, orbiting = false, parking, painting = false) {
    const ring = parking?.parking && !result ? parking : null
    const newRing = ring && (ring.x !== previousRing?.x || ring.z !== previousRing?.z)
    previousRing = ring
    const dx = ring ? ring.x - vehicle.x : 0
    const dz = ring ? ring.z - vehicle.z : 0
    const speed = Math.abs(vehicle.speed)
    const yawChange = vehicle.yaw - previousYaw
    const turning =
      dt > 0 && previousVehicle === vehicle
        ? Math.abs(Math.atan2(Math.sin(yawChange), Math.cos(yawChange))) / dt
        : 0
    previousVehicle = vehicle
    previousYaw = vehicle.yaw
    const driving = Math.max(MathUtils.smoothstep(speed, 0.3, 3.2), MathUtils.smoothstep(turning, 0.18, 1.5))
    sinceOrbit = orbiting ? 0 : sinceOrbit + dt
    const settled = sinceOrbit > manualHold
    if (!orbiting && ((driving > 0 && settled) || newRing || result?.attraction && attractionView < 0.01)) recenter()
    attractionView = MathUtils.damp(attractionView, result?.attraction ? 1 : 0, 5, dt)
    // The excavator's long tool sits beyond the cab, so look over its shoulder.
    let desiredShoulder = 0.19
    if (vehicle.type === 'excavator') desiredShoulder = MathUtils.lerp(0.65, 0.23, driving)
    if (vehicle.type === 'forklift')
      desiredShoulder = MathUtils.lerp(0.84, vehicle.loaded ? 0.49 : 0.29, driving)
    if (vehicle.type === 'crane') desiredShoulder = 0.07
    if (vehicle.type === 'walker') desiredShoulder = 0
    // The bridge seat is on the crane's right, beyond its cab and boom.
    if (result) desiredShoulder = vehicle.type === 'crane' ? -0.72 : 0.72
    if (result?.attraction) desiredShoulder = 0
    if (vehicle.type === 'walker' && !result && !orbiting && footSettle > 0.8) {
      // Fold a dragged view into the walking bearing so it stays put.
      heading += orbitYaw
      orbitYaw = 0
      automatic = true
      pitch = MathUtils.damp(pitch, chasePitch, 1.2, dt)
    } else if (automatic && !orbiting) {
      const desiredYaw = ring ? parkingYaw(vehicle, desiredShoulder, driving, dx, dz) : 0
      const gap = Math.atan2(Math.sin(desiredYaw - orbitYaw), Math.cos(desiredYaw - orbitYaw))
      orbitYaw += MathUtils.clamp(gap * (1 - Math.exp(-3.2 * dt)), -2.2 * dt, 2.2 * dt)
      pitch = MathUtils.damp(pitch, result?.pitch ?? (ring ? parkingPitch : chasePitch), 3.2, dt)
    }

    // Raising the camera shares the frame between the cab and the ground ring.
    // Lowering the manual view brings the focus back to the cab.
    const overview = ring ? MathUtils.smoothstep(pitch, chasePitch, parkingPitch) : 0
    target.set(result?.x ?? vehicle.x, result ? (result.y ?? 0) : height, result?.z ?? vehicle.z)
    target.x += dx * overview * 0.5
    target.z += dz * overview * 0.5
    target.y += ((ring?.y ?? height) - height) * overview * 0.5
    // On foot the stick walks relative to the view, so the view must not chase
    // the walker's heading: it settles behind a new walker, then follows
    // lazily, and only while he walks away from the camera.
    const walking = vehicle.type === 'walker' && !result
    footSettle = walking ? (previousTarget === vehicle ? footSettle + dt : 0) : 0
    previousTarget = vehicle
    let targetHeading = result?.heading ?? vehicle.yaw
    if (walking && footSettle > 0.8 && heading !== undefined) {
      const gap = Math.atan2(Math.sin(vehicle.yaw - heading), Math.cos(vehicle.yaw - heading))
      const away = Math.max(0, Math.cos(gap)) ** 2
      targetHeading = heading + gap * Math.min(1, 0.7 * away * MathUtils.smoothstep(speed, 0.3, 2) * dt)
    }
    if (heading === undefined) {
      anchor.copy(target)
      heading = targetHeading
      shoulder = desiredShoulder
    } else {
      // Critical damping starts a vehicle switch gently and settles without overshoot.
      const rate = 9
      const decay = Math.exp(-rate * dt)
      offset.copy(anchor).sub(target)
      spring.copy(velocity).addScaledVector(offset, rate)
      anchor.copy(offset).addScaledVector(spring, dt).multiplyScalar(decay).add(target)
      velocity.addScaledVector(spring, -rate * dt).multiplyScalar(decay)

      const gap = Math.atan2(Math.sin(targetHeading - heading), Math.cos(targetHeading - heading))
      const turn = walking && footSettle > 0.8 ? gap : gap * (1 - Math.exp(-7 * dt))
      heading += MathUtils.clamp(turn, -3.4 * dt, 3.4 * dt)
      shoulder = MathUtils.damp(shoulder, desiredShoulder, 5, dt)
    }

    // On foot, frame the walker from just behind the shoulders.
    const onFoot = Number(vehicle.type === 'walker' && !result)
    footView = footView === undefined ? onFoot : MathUtils.damp(footView, onFoot, 4, dt)
    const machineDistance = camera.aspect < 1 ? 13.2 / Math.sqrt(Math.max(0.49, camera.aspect)) : 13.8
    const normalDistance = MathUtils.lerp(machineDistance, camera.aspect < 1 ? 7.4 : 6.2, footView)
    // On a tall phone the entire bridge deck must fit on both sides of the slewing crane.
    const isCrane = Number(vehicle.type === 'crane' && !result)
    craneView = craneView === undefined ? isCrane : MathUtils.damp(craneView, isCrane, 5, dt)
    const tanHalfFov = Math.tan(MathUtils.degToRad(camera.fov / 2))
    const craneDistance = Math.max(
      normalDistance,
      11.6 / (2 * tanHalfFov * camera.aspect),
    )
    const followRadius = MathUtils.lerp(normalDistance, craneDistance, craneView) / Math.cos(chasePitch)
    const backX = -Math.sin(heading + shoulder + orbitYaw)
    const backZ = -Math.cos(heading + shoulder + orbitYaw)
    // Fit the span along each screen axis, leaving room for the ring, vehicle and HUD.
    const halfWidth = Math.abs(dx * backZ - dz * backX) * 0.5
    const halfLength = Math.abs(dx * backX + dz * backZ) * 0.5
    const frameRadius = halfLength * Math.cos(pitch) + Math.max(
      (halfWidth + 2.3) / (tanHalfFov * camera.aspect * 0.8),
      (halfLength * Math.sin(pitch) + 2) / (tanHalfFov * 0.64),
    )
    const attractionRadius = (result?.width ?? 0) / (2 * tanHalfFov * camera.aspect * 0.87)
    const framing = Math.max(0, (frameRadius - followRadius) * overview, attractionRadius - followRadius)
    extraRadius = MathUtils.damp(extraRadius, framing, 4, dt)
    if (result?.attraction) attractionRadiusOverride = Math.max(attractionRadius, result.radius)
    const radius = MathUtils.lerp(followRadius + extraRadius, attractionRadiusOverride, attractionView)
    const distance = radius * Math.cos(pitch)
    resultView = MathUtils.damp(resultView, result ? 1 : 0, 3.6, dt)
    const eyeHeight = radius * Math.sin(pitch) + 0.48 + 2.7 * (resultView - attractionView) + 0.68 * craneView -
      0.25 * footView
    // See over a parked machine when turning beside it or switching to its neighbor.
    let clearance = 0
    for (const other of Object.values(fleet)) {
      if (other === vehicle) continue
      const dx = other.x - anchor.x,
        dz = other.z - anchor.z
      const behind = dx * backX + dz * backZ
      if (behind < 1.8 || behind > distance + 1) continue
      const across = Math.abs(dx * backZ - dz * backX)
      const overlap = 1 - MathUtils.smoothstep(across, 1, 3.25)
      const roof = other.type === 'excavator' ? 3.9 : 3.1
      const required = 1.8 + ((roof - 1.8) * distance) / behind - eyeHeight
      clearance = Math.max(clearance, MathUtils.clamp(required, 0, 4.5) * overlap)
    }
    for (const { x, z, radius, height, over } of scenery) {
      if (!over) continue
      const dx = x - anchor.x, dz = z - anchor.z
      const behind = dx * backX + dz * backZ
      if (behind < 1.8 || behind > distance + radius) continue
      const overlap = 1 - MathUtils.smoothstep(Math.abs(dx * backZ - dz * backX), radius, radius + 2.2)
      const required = 1.8 + ((height - 1.8) * distance) / Math.min(behind, distance) - eyeHeight
      clearance = Math.max(clearance, MathUtils.clamp(required, 0, 4.5) * overlap)
    }
    lift = MathUtils.damp(lift, clearance, clearance > lift ? 9 : 4, dt)
    // At tall scenery, bring the camera in front of it along the same rear bearing.
    // The soft margin starts the approach before a column or tree covers the cab.
    let available = distance
    function avoid(x, z, radius, height) {
      const dx = x - anchor.x, dz = z - anchor.z
      const along = dx * backX + dz * backZ
      if (along < 0 || along - radius > distance + 1) return
      const across = Math.abs(dx * backZ - dz * backX)
      const sightHeight = anchor.y + 1.65 - 0.45 * footView + (eyeHeight + lift - 1.65) * Math.min(along / distance, 1)
      if (sightHeight > height + 0.8) return
      const approach = 1 - MathUtils.smoothstep(across - radius, 0.55, 2.45)
      const clearDistance = MathUtils.clamp(along - radius - 0.65, MathUtils.lerp(3.6, 2.2, footView), distance)
      available = Math.min(available, MathUtils.lerp(distance, clearDistance, approach))
    }
    for (const obstacle of scenery) if (!obstacle.over) avoid(obstacle.x, obstacle.z, obstacle.radius, obstacle.height)
    // The parked crane's head can reach the eye even when its cab is clear.
    if (craneTip && vehicle.type !== 'crane') {
      craneTip.getWorldPosition(tip)
      avoid(tip.x, tip.z, 0.8, tip.y)
    }
    if (distanceFromCab === undefined) distanceFromCab = available
    distanceFromCab = MathUtils.damp(distanceFromCab, available, available < distanceFromCab ? 16 : 3.8, dt)
    const close = Math.max(0, 1 - distanceFromCab / distance)
    camera.position.set(
      anchor.x + backX * distanceFromCab,
      anchor.y + eyeHeight + lift + 5.2 * close,
      anchor.z + backZ * distanceFromCab,
    )
    const ahead =
      (MathUtils.lerp(vehicle.type === 'excavator' ? 1.9 : 1.0, 0.6, footView) + craneView +
        Math.max(vehicle.speed, 0) * 0.13) *
      (1 - resultView) *
      (1 - close)
    target.set(
      anchor.x + Math.sin(heading) * ahead,
      anchor.y + 1.65 - 0.5 * footView + 0.4 * craneView - resultView - close * 0.65,
      anchor.z + Math.cos(heading) * ahead,
    )
    // A short screen can lose both trails behind the machine portraits.
    // Ease the aim down to the wheels. A drag or a job keeps its own framing.
    const showTracks = painting && automatic && !result && !orbiting
    paintView = MathUtils.damp(paintView, showTracks ? 1 : 0, 5, dt)
    if (paintView > 0.001) {
      target.lerp(anchor, paintView)
      target.y -= 0.35 * paintView
    }
    camera.lookAt(target)
  }

  // The bearing the camera looks along, for walking relative to the view.
  function viewYaw() {
    return heading === undefined ? undefined : heading + shoulder + orbitYaw
  }

  return { resize, update, orbit, recenter, viewYaw }
}
