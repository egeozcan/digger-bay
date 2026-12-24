import { icon } from './icons.js'
import { rooms } from './clubhouse.js'

export const housePicture = icon(`
  <path d="M6 57V24h50v33Z" fill="#ffca54"/><path d="M4 25 31 5l28 20Z" fill="#ff775d"/>
  <rect x="11" y="29" width="40" height="23" rx="8" fill="#34849e"/>
  <g class="house-brick"><circle cx="31" cy="40" r="13" fill="#ffeb73"/>
  <path d="M24 39v-1m14 1v-1" stroke-width="4"/><path fill="#ff8745" d="M22 44q9-6 18 0-9 10-18 0Z"/></g>`, '0 0 64 64')

export const ballPicture = icon(`
  <path d="m8 6 17 21m-5-21 7 11 8 3 6 6" stroke-width="5"/>
  <circle cx="36" cy="39" r="18" fill="#58728b" stroke-width="4"/>
  <path stroke="#bce2ef" stroke-width="5" d="M25 37q1-7 9-9"/>
  <path fill="#ffb628" d="M5 31 15 42 3 45l13 7-6-9 7-3Z"/>`, '0 0 64 64')

const faces = {
  Duck: `<path fill="#ffe146" d="M-23 13q-4-26 16-28l-5-7q13-1 16 6Q26-15 23 13Z"/>
    <path d="M-12 6Q0 0 12 6Q0 18-12 6Z" fill="#ff892b"/>`,
  Mole: `<path fill="#96715f" d="M-23 15V7a23 23 0 1 1 46 0v8Z"/>
    <ellipse cy="9" rx="16" ry="9" fill="#ffdcaa"/><ellipse cy="3" rx="7" ry="4" fill="#fa8575"/>
    <path d="M-5 10q5 5 10 0"/><path fill="#ffb825" d="M-21-9q1-14 21-14T21-9Z"/><path d="M-24-9h48M0-23v8" stroke-width="4"/>`,
  Rabbit: `<g fill="#fff5ec"><ellipse cx="-11" cy="-12" rx="7" ry="15" transform="rotate(-18 -11 -12)"/>
    <ellipse cx="11" cy="-12" rx="7" ry="15" transform="rotate(18 11 -12)"/>
    <rect x="-22" y="-11" rx="15" width="44" height="29"/></g>
    <path stroke="#ff9891" stroke-width="4" d="m-14-20 2 6m26-6-2 6"/><path d="M-6 8q2 5 6 0 4 5 6 0M0 5v3"/>
    <path fill="#ff9891" d="M-3 4h6L0 7Z"/>`,
}
const details = {
  Duck: `<circle r="8" fill="#86f6ff"/><circle cx="-3" cy="-2" r="3" fill="white" stroke="none"/>`,
  Mole: `<path d="m-10 5 3-10 12-4 5 10-6 7Z" fill="#bf7549"/><path d="m-4-2 6-2" stroke="#ffe0a2"/>`,
  Rabbit: `<path fill="#ff8fab" d="M-4-5a5 5 0 0 1 10 0 5 5 0 0 1 0 10 5 5 0 0 1-10 0 5 5 0 0 1 0-10Z"/><circle r="4" fill="#ffea52"/>`,
}
const walls = {
  Duck: ['#38bfea', '#177996', '<circle cy="33" r="28" fill="#fffbe0"/><circle cy="33" r="24" fill="#266383"/>'],
  Mole: ['#ff9366', '#bd5d3c', '<path fill="#743e39" d="M-29 54V34a29 29 0 1 1 58 0v20Z"/>'],
  Rabbit: ['#86dc79', '#258d6a', '<rect x="-30" y="8" width="60" height="45" rx="9" fill="#257687"/>'],
}

function room(part) {
  const [wall, trim, window] = walls[part]
  return `<rect x="-75" width="150" height="64" rx="10" fill="${wall}"/>
    <path d="M-68 5H68" stroke="white" opacity=".55" stroke-width="5"/>
    <g stroke="${trim}" stroke-width="3"><path d="M-65 14h15m-4 7h12m87 21h18m-6-7h10"/>${window}</g>
    <g transform="translate(0 34)"><g class="tenant">${faces[part]}
      <path d="M-10 0v-2m20 2v-2" stroke-width="4.8"/><path d="M-16 5h2m28 0h2" stroke="#fe9065" stroke-width="3"/>
      <ellipse cx="-18" cy="15" rx="7" ry="5" fill="#fff0bd"/>
      <ellipse class="paw" cx="19" cy="14" rx="7" ry="5" fill="#fff0bd"/></g></g>
    <rect x="-37" y="51" width="74" height="7" rx="3" fill="#fff6d8"/>
    ${[-1, 1].map(s => `<g transform="translate(${s * 51} 30)">${details[part]}</g>`).join('')}`
}

