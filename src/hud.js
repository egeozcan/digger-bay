import './style.css'

const machineNames = { excavator: 'Digger', truck: 'Truck', dozer: 'Dozer' }
const actionNames = {
  dig: 'Scoop',
  load: 'Load',
  tip: 'Tip',
  haul: 'Tip',
  grade: 'Spread',
  bank: 'Empty',
  next: 'Next',
}
const levelNames = { sandpit: 'Sandpit', pond: 'Duck Pond', road: 'Bay Road', free: 'Free Play' }

function icon(paths, viewBox = '0 0 32 32') {
  return `<svg viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`
}

// Each project uses the same illustration on the job card and in the chooser.
const levelArt = {
  sandpit: icon(
    '<ellipse cx="32" cy="51" rx="27" ry="5" fill="#e2bb79" stroke="none"/><g stroke="#9e662e" stroke-width="2"><path fill="#edb65f" d="m9 47 2-23h5v4h4v-4h5l1 24Zm29 1 1-24h5v4h4v-4h5l2 24Z"/><path fill="#ffce73" d="m21 49 2-31h5v4h5v-4h5l2 31Z"/><path fill="#a76b38" d="M27 49v-7a4 4 0 0 1 8 0v7"/><path d="M31 17V4" stroke="#546463"/><path fill="#f37856" stroke="#bc5739" d="m32 4 12 3-12 5Z"/></g><path stroke="#f8d995" stroke-width="2" d="M13 33h6m22 3h7m-22-9h7"/><g stroke="#945a3f" stroke-width="1.8"><path fill="#f08559" d="M43 40h15l-2 12H46Z"/><path d="M46 39c0-8 9-8 9 0" fill="none"/></g>',
    '0 0 64 58',
  ),
  pond: icon(
    '<ellipse cx="32" cy="43" rx="27" ry="9.5" fill="#5bbec6" stroke="#35959e" stroke-width="2"/><path d="m11 43 7 1m22 4 11-2" stroke="#c3f1e7" stroke-width="2"/><path d="M10 36V23m4 14 2-18" fill="none" stroke="#62924b" stroke-width="2"/><path d="m10 24-.8-5.3m7 .3.8-5.5" stroke="#a56c42" stroke-width="3"/><path d="M19 32c3 2 7 3 12 1-2-2-3-5-2-9 1-5 5-9 11-9 7 0 11 5 10 11-.6 4-3 6-7 7-1 6-6 10-13 10-7 1-13-3-14-10-1-2 1-3 3-1Z" fill="#ffd154" stroke="#bf892e" stroke-width="2"/><path d="m48 24 9 3-9 3" fill="#f68d48" stroke="#c76e3d" stroke-width="1.5"/><path d="M25 35q4 4 10-1" stroke="#e9a43f" stroke-width="2.5"/><circle cx="44" cy="22" r="1.7" fill="#344346" stroke="none"/>',
    '0 0 64 58',
  ),
  road: icon(
    '<path d="M5 45c2-7 14-9 25-8 14 1 20-7 26-4 9 3 3 16-8 19-16 5-45 3-43-7Z" stroke="none" fill="#96bf80"/><path d="M10 50c-7-8 1-17 19-21 17-4 20-9 11-19l7-1c11 9 13 19-6 27-9 4-13 8-8 15Z" fill="#667a7c" stroke="#466266" stroke-width="2"/><path d="M20 46c-.5-2 1-4 3-5m6-4 7-3m7-5 4-4m1-7-2-4" stroke="#fff4cc" stroke-width="2.4"/><path d="m43 44 5-14h3l5 14" fill="#f47e48" stroke="#b65c38" stroke-width="1.8"/><path d="m46 38 7 .3" stroke="#fff4d8" stroke-width="3"/><path d="M42 45h15" stroke="#475f61" stroke-width="3.6"/>',
    '0 0 64 58',
  ),
  free: icon(
    '<ellipse cx="32" cy="49" rx="26" ry="5.5" stroke="none" fill="#d3bd96"/><g stroke-width="1.8"><path d="m9 32 10-5 11 5v15l-11 5-10-6Z" fill="#69b7ab" stroke="#438d81"/><path d="m9 32 10 5 11-5m-11 5v15" stroke="#438d81"/><path d="m25 33 12-6 13 6v14l-13 6-12-6Z" fill="#ef9867" stroke="#b96c4b"/><path d="m25 33 12 6 13-6m-13 6v14" stroke="#b96c4b"/><path d="m24 17 10-5 11 5v13l-11 5-10-5Z" fill="#ffcc5e" stroke="#c2933a"/><path d="m24 17 10 5 11-5m-11 5v13" stroke="#c2933a"/></g><path d="m52 15 .5-4m3 7 4-1m-8 5-1 2" stroke="#db9b47" stroke-width="2" />',
    '0 0 64 58',
  ),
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
  bank: icon(
    '<path d="m4 3 7 6"/><path fill="currentColor" stroke="none" d="m12 4 6 5-2 6-6 2-5-2 5-2 2-3-3-3Z"/><path d="m17 17 1 1m4 1 .5.5"/><path fill="currentColor" stroke="none" d="m5 28 8-6 3 1 5-5 10 10Z"/>',
  ),
  next: icon(
    '<path fill="currentColor" stroke="none" d="M16.8 3.8c1-.7 2-.4 2.8.4L30 14.6a2 2 0 0 1 0 2.8L19.6 27.8c-1.6 1.5-3.8.5-3.8-1.5V21H5.4A3.4 3.4 0 0 1 2 17.6v-3.2A3.4 3.4 0 0 1 5.4 11h10.4V5.8c0-.9.3-1.6 1-2Z"/>',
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
  replay: icon('<path d="M7 14a9.5 9.5 0 1 1 2 9M6 6v8h8" stroke-width="3.2"/>'),
  arrow: icon('<path d="m8 19 8-8 8 8" stroke-width="4.3"/>'),
  space: icon('<path d="M3 13v5h26v-5"/>'),
}
icons.haul = icons.tip

const stepLabel = (index, total) => `Step ${Math.min(index + 1, total)} of ${total}`
const titleForSound = (muted) => (muted ? 'Turn sound on' : 'Mute sound')

export function createHUD({ onAction, onSelect, onSound, onPause, onMove, onLevel }) {
  const root = document.createElement('div')
  root.className = 'game-ui'
  root.innerHTML = `
    <header class="yard-heading">
      <div class="game-brand" aria-label="Digger Bay">
        <div class="brand-emblem">${icons.excavator}</div>
        <h1>Digger Bay</h1>
      </div>
      <div class="job-card" role="status" aria-live="polite" aria-atomic="true">
        <div class="project-picture" aria-hidden="true"><span class="project-art"></span><span class="project-badge"></span></div>
        <div class="job-copy">
          <strong class="project-title"></strong>
          <div class="job-line"><span class="job-picto" aria-hidden="true"></span><span class="job-title"></span></div>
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
        <div class="pause-heading"><div class="pause-emblem" aria-hidden="true">${icons.excavator}</div><h2 id="pause-heading">Paused</h2></div>
        <div class="level-picker" role="group" aria-label="Choose a project">
          ${Object.entries(levelNames)
            .map(
              ([id, name], index) => `
            <button type="button" class="level-choice" data-level="${id}" aria-label="${name}">
              <span class="level-illustration" aria-hidden="true">${levelArt[id]}</span>
              <span class="level-choice-badge" aria-hidden="true">${id === 'free' ? '∞' : index + 1}</span>
              <span class="level-replay" aria-hidden="true">${icons.replay}</span>
              <span class="level-name">${name}</span>
            </button>`,
            )
            .join('')}
        </div>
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
  const levelChoices = [...dialog.querySelectorAll('.level-choice')]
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
  levelChoices.forEach((button) => button.addEventListener('click', () => onLevel(button.dataset.level)))
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return
    const first = levelChoices[0]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      resume.focus()
    } else if (!event.shiftKey && document.activeElement === resume) {
      event.preventDefault()
      first.focus()
    }
  })

  function setState(next) {
    const old = state
    state = { ...old, ...next }
    const {
      active,
      action,
      job,
      step,
      total,
      paused,
      muted,
      busy,
      suggested,
      levelId,
      levelNumber,
      levelTitle,
      complete,
      nextLevelId,
    } = state
    if (
      levelId !== old.levelId ||
      levelTitle !== old.levelTitle ||
      levelNumber !== old.levelNumber ||
      complete !== old.complete
    ) {
      const card = find('job-card')
      card.dataset.level = levelId
      card.classList.toggle('project-complete', complete)
      find('project-title').textContent = levelTitle || levelNames[levelId]
      find('project-art').innerHTML = levelArt[levelId] || levelArt.free
      const badge = find('project-badge')
      if (complete) badge.innerHTML = icons.check
      else badge.textContent = levelNumber || '∞'
      for (const button of levelChoices) {
        const selected = button.dataset.level === levelId
        button.setAttribute('aria-current', selected ? 'true' : 'false')
        button.setAttribute('aria-description', selected ? 'Replay this project' : 'Start this project')
        button.title = (selected ? 'Replay ' : 'Play ') + levelNames[button.dataset.level]
      }
      if (complete && !old.complete) celebrate()
    }
    if (action !== old.action) {
      find('work-icon').innerHTML = icons[action] || icons.dig
      find('job-picto').innerHTML = action === 'next' ? icons.check : icons[action] || icons.dig
      const name = actionNames[action] || 'Go'
      find('work-name').textContent = name
      workButton.setAttribute('aria-label', name)
      workButton.classList.toggle('next-project', action === 'next')
      workButton.title = name + ' (Space)'
    }
    if (action === 'next' && (action !== old.action || nextLevelId !== old.nextLevelId)) {
      workButton.title = 'Play ' + (levelNames[nextLevelId] || 'next project') + ' (Space)'
    }
    if (job !== old.job) find('job-title').textContent = job
    if (step !== old.step || total !== old.total) {
      jobProgress.innerHTML = Array.from(
        { length: total },
        (_, i) => `<i class="${i < step ? 'done' : i === step ? 'current' : ''}"></i>`,
      ).join('')
      jobProgress.setAttribute('aria-label', complete ? 'Project complete' : stepLabel(step, total))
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
    levelId: 'sandpit',
    levelTitle: levelNames.sandpit,
    levelNumber: 1,
    complete: false,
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
