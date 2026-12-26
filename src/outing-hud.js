import { Vector3 } from 'three'
import { bellPad, bellPeak, followerStart, boostStrips, formatScore, outingCue, outings, timedOuting } from './outings.js'

// Pictograms use the same painted fills and rounded outlines as the machine controls.
const pictures = {
  star: '<path fill="currentColor" d="m16 2 4.6 8.5 9.5 1.8-6.7 7 .9 9.8-8.3-4.3-8.5 4.3 1.2-9.8-6.8-7 9.5-1.8Z"/><path stroke="#fff" opacity=".7" d="m10 14 3-.8 2-4"/>',
  replay: '<path fill="#fff2b0" d="M9 10a9 9 0 1 1-2 9H2a14 14 0 1 0 4-13L2 2v12h11Z"/>',
  drive: '<path fill="#fff7cd" d="M3 16 16 3l13 13h-7v12H10V16Z"/>',
  boost: '<path fill="#fff7bd" d="m19 2-15 17h10L11 30l17-19H17Z"/>',
  trophy: '<path fill="#ffca31" d="M8 5h16v6q0 11-8 11T8 11ZM12 27h8l3 3H9Z"/><path d="M8 8H3q0 9 7 9m14-9h5q0 9-7 9m-6 5v5"/><path fill="#fff5c3" stroke="none" d="m16 8 1.6 3.3 3.4.5-2.6 2.6.6 3.6-3-1.7-3 1.7.6-3.6-2.6-2.6 3.4-.5Z"/>',
  bell: '<path fill="#f3bd56" d="M7 23c4-3 3-7 4-11a6 6 0 0 1 12 0c1 4 0 8 4 11z"/><path d="M14 26q3 4 6 0M16 5V3M4 13l-2-1m27-4 2-2"/>',
  duck: '<path fill="#ffd36d" d="M3 18q6 3 12-1c-4-7 0-13 6-12 7 0 8 11 2 14-1 6-6 10-12 9-5-1-8-4-8-10Z"/><path fill="#e99456" d="m25 11 6 2-6 2"/><circle cx="22" cy="10" r="1"/><path d="M9 22q3 2 6-1"/>',
  flag: '<path d="M6 29V5"/><path fill="#fff3d2" d="M6 5c8-5 12 5 21 0v15c-9 5-13-5-21 0Z"/><path stroke="none" fill="#386570" d="m8 6 5 0v5l-5-1zm5 5 6 1v5l-6-2zm6-4 6 0v5l-6 0z"/>',
  case: '<rect fill="#e9b360" x="3" y="10" width="26" height="17" rx="3"/><path d="M11 10V7q0-2 2-2h6q2 0 2 2v3M9 11v15m14-15v15"/>',
  hook: '<path d="M17 2v9"/><rect fill="#edb34f" x="10" y="7" width="14" height="7" rx="2"/><path d="M17 14v4c0 3 6 2 5 6-1 6-10 5-11-2"/><path d="m7 8-3 3m2 3-3 3"/>',
  fire: '<path fill="#ff8a3c" d="M16 30c-7 0-10-5-9-10 1-4 4-6 4-11 4 2 6 6 5 10 2-1 3-3 3-5 3 3 6 6 6 10 0 4-3 6-9 6Z"/><path fill="#ffd34a" stroke="none" d="M16 28c-3 0-4-2-4-4 0-2 2-3 2-6 2 2 4 3 4 6 1-1 1-2 1-3 1 1 2 3 1 4 0 2-1 3-4 3Z"/>',
  water: '<path fill="#7cc8ea" d="M16 3c5 7 10 12 10 18a10 10 0 0 1-20 0c0-6 5-11 10-18Z"/><path stroke="#fff" opacity=".7" d="M11 21q0 4 4 5"/>',
  ball: '<circle fill="#fff1d2" cx="16" cy="16" r="13"/><path fill="#488b82" d="m16 9 6 5-3 7h-7l-2-7zm-9-3 3 1-3 6-4 1m21-8-2 2 4 6 3 1M9 26l3-4 6 1 2 5"/>',
}
const picture = key => '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + pictures[key] + '</svg>'

