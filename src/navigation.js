import { circleContact } from './collisions.js'
import { clearSweep, obstruction, travelRadius, turnInPlace } from './driving.js'
import { inDistrict, outings } from './outings.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// Does the whole line stay on the roads? Samples could step over a corner of
// the water, where the driver then stops for good.
function onRoads(roads, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z
  let t = 0
  for (let i = 0; i <= roads.length; i++) {
    let reached = t
    for (const [left, right, near, far] of roads) {
      const x = a.x + dx * t, z = a.z + dz * t
      if (x < left - 1e-9 || x > right + 1e-9 || z < near - 1e-9 || z > far + 1e-9) continue
      const endX = dx > 0 ? (right - a.x) / dx : dx < 0 ? (left - a.x) / dx : 1
      const endZ = dz > 0 ? (far - a.z) / dz : dz < 0 ? (near - a.z) / dz : 1
      reached = Math.max(reached, Math.min(endX, endZ))
    }
    if (reached >= 1) return true
    if (reached <= t) return false
    t = reached
  }
  return false
}

// A turning disk covers every heading at a waypoint. A 40 cm sample interval
// leaves < 1.1 cm between the chords and the smallest disk, covered by padding.
export function createRoutePlanner(site, vehicle) {
  const radius = travelRadius(vehicle) + 0.015
  const roads = outings[site.id].roads
  function canTurn(x, z) {
    for (const body of site.bodies) if (circleContact(x, z, radius, body)) return false
    return true
  }
  function clearLine(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.4))
    if (!onRoads(roads, a, b)) return false
    for (let i = 1; i <= n; i++) {
      const x = a.x + dx * i / n, z = a.z + dz * i / n
      if (!canTurn(x, z)) return false
    }
    return true
  }

  // Pull straight out before turning at stock, beside another machine, or
  // under an arch. Use the same check in reverse to enter a tight destination.
  function apron(pose, toward) {
    if (canTurn(pose.x, pose.z)) return pose
    const forward = (toward.x - pose.x) * Math.sin(pose.yaw) + (toward.z - pose.z) * Math.cos(pose.yaw)
    for (const sign of forward > 0 ? [1, -1] : [-1, 1]) {
      for (let step = 1; step <= 20; step++) {
        const d = step * 0.5 * sign
        const point = { x: pose.x + Math.sin(pose.yaw) * d, z: pose.z + Math.cos(pose.yaw) * d }
        // Avoid choosing the isolated turning pocket between two nearby gates.
        if (!canTurn(point.x, point.z) ||
            !canTurn(point.x + Math.cos(pose.yaw) * 1.15, point.z - Math.sin(pose.yaw) * 1.15) &&
            !canTurn(point.x - Math.cos(pose.yaw) * 1.15, point.z + Math.sin(pose.yaw) * 1.15)) continue
        if (clearSweep(site, pose, point)) return point
        break
      }
    }
  }

  // Check a short maneuver in the same order in which the driver executes it.
  function approach(to, docking) {
    const v = vehicle
    const bearing = distance(v, to) < 1e-6 ? v.yaw : Math.atan2(to.x - v.x, to.z - v.z)
    for (const heading of [bearing, bearing + Math.PI]) {
      const start = { ...v, yaw: heading }
      const end = { ...start, x: to.x, z: to.z }
      if (clearSweep(site, v, start, docking) && clearSweep(site, start, end, docking) &&
        clearSweep(site, end, { ...end, yaw: to.yaw ?? heading }, docking)) return { ...to, heading }
    }
  }

  function route(target) {
    if (!inDistrict(site.id, target.x, target.z)) return []
    // A straight pass can fit between the truck and the excavation even
    // when there's no space to pivot in the middle of the pass.
    if (distance(vehicle, target) < 10) {
      const direct = approach(target)
      if (direct) return [direct]
    }
    let from = apron(vehicle, target)
    let departure = vehicle.yaw
    const pivots = []
    if (!from) {
      // Use the driver's gentle pivot assist when wedged between two parked
      // machines. Replay the checked steps before backing out diagonally.
      for (const sign of [-1, 1]) {
        const pose = { ...vehicle }
        pivots.length = 0
        for (let i = 1; i <= 90; i++) {
          const yaw = pose.yaw
          turnInPlace(site, pose, sign * 0.018)
          if (pose.yaw === yaw) break
          pivots.push({ x: pose.x, z: pose.z, yaw: pose.yaw, pivot: true })
          if (i % 15 !== 0) continue
          from = apron(pose, target)
          if (from) break
        }
        if (from) {
          departure = pose.yaw
          break
        }
      }
      if (!from) return []
    }
    let to = target
    if (!canTurn(to.x, to.z)) {
      const bearing = Math.atan2(target.x - vehicle.x, target.z - vehicle.z)
      const headings = target.yaw === undefined ? [bearing, bearing + Math.PI, 0, Math.PI / 2, Math.PI, -Math.PI / 2] : [target.yaw]
      for (const yaw of headings) {
        const pose = { ...vehicle, ...target, yaw }
        if (obstruction(site, pose)) continue
        to = apron(pose, from)
        if (!to) continue
        target = { ...target, yaw }
        break
      }
      if (!to || to === target) return []
    }
    const path = search(from, to, clearLine)
    if (!path.length) return []
    if (from !== vehicle) path.unshift(...pivots, { ...from, heading: departure })
    if (to !== target) path.push({ ...target, heading: target.yaw })
    return path
  }

  return { route, approach }
}

const directions = Array.from({ length: 8 }, (_, i) => [
  Math.round(Math.sin(i * Math.PI / 4)), Math.round(Math.cos(i * Math.PI / 4)),
])

function search(from, to, clearLine) {
  if (clearLine(from, to)) return [to]
  const step = 0.85
  const open = [{ x: from.x, z: from.z, col: 0, row: 0, cost: 0 }]
  const visited = new Map()
  // Keep the cheapest candidate at the end without re-sorting the frontier.
  for (let expanded = 0; open.length && expanded < 3000; expanded++) {
    const point = open.pop()
    if (point.cost > visited.get(point.key)) continue
    if (clearLine(point, to)) {
      const path = [to]
      for (let p = point; p.parent; p = p.parent) path.unshift({ x: p.x, z: p.z })
      // Remove grid zigzags so a child sees one smooth run per clear stretch.
      const turns = []
      let anchor = from
      for (let i = 1; i < path.length; i++) {
        if (clearLine(anchor, path[i])) continue
        anchor = path[i - 1]
        turns.push(anchor)
      }
      return [...turns, to]
    }
    for (const [dx, dz] of directions) {
      const col = point.col + dx, row = point.row + dz
      const key = col * 1024 + row
      const cost = point.cost + (dx && dz ? Math.SQRT2 : 1) * step
      if (cost >= (visited.get(key) ?? Infinity)) continue
      const next = { x: from.x + col * step, z: from.z + row * step }
      if (!clearLine(point, next)) continue
      visited.set(key, cost)
      const score = cost + distance(next, to)
      let lo = 0, hi = open.length
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (open[mid].score > score) lo = mid + 1
        else hi = mid
      }
      open.splice(lo, 0, { ...next, col, row, key, cost, score, parent: point })
    }
  }
  return []
}
