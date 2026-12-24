import { createDinoDig } from './dino-dig.js'
import { createNight } from './night.js'
import { createMole } from './mole.js'

// The yard is more alive than it looks. Three features share one stage, so a
// child only ever meets one invitation at a time.
//
// Every feature is plain rules on the game's clock (no DOM, no Three):
//   id           'dino' | 'night' | 'mole'
//   start(level, again)   a level begins; `again` when the same one restarts
//   tick(dt)     every game step; never runs while paused or in a puzzle
//   wants(now)   true if it would like the stage ({ job, complete } describe the moment)
//   invited()    it now holds the stage and may show its invitation
//   rested()     the invitation was ignored or outranked; go quiet but stay findable
//   offer()      what the big yellow button would do for it, or null
//   use()        the button was pressed while offer() was not null
//   tap(id)      its picture was tapped (true if that did something)
//   honk(body)   the horn sounded from {x, z}
//   noticed(what)  the child did something else: 'steer' | 'drive' | 'ring' | 'work' | 'select' | 'next'
//   visit()      its Explorer tile was tapped
//   tile()       { id, met, found, total } for the Explorer
//   view         a long-lived object the pictures read every frame
//   bodies       fixed collision bodies, read once after start()
const order = ['dino', 'night', 'mole']
export const peaceSeconds = 12
export const ignoredSeconds = 45
export const calmSeconds = 4

export function createSurprises(yard) {
  let holder = null, favourite = null, last = null
  let peace = peaceSeconds, ignored = 0, calm = 0, saved = 0
  let hold = 0, focus = null, focusLeft = 0, shot = null
  const tired = {}

  // What a feature may do besides its own business.
  const stage = {
    get holder() { return holder },
    // Is this a moment for something new? Never during work, an outing or a payoff.
    get quiet() { return !yard.busy && !yard.outing && !yard.film && hold <= 0 },
    get holding() { return hold > 0 },
    // What another feature shows right now, so Digby can point at it.
    view: (id) => features[id].view,
    // The child answered: the invitation is not being ignored.
    touch(id) { if (holder === id) ignored = 0 },
    // The child chose this feature: it goes first, straight away.
    favour(id) {
      // One waiting for its turn hears that the child chose another.
      if (favourite && favourite !== id && favourite !== holder) features[favourite].rested?.()
      favourite = id
      saved = 5
      tired[id] = 0
      if (holder && holder !== id) leave(true)
      if (!holder) peace = 0
    },
    // Finished for now: a little peace before the next invitation.
    release(id) { if (holder === id) leave(false) },
    // Payoff lock: steering and taps wait while the moment is seen. Pause still works.
    hold(seconds) {
      hold = Math.max(hold, seconds)
      yard.notify()
    },
    unhold() { hold = Math.min(hold, 1e-6) },
    // Camera: `view` as in resultFocus ({x, y, z, heading, pitch, width, radius, attraction}).
    // Any input ends it once nothing is held.
    look(view, seconds = Infinity) {
      focus = view
      focusLeft = seconds
    },
    // Camera placed exactly: {x, y, z, heading, tilt} with tilt in radians above the horizon.
    shoot(view) { shot = view },
  }
  const features = { dino: createDinoDig(yard, stage), night: createNight(yard, stage), mole: createMole(yard, stage) }
  const each = (name, ...args) => { for (const id of order) features[id][name]?.(...args) }

  function leave(resting) {
    const id = holder
    holder = null
    last = id
    ignored = 0
    if (favourite === id) favourite = null
    peace = peaceSeconds
    if (resting) features[id].rested?.()
    yard.notify()
  }
  function enter(id) {
    holder = id
    ignored = 0
    features[id].invited?.()
    yard.notify()
  }

  function tick(dt) {
    if (hold > 0) {
      hold = Math.max(0, hold - dt)
      if (!hold) yard.notify()
    }
    if (focus && (focusLeft -= dt) <= 0) focus = null
    // After a finished project: the celebration, the crew's show, then calm.
    calm = yard.complete ? calm + (yard.busy ? 0 : dt) : 0
    for (const id of order) if (tired[id] > 0) tired[id] -= dt
    each('tick', dt)
    if (!stage.quiet) return
    const now = { job: Boolean(yard.guidance), complete: yard.complete }
    if (holder) {
      ignored += dt
      if (!features[holder].wants(now)) leave(false)
      else if (ignored > ignoredSeconds) {
        tired[holder] = ignoredSeconds
        leave(true)
      }
      return
    }
    peace = Math.max(0, peace - dt)
    if (peace > 0 || (yard.complete && calm < calmSeconds)) return
    // The stage is kept free for what the child chose: dusk takes a moment.
    if (favourite && !features[favourite].wants(now)) {
      if ((saved -= dt) > 0) return
      favourite = null
    }
    // Turns: whoever just had the stage goes to the back of the queue, so a
    // child who digs bone after bone still meets Digby.
    const next = [favourite, ...order.filter((id) => id !== last), last].find((id) => id && !(tired[id] > 0) && features[id].wants(now))
    if (next) enter(next)
  }

  // A puzzle stops the yard's clock, but dusk still falls when it is asked to.
  const wait = (dt) => features.night.fade(dt)

  function start(level, again) {
    holder = favourite = last = focus = shot = null
    hold = calm = ignored = 0
    peace = level === 'free' ? 3 : peaceSeconds
    for (const id of order) tired[id] = 0
    each('start', level, again)
  }
  function offer() {
    if (hold > 0) return null
    for (const id of order) {
      const found = features[id].offer?.()
      if (found) return { ...found, id }
    }
    return null
  }
  function noticed(what) {
    if (hold > 0) return
    if (what !== 'work') focus = null
    each('noticed', what)
  }

  return {
    yard,
    features,
    stage,
    start,
    tick,
    wait,
    offer,
    noticed,
    use() {
      const found = offer()
      if (!found) return false
      features[found.id].use()
      return true
    },
    tap: (id, what) => hold <= 0 && Boolean(features[id]?.tap?.(what)),
    visit: (id) => { if (hold <= 0) features[id]?.visit?.() },
    honk: (body) => each('honk', body),
    unearthed: (spot) => features.dino.unearthed(spot),
    toggleNight: () => features.night.toggle(),
    get bodies() { return order.flatMap((id) => features[id].bodies ?? []) },
    get holding() { return hold > 0 },
    get focus() { return focus },
    get shot() { return shot },
    getState() {
      const { dino, night, mole } = features
      return {
        tiles: order.filter((id) => id !== 'dino' || yard.free).map((id) => features[id].tile()),
        card: dino.card?.() ?? null,
        // The machine picture to pulse when another one is needed.
        nudge: dino.nudge?.() ?? null,
        night: { on: night.view.on, badge: night.view.badge },
        // The job's hand and arrow step back while a feature leads.
        hush: Boolean(night.leading || mole.leading),
        // Dino Dig may lend the big button while another one has the stage, but
        // the hand points at one thing at a time.
        pointing: !holder || holder === 'dino',
        holding: hold > 0,
        showtime: Boolean(shot),
      }
    },
  }
}
