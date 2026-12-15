// Ground dimensions in the vehicle's local X and Z directions.
export const halfFootprint = {
  excavator: [1.43, 1.87],
  truck: [1.25, 2.45],
  dozer: [1.31, 1.93],
  forklift: [1.03, 1.65],
  crane: [1.37, 2.09],
}
export const roadWidth = 3.28, sectionLength = 3.298, pavementHeight = 0.154

export function onRoadSection(x, z, center) {
  return Math.abs(x - center.x) <= roadWidth / 2 && Math.abs(z - center.z) <= sectionLength / 2
}

export function depotShelter([a, b]) {
  return { x: (a.x + b.x) * 0.5, z: (a.z + b.z) * 0.5 + 4.4 }
}

export const spanHalfLength = 2.325
export const spanDeckHeight = 0.24
export const rampRun = 1.4
export const bearingHeight = 0.46
export const deckGrade = bearingHeight + spanDeckHeight
export const deckHalfWidth = 1.65

export function crossingHeight(x, z, center, installed) {
  const dx = Math.abs(x - center.x), dz = Math.abs(z - center.z)
  if (dz > deckHalfWidth || dx > spanHalfLength + rampRun) return undefined
  if (dx >= spanHalfLength) return deckGrade * (1 - (dx - spanHalfLength) / rampRun)
  if (installed) return deckGrade
  if (dx >= 2.01) return bearingHeight
}

export function sandboxHeight(x, z, sand, ramp, span) {
  let height = sand.heightAt(x, z)
  // Allow a palm-width of support beyond a loose span for steering corrections.
  if (span && !span.carried && Math.abs(x - span.x) <= spanHalfLength && Math.abs(z - span.z) <= 1.22)
    height = Math.max(height, span.y + spanDeckHeight)
  return ramp > 0 ? Math.max(ramp, height) : height
}

export const cargoFootprints = {
  pallet: [0.8, 0.7],
  pipes: [0.8, 0.76],
  timber: [0.8, 0.98],
  span: [spanHalfLength, 1],
  bricks: [0.8, 0.7],
  roof: [2.3, 1.8],
}
export const craneReachOffset = 3.7

// Keep the marked edges and rocky corners clear when planning automatic trips.
export const barriers = [
  { x: 35.8, z: 16.4, yaw: 0.51 },
  { x: -12.3, z: 39.2, yaw: 0.89 },
]
export const cones = [
  ...barriers.map(({ x, z, yaw }) => [x + 1.8 * Math.cos(yaw), z - 1.8 * Math.sin(yaw), 0.9]),
  [36.2, 12.2, 0.76],
  [-36.2, 12, 0.76],
  [-36.5, 24, 0.81],
  [36.2, 22.0, 0.85],
  [-36.2, 32.5, 0.87],
]
export const rockGardens = [
  [36.8, 37.5],
  [-36.8, 37.5],
  [38.5, 28.5],
  [-38.5, 20.5],
  [17.5, -13.2],
  [-17.5, -13.2],
]

// Four contact patches determine the chassis height and tilt on worked ground.
export function vehicleGroundPose(vehicle, heightAt) {
  const c = Math.cos(vehicle.yaw), s = Math.sin(vehicle.yaw)
  const sample = (x, z) => heightAt(vehicle.x + c * x + s * z, vehicle.z - s * x + c * z)
  const axle = vehicle.type === 'truck' ? 1.7 : 1.27
  const fl = sample(-1, axle), fr = sample(1, axle)
  const rl = sample(-1, -axle), rr = sample(1, -axle)
  return {
    height: (fl + fr + rl + rr) / 4,
    pitch: Math.atan2(rl + rr - fl - fr, axle * 4),
    roll: Math.atan2(fr + rr - fl - rl, 4),
  }
}

// On a tap, find the first piece of drivable surface under the pointer.
// A flat plane would aim behind a raised deck and in front of a trench.
// Only sample on taps, out to the farthest corner of the largest yard.
export function hitGround(ray, heightAt, point) {
  if (ray.direction.y >= 0) return false
  let near = 0
  for (let far = 0.2; far <= 160; far += 0.2) {
    ray.at(far, point)
    if (point.y <= heightAt(point.x, point.z)) {
      for (let i = 0; i < 8; i++) {
        const mid = (near + far) / 2
        ray.at(mid, point)
        if (point.y > heightAt(point.x, point.z)) near = mid
        else far = mid
      }
      ray.at(far, point)
      return true
    }
    near = far
  }
  return false
}
