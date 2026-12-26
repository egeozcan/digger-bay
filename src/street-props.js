import { enamel, fabric, glass, metal, mineral, rubber, timber, webbing } from './prop-material.js'

const sides = [-1, 1]
const cream = '#fff0d0', ink = '#294550', mint = '#47aaa3', gold = '#ffbb3c', coral = '#ef6749'
const iron = metal(ink), steel = metal('#97a2a3'), brass = metal('#e2ac45'), tyre = rubber('#28363b')

// Face outwards on a wheel whose axle runs along Z.
function wheel({ tube }, x, z, radius, hub) {
  const s = Math.sign(z)
  tube(tyre, x, radius, z, radius, radius, 0.151, Math.PI / 2)
  tube(hub, x, radius, z + s * 0.077, radius * 0.661, radius * 0.661, 0.024, Math.PI / 2)
  tube(steel, x, radius, z + s * 0.104, radius * 0.262, radius * 0.262, 0.049, Math.PI / 2, 0, 0, 6)
}

export function luggageCart(tools) {
  const { box, block, tube, stripe } = tools
  block(enamel(gold), 0, 0.525, 0, 2.062, 0.206, 1.224, 0.051)
  box(iron, 0, 0.418, 0, 1.886, 0.091, 1.103)
  for (const x of [-0.71, 0.71]) {
    tube(iron, x, 0.258, 0, 0.069, 0.069, 1.121, Math.PI / 2, 0, 0, 7)
    for (const s of sides) wheel(tools, x, s * 0.603, 0.258, steel)
  }
  for (const s of sides) {
    box(iron, s * 0.97, 0.729, 0, 0.092, 0.232, 1.184)
    for (let i = -4; i <= 4; i++) stripe(ink, i * 0.198, 0.536, s * 0.616, 0.107, 0.084, 0, s < 0 ? Math.PI : 0, 0, 0.72)
  }
  suitcase(tools, '#3c979e', cream, 0.717, 'harbor', -0.44, 0.628)
  suitcase(tools, '#c46d3b', '#693e2d', 0.547, 'shipping', 0.453, 0.628)
}

// Both the parked carts and Baggage Express use these cases. Keep the handle
// at a fixed height above the lid so it meets the travelling hoist.
export function suitcase({ box, block, stamp }, color, clasp, height, tag, x = 0, base = 0) {
  const h = height - 0.012, top = base + height, y = top - h / 2
  const belt = webbing(clasp)
  block(fabric(color), x, y, 0, 0.819, h, 0.813, 0.062)
  box(iron, x, top, 0, 0.709, 0.011, 0.034)
  for (const s of sides) {
    const yaw = s < 0 ? Math.PI : 0
    box(iron, x + s * 0.409, y, 0, 0.012, h - 0.108, 0.034)
    box(belt, x + s * 0.242, top + 0.003, 0, 0.074, 0.018, 0.704)
    for (const f of sides) {
      // Wrap the webbing and zipper snugly around all four chamfers.
      const corner = y + f * (h / 2 - 0.029)
      box(iron, x + s * 0.38, corner, 0, 0.092, 0.012, 0.034, 0, 0, -s * f * Math.PI / 4)
      for (const side of sides) {
        box(belt, x + side * 0.242, corner, s * 0.378, 0.074, 0.018, 0.099, s * f * Math.PI / 4)
      }
      const strap = x + f * 0.242
      box(belt, strap, y, s * 0.409, 0.074, h - 0.108, 0.018)
      box(brass, strap, y + 0.059, s * 0.426, 0.096, 0.091, 0.027)
    }
    box(iron, x + s * 0.115, top + 0.039, 0, 0.04, 0.112, 0.061)
    stamp(tag, tag === 'harbor' ? gold : cream, x, y, s * 0.413, 0.239, 0.229, 0, yaw, 0.116)
  }
  block(tyre, x, top + 0.099, 0, 0.297, 0.052, 0.079, 0.019)
}

