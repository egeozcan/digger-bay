import { contact, vehicleBodies } from './collisions.js'
import { inDistrict } from './outings.js'

export const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const clamp = (x, limit) => Math.max(-limit, Math.min(limit, x))

export function alignedWithDeck(pose, center) {
  return Math.abs(pose.z - center.z) <= 0.16 && Math.abs(Math.cos(pose.yaw)) <= 0.045
}

function sweepSteps(distance, turn) {
  return Math.max(1, Math.ceil((Math.abs(distance) + Math.abs(turn) * 3.2) / 0.12))
}

function entersSlots(tine, stock, docking) {
  if (tine.part !== 'tine' || stock.part !== 'stock' || stock.owner.kind === 'span') return false
  if (stock.owner === docking) return true
  const v = tine.owner
  const offset = (v.x - stock.x) * stock.c - (v.z - stock.z) * stock.s
  return Math.abs(offset) < 0.38 && Math.abs(tine.s * stock.c - tine.c * stock.s) < 0.2
}

// An existing overlap (e.g. after changing tools) must never lock a cab in
// place. Compare each pair separately so escaping one can't bury another.
export function obstruction(site, pose, from, docking) {
  if (!inDistrict(site.id, pose.x, pose.z)) {
    const offX = from && !inDistrict(site.id, pose.x, from.z)
    return { x: offX ? Math.sign(from.x - pose.x) : 0, z: from && !offX ? Math.sign(from.z - pose.z) : 0, edge: true }
  }
  const moving = vehicleBodies(pose, site.heightAt)
  let previous
  for (const obstacle of site.bodies) {
    for (let i = 0; i < moving.length; i++) {
      const part = moving[i]
      if (obstacle.part === 'pit') {
        if (part.part !== 'body') continue
        if (site.bridge && alignedWithDeck(pose, site.bridge)) continue
      }
      const hit = contact(part, obstacle)
      if (!hit || hit.depth < 1e-7 || entersSlots(part, obstacle, docking)) continue
      if (from) {
        previous ??= vehicleBodies(from, site.heightAt)
        const old = contact(previous[i], obstacle)
        if (old && old.depth + 1e-7 >= hit.depth && !entersSlots(previous[i], obstacle, docking)) continue
      }
      return hit
    }
  }
}

export function travelRadius(v) {
  let radius = 0
  for (const part of vehicleBodies(v)) {
    const dx = part.x - v.x, dz = part.z - v.z
    const width = Math.abs(dx * part.c - dz * part.s) + part.w
    const length = Math.abs(dx * part.s + dz * part.c) + part.l
    radius = Math.max(radius, Math.hypot(width, length))
  }
  return radius
}

// Limit the arc of the outermost blade corner as well as center motion.
// Used for tight assisted maneuvers and for guarding the next automatic step.
export function clearSweep(site, from, to, docking) {
  const turn = angleTo(from.yaw, to.yaw ?? from.yaw)
  const dx = to.x - from.x, dz = to.z - from.z
  const steps = sweepSteps(Math.hypot(dx, dz), turn)
  let previous = from
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const pose = { ...from, x: from.x + dx * t, z: from.z + dz * t, yaw: from.yaw + turn * t }
    if (obstruction(site, pose, previous, docking)) return false
    previous = pose
  }
  return true
}

export function turnInPlace(site, v, turn) {
  if (!turn) return
  const next = { ...v, yaw: v.yaw + turn }
  const hit = obstruction(site, next, v)
  if (hit) {
    // Let a held turn gently pivot off a wall. Never push through a neighbor.
    if (hit.edge || hit.depth > 0.12) return
    next.x += (hit.depth + 0.0001) * hit.x
    next.z += (hit.depth + 0.0001) * hit.z
    if (obstruction(site, next, v)) return
  }
  Object.assign(v, next)
}

function move(site, v, dx, dz) {
  const next = { ...v, x: v.x + dx, z: v.z + dz }
  const hit = obstruction(site, next, v)
  if (hit) {
    const inward = -(dx * hit.x + dz * hit.z)
    if (inward <= 0) return 0
    // Keep tangential motion. Stop just short of the contact plane, then
    // recheck the corrected pose for a second face at corners.
    const correction = hit.edge ? inward : Math.min(inward, hit.depth + 0.00001)
    next.x += correction * hit.x
    next.z += correction * hit.z
    if (obstruction(site, next, v)) return 0
  }
  const fraction = Math.hypot(next.x - v.x, next.z - v.z) / Math.hypot(dx, dz)
  v.x = next.x
  v.z = next.z
  return fraction
}

export function drive(site, v, turn, dt) {
  const steps = sweepSteps(v.speed * dt, turn)
  for (let i = 0; i < steps; i++) {
    const time = dt / steps
    const bridge = site.bridge
    const onApproach = bridge && Math.abs(v.x - bridge.x) < 5.35 && Math.abs(v.z - bridge.z) < 1.12 &&
      Math.abs(Math.sin(v.yaw)) > 0.72
    if (onApproach && (Math.abs(v.x - bridge.x) < 4.7 || (bridge.x - v.x) * Math.sin(v.yaw) * v.speed > 0)) {
      // Catch either ramp from the bank, including when backing up. Steer
      // along the deck until all wheels are safe on the other side.
      const along = Math.sign(Math.sin(v.yaw))
      turnInPlace(site, v, clamp(angleTo(v.yaw, along * Math.PI / 2), 3.8 * time))
      if (v.speed) {
        const correction = clamp(bridge.z - v.z, 3 * time)
        if (correction) move(site, v, 0, correction)
        if (!alignedWithDeck(v, bridge)) continue
      }
    } else turnInPlace(site, v, turn / steps)
    if (!v.speed) continue
    const distance = v.speed * time
    const fraction = move(site, v, distance * Math.sin(v.yaw), distance * Math.cos(v.yaw))
    if (fraction < 0.1) v.speed = 0
  }
}
