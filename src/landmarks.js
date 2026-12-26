import { brick, enamel, fabric, glass, metal, mineral, shingles, timber, water } from './prop-material.js'

const tau = Math.PI * 2, sides = [-1, 1]
const ink = '#243c4a', cream = '#fff2d6', gold = '#ffbd47', red = '#d94531', teal = '#248e8e'
const wood = timber('#9f6b45'), plank = timber('#d39658'), iron = metal(ink), steel = metal('#819495')

export function fountain({ shell, tube, box, beam, globe }) {
  const rim = '#ece0c5', base = '#aca088', stone = mineral(rim)
  const pool = water('#42b8c5'), spray = water('#84deec')
  // Only the walls are solid. Leave the two water surfaces visible inside
  // the stepped coping, with the upper bowl cantilevered over the pool.
  shell(stone, [
    [2.83, 0, base], [2.83, 0.145, '#bdac8e'], [2.73, 0.224, rim],
    [2.622, 0.224, base], [2.61, 0.61, '#d4c7a8'], [2.72, 0.69, base],
    [2.763, 0.729, rim], [2.763, 0.859, '#dfccaa'], [2.687, 0.938, rim],
    [2.414, 0.938, rim], [2.331, 0.876, '#b7afa0'], [2.331, 0.648, '#7b8c82'],
  ], 32)
  tube(pool, 0, 0.726, 0, 2.384, 2.384, 0.088, 0, 0, 0, 32)
  for (let i = 0; i < 32; i++) {
    const a = (i + 0.5) * tau / 32
    box(i % 2 ? teal : '#55b6b5', 2.594 * Math.sin(a), 0.445, 2.594 * Math.cos(a), 0.472, 0.321, 0.059, 0, a)
    box(i % 4 ? cream : gold, 2.63 * Math.sin(a), 0.446, 2.63 * Math.cos(a), 0.153, 0.153, 0.027, 0, a, Math.PI / 4)
  }
  shell(stone, [
    [0.762, 0.7, base], [0.72, 0.957, rim], [0.48, 1.049, base], [0.364, 1.416, rim],
    [0.487, 1.587, '#bfaa82'], [0.525, 1.66, rim], [0.878, 1.777, base], [1.207, 1.947, rim],
    [1.315, 2.089, '#ceb894'], [1.376, 2.105, base], [1.376, 2.22, rim], [1.306, 2.263, rim],
    [1.183, 2.263, rim], [1.118, 2.131, base],
  ], 24)
  tube(pool, 0, 2.186, 0, 1.194, 1.194, 0.092, 0, 0, 0, 24)
  for (const [y, r] of [[1.098, 0.498], [1.569, 0.52], [2.012, 1.29]]) {
    tube(metal(gold), 0, y, 0, r, r, 0.066, 0, 0, 0, 24)
  }
  for (let i = 0; i < 6; i++) {
    const a = tau * i / 6
    const p = (r, h) => [r * Math.sin(a), h, r * Math.cos(a)]
    beam(spray, p(1.11, 2.211), p(1.407, 2.247), 0.085)
    beam(spray, p(1.377, 2.246), p(1.545, 2.071), 0.079)
    beam(spray, p(1.531, 2.095), p(1.658, 0.76), 0.067)
    globe('#bbfff2', ...p(1.658, 0.771), 0.167, 0.063, 0.164)
  }
  shell(metal(gold), [
    [0.279, 2.187, '#bf7b2c'], [0.286, 2.326, gold], [0.147, 2.371, '#f2a538'],
    [0.126, 2.632, '#c87f20'], [0.219, 2.753, '#ffdc7f'], [0.139, 2.753, ink], [0, 2.679, ink],
  ], 12)
}

