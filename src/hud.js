import './style.css'
import { createOutingHUD, outingPicker } from './outing-hud.js'
import { destinations } from './destinations.js'

const machines = [
  { id: 'excavator', name: 'Digger', label: 'Excavator' },
  { id: 'truck', name: 'Truck', label: 'Dump truck' },
  { id: 'dozer', name: 'Dozer', label: 'Bulldozer' },
  { id: 'forklift', name: 'Forklift', label: 'Forklift' },
  { id: 'crane', name: 'Crane', label: 'Crane' },
]
const actionNames = {
  dig: 'Scoop',
  load: 'Load',
  tip: 'Tip',
  haul: 'Tip',
  grade: 'Spread',
  bank: 'Empty',
  pickup: 'Lift',
  place: 'Set down',
  hoist: 'Hoist',
  install: 'Lower',
  next: 'Next',
}
const levelNames = {
  sandpit: 'Sandpit',
  pond: 'Duck Pond',
  road: 'City Road',
  depot: 'Supply Depot',
  bridge: 'Bridge Build',
  free: 'Free Play',
}

function icon(paths, viewBox = '0 0 32 32') {
  return `<svg viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`
}

// The job card illustrates the project. The chooser shows the place where it happens.
const levelArt = {
  sandpit: icon(
    '<ellipse cx="32" cy="51" rx="27" ry="5" fill="#e2bb79" stroke="none"/><g stroke="#9e662e" stroke-width="2"><path fill="#edb65f" d="m9 47 2-23h5v4h4v-4h5l1 24Zm29 1 1-24h5v4h4v-4h5l2 24Z"/><path fill="#ffce73" d="m21 49 2-31h5v4h5v-4h5l2 31Z"/><path fill="#a76b38" d="M27 49v-7a4 4 0 0 1 8 0v7"/><path d="M31 17V4" stroke="#546463"/><path fill="#f37856" stroke="#bc5739" d="m32 4 12 3-12 5Z"/></g><path stroke="#f8d995" stroke-width="2" d="M13 33h6m22 3h7m-22-9h7"/><g stroke="#945a3f" stroke-width="1.8"><path fill="#f08559" d="M43 40h15l-2 12H46Z"/><path d="M46 39c0-8 9-8 9 0" fill="none"/></g>',
    '0 0 64 58',
  ),
  pond: icon(
    '<ellipse cx="32" cy="43" rx="27" ry="9.5" fill="#5bbec6" stroke="#35959e" stroke-width="2"/><path d="m11 43 7 1m22 4 11-2" stroke="#c3f1e7" stroke-width="2"/><path d="M10 36V23m4 14 2-18" fill="none" stroke="#62924b" stroke-width="2"/><path d="m10 24-.8-5.3m7 .3.8-5.5" stroke="#a56c42" stroke-width="3"/><path d="M19 32c3 2 7 3 12 1-2-2-3-5-2-9 1-5 5-9 11-9 7 0 11 5 10 11-.6 4-3 6-7 7-1 6-6 10-13 10-7 1-13-3-14-10-1-2 1-3 3-1Z" fill="#ffd154" stroke="#bf892e" stroke-width="2"/><path d="m48 24 9 3-9 3" fill="#f68d48" stroke="#c76e3d" stroke-width="1.5"/><path d="M25 35q4 4 10-1" stroke="#e9a43f" stroke-width="2.5"/><circle cx="44" cy="22" r="1.7" fill="#344346" stroke="none"/>',
    '0 0 64 58',
  ),
  road: icon(
    '<path d="M5 45c2-7 14-9 25-8 14 1 20-7 26-4 9 3 3 16-8 19-16 5-45 3-43-7Z" stroke="none" fill="#96bf80"/><path d="M10 50c-7-8 1-17 19-21 17-4 20-9 11-19l7-1c11 9 13 19-6 27-9 4-13 8-8 15Z" fill="#667a7c" stroke="#466266" stroke-width="2"/><path d="M20 46c-.5-2 1-4 3-5m6-4 7-3m7-5 4-4m1-7-2-4" stroke="#fff4cc" stroke-width="2.4"/><path d="m43 44 5-14h3l5 14" fill="#f47e48" stroke="#b65c38" stroke-width="1.8"/><path d="m46 38 7 .3" stroke="#fff4d8" stroke-width="3"/><path d="M42 45h15" stroke="#475f61" stroke-width="3.6"/>',
    '0 0 64 58',
  ),
  depot: icon(
    '<ellipse cx="32" cy="50" rx="28" ry="5" fill="#c6bdab" stroke="none"/><g stroke-width="1.8"><path fill="#719bb7" stroke="#49677c" d="M7 25 27 12l18 11v24H7Z"/><path d="m4 24 22-14 23 14" stroke="#3f697d" stroke-width="4"/><path fill="#dbe7db" stroke="#476277" d="M13 29h23v18H13Z"/><path d="M16 33h16m-16 4h16m-16 4h12" stroke="#95b5bd"/><path fill="#e1a668" stroke="#976739" d="m31 35 12-4 12 4v12l-12 5-12-5Z"/><path d="m31 35 12 4 12-4m-12 4v13m-7-15.5 12-4" stroke="#a56c3d"/><path fill="#f3c581" stroke="#a67544" d="m35 25 8-3 9 3v9l-9 3-8-3Z"/><path d="m36 26 7 2 8-2m-8 2v8" stroke="#ba8b52"/><path d="m29 48 14 6 15-6" stroke="#94734f" stroke-width="3"/></g>',
    '0 0 64 58',
  ),
  bridge: icon(
    '<path d="M3 43q7-4 15 0t15 0 15 0q7-3 13-1v6q-8 6-16 3-7-2-15 1t-17-1l-10 1Z" fill="#64c3c6" stroke="none"/><path d="M10 47q4-1 7 0m18 2q4-2 8-1" stroke="#c6f0e2" stroke-width="2"/><g stroke-width="2"><path fill="#b9bb9e" stroke="#879180" d="M6 32h8v13l-9-1Zm44 0h8l1 11-9 1Z"/><path fill="#f3ae64" stroke="#a95e3b" d="M4 31h56v5H4Z"/><path d="M7 30 18 14h28l11 16M17 29l1-15 14 16 14-16 1 16" stroke="#a94e37" stroke-width="4"/><path d="m7 29 11-15h28l11 15m-38-1V16l13 13 13-13v12" stroke="#e78352" stroke-width="2.4"/></g>',
    '0 0 64 58',
  ),
  free: icon(
    '<ellipse cx="32" cy="49" rx="26" ry="5.5" stroke="none" fill="#d3bd96"/><g stroke-width="1.8"><path d="m9 32 10-5 11 5v15l-11 5-10-6Z" fill="#69b7ab" stroke="#438d81"/><path d="m9 32 10 5 11-5m-11 5v15" stroke="#438d81"/><path d="m25 33 12-6 13 6v14l-13 6-12-6Z" fill="#ef9867" stroke="#b96c4b"/><path d="m25 33 12 6 13-6m-13 6v14" stroke="#b96c4b"/><path d="m24 17 10-5 11 5v13l-11 5-10-5Z" fill="#ffcc5e" stroke="#c2933a"/><path d="m24 17 10 5 11-5m-11 5v13" stroke="#c2933a"/></g><path d="m52 15 .5-4m3 7 4-1m-8 5-1 2" stroke="#db9b47" stroke-width="2" />',
    '0 0 64 58',
  ),
}

