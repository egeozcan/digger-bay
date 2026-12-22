import { findPlace } from './places.js'

// Night Shift: the moon button, five sleepy lanterns and a digger made of stars.
export const duskSeconds = 2.5
export const lanternKinds = ['star', 'fish', 'duck', 'truck', 'moon']
// How close the machine or the person comes to wake one.
export const wakeReach = 4
export const patience = 45
const shyHops = 2
const TAU = Math.PI * 2

// The sky shot: when the lines draw themselves, and when it is over.
export const showTimes = { cut: 0.25, draw: 0.8, drawn: 3.8, dig: 4.3, close: 7, end: 7.25 }
export const payoffSeconds = showTimes.drawn + 1
// The stars of the digger, on the 32-unit square of the button icons, and the
// order in which a finger would draw them.
export const diggerStars = [
  [3, 29.4], [17, 29.4], [19.4, 24], [1.2, 24], [1.6, 16.6], [7, 16], [7.6, 7.6],
  [13.6, 7.6], [16.4, 16.4], [21.4, 2.6], [28, 12.6], [31.6, 19.6], [28, 23.4], [22, 21.6],
]
export const diggerStrokes = [
  [3, 0], [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 2],
  [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 10],
]

// Where to look at the sky: x, z and compass heading in degrees. Open ground
// with trees and roofs low along the horizon and nothing in front of the stars.
// Each was looked at through the camera; the first without a machine wins.
const spots = {
  free: [[0, -10, 180], [0, 26, 30], [-24, 26, 300]],
  sandpit: [[-36, 2, 300], [24, -10, 30], [0, -10, 330]],
  pond: [[36, 14, 60], [-36, 14, 300], [0, -10, 330]],
  road: [[-12, 2, 270], [0, -10, 0], [24, 2, 30]],
  depot: [[-12, 14, 0], [24, 2, 30], [12, -10, 150]],
  bridge: [[-36, 2, 300], [36, -10, 90], [0, 14, 0]],
  firehouse: [[12, -10, 150], [-12, 26, 330], [-24, 14, 300]],
}
export const skyViews = Object.fromEntries(Object.entries(spots).map(([id, list]) =>
  [id, list.map(([x, z, degrees]) => ({ x, z, heading: degrees * Math.PI / 180 }))]))
// Tilt in radians. A tall phone looks a little higher to centre the picture.
export const skyTilt = 26 * Math.PI / 180, skyTiltTall = 29 * Math.PI / 180

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

