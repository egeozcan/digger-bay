import { decking, enamel, glass, metal, rubber, shingles, timber } from './prop-material.js'

const sides = [-1, 1]
const ink = '#23444d', teal = '#207c80', red = '#dd5036', gold = '#ffbd45', ivory = '#fff2ce'
const iron = metal(ink), steel = metal('#a6b0ae'), wood = timber('#996843')
const pane = glass('#418798'), white = enamel(ivory)

export function tug({ block, tube, box, flag, shell, hoop, stamp, beam, stripe }) {
  // A continuous hull, rub rail and raised gunwale. The keel stays under
  // the waterline even at the high point of the boat's bobbing motion.
  shell(enamel(red), [
    [0.85, -0.31, ink], [1.035, 0.09, ink], [1.06, 0.114, '#882d27'],
    [1.13, 0.48, red], [1.153, 0.54, '#f9794f'], [1.154, 0.548, ivory],
    [1.163, 0.647, ivory], [1.191, 0.663, ink], [1.192, 0.779, '#1b3543'],
    [1.167, 0.804, red], [1.17, 0.938, red], [1.139, 0.964, '#ff9261'],
    [1.064, 0.964, ivory], [1.047, 0.939, ivory], [1.04, 0.812, '#95452d'],
    [1.01, 0.805, '#a26540'], [0, 0.805, '#eab672'],
  ], 24, 0, 0, 0, 1, 1, 2.23)
  block(enamel(teal), 0, 1.137, -0.25, 1.5, 0.704, 1.952, 0.077)
  block(white, 0, 1.635, -0.25, 1.536, 0.664, 1.983, 0.087)
  block(iron, 0, 1.317, -0.25, 1.604, 0.083, 2.047, 0.034)
  block(white, 0, 1.98, -0.25, 1.809, 0.156, 2.233, 0.068)
  block(enamel(teal), 0, 2.081, -0.25, 1.837, 0.105, 2.247, 0.043)
  for (const s of sides) {
    for (const x of [-0.418, 0, 0.418]) {
      block(iron, x, 1.625, -0.25 + 0.989 * s, 0.385, 0.462, 0.063, 0.031)
      box(pane, x, 1.634, -0.25 + 1.024 * s, 0.323, 0.382, 0.019)
    }
    for (const z of [-0.811, -0.25, 0.311]) {
      block(iron, s * 0.769, 1.625, z, 0.053, 0.466, 0.519, 0.026)
      box(pane, s * 0.798, 1.634, z, 0.014, 0.382, 0.441)
    }
    // Navigation lights, a life ring, two hanging tyre fenders and a fairlead.
    box(iron, s * 0.71, 2.163, 0.292, 0.202, 0.08, 0.279)
    tube(s > 0 ? '#31d4a0' : '#f85234', s * 0.71, 2.24, 0.292, 0.072, 0.087, 0.124, 0, 0, 0, 8)
    hoop(enamel('#fc6635'), s * 0.798, 1.073, 0.216, 0.192, 0.054, 0, Math.PI / 2)
    for (const f of sides) {
      box(white, s * 0.803, 1.073, 0.216 + f * 0.186, 0.112, 0.078, 0.119)
      box(white, s * 0.803, 1.073 + f * 0.186, 0.216, 0.112, 0.119, 0.078)
      const yaw = s * (Math.PI / 2 - f * 0.2)
      hoop(rubber('#283942'), s * 1.154, 0.566, f * 0.928, 0.244, 0.085, 0, yaw)
      beam(wood, [s * 1.157, 0.756, f * 0.911], [s * 1.005, 1, f * 0.946], 0.024)
      tube(iron, s * 0.444, 0.949, f * 1.786, 0.079, 0.095, 0.326, 0, 0, 0, 8)
      tube(steel, s * 0.444, 1.09, f * 1.786, 0.12, 0.124, 0.062, 0, 0, 0, 8)
    }
    stripe(ivory, s * 0.482, 1.066, 0.731, 0.311, 0.072)
  }
  stamp('harbor', gold, 0, 1.059, 0.734, 0.426, 0.426)
  shell(enamel(gold), [
    [0.33, 2.121, ink], [0.33, 2.245, ink], [0.296, 2.266, '#d78b2b'],
    [0.261, 2.848, gold], [0.26, 2.854, ivory], [0.254, 2.966, ivory],
    [0.254, 2.97, red], [0.255, 3.068, red], [0.281, 3.082, ink],
    [0.278, 3.237, ink], [0.236, 3.253, '#658281'], [0.211, 3.226, ink],
    [0.204, 2.953, '#0f222c'], [0, 2.953, ink],
  ], 14, 0, 0, -0.776)
  tube(iron, 0, 2.738, 0.159, 0.027, 0.044, 1.273, 0, 0, 0, 8)
  tube(white, 0, 2.464, 0.159, 0.12, 0.143, 0.108, 0, 0, 0, 8)
  flag(0, 3.313, 0.159, 0.527, 0.306, red)
  // Low safety rails follow the bow.
  for (const s of sides) {
    const a = [s * 0.787, 1.327, 1.41], b = [s * 0.502, 1.327, 2.082], c = [0, 1.327, 2.35]
    beam(white, a, b, 0.026)
    beam(white, b, c, 0.026)
    for (const [x, , z] of [a, b]) beam(white, [x, 0.795, z], [x, 1.327, z], 0.025)
  }
  beam(white, [0, 0.799, 2.35], [0, 1.327, 2.35], 0.026)
}

