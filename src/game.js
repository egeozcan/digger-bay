export const scoopDepth = 0.56
export const vehicles = ['excavator', 'truck', 'dozer']
const scoop = { type: 'excavator', action: 'dig', job: 'Scoop some sand', duration: 1.65, contact: 0.62 }
const load = { type: 'excavator', action: 'load', job: 'Load the truck', duration: 2.45, contact: 0.66 }
const tip = { type: 'truck', action: 'tip', job: 'Tip the sand', duration: 2.7, contact: 0.58 }
const grade = { type: 'dozer', action: 'grade', job: 'Smooth the pile', duration: 1.55, contact: 0.78 }
const pave = { ...grade, job: 'Smooth the gravel' }
const finishGrade = { ...grade, retreat: true, duration: 3.35, contact: 0.39 }

export const sites = {
  sandpit: { x: -7, z: 6 },
  pond: { x: 1.55, z: 4.36 },
  bank: { x: 4.8, z: 0.35 },
  road: [
    { x: -5, z: 0 },
    { x: -5, z: 3.3 },
    { x: -5, z: 6.6 },
  ],
}
const levels = {
  sandpit: {
    title: 'Sandpit',
    number: 1,
    next: 'pond',
    finish: 'Sandpit built!',
    jobs: [scoop, load, tip, finishGrade],
  },
  pond: {
    title: 'Duck Pond',
    number: 2,
    next: 'road',
    finish: 'Pond ready!',
    jobs: [
      { ...scoop, job: 'Dig the pond' },
      { ...load, action: 'bank', phase: 'load', job: 'Empty the bucket' },
    ],
  },
  road: {
    title: 'Bay Road',
    number: 3,
    next: 'free',
    finish: 'Road open!',
    jobs: [pave, pave, { ...finishGrade, job: pave.job }],
  },
  free: { title: 'Free Play', number: 0, jobs: [scoop, load, tip, grade] },
}
const start = [
  [0, 0, 0.32],
  [8.4, 1.9, -1.68],
  [-2.4, 9.3, -1.75],
]
const bounds = { minX: -13.1, maxX: 13.1, minZ: -8.1, maxZ: 15.1 }
const deliverySites = [
  { x: -7, z: 6 },
  { x: -7, z: 2.3 },
  { x: -7, z: -1.4 },
  { x: -7, z: -5.1 },
]
const radius = { excavator: 1.53, truck: 1.59, dozer: 1.55 }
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
  let fill = deliverySites[0],
    chooseDrop = false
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
      Object.assign(fleet[type], { x, z, yaw, loaded: false, speed: 0 })
    }
    if (id === 'road') Object.assign(fleet.dozer, { x: -5, z: -3.75, yaw: 0 })
    holes.length = 0
    completedFills.length = 0
    resultFocus = null
    fill = sites.sandpit
    chooseDrop = false
    trip = work = null
    stick = { x: 0, z: 0 }
    paused = false
    cycles = stage = 0
    active = level.jobs[0].type
    digSpot = localPoint(fleet.excavator, 0, 4.6)
    events.levelStart?.(id)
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

  // With two parked machines, a short search on the yard grid is sufficient.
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

  function getState() {
    const complete = stage === level.jobs.length
    const job = complete ? { action: 'next', job: level.finish } : level.jobs[stage]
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
      step: stage,
      total: level.jobs.length,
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
      if (levelId === 'free' && active === 'truck' && fleet.truck.loaded) chooseDrop = true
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
    const blocked = [fleet.truck, fleet.dozer, fill, ...completedFills].some((p) => dist(p, spot) < 3.65)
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
    const p = chooseDrop ? { x: clamp(rear.x, -10.3, 10.3), z: clamp(rear.z, -5.6, 12.3) } : suggested
    const usable = (site) =>
      holes.every((h) => dist(h, site) > 3.8) &&
      [fleet.excavator, fleet.dozer].every((v) => dist(v, site) > 2.9)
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
    const retreat = job.retreat && clearLine(pose, localPoint(pose, 0, -1.35), active) ? 1.35 : 0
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
    const job = level.jobs[stage]
    select(job.type)
    const v = fleet[active]
    let target, options
    switch (job.action) {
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
    // A parked vehicle can sit over the pile. Make room by inviting it to a
    // nearby berth before the dozer approaches; the child's load is preserved.
    if (!options.length && job.action === 'grade') {
      const parked = [fleet.truck, fleet.excavator].find((other) => dist(other, target) < 4.5)
      if (parked) {
        const berth = poses(target, 0, -6.2, parked.yaw, parked.type)[0]
        if (berth) {
          const path = route(parked, berth)
          if (path.length) {
            trip = { type: parked.type, path, pose: berth, retry: true, job, target }
            notify()
            return
          }
        }
      }
    }
    for (const pose of options) {
      const path = route(v, pose)
      if (!path.length) continue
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
      if (levelId === 'free' && active === 'truck' && fleet.truck.loaded) chooseDrop = true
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
      chooseDrop = false
    } else if (action === 'tip') {
      fleet.truck.loaded = false
      fill = work.target
      events.fill?.('pile', fill)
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
      }
      if (!work.contact && work.progress >= work.job.contact) {
        work.contact = true
        contact()
      }
      if (work.progress >= 1) {
        v.speed = 0
        work = null
        stage++
        if (stage === level.jobs.length) {
          if (levelId === 'free') stage = 0
          else {
            resultFocus = levelId === 'road' ? sites.road[1] : sites[levelId]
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
    const action = level.jobs[stage].action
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
