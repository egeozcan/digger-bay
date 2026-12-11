import { CanvasTexture, SRGBColorSpace } from 'three'
import { sites } from './game.js'

// Draw in world coordinates so the paving, loading bays and dirt trails meet the job sites.
export function paintLevelGround(id, uvSize) {
  const size = 96
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1536
  const ctx = canvas.getContext('2d')
  // An opaque mask protects paved, planted and submerged surfaces from soil detail.
  const mask = document.createElement('canvas')
  mask.width = mask.height = 384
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
    for (let board = x; board < x + w; board += 0.47) {
      rect(random() > 0.5 ? '#c88f65' : '#d09c71', board, z, 0.435, d)
    }
    for (const edge of [z, z + d - 0.15]) rect('#e2b685', x, edge, w, 0.15)
  }
  if (id === 'sandpit') {
    rect('#52b6bd', -48, -48, size, size)
    for (let i = 0; i < 490; i++) {
      oval('#89d5d0', random() * 91 - 45.5, random() * 91 - 45.5, 0.2 + random() * 1.2, 0.055)
    }
    for (const [radius, color] of [[1.06, '#9edfd1'], [1.035, '#f8ead2'], [1, '#e8c392']]) {
      oval(color, 1, 1, 26 * radius, 27 * radius, -0.15, radius === 1)
    }
    boardwalk(-41, -11, 24, 23)
    boardwalk(-24, 16, 50, 8)
    boardwalk(16, -14, 14, 30)
    path('#e2b982', 3.8, [[-19, 3], [-11, 1], [-1, -3], [9, -3], [18, 1]])
  } else if (id === 'pond') {
    rect('#95ac73', -48, -48, size, size)
    for (const [x, z, rx, rz, rot] of [[-28, 1, 10, 23, 0.05], [11, 29, 27, 8, -0.12], [30, -7, 9, 21, 0.35]]) {
      for (const [scale, color] of [[1.09, '#b8c781'], [1.04, '#78996b'], [1, '#78b8af'], [0.83, '#67afa9']]) {
        oval(color, x, z, rx * scale, rz * scale, rot)
      }
    }
    const trail = [[-18, -12], [-9, -7], [-4, -4], [2, 1], [6, 6], [12, 12], [14, 21]]
    path('#b7b583', 5.7, trail)
    path('#c7b28c', 4.7, trail, true)
    oval('#c6b28a', sites.pond.x, sites.pond.z, 3.2, 2.85, 0.4, true)
  } else if (id === 'road') {
    rect('#b4b1a3', -48, -48, size, size)
    for (const z of [-17, 22]) {
      rect('#626e73', -48, z - 3.4, 96, 6.8)
      for (let x = -46; x < 47; x += 4) rect('#eac576', x, z, 1.95, 0.14)
    }
    for (const x of [-21, 20]) {
      rect('#6b7678', x - 2.8, -48, 5.6, 96)
      for (let z = -46; z < 47; z += 4) rect('#f1d38b', x, z, 0.13, 1.87)
    }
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
      rect('#d3c8b7', -46, z, 92, 0.26)
      for (let x = -44; x < 46; x += 2.4) rect('#a6a296', x, z + 0.26, 0.045, 1.48)
    }
    for (const [x, z] of [[4, 5], [-9, -6.5], [6.9, 12]]) {
      oval('#95948b', x, z, 0.59, 0.59)
      oval('#787b76', x, z, 0.46, 0.46)
      for (let j = -2; j <= 2; j++) rect('#a4a69a', x - 0.27, z + 0.12 * j, 0.54, 0.035)
    }
    for (let z = -7; z < 13; z += 3.3) {
      path('#ece4cf', 0.12, [[9, z], [13.6, z], [13.6, z + 2.6]])
    }
  } else if (id === 'depot') {
    rect('#95aa7c', -48, -48, size, size)
    rect('#a5a7a4', -24, -23, 51, 49.5)
    for (let i = -24; i < 27; i += 4.8) {
      rect('#919797', i, -23, 0.042, 49.5)
      rect('#929898', -24, i, 51, 0.042)
    }
    rect('#525f69', -48, 26, 96, 8)
    for (const z of [26.3, 33.65]) rect('#f4eed7', -48, z, 96, 0.13)
    for (let x = -44; x < 47; x += 6) rect('#f8ebd3', x, 29.87, 2.8, 0.26)
    for (const x of [-38, 35]) for (let z = 26.9; z < 33.5; z += 0.8) rect('#f1eddb', x, z, 3, 0.44)
    const taxi = [[-22, -9], [-12, -9], [-8, -7], [-5, -4], [6, -4], [10, 0], [10, 17], [17, 24], [17, 27]]
    path('#656b64', 0.38, taxi)
    path('#f5c64c', 0.19, taxi)
    for (let i = 0; i < 10; i++) path('#e4b85b', 0.18, [[-16 + i, 12.5], [-14.5 + i, 15]])
    for (const x of [-41, 31]) {
      ctx.save()
      ctx.translate(x, 30)
      ctx.rotate(x < 0 ? Math.PI / 2 : -Math.PI / 2)
      ctx.fillStyle = '#edead6'
      ctx.font = 'bold 2px monospace'
      ctx.textAlign = 'center'
      ctx.fillText(x < 0 ? '09' : '27', 0, 0.7)
      ctx.restore()
    }
  } else {
    rect('#91a184', -48, -48, size, size)
    const { destination } = sites.bridge
    const haulRoad = [[-45, -19], [-30, -11], [-19, -10], [-12, -5], [-9, 1],
      [-5, destination.z], [10, destination.z], [18, 7], [25, 16], [36, 20], [48, 22]]
    path('#a6aa8e', 6.5, haulRoad)
    path('#bbb09b', 4.9, haulRoad, true)
    for (const [x, z, rx, rz] of [[-22, 18, 9, 3], [19, -11, 6, 2], [8, 22, 8, 2], [-3, -19, 9, 2.5]]) {
      oval('#d4dfd7', x, z, rx, rz, -0.35)
      oval('#e8ece2', x + 0.2, z - 0.15, rx * 0.88, rz * 0.82, -0.35)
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
  for (let i = 0; i < 350; i++) {
    const x = (random() - 0.5) * 87, z = (random() - 0.5) * 87, r = 0.8 + random() * 3.7
    const wash = ctx.createRadialGradient(x, z, 0.04, x, z, r)
    wash.addColorStop(0, i % 2 ? 'rgba(124,104,75,.13)' : 'rgba(255,235,195,.21)')
    wash.addColorStop(1, 'rgba(165,157,122,0)')
    rect(wash, x - r, z - r, r * 2, r * 2)
  }
  // Fine aggregate ties the painted lanes and bare earth into the same surface.
  for (let i = 0; i < 58000; i++) {
    const x = (random() - 0.5) * 94, z = (random() - 0.5) * 94
    const grain = 0.017 + random() ** 3 * 0.076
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
