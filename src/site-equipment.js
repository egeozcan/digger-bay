import { turnedShell } from './cargo.js'
import { bristles, enamel, metal, mineral, plate, rubber, timber } from './prop-material.js'

const ink = '#243f49', cream = '#fff2ce', gold = '#f2b33e', red = '#df503c', teal = '#168e94'
const steel = metal('#86979b'), iron = metal('#3c555e'), yellow = enamel(gold)
const sides = [-1, 1]
const front = side => side < 0 ? Math.PI : 0

export function washFrame({ block, box, tube, globe, beam, stripe, stamp }) {
  // Clear floor between the drains. The two curbs carry all the plumbing.
  block(plate('#559b9f'), 0, 0.016, 0, 5.19, 0.032, 4.46, 0.014)
  for (const s of sides) {
    const x = s * 2.95
    block(mineral('#889393'), x, 0.12, 0, 0.59, 0.24, 4.6, 0.052)
    box(iron, x, 0.246, 0, 0.38, 0.018, 4.1)
    block(enamel(teal), x, 2.45, 0, 0.45, 4.65, 0.59, 0.078)
    block(iron, x, 0.51, 0, 0.53, 0.58, 0.68, 0.047)
    box(yellow, x, 0.82, 0, 0.49, 0.09, 0.65)
    block(enamel('#246e79'), x, 2.33, 0, 0.53, 1.14, 0.73, 0.044)
    box(steel, s * 2.66, 4.12, 0, 0.81, 0.25, 0.28)
    tube(iron, s * 2.22, 0.135, 0, 0.14, 0.22, 0.21)
    tube(yellow, s * 2.22, 0.27, 0, 0.14, 0.14, 0.1)
    for (const f of sides) {
      // Bent feed lines, service hatch, pressure indicator and louvres.
      const z = f * 0.405
      beam(steel, [x, 2.85, z], [x, 4.11, z], 0.048)
      beam(steel, [x, 4.11, z], [x - s * 0.43, 4.54, z], 0.048)
      box(cream, x, 3.63, z, 0.17, 0.103, 0.14)
      box(ink, x, 2.35, f * 0.368, 0.402, 0.9, 0.037)
      stamp('gauge', cream, x, 2.58, f * 0.392, 0.295, 0.295, 0, front(f))
      stripe(red, x - 0.036, 2.615, f * 0.396, 0.126, 0.023, 0, front(f), -f * 0.76)
      for (let k = 0; k < 4; k++) stripe('#73adae', x, 2.02 + k * 0.08, f * 0.39, 0.28, 0.032, 0, front(f))
      box(yellow, x, 0.283, f * 1.8, 0.48, 0.063, 0.63)
      for (const k of [-1, 0, 1]) stripe(ink, x, 0.317, f * 1.8 + k * 0.175, 0.075, 0.5, -Math.PI / 2, 0, Math.PI / 2, 1.3)
    }
    stripe(ink, s * 1.84, 0.035, 0, 0.45, 3.75, -Math.PI / 2)
    for (let k = -8; k <= 8; k++) stripe(steel, s * 1.84, 0.039, k * 0.211, 0.398, 0.113, -Math.PI / 2)
    stripe(gold, s * 1.15, 0.036, 0, 0.097, 3.91, -Math.PI / 2)
    stripe(cream, 0, 0.036, s * 2, 4.95, 0.089, -Math.PI / 2)
  }
  block(enamel('#127e86'), 0, 4.78, 0, 6.54, 0.63, 0.91, 0.125)
  block(yellow, 0, 5.12, 0, 5.27, 0.155, 0.67, 0.053)
  tube(iron, 0, 4.95, 0, 0.625, 0.625, 0.98, Math.PI / 2, 0, 0, 28)
  for (const f of sides) {
    stamp('wash', '#27bfcc', 0, 4.95, f * 0.495, 1.19, 1.19, 0, front(f))
    for (const s of sides) {
      stripe('#0e5764', s * 1.69, 4.78, f * 0.459, 2.23, 0.359, 0, front(f))
      for (let k = 0; k < 3; k++) {
        stripe(k === 0 ? gold : cream, s * (0.879 + k * 0.328), 4.78, f * 0.464, 0.17, 0.238, 0, front(f), 0, -s * f * 0.82)
      }
      for (const [x, y, r] of [[2.03, 4.76, 0.095], [2.28, 4.82, 0.129], [2.57, 4.75, 0.072]]) {
        tube('#7ae2e3', s * x, y, f * 0.482, r, r, 0.072, Math.PI / 2, 0, 0, 10)
      }
    }
  }
  for (let i = -3; i <= 3; i++) {
    tube(steel, i * 0.64, 4.39, 0, 0.06, 0.104, 0.18, 0, 0, 0, 8)
    tube(gold, i * 0.64, 4.308, 0, 0.107, 0.094, 0.052, 0, 0, 0, 8)
  }
  for (const s of sides) {
    tube(iron, s * 2.94, 5.13, 0, 0.158, 0.19, 0.115)
    globe('#82f2de', s * 2.94, 5.24, 0, 0.146, 0.157, 0.146)
  }
}

