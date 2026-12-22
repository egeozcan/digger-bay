import { destinations } from './destinations.js'
import { icons, levelNames } from './icons.js'

function logo() {
  // Layer the strokes to form a sticker outline with a raised face.
  return `<h1 class="game-brand" aria-label="Digger Bay">
    <svg aria-hidden="true" viewBox="0 0 640 160" fill="none" stroke-linejoin="round">
      <defs>
        <linearGradient id="sunshine" x2="0" y2="1">
          <stop stop-color="#fff393"/><stop offset=".35" stop-color="#ffda3b"/><stop offset="1" stop-color="#ffb31a"/>
        </linearGradient>
        <linearGradient id="foam" x2="0" y2="1">
          <stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#acefff"/>
        </linearGradient>
        <g id="title" font-size="99" text-anchor="middle" letter-spacing="-1" word-spacing="7">
          <text x="318" y="106" textLength="500" lengthAdjust="spacingAndGlyphs">Digger Bay</text>
        </g>
        <clipPath id="bay"><rect x="377" width="220" height="160"/></clipPath>
        <path id="shine" d="M0-20Q2-3 15 0 2 3 0 20-2 3-15 0-2-3 0-20Z"/>
      </defs>
      <g transform="rotate(-3 320 80)">
        <use href="#title" stroke="#fffdf3" stroke-width="30" y="5"/>
        <use href="#title" stroke="#fffdf3" stroke-width="29"/>
        <use href="#title" stroke="#103958" stroke-width="21" y="7"/>
        <use href="#title" stroke="#154666" stroke-width="21"/>
        <use href="#title" fill="#ec7a16" y="5"/>
        <use href="#title" fill="url(#sunshine)"/>
        <g clip-path="url(#bay)">
          <use href="#title" fill="#48b7e5" y="5"/>
          <use href="#title" fill="url(#foam)"/>
        </g>
      </g>
      <g fill="#fff9cd" stroke="#fff" stroke-width="4">
        <use href="#shine" x="30" y="76"/><use href="#shine" x="606" y="96"/>
        <use href="#shine" transform="translate(50 42) scale(.5)"/><use href="#shine" transform="translate(626 65) scale(.55)"/>
      </g>
    </svg>
  </h1>`
}

// Each level's cell in levels.webp. The Fire Station has its own picture.
export const pictureCells = { sandpit: [0, 0], pond: [1, 0], road: [0, 1], depot: [1, 1], bridge: [0, 2], free: [1, 2] }

function levelPicker() {
  const titles = { ...levelNames, depot: 'Airport', bridge: 'Bridge', firehouse: 'Fire Station' }
  return Object.entries(titles).map(([id, title]) => {
    const label = destinations[id] ? levelNames[id] + ' at ' + destinations[id].name : title
    const [column, row] = pictureCells[id] ?? [0, 0]
    return `
      <button type="button" class="level-choice" data-level="${id}" aria-label="${label}">
        <span class="level-picture" style="--column:${column};--row:${row}"></span>
        <span class="level-footer">${title}<span class="level-play">${icons.play}</span></span>
      </button>`
  }).join('')
}

export function createMenu(sound) {
  const menu = document.createElement('dialog')
  menu.className = 'game-menu start-screen'
  menu.setAttribute('aria-label', 'Digger Bay')
  menu.innerHTML = `
    <div class="menu-layout">
      <div class="menu-toolbar">
        <button type="button" class="ui-square sound-toggle"></button>
        <button type="button" class="ui-square install-app" title="Install Digger Bay" aria-label="Install Digger Bay" hidden>${icons.download}</button>
        <button type="button" class="ui-square fullscreen-toggle" hidden></button>
      </div>
      <div class="menu-content">
        ${logo()}
        <div class="pause-actions">
          <button type="button" class="ui-square reset-vehicles" title="Return vehicles to parking" aria-label="Reset vehicles">${icons.truck}${icons.replay}</button>
          <button type="button" class="dialog-play" aria-label="Resume game">${icons.play}</button>
          <button type="button" class="ui-square dialog-reset" aria-label="Reset world" title="Restart this world">${icons.replay}</button>
          <button type="button" class="ui-square menu-night"></button>
        </div>
        <div class="level-picker" role="group" aria-label="Choose a level">${levelPicker()}</div>
        <div class="outing-picker" role="group" aria-label="Mini-games"></div>
      </div>
    </div>`
  document.body.append(menu)
  menu.oncancel = event => event.preventDefault()
  const speaker = menu.querySelector('.sound-toggle')
  function setSound(muted) {
    sound.setMuted(muted)
    speaker.innerHTML = muted ? icons.muted : icons.sound
    speaker.title = muted ? 'Turn sound on' : 'Mute sound'
    speaker.setAttribute('aria-label', speaker.title)
  }
  let muted = false
  try { muted = localStorage.getItem('digger-bay-sound') === 'off' } catch { /* Optional preference. */ }
  setSound(muted)
  speaker.onclick = () => {
    sound.wake()
    muted = !muted
    setSound(muted)
    if (!muted) sound.effect('select')
    try { localStorage.setItem('digger-bay-sound', muted ? 'off' : 'on') } catch { /* Optional preference. */ }
  }
  return menu
}
