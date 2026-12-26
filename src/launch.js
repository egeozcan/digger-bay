import './style.css'
import './menu.css'
import { createMenu } from './menu.js'
import { createSound } from './sound.js'
import { setupScreen } from './screen.js'

const sound = createSound()
const menu = createMenu(sound)
setupScreen(menu)
menu.showModal()
menu.focus({ preventScroll: true })

// Leave the GPU idle while choosing a level. The first tap unlocks audio on iOS.
async function play(button) {
  if (menu.inert) return
  sound.wake()
  sound.effect('select')
  menu.inert = true
  button.setAttribute('aria-busy', 'true')
  try {
    const { start } = await import('./main.js')
    await start(button.dataset.level, sound, menu)
  } catch (error) {
    console.error(error)
    menu.innerHTML = `
      <section class="load-error">
        <h2>Couldn’t open the yard</h2>
        <p>Check your connection and make sure this browser supports WebGL 2.</p>
        <button type="button">Try again</button>
      </section>`
    menu.querySelector('button').onclick = () => location.reload()
  } finally {
    button.removeAttribute('aria-busy')
    menu.inert = false
  }
}
for (const button of menu.querySelectorAll('[data-level]')) button.onclick = () => play(button)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Offline play unavailable', error))
}