export function createNight(yard, stage) {
  // `level` eases 0 (day) to 1 (night). A press half-way simply turns it round.
  // Lanterns: `state` is 'asleep', 'sneaking' or 'awake', `since` its age, and
  // `up` how far it has floated out of the ground.
  const view = {
    on: false, level: 0, badge: Boolean(yard.memory.constellation), met: Boolean(yard.memory.constellation),
    awake: 0, sleeper: null, clock: 0,
    lanterns: lanternKinds.map((kind, id) => ({
      id, kind, x: 0, z: 0, up: 0, present: false, state: 'asleep', since: 0, laugh: 0, hops: 0, lift: 0, shy: false,
      fromX: 0, fromZ: 0, toX: 0, toZ: 0, trip: 1,
    })),
    guide: { on: false, x: 0, z: 0, there: false },
    show: null,
  }
  const { lanterns, guide } = view
  const sleeper = { x: 0, z: 0 }
  let led, inviting, headed, sinceAnswer, sinceWake, placeIn, checkIn, due, driveSoon, finished, wanted, wantedFor
  function clear() {
    led = inviting = headed = due = driveSoon = false
    sinceAnswer = sinceWake = finished = wantedFor = 0
    wanted = null
    placeIn = 0.9
    checkIn = 1
    view.awake = 0
    view.sleeper = null
    view.show = null
    guide.on = false
    for (const lamp of lanterns) {
      Object.assign(lamp, { present: false, up: 0, state: 'asleep', since: 0, laugh: 0, hops: 0, lift: 0, shy: false, trip: 1 })
    }
  }
  clear()

  const sleeping = () => view.awake < lanterns.length
  const leading = () => led && view.on && sleeping() && !yard.outing
  // Clear of the other lanterns and of the place where the job happens.
  function keepOff(lamp, gap) {
    return [
      ...lanterns.filter(other => other !== lamp && other.present).map(({ x, z }) => ({ x, z, radius: gap })),
      ...yard.jobSpots.map(({ x, z }) => ({ x, z, radius: 6 })),
    ]
  }
  // The first is close and in front of the child; the rest lie around the yard.
  function place(lamp) {
    const { body } = yard
    const heading = body.yaw + 0.45 + lamp.id * TAU / lanterns.length
    const [min, max] = [[9, 14], [15, 24], [17, 30], [17, 30], [15, 24]][lamp.id]
    const spot = findPlace(yard, { min, max, heading, spread: 0.6, room: 1.5, avoid: keepOff(lamp, 10) }) ??
      findPlace(yard, { min: 9, max: 34, room: 1.3, avoid: keepOff(lamp, 9) }) ??
      findPlace(yard, { min: 6, max: 38, room: 1, avoid: keepOff(lamp, 5) })
    if (!spot) return false
    Object.assign(lamp, spot, { present: true, up: 0 })
    return true
  }
  function float(lamp, spot, state) {
    Object.assign(lamp, { fromX: lamp.x, fromZ: lamp.z, toX: spot.x, toZ: spot.z, trip: 0, state, since: 0 })
  }
  // The last one is not ready yet: it tiptoes a little further, giggling.
  function sneak(lamp) {
    const { body } = yard
    const away = Math.atan2(lamp.x - body.x, lamp.z - body.z)
    const spot = findPlace(yard, { from: lamp, min: 7, max: 11, heading: away, spread: 1.1, room: 1.3, avoid: keepOff(lamp, 4) }) ??
      findPlace(yard, { from: lamp, min: 7, max: 13, room: 1.1, avoid: keepOff(lamp, 4) })
    if (!spot) return false
    lamp.hops++
    lamp.shy = true
    float(lamp, spot, 'sneaking')
    yard.effect({ type: 'sound', sound: 'tiptoe' })
    return true
  }
  function answered() {
    sinceAnswer = 0
    stage.touch('night')
  }
  function lead() {
    // On the way to the ring a lantern may wake, but the job keeps the lead.
    if (headed) return
    led = true
    stage.favour('night')
  }
  function wake(lamp) {
    lamp.state = 'awake'
    lamp.since = 0
    lamp.laugh = 1.2
    view.awake++
    sinceWake = 0
    answered()
    yard.effect({ type: 'sound', sound: 'lantern' + view.awake })
    yard.effect({ type: 'confetti', spot: { x: lamp.x, y: 4.4, z: lamp.z }, count: 16 })
    if (sleeping()) lead()
    else {
      due = true
      led = inviting = false
      stage.release('night')
    }
    yard.notify()
  }
  // Drive or walk up to a lantern and stop in front of it, so that its face
  // stays in the picture. In a tight corner any side will do, or its own spot.
  function goNear(lamp) {
    const { body } = yard
    const side = Math.atan2(body.x - lamp.x, body.z - lamp.z)
    for (const turn of [0, 0.5, -0.5, 1.1, -1.1, 1.8, -1.8, Math.PI]) {
      const x = lamp.x + 3.3 * Math.sin(side + turn), z = lamp.z + 3.3 * Math.cos(side + turn)
      if (yard.goTo(x, z)) return true
    }
    return yard.goTo(lamp.x, lamp.z)
  }
  // A tap in the middle of a stroke is not forgotten: the trip starts after it.
  function follow() {
    const lamp = wanted
    wanted = null
    if (lamp.state === 'awake' || yard.outing) return
    headed = false
    answered()
    lead()
    goNear(lamp)
    yard.notify()
  }
  // The yard changes: machines are parked, walls go up, the ring moves on.
  function tidy() {
    for (const lamp of lanterns) {
      if (!lamp.present || lamp.state !== 'asleep' || far(lamp, yard.body) < 7) continue
      const crowded = yard.jobSpots.some(spot => far(spot, lamp) < 4.5) || !yard.open(lamp.x, lamp.z, 0.6)
      if (!crowded) continue
      const spot = findPlace(yard, { from: lamp, min: 4, max: 13, room: 1.3, avoid: keepOff(lamp, 7) })
      if (spot) float(lamp, spot, 'asleep')
    }
  }

  function pickView() {
    const machines = Object.values(yard.fleet)
    const clear = ({ x, z, heading }) => machines.every((v) => {
      const d = Math.hypot(v.x - x, v.z - z)
      if (d < 5) return false
      const turn = Math.atan2(v.x - x, v.z - z) - heading
      const off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))
      // Only a crane's boom reaches into the picture from further away.
      return off > 0.5 || d > (v.type === 'crane' ? 30 : 9)
    })
    const views = skyViews[yard.levelId]
    return views.find(clear) ?? views[0]
  }
  function beginShow() {
    due = false
    const { x, z, heading } = pickView()
    view.show = { age: 0, x, y: 4, z, heading, tilt: skyTilt, tiltTall: skyTiltTall, struck: 0, up: false, closing: false }
    stage.hold(payoffSeconds)
    yard.effect({ type: 'blink' })
  }
  function closeShow() {
    const { show } = view
    if (!show || show.closing || !show.up || stage.holding) return
    show.closing = true
    show.age = Math.max(show.age, showTimes.close)
    yard.effect({ type: 'blink' })
  }
  function tickShow(dt) {
    const { show } = view
    const before = show.age
    show.age += dt
    const passed = t => before < t && show.age >= t
    if (passed(showTimes.cut)) {
      show.up = true
      stage.shoot(show)
      yard.notify()
    }
    // One small bell for each line, climbing.
    const span = showTimes.drawn - showTimes.draw
    while (show.struck < diggerStrokes.length && show.age >= showTimes.draw + span * (show.struck + 1) / diggerStrokes.length) {
      yard.effect({ type: 'sound', sound: 'starline' + show.struck++ })
    }
    if (passed(showTimes.drawn)) {
      yard.effect({ type: 'sound', sound: 'constellation' })
      if (!view.badge) yard.effect({ type: 'remember', key: 'constellation' })
      view.badge = yard.memory.constellation = true
      yard.notify()
    }
    if (passed(showTimes.dig + 0.2)) yard.effect({ type: 'sound', sound: 'stardig' })
    // A stick held all along takes the child back as soon as the lock opens.
    const steering = !stage.holding && !yard.driving && Math.abs(yard.body.speed) > 0.3
    if (!show.closing && (steering || show.age >= showTimes.close)) closeShow()
    if (show.age >= showTimes.end) endShow()
  }
  function endShow() {
    view.show = null
    stage.shoot(null)
    stage.unhold()
    // After a replay the firefly offers whoever still sleeps.
    if (sleeping()) lead()
    yard.notify()
  }

  function fade(dt) {
    const step = dt / duskSeconds
    view.level = Math.min(1, Math.max(0, view.level + (view.on ? step : -step)))
  }

  function set(on) {
    if (view.on === on) return
    view.on = on
    view.met = true
    headed = false
    if (view.show) {
      // Daylight in the middle of the first show: it is still to come.
      const missed = !view.badge
      endShow()
      due = missed
    }
    yard.effect({ type: 'sound', sound: on ? 'dusk' : 'dawn' })
    if (on && !yard.guidance) stage.favour('night')
    if (!on) {
      led = inviting = driveSoon = false
      stage.release('night')
    }
    yard.notify()
  }

  function tickLanterns(dt) {
    if (view.level > 0.35 && (placeIn -= dt) <= 0) {
      // One at a time: they pop up one after another, and no frame does it all.
      const next = lanterns.find(lamp => !lamp.present)
      placeIn = next && !place(next) ? 1.5 : 0.3
    }
    const { body } = yard
    let nearest = null, best = Infinity
    for (const lamp of lanterns) {
      if (!lamp.present) continue
      lamp.since += dt
      lamp.laugh = Math.max(0, lamp.laugh - dt)
      lamp.up = Math.min(1, lamp.up + dt / 1.1)
      if (lamp.trip < 1) {
        const length = Math.hypot(lamp.toX - lamp.fromX, lamp.toZ - lamp.fromZ)
        lamp.trip = Math.min(1, lamp.trip + dt * 4.2 / Math.max(length, 1))
        const t = lamp.trip * lamp.trip * (3 - 2 * lamp.trip)
        lamp.x = lamp.fromX + (lamp.toX - lamp.fromX) * t
        lamp.z = lamp.fromZ + (lamp.toZ - lamp.fromZ) * t
        if (lamp.trip === 1 && lamp.state === 'sneaking') {
          lamp.state = 'asleep'
          lamp.since = 0
        }
      }
      // Nothing to bump into: it bobs higher when a machine is underneath.
      let lift = 0
      for (const type in yard.fleet) {
        const v = yard.fleet[type]
        if (far(v, lamp) < 2.8) lift = Math.max(lift, type === 'crane' ? 3 : 2)
      }
      lamp.lift += (lift - lamp.lift) * (1 - Math.exp(-3 * dt))
      if (lamp.state === 'awake') continue
      const d = far(lamp, body)
      if (d < best) {
        best = d
        nearest = lamp
      }
      if (lamp.state !== 'asleep' || lamp.trip < 1 || lamp.up < 1 || d > wakeReach) continue
      if (yard.outing || stage.holding || view.level < 0.8) continue
      const last = view.awake === lanterns.length - 1
      if (last && lamp.hops < shyHops && sneak(lamp)) {
        answered()
        lead()
      } else wake(lamp)
    }
    view.sleeper = null
    if (nearest && nearest.state !== 'awake') {
      sleeper.x = nearest.x
      sleeper.z = nearest.z
      view.sleeper = sleeper
    }
  }

  function tickGuide(dt) {
    const target = view.sleeper
    const on = Boolean(target && !yard.outing && !view.show && (led || (inviting && !yard.guidance)))
    const { body } = yard
    if (on && !guide.on) {
      guide.x = body.x
      guide.z = body.z
    }
    guide.on = on
    if (!on) return
    // It flies a few metres ahead and waits there; at the lantern it circles.
    const d = far(body, target)
    const ahead = Math.min(1, 6.5 / Math.max(d, 0.01))
    guide.there = ahead === 1
    const x = body.x + (target.x - body.x) * ahead, z = body.z + (target.z - body.z) * ahead
    const ease = 1 - Math.exp(-2.6 * dt)
    guide.x += (x - guide.x) * ease
    guide.z += (z - guide.z) * ease
  }

  return {
    id: 'night',
    view,
    get leading() { return leading() },
    // The hour stays when the level changes; the lanterns are new.
    start() {
      clear()
      view.level = view.on ? 1 : 0
    },
    tick(dt) {
      view.clock += dt
      if (stage.holder !== 'night') inviting = false
      fade(dt)
      finished = yard.complete ? finished + dt : 0
      if (view.show) {
        tickShow(dt)
        return
      }
      if (!view.on) {
        guide.on = false
        view.sleeper = null
        return
      }
      tickLanterns(dt)
      if ((checkIn -= dt) <= 0) {
        checkIn = 1
        if (!yard.outing && !stage.holding) tidy()
      }
      sinceAnswer += dt
      sinceWake += dt
      if (led && sinceAnswer > patience) {
        led = false
        stage.release('night')
        yard.notify()
      }
      tickGuide(dt)
      if (wanted && (wantedFor -= dt) <= 0) wanted = null
      if (wanted && !yard.busy && !stage.holding) follow()
      if (driveSoon && lanterns[0].up > 0.4 && view.sleeper && stage.quiet) {
        driveSoon = false
        goNear(view.sleeper)
      }
      // The sky waits for a quiet moment, never inside a stroke or a show.
      if (due && stage.quiet && view.level === 1 && sinceWake > 1.4 && (!yard.complete || finished > 5)) beginShow()
    },
    fade,
    toggle() { set(!view.on) },
    wants: ({ job }) => view.on && view.level > 0.9 && sleeping() && !due && (!job || led),
    invited() { inviting = true },
    rested() {
      inviting = driveSoon = false
      if (led) {
        led = false
        yard.notify()
      }
    },
    tap(what) {
      if (what === 'sky') {
        closeShow()
        return true
      }
      const lamp = lanterns[what]
      if (!lamp?.present || !view.on) return false
      if (lamp.state === 'awake') {
        lamp.laugh = 1.2
        yard.effect({ type: 'sound', sound: 'giggle' })
        return true
      }
      lamp.laugh = 0.7
      wanted = lamp
      wantedFor = 12
      if (!yard.busy) follow()
      return true
    },
    noticed(what) {
      closeShow()
      wanted = null
      driveSoon = false
      if (what === 'steer' || what === 'drive') {
        headed = false
        return
      }
      // Changing machines in Free Play is no answer to a job.
      if (what === 'select' && yard.free) return
      // Back to the job: its own guides return and the firefly rests.
      headed = true
      if (!led && !inviting) return
      led = inviting = false
      stage.release('night')
      yard.notify()
    },
    visit() {
      set(true)
      headed = false
      if (view.badge || !sleeping()) {
        due = true
        return
      }
      answered()
      lead()
      driveSoon = true
      yard.notify()
    },
    tile: () => ({ id: 'night', met: view.met, found: view.badge ? 5 : view.awake, total: 5 }),
  }
}
