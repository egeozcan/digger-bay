import { circleContact, vehicleBodies } from './collisions.js'
import { inDistrict } from './outings.js'
import { deckHalfWidth, halfFootprint } from './worksite-geometry.js'

export const walkerRadius = 0.32
export const walkSpeed = 2.7
export const boardReach = 1.15
const turnRate = 11
const stepUp = 0.42
const headroom = 1.85

const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const clamp = (x, limit) => Math.max(-limit, Math.min(limit, x))

// A person collides with what stands in the way at body height. Low kerbs
// and raised loads above the hard hat are ignored.
export function walkerHit(site, x, z) {
  if (!inDistrict(site.id, x, z)) return { edge: true }
  const ground = site.heightAt ? site.heightAt(x, z) : 0
  for (const body of site.bodies) {
    if (body.part === 'pit') {
      if (site.bridge && Math.abs(z - site.bridge.z) < deckHalfWidth - walkerRadius) continue
    } else if (body.top <= ground + stepUp || body.bottom >= ground + headroom) continue
    const hit = circleContact(x, z, walkerRadius, body)
    if (hit && hit.depth > 1e-6) return hit
  }
}

function slide(site, w, dx, dz) {
  const stuck = walkerHit(site, w.x, w.z)
  let x = w.x + dx, z = w.z + dz
  // Starting inside something (a load set down on top) must never trap the walker.
  if (stuck && !stuck.edge) {
    w.x = x
    w.z = z
    return 1
  }
  for (let i = 0; i < 3; i++) {
    const hit = walkerHit(site, x, z)
    if (!hit) {
      const moved = Math.hypot(x - w.x, z - w.z) / (Math.hypot(dx, dz) || 1)
      w.x = x
      w.z = z
      return moved
    }
    if (hit.edge) {
      if (!walkerHit(site, w.x + dx, w.z)) { x = w.x + dx; z = w.z }
      else if (!walkerHit(site, w.x, w.z + dz)) { x = w.x; z = w.z + dz }
      else return 0
      continue
    }
    // Keep the motion along the face, like brushing past a wheel.
    x += hit.x * (hit.depth + 1e-4)
    z += hit.z * (hit.depth + 1e-4)
  }
  return 0
}

// Distance from the walker's shoulder to the nearest panel of a machine.
export function reachOf(w, v) {
  let best = Infinity
  for (const body of vehicleBodies(v)) {
    if (body.part !== 'body') continue
    const hit = circleContact(w.x, w.z, walkerRadius + 8, body)
    if (hit) best = Math.min(best, walkerRadius + 8 - hit.depth)
  }
  return Math.max(0, best - walkerRadius)
}

export function nearestMachine(w, machines, reach = boardReach) {
  let found, best = reach
  for (const v of machines) {
    const gap = reachOf(w, v)
    if (gap <= best) {
      best = gap
      found = v
    }
  }
  return found
}

// Climb down beside the cab door (the left side) or the next free side.
export function dismountSpot(site, v) {
  const [w, l] = halfFootprint[v.type]
  const side = w + walkerRadius + 0.35
  const end = l + walkerRadius + 0.35
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw)
  for (const [x, z] of [[side, 0.3], [-side, 0.3], [side, -l * 0.6], [-side, -l * 0.6],
    [0, -end], [side, l * 0.7], [-side, l * 0.7], [0, end + 0.6]]) {
    const spot = { x: v.x + c * x + s * z, z: v.z - s * x + c * z }
    if (!walkerHit(site, spot.x, spot.z)) return { ...spot, yaw: Math.atan2(spot.x - v.x, spot.z - v.z) }
  }
}

export function createWalker(spot, from) {
  return { type: 'walker', x: spot.x, z: spot.z, yaw: spot.yaw, speed: 0, hop: 0.38, from, target: null, stall: 0 }
}

const walkDirs = Array.from({ length: 8 }, (_, i) => [
  Math.round(Math.sin(i * Math.PI / 4)), Math.round(Math.cos(i * Math.PI / 4)),
])

function clearWalkLine(site, a, b, stopMachine) {
  const dx = b.x - a.x, dz = b.z - a.z
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25))
  for (let i = 1; i <= n; i++) {
    const x = a.x + dx * i / n, z = a.z + dz * i / n
    if (stopMachine && reachOf({ x, z }, stopMachine) <= boardReach - 0.15) return { x, z }
    if (walkerHit(site, x, z)) return null
  }
  return b
}

