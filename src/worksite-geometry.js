// Ground dimensions in the vehicle's local X and Z directions.
export const halfFootprint = {
  excavator: [1.43, 1.87],
  truck: [1.25, 2.45],
  dozer: [1.31, 1.55],
  forklift: [1.03, 1.65],
  crane: [1.37, 2.09],
}
export const turningRadius = Object.fromEntries(
  Object.entries(halfFootprint).map(([type, size]) => [type, Math.hypot(...size)]),
)
export const spanHalfLength = 2.325
export const cargoFootprints = {
  pallet: [0.8, 0.7],
  pipes: [0.8, 0.76],
  timber: [0.8, 0.98],
  span: [spanHalfLength, 1],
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

export function distanceToFootprint(x, z, body, halfWidth, halfLength) {
  const dx = x - body.x,
    dz = z - body.z
  const c = Math.cos(body.yaw),
    s = Math.sin(body.yaw)
  const across = Math.abs(dx * c - dz * s) - halfWidth
  const along = Math.abs(dx * s + dz * c) - halfLength
  return Math.hypot(Math.max(0, across), Math.max(0, along)) + Math.min(0, Math.max(across, along))
}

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

// Test the two axes of each rotated rectangle for a separating gap.
export function footprintsOverlap(a, sizeA, b, sizeB) {
  const turn = b.yaw - a.yaw
  const c = Math.abs(Math.cos(turn)), s = Math.abs(Math.sin(turn))
  function overlapsAxes(body, own, other) {
    const dx = a.x - b.x, dz = a.z - b.z
    const across = Math.abs(dx * Math.cos(body.yaw) - dz * Math.sin(body.yaw))
    const along = Math.abs(dx * Math.sin(body.yaw) + dz * Math.cos(body.yaw))
    return across < own[0] + c * other[0] + s * other[1] &&
      along < own[1] + s * other[0] + c * other[1]
  }
  return overlapsAxes(a, sizeA, sizeB) && overlapsAxes(b, sizeB, sizeA)
}
