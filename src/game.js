import {
  barriers,
  cones,
  rockGardens,
  craneReachOffset,
  distanceToFootprint,
  halfFootprint,
  spanHalfLength,
  turningRadius,
} from './worksite-geometry.js'

export const scoopDepth = 0.56
export const vehicles = ['excavator', 'truck', 'dozer', 'forklift', 'crane']
const scoop = { type: 'excavator', action: 'dig', job: 'Scoop some sand', duration: 1.65, contact: 0.62 }
const load = { type: 'excavator', action: 'load', job: 'Load the truck', duration: 2.45, contact: 0.66 }
const tip = { type: 'truck', action: 'tip', job: 'Tip the sand', duration: 2.7, contact: 0.58 }
const grade = { type: 'dozer', action: 'grade', job: 'Smooth the pile', duration: 1.55, contact: 0.78 }
const finishGrade = { ...grade, retreat: true, duration: 3.35, contact: 0.39 }
const pave = { ...finishGrade, job: 'Smooth the gravel' }
const pickup = { type: 'forklift', action: 'pickup', job: 'Lift a pallet', duration: 1.65, contact: 0.32 }
const place = { type: 'forklift', action: 'place', job: 'Park the pallet', duration: 2.45, contact: 0.68 }
const hoist = { type: 'crane', action: 'hoist', job: 'Lift the bridge', duration: 2.45, contact: 0.32 }
const install = { type: 'crane', action: 'install', job: 'Lower the bridge', duration: 3.15, contact: 0.68 }

