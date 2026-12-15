import { CanvasTexture, SRGBColorSpace } from 'three'
import { sites } from './game.js'
import { yard } from './crew-site.js'

// Draw in world coordinates so the paving, loading bays and dirt trails meet the job sites.
export function paintLevelGround(id, uvSize) {
  const size = 180
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2048
  const ctx = canvas.getContext('2d')
  // An opaque mask protects paved, planted and submerged surfaces from soil detail.
  const mask = document.createElement('canvas')
  mask.width = mask.height = 512
  const cover = mask.getContext('2d')
  cover.fillRect(0, 0, mask.width, mask.height)
  cover.scale(mask.width / size, mask.height / size)
  cover.translate(size / 2, size / 2)
  cover.globalCompositeOperation = 'destination-out'
  ctx.scale(canvas.width / size, canvas.height / size)
  ctx.translate(size / 2, size / 2)
  let seed = 12091
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  function rect(color, x, z, w, d) {
    ctx.fillStyle = color
    ctx.fillRect(x, z, w, d)
  }
  function oval(color, x, z, rx, rz, angle = 0, soil = false) {
    ctx.fillStyle = color
    const shape = new Path2D()
    shape.ellipse(x, z, rx, rz, angle, 0, Math.PI * 2)
    ctx.fill(shape)
    if (soil) cover.fill(shape)
  }
  function path(color, width, points, soil = false) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const line = new Path2D()
    line.moveTo(...points[0])
    for (const point of points.slice(1)) line.lineTo(...point)
    ctx.stroke(line)
    if (soil) {
      cover.lineWidth = width
      cover.lineJoin = cover.lineCap = 'round'
      cover.stroke(line)
    }
  }
  function boardwalk(x, z, w, d) {
    cover.save()
    cover.globalCompositeOperation = 'source-over'
    cover.fillRect(x, z, w, d)
    cover.restore()
    rect('#94684e', x, z, w, d)
    for (let board = x; board < x + w; board += 0.56) {
      rect(random() > 0.5 ? '#c88f65' : '#d09c71', board, z, 0.52, d)
    }
    for (const edge of [z, z + d - 0.18]) rect('#e2b685', x, edge, w, 0.18)
  }
  if (id === 'sandpit') {
    rect('#52b6bd', -90, -90, size, size)
    for (let i = 0; i < 950; i++) {
      oval('#89d5d0', random() * 172 - 86, random() * 172 - 86, 0.3 + random() * 1.6, 0.075)
    }
    for (const [radius, color] of [[1.06, '#9edfd1'], [1.035, '#f8ead2'], [1, '#e8c392']]) {
      oval(color, 2, -9, 60 * radius, 47 * radius, -0.05, radius === 1)
    }
    // Draw beach sand tracks BEFORE the timber boardwalks so planks stay crisp and clean
    path('#e2b982', 5.2, [[-34, -22], [-22, -34], [0, -38], [26, -35], [40, -22], [44, 4]])
    path('#e2b982', 4.6, [[-26, -14], [-11, -19], [0, -19], [14, -18], [24, -12], [28, 4]])
    path('#e2b982', 3.8, [[-24, 3], [-11, 1], [-1, -3], [9, -3], [18, 1]])
    boardwalk(-58, -26, 36, 54)
    boardwalk(-58, 16, 118, 14)
    boardwalk(18, -36, 42, 64)
    // Seaside promenade apron
    boardwalk(16, -42, 26, 14)
    // Carousel circular timber plaza on the east boardwalk
    oval('#9e6c4b', 28.5, -5.5, 4.4, 4.4)
    oval('#d9aa76', 28.5, -5.5, 4.0, 4.0)
  } else if (id === 'pond') {
    rect('#95ac73', -90, -90, size, size)
    for (const [x, z, rx, rz, rot] of [[-65, 0, 14, 42, 0.05], [8, 46, 56, 15, -0.08], [72, -4, 16, 42, 0.16], [-56, -56, 22, 14, 0.12], [58, -52, 22, 14, -0.16]]) {
      for (const [scale, color] of [[1.09, '#b8c781'], [1.04, '#78996b'], [1, '#78b8af'], [0.83, '#67afa9']]) {
        oval(color, x, z, rx * scale, rz * scale, rot)
      }
    }
    const trail = [[-18, -12], [-9, -7], [-4, -4], [2, 1], [6, 6], [12, 12], [14, 21]]
    path('#b7b583', 5.7, trail)
    path('#c7b28c', 4.7, trail, true)
    // Expanded east meadow loop & south marsh causeway
    const meadow = [[12, 6], [24, 6], [38, 10], [46, -4], [40, -24], [28, -42], [2, -46], [-26, -42], [-42, -24], [-42, 4], [-34, 18], [-16, 18]]
    path('#b5b382', 5.8, meadow)
    path('#cbb78e', 4.6, meadow, true)
    const innerLoop = [[12, 6], [22, 6], [26, -2], [22, -10], [12, -12], [10, -21], [-4, -22], [-12, -16], [-12, -10]]
    path('#b5b382', 5.0, innerLoop)
    path('#cbb78e', 3.9, innerLoop, true)
    // Glistening shallow marsh puddles
    for (const [px, pz, r] of [[21.5, 2.5, 2.5], [23, -7.5, 2.2], [1, -20.5, 2.6]]) {
      oval('#789b6d', px, pz, r * 1.18, r * 1.05, 0.3)
      oval('#69b6b0', px, pz, r, r * 0.88, 0.3)
      oval('#96dbd4', px - 0.35, pz - 0.25, r * 0.42, r * 0.24, -0.4)
    }
    oval('#c6b28a', sites.pond.x, sites.pond.z, 3.2, 2.85, 0.4, true)
  } else if (id === 'road') {
    rect('#b4b1a3', -90, -90, size, size)
    for (const z of [-42, -17, 22]) {
      rect('#626e73', -90, z - 3.4, size, 6.8)
      for (let x = -86; x < 87; x += 4) rect('#eac576', x, z, 1.95, 0.14)
    }
    for (const x of [-42, -21, 20, 46]) {
      rect('#6b7678', x - 2.8, -90, 5.6, size)
      for (let z = -86; z < 87; z += 4) rect('#f1d38b', x, z, 0.13, 1.87)
    }
    // Expanded South Town Square cobblestone plaza
    rect('#cdc4b0', -36, -38, 72, 17.5)
    rect('#dcd3be', -34.5, -36.5, 69, 14.5)
    for (let x = -32; x <= 32; x += 2.8) rect('#c2b8a3', x, -36.5, 0.08, 14.5)
    for (let z = -35; z <= -23; z += 2.4) rect('#c2b8a3', -34.5, z, 69, 0.08)
    oval('#b8b09d', 0, -25.5, 5.5, 5.5)
    oval('#dcd4c1', 0, -25.5, 4.9, 4.9)
    // Expanded East service yard concrete pad with wash & weighbridge bays
    rect('#969d9b', 22.8, -14, 20.4, 32.5)
    for (let z = -12; z <= 16; z += 4) rect('#868d8c', 22.8, z, 20.4, 0.07)
    path('#edd07d', 0.22, [[22.5, -10], [27.5, -10], [27.5, 13], [22.5, 13]])
    // West city park courtyard & wide parking plaza
    rect('#a5b390', -38.5, -12, 14, 28)
    rect('#cfc8b6', -36.5, -10, 10, 24)
    for (let z = -8; z <= 10; z += 3.6) path('#ece4cf', 0.12, [[-35.5, z], [-30.5, z]])
    const x = sites.road[0].x
    rect('#baa990', x - 2.4, -14, 4.8, 33)
    const begin = sites.road[0].z - 1.65, end = sites.road.at(-1).z + 1.65
    cover.fillRect(x - 2.4, begin, 4.8, end - begin)
    for (const [from, to] of [[-17, begin], [end, 22]]) {
      rect('#59696f', x - 1.64, from, 3.28, to - from)
      for (const side of [-1, 1]) rect('#eee0bd', x + side * 1.42 - 0.04, from, 0.08, to - from)
      for (let z = from + 0.6; z < to - 1.1; z += 3.3) rect('#edc464', x - 0.05, z, 0.1, 1.23)
    }
    for (const z of [-12.5, 17.3]) {
      for (let stripe = -3; stripe <= 3; stripe++) rect('#f2e7d0', x + stripe * 0.46 - 0.14, z, 0.28, 1.35)
    }
    for (const z of [-20.4, 25.4]) {
      rect('#d3c8b7', -86, z, 172, 0.26)
      for (let x = -84; x < 86; x += 2.8) rect('#a6a296', x, z + 0.26, 0.045, 1.48)
    }
    for (const [x, z] of [[4, 5], [-9, -6.5], [6.9, 12], [-31, 2], [35, -4]]) {
      oval('#95948b', x, z, 0.59, 0.59)
      oval('#787b76', x, z, 0.46, 0.46)
      for (let j = -2; j <= 2; j++) rect('#a4a69a', x - 0.27, z + 0.12 * j, 0.54, 0.035)
    }
    for (let z = -7; z < 13; z += 3.3) {
      path('#ece4cf', 0.12, [[9, z], [13.6, z], [13.6, z + 2.6]])
    }
  } else if (id === 'depot') {
    rect('#95aa7c', -90, -90, size, size)
    rect('#a5a7a4', -56, -48, 112, 74.5)
    for (let i = -56; i < 56; i += 5.6) {
      rect('#919797', i, -48, 0.05, 74.5)
    }
    for (let i = -48; i < 26.5; i += 5.6) {
      rect('#929898', -56, i, 112, 0.05)
    }
    // South service taxiway & wide East/West cargo staging aprons
    rect('#757f82', -48, -26.5, 96, 7.6)
    rect('#757f82', -48, -42, 96, 7.2)
    path('#f5c64c', 0.22, [[-44, 18], [-44, -38.5], [44, -38.5], [44, 18]])
    path('#f5c64c', 0.22, [[-24.5, 14], [-24.5, -22.5], [19, -22.5], [19, -12]])
    rect('#525f69', -90, 26, size, 8)
    for (const z of [26.3, 33.65]) rect('#f4eed7', -90, z, size, 0.13)
    for (let x = -84; x < 87; x += 6) rect('#f8ebd3', x, 29.87, 2.8, 0.26)
    for (const x of [-68, 64]) for (let z = 26.9; z < 33.5; z += 0.8) rect('#f1eddb', x, z, 3, 0.44)
    const taxi = [[-44, -9], [-22, -9], [-12, -9], [-8, -7], [-5, -4], [6, -4], [10, 0], [10, 17], [17, 24], [17, 27]]
    path('#656b64', 0.38, taxi)
    path('#f5c64c', 0.19, taxi)
    for (let i = 0; i < 10; i++) path('#e4b85b', 0.18, [[-16 + i, 12.5], [-14.5 + i, 15]])
    for (const x of [-72, 60]) {
      ctx.save()
      ctx.translate(x, 30)
      ctx.rotate(x < 0 ? Math.PI / 2 : -Math.PI / 2)
      ctx.fillStyle = '#edead6'
      ctx.font = 'bold 2px monospace'
      ctx.textAlign = 'center'
      ctx.fillText(x < 0 ? '09' : '27', 0, 0.7)
      ctx.restore()
    }
  } else if (id === 'firehouse') {
    rect('#a3a96a', -90, -90, size, size)
    for (let i = 0; i < 1500; i++) {
      const tint = ['#d9823a', '#c8573a', '#e7b04a', '#b39a57'][i % 4]
      oval(tint, random() * 172 - 86, random() * 172 - 86, 0.1 + random() * 0.26, 0.07 + random() * 0.1, random() * 3)
    }
    // Village green, the hill lawn and the duck pond beside the drill baskets.
    oval('#98ab66', -8, 32, 16, 6.8)
    oval('#a6b672', -8, 32, 13, 5.2)
    oval('#8e9e5c', -40, 26, 12, 9.5, 0.3)
    oval('#9bad67', -40, 26, 8.5, 6.5, 0.3)
    for (const [scale, color] of [[1.12, '#b9a678'], [1.05, '#7f9a66'], [1, '#6fb2ae'], [0.78, '#62a8a5']]) {
      oval(color, 11, 39.5, 6.5 * scale, 2.9 * scale, 0.05)
    }
    oval('#9ad8d1', 9.6, 39, 2.2, 0.6, 0.1)
    // Warm tarmac streets with pale curbs and a dashed centre line.
    const streets = [
      [[14, -13], [14, 25]],
      [[-16, 25], [30, 25]],
      [[-16, 18], [-16, 25]],
      [[2, 18], [2, 25]],
      [[8, 2], [14, 2]],
    ]
    for (const line of streets) path('#ddd2bd', 7.2, line)
    for (const line of streets) path('#7f7a73', 6.2, line)
    for (let z = -11; z < 16; z += 3) rect('#f1d38b', 13.93, z, 0.14, 1.5)
    for (let x = -12; x < 29; x += 3) if (Math.abs(x - 14) > 4) rect('#f1d38b', x, 24.93, 1.5, 0.14)
    for (let x = 11.4; x < 16.8; x += 0.9) rect('#f2e7d0', x, 17.6, 0.45, 2)
    // The construction yard is packed earth, edged with a gravel strip.
    const { minX, maxX, minZ, maxZ } = yard
    cover.fillRect(minX, minZ, maxX - minX, maxZ - minZ)
    rect('#a99173', minX - 0.6, minZ - 0.6, maxX - minX + 1.2, maxZ - minZ + 1.2)
    rect('#b99b74', minX, minZ, maxX - minX, maxZ - minZ)
    for (let i = 0; i < 260; i++) {
      oval(i % 2 ? '#a88a66' : '#c7ab83', minX + random() * (maxX - minX), minZ + random() * (maxZ - minZ), 0.2 + random() * 0.9, 0.1 + random() * 0.4, random() * 3)
    }
  } else {
    rect('#91a184', -90, -90, size, size)
    const { destination } = sites.bridge
    const haulRoad = [[-82, -24], [-52, -22], [-30, -11], [-19, -10], [-12, -5], [-9, 1],
      [-5, destination.z], [10, destination.z], [18, 7], [28, 16], [44, 21], [82, 26]]
    path('#a6aa8e', 6.8, haulRoad)
    path('#bbb09b', 5.2, haulRoad, true)
    // Expanded East Alpine Overlook loop & broad South Snow Clearing trail
    const passLoop = [[12, 4], [24, 3], [44, 2], [46, -16], [34, -36], [8, -42], [-24, -40], [-40, -28], [-38, -10], [-15, -10]]
    path('#a6aa8e', 6.0, passLoop)
    path('#c2b7a2', 4.6, passLoop, true)
    const innerLoop = [[28, 2], [27, -7], [18, -14], [12, -20], [-6, -21], [-16, -18], [-15, -10]]
    path('#a6aa8e', 5.0, innerLoop)
    path('#c2b7a2', 3.8, innerLoop, true)
    oval('#dde6e2', 2, -26, 28, 13, -0.06)
    oval('#eef2ea', 2, -26, 24, 10.5, -0.06)
    for (const [x, z, rx, rz] of [[-38, 22, 14, 5], [44, 14, 11, 4.5], [16, 32, 15, 4], [-10, -48, 18, 5.5], [34, -36, 12, 4.5]]) {
      oval('#d4dfd7', x, z, rx, rz, -0.3)
      oval('#e8ece2', x + 0.2, z - 0.15, rx * 0.88, rz * 0.82, -0.3)
    }
  }
  if (id === 'pond') {
    const bank = [[-11, -13], [-14.7, -9], [-15.4, 2], [-14.6, 12], [-9, 17.5], [-2, 18.5], [6.8, 18.7]]
    path('#a6ae7c', 4.8, bank)
    path('#c9b991', 3.7, bank, true)
    boardwalk(2.4, 16.9, 6.9, 4.3)
  } else if (id === 'depot') {
    const lane = [[-13.7, -14.5], [-16.5, -7], [-16.5, 12], [-13.7, 16], [-7.3, 20.7], [10, 20.7]]
    path('#8c9594', 4.8, lane)
    path('#ddbd66', 0.18, lane)
    for (const z of [-12.8, 16]) {
      path('#f0d7a1', 0.15, [[-15.5, z-1.6], [-17, z-1.6], [-17, z+1.6], [-15.5, z+1.6]])
    }
  } else if (id === 'bridge') {
    path('#bbb09b', 4.2, [[14, 6], [14.9, 12], [10.5, 16.5], [0, 15.8], [-7, 17]], true)
  } else if (id === 'road') {
    path('#748080', 4.6, [[20, 17.8], [16, 18.8], [-16.5, 18.8], [-21, 17]])
  }
  // Faded wheel paths lead between the work areas. All marks live in the
  // surface map so an excavation cuts through them along with the ground.
  const routes = {
    sandpit: ['M-16 -9 Q-8 -7 -3 -3 T8 -3 Q12 -2 17 4', 'M-14 3 Q-7 1 -6 6 T-8 15'],
    pond: ['M-17 -12 Q-8 -7 -4 -4 T5 4 Q10 12 13 16', 'M-12 9 Q-7 6 -4 5'],
    road: ['M-15 -8 Q-9 -6 -5 -5 L-5 -2', 'M8 13 Q2 9 -3 9'],
    depot: ['M-13 9 Q-6 7 -6 3 Q-6 -4 1 -4 L12 -4'],
    bridge: ['M-21 -10 Q-14 -7 -10 -3 T-2 3.7 L10 3.7 Q17 4 22 12'],
    firehouse: ['M5.5 5.5 Q0 4 -3 3 T-9 2', 'M0.5 15 Q-1 12 -4 10 T-7 8', 'M-18.5 14 Q-15 11 -12 9', 'M-1 1 Q4 -2 9 2'],
  }
  ctx.lineCap = 'round'
  for (const route of routes[id]) {
    const track = new Path2D(route)
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(0.52 * side, -0.5 * side)
      ctx.lineWidth = 0.34
      ctx.strokeStyle = 'rgba(107,83,60,.095)'
      ctx.stroke(track)
      ctx.lineWidth = 0.32
      ctx.lineCap = 'butt'
      ctx.setLineDash([0.075, 0.24])
      ctx.strokeStyle = 'rgba(96,77,59,.15)'
      ctx.stroke(track)
      ctx.restore()
    }
  }
  for (let i = 0; i < 650; i++) {
    const x = (random() - 0.5) * 168, z = (random() - 0.5) * 168, r = 1.2 + random() * 5.2
    const wash = ctx.createRadialGradient(x, z, 0.06, x, z, r)
    wash.addColorStop(0, i % 2 ? 'rgba(124,104,75,.13)' : 'rgba(255,235,195,.21)')
    wash.addColorStop(1, 'rgba(165,157,122,0)')
    rect(wash, x - r, z - r, r * 2, r * 2)
  }
  // Fine aggregate ties the painted lanes and bare earth into the same surface.
  for (let i = 0; i < 85000; i++) {
    const x = (random() - 0.5) * 176, z = (random() - 0.5) * 176
    const grain = 0.025 + random() ** 3 * 0.11
    rect(i % 3 ? 'rgba(63,57,49,.12)' : 'rgba(255,244,215,.26)', x, z, grain * 1.4, grain)
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalCompositeOperation = 'destination-out'
  ctx.globalAlpha = 0.65
  ctx.drawImage(mask, 0, 0, canvas.width, canvas.height)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  map.repeat.setScalar(uvSize / size)
  map.offset.setScalar((1 - uvSize / size) / 2)
  return map
}
