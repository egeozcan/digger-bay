export const scoopDepth = 0.56
export const vehicles = ['excavator', 'truck', 'dozer', 'forklift', 'crane']
const scoop = { type: 'excavator', action: 'dig', job: 'Scoop some sand', duration: 1.65, contact: 0.62 }
const load = { type: 'excavator', action: 'load', job: 'Load the truck', duration: 2.45, contact: 0.66 }
const tip = { type: 'truck', action: 'tip', job: 'Tip the sand', duration: 2.7, contact: 0.58 }
const grade = { type: 'dozer', action: 'grade', job: 'Smooth the pile', duration: 1.55, contact: 0.78 }
const pave = { ...grade, job: 'Smooth the gravel' }
const finishGrade = { ...grade, retreat: true, duration: 3.35, contact: 0.39 }
const pickup = { type: 'forklift', action: 'pickup', job: 'Lift a pallet', duration: 1.65, contact: 0.32 }
const place = { type: 'forklift', action: 'place', job: 'Park the pallet', duration: 2.45, contact: 0.68 }
const hoist = { type: 'crane', action: 'hoist', job: 'Lift the bridge', duration: 2.45, contact: 0.32 }
const install = { type: 'crane', action: 'install', job: 'Lower the bridge', duration: 3.15, contact: 0.68 }

export const sites = {
  sandpit: { x: -7, z: 6 },
  pond: { x: 1.55, z: 4.36 },
  bank: { x: 4.8, z: 0.35 },
  road: [
    { x: -5, z: 0 },
    { x: -5, z: 3.3 },
    { x: -5, z: 6.6 },
  ],
  depot: {
    sources: [
      { x: 0, z: 2.1 },
      { x: 3.3, z: 2.1 },
    ],
    destinations: [
      { x: -5, z: 7.8 },
      { x: -1.9, z: 7.8 },
    ],
  },
  bridge: {
    source: { x: -3.1, z: 3.1 },
    destination: { x: 3.1, z: 3.1 },
    pad: { x: 0, z: 0 },
  },
}
const levels = {
  sandpit: {
    title: 'Sandpit',
    number: 1,
    next: 'pond',
    focus: sites.sandpit,
    finish: 'Sandpit built!',
    jobs: [scoop, load, tip, finishGrade],
  },
  pond: {
    title: 'Duck Pond',
    number: 2,
    next: 'road',
    focus: sites.pond,
    finish: 'Pond ready!',
    jobs: [
      { ...scoop, job: 'Dig the pond' },
      { ...load, action: 'bank', phase: 'load', job: 'Empty the bucket' },
    ],
  },
  road: {
    title: 'Bay Road',
    number: 3,
    next: 'depot',
    focus: sites.road[1],
    finish: 'Road open!',
    jobs: [pave, pave, { ...finishGrade, job: pave.job }],
  },
  depot: {
    title: 'Supply Depot',
    number: 4,
    next: 'bridge',
    finish: 'Supplies delivered!',
    focus: sites.depot.destinations[1],
    jobs: [pickup, place, pickup, place],
  },
  bridge: {
    title: 'Bridge Build',
    number: 5,
    next: 'free',
    finish: 'Bridge ready!',
    focus: sites.bridge.destination,
    jobs: [hoist, install],
  },
  free: { title: 'Free Play', number: 0, jobs: [scoop, load, tip, grade] },
}
const start = [
  [0, 0, 0.32],
  [8.4, 1.9, -1.68],
  [-2.4, 9.3, -1.75],
  [10, 10.1, -1.9],
  [-10.7, -4.7, 0.45],
]
const bounds = { minX: -13.1, maxX: 13.1, minZ: -8.1, maxZ: 15.1 }
const deliverySites = [
  { x: -7, z: 6 },
  { x: -7, z: 2.3 },
  { x: -7, z: -1.4 },
  { x: -7, z: -5.1 },
]
const radius = { excavator: 1.53, truck: 1.59, dozer: 1.55, forklift: 1.18, crane: 1.72 }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const delta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

function localPoint(v, x, z) {
  const c = Math.cos(v.yaw),
    s = Math.sin(v.yaw)
  return { x: v.x + c * x + s * z, z: v.z - s * x + c * z }
}

