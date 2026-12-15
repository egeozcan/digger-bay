import { icon } from './icons.js'

const duck = `
  <path fill="#fff6af" stroke="#984f22" d="M7 39q6 2 17-2C9 5 57-7 58 22q1 14-10 18c3 15-33 25-41 4Z"/>
  <path fill="#ffcc32" stroke="#a26718" d="M7 35q10 6 21 0C11 9 55-2 57 22q1 13-13 17c0 17-31 20-37 3Z"/>
  <path d="M26 16q5-7 16-6" fill="none" stroke="#fff290" stroke-width="4"/>
  <path d="M13 38q6-5 17 0c8 7-8 12-15 5" fill="#ffdf53" stroke="#d88c20"/>
  <path d="M52 24q4 2 12 0-3 10-13 7Z" fill="#ff8839" stroke="#af5729"/>
  <circle cx="45" cy="21" r="3.3" stroke="none" fill="#19384a"/>
  <circle cx="46" cy="20" r="1.1" stroke="none" fill="white"/>
  <ellipse cx="42" cy="29" rx="4" ry="2.4" fill="#ff9453" stroke="none"/>`

function row(count, spacing, y, art) {
  return Array.from({ length: count }, (_, i) =>
    `<g class="count-item" transform="translate(${220 + (i - (count - 1) / 2) * spacing} ${y})" style="--item:${i}">${art}</g>`,
  ).join('')
}

function ducklings(count) {
  return `
    <path d="M0 74Q44 41 96 65T205 68T330 64T440 60V150H0" fill="#94c878" stroke="none"/>
    <path d="M0 82Q105 67 220 79T440 78V150H0" fill="#5bcfe4" stroke="none"/>
    <g fill="none" stroke="#cbf6fb" stroke-width="4"><path d="M34 134h30m293-3h14m-211 6h28m205-15h20"/></g>
    ${row(count, 78, 50, `<ellipse cy="55" rx="35" ry="6" fill="#2aabc7" stroke="none"/>
      <path d="M-25 55q20 7 47 0" fill="none" stroke="#defbff" stroke-width="3"/>
      <g transform="translate(-35 -6) scale(1.09)">${duck}</g>`)}`
}

const ground = `
  <path fill="#92c871" stroke="none" d="M0 94Q63 43 159 84T313 82T440 67V150H0Z"/>
  <path fill="#eac78a" stroke="none" d="M0 110Q100 88 199 105T440 97V150H0Z"/>
  <ellipse cx="220" cy="127" rx="144" ry="10" stroke="none" fill="#d2a261"/>`

const shapes = {
  circle: '<circle r="30"/>',
  square: '<rect x="-28" y="-28" width="56" height="56" rx="4"/>',
  triangle: '<path d="M0-32 34 27H-34Z"/>',
}

function castle(shape) {
  const turret = `<path stroke="#875730" stroke-width="4" d="M0 0v43"/>
    <path d="M1 1 32 9 1 18Z" fill="#ff6441" stroke="#ad4933"/>
    <path fill="#e9a64e" d="M-25 112l5-81h11v10H1V31h10v10h10V31h9l5 81Z"/>
    <path d="m-16 51 41 1m-45 33h12m18-20h17" stroke="#ffce73" stroke-width="5"/>`
  return `
    <path fill="#53cbdc" stroke="none" d="M0 72H440V150H0Z"/>
    <path fill="#fadb96" stroke="#fff9db" stroke-width="4" d="M-10 101Q110 72 201 98T450 94V160H-10Z"/>
    <ellipse cx="220" cy="124" rx="145" ry="11" fill="#dca962" stroke="none"/>
    <g stroke="#aa632d" stroke-width="3">
      <g transform="translate(119 12)">${turret}</g>
      <g transform="translate(321 12) scale(-1 1)">${turret}</g>
      <path d="M137 124 148 24h24v13h19V24h20v13h18V24h20v13h19V24h24l11 100Z" fill="#ffc15f"/>
      <path d="M153 44h134m-140 74h146" stroke="#ffe197" stroke-width="6"/>
      <g transform="translate(220 81)" fill="#924c2d" stroke="#ffe9a8" stroke-width="4">${shapes[shape]}</g>
    </g>`
}

