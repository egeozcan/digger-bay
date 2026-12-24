import { icon } from './icons.js'
import { parts } from './garage.js'

const star = '<path fill="#ffe354" d="M0-29 9-10 29-8 14 6 18 26 0 16-18 26-14 6-29-8-9-10Z"/>'
const heart = '<path fill="#ff536d" d="M0 22C-51-7-13-36 0-13 13-36 51-7 0 22Z"/>'
const bubble = '<circle r="13" fill="#abf7ff" stroke="#349ad4"/><path d="M-8 0q1-7 8-8" stroke="white" stroke-width="4"/>'
const hub = '<circle r="14" fill="#fff1d2"/><circle r="6" fill="#ffab23"/>'

const art = {
  'Balloon tires': `<circle r="36" fill="#f06477"/><circle r="30" fill="#ff899c"/>
    <path d="M-24-11q4-11 17-14" stroke="#ffd5cb" stroke-width="6"/>${hub}`,
  Tracks: `<rect x="-45" y="-29" width="90" height="58" rx="26" fill="#3c5568"/>
    <rect x="-37" y="-22" width="74" height="44" rx="18" stroke="#bce3de" stroke-dasharray="7 7" stroke-width="6"/>
    <g transform="translate(-15 0) scale(.8)">${hub}</g><g transform="translate(15 0) scale(.8)">${hub}</g>`,
  'Star wheels': `<circle r="34" fill="#784db5"/>${star}<circle r="6" fill="#ff9a37"/>`,
  'Bubble blower': `<path fill="#40d5cf" d="M-32 6V-19H7L30-29V15L7 6Z"/>
    <path fill="#b9f1fb" d="M-24 6H5l4 15q0 11-36 6Z"/>
    <ellipse cx="30" cy="-7" rx="9" ry="23" fill="#82e2fb"/>
    <g transform="translate(34 -27) scale(.74)">${bubble}</g><g transform="translate(17 -36) scale(.46)">${bubble}</g>`,
  'Spinning brush': `<g class="brush">${Array.from({ length: 10 }, (_, i) =>
    `<path transform="rotate(${i * 36})" d="M-6 0-10-35H9L5 0Z" fill="${i % 2 ? '#f47743' : '#ffc332'}"/>`).join('')}${hub}</g>`,
  Scoop: `<path fill="#ffa62a" d="M-26-33Q-35 6-24 25-16 40 38 29L28 17Q-6 16-5-27Z"/>
    <path d="M9 29H38m-59-51-2 22" stroke="#ffe661" stroke-width="6"/><circle cx="-16" r="6" fill="#d9e8e7"/>`,
  'Bunny ears': `<g class="ears">${[-1,1].map(s => `<g transform="scale(${s} 1) rotate(18 9 23)">
    <ellipse cx="11" cy="-3" rx="13" ry="34" fill="#fff7eb"/><ellipse cx="11" cy="-6" rx="6" ry="22" fill="#ff9da7" stroke="none"/></g>`).join('')}</g>
    <rect x="-31" y="21" width="62" height="12" rx="6" fill="#fcabb4"/>`,
  Crown: `<path fill="#ffca37" d="M-28 25-39-22-15-6 0-33 15-6 39-22 28 25Z"/>
    <rect fill="#ff9b35" x="-29" y="17" width="58" height="12" rx="5"/>
    <path d="M0-10 9 1 0 11-9 1Z" fill="#ff6284"/>`,
  Propeller: `<path d="M0 0V-16" stroke-width="6"/>
    <g class="propeller" fill="#ff7751"><path d="M0-16c-57-33-57 21 0 0 57 33 57-21 0 0Z"/>
    <circle cy="-16" r="7" fill="#ffdb4a"/></g><path fill="#57d4da" d="M-28 30a28 28 0 1 1 56 0Z"/><path stroke-width="6" d="M-30 30h68"/>`,
}
export const flag = icon(`<path d="M10 55V8" stroke-width="5"/><path d="M10 8h44v30H10Z" fill="white"/>
  <path fill="currentColor" stroke="none" d="M10 8h11v10H10Zm22 0h11v10H32ZM21 18h11v10H21Zm22 0h11v10H43ZM10 28h11v10H10Zm22 0h11v10H32Z"/>`, '0 0 64 64')

export function partPicture(part) {
  return icon(`<g stroke-width="3.5">${art[part]}</g>`, '-48 -48 96 96')
}

