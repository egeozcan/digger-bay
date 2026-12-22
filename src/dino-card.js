import { icon } from './icons.js'

// The skeleton's five pieces from the side, in centimetres on the T. rex's own
// rig (see dino-figure.js): x forward, y up. The card, the floating pictures
// and the glowing outlines on the stand all draw these same shapes, so the
// child really can match one against the other.
const outlines = {
  legL: ['-4 162 -11 164 -19 164 -43 151 -51 141 -51 127 -46 120 -40 116 -32 115 -19 116 1 102 2 88 8 74 5 53 -2 36 -1 29 3 23 10 18 27 16 41 8 62 9 73 6 86 8 92 15 92 22 83 29 59 28 38 33 31 39 27 46 27 53 34 78 46 102 46 113 38 122 31 123 20 121 4 134 2 137 3 151'],
  legR: ['-20 158 -29 161 -36 160 -45 155 -49 148 -49 134 -43 125 -29 116 -23 95 -31 81 -35 67 -50 53 -66 43 -69 36 -69 29 -60 18 -43 14 -25 6 -8 7 6 4 16 4 22 8 25 15 24 21 20 25 13 27 -8 25 -29 31 -34 36 -32 39 -15 53 13 68 20 78 20 85 17 91 3 100 -2 116 -1 123 6 130 9 137 7 148 -1 155'],
  body: ['56 267 52 267 48 263 54 246 52 240 41 251 34 249 33 246 38 232 38 225 34 225 27 235 20 238 16 235 15 232 20 221 20 213 17 212 6 225 -1 225 -3 221 2 207 -1 201 -13 214 -19 215 -23 211 -17 197 -19 191 -24 193 -32 204 -39 204 -42 200 -37 186 -39 182 -43 182 -51 193 -57 195 -61 190 -57 179 -57 172 -60 169 -72 165 -78 155 -76 144 -67 136 -60 136 -50 140 -36 140 -29 138 -17 116 -15 106 -8 98 -1 97 6 102 8 109 5 116 13 123 24 115 31 114 34 120 23 137 17 155 16 172 20 178 23 176 27 165 27 155 36 137 52 128 55 129 57 134 46 151 40 169 39 186 45 194 48 190 51 179 59 168 73 160 83 164 94 162 108 169 136 171 138 176 131 183 135 190 132 195 129 195 118 188 101 182 92 186 81 204 71 207 82 235 92 246 94 256 90 262 83 266 76 266 66 258', '66 198 78 179 78 176 76 173 66 187 64 193', '-1 167 4 151 5 137 2 137 -6 155 -5 162'],
  tail: ['-221 228 -228 227 -232 222 -232 218 -225 207 -221 195 -211 186 -208 176 -195 169 -190 158 -176 153 -170 144 -155 141 -148 133 -141 132 -134 133 -120 126 -106 131 -95 128 -81 133 -67 133 -60 138 -56 148 -58 158 -64 165 -71 171 -78 183 -81 185 -86 183 -84 169 -88 162 -95 167 -100 176 -106 177 -109 172 -107 162 -109 157 -116 161 -123 171 -127 173 -132 169 -130 158 -140 165 -148 174 -151 174 -155 169 -162 173 -169 181 -176 180 -179 182 -186 190 -200 199 -205 207 -212 214 -217 225'],
  skull: ['109 347 94 348 80 345 66 338 55 329 46 316 42 302 41 288 44 274 49 263 59 252 69 244 81 239 101 236 132 243 146 243 178 244 202 253 213 261 218 270 220 277 218 288 213 297 202 305 185 312 153 318 143 332 122 343', '129 324 136 319 143 311 145 302 143 291 139 284 130 277 122 275 111 277 104 281 97 290 95 298 96 309 101 316 109 323 118 325', '202 305 208 295 206 289 199 287 193 291 192 298 195 302', '174 296 180 291 181 288 178 282 167 278 157 280 151 288 155 295 164 298'],
  jaw: ['97 260 86 260 81 253 82 246 114 211 122 209 167 213 181 211 192 215 197 225 195 235 188 241 181 243 167 239 129 238 118 243'],
}
export const loops = Object.fromEntries(Object.entries(outlines).map(([name, shapes]) =>
  [name, shapes.map((shape) => {
    const n = shape.split(' ').map(Number)
    return Array.from({ length: n.length / 2 }, (_, i) => [n[2 * i], n[2 * i + 1]])
  })]))

// Round the corners: curve through the middle of every side.
function curve(points) {
  const half = (a, b) => `${(a[0] + b[0]) / 2} ${-(a[1] + b[1]) / 2}`
  return `M${half(points.at(-1), points[0])}` +
    points.map((p, i) => `Q${p[0]} ${-p[1]} ${half(p, points[(i + 1) % points.length])}`).join('') + 'Z'
}
const outline = (name) => loops[name].map(curve).join('')
const bone = '#fbf1d8', brown = '#6b5031', glow = '#bff0ff'

