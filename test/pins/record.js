// Records how the existing levels behave, so changes made for new levels can
// be checked against it. `test/pins.test.js` compares a fresh recording with
// `baseline.json`; `node test/pins/generate.js` rewrites the baseline.
import { Scene, Texture } from 'three'
import { createGame, sites, vehicles } from '../../src/game.js'
import { createWorld } from '../../src/world.js'

export const pinnedLevels = ['sandpit', 'pond', 'road', 'depot', 'bridge']
const dt = 1 / 60

function poses(game) {
  return Object.fromEntries(vehicles.map((type) => {
    const v = game.fleet[type]
    return [type, { x: v.x, z: v.z, yaw: v.yaw, loaded: Boolean(v.loaded), cargoKind: v.cargoKind ?? null }]
  }))
}

function cargoState(cargo) {
  return (cargo ?? []).map((item) => ({
    kind: item.kind, x: item.x, z: item.z, y: item.y ?? null, carriedBy: item.carriedBy ?? null,
  }))
}

function sandChecksum(sand) {
  if (!sand) return null
  let sum = 0, weighted = 0
  for (let i = 0; i < sand.heights.length; i++) {
    sum += sand.heights[i]
    weighted += sand.heights[i] * ((i % 97) + 1)
  }
  return { sum, weighted }
}

// Follow the usual guidance and answer each work order. The recorded
// construction steps, cargo and terrain should be unchanged.
export function recordLevel(id, options) {
  let sand = null, cargo = null
  const contacts = [], finishes = []
  const game = createGame({
    sand: (s) => { sand = s },
    cargo: (c) => { cargo = c },
    contact: (action) => contacts.push(action),
    finish: (level) => finishes.push(level),
  }, id, options)
  const stages = []
  let guidance = [], last, stage = game.getState().stage, tripsStarted = 0, wasBusy = false
  for (let frame = 0; frame < 60 * 600; frame++) {
    const state = game.getState()
    if (state.guidance !== last) { guidance.push(state.guidance ?? null); last = state.guidance }
    if (state.busy && !wasBusy) tripsStarted++
    wasBusy = state.busy
    if (state.stage !== stage) {
      stages.push({ stage: state.stage, guidance, tripsStarted, poses: poses(game), cargo: cargoState(cargo), sand: sandChecksum(sand) })
      stage = state.stage
      guidance = []
      tripsStarted = 0
    }
    if (state.complete) break
    if (frame % 15 === 0) {
      if (state.puzzle) game.answerPuzzle(state.puzzle, state.puzzle.target)
      else if (state.guidance === 'choose') game.select(state.suggested)
      else if (state.guidance === 'drive') {
        const ring = game.marker()
        if (ring && !state.drivingToRing) game.goTo(ring.x, ring.z)
      } else if (state.canAct) game.action()
    }
    game.tick(dt)
  }
  const focus = game.resultFocus
  return {
    complete: game.getState().complete,
    stages,
    contacts,
    finishes,
    resultFocus: focus ? { x: focus.x, z: focus.z, y: focus.y ?? null, heading: focus.heading ?? null, pitch: focus.pitch ?? null } : null,
  }
}

// Free Play: drive each machine to two fixed points and use its tool where
// the big button allows it.
export function recordFree(options) {
  let sand = null, cargo = null
  const game = createGame({ sand: (s) => { sand = s }, cargo: (c) => { cargo = c } }, 'free', options)
  const log = []
  for (const type of vehicles) {
    game.select(type)
    for (const [x, z] of [[2, 6], [-4, 9]]) {
      game.goTo(x, z)
      for (let i = 0; i < 60 * 12; i++) game.tick(dt)
      const before = game.getState()
      if (before.canAct) {
        game.action()
        for (let i = 0; i < 60 * 12 && game.getState().busy; i++) game.tick(dt)
      }
      log.push({ type, action: before.action ?? null, pose: poses(game)[type], busy: game.getState().busy })
    }
  }
  return { log, cargo: cargoState(cargo), sand: sandChecksum(sand) }
}

// The world's ground height on a coarse grid for each level, at its start and
// with its project finished.
export function recordGround(id) {
  const world = createWorld(new Scene(), new Texture(), id)
  let sand = null
  const game = createGame({ sand: (s) => { sand = s } }, id)
  if (sand) world.setSandboxSand(sand)
  const total = game.getState().total
  const sample = () => {
    const out = []
    for (let x = -30; x <= 30; x += 3) for (let z = -14; z <= 34; z += 3) out.push(world.groundHeight(x, z))
    return out
  }
  world.setProject(id, 0, false, sites)
  const start = sample()
  world.setProject(id, total, true, sites)
  return { start, finished: sample() }
}

export function recordAll() {
  const levels = Object.fromEntries(pinnedLevels.map((id) => [id, recordLevel(id)]))
  const ground = Object.fromEntries(pinnedLevels.map((id) => [id, recordGround(id)]))
  return { levels, free: recordFree(), ground }
}

// Compares two recordings: numbers to 1e-6, everything else exactly.
export function differences(expected, actual, path = '', out = []) {
  if (out.length > 20) return out
  if (typeof expected === 'number' && typeof actual === 'number') {
    if (!(Math.abs(expected - actual) <= 1e-6 || (Number.isNaN(expected) && Number.isNaN(actual)))) out.push(`${path}: ${expected} → ${actual}`)
  } else if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object') out.push(`${path}: ${JSON.stringify(expected)?.slice(0, 80)} → ${JSON.stringify(actual)?.slice(0, 80)}`)
    else {
      const keys = new Set([...Object.keys(expected), ...Object.keys(actual)])
      for (const key of keys) differences(expected[key], actual[key], `${path}.${key}`, out)
    }
  } else if (expected !== actual) out.push(`${path}: ${JSON.stringify(expected)} → ${JSON.stringify(actual)}`)
  return out
}
