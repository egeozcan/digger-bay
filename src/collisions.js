import {
  barriers, cargoFootprints, cones, depotShelter, halfFootprint, rockGardens, vehicleGroundPose,
} from './worksite-geometry.js'
import { destinations } from './destinations.js'
import { outings } from './outings.js'
import { mixer } from './crew-site.js'

// Upright prisms. The horizontal bound cheaply rejects most pairs before SAT.
// Heights are in world coordinates, including the slope at each tool mount.
export function box(x, z, c, s, w, l, bottom, top, owner, part) {
  return { x, z, c, s, w, l, bound: Math.hypot(w, l), bottom, top, owner, part }
}

function post(x, z, radius, top) {
  return { x, z, radius, bound: radius, bottom: 0, top }
}

export function siteBodies(id, props, sites) {
  const bodies = outings[id].fixtures.map(([x, z, r]) => post(x, z, r, 4))
  for (const [x, z] of destinations[id]?.edges ?? rockGardens) bodies.push(post(x, z, 1.5, 1.5))
  if (id === 'free') {
    for (const b of barriers) bodies.push(box(b.x, b.z, Math.cos(b.yaw), Math.sin(b.yaw), 1.3, 0.33, 0, 1.1))
    for (const [x, z, scale] of cones) bodies.push(post(x, z, 0.36 * scale, 0.9 * scale))
  }
  if (id === 'depot') {
    const shelter = depotShelter(sites.depot.destinations)
    bodies.push(box(shelter.x, shelter.z, 1, 0, 2.5, 0.95, 0, 2.8))
  }
  if (id === 'road') {
    for (const [x, z, yaw] of destinations.road.benches)
      bodies.push(box(x, z, Math.cos(yaw), Math.sin(yaw), 0.95, 0.32, 0, 1.08))
    const end = sites.road.at(-1)
    bodies.push(post(end.x + 1.99, end.z + 0.76, 0.13, 1.8))
  }
  if (id === 'firehouse') {
    // The concrete mixer is scenery: a fixed body beside the pad.
    bodies.push(box(mixer.x, mixer.z, Math.cos(mixer.yaw), Math.sin(mixer.yaw), mixer.halfWidth, mixer.halfLength, 0, mixer.height))
  }
  if (id === 'bridge') {
    for (const [x, z, yaw] of destinations.bridge.chalets)
      bodies.push(box(x, z, Math.cos(yaw), Math.sin(yaw), 2.95, 1.88, 0, 4.5))
  }
  // The posts are hard. The brushes, swinging arm and bells give way.
  for (const p of [...props.gates, ...props.washes, ...props.arches]) {
    const gate = props.gates.includes(p)
    const offset = gate ? 2.55 : props.washes.includes(p) ? 2.95 : p.kind === 'cowbell' ? 2.65 : 2.48
    for (const side of [-1, 1]) {
      const x = p.x + side * offset * Math.cos(p.yaw)
      const z = p.z - side * offset * Math.sin(p.yaw)
      bodies.push(post(x, z, gate && side === 1 ? 0.14 : 0.3, gate ? 1.5 : 4.7))
    }
  }
  return bodies
}

export function pitBody(hole) {
  return { ...post(hole.x, hole.z, 2.22, Infinity), bottom: -Infinity, part: 'pit' }
}

export const loadHeights = { pallet: 1.35, pipes: 1.05, timber: 1.02, span: 0.65, bricks: 1.35, roof: 1.45 }
const roofHeights = { truck: 3, forklift: 3.15, excavator: 3.2, crane: 3.15, dozer: 3.2 }
export function cargoBody(item) {
  const y = item.y ?? 0
  const [w, l] = cargoFootprints[item.kind]
  return box(item.x, item.z, Math.cos(item.yaw), Math.sin(item.yaw),
    w, item.halfWidth ?? l, y, y + loadHeights[item.kind], item, 'stock')
}

export function vehicleBodies(v, heightAt, includeBucket = false) {
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw)
  const ground = heightAt && vehicleGroundPose(v, heightAt)
  const bodies = []
  function add(part, x, z, w, l, y, height) {
    const base = ground ? ground.height + x * Math.sin(ground.roll) - z * Math.sin(ground.pitch) : 0
    bodies.push(box(v.x + c * x + s * z, v.z - s * x + c * z, c, s, w, l,
      base + y, base + y + height, v, part))
  }
  // The mast sits behind the stock. Only the tines enter pallet slots.
  if (v.type === 'forklift') {
    add('body', 0, -0.35, 1.03, 1.45, 0, roofHeights.forklift)
    for (const side of [-1, 1]) add('tine', side * 0.44, 1.97, 0.1, 0.87, v.loaded ? 0.78 : 0.08, 0.08)
    if (v.loaded) {
      const kind = v.cargoKind ?? 'pallet'
      add('load', 0, 2.1, ...cargoFootprints[kind], 0.7, loadHeights[kind] + 0.1)
    }
  } else {
    add('body', 0, 0, ...halfFootprint[v.type], 0, roofHeights[v.type])
    // Use the cutting edge, leaving the rounded end caps free to brush
    // past the crane parked beside the bridge ramp.
    if (v.type === 'dozer') add('blade', 0, 2.13, 1.58, 0.55, 0.31, 1.62)
    if (v.type === 'excavator' && includeBucket) {
      add('bucket', 0.38, v.loaded ? 4.06 : 4.23, 0.62, 0.8, (v.loaded ? 0.27 : 0.51) + (v.bucketLift ?? 0), 1.1)
    }
  }
  return bodies
}