export function iceCreamCart(tools) {
  const { box, block, globe, tube, stripe, beam } = tools
  block(enamel(cream), 0, 0.78, 0, 1.616, 0.951, 1.061, 0.076)
  block(enamel(mint), 0, 1.284, 0, 1.752, 0.151, 1.164, 0.046)
  for (const s of sides) {
    for (const x of [-0.619, 0.619]) wheel(tools, x, s * 0.549, 0.306, enamel(coral))
    box(iron, 0.941, 1.145, s * 0.377, 0.437, 0.061, 0.067)
    tube(brass, 0.698 * s, 2.098, -0.328, 0.034, 0.055, 1.746, 0, 0, 0, 8)
    const z = s * 0.539
    stripe(mint, 0, 0.89, z, 1.469, 0.046, 0, s < 0 ? Math.PI : 0)
    tube(enamel(coral), 0, 0.893, z, 0.283, 0.283, 0.047, Math.PI / 2, 0, 0, 18)
    tube(cream, 0, 0.893, z + s * 0.021, 0.248, 0.248, 0.027, Math.PI / 2, 0, 0, 18)
    tube('#ce8c40', 0, 0.811, z + s * 0.054, 0.105, 0, 0.212, 0, 0, 0, 7)
    globe('#f98a9f', 0, 0.982, z + s * 0.056, 0.126, 0.118, 0.081)
  }
  beam(tyre, [1.133, 1.145, -0.394], [1.133, 1.145, 0.394], 0.045)
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.306, canvas = fabric(i % 2 ? coral : cream)
    box(canvas, x, 2.916, 0, 0.306, 0.115, 1.604, 0.123)
    block(canvas, x, 2.733, 0.759, 0.306, 0.239, 0.083, 0.041)
  }
  // Three cones stand in a rack behind the glass lip.
  box(steel, 0, 1.44, 0, 1.135, 0.189, 0.287)
  for (const [i, color] of ['#fc91a0', '#ffdf8a', '#8ccfa8'].entries()) {
    const x = (i - 1) * 0.39
    tube('#ca8a3c', x, 1.603, 0, 0.116, 0.032, 0.285, 0, 0, 0, 8)
    globe(color, x, 1.778, 0, 0.147, 0.145, 0.147)
    globe('#bf422d', x + 0.024, 1.923, 0, 0.037, 0.037, 0.037)
  }
  box(glass('#8ed5d2'), 0, 1.47, 0.324, 1.359, 0.236, 0.04)
}

// Two stalls use the same timber shell, with different games on display.
export function midwayBooth(color, ducks) {
  return ({ box, tube, globe, face, stripe }) => {
    const paint = timber(color)
    box(paint, 0, 1.142, -0.293, 3.45, 2.284, 1.713)
    box(paint, 0, 0.49, 0.857, 3.45, 0.98, 0.587)
    box(cream, 0, 0.113, 0, 3.53, 0.184, 2.36)
    box(ink, 0, 1.576, 0.573, 3.047, 1.179, 0.041)
    for (const s of sides) {
      box(paint, s * 1.604, 1.591, 0.841, 0.242, 1.234, 0.621)
      box(cream, s * 1.572, 1.143, 1.17, 0.143, 1.962, 0.079)
      box(brass, s * 1.572, 1.244, 1.166, 0.153, 0.128, 0.102)
      for (const z of [-0.812, -0.331, 0.135, 0.642]) {
        stripe('#855747', s * 1.728, 1.073, z, 0.018, 1.738, 0, s * Math.PI / 2)
      }
    }
    box(timber('#e9b973'), 0, 1.014, 1.108, 3.357, 0.137, 1.087)
    box(cream, 0, 1.041, 1.655, 3.39, 0.081, 0.041)
    for (const x of [-0.739, 0, 0.739]) {
      stripe(cream, x, 0.582, 1.156, 0.368, 0.368, 0, 0, Math.PI / 4)
      stripe(gold, x, 0.582, 1.162, 0.257, 0.257, 0, 0, Math.PI / 4)
    }

    // The hem follows a scalloped edge, with the fabric turned under it.
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.43, cloth = fabric(i % 2 ? color : cream)
      box(cloth, x, 2.28, 0.082, 0.43, 0.132, 3.12, 0.047)
      box(cloth, x, 2.088, 1.613, 0.43, 0.211, 0.058)
      const edge = j => [x - 0.215 * Math.cos(j), 1.985 - 0.129 * Math.sin(j), 1.64]
      for (let j = 0; j < 5; j++) {
        const a = edge(j * Math.PI / 5), b = edge((j + 1) * Math.PI / 5), c = [x, 1.985, 1.64]
        face(cloth, c, a, b)
        face(cloth, b, a, c)
      }
    }
    if (ducks) {
      // Little enamel ducks on a rail, with painted wings and orange bills.
      box(metal(ink), 0, 1.115, 1.06, 2.764, 0.076, 0.306)
      for (const x of [-0.828, 0, 0.828]) {
        const body = enamel(x ? gold : cream)
        box(brass, x, 1.227, 1.061, 0.052, 0.151, 0.052)
        globe(body, x, 1.381, 1.061, 0.18, 0.126, 0.119)
        globe(body, x + 0.112, 1.528, 1.061, 0.111, 0.111, 0.109)
        globe(ink, x + 0.146, 1.545, 1.161, 0.024, 0.027, 0.018)
        globe(x ? cream : mint, x - 0.039, 1.376, 1.172, 0.103, 0.055, 0.023, 0, 0, -0.23)
        box(coral, x + 0.238, 1.508, 1.061, 0.103, 0.041, 0.115)
        face(gold, [x - 0.143, 1.334, 1.07], [x, 1.426, 1.07], [x - 0.249, 1.493, 1.07])
      }
    } else {
      for (const s of sides) for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 3 - row; i++) {
          const x = s * 0.704 + (i + row / 2 - 1) * 0.255, y = 1.198 + row * 0.231
          tube(enamel(row === 1 ? cream : coral), x, y, 1.075, 0.111, 0.111, 0.231, 0, 0, 0, 8)
          stripe(row === 1 ? gold : cream, x, y, 1.188, 0.102, 0.102, 0, 0, Math.PI / 4)
        }
      }
    }
    tube(brass, 0, 2.832, 0, 0.071, 0.071, 1.059, 0, 0, 0, 8)
    tube(cream, 0, 3.304, 0, 0.51, 0.51, 0.16, Math.PI / 2, 0, 0, 20)
    tube(enamel(color), 0, 3.304, 0, 0.435, 0.435, 0.193, Math.PI / 2, 0, 0, 20)
    const point = (i, z, r = i % 2 ? 0.162 : 0.349) =>
      [Math.sin(i * Math.PI / 5) * r, 3.304 + Math.cos(i * Math.PI / 5) * r, z]
    for (let i = 0; i < 10; i++) for (const s of sides) {
      face(i % 2 ? gold : '#ffda64', [0, 3.304, s * 0.163], point(i + s, s * 0.103), point(i, s * 0.103))
    }
  }
}

