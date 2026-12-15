import { icons } from './icons.js'
import { orders, scene } from './puzzle-pictures.js'
import './puzzle.css'

function dots(count) {
  return `<span class="puzzle-dots" aria-hidden="true">${'<i></i>'.repeat(count)}</span>`
}

export function createPuzzleHUD(root, onAnswer, onPause) {
  const panel = document.createElement('dialog')
  panel.className = 'site-puzzle'
  panel.setAttribute('aria-labelledby', 'puzzle-title')
  panel.setAttribute('aria-describedby', 'puzzle-sample')
  panel.innerHTML = `
    <div class="puzzle-space">
      <div class="puzzle-board">
        <h2 id="puzzle-title" tabindex="-1" autofocus></h2>
        <div class="puzzle-sample" id="puzzle-sample" role="img"></div>
        <div class="puzzle-choices"></div>
        <span class="sr-only" role="status"></span>
      </div>
    </div>
    <button class="ui-square puzzle-pause" type="button" aria-label="Pause game">${icons.pause}</button>`
  root.append(panel)
  panel.oncancel = event => event.preventDefault()
  panel.querySelector('.puzzle-pause').onclick = onPause
  const heading = panel.querySelector('h2')
  const sample = panel.querySelector('.puzzle-sample')
  const choices = panel.querySelector('.puzzle-choices')
  const status = panel.querySelector('[role=status]')
  let current

  function show(puzzle) {
    const { kind, target, missed, solved } = puzzle
    if (current !== puzzle) {
      current = puzzle
      const order = orders[kind]
      heading.textContent = order.title
      sample.innerHTML = scene(order.draw(target))
      const subject = order.count && target !== 1 ? order.subject + 's' : order.subject
      sample.setAttribute('aria-label', `${target} ${subject}`)
      choices.replaceChildren(...puzzle.choices.map(value => {
        const button = document.createElement('button')
        button.type = 'button'
        button.setAttribute('aria-label', value)
        button.innerHTML = (order.tile ? order.tile(value) : `<span>${value}</span>`) +
          (order.count ? dots(value) : '') + `<i class="puzzle-check">${icons.check}</i>`
        button.onclick = () => onAnswer(puzzle, value)
        return button
      }))
    }
    if (!panel.open) panel.showModal()
    // Let a child replay the whole hint by tapping the same tile again,
    // even after the first animation has finished.
    if (missed !== null && panel.classList.contains('has-hint')) {
      panel.classList.remove('has-hint')
      void panel.offsetWidth
    }
    panel.classList.toggle('has-hint', missed !== null)
    for (const [i, button] of [...choices.children].entries()) {
      button.disabled = solved
      button.classList.toggle('matched', solved && puzzle.choices[i] === target)
      button.classList.toggle('retry', puzzle.choices[i] === missed)
    }
    status.textContent = solved ? 'Well done!' : missed !== null ? 'Look again and try another.' : ''
  }

  return { show, close: () => panel.close() }
}
