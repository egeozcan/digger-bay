export const levelNames = {
  sandpit: 'Sandpit',
  pond: 'Duck Pond',
  road: 'City Road',
  depot: 'Supply Depot',
  bridge: 'Bridge Build',
  firehouse: 'Fire Station',
  free: 'Free Play',
}

export function icon(paths, viewBox = '0 0 32 32') {
  return `<svg viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`
}

export const icons = {
  excavator: icon(
    '<path fill="currentColor" stroke="none" d="M3 23h13a3.5 3.5 0 0 1 0 7H3a3.5 3.5 0 0 1 0-7Z"/><path stroke="var(--emblem-cut, #ffcb45)" stroke-width="1.5" d="M4 26.5h11"/><path fill="currentColor" stroke="none" d="M2 17h4V9h8l2.7 8v4.4H2Z"/><path fill="var(--emblem-cut, #ffcb45)" stroke="none" d="M8.2 11.1h4.2l1.5 5.2H8.2Z"/><path stroke-width="3.1" d="m15 17 4.8-12.1 3-.1 5 10.5"/><path fill="currentColor" stroke-width="1.5" d="m26.2 13.5 3.8 1.4 1.4 5.4-2.7 2.4-6.1-.7 3.8-2.5Z"/>',
  ),
  truck: icon(
    '<path fill="currentColor" d="M2 10h16l-2 9H5Z"/><path d="M4 21h24m-9-.5v-8h6l4 4.5v3.5"/><circle fill="currentColor" cx="8" cy="23" r="2.9"/><circle fill="currentColor" cx="24" cy="23" r="2.9"/>',
  ),
  dozer: icon(
    '<rect fill="currentColor" x="3" y="21" width="18" height="6" rx="3"/><path d="M6 20v-6h5l2-7h6v12m-7-6h7l4 6m-2 2 6 3"/><path fill="currentColor" d="m26 17 2 7 3 2-6 1-2-8Z"/>',
  ),
  forklift: icon(
    '<path d="M8 16V7h10v13M6 6h13m2-2v20h9"/><path fill="currentColor" stroke="none" d="M2 14h8l4 4h5v5H2Z"/><circle fill="currentColor" cx="6" cy="25" r="2.5"/><circle fill="currentColor" cx="16" cy="24" r="3.2"/>',
  ),
  crane: icon(
    '<path fill="currentColor" stroke="none" d="M2 18h10l2 3h7v4H2Z"/><path d="m8 18 14-13 3 2-12 12M25 7v7m0 0c0 3 3 2 3 .1"/><circle fill="currentColor" cx="6" cy="26" r="2.4"/><circle fill="currentColor" cx="17" cy="26" r="2.4"/>',
  ),
  pickup: icon(
    '<rect x="3" y="12" width="13.5" height="11" rx="1.2"/><path d="m4 13 11 9m.4-9.2-11 9M2 27h19V9m5 7V4m-4.1 4.2L26 4l4 4.2" stroke-width="2.6"/>',
  ),
  place: icon(
    '<rect x="3" y="6" width="13" height="11" rx="1.2"/><path d="m4 7 11 9m.3-9.4-11 9.2m-2.2 4.2H20V6m6 2v14m-4-4 4 4 4-4M2 27h28m-25 0v2m21-2v2"/>',
  ),
  hoist: icon(
    '<path d="M9 2v4m0 0c-4.7.8-4.2 6.7.2 6.7 2.2 0 3.5-1.6 3.7-3.1M9.3 14l-6 7m6-7 10 7"/><path fill="currentColor" stroke="none" d="M2 20h19v6H2Z"/><path d="M26 24V7m-4 4 4-4 4 4" stroke-width="3"/>',
  ),
  install: icon(
    '<path d="M13 2v7m-4-4 4 4 4-4m-4 7-7 5m7-5 9 5"/><path fill="currentColor" stroke="none" d="M2 16h26v5H2Z"/><path d="M4 25h5v4H4Zm17 0h5v4h-5Z" fill="currentColor" stroke-width="1.7"/>',
  ),
  dig: icon(
    '<path d="m8 3.8 5.6 6.4m-1.6-9 5.3 6.1"/><path fill="currentColor" stroke="none" d="M13.2 8.3 18 5.9l5.8 8.4c1.4 2 .8 4.8-1.2 6.1L11 27.3a3.5 3.5 0 0 1-4.1-.5l-4.5-4.3 8 .1 4.5-5.3-2.8-5.2a2.7 2.7 0 0 1 1.1-3.8Z"/><circle fill="var(--icon-cut, #ffcf49)" stroke="none" cx="16.9" cy="10.9" r="1.5"/><path stroke-width="2.7" d="m24.7 23.8.8 1m-6.1 1.8.1.1m8.3 1.1.1.1"/>',
  ),
  load: icon(
    '<path d="m4 3.4 3.8 3.5 3.1 2.9"/><path fill="currentColor" stroke="none" d="m12 4.9 6.1 5.1-2.7 6.2-6.2 2-4.5-2.3 5.4-2.4 1.9-3.4-2.5-3.2Z"/><path d="M13 21h16l-2 6H14l-2.4-7.6H9"/><path d="m20.5 15 .4.6m3.3 1.3.2.3"/><circle fill="currentColor" stroke="none" cx="16" cy="30" r="1.6"/><circle fill="currentColor" stroke="none" cx="25" cy="30" r="1.6"/>',
  ),
  tip: icon(
    '<path fill="currentColor" stroke="none" d="m1 17 13.8-10.9 5.5 5.5-13.6 9.9Z"/><path d="M6 23h23l-1-6-4-3h-5v7m3-6v4h5"/><circle fill="currentColor" cx="9" cy="26.2" r="2.4"/><circle fill="currentColor" cx="24" cy="26.2" r="2.4"/><path d="m2 22-.1.1m1.9 3-.1.1"/>',
  ),
  grade: icon(
    '<path d="M3 8h7l3 5v6M4 15h7m3 2 8 4"/><rect fill="currentColor" x="1" y="21" width="14" height="5.5" rx="2.7"/><path fill="currentColor" d="m20.3 12.5 3 9.2 5.3 3.1-9.2.6-2.2-11.2Z"/><path d="M18 29h12"/>',
  ),
  bank: icon(
    '<path d="m4 3 7 6"/><path fill="currentColor" stroke="none" d="m12 4 6 5-2 6-6 2-5-2 5-2 2-3-3-3Z"/><path d="m17 17 1 1m4 1 .5.5"/><path fill="currentColor" stroke="none" d="m5 28 8-6 3 1 5-5 10 10Z"/>',
  ),
  next: icon(
    '<path fill="currentColor" stroke="none" d="M16.8 3.8c1-.7 2-.4 2.8.4L30 14.6a2 2 0 0 1 0 2.8L19.6 27.8c-1.6 1.5-3.8.5-3.8-1.5V21H5.4A3.4 3.4 0 0 1 2 17.6v-3.2A3.4 3.4 0 0 1 5.4 11h10.4V5.8c0-.9.3-1.6 1-2Z"/>',
  ),
  horn: icon(
    '<path d="M6 17v4a4 4 0 0 0 8 0v-3"/><path fill="#efba61" d="M5 13h7c4 0 7-2 10-5v16c-3-3-6-5-10-5H5Z"/><path d="M22 7v18m4-13 3-2m-3 6h4m-4 4 3 2"/>',
  ),
  beacon: icon(
    '<path d="M3 16H1m5-7L4 7m12-2V2m10 7 2-2m1 9h2"/><path fill="#ffb534" d="m7 23 1.3-9a7.8 7.8 0 0 1 15.4 0l1.3 9Z"/><path d="m12 16 .4-2.7" stroke="#fff4ba"/><rect fill="currentColor" x="5" y="23" width="22" height="4.5" rx="1.5"/>',
  ),
  sound: icon(
    '<path fill="currentColor" stroke="none" d="M5 12h4.7l7-5.5c1-.7 2.1-.3 2.1 1.1v16.8c0 1.4-1.1 1.8-2.1 1.1l-7-5.5H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2Z"/><path d="M22.4 11.8a6.6 6.6 0 0 1 0 8.4m3.5-11.8a11 11 0 0 1 0 15.2"/>',
  ),
  muted: icon(
    '<path fill="currentColor" stroke="none" d="M5 12h4.7l7-5.5c1-.7 2.1-.3 2.1 1.1v16.8c0 1.4-1.1 1.8-2.1 1.1l-7-5.5H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2Z"/><path d="m22 13 6 6m0-6-6 6"/>',
  ),
  pause: icon(
    '<rect x="7.5" y="6" width="6.2" height="20" rx="2" fill="currentColor" stroke="none"/><rect x="18.3" y="6" width="6.2" height="20" rx="2" fill="currentColor" stroke="none"/>',
  ),
  play: icon(
    '<path d="M10 5.6a2 2 0 0 1 3-.9l15.3 9.6a2 2 0 0 1 0 3.4L13 27.3c-1.3.8-3 .1-3-1.7Z" stroke="none" fill="currentColor"/>',
  ),
  fullscreen: icon('<path d="M12 5H5v7m15-7h7v7M5 20v7h7m15-7v7h-7" stroke-width="3.5"/>'),
  shrink: icon('<path d="M5 12h7V5m15 7h-7V5M5 20h7v7m15-7h-7v7" stroke-width="3.5"/>'),
  download: icon('<path d="M16 3v16m-6-6 6 6 6-6M5 19v6q0 2 2 2h18q2 0 2-2v-6" stroke-width="3.1"/>'),
  drive: icon('<path fill="#fff" d="M3 22a13 6 0 1 0 26 0 13 6 0 1 0-26 0"/><path fill="#38cca7" d="m6 11 10-9 10 9h-6v10h-8V11Z"/>'),
  walk: icon('<circle fill="currentColor" stroke="none" cx="17" cy="5" r="3"/><path d="m11 30 4-8 3 3v5m-3-8 1-8-5 3-2 5m7-8 3 5 4 1" stroke-width="3"/><path fill="#ffc638" stroke="none" d="M13.6 4.6a3.6 3.6 0 0 1 6.8 0l.9.4h-8.6Z"/>'),
  board: icon('<path fill="currentColor" stroke="none" d="M15 4h9l4 9v10H15Z"/><path fill="#9edcf2" stroke="none" d="M18 7h5l3 6h-8Z"/><path d="M2 17h10m-4-4 4 4-4 4" stroke-width="3.2"/><circle fill="currentColor" stroke="none" cx="20" cy="26" r="3"/>'),
  check: icon('<path d="m5 17 7 7L27 8" stroke-width="4"/>'),
  replay: icon('<path d="M7 14a9.5 9.5 0 1 1 2 9M6 6v8h8" stroke-width="3.2"/>'),
  arrow: icon('<path d="m8 19 8-8 8 8" stroke-width="4.3"/>'),
  star: icon('<path fill="#ffca43" stroke="#9e6d21" stroke-width="2" d="m16 3 3.9 8.2 9 1.2-6.6 6.2 1.7 8.9L16 23.2l-8 4.3 1.7-8.9-6.6-6.2 9-1.2Z"/>'),
  music: icon('<path d="M12 24V9l14-3v15"/><circle fill="currentColor" cx="9" cy="24" r="3"/><circle fill="currentColor" cx="23" cy="21" r="3"/>'),
  splash: icon('<path fill="#66cad1" stroke="#2d6e78" stroke-width="2" d="M16 4c4.5 6.8 9 11.4 9 16a9 9 0 0 1-18 0c0-4.6 4.5-9.2 9-16Z"/>'),
  scale: icon('<path d="M5 25h22M16 7v18M8 11h16M7 11l-2 7h6Zm18 0-2 7h6Z"/>'),
  bell: icon('<path fill="#f3bd56" d="M7 23c4-3 3-7 4-11a6 6 0 0 1 12 0c1 4 0 8 4 11z"/><path d="M14 26q3 4 6 0M16 5V3"/>'),
  gate: icon('<path d="M6 26V13m0 4 20-9m-15 6 3 2m4-4 3 2"/><rect x="3" y="13" width="6" height="13" rx="1.5" fill="#f3bd56"/>'),
  moon: icon('<path fill="#ffe08a" stroke="#c9922f" stroke-width="2" d="M20.5 4.2A12.3 12.3 0 1 0 28 19.6 10 10 0 0 1 20.5 4.2Z"/><path stroke="#a8761f" stroke-width="1.9" d="M9.5 16.5q1.7 1.8 3.4 0m3 3.8q1.7 1.8 3.4 0"/><path stroke="#a8761f" stroke-width="1.9" d="M11.5 22.5q1.6 1.5 3.2 1.1"/><path fill="#8fb4ff" stroke="none" d="m25 6 .9 2.1 2.1.9-2.1.9L25 12l-.9-2.1L22 9l2.1-.9Z"/>'),
  starryMoon: icon('<path fill="#ffe08a" stroke="#c9922f" stroke-width="2" d="M17 6.2A11.2 11.2 0 1 0 25.5 22 9.5 9.5 0 0 1 17 6.2Z"/><path d="M15.5 14h6.5v-4l5-5.5 3.5 4.5" stroke="#5f86e6" stroke-width="1.7"/><g fill="#5f86e6" stroke="none"><circle cx="15.5" cy="14" r="1.7"/><circle cx="22" cy="14" r="1.7"/><circle cx="22" cy="10" r="1.7"/><circle cx="27" cy="4.5" r="1.9"/><circle cx="30" cy="9" r="1.7"/></g>'),
  sunrise: icon('<circle cx="16" cy="16" r="7" fill="#ffd13f" stroke="#e39a1c" stroke-width="2"/><path stroke="#f0a92a" stroke-width="3" d="M16 2.5v3m0 21v3M2.5 16h3m21 0h3M6.5 6.5l2 2m15 15 2 2m0-19-2 2m-15 15-2 2"/><path stroke="#b87414" stroke-width="1.8" d="M13.5 15v.2m5-.2v.2m-5 2.6q2.5 2.4 5 0"/>'),
  bone: icon('<path d="M3 5.5 8.5 11m-2.3-8.5 5 5.3"/><path fill="currentColor" stroke="none" d="M8 10.5 12.5 8l4.3 6.2c1 1.5.5 3.4-1 4.3l-7.5 5a3 3 0 0 1-3.5-.4L1.5 20l6-.2 3-3.8-2-3.3c-.5-.8-.4-1.7-.5-2.2Z"/><path fill="#fffaf0" stroke="currentColor" stroke-width="2" d="m18.2 23.6 5-6.7c-1.2-2.2.9-4.6 3-3.5.9-2.2 4.2-1.5 4.2.8 0 2-1.9 2.8-3.2 2.3l-5 6.7c1.1 2.2-1 4.5-3.1 3.4-.9 2.2-4.1 1.5-4.1-.8 0-1.9 1.9-2.8 3.2-2.2Z"/>'),
  mystery: icon('<path fill="#fff" fill-opacity=".001" stroke="none" d="M0 0h32v32H0z"/><path stroke-width="4.2" d="M10.5 11a5.7 5.7 0 1 1 8.3 5.2c-1.9 1-2.8 2-2.8 4.3"/><circle cx="16" cy="26.5" r="2.5" fill="currentColor" stroke="none"/>'),
  dino: icon('<path fill="#6cc6a0" stroke="#2f7d68" stroke-width="2" d="M12 4.5h11c4 0 6.5 2.3 6.5 5.5v3.5H22l1 3h5v2.5h-5.5c-.5 5-3.5 8-7.5 8.5H9.5C5 27.5 2.5 24 2 17.5c2.5 3 5 3.7 7 2.5l-.5-11c0-2.8 1.5-4.5 3.5-4.5Z"/><path fill="#fffaf0" stroke="#2f7d68" stroke-width="1.4" d="m21 13.5 1.5 2.4 1.5-2.4 1.5 2.4 1.5-2.4"/><circle cx="17.5" cy="9.5" r="1.9" fill="#25444a" stroke="none"/><path stroke="#2f7d68" stroke-width="2" d="m17 19 3.5 1.5m-9.5 7v2.5m6-3v3"/>'),
  night: icon('<path stroke="#6d5a9a" stroke-width="2" d="M16 2v4m-4 21h8m-6 0v3m4-3v3"/><path fill="#ffd27a" stroke="#c98a2b" stroke-width="2" d="M10 6h12c4 4.5 5.5 8 5.5 11S25 24.5 22 27H10c-3-2.5-5.5-7-5.5-10S6 10.5 10 6Z"/><path stroke="#a8661f" stroke-width="2" d="M9.5 15.5q2 2 4 0m5 0q2 2 4 0M13 20.5q3 2.6 6 0"/>'),
  mole: icon('<path fill="#b88450" stroke="#7d5630" stroke-width="2" d="M2 28c1-5 5-6 8-6h12c3 0 7 1 8 6Z"/><path fill="#6b5265" stroke="#46344a" stroke-width="2" d="M7 24c-1-10 3-15 9-15s10 5 9 15Z"/><path fill="#ffc638" stroke="#b9801c" stroke-width="1.8" d="M7 10.5C7.5 5 11 2.5 16 2.5s8.5 2.5 9 8Z"/><circle cx="12" cy="14.5" r="2.9" fill="#fff" stroke="#2f3f4a" stroke-width="1.5"/><circle cx="20" cy="14.5" r="2.9" fill="#fff" stroke="#2f3f4a" stroke-width="1.5"/><circle cx="16" cy="19" r="2.4" fill="#ff9fa0" stroke="none"/><path stroke="#2f3f4a" stroke-width="1.8" d="M12 14.5v.1m8-.1v.1"/>'),
}
icons.haul = icons.tip
