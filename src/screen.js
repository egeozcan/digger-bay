import { icons } from './icons.js'

function protectGameGestures() {
  const page = document.documentElement
  const viewport = window.visualViewport
  // Safari can override a viewport zoom limit. If the page was already
  // enlarged, leave pinch-to-shrink available until it fits again.
  const enlarged = () => viewport?.scale > 1.01
  const sync = () => page.classList.toggle('zoomed', enlarged())
  sync()
  viewport?.addEventListener('resize', sync)
  const preventZoom = event => {
    if (!enlarged() && event.cancelable) event.preventDefault()
  }
  for (const type of ['gesturestart', 'gesturechange']) {
    document.addEventListener(type, preventZoom, { passive: false })
  }
  document.addEventListener('touchmove', event => {
    // Don't cancel individual pointer streams. A child can steer and tap
    // the horn at the same time.
    if (event.touches.length > 1) preventZoom(event)
  }, { passive: false })
}

export function setupScreen(menu) {
  protectGameGestures()
  const page = document.documentElement
  const fullscreen = menu.querySelector('.fullscreen-toggle')
  const install = menu.querySelector('.install-app')
  const installed = matchMedia('(display-mode: standalone)')
  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const canFullscreen = document.fullscreenEnabled || document.webkitFullscreenEnabled
  let prompt

  function help(title, message) {
    const dialog = document.createElement('dialog')
    dialog.className = 'install-help'
    dialog.innerHTML = `<h2>${title}</h2><p>${message}</p><form method="dialog"><button>OK</button></form>`
    dialog.onclose = () => dialog.remove()
    document.body.append(dialog)
    dialog.showModal()
  }

  function sync() {
    const active = document.fullscreenElement || document.webkitFullscreenElement
    const standalone = installed.matches || navigator.standalone
    fullscreen.hidden = !canFullscreen && (!apple || standalone)
    fullscreen.title = active ? 'Exit fullscreen' : 'Enter fullscreen'
    if (!canFullscreen) fullscreen.title = 'How to play without browser bars'
    fullscreen.setAttribute('aria-label', fullscreen.title)
    fullscreen.innerHTML = active ? icons.shrink : icons.fullscreen
    install.hidden = standalone || !!active || !(apple || prompt)
  }
  function appleHelp(title) {
    help(title, 'In Safari, tap <b>Share</b> and choose <b>Add to Home Screen</b>. Look under More if needed. Turn on <b>Open as Web App</b> if shown, then tap <b>Add</b>. Launch Digger Bay from the new icon.')
  }
  fullscreen.onclick = async () => {
    if (!canFullscreen) return appleHelp('Play without browser bars')
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        await (document.exitFullscreen || document.webkitExitFullscreen).call(document)
      } else {
        await (page.requestFullscreen || page.webkitRequestFullscreen).call(page)
      }
    } catch {
      help('Fullscreen unavailable', 'Try opening the game in its own browser tab or from your Home Screen.')
    }
  }
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, sync)
  installed.addEventListener('change', sync)
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    prompt = event
    sync()
  })
  window.addEventListener('appinstalled', () => {
    prompt = null
    install.hidden = true
  })
  install.onclick = async () => {
    if (!prompt) return appleHelp('Add Digger Bay')
    const request = prompt
    prompt = null
    sync()
    try {
      await request.prompt()
    } catch {
      help('Install Digger Bay', 'Open your browser menu and choose Install or Add to Home Screen.')
    }
  }
  sync()
}
