import { halfFootprint } from './worksite-geometry.js'

// Service roads and their sidings are joined to the original project yard.
// Rectangles describe drivable vehicle centres, including room at the shoreline.
const yard = [-36, 36, -11, 39]
const point = (x, z, yaw) => ({ x, z, yaw })
// `tall` lists what towers over the ground there, as [x, z, to x, to z, radius,
// height], for judging what a child can see.
export const outings = {
  sandpit: {
    name: 'Midway bell', icon: 'bell', color: '#b04d3c',
    roads: [
      [-38, 46, -44, 24],
      [-52, -28, -24, 24],
      [36, 56, -34, 24],
    ],
    stops: [point(-20.25, 3.5, -Math.PI / 2)],
    directions: ['Take the boardwalk to the bell tower.'],
    tall: [[-26.2, 3.5, -26.2, 3.5, 1.3, 6.4]],
    fixtures: [[-26.2, 3.5, 1.35], [-24, -36, 1.2], [14, -38, 1.2], [44, 15, 1.2], [28.5, -5.5, 3.1], [-32, -41, 1.8], [34, -41, 1.3]],
  },
  pond: {
    name: 'Duckling roundup', icon: 'duck', color: '#52815d',
    roads: [
      [-36, 52, -42, 26],
      [-50, -28, -32, 24],
      [-40, 44, -52, -32],
    ],
    stops: [point(-12.4, -11.9), point(-14.6, 1.2), point(-9, 17.5), point(10.8, 18.7, Math.PI / 2)],
    directions: ['Find the duckling by the willow.', 'Find the duckling by the mill.', 'Find the last duckling in the reeds.', 'Lead the family to the nesting dock.'],
    fixtures: [[-46, 20, 1.8], [-48, -24, 1.8], [48, 24, 1.8], [52, -16, 1.8], [-32, -50, 1.8], [34, -50, 1.8], [44, -38, 1.8], [28.8, 10.5, 2.2]],
  },
  road: {
    name: 'Signal sprint', icon: 'flag', color: '#386d79',
    roads: [
      [-48, 52, -48, 20.5],
    ],
    stops: [point(0, -17, Math.PI / 2), point(20, -8), point(20, 15), point(-12, 18.6), point(-20.7, -3), point(0, -17)],
    directions: ['Roll under the checkered arch to start the clock.', 'Turn onto East Street. Gold arrows give a boost.', 'Hit the gold arrows on East Street.', 'Cut across Market Square.', 'Turn up West Street.', 'Race back to the checkered arch!'],
    tall: [[0, -20.7, 0, -13.3, 0.3, 5.4]],
    fixtures: [[-34, 15, 1.1], [38, 15, 1.1], [38, -12, 1.1], [-34, -12, 1.1], [-7.8, -12.9, 0.18], [-2.2, 17.4, 0.18], [0, -25.5, 2.7]],
  },
  depot: {
    name: 'Baggage express', icon: 'case', color: '#366c8b',
    roads: [
      [-52, 52, -46, 24],
    ],
    stops: [point(-13.7, -12.8, 0), point(-13.7, 16, 0), point(8.8, 20.7, Math.PI / 2)],
    directions: ['Collect the blue cart at the baggage shed.', 'Collect the red cart on the far apron.', 'Tow both carts to the moving belt.'],
    // The sorting shed, its ramp and the four sides of the gantry.
    tall: [
      [15.8, 16.3, 15.8, 18.3, 1.6, 3.2], [11, 17.3, 14.4, 17.3, 0.8, 1.8],
      [-0.5, 16.7, 12.7, 16.7, 0.3, 5], [-0.5, 21.2, 12.7, 21.2, 0.3, 5],
      [-0.5, 16.7, -0.5, 21.2, 0.3, 5], [12.4, 16.7, 12.4, 21.2, 0.3, 5],
    ],
    fixtures: [[14.9, 17.3, 1.45], [-31.2, 11.5, 1.8]],
  },
  bridge: {
    name: 'Skyhook drop', icon: 'hook', color: '#826385',
    roads: [
      [-48, 52, -46, 20.8],
      [-48, -12, 18, 26],
      [12, 52, 18, 26],
    ],
    stops: [point(0, 14.6, 0)],
    directions: ['Drive to the timber loading gantry.'],
    fixtures: [[-8.5, 20.7, 0.65], [8.5, 20.7, 0.65], [-5, -20.5, 1.1]],
  },
  firehouse: {
    name: 'Fire drill', icon: 'fire', color: '#c4513d',
    // The first rectangle holds the whole construction yard, so every machine
    // can leave its bay; the drill streets lie inside it too.
    roads: [
      [-30, 30, -14, 36],
    ],
    stops: [
      { ...point(15.5, 2, Math.PI / 2), basket: point(18.1, 2) },
      { ...point(10, 27.5, 0), basket: point(10, 30.1) },
      { ...point(-19.5, 26, -Math.PI / 2), basket: point(-22.1, 26) },
    ],
    directions: ['Find the smoking basket by the gate.', 'Find the smoking basket by the pond.', 'Find the last smoking basket by the hill.'],
    fixtures: [],
  },
  free: {
    name: 'Dockside football', icon: 'ball', color: '#277d77',
    roads: [
      yard,
      [-7.8, 7.8, -32, -8],
      [20, 52, -12, 8],
      [-52, -20, -13, 8],
    ],
    stops: [point(0, -17.3, Math.PI)],
    directions: ['Head down the jetty to kick off.'],
    fixtures: [[-3.5, -29.8, 0.17], [3.5, -29.8, 0.17], [51.2, 5.5, 1.8]],
  },
}

