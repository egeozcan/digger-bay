import { findPlace, findRow } from './places.js'
import { yard as crewYard } from './crew-site.js'
import { outings } from './outings.js'

// Digby the mole: three rounds of hide-and-seek, then a friend on the cab roof.
// Rules only. The picture reads `view` and poses him by `act` and `age`.
export const rounds = ['peek', 'bump', 'hat']
export const foundAt = 3.5
export const honkReach = 8
const markAt = 5, stickiness = 1.5
const shyOfJobs = 4
const freeSeconds = 90
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z)
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const ease = (t) => t * t * (3 - 2 * t)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

const inside = (rects, x, z) => rects.some(([l, r, n, f]) => x >= l && x <= r && z >= n && z <= f)
const decks = {
  free: [[19.7, 60, -14, 9], [-60, -19.7, -14, 9], [-9.7, 9.7, -40, -11.1]],
  sandpit: [[-58, -22, -26, 28], [-58, 60, 16, 30], [18, 60, -36, 28], [16, 42, -42, -28]],
  pond: [[2.4, 9.3, 16.9, 21.2]],
}
// What he digs through here: earth heaps up, planks and paving get a hatch.
export function groundKind(level, x, z) {
  if (inside(decks[level] ?? [], x, z)) return 'wood'
  if (level === 'free' || level === 'sandpit') return 'sand'
  if (level === 'road' || level === 'depot') return 'paving'
  if (level === 'bridge') return z < -15.5 && Math.abs(x) < 27 ? 'snow' : 'grass'
  if (level === 'firehouse') {
    const { minX, maxX, minZ, maxZ } = crewYard
    if (x > minX && x < maxX && z > minZ && z < maxZ) return 'soil'
    if (Math.abs(x - 14) < 3.4 && z > -17 || Math.abs(z - 25) < 3.4 && x > -19.5) return 'paving'
  }
  return 'grass'
}

