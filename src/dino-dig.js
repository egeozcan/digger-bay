import { findPlace } from './places.js'
import { insideSand } from './sandbox-sand.js'

// Dino Dig: something invisible walks across the sand. Follow its footprints,
// dig up five bones, and the museum skeleton comes alive.
export const stand = { x: 15.5, z: 6, radius: 2.7, height: 4, yaw: -2.447 }
export const pieces = ['legL', 'legR', 'body', 'tail', 'skull']
// The last two hide under one of two mounds, each with a picture over it.
export const decoys = { tail: 'boot', skull: 'fish' }
export const flightSeconds = 1.9
export const digReach = 6
const stepSeconds = 0.3, strideLength = 0.92, moundGap = 9, shortOfMounds = 6
const helpAfter = 20, danceRest = 12
// The finale, in seconds from the skull's click: hush, sand shakes off, the
// board drops with a clap, pop, roar, a dance, and back to bones.
export const show = { shake: 0.9, drop: 1.75, clap: 2.25, pop: 2.55, roar: 3.1, dance: 4.55, settle: 11.55, rise: 12, end: 12.9, again: 1.3 }
export const beatSeconds = 0.5
const tune = [0, 2, 4, 2, 5, 4, 2, 4, 0, 2, 4, 6, 5, 4]
const dust = '#dcb27c'
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
// Where the standing camera looks: over the excavator's shoulder, less so for the rest.
const glance = { excavator: 0.6, forklift: 0.7, truck: 0.15, dozer: 0.15, crane: 0.05, walker: 0 }