export function inDistrict(id, x, z) {
  return outings[id].roads.some(([left, right, near, far]) => x >= left && x <= right && z >= near && z <= far)
}

// Each smoking basket stands beside its stop, a solid post for every machine.
for (const { basket } of outings.firehouse.stops) outings.firehouse.fixtures.push([basket.x, basket.z, 0.9])

// The gates leave a wide turning lane between their signal posts.
for (const [i, p] of outings.road.stops.slice(0, -1).entries()) {
  const sideways = [0, 3].includes(i)
  for (const sign of [-1, 1]) outings.road.fixtures.push([p.x + (sideways ? 0 : sign * 3.6), p.z + (sideways ? sign * 3.6 : 0), 0.17])
}
export const boostStrips = [
  point(10.2, -15.1, 1.25), point(20, 1.1, 0), point(1.5, 17.9, -Math.PI / 2), point(-20.4, 6.1, Math.PI),
]
export const goalLine = -29.8
export const marshHides = [
  ...outings.pond.stops.slice(0, 3),
  point(10.5, -12.3), point(13.4, 9.5), point(-4.3, -13.1),
]
const marshHints = [
  ...outings.pond.directions.slice(0, 3),
  'Find the duckling on Fern Bank.', 'Find the duckling by the east trail.', 'Find the duckling near the north hide.',
]
const marshRoutes = [[0, 1, 2], [4, 5, 1], [3, 0, 2]]
const shots = [[0, -21.8, 0], [-3.6, -21.6, 1.65], [3.6, -22.2, -1.65]]
export const bellPad = point(-24.6, 3.5)
export const kickContact = 0.52
export const strikeContact = 0.46
export const bellPeak = strikeContact + 0.49
export const bellDuration = 1.85
export const dropContact = 1.48
export const dropDuration = 2.15
export const bagInterval = 1.2
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))

export function createOuting(id, visit = 0) {
  let site = outings[id]
  if (id === 'pond') {
    const hides = marshRoutes[visit % marshRoutes.length]
    site = { ...site, stops: [...hides.map(i => marshHides[i]), site.stops.at(-1)],
      directions: [...hides.map(i => marshHints[i]), site.directions.at(-1)] }
  }
  const landingMarks = visit % 2 ? [0.29, 0.80, 0.53] : [0.74, 0.19, 0.46]
  return {
    id, site, landingMarks, target: site.stops[0], approach: null,
    done: false, ready: false, arrived: false, message: '',
    step: 0, round: 0, points: 0, elapsed: 0, score: null, hold: 0,
    swing: 0.18, lastSwing: 0, dropFrom: 0, actionTime: 0, deliveries: [],
    guided: false, toot: 0, finale: 0, cheers: [-0.2, -0.39, -0.58],
    autoIn: null, shot: null, queuedKick: false, boostCooldown: 0,
    trolley: 0.18, velocity: 0, sway: 0, swaySpeed: 0, winchInput: 0, nudge: 0, nudgeTime: 0,
    followers: [], unloadTime: 0, unloaded: 0, boost: 0, strips: new Set(),
  }
}

// Aim through the star in the net. Each tool needs its own run-up.
export function ballApproach(ball, type = 'excavator', aim = 0) {
  const yaw = Math.atan2(aim - ball.x, goalLine - ball.z)
  const gap = type === 'excavator' ? 5.85 : 4.12
  return point(ball.x - gap * Math.sin(yaw), ball.z - gap * Math.cos(yaw), yaw)
}

