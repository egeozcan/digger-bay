import { sampleTracks } from './track-path.js'

export const printLimit = 400
const stride = 1.02
const key = (x, z) => 1024 * Math.floor(x) + Math.floor(z)

export function createRollerPrints(drawable, firstCrossing) {
  const marks = [], fountains = [], contacts = []
  const grid = new Map(), pairs = new Set(), enabled = new Set()
  let clock = 0, lastType, lastBurst = -1

  function remove(i) {
    const [mark] = marks.splice(i, 1)
    const cell = grid.get(mark.key)
    cell.delete(mark)
    if (!cell.size) grid.delete(mark.key)
  }

  function crossing(x, z, type) {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const cell = grid.get(key(x + dx, z + dz))
      if (!cell) continue
      for (const mark of cell) {
        if (mark.type !== type && (mark.x - x) ** 2 + (mark.z - z) ** 2 < 0.83 ** 2) return mark
      }
    }
  }

  function stamp(x, z, yaw) {
    if (!drawable(x, z)) return
    const type = lastType
    const mark = { x, z, yaw, type, key: key(x, z), bounce: clock }
    const other = crossing(x, z, type)
    if (other) {
      const pair = [type, other.type].sort().join('/')
      // Both wheels may cross a trail together. Give them one shared splash.
      if (!pairs.has(pair) || clock - lastBurst > 0.85) {
        lastBurst = clock
        fountains.push({ x, z, type, other: other.type, start: clock })
        if (!pairs.has(pair)) {
          mark.rosette = other.type
          pairs.add(pair)
          if (pairs.size === 1) {
            mark.hint = clock
            firstCrossing?.()
          }
        }
      }
    }
    if (marks.length === printLimit) remove(0)
    marks.push(mark)
    if (!grid.has(mark.key)) grid.set(mark.key, new Set())
    grid.get(mark.key).add(mark)
  }

  function lift() {
    contacts.length = 0
    lastType = null
  }

  function tick(dt, vehicle) {
    clock += dt
    while (fountains.length && clock - fountains[0].start >= 1) fountains.shift()
    if (!vehicle || !enabled.has(vehicle.type)) return lift()
    if (lastType !== vehicle.type) lift()
    lastType = vehicle.type
    sampleTracks(vehicle, contacts, stride, stamp)
  }

  return {
    marks, fountains, tick, lift,
    get clock() { return clock },
    enabled: type => enabled.has(type),
    toggle(vehicle) {
      lift()
      if (enabled.delete(vehicle.type)) return
      enabled.add(vehicle.type)
      tick(0, vehicle)
      // Two welcome prints peek out beyond the back of a parked machine.
      const behind = []
      sampleTracks(vehicle, behind, stride, stamp, 1.65)
      for (const point of behind) stamp(point.x, point.z, point.yaw)
    },
    honk() {
      const recent = marks.slice(-48)
      recent.forEach((mark, i) => { mark.bounce = clock + i * 0.025 })
    },
    clearHole({ x, z }) {
      for (let i = marks.length - 1; i >= 0; i--) {
        if (Math.hypot(marks[i].x - x, marks[i].z - z) < 2.3) remove(i)
      }
    },
  }
}