const customers = {
  'Tow truck': {
    body: '#ffac28', nose: '#ff7840',
    back: `<path d="M80 86v43q0 19-17 13" stroke-width="7"/><path d="M120 159 84 81h17l74 79Z" fill="#ffbd2e"/>
      <path d="M148 153 94 93" stroke="#e06b24" stroke-width="8"/><circle cx="87" cy="85" r="14" fill="#4a6680"/>
      <rect x="61" y="149" width="137" height="32" fill="#ff7c37" rx="8"/><path d="M80 163h28m12 0h28" stroke="#ffda50" stroke-width="7"/>`,
  },
  'Cement mixer': {
    body: '#44d6c3', nose: '#1fa89e',
    back: `<g transform="rotate(22 122 129)"><path fill="#ed7453" d="M49 103H96V147H49Z"/>
      <rect x="64" y="77" width="119" height="93" rx="40" fill="#ffdc74"/>
      <path stroke="#ff735d" stroke-width="20" d="M104 88v71m41-71v71"/><path d="M88 101h67" stroke="#fff7cb" stroke-width="6"/></g>`,
  },
  Snowplow: {
    body: '#78bafb', nose: '#4477dc',
    back: `<path fill="#fff" d="M70 136Q56 99 97 108 114 66 138 107 170 103 181 142Z"/>
      <path fill="#6995de" d="M53 125h135v45H70Z"/><path stroke="white" stroke-width="6" d="M100 135v26m-12-20 24 14m0-14-24 14"/>
      <path fill="#ff754d" d="M88 194Q31 193 35 222H14L21 156H45Z"/>`,
  },
}

function body(customer) {
  const { body, nose, back } = customers[customer]
  return `${back}
    <rect x="66" y="168" width="247" height="41" rx="12" fill="#425e74"/>
    <path fill="${body}" d="M170 181V111q0-24 23-24h69q21 0 28 22l13 39q19 1 19 22v20H171Z"/>
    <path fill="#e1faff" d="M184 145v-30q0-15 14-15h59q13 0 17 15l9 30Z"/>
    <path d="M193 132V114q0-5 10-5" stroke="white" stroke-width="6"/>
    <path fill="${nose}" d="M169 151H308q14 0 14 16v14H169Z"/>
    <g class="garage-eyes" fill="#203e52">${[214,255].map(x => `<ellipse cx="${x}" cy="126" rx="7" ry="11"/><circle cx="${x+2}" cy="122" r="3" fill="white" stroke="none"/>`).join('')}</g>
    <path stroke="white" d="M214 160q20 23 43 0" stroke-width="6"/><path d="M214 160q20 23 43 0"/>
    <circle cx="305" cy="167" r="10" fill="#fff4a8"/>
    <rect x="309" y="181" width="44" height="15" rx="7" fill="#a5bbce"/>`
}

const socket = '<circle r="31" fill="#47758b" stroke="#ffed87" stroke-width="6" stroke-dasharray="8 8"/><path d="M-12 0H12M0-12V12" stroke="white" stroke-width="6"/>'
function truck(customer, selected, slot) {
  const part = (name, x, y) => {
    const part = selected[name]
    if (!part && name !== slot) return ''
    return `<g transform="translate(${x} ${y})"><g class="garage-${name}">${part ? art[part] : socket}</g></g>`
  }
  return `<g stroke-width="4">
    <g class="garage-body">${body(customer)}${part('hat',232,59)}${part('tool',351,191)}</g>
    ${part('wheels',113,206)}${part('wheels',262,206)}
  </g>`
}

export const customerPicture = customer => icon(truck(customer, { wheels: 'Star wheels' }), '0 45 365 225')
export const truckPicture = customerPicture('Tow truck')

function effects(design) {
  if (!design.tool && design.wheels !== 'Star wheels') return ''
  const stars = design.wheels === 'Star wheels'
  const bubbles = design.tool === 'Bubble blower'
  const scatter = Array.from({ length: 8 }, (_, i) => {
    const x = 340 + (i % 3) * 13
    const piece = !design.tool ? '' : bubbles ? bubble : design.tool === 'Spinning brush'
      ? '<path stroke="#fef8d5" stroke-width="7" d="M-9 0H9M0-9V9"/>'
      : '<ellipse rx="15" ry="10" fill="#ae7041"/>'
    return `<g transform="translate(${x} 208)"><g class="spray" style="--dx:${(i % 4) * 27 - 43}px;--dy:${-40-i*20}px;--delay:${i * .085}s">${piece}</g></g>
      ${stars ? `<g transform="translate(${80 + 25 * i} ${222 - (i%2)*27}) scale(.44)"><g class="spark" style="--delay:${i * .08}s">${star}</g></g>` : ''}`
  }).join('')
  return scatter
}

export function garageScene({ customer, selected, slot, driving }, testing) {
  const drive = driving ? `<g class="thank-you" transform="translate(116 48)">${heart}</g>` : ''
  return icon(`
    <ellipse cx="207" cy="248" rx="161" ry="18" fill="#20354b" opacity=".19" stroke="none"/>
    ${driving ? `<g class="puddle" stroke="#864f3c" stroke-width="4" fill="#af724e">
      <path d="M93 247q14-13 71-15 17-22 77-8 94-13 121 16 79 21-45 21-65 24-139 3-89 2-85-17Z"/>
      <path d="M277 248q48-12 65 0m-203 2h30" fill="none" stroke="#ffcba1"/></g>` :
      `<g fill="#ec6e43" stroke-width="4"><path d="M161 247 197 190l32 57Z"/><rect x="132" y="243" width="128" height="15" rx="7"/>
        <rect x="151" y="193" width="91" height="14" rx="4" fill="#ffc636"/></g>`}
    <g class="garage-run"><g class="garage-machine">${truck(customer,selected,driving ? null : slot)}</g></g>
    ${testing || driving ? effects(selected) : ''}${drive}
  `, '0 0 420 288')
}