const teeth = 'M108-257l8 20 9-20 9 23 10-23 10 24 11-24 10 22 11-22 8 17 8-20Z'
// Each picture: its box [x, y, width, height] and its shapes, back to front.
export const pictures = {
  legL: { box: [-62, -172, 160, 172], shapes: [[outline('legL'), bone]] },
  legR: { box: [-78, -172, 112, 172], shapes: [[outline('legR'), '#dccca4']] },
  body: { box: [-84, -272, 230, 178], shapes: [[outline('body'), bone]] },
  tail: { box: [-238, -234, 188, 112], shapes: [[outline('tail'), bone]] },
  skull: { box: [36, -352, 186, 152], shapes: [[outline('jaw'), '#eddfba'], [teeth, '#ffffff'], [outline('skull'), bone]] },
  boot: {
    box: [-92, -96, 190, 186],
    shapes: [
      ['M-52-88Q-20-100 22-90L26-18Q34 2 62 8 94 16 92 50L88 66H-60Q-68 20-58-20Z', '#a8683f'],
      ['M-66 58H94L92 80Q60 88 40 78L18 80 8 90H-58Q-70 82-66 58Z', '#6f8088'],
      ['M-56-92Q-18-104 26-94L24-68Q-18-78-54-66Z', '#d9a066'],
      ['M52 14 66 26 58 44 44 38Z', '#ffd9a0'],
      ['M-6-52 24-44M-4-30 26-22M0-8 34 2', null, '#ffe9bd', 9],
      ['M-46-40V34', null, '#c98a58', 7],
    ],
  },
  fish: {
    box: [-112, -66, 224, 132],
    shapes: [
      ['M-40 0H64', null, bone, 13],
      ['M-18-34 0 0-18 34M10-28 26 0 10 28M36-20 48 0 36 20', null, bone, 11],
      ['M58 0 106-42Q92 0 106 42Z', bone],
      ['M-108 8Q-100-56-52-50-28-44-28 0-28 44-54 48-78 48-88 28L-66 16Z', bone],
      ['M-72-26A13 13 0 1 0-71.9-26Z', '#3a4d52'],
    ],
  },
}

const drawn = ([d, fill, stroke = brown, width = 6]) =>
  `<path d="${d}" fill="${fill ?? 'none'}" fill-rule="evenodd" stroke="${brown}" stroke-width="${fill ? width : width + 7}"/>` +
  (fill ? '' : `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`)

// The same picture on a canvas, for the signs that float over two mounds.
export function paintPicture(ctx, name, size, fill = 0.74) {
  const { box: [x, y, w, h], shapes } = pictures[name]
  const scale = size * fill / Math.max(w, h * 1.12)
  ctx.save()
  ctx.translate(size / 2, size / 2)
  ctx.scale(scale, scale)
  ctx.translate(-x - w / 2, -y - h / 2)
  ctx.lineCap = ctx.lineJoin = 'round'
  for (const [d, color, line = brown, width = 6] of shapes) {
    const path = new Path2D(d)
    ctx.strokeStyle = brown
    ctx.lineWidth = color ? width : width + 7
    if (color) {
      ctx.fillStyle = color
      ctx.fill(path, 'evenodd')
      ctx.stroke(path)
    } else {
      ctx.stroke(path)
      ctx.strokeStyle = line
      ctx.lineWidth = width
      ctx.stroke(path)
    }
  }
  ctx.restore()
}

const order = ['legR', 'tail', 'body', 'legL', 'skull']
const board = (x, y, w, h) => `<rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" rx="${w * 0.09}" fill="#1f5f6b" stroke="#c98d4f" stroke-width="10"/>`

// The skeleton on Free Play's picture card.
// `found` lists the pieces already clicked in; `choice` is the missing piece while two mounds wait.
export function dinoCard({ found = [], choice = null }) {
  if (choice) {
    const { box: [x, y, w, h], shapes } = pictures[choice]
    // Fill the card's 64 x 58 shape around the one piece.
    const wide = Math.max(w, h * 64 / 58) * 1.3, high = wide * 58 / 64
    const left = x + w / 2 - wide / 2, top = y + h / 2 - high / 2
    return icon(`${board(left, top, wide, high)}<g class="dino-missing">
      ${shapes.map(([d, fill]) => fill === '#ffffff' ? '' : `<path d="${d}" fill="${glow}" stroke="${glow}" stroke-width="20" opacity=".5"/>`).join('')}
      ${shapes.map(drawn).join('')}</g>`, `${left} ${top} ${wide} ${high}`)
  }
  // Missing pieces are one glowing shape, so even the small card reads as a dinosaur with gaps.
  const gaps = order.filter(name => !found.includes(name))
    .flatMap(name => pictures[name].shapes.filter(([, fill]) => fill !== '#ffffff').map(([d]) => d))
  return icon(`${board(-262, -372, 502, 392)}
    <ellipse cx="0" cy="-2" rx="170" ry="9" fill="#174b55" stroke="none"/>
    ${gaps.map(d => `<path d="${d}" fill="${glow}" stroke="${glow}" stroke-width="17"/>`).join('')}
    ${gaps.map(d => `<path d="${d}" fill="#33808d" fill-rule="evenodd" stroke="none"/>`).join('')}
    ${order.filter(name => found.includes(name)).map(name => pictures[name].shapes.map(drawn).join('')).join('')}`, '-262 -400 502 455')
}
