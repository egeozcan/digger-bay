import { drawPrints } from './prop-prints.js'

// One RG8 array. R carries pigment and G carries height. Each finish filters
// down to its own average at a distance, without picking up its neighbours.
export const layer = {
  paint: 0, timber: 1, end: 2, steel: 3, mineral: 4, canvas: 5, glass: 6,
  plate: 7, straw: 8, bale: 9, cable: 10, brush: 11, brick: 12, webbing: 13,
  shingle: 14, enamel: 15, rubber: 16, decking: 17, water: 18, labels: 19, badges: 20,
}

export const size = 256
const area = size * size, tau = Math.PI * 2
const sat = value => Math.max(0, Math.min(1, value))
const distance = t => Math.abs(t - Math.round(t))
const ridge = t => Math.max(0, 1 - 4 * distance(t))
const lozenge = (u, v) => sat(1.7 - 5.2 * distance(u) - 16 * distance(v))

export function propPixels() {
  const count = Object.keys(layer).length
  const data = new Uint8ClampedArray(area * 2 * count)
  let seed = 719
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const grid = Float32Array.from({ length: area }, () => random() - 0.5)
  // Power-of-two periods wrap with a bit mask. Unequal frequencies give fibres a direction.
  function noise(x, y, nx, ny = nx) {
    const u = x * nx, v = y * ny, i = Math.floor(u), j = Math.floor(v)
    const a = i & (nx - 1), b = (i + 1) & (nx - 1)
    const c = (j & (ny - 1)) * size, d = ((j + 1) & (ny - 1)) * size
    const sx = u - i, sy = v - j
    return (grid[c + a] * (1 - sx) + grid[c + b] * sx) * (1 - sy)
      + (grid[d + a] * (1 - sx) + grid[d + b] * sx) * sy
  }
  let pixel = 0
  function write(index, tint, relief) {
    const offset = (index * area + pixel) * 2
    data[offset] = 128 + tint * 127
    data[offset + 1] = 128 + relief * 127
  }
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++, pixel++) {
      const x = (i + 0.5) / size, y = (j + 0.5) / size
      const dust = grid[pixel], grain = noise(x, y, 64), fleck = noise(x, y, 16), cloud = noise(x, y, 4)
      const pits = sat(5 * (grain + 0.6 * dust - 0.51))
      const mottling = 0.33 * cloud + 0.31 * fleck + 0.36 * grain + 0.34 * dust
      write(layer.mineral, mottling - 0.47 * pits, 0.48 * mottling - 0.62 * pits)
      const streak = noise(x, y, 8, 128)
      write(layer.paint, 0.28 * mottling + 0.08 * streak, 0.08 * mottling)
      // Rolled metal, chipped enamel and a finely ribbed rubber moulding.
      const oxide = sat(7 * (fleck + 0.7 * cloud + 0.55 * grain - 0.47))
      const chips = sat(5 * (grain + 0.62 * dust + 0.65 * fleck + 0.7 * cloud - 0.67))
      write(layer.steel, 0.48 * mottling + 0.64 * streak - 0.29 * oxide, 0.19 * streak - 0.3 * chips)
      write(layer.enamel, 0.46 * mottling + 0.15 * streak - 0.28 * oxide, 0.09 * mottling - chips)
      const ribs = ridge(32 * (x + y))
      write(layer.rubber, 0.56 * mottling + 0.33 * ribs - 0.11, 0.13 * mottling + 0.29 * ribs)

      // Growth bands fan around two knots. The heartwood, fine fibres and
      // occasional sawn check follow the same curved grain.
      const kx = x - (y < 0.5 ? 0.23 : 0.72), ky = y - (y < 0.5 ? 0.29 : 0.74)
      const r = 76 * kx * kx + 174 * ky * ky
      const warp = y + 0.026 * noise(x, y, 4, 8) + 0.022 * cloud + ky * 1.85 * Math.exp(-r)
      const fibres = noise(x, warp, 8, 128) + 0.5 * noise(x, warp, 32, 256)
      const bands = 20 * warp + 0.07 * fibres + 0.34 * noise(x, warp, 4, 16)
      const knot = sat(1.3 - r * 2.4)
      const lines = 0.31 * (0.25 - ridge(bands)) + 0.105 * Math.sin(tau * bands)
      const check = sat(1 - distance(bands * 0.5) * 24) * sat(6 * (noise(x, warp, 4, 64) - 0.23))
      const lumber = lines + 0.25 * noise(x, warp, 4, 32) + 0.32 * fibres + 0.14 * dust
        - knot * (0.49 + 0.29 * Math.sin(61 * r)) - 0.5 * check
      write(layer.timber, lumber, 0.32 * lumber - 0.26 * check)
      const radius = Math.hypot(x - 0.5, y - 0.5)
      const rings = 13 * radius + 0.57 * cloud + 0.12 * fleck
      const cut = (0.105 * Math.sin(tau * rings) - 0.26 * ridge(rings)) * (0.87 + 0.43 * fleck)
      write(layer.end, 0.33 * mottling + cut + 0.15 * streak - 0.04, 0.45 * cut + 0.08 * dust)

      // Long boards on the piers: staggered butt joints and two pairs of
      // countersunk nails, with no extra geometry across the entire deck.
      const seam = distance(x)
      const nail = Math.hypot((seam - 0.036) * 5, distance(y * 2 - 0.5) * 0.5)
      const slot = sat(1.2 - 155 * seam), recess = sat(5 - 74 * nail), pin = sat(4 - 88 * nail)
      write(layer.decking, 0.82 * lumber - 0.67 * slot - 0.61 * recess + 0.82 * pin,
        0.22 * lumber - 0.9 * slot - 0.72 * recess + 0.69 * pin)

      const weave = Math.sin(tau * 64 * x) * Math.sin(tau * 64 * y)
      const twill = ridge(16 * (x + y))
      write(layer.canvas, 0.22 * weave + 0.43 * mottling + 0.14 * (twill - 0.25), 0.15 * weave + 0.08 * twill)
      // Bindings map the full width of this strip, however long the strap.
      const edge = distance(y), hem = sat((0.115 - edge) * 55)
      const thread = sat(1.7 - 33 * Math.abs(edge - 0.166)) * sat(4 - 12 * distance(x * 14))
      const belt = 0.26 * ridge(40 * y) + 0.28 * ridge(32 * x + 24 * y) + 0.2 * mottling - 0.16
      write(layer.webbing, belt - 0.43 * hem + 0.6 * thread, 0.23 * belt - 0.18 * hem + 0.56 * thread)

      const sky = x + 0.46 * y
      const glint = sat(7 - 76 * Math.abs(sky - 0.64)) + 0.75 * sat(3 - 95 * Math.abs(sky - 0.81))
      const putty = sat(1.1 - 30 * Math.min(distance(x), distance(y)))
      const horizon = sat(14 * (y - 0.31 + 0.055 * noise(x, 0, 8)))
      write(layer.glass, y * 0.63 - 0.48 + 0.28 * horizon + 0.51 * glint - 0.48 * putty, -0.28 * putty)

      // Alternating stamped lozenges with a recessed outline.
      const a = (x + y) * 3, b = (x - y) * 3
      const tread = Math.max(lozenge(a, b), lozenge(b - 0.5, a - 0.5))
      write(layer.plate, 0.46 * mottling + 0.95 * tread - 0.16, 0.93 * tread + 0.07 * dust)
      const strands = noise(x, y + 0.016 * fleck, 16, 128) + 0.62 * streak
      write(layer.straw, 0.92 * strands + 0.6 * mottling, 0.67 * strands)
      const swirl = radius * 13 + Math.atan2(y - 0.5, x - 0.5) / tau + 0.32 * fleck + 0.38 * cloud
      const roll = 0.17 - 0.65 * ridge(swirl)
      write(layer.bale, roll + 1.03 * mottling, roll + 0.35 * mottling)
      const coil = y * 16
      const groove = Math.sqrt(1 - (2 * (coil - Math.floor(coil)) - 1) ** 2)
      const twist = ridge(24 * x + 32 * y)
      write(layer.cable, (groove - 0.77) * 1.54 - 0.3 * twist + 0.18 * mottling, 1.6 * groove - 0.9 - 0.14 * twist)
      const bristle = noise(x + 0.018 * cloud + y * 0.125, y, 128, 8)
      const tuft = ridge(16 * x + 2 * y + 0.1 * fleck)
      write(layer.brush, bristle + 0.44 * mottling - 0.62 * tuft + 0.14, 0.78 * bristle - 0.79 * tuft)

      const row = Math.floor(y * 8), col = x * 4 + (row % 2) * 0.5
      const joint = Math.min(distance(y * 8), 2 * distance(col)) + 0.017 * grain
      const mortar = sat(1.6 - 25 * joint)
      const brick = grid[row * size + Math.floor(col) % 4]
      write(layer.brick, 0.55 * mottling + 0.39 * brick - 0.32 * sat(1.6 - 13 * joint), -mortar + 0.13 * mottling)
      const course = y * 4, tile = x * 4 + 0.5 * (Math.floor(course) % 2)
      const rise = course % 1, rolled = Math.cos(tile * tau)
      const shade = sat(5 * (rise - 0.8)), lip = sat(1 - rise * 13)
      const join = sat(1.4 - 24 * distance(tile))
      const variation = grid[Math.floor(course) * size + Math.floor(tile) % 4]
      write(layer.shingle, 0.34 * mottling + 0.31 * variation - 0.14 * rolled - 0.34 * shade + 0.29 * lip - 0.41 * join,
        0.47 - rise - 0.31 * rolled - 0.35 * join)
      const wave = Math.sin(tau * (4 * x + 2 * y + cloud)) + Math.sin(tau * (3 * y - 2 * x + 0.35 * fleck))
      write(layer.water, 0.14 * wave + 0.67 * sat(2 * (wave - 1.53)), 0.44 * wave)
    }
  }

  // A few strokes at a time, instead of evaluating every scratch at every
  // texel. Wrap them across the tile seam. Bale straw curls around the axis.
  function strokes(tile, count, length, strength) {
    for (let i = 0; i < count; i++) {
      const x = random() * size, y = random() * size
      const angle = (random() - 0.5) * 0.68 + (tile === layer.bale ? Math.atan2(y - size / 2, x - size / 2) + Math.PI / 2 : 0)
      const dx = Math.cos(angle), dy = Math.sin(angle), steps = 4 + random() * length
      const value = (random() - 0.52) * strength
      for (let k = 0; k < steps; k++) {
        const offset = 2 * (tile * area + ((Math.floor(y + k * dy) & (size - 1)) * size) + (Math.floor(x + k * dx) & (size - 1)))
        data[offset] += value
        data[offset + 1] += value * 0.63
      }
    }
  }
  strokes(layer.steel, 140, 38, 65)
  strokes(layer.enamel, 85, 24, 81)
  strokes(layer.straw, 1800, 21, 112)
  strokes(layer.bale, 2050, 14, 108)
  drawPrints(data, layer.labels * 2 * area)
  return new Uint8Array(data.buffer)
}