const icons = {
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
  check: icon('<path d="m5 17 7 7L27 8" stroke-width="4"/>'),
  replay: icon('<path d="M7 14a9.5 9.5 0 1 1 2 9M6 6v8h8" stroke-width="3.2"/>'),
  arrow: icon('<path d="m8 19 8-8 8 8" stroke-width="4.3"/>'),
  space: icon('<path d="M3 13v5h26v-5"/>'),
  star: icon('<path fill="#ffca43" stroke="#9e6d21" stroke-width="2" d="m16 3 3.9 8.2 9 1.2-6.6 6.2 1.7 8.9L16 23.2l-8 4.3 1.7-8.9-6.6-6.2 9-1.2Z"/>'),
  music: icon('<path d="M12 24V9l14-3v15"/><circle fill="currentColor" cx="9" cy="24" r="3"/><circle fill="currentColor" cx="23" cy="21" r="3"/>'),
  splash: icon('<path fill="#66cad1" stroke="#2d6e78" stroke-width="2" d="M16 4c4.5 6.8 9 11.4 9 16a9 9 0 0 1-18 0c0-4.6 4.5-9.2 9-16Z"/>'),
  scale: icon('<path d="M5 25h22M16 7v18M8 11h16M7 11l-2 7h6Zm18 0-2 7h6Z"/>'),
  bell: icon('<path fill="#f3bd56" d="M7 23c4-3 3-7 4-11a6 6 0 0 1 12 0c1 4 0 8 4 11z"/><path d="M14 26q3 4 6 0M16 5V3"/>'),
  gate: icon('<path d="M6 26V13m0 4 20-9m-15 6 3 2m4-4 3 2"/><rect x="3" y="13" width="6" height="13" rx="1.5" fill="#f3bd56"/>'),
}
icons.haul = icons.tip