// Small survey-map symbols mirror the landmarks visible from the cab.
const mapDetails = {
  sandpit: '<path fill="#d2af8a" d="M-54-24h32V24h-32ZM18-34h38v58H18ZM-54 16h110v8H-54Z"/><g stroke="#9e7560" stroke-width=".35"><path d="M-48-24v48m6-48v48m6-48v48m6-48v48"/></g><circle cx="-26" cy="3.5" r="2.2" fill="#b85648"/><circle cx="28.5" cy="-5.5" r="3.6" fill="#df6654" stroke="#fff3d2" stroke-width=".6"/>',
  pond: '<path fill="#8fbbb2" d="M-56-40h6v66h-6ZM-44 26h96v8h-96Z"/><path d="M-42-24q16-24 44-22t38 22 6 34-22 10" fill="none" stroke="#bcaa81" stroke-width="2"/><g fill="#73b6af"><circle cx="21.5" cy="2.5" r="2.5"/><circle cx="23" cy="-7.5" r="2.2"/><circle cx="1" cy="-20.5" r="2.6"/></g><g fill="#739574"><circle cx="-46" cy="20" r="2.2"/><circle cx="48" cy="24" r="2.2"/><circle cx="-32" cy="-50" r="2.2"/><circle cx="34" cy="-50" r="2.2"/></g>',
  road: '<rect x="-36" y="-38" width="72" height="17" rx="2" fill="#d5cbb6"/><g fill="none" stroke="#9ca9a5" stroke-width="4"><path d="M-42-48v69m21-69v69m41-69v69m26-69v69M-48-42h100M-48-17h100M-48 18.6h100M-5-17v36"/></g><circle cx="0" cy="-25.5" r="3" fill="#6ab5b8" stroke="#fff3d2" stroke-width=".6"/><g fill="#b7ba9d"><rect x="-37" y="-11" width="12" height="24" rx="1"/><rect x="24" y="-12" width="18" height="28" rx="1"/></g>',
  depot: '<path d="M-14-13q-4 6-2 19t8 12l18 3" fill="none" stroke="#b6a36a" stroke-width="1.3"/><path d="M-44 18v-56.5H44v56.5" fill="none" stroke="#d8b65c" stroke-width="1.1"/><path d="M-52 25h104" stroke="#80969b" stroke-width="4"/><g fill="#93a6a4"><rect x="12" y="19" width="3.5" height="3.5"/><rect x="-32" y="9" width="5" height="5"/></g>',
  bridge: '<path d="m-48-22 29 12 10 5 5 8h13l18 14 25 6" fill="none" stroke="#b2a68c" stroke-width="3.2"/><ellipse cx="2" cy="-26" rx="26" ry="12" fill="#e6ede8"/><path d="M-9 20.6H9" stroke="#957858" stroke-width="2.4"/><circle cx="-5" cy="-20.5" r="1.8" fill="#fffdf6" stroke="#537880" stroke-width=".5"/><g fill="#648e77"><path d="m-42 20 2 4h-4zm82-28 2 4h-4z"/></g>',
  firehouse: '<path d="M14-13v41M-16 25h46M-16 18v7M2 18v7M8 2h6" fill="none" stroke="#9c958b" stroke-width="5"/><rect x="-22" y="-8" width="30" height="26" rx="1" fill="#c9ad86"/><ellipse cx="-8" cy="32" rx="16" ry="6.8" fill="#a6b672"/><ellipse cx="11" cy="39.5" rx="6.5" ry="2.9" fill="#73b6af"/><circle cx="-8" cy="31.5" r="2.6" fill="#6ab5b8" stroke="#fff3d2" stroke-width=".6"/><rect x="-9.25" y="4.25" width="4.5" height="3.5" fill="#c4513d"/>',
  free: '<path d="M-7.8-32H7.8v21H-7.8ZM20-12h32v20H20ZM-52-13h32v21h-32Z" fill="#caa77f"/><path d="M-7-31H7v12H-7ZM-7-24H7" fill="none" stroke="#fff1d2" stroke-width=".5"/><path d="M-3.5-30h7" stroke="#457d74" stroke-width="1"/>',
}

export const spaceFocusSelector = 'button:focus-visible:not(.pause-toggle, .outing-launch, .workshop-launch, .machine-tile, .work-button)'

export function outingPicker() {
  return Object.entries(outings).map(([id, site]) =>
    `<button type="button" data-play="${id}" title="${site.name}" aria-label="Play ${site.name}" style="--tint:${site.color}">${picture(site.icon)}</button>`,
  ).join('')
}

function tapPoint(run, ball) {
  if (run.id === 'firehouse') return { ...run.target.basket, y: 1.0 }
  if (run.id === 'free') return { x: ball.x, z: ball.z, y: 0.75 }
  if (run.id === 'sandpit') return { ...bellPad, y: 1.26 }
  if (run.id === 'bridge') return { x: (0.5 - run.landingMarks[run.round]) * 13.5, y: 1, z: 19.32 }
  if (run.id === 'pond' && run.step === 3) return { x: 5, y: 1.6, z: 21.67 }
  if (run.id === 'depot' && run.step === 2) return { x: 12, y: 1.3, z: 17.3 }
  return { ...followerStart(run.id, run.target), y: run.id === 'pond' ? 0.55 : 1.13 }
}