export function kickOff(run, ball, type) {
  const [x, z, aim] = shots[run.round]
  Object.assign(ball, { x, z, vx: 0, vz: 0, height: 0, vy: 0 })
  run.ballZ = z
  run.aim = aim
  run.target = ballApproach(ball, type, aim)
  run.approach = run.shot = null
  run.ready = run.queuedKick = false
}

export function followerStart(id, stop) {
  return id === 'pond' ? point(stop.x - 4.25, stop.z - 0.65, 0.27)
    : point(stop.x - 3.45, stop.z - 3.3, 0.35)
}

function addFollower(run) {
  const stop = run.target
  run.followers.push({ home: run.site.stops.indexOf(stop), ...followerStart(run.id, stop), age: 0 })
}
function follow(run, v, dt) {
  let leader = v
  const duck = run.id === 'pond'
  for (const [i, tail] of run.followers.entries()) {
    tail.age += dt
    const hitch = duck ? 0 : (i === 0 ? halfFootprint[v.type][1] : 1.08)
    const dx = leader.x - hitch * Math.sin(leader.yaw) - tail.x
    const dz = leader.z - hitch * Math.cos(leader.yaw) - tail.z
    const gap = duck ? (i === 0 ? 3.7 : 1.55) : 1.78
    const length = Math.hypot(dx, dz)
    if (length > 0.001 && (!duck || length > gap)) {
      const limit = dt * (duck ? 7.8 : 9)
      const advance = Math.max(-limit, Math.min(length - gap, limit))
      tail.x += advance * dx / length
      tail.z += advance * dz / length
      tail.yaw = Math.atan2(dx, dz)
    }
    if (duck) {
      // Give a newly called duck room to waddle around its siblings and
      // the rear of the cab when the train takes a tight turn.
      for (let j = -1; j < i; j++) {
        const neighbor = j === -1 ? v : run.followers[j]
        const dx = tail.x - neighbor.x, dz = tail.z - neighbor.z
        const safe = j === -1 ? halfFootprint[v.type][1] + 0.98 : 1.4
        const gap = Math.hypot(dx, dz)
        if (gap > 0 && gap < safe) {
          tail.x += (safe - gap) * dx / gap
          tail.z += (safe - gap) * dz / gap
        }
      }
    }
    leader = tail
  }
}

function finish(run, score, message, signal) {
  run.done = true
  run.autoIn = null
  run.score = score
  run.message = message
  signal('finish')
}
function nextStop(run, v) {
  run.previousTarget = run.target
  run.autoIn = run.id === 'road' ? 0 : 1.1
  run.step++
  run.approach = null
  run.target = run.site.stops[run.step]
  if (run.id === 'pond' && run.step < 3) {
    const waiting = run.site.stops.slice(0, 3).filter((_, i) => !run.followers.some(f => f.home === i))
    run.target = waiting.reduce((a, b) => distance(v, a) < distance(v, b) ? a : b)
  }
  run.ready = false
}

// The same clock drives contact, the sound cue, and the animated mechanism.
function advanceMachine(run, dt, signal) {
  const bell = run.id === 'sandpit'
  const duration = bell ? bellDuration : dropDuration
  const previous = run.actionTime
  run.hold = Math.max(0, run.hold - dt)
  run.actionTime = duration - run.hold
  const crossed = t => previous < t && run.actionTime >= t
  if (bell) {
    if (crossed(strikeContact)) signal('bonk')
    if (crossed(bellPeak)) signal(run.lastSwing >= 0.85 ? 'bell' : 'clang')
  } else {
    // Assist the last traverse before paying out cable, even on an early tap.
    const u = clamp(run.actionTime / 0.9)
    const alignment = u * u * (3 - 2 * u)
    run.trolley = run.startTrolley + (run.lastSwing - run.startTrolley) * alignment
    run.sway = (run.dropFrom - run.startTrolley) * (1 - alignment)
    run.swing = run.trolley + run.sway
    if (crossed(dropContact)) {
      run.deliveries.push(run.lastSwing)
      signal('place')
    }
  }
  if (run.hold) return false
  if (run.round === 3) finish(run, run.points, bell ? 'Three big hits!' : 'All three delivered!', signal)
  else run.message = ''
  return true
}