function roof(part) {
  const top = {
    Rocket: `<path fill="#ff6850" d="M-13 25q-18 4-18 23l24-8H7l24 8Q31 29 13 25Z"/>
      <path fill="#fff8e9" d="M-14 41Q-20 14 0 0 20 14 14 41Z"/><path fill="#fc6449" d="M-11 13 0 0l11 13Z"/>
      <circle cy="25" r="7" fill="#51cae4"/><path class="flame" fill="#ffb02c" d="M-10 41 0 63 10 41Z"/>`,
    Windmill: `<path fill="#fff7d1" d="M-20 52-9 16H9l11 36Z"/>
      <g class="rotor" fill="#ffcf44">${[0,90,180,270].map(a => `<path transform="rotate(${a} 0 26)" d="M0 26-9 5 1 0Z"/>`).join('')}
      <circle cy="26" r="6" fill="#ff6752"/></g>`,
    'Party hat': `<path fill="#ba89ee" d="M-24 52 0 8l24 44Z"/><path fill="#ffd244" d="m-20 45 33-14 5 9-29 12h-13Zm11-20 14-7 4 7-25 12Z"/>
      <circle cy="7" r="7" fill="#ff6752"/>`,
  }[part]
  return `<path fill="#ea6446" d="M-78 62-51 26H51l27 36Z"/><path d="M-75 60H75" stroke="#ffaf42" stroke-width="7"/>${top}`
}

export function clubhousePart(part, tile = false) {
  const isRoom = rooms.includes(part)
  const art = isRoom ? room(part) : roof(part)
  return icon(art, tile ? '-81 -23 162 106' : '-78 0 156 64')
}

export function burst(part) {
  const star = '<path fill="#ffcf35" d="M0-10 3-4 10-3 5 2 6 10 0 6-6 10-5 2-10-3-3-4Z"/>'
  return Array.from({ length: 10 }, (_, i) =>
    `<i style="--dx:${(i % 2 ? 1 : -1) * (200 + (i % 5) * 55)}%;--dy:${70 - (i % 5) * 90}%;--delay:${i * 34}ms">${icon(details[part] ?? star, '-13 -13 26 26')}</i>`).join('')
}

// The crane, hills and truck scale independently of the tappable storeys.
export const site = `
<svg class="hills" viewBox="0 0 800 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <circle cx="550" cy="95" r="57" fill="#fffbd5"/><g fill="#fff" opacity=".9">
  <path id="club-cloud" d="M140 123a22 22 0 1 1 7-43 39 39 0 0 1 74 9 18 18 0 1 1 7 34Z"/>
  <use href="#club-cloud" transform="translate(330 103) scale(.8)"/><use href="#club-cloud" transform="translate(590 -14) scale(.7)"/></g>
  <path d="M0 242Q120 129 310 255T800 181V420H0" fill="#76bec2"/>
  <path d="M0 320Q196 189 458 287T800 228V420H0" fill="#64ac8a"/>
  <path d="M0 327Q162 279 330 331T800 281V420H0" fill="#b5df78"/>
  <path d="M0 357Q195 345 400 360T800 351V420H0" fill="#ffe4a0"/>
  <path d="M0 380Q310 372 800 382V420H0" fill="#fac675"/>
</svg>
<svg class="club-crane" viewBox="0 0 300 400" preserveAspectRatio="none" fill="none" stroke="#bc7129" stroke-linejoin="round" aria-hidden="true">
  <path stroke-width="6" d="M62 388V46h34v342M3 43V12H293V43Z"/>
  <path stroke="#f49d31" stroke-width="7" d="M62 388V46h34v342L62 354l34-34-34-34 34-34-34-34 34-34-34-34 34-34-34-34 34-34M4 15l32 25 30-25 31 25 32-25 32 25 32-25 32 25 32-25 32 25"/>
  <path stroke-width="7" stroke="#ffcb42" d="M0 11H300M0 44H300"/>
  <path fill="#ffbe30" stroke-width="4" d="M85 50h55l13 57H85Z"/>
  <path fill="#53bddc" stroke="#40637b" stroke-width="4" d="M99 59h33l8 34H99Z"/>
  <rect x="5" y="46" width="40" height="38" rx="4" fill="#668297" stroke="#40637b" stroke-width="4"/>
</svg>
<div class="club-truck">${icon(`<path fill="#ff7053" d="M8 41 16 16h24v38H8Z"/><path fill="#aff7ff" d="M13 35l6-14h14v14Z"/>
  <path fill="#ffbd2f" d="M40 11h65l-10 36H50Z"/><path d="M54 19 59 39m10-20 2 20m13-20-2 20" stroke="#d18125" stroke-width="5"/>
  <path d="M3 52h97" stroke-width="7"/>${[22,65,88].map(x => `<circle cx="${x}" cy="54" r="10" fill="#52657b"/><circle cx="${x}" cy="54" r="4" fill="#fffbdc"/>`).join('')}`, '0 0 110 68')}</div>`
