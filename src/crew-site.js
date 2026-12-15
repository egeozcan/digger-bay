// Fire Station: the whole crew builds a little fire station on a staked pad.
// Layout constants and the level's pure decision rules live here, so the
// game only calls them from a few guarded points. No Three.js, no DOM.
import { craneReachOffset } from './worksite-geometry.js'

const D = Math.PI / 180
export const pad = { x: -7, z: 6 }
// Edges sit on sand-grid lines.
export const footprint = { minX: -9.25, maxX: -4.75, minZ: 4.25, maxZ: 7.75 }
// The door apron in front of the station becomes the driveway.
export const apron = { minX: -9.25, maxX: -4.75, minZ: 0.25, maxZ: 4.25 }
export const tipSpot = { x: -5.5, z: 2.0 }
export const pushSpot = { x: -5.9, z: 2.0 }
export const brickStock = { x: -2.5, z: 11.5 }
export const brickBay = { x: -7, z: 8.8 }
export const roofStock = { x: -13.5, z: 12.5, y: 0.18 }
export const slabTopHeight = 0.12
export const wallHeight = 2.6
export const wallTop = slabTopHeight + wallHeight
// Scenery concrete mixer, parked west of the pad with its chute toward it.
export const mixer = { x: -12.5, z: 4, yaw: 0, halfWidth: 1.1, halfLength: 2.6, height: 3 }
// Region packed flat when the driveway is finished.
export const driveway = [
  apron,
  { minX: -4.75, maxX: -2.5, minZ: 0.25, maxZ: 4.25 },
  { minX: -9.25, maxX: -4.75, minZ: -0.75, maxZ: 0.25 },
]
// The construction yard: painted packed earth that nothing else may enter.
export const yard = { minX: -22, maxX: 8, minZ: -8, maxZ: 18 }

export const homes = {
  excavator: { x: 5.5, z: 5.5, yaw: -90 * D },
  // The truck waits at its loading spot beside the footing.
  truck: { x: -1.0, z: 1.0, yaw: Math.PI },
  dozer: { x: 9.0, z: 2.0, yaw: -90 * D },
  forklift: { x: 0.5, z: 15.0, yaw: 0 },
  crane: { x: -18.5, z: 14, yaw: 0 },
}
// The truck's loading spot lies in the dozer's later lane, so Reset vehicles
// parks it further south.
export const resetSpots = { ...homes, truck: { x: -1.5, z: -5.0, yaw: Math.PI } }

// The first view: the whole staked site from the south-east.
export const startFocus = { x: -6, y: 1, z: 7, heading: -2.35, pitch: 0.42 }
// Where the camera looks at the finish: the door apron, in front of the door.
export const doorFocus = { x: -7, y: 1.4, z: 1.8 }
export const padFocus = { x: -7, y: 0.4, z: 4.6, heading: -Math.PI / 2 }

const inside = (r, x, z, m = 0) => x >= r.minX - m && x <= r.maxX + m && z >= r.minZ - m && z <= r.maxZ + m

// The slab's ground height, shared by the game and the world.
export function slabTop(x, z, stage) {
  return stage >= 4 && inside(footprint, x, z) ? slabTopHeight : undefined
}

export function inYard(x, z) {
  return inside(yard, x, z)
}

export function onSlab(x, z, m = 0) {
  return inside(footprint, x, z, m)
}

// Headings, in degrees, that each job offers. A machine that faces another
// way would stand in a later job's room or spoil the finish view.
export const headings = {
  dig: [270, 247.5],
  tip: [157.5, 180],
  grade: [270],
  pickup: [180],
  place: [180],
  hoist: [135, 157.5],
  install: [90],
}
// `poses()` sorts by heading change from this base, so the first heading wins.
export const baseYaw = { dig: 270 * D, grade: 270 * D, tip: Math.PI }

const deg = (yaw) => ((yaw / D) % 360 + 360) % 360

export function headingAllowed(action, yaw) {
  const allowed = headings[action]
  if (!allowed) return true
  const d = deg(yaw)
  return allowed.some((a) => Math.abs(((d - a + 540) % 360) - 180) < 0.01)
}

// Keep the level's headings, unless none of them can be reached right now;
// then the game's own choices stand, so a ring always appears.
export function filterPoses(action, options, reachable = () => true) {
  const kept = options.filter((p) => headingAllowed(action, p.yaw))
  return kept.some((p) => reachable(p)) ? kept : options
}

export function jobTarget(action) {
  if (action === 'dig') return { ...pad }
  if (action === 'tip') return { ...tipSpot }
  if (action === 'grade') return { ...pushSpot }
}

function localPoint(v, x, z) {
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw)
  return { x: v.x + c * x + s * z, z: v.z - s * x + c * z }
}

// Each job's offset from its target, as `workOptions` builds poses.
const offsets = {
  dig: { type: 'excavator', target: pad, ox: 0, oz: 4.6 },
  tip: { type: 'truck', target: tipSpot, ox: 0, oz: -3.1 },
  grade: { type: 'dozer', target: pushSpot, ox: 0, oz: 3.75 },
  pickup: { type: 'forklift', target: brickStock, ox: 0, oz: 2.1 },
  place: { type: 'forklift', target: brickBay, ox: 0, oz: 2.1, loaded: true },
  hoist: { type: 'crane', target: roofStock, ox: -craneReachOffset, oz: craneReachOffset },
  install: { type: 'crane', target: pad, ox: craneReachOffset, oz: craneReachOffset, loaded: true },
}

// The level's offered poses for a job, as pure geometry: never filtered by
// where machines stand, so a parked machine cannot hide the room it blocks.
export function candidatePoses(action) {
  const o = offsets[action]
  if (!o) return []
  return headings[action].map((h) => {
    const yaw = h * D
    const off = localPoint({ x: 0, z: 0, yaw }, o.ox, o.oz)
    const pose = { type: o.type, x: o.target.x - off.x, z: o.target.z - off.z, yaw, loaded: Boolean(o.loaded) }
    if (o.loaded) pose.cargoKind = action === 'place' ? 'bricks' : 'roof'
    return pose
  })
}

export const jobs = ['dig', 'load', 'tip', 'grade', 'pickup', 'place', 'hoist', 'install']

// Ground the next jobs need kept clear, from `stage` on.
export function zoneRects(stage, margin = 0.25) {
  const grow = (r) => ({ minX: r.minX - margin, maxX: r.maxX + margin, minZ: r.minZ - margin, maxZ: r.maxZ + margin })
  const rects = []
  if (stage <= 3) rects.push(grow(footprint), grow(apron))
  if (stage >= 4 && stage <= 5) {
    rects.push(grow(footprint))
    rects.push(grow({ minX: brickBay.x - 1.4, maxX: brickBay.x + 1.4, minZ: brickBay.z - 1.3, maxZ: brickBay.z + 1.3 }))
  }
  if (stage >= 6 && stage <= 7) rects.push(grow(footprint))
  return rects
}

export function rectBody(r, top = 10) {
  const w = (r.maxX - r.minX) / 2, l = (r.maxZ - r.minZ) / 2
  return { x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2, c: 1, s: 0, w, l, bound: Math.hypot(w, l), bottom: -10, top, owner: null, part: 'zone' }
}

// The poses of this and every later job, for keeping make-way berths out of them.
export function laterPoses(stage) {
  return jobs.slice(stage).flatMap((action) => candidatePoses(action))
}
