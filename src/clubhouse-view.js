import { icon, icons } from './icons.js'
import { createClubhouse, floors, roofs } from './clubhouse.js'
import { ballPicture, burst, clubhousePart, site } from './clubhouse-art.js'
import './clubhouse.css'

const hook = icon('<path fill="#ffc039" d="M7 2h18v13H7Z"/><path d="M16 15v4a5 5 0 1 1-5 5M10 12l5-7m1 7 5-7"/>')

export function createClubhouseView(glove) {
  const tower = createClubhouse()
  const view = document.createElement('section')
  view.className = 'clubhouse'
  view.innerHTML = `
    <div class="build-site">
      ${site}
      <div class="club-foundation"></div>
      <div class="club-cable">${hook}</div>
      <div class="club-target"></div>
      <div class="club-stack"></div>
      <div class="demolition" aria-hidden="true">${ballPicture}</div>
    </div>
    <div class="club-tools">
      <button class="ui-square undo" aria-label="Undo last piece">${icons.replay}</button>
      <button class="ui-square wreck" aria-label="Knock down the clubhouse">${ballPicture}</button>
    </div>
    <div class="club-shelf"></div>
    <span class="sr-only" role="status"></span>`
  const find = name => view.querySelector('.' + name)
  const stack = find('club-stack')
  const shelf = find('club-shelf')
  const undo = find('undo')
  const wreck = find('wreck')
  const status = view.querySelector('[role=status]')

  function wake(index) {
    const part = tower.stack[index]
    const button = stack.children[index]
    button.querySelector('span').innerHTML = burst(part)
    const target = index === floors ? stack : button
    target.classList.remove('awake')
    void target.offsetWidth
    target.classList.add('awake')
    status.textContent = index === floors ? part + ' party!' : part + ' on floor ' + (index + 1) + ' says hello!'
  }

  function show(placed = false) {
    const count = tower.stack.length
    view.classList.toggle('wrecked', tower.restoring)
    view.style.setProperty('--count', count)
    undo.disabled = !count && !tower.restoring
    undo.setAttribute('aria-label', tower.restoring ? 'Restore the clubhouse' : 'Undo last piece')
    wreck.disabled = !count
    find('club-cable').hidden = count >= floors
    find('club-target').hidden = count > floors
    stack.className = 'club-stack'
    stack.dataset.roof = tower.stack[floors] ?? ''
    stack.replaceChildren(...tower.stack.map((part, i) => {
      const button = document.createElement('button')
      button.setAttribute('aria-label', i === floors ? 'Play ' + part : 'Wake ' + part + ' on floor ' + (i + 1))
      button.innerHTML = clubhousePart(part) + '<span aria-hidden="true"></span>'
      button.onclick = () => wake(i)
      if (placed && i === count - 1) button.className = 'landing'
      return button
    }))
    // Preserve the buttons and focus while making repeated choices.
    const finished = count > floors
    for (const [i, part] of (finished ? roofs : tower.choices).entries()) {
      const button = shelf.children[i] ?? shelf.appendChild(document.createElement('button'))
      if (finished) button.setAttribute('aria-pressed', String(part === tower.stack[floors]))
      else button.removeAttribute('aria-pressed')
      button.setAttribute('aria-label', 'Add ' + part)
      button.innerHTML = clubhousePart(part, true) +
        (!i && !count ? `<span class="workshop-hand">${glove}</span>` : '')
      button.onclick = () => {
        if (finished) tower.undo()
        tower.add(part)
        show(true)
      }
    }
    if (placed) wake(count - 1)
    else status.textContent = count ? tower.stack.join(', ') : 'Choose a room'
  }

  wreck.onclick = () => {
    const pieces = [...stack.children].map(button => button.firstElementChild)
    tower.knockDown()
    show()
    // These are scenery only. A child can start over or restore immediately.
    find('demolition').replaceChildren(find('demolition svg'), ...pieces)
    undo.focus({ preventScroll: true })
  }
  undo.onclick = () => {
    tower.undo()
    show()
    if (undo.disabled) shelf.firstElementChild.focus({ preventScroll: true })
  }
  show()
  return view
}
