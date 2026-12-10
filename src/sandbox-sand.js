// The editable patch meets the island at its outermost row of vertices.
export const sandPatch = { minX: -16, maxX: 16, minZ: -12, maxZ: 18, spacing: 0.25 }
const { minX, maxX, minZ, maxZ, spacing } = sandPatch
const columns = (maxX - minX) / spacing + 1
const rows = (maxZ - minZ) / spacing + 1
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))

export function insideSand({ x, z }, margin = 0.5) {
  return x >= minX + margin && x <= maxX - margin && z >= minZ + margin && z <= maxZ - margin
}

export function createSandboxSand() {
  const heights = new Float32Array(columns * rows)
  const worked = new Float32Array(heights.length)

  function shape(action, { x, z }, amount = 1, radius = 2.05) {
    for (let row = Math.max(1, Math.ceil((z - radius - minZ) / spacing)); row < rows - 1; row++) {
      const dz = minZ + row * spacing - z
      if (dz > radius) break
      for (let col = Math.max(1, Math.ceil((x - radius - minX) / spacing)); col < columns - 1; col++) {
        const dx = minX + col * spacing - x
        if (dx > radius) break
        const r = Math.hypot(dx, dz) / radius
        if (r >= 1) continue
        const weight = 1 - r * r * (3 - 2 * r)
        const i = row * columns + col
        if (action === 'grade') heights[i] *= 1 - weight
        else heights[i] = clamp(heights[i] + weight * amount, -1.68, 2.4)
        worked[i] = Math.max(worked[i], weight)
      }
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

  shape('pile', { x: -6, z: 5.2 }, 1.15, 2.5)
  shape('pile', { x: -4.4, z: 5.5 }, 0.8, 2.1)
  shape('pile', { x: 7.5, z: 6.4 }, 0.95)
  return { heights, worked, columns, rows, shape, heightAt }
}
