import { boostStrips, formatScore, outingCue, outings, timedOuting } from './outings.js'

// Pictograms use the same painted fills and rounded outlines as the machine controls.
const pictures = {
  bell: '<path fill="#f3bd56" d="M7 23c4-3 3-7 4-11a6 6 0 0 1 12 0c1 4 0 8 4 11z"/><path d="M14 26q3 4 6 0M16 5V3M4 13l-2-1m27-4 2-2"/>',
  duck: '<path fill="#ffd36d" d="M3 18q6 3 12-1c-4-7 0-13 6-12 7 0 8 11 2 14-1 6-6 10-12 9-5-1-8-4-8-10Z"/><path fill="#e99456" d="m25 11 6 2-6 2"/><circle cx="22" cy="10" r="1"/><path d="M9 22q3 2 6-1"/>',
  flag: '<path d="M6 29V5"/><path fill="#fff3d2" d="M6 5c8-5 12 5 21 0v15c-9 5-13-5-21 0Z"/><path stroke="none" fill="#386570" d="m8 6 5 0v5l-5-1zm5 5 6 1v5l-6-2zm6-4 6 0v5l-6 0z"/>',
  case: '<rect fill="#e9b360" x="3" y="10" width="26" height="17" rx="3"/><path d="M11 10V7q0-2 2-2h6q2 0 2 2v3M9 11v15m14-15v15"/>',
  hook: '<path d="M17 2v9"/><rect fill="#edb34f" x="10" y="7" width="14" height="7" rx="2"/><path d="M17 14v4c0 3 6 2 5 6-1 6-10 5-11-2"/><path d="m7 8-3 3m2 3-3 3"/>',
  ball: '<circle fill="#fff1d2" cx="16" cy="16" r="13"/><path fill="#488b82" d="m16 9 6 5-3 7h-7l-2-7zm-9-3 3 1-3 6-4 1m21-8-2 2 4 6 3 1M9 26l3-4 6 1 2 5"/>',
}
const picture = key => '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + pictures[key] + '</svg>'

// Small survey-map symbols mirror the landmarks visible from the cab.
const mapDetails = {
  sandpit: '<path fill="#d2af8a" d="M-31-7h14V10h-14ZM15-13h18v27H15Z"/><g stroke="#9e7560" stroke-width=".28"><path d="M-29-7v17m2-17v17m2-17v17m2-17v17m2-17v17m2-17v17"/></g><circle cx="-26" cy="3.5" r="1.6" fill="#b85648"/><circle cx="28.5" cy="-5.5" r="3.3" fill="#df6654" stroke="#fff3d2" stroke-width=".5"/>',
  pond: '<path fill="#8fbbb2" d="M-20-19h2q7 9 2 17t-1 24h-5ZM-16 22q10-4 18-2t17-3v7h-35Z"/><path d="M-12-12q-6 10-2 23t20 8" fill="none" stroke="#bcaa81" stroke-width="1.3"/><g fill="#73b6af"><circle cx="21.5" cy="2.5" r="2.2"/><circle cx="23" cy="-7.5" r="1.9"/><circle cx="1" cy="-20.5" r="2.3"/></g><g fill="#739574"><circle cx="-10" cy="-15" r="1.4"/><circle cx="1" cy="20.5" r="1.4"/><circle cx="13" cy="-15" r="1.6"/></g>',
  road: '<rect x="-20" y="-32" width="40" height="14" rx="2" fill="#d5cbb6"/><g fill="none" stroke="#9ca9a5" stroke-width="3.6"><path d="M-21-19v39m41-39v39M-22-17h44m-44 35.6h44M-5-17v36"/></g><circle cx="0" cy="-25.5" r="2.8" fill="#6ab5b8" stroke="#fff3d2" stroke-width=".5"/><g fill="#b7ba9d"><rect x="-16" y="-10" width="4" height="3"/><rect x="4" y="3" width="5" height="4"/><rect x="8" y="-9" width="3" height="5"/><rect x="24" y="-11" width="7" height="24" rx="1"/></g>',
  depot: '<path d="M-14-13q-4 6-2 19t8 12l18 3" fill="none" stroke="#b6a36a" stroke-width="1.1"/><path d="M-24.5 14v-36.5H19" fill="none" stroke="#d8b65c" stroke-width=".9"/><path d="M-18 25h36" stroke="#80969b" stroke-width="3"/><g fill="#93a6a4"><rect x="12" y="19" width="3" height="3"/><rect x="16" y="-6" width="3" height="5"/><rect x="-31" y="-10" width="4" height="16"/></g>',
  bridge: '<path d="m-19-9 10 5 5 8h13l9 8" fill="none" stroke="#b2a68c" stroke-width="2.8"/><ellipse cx="2" cy="-20" rx="13" ry="5" fill="#e6ede8"/><path d="M-9 20.6H9" stroke="#957858" stroke-width="2"/><circle cx="-5" cy="-20.5" r="1.4" fill="#fffdf6" stroke="#537880" stroke-width=".4"/><g fill="#648e77"><path d="m-16 13 1.5 3h-3zm29-24 1.5 3h-3z"/></g>',
  free: '<path d="M-7.8-32H7.8v14H-7.8ZM17-10h16v14H17ZM-32-12h15v16h-15Z" fill="#caa77f"/><path d="M-7-31H7v12H-7ZM-7-24H7" fill="none" stroke="#fff1d2" stroke-width=".4"/><path d="M-3.5-30h7" stroke="#457d74" stroke-width=".8"/>',
}