export const sites = {
  sandSource: { x: 1.45, z: 4.36 },
  sandpit: { x: -7, z: 6 },
  pond: { x: 1.55, z: 4.36 },
  bank: { x: 5.7, z: 7.2 },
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
    source: { x: -8.1, z: 3.1 },
    destination: { x: craneReachOffset, z: craneReachOffset },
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
    jobs: [pave, pave, pave],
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
const loadingBay = { x: 6, z: -3, yaw: -1.68 }
const parkingRadius = 1.55
const previewSeconds = 6
const reminderSeconds = 12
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
  let chooseDigSpot = false,
    digSpot,
    resultFocus = null

  let station, direction, lastGuidePosition
  let guidance, bestDistance, idleTime, previewTime, reminding

  function startLevel(id) {
    if (!Object.hasOwn(levels, id)) return
    levelId = id
    level = levels[id]
    for (const [i, type] of vehicles.entries()) {
      const [x, z, yaw] = start[i]
      Object.assign(fleet[type], { x, z, yaw, loaded: false, speed: 0, chooseSetDown: false, beaconOn: false })
    }
    if (id === 'sandpit' || id === 'free') Object.assign(fleet.truck, loadingBay)
    if (id === 'sandpit' || id === 'pond' || id === 'free') Object.assign(fleet.forklift, { x: 7.6, z: 13.8 })
    if (id === 'sandpit' || id === 'pond') Object.assign(fleet.excavator, { x: -4.5, z: -4.2, yaw: 0.53 })
    if (id === 'sandpit') {
      Object.assign(fleet.crane, { x: -6.4, z: 10, yaw: 0.8 })
      Object.assign(fleet.dozer, { x: 2, z: 11, yaw: -1.75 })
    }
    if (id === 'pond') {
      Object.assign(fleet.truck, { x: 7, z: -5 })
      Object.assign(fleet.dozer, { x: -7.5, z: 2.1 })
      Object.assign(fleet.crane, { x: -9, z: -4.3, yaw: -1 })
    }
    if (id === 'road') Object.assign(fleet.dozer, { x: -7.3, z: -6.8, yaw: 0.45 })
    if (id === 'depot' || id === 'bridge') {
      Object.assign(fleet.excavator, { x: 7, z: -4.1, yaw: -0.5 })
      Object.assign(fleet.dozer, { x: 6.7, z: 11.6, yaw: -2.4 })
      if (id === 'bridge') {
        Object.assign(fleet.crane, { x: -8.7, z: -5.3, yaw: 0.55 })
        Object.assign(fleet.excavator, { x: -5.2, z: 9.6, yaw: -0.5 })
        Object.assign(fleet.truck, { x: 10.6, z: 11.6, yaw: -1.7 })
        Object.assign(fleet.forklift, { x: 7.8, z: -4.8, yaw: -0.7 })
      } else Object.assign(fleet.forklift, { x: 2.4, z: -4.8, yaw: -0.4 })
    }
    cargo = []
    const stock = (kind, source, destination, y = 0) => {
      cargo.push({ id: kind + cargo.length, kind, ...source, source, destination, y, yaw: 0, carried: false })
    }
    if (id === 'depot') sites.depot.sources.forEach((p, i) => stock('pallet', p, sites.depot.destinations[i]))
    if (id === 'bridge') stock('span', sites.bridge.source, sites.bridge.destination, 0.18)
    if (id === 'free') {
      Object.assign(fleet.crane, { x: -10, z: -6.9, yaw: 0.2 })
      Object.assign(fleet.dozer, { x: -7, z: 10 })
      stock('pallet', { x: 11, z: 10.5 }, { x: 1.4, z: 11.3 })
      stock('span', { x: -5.5, z: -6.8 }, { x: -3.6, z: -3 })
    }
    holes.length = 0
    completedFills.length = 0
    resultFocus = null
    fill = sites.sandpit
    trip = work = null
    stick = { x: 0, z: 0 }
    paused = false
    cycles = stage = 0
    active = id !== 'free' && level.jobs[0].type === 'excavator' ? 'truck' : 'excavator'
    chooseDigSpot = false
    digSpot = localPoint(fleet.excavator, 0, 4.6)
    events.levelStart?.(id)
    if (id === 'bridge') {
      const basin = { ...sites.bridge.destination, depth: 2 }
      holes.push(basin)
      events.dig?.(basin)
    }
    events.cargo?.(cargo)
    beginTask()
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

  // Auto-drive must be able to turn at each waypoint. Keep the whole chassis on
  // firm ground and measure parked equipment in its actual orientation.
  function travelClearance(x, z, type, dockingItem) {
    let space = Infinity
    for (const edge of barriers) {
      space = Math.min(space, distanceToFootprint(x, z, edge, 1.3, 0.33))
    }
    for (const [cx, cz, scale] of cones) space = Math.min(space, Math.hypot(x - cx, z - cz) - 0.39 * scale)
    for (const [cx, cz] of rockGardens) space = Math.min(space, Math.hypot(x - cx, z - cz) - 1.6)
    const bridgeOpen = levelId === 'bridge' && stage === level.jobs.length
    const center = sites.bridge.destination
    const onBridge =
      bridgeOpen &&
      Math.abs(z - center.z) <= 0.15 &&
      Math.abs(x - center.x) <= spanHalfLength + 1.4 + turningRadius[type]
    if (!onBridge) {
      for (const hole of holes) space = Math.min(space, Math.hypot(x - hole.x, z - hole.z) - 2.22)
    }
    for (const other of vehicles) {
      if (other === type) continue
      const parked = fleet[other]
      if (onBridge) {
        // Vehicles travel along the deck's X axis, with the crane parked beside the ramp.
        const [width, length] = halfFootprint[other]
        const c = Math.abs(Math.cos(parked.yaw)),
          s = Math.abs(Math.sin(parked.yaw))
        const dx = Math.abs(x - parked.x) - (width * c + length * s + halfFootprint[type][1])
        const dz = Math.abs(z - parked.z) - (width * s + length * c + halfFootprint[type][0])
        space = Math.min(space, Math.max(dx, dz) + turningRadius[type])
      } else {
        space = Math.min(space, distanceToFootprint(x, z, parked, ...halfFootprint[other]))
      }
    }
    for (const item of cargo) {
      if (item.carried || item === dockingItem || (bridgeOpen && item.kind === 'span')) continue
      const span = item.kind === 'span'
      space = Math.min(space, distanceToFootprint(x, z, item, span ? spanHalfLength : 0.8, span ? 1 : 0.69))
    }
    return space - turningRadius[type]
  }

  function clearLine(a, b, type, dockingItem) {
    const dx = b.x - a.x,
      dz = b.z - a.z
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.35))
    let previous = travelClearance(a.x, a.z, type, dockingItem)
    for (let i = 1; i <= n; i++) {
      const x = a.x + (dx * i) / n,
        z = a.z + (dz * i) / n
      if (!clearAt(x, z, type)) return false
      const clearance = travelClearance(x, z, type, dockingItem)
      // A vehicle parked or driven inside its turning margin can still pull out.
      if (clearance < -1e-7 && clearance < previous - 1e-7) return false
      previous = clearance
    }
    return true
  }

  function route(from, to) {
    if (travelClearance(to.x, to.z, from.type) < -1e-7) return []
    if (clearLine(from, to, from.type)) return [to]
    const open = [{ x: from.x, z: from.z, cost: 0, score: 0, parent: null }]
    const visited = new Map()
    const step = 0.85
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
      const ahead = job === place ? localPoint(v, 0, 2.1) : localPoint(v, craneReachOffset, craneReachOffset)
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
    const busy = Boolean(work || trip?.job)
    return {
      active,
      beaconOn: fleet[active].beaconOn,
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
      busy,
      canAct: !paused && !busy && (levelId === 'free' || complete || guidance === 'ready'),
      step: freeLift ? Number(job === place || job === install) : stage,
      total: freeLift ? 2 : level.jobs.length,
      suggested: job.type,
      guidance,
      preview: Boolean(guidance && previewTime > 0 && !paused),
      reminder: Boolean(guidance && reminding && !paused),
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
    if (trip) fleet[trip.type].speed = 0
    trip = null
    fleet[active].speed = 0
    resultFocus = null
    active = type
    stick = { x: 0, z: 0 }
    if (levelId !== 'free' && stage < level.jobs.length) {
      planStation()
      updateGuidance(0)
    }
    events.select?.(type)
    notify()
  }
  function rememberFreeDrive() {
    if (levelId !== 'free') return
    if (fleet[active].loaded) fleet[active].chooseSetDown = true
    else if (active === 'excavator') chooseDigSpot = true
  }
  function steering(x, z) {
    stick = { x: clamp(x, -1, 1), z: clamp(z, -1, 1) }
    if (!paused && !work && Math.hypot(x, z) > 0.08) {
      resultFocus = null
      if (levelId === 'free' || !trip?.job) stopTrip()
      rememberFreeDrive()
    }
  }
  function setPaused(value) {
    paused = value
    stick = { x: 0, z: 0 }
    fleet[active].speed = 0
    notify()
  }
  function toggleBeacon() {
    if (paused) return
    const vehicle = fleet[active]
    vehicle.beaconOn = !vehicle.beaconOn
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
    if (levelId === 'sandpit') return sites.sandSource
    if (!chooseDigSpot) return digSpot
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

  function workOptions(job) {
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
        options = poses(
          target,
          fork ? 0 : job === hoist ? -craneReachOffset : craneReachOffset,
          fork ? 2.1 : craneReachOffset,
          bearing,
          active,
        )
        if (job === pickup) options = options.filter((p) => Math.abs(Math.sin(p.yaw - bearing)) < 0.01)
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
    return { target, options }
  }

  function beginTask() {
    previewTime = previewSeconds
    idleTime = 0
    reminding = false
    planStation()
    guidance = nextGuidance()
  }

  function approachTo(job, pose) {
    if (job !== pickup) return pose
    // Leave room to turn before inserting the forks straight into the pallet slots.
    const entry = { ...localPoint(pose, 0, -1.35), yaw: pose.yaw }
    return clearLine(entry, pose, job.type, cargoItem(job.type)) ? entry : null
  }

  function planStation() {
    station = direction = lastGuidePosition = null
    bestDistance = Infinity
    const job = level.jobs[stage]
    if (levelId === 'free' || !job || active !== job.type) return
    const { target, options } = workOptions(job)
    if ((job.type === 'forklift' || job.type === 'crane') && clearWorksite(job, target, 1.9)) return
    // Keep the parking ring still while the child drives, even if they turn around.
    for (const pose of options) {
      const parking = approachTo(job, pose)
      if (parking && route(fleet[active], parking).length) {
        station = { pose, target, parking }
        return
      }
    }
    clearWorksite(job, target, 6)
  }

  function nextGuidance() {
    if (levelId === 'free' || !level.jobs[stage] || work || trip?.job) return null
    if (active !== currentJob().type) return 'choose'
    const v = fleet[active]
    if (station && dist(v, station.parking) <= parkingRadius && clearLine(v, station.parking, active))
      return 'ready'
    return 'drive'
  }

  function updateGuidance(dt) {
    const previous = guidance
    const wasVisible = previewTime > 0
    const wasReminding = reminding
    guidance = nextGuidance()
    if (guidance) {
      const v = fleet[active]
      idleTime += dt
      previewTime = Math.max(0, previewTime - dt)
      if (station) {
        const distance = dist(v, station.parking)
        if (distance < bestDistance - 0.6 || (guidance === 'ready' && previous !== 'ready')) {
          bestDistance = distance
          idleTime = 0
          reminding = false
        }
        // Point around parked machines if the direct approach is obstructed.
        if (guidance === 'drive' && (!lastGuidePosition || dist(v, lastGuidePosition) > 0.6)) {
          lastGuidePosition = { x: v.x, z: v.z }
          const path = route(v, station.parking)
          direction = path.findLast((point) => clearLine(v, point, active)) || station.parking
        }
      }
      if (!previewTime) reminding = false
      if (idleTime >= reminderSeconds) {
        previewTime = previewSeconds
        idleTime = 0
        reminding = true
      }
    }
    return previous !== guidance || wasVisible !== previewTime > 0 || wasReminding !== reminding
  }

  function clearWorksite(job, target, clearance) {
    const blockers = Object.values(fleet)
      .filter((other) => other.type !== active && dist(other, target) < clearance)
      .filter((other) => job.action !== 'load' || other.type !== 'truck')
      .sort((a, b) => dist(a, target) - dist(b, target))
    for (const parked of blockers) {
      const v = fleet[active]
      const outward = levelId === 'free' ? parked.yaw : Math.atan2(target.x - v.x, target.z - v.z)
      for (const berth of poses(target, 0, -6.2, outward, parked.type)) {
        const path = route(parked, berth)
        if (!path.length) continue
        trip = { type: parked.type, path, pose: berth, retry: true, job, target }
        return true
      }
    }
    return false
  }

  function action() {
    if (paused || work || trip?.job) return
    if (stage === level.jobs.length) {
      startLevel(level.next)
      return
    }
    const job = currentJob()
    if (levelId !== 'free') {
      if (nextGuidance() !== 'ready') return
      stick = { x: 0, z: 0 }
      const path = station.parking === station.pose ? [station.pose] : [station.parking, station.pose]
      trip = { type: active, path, ...station, job }
      guidance = null
      notify()
      return
    }
    select(job.type)
    const v = fleet[active]
    const { target, options } = workOptions(job)
    if ((active === 'forklift' || active === 'crane') && clearWorksite(job, target, 1.9)) {
      notify()
      return
    }
    for (const pose of options) {
      const parking = approachTo(job, pose)
      if (!parking) continue
      const path = route(v, parking)
      if (!path.length) continue
      if (parking !== pose) path.push(pose)
      stick = { x: 0, z: 0 }
      trip = { type: active, path, pose, job, target }
      notify()
      return
    }
    // An empty truck parked across the yard can return to its loading bay.
    if (job === load && dist(fleet.truck, loadingBay) > 0.1) {
      const path = route(fleet.truck, loadingBay)
      if (path.length) {
        trip = { type: 'truck', path, pose: loadingBay, retry: true, job, target }
        notify()
        return
      }
    }
    // A parked truck may leave space for the blade but block the approach to the pile.
    if (job === grade && clearWorksite(job, target, 6)) notify()
  }

  function tapRoute(v, target) {
    if (levelId === 'bridge' && stage === level.jobs.length) {
      const center = sites.bridge.destination
      const onDeck = (p) => Math.abs(p.z - center.z) <= 1 && Math.abs(p.x - center.x) <= spanHalfLength + 1.4
      // Line up on the bank before crossing the finished bridge.
      if (onDeck(target)) {
        const deck = { x: target.x, z: center.z }
        if (onDeck(v) && clearLine(v, deck, v.type)) return [deck]
        const side = v.x < center.x ? -1 : 1
        for (const sign of [side, -side]) {
          const entry = { x: center.x + sign * (2.22 + turningRadius[v.type] + 0.1), z: center.z }
          const path = route(v, entry)
          if (path.length && clearLine(entry, deck, v.type)) return [...path, deck]
        }
        return []
      }
    }
    return route(v, target)
  }

  function goTo(x, z) {
    if (paused || work || (levelId !== 'free' && trip?.job)) return
    const v = fleet[active]
    const target = { x: clamp(x, bounds.minX, bounds.maxX), z: clamp(z, bounds.minZ, bounds.maxZ) }
    if (!clearAt(target.x, target.z, active)) return
    const path = tapRoute(v, target)
    if (path.length) {
      resultFocus = null
      rememberFreeDrive()
      trip = { type: active, path, pose: target, job: null }
      notify()
    }
  }

  function contact() {
    const action = work.job.action
    if (action === 'dig') {
      chooseDigSpot = false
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
    advance(dt)
    if (updateGuidance(dt)) notify()
  }

  function advance(dt) {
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
        beginTask()
        notify()
      }
      return
    }
    if (trip) {
      const moving = fleet[trip.type]
      const to = trip.path[0]
      if (to) {
        const distance = dist(moving, to)
        if (distance < 1e-6) {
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
          if (levelId === 'free') action()
          else planStation()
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
    if (levelId !== 'free') {
      return station
        ? { x: station.parking.x, z: station.parking.z, y: 0.07, ground: true, parking: true }
        : null
    }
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
    toggleBeacon,
    goTo,
    marker,
    get direction() {
      return guidance === 'drive' && !paused ? direction : null
    },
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
