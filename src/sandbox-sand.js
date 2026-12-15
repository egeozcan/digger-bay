// The editable patch meets the island at its outermost row of vertices.
export const sandPatch = { minX: -26, maxX: 26, minZ: -10, maxZ: 36, spacing: 0.25 }
const { minX, maxX, minZ, maxZ, spacing } = sandPatch
const columns = (maxX - minX) / spacing + 1
const rows = (maxZ - minZ) / spacing + 1
const cellArea = spacing * spacing
const looseSlope = 0.67 // rise per metre of run
const bankSlope = 1.18
const stepTime = 1 / 30
export const bladeSteps = 10
const neighbours = [
  [-1, 0], [1, 0], [0, -1], [0, 1],
  [-1, -1], [1, -1], [-1, 1], [1, 1],
].map(([x, z]) => ({ x, z, offset: z * columns + x, run: spacing * Math.hypot(x, z) }))
export const pitFloor = -1.68
const clamp01 = n => Math.max(0, Math.min(1, n))
const smooth = n => {
  const t = Math.min(1, Math.max(0, n))
  return t * t * (3 - 2 * t)
}

export function insideSand({ x, z }, margin = 0.5) {
  return x >= minX + margin && x <= maxX - margin && z >= minZ + margin && z <= maxZ - margin
}

