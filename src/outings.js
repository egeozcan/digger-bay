import { halfFootprint } from './worksite-geometry.js'

// Service roads and their sidings are joined to the original project yard.
// Rectangles describe drivable vehicle centres, including room at the shoreline.
const yard = [-13.1, 13.1, -8.1, 15.1]
const point = (x, z, yaw) => ({ x, z, yaw })
export const outings = {
  sandpit: {
    name: 'Midway bell', icon: 'bell', color: '#b04d3c',
    roads: [
      [-16.5, 16, -12, 16],
      [-27, -10, -6.8, 9.6],
      [12, 31.5, -10, 12],
      [-16, 28, -23.5, -9.5],
    ],
    stops: [point(-21.8, 3.5, -Math.PI / 2)],
    directions: ['Take the boardwalk to the bell tower.'],
    fixtures: [[-26.2, 3.5, 1.35], [-9, -15, 1], [6, -15, 1], [16, 12, 1], [28.5, -5.5, 3.1]],
  },
  pond: {
    name: 'Duckling roundup', icon: 'duck', color: '#52815d',
    roads: [
      [-16.8, 15, -14.5, 19.8],
      [12, 30.5, -12.5, 14],
      [-14, 16, -26.5, -12],
    ],
    stops: [point(-12.4, -11.9), point(-14.6, 1.2), point(-9, 17.5), point(5, 18.7, 0)],
    directions: ['Find the duckling by the willow.', 'Find the duckling by the mill.', 'Find the last duckling in the reeds.', 'Lead the family to the nesting dock.'],
    fixtures: [[-18, 11, 1.6], [1, 21, 1.6], [-10, -16, 1.6], [17.6, 17, 1.6], [13, -16, 1.6], [28.8, 10.5, 2.2]],
  },
  road: {
    name: 'Signal sprint', icon: 'flag', color: '#386d79',
    roads: [
      [-21.7, 21.3, -18.4, 19.4],
      [18, 32.5, -18.4, 19.4],
      [-21.7, 21.3, -31.5, -16],
    ],
    stops: [point(0, -17, Math.PI / 2), point(20, -8), point(20, 15), point(-12, 18.6), point(-20.7, -3), point(0, -17)],
    directions: ['Roll under the checkered arch to start the clock.', 'Turn onto East Street. Gold arrows give a boost.', 'Hit the gold arrows on East Street.', 'Cut across Market Square.', 'Turn up West Street.', 'Race back to the checkered arch!'],
    fixtures: [[-16, 14, 1], [16, 13, 1], [14, -11, 1], [-17, -10, 1], [-7.8, -12.9, 0.18], [-2.2, 17.4, 0.18], [0, -25.5, 2.7]],
  },
  depot: {
    name: 'Baggage express', icon: 'case', color: '#366c8b',
    roads: [
      [-18.2, 16.8, -15.5, 22.8],
      [-31.5, -15, -15.5, 18],
      [-22, 22, -28.5, -13],
    ],
    stops: [point(-13.7, -12.8, 0), point(-13.7, 16, 0), point(8.8, 20.7, Math.PI / 2)],
    directions: ['Collect the blue cart at the baggage shed.', 'Collect the red cart on the far apron.', 'Tow both carts to the moving belt.'],
    fixtures: [[13.4, 20.7, 1.25], [-31.2, 11.5, 1.8]],
  },
  bridge: {
    name: 'Skyhook drop', icon: 'hook', color: '#826385',
    roads: [
      [-17.5, 17.5, -13.8, 20.5],
      [15, 32, -12, 13],
      [-21, 20, -26.5, -11],
    ],
    stops: [point(0, 15.8, 0)],
    directions: ['Drive to the timber loading gantry.'],
    fixtures: [[-8.5, 20.7, 0.65], [8.5, 20.7, 0.65], [-5, -20.5, 1.1]],
  },
  free: {
    name: 'Dockside football', icon: 'ball', color: '#277d77',
    roads: [
      yard,
      [-5.8, 5.8, -22, -6],
      [-7.8, 7.8, -32, -18],
      [11, 20, -4.8, -0.8],
      [18, 33, -9.5, 3.5],
      [-20, -11, -7.2, -3.0],
      [-32, -18, -11.5, 3.5],
    ],
    stops: [point(0, -17.3, Math.PI)],
    directions: ['Head down the jetty to kick off.'],
    fixtures: [[-3.5, -29.8, 0.17], [3.5, -29.8, 0.17], [32.4, 2.2, 1.5]],
  },
}

export function inDistrict(id, x, z) {
  return outings[id].roads.some(([left, right, near, far]) => x >= left && x <= right && z >= near && z <= far)
}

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
const shots = [[0, -21.8], [-3.6, -21.6], [3.6, -22.2]]
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

