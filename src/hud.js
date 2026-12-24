import { icons, icon, levelNames } from './icons.js'
import { explorerIcon } from './explorer-icons.js'
import { createOutingHUD, outingPicker } from './outing-hud.js'
import { createPuzzleHUD } from './puzzle-hud.js'
import { createRollerHUD } from './roller-hud.js'
import { createWorkshop } from './workshop.js'
import { dinoCard } from './dino-card.js'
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
  board: 'Get in',
  bone: 'Dig up the bone',
}
const surpriseNames = { dino: 'Dinosaur bones', night: 'Sleepy lanterns', mole: 'Digby the mole' }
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
  // The Fire Station card grows with the building: stakes, slab, walls, roof.
  firehouse: (stage = 0) => {
    const ground = '<ellipse cx="32" cy="51" rx="28" ry="5" fill="#d9bf8f" stroke="none"/>'
    const stakes = '<g stroke="#a7743f" stroke-width="2.4"><path d="M12 50V40m40 10V40"/></g><path d="M12 42h40" stroke="#f07c2c" stroke-width="1.8"/><path d="M16 50h32" stroke="#f07c2c" stroke-width="1.4" stroke-dasharray="3 2"/>'
    const slab = '<path fill="#cfd1cc" stroke="#9a9d97" stroke-width="2" d="M10 44h44v6H10Z"/>'
    const walls = '<path fill="#e1b25c" stroke="#a87730" stroke-width="2" d="M13 44V24h38v20Z"/><path d="M17 30h6m4 0h6m4 0h6m-20 5h6m10 0h6" stroke="#c48b3a" stroke-width="1.6"/><path fill="#c4513d" stroke="#8f3328" stroke-width="2" d="M25 44V31h14v13Z"/><path d="M25 35h14m-14 4h14" stroke="#e57a5e" stroke-width="1.4"/>'
    const roof = '<path fill="#c4513d" stroke="#8f3328" stroke-width="2.2" d="M9 25 20 13h24l11 12Z"/><path fill="#fff0d0" stroke="#b39463" stroke-width="1.6" d="M29 13V7h6v6"/><path fill="#c4513d" stroke="#8f3328" stroke-width="1.6" d="m28 7 4-4 4 4Z"/><circle cx="32" cy="10.5" r="1.6" fill="#f3bd56" stroke="none"/>'
    const parts = [ground]
    if (stage < 4) parts.push(stakes)
    if (stage >= 4) parts.push(slab)
    if (stage >= 6) parts.push(walls)
    if (stage >= 8) parts.push(roof)
    return icon(parts.join(''), '0 0 64 58')
  },
  free: icon(
    '<ellipse cx="32" cy="49" rx="26" ry="5.5" stroke="none" fill="#d3bd96"/><g stroke-width="1.8"><path d="m9 32 10-5 11 5v15l-11 5-10-6Z" fill="#69b7ab" stroke="#438d81"/><path d="m9 32 10 5 11-5m-11 5v15" stroke="#438d81"/><path d="m25 33 12-6 13 6v14l-13 6-12-6Z" fill="#ef9867" stroke="#b96c4b"/><path d="m25 33 12 6 13-6m-13 6v14" stroke="#b96c4b"/><path d="m24 17 10-5 11 5v13l-11 5-10-5Z" fill="#ffcc5e" stroke="#c2933a"/><path d="m24 17 10 5 11-5m-11 5v13" stroke="#c2933a"/></g><path d="m52 15 .5-4m3 7 4-1m-8 5-1 2" stroke="#db9b47" stroke-width="2" />',
    '0 0 64 58',
  ),
}

const directionGlyph = icon(
  '<path d="m6 22 10-17 10 17-10-4Z" fill="#58b9ab" fill-opacity=".72" stroke="#fffcee" stroke-width="1.8"/><path d="m10 25 6-2.5 6 2.5" stroke="#fffcee" stroke-width="2.1"/>',
)

const glove = `<svg viewBox="0 0 52 56" fill="none" stroke="#294248" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M7 17H2m10-9L9 4m15 4 3-5m5 13 6-1" stroke="#fff4b1" stroke-width="4"/>
        <path fill="#fffdf3" d="M21 48 9 35q-4-7 3-8l6 4V16c0-6 8-6 8 0v9q2-6 7-2 4-2 7 2 6-1 6 6l-3 17Z"/>
        <rect x="20" y="45" width="24" height="8" rx="4" fill="#ffc638"/>
      </svg>`