function advanceHook(run, dt) {
  run.nudgeTime = Math.max(0, run.nudgeTime - dt)
  const input = run.winchInput || (run.nudgeTime > 0 ? run.nudge : 0)
  const acceleration = (input * 0.46 - run.velocity) * 4.8
  run.velocity += acceleration * dt
  run.trolley = clamp(run.trolley + run.velocity * dt, 0.055, 0.945)
  if (run.trolley <= 0.055 || run.trolley >= 0.945) run.velocity = 0
  run.swaySpeed += (-23 * run.sway - 2.8 * run.swaySpeed - acceleration * 0.82) * dt
  run.sway = clamp(run.sway + run.swaySpeed * dt, -0.09, 0.09)
  run.swing = run.trolley + run.sway
}

function advancePitch(run, dt, v, ball, signal) {
  if (run.hold) {
    run.hold = Math.max(0, run.hold - dt)
    if (run.hold) return false
    kickOff(run, ball, v.type)
    run.autoIn = 0
    run.message = ''
    return true
  }
  const crossed = run.ballZ > goalLine && ball.z <= goalLine && Math.abs(ball.x) <= 3.05 && ball.height < 1.75
  run.ballZ = ball.z
  if (crossed) {
    run.round++
    run.shot = null
    run.ready = false
    run.message = 'Goal!'
    if (run.round === 3) finish(run, run.elapsed, 'Hat trick!', signal)
    else {
      run.hold = 1.45
      signal('goal')
    }
    return true
  }
  if (run.shot) {
    const shot = run.shot
    shot.age += dt
    if (!shot.hit && shot.age >= kickContact) {
      shot.hit = true
      const dx = shot.aim - ball.x, dz = goalLine - ball.z
      const flight = clamp(Math.hypot(dx, dz) / 10.6, 0.55, 1.45)
      ball.vx = dx / flight
      ball.vz = dz / flight
      ball.vy = 4.9 * flight + 0.55 / flight
      signal('kick')
    }
    if (shot.age < 2.3) return false
    kickOff(run, ball, v.type)
    run.autoIn = 0
    return true
  }
  const before = run.ready
  const target = ballApproach(ball, v.type, run.aim)
  if (distance(run.target, target) > 0.02) run.target = target
  const linedUp = distance(v, target) < 0.08 && Math.cos(v.yaw - target.yaw) > 0.999
  run.ready = linedUp && Math.hypot(ball.vx, ball.vz) < 0.25
  if (run.ready && run.queuedKick) playOuting(run, v, ball, signal)
  return before !== run.ready || Boolean(run.shot)
}

export function boost(run, signal) {
  if (run.boostCooldown > 0) return
  run.boost = 2.1
  run.boostCooldown = 1.15
  signal('boost')
}

export function advanceFinale(run, dt, signal) {
  if (run.id === 'pond' || run.id === 'bridge') {
    run.finale += dt
    for (let i = 0; i < 3; i++) run.cheers[i] += dt
  }
  if (run.id !== 'depot') return
  if (run.unloadTime > bagInterval * 6 + 1.43) return
  run.unloadTime += dt
  if (run.unloaded < 6 && run.unloadTime >= (run.unloaded + 0.89) * bagInterval) {
    run.unloaded++
    signal?.('bag')
  }
}

export function advanceOuting(run, dt, v, ball, signal) {
  if (run.done) {
    advanceFinale(run, dt, signal)
    return false
  }
  run.toot = Math.max(0, run.toot - dt)
  if (run.arrived) run.elapsed += dt
  follow(run, v, dt)
  const { id } = run
  const before = run.ready
  if (id === 'free' && run.arrived) return advancePitch(run, dt, v, ball, signal)
  if (run.hold) return advanceMachine(run, dt, signal)
  if (id === 'sandpit' && run.arrived) {
    run.swing = (1 - Math.cos(run.elapsed * (2.12 + run.round * 0.21))) / 2
  }
  if (id === 'bridge' && run.arrived) advanceHook(run, dt)
  const previousTarget = run.target
  if (id === 'pond' && run.step < 3 && !run.guided) {
    const nearby = run.site.stops.slice(0, 3).find((p, i) => distance(v, p) < 2.65 && !run.followers.some(f => f.home === i))
    if (nearby) run.target = nearby
  }
  const target = run.approach?.stop === run.target ? run.approach : run.target
  const radius = !run.guided ? 2.65 : id === 'road' ? 1.25 : 0.13
  run.ready = distance(v, target) < radius
  if (id === 'road' && run.arrived) {
    const wasBoosted = run.boost > 0
    run.boost = Math.max(0, run.boost - dt)
    run.boostCooldown = Math.max(0, run.boostCooldown - dt)
    const strip = boostStrips.find(p => !run.strips.has(p) && distance(v, p) < 2.3)
    if (strip) {
      run.strips.add(strip)
      run.boost = 2.4
      signal('boost')
    }
    if (!run.ready && wasBoosted !== (run.boost > 0)) return true
  }
  if (id === 'road' && run.ready) {
    run.arrived = true
    if (run.step === run.site.stops.length - 1) finish(run, run.elapsed, 'Over the line!', signal)
    else {
      nextStop(run)
      signal('checkpoint')
    }
    return true
  }
  if (run.ready && !run.arrived) {
    run.arrived = true
    if (id === 'free') {
      kickOff(run, ball, v.type)
      run.autoIn = 0
    }
    return true
  }
  return before !== run.ready || previousTarget !== run.target
}