export function createDinoDig(yard, stage) {
  // Times in the view are on its own `clock`, which stops while the game is paused.
  const view = {
    visible: false, clock: 0, found: 0, clue: null, leading: false,
    prints: [], printsAt: 0, bone: null, choice: null, near: -1,
    flight: null, clickedAt: -99, wrong: null, finale: null, reset: 0,
  }
  let met = false, retryAt = 0, checkAt = 0, covered = 0, closest = Infinity
  let wanted = -1, setOff = false, digging = null, restUntil = 0, shown = '', lookAt = Infinity

  const complete = () => view.found === pieces.length
  const say = (sound) => yard.effect({ type: 'sound', sound })
  // The whole stand, seen from the front. The point lies a little before it,
  // so the stand itself is never an obstacle between it and the camera.
  const standView = (wide) => ({
    x: stand.x + 0.6 * Math.sin(stand.yaw), z: stand.z + 0.6 * Math.cos(stand.yaw), y: 1.05,
    heading: stand.yaw + Math.PI, pitch: 0.19, width: wide ? 7.4 : 6.6, radius: wide ? 12.5 : 11, attraction: true,
  })
  const spots = () => view.bone ? [view.bone] : view.choice ? view.choice.picks : []
  const live = (spot) => spot && spot.upAt <= view.clock && !spot.gone

  function dropClue() {
    view.clue = view.bone = view.choice = null
    view.prints = []
    view.near = wanted = -1
    setOff = false
    digging = null
    covered = 0
    closest = Infinity
  }

  // ---------- Footprints ----------
  const firm = (x, z, room) => insideSand({ x, z }, room) && yard.open(x, z, room)
  // Three-toed steps along a gentle bend from `from` to `to`, or null if
  // anything stands in the way. A `loose` trail may begin beyond the obstacle.
  function trail(from, to, bend, startAt, loose) {
    const dx = to.x - from.x, dz = to.z - from.z, length = Math.hypot(dx, dz)
    const mid = { x: (from.x + to.x) / 2 + bend * dz / length, z: (from.z + to.z) / 2 - bend * dx / length }
    const point = (t) => ({
      x: (1 - t) ** 2 * from.x + 2 * t * (1 - t) * mid.x + t * t * to.x,
      z: (1 - t) ** 2 * from.z + 2 * t * (1 - t) * mid.z + t * t * to.z,
    })
    let prints = [], last = point(0), walked = 0
    for (let i = 1; i <= 160; i++) {
      const p = point(i / 160)
      walked += dist(p, last)
      const yaw = Math.atan2(p.x - last.x, p.z - last.z)
      last = p
      if (walked < strideLength && i < 160) continue
      if (dist(p, from) < startAt) continue
      walked = 0
      const side = prints.length % 2 ? -1 : 1
      const x = p.x + side * 0.3 * Math.cos(yaw), z = p.z - side * 0.3 * Math.sin(yaw)
      if (!firm(x, z, 0.4)) {
        if (!loose) return null
        prints = []
        continue
      }
      prints.push({ x, z, yaw: yaw + side * -0.12, side, at: 0, down: false })
    }
    return prints.length > 3 ? prints : null
  }
  // How well the standing chase camera sees some spots: 0 is the middle of
  // the picture; behind a machine, a load or off to the side costs more.
  function outOfSight(all) {
    const body = yard.body, look = body.yaw + (glance[body.type] ?? 0.15)
    const back = yard.walker ? 6 : 13.7
    const eye = { x: body.x - back * Math.sin(look), z: body.z - back * Math.cos(look) }
    const screens = Object.values(yard.fleet).map((v) => ({ x: v.x, z: v.z, half: v === body ? 1.7 : 1.3 }))
    // A crane's boom and a long truck reach further than their middle.
    for (const v of Object.values(yard.fleet)) {
      if (v === body) continue
      for (const [ahead, half] of { crane: [[-2, 1.3], [2.2, 1], [4.4, 1], [6, 0.8]], truck: [[-2, 1.3], [2, 1.3]] }[v.type] ?? []) {
        screens.push({ x: v.x + ahead * Math.sin(v.yaw), z: v.z + ahead * Math.cos(v.yaw), half })
      }
    }
    // Its arm stands in the picture as well.
    if (body.type === 'excavator') screens.push({ x: body.x + 3.6 * Math.sin(body.yaw), z: body.z + 3.6 * Math.cos(body.yaw), half: 1 })
    const covered = (spot) => {
      const far = dist(eye, spot), sin = (spot.x - eye.x) / far, cos = (spot.z - eye.z) / far
      const low = [1.2, 2.2, 3.2, 4.4, 5.6].some((near) => dist(spot, body) > near + 2 && !yard.open(spot.x - near * sin, spot.z - near * cos, 0.2))
      return Math.max(Number(low), ...screens.map((other) => {
        const dx = other.x - eye.x, dz = other.z - eye.z, along = dx * sin + dz * cos
        return along > 0 && along < far ? Math.max(0, Math.min(1, other.half + 0.7 - Math.abs(dx * cos - dz * sin))) : 0
      }))
    }
    return Math.max(...all.map((spot) => {
      const aside = Math.atan2(spot.x - eye.x, spot.z - eye.z) - look
      let cost = Math.abs(Math.atan2(Math.sin(aside), Math.cos(aside))) + 0.9 * covered(spot)
      // The footprints on the way there count too.
      for (const t of [0.4, 0.6, 0.8]) {
        cost += 0.25 * covered({ x: body.x + t * (spot.x - body.x), z: body.z + t * (spot.z - body.z) })
      }
      return cost
    }))
  }
  function findTrail(to, curvy, loose) {
    const { body } = yard, side = yard.random() < 0.5 ? -1 : 1
    const bends = (curvy ? [4, -4, 2.5, -2.5, 6, -6, 0, 9, -9] : [0, 1.5, -1.5, 3.5, -3.5, 7, -7]).map((bend) => bend * side)
    const starts = [{ x: body.x, z: body.z, gap: yard.walker ? 1.7 : 3.4 }]
    if (!yard.walker) {
      // Best of all it walks right past the machine, where the camera sees it.
      const look = body.yaw + (glance[body.type] ?? 0.15), sin = Math.sin(look), cos = Math.cos(look)
      const right = Math.sin(look - Math.atan2(to.x - body.x, to.z - body.z)) > 0 ? 1 : -1
      for (const [out, on] of [[3.4, 1.5], [3.3, 0], [3.4, -1.5]]) {
        starts.unshift({ x: body.x - right * out * cos + on * sin, z: body.z + right * out * sin + on * cos, gap: 0 })
      }
    }
    for (const from of starts) {
      for (const bend of bends) {
        const prints = trail(from, to, bend, from.gap, loose)
        if (prints) return prints
      }
    }
    return null
  }
  // Set the invisible animal walking.
  function walk(prints) {
    prints.forEach((print, i) => { print.at = view.clock + 0.5 + i * stepSeconds })
    view.prints = prints
    view.printsAt = view.clock
    return prints.at(-1).at + 0.45
  }

  // ---------- Hiding a bone ----------
  function lay() {
    dropClue()
    const body = yard.body, n = view.found, name = pieces[n], decoy = decoys[name]
    const ahead = body.yaw + (glance[body.type] ?? 0.15)
    const avoid = [{ x: stand.x, z: stand.z, radius: stand.radius + (decoy ? 7 : 2.4) }]
    // Gather likely places, then take the first good one in plain sight.
    // In a crowded corner anywhere a little further on will do.
    const [min, max] = n === 0 ? [11.5, 13] : [14, 18]
    for (const [spread, near, far] of [[0.9, min, max], [1.6, min, max], [Math.PI, min, max], [Math.PI, 11, 25]]) {
      const loose = far > max
      const options = []
      for (let i = 0; i < 36; i++) {
        const at = findPlace(yard, { min: near, max: far, heading: ahead, spread, room: 1.7, avoid, reach: false })
        if (!at) break
        if (!insideSand(at, 2)) continue
        const picks = decoy && mounds(at, name, decoy)
        if (picks && !picks.every((p) => insideSand(p, 2) && dist(p, stand) > stand.radius + 3 && yard.open(p.x, p.z, 1.6))) continue
        options.push({ at, picks, cost: outOfSight(picks || [at]) + 0.12 * yard.random() })
      }
      options.sort((a, b) => a.cost - b.cost)
      for (const { at, picks } of options.slice(0, 12)) if (settle(at, picks, n, loose)) return true
    }
    retryAt = view.clock + 5
    return false
  }
  function mounds(at, name, decoy) {
    const heading = Math.atan2(at.x - yard.body.x, at.z - yard.body.z), right = yard.random() < 0.5 ? 0 : 1
    return [-1, 1].map((side, i) => ({
      x: at.x + side * moundGap / 2 * Math.cos(heading), z: at.z - side * moundGap / 2 * Math.sin(heading),
      name: i === right ? name : decoy, right: i === right, upAt: 0, gone: false, goneAt: 0,
    }))
  }
  // Bury it here if footprints and the excavator can both get to it.
  function settle(at, picks, n, loose) {
    const body = yard.body, run = dist(at, body), stop = 1 - (picks ? shortOfMounds : 1.25) / run
    const end = { x: body.x + (at.x - body.x) * stop, z: body.z + (at.z - body.z) * stop }
    const prints = findTrail(end, n > 0, loose)
    if (!prints || !(picks ?? [at]).every((p) => yard.reaches(p.x, p.z, 'excavator'))) return false
    const upAt = walk(prints)
    met = true
    view.clue = { ...at }
    if (picks) {
      picks.forEach((p, i) => { p.upAt = upAt + i * 0.35 })
      view.choice = { piece: pieces[n], picks, end, helpAt: upAt + helpAfter }
    } else view.bone = { ...at, yaw: yard.random() * 6.28, upAt, gone: false }
    return true
  }
  // Lead the way again from wherever the child is now.
  function lead() {
    if (!view.clue) return lay()
    const far = dist(yard.body, view.clue)
    if (far > 26) return lay()
    if (far < 8) return true
    const to = view.choice?.end ?? view.clue
    const run = dist(to, yard.body), stop = view.choice ? 1 : 1 - 1.25 / run
    const prints = run > 5 && findTrail({ x: yard.body.x + (to.x - yard.body.x) * stop, z: yard.body.z + (to.z - yard.body.z) * stop }, true, true)
    if (prints) walk(prints)
    return prints ? true : lay()
  }

  // ---------- What the child is close to ----------
  function choose() {
    const body = yard.body, all = spots()
    const far = all.map((spot) => live(spot) ? dist(body, spot) : Infinity)
    let near = view.near
    if (near >= 0 && !(far[near] <= digReach + 0.4)) near = -1
    all.forEach((_, i) => {
      if (far[i] > digReach) return
      // Sticky: it changes only when the other one is clearly nearer.
      if (near < 0 || (i !== near && far[i] < far[near] - 1.5)) near = i
    })
    if (wanted >= 0 && far[wanted] <= digReach) near = wanted
    view.near = near
    const nearest = view.clue ? dist(body, view.clue) : Infinity
    if (near >= 0 || nearest < closest - 0.6) stage.touch('dino')
    closest = Math.min(closest, nearest)
  }
  // Is a machine, a load, a hole or a pile on top of the clue?
  function check() {
    checkAt = view.clock + 1
    const left = spots().filter((spot) => !spot.gone)
    const mine = (spot) => dist(yard.body, spot) < (yard.walker ? 2 : yard.active === 'excavator' ? 3.6 : 0)
    covered = left.every((spot) => mine(spot) || yard.open(spot.x, spot.z, 0.5)) ? 0 : covered + 1
    if (covered < 3 || yard.driving) return
    say('boneHide')
    if (!lay()) dropClue()
  }
  function goNear(spot, gap) {
    const from = Math.atan2(yard.body.x - spot.x, yard.body.z - spot.z)
    for (const turn of [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5, Math.PI]) {
      if (yard.goTo(spot.x + gap * Math.sin(from + turn), spot.z + gap * Math.cos(from + turn))) return true
    }
    return false
  }

  // ---------- Up it comes ----------
  function unearthed(spot) {
    const all = spots()
    const i = all.findIndex((p) => !p.gone && dist(p, spot) < 0.6)
    if (i < 0) return
    const hit = all[i]
    yard.effect({ type: 'splash', spot, color: dust, count: 26, power: 1.25 })
    if (view.choice && !hit.right) {
      // Wrong is funny: it hops off across the sand, where the camera sees it.
      hit.gone = true
      hit.goneAt = view.clock
      const right = yard.fleet.excavator.yaw + glance.excavator - Math.PI / 2
      const free = (turn) => [2, 4, 6, 8, 10].every((r) =>
        firm(hit.x + r * Math.sin(right + turn), hit.z + r * Math.cos(right + turn), 0.6))
      const way = right + ([0.35, 0.05, 0.7, -0.3, 1.1, 1.5, 2, 2.6].find(free) ?? 0.35)
      view.wrong = { name: hit.name, x: hit.x, z: hit.z, dx: Math.sin(way), dz: Math.cos(way), at: view.clock }
      view.choice.helpAt = view.clock + 1.6
      view.near = wanted = -1
      say(hit.name === 'boot' ? 'bootHop' : 'fishFlop')
      stage.touch('dino')
      yard.notify()
      return
    }
    const first = view.found === 0, last = view.found === pieces.length - 1
    dropClue()
    view.flight = { piece: pieces[view.found], x: hit.x, z: hit.z, at: view.clock }
    say('boneOut')
    stage.favour('dino')
    if (first || last) {
      stage.hold(flightSeconds + (last ? show.pop + 1.5 : 1))
      lookAt = view.clock + 0.65
    }
    yard.notify()
  }
  function click() {
    view.flight = null
    view.found++
    view.clickedAt = view.clock
    const at = { x: stand.x, y: 2.4, z: stand.z }
    say('boneClick')
    yard.effect({ type: 'marimba', note: [0, 2, 3, 4, 5][view.found - 1] })
    yard.effect({ type: 'confetti', spot: at, count: 22 })
    yard.effect({ type: 'cheer' })
    if (complete()) begin(0)
    else stage.release('dino')
    yard.notify()
  }

  // ---------- The T. rex ----------
  function begin(from) {
    view.finale = { from: view.clock - from, t: from, step: -1 }
  }
  function dance(look) {
    if (!complete() || view.finale || view.clock < restUntil) return false
    begin(show.again)
    say('bonesRattle')
    if (look) stage.look(standView(true), show.end - show.again)
    return true
  }
  function perform() {
    const run = view.finale, before = run.t
    run.t = view.clock - run.from
    const cue = (mark, fire) => { if (before < mark && run.t >= mark) fire() }
    const at = { x: stand.x, z: stand.z }
    cue(show.shake, () => say('bonesRattle'))
    cue(show.clap, () => {
      say('boardClap')
      yard.effect({ type: 'splash', spot: { x: stand.x - 1.2 * Math.sin(stand.yaw), z: stand.z - 1.2 * Math.cos(stand.yaw) }, color: dust, count: 24, power: 1.2 })
    })
    cue(show.pop, () => {
      say('dinoPop')
      yard.effect({ type: 'splash', spot: at, color: dust, count: 34, power: 1.6 })
      yard.effect({ type: 'confetti', spot: { ...at, y: 2.8 }, count: 150 })
    })
    cue(show.roar, () => {
      say('dinoRoar')
      yard.effect({ type: 'cheer' })
    })
    const step = Math.floor((run.t - show.dance) / beatSeconds)
    if (run.t < show.settle - 0.2 && step > run.step && step >= 0) {
      run.step = step
      say('dinoStomp')
      yard.effect({ type: 'marimba', note: tune[step % tune.length] })
      if (step % 2) yard.effect({ type: 'confetti', spot: { ...at, y: 3.6 }, count: 50 })
    }
    cue(show.settle, () => say('dinoSettle'))
    if (run.t < show.end) return
    view.finale = null
    restUntil = view.clock + danceRest
    stage.release('dino')
    yard.notify()
  }

  function tick(dt) {
    if (!view.visible) return
    view.clock += dt
    if (view.clock >= lookAt) {
      lookAt = Infinity
      const last = view.found >= pieces.length - 1
      stage.look(standView(last), last ? flightSeconds + show.end : flightSeconds + 0.6)
    }
    if (view.flight && view.clock - view.flight.at >= flightSeconds) click()
    if (view.finale) perform()
    if (view.wrong && view.clock - view.wrong.at > 6) view.wrong = null
    view.leading = stage.holder === 'dino' && !yard.outing
    if (yard.outing) {
      view.near = -1
      return
    }
    for (const print of view.prints) {
      if (print.down || print.at > view.clock) continue
      print.down = true
      if (!view.leading) continue
      say('dinoStep')
      yard.effect({ type: 'splash', spot: print, color: dust, count: 5, power: 0.42 })
    }
    for (const spot of spots()) {
      if (spot.out || spot.upAt > view.clock) continue
      spot.out = true
      say('boneUp')
      yard.effect({ type: 'splash', spot, color: dust, count: 14, power: 0.8 })
    }
    showChoice()
    // The digger got stuck on its way, and nobody steered it off.
    if (digging && !yard.busy) {
      const missed = live(digging)
      digging = null
      if (missed) slip()
    }
    if (setOff && !yard.busy) {
      const i = wanted
      setOff = false
      if (live(spots()[i])) goNear(spots()[i], yard.walker ? 2.6 : 4.9)
      wanted = i
    }
    if (view.clue && view.clock > checkAt && !yard.busy) check()
    choose()
    // The buttons only redraw when something they show has changed.
    const now = `${view.near}${nudge()}`
    if (now !== shown) {
      shown = now
      yard.notify()
    }
  }
  // Two pictures the child cannot see are no choice at all: a glance at both.
  function showChoice() {
    const { choice } = view
    if (!choice || choice.seen || !choice.picks.every((p) => p.out)) return
    choice.seen = true
    if (!view.leading || !stage.quiet || yard.driving || outOfSight(choice.picks) < 0.6) return
    const { x, z } = view.clue
    stage.look({
      x, z, y: 1.7, heading: Math.atan2(x - choice.end.x, z - choice.end.z), pitch: 0.3, width: 13.5, radius: 17, attraction: true,
    }, 2.4)
  }
  // Only the excavator can dig: its picture pulses while the child drives another.
  function nudge() {
    const waiting = view.clue && !view.flight && !yard.outing && !yard.busy && (view.leading || view.near >= 0)
    return waiting && !yard.walker && yard.active !== 'excavator' ? 'excavator' : null
  }

  function use() {
    const spot = spots()[view.near]
    if (!spot) return
    stage.touch('dino')
    if (yard.digTreasure(spot)) digging = spot
    else slip()
  }
  // No way to dig here: the bone slips off to an easier place.
  function slip() {
    say('boneHide')
    if (lay()) stage.favour('dino')
  }

  return {
    id: 'dino',
    view,
    get bodies() {
      return view.visible ? [{ x: stand.x, z: stand.z, radius: stand.radius, bound: stand.radius, bottom: 0, top: stand.height }] : []
    },
    start(level, again) {
      view.visible = level === 'free'
      // A bone in the air counts. Only starting the yard over loses bones.
      if (view.flight) view.found++
      if (again) view.found = 0
      dropClue()
      view.flight = view.wrong = view.finale = null
      view.clickedAt = -99
      view.leading = false
      view.reset++
      lookAt = Infinity
      retryAt = restUntil = checkAt = 0
      shown = ''
      if (view.visible) stage.look(standView(false), 2.5)
    },
    tick,
    wants: () => view.visible && (Boolean(view.flight || view.finale) || (!complete() && view.clock >= retryAt)),
    invited() { if (!view.flight && !view.finale) lead() },
    rested() { for (const print of view.prints) print.down = true },
    offer: () => view.visible && view.near >= 0 && !view.flight && !view.finale && live(spots()[view.near])
      ? { action: 'bone', job: 'Dig up the bone' } : null,
    use,
    // 'bone' or 'pick0' / 'pick1' drives there, and digs when close enough.
    tap(what) {
      if (what === 'stand') {
        if (complete()) return dance(false)
        if (!view.clue && !view.flight && lay()) stage.favour('dino')
        say('bonesRattle')
        return true
      }
      const i = what === 'pick1' ? 1 : 0, spot = spots()[i]
      if (!live(spot)) return false
      stage.touch('dino')
      wanted = i
      choose()
      if (view.near === i && !yard.busy) {
        use()
        return true
      }
      say('select')
      // A tap during a scoop counts: off we go as soon as it is done.
      setOff = true
      return true
    },
    noticed(what) {
      digging = null
      if (what !== 'steer' && what !== 'drive') return
      wanted = -1
      setOff = false
    },
    honk(body) { if (view.visible && dist(body, stand) < 14) dance(false) },
    visit() {
      if (!view.visible || view.flight || view.finale) return
      if (complete()) return dance(true)
      stage.favour('dino')
      if (!view.clue && !lay()) return
      yard.select('excavator')
      if (view.choice) goNear(view.choice.end, 0.01)
      else goNear(view.bone, 4.9)
    },
    unearthed,
    nudge,
    card: () => view.visible ? { found: pieces.slice(0, view.found), choice: view.choice?.piece ?? null } : null,
    tile: () => ({ id: 'dino', met: met || view.found > 0, found: view.found, total: pieces.length }),
  }
}
