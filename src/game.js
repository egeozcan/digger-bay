import { Euler, Vector3 } from 'three'
import {
  advanceFinale, advanceOuting, ballApproach, boost, boostStrips, createOuting, inDistrict, kickOff, playOuting,
} from './outings.js'
import { createWorldInteractions } from './interactions.js'
import { createSitePuzzles } from './site-puzzles.js'
import { createRollerPrints } from './roller-prints.js'
import { createBeachBall, rollBeachBall } from './beach-ball.js'
import { bladeSteps, createSandboxSand, insideSand, pitFloor } from './sandbox-sand.js'
import { box, cargoBody, circleContact, clearBucket, contact, pitBody, siteBodies, vehicleBodies } from './collisions.js'
import * as crew from './crew-site.js'
import { alignedWithDeck, angleTo as delta, clearSweep, drive, obstruction, travelRadius } from './driving.js'
import { createRoutePlanner } from './navigation.js'
import { createSurprises } from './surprises.js'
import { createWalker, dismountSpot, nearestMachine, planWalkPath, stepWalker, walkerRadius } from './walking.js'
import {
  bearingHeight, craneReachOffset, crossingHeight, deckHalfWidth, onRoadSection,
  pavementHeight, rampRun, sandboxHeight, spanHalfLength, vehicleGroundPose,
} from './worksite-geometry.js'

export const scoopDepth = 0.56
export const vehicles = ['excavator', 'truck', 'dozer', 'forklift', 'crane']
const scoop = { type: 'excavator', action: 'dig', job: 'Scoop some sand', duration: 1.65, contact: 0.62 }
const load = { type: 'excavator', action: 'load', job: 'Load the truck', duration: 2.45, contact: 0.66 }
const tip = { type: 'truck', action: 'tip', job: 'Tip the sand', duration: 2.7, contact: 0.35 }
const grade = { type: 'dozer', action: 'grade', job: 'Smooth the pile', duration: 1.55, contact: 0.78 }
const emptyBucket = { ...load, action: 'bank', phase: 'load', job: 'Empty the bucket', contact: 0.565 }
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
      emptyBucket,
    ],
  },
  road: {
    title: 'City Road',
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
    next: 'firehouse',
    finish: 'Bridge ready!',
    focus: sites.bridge.destination,
    jobs: [hoist, install],
  },
  firehouse: {
    title: 'Fire Station',
    number: 6,
    next: 'free',
    finish: 'Station ready!',
    focus: crew.doorFocus,
    startFocus: crew.startFocus,
    // The same job objects as the other levels, so every identity check
    // holds; only the card labels differ.
    jobs: [scoop, load, tip, finishGrade, pickup, place, hoist, install],
    labels: [
      'Dig the footing', 'Load the truck', 'Tip the dirt', 'Make the driveway',
      'Lift the bricks', 'Set down the bricks', 'Lift the roof', 'Lower the roof',
    ],
  },
  free: { title: 'Free Play', number: 0, jobs: [] },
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
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

function localPoint(v, x, z) {
  const c = Math.cos(v.yaw),
    s = Math.sin(v.yaw)
  return { x: v.x + c * x + s * z, z: v.z - s * x + c * z }
}

