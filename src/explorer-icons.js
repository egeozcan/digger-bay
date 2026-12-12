import { icon, icons } from './icons.js'

const bird = icon('<path fill="#fffdf3" d="M3 16q8 4 13-1c1-8 12-10 12-1 0 11-18 17-25 2Z"/><path d="m22 13 .1 0M3 8q9 0 14 9M6 12q2 6 9 8"/><path fill="#ffc549" d="m27 13 4 2-4 1Z"/>')
const pictures = {
  wash: icons.splash,
  boost: icon('<path fill="#ffd13f" d="M17 2 4 18h10l-2 12 16-18H18l3-10Z"/>'),
  cone: icon('<path fill="#ff8045" d="m6 26 8-22h4l8 22Z"/><path stroke="white" stroke-width="4" d="M12 16h8"/><path d="M3 27h26" stroke-width="4"/>'),
  barrel: icon('<rect x="7" y="4" width="18" height="24" rx="4" fill="#db975d"/><path d="M6 10h20M6 22h20M16 5v22"/>'),
  ball: icon('<circle fill="#fff" cx="16" cy="16" r="13"/><path fill="#ff6d57" d="M4 13Q18 19 24 6 11-3 4 13Z"/><path fill="#49bde6" d="M17 14Q6 21 11 28q8 3 14-3-7-2-8-11Z"/>'),
  snowball: icon('<circle cx="16" cy="16" r="12" fill="#fff"/><path d="M10 19q1 5 7 4" stroke="#88cae0"/>'),
  hay: icon('<rect x="4" y="6" width="24" height="20" rx="9" fill="#ffcd56"/><ellipse cx="13" cy="16" rx="9" ry="10"/><path d="M14 20q-6-1-3-6t6 2"/>'),
  spool: icon('<path fill="#c47d50" d="M4 5h24v4h-3v14h3v4H4v-4h3V9H4Z"/><path d="M9 10h14m-14 4h14M9 18h14M9 22h14"/>'),
  frogs: icon('<path fill="#9ad462" d="M4 14C0 3 14 1 15 10h2c1-9 15-7 11 4 10 18-34 18-24 0Z"/><path d="M9 11v1m14-1v1m-13 6q6 6 12 0"/>'),
  carousel: icon('<path fill="#ff8361" d="M2 13 16 4l14 9Z"/><path d="M5 28h22M16 4V1M8 13v13m8-13v13m8-13v13"/><path stroke="#e9a531" stroke-width="5" d="M6 21h4m12-2h4"/>'),
  gazebo: icon('<path fill="#51c5ac" d="M2 14 16 3l14 11Z"/><path d="M7 14v12m18-12v12M4 27h24M8 21h16"/>'),
  snowman: icon('<circle cx="16" cy="21" r="9" fill="white"/><circle cx="16" cy="9" r="7" fill="white"/><path d="M14 9h.1m4 0h.1M16 20v.2m0 4v.2"/><path d="M10 15h13" stroke="#ed684a" stroke-width="4"/>'),
  lighthouse: icon('<path fill="white" d="M7 29 11 10h10l4 19Z"/><path fill="#ff8257" d="M6 10 16 2l10 8Zm4 5 13 3 1 6-15-4Z"/>'),
  seagulls: bird,
  pigeons: bird,
  radar: icon('<path fill="#8bdff0" d="M3 7l21 21Q3 32 3 7Z"/><path d="m12 18 9-9m-1-6q9 1 9 10M5 29l4-5"/>'),
  fountain: icon('<path stroke="#229dcc" d="M15 20C15 2 5 1 3 10m14 10C17 2 27 1 29 10M16 18V2"/><path fill="#80dffb" d="M3 19h26Q16 36 3 19Z"/><path d="M10 29h12"/>'),
  tram: icon('<rect x="5" y="7" width="22" height="19" rx="5" fill="#ef7350"/><path fill="white" d="M9 11h14v7H9Z"/><path d="M16 7V3h6m-12 23-2 4m14-4 2 4M10 22h.1m12 0h.1"/>'),
  firestation: icons.beacon,
}

export const explorerIcon = name => pictures[name] || icons[name] || icons.star
