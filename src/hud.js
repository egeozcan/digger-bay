import './style.css'

const machineNames = { excavator: 'Digger', truck: 'Truck', dozer: 'Dozer' }
const actionNames = { dig: 'Scoop', load: 'Load', tip: 'Tip', haul: 'Tip', grade: 'Spread' }
const workSteps = ['dig', 'load', 'tip', 'grade']

function icon(paths, viewBox = '0 0 32 32') {
  return `<svg viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`
}

const icons = {
  excavator: icon(
    '<path fill="currentColor" stroke="none" d="M3 23h13a3.5 3.5 0 0 1 0 7H3a3.5 3.5 0 0 1 0-7Z"/><path stroke="var(--emblem-cut, #ffcb45)" stroke-width="1.5" d="M4 26.5h11"/><path fill="currentColor" stroke="none" d="M2 17h4V9h8l2.7 8v4.4H2Z"/><path fill="var(--emblem-cut, #ffcb45)" stroke="none" d="M8.2 11.1h4.2l1.5 5.2H8.2Z"/><path stroke-width="3.1" d="m15 17 4.8-12.1 3-.1 5 10.5"/><path fill="currentColor" stroke-width="1.5" d="m26.2 13.5 3.8 1.4 1.4 5.4-2.7 2.4-6.1-.7 3.8-2.5Z"/>',
  ),
  truck: icon(
    '<path fill="currentColor" d="M2 10h16l-2 9H5Z"/><path d="M4 21h24m-9-.5v-8h6l4 4.5v3.5"/><circle fill="currentColor" cx="8" cy="23" r="2.9"/><circle fill="currentColor" cx="24" cy="23" r="2.9"/>',
  ),
  dozer: icon(
    '<rect fill="currentColor" x="3" y="21" width="18" height="6" rx="3"/><path d="M6 20v-6h5l2-7h6v12m-7-6h7l4 6m-2 2 6 3"/><path fill="currentColor" d="m26 17 2 7 3 2-6 1-2-8Z"/>',
  ),
  dig: icon(
    '<path d="m8 3.8 5.6 6.4m-1.6-9 5.3 6.1"/><path fill="currentColor" stroke="none" d="M13.2 8.3 18 5.9l5.8 8.4c1.4 2 .8 4.8-1.2 6.1L11 27.3a3.5 3.5 0 0 1-4.1-.5l-4.5-4.3 8 .1 4.5-5.3-2.8-5.2a2.7 2.7 0 0 1 1.1-3.8Z"/><circle fill="var(--icon-cut, #ffcf49)" stroke="none" cx="16.9" cy="10.9" r="1.5"/><path stroke-width="2.7" d="m24.7 23.8.8 1m-6.1 1.8.1.1m8.3 1.1.1.1"/>',
  ),
  load: icon(
    '<path d="m4 3.4 3.8 3.5 3.1 2.9"/><path fill="currentColor" stroke="none" d="m12 4.9 6.1 5.1-2.7 6.2-6.2 2-4.5-2.3 5.4-2.4 1.9-3.4-2.5-3.2Z"/><path d="M13 21h16l-2 6H14l-2.4-7.6H9"/><path d="m20.5 15 .4.6m3.3 1.3.2.3"/><circle fill="currentColor" stroke="none" cx="16" cy="30" r="1.6"/><circle fill="currentColor" stroke="none" cx="25" cy="30" r="1.6"/>',
  ),
  tip: icon(
    '<path fill="currentColor" stroke="none" d="m1 17 13.8-10.9 5.5 5.5-13.6 9.9Z"/><path d="M6 23h23l-1-6-4-3h-5v7m3-6v4h5"/><circle fill="currentColor" cx="9" cy="26.2" r="2.4"/><circle fill="currentColor" cx="24" cy="26.2" r="2.4"/><path d="m2 22-.1.1m1.9 3-.1.1"/>',
  ),
  grade: icon(
    '<path d="M3 8h7l3 5v6M4 15h7m3 2 8 4"/><rect fill="currentColor" x="1" y="21" width="14" height="5.5" rx="2.7"/><path fill="currentColor" d="m20.3 12.5 3 9.2 5.3 3.1-9.2.6-2.2-11.2Z"/><path d="M18 29h12"/>',
  ),
  sound: icon(
    '<path fill="currentColor" stroke="none" d="M5 12h4.7l7-5.5c1-.7 2.1-.3 2.1 1.1v16.8c0 1.4-1.1 1.8-2.1 1.1l-7-5.5H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2Z"/><path d="M22.4 11.8a6.6 6.6 0 0 1 0 8.4m3.5-11.8a11 11 0 0 1 0 15.2"/>',
  ),
  muted: icon(
    '<path fill="currentColor" stroke="none" d="M5 12h4.7l7-5.5c1-.7 2.1-.3 2.1 1.1v16.8c0 1.4-1.1 1.8-2.1 1.1l-7-5.5H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2Z"/><path d="m22 13 6 6m0-6-6 6"/>',
  ),
  pause: icon(
    '<rect x="7.5" y="6" width="6.2" height="20" rx="2" fill="currentColor" stroke="none"/><rect x="18.3" y="6" width="6.2" height="20" rx="2" fill="currentColor" stroke="none"/>',
  ),
  play: icon(
    '<path d="M10 5.6a2 2 0 0 1 3-.9l15.3 9.6a2 2 0 0 1 0 3.4L13 27.3c-1.3.8-3 .1-3-1.7Z" stroke="none" fill="currentColor"/>',
  ),
  check: icon('<path d="m5 17 7 7L27 8" stroke-width="4"/>'),
  arrow: icon('<path d="m8 19 8-8 8 8" stroke-width="4.3"/>'),
  space: icon('<path d="M3 13v5h26v-5"/>'),
}
icons.haul = icons.tip