export function createOuting(id, visit = 0) {
  let site = outings[id]
  if (id === 'pond') {
    const hides = marshRoutes[visit % marshRoutes.length]
    site = { ...site, stops: [...hides.map(i => marshHides[i]), site.stops.at(-1)],
      directions: [...hides.map(i => marshHints[i]), site.directions.at(-1)] }
  }
  const landingMarks = visit % 2 ? [0.32, 0.78, 0.46] : [0.72, 0.27, 0.61]
  return {
    id, site, landingMarks, target: site.stops[0], approach: null,
    done: false, ready: false, arrived: false, message: '',
    step: 0, round: 0, points: 0, elapsed: 0, score: null, hold: 0,
    swing: 0, lastSwing: 0, dropFrom: 0,
    trolley: 0.18, velocity: 0, sway: 0, swaySpeed: 0, winchInput: 0, nudge: 0, nudgeTime: 0,
    followers: [], boost: 0, strips: new Set(),
  }
}

export function kickOff(run, ball) {
  const [x, z] = shots[run.round]
  Object.assign(ball, { x, z, vx: 0, vz: 0 })
  run.ballZ = z
}
function addFollower(run, v) {
  const stop = run.target
  run.followers.push({ home: run.site.stops.indexOf(stop), x: stop.x - 1.7, z: stop.z - 1.7, yaw: v.yaw })
}
function follow(run, v, dt) {
  let leader = v
  const duck = run.id === 'pond'
  for (const [i, tail] of run.followers.entries()) {
    const hitch = duck ? 0 : (i === 0 ? halfFootprint[v.type][1] : 1.08)
    const dx = leader.x - hitch * Math.sin(leader.yaw) - tail.x
    const dz = leader.z - hitch * Math.cos(leader.yaw) - tail.z
    const gap = duck ? (i === 0 ? 3.1 : 1.05) : 1.78
    const length = Math.hypot(dx, dz)
    if (length > 0.001 && (!duck || length > gap)) {
      const limit = dt * (duck ? 6.4 : 12)
      const advance = Math.max(-limit, Math.min(length - gap, limit))
      tail.x += advance * dx / length
      tail.z += advance * dz / length
      tail.yaw = Math.atan2(dx, dz)
    }
    leader = tail
  }
}

export function ballApproach(ball) {
  // Approach from behind so the player arrives facing the goal.
  const dx = -ball.x, dz = goalLine - ball.z
  const length = Math.hypot(dx, dz) || 1
  return point(ball.x - 3.2 * dx / length, ball.z - 3.2 * dz / length, Math.atan2(dx, dz))
}
function finish(run, score, message, signal) {
  run.done = true
  run.score = score
  run.message = message
  signal('finish')
}
function nextStop(run, v) {
  run.step++
  run.approach = null
  run.target = run.site.stops[run.step]
  if (run.id === 'pond' && run.step < 3) {
    const waiting = run.site.stops.slice(0, 3).filter((_, i) => !run.followers.some(f => f.home === i))
    run.target = waiting.reduce((a, b) => distance(v, a) < distance(v, b) ? a : b)
  }
  run.ready = false
}

export function advanceOuting(run, dt, v, ball, signal) {
  if (run.done) return false
  if (run.arrived) run.elapsed += dt
  follow(run, v, dt)
  const { id } = run
  const before = run.ready
  if (run.hold > 0) {
    run.hold = Math.max(0, run.hold - dt)
    if (run.hold > 0) return false
    if (run.round === 3) {
      finish(run, run.points, id === 'sandpit' ? 'Three swings!' : 'Shift complete!', signal)
      return true
    }
    run.message = ''
    if (id === 'free') {
      kickOff(run, ball)
      run.target = ballApproach(ball)
      run.ready = distance(v, ball) < 4.3
    }
    return true
  }
  if (id === 'sandpit' && run.arrived) {
    run.swing = (1 - Math.cos(run.elapsed * (2.6 + run.round * 0.26) + run.round * 0.65)) / 2
  }
  if (id === 'bridge' && run.arrived) {
    // The hanging load lags the trolley when it accelerates and swings past it when braking.
    run.nudgeTime = Math.max(0, run.nudgeTime - dt)
    const input = run.winchInput || (run.nudgeTime > 0 ? run.nudge : 0)
    const acceleration = (input * 0.52 - run.velocity) * 4.8
    run.velocity += acceleration * dt
    run.trolley = Math.max(0.055, Math.min(0.945, run.trolley + run.velocity * dt))
    if (run.trolley <= 0.055 || run.trolley >= 0.945) run.velocity = 0
    run.swaySpeed += (-23 * run.sway - 2.8 * run.swaySpeed - acceleration * 0.82) * dt
    run.sway = Math.max(-0.09, Math.min(0.09, run.sway + run.swaySpeed * dt))
    run.swing = run.trolley + run.sway
  }
  if (id === 'free' && run.arrived) {
    run.ready = distance(v, ball) < 4.3
    run.target = ballApproach(ball)
    const crossed = run.ballZ > goalLine && ball.z <= goalLine && Math.abs(ball.x) <= 3.05
    run.ballZ = ball.z
    if (crossed) {
      run.round++
      if (run.round === 3) finish(run, run.elapsed, 'Hat trick!', signal)
      else {
        run.hold = 0.95
        run.message = run.round === 1 ? 'Goal! Two more to go.' : 'Goal! One more for a hat trick.'
        signal('goal')
      }
      return true
    }
    return before !== run.ready
  }
  const previousTarget = run.target
  if (id === 'pond' && run.step < 3) {
    const nearby = run.site.stops.slice(0, 3).find((p, i) => distance(v, p) < 2.65 && !run.followers.some(f => f.home === i))
    if (nearby) run.target = nearby
  }
  const onApron = run.approach?.stop === run.target && distance(v, run.approach) < 1.45
  run.ready = Boolean(onApron) || distance(v, run.target) < (id === 'road' ? 2.5 : 2.65)
  if (id === 'road' && run.arrived) {
    const wasBoosted = run.boost > 0
    run.boost = Math.max(0, run.boost - dt)
    const strip = boostStrips.find(p => !run.strips.has(p) && distance(v, p) < 1.85)
    if (strip) {
      run.strips.add(strip)
      run.boost = 2.4
      signal('boost')
    }
    if (!run.ready && wasBoosted !== (run.boost > 0)) return true
  }
  if (id === 'road' && run.ready) {
    run.arrived = true
    if (run.step === run.site.stops.length - 1) finish(run, run.elapsed, 'Over the finish line!', signal)
    else {
      nextStop(run)
      signal('checkpoint')
    }
    return true
  }
  if (run.ready && !run.arrived) {
    run.arrived = true
    if (id === 'free') kickOff(run, ball)
    return true
  }
  return before !== run.ready || previousTarget !== run.target
}