function stamp(shape) {
  return icon(`<g transform="translate(50 42)" stroke="#116e7a" fill="#30cbbb" stroke-width="4">${shapes[shape]}</g>
    <g transform="translate(50 42) scale(.75)" fill="#1cab9b" stroke="#8ef5dd" stroke-width="3">${shapes[shape]}</g>`, '0 0 100 80')
}

function truck(shape) {
  const wheel = `<circle r="21" fill="#435561"/><circle r="11" fill="#bed6df"/><circle r="4" fill="#6d8491"/>`
  return ground + `
    <g stroke-width="3.5">
      <path fill="#aa7149" d="M102 32Q113 7 162 19 191-5 232 18L265 32Z"/>
      <path d="M110 100H329" stroke-width="16"/>
      <path fill="#ffb827" d="M85 28H276L244 95H114Z"/>
      <path d="M102 37h153m-124 9 12 38m90-38-11 38" stroke="#ffdf68" stroke-width="7"/>
      <path fill="#f26542" d="M265 99V34h49l25 36v29Z"/>
      <path fill="#d4f7ff" d="M277 46h32l14 23h-46Z"/>
      <path stroke="white" d="M283 51h16"/>
      <g transform="translate(181 62) scale(.83)" fill="#fffdf3" stroke-width="5">${shapes[shape]}</g>
      <g transform="translate(133 108)">${wheel}</g>
      <g transform="translate(192 108)">${wheel}</g>
      <g transform="translate(304 108)">${wheel}</g>
    </g>`
}

function flag(shape) {
  return icon(`<path d="M15 74V6" stroke-width="6"/>
    <path fill="#ffb827" stroke-width="3.5" d="M16 8H88V62H16Z"/>
    <g transform="translate(52 35) scale(.66)" fill="#fffdf3" stroke-width="5">${shapes[shape]}</g>`, '0 0 100 80')
}

const paint = {
  red: ['#eb4341', '<path d="M-19 0H19"/>'],
  blue: ['#1577da', '<path d="m-19 13 17-26M2 13l17-26"/>'],
  yellow: ['#ffcc1e', '<circle r="12" fill="none"/>'],
}

function stripe(color) {
  const [fill, mark] = paint[color]
  return `<rect x="-45" y="-26" width="90" height="52" rx="6" stroke-width="4" fill="${fill}"/>
    <g stroke="${color === 'yellow' ? '#774a17' : '#fff'}" stroke-width="8">${mark}</g>`
}

function road(color) {
  return ground + `
    <path fill="#667a83" d="M-10 103h460v57H-10Z" stroke="none"/>
    <path stroke="#ffe481" stroke-dasharray="40 30" stroke-width="5" d="M10 128h430"/>
    <path fill="#fff5c3" d="M210 50h20v73h-20Z"/>
    <g transform="translate(220 61) scale(1.7)">${stripe(color)}</g>`
}

function barrier(color) {
  return icon(`<path d="M22 30v40m56-40v40" stroke-width="9"/>
    <path d="M8 73h28m28 0h28" stroke-width="6"/>
    <g transform="translate(50 32) scale(.93)">${stripe(color)}</g>`, '0 0 100 80')
}

const pallet = `
  <g stroke="#845029" fill="#d7944f" stroke-width="3">
    <path d="M37 99h366v14H37Z" fill="#ffcc72"/>
    <path d="M47 113h27v14H47Zm160 0h26v14h-26Zm159 0h27v14h-27Z"/>
    <path d="M37 127h366v6H37Z"/>
  </g>
  <path d="M116 117h51v9h-51zm157 0h51v9h-51z" fill="#526876"/>`