// Scalloped cloth wheels on a single spindle. Twist successive rims in the
// direction of travel so the silhouette also changes when the brushes spin.
export function washRoller(horizontal) {
  return ({ shape, tube }) => {
    const count = horizontal ? 11 : 10, step = horizontal ? 0.36 : 0.35
    const radius = horizontal ? 0.32 : 0.4, angle = horizontal ? Math.PI / 2 : 0
    const center = horizontal ? 0 : 2.19, length = step * count
    tube(steel, 0, center, 0, 0.082, 0.082, horizontal ? 4.52 : 4.13, 0, 0, angle)
    const profile = [[0.08, -length / 2, ink], [radius * 0.72, -length / 2, '#c89762']]
    for (let i = 0; i < count; i++) {
      const y = i * step - length / 2, blue = i % 2, shade = blue ? '#157f91' : '#c89762'
      profile.push([radius, y + 0.041, blue ? '#3dbdc6' : '#f8db9b'],
        [radius * 1.02, y + step - 0.042, blue ? '#51dcea' : '#fff3d4'], [radius * 0.68, y + step, shade])
    }
    profile.push([0.08, length / 2, ink])
    const roller = turnedShell(profile, 16)
    const { position } = roller.attributes
    for (let i = 0; i < position.count; i++) {
      const slice = Math.floor(i / profile.length), y = position.getY(i)
      const phase = slice * Math.PI / 8 + y * 0.38
      const r = profile[i % profile.length][0] * (slice % 2 ? 0.937 : 1)
      position.setXYZ(i, r * Math.sin(phase), y + 0.022 * Math.sin(phase * 4 + y), r * Math.cos(phase))
    }
    roller.computeVertexNormals()
    shape(roller, bristles('#ffffff'), 0, center, 0, 1, 1, 1, 0, 0, angle)
    roller.dispose()
    for (const s of sides) {
      const end = s * (length / 2 + 0.043)
      tube(iron, horizontal ? end : 0, horizontal ? 0 : center + end, 0, 0.164, 0.164, 0.09, 0, 0, angle)
    }
  }
}