// Plan a short path around parked machines and fixtures for tap-to-walk.
export function planWalkPath(site, from, goal, boardMachine = null) {
  const direct = clearWalkLine(site, from, goal, boardMachine)
  if (direct) return [direct]
  const step = 0.65
  const start = { x: from.x, z: from.z, col: 0, row: 0, key: 0, cost: 0, score: Math.hypot(goal.x - from.x, goal.z - from.z) }
  const open = [start]
  const visited = new Map([[0, 0]])
  const reached = p => boardMachine
    ? reachOf(p, boardMachine) <= boardReach - 0.15
    : Math.hypot(p.x - goal.x, p.z - goal.z) <= step * 1.1 && !walkerHit(site, goal.x, goal.z)
  for (let expanded = 0; open.length && expanded < 1600; expanded++) {
    const point = open.pop()
    if (point.cost > visited.get(point.key)) continue
    const finish = reached(point) ? (boardMachine ? point : goal) : clearWalkLine(site, point, goal, boardMachine)
    if (finish) {
      const raw = []
      for (let p = point; p.parent; p = p.parent) raw.unshift({ x: p.x, z: p.z })
      raw.push({ x: finish.x, z: finish.z })
      const smooth = []
      let anchor = from
      for (let i = 1; i < raw.length; i++) {
        if (clearWalkLine(site, anchor, raw[i])) continue
        anchor = raw[i - 1]
        smooth.push(anchor)
      }
      smooth.push(raw.at(-1))
      return smooth
    }
    for (const [dx, dz] of walkDirs) {
      const col = point.col + dx, row = point.row + dz
      const key = col * 2048 + row
      const cost = point.cost + (dx && dz ? Math.SQRT2 : 1) * step
      if (cost >= (visited.get(key) ?? Infinity)) continue
      const next = { x: from.x + col * step, z: from.z + row * step }
      if (!clearWalkLine(site, point, next)) continue
      visited.set(key, cost)
      const score = cost + Math.hypot(goal.x - next.x, goal.z - next.z)
      let lo = 0, hi = open.length
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (open[mid].score > score) lo = mid + 1
        else hi = mid
      }
      open.splice(lo, 0, { ...next, col, row, key, cost, score, parent: point })
    }
  }
  return [goal]
}

// The stick points where to walk, seen from the camera: up walks away from
// the view, left walks left. `stick.view` is the camera's bearing; without it
// the walker's own heading stands in. A tapped target leads the walker there.
export function stepWalker(site, w, stick, dt) {
  w.hop = Math.max(0, w.hop - dt)
  const push = Math.min(1, Math.hypot(stick.x, stick.z))
  let desired = 0
  if (push > 0.09) {
    w.target = null
    const view = stick.view ?? w.yaw
    const dx = stick.z * Math.sin(view) - stick.x * Math.cos(view)
    const dz = stick.z * Math.cos(view) + stick.x * Math.sin(view)
    const gap = angleTo(w.yaw, Math.atan2(dx, dz))
    w.yaw += clamp(gap, turnRate * dt)
    // Turn on the spot first, then stride off.
    desired = walkSpeed * push * Math.max(0, Math.cos(gap)) ** 2
  }
  const target = w.target
  if (target) {
    let wp = target.path ? target.path[0] : target
    while (target.path?.length > 1 && Math.hypot(wp.x - w.x, wp.z - w.z) <= 0.22) {
      target.path.shift()
      wp = target.path[0]
    }
    const dx = wp.x - w.x, dz = wp.z - w.z
    const gap = angleTo(w.yaw, Math.atan2(dx, dz))
    w.yaw += clamp(gap, 8 * dt)
    const final = !target.path || target.path.length === 1
    const left = Math.hypot(dx, dz) - (final ? (target.stop ?? 0) : 0)
    if (final && left <= 0.08) {
      desired = 0
      if (!target.board) w.target = null
    } else {
      desired = (final ? Math.min(walkSpeed, 0.6 + left * 2.5) : walkSpeed) * Math.max(0, Math.cos(gap))
    }
  }
  w.speed += (desired - w.speed) * (1 - Math.exp(-11 * dt))
  if (Math.abs(w.speed) < 0.02) w.speed = desired ? w.speed : 0
  if (!w.speed) return
  const distance = w.speed * dt
  const steps = Math.max(1, Math.ceil(Math.abs(distance) / 0.12))
  let moved = 0
  for (let i = 0; i < steps; i++) {
    moved += slide(site, w, distance / steps * Math.sin(w.yaw), distance / steps * Math.cos(w.yaw)) / steps
  }
  if (target && moved < 0.2) {
    w.stall += dt
    if (w.stall > 0.6) {
      w.target = null
      w.speed = 0
    }
  } else w.stall = 0
  if (moved < 0.05) w.speed *= 0.5
}