export function playOuting(run, v, ball, signal) {
  if (run.done || run.hold || !run.ready) return
  const { id } = run
  if (id === 'sandpit' || id === 'bridge') {
    const bell = id === 'sandpit'
    run.dropFrom = run.swing
    const landing = Math.max(0, Math.min(1, run.swing + (run.velocity + run.swaySpeed) * 0.44))
    const accuracy = bell ? run.swing : Math.max(0, 1 - Math.abs(landing - run.landingMarks[run.round]) * 2.6)
    const score = Math.round(100 * accuracy)
    run.points += score
    run.lastSwing = bell ? run.swing : landing
    run.velocity = run.swaySpeed = 0
    run.round++
    run.hold = 1.3
    const cry = bell ? (score >= 85 ? 'Bell ringer!' : 'Clang!') : (score >= 80 ? 'On the mark!' : 'Crate landed!')
    run.message = cry + ' +' + score
    signal(bell ? (score >= 85 ? 'bell' : 'clang') : 'place')
  } else if (id === 'pond' || id === 'depot') {
    const duck = id === 'pond'
    if (run.step < run.site.stops.length - 1) {
      addFollower(run, v)
      nextStop(run, v)
      signal(duck ? 'quack' : 'hitch')
    } else finish(run, run.elapsed, duck ? 'Family home!' : 'Bags delivered!', signal)
  } else if (id === 'free') {
    ball.vx = 13.8 * Math.sin(v.yaw)
    ball.vz = 13.8 * Math.cos(v.yaw)
    signal('kick')
  }
}

export const timedOuting = id => id !== 'sandpit' && id !== 'bridge'
export const formatScore = (id, value) => timedOuting(id) ? value.toFixed(1) + ' s' : value + ' pts'

export function outingCue(run) {
  const { id, site, ready, step } = run
  if (run.done) return { text: run.message, button: 'Again' }
  if (run.hold > 0) return { text: run.message, button: 'Wait' }
  if (id === 'free' && run.arrived) return {
    text: 'Face the net and kick, or push the ball across the line.',
    button: ready ? 'Kick' : 'Line up',
  }
  if (id === 'road' && run.boost > 0) return { text: 'Speed boost! '+site.directions[step], button: 'Drive there' }
  if (!ready || id === 'road') return { text: site.directions[id === 'pond' ? site.stops.indexOf(run.target) : step], button: 'Drive there' }
  if (id === 'sandpit') return { text: 'Strike when the needle reaches gold.', button: 'Strike' }
  if (id === 'bridge') return { text: 'Steer the hook left or right. Steady the crate over the stripes, then drop.', button: 'Drop' }
  if (id === 'pond') return step === 3
    ? { text: 'Call the family onto the nesting dock.', button: 'Nest' }
    : { text: 'Whistle to bring the duckling along.', button: 'Whistle' }
  return step === 2
    ? { text: 'Send the bags up the conveyor.', button: 'Unload' }
    : { text: 'Hook the baggage cart onto your train.', button: 'Hitch' }
}