export function createGame(events, initialLevelId = 'sandpit') {
  const fleet = Object.fromEntries(vehicles.map((type) => [type, { type }]))
  let levelId, level
  const holes = []
  const completedFills = []
  let cargo = []
  let fill = deliverySites[0]
  let active = 'excavator',
    stage = 0,
    cycles = 0,
    paused = false
  let stick = { x: 0, z: 0 },
    trip = null,
    work = null
  let digSpot,
    resultFocus = null

  function startLevel(id) {
    if (!Object.hasOwn(levels, id)) return
    levelId = id
    level = levels[id]
    for (const [i, type] of vehicles.entries()) {
      const [x, z, yaw] = start[i]
      Object.assign(fleet[type], { x, z, yaw, loaded: false, speed: 0, chooseSetDown: false })
    }
    if (id === 'road') Object.assign(fleet.dozer, { x: -5, z: -3.75, yaw: 0 })
    if (id === 'depot' || id === 'bridge') {
      Object.assign(fleet.excavator, { x: 7, z: -4.1, yaw: -0.5 })
      Object.assign(fleet.dozer, { x: 6.7, z: 11.6, yaw: -2.4 })
      if (id === 'bridge') {
        Object.assign(fleet.crane, { ...sites.bridge.pad, yaw: 0 })
        Object.assign(fleet.excavator, { x: -10, z: 10.8, yaw: -0.5 })
        Object.assign(fleet.truck, { x: 10.6, z: 11.6, yaw: -1.7 })
        Object.assign(fleet.forklift, { x: -8.6, z: -4.8, yaw: 0.7 })
      } else Object.assign(fleet.forklift, { x: 0, z: 0, yaw: 0 })
    }
    cargo = []
    const stock = (kind, source, destination, y = 0) => {
      cargo.push({ id: kind + cargo.length, kind, ...source, source, destination, y, yaw: 0, carried: false })
    }
    if (id === 'depot') sites.depot.sources.forEach((p, i) => stock('pallet', p, sites.depot.destinations[i]))
    if (id === 'bridge') stock('span', sites.bridge.source, sites.bridge.destination, 0.18)
    if (id === 'free') {
      stock('pallet', { x: 4, z: 9.2 }, { x: 1.4, z: 11.3 })
      stock('span', { x: -8.6, z: -2.5 }, { x: -3.6, z: -3 })
    }
    holes.length = 0
    completedFills.length = 0
    resultFocus = null
    fill = sites.sandpit
    trip = work = null
    stick = { x: 0, z: 0 }
    paused = false
    cycles = stage = 0
    active = level.jobs[0].type
    digSpot = localPoint(fleet.excavator, 0, 4.6)
    events.levelStart?.(id)
    if (id === 'bridge') {
      const basin = { ...sites.bridge.destination, depth: 2 }
      holes.push(basin)
      events.dig?.(basin)
    }
    events.cargo?.(cargo)
    notify()
  }

  function clearAt(x, z, type, margin = 0) {
    return (
      x >= bounds.minX &&
      x <= bounds.maxX &&
      z >= bounds.minZ &&
      z <= bounds.maxZ &&
      vehicles.every(
        (other) =>
          other === type ||
          Math.hypot(x - fleet[other].x, z - fleet[other].z) >= radius[type] + radius[other] + margin,
      )
    )
  }

  function clearLine(a, b, type) {
    const length = dist(a, b)
    const n = Math.max(1, Math.ceil(length / 0.45))
    for (let i = 1; i <= n; i++) {
      if (!clearAt(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, type)) return false
    }
    return true
  }

  // Parked machines are the only obstacles on the yard's driving grid.
  function route(from, to) {
    if (clearLine(from, to, from.type)) return [to]
    const open = [{ x: from.x, z: from.z, cost: 0, score: 0, parent: null }]
    const visited = new Map()
    const step = 1.45
    while (open.length) {
      open.sort((a, b) => b.score - a.score)
      const point = open.pop()
      if (clearLine(point, to, from.type)) {
        const path = [to]
        for (let p = point; p.parent; p = p.parent) path.unshift(p)
        return path
      }
      for (let i = 0; i < 8; i++) {
        const dx = Math.round(Math.sin((i * Math.PI) / 4))
        const dz = Math.round(Math.cos((i * Math.PI) / 4))
        const x = point.x + dx * step,
          z = point.z + dz * step
        const key = Math.round((x - from.x) / step) + ',' + Math.round((z - from.z) / step)
        const cost = point.cost + Math.hypot(dx, dz) * step
        const next = { x, z }
        if (cost >= (visited.get(key) ?? Infinity) || !clearLine(point, next, from.type)) continue
        visited.set(key, cost)
        open.push({ x, z, cost, score: cost + dist(next, to), parent: point })
      }
    }
    return []
  }

  function freeCargoJob() {
    if (levelId !== 'free') return null
    if (active === 'forklift') return fleet.forklift.loaded ? place : pickup
    if (active === 'crane') return fleet.crane.loaded ? install : hoist
    return null
  }

  function currentJob() {
    return freeCargoJob() || level.jobs[stage]
  }

  function cargoItem(type) {
    if (levelId === 'depot') return cargo[Math.floor(stage / 2)]
    return cargo.find((item) => item.kind === (type === 'forklift' ? 'pallet' : 'span'))
  }

  function cargoTarget(job) {
    const item = cargoItem(job.type)
    if (job === pickup || job === hoist) return { x: item.x, z: item.z, y: item.y }
    const v = fleet[job.type]
    if (levelId === 'free' && v.chooseSetDown) {
      const ahead = job === place ? localPoint(v, 0, 2.1) : localPoint(v, 3.1, 3.1)
      if (
        Math.abs(ahead.x) < 11.5 &&
        ahead.z > -6.5 &&
        ahead.z < 13.5 &&
        onSand(ahead.x, ahead.z) &&
        vehicles.every((t) => t === v.type || dist(fleet[t], ahead) > 2.6)
      ) {
        return { ...ahead, y: 0 }
      }
    }
    const bay = levelId === 'free' && dist(item, item.destination) < 1 ? item.source : item.destination
    return { ...bay, y: levelId === 'bridge' ? 0.46 : 0 }
  }

  function getState() {
    const complete = stage === level.jobs.length
    const job = complete ? { action: 'next', job: level.finish } : work?.job || trip?.job || currentJob()
    const freeLift = levelId === 'free' && (job.type === 'forklift' || job.type === 'crane')
    return {
      active,
      stage,
      cycles,
      paused,
      complete,
      ...job,
      builtSteps: stage + Number(levelId === 'road' && Boolean(work?.contact)),
      levelId,
      levelTitle: level.title,
      levelNumber: level.number,
      nextLevelId: level.next,
      busy: Boolean(work || trip?.job),
      step: freeLift ? Number(job === place || job === install) : stage,
      total: freeLift ? 2 : level.jobs.length,
      suggested: job.type,
    }
  }
  function notify() {
    events.change?.(getState())
  }
  function stopTrip() {
    if (trip) {
      trip = null
      notify()
    }
  }
  function select(type) {
    if (!vehicles.includes(type) || paused || work || type === active) return
    trip = null
    fleet[active].speed = 0
    resultFocus = null
    active = type
    stick = { x: 0, z: 0 }
    events.select?.(type)
    notify()
  }
  function steering(x, z) {
    stick = { x: clamp(x, -1, 1), z: clamp(z, -1, 1) }
    if (!paused && !work && Math.hypot(x, z) > 0.08) {
      resultFocus = null
      stopTrip()
      if (levelId === 'free' && fleet[active].loaded) fleet[active].chooseSetDown = true
    }
  }
  function setPaused(value) {
    paused = value
    stick = { x: 0, z: 0 }
    fleet[active].speed = 0
    notify()
  }

  function poses(target, offsetX, offsetZ, yaw, type) {
    const from = fleet[type]
    const choices = []
    for (let i = 0; i < 16; i++) {
      const angle = yaw + (i * Math.PI) / 8
      const offset = localPoint({ x: 0, z: 0, yaw: angle }, offsetX, offsetZ)
      const p = { x: target.x - offset.x, z: target.z - offset.z, yaw: angle }
      if (clearAt(p.x, p.z, type, 0.04)) choices.push(p)
    }
    choices.sort(
      (a, b) =>
        dist(from, a) + 1.3 * Math.abs(delta(yaw, a.yaw)) - dist(from, b) - 1.3 * Math.abs(delta(yaw, b.yaw)),
    )
    return choices
  }

  function diggingPlace() {
    if (levelId === 'pond') return sites.pond
    const v = fleet.excavator
    const front = localPoint(v, 0, 4.6)
    // Keep freestanding holes inside the open sandy playing field.
    const spot = { x: clamp(front.x, -10.5, 10.5), z: clamp(front.z, -5.8, 12.5) }
    const parked = Object.values(fleet).filter((machine) => machine !== v)
    const blocked = [...parked, ...cargo.filter((item) => !item.carried), fill, ...completedFills].some(
      (p) => dist(p, spot) < 3.65,
    )
    if (blocked) return digSpot
    const existing = holes.find((h) => dist(h, spot) < 4.5)
    if (existing) return { x: existing.x, z: existing.z }
    if (holes.length >= 16) return holes.reduce((a, b) => (dist(a, spot) < dist(b, spot) ? a : b))
    return spot
  }

  function dropPlace() {
    if (levelId === 'sandpit') return sites.sandpit
    // Following the suggested stops builds a strip of compacted ground.
    // Driving a loaded truck lets the child choose a different site instead.
    const suggested = deliverySites[cycles % deliverySites.length]
    const rear = localPoint(fleet.truck, 0, -3.1)
    const p = fleet.truck.chooseSetDown
      ? { x: clamp(rear.x, -10.3, 10.3), z: clamp(rear.z, -5.6, 12.3) }
      : suggested
    const usable = (site) =>
      holes.every((h) => dist(h, site) > 3.8) &&
      Object.values(fleet).every((v) => v.type === 'truck' || dist(v, site) > 2.9) &&
      cargo.every((item) => item.carried || dist(item, site) > 2.9)
    if (usable(p)) return p
    if (usable(suggested)) return suggested
    const candidates = [...deliverySites, { x: 2, z: -4 }, { x: 6, z: 7 }, { x: 0, z: 11 }]
    return candidates.find(usable) ?? p
  }

  function startWork(job, pose, target) {
    fleet[active].x = pose.x
    fleet[active].z = pose.z
    fleet[active].yaw = pose.yaw
    fleet[active].speed = 0
    const depth = holes.find((h) => dist(h, target) < 0.5)?.depth || 0
    const retreat =
      (job.retreat || job === place) && clearLine(pose, localPoint(pose, 0, -1.35), active) ? 1.35 : 0
    work = { job, age: 0, progress: 0, pose, target, retreat, contact: false, digDepth: depth * scoopDepth }
    trip = null
    notify()
  }

  function action() {
    if (paused || work || trip?.job) return
    if (stage === level.jobs.length) {
      startLevel(level.next)
      return
    }
    const job = currentJob()
    select(job.type)
    const v = fleet[active]
    let target, options
    switch (job.action) {
      case 'pickup':
      case 'place':
      case 'hoist':
      case 'install': {
        target = cargoTarget(job)
        const fork = active === 'forklift'
        const bearing =
          levelId === 'free' && v.chooseSetDown ? v.yaw : fork && job === pickup ? cargoItem(active).yaw : 0
        options = poses(target, fork ? 0 : job === hoist ? -3.1 : 3.1, fork ? 2.1 : 3.1, bearing, active)
        if (levelId === 'bridge') options = options.filter((p) => dist(p, sites.bridge.destination) > 3.95)
        // Enter the pallet from its slots and keep the crane on its land-based berth.
        options.sort((a, b) => Math.abs(delta(a.yaw, bearing)) - Math.abs(delta(b.yaw, bearing)))
        break
      }
      case 'dig':
        target = diggingPlace()
        options = poses(target, 0, 4.6, v.yaw, active)
        break
      case 'bank':
      case 'load':
        target = job.action === 'bank' ? sites.bank : localPoint(fleet.truck, 0, -0.75)
        options = poses(target, 4.1, 1.5, v.yaw, active)
        break
      case 'tip':
        target = dropPlace()
        options = poses(target, 0, -3.1, fleet.truck.yaw, active)
        // Pull forward as the bed comes down, leaving the pile in view.
        options.forEach((p) => {
          p.pullAway = [2.8, 1.8, 0.9].find((d) => clearLine(p, localPoint(p, 0, d), active)) || 0
        })
        options.sort((a, b) => b.pullAway - a.pullAway)
        break
      case 'grade':
        target = levelId === 'road' ? sites.road[stage] : fill
        options = poses(target, 0, 3.75, levelId === 'road' ? 0 : v.yaw, active).filter((p) => {
          const end = localPoint(p, 0, 2.55)
          return clearLine(p, end, active)
        })
        break
    }
    // When another machine covers the work, let it drive out of the way first.
    const clearance =
      job.action === 'grade' && !options.length ? 4.5 : active === 'forklift' || active === 'crane' ? 1.9 : 0
    const parked = Object.values(fleet).find((other) => other !== v && dist(other, target) < clearance)
    if (parked) {
      for (const berth of poses(target, 0, -6.2, parked.yaw, parked.type)) {
        const path = route(parked, berth)
        if (!path.length) continue
        trip = { type: parked.type, path, pose: berth, retry: true, job, target }
        notify()
        return
      }
    }
    for (const pose of options) {
      const staging = localPoint(pose, 0, -1.65)
      const alignForks =
        active === 'forklift' &&
        dist(v, pose) > 0.4 &&
        clearAt(staging.x, staging.z, active) &&
        clearLine(staging, pose, active)
      const path = route(v, alignForks ? staging : pose)
      if (!path.length) continue
      if (alignForks) {
        path[path.length - 1] = { ...staging, yaw: pose.yaw }
        path.push(pose)
      }
      stick = { x: 0, z: 0 }
      trip = { type: active, path, pose, job, target }
      notify()
      return
    }
  }

  function goTo(x, z) {
    if (paused || work) return
    const v = fleet[active]
    const target = { x: clamp(x, bounds.minX, bounds.maxX), z: clamp(z, bounds.minZ, bounds.maxZ) }
    if (!clearAt(target.x, target.z, active)) return
    const path = route(v, target)
    if (path.length) {
      resultFocus = null
      if (levelId === 'free' && v.loaded) v.chooseSetDown = true
      trip = { type: active, path, pose: target, job: null }
      notify()
    }
  }

  function contact() {
    const action = work.job.action
    if (action === 'dig') {
      digSpot = work.target
      let hole = holes.find((h) => dist(h, digSpot) < 0.5)
      if (!hole) {
        hole = { ...digSpot, depth: 0 }
        holes.push(hole)
      }
      hole.depth = Math.min(3, hole.depth + 1)
      fleet.excavator.loaded = true
      events.dig?.(hole)
    } else if (action === 'bank') {
      fleet.excavator.loaded = false
      events.fill?.('pile', work.target)
    } else if (action === 'load') {
      fleet.excavator.loaded = false
      fleet.truck.loaded = true
      fleet.truck.chooseSetDown = false
    } else if (action === 'tip') {
      fleet.truck.loaded = false
      fill = work.target
      events.fill?.('pile', fill)
    } else if (active === 'forklift' || active === 'crane') {
      const item = cargoItem(active)
      item.carried = fleet[active].loaded = action === 'pickup' || action === 'hoist'
      fleet[active].chooseSetDown = false
      if (!item.carried) Object.assign(item, work.target, { yaw: active === 'forklift' ? work.pose.yaw : 0 })
      events.cargo?.(cargo)
    } else {
      cycles++
      fill = work.target
      if (!completedFills.some((p) => dist(p, fill) < 2)) {
        completedFills.push(fill)
        if (completedFills.length > 16) completedFills.shift()
      }
      if (levelId === 'road') notify()
      else events.fill?.('flat', fill)
    }
    events.contact?.(action, work.target)
  }

  function tick(dt) {
    if (paused) return
    const v = fleet[active]
    if (work) {
      work.age += dt
      work.progress = Math.min(1, work.age / work.job.duration)
      if (work.job.action === 'tip') {
        const t = clamp((work.progress - 0.65) / 0.35, 0, 1)
        const d = work.pose.pullAway
        Object.assign(v, localPoint(work.pose, 0, d * t * t * (3 - 2 * t)))
        v.speed = (d * 6 * t * (1 - t)) / (work.job.duration * 0.35)
      } else if (work.job.action === 'grade') {
        // Back out along the cleared pass so the child can see the finished project.
        const pushEnds = work.job.retreat ? 0.53 : 1
        const returning = work.progress > pushEnds
        const span = returning ? 1 - pushEnds : pushEnds
        const t = (work.progress - (returning ? pushEnds : 0)) / span
        const distance = returning ? -2.55 - work.retreat : 2.55
        const eased = t * t * (3 - 2 * t)
        Object.assign(v, localPoint(work.pose, 0, (returning ? 2.55 : 0) + eased * distance))
        v.speed = (distance * 6 * t * (1 - t)) / (work.job.duration * span)
      } else if (work.job === place && work.progress > 0.71) {
        const t = (work.progress - 0.71) / 0.29
        Object.assign(v, localPoint(work.pose, 0, -work.retreat * t * t * (3 - 2 * t)))
        v.speed = (-work.retreat * 6 * t * (1 - t)) / (work.job.duration * 0.29)
      }
      if (!work.contact && work.progress >= work.job.contact) {
        work.contact = true
        contact()
      }
      if (work.progress >= 1) {
        v.speed = 0
        const freeLift = levelId === 'free' && (active === 'forklift' || active === 'crane')
        work = null
        if (!freeLift) stage++
        if (stage === level.jobs.length) {
          if (levelId === 'free') stage = 0
          else {
            resultFocus = level.focus
            events.finish?.(levelId)
          }
        }
        notify()
      }
      return
    }
    if (trip) {
      const moving = fleet[trip.type]
      const to = trip.path[0]
      if (to) {
        const distance = dist(moving, to)
        if (distance < 0.09) {
          if (to.yaw !== undefined && trip.path.length > 1) {
            const turn = delta(moving.yaw, to.yaw)
            moving.speed = 0
            moving.yaw += clamp(turn, -3.8 * dt, 3.8 * dt)
            if (Math.abs(turn) > 0.022) return
          }
          trip.path.shift()
          return
        }
        const desired = Math.atan2(to.x - moving.x, to.z - moving.z)
        const turn = delta(moving.yaw, desired)
        const targetSpeed = 5.2 * Math.max(0.13, Math.cos(turn))
        moving.speed += (targetSpeed - moving.speed) * (1 - Math.exp(-5.3 * dt))
        moving.yaw += clamp(turn, -3.8 * dt, 3.8 * dt)
        const step = clamp(moving.speed * dt, 0, distance)
        moving.x += ((to.x - moving.x) / distance) * step
        moving.z += ((to.z - moving.z) / distance) * step
      } else {
        const diff = delta(moving.yaw, trip.pose.yaw ?? moving.yaw)
        moving.speed = 0
        if (Math.abs(diff) > 0.022) moving.yaw += clamp(diff, -3.8 * dt, 3.8 * dt)
        else if (trip.retry) {
          trip = null
          action()
        } else if (trip.job) startWork(trip.job, trip.pose, trip.target)
        else stopTrip()
      }
      return
    }
    const steer = Math.abs(stick.x) > 0.09 ? stick.x : 0
    const throttle = Math.abs(stick.z) > 0.09 ? stick.z : 0
    if (steer || throttle) resultFocus = null
    // Camera right is local -X, since the vehicle faces local +Z.
    v.yaw -= steer * 1.62 * dt
    const desiredSpeed = throttle * (throttle < 0 ? 2.8 : 5)
    v.speed += (desiredSpeed - v.speed) * (1 - Math.exp(-(throttle ? 6.5 : 14) * dt))
    if (Math.abs(v.speed) < 0.015) {
      v.speed = 0
      return
    }
    const next = localPoint(v, 0, v.speed * dt)
    if (clearAt(next.x, next.z, active)) Object.assign(v, next)
    else if (clearAt(next.x, v.z, active)) v.x = next.x
    else if (clearAt(v.x, next.z, active)) v.z = next.z
  }

  function marker() {
    if (work || trip?.job || stage === level.jobs.length) return null
    const job = currentJob()
    if (job.type === 'forklift' || job.type === 'crane') {
      const spot = cargoTarget(job)
      return { ...spot, y: spot.y + 0.08, ground: true }
    }
    const action = job.action
    if (action === 'dig') return { ...diggingPlace(), y: 0.07, ground: true }
    if (action === 'bank') return { ...sites.bank, y: 0.07, ground: true }
    if (action === 'load') return { ...localPoint(fleet.truck, 0, -0.75), y: 2.56 }
    if (action === 'tip') return { ...dropPlace(), y: 0.07, ground: true }
    return { ...(levelId === 'road' ? sites.road[stage] : fill), y: 0.7, ground: true }
  }

  function onSand(x, z) {
    return holes.every((h) => Math.hypot(h.x - x, h.z - z) > 2.12)
  }

  startLevel(Object.hasOwn(levels, initialLevelId) ? initialLevelId : 'sandpit')
  return {
    fleet,
    startLevel,
    getState,
    tick,
    action,
    select,
    steering,
    setPaused,
    goTo,
    marker,
    onSand,
    get work() {
      return work
    },
    get resultFocus() {
      return resultFocus
    },
    get active() {
      return active
    },
  }
}