// `surprises` turns on Dino Dig, Night Shift and Digby. They never touch a
// machine or a job on their own, so the levels play exactly as without them.
export function createGame(events, initialLevelId = 'sandpit', { surprises: alive = false, random = Math.random, memory = {} } = {}) {
  const fleet = Object.fromEntries(vehicles.map((type) => [type, { type }]))
  const machines = Object.values(fleet)
  let levelId, level, span
  const holes = []
  let bucketVolume = 0, truckVolume = 0, soilTime = 0
  let free, sand, ball, prints, parkingSpots, lastFreeAction, lastCanEmpty
  const outingVisits = new Map()
  const puzzleFor = createSitePuzzles()
  let outing, lastOuting, fixed, interactions
  let cargo = []
  let active = 'excavator',
    stage = 0,
    cycles = 0,
    paused = false
  let stick = { x: 0, z: 0 },
    trip = null,
    work = null
  let resultFocus = null
  let walker = null, lastBoard
  // Fire Station: one game clock for its camera shot, finale and animations.
  let levelClock = 0, lookUntil = 0, show = 0, makeWayTrips = 0, levelingLeft = 0, blockedTrips = 0, stuckStrikes = 0
  let crewTimes = { pourAt: null, wallsAt: null, finaleAt: null }
  const firehouse = () => levelId === 'firehouse'
  let exploreSpots = []
  // The surprises hear what the child does, not what they started themselves.
  let own = false
  const quietly = (fn) => (...args) => {
    const before = own
    own = true
    try { return fn(...args) } finally { own = before }
  }
  const noticed = (what) => { if (surprises && !own) surprises.noticed(what) }
  const surprises = alive ? createSurprises(createYard()) : null

  let station, direction, lastGuidePosition
  let guidance, bestDistance, idleTime, previewTime, reminding

  // What the surprises may see and do. Everything else stays the game's own.
  function createYard() {
    return {
      random,
      memory,
      fleet,
      sites,
      get levelId() { return levelId },
      get free() { return free },
      get active() { return active },
      get walker() { return walker },
      // Whoever the child steers: the person on foot, or the active machine.
      get body() { return walker ?? fleet[active] },
      get complete() { return !free && stage === level.jobs.length },
      get stage() { return stage },
      get guidance() { return guidance },
      get outing() { return outing },
      // A stroke, a machine on its way to one, a puzzle or the crew's show.
      get busy() { return Boolean(work || trip?.job || show) },
      get film() { return Boolean(guidance && previewTime > 0) },
      get driving() { return Boolean(trip) },
      get resultFocus() { return resultFocus },
      get interactions() { return interactions },
      // Sheds, posts and parked scenery, for judging what the child can see.
      get walls() { return fixed },
      // Where the current job happens and where its ring lies.
      get jobSpots() {
        return station ? [station.parking, station.target] : []
      },
      heightAt: groundHeight,
      // Flat, empty ground with `room` metres free around it.
      open(x, z, room = 1.2) {
        if (!inDistrict(levelId, x, z) || Math.abs(groundHeight(x, z)) > 0.08) return false
        for (const [dx, dz] of [[room, 0], [-room, 0], [0, room], [0, -room]]) {
          if (!inDistrict(levelId, x + dx, z + dz) || Math.abs(groundHeight(x + dx, z + dz)) > 0.12) return false
        }
        if (exploreSpots.some(p => Math.hypot(p.x - x, p.z - z) < room + 1.3)) return false
        if (walker && dist(walker, { x, z }) < room + 0.6) return false
        const site = obstacles(null)
        return !site.bodies.some(body => circleContact(x, z, room, body)) &&
          !cargo.some(item => !item.carried && !item.consumed && circleContact(x, z, room, cargoBody(item)))
      },
      reaches(x, z, type = active) {
        const v = fleet[type]
        if (walker && type === active) return true
        return dist(v, { x, z }) < 0.05 || createRoutePlanner(obstacles(type), v).route({ x, z }).length > 0
      },
      goTo: quietly((x, z, yaw) => goTo(x, z, yaw)),
      select: quietly((type) => select(type)),
      digTreasure: quietly((spot) => digTreasure(spot)),
      effect: (ev) => events.interactionEffect?.(ev),
      notify,
    }
  }

  function startLevel(id) {
    if (!Object.hasOwn(levels, id)) return
    const again = levelId === id
    levelId = id
    level = levels[id]
    outing = lastOuting = null
    for (const [i, type] of vehicles.entries()) {
      const [x, z, yaw] = start[i]
      Object.assign(fleet[type], { x, z, yaw, loaded: false, speed: 0, cargoKind: null, beaconOn: false })
    }
    if (id === 'sandpit' || id === 'free') Object.assign(fleet.truck, loadingBay)
    if (id === 'sandpit' || id === 'pond') Object.assign(fleet.forklift, { x: 7.6, z: 13.8 })
    if (id === 'sandpit' || id === 'pond') Object.assign(fleet.excavator, { x: -4.5, z: -4.2, yaw: 0.53 })
    if (id === 'sandpit') {
      Object.assign(fleet.crane, { x: -6.4, z: 11.6, yaw: 0.8 })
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
        Object.assign(fleet.truck, { x: 12.6, z: 11.6, yaw: -1.7 })
        Object.assign(fleet.forklift, { x: 7.8, z: -4.8, yaw: -0.7 })
      } else Object.assign(fleet.forklift, { x: 2.4, z: -4.8, yaw: -0.4 })
    }
    if (id === 'firehouse') for (const type of vehicles) Object.assign(fleet[type], crew.homes[type])
    cargo = []
    const stock = (kind, source, destination, y = 0) => {
      cargo.push({ id: kind + cargo.length, kind, ...source, source, destination, y, yaw: 0, carried: false })
    }
    if (id === 'depot') sites.depot.sources.forEach((p, i) => stock('pallet', p, sites.depot.destinations[i]))
    if (id === 'bridge') stock('span', sites.bridge.source, sites.bridge.destination, 0.18)
    if (id === 'firehouse') {
      stock('bricks', crew.brickStock, { ...crew.brickBay })
      stock('roof', crew.roofStock, { ...crew.pad, y: crew.wallTop }, crew.roofStock.y)
    }
    if (id === 'free') {
      Object.assign(fleet.crane, { x: -10, z: -6.9, yaw: 0.2 })
      Object.assign(fleet.dozer, { x: -7, z: 10, yaw: 2.92 })
      Object.assign(fleet.forklift, { x: 9, z: 14.2, yaw: Math.PI })
      stock('pipes', { x: 9, z: 11.3 })
      stock('timber', { x: 3.8, z: 9.6 })
      stock('pallet', { x: -9.6, z: 1.3 })
      stock('span', { x: -5.5, z: -6.8 })
    }
    span = cargo.find(item => item.kind === 'span')
    if (id === 'bridge') span.halfWidth = deckHalfWidth
    fleet.excavator.bucketLift = 0
    parkingSpots = Object.fromEntries(vehicles.map(type => {
      const { x, z, yaw } = id === 'firehouse' ? crew.resetSpots[type] : fleet[type]
      return [type, { x, z, yaw }]
    }))
    holes.length = 0
    bucketVolume = truckVolume = 0
    soilTime = 0
    free = id === 'free'
    sand = free || id === 'sandpit' || id === 'pond' || id === 'firehouse' ? createSandboxSand({ stockpiles: free }) : null
    prints = free ? createRollerPrints((x, z) => Math.abs(groundHeight(x, z)) < 0.015, events.firstCrossing) : null
    ball = free ? createBeachBall() : null
    resultFocus = null
    trip = work = null
    walker = null
    stick = { x: 0, z: 0 }
    paused = false
    cycles = stage = 0
    levelClock = lookUntil = show = levelingLeft = 0
    makeWayTrips = blockedTrips = stuckStrikes = 0
    crewTimes = { pourAt: null, wallsAt: null, finaleAt: null }
    active = id !== 'free' && level.jobs[0].type === 'excavator' ? 'truck' : 'excavator'
    events.levelStart?.(id)
    interactions = createWorldInteractions(id, (effect) => {
      events.interactionEffect?.(effect)
    })
    fixed = siteBodies(id, interactions.state, sites)
    events.interactions?.(interactions)
    exploreSpots = surprises ? interactions.getExplorerItems().filter(item => Number.isFinite(item.x)) : []
    if (id === 'bridge') {
      const basin = { ...sites.bridge.destination, depth: 2 }
      holes.push(basin)
      events.dig?.(basin)
    }
    if (sand) events.sand?.(sand)
    events.cargo?.(cargo)
    beginTask()
    // Open on the whole staked site, not the back of the waiting truck.
    if (id === 'firehouse') resultFocus = level.startFocus
    if (surprises) {
      surprises.start(id, again)
      fixed.push(...surprises.bodies)
    }
    notify()
  }

  function bridgeOpen() {
    return levelId === 'bridge' && stage === level.jobs.length
  }

  function groundHeight(x, z) {
    const ramp = interactions.groundHeight(x, z)
    if (levelId === 'firehouse') {
      const top = crew.slabTop(x, z, stage)
      if (top !== undefined) return top
    }
    if (sand) return sandboxHeight(x, z, sand, ramp, span)
    if (levelId === 'road') {
      const paved = stage + Number(Boolean(work?.contact))
      for (let i = 0; i < paved; i++) if (onRoadSection(x, z, sites.road[i])) return pavementHeight
    }
    if (levelId === 'bridge') return crossingHeight(x, z, sites.bridge.destination, bridgeOpen()) ?? ramp
    return ramp
  }

  function obstacles(type, parked = machines) {
    const bodies = fixed.slice()
    for (const hole of holes) bodies.push(pitBody(hole))
    bodies.push(...stationBodies())
    for (const other of parked) {
      if (other.type !== type) bodies.push(...vehicleBodies(other, groundHeight))
    }
    for (const item of cargo) {
      if (!item.carried && !item.consumed && !(item.kind === 'span' && (free || bridgeOpen()))) bodies.push(cargoBody(item))
    }
    return { id: levelId, bodies, heightAt: groundHeight, bridge: bridgeOpen() && sites.bridge.destination }
  }

  // While the footing is open its formwork is a pit: machine bodies keep
  // out, buckets and blades may reach over. From the walls on, the station.
  function stationBodies() {
    if (levelId !== 'firehouse') return []
    const { x, z } = crew.pad
    if (stage >= 1 && stage <= 3) return [box(x, z, 1, 0, 1.9, 1.55, -Infinity, Infinity, null, 'pit')]
    if (stage >= 6) return [box(x, z, 1, 0, 2.25, 1.75, -Infinity, crew.wallTop, null, 'fixed')]
    return []
  }

  function route(from, to) {
    return createRoutePlanner(obstacles(from.type), from).route(to)
  }

  function straight(pose, end, type, docking) {
    return clearSweep(obstacles(type), { ...fleet[type], ...pose }, end, docking)
  }

  function cargoItem(type) {
    if (levelId === 'depot') return cargo[Math.floor(stage / 2)]
    if (levelId === 'firehouse') return cargo.find(item => item.kind === (type === 'forklift' ? 'bricks' : 'roof'))
    return cargo.find(item => item.kind === (type === 'forklift' ? 'pallet' : 'span'))
  }

  function cargoTarget(job) {
    const item = cargoItem(job.type)
    if (job === pickup || job === hoist) return { x: item.x, z: item.z, y: item.y }
    return { ...item.destination, y: item.destination.y ?? (levelId === 'bridge' ? bearingHeight : 0) }
  }

  function openGround(point, margin = 0.4) {
    const { x, z } = point
    if (!insideSand(point, margin)) return false
    if (obstacles(active).bodies.some(body => circleContact(x, z, margin, body))) return false
    return !span || span.carried || !circleContact(x, z, margin, cargoBody(span))
  }

  function landingClear(item, target, yaw) {
    const load = cargoBody({ ...item, ...target, yaw })
    if (!insideSand(target, load.bound)) return false
    if (obstacles(active).bodies.some(body => contact(load, body))) return false
    return !span || span.carried || !contact(load, cargoBody(span))
  }

  function bucketDump() {
    if (!fleet.excavator.loaded) return null
    const target = localPoint(fleet.excavator, 4.1, 1.5)
    return openGround(target) ? { job: emptyBucket, target } : null
  }

  function excavatorTool(v) {
    const bed = localPoint(fleet.truck, 0, -0.75)
    const nearby = !fleet.truck.loaded && dist(v, bed) <= 5.6
    const transfer = { job: load, target: { ...bed, y: sand.heightAt(fleet.truck.x, fleet.truck.z) } }
    if (nearby && v.loaded) return transfer
    const angles = nearby ? [0, Math.PI / 2, -Math.PI / 2, Math.PI] : [0]
    for (const turn of angles) {
      const target = localPoint({ ...v, yaw: v.yaw + turn }, 0, 4.6)
      if (!openGround(target, 1.1) || sand.heightAt(target.x, target.z) <= pitFloor + 0.01) continue
      const dig = { job: scoop, target, toolYaw: turn }
      if (nearby) return { ...dig, then: transfer, label: load }
      if (!v.loaded) return dig
      const dump = bucketDump()
      return dump && { ...dump, then: dig, label: scoop }
    }
    return bucketDump()
  }

  function cargoTool(v) {
    const fork = active === 'forklift'
    const crane = ['span', 'roof']
    const compatible = item => !item.consumed && (fork ? !crane.includes(item.kind) : crane.includes(item.kind))
    if (v.loaded) {
      const item = cargo.find(item => item.carried && compatible(item))
      const target = fork ? localPoint(v, 0, 2.1) : localPoint(v, craneReachOffset, craneReachOffset)
      target.y = sand.heightAt(target.x, target.z)
      if (!fork) {
        // Rest the span on the banks when lowering it across a trench.
        for (const dx of [-2.1, 2.1]) {
          for (const dz of [-0.8, 0.8]) target.y = Math.max(target.y, sand.heightAt(target.x + dx, target.z + dz))
        }
      }
      if (!landingClear(item, target, fork ? v.yaw : 0)) return null
      return { job: fork ? place : install, item, target }
    }
    const items = cargo.filter(item => !item.carried && compatible(item))
      .sort((a, b) => dist(v, a) - dist(v, b))
    for (const item of items) {
      const target = { x: item.x, z: item.z, y: item.y }
      if (!fork) {
        const distance = dist(v, item)
        const occupied = vehicles.some(type => type !== active &&
          vehicleBodies(fleet[type], groundHeight).some(body => contact(body, cargoBody(item))))
        return distance <= 5.8 && distance >= 2.7 && !occupied ? { job: hoist, item, target } : null
      }
      if (dist(v, item) > 4.2) break
      for (const yaw of [item.yaw, item.yaw + Math.PI]) {
        const pose = { ...localPoint({ ...item, yaw }, 0, -2.1), yaw }
        if (dist(v, pose) > 2.6) continue
        const entry = createRoutePlanner(obstacles(active), v).approach(pose, item)
        if (entry) return { job: pickup, item, target, pose: entry }
      }
    }
    return null
  }

  // Free-play tools operate from the current cab. Only the forks need a
  // short docking maneuver to enter a nearby pallet's slots.
  function freeTool() {
    const v = fleet[active]
    if (active === 'excavator') return excavatorTool(v)
    if (active === 'truck') {
      const target = localPoint(v, 0, -3.1)
      return v.loaded && openGround(target) ? { job: tip, target } : null
    }
    if (active === 'dozer') {
      const target = localPoint(v, 0, 3.75)
      const end = localPoint(v, 0, 2.55)
      return openGround(target) && straight(v, end, active) && openGround(end, 1)
        ? { job: grade, target } : null
    }
    return cargoTool(v)
  }

  function freeJob() {
    if (outing) return
    const tool = freeTool()
    return tool?.label || tool?.job
  }
  function canEmptyBucket(action) {
    return active === 'excavator' && action !== 'bank' && !!bucketDump()
  }

  function getState() {
    const complete = !free && stage === level.jobs.length
    const job = complete
      ? { action: 'next', job: level.finish }
      : work?.label || work?.job || trip?.job || (free ? freeJob() : level.jobs[stage])
    const busy = Boolean(work || trip?.job || show)
    return {
      active,
      outing,
      beaconOn: fleet[active].beaconOn,
      printing: Boolean(prints?.enabled(active)),
      stage,
      cycles,
      paused,
      complete,
      action: undefined,
      job: undefined,
      ...job,
      ...(!free && !complete && level.labels?.[stage] && { job: level.labels[stage] }),
      canEmpty: free && !busy && canEmptyBucket(job?.action),
      builtSteps: stage + Number((levelId === 'road' || levelId === 'firehouse') && Boolean(work?.contact)),
      levelId,
      levelTitle: level.title,
      levelNumber: level.number,
      nextLevelId: level.next,
      busy,
      puzzle: work?.puzzle,
      canResetVehicles: !paused && (free || !work) && !show,
      look: Boolean(lookUntil && resultFocus === crew.padFocus),
      canAct: !!job && !paused && !busy && (free || complete || guidance === 'ready'),
      step: stage,
      total: level.jobs.length,
      suggested: free ? undefined : job?.type,
      guidance,
      drivingToRing: Boolean(trip?.atRing),
      preview: Boolean(guidance && previewTime > 0 && !paused),
      reminder: Boolean(guidance && reminding && !paused),
      discoveries: interactions?.getSummary() ?? { found: 0, total: 0 },
      explorerItems: interactions?.getExplorerItems() ?? [],
      onFoot: false,
      canHop: !paused && !outing && !busy,
      ...(walker && onFootState()),
      ...(surprises && surpriseState(busy)),
    }
  }
  // Beside a machine the button still means Get in. Otherwise a nearby
  // surprise may borrow it.
  function surpriseState(busy) {
    const offer = !busy && !paused && !outing && !boardable() ? surprises.offer() : null
    return { surprise: surprises.getState(), ...(offer && { action: offer.action, job: offer.job, canAct: true, offered: offer.id }) }
  }
  // On foot the big button climbs into the machine beside the walker.
  function onFootState() {
    const near = boardable()
    return {
      onFoot: true,
      canHop: !paused,
      action: near ? 'board' : undefined,
      boardType: near?.type,
      canAct: Boolean(near) && !paused,
      canEmpty: false,
      guidance: undefined,
      drivingToRing: false,
      preview: false,
      reminder: false,
      busy: false,
    }
  }
  function boardable() {
    return walker && nearestMachine(walker, machines)
  }
  function walkerSite() {
    return obstacles('walker')
  }
  function hopOff() {
    if (walker || paused || outing || work || trip?.job) return false
    const v = fleet[active]
    const spot = dismountSpot(walkerSite(), v)
    if (!spot) return false
    noticed('steer')
    if (trip) trip = null
    v.speed = 0
    stick = { x: 0, z: 0 }
    resultFocus = null
    walker = createWalker(spot, active)
    lastBoard = boardable()?.type
    events.hop?.(false)
    notify()
    return true
  }
  // Climb into the nearest machine, or walk back to one first.
  function hopOn(type) {
    if (!walker || paused) return false
    const near = type ? machines.find(v => v.type === type && nearestMachine(walker, [v])) : boardable()
    if (!near) return walkTo(fleet[type ?? walker.from])
    walker = null
    stick = { x: 0, z: 0 }
    if (near.type !== active) select(near.type)
    events.hop?.(true)
    notify()
    return true
  }
  function walkTo(target) {
    if (!walker || paused) return false
    noticed('drive')
    const boardMachine = target.type ? fleet[target.type] : null
    const path = planWalkPath(walkerSite(), walker, target, boardMachine)
    walker.target = target.type
      ? { x: target.x, z: target.z, board: target.type, path }
      : { x: target.x, z: target.z, path }
    walker.stall = 0
    return true
  }
  function notify() {
    const state = getState()
    lastFreeAction = state.action
    lastCanEmpty = state.canEmpty
    events.change?.(state)
  }
  function stopTrip() {
    if (trip) {
      trip = null
      notify()
    }
  }
  function select(type) {
    if (walker && vehicles.includes(type) && !paused) {
      walker = null
      events.hop?.(true)
      if (type === active) return notify()
    }
    if (!vehicles.includes(type) || outing || paused || (work && !free) || type === active) return
    work = null
    if (trip) fleet[trip.type].speed = 0
    trip = null
    fleet[active].speed = 0
    if (lookUntil) endLook()
    resultFocus = null
    noticed('select')
    active = type
    stick = { x: 0, z: 0 }
    if (levelId !== 'free' && stage < level.jobs.length) {
      planStation()
      updateGuidance(0)
    }
    events.select?.(type)
    notify()
  }
  function steering(x, z, view) {
    if (!paused && (outing?.done || outing?.hold || outing?.shot)) return
    if (!paused && outing?.id === 'bridge' && outing.ready && !outing.done) {
      if (x && !outing.winchInput) {
        outing.nudge = clamp(x, -1, 1)
        outing.nudgeTime = 0.16
      }
      outing.winchInput = clamp(x, -1, 1)
      stick = { x: 0, z: 0 }
      return
    }
    stick = { x: clamp(x, -1, 1), z: clamp(z, -1, 1), view }
    if (!paused && !work && Math.hypot(x, z) > 0.08) {
      if (surprises?.holding) return
      noticed('steer')
      if (lookUntil) endLook()
      resultFocus = null
      if (outing) {
        const betweenStops = !trip && outing.guided
        outing.autoIn = null
        outing.guided = outing.queuedKick = false
        if (betweenStops) notify()
      }
      if (levelId === 'free' || !trip?.job) stopTrip()
    }
  }
  function setPaused(value) {
    paused = value
    if (walker) walker.speed = 0
    if (outing) outing.winchInput = outing.nudgeTime = 0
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
  function canPrint() {
    return free && !walker && !outing && !work && !trip?.job && !surprises?.holding
  }
  function toggleRoller() {
    if (paused || !canPrint()) return
    prints.toggle(fleet[active])
    notify()
  }
  function honk() {
    if (paused) return
    if (canPrint()) prints.honk()
    interactions?.triggerHorn(walker ?? fleet[active], fleet)
    surprises?.honk(walker ?? fleet[active])
  }
  function interactLandmark(id) {
    if (paused) return false
    return interactions?.triggerLandmark(id) ?? false
  }

  function poses(target, offsetX, offsetZ, yaw, type) {
    const from = fleet[type]
    const choices = []
    const site = obstacles(type)
    for (let i = 0; i < 16; i++) {
      const angle = yaw + (i * Math.PI) / 8
      const offset = localPoint({ x: 0, z: 0, yaw: angle }, offsetX, offsetZ)
      const p = { x: target.x - offset.x, z: target.z - offset.z, yaw: angle }
      if (!obstruction(site, { ...from, ...p })) choices.push(p)
    }
    choices.sort(
      (a, b) =>
        dist(from, a) + 1.3 * Math.abs(delta(yaw, a.yaw)) - dist(from, b) - 1.3 * Math.abs(delta(yaw, b.yaw)),
    )
    return choices
  }

  function startWork(job, pose, target, tool = {}) {
    fleet[active].x = pose.x
    fleet[active].z = pose.z
    fleet[active].yaw = pose.yaw
    fleet[active].speed = 0
    const depth = holes.find((h) => dist(h, target) < 0.5)?.depth || 0
    const retreat = pose.retreat ??
      ((job.retreat || job === place) && straight(pose, localPoint(pose, 0, -1.35), active) ? 1.35 : 0)
    const digDepth = sand ? sand.heightAt(pose.x, pose.z) - sand.heightAt(target.x, target.z) : depth * scoopDepth
    work = { ...tool, job, age: 0, progress: 0, pose, target, retreat, contact: false, digDepth, soilStep: 0 }
    work.puzzle = puzzleFor(levelId, stage)
    if (sand && job.action === 'grade') {
      work.bladeHeight = vehicleGroundPose(fleet[active], sand.heightAt).height + (free ? 0 : 0.12)
    }
    trip = null
    notify()
  }

  function answerPuzzle(puzzle, choice) {
    if (paused || !puzzle || puzzle !== work?.puzzle || puzzle.solved || !puzzle.choices.includes(choice)) return
    puzzle.solved = choice === puzzle.target
    puzzle.missed = puzzle.solved ? null : choice
    if (puzzle.solved) work.checkTime = 0.48
    notify()
    return puzzle.solved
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
        const bearing = fork && job === pickup ? cargoItem(active).yaw : 0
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
        target = firehouse() ? crew.jobTarget('dig') : levelId === 'pond' ? sites.pond : sites.sandSource
        options = poses(target, 0, 4.6, firehouse() ? crew.baseYaw.dig : v.yaw, active)
        break
      case 'bank':
      case 'load':
        target = job.action === 'bank' ? sites.bank : localPoint(fleet.truck, 0, -0.75)
        options = poses(target, 4.1, 1.5, v.yaw, active)
        break
      case 'tip':
        target = firehouse() ? crew.jobTarget('tip') : sites.sandpit
        options = poses(target, 0, -3.1, firehouse() ? crew.baseYaw.tip : fleet.truck.yaw, active)
        // Pull forward as the bed comes down, leaving the pile in view.
        options.forEach((p) => {
          p.pullAway = [2.8, 1.8, 0.9].find((d) => straight(p, localPoint(p, 0, d), active)) || 0
        })
        options.sort((a, b) => b.pullAway - a.pullAway)
        break
      case 'grade': {
        target = levelId === 'road' ? sites.road[stage] : firehouse() ? crew.jobTarget('grade') : sites.sandpit
        const retreats = levelId === 'sandpit' ? [1.85, 1.35, 0.9] : [1.35, 0.9]
        options = poses(target, 0, 3.75, levelId === 'road' ? 0 : firehouse() ? crew.baseYaw.grade : v.yaw, active).filter((p) => {
          const end = localPoint(p, 0, 2.55)
          return straight(p, end, active)
        })
        if (job.retreat) {
          options.forEach((p) => {
            p.retreat = retreats.find((d) => straight(p, localPoint(p, 0, -d), active)) || 0
          })
          options.sort((a, b) => b.retreat - a.retreat)
        }
        break
      }
    }
    // Fire Station offers only the headings that keep later jobs and the
    // finish view clear, unless none of them can be reached right now.
    if (firehouse()) {
      const planner = createRoutePlanner(obstacles(active), v)
      options = crew.filterPoses(job.action, options, (p) => {
        const parking = approachTo(job, p)
        return Boolean(parking) && (dist(v, parking) < 0.05 || planner.route(parking).length > 0)
      })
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
    return straight(entry, pose, job.type, cargoItem(job.type)) ? entry : null
  }

  function planStation() {
    station = direction = lastGuidePosition = null
    bestDistance = Infinity
    const job = level.jobs[stage]
    if (levelId === 'free' || !job || active !== job.type) return
    if (firehouse() && job === load && makeWayTrips < 3 && truckBack()) {
      makeWayTrips++
      return
    }
    if (firehouse() && makeWayTrips < 3) {
      const target = crew.jobTarget(job.action) ?? cargoTarget(job)
      // Prefer a berth off the active machine's way; a big machine with no
      // such berth may stop anywhere that keeps the remaining jobs clear.
      if (clearWorksite(job, target, 0, { blocker: inJobZone, berth: berthClear }) ||
          clearWorksite(job, target, 0, { blocker: inJobZone, berth: (parked, pose) => berthClear(parked, pose) })) {
        makeWayTrips++
        return
      }
    }
    const { target, options } = workOptions(job)
    if (!firehouse() && (job.type === 'forklift' || job.type === 'crane') && clearWorksite(job, target, 1.9)) return
    // Keep the parking ring still while the child drives, even if they turn around.
    const planner = createRoutePlanner(obstacles(active), fleet[active])
    let fallback
    for (const pose of options) {
      const parking = approachTo(job, pose)
      if (!parking) continue
      fallback ??= { pose, target, parking }
      if (planner.route(parking).length) {
        station = { pose, target, parking }
        return
      }
    }
    // Fire Station: a machine parked across the way to the job drives aside.
    if (firehouse() && fallback && makeWayTrips < 4) {
      const path = lane(fleet[active], fallback.parking)
      const across = (other) => inLane(other, path)
      const aside = (parked, pose) => !inLane({ ...parked, ...pose }, path) && berthClear(parked, pose)
      if (clearWorksite(job, fallback.parking, 0, { blocker: across, berth: aside })) {
        makeWayTrips++
        return
      }
    }
    // A tight departure is temporary. Keep the ring visible for manual recovery.
    if (!clearWorksite(job, target, 6)) station = fallback
  }

  function nextGuidance() {
    if (levelId === 'free' || !level.jobs[stage] || work || trip?.job) return null
    if (active !== level.jobs[stage].type) return 'choose'
    const v = fleet[active]
    if (station && dist(v, station.parking) <= parkingRadius) {
      station.entry = createRoutePlanner(obstacles(active), v).approach(station.parking)
      if (station.entry) return 'ready'
    }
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
          const path = trip && dist(trip.pose, station.parking) < 0.01 ? trip.path : route(v, station.parking)
          direction = path.find(point => !point.pivot && dist(v, point) > 0.6) || station.parking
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

  // Drive a parked machine out of the way. By default anything within
  // `clearance` of the target is in the way; a level can pass its own test
  // and keep the berths out of the room later jobs need.
  function clearWorksite(job, target, clearance, { blocker, berth: berthOk } = {}) {
    const blockers = Object.values(fleet)
      .filter((other) => other.type !== active && (blocker ? blocker(other, job) : dist(other, target) < clearance))
      .filter((other) => job.action !== 'load' || other.type !== 'truck')
      .sort((a, b) => dist(a, target) - dist(b, target))
    for (const parked of blockers) {
      const v = fleet[active]
      const outward = Math.atan2(target.x - v.x, target.z - v.z)
      for (const radius of berthOk ? [6.2, 9, 12] : [6.2]) {
        for (const berth of poses(target, 0, -radius, outward, parked.type)) {
          if (berthOk && !berthOk(parked, berth, target)) continue
          const path = route(parked, berth)
          if (!path.length) continue
          trip = { type: parked.type, path, pose: berth, retry: true, job, target }
          return true
        }
      }
    }
    return false
  }

  // The lane a machine drives along to reach its job, as wide as a cab with room.
  function lane(from, to) {
    const length = dist(from, to), yaw = Math.atan2(to.x - from.x, to.z - from.z)
    return box((from.x + to.x) / 2, (from.z + to.z) / 2, Math.cos(yaw), Math.sin(yaw), 1.7, length / 2 + 1, -10, 10)
  }
  const inLane = (machine, path) => vehicleBodies(machine).some((b) => contact(b, path))
  // Fire Station: a truck driven off before loading drives back to its
  // loading spot beside the footing, so the excavator always has its truck.
  function truckBack() {
    const truck = fleet.truck, home = crew.homes.truck
    if (dist(truck, home) < 0.3) return false
    // Facing either way along the footing: the excavator can load from both sides.
    for (const yaw of [home.yaw, home.yaw - Math.PI]) {
      const pose = { ...home, yaw }
      const path = route(truck, pose)
      if (!path.length) continue
      trip = { type: 'truck', path, pose, retry: true, job: load, target: home }
      return true
    }
    // Something stands on the loading spot: it drives aside first.
    const spot = vehicleBodies({ ...truck, ...home })
    const onSpot = (other) => other.type !== 'truck' && vehicleBodies(other).some((b) => spot.some((r) => contact(b, grown(r, 0.3))))
    return clearWorksite(load, home, 0, { blocker: onSpot, berth: (parked, pose) => !onSpot({ ...parked, ...pose }) && berthClear(parked, pose, home) })
  }
  const grown = (body, m) => ({ ...body, w: body.w + m, l: body.l + m, bound: body.bound + m })
  function touchesPoses(bodies, list, margin) {
    return list.some((pose) => {
      const room = vehicleBodies(pose).map((b) => grown(b, margin))
      return bodies.some((b) => room.some((r) => contact(b, r)))
    })
  }
  // Fire Station: a machine is in the way if it stands on the ground the
  // remaining jobs need, or on the current job's offered poses.
  function inJobZone(other, job) {
    if (walker && other === walker) return false
    const bodies = vehicleBodies(other)
    if (crew.zoneRects(stage).some((r) => bodies.some((b) => contact(b, crew.rectBody(r))))) return true
    return touchesPoses(bodies, crew.candidatePoses(job.action), 0.3)
  }
  function berthClear(parked, pose, target) {
    // Never park a machine across the active machine's way to the job.
    if (target && inLane({ ...parked, ...pose }, lane(fleet[active], target))) return false
    const bodies = vehicleBodies({ ...parked, ...pose })
    for (let later = stage; later < level.jobs.length; later++) {
      if (crew.zoneRects(later).some((r) => bodies.some((b) => contact(b, crew.rectBody(r))))) return false
    }
    return !touchesPoses(bodies, crew.laterPoses(stage), 0.3)
  }

  function useFreeTool(tool) {
    const v = fleet[active]
    const pose = tool.pose || { x: v.x, z: v.z, yaw: v.yaw, pullAway: 0 }
    if (tool.job === load || tool.job === hoist) {
      // The excavator boom sits 38 cm to the side of its turntable.
      const offset = tool.job === load ? 0.38 : 0
      const origin = localPoint(v, 0, tool.job === load ? -0.04 : 0)
      const reach = dist(origin, tool.target)
      tool.toolReach = Math.sqrt(Math.max(0, reach * reach - offset * offset))
      tool.toolYaw = delta(v.yaw, Math.atan2(tool.target.x - origin.x, tool.target.z - origin.z) - Math.atan2(offset, tool.toolReach))
    }
    stick = { x: 0, z: 0 }
    if (tool.pose && (dist(v, pose) > 0.02 || Math.abs(delta(v.yaw, pose.yaw)) > 0.02)) {
      trip = { ...tool, type: active, path: [pose], pose }
      notify()
    } else startWork(tool.job, pose, tool.target, tool)
  }

  // Drive to a spot and scoop there. The bucket is emptied first if there is
  // room beside the machine; a full one still digs.
  function digTreasure(spot) {
    if (paused || work || trip?.job || outing || !free) return false
    if (walker || active !== 'excavator') select('excavator')
    const v = fleet.excavator
    const dump = bucketDump()
    if (dump && dist(dump.target, spot) > 2.6) {
      useFreeTool({ ...dump, then: { treasure: true, target: spot } })
      return true
    }
    const planner = createRoutePlanner(obstacles('excavator'), v)
    for (const pose of poses(spot, 0, 4.6, Math.atan2(spot.x - v.x, spot.z - v.z), 'excavator')) {
      const path = dist(v, pose) < 0.05 ? [] : planner.route(pose)
      if (!path.length && dist(v, pose) >= 0.05) continue
      stick = { x: 0, z: 0 }
      trip = { type: 'excavator', path, pose, target: spot, job: scoop, treasure: true }
      notify()
      return true
    }
    return false
  }

  function action(which) {
    if (surprises && which === undefined && !paused && !work && !trip?.job && !outing && !boardable() && surprises.use()) return
    if (walker) return hopOn()
    if (paused || work || trip?.job) return
    if (!outing) noticed(!free && stage === level.jobs.length ? 'next' : 'work')
    if (outing) {
      if (outing.hold || outing.shot) return
      if (outing.done && Number.isInteger(which?.playmate)) {
        const i = which.playmate
        if (outing.cheers[i] > 0.22) {
          outing.cheers[i] = 0
          outingSignal(levelId === 'pond' ? 'quack' : 'boing')
        }
        return
      }
      if (free && outing.ready && typeof which?.aim === 'number') outing.aim = clamp(which.aim, -2.55, 2.55)
      if (which === 'serve' && free && outing.arrived && !outing.done) {
        kickOff(outing, ball, active)
        advanceOuting(outing, 0, fleet[active], ball, outingSignal)
        driveToOuting()
        notify()
        return
      }
      return outingAction()
    }
    if (free) {
      const tool = which === 'bank' && active === 'excavator' ? bucketDump() : freeTool()
      if (tool) useFreeTool(tool)
      return
    }
    if (stage === level.jobs.length) {
      startLevel(level.next)
      return
    }
    if (nextGuidance() !== 'ready') return
    stick = { x: 0, z: 0 }
    const path = station.parking === station.pose ? [station.entry] : [station.entry, station.pose]
    trip = { type: active, path, ...station, job: level.jobs[stage] }
    guidance = null
    if (lookUntil) endLook()
    notify()
  }

  function resetVehicles() {
    if (paused || (work && !free)) return
    if (outing) endOuting()
    noticed('steer')
    trip = work = null
    walker = null
    stick = { x: 0, z: 0 }
    makeWayTrips = blockedTrips = 0
    prints?.lift()
    parkAll(vehicles)
    fleet.excavator.bucketLift = 0
    interactions?.resetProps({ keepToys: true })
    resultFocus = null
    if (!free) beginTask()
    notify()
  }
  // Puts machines back on their parking spots, or the nearest free ground.
  function parkAll(types) {
    // A player may have dug up a parking space or left cargo on it.
    const parked = vehicles.filter((type) => !types.includes(type)).map((type) => fleet[type])
    function available(pose, type) {
      if (sand && Math.abs(sand.heightAt(pose.x, pose.z)) > 0.2) return false
      return !obstruction(obstacles(type, parked), { ...fleet[type], ...pose })
    }
    function findBerth(type) {
      const home = parkingSpots[type]
      if (available(home, type)) return home
      for (let ring = 1; ring <= 32; ring++) {
        const count = ring * 8
        for (let i = 0; i < count; i++) {
          const a = i * 2 * Math.PI / count
          const berth = { x: home.x + ring * Math.cos(a), z: home.z + ring * Math.sin(a), yaw: home.yaw }
          if (available(berth, type)) return berth
        }
      }
      return home
    }
    for (const type of types) {
      Object.assign(fleet[type], findBerth(type), { speed: 0 })
      parked.push(fleet[type])
    }
  }
  // Fire Station's last resort: if the active machine has had no reachable
  // ring for a few seconds, the idle machines go back to their parking spots.
  // Trips that stopped on their first steps; the planner may still call the ring reachable.
  let stuckFor = 0, stuckCheck = 0
  function watchStuck(dt) {
    // Driving with no way to the ring, or tapping a Work button whose trip keeps stalling.
    const waiting = guidance === 'drive' || (guidance === 'ready' && blockedTrips >= 2)
    if (!firehouse() || work || trip || show || walker || paused || !waiting) {
      stuckFor = stuckCheck = 0
      return
    }
    stuckCheck += dt
    if (stuckCheck < 0.5) return
    stuckCheck = 0
    const v = fleet[active]
    // Near the ring, a tap lines the machine up; farther away it needs a route.
    const reachable = station && blockedTrips < 2 && (dist(v, station.parking) <= parkingRadius ||
      createRoutePlanner(obstacles(active), v).route(station.parking).length > 0)
    stuckFor = reachable ? 0 : stuckFor + 0.5
    if (reachable) stuckStrikes = 0
    if (stuckFor < 4) return
    stuckFor = blockedTrips = makeWayTrips = 0
    // First the idle machines go home; if that was not enough, the active one too.
    parkAll(stuckStrikes++ ? [active] : vehicles.filter((type) => type !== active))
    planStation()
    updateGuidance(0)
    notify()
  }

  function tapRoute(v, target) {
    const site = obstacles(v.type)
    const planner = createRoutePlanner(site, v)
    if (target.yaw !== undefined && !outing) {
      const { gates, washes, arches } = interactions.state
      // Explorer targets past an arch must go THROUGH it. Start well before
      // the posts so even the longest machine can turn and enter straight.
      for (const lane of [...arches, ...washes, ...gates]) {
        if (lane.yaw !== target.yaw || dist(target, lane) > 2.45) continue
        // Linked gates and washes share a lane. Line up before the first post.
        let run = 4
        for (const gate of gates) {
          if (gate.yaw !== lane.yaw || gate === lane) continue
          const gap = dist(lane, gate)
          if (gap < 9 && dist(localPoint(lane, 0, -gap), gate) < 0.1) run += gap
        }
        const entry = { ...localPoint(lane, 0, -run), yaw: lane.yaw }
        if (!clearSweep(site, { ...v, ...entry }, target)) continue
        const path = planner.route(entry)
        if (path.length) return [...path, { ...target, heading: lane.yaw }]
      }
    }
    if (!site.bridge) return planner.route(target)
    const center = site.bridge
    const bank = 2.32 + travelRadius(v)
    const onDeck = (p) => Math.abs(p.z - center.z) <= deckHalfWidth && Math.abs(p.x - center.x) <= spanHalfLength + rampRun
    const crossing = alignedWithDeck(v, center) && Math.abs(v.x - center.x) <= bank
    const deck = { x: target.x, z: center.z }
    if (crossing && (onDeck(target) || Math.abs(target.z - center.z) < 0.01)) {
      return clearSweep(site, v, deck) ? [{ ...deck, heading: v.yaw }] : []
    }
    if (!crossing && !onDeck(target)) return planner.route(target)
    const side = (crossing ? target : v).x < center.x ? -1 : 1
    for (const sign of [side, -side]) {
      const entry = { x: center.x + sign * bank, z: center.z }
      if (crossing) {
        if (!clearSweep(site, v, entry)) continue
        const path = createRoutePlanner(site, { ...v, ...entry }).route(target)
        if (path.length) return [{ ...entry, heading: v.yaw }, ...path]
      } else {
        const heading = -sign * Math.PI / 2
        if (!clearSweep(site, { ...v, ...entry, yaw: heading }, deck)) continue
        const path = planner.route({ ...entry, yaw: heading })
        if (path.length) return [...path, { ...deck, heading }]
      }
    }
    return []
  }

  function goTo(x, z, yaw, guided = false) {
    if (walker) return walkTo({ x, z })
    if (outing?.done || outing?.shot || outing?.hold) return
    if (paused || work || (levelId !== 'free' && trip?.job)) return
    if (lookUntil) endLook()
    const v = fleet[active]
    const atRing = !outing && station && dist(station.parking, { x, z }) < 0.01
    if (!outing) noticed(atRing ? 'ring' : 'drive')
    const target = { x, z, yaw: yaw ?? (atRing ? station.parking.yaw : undefined) }
    const path = tapRoute(v, target)
    if (path.length) {
      resultFocus = null
      if (outing) {
        outing.autoIn = null
        outing.guided = guided
        if (!guided) outing.queuedKick = false
      }
      trip = { type: active, path, pose: target, job: null, atRing }
      notify()
      return true
    }
    if (atRing && obstruction(obstacles(active), { ...v, ...station.parking })) {
      planStation()
      updateGuidance(0)
      notify()
    } else if (atRing && firehouse() && makeWayTrips < 4 && !trip) {
      // Fire Station: no room to turn onto the ring; a machine close by drives aside.
      const ring = station.parking
      const near = (other) => dist(other, ring) < 5.5
      if (clearWorksite(level.jobs[stage], ring, 0, { blocker: near, berth: (parked, pose) => !near({ ...parked, ...pose }) && berthClear(parked, pose) })) {
        makeWayTrips++
        notify()
      }
    }
    // A tap on the ring that goes nowhere counts toward the stuck watchdog.
    if (atRing && firehouse() && !trip) blockedTrips++
    return false
  }

  function startOuting() {
    if (paused || work || trip?.job) return
    noticed('steer')
    if (walker) {
      walker = null
      events.hop?.(true)
    }
    trip = null
    stick = { x: 0, z: 0 }
    // Keep a finished machine where the player left it until another cab
    // needs the same pitch or lane. Only return an untouched finisher and
    // only if its own bay is still clear.
    if (lastOuting?.finisher && ['free', 'road', 'depot', 'firehouse'].includes(levelId)) {
      const finish = lastOuting.finisher
      const previous = fleet[finish.type]
      const bay = parkingSpots[finish.type]
      if (previous !== fleet[active] && dist(finish, previous) < 0.01 &&
          !obstruction(obstacles(previous.type), { ...previous, ...bay })) {
        Object.assign(previous, bay, { speed: 0 })
      }
    }
    lastOuting = null
    const visit = outingVisits.get(levelId) ?? 0
    outing = createOuting(levelId, visit)
    outingVisits.set(levelId, visit + 1)
    resultFocus = null
    guidance = null
    driveToOuting()
    notify()
  }
  function driveToOuting() {
    outing.autoIn = null
    stick = { x: 0, z: 0 }
    const target = outing.target
    const queued = outing.queuedKick
    if (goTo(target.x, target.z, target.yaw, true)) {
      outing.approach = null
      const strip = levelId === 'road' && boostStrips[outing.step - 1]
      const v = fleet[active]
      if (strip && !outing.strips.has(strip) && dist(v, strip) < dist(v, target)) {
        const via = route(v, strip)
        const onward = via.length ? route({ ...v, ...strip }, target) : []
        if (onward.length) trip.path = [...via, ...onward]
      }
      return
    }
    // If the previous player parked on the tee, try the other side of the
    // pitch. Keep the same round and find a clear path for the full run-up.
    if (free && outing.arrived) {
      kickOff(outing, ball, active)
      const side = Math.sign(ball.x) || 1
      for (const z of [ball.z, -24.5, -19.8]) {
        for (const x of [ball.x, -side * 3, 0, side * 2.4, -side * 1.6]) {
          const tee = ballApproach({ x, z }, active, outing.aim)
          if (obstacles(active).bodies.some(b => circleContact(x, z, 0.67, b)) || !goTo(tee.x, tee.z, tee.yaw, true)) continue
          Object.assign(ball, { x, z })
          outing.ballZ = z
          outing.target = tee
          outing.queuedKick = queued
          return
        }
      }
      outing.blocked = true
      return
    }
    // A parked cab or moved pallet can occupy the exact ring. Try its approach apron.
    const v = fleet[active]
    const bearing = Math.atan2(v.z - target.z, v.x - target.x)
    for (const gap of [2.2, 4.8, 5.7, 7.5, 9.5]) {
      for (let i = 0; i < 12; i++) {
        const a = bearing + i * Math.PI / 6
        const x = target.x + gap * Math.cos(a), z = target.z + gap * Math.sin(a)
        if (goTo(x, z, target.yaw, true)) {
          outing.approach = { x, z, stop: target }
          return
        }
      }
    }
    outing.blocked = true
  }
  function endOuting() {
    if (!outing || paused) return
    lastOuting = outing.done ? outing : null
    outing = null
    trip = null
    fleet[active].speed = 0
    beginTask()
    notify()
  }
  function outingAction() {
    if (outing.done) return startOuting()
    if (levelId === 'road' && outing.arrived) {
      boost(outing, outingSignal)
      if (!outing.guided && !stick.x && !stick.z) driveToOuting()
    } else if (!outing.ready) {
      if (outing.guided && (trip || outing.autoIn != null) && !(free && outing.arrived) && !outing.blocked) {
        if (outing.toot <= 0) {
          outing.toot = 0.67
          outingSignal('toot')
        }
        return
      }
      if (free && outing.arrived) outing.queuedKick = true
      outing.blocked = false
      driveToOuting()
    } else {
      stick = { x: 0, z: 0 }
      trip = null
      fleet[active].speed = 0
      playOuting(outing, fleet[active], ball, outingSignal)
    }
    notify()
  }
  function outingSignal(name) {
    if (name === 'finish') outing.finisher = { ...fleet[active] }
    events.outingEffect?.(name, outing)
  }

  function applyWork() {
    const action = work.job.action
    if (work.treasure) surprises.unearthed(work.target)
    if (action === 'dig') {
      // Fire Station's footing is plain dug sand behind its formwork.
      if (!free && !firehouse()) {
        let hole = holes.find(h => dist(h, work.target) < 0.5)
        if (!hole) {
          hole = { ...work.target, depth: 0 }
          holes.push(hole)
        }
        hole.depth = Math.min(3, hole.depth + 1)
        events.dig?.(hole)
      }
    } else if (action === 'bank' || action === 'tip') {
      fleet[active].loaded = false
      // Keep the discharged load in the world when the operator switches cabs.
      const tipping = action === 'tip'
      const machine = fleet[active]
      const ground = vehicleGroundPose(machine, sand.heightAt)
      const outlet = tipping ? new Vector3(0, 1.02, -2.32) : new Vector3(4.1, 2.53, 1.5)
      outlet.applyEuler(new Euler(ground.pitch, machine.yaw, ground.roll, 'YXZ'))
      const source = { x: machine.x + outlet.x, y: ground.height + outlet.y, z: machine.z + outlet.z }
      const yaw = tipping ? machine.yaw : Math.atan2(outlet.x, outlet.z)
      const duration = work.job.duration * (tipping ? 0.29 : 0.15)
      sand.discharge(source, yaw, tipping, tipping ? truckVolume : bucketVolume, duration)
      if (tipping) truckVolume = 0
      else bucketVolume = 0
    } else if (action === 'load') {
      fleet.excavator.loaded = false
      fleet.truck.loaded = true
      truckVolume = bucketVolume
      bucketVolume = 0
    } else if (active === 'forklift' || active === 'crane') {
      const item = work.item || cargoItem(active)
      item.carried = fleet[active].loaded = action === 'pickup' || action === 'hoist'
      fleet[active].cargoKind = item.carried ? item.kind : null
      if (!item.carried) Object.assign(item, work.target, { yaw: active === 'forklift' ? work.pose.yaw : 0 })
      events.cargo?.(cargo)
    } else {
      cycles++
      if (levelId === 'road') notify()
    }
    // Each Fire Station part appears at the moment of contact.
    if (firehouse()) notify()
    events.contact?.(action, work.target)
  }

  function tick(dt) {
    if (paused) return
    if (!sand) return update(dt)
    // Keep tool strokes, airborne loads and avalanches on the same clock.
    soilTime += dt
    while (soilTime + 1e-10 >= 1 / 60) {
      soilTime -= 1 / 60
      update(1 / 60)
      prints?.tick(1 / 60, canPrint() ? fleet[active] : null)
    }
  }

  function update(dt) {
    // Hold the aligned machine before its first stroke. The short check
    // mark uses game time too, so pausing can't resume work underneath it.
    if (work?.puzzle) {
      surprises?.wait(dt)
      if (!work.puzzle.solved) return
      work.checkTime -= dt
      if (work.checkTime > 0) return
      work.puzzle = null
      notify()
    }
    const v = fleet[active]
    const { x, z, yaw } = v
    if (firehouse()) {
      levelClock += dt
      if (lookUntil && levelClock >= lookUntil) endLook()
      if (show && levelClock >= show) {
        show = 0
        notify()
      }
      if (levelingLeft > 0) {
        const step = Math.min(dt, levelingLeft)
        sand.level(crew.driveway, step / levelingLeft)
        levelingLeft -= step
        events.sand?.(sand)
      }
    }
    advance(dt)
    watchStuck(dt)
    const soilMoved = sand?.tick(dt)
    if (soilMoved) events.sand?.(sand)
    const movingBodies = []
    const usingBucket = active === 'excavator' && (work || outing?.id === 'free' && outing.arrived)
    for (const machine of machines) movingBodies.push(...vehicleBodies(machine, groundHeight, !usingBucket))
    const solids = fixed.concat(movingBodies)
    for (const item of cargo) {
      if (!item.carried && item.kind !== 'span') solids.push(cargoBody(item))
    }
    if (walker) {
      const foot = groundHeight(walker.x, walker.z)
      const body = { x: walker.x, z: walker.z, radius: walkerRadius, bound: walkerRadius, bottom: foot, top: foot + 1.8,
        c: Math.cos(walker.yaw), s: Math.sin(walker.yaw), owner: walker }
      solids.push(body)
      movingBodies.push(body)
    }
    const bucket = movingBodies.find(body => body.part === 'bucket')
    if (bucket) clearBucket(bucket, solids)
    if (free) rollBeachBall(ball, dt, groundHeight, solids, outing)
    // On foot the walker sets off puddles, planks, bells and toys himself.
    interactions.tick(dt, fleet, active, movingBodies, groundHeight, walker)
    surprises?.tick(dt)
    if (!outing && lastOuting) advanceFinale(lastOuting, dt)
    if (outing) {
      if (advanceOuting(outing, dt, v, ball, outingSignal)) {
        if (outing.ready) outing.blocked = false
        if (outing.shot || outing.done) {
          trip = null
          stick = { x: 0, z: 0 }
          v.speed = 0
        }
        notify()
      }
      if (outing.autoIn != null) {
        outing.autoIn -= dt
        if (outing.autoIn <= 0) {
          outing.autoIn = null
          if (levelId !== 'road' || outing.guided) driveToOuting()
        }
      }
      return
    }
    if (free) {
      if (!work && !trip?.job && (soilMoved || v.x !== x || v.z !== z || v.yaw !== yaw)) {
        // Moving can change the available tool on every physics step.
        // Only rebuild the HUD and attraction list when a control changes.
        const action = freeJob()?.action
        if (action !== lastFreeAction || canEmptyBucket(action) !== lastCanEmpty) notify()
      }
    } else if (updateGuidance(dt)) notify()
  }

  function advance(dt) {
    const v = fleet[active]
    // A payoff is on: whoever is driving or walking waits and carries on after.
    if (surprises?.holding && !work) {
      v.speed = 0
      if (walker) walker.speed = 0
      return
    }
    if (walker) {
      v.speed = 0
      if (surprises?.focus && (stick.x || stick.z)) noticed('steer')
      stepWalker(walkerSite(), walker, stick, dt)
      if (walker.target?.board && nearestMachine(walker, [fleet[walker.target.board]])) return hopOn(walker.target.board)
      const near = boardable()
      if (near?.type !== lastBoard) {
        lastBoard = near?.type
        notify()
      }
      return
    }
    if (outing?.done || outing?.shot || outing?.hold) return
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
      if (sand && work.job.action === 'dig') {
        const steps = 8
        const reach = clamp((work.progress - 0.37) / (work.job.contact - 0.37), 0, 1)
        const step = Math.floor(reach * steps)
        if (step > work.soilStep) {
          const yaw = work.pose.yaw + (work.toolYaw ?? 0)
          bucketVolume += sand.dig(work.target, yaw, scoopDepth, work.soilStep / steps, step / steps)
          v.loaded = bucketVolume > 0
          work.soilStep = step
          prints?.clearHole(work.target)
          events.sand?.(sand, work.target)
        }
      } else if (sand && work.job.action === 'grade') {
        const pass = Math.min(1, work.progress / (work.job.retreat ? 0.53 : 1))
        const step = Math.floor(pass * pass * (3 - 2 * pass) * bladeSteps)
        if (step > work.soilStep) {
          ;(firehouse() ? sand.spread : sand.grade)(work.target, work.pose.yaw, work.soilStep, step, work.bladeHeight)
          work.soilStep = step
          prints?.clearHole(work.target)
          events.sand?.(sand, work.target)
        }
      }
      if (!work.contact && work.progress >= work.job.contact) {
        work.contact = true
        applyWork()
      }
      if (work.progress >= 1) {
        v.speed = 0
        const next = work.then
        work = null
        if (next) {
          if (!next.treasure) useFreeTool(next)
          else if (!digTreasure(next.target)) notify()
          return
        }
        if (!free) {
          stage++
          makeWayTrips = blockedTrips = stuckStrikes = 0
          if (firehouse()) stageFinished()
          if (stage === level.jobs.length) {
            resultFocus = firehouse() ? finishFocus() : level.focus
            events.finish?.(levelId)
          }
          beginTask()
        }
        notify()
      }
      return
    }
    if (trip) {
      const moving = fleet[trip.type]
      const to = trip.path[0]
      const distance = to ? dist(moving, to) : 0
      const travelling = distance > 1e-6
      const desired = travelling ? to.heading ?? Math.atan2(to.x - moving.x, to.z - moving.z)
        : (to || trip.pose).yaw ?? moving.yaw
      const turn = delta(moving.yaw, desired)
      const next = { ...moving }
      if (to?.pivot) {
        next.x = to.x
        next.z = to.z
        next.yaw = to.yaw
        next.speed = 0
        trip.path.shift()
      } else if (Math.abs(turn) > 1e-6) {
        next.speed = 0
        next.yaw += clamp(turn, -3.8 * dt, 3.8 * dt)
      } else if (travelling) {
        const reverse = (to.x - moving.x) * Math.sin(desired) + (to.z - moving.z) * Math.cos(desired) < 0
        const speed = outing?.boost > 0 ? 9.8 : interactions.boostActive ? 8.4 : outing?.id === 'road' ? 6.8 : 5.2
        const target = reverse ? -3.2 : speed
        next.speed = (Math.sign(target) === Math.sign(moving.speed) ? moving.speed : 0)
        next.speed += (target - next.speed) * (1 - Math.exp(-5.3 * dt))
        const t = Math.min(1, Math.abs(next.speed) * dt / distance)
        next.x += (to.x - moving.x) * t
        next.z += (to.z - moving.z) * t
      } else {
        if (to) {
          trip.path.shift()
          return
        }
        moving.speed = 0
        if (trip.retry) {
          trip = null
          planStation()
        } else if (trip.job) startWork(trip.job, trip.pose, trip.target, { item: trip.item, ...(trip.treasure && { treasure: true }) })
        else stopTrip()
        return
      }
      const docking = trip.job === pickup && !trip.retry ? trip.item ?? cargoItem(active) : undefined
      const site = obstacles(moving.type)
      const clear = to?.pivot ? !obstruction(site, next, moving) : clearSweep(site, moving, next, docking)
      if (clear) {
        Object.assign(moving, next)
        if (moving === fleet[active]) blockedTrips = stuckStrikes = 0
      } else {
        // A newly occupied route should never leave the Work button locked.
        moving.speed = 0
        trip = null
        if (firehouse()) blockedTrips++
        if (outing) {
          outing.guided = false
          outing.blocked = true
        } else if (!free) beginTask()
        notify()
      }
      return
    }
    const steer = Math.abs(stick.x) > 0.09 ? stick.x : 0
    const throttle = Math.abs(stick.z) > 0.09 ? stick.z : 0
    if (steer || throttle) {
      resultFocus = null
      if (surprises?.focus) noticed('steer')
    }
    // Camera right is local -X, since the vehicle faces local +Z.
    const turn = -steer * 1.62 * dt
    const forwardSpeed = outing?.boost > 0 || interactions?.boostActive ? 9.5 : outing?.id === 'road' ? 6.6 : 5
    const grade = sand && throttle ? vehicleGroundPose(v, groundHeight).pitch : 0
    const uphill = Math.max(0, -Math.sign(throttle) * grade)
    const desiredSpeed = throttle * (throttle < 0 ? 2.8 : forwardSpeed) / (1 + uphill)
    v.speed += (desiredSpeed - v.speed) * (1 - Math.exp(-(throttle ? 6.5 : 14) * dt))
    if (Math.abs(v.speed) < 0.015) v.speed = 0
    if (turn || v.speed) drive(obstacles(active), v, turn, dt)
  }

  // Fire Station's moments at the end of a job, all on the level clock.
  function stageFinished() {
    if (stage === 4) {
      // The driveway is packed flat and the mixer pours the slab.
      levelingLeft = 0.8
      crewTimes.pourAt = levelClock
      resultFocus = crew.padFocus
      lookUntil = levelClock + 1.8
    } else if (stage === 6) {
      const bricks = cargo.find(item => item.kind === 'bricks')
      if (bricks) bricks.consumed = true
      crewTimes.wallsAt = levelClock
      events.cargo?.(cargo)
      // Nobody stands where the walls rise.
      parkOff([crew.footprint])
      if (walker && crew.onSlab(walker.x, walker.z, 0.5)) {
        walker.x = crew.pad.x
        walker.z = crew.footprint.minZ - 1.2
        walker.target = null
      }
    } else if (stage === level.jobs.length) {
      show = levelClock + 5
      crewTimes.finaleAt = levelClock
      // The engine's way out of the door stays clear.
      parkOff([crew.footprint, { ...crew.apron, minZ: crew.apron.minZ - 1.5 }])
      for (const machine of machines) machine.beaconOn = true
    }
  }
  // Any machine left standing in these rectangles goes back to its parking spot.
  function parkOff(rects) {
    const zones = rects.map(r => crew.rectBody(r))
    const types = vehicles.filter(type => vehicleBodies(fleet[type]).some(b => zones.some(z => contact(b, z))))
    if (types.length) parkAll(types)
  }
  function endLook() {
    lookUntil = 0
    if (resultFocus === crew.padFocus) resultFocus = null
    notify()
  }
  // Face the door from the south, or 30° to either side if a machine stands
  // in the line of sight.
  function finishFocus() {
    const bodies = machines.flatMap(m => vehicleBodies(m))
    const target = crew.doorFocus
    const candidates = [0, 0.52, -0.52]
    const clear = (heading) => {
      for (let d = 1.5; d <= 10; d += 0.5) {
        const x = target.x - Math.sin(heading) * d, z = target.z - Math.cos(heading) * d
        if (bodies.some(b => circleContact(x, z, 1, b))) return false
      }
      return true
    }
    const heading = candidates.find(clear)
    return heading === undefined ? { ...target, heading: 0, pitch: 0.62 } : { ...target, heading }
  }
  function crewClock() {
    return { clock: levelClock, ...crewTimes }
  }

  function marker() {
    if (outing) {
      if (outing.done || outing.ready || outing.hold || outing.shot) return null
      const target = outing.approach?.stop === outing.target ? outing.approach : outing.target
      return { x: target.x, z: target.z, y: 0.075, ground: true, outing: true, racing: levelId === 'road' }
    }
    if (walker || !station || free || work || trip?.job || stage === level.jobs.length) return null
    return { x: station.parking.x, z: station.parking.z, y: 0.07, ground: true, parking: true }
  }

  function onSand(x, z) {
    if (firehouse() && (!crew.inYard(x, z) || (stage >= 4 && crew.onSlab(x, z)))) return false
    if (sand) return Math.abs(sand.heightAt(x, z)) < 0.015
    return holes.every((h) => Math.hypot(h.x - x, h.z - z) > 2.12)
  }

  startLevel(Object.hasOwn(levels, initialLevelId) ? initialLevelId : 'sandpit')
  // During the Fire Station finale the crew celebrates on its own.
  const locked = (fn, fallback) => (...args) => ((firehouse() && show) || surprises?.holding ? fallback : fn(...args))
  return {
    surprises,
    fleet,
    get levelId() { return levelId },
    startLevel,
    resetVehicles: locked(resetVehicles),
    startOuting: locked(startOuting, null),
    endOuting,
    get outing() { return outing },
    get outingScene() { return outing || lastOuting },
    canDriveTo: (x, z) => inDistrict(levelId, x, z),
    resetWorld: () => startLevel(levelId),
    getState,
    tick,
    // Next always works, even in the middle of Digby's game.
    action: (which) => {
      const next = !free && !show && !walker && !outing && stage === level.jobs.length
      return next ? action(which) : locked(action)(which)
    },
    answerPuzzle,
    select: locked(select),
    // While a payoff holds the machine still the stick is remembered, not lost.
    steering: (...args) => (firehouse() && show ? undefined : steering(...args)),
    setPaused,
    toggleBeacon,
    honk,
    interactLandmark,
    goTo: locked(goTo),
    hopOff: locked(hopOff),
    hopOn: locked(hopOn),
    walkTo: locked(walkTo),
    crew: crewClock,
    get walker() {
      return walker
    },
    marker,
    get interactions() {
      return interactions
    },
    get direction() {
      if (outing) return !paused && !outing.ready && !outing.done && !outing.shot && !outing.hold ? (outing.approach?.stop === outing.target ? outing.approach : outing.target) : null
      if (surprises?.features.night.leading) return null
      return guidance === 'drive' && !paused && !walker ? direction : null
    },
    onSand,
    get grains() {
      return sand?.grains
    },
    get spanHalfWidth() { return span?.halfWidth },
    toggleRoller,
    get prints() { return prints },
    get ball() {
      return ball
    },
    get work() {
      // The renderer, tool sounds and particles start together.
      return work?.puzzle ? null : work
    },
    get resultFocus() {
      return surprises?.focus ?? resultFocus
    },
    get active() {
      return active
    },
  }
}
