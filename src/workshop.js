import { createClubhouseView } from './clubhouse-view.js'
import { housePicture } from './clubhouse-art.js'
import './workshop.css'

export function createWorkshop(root, glove, setSuspended, closeExplorer) {
  const launch = document.createElement('button')
  launch.className = 'ui-square workshop-launch'
  launch.setAttribute('aria-label', 'Crane Clubhouse')
  launch.innerHTML = housePicture + `<span class="workshop-hand">${glove}</span>`
  root.querySelector('.yard-heading').append(launch)

  const tile = document.createElement('button')
  tile.className = 'explorer-item'
  tile.setAttribute('aria-label', 'Crane Clubhouse')
  tile.innerHTML = housePicture
  root.querySelector('.surprise-list').before(tile)

  const panel = document.createElement('dialog')
  panel.className = 'workshop'
  panel.setAttribute('aria-label', 'Crane Clubhouse')
  panel.innerHTML = '<button class="ui-square workshop-close" aria-label="Back to the yard">×</button>'
  document.body.append(panel)
  panel.querySelector('button').onclick = () => panel.close()
  panel.onclose = () => {
    setSuspended(false)
    launch.focus({ preventScroll: true })
  }
  let club
  launch.onclick = tile.onclick = () => {
    if (launch.disabled || launch.hidden || panel.open) return
    closeExplorer()
    launch.classList.remove('inviting')
    launch.classList.add('visited')
    setSuspended(true)
    club ??= createClubhouseView(glove)
    panel.prepend(club)
    panel.showModal()
    club.querySelector('button:not(:disabled)')?.focus({ preventScroll: true })
  }

  return {
    reset() {
      club?.remove()
      club = null
      launch.classList.remove('visited')
    },
    setState(state, pointing) {
      tile.hidden = launch.hidden = state.levelId !== 'free' || Boolean(state.outing || state.surprise?.showtime)
      tile.disabled = launch.disabled = Boolean(state.busy || state.paused || state.surprise?.holding)
      launch.classList.toggle('inviting', !launch.disabled && !pointing && !state.surprise?.hush && !state.surprise?.card?.choice)
    },
  }
}