export function snowman({ globe, tube, box, block, stone }) {
  const scarf = fabric('#d73a2c'), wool = fabric(cream), felt = fabric(ink)
  globe(mineral('#ebf4ff'), 0, 0.72, 0, 0.96, 0.86, 0.96)
  globe(mineral('#f7fafb'), 0, 1.66, 0, 0.72, 0.68, 0.72)
  globe(mineral('#ffffff'), 0, 2.428, 0, 0.539, 0.512, 0.539)
  // Two overlapping wraps with a tasseled end resting on the belly.
  tube(scarf, 0, 2.094, 0, 0.53, 0.669, 0.218, 0, 0, 0, 18)
  tube(wool, 0, 2.047, 0, 0.609, 0.64, 0.042, 0, 0, 0, 18)
  tube(scarf, 0, 2.167, 0, 0.538, 0.608, 0.113, 0, 0, 0, 18)
  const angle = 0.405
  block(scarf, 0.288, 1.724, 0.667, 0.241, 0.675, 0.155, 0.044, 0, angle, 0.095)
  globe(scarf, 0.264, 2.021, 0.569, 0.183, 0.143, 0.149)
  for (const y of [1.459, 1.587]) box(wool, 0.306, y, 0.668, 0.241, 0.046, 0.174, 0, angle, 0.095)
  for (let i = -2; i <= 2; i++) box(i % 2 ? wool : scarf, 0.313 + i * 0.045, 1.342, 0.67 - i * 0.019, 0.032, 0.134, 0.071, 0, angle, 0.09)
  tube(felt, 0, 2.866, 0, 0.625, 0.625, 0.088, 0, 0, 0, 18)
  tube(felt, 0, 3.21, 0, 0.405, 0.451, 0.666, 0, 0, 0, 18)
  tube(fabric(gold), 0, 2.998, 0, 0.452, 0.467, 0.126, 0, 0, 0, 18)
  tube(mineral('#ffffff'), 0, 3.545, 0, 0.349, 0.407, 0.07, 0, 0, 0, 18)
  for (const s of sides) {
    globe('#2e8b64', -0.307 + s * 0.077, 3.104, 0.334, 0.065, 0.148, 0.038, 0, -0.58, -s * 0.655)
    globe(red, -0.313 + s * 0.055, 2.976, 0.368 + s * 0.038, 0.063, 0.069, 0.067)
    const x = s * 0.184
    globe(ink, x, 2.538, 0.487, 0.062, 0.077, 0.053)
    globe('#ffffff', x - 0.008, 2.563, 0.536, 0.017, 0.018, 0.013)
    globe('#fb936d', s * 0.317, 2.393, 0.419, 0.087, 0.047, 0.026, 0, s * 0.654)
  }
  tube('#fa7a25', 0, 2.433, 0.711, 0.015, 0.098, 0.421, Math.PI / 2 - 0.055)
  for (let i = -2; i <= 2; i++) {
    stone(ink, i * 0.094, 2.294 + 0.018 * i * i, 0.522 - 0.006 * i * i, 0.032, 0.031, 0.027, i)
  }
  for (const y of [1.364, 1.617, 1.859]) {
    const z = 0.715 * Math.sqrt(1 - ((y - 1.66) / 0.68) ** 2)
    globe(ink, 0, y, z, 0.072, 0.076, 0.059)
  }
}

export function gazebo({ tube, box, face, beam, block, stripe }) {
  tube(timber('#ac7e59'), 0, 0.118, 0, 2.361, 2.472, 0.236, 0, 0, 0, 12)
  tube(plank, 0, 0.279, 0, 2.382, 2.418, 0.096, 0, 0, 0, 12)
  const apex = [0, 3.95, 0]
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6, b = (i + 1) * tau / 6, mid = (a + b) / 2
    const at = (angle, r, y) => [r * Math.cos(angle), y, r * Math.sin(angle)]
    const edge = angle => at(angle, 2.451, 2.716)
    face(shingles(i % 2 ? '#39816c' : '#508d6e'), apex, edge(b), edge(a))
    face(timber('#966448'), apex, edge(a), edge(b))
    beam(metal('#9db885'), edge(a), apex, 0.053)
    box('#375d51', ...at(mid, 2.115, 2.638), 0.113, 0.183, 2.478, 0, -mid)
    box(cream, ...at(mid, 2.114, 2.545), 0.126, 0.052, 2.49, 0, -mid)
    const x = 1.95 * Math.cos(a), z = 1.95 * Math.sin(a)
    box(wood, x, 1.588, z, 0.173, 2.524, 0.173, 0, -a)
    for (const y of [0.464, 2.485]) box(plank, x, y, z, 0.246, 0.288, 0.246, 0, -a)
    for (const s of sides) beam(plank, [x, 2.082, z], at(a + s * 0.323, 1.855, 2.756), 0.063)
    if (i === 1 || i === 4) continue // opposing entrances
    for (const y of [0.526, 1.145]) box(wood, ...at(mid, 1.69, y), 0.119, 0.109, 1.953, 0, -mid)
    beam(plank, at(a, 1.95, 0.538), at(b, 1.95, 1.124), 0.046)
    beam(plank, at(b, 1.95, 0.538), at(a, 1.95, 1.124), 0.046)
  }
  tube(iron, 0, 3.94, 0, 0.144, 0.358, 0.223)
  tube(metal(gold), 0, 4.117, 0, 0.081, 0.146, 0.178)
  tube(wood, 0, 3.332, 0, 0.021, 0.024, 1.23, 0, 0, 0, 6)
  // Trestles carry both seats. The checked runner folds down over the ends.
  for (const s of sides) {
    box(wood, s * 0.526, 0.611, 0, 0.103, 0.118, 1.861)
    for (const f of sides) box(wood, s * 0.526, 0.633, 0.389 * f, 0.106, 0.757, 0.119, -f * 0.514)
    block(plank, 0, 0.71, 0.823 * s, 1.764, 0.106, 0.312, 0.024)
    box(fabric(red), 0, 0.968, s * 0.51, 0.698, 0.237, 0.026)
  }
  for (let k = -2; k <= 2; k++) box(plank, 0, 1.003, k * 0.201, 1.816, 0.107, 0.195)
  box(fabric('#f9c090'), 0, 1.069, 0, 0.699, 0.024, 1.046)
  for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) {
    if ((i + j) % 2 === 0) stripe(fabric(i % 2 ? red : cream), (i - 2.5) * 0.115, 1.084, (j - 4) * 0.115, 0.116, 0.116, -Math.PI / 2)
  }
  tube(enamel(teal), 0, 1.253, -0.176, 0.092, 0.111, 0.341)
  tube(steel, 0, 1.432, -0.176, 0.087, 0.098, 0.052)
  for (const x of [-0.243, 0.233]) tube(cream, x, 1.153, 0.147, 0.078, 0.057, 0.146, 0, 0, 0, 8)
}

