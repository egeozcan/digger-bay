// Finds open ground for bones, lanterns, footprints and Digby's hills. Every
// feature asks here, so nothing appears inside a machine, a pile or a wall.
const TAU = Math.PI * 2
const apart = (p, q, gap) => Math.hypot(p.x - q.x, p.z - q.z) >= gap

// A clear spot `min` to `max` metres from `from`. `heading` and `spread`
// (radians to either side) limit the direction. `avoid` holds {x, z, radius}.
// `reach` asks for a real route from the active machine. Returns null if full.
export function findPlace(yard, {
  from = yard.body, min = 6, max = 12, heading, spread = Math.PI, room = 1.2, avoid = [], reach = true,
} = {}) {
  const base = heading ?? yard.random() * TAU
  const limit = heading === undefined ? Math.PI : spread
  const start = yard.random()
  let routes = 0
  // A low-discrepancy sweep covers the whole ring, however unlucky the start.
  for (let i = 0; i < 120; i++) {
    const turn = ((start + i * 0.618034) % 1) * 2 - 1
    const range = min + (max - min) * ((start * 7 + i * 0.754878) % 1)
    const angle = base + turn * limit
    const x = from.x + range * Math.sin(angle), z = from.z + range * Math.cos(angle)
    if (!yard.open(x, z, room) || !avoid.every((p) => apart(p, { x, z }, p.radius ?? 3))) continue
    if (reach) {
      if (++routes > 12) return null
      if (!yard.reaches(x, z)) continue
    }
    return { x, z }
  }
  return null
}

// A row of `count` clear spots across the line of sight, ahead of `from` or to
// its side, never behind it. Falls back to a shorter row, then to null.
// `fits(row)` may turn a row down, for one the camera could not see.
export function findRow(yard, { from = yard.body, count = 3, gap = 5.5, min = 10, max = 14, room = 1.5, avoid = [], fits = () => true } = {}) {
  const side = yard.random() < 0.5 ? -1 : 1
  // Nothing in the way of a child who simply steers at a hill.
  const straight = (p) => {
    const length = Math.hypot(p.x - from.x, p.z - from.z)
    for (let on = 5; on < length; on += 1.5) {
      if (!yard.open(from.x + (p.x - from.x) * on / length, from.z + (p.z - from.z) * on / length, 1.6)) return false
    }
    return true
  }
  for (let n = count; n >= 2; n--) {
    let spare = null
    for (const turn of [0.9, 0.6, 1.2, 0.3, 1.5, 0]) {
      for (const sign of [side, -side]) {
        for (let range = min; range <= max; range++) {
          const heading = from.yaw + sign * turn
          const x = from.x + range * Math.sin(heading), z = from.z + range * Math.cos(heading)
          const spots = Array.from({ length: n }, (_, i) => {
            const across = (i - (n - 1) / 2) * gap
            return { x: x + across * Math.cos(heading), z: z - across * Math.sin(heading) }
          })
          const between = spots.slice(1).map((p, i) => ({ x: (p.x + spots[i].x) / 2, z: (p.z + spots[i].z) / 2 }))
          if (![...spots, ...between].every((p) => yard.open(p.x, p.z, room) && avoid.every((q) => apart(q, p, q.radius ?? 3)))) continue
          const direct = spots.every(straight)
          if (!direct && spare) continue
          if (!spots.every((p) => yard.reaches(p.x, p.z))) continue
          const row = { x, z, heading, spots }
          if (!fits(row)) continue
          if (direct) return row
          spare = row
        }
      }
    }
    if (spare) return spare
  }
  return null
}