const portrait = (type) => new URL(`./portraits/${type}.webp`, import.meta.url).href
const stepLabel = (index, total) => `Step ${Math.min(index + 1, total)} of ${total}`
export function createHUD({ onAction, onWorkshop, onRoller, onAnswer, onWalk, onSelect, menu, onHorn, onBeacon, onPause, onMove, onLevel, onResetVehicles, onResetWorld, onOuting, onEndOuting, onWinch, onVisitAttraction, onNight, onVisitSurprise }) {
  const root = document.createElement('div')
  root.className = 'game-ui'
  root.innerHTML = `
    <header class="yard-heading">
      <div class="job-card" role="status" aria-live="polite" aria-atomic="true">
        <div class="project-picture" aria-hidden="true"><span class="project-art"></span><span class="project-badge">${icons.check}</span></div>
        <div class="task-preview" aria-hidden="true" hidden><div class="preview-film"></div></div>
        <div class="job-progress"></div>
        <span class="job-title sr-only"></span>
      </div>
      <section class="outing-panel" hidden aria-label="Site outing">
        <div class="outing-heading"><span class="outing-art"></span><div><strong class="outing-title"></strong></div>
          <button type="button" class="outing-exit" aria-label="Leave outing" title="Return to the project">×</button></div>
        <div class="outing-body"><button class="map-toggle" type="button" aria-label="Resize route map" aria-expanded="false" title="Resize route map"><svg class="outing-map" aria-hidden="true"></svg><span aria-hidden="true">⤢</span></button>
          <div class="outing-details"><span class="outing-text sr-only" role="status"></span><strong class="outing-stats"></strong><small class="outing-record" hidden></small><button class="outing-serve" type="button" aria-label="Re-serve ball" title="Re-serve ball" hidden>${icons.replay}</button></div></div>
        <div class="outing-meter" aria-hidden="true" hidden><span class="outing-band"></span><i class="outing-needle"></i></div>

      </section>
    </header>
    <div class="outing-stars" hidden role="img"></div>
    <div class="winch-control" hidden><button type="button" data-winch="-1" aria-label="Move hook left">${icons.arrow}</button><button type="button" data-winch="1" aria-label="Move hook right">${icons.arrow}</button></div>
    <button class="outing-touch" hidden type="button" tabindex="-1" aria-hidden="true">
      ${glove}
    </button>
    <div class="route-arrow" hidden aria-hidden="true">${directionGlyph}</div>
    <div class="discovery-toast" role="status" aria-live="polite" hidden><span class="discovery-icon" aria-hidden="true"></span><span class="discovery-text"></span></div>
    <div class="game-options">
      <button class="discovery-counter" type="button" aria-label="Explore world attractions" aria-expanded="false" title="Explore interactive attractions in this world" hidden><span class="discovery-star" aria-hidden="true">${icons.star}</span><span class="discovery-count">0 / 0</span></button>
      <button class="ui-square outing-launch" type="button"></button>
      <button class="ui-square pause-toggle" type="button" aria-label="Pause game" title="Pause game (Esc)">${icons.pause}</button>
    </div>
    <button class="ui-square night-toggle" type="button" aria-pressed="false" aria-label="Night time" title="Night time"></button>
    <div class="eyelid" aria-hidden="true"></div>
    <section class="explorer-guide" hidden aria-label="World Explorer Guide">
      <div class="explorer-head">
        <strong>Explore</strong>
        <button type="button" class="explorer-close" aria-label="Close explorer guide">×</button>
      </div>
      <div class="surprise-list"></div>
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
    </div>
    <div class="machine-dock" role="group" aria-label="Choose a vehicle">
      ${machines
        .map(
          ({ id, label }, i) => `
        <button type="button" class="machine-tile" data-machine="${id}" title="${label} (${i + 1})" aria-label="${label}">
          <span class="machine-picture" aria-hidden="true">${icons[id]}</span>
          <span class="selected-tick">${icons.check}</span>
        </button>`,
        )
        .join('')}
    </div>
    <div class="work-control">
      <div class="vehicle-signals" role="group" aria-label="Vehicle controls">
        <button class="ui-square horn-button" type="button" aria-label="Sound horn" title="Sound horn">${icons.horn}</button>
        <button class="ui-square walk-toggle" type="button" aria-label="Hop off and walk" aria-pressed="false" title="Hop off and walk (E)">${icons.walk}</button>
        <button class="ui-square beacon-toggle" type="button" aria-label="Rotating beacon" aria-pressed="false" title="Turn beacon on">${icons.beacon}</button>
      </div>
      <button class="ui-square empty-bucket" type="button" title="Empty bucket here" aria-label="Empty bucket here" hidden>${icons.bank}</button>
      <div class="work-slot"><button class="control-disc work-button" type="button" aria-keyshortcuts="Space" aria-label="Scoop" title="Scoop (Space)">
        <span class="work-face"><span class="work-icon">${icons.dig}</span></span>
      </button></div>
    </div>`
  document.body.append(root)

  const find = (name) => root.querySelector('.' + name)
  const workButton = find('work-button')
  const arrow = find('route-arrow')
  const preview = find('task-preview')
  const jobProgress = find('job-progress')
  const drive = find('drive-disc')
  const knob = find('drive-knob')
  const beacon = find('beacon-toggle')
  const walk = find('walk-toggle')
  const pause = find('pause-toggle')
  const resume = menu.querySelector('.dialog-play')
  const reset = menu.querySelector('.reset-vehicles')
  const hand = document.createElement('span')
  hand.className = 'tap-hint'
  hand.innerHTML = glove
  menu.querySelector('.outing-picker').innerHTML = outingPicker()
  const machineButtons = [...root.querySelectorAll('[data-machine]')]
  const levelChoices = [...menu.querySelectorAll('.level-choice')]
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
  const puzzle = createPuzzleHUD(root, onAnswer, onPause)
  for (const button of menu.querySelectorAll('[data-play]')) {
    button.onclick = () => onOuting(button.dataset.play)
  }
  let state = {}
  let pointer = null
  let driveRect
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
    root.classList.toggle('exploring', open)
    discoveryCounter.setAttribute('aria-expanded', String(open))
    if (open) renderExplorer()
  }
  function renderExplorer() {
    explorerList.innerHTML = explorerItems.map((item, i) => {
      const badge = item.discovered ? icons.check : item.remote ? icons.horn : ''
      return `<button type="button" class="explorer-item${item.discovered ? ' found' : ''}" data-explore-index="${i}"
        title="${item.label}" aria-label="${item.label}${item.discovered ? ' (found)' : ''}">
        <span class="explorer-glyph" aria-hidden="true">${explorerIcon(item.icon)}</span>
        <span class="explorer-badge">${badge}</span>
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

  const roller = createRollerHUD(root, onRoller, machineButtons)
  const workshop = createWorkshop(root, glove, onWorkshop, () => setExplorerOpen(false))
  const surpriseList = find('surprise-list')
  let shownTiles = ''
  function renderSurprises(tiles) {
    const key = tiles.map(t => t.id + t.met + t.found).join()
    if (key === shownTiles) return
    shownTiles = key
    surpriseList.innerHTML = tiles.map(({ id, met, found, total }) => `<button type="button" class="surprise-item${met ? ' met' : ''}${found >= total ? ' found' : ''}" data-surprise="${id}"
      aria-label="${met ? `${surpriseNames[id]}, ${found} of ${total}` : 'A surprise'}">
      <span class="surprise-picture" aria-hidden="true">${met ? icons[id] : icons.mystery}</span>
      <span class="surprise-pips" aria-hidden="true">${met ? Array.from({ length: total }, (_, i) => `<i class="${i < found ? 'done' : ''}"></i>`).join('') : ''}</span>
    </button>`).join('')
  }
  surpriseList.addEventListener('click', (e) => {
    const button = e.target.closest('[data-surprise]')
    if (!button) return
    setExplorerOpen(false)
    onVisitSurprise?.(button.dataset.surprise)
  })
  const nightButtons = [find('night-toggle'), menu.querySelector('.menu-night')]
  let shownNight
  function showNight({ on, badge }) {
    const key = `${on}${badge}`
    if (key === shownNight) return
    shownNight = key
    for (const button of nightButtons) {
      button.innerHTML = on ? icons.sunrise : badge ? icons.starryMoon : icons.moon
      button.setAttribute('aria-pressed', String(on))
      button.setAttribute('aria-label', on ? 'Day time' : 'Night time')
      button.title = on ? 'Day time' : 'Night time'
    }
  }
  for (const button of nightButtons) button.addEventListener('click', () => onNight?.())
  const eyelid = find('eyelid')
  function blink() {
    eyelid.classList.remove('closing')
    void eyelid.offsetWidth
    eyelid.classList.add('closing')
  }

  function release() {
    if (pointer === null) return
    const activePointer = pointer
    pointer = null
    if (drive.hasPointerCapture(activePointer)) drive.releasePointerCapture(activePointer)
    knob.style.transform = ''
    drive.classList.remove('moving')
    onMove(0, 0)
  }

  function steer(event) {
    if (event.pointerId !== pointer) return
    const rect = driveRect
    const dx = event.clientX - rect.left - rect.width / 2
    const dy = event.clientY - rect.top - rect.height / 2
    const distance = Math.hypot(dx, dy)
    const travel = rect.width * 0.27
    const scale = distance > travel ? travel / distance : 1
    knob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`
    onMove((dx * scale) / travel, (-dy * scale) / travel)
  }

  drive.addEventListener('pointerdown', (event) => {
    if (pointer !== null || event.button !== 0 || state.paused) return
    event.preventDefault()
    pointer = event.pointerId
    driveRect = drive.getBoundingClientRect()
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
  // Browsers can omit the click from a second finger while steering.
  // Only accept a tap that ends over the same button it started on.
  root.addEventListener('touchend', event => {
    if (pointer === null || !event.cancelable) return
    const button = event.target.closest('button')
    if (!button) return
    event.preventDefault()
    const { clientX, clientY } = event.changedTouches[0]
    if (button.contains(document.elementFromPoint(clientX, clientY))) button.click()
  }, { passive: false })
  window.addEventListener('blur', release)
  window.addEventListener('resize', release)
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
  reset.addEventListener('click', onResetVehicles)
  menu.querySelector('.dialog-reset').addEventListener('click', onResetWorld)
  find('empty-bucket').addEventListener('click', () => onAction('bank'))
  pause.addEventListener('click', onPause)
  resume.addEventListener('click', onPause)
  find('horn-button').addEventListener('click', onHorn)
  beacon.addEventListener('click', onBeacon)
  walk.addEventListener('click', () => onWalk?.())
  for (const button of levelChoices) button.onclick = () => onLevel(button.dataset.level)

  let shownCard = null
  // Free Play's card shows the skeleton filling in. While two mounds wait it
  // grows and shows only the missing piece.
  function showCard(card) {
    const key = card && JSON.stringify(card)
    if (key === shownCard) return
    shownCard = key
    const box = find('job-card')
    box.classList.toggle('dino-card', Boolean(card))
    box.classList.toggle('dino-choice', Boolean(card?.choice))
    if (card) find('project-art').innerHTML = dinoCard(card)
  }

  function setState(next) {
    const old = state
    state = { offered: undefined, ...old, ...next }
    if (!next.offered) state.offered = undefined
    const { active, action, job, step, total, paused, busy, suggested, levelId, complete,
      nextLevelId, guidance, drivingToRing, outing } = state
    if (levelId !== old.levelId || complete !== old.complete || (levelId === 'firehouse' && state.stage !== old.stage)) {
      const card = find('job-card')
      card.classList.toggle('project-complete', complete)
      jobProgress.hidden = !total
      const art = levelArt[levelId]
      find('project-art').innerHTML = typeof art === 'function' ? art(state.stage) : art
      shownCard = null
      if (complete && !old.complete) celebrate()
    }
    if (state.surprise) {
      const { surprise } = state
      showCard(outing ? null : surprise.card)
      showNight(surprise.night)
      renderSurprises(surprise.tiles)
      find('night-toggle').hidden = Boolean(outing)
      root.classList.toggle('night', surprise.night.on)
      root.classList.toggle('showtime', surprise.showtime)
      root.classList.toggle('stage-taken', surprise.hush)
    }
    if (job !== old.job || levelId !== old.levelId) {
      find('job-title').textContent = [levelNames[levelId], job].filter(Boolean).join(' · ')
    }
    workButton.hidden = !action
    find('empty-bucket').hidden = !state.canEmpty
    const choosing = guidance === 'choose'
    const driving = guidance === 'drive'
    const drivingNow = driving && drivingToRing
    if (!outing && action && (action !== old.action || guidance !== old.guidance || state.boardType !== old.boardType ||
        old.outing || suggested !== old.suggested || nextLevelId !== old.nextLevelId || busy !== old.busy)) {
      let name = actionNames[action]
      let art = icons[action]
      if (complete && busy) {
        // The finale plays on its own; the button rings the station bell.
        name = 'Ring the bell'
        art = icons.bell
      } else if (choosing) {
        name = 'Choose the ' + machines.find(m => m.id === suggested).name.toLowerCase()
        art = `<img alt="" src="${portrait(suggested)}">`
      } else if (driving) {
        name = 'Drive to the ring'
        art = icons.drive
      } else if (action === 'board') {
        const machine = machines.find(m => m.id === state.boardType)
        name = 'Get in the ' + (machine?.name ?? 'machine').toLowerCase()
        art = icons.board
      }
      find('work-icon').innerHTML = art
      workButton.setAttribute('aria-label', name)
      workButton.title = (action === 'next' ? 'Play ' + levelNames[nextLevelId] : name) + ' (Space)'
    }
    if (total && (step !== old.step || total !== old.total)) {
      jobProgress.innerHTML = Array.from(
        { length: total },
        (_, i) => `<i class="${i < step ? 'done' : i === step ? 'current' : ''}"></i>`,
      ).join('')
      jobProgress.setAttribute('aria-label', complete ? 'Project complete' : stepLabel(step, total))
    }
    for (const button of machineButtons) {
      const id = button.dataset.machine
      button.disabled = Boolean(outing)
      button.setAttribute('aria-pressed', String(active === id))
      button.classList.toggle('suggested', (choosing && suggested === id) || (!outing && state.surprise?.nudge === id))
    }
    const showWorkHint = driving || guidance === 'ready' || (complete && !busy)
    const offered = state.offered && state.surprise.pointing
    const target = choosing ? find('suggested') : showWorkHint || offered ? workButton : null
    if (!target || paused || outing || drivingNow || state.look || state.surprise?.hush) hand.remove()
    else if (hand.parentNode !== target) target.append(hand)

    roller.setState(state)
    workshop.setState(state, Boolean(target))
    preview.hidden = !state.preview || Boolean(outing)
    if (!preview.hidden && (!old.preview || action !== old.action || levelId !== old.levelId)) {
      const film = levelId === 'road' ? 'pave' : action
      const url = new URL(`./previews/${film}.webp`, import.meta.url)
      find('preview-film').style.backgroundImage = `url("${url.href}")`
    }
    workButton.disabled = drivingNow || !(state.canAct || choosing || driving || (complete && busy))
    if (state.onFoot !== old.onFoot || state.canHop !== old.canHop) {
      walk.setAttribute('aria-pressed', String(Boolean(state.onFoot)))
      const label = state.onFoot ? 'Go back to the machine' : 'Hop off and walk'
      walk.setAttribute('aria-label', label)
      walk.title = label + ' (E)'
      walk.innerHTML = state.onFoot ? icons.board : icons.walk
      walk.disabled = !state.canHop
      root.classList.toggle('on-foot', Boolean(state.onFoot))
    }
    if (state.beaconOn !== old.beaconOn) {
      beacon.setAttribute('aria-pressed', String(state.beaconOn))
      beacon.title = state.beaconOn ? 'Turn beacon off' : 'Turn beacon on'
    }
    workButton.classList.toggle('working', busy || drivingNow)
    workButton.classList.toggle('ready', guidance === 'ready' || (complete && !busy) || Boolean(state.offered && state.surprise.pointing))
    if (paused || guidance !== 'drive' || state.surprise?.hush) arrow.hidden = true
    if (state.explorerItems) explorerItems = state.explorerItems
    if (levelId !== old.levelId) setExplorerOpen(false)
    if (state.discoveries) {
      const { found, total } = state.discoveries
      discoveryCounter.hidden = !total || Boolean(state.outing)
      discoveryCount.textContent = `${found} / ${total}`
      discoveryCounter.classList.toggle('all-found', total > 0 && found >= total)
      if (state.outing || state.paused || state.puzzle) setExplorerOpen(false)
    }
    sideTrip.setState(state, state.outingBest)
    if (paused || !state.puzzle) puzzle.close()
    if (outing) discoveryToast.hidden = true
    if (paused !== old.paused) {
      if (paused) {
        release()
        menu.classList.remove('start-screen')
        menu.setAttribute('aria-label', 'Game paused')
        reset.disabled = busy && levelId !== 'free'
        for (const button of levelChoices) {
          const selected = button.dataset.level === levelId
          button.setAttribute('aria-current', String(selected))
          button.title = (selected ? 'Replay ' : 'Play ') + levelNames[button.dataset.level]
          button.querySelector('.level-play').innerHTML = selected ? icons.replay : icons.play
        }
        for (const button of menu.querySelectorAll('[data-play]')) {
          button.disabled = busy && levelId === button.dataset.play
        }
        menu.showModal()
        resume.focus({ preventScroll: true })
      } else {
        menu.close()
        if (old.paused) pause.focus({ preventScroll: true })
      }
    }
    if (!paused && state.puzzle) puzzle.show(state.puzzle)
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
  return { setState, resetWorkshop: workshop.reset, hintHorn: roller.hint, release, celebrate, blink, showDiscovery, pointArrow, updateOuting: sideTrip.update }
}