export function weighbridge({ block, box, tube, stripe, stamp, globe }) {
  for (const side of sides) {
    block(yellow, side * 2.28, 0.07, 0, 0.28, 0.14, 5.2, 0.029)
    for (let k = -4; k <= 4; k++) stripe(ink, side * 2.28, 0.144, k * 0.539, 0.221, 0.231, -Math.PI / 2, 0, Math.PI / 2, 0.63)
  }
  const x = 2.95
  block(mineral('#899699'), x, 0.13, 0, 0.88, 0.26, 0.96, 0.052)
  block(iron, x, 1.35, 0, 0.5, 2.45, 0.44, 0.055)
  for (const y of [0.39, 2.33]) block(yellow, x, y, 0, 0.58, 0.18, 0.54, 0.03)
  tube(ink, x, 3.15, 0, 0.763, 0.763, 0.434, Math.PI / 2, 0, 0, 32)
  tube(enamel(red), x, 3.15, 0, 0.694, 0.694, 0.493, Math.PI / 2, 0, 0, 32)
  for (const s of sides) {
    const yaw = front(s)
    stamp('gauge', cream, x, 3.15, s * 0.249, 1.238, 1.238, 0, yaw)
    // The tick colours indicate an empty or heavily laden machine.
    for (const i of [0, 1, 2, 18, 19, 20]) {
      const angle = Math.PI * (1.25 - i * 1.5 / 20)
      stripe(i > 10 ? red : teal, x + Math.cos(angle) * 0.505, 3.15 + Math.sin(angle) * 0.505,
        s * 0.252, 0.139, 0.048, 0, yaw, s * angle)
    }
    block(enamel(teal), x, 1.36, s * 0.228, 0.367, 1.51, 0.047, 0.02)
    stamp('power', gold, x, 1.83, s * 0.256, 0.257, 0.244, 0, yaw)
    for (let k = 0; k < 5; k++) stripe(ink, x, 0.77 + k * 0.118, s * 0.254, 0.247, 0.055, 0, yaw)
    for (const side of sides) tube(iron, x + side * 0.325, 0.277, s * 0.336, 0.049, 0.05, 0.045, 0, 0, 0, 6)
  }
  tube(steel, x, 4.038, 0, 0.054, 0.068, 0.389)
  tube(ink, x, 4.193, 0, 0.205, 0.179, 0.113)
  globe(gold, x, 4.346, 0, 0.166, 0.195, 0.166)
}

export function scaleDeck({ block, box, stripe, tube }) {
  block(iron, 0, 0.058, 0, 4.15, 0.116, 4.9, 0.04)
  for (let i = -3; i <= 3; i++) {
    const z = i * 0.676
    box(plate(i % 2 ? '#829597' : '#7b9095'), 0, 0.121, z, 3.97, 0.024, 0.653)
    for (const s of sides) tube(iron, s * 1.867, 0.136, z, 0.048, 0.045, 0.01, 0, 0, 0, 6)
  }
  for (const s of sides) {
    stripe(cream, s * 1.5, 0.136, 0, 0.072, 4.69, -Math.PI / 2)
    for (const f of sides) stripe(gold, s * 0.209, 0.137, f * 1.946, 0.521, 0.118, -Math.PI / 2, 0, s * f * 0.55)
  }
}

export function gateHouse({ block, box, tube, stripe, stamp }) {
  block(mineral('#88908a'), -2.55, 0.12, 0, 0.88, 0.24, 0.86, 0.045)
  block(iron, -2.55, 0.304, 0, 0.623, 0.176, 0.642, 0.03)
  block(yellow, -2.55, 0.888, 0, 0.558, 1.17, 0.554, 0.049)
  block(iron, -2.55, 1.475, 0, 0.643, 0.166, 0.645, 0.046)
  tube(ink, -2.55, 1.596, 0, 0.192, 0.22, 0.099)
  tube('#a7552d', -2.55, 1.697, 0, 0.149, 0.159, 0.17)
  tube(iron, -2.55, 1.16, 0, 0.194, 0.194, 0.64, Math.PI / 2)
  tube(steel, 2.55, 0.541, 0, 0.093, 0.113, 1.061)
  box(yellow, 2.55, 1.051, 0, 0.275, 0.085, 0.251)
  for (const s of sides) {
    // Pivot bushing, service door and the rubber jaw of the far catch.
    tube(yellow, -2.55, 1.16, s * 0.337, 0.131, 0.131, 0.063, Math.PI / 2)
    tube(iron, -2.55, 1.16, s * 0.378, 0.071, 0.071, 0.039, Math.PI / 2, 0, 0, 6)
    box(iron, -2.55, 0.664, s * 0.28, 0.407, 0.503, 0.03)
    stamp('power', gold, -2.55, 0.731, s * 0.298, 0.26, 0.252, 0, front(s))
    for (let k = 0; k < 2; k++) stripe(steel, -2.55, 0.48 + 0.073 * k, s * 0.298, 0.301, 0.034, 0, front(s))
    box(rubber(ink), 2.55, 1.112, s * 0.099, 0.243, 0.114, 0.047)
    block(mineral('#8a928e'), s * 3.35, 0.1, 0, 1.35, 0.2, 0.54, 0.04)
    tube(iron, s * 3.75, 0.251, 0, 0.173, 0.184, 0.13)
    tube(enamel(red), s * 3.75, 0.581, 0, 0.11, 0.12, 0.729)
    tube(cream, s * 3.75, 0.683, 0, 0.116, 0.119, 0.167)
    tube(ink, s * 3.75, 0.938, 0, 0.098, 0.124, 0.071)
  }
}