const stepLabel = (index, total) => `Step ${index + 1} of ${total}`
const titleForSound = (muted) => (muted ? 'Turn sound on' : 'Mute sound')

export function createHUD({ onAction, onSelect, onSound, onPause, onMove }) {
  const root = document.createElement('div')
  root.className = 'game-ui'
  root.innerHTML = `
    <header class="yard-heading">
      <div class="game-brand" aria-label="Digger Bay">
        <div class="brand-emblem">${icons.excavator}</div>
        <h1>Digger Bay</h1>
      </div>
      <div class="job-card" role="status" aria-live="polite">
        <div class="job-picto" aria-hidden="true">${icons.dig}</div>
        <div class="job-copy">
          <strong class="job-title">Scoop sand</strong>
          <div class="job-progress"></div>
        </div>
      </div>
    </header>
    <div class="game-options">
      <button class="ui-square sound-toggle" type="button" aria-label="Mute sound" title="Mute sound">${icons.sound}</button>
      <button class="ui-square pause-toggle" type="button" aria-label="Pause game" title="Pause game (Esc)">${icons.pause}</button>
    </div>
    <div class="drive-control">
      <div class="control-disc drive-disc" role="group" aria-label="Drive with the joystick or arrow keys">
        <span class="drive-arrow north">${icons.arrow}</span>
        <span class="drive-arrow east">${icons.arrow}</span>
        <span class="drive-arrow south">${icons.arrow}</span>
        <span class="drive-arrow west">${icons.arrow}</span>
        <div class="drive-knob"><i></i><i></i><i></i></div>
      </div>
      <div class="control-hint arrows-hint" aria-hidden="true"><kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd></div>
    </div>
    <div class="machine-dock" role="group" aria-label="Choose a vehicle">
      ${Object.entries(machineNames)
        .map(
          ([id, name], i) => `
        <button type="button" class="machine-tile" data-machine="${id}" title="${name} (${i + 1})" aria-label="${id === 'truck' ? 'Dump truck' : id === 'dozer' ? 'Bulldozer' : 'Excavator'}">
          <span class="machine-number" aria-hidden="true">${i + 1}</span>
          <span class="machine-picture" aria-hidden="true">${icons[id]}</span>
          <span class="machine-name">${name}</span>
        </button>`,
        )
        .join('')}
    </div>
    <div class="work-control">
      <button class="control-disc work-button" type="button" aria-label="Scoop" title="Scoop (Space)">
        <span class="work-face"><span class="work-icon">${icons.dig}</span><span class="work-name">Scoop</span></span>
      </button>
      <div class="control-hint work-hint" aria-hidden="true">${icons.space}<span>Space</span></div>
    </div>
    <div class="pause-screen" hidden>
      <section class="pause-card" role="dialog" aria-modal="true" aria-labelledby="pause-heading">
        <div class="pause-emblem" aria-hidden="true">${icons.excavator}</div>
        <h2 id="pause-heading">Paused</h2>
        <div class="pause-actions">
          <button type="button" class="ui-square dialog-sound" aria-label="Mute sound">${icons.sound}</button>
          <button type="button" class="dialog-play" aria-label="Resume game">${icons.play}<span>Play</span></button>
        </div>
      </section>
    </div>`
  document.body.append(root)

  const find = (name) => root.querySelector('.' + name)
  const workButton = find('work-button')
  const jobProgress = find('job-progress')
  const drive = find('drive-disc')
  const sound = find('sound-toggle')
  const dialogSound = find('dialog-sound')
  const pause = find('pause-toggle')
  const dialog = find('pause-screen')
  const resume = find('dialog-play')
  const machines = [...root.querySelectorAll('[data-machine]')]
  let state = {}
  let pointer = null
  let celebrationTimer

  function release() {
    if (pointer === null) return
    const activePointer = pointer
    pointer = null
    if (drive.hasPointerCapture(activePointer)) drive.releasePointerCapture(activePointer)
    drive.style.setProperty('--dx', '0px')
    drive.style.setProperty('--dy', '0px')
    drive.classList.remove('moving')
    onMove(0, 0)
  }

  function steer(event) {
    if (event.pointerId !== pointer) return
    const rect = drive.getBoundingClientRect()
    const dx = event.clientX - rect.left - rect.width / 2
    const dy = event.clientY - rect.top - rect.height / 2
    const distance = Math.hypot(dx, dy)
    const travel = rect.width * 0.27
    const scale = distance > travel ? travel / distance : 1
    drive.style.setProperty('--dx', (dx * scale).toFixed(2) + 'px')
    drive.style.setProperty('--dy', (dy * scale).toFixed(2) + 'px')
    onMove((dx * scale) / travel, (-dy * scale) / travel)
  }

  drive.addEventListener('pointerdown', (event) => {
    if (pointer !== null || event.button !== 0 || state.paused) return
    event.preventDefault()
    pointer = event.pointerId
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
  window.addEventListener('blur', release)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release()
  })

  workButton.addEventListener('click', () => {
    if (!state.busy && !state.paused) onAction()
  })
  machines.forEach((button) => button.addEventListener('click', () => onSelect(button.dataset.machine)))
  pause.addEventListener('click', onPause)
  resume.addEventListener('click', onPause)
  sound.addEventListener('click', onSound)
  dialogSound.addEventListener('click', onSound)
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return
    event.preventDefault()
    const nextButton = document.activeElement === resume ? dialogSound : resume
    nextButton.focus()
  })

  function setState(next) {
    const old = state
    state = { ...old, ...next }
    const { active, action, job, step, total, paused, muted, busy, suggested } = state
    if (action !== old.action) {
      find('work-icon').innerHTML = icons[action] || icons.dig
      const name = actionNames[action] || 'Go'
      find('work-name').textContent = name
      workButton.setAttribute('aria-label', name)
      workButton.title = name + ' (Space)'
    }
    if (job !== old.job) find('job-title').textContent = job
    if (step !== old.step || total !== old.total) {
      find('job-picto').innerHTML = icons[workSteps[step % workSteps.length]] || icons.dig
      jobProgress.innerHTML = Array.from(
        { length: total },
        (_, i) => `<i class="${i < step ? 'done' : i === step ? 'current' : ''}"></i>`,
      ).join('')
      jobProgress.setAttribute('aria-label', stepLabel(step, total))
    }
    if (active !== old.active || suggested !== old.suggested) {
      machines.forEach((button) => {
        const id = button.dataset.machine
        button.setAttribute('aria-pressed', String(active === id))
        button.classList.toggle('suggested', suggested === id && active !== id)
      })
    }
    if (busy !== old.busy) {
      workButton.classList.toggle('working', !!busy)
      workButton.setAttribute('aria-disabled', String(!!busy))
    }
    if (muted !== old.muted) {
      for (const button of [sound, dialogSound]) {
        button.innerHTML = muted ? icons.muted : icons.sound
        button.setAttribute('aria-label', titleForSound(muted))
        button.title = titleForSound(muted)
      }
    }
    if (paused !== old.paused) {
      dialog.hidden = !paused
      root.classList.toggle('is-paused', !!paused)
      for (const child of root.children) if (child !== dialog) child.inert = !!paused
      if (paused) {
        release()
        resume.focus({ preventScroll: true })
      } else if (old.paused) {
        pause.focus({ preventScroll: true })
      }
    }
  }

  function setIcons(sources) {
    for (const button of machines) {
      const source = sources[button.dataset.machine]
      if (!source) continue
      const image = new Image()
      image.alt = ''
      image.draggable = false
      image.onload = () => button.querySelector('.machine-picture').replaceChildren(image)
      image.src = source
    }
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

  setState({
    active: 'excavator',
    action: 'dig',
    job: 'Scoop sand',
    step: 0,
    total: 4,
    paused: false,
    muted: false,
    busy: false,
  })
  return { setState, setIcons, release, celebrate }
}