export function createOutingHUD(root, onStart, onEnd, onAction, horn) {
  const launch = root.querySelector('.outing-launch')
  const panel = root.querySelector('.outing-panel')
  const job = root.querySelector('.job-card')
  const find = cls => panel.querySelector('.' + cls)
  const map = find('outing-map')
  const meter = find('outing-meter')
  const stats = find('outing-stats')
  const hint = find('outing-text')
  const needle = find('outing-needle')
  const band = find('outing-band')
  const workIcon = root.querySelector('.work-icon')
  const workButton = root.querySelector('.work-button')
  const stars = root.querySelector('.outing-stars')
  const winch = root.querySelector('.winch-control')
  const touch = root.querySelector('.outing-touch')
  const point = new Vector3()
  let earned, stamps
  touch.onclick = () => onAction()
  launch.onclick = () => onStart()
  find('outing-exit').onclick = () => { onEnd(); launch.focus({ preventScroll: true }) }
  const mapToggle = find('map-toggle')
  let level, current, player, liveTarget, pin, line, dots, oldText
  let playerX, playerZ, heading, targetX, targetZ
  mapToggle.onclick = () => {
    const expanded = !panel.classList.contains('large-map')
    panel.classList.toggle('large-map', expanded)
    mapToggle.setAttribute('aria-expanded', String(expanded))
  }
  function drawMap(id, site) {
    playerX = playerZ = heading = targetX = targetZ = undefined
    const { stops, roads, color } = site
    const path = stops.map(p => p.x + ',' + p.z).join(' ')
    const bounds = roads.reduce(([l,r,n,f], b) => [Math.min(l,b[0]), Math.max(r,b[1]), Math.min(n,b[2]), Math.max(f,b[3])], [Infinity,-Infinity,Infinity,-Infinity])
    const [l,r,n,f] = bounds
    map.setAttribute('viewBox', [l-3,n-3,r-l+6,f-n+6].join(' '))
    map.innerHTML = roads.map(([l,r,n,f]) => '<rect x="'+l+'" y="'+n+'" width="'+(r-l)+'" height="'+(f-n)+'" rx="2" fill="#e2e4cc"/>').join('') +
      mapDetails[id] + '<polyline points="'+path+'" fill="none" stroke="'+color+'" stroke-dasharray="1 1.3" stroke-width=".58"/>' +
      (id === 'road' ? boostStrips.map(p => '<path transform="translate('+p.x+' '+p.z+')" d="m0-1.6 1.1 1.5L0 1.5l-1.1-1.6Z" fill="#e1a239"/>').join('') : '') +
      stops.map(p => '<circle class="outing-stop" cx="'+p.x+'" cy="'+p.z+'" r="1.1"/>').join('') +
      '<line class="map-bearing" stroke="#486966" stroke-width=".5" stroke-dasharray=".9 1.4"/>' +
      '<circle class="live-target" r="2" fill="#fff3c9" fill-opacity=".72" stroke="'+color+'" stroke-width=".65"/><circle class="map-pin" r=".75" fill="'+color+'"/>' +
      '<path class="map-cab" d="m0 2.3-1.7-3.9L0-.9l1.7-.7Z" fill="#233e46" stroke="#fffced" stroke-width=".52"/>'
    dots = [...map.querySelectorAll('.outing-stop')]
    player = map.querySelector('.map-cab')
    liveTarget = map.querySelector('.live-target')
    pin = map.querySelector('.map-pin')
    line = map.querySelector('.map-bearing')
  }
  function setState(state, best) {
    const { levelId, outing: run } = state
    const site = outings[levelId]
    if (level !== levelId) {
      level = levelId
      const art = picture(site.icon)
      launch.innerHTML = art
      launch.setAttribute('aria-label', 'Play '+site.name)
      launch.title = 'Explore the site · '+site.name
      panel.style.setProperty('--outing-ink', site.color)
      find('outing-art').innerHTML = art
      find('outing-title').textContent = site.name
    }
    root.classList.toggle('playing-outing', !!run)
    root.classList.toggle('outing-finished', !!run?.done)
    panel.hidden = stars.hidden = !run
    winch.hidden = !run?.ready || run.id !== 'bridge' || run.done
    touch.hidden = true
    launch.hidden = job.hidden = Boolean(run)
    launch.disabled = state.busy
    if (!run) {
      workButton.classList.remove('power-hit')
      root.classList.remove('hook-ready')
      current = null
      return
    }
    const cue = outingCue(run)
    if (current !== run) {
      current = run
      drawMap(levelId, run.site)
      panel.classList.remove('large-map')
      mapToggle.setAttribute('aria-expanded', 'false')
      oldText = null
      earned = -1
      const count = levelId === 'road' ? 5 : levelId === 'pond' ? 4 : 3
      stars.innerHTML = ('<i>'+picture('star')+'</i>').repeat(count)
      stamps = [...stars.children]
    }
    hint.textContent = run.blocked && !run.ready ? 'The approach is blocked. Steer to the ring.' : cue.text
    find('outing-art').innerHTML = picture(run.done ? 'trophy' : site.icon)
    find('outing-serve').hidden = levelId !== 'free' || !run.arrived || run.done
    const showMeter = !run.done && (run.ready || run.hold) && !timedOuting(levelId)
    mapToggle.hidden = run.ready || run.done || levelId === 'free' && run.arrived
    meter.hidden = !showMeter
    root.classList.toggle('hook-ready', !winch.hidden)
    if (showMeter) {
      const t = levelId === 'sandpit' ? 0.84 : run.landingMarks[Math.min(2, Math.max(0,run.round - Number(run.hold > 0)))]
      const width = levelId === 'sandpit' ? 32 : 16
      band.style.width = width+'%'
      band.style.left = (t * 100 - width / 2)+'%'
    }
    const info = find('outing-record')
    info.hidden = !run.done || best == null
    if (best != null) info.textContent = 'Best '+formatScore(levelId, best)
    for (const [i, dot] of dots.entries()) {
      const visited = levelId === 'pond' ? run.followers.some(f => f.home === i) : i < run.step
      dot.setAttribute('fill', visited || run.done ? '#87a892' : site.color)
    }
    workButton.hidden = false
    workButton.disabled = state.paused || Boolean(run.hold || run.shot)
    find('outing-serve').disabled = Boolean(run.hold || run.shot)
    winch.querySelectorAll('button').forEach(button => { button.disabled = !!run.hold })
    workButton.classList.toggle('ready', (run.ready || levelId === 'road' && run.arrived) && !run.hold || run.done)
    workIcon.innerHTML = cue.icon === 'horn' ? horn : picture(cue.icon || site.icon)
    workButton.setAttribute('aria-label', cue.button)
    workButton.title = cue.button+' (Space)'
    root.querySelector('.empty-bucket').hidden = true
    root.querySelector('.route-arrow').hidden = true
  }
  function update(v, camera, ball, width, height) {
    const run = current
    if (!run) return
    const { id } = run
    if (!mapToggle.hidden && !run.done) {
      const target = run.approach?.stop === run.target ? run.approach : run.target
      if (v.x !== playerX || v.z !== playerZ || v.yaw !== heading) {
        playerX = v.x
        playerZ = v.z
        heading = v.yaw
        player.setAttribute('transform', 'translate('+v.x+' '+v.z+') rotate('+(-v.yaw * 180/Math.PI)+')')
        line.setAttribute('x1',v.x)
        line.setAttribute('y1',v.z)
      }
      if (target.x !== targetX || target.z !== targetZ) {
        targetX = target.x
        targetZ = target.z
        for (const dot of [liveTarget, pin]) {
          dot.setAttribute('cx', targetX)
          dot.setAttribute('cy', targetZ)
        }
        line.setAttribute('x2',targetX)
        line.setAttribute('y2',targetZ)
      }
    }
    const collected = run.done ? stamps.length : id === 'road' ? Math.max(0, run.step - 1)
      : id === 'bridge' ? run.deliveries.length
        : id === 'sandpit' ? run.round - Number(run.hold > 0 && run.actionTime < bellPeak)
          : id === 'free' ? run.round : run.step
    if (collected !== earned) {
      earned = collected
      stamps.forEach((star, i) => star.classList.toggle('earned', i < earned))
      stars.setAttribute('aria-label', earned+' of '+stamps.length+' stars')
    }
    const showHand = run.ready && !run.done && !run.hold && !run.shot && id !== 'road'
    if (showHand) {
      const { x, y, z } = tapPoint(run, ball)
      point.set(x, y, z).project(camera)
      touch.hidden = Math.abs(point.x) > 0.98 || Math.abs(point.y) > 0.96 || point.z > 1
      touch.style.transform = `translate(${Math.round((1 + point.x) * width / 2)}px,${Math.round((1 - point.y) * height / 2)}px)`
    } else touch.hidden = true
    if (!meter.hidden) needle.style.left = 100 * (run.hold && id === 'sandpit' ? run.lastSwing : run.swing)+'%'
    workButton.classList.toggle('power-hit', id === 'sandpit' && showHand && run.swing >= 0.68)
    let text = ''
    if (run.done) text = formatScore(id, run.score)
    else if (!timedOuting(id)) text = run.points+' pts'
    else if (id === 'road') text = formatScore(id, run.elapsed)
    if (text !== oldText) { stats.textContent = text; oldText = text }
  }
  return { setState, update }
}