export function gateArm({ block, stripe, box }) {
  block(iron, -0.461, 0, 0, 0.917, 0.204, 0.213, 0.04)
  box(yellow, -0.778, 0, 0, 0.149, 0.218, 0.23)
  block(enamel(cream), 2.613, 0, 0, 5.093, 0.176, 0.125, 0.02)
  for (const s of sides) {
    for (let i = 0; i < 7; i++) stripe(red, 0.56 + i * 0.683, 0, s * 0.066, 0.363, 0.163, 0, front(s), 0, -s * 0.42)
  }
  box(ink, 5.11, 0, 0, 0.132, 0.191, 0.139)
}

export function boostArch({ box, block, tube, flag, stripe, stamp }) {
  // Match the smooth boost profile along local Z. Markings use the same
  // pitch as their plank, including on the approach from the other side.
  const length = 3.1, step = length / 7
  function height(z) {
    const u = 1 - Math.abs(z) / length
    return 0.56 * u * u * (3 - 2 * u)
  }
  for (let i = -7; i < 7; i++) {
    const z = (i + 0.5) * step
    const a = height(i * step), b = height((i + 1) * step), h = (a + b) / 2
    const pitch = Math.atan2(a - b, step), depth = Math.hypot(step, a - b)
    const top = h + 0.031 * Math.cos(pitch), center = z + 0.031 * Math.sin(pitch)
    box(timber('#8b593b'), 0, h * 0.45, z, 4.3, h * 0.9, step * 0.98)
    box(timber(i % 2 ? '#c08a53' : '#dfa870'), 0, h, z, 4.36, 0.055, depth + 0.009, pitch)
    for (const s of sides) {
      box(enamel(red), s * 2.16, h + 0.079, z, 0.14, 0.14, depth, pitch)
      stripe(cream, s * 1.83, top, center, 0.096, depth * 0.97, pitch - Math.PI / 2)
      if (Math.abs(z) > 0.5 && Math.abs(z) < 1.9) {
        stripe(enamel(red), s * 0.512, top, center, 1.057, 0.166, pitch - Math.PI / 2, 0, -s * Math.sign(z) * 0.2)
      }
    }
  }
  for (const s of sides) {
    const x = s * 2.48
    block(iron, x, 0.15, 0, 0.56, 0.3, 0.82, 0.049)
    block(enamel(red), x, 2.36, 0, 0.365, 4.66, 0.4, 0.039)
    box(iron, x, 0.51, 0, 0.409, 0.47, 0.459)
    for (const y of [0.77, 3.59]) box(yellow, x, y, 0, 0.419, 0.115, 0.471)
    for (const y of [1.32, 2.62]) box(cream, x, y, 0, 0.384, 0.39, 0.419)
    box(enamel(red), 2.17 * s, 4.06, 0, 0.239, 1.15, 0.295, 0, 0, s * Math.PI / 4)
    tube(steel, x, 5.388, 0, 0.033, 0.051, 0.93, 0, 0, 0, 7)
    flag(x, 5.79, 0, -s * 0.864, 0.543, red)
  }
  block(iron, 0, 4.68, 0, 5.51, 0.638, 0.482, 0.095)
  block(yellow, 0, 4.692, 0, 1.25, 0.884, 0.59, 0.098)
  for (const f of sides) {
    stamp('boost', gold, 0, 4.69, f * 0.299, 0.87, 0.65, 0, front(f), Math.PI / 2)
    for (let i = 0; i < 8; i++) for (const s of sides) {
      stripe(cream, s * (0.798 + i * 0.241), 4.68 + (i % 2 ? 0.119 : -0.119), f * 0.245, 0.242, 0.239, 0, front(f))
    }
  }
}