export function bench({ box, block, tube }) {
  for (let i = -1; i <= 1; i++) box(timber(i ? '#b77b49' : '#cb9059'), 0, 0.44, i * 0.194, 1.9, 0.086, 0.175)
  for (const y of [0.72, 0.955]) box(timber('#bf814f'), 0, y, -0.24, 1.9, 0.201, 0.097)
  for (const x of [-0.784, 0.784]) {
    box(iron, x, 0.676, -0.316, 0.108, 0.686, 0.077)
    box(iron, x, 0.36, 0, 0.107, 0.084, 0.549)
    for (const s of sides) {
      box(iron, x, 0.191, s * 0.184, 0.091, 0.362, 0.081, -s * 0.14)
      box(iron, x, 0.036, s * 0.216, 0.144, 0.072, 0.131)
    }
    box(iron, x, 0.558, 0.157, 0.066, 0.261, 0.063)
    block(iron, x, 0.694, -0.027, 0.105, 0.081, 0.465, 0.034)
    for (const y of [0.72, 0.955]) tube(brass, x, y, -0.183, 0.024, 0.028, 0.019, Math.PI / 2, 0, 0, 6)
  }
}

export function hydrant({ shell, tube, box }) {
  const red = '#d8452b'
  tube(mineral('#c8b9a2'), 0, 0.063, 0, 0.32, 0.362, 0.126)
  shell(enamel(red), [
    [0.26, 0.117, ink], [0.259, 0.205, '#32575e'], [0.216, 0.222, '#8a271c'],
    [0.2, 0.288, red], [0.178, 0.781, red], [0.206, 0.795, '#923e2b'],
    [0.219, 0.819, '#ffc054'], [0.221, 0.874, gold], [0.242, 0.88, '#802419'],
    [0.256, 0.932, red], [0.242, 0.966, '#ff7042'], [0.18, 0.997, red],
    [0.126, 1.097, red], [0.071, 1.127, coral], [0, 1.127, red],
  ], 12)
  tube(brass, 0, 1.156, 0, 0.062, 0.088, 0.096, 0, 0, 0, 6)
  for (const i of [-1, 0, 1]) {
    const r = i ? 0.097 : 0.124, z = i ? 0 : 1, angle = i * Math.PI / 2
    tube(brass, i * 0.246, 0.614, z * 0.246, r, r, 0.207, Math.PI / 2, 0, -angle, 10)
    tube(iron, i * 0.324, 0.614, z * 0.324, r + 0.021, r + 0.021, 0.044, Math.PI / 2, 0, -angle, 10)
    tube(enamel(red), i * 0.365, 0.614, z * 0.365, r, r, 0.044, Math.PI / 2, 0, -angle, 10)
    tube(brass, i * 0.399, 0.614, z * 0.399, 0.039, 0.039, 0.042, Math.PI / 2, 0, -angle, 6)
  }
  for (let i = 0; i < 6; i++) box(steel, Math.cos(i * Math.PI / 3) * 0.222, 0.214, Math.sin(i * Math.PI / 3) * 0.222, 0.041, 0.035, 0.041)
}
