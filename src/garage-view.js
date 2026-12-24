import { icons } from './icons.js'
import { createGarage, parts, slots } from './garage.js'
import { customerPicture, flag, garageScene, partPicture } from './garage-art.js'
import './garage.css'

export function createGarageView(glove) {
  const garage = createGarage()
  const view = document.createElement('section')
  view.className = 'garage'
  view.innerHTML = `
    <div class="garage-bay">
      <div class="garage-shutter"></div>
      <button class="customer"></button>
      <div class="garage-tools">
        ${slots.map(name => `<button data-slot="${name}"></button>`).join('')}
        <button class="test-drive" aria-label="Test drive">${flag}</button>
      </div>
    </div>
    <div class="parts-tray">
      <button class="drive-again" data-initial aria-label="Drive again">${icons.replay}</button>
      <button class="next-customer"></button>
    </div>
    <span class="sr-only" role="status"></span>`

  const customer = view.querySelector('.customer')
  const flagButton = view.querySelector('.test-drive')
  const next = view.querySelector('.next-customer')
  const again = view.querySelector('.drive-again')
  const choices = []
  const tabs = [...view.querySelectorAll('[data-slot]')]
  const hand = `<span class="workshop-hand">${glove}</span>`

  function show(testing = false) {
    const { selected, driving, slot, ready } = garage
    view.classList.toggle('driving', driving)
    view.classList.toggle('testing', testing)
    view.dataset.wheels = selected.wheels ?? ''
    view.dataset.tool = selected.tool ?? ''
    view.dataset.hat = selected.hat ?? ''
    customer.innerHTML = garageScene(garage, testing)
    customer.setAttribute('aria-label', (driving ? 'Drive again in the ' : 'Try the parts on the ') + garage.customer)
    view.querySelector('[role=status]').textContent = garage.customer + ' · ' +
      (driving ? 'Thank you!' : ready ? 'Ready to drive' : 'Choose ' + slot)
    tabs.forEach(button => {
      const name = button.dataset.slot
      const part = selected[name]
      button.setAttribute('aria-label', 'Change ' + name + (part ? ', ' + part : ''))
      button.setAttribute('aria-pressed', String(!driving && name === slot))
      button.classList.toggle('missing', !part)
      button.innerHTML = partPicture(part ?? parts[name][0])
    })
    flagButton.hidden = !ready || driving
    flagButton.innerHTML = flag + (!driving && ready ? hand : '')
    again.hidden = next.hidden = !driving
    next.innerHTML = customerPicture(garage.nextCustomer) + icons.arrow
    next.setAttribute('aria-label', 'Next customer, ' + garage.nextCustomer)
    const options = parts[slot]
    while (choices.length > options.length) choices.pop().remove()
    options.forEach((part, i) => {
      if (!choices[i]) {
        const button = document.createElement('button')
        button.className = 'fit-part'
        if (!i) button.dataset.initial = ''
        again.before(button)
        choices.push(button)
      }
      const button = choices[i]
      button.hidden = driving
      button.setAttribute('aria-label', 'Fit ' + part)
      button.setAttribute('aria-pressed', String(selected[slot] === part))
      button.innerHTML = partPicture(part) + (!ready && !i ? hand : '')
      button.onclick = () => {
        garage.fit(part)
        show(true)
      }
    })
  }
  for (const tab of tabs) tab.onclick = () => {
    garage.edit(tab.dataset.slot)
    show()
  }
  customer.onclick = () => show(true)
  flagButton.onclick = () => {
    garage.drive()
    show()
    again.focus({ preventScroll: true })
  }
  again.onclick = () => show(true)
  next.onclick = () => {
    garage.next()
    show()
    choices[0].focus({ preventScroll: true })
  }
  show()
  return view
}