function shack({ box, tube, block, stamp, face, flag, hoop }) {
  const x = 51.2, z = 5.5
  box(timber('#518a83'), x, 1.15, z, 2.8, 2.3, 2.4)
  box(wood, x, 0.112, z, 2.89, 0.196, 2.469)
  for (let i = -6; i <= 6; i++) box('#7da394', x + i * 0.214, 1.182, z - 1.212, 0.027, 2.146, 0.036)
  for (const s of sides) {
    for (const f of sides) box(ivory, x + 1.357 * f, 1.15, z + s * 1.164, 0.168, 2.301, 0.146)
    box(ivory, x + s * 1.436, 1.329, z + 0.493, 0.096, 1.053, 0.817)
    box(pane, x + s * 1.492, 1.329, z + 0.493, 0.037, 0.902, 0.68)
    box(ivory, x + s * 1.52, 1.329, z + 0.493, 0.038, 0.892, 0.052)
    box(ivory, x + s * 1.509, 0.796, z + 0.493, 0.215, 0.092, 0.919)
    box(wood, x, 2.578, z + s * 0.709, 3.273, 0.158, 1.52, s * 0.333)
    const a = [x - 1.633, 2.92, z], b = [x + 1.633, 2.92, z]
    const c = [x + 1.633, 2.421, z + s * 1.436], d = [x - 1.633, 2.421, z + s * 1.436]
    face(shingles(red), a, s > 0 ? c : b, s > 0 ? b : c)
    face(shingles(red), a, s > 0 ? d : c, s > 0 ? c : d)
    face(timber('#518a83'), [x + 1.405 * s, 2.288, z - s * 1.23], [x + 1.405 * s, 2.831, z], [x + 1.405 * s, 2.288, z + s * 1.23])
    box(ivory, x, 2.305, z + s * 1.401, 3.29, 0.143, 0.13)
  }
  box(timber('#935436'), x, 2.916, z, 3.31, 0.156, 0.163)
  box(wood, x, 2.334, z, 2.772, 0.18, 2.37)
  box(ivory, x - 1.45, 1.04, z - 0.526, 0.126, 2.056, 0.958)
  box(enamel(teal), x - 1.53, 1.034, z - 0.526, 0.072, 1.925, 0.817)
  stamp('harbor', gold, x - 1.57, 1.449, z - 0.526, 0.538, 0.538, 0, -Math.PI / 2)
  block(steel, x - 1.603, 0.91, z - 0.197, 0.117, 0.177, 0.084, 0.04)
  box(wood, x - 1.659, 0.078, z - 0.52, 0.562, 0.156, 1.1)
  hoop(white, x - 0.569, 1.344, 4.197, 0.344, 0.085)
  for (const s of sides) {
    box(red, x - 0.569 + s * 0.336, 1.344, 4.191, 0.175, 0.179, 0.174)
    box(red, x - 0.569, 1.344 + s * 0.336, 4.191, 0.179, 0.175, 0.174)
  }
  for (const s of sides) {
    const cx = x + 0.474 + s * 0.417
    box(ink, cx, 0.25, 3.789, 0.69, 0.445, 0.59)
    for (let i = -2; i <= 2; i++) {
      box(wood, cx + i * 0.156, 0.507, 3.789, 0.12, 0.058, 0.626)
      box(timber('#cf925c'), cx + i * 0.156, 0.254, 3.467, 0.12, 0.49, 0.059)
    }
    for (const y of [0.066, 0.41]) box(wood, cx, y, 3.789, 0.783, 0.096, 0.725)
    tube(s < 0 ? red : gold, cx, 0.67, 3.789, 0.069, 0.154, 0.279, 0, 0, 0, 8)
    tube(ivory, cx, 0.678, 3.789, 0.112, 0.138, 0.092, 0, 0, 0, 8)
  }
  tube(wood, 53.2, 1.65, -12.3, 0.06, 0.08, 3.2)
  flag(53.2, 3.2, -12.3, -1.1, 0.62, teal)
}