export function playOuting(run, v, ball, signal) {
  if (run.done || run.hold || run.shot || !run.ready) return
  const { id } = run
  if (id === 'sandpit' || id === 'bridge') {
    const bell = id === 'sandpit'
    run.dropFrom = run.swing
    run.startTrolley = run.trolley
    const mark = run.landingMarks[run.round]
    const accuracy = bell ? run.swing : 1 - clamp(Math.abs(run.swing - mark) * 2.5)
    const score = Math.round(30 + 70 * accuracy)
    run.points += score
    // End every visit with a ringing bell. Timing still earns extra points.
    run.lastSwing = bell ? (run.round === 2 || run.swing >= 0.68 ? 1 : 0.34 + 0.7 * run.swing) : mark
    run.velocity = run.swaySpeed = run.nudgeTime = run.winchInput = 0
    run.round++
    run.actionTime = 0
    run.hold = bell ? bellDuration : dropDuration
    run.message = bell ? 'Up it goes!' : 'Coming down!'
    if (bell) {
      const reach = distance(v, bellPad)
      run.useBucket = v.type === 'excavator' && reach > 3 && reach < 5.3
    }
    signal(bell ? 'start' : 'hoist')
  } else if (id === 'pond' || id === 'depot') {
    const duck = id === 'pond'
    if (run.step < run.site.stops.length - 1) {
      addFollower(run)
      nextStop(run, v)
      signal(duck ? 'quack' : 'hitch')
    } else finish(run, run.elapsed, duck ? 'Family home!' : 'Bags delivered!', signal)
  } else if (id === 'firehouse') {
    signal('spray')
    if (run.step < run.site.stops.length - 1) nextStop(run, v)
    else finish(run, run.elapsed, 'Fires out!', signal)
  } else if (id === 'free') {
    run.queuedKick = false
    run.shot = { age: 0, aim: run.aim, hit: false, x: ball.x, z: ball.z }
    run.ready = false
    signal('start')
  }
}

export const timedOuting = id => id !== 'sandpit' && id !== 'bridge'
export const formatScore = (id, value) => timedOuting(id) ? value.toFixed(1) + ' s' : value + ' pts'

export function outingCue(run) {
  const { id, site, ready, step } = run
  if (run.done) return { text: run.message, button: 'Again', icon: 'replay' }
  if (run.hold || run.shot) return { text: run.message || 'Here we go!', button: run.message === 'Goal!' ? 'Goal!' : 'Go!' }
  if (id === 'road' && run.arrived) return { text: run.boost > 0 ? 'Super speed!' : 'Race through the stars!', button: 'Turbo', icon: 'boost' }
  if (id === 'free' && run.arrived) return {
    text: ready ? 'Tap the ball!' : 'Get ready to kick!',
    button: ready ? 'Kick' : 'Line up',
  }
  if (!ready) {
    const text = site.directions[id === 'pond' ? site.stops.indexOf(run.target) : step]
    return run.guided && !run.blocked ? { text, button: 'Beep', icon: 'horn' } : { text, button: 'Drive', icon: 'drive' }
  }
  if (id === 'sandpit') return { text: 'Tap when it glows!', button: 'Strike' }
  if (id === 'bridge') return { text: 'Tap the star to drop!', button: 'Drop' }
  if (id === 'firehouse') return { text: 'Spray the fire!', button: 'Spray', icon: 'water' }
  if (id === 'pond') return step === 3
    ? { text: 'Bring them home!', button: 'Nest' }
    : { text: 'Tap the duckling!', button: 'Whistle' }
  return step === 2
    ? { text: 'Send the bags!', button: 'Unload' }
    : { text: 'Tap the cart!', button: 'Hitch' }
}