function bricks(count) {
  return ground + pallet + row(count, 72, 49, `
    <g stroke="#8d422b" stroke-width="3">
      <path fill="#f37145" d="M-30 13H30V46H-30Z"/>
      <path fill="#ffab70" d="M-30 13 -21-4H23L30 13Z"/>
      <path fill="#c94d2b" stroke="none" d="M-28 37H28V44H-28Z"/>
      <path stroke="#ffd19e" d="M-23 20H13"/>
      <g fill="#a8492c" stroke="none"><ellipse cx="-11" cy="5" rx="6" ry="3"/><ellipse cx="11" cy="5" rx="6" ry="3"/></g>
    </g>`)
}

function marking(value, x, y, size) {
  return `<text x="${x}" y="${y}" font-family="Titan One, Nunito, sans-serif" font-size="${size}" text-anchor="middle" fill="currentColor" stroke="none">${value}</text>`
}

function crate(letter) {
  return ground + `
    <g transform="translate(88 25) scale(.6 .74)">${pallet}</g>
    <g stroke="#975322" stroke-width="4">
      <rect x="131" y="12" width="178" height="85" rx="5" fill="#f1a94d"/>
      <path d="M132 31h175m-175 42h175M150 14v80m140-80v80"/>
      <rect x="181" y="16" width="78" height="77" rx="9" fill="#fffbed"/>
    </g>
    ${marking(letter, 220, 79, 67)}`
}

function bay(letter) {
  return icon(`
    <path fill="#7bc7d7" stroke-width="3" d="M8 74V21L50 5l42 16v53Z"/>
    <path fill="#fff9dd" d="M17 74V24H83V74Z"/>
    <path d="M5 22 50 5l45 17" stroke-width="6"/>
    ${marking(letter, 50, 67, 51)}`, '0 0 100 80')
}

function bridge(number) {
  return `
    <path d="M0 139Q110 125 233 137T440 135" stroke="#52c5d5" stroke-width="38"/>
    <path d="M60 138h47m241-4h30" stroke="#d3f7fa" stroke-width="4"/>
    <g stroke-width="5">
      <path d="M220 0V12L129 50m91-38 91 38"/>
      <path d="M75 100 121 44H319L365 100M120 45v55l48-55 52 55 52-55 48 55V45" stroke="#a24229" stroke-width="13"/>
      <path d="M75 100 121 44H319L365 100M120 45v55l48-55 52 55 52-55 48 55V45" stroke="#ff8254" stroke-width="6"/>
      <rect x="55" y="96" width="330" height="14" rx="4" fill="#eda04c" stroke="#954723"/>
      <rect x="181" y="33" width="78" height="78" rx="11" fill="#fff8d5"/>
    </g>
    ${marking(number, 220, 96, 68)}`
}

function pad(number) {
  return icon(`
    <g stroke-width="3.5">
      <rect x="11" y="14" width="78" height="60" rx="6" fill="#c6d9dc"/>
      <path d="M7 68H93v7H7Z" fill="#6a91a3"/>
      <path fill="#ffac46" d="M6 6h88v12H6z"/>
      <path d="M14 17 20 7m11 10 6-10m11 10 6-10m11 10 6-10m11 10 6-10"/>
    </g>
    ${marking(number, 50, 61, 50)}`, '0 0 100 80')
}

export const orders = {
  mould: { title: 'Find the shape', subject: 'on the sandcastle', draw: castle, tile: stamp },
  ducks: { title: 'How many ducklings?', subject: 'duckling', draw: ducklings, count: true },
  paint: { title: 'Match the paint', subject: 'road sign', draw: road, tile: barrier },
  bay: { title: 'Find the right bay', subject: 'on the crate', draw: crate, tile: bay },
  span: { title: 'Where does it go?', subject: 'on the bridge', draw: bridge, tile: pad },
  flag: { title: 'Find the dump flag', subject: 'on the truck', draw: truck, tile: flag },
  bricks: { title: 'How many bricks?', subject: 'brick', draw: bricks, count: true },
}

export function scene(art) {
  return icon(`
    <path fill="#fff" opacity=".8" stroke="none" d="M17 45a11 11 0 0 1 11-11 20 20 0 0 1 38 1q14-3 18 10ZM347 35q1-12 13-12a16 16 0 0 1 30-1q13-2 15 13Z"/>
    ${art}`, '0 0 440 150')
}
