import { icons } from './icons.js'
import { printIcon, printName } from './roller-art.js'
import './roller.css'

export function createRollerHUD(root, onToggle, machines) {
  const button = document.createElement('button')
  button.className = 'ui-square roller-toggle'
  button.onclick = onToggle
  root.querySelector('.vehicle-signals').prepend(button)
  for (const tile of machines) {
    const print = document.createElement('span')
    print.className = 'roller-sample'
    print.innerHTML = printIcon(tile.dataset.machine)
    tile.append(print)
  }
  const horn = root.querySelector('.horn-button')
  let shown
  return {
    hint() {
      horn.classList.add('print-hint')
      horn.onanimationend = () => horn.classList.remove('print-hint')
    },
    setState({ active, levelId, printing, busy, onFoot, outing, surprise }) {
      button.hidden = levelId !== 'free' || Boolean(outing || onFoot || surprise?.showtime)
      button.disabled = Boolean(busy || surprise?.holding)
      root.classList.toggle('has-roller', !button.hidden)
      if (active !== shown) {
        shown = active
        button.innerHTML = printIcon(active) + `<i>${icons.check}</i><span>${printIcon(active).repeat(3)}</span>`
        button.title = 'Paint ' + printName(active) + ' while driving'
        button.setAttribute('aria-label', button.title)
      }
      button.setAttribute('aria-pressed', String(printing))
    },
  }
}