// Both piers are one batch each, including the painted lane guides and pilings.
export function pier(east) {
  return tools => {
    const { box, tube, stripe, flag } = tools
    const s = east ? 1 : -1, z = east ? -2 : -2.5, depth = east ? 22.2 : 23.2
    box(wood, s * 37, -0.23, z, 34.4, 0.32, depth + 0.2)
    for (let i = 0; i < 68; i++) {
      box(decking(i % 4 ? '#ad8d68' : '#bc9a73'), s * (20.1 + i * 0.502), -0.052, z, 0.47, 0.12, depth)
    }
    box(wood, s * 19.9, 0.012, z, 0.34, 0.08, depth + 0.1)
    function piling(x, z) {
      tube(wood, s * x, -0.716, z, 0.205, 0.25, 3.076, 0, 0, 0, 9)
      tube(east ? teal : red, s * x, 0.701, z, 0.212, 0.22, 0.239, 0, 0, 0, 9)
      tube(ivory, s * x, 0.851, z, 0.217, 0.224, 0.116, 0, 0, 0, 9)
    }
    for (const x of [21, 27.6, 34.2, 40.8, 47.4, 53.6]) {
      piling(x, 8.9)
      piling(x, east ? -12.9 : -13.9)
    }
    for (const offset of [-3.6, 3.6]) piling(53.6, z + offset)
    if (east) {
      shack(tools)
      for (const side of sides) {
        for (let i = 0; i < 7; i++) stripe(ivory, 33.25 + 2.45 * i, 0.017, -2.8 + side * 2.25, 1.362, 0.092, -Math.PI / 2)
      }
    } else {
      for (const edge of [-2.4, 1.4]) stripe(ivory, -26.4, 0.017, edge, 9.2, 0.11, -Math.PI / 2)
      for (let i = -2; i <= 2; i++) stripe(ivory, -23.67 + 0.29 * Math.abs(i), 0.017, -0.5 + 0.492 * i, 0.185, 0.185, -Math.PI / 2, 0, Math.PI / 4)
      tube(wood, -53, 1.65, 8.2, 0.06, 0.08, 3.2)
      flag(-53, 3.2, 8.2, 1.1, 0.62, gold)
    }
  }
}