export function createOutingHUD(root, onStart, onEnd) {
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
  const workName = root.querySelector('.work-name')
  const workButton = root.querySelector('.work-button')
  launch.onclick = onStart
  find('outing-exit').onclick = () => { onEnd(); launch.focus({ preventScroll: true }) }
  const mapToggle = find('map-toggle')
  let level, current, player, liveTarget, pin, line, dots, oldText
  mapToggle.onclick = () => {
    const expanded = !panel.classList.contains('large-map')
    panel.classList.toggle('large-map', expanded)
    mapToggle.setAttribute('aria-expanded', String(expanded))
  }
  function drawMap(id, site) {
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
      launch.innerHTML = '<span class="outing-stamp">'+art+'</span><span>'+site.name+'</span><span aria-hidden="true">↗</span>'
      launch.setAttribute('aria-label', 'Play '+site.name)
      launch.title = 'Explore the site · '+site.name
      panel.style.setProperty('--outing-ink', site.color)
      find('outing-art').innerHTML = art
      find('outing-title').textContent = site.name
      drawMap(levelId, site)
    }
    panel.hidden = !run
    launch.hidden = job.hidden = Boolean(run)
    launch.disabled = state.busy
    if (!run) { current = null; return }
    const cue = outingCue(run)
    if (current !== run) {
      current = run
      drawMap(levelId, run.site)
      panel.classList.remove('large-map')
      mapToggle.setAttribute('aria-expanded', 'false')
      oldText = ''
    }
    hint.textContent = run.blocked && !run.ready ? 'The approach is blocked. Steer to the ring.' : cue.text
    find('outing-district').textContent = run.done ? 'Outing complete' : 'Site outing'
    find('outing-serve').hidden = levelId !== 'free' || !run.arrived || run.done
    const showMeter = !run.done && (run.ready || run.hold) && !timedOuting(levelId)
    mapToggle.hidden = showMeter || run.done
    meter.hidden = !showMeter
    find('winch-control').hidden = !(showMeter && levelId === 'bridge')
    if (showMeter) {
      const t = levelId === 'sandpit' ? 0.92 : run.landingMarks[Math.min(2, Math.max(0,run.round - Number(run.hold > 0)))]
      band.style.left = (t * 100 - 8)+'%'
    }
    const info = find('outing-record')
    info.hidden = best == null
    if (best != null) info.textContent = 'Best '+formatScore(levelId, best)
    for (const [i, dot] of dots.entries()) {
      const visited = levelId === 'pond' ? run.followers.some(f => f.home === i) : i < run.step
      dot.setAttribute('fill', visited || run.done ? '#87a892' : site.color)
    }
    workButton.hidden = root.querySelector('.work-hint').hidden = false
    workButton.disabled = state.paused || Boolean(run.hold)
    workButton.classList.toggle('ready', run.ready && !run.hold || run.done)
    workName.textContent = cue.button
    workIcon.innerHTML = picture(site.icon)
    workButton.setAttribute('aria-label', cue.button)
    workButton.title = cue.button+' (Space)'
    root.querySelector('.empty-bucket').hidden = true
    root.querySelector('.route-arrow').hidden = true
  }
  function update(v) {
    const run = current
    if (!run) return
    const { id } = run
    if (!mapToggle.hidden && !run.done) {
      player.setAttribute('transform', 'translate('+v.x+' '+v.z+') rotate('+(-v.yaw * 180/Math.PI)+')')
      const target = run.approach?.stop === run.target ? run.approach : run.target
      liveTarget.setAttribute('cx',target.x)
      liveTarget.setAttribute('cy',target.z)
      pin.setAttribute('cx',target.x)
      pin.setAttribute('cy',target.z)
      line.setAttribute('x1',v.x)
      line.setAttribute('y1',v.z)
      line.setAttribute('x2',target.x)
      line.setAttribute('y2',target.z)
    }
    if (!meter.hidden) needle.style.left = 100 * (run.hold ? run.lastSwing : run.swing)+'%'
    let text
    if (run.done) text = formatScore(id, run.score)
    else if (!timedOuting(id)) text = (Math.min(3,run.round + Number(!run.hold)))+' / 3  ·  '+run.points+' pts'
    else if (id === 'road') text = 'Gate '+Math.min(5,run.step)+' / 5  ·  '+formatScore(id, run.elapsed)
    else if (id === 'free') text = run.round+' / 3 goals  ·  '+formatScore(id, run.elapsed)
    else text = run.step+(id === 'pond' ? ' / 3 ducklings' : ' / 2 carts')+'  ·  '+formatScore(id, run.elapsed)
    if (text !== oldText) { stats.textContent = text; oldText = text }
  }
  return { setState, update }
}