export function createMole(yard, stage) {
  const hill = () => ({ x: 0, z: 0, yaw: 0, kind: 'sand', size: 0, open: 0, sneeze: -1, puff: 0, gone: true })
  const view = {
    // Digby himself: where he stands, what he is doing and for how long.
    visible: false, x: 0, z: 0, yaw: 0, act: 'under', age: 0, glow: 0, squeaks: 0, tickled: 0,
    // Up to three hills. `open` is 0 with a lid of earth and 1 with a hole.
    hills: [hill(), hill(), hill()],
    home: 0, marked: -1,
    bump: { on: false, x: 0, z: 0, yaw: 0, kind: 'sand', speed: 0 },
    // On a cab roof, or in the air between the two ends of a leap.
    roof: null, duck: false, point: null, near: false,
    leap: { from: null, to: null, ax: 0, az: 0, bx: 0, bz: 0, t: 1 },
    level: 'free',
  }
  const played = new Set()
  let friend = false, met = false, extra = 0
  let clock = 0, done = false, called = false, wait = 0
  // The running game: which rounds are left, and what its current step waits for.
  let game = null, cameo = null
  let queue = [], step = null, stepAge = 0
  let picked = -1, eager = false, coming = 0, stuck = 0, chasing = false, chaseWait = 0, armed = true, pressed = 0, spot = null
  // `shot` is the camera's view while it is ours; `overview` shows all the hills.
  let shot = null, overview = null, still = 0
  let waved = -1, tries = 0, idle = 0, lastStage = 0, checked = 0, closest = Infinity

  const sound = (name) => yard.effect({ type: 'sound', sound: name })
  const spray = (at, count, power = 0.7) => yard.effect({
    type: 'splash', spot: { x: at.x, z: at.z }, count, power,
    color: { sand: '#d9ab6c', soil: '#a88058', grass: '#9a7550', snow: '#f4f8f8', paving: '#a9a79c', wood: '#d6a877' }[groundKind(view.level, at.x, at.z)],
  })
  const act = (name) => {
    view.act = name
    view.age = 0
  }

  // ---------- A little script player ----------
  // A step is { act, time, begin, during(dt, progress), end }. A step without
  // `time` waits until something else calls play().
  function play(steps) {
    queue = steps.filter(Boolean)
    next()
  }
  function next() {
    step = queue.shift() ?? null
    stepAge = 0
    if (!step) return
    if (step.act) act(step.act)
    step.begin?.()
  }
  function advance(dt) {
    if (!step) return
    const now = step
    stepAge += dt
    now.during?.(dt, now.time ? clamp(stepAge / now.time, 0, 1) : 0)
    if (step !== now || !now.time || stepAge < now.time) return
    now.end?.()
    if (step === now) next()
  }

  // ---------- Where he may appear ----------
  // The camera's place, near enough to choose spots on screen for a wide
  // tablet and a narrow phone alike (chase-camera.js has the real thing).
  function sight() {
    const v = yard.body, held = yard.resultFocus
    const resting = { excavator: 0.65, forklift: v.loaded ? 0.49 : 0.84, crane: 0.07 }
    const shoulder = held ? (v.type === 'crane' ? -0.72 : 0.72) : yard.walker ? 0 : resting[v.type] ?? 0.19
    const along = (held?.heading ?? v.yaw) + shoulder
    const at = held ?? v
    const eye = (back, y) => ({ x: at.x - back * Math.sin(along), y, z: at.z - back * Math.cos(along) })
    if (yard.walker && !held) return { at, along, axis: along, eyes: [eye(6.2, 2.7), eye(7.4, 3.2)], near: 7.4 }
    // It looks a little past the cab, so the middle of the picture lies there.
    const past = held ? 0 : v.type === 'excavator' ? 1.9 : 1
    const axis = bearing(eye(18.9, 0), { x: at.x + past * Math.sin(v.yaw), z: at.z + past * Math.cos(v.yaw) })
    return { at, along, axis, held: Boolean(held), eyes: held ? [eye(13.8, 8.7 + (held.y ?? 0)), eye(18.9, 10.7 + (held.y ?? 0))] : [eye(13.8, 6), eye(18.9, 8)], near: 18.9 }
  }
  // Everything tall that could stand between the child and the mole.
  function screens() {
    const list = []
    for (const v of Object.values(yard.fleet)) {
      const add = (ahead, side, radius, height) => list.push({
        x: v.x + ahead * Math.sin(v.yaw) + side * Math.cos(v.yaw), z: v.z + ahead * Math.cos(v.yaw) - side * Math.sin(v.yaw), radius, height,
      })
      add(0.9, 0, 1.45, 3.2)
      add(-0.9, 0, 1.45, 3.2)
      if (v.type === 'excavator') for (const ahead of [2, 3.2, 4.4]) add(ahead, 0.38, 0.75, 3.6)
      if (v.type === 'crane' || v.type === 'truck') for (const ahead of [-1.9, 1.9]) add(ahead, 0, 1.3, 3.1)
      if (v.type === 'dozer') add(2.3, 0, 1.5, 1.7)
      if (v.type === 'forklift') add(1.3, 0, 0.9, v.loaded ? 3.4 : 2.9)
      if (v.type === 'crane') for (const ahead of [2, 3.4, 4.6]) add(ahead, 0, 0.7, 5)
    }
    for (const b of yard.walls) {
      if (b.radius) {
        if (b.radius > 0.4) list.push({ x: b.x, z: b.z, radius: b.radius, height: b.top })
        continue
      }
      // A long shed is a row of round ones. Its roof reaches out a little.
      const long = b.w > b.l, half = long ? b.w : b.l, radius = Math.min(b.w, b.l) + 0.4
      const steps = Math.max(1, Math.ceil(half / radius))
      for (let i = -steps; i <= steps; i++) {
        const along = half * i / steps
        list.push({ x: b.x + along * (long ? b.c : b.s), z: b.z + along * (long ? -b.s : b.c), radius, height: Math.min(b.top, 5) })
      }
    }
    // The outings' sheds and gantries: only partly solid, but in full view.
    for (const [x, z, toX, toZ, radius, height] of outings[view.level]?.tall ?? []) {
      const n = Math.ceil(Math.hypot(toX - x, toZ - z) / (radius + 0.5))
      for (let i = 0; i <= n; i++) {
        const t = n ? i / n : 0
        list.push({ x: x + (toX - x) * t, z: z + (toZ - z) * t, radius, height })
      }
    }
    // The finished project is the star of its own picture.
    if (yard.complete && yard.resultFocus) list.push({ ...yard.resultFocus, radius: view.level === 'pond' ? 2.4 : 2.9, height: view.level === 'pond' ? 0.5 : 2.4 })
    return list
  }
  function hidden(p, eyes, list, margin = 1.1, aim = 0.5) {
    return eyes.some((eye) => {
      const dx = p.x - eye.x, dz = p.z - eye.z, length = Math.hypot(dx, dz)
      return list.some((o) => {
        const s = ((o.x - eye.x) * dx + (o.z - eye.z) * dz) / length
        if (s <= 0 || s > length + 0.4) return false
        const across = Math.abs((o.x - eye.x) * dz - (o.z - eye.z) * dx) / length
        const reach = o.radius + margin
        // The sight line to his belly (or face), where it leaves the screen behind.
        return across < reach && eye.y + (aim - eye.y) * Math.min(1, (s + o.radius) / length) < o.height
      })
    })
  }
  function avoid() {
    const list = yard.jobSpots.map((p) => ({ x: p.x, z: p.z, radius: shyOfJobs + 0.5 }))
    const clue = stage.view('dino')?.clue, sleeper = stage.view('night')?.sleeper
    if (clue) list.push({ x: clue.x, z: clue.z, radius: 5 })
    if (sleeper) list.push({ x: sleeper.x, z: sleeper.z, radius: 4 })
    return list
  }
  // The toys of the yard are tall and busy. He digs well away from them.
  function clutter(room) {
    const { washes = [], arches = [], gates = [], scales = [], xylophones = [] } = yard.interactions?.state ?? {}
    const list = [...washes, ...arches].map((p) => ({ x: p.x, z: p.z, radius: 4 + room }))
    for (const p of [...gates, ...scales, ...xylophones]) list.push({ x: p.x, z: p.z, radius: 3 + room })
    for (const b of yard.walls) if (b.top > 1.4) list.push({ x: b.x, z: b.z, radius: b.bound + 1 + room / 2 })
    return list
  }
  // A spot in the child's view, a short drive away, not behind anything.
  function pickSpot(min = 7, max = 9.5) {
    const { along, axis, eyes, near, held } = sight()
    const list = screens(), body = yard.body
    const start = yard.random()
    const c = Math.cos(axis), s = Math.sin(axis)
    let routes = 0
    // First a spot well clear of everything, then closer to the machines.
    for (const [margin, room, aim] of [[1.1, 0.6, 0.5], [0.7, 0.6, 0.5], [0.7, -0.6, 0.7], [0.4, -0.6, 1]]) {
      const found = [], away = [...avoid(), ...clutter(room)]
      for (let i = 0; i < 160; i++) {
        const u = ((start + i * 0.618034) % 1) * 2 - 1, w = (start * 5 + i * 0.754878) % 1
        const ahead = held ? -6 + 19 * w : 1 + (max - 1) * w
        const side = u * Math.max(1.6, 0.2 * (near + ahead) - 1.2)
        const p = { x: eyes[1].x + (near + ahead) * s + side * c, z: eyes[1].z + (near + ahead) * c - side * s }
        const d = dist(p, body)
        if (d < (held ? 5.2 : min) || d > (held ? 18 : max) || hidden(p, eyes, list, margin, aim)) continue
        found.push({ p, cost: Math.abs(d - 8) + 0.35 * Math.max(0, ahead) + 0.4 * Math.abs(side) })
      }
      found.sort((a, b) => a.cost - b.cost)
      for (const { p } of found) {
        if (!yard.open(p.x, p.z, 1.3) || !away.every((q) => dist(p, q) >= q.radius)) continue
        if (yard.reaches(p.x, p.z)) return p
        if (++routes > 10) break
      }
    }
    // The picture is full. Any spot will do, and the camera goes to see.
    const away = [...avoid(), ...clutter(0)]
    const p = findPlace(yard, { min, max, heading: along, spread: 0.8, room: 1.3, avoid: away }) ??
      findPlace(yard, { min, max: max + 3, room: 1.3, avoid: away })
    return p && { ...p, aside: true }
  }

  // ---------- Hills ----------
  function clearHills() {
    for (const h of view.hills) Object.assign(h, { size: 0, open: 0, sneeze: -1, gone: true })
    view.marked = -1
  }
  function raise(i, p, open = 0) {
    Object.assign(view.hills[i], { x: p.x, z: p.z, kind: groundKind(view.level, p.x, p.z), open, sneeze: -1, gone: false })
  }
  // Hills grow and sink by themselves; earth closes over an empty hole.
  function settle(dt) {
    for (const [i, h] of view.hills.entries()) {
      h.size = h.gone ? Math.max(0, h.size - dt * 2.2) : Math.min(1, h.size + dt * 2.4)
      const out = i === view.home && !['under', 'dive', 'tip'].includes(view.act) && view.visible
      const wide = out || h.sneeze >= 0 && h.sneeze < 0.5
      h.open += clamp((wide ? 1 : 0) - h.open, -dt * 3.5, dt * 9)
      if (h.sneeze >= 0) h.sneeze += dt
    }
  }
  function stand(p, i = 0) {
    view.visible = true
    view.x = p.x
    view.z = p.z
    view.home = i
  }
  const facing = () => shot ? shot.heading + Math.PI : bearing(view, sight().eyes[0])

  // ---------- Steps shared by the rounds ----------
  const squeak = () => {
    view.squeaks++
    sound('moleSqueak')
  }
  // The travelling bump: from where he is to `to`, with a wriggle.
  function tunnel(from, to, time) {
    const b = view.bump, heading = bearing(from, to), length = dist(from, to)
    const seconds = time ?? Math.max(0.6, length / 4)
    return {
      act: 'under', time: seconds,
      begin() {
        Object.assign(b, { on: true, x: from.x, z: from.z, yaw: heading, kind: groundKind(view.level, from.x, from.z), speed: length / seconds })
        sound(b.kind === 'paving' || b.kind === 'wood' ? 'hatchRattle' : 'moleDig')
      },
      during(dt, t) {
        const go = t * length, sway = 0.35 * Math.sin(go * 1.5) * Math.sin(Math.PI * t)
        b.x = from.x + go * Math.sin(heading) + sway * Math.cos(heading)
        b.z = from.z + go * Math.cos(heading) - sway * Math.sin(heading)
        b.yaw = heading + 0.45 * Math.cos(go * 1.5) * Math.sin(Math.PI * t)
        b.kind = groundKind(view.level, b.x, b.z)
      },
      end() {
        b.on = false
        view.x = to.x
        view.z = to.z
      },
    }
  }
  const pop = (p, i = 0, time = 0.75) => ({
    act: 'pop', time,
    begin() {
      stand(p, i)
      raise(i, p, 1)
      view.yaw = facing()
      if (!met) {
        met = true
        yard.notify()
      }
      sound('molePop')
      spray(p, 12)
      squeak()
    },
  })
  const giggle = (time = 1.15) => ({ act: 'giggle', time, begin: () => sound('moleGiggle') })
  const breath = { act: 'breath', time: 0.55, begin: () => sound('moleGulp') }
  const dive = (closing = true) => ({
    act: 'dive', time: 0.42,
    begin: () => sound('moleDive'),
    end() {
      spray(view, 10, 0.6)
      act('under')
      if (closing) view.hills[view.home].gone = true
    },
  })
  const waiting = (name, check, more) => ({
    act: name, wait: true, begin() {
      closest = Infinity
      spot = { x: view.x, z: view.z }
      more?.()
      // Tapped before he was even settled: that counts.
      if (eager) coming = 1, approach(view)
      eager = false
      if (game?.sleepy) doze()
    },
    during(dt) {
      if (stepAge % 2.7 < dt && stepAge > 1 && view.act === name && name === 'wave') squeak()
      check(dt)
      if (game && upright()) comeAlong(dt, view, foundHere)
    },
  })
  const upright = () => step?.wait && ['wave', 'tired', 'nap'].includes(view.act)

  // Is the child here? Coming closer is an answer too, so nobody gets bored.
  function reached(p = view, reach = foundAt) {
    if (yard.busy || yard.outing) return false
    const d = dist(yard.body, p)
    if (d < closest - 1.5) {
      closest = d
      if (stepAge > 0.5) stage.touch('mole')
    }
    return d <= reach
  }

  // ---------- The game ----------
  function begin() {
    const left = rounds.filter((r) => !played.has(r))
    game = { left: left.length ? left : [rounds[extra++ % rounds.length]], round: null, sleepy: false, misses: 0 }
    called = false
    nextRound()
  }
  function nextRound() {
    if (!game.left.length) return finale()
    // `style` is how it is played: with no room for hills he runs instead.
    game.round = game.style = game.left.shift()
    game.misses = 0
    if (game.round === 'peek') peek()
    else if (game.round === 'bump') run()
    else shuffle()
  }
  function finish() {
    wake()
    played.add(game.round)
    stage.touch('mole')
    chasing = false
    coming = 0
    yard.notify()
  }
  // No room just now: go home quietly and try again in a while.
  function giveUp() {
    game = null
    wait = 6
    if (friend && !view.roof) board()
    else if (!friend) vanish()
  }
  function vanish() {
    view.visible = view.bump.on = false
    clearHills()
    act('under')
    queue = []
    step = null
  }

  // Off the roof with a leap, head first into the ground beside the machine.
  function comeDown(toward) {
    if (!view.roof) return null
    const from = view.roof, cab = yard.fleet[from]
    const heading = bearing(cab, toward)
    let p = { x: cab.x + 3.4 * Math.sin(heading), z: cab.z + 3.4 * Math.cos(heading) }
    if (!yard.open(p.x, p.z, 0.6)) p = toward
    return [
      { act: 'cheer', time: 0.5, begin: squeak },
      leapTo({ from, to: null, bx: p.x, bz: p.z }),
      {
        act: 'under', time: 0.3, begin() {
          stand(p, 2)
          raise(2, p, 1)
          sound('moleDive')
          spray(p, 14)
        },
        end() { view.hills[2].gone = true },
      },
      tunnel(p, toward),
    ]
  }
  function leapTo({ from, to, ax = 0, az = 0, bx = 0, bz = 0 }) {
    const at = (type, x, z) => type ? yard.fleet[type] : { x, z }
    const far = dist(at(from, ax, az), at(to, bx, bz))
    return {
      act: 'leap', time: clamp(0.75 + far * 0.035, 0.8, 1.5),
      begin() {
        Object.assign(view.leap, { from, to, ax, az, bx, bz, t: 0 })
        view.visible = true
        view.roof = null
        view.duck = false
        sound('moleLeap')
      },
      during(dt, t) {
        view.leap.t = t
        const a = at(from, ax, az), b = at(to, bx, bz)
        view.x = a.x + (b.x - a.x) * t
        view.z = a.z + (b.z - a.z) * t
      },
      end() {
        view.leap.t = 1
        if (to) land(to)
      },
    }
  }
  // Tunnel in from somewhere to the side, never from under the machine.
  function arrive(p) {
    const down = comeDown(p)
    if (down) return down
    const from = bearing(p, yard.body)
    const side = yard.random() < 0.5 ? -1 : 1
    const way = [side * 1.7, -side * 1.7, side * 2.4, Math.PI].find((a) => yard.open(p.x + 5 * Math.sin(from + a), p.z + 5 * Math.cos(from + a), 0.6)) ?? Math.PI
    return [tunnel({ x: p.x + 5 * Math.sin(from + way), z: p.z + 5 * Math.cos(from + way) }, p)]
  }

  const show = (p) => p.aside && { act: 'under', time: 0.5, begin: () => look(around(p, 8, 13)) }

  // Round 1: he waves in plain sight.
  function peek() {
    const p = pickSpot()
    if (!p) return giveUp()
    play([...arrive(p), show(p), pop(p), waiting('wave', () => { if (reached()) foundPeek() })])
  }
  // Laugh, take a deep breath and dive into the next round.
  function playful(first) {
    closeUp(view, first ? 3 : 2.3)
    play([first, giggle(), breath, dive(), { act: 'under', time: 0.25, end() { unlook(); nextRound() } }])
  }
  function foundPeek() {
    finish()
    if (!game.left.length) return finale()
    playful()
  }

  // Round 2: follow the bump. He is quick off the mark, then slow enough to catch.
  function run() {
    // Starting with this round, he shows himself first.
    if (view.roof || !view.visible) {
      const p = pickSpot(5.5, 8)
      if (!p) return giveUp()
      return play([...arrive(p), show(p), pop(p), { act: 'wave', time: 0.9 }, breath, dive(), { act: 'under', time: 0.2, end: run }])
    }
    const b = view.bump, home = { x: view.x, z: view.z }
    const toys = clutter(0)
    let yaw = clearWay(home, bearing(yard.body, home), home, toys), feel = 0, dust = 0, aim = yaw, follow = null
    play([{
      act: 'under', begin() {
        Object.assign(b, { on: true, x: home.x, z: home.z, yaw, kind: groundKind(view.level, home.x, home.z) })
        unlook()
        // Out of the picture: the camera goes along until the child takes over.
        if (!framed(b, sight())) look(follow = around(b, 9, 14))
        chasing = eager
        eager = false
        chaseWait = 1.2
        closest = Infinity
        sound(b.kind === 'paving' || b.kind === 'wood' ? 'hatchRattle' : 'moleDig')
      },
      during(dt) {
        const early = stepAge < 1.1
        b.speed = early ? 4.4 : 2
        if ((feel -= dt) <= 0) {
          feel = 0.3
          aim = clearWay(b, yaw, home, toys)
        }
        const wriggle = 0.5 * Math.sin(stepAge * 5)
        yaw += clamp(turn(yaw, aim), -3 * dt, 3 * dt)
        const x = b.x + b.speed * dt * Math.sin(yaw + wriggle), z = b.z + b.speed * dt * Math.cos(yaw + wriggle)
        if (yard.open(x, z, 0.7)) Object.assign(b, { x, z })
        b.yaw = yaw + wriggle
        b.kind = groundKind(view.level, b.x, b.z)
        view.x = b.x
        view.z = b.z
        if (follow) Object.assign(follow, { x: b.x, z: b.z })
        if ((dust -= dt) <= 0) {
          dust = 0.45
          spray(b, 2, 0.4)
          if (stepAge % 1.8 < 0.45) sound(b.kind === 'paving' || b.kind === 'wood' ? 'hatchRattle' : 'moleDig')
        }
        if (chasing && (chaseWait -= dt) <= 0) chase()
        const caught = !early && reached(b, 3.2)
        if (caught) foundBump()
        else if (stepAge > 9 && (stepAge > 12 || (stepAge % 0.2 < dt && framed(b, sight()) && !hidden(b, sight().eyes, screens(), 0.6)))) {
          b.on = false
          const p = { x: b.x, z: b.z, aside: !framed(b, sight()) }
          play([show(p), pop(p), waiting('tired', () => { if (reached()) foundBump() }, () => { if (chasing) chasing = false, coming = 1, approach(view) })])
        }
      },
    }])
  }
  // Is it inside the picture, even on a narrow phone?
  function framed(p, { axis, eyes, near }) {
    const dx = p.x - eyes[1].x, dz = p.z - eyes[1].z
    const depth = dx * Math.sin(axis) + dz * Math.cos(axis), side = dx * Math.cos(axis) - dz * Math.sin(axis)
    // Not under the buttons at the bottom of a wide, low screen either.
    return depth > near * 0.73 && Math.abs(side) < 0.2 * depth
  }
  // Feel ahead for open ground: away from the child, but not too far from home.
  function clearWay(b, yaw, home, toys) {
    const flee = bearing(yard.body, b), seen = sight(), { along, eyes } = seen, list = screens()
    const far = dist(b, home) > 13
    let best = yaw + Math.PI, cost = Infinity
    for (let i = -5; i <= 5; i++) {
      const way = yaw + i * 0.4
      const at = (d) => ({ x: b.x + d * Math.sin(way), z: b.z + d * Math.cos(way) })
      const ahead = [1.4, 3].filter((d) => yard.open(at(d).x, at(d).z, 1.2) && toys.every((q) => dist(q, at(d)) > q.radius)).length
      const price = (2 - ahead) * 6 + (hidden(at(3), eyes, list, 0.6) ? 3.5 : 0) + (framed(at(3), seen) ? 0 : 5) + Math.abs(i) * 0.25 + 1.1 * (1 - Math.cos(turn(way, flee))) +
        0.7 * (1 - Math.cos(turn(way, along))) + (far ? 2 * (1 - Math.cos(turn(way, bearing(b, home)))) : 0)
      if (price < cost) {
        cost = price
        best = way
      }
    }
    return best
  }
  function foundBump() {
    const b = view.bump
    const p = { x: view.x, z: view.z }, jump = b.on
    b.on = false
    finish()
    if (!game.left.length) return finale(jump && pop(p))
    playful(jump && pop(p))
  }

  // Round 3: keep your eye on the hat.
  function shuffle() {
    const list = screens()
    // From above, on a tablet and on a phone, no machine may cover a hill.
    const fits = ({ x, z, heading, spots }) => {
      const eyes = [[12.8, 12.4], [27, 25.7]].map(([back, y]) => ({ x: x - back * Math.sin(heading), y, z: z - back * Math.cos(heading) }))
      return spots.every((p) => !hidden(p, eyes, list, 0.9))
    }
    const row = findRow(yard, { fits, avoid: [...avoid(), ...clutter(2.6)] }) ??
      findRow(yard, { fits, min: 8, max: 17, avoid: [...avoid(), ...clutter(1)] })
    // No clear ground for even two hills: run once more instead.
    if (!row) {
      game.style = 'bump'
      return run()
    }
    const { spots, heading } = row, n = spots.length
    const mine = Math.floor(yard.random() * n)
    const other = [mine - 1, mine + 1].filter((i) => i >= 0 && i < n)[Math.floor(yard.random() * 2) % (n > 2 && mine === 1 ? 2 : 1)]
    const wide = Math.max(...spots.map((p) => dist(p, row))) * 2 + 2.6
    overview = { x: row.x, y: 0.7, z: row.z, heading, width: wide, radius: n > 2 ? 17.5 : 15, pitch: 0.75, attraction: true }
    const from = view.visible ? { x: view.x, z: view.z } : spots[mine]
    const aboard = Boolean(view.roof)
    game.spots = spots
    game.mine = mine
    // The machine waits until the hills stand still. Pause still works.
    stage.hold(14)
    look()
    const a = { ...spots[mine] }, b = { ...spots[other] }
    const lift = () => {
      clearHills()
      spots.forEach((p, i) => raise(i, p))
      sound('moleDig')
    }
    const side = heading, forward = { x: Math.sin(side), z: Math.cos(side) }
    play([
      ...(aboard ? comeDown(spots[mine]) : [tunnel(from, spots[mine], clamp(dist(from, spots[mine]) / 8, 0.7, 1.5))]),
      { act: 'under', time: 0.55, begin: lift },
      { ...pop(spots[mine], mine, 0.6) },
      { act: 'wave', time: 0.9, begin: () => { view.glow = 1 } },
      breath,
      {
        act: 'dive', time: 0.42, begin: () => sound('moleDive'),
        end: () => spray(view, 10, 0.6),
      },
      { act: 'tip', time: 0.35 },
      {
        act: 'tip', time: 3, begin: () => sound('moleSlide'),
        during(dt, t) {
          // Two hills pass each other once, slowly, one in front and one behind.
          const s = ease(t), bow = 1.7 * Math.sin(Math.PI * s)
          for (const [i, p, q, way] of [[mine, a, b, -1], [other, b, a, 1]]) {
            const h = view.hills[i]
            h.x = p.x + (q.x - p.x) * s + way * bow * forward.x
            h.z = p.z + (q.z - p.z) * s + way * bow * forward.z
            h.yaw = 0.12 * Math.sin(stepAge * 16) * Math.sin(Math.PI * t)
          }
          view.x = view.hills[mine].x
          view.z = view.hills[mine].z
          if (t > 0.5 && view.act === 'tip') act('under')
        },
        end() {
          view.hills[mine].yaw = view.hills[other].yaw = 0
          Object.assign(view.hills[mine], b)
          Object.assign(view.hills[other], a)
          view.x = b.x
          view.z = b.z
          stage.unhold()
        },
      },
      choosing(),
    ])
  }
  const choosing = () => ({
    act: 'under', wait: true, begin() {
      picked = view.marked = -1
      armed = true
      pressed = 0
      closest = Infinity
      if (game.sleepy) doze()
    },
    during(dt) {
      const body = yard.body
      if (view.act === 'nap') { if (reached()) foundHat(); return }
      // The hat peeks out again after a miss or a long think.
      if (view.act === 'under' && (game.misses || stepAge > 15)) act('tip')
      // The wide view comes back whenever the child stops to think.
      still = Math.abs(body.speed) > 0.05 || !stage.quiet ? 0 : still + dt
      if (!shot && still > 3) look()
      const open = view.hills.map((h, i) => ({ h, i, d: h.gone || h.sneeze >= 0 ? Infinity : dist(h, body) }))
      const nearest = open.reduce((a, b) => (b.d < a.d ? b : a))
      const current = open[view.marked]
      if (picked >= 0) view.marked = picked
      else if (!current || current.d > markAt) view.marked = nearest.d <= markAt ? nearest.i : -1
      else if (nearest.d < current.d - stickiness) view.marked = nearest.i
      if (!armed) {
        // One stop opens one hill: move off before the next one can sneeze.
        if (dist(body, pressed) > 1.2) armed = true
        else return
      }
      if (nearest.d < closest - 1.5) {
        closest = nearest.d
        stage.touch('mole')
      }
      if (picked >= 0) comeAlong(dt, view.hills[picked], () => openHill(picked))
      if (step?.act !== 'under' || yard.busy || yard.outing || view.marked < 0) return
      if (dist(view.hills[view.marked], body) <= foundAt) openHill(view.marked)
    },
  })
  function openHill(i) {
    stage.touch('mole')
    picked = view.marked = -1
    coming = 0
    if (i === game.mine) return foundHat()
    const h = view.hills[i]
    h.sneeze = 0
    h.puff++
    h.gone = true
    game.misses++
    closest = Infinity
    armed = false
    pressed = { x: yard.body.x, z: yard.body.z }
    sound('moleAchoo')
    stepAge = Math.min(stepAge, 1)
  }
  function foundHat() {
    finish()
    view.glow = 0
    view.marked = -1
    view.hills.forEach((h, i) => { if (i !== game.mine) h.gone = true })
    const p = { x: view.x, z: view.z }
    const first = view.act !== 'nap' && pop(p, game.mine)
    if (!game.left.length) return finale(first)
    playful(first)
  }
  function look(framing = overview) {
    shot = framing
    still = 0
    stage.look(framing)
  }
  function unlook() {
    if (shot) stage.look(null)
    shot = overview = null
  }
  // Found! Everyone holds still while the camera swings round the machine to
  // see him laugh. From behind the wheel he would be hidden by the cab.
  function closeUp(p, seconds) {
    stage.hold(seconds)
    look(around(p, 5.2, 9.6))
  }
  function around(p, width, radius) {
    const { along } = sight(), list = screens()
    const from = (heading) => [[8.4, 5], [12, 7]].map(([back, y]) => ({ x: p.x - back * Math.sin(heading), y, z: p.z - back * Math.cos(heading) }))
    const swing = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2, -2, 2.5, -2.5, Math.PI].find((a) => !hidden(p, from(along + a), list, 0.7)) ?? 0
    return { x: p.x, y: 0.75, z: p.z, heading: along + swing, width, radius, pitch: 0.52, attraction: true }
  }

  const foundHere = () => ({ peek: foundPeek, bump: foundBump, hat: foundHat })[game.style]()

  // Found for good: a party, then up onto the cab.
  function finale(first) {
    const p = { x: view.x, z: view.z }
    closeUp(p, first ? 2.35 : 1.6)
    play([
      first,
      {
        act: 'tada', time: 1.35, begin() {
          sound('moleTada')
          yard.effect({ type: 'confetti', spot: { ...p, y: 1.4 }, count: 46 })
        },
      },
      { act: 'crouch', time: 0.3, end: board },
    ])
  }
  function board() {
    const to = yard.active, from = { x: view.x, z: view.z }
    for (const h of view.hills) h.gone = true
    view.bump.on = false
    view.glow = 0
    friend = met = true
    done = true
    unlook()
    const near = view.visible ? from : { x: yard.fleet[to].x, z: yard.fleet[to].z }
    play([leapTo({ from: null, to, ax: near.x, az: near.z })])
    game = null
    stage.release('mole')
    yard.notify()
  }
  function land(type) {
    view.visible = true
    view.roof = type
    view.big = 1
    sound('moleLand')
    play([{ act: 'land', time: 0.5 }, { act: 'cheer', time: 1.1, begin: squeak }, { act: 'ride' }])
  }

  // ---------- Quiet moments ----------
  function doze() {
    if (view.act === 'nap') return
    chasing = false
    picked = view.marked = -1
    unlook()
    if (game.style === 'hat') {
      view.hills.forEach((h, i) => { if (i !== game.mine) h.gone = true })
      view.glow = 0
    }
    act('nap')
    yard.notify()
  }
  function wake() {
    if (!game?.sleepy) return
    game.sleepy = false
    if (view.act === 'nap' && game.style !== 'hat') act(game.style === 'peek' ? 'wave' : 'tired')
    stage.favour('mole')
    yard.notify()
  }

  // A short wave between jobs. It asks for nothing.
  function wave() {
    const p = pickSpot(6.5, 10)
    if (!p || p.aside) return false
    cameo = { x: p.x, z: p.z }
    play([...arrive(p), pop(p), { act: 'wave', time: 2.6, begin: squeak }, breath, dive(), { act: 'under', time: 0.6, end: cameoOver }])
    return true
  }
  function cameoOver() {
    cameo = null
    vanish()
  }
  function watchJobs(dt) {
    idle = stage.quiet ? idle + dt : 0
    const waits = yard.guidance === 'choose' || yard.guidance === 'drive'
    if (yard.stage !== lastStage) {
      // Another job done: a cheer from the roof is worth more than a wave.
      if (view.roof && view.act === 'ride') play([{ act: 'cheer', time: 1.8, begin: squeak }, { act: 'ride' }])
      lastStage = yard.stage
      tries = 0
    }
    if (cameo) {
      if (['wave', 'pop', 'under'].includes(view.act) && !cameo.leaving) {
        const crowded = !stage.quiet || yard.jobSpots.some((p) => dist(p, cameo) < shyOfJobs)
        if ((checked -= dt) <= 0 || !stage.quiet) {
          checked = 1
          if (crowded) leaveCameo()
        }
        if (view.act === 'wave' && dist(yard.body, view) < foundAt) leaveCameo(true)
      }
      return
    }
    if (friend || view.roof || !waits || !stage.quiet || stage.holder || clock < 12) return
    if (waved === yard.stage || tries > 2 || (wait -= dt) > 0) return
    // While nothing happens the job's hint comes round every few seconds.
    // Start right after one, so the wave is over before the next.
    if (idle < 0.2 || (idle > 1 && idle < 8)) return
    if (wave()) waved = yard.stage
    else {
      tries++
      wait = 3
    }
  }
  function leaveCameo(happy = false) {
    cameo.leaving = true
    if (!view.visible) {
      // Nobody saw him yet, so it was not a wave.
      waved = -1
      tries++
      return cameoOver()
    }
    play([happy && giggle(0.8), dive(), { act: 'under', time: 0.6, end: cameoOver }])
  }

  // ---------- On the roof ----------
  function ride() {
    if (!view.roof) return
    if (!game && view.roof !== yard.active && ['ride', 'cheer', 'giggle', 'land'].includes(view.act)) {
      play([leapTo({ from: view.roof, to: yard.active })])
      return
    }
    const v = yard.fleet[view.roof], { gates = [], washes = [], arches = [] } = yard.interactions?.state ?? {}
    const low = (list, reach) => list.some((p) => {
      const dx = v.x - p.x, dz = v.z - p.z
      const along = dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw), across = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)
      return Math.abs(across) < 2.9 && Math.abs(along) < reach
    })
    view.duck = low(washes, 5) || low(arches, 4.6) || low(gates, 3.2)
    // He shows the way to the nearest bone or sleeping lantern, but a waiting
    // job keeps its own guides.
    const guide = yard.free || yard.complete || stage.view('night')?.leading
    view.point = null
    if (guide && !view.duck && !yard.outing) {
      for (const p of [stage.view('dino')?.clue, stage.view('night')?.sleeper]) {
        if (p && (!view.point || dist(p, v) < dist(view.point, v))) view.point = p
      }
    }
    view.near = Boolean(view.point) && dist(view.point, v) < 9
  }

  // The child tapped him and the machine is on its way. If something stops it,
  // try again, and after a few tries he comes to the child instead.
  function comeAlong(dt, p, open) {
    if (!coming) return
    const body = yard.body
    stuck = Math.abs(body.speed) > 0.05 || yard.busy || yard.outing ? 0 : stuck + dt
    if (stuck < 1.2) return
    stuck = 0
    if (++coming > 3 || !approach(p)) {
      coming = 0
      open()
    }
  }
  function approach(p) {
    const body = yard.body
    if (dist(body, p) <= foundAt) return true
    // Pull up beside him, so no bucket lands on his hat.
    const way = bearing(p, body)
    for (const a of [0.85, -0.85, 0.4, -0.4, 1.6, -1.6, 0, 2.6]) {
      if (yard.goTo(p.x + 3 * Math.sin(way + a), p.z + 3 * Math.cos(way + a))) return true
    }
    return Boolean(yard.goTo(p.x, p.z))
  }
  // Follow close behind the bump, never on top of it.
  function chase() {
    chaseWait = 0.5
    const b = view.bump, way = bearing(b, yard.body)
    yard.goTo(b.x + 2.3 * Math.sin(way), b.z + 2.3 * Math.cos(way))
  }

  return {
    id: 'mole',
    view,
    get leading() { return Boolean(game) && yard.complete && stage.holder === 'mole' && !game.sleepy },
    get friend() { return friend },
    get round() { return game?.round ?? null },
    get played() { return played },
    start(level, again) {
      // Tapping Next in the middle of a game loses nothing: he jumps aboard.
      if (again) played.clear()
      else if (game) friend = true
      vanish()
      Object.assign(view, { level, roof: null, duck: false, point: null, near: false, glow: 0 })
      view.leap.t = 1
      game = cameo = shot = overview = null
      chasing = done = called = false
      clock = wait = lastStage = tries = idle = 0
      waved = picked = -1
      coming = 0
      eager = false
      if (friend) {
        view.visible = true
        view.roof = yard.active
        play([{ act: 'ride' }])
      }
    },
    tick(dt) {
      if (!yard.outing) clock += dt
      view.age += dt
      // An outing sends him home: the roof if they are friends, else his tunnel.
      if (yard.outing && !view.roof && (game || cameo || view.visible) && view.act !== 'leap') {
        game = cameo = null
        unlook()
        vanish()
        stage.release('mole')
        if (friend) {
          view.visible = true
          view.roof = yard.active
          play([{ act: 'ride' }])
        }
      }
      if (!yard.free && !yard.complete) watchJobs(dt)
      else if (cameo && !cameo.leaving) leaveCameo()
      if (game && upright() && (checked -= dt) <= 0) {
        checked = 1
        // Dug up or driven flat: he moves house.
        if (spot && Math.abs(yard.heightAt(view.x, view.z)) > 0.35) {
          game.left.unshift(game.round)
          view.hills[view.home].gone = true
          view.visible = false
          // Asleep he goes home without a fuss and comes back another time.
          if (game.sleepy) giveUp()
          else nextRound()
        }
      }
      if (game && view.visible && view.act !== 'leap' && !view.roof) {
        const to = facing()
        view.yaw += turn(view.yaw, to) * (1 - Math.exp(-6 * dt))
      }
      advance(dt)
      settle(dt)
      ride()
      if (wait > 0 && !cameo && (yard.free || yard.complete)) wait -= dt
    },
    wants({ job, complete }) {
      if (job || wait > 0) return false
      if (game) return !game.sleepy
      if (called) return true
      if (done || cameo) return false
      return complete || (yard.free && (stage.view('dino')?.found >= 1 || clock >= freeSeconds))
    },
    invited() {
      if (!game) begin()
      else game.sleepy = false
    },
    // Ignored, or something better came along: he naps where he can be found.
    rested() {
      if (!game) return
      game.sleepy = true
      if (step?.wait) doze()
    },
    tap(what) {
      if (what === 'roof') {
        if (yard.walker || yard.busy || !view.roof || game) return false
        if (view.act === 'ride' || view.act === 'cheer') play([giggle(1), { act: 'ride' }])
        return true
      }
      if (yard.busy || yard.outing) return false
      if (cameo) {
        if (!cameo.leaving && view.act === 'wave') leaveCameo(true)
        return true
      }
      if (!game) return false
      stage.touch('mole')
      if (what === 'bump' && view.bump.on && game.style === 'bump') {
        chasing = true
        chase()
        return true
      }
      if (upright()) {
        view.tickled++
        wake()
        coming = 1
        stuck = 0
        if (!approach(view)) foundHere()
        return true
      }
      const i = Number(what?.slice?.(4))
      if (what?.startsWith?.('hill') && step?.wait && game.style === 'hat' && view.hills[i] && !view.hills[i].gone) {
        picked = i
        armed = true
        coming = 1
        stuck = 0
        if (!approach(view.hills[i])) openHill(i)
        return true
      }
      if (!step?.wait && view.visible) eager = true
      return true
    },
    honk(body) {
      if (yard.outing) return
      if (view.roof && view.act === 'ride') return play([giggle(0.9), { act: 'ride' }])
      if (!step?.wait || !upright() || dist(body, view) > honkReach || yard.busy) return
      foundHere()
    },
    noticed(what) {
      // The child steers alone again: the wide view and the chase let go.
      if (what === 'work') return
      shot = null
      still = 0
      picked = -1
      coming = 0
      chasing = eager = false
      if (what === 'next' && game) friend = true
    },
    visit() {
      if (yard.guidance || yard.outing) {
        if (view.roof) play([{ act: 'cheer', time: 1.8, begin: squeak }, { act: 'ride' }])
        else if (!cameo && !yard.outing && stage.quiet) wave()
        return
      }
      if (game) {
        if (game.sleepy) wake()
        if (upright()) approach(view)
        return
      }
      called = true
      wait = 0
      stage.favour('mole')
    },
    tile: () => ({ id: 'mole', met, found: played.size, total: 3 }),
  }
}
