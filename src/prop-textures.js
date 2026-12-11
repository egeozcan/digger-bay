import * as THREE from 'three'

// Each layer stores brightness and relief. Array layers repeat and mip independently,
// so a distant plank can never pick up the neighbouring material's pattern.
export const layer = {
  paint: 0, timber: 1, end: 2, steel: 3, mineral: 4, canvas: 5, glass: 6,
  plate: 7, straw: 8, bale: 9, cable: 10, brush: 11, brick: 12,
}

export function propTextures() {
  const size = 256, count = Object.keys(layer).length
  const data = new Uint8ClampedArray(size * size * 2 * count)
  const tau = Math.PI * 2
  let seed = 719
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5)
  const grid = Float32Array.from({ length: size * size }, random)
  // Power-of-two periods wrap with a bit mask. Unequal frequencies give fibres a direction.
  function noise(x, y, nx, ny = nx) {
    const u = x * nx, v = y * ny, i = Math.floor(u), j = Math.floor(v)
    const a = i & (nx - 1), b = (i + 1) & (nx - 1)
    const c = (j & (ny - 1)) * size, d = ((j + 1) & (ny - 1)) * size
    const sx = u - i, sy = v - j
    return (grid[c + a] * (1 - sx) + grid[c + b] * sx) * (1 - sy)
      + (grid[d + a] * (1 - sx) + grid[d + b] * sx) * sy
  }
  const ridge = t => Math.max(0, 1 - 4 * Math.abs(t - Math.round(t)))
  function lozenge(u, v) {
    return Math.max(0, 1 - 3.2 * Math.abs(u - Math.round(u)) - 14 * Math.abs(v - Math.round(v)))
  }
  let pixel = 0
  function write(index, tint, relief) {
    const offset = (index * size * size + pixel) * 2
    data[offset] = 128 + tint * 128
    data[offset + 1] = 128 + relief * 128
  }
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++, pixel++) {
      const x = (i + 0.5) / size, y = (j + 0.5) / size
      const dust = grid[pixel], grain = noise(x, y, 64), fleck = noise(x, y, 16), cloud = noise(x, y, 4)
      const pits = Math.max(0, grain + dust - 0.52)
      const mottling = 0.33 * cloud + 0.31 * fleck + 0.42 * grain + 0.48 * dust - pits
      write(layer.mineral, mottling, mottling * 0.75)
      const streak = noise(x, y, 8, 128)
      write(layer.paint, 0.32 * mottling + 0.1 * streak, 0.1 * mottling)
      write(layer.steel, 0.45 * mottling + 0.54 * streak, 0.15 * streak + 0.1 * mottling)
      // Wavy growth bands bend around a pair of knots. The smaller fibres
      // run along the grain, even on rotated braces and vertical posts.
      const kx = x - (y < 0.5 ? 0.23 : 0.72), ky = y - (y < 0.5 ? 0.31 : 0.74)
      const r = 95 * kx * kx + 230 * ky * ky
      const warp = y + 0.027 * noise(x, y, 4, 8) + 0.018 * cloud + ky * 1.8 * Math.exp(-r)
      const fibres = noise(x, warp, 8, 128) + 0.6 * noise(x, warp, 32, 256)
      const rings = 23 * warp + 0.1 * fibres
      const knot = Math.max(0, 1 - r * 2.2)
      const lines = 0.34 * (0.25 - ridge(rings)) + 0.12 * Math.sin(tau * rings)
      const lumber = 0.82 * lines + 0.29 * noise(x, warp, 4, 32) + 0.48 * fibres + 0.16 * dust
        - knot * (0.34 + 0.26 * Math.sin(72 * r))
      write(layer.timber, lumber, 0.36 * lumber)
      const radius = Math.hypot(x - 0.5, y - 0.5)
      const cut = ridge(28 * radius + 0.52 * cloud + 0.15 * fleck)
      write(layer.end, 0.32 * mottling - 0.34 * cut - 0.06, -0.13 * cut + 0.08 * dust)

      const weave = Math.sin(tau * 64 * x) * Math.sin(tau * 64 * y)
      write(layer.canvas, 0.19 * weave + 0.36 * mottling, 0.12 * weave)
      const sky = x + 0.46 * y
      const glint = sky > 0.54 && sky < 0.72 || sky > 0.77 && sky < 0.81
      write(layer.glass, y * 0.65 - 0.36 + (glint ? 0.48 : 0), 0)

      // Alternating stamped lozenges, with a bright lip on the raised side.
      const a = (x + y) * 4, b = (x - y) * 4
      const tread = Math.max(lozenge(a, b), lozenge(b - 0.5, a - 0.5))
      write(layer.plate, 0.36 * mottling + 0.78 * tread - 0.09, 0.94 * tread + 0.05 * dust)
      const strands = noise(x, y + 0.009 * fleck, 16, 128) + 0.6 * streak
      write(layer.straw, 0.98 * strands + 0.66 * mottling, 0.78 * strands)
      const swirl = radius * 13 + Math.atan2(y - 0.5, x - 0.5) / tau + 0.18 * fleck
      const roll = 0.16 - 0.62 * ridge(swirl)
      write(layer.bale, roll + 0.96 * mottling, roll + 0.38 * mottling)
      const coil = y * 16
      const groove = Math.sqrt(1 - (2 * (coil - Math.floor(coil)) - 1) ** 2)
      write(layer.cable, (groove - 0.79) * 1.35 + 0.16 * mottling, 1.6 * groove - 0.9)
      const bristle = noise(x + 0.015 * cloud, y, 128, 8)
      write(layer.brush, bristle + 0.45 * mottling, 0.92 * bristle)

      const row = Math.floor(y * 8), col = x * 4 + (row % 2) * 0.5
      const joint = Math.min(Math.abs(y * 8 - Math.round(y * 8)), 2 * Math.abs(col - Math.round(col)))
      const mortar = Math.max(0, 1 - 15 * joint)
      const brick = grid[row * size + Math.floor(col) % 4]
      write(layer.brick, 0.4 * mottling + 0.24 * brick + 0.48 * mortar, -mortar + 0.17 * mottling)
    }
  }
  const texture = new THREE.DataArrayTexture(new Uint8Array(data.buffer), size, size, count)
  texture.format = THREE.RGFormat
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}