export function createSandboxSand({ stockpiles = true } = {}) {
  const heights = new Float64Array(columns * rows)
  const worked = new Float32Array(heights.length)
  // Excavation lowers the intact bed. Anything placed or slumped on top is loose,
  // including backfill below the original surface.
  const bed = new Float64Array(heights.length)
  const flow = new Float64Array(heights.length)
  const weights = new Float64Array(neighbours.length)
  const grains = []
  let active, elapsed = 0
  // Several physics steps can finish before the next render. Keep their
  // combined range even after the slope solver has gone back to sleep.
  let first = heights.length, last = -1
  function markChanged(i) {
    first = Math.min(first, i)
    last = Math.max(last, i)
  }
  function takeChanges() {
    const range = { first, last }
    first = heights.length
    last = -1
    return range
  }

  function wake(col, row) {
    markChanged(row * columns + col)
    if (!active) active = { left: col, right: col, near: row, far: row }
    else {
      active.left = Math.min(active.left, col)
      active.right = Math.max(active.right, col)
      active.near = Math.min(active.near, row)
      active.far = Math.max(active.far, row)
    }
  }

  // The perimeter stays at island height. Integrate and distribute on the
  // same interior vertices so a tool near the edge retains its whole load.
  function visit({ x, z }, radius, apply) {
    const left = Math.max(1, Math.ceil((x - radius - minX) / spacing))
    const right = Math.min(columns - 2, Math.floor((x + radius - minX) / spacing))
    const near = Math.max(1, Math.ceil((z - radius - minZ) / spacing))
    const far = Math.min(rows - 2, Math.floor((z + radius - minZ) / spacing))
    for (let row = near; row <= far; row++)
      for (let col = left; col <= right; col++)
        apply(row * columns + col, minX + col * spacing - x, minZ + row * spacing - z)
  }

  function settleStep() {
    // All fluxes see the same surface. Splitting a column's outflow among
    // downhill faces avoids favouring a scan direction or spending it twice.
    const { left, right, near, far } = active
    active = null
    for (let row = Math.max(1, near - 1); row <= Math.min(rows - 2, far + 1); row++) {
      for (let col = Math.max(1, left - 1); col <= Math.min(columns - 2, right + 1); col++) {
        const i = row * columns + col, loose = heights[i] - bed[i]
        let total = 0, strongest = 0
        for (let n = 0; n < neighbours.length; n++) {
          const { x, z, offset, run } = neighbours[n]
          let excess = 0
          if (col + x > 0 && col + x < columns - 1 && row + z > 0 && row + z < rows - 1) {
            const below = heights[i + offset]
            const spill = Math.min(loose, heights[i] - below - looseSlope * run)
            const shear = bed[i] - below - bankSlope * run
            excess = Math.max(0, spill) + Math.max(0, shear)
          }
          // A thin film on a steep face can slide off completely.
          weights[n] = excess > 0.001 ? excess / run : 0
          strongest = Math.max(strongest, excess)
          total += weights[n]
        }
        if (!total) continue
        const out = Math.min(0.10, strongest * 0.44, heights[i] - pitFloor)
        flow[i] -= out
        bed[i] = Math.min(bed[i], heights[i] - out)
        for (let n = 0; n < neighbours.length; n++) {
          if (weights[n]) flow[i + neighbours[n].offset] += out * weights[n] / total
        }
      }
    }
    for (let row = Math.max(1, near - 2); row <= Math.min(rows - 2, far + 2); row++) {
      for (let col = Math.max(1, left - 2); col <= Math.min(columns - 2, right + 2); col++) {
        const i = row * columns + col, change = flow[i]
        if (!change) continue
        heights[i] += change
        worked[i] = Math.min(1, worked[i] + Math.abs(change) * 5)
        flow[i] = 0
        wake(col, row)
      }
    }
    return !!active
  }

  function discharge(source, yaw, tipping, volume, duration) {
    const s = Math.sin(yaw), c = Math.cos(yaw)
    const count = 144
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      const side = ((i * 89 % count) + 0.5) / count * 2 - 1
      const scatter = Math.sin(i * 2.4)
      const width = side * (tipping ? 0.76 : 0.45)
      const speed = tipping ? -1.85 + 0.4 * scatter : 0.12 * scatter
      grains.push({
        x: source.x + c * width, z: source.z - s * width,
        y: source.y + (tipping ? 0 : 0.32 * (1 - t) ** 2),
        vx: s * speed + c * side * 0.23, vz: c * speed - s * side * 0.23,
        vy: -0.75 - 0.35 * Math.cos(i * 1.7), age: -duration * t,
        volume: volume * (smooth((i + 1) / count) - smooth(i / count)),
        size: 0.026 + 0.051 * Math.sin(Math.PI * t) * (0.5 + 0.5 * scatter),
        spin: i,
      })
    }
  }

  function land(grain) {
    // Soil arriving on an oversteep face runs downhill before it can support
    // the next grains in the stream. Follow the surface to a resting place.
    const u = Math.max(1, Math.min(columns - 2, (grain.x - minX) / spacing))
    const v = Math.max(1, Math.min(rows - 2, (grain.z - minZ) / spacing))
    let col = Math.round(u), row = Math.round(v)
    const dx = u - col, dz = v - row
    while (true) {
      const i = row * columns + col
      let steepest = looseSlope, downhill
      for (const neighbour of neighbours) {
        const x = col + neighbour.x, z = row + neighbour.z
        if (x < 1 || x >= columns - 1 || z < 1 || z >= rows - 1) continue
        const slope = (heights[i] - heights[i + neighbour.offset]) / neighbour.run
        if (slope > steepest) {
          steepest = slope
          downhill = neighbour
        }
      }
      if (!downhill) break
      col += downhill.x
      row += downhill.z
    }
    pile({ x: minX + (col + dx) * spacing, z: minZ + (row + dz) * spacing }, grain.volume, 2 * spacing)
  }

  function tick(dt) {
    let changed = false
    for (let i = grains.length - 1; i >= 0; i--) {
      const grain = grains[i]
      grain.age += dt
      if (grain.age <= 0) continue
      const step = Math.min(grain.age, dt)
      grain.x += grain.vx * step
      grain.z += grain.vz * step
      grain.y += (grain.vy - 0.5 * 9.81 * step) * step
      grain.vy -= 9.81 * step
      if (grain.y > heightAt(grain.x, grain.z)) continue
      land(grain)
      grains.splice(i, 1)
      changed = true
    }
    if (active) {
      elapsed += dt
      while (active && elapsed + 1e-10 >= stepTime) {
        elapsed -= stepTime
        if (settleStep()) changed = true
      }
      if (!active) elapsed = 0
    }
    return changed
  }

  function dig(point, yaw, depth, from = 0, to = 1) {
    const s = Math.sin(yaw), c = Math.cos(yaw)
    let volume = 0
    visit(point, 2.45, (i, dx, dz) => {
      const across = c * dx - s * dz, along = s * dx + c * dz
      const r = Math.hypot(across / 1.42, along / 2.17)
      const bite = 1 - smooth((r - 0.30) / 0.70)
      if (!bite) return
      const entry = 0.62 * (1 - along / 2.17) / 2
      const swept = smooth((to - entry) / 0.38) - smooth((from - entry) / 0.38)
      if (!swept) return
      const cut = Math.min(heights[i] - pitFloor, depth * bite * swept)
      heights[i] -= cut
      bed[i] = Math.min(bed[i], heights[i])
      wake(i % columns, Math.floor(i / columns))
      worked[i] = Math.max(worked[i], Math.sqrt(bite))
      volume += cut * cellArea
    })
    return volume
  }

  function pile(point, volume, radius = 0.6) {
    if (volume <= 0) return
    // The stream lands in a small footprint. The slope solver carries the
    // delivered volume out to the toe, following the terrain under the stream.
    const footprint = []
    let total = 0
    const impact = {
      x: Math.max(minX + spacing, Math.min(maxX - spacing, point.x)),
      z: Math.max(minZ + spacing, Math.min(maxZ - spacing, point.z)),
    }
    visit(impact, radius, (i, dx, dz) => {
      const weight = Math.max(0, 1 - (dx * dx + dz * dz) / (radius * radius))
      if (weight > 0) {
        footprint.push([i, weight])
        total += weight
      }
    })
    for (const [i, weight] of footprint) {
      const added = volume * weight / (total * cellArea)
      heights[i] += added
      worked[i] = Math.max(worked[i], smooth(added / 0.12))
      wake(i % columns, Math.floor(i / columns))
    }
  }

  // One blade stride: cut everything above the blade and report where it goes.
  function bladeStep(point, s, c, stride, step, bladeHeight) {
    const reach = -1.35 + (step + 1) * stride
    const blade = { x: point.x + reach * s, z: point.z + reach * c }
    const pushed = []
    visit(blade, 1.8, (i, dx, dz) => {
      const across = c * dx - s * dz, along = s * dx + c * dz
      if (along < -stride - 0.18 || along > 0.19) return
      const edge = smooth((1.62 - Math.abs(across)) / 0.28)
      if (!edge) return
      worked[i] = Math.max(worked[i], 0.8 * edge)
      markChanged(i)
      const removed = Math.max(0, heights[i] - bladeHeight) * edge
      if (!removed) return
      heights[i] -= removed
      bed[i] = Math.min(bed[i], heights[i])
      wake(i % columns, Math.floor(i / columns))
      // Push along the blade's travel, allowing a little spill at either corner.
      const side = across * (1 + 0.09 * (Math.abs(across) / 1.62) ** 2)
      pushed.push({ x: blade.x + c * side + s * 0.56, z: blade.z - s * side + c * 0.56, volume: removed * cellArea })
    })
    return { blade, pushed }
  }

  function grade(point, yaw, from = 0, to = bladeSteps, bladeHeight = 0) {
    const s = Math.sin(yaw), c = Math.cos(yaw)
    const stride = 2.55 / bladeSteps
    for (let step = from; step < to; step++) {
      const { pushed } = bladeStep(point, s, c, stride, step, bladeHeight)
      for (const soil of pushed) pile(soil, soil.volume, 0.36)
    }
  }

  // Like grade, but the blade carries what it cuts and lays an even share of
  // it in the band it has just cleared, so a heap becomes a flat layer
  // instead of a ridge in front of the blade.
  let carried = 0
  function spread(point, yaw, from = 0, to = bladeSteps, bladeHeight = 0) {
    const s = Math.sin(yaw), c = Math.cos(yaw)
    const stride = 2.55 / bladeSteps
    if (from === 0) carried = 0
    for (let step = from; step < to; step++) {
      const { blade, pushed } = bladeStep(point, s, c, stride, step, bladeHeight)
      for (const soil of pushed) carried += soil.volume
      const share = step === bladeSteps - 1 ? carried : carried / (bladeSteps - step)
      const band = []
      visit(blade, 1.8, (i, dx, dz) => {
        const across = c * dx - s * dz, along = s * dx + c * dz
        if (along < -stride - 0.18 || along > -0.18 || Math.abs(across) > 1.55) return
        band.push(i)
      })
      if (!band.length || !share) continue
      for (const i of band) {
        heights[i] += share / (band.length * cellArea)
        markChanged(i)
        wake(i % columns, Math.floor(i / columns))
      }
      carried -= share
    }
  }

  // Move every cell inside the rectangles a fraction of the way to their
  // mean height. Repeated calls pack loose soil flat without losing any.
  function level(rects, amount = 1) {
    const cells = []
    for (let row = 1; row < rows - 1; row++) {
      for (let col = 1; col < columns - 1; col++) {
        const x = minX + col * spacing, z = minZ + row * spacing
        if (rects.some(r => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)) cells.push(row * columns + col)
      }
    }
    if (!cells.length) return
    const mean = cells.reduce((sum, i) => sum + heights[i], 0) / cells.length
    const t = clamp01(amount)
    for (const i of cells) {
      heights[i] += (mean - heights[i]) * t
      bed[i] = Math.min(bed[i], heights[i])
      markChanged(i)
    }
  }

  // Interpolate on the same pair of triangles as the visible sand surface.
  function heightAt(x, z) {
    if (!insideSand({ x, z }, 0)) return 0
    const u = (x - minX) / spacing, v = (z - minZ) / spacing
    const col = Math.min(columns - 2, Math.floor(u)), row = Math.min(rows - 2, Math.floor(v))
    const dx = u - col, dz = v - row, i = row * columns + col
    const a = heights[i], b = heights[i + 1], c = heights[i + columns], d = heights[i + columns + 1]
    return dx + dz <= 1 ? a + dx * (b - a) + dz * (c - a) : d + (1 - dx) * (c - d) + (1 - dz) * (b - d)
  }

  if (stockpiles) {
    pile({ x: -6, z: 5.2 }, 3.6, 1.5)
    pile({ x: -4.4, z: 5.5 }, 2.1, 1.2)
    pile({ x: 7.5, z: 6.4 }, 2.4, 1.3)
    while (active) settleStep()
  }
  return { heights, worked, columns, rows, dig, pile, grade, spread, level, discharge, grains, tick, heightAt, takeChanges }
}
