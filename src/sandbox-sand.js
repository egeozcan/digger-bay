// The editable patch meets the island at its outermost row of vertices.
export const sandPatch = { minX: -16, maxX: 16, minZ: -12, maxZ: 18, spacing: 0.25 }
const { minX, maxX, minZ, maxZ, spacing } = sandPatch
const columns = (maxX - minX) / spacing + 1
const rows = (maxZ - minZ) / spacing + 1
const cellArea = spacing * spacing
const repose = 0.72 // rise per metre of run for loose sand
export const pitFloor = -1.68
const smooth = n => {
  const t = Math.min(1, Math.max(0, n))
  return t * t * (3 - 2 * t)
}

export function insideSand({ x, z }, margin = 0.5) {
  return x >= minX + margin && x <= maxX - margin && z >= minZ + margin && z <= maxZ - margin
}

export function createSandboxSand() {
  const heights = new Float32Array(columns * rows)
  const worked = new Float32Array(heights.length)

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

  function settle(point, radius) {
    // Transfer the excess to the downhill neighbour. Packed banks can hold a
    // steeper face than loose spoil. Each exchange conserves material.
    const left = Math.max(1, Math.floor((point.x - radius - minX) / spacing))
    const right = Math.min(columns - 2, Math.ceil((point.x + radius - minX) / spacing))
    const near = Math.max(1, Math.floor((point.z - radius - minZ) / spacing))
    const far = Math.min(rows - 2, Math.ceil((point.z + radius - minZ) / spacing))
    function slide(i, j, run) {
      const drop = heights[i] - heights[j]
      const limit = (Math.max(heights[i], heights[j]) > 0 ? repose : 1.18) * run
      if (Math.abs(drop) <= limit + 0.001) return false
      const transfer = (drop - Math.sign(drop) * limit) / 2
      heights[i] -= transfer
      heights[j] += transfer
      const disturbed = Math.min(1, Math.abs(transfer) * 5)
      worked[i] = Math.max(worked[i], disturbed)
      worked[j] = Math.max(worked[j], disturbed)
      return true
    }
    for (let pass = 0; pass < 24; pass++) {
      let moved = false
      for (let row = near; row <= far; row++) {
        for (let col = left; col <= right; col++) {
          const i = row * columns + col
          if (col < right && slide(i, i + 1, spacing)) moved = true
          if (row < far && slide(i, i + columns, spacing)) moved = true
          if (row < far && col < right && slide(i, i + columns + 1, spacing * Math.SQRT2)) moved = true
          if (row < far && col > left && slide(i, i + columns - 1, spacing * Math.SQRT2)) moved = true
        }
      }
      if (!moved) break
    }
  }

  function dig(point, yaw, depth) {
    const s = Math.sin(yaw), c = Math.cos(yaw)
    let volume = 0
    visit(point, 2.45, (i, dx, dz) => {
      const across = c * dx - s * dz, along = s * dx + c * dz
      const r = Math.hypot(across / 1.42, along / 2.17)
      const bite = 1 - smooth((r - 0.30) / 0.70)
      if (!bite) return
      const cut = Math.min(heights[i] - pitFloor, depth * bite)
      heights[i] -= cut
      worked[i] = Math.max(worked[i], Math.sqrt(bite))
      volume += cut * cellArea
    })
    settle(point, 4)
    return volume
  }

  function pile(point, volume) {
    if (volume <= 0) return
    // Start with a cone of the delivered volume, then let its sides slump
    // onto the existing terrain. Overlapping loads spread at their feet.
    const height = Math.cbrt(3 * volume * repose * repose / Math.PI)
    const radius = Math.max(spacing * 1.5, height / repose)
    const footprint = []
    let total = 0
    visit(point, radius * 1.25, (i, dx, dz) => {
      const angle = Math.atan2(dz, dx)
      const apron = 1 + 0.07 * Math.cos(3 * angle + point.x) + 0.04 * Math.sin(5 * angle + point.z)
      const r = Math.hypot(dx * 0.94, dz * 1.06) / (radius * apron)
      if (r >= 1) return
      const w = 1 - r
      footprint.push([i, w])
      total += w
    })
    for (const [i, weight] of footprint) {
      const added = volume * weight / (total * cellArea)
      heights[i] += added
      worked[i] = Math.max(worked[i], smooth(added / 0.12))
    }
    settle(point, radius + 3 + Math.max(0, heightAt(point.x, point.z)) / repose)
  }

  function grade(point, yaw) {
    const s = Math.sin(yaw), c = Math.cos(yaw)
    const swath = [], windrow = []
    let moved = 0, total = 0
    visit(point, 3.8, (i, dx, dz) => {
      const across = c * dx - s * dz, along = s * dx + c * dz
      const blade = smooth((1.66 - Math.abs(across)) / 0.48)
      const pass = blade * smooth((1.62 - Math.abs(along)) / 0.45)
      if (pass > 0) {
        swath.push([i, pass])
        moved += Math.max(0, heights[i]) * pass
      }
      const weight = blade * Math.max(0, 1 - Math.abs(along - 1.95) / 0.85)
      if (weight > 0) {
        windrow.push([i, weight])
        total += weight
      }
    })
    if (!total) return
    for (const [i, pass] of swath) {
      heights[i] -= Math.max(0, heights[i]) * pass
      worked[i] = Math.max(worked[i], 0.8 * pass)
    }
    for (const [i, weight] of windrow) {
      const added = moved * weight / total
      heights[i] += added
      worked[i] = Math.max(worked[i], smooth(added / 0.12))
    }
    settle(point, 5)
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

  pile({ x: -6, z: 5.2 }, 3.6)
  pile({ x: -4.4, z: 5.5 }, 2.1)
  pile({ x: 7.5, z: 6.4 }, 2.4)
  return { heights, worked, columns, rows, dig, pile, grade, heightAt }
}
