import { icon } from './icons.js'
import { createClubhouseView } from './clubhouse-view.js'
import { clubhousePart, housePicture } from './clubhouse-art.js'
import { createGarageView } from './garage-view.js'
import { truckPicture, partPicture } from './garage-art.js'
import './workshop.css'

const shops = {
  club: { name: 'Crane Clubhouse', picture: housePicture, create: createClubhouseView },
  garage: { name: 'Little Fix-It Garage', picture: truckPicture, create: createGarageView },
}
const back = icon('<path d="M27 16H5l10-10M5 16l10 10" stroke-width="4"/>')
const crane = icon(`
  <path d="M5 56V7H59M14 56V16H59M5 44l9-10-9-10m11-8 9-9 10 9L46 7l10 9" stroke="#996324" stroke-width="4"/>
  <g class="house-brick"><path d="M36-11v42"/><rect x="21" y="30" width="32" height="22" rx="4" fill="#ffb534"/>
    <path d="M27 37h20" stroke="#fff1bc" stroke-width="5"/></g>`, '0 0 64 64')
const wrench = icon('<path fill="#cedce8" d="M10 19 21 9q-1-8 8-7l-4 5 2 2 4-3q1 8-8 8L13 25a6 6 0 1 1-3-6Z"/>')
const invitations = Object.entries(shops).map(([id, shop]) =>
  `<button class="explorer-item" data-shop="${id}" aria-label="${shop.name}">${shop.picture}</button>`).join('')

export function createWorkshop(root, glove, setSuspended, closeExplorer) {
  const launch = document.createElement('button')
  launch.className = 'ui-square workshop-launch'
  launch.setAttribute('aria-label', 'Workshop, Crane Clubhouse and Little Fix-It Garage')
  launch.innerHTML = housePicture + truckPicture + crane + `<span class="workshop-hand">${glove}</span>`
  root.querySelector('.yard-heading').append(launch)

  const row = document.createElement('div')
  row.className = 'workshop-row'
  row.innerHTML = invitations
  root.querySelector('.surprise-list').before(row)

  const panel = document.createElement('dialog')
  panel.className = 'workshop'
  panel.innerHTML = `
    <button class="ui-square workshop-back" aria-label="Choose another workshop">${back}</button>
    <button class="ui-square workshop-close" aria-label="Back to the yard">×</button>
    <div class="workshop-picker">
      <button data-shop="club" aria-label="Crane Clubhouse">
        <span class="house-preview">${['Windmill','Rabbit','Mole','Duck'].map(part => clubhousePart(part)).join('')}</span>
      </button>
      <button data-shop="garage" aria-label="Little Fix-It Garage">
        <span class="garage-preview">${truckPicture}<span>${partPicture('Balloon tires')}${wrench}${partPicture('Crown')}</span></span>
      </button>
    </div>`
  document.body.append(panel)
  const picker = panel.querySelector('.workshop-picker')
  const goBack = panel.querySelector('.workshop-back')
  const views = {}
  let current
  function show(id) {
    current?.remove()
    goBack.hidden = !id
    picker.hidden = Boolean(id)
    panel.setAttribute('aria-label', shops[id]?.name ?? 'Choose a workshop')
    current = id && (views[id] ??= shops[id].create(glove))
    if (current) panel.append(current)
    if (!panel.open) panel.showModal()
    const first = current?.querySelector('[data-initial]:not([hidden])') ?? picker.querySelector('button')
    first.focus({ preventScroll: true })
  }
  function open(id) {
    if (launch.disabled || launch.hidden || panel.open) return
    closeExplorer()
    launch.classList.add('visited')
    setSuspended(true)
    show(id)
  }
  launch.onclick = () => open()
  for (const tile of row.children) tile.onclick = () => open(tile.dataset.shop)
  for (const tile of picker.children) tile.onclick = () => show(tile.dataset.shop)
  goBack.onclick = () => show()
  panel.querySelector('.workshop-close').onclick = () => panel.close()
  panel.onclose = () => {
    if (panel.open) return
    setSuspended(false)
    launch.focus({ preventScroll: true })
  }

  return {
    reset() {
      current?.remove()
      current = null
      for (const id of Object.keys(views)) delete views[id]
      launch.classList.remove('visited')
    },
    setState(state, pointing) {
      row.hidden = launch.hidden = state.levelId !== 'free' || Boolean(state.outing || state.surprise?.showtime)
      launch.disabled = Boolean(state.busy || state.paused || state.surprise?.holding)
      for (const tile of row.children) tile.disabled = launch.disabled
      launch.classList.toggle('inviting', !launch.disabled && !pointing && !state.surprise?.hush && !state.surprise?.card?.choice)
    },
  }
}