export function alpineArch({ box, block, tube, flag, stripe }) {
  const wood = timber('#895238')
  for (const s of sides) {
    const x = s * 2.65
    block(mineral('#7a7d78'), x, 0.197, 0, 0.68, 0.394, 0.68, 0.048)
    box(wood, x, 2.45, 0, 0.36, 4.4, 0.36)
    for (const y of [0.46, 3.06, 4.07]) box(iron, x, y, 0, 0.402, 0.137, 0.402)
    box(timber('#af774c'), 2.08 * s, 3.82, 0, 0.21, 1.73, 0.24, 0, 0, s * 0.73)
    box(enamel(red), x, 2.33, 0, 0.385, 0.94, 0.385)
    for (const f of sides) {
      for (const y of [1.946, 2.713]) stripe(cream, x, y, f * 0.196, 0.38, 0.054, 0, front(f))
      stripe(cream, x, 2.33, f * 0.197, 0.198, 0.198, 0, front(f), Math.PI / 4)
    }
    tube(steel, x, 5.362, 0, 0.04, 0.044, 0.83, 0, 0, 0, 7)
    flag(x, 5.7, 0, -s * 0.756, 0.44, red)
    box(wood, 0, 4.85, s * 0.29, 6.5, 0.173, 0.673, s * 0.315)
    block(mineral('#f7fcff'), 0, 4.984, s * 0.31, 6.59, 0.185, 0.717, 0.086, s * 0.315)
  }
  box(wood, 0, 4.55, 0, 6.2, 0.39, 0.46)
  for (const x of [-1.25, 0, 1.25]) {
    box(iron, x, 4.55, 0, 0.224, 0.435, 0.494)
    tube(yellow, x, 4.55, 0, 0.067, 0.067, 0.533, Math.PI / 2, 0, 0, 6)
  }
  for (const x of [-2.5, -1.875, -0.625, 0.625, 1.875, 2.5]) {
    for (const f of sides) stripe(gold, x, 4.55, f * 0.235, 0.143, 0.143, 0, front(f), Math.PI / 4)
  }
}

export function cowbell({ block, tube, shell, globe }) {
  block(enamel(red), 0, -0.143, 0, 0.164, 0.332, 0.086, 0.024)
  tube(iron, 0, -0.34, 0, 0.107, 0.118, 0.249, 0, 0, 0, 8)
  tube(iron, 0, -0.594, 0, 0.035, 0.04, 0.454, 0, 0, 0, 6)
  shell(metal(gold), [
    [0, -0.5, ink], [0.141, -0.562, '#7b471e'], [0.28, -0.799, '#794624'],
    [0.343, -0.799, '#fdce6e'], [0.352, -0.756, gold], [0.286, -0.723, '#ffdc7f'],
    [0.223, -0.601, '#b5712b'], [0.203, -0.428, gold], [0.168, -0.38, '#ffc859'],
    [0.178, -0.342, '#a1561b'], [0.104, -0.288, '#ffdc8d'], [0, -0.288, gold],
  ], 12)
  globe(iron, 0, -0.829, 0, 0.093, 0.102, 0.093)
}

export function barricade({ box, block, tube, stripe, globe }) {
  block(enamel(cream), 0, 0.741, 0, 2.522, 0.39, 0.155, 0.032)
  box(iron, 0, 0.493, 0, 1.902, 0.083, 0.073)
  for (const f of sides) {
    for (let i = -2; i <= 2; i++) {
      stripe(red, i * 0.469, 0.74, f * 0.081, 0.241, 0.334, 0, front(f), 0, 0.991)
    }
  }
  for (const s of sides) {
    const x = s * 0.919
    block(rubber('#415056'), x, 0.095, 0, 0.372, 0.19, 0.686, 0.044)
    box(steel, x, 0.56, 0, 0.124, 0.88, 0.14)
    box(iron, x, 0.949, 0, 0.222, 0.058, 0.187)
    tube(iron, x, 1.004, 0, 0.122, 0.135, 0.086, 0, 0, 0, 8)
    globe('#ff9f21', x, 1.074, 0, 0.107, 0.149, 0.107)
    for (const f of sides) {
      box(yellow, x, 0.197, f * 0.214, 0.236, 0.028, 0.069)
      tube(iron, x, 0.274, f * 0.102, 0.03, 0.03, 0.307, -f * 0.633, 0, 0, 6)
    }
    tube(iron, x, 0.741, 0, 0.041, 0.041, 0.182, Math.PI / 2, 0, 0, 6)
  }
}