// Normal points out of the solid towards the circle, even if a load has
// just been put down around its center. Use the nearest face in that case.
export function circleContact(x, z, radius, b) {
  const dx = x - b.x, dz = z - b.z
  const reach = radius + b.bound
  if (dx * dx + dz * dz >= reach * reach) return
  if (b.radius) {
    const d = Math.hypot(dx, dz)
    return { x: d ? dx / d : 1, z: d ? dz / d : 0, depth: reach - d }
  }
  const u = dx * b.c - dz * b.s, v = dx * b.s + dz * b.c
  let nx = u - Math.max(-b.w, Math.min(b.w, u))
  let nz = v - Math.max(-b.l, Math.min(b.l, v))
  const gap = Math.hypot(nx, nz)
  if (gap >= radius) return
  let depth = radius - gap
  if (gap) {
    nx /= gap
    nz /= gap
  } else if (b.w - Math.abs(u) < b.l - Math.abs(v)) {
    nx = Math.sign(u) || 1
    depth += b.w - Math.abs(u)
  } else {
    nz = Math.sign(v) || 1
    depth += b.l - Math.abs(v)
  }
  return { x: nx * b.c + nz * b.s, z: nz * b.c - nx * b.s, depth }
}

export function sphereContact(x, y, z, radius, b) {
  const gap = Math.max(0, b.bottom - y, y - b.top)
  if (gap >= radius) return
  return circleContact(x, z, Math.sqrt(radius * radius - gap * gap), b)
}

// Separating axes of two yawed boxes. Keep the shallowest penetration
// to let the driver slide along the actual face instead of a world axis.
export function contact(a, b) {
  const dx = a.x - b.x, dz = a.z - b.z
  if (dx * dx + dz * dz >= (a.bound + b.bound) ** 2 || a.top <= b.bottom || a.bottom >= b.top) return
  if (b.radius) {
    const hit = circleContact(b.x, b.z, b.radius, a)
    if (hit) return { x: -hit.x, z: -hit.z, depth: hit.depth }
    return
  }
  const c = Math.abs(a.c * b.c + a.s * b.s), s = Math.abs(a.c * b.s - a.s * b.c)
  let depth = Infinity, nx, nz
  function axis(x, z, span) {
    const distance = dx * x + dz * z
    const overlap = span - Math.abs(distance)
    if (overlap <= 0) return false
    if (overlap < depth) {
      depth = overlap
      nx = distance < 0 ? -x : x
      nz = distance < 0 ? -z : z
    }
    return true
  }
  if (axis(a.c, -a.s, a.w + c * b.w + s * b.l) && axis(a.s, a.c, a.l + s * b.w + c * b.l) &&
      axis(b.c, -b.s, b.w + c * a.w + s * a.l) && axis(b.s, b.c, b.l + s * a.w + c * a.l))
    return { x: nx, z: nz, depth }
}

export function pushToy(toy, hit, body) {
  const speed = body.owner?.speed ?? 0
  const toward = speed ? speed * (body.s * hit.x + body.c * hit.z) : 0
  const approach = toward - toy.vx * hit.x - toy.vz * hit.z
  if (approach > 0) {
    toy.vx += 1.45 * approach * hit.x
    toy.vz += 1.45 * approach * hit.z
  }
  return approach
}

// Raise the bucket before the shell reaches a hard obstacle. Use distance
// rather than a timer so that fast turns and reversing lift it in time too.
export function clearBucket(bucket, solids) {
  const v = bucket.owner
  const rest = bucket.bottom - v.bucketLift
  let lift = 0
  for (const body of solids) {
    if (body.owner === v || body.part === 'pit') continue
    const hit = circleContact(bucket.x, bucket.z, 3.2, body)
    if (!hit) continue
    const t = Math.min(1, hit.depth / 2.1)
    lift = Math.max(lift, (body.top + 0.12 - rest) * t * t * (3 - 2 * t))
  }
  v.bucketLift = Math.min(4.5, lift)
  bucket.bottom = rest + v.bucketLift
  bucket.top = bucket.bottom + 1.1
}