const directionGlyph = icon(
  '<path d="m6 22 10-17 10 17-10-4Z" fill="#58b9ab" fill-opacity=".72" stroke="#fffcee" stroke-width="1.8"/><path d="m10 25 6-2.5 6 2.5" stroke="#fffcee" stroke-width="2.1"/>',
)

const destinationPicture = id => new URL(`./destinations/${id}.webp`, import.meta.url).href
const portrait = (type) => new URL(`./portraits/${type}.webp`, import.meta.url).href
const stepLabel = (index, total) => `Step ${Math.min(index + 1, total)} of ${total}`
const titleForSound = (muted) => (muted ? 'Turn sound on' : 'Mute sound')

export function createHUD({ onAction, onSelect, onSound, onHorn, onBeacon, onPause, onMove, onLevel, onResetVehicles, onResetWorld, onOuting, onEndOuting, onWinch, onVisitAttraction }) {
  const root = document.createElement('div')
  root.className = 'game-ui'
  root.innerHTML = `
    <header class="yard-heading">
      <div class="game-brand" aria-label="Digger Bay">
        <div class="brand-emblem">${icons.excavator}</div>
        <h1>Digger Bay</h1>
      </div>
      <div class="job-card" role="status" aria-live="polite" aria-atomic="true">
        <div class="job-summary">
          <div class="project-picture" aria-hidden="true"><span class="project-art"></span><span class="project-badge"></span></div>
          <div class="job-copy">
            <span class="world-name" hidden></span>
            <strong class="project-title"></strong>
            <div class="job-line"><span class="job-picto" aria-hidden="true"></span><span class="job-title"></span></div>
            <div class="job-progress"></div>
          </div>
        </div>
        <div class="task-preview" hidden>
          <div class="preview-scene" aria-hidden="true"><div class="preview-film"></div></div>
          <div class="preview-cue"><span class="cue-picture" aria-hidden="true"></span><span class="cue-text"></span></div>
        </div>
      </div>
      <section class="outing-panel" hidden aria-label="Site outing">
        <div class="outing-heading"><span class="outing-art"></span><div><span class="outing-district"></span><strong class="outing-title"></strong></div>
          <button type="button" class="outing-exit" aria-label="Leave outing" title="Return to the project">×</button></div>
        <div class="outing-body"><button class="map-toggle" type="button" aria-label="Resize route map" aria-expanded="false" title="Resize route map"><svg class="outing-map" aria-hidden="true"></svg><span aria-hidden="true">⤢</span></button>
          <div class="outing-details"><span class="outing-text" role="status"></span><strong class="outing-stats"></strong><small class="outing-record" hidden></small><button class="outing-serve" type="button" hidden>Re-serve ball</button></div></div>
        <div class="outing-meter" aria-hidden="true" hidden><span class="outing-band"></span><i class="outing-needle"></i></div>

      </section>
    </header>
    <div class="outing-stars" hidden role="img"></div>
    <div class="winch-control" hidden><button type="button" data-winch="-1" aria-label="Move hook left">${icons.arrow}</button><button type="button" data-winch="1" aria-label="Move hook right">${icons.arrow}</button></div>
    <button class="outing-touch" hidden type="button" tabindex="-1" aria-hidden="true">
      <svg viewBox="0 0 52 56" fill="none" stroke="#294248" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M7 17H2m10-9L9 4m15 4 3-5m5 13 6-1" stroke="#fff4b1" stroke-width="4"/>
        <path fill="#fffdf3" d="M21 48 9 35q-4-7 3-8l6 4V16c0-6 8-6 8 0v9q2-6 7-2 4-2 7 2 6-1 6 6l-3 17Z"/>
        <rect x="20" y="45" width="24" height="8" rx="4" fill="#ffc638"/>
      </svg>
    </button>
    <div class="route-arrow" hidden aria-hidden="true">${directionGlyph}</div>
    <div class="discovery-toast" role="status" aria-live="polite" hidden><span class="discovery-icon" aria-hidden="true"></span><span class="discovery-text"></span></div>
    <div class="game-options">
      <button class="discovery-counter" type="button" aria-label="Explore world attractions" aria-expanded="false" title="Explore interactive attractions in this world" hidden><span class="discovery-star" aria-hidden="true">${icons.star}</span><span class="discovery-count">0 / 0</span></button>
      <button class="outing-launch" type="button"></button>
      <button class="ui-square sound-toggle" type="button" aria-label="Mute sound" title="Mute sound">${icons.sound}</button>
      <button class="ui-square pause-toggle" type="button" aria-label="Pause game" title="Pause game (Esc)">${icons.pause}</button>
    </div>
    <section class="explorer-guide" hidden aria-label="World Explorer Guide">
      <div class="explorer-head">
        <strong>Explore this world</strong>
        <button type="button" class="explorer-close" aria-label="Close explorer guide">×</button>
      </div>
      <div class="explorer-list"></div>
    </section>
    <div class="drive-control">
      <div class="control-disc drive-disc" role="group" aria-label="Drive with the joystick or arrow keys">
        <span class="drive-arrow north">${icons.arrow}</span>
        <span class="drive-arrow east">${icons.arrow}</span>
        <span class="drive-arrow south">${icons.arrow}</span>
        <span class="drive-arrow west">${icons.arrow}</span>
        <div class="drive-knob"><i></i><i></i><i></i></div>
      </div>
      <div class="control-hint arrows-hint" aria-hidden="true"><kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd></div>
    </div>
    <div class="machine-dock" role="group" aria-label="Choose a vehicle">
      ${machines
        .map(
          ({ id, name, label }, i) => `
        <button type="button" class="machine-tile" data-machine="${id}" title="${label} (${i + 1})" aria-label="${label}">
          <span class="machine-number" aria-hidden="true">${i + 1}</span>
          <span class="machine-picture" aria-hidden="true">${icons[id]}</span>
          <span class="machine-name">${name}</span>
        </button>`,
        )
        .join('')}
    </div>
    <div class="work-control">
      <div class="vehicle-signals" role="group" aria-label="Vehicle controls">
        <button class="ui-square reset-vehicles" type="button" aria-label="Reset vehicles" title="Return all vehicles to their parking spots">${icons.replay}<span>Reset</span></button>
        <button class="ui-square horn-button" type="button" aria-label="Sound horn" title="Sound horn">${icons.horn}<span>Horn</span></button>
        <button class="ui-square beacon-toggle" type="button" aria-label="Rotating beacon" aria-pressed="false" title="Turn beacon on">${icons.beacon}<span>Beacon</span></button>
      </div>
      <button class="empty-bucket" type="button" title="Empty bucket here" aria-label="Empty bucket here" hidden>${icons.bank}<span>Empty</span></button>
      <div class="work-slot"><button class="control-disc work-button" type="button" aria-label="Scoop" title="Scoop (Space)">
        <span class="work-face"><span class="work-icon">${icons.dig}</span><span class="work-name">Scoop</span></span>
      </button></div>
      <div class="control-hint work-hint" aria-hidden="true">${icons.space}<span>Space</span></div>
    </div>
    <div class="pause-screen" hidden>
      <section class="pause-card" role="dialog" aria-modal="true" aria-labelledby="pause-heading">
        <div class="pause-heading"><div class="pause-emblem" aria-hidden="true">${icons.excavator}</div><h2 id="pause-heading">Paused</h2></div>
        <div class="level-picker" role="group" aria-label="Choose a project">
          ${Object.entries(levelNames)
            .map(
              ([id, name], index) => `
            <button type="button" class="level-choice" data-level="${id}" aria-label="${destinations[id] ? name + ' at ' + destinations[id].name : name}">
              ${destinations[id]
                ? `<img class="destination-picture" src="${destinationPicture(id)}" alt="">`
                : `<span class="level-illustration" aria-hidden="true">${levelArt[id]}</span>`}
              <span class="level-choice-badge" aria-hidden="true">${id === 'free' ? '∞' : index + 1}</span>
              <span class="level-replay" aria-hidden="true">${icons.replay}</span>
              <span class="level-name">${name}</span>
              ${destinations[id] ? '<span class="world-name">' + destinations[id].name + '</span>' : ''}
            </button>`,
            )
            .join('')}
        </div>
        <div class="outing-picker" role="group" aria-label="Mini-games"><strong>Mini-games</strong>${outingPicker()}</div>
        <div class="pause-actions">
          <button type="button" class="ui-square dialog-sound" aria-label="Mute sound">${icons.sound}</button>
          <button type="button" class="dialog-reset" title="Restart the current world">${icons.replay}<span>Reset world</span></button>
          <button type="button" class="dialog-play" aria-label="Resume game">${icons.play}<span>Play</span></button>
        </div>
      </section>
    </div>`
  document.body.append(root)

  const find = (name) => root.querySelector('.' + name)
  const workButton = find('work-button')
  const arrow = find('route-arrow')
  const preview = find('task-preview')
  const jobProgress = find('job-progress')
  const drive = find('drive-disc')
  const sound = find('sound-toggle')
  const beacon = find('beacon-toggle')
  const dialogSound = find('dialog-sound')
  const pause = find('pause-toggle')
  const dialog = find('pause-screen')
  const resume = find('dialog-play')
  const machineButtons = [...root.querySelectorAll('[data-machine]')]
  const levelChoices = [...dialog.querySelectorAll('.level-choice')]
  for (const button of root.querySelectorAll('[data-winch]')) {
    const stop = () => onWinch(0)
    button.addEventListener('pointerdown', e => {
      button.setPointerCapture(e.pointerId)
      onWinch(Number(button.dataset.winch))
    })
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(event, stop)
    button.onclick = e => {
      if (e.detail === 0) { onWinch(Number(button.dataset.winch)); stop() }
    }
  }
  find('outing-serve').onclick = () => onAction('serve')
  const sideTrip = createOutingHUD(root, onOuting, onEndOuting, onAction, icons.horn)
  for (const button of root.querySelectorAll('[data-play]')) {
    button.onclick = () => onOuting(button.dataset.play)
  }
  let state = {}
  let pointer = null
  let celebrationTimer
  let toastTimer
  const discoveryToast = find('discovery-toast')
  const discoveryCounter = find('discovery-counter')
  const discoveryCount = find('discovery-count')
  const explorerGuide = find('explorer-guide')
  const explorerList = find('explorer-list')
  let explorerItems = []
  function setExplorerOpen(open) {
    explorerGuide.hidden = !open
    discoveryCounter.setAttribute('aria-expanded', String(open))
    if (open) renderExplorer()
  }
  function renderExplorer() {
    explorerList.innerHTML = explorerItems.map((item, i) => {
      const glyph = icons[item.icon] || (item.icon === 'wash' ? icons.splash : icons.star)
      const actionLabel = item.remote ? 'Honk' : 'Go'
      return `<button type="button" class="explorer-item${item.discovered ? ' found' : ''}" data-explore-index="${i}">
        <span class="explorer-glyph" aria-hidden="true">${glyph}</span>
        <span class="explorer-label">${item.label}</span>
        <span class="explorer-badge">${item.discovered ? '✓' : actionLabel}</span>
      </button>`
    }).join('')
  }
  discoveryCounter.addEventListener('click', () => setExplorerOpen(explorerGuide.hidden))
  find('explorer-close').addEventListener('click', () => setExplorerOpen(false))
  explorerList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-explore-index]')
    if (!btn) return
    const item = explorerItems[Number(btn.dataset.exploreIndex)]
    if (!item) return
    setExplorerOpen(false)
    onVisitAttraction?.(item)
  })

  function release() {
    if (pointer === null) return
    const activePointer = pointer
    pointer = null
    if (drive.hasPointerCapture(activePointer)) drive.releasePointerCapture(activePointer)
    drive.style.setProperty('--dx', '0px')
    drive.style.setProperty('--dy', '0px')
    drive.classList.remove('moving')
    onMove(0, 0)
  }

  function steer(event) {
    if (event.pointerId !== pointer) return
    const rect = drive.getBoundingClientRect()
    const dx = event.clientX - rect.left - rect.width / 2
    const dy = event.clientY - rect.top - rect.height / 2
    const distance = Math.hypot(dx, dy)
    const travel = rect.width * 0.27
    const scale = distance > travel ? travel / distance : 1
    drive.style.setProperty('--dx', (dx * scale).toFixed(2) + 'px')
    drive.style.setProperty('--dy', (dy * scale).toFixed(2) + 'px')
    onMove((dx * scale) / travel, (-dy * scale) / travel)
  }

  drive.addEventListener('pointerdown', (event) => {
    if (pointer !== null || event.button !== 0 || state.paused) return
    event.preventDefault()
    pointer = event.pointerId
    drive.setPointerCapture(pointer)
    drive.classList.add('moving')
    steer(event)
  })
  drive.addEventListener('pointermove', steer)
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    drive.addEventListener(event, (e) => {
      if (pointer === e.pointerId) release()
    })
  }
  window.addEventListener('blur', release)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release()
  })

  workButton.addEventListener('click', () => {
    onAction()
  })
  for (const button of machineButtons) {
    const type = button.dataset.machine
    const image = new Image()
    image.alt = ''
    image.draggable = false
    image.onload = () => button.querySelector('.machine-picture').replaceChildren(image)
    image.src = portrait(type)
    button.addEventListener('click', () => onSelect(type))
  }
  find('reset-vehicles').addEventListener('click', onResetVehicles)
  find('dialog-reset').addEventListener('click', onResetWorld)
  find('empty-bucket').addEventListener('click', () => onAction('bank'))
  pause.addEventListener('click', onPause)
  resume.addEventListener('click', onPause)
  sound.addEventListener('click', onSound)
  find('horn-button').addEventListener('click', onHorn)
  beacon.addEventListener('click', onBeacon)
  dialogSound.addEventListener('click', onSound)
  levelChoices.forEach((button) => button.addEventListener('click', () => onLevel(button.dataset.level)))
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return
    const first = levelChoices[0]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      resume.focus()
    } else if (!event.shiftKey && document.activeElement === resume) {
      event.preventDefault()
      first.focus()
    }
  })

  function setState(next) {
    const old = state
    state = { ...old, ...next }
    const {
      active,
      action,
      job,
      step,
      total,
      paused,
      muted,
      busy,
      suggested,
      levelId,
      levelNumber,
      levelTitle,
      complete,
      nextLevelId,
    } = state
    if (
      levelId !== old.levelId ||
      levelTitle !== old.levelTitle ||
      levelNumber !== old.levelNumber ||
      complete !== old.complete
    ) {
      const card = find('job-card')
      card.dataset.level = levelId
      const worldName = find('world-name')
      worldName.textContent = destinations[levelId]?.name ?? ''
      worldName.hidden = !worldName.textContent
      find('job-line').hidden = jobProgress.hidden = levelId === 'free'
      card.classList.toggle('project-complete', complete)
      find('project-title').textContent = levelTitle || levelNames[levelId]
      find('project-art').innerHTML = levelArt[levelId] || levelArt.free
      const badge = find('project-badge')
      if (complete) badge.innerHTML = icons.check
      else badge.textContent = levelNumber || '∞'
      for (const button of levelChoices) {
        const selected = button.dataset.level === levelId
        button.setAttribute('aria-current', selected ? 'true' : 'false')
        button.setAttribute('aria-description', selected ? 'Replay this project' : 'Start this project')
        button.title = (selected ? 'Replay ' : 'Play ') + levelNames[button.dataset.level]
      }
      if (complete && !old.complete) celebrate()
    }
    workButton.hidden = find('work-hint').hidden = !action
    find('empty-bucket').hidden = !state.canEmpty
    if (action && (action !== old.action || (old.outing && !state.outing))) {
      find('work-icon').innerHTML = icons[action] || icons.dig
      find('job-picto').innerHTML = action === 'next' ? icons.check : icons[action] || icons.dig
      const name = actionNames[action] || 'Go'
      find('work-name').textContent = name
      workButton.setAttribute('aria-label', name)
      workButton.classList.toggle('next-project', action === 'next')
      workButton.title = name + ' (Space)'
    }
    if (action === 'next' && (action !== old.action || nextLevelId !== old.nextLevelId)) {
      workButton.title = 'Play ' + (levelNames[nextLevelId] || 'next project') + ' (Space)'
    }
    if (job !== old.job) find('job-title').textContent = job
    if (total && (step !== old.step || total !== old.total)) {
      jobProgress.innerHTML = Array.from(
        { length: total },
        (_, i) => `<i class="${i < step ? 'done' : i === step ? 'current' : ''}"></i>`,
      ).join('')
      jobProgress.setAttribute('aria-label', complete ? 'Project complete' : stepLabel(step, total))
    }
    const { guidance, reminder } = state
    if (active !== old.active || suggested !== old.suggested || reminder !== old.reminder) {
      machineButtons.forEach((button) => {
        const id = button.dataset.machine
        button.setAttribute('aria-pressed', String(active === id))
        button.classList.toggle('suggested', reminder && suggested === id)
      })
    }
    machineButtons.forEach(button => { button.disabled = Boolean(state.outing) })
    preview.hidden = !state.preview || Boolean(state.outing)
    if (state.preview && (!old.preview || action !== old.action || levelId !== old.levelId)) {
      const film = levelId === 'road' ? 'pave' : action
      const url = new URL(`./previews/${film}.webp`, import.meta.url)
      find('preview-film').style.backgroundImage = `url("${url.href}")`
    }
    if (state.preview && (!old.preview || guidance !== old.guidance || suggested !== old.suggested || action !== old.action)) {
      let picture = icons[action]
      let cue = 'Press ' + actionNames[action]
      if (guidance === 'choose') {
        picture = `<img alt="" src="${portrait(suggested)}">`
        cue = 'Choose the ' + machines.find((m) => m.id === suggested).name.toLowerCase()
      } else if (guidance === 'drive') {
        picture = directionGlyph
        cue = 'Drive to the ring'
      }
      preview.dataset.cue = guidance
      find('cue-picture').innerHTML = picture
      find('cue-text').textContent = cue
    }
    find('reset-vehicles').disabled = !state.canResetVehicles
    workButton.disabled = !state.canAct
    if (state.beaconOn !== old.beaconOn) {
      beacon.setAttribute('aria-pressed', String(state.beaconOn))
      beacon.title = state.beaconOn ? 'Turn beacon off' : 'Turn beacon on'
    }
    workButton.classList.toggle('working', !!busy)
    workButton.classList.toggle('ready', guidance === 'ready')
    if (paused || guidance !== 'drive') arrow.hidden = true
    if (muted !== old.muted) {
      for (const button of [sound, dialogSound]) {
        button.innerHTML = muted ? icons.muted : icons.sound
        button.setAttribute('aria-label', titleForSound(muted))
        button.title = titleForSound(muted)
      }
    }
    if (state.explorerItems) {
      explorerItems = state.explorerItems
      if (!explorerGuide.hidden) renderExplorer()
    }
    if (state.discoveries) {
      const { found, total } = state.discoveries
      discoveryCounter.hidden = !total || Boolean(state.outing)
      discoveryCount.textContent = `${found} / ${total}`
      discoveryCounter.classList.toggle('all-found', total > 0 && found >= total)
      if (state.outing || state.paused) setExplorerOpen(false)
    }
    for (const button of root.querySelectorAll('[data-play]')) {
      button.disabled = state.busy && state.levelId === button.dataset.play
    }
    sideTrip.setState(state, state.outingBest)
    if (state.outing) discoveryToast.hidden = true
    if (paused !== old.paused) {
      dialog.hidden = !paused
      root.classList.toggle('is-paused', !!paused)
      for (const child of root.children) if (child !== dialog) child.inert = !!paused
      if (paused) {
        release()
        resume.focus({ preventScroll: true })
      } else if (old.paused) {
        pause.focus({ preventScroll: true })
      }
    }
  }

  function celebrate() {
    const card = find('job-card')
    clearTimeout(celebrationTimer)
    card.querySelector('.job-sparkles')?.remove()
    const sparkles = document.createElement('span')
    sparkles.className = 'job-sparkles'
    sparkles.setAttribute('aria-hidden', 'true')
    sparkles.innerHTML = Array.from({ length: 10 }, (_, i) => {
      const angle = (i / 10) * Math.PI * 2
      return `<i style="--mx:${Math.cos(angle) * 55}px;--my:${Math.sin(angle) * 50}px;--turn:${i * 43}deg;--particle:${['#ffb93d', '#429c95', '#fc8059'][i % 3]}"></i>`
    }).join('')
    card.append(sparkles)
    card.classList.add('celebrating')
    celebrationTimer = setTimeout(() => {
      card.classList.remove('celebrating')
      sparkles.remove()
    }, 850)
  }

  function showDiscovery({ key, text, icon: iconName, isNew, found, total }) {
    if (key) {
      const entry = explorerItems.find(it => it.key === key)
      if (entry) entry.discovered = true
      if (!explorerGuide.hidden) renderExplorer()
    }
    if (total) {
      discoveryCounter.hidden = Boolean(state.outing)
      discoveryCount.textContent = `${found} / ${total}`
      discoveryCounter.classList.toggle('all-found', found >= total)
      if (isNew) {
        discoveryCounter.classList.remove('pop')
        void discoveryCounter.offsetWidth
        discoveryCounter.classList.add('pop')
      }
    }
    if (state.outing) return
    const glyph = icons[iconName] || (iconName === 'wash' || iconName === 'snow' ? icons.splash : icons.star)
    discoveryToast.querySelector('.discovery-icon').innerHTML = glyph
    discoveryToast.querySelector('.discovery-text').textContent = text
    discoveryToast.classList.toggle('is-new', Boolean(isNew))
    discoveryToast.hidden = false
    discoveryToast.classList.remove('visible')
    void discoveryToast.offsetWidth
    discoveryToast.classList.add('visible')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => {
      discoveryToast.classList.remove('visible')
      toastTimer = setTimeout(() => { discoveryToast.hidden = true }, 240)
    }, 2400)
  }

  function pointArrow(x, y, angle) {
    arrow.hidden = false
    arrow.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${angle}rad)`
  }
  return { setState, release, celebrate, showDiscovery, pointArrow, updateOuting: sideTrip.update }
}