export function hangingLantern({ globe, tube, box }) {
  tube(iron, 0, -0.143, 0, 0.022, 0.022, 0.285, 0, 0, 0, 6)
  tube(iron, 0, -0.27, 0, 0.086, 0.259, 0.142, 0, 0, 0, 8)
  globe(glass('#ffb344'), 0, -0.493, 0, 0.211, 0.243, 0.211)
  for (const x of sides) for (const z of sides) box(iron, x * 0.135, -0.5, z * 0.135, 0.028, 0.382, 0.028)
  tube(iron, 0, -0.712, 0, 0.217, 0.172, 0.106, 0, 0, 0, 8)
}

export function airportStation({ block, box, tube, globe, stamp, stripe }) {
  const door = enamel('#d44331'), panel = enamel('#ee5c3c')
  box(brick('#c45740'), 0, 1.771, 0, 4.601, 3.532, 3.803)
  box(mineral('#c3b39b'), 0, 0.171, 0, 4.675, 0.342, 3.871)
  box(cream, 0, 3.561, 0, 4.862, 0.244, 4.153)
  block(iron, 0, 3.701, 0, 4.925, 0.127, 4.21, 0.05)
  // Recessed roll-up door, clerestory and rubber skirt.
  box(cream, 0, 1.365, 1.964, 3.339, 2.73, 0.151)
  box(iron, 0, 1.288, 2.04, 3.136, 2.576, 0.128)
  for (let i = 0; i < 10; i++) {
    if (i === 6 || i === 7) continue
    box(i === 3 ? cream : i > 3 ? panel : door, 0, 0.222 + i * 0.245, 2.109, 3.001, 0.224, 0.075)
  }
  for (let i = -2; i <= 2; i++) {
    box(glass('#497788'), i * 0.598, 1.82, 2.127, 0.537, 0.396, 0.082)
  }
  block(iron, 0, 3.063, 1.952, 3.39, 0.536, 0.214, 0.084)
  block(door, 0, 3.063, 2.058, 0.923, 0.835, 0.141, 0.067)
  stamp('flame', '#f98129', 0, 3.064, 2.133, 0.696, 0.739)
  for (const s of sides) {
    for (let i = 0; i < 3; i++) stripe(gold, s * 1.019, 2.946 + i * 0.114, 2.063, 0.875 - i * 0.136, 0.057)
    box(cream, s * 2.228, 1.887, 1.88, 0.176, 3.141, 0.176)
    for (const z of [-1.019, 0, 1.019]) {
      box(cream, s * 2.342, 1.928, z, 0.122, 1.211, 0.856)
      box(glass('#48788b'), s * 2.417, 1.928, z, 0.043, 1.073, 0.728)
      box(cream, s * 2.438, 2.139, z, 0.043, 0.057, 0.745)
      box(cream, s * 2.415, 1.33, z, 0.193, 0.106, 0.939)
    }
    const x = s * 1.875
    tube(iron, x, 0.127, 2.241, 0.159, 0.175, 0.254, 0, 0, 0, 8)
    tube(enamel(gold), x, 0.507, 2.241, 0.107, 0.129, 0.762, 0, 0, 0, 8)
    for (const y of [0.444, 0.714]) tube(ink, x, y, 2.241, 0.128, 0.131, 0.148, 0, 0, 0, 8)
    box(iron, x, 2.216, 1.97, 0.229, 0.372, 0.164)
    box(glass('#ffbc4c'), x, 2.205, 2.073, 0.154, 0.266, 0.071)
  }
  tube(iron, 0, 3.815, 0.8, 0.344, 0.399, 0.157)
  globe(door, 0, 3.978, 0.8, 0.255, 0.301, 0.255)
  block(steel, -1.32, 3.947, -0.927, 0.976, 0.394, 1.063, 0.042)
  for (let k = -3; k <= 3; k++) stripe(ink, -1.32, 4.147, -0.927 + 0.118 * k, 0.689, 0.076, -Math.PI / 2)
  tube(steel, 1.609, 4.231, -1.401, 0.025, 0.046, 0.961, 0, 0, 0, 6)
}
