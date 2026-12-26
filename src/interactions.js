import { inDistrict } from './outings.js'
import { circleContact, pushToy, sphereContact } from './collisions.js'

export const vehicleWeights = {
  forklift: 3.4,
  truck: 8.5,
  dozer: 12.6,
  excavator: 14.2,
  crane: 16.8,
}

function bowlingTriangle(group, cx, cz, yaw = 0, kind = 'cone', spacing = 1.05) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const items = []
  let idx = 0
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col <= row; col++) {
      const lx = (col - row * 0.5) * spacing
      const lz = row * spacing * 0.88
      items.push({
        id: `${group}-${idx++}`,
        group,
        kind,
        x: cx + c * lx + s * lz,
        z: cz - s * lx + c * lz,
      })
    }
  }
  return items
}

export const worldConfigs = {
  free: {
    washes: [{ id: 'pier-wash', x: 23, z: -2.8, yaw: Math.PI / 2, label: 'Harbor Vehicle Wash' }],
    scales: [{ id: 'pier-scale', x: 29.5, z: -2.8, yaw: Math.PI / 2, label: 'Harbor Weighbridge' }],
    // The bowling lane runs between the ramp and the instrument.
    xylophones: [{ id: 'west-xylo', x: -26, z: 4.25, yaw: Math.PI / 2, keys: 7, label: 'Pier Xylophone' }],
    gates: [{ id: 'pier-gate', x: 17.2, z: -2.8, yaw: Math.PI / 2, label: 'Harbor Boom Gate' }],
    puddles: [],
    arches: [{ id: 'west-ramp', x: -26, z: -8.5, yaw: Math.PI / 2, kind: 'boost', label: 'Quarry Stunt Ramp' }],
    knockables: [
      ...bowlingTriangle('pier-bowling', -28.2, -0.5, -Math.PI / 2, 'cone', 1.1),
    ],
    toys: [
      { id: 'cable-spool', kind: 'spool', x: -21.8, z: -0.5, radius: 0.68, label: 'Rolling Cable Spool' },
    ],
    landmarks: [
      { id: 'lighthouse', kind: 'lighthouse', x: 23.15, z: 67.0, radius: 12, label: 'Bay Lighthouse' },
      { id: 'seagulls', kind: 'seagulls', x: 0, z: 22, radius: 24, label: 'Harbor Seagulls' },
    ],
  },
  sandpit: {
    washes: [],
    scales: [{ id: 'pier-scale', x: 20.5, z: -16.5, yaw: Math.PI / 2, label: 'Boardwalk Weighbridge' }],
    xylophones: [{ id: 'pier-xylo', x: 20.5, z: 3.5, yaw: 0, keys: 7, label: 'Boardwalk Xylophone' }],
    gates: [],
    puddles: [],
    arches: [{ id: 'beach-arch', x: -1, z: -18.5, yaw: Math.PI / 2, kind: 'boost', label: 'Seaside Boost Arch' }],
    knockables: [
      ...bowlingTriangle('beach-bowling', 24.5, 7.5, 0, 'cone', 1.05),
    ],
    toys: [
      { id: 'pier-ball', kind: 'ball', x: 10.5, z: -17, radius: 0.72, label: 'Giant Beach Ball' },
    ],
    landmarks: [
      { id: 'carousel', kind: 'carousel', x: 28.5, z: -5.5, radius: 4.5, label: 'Sunwheel Carousel' },
      { id: 'seagulls', kind: 'seagulls', x: 6, z: -15, radius: 18, label: 'Pier Seagulls' },
    ],
  },
  pond: {
    washes: [],
    scales: [],
    xylophones: [{ id: 'reed-xylo', x: 16.5, z: -2.5, yaw: 0, keys: 7, label: 'Musical Reed Planks' }],
    gates: [],
    puddles: [
      { id: 'puddle-east', x: 21.5, z: 2.5, radius: 2.4, label: 'Marsh Splash Crossing' },
      { id: 'puddle-south-east', x: 23, z: -7.5, radius: 2.1, label: 'Marsh Splash Crossing' },
      { id: 'puddle-south', x: 1, z: -20.5, radius: 2.5, label: 'Marsh Splash Crossing' },
    ],
    arches: [],
    knockables: [
      { id: 'marsh-barrel-0', group: 'marsh-barrels', kind: 'barrel', x: 5.2, z: -21.2 },
      { id: 'marsh-barrel-1', group: 'marsh-barrels', kind: 'barrel', x: 6.4, z: -20.6 },
      { id: 'marsh-barrel-2', group: 'marsh-barrels', kind: 'barrel', x: 6.4, z: -21.9 },
      { id: 'marsh-barrel-3', group: 'marsh-barrels', kind: 'barrel', x: 7.6, z: -21.2 },
    ],
    toys: [
      { id: 'hay-east', kind: 'hay', x: 24.5, z: 5.2, radius: 0.74, label: 'Rolling Hay Bale' },
      { id: 'hay-south', kind: 'hay', x: -7.5, z: -21.2, radius: 0.74, label: 'Rolling Hay Bale' },
    ],
    landmarks: [
      { id: 'frogs-east', kind: 'frogs', x: 24, z: 3.5, radius: 5.5, label: 'Hopping Marsh Frogs' },
      { id: 'frogs-south', kind: 'frogs', x: -1.8, z: -22.2, radius: 5.5, label: 'Hopping Marsh Frogs' },
      { id: 'gazebo', kind: 'gazebo', x: 28.8, z: 10.5, radius: 4.5, label: 'Marsh Picnic Gazebo' },
    ],
  },
  road: {
    washes: [{ id: 'city-wash', x: 27.5, z: 6.5, yaw: 0, label: 'City Truck Wash' }],
    scales: [{ id: 'city-scale', x: 27.5, z: -5.5, yaw: 0, label: 'City Weighbridge' }],
    xylophones: [],
    gates: [
      { id: 'yard-gate', x: 27.5, z: -13.0, yaw: 0, label: 'Service Yard Gate' },
      { id: 'plaza-gate', x: -11.5, z: -20.5, yaw: 0, label: 'Town Square Gate' },
    ],
    puddles: [],
    arches: [{ id: 'plaza-arch', x: 12.5, z: -25.5, yaw: Math.PI / 2, kind: 'boost', label: 'Boulevard Boost Arch' }],
    knockables: [
      ...bowlingTriangle('city-cones', -14.5, -26.5, Math.PI / 2, 'cone', 1.05),
      { id: 'city-barrel-0', group: 'city-barrels', kind: 'barrel', x: 25.5, z: 14.5 },
      { id: 'city-barrel-1', group: 'city-barrels', kind: 'barrel', x: 27.0, z: 14.5 },
      { id: 'city-barrel-2', group: 'city-barrels', kind: 'barrel', x: 28.5, z: 14.5 },
    ],
    toys: [],
    landmarks: [
      { id: 'fountain', kind: 'fountain', x: 0, z: -25.5, radius: 5.8, label: 'Town Square Fountain' },
      { id: 'pigeons', kind: 'pigeons', x: -7, z: -25, radius: 6.5, label: 'Plaza Pigeons' },
      { id: 'tram', kind: 'tram', x: 0, z: 22.95, radius: 22, label: 'City Streetcar' },
    ],
  },
  depot: {
    washes: [{ id: 'apron-wash', x: -24.5, z: -8.5, yaw: 0, label: 'Apron De-Icer Wash' }],
    scales: [{ id: 'cargo-scale', x: -24.5, z: 3.0, yaw: 0, label: 'Cargo Weighbridge' }],
    xylophones: [],
    gates: [{ id: 'apron-gate', x: -18.5, z: -3.0, yaw: Math.PI / 2, label: 'Apron Security Gate' }],
    puddles: [],
    arches: [{ id: 'taxi-arch', x: 15.5, z: -21.5, yaw: Math.PI / 2, kind: 'boost', label: 'Taxiway Speed Arch' }],
    knockables: [
      { id: 'slalom-0', group: 'apron-slalom', kind: 'cone', x: -9, z: -21.5 },
      { id: 'slalom-1', group: 'apron-slalom', kind: 'cone', x: -5, z: -23.0 },
      { id: 'slalom-2', group: 'apron-slalom', kind: 'cone', x: -1, z: -21.5 },
      { id: 'slalom-3', group: 'apron-slalom', kind: 'cone', x: 3, z: -23.0 },
      { id: 'slalom-4', group: 'apron-slalom', kind: 'cone', x: 7, z: -21.5 },
      { id: 'slalom-5', group: 'apron-slalom', kind: 'cone', x: 11, z: -23.0 },
    ],
    toys: [],
    landmarks: [
      { id: 'radar', kind: 'radar', x: -7.9, z: 36.1, radius: 26, label: 'Control Tower Radar' },
      { id: 'firestation', kind: 'firestation', x: -31.2, z: 11.5, radius: 7.5, label: 'Airport Fire Station' },
    ],
  },
  bridge: {
    washes: [],
    scales: [{ id: 'summit-scale', x: 26.5, z: -6.5, yaw: 0, label: 'Summit Weighbridge' }],
    xylophones: [{ id: 'alpine-xylo', x: -13.5, z: -18.5, yaw: 0, keys: 7, label: 'Alpine Timber Planks' }],
    gates: [],
    puddles: [],
    arches: [{ id: 'cowbell-arch', x: 21.0, z: 2.0, yaw: Math.PI / 2, kind: 'cowbell', label: 'Alpine Cowbell Arch' }],
    knockables: [
      ...bowlingTriangle('ski-cones', 14.5, -19.5, -Math.PI / 2, 'cone', 1.05),
    ],
    toys: [
      { id: 'snowball', kind: 'snowball', x: 5.5, z: -19.5, radius: 0.78, label: 'Giant Snowball' },
    ],
    landmarks: [
      { id: 'snowman', kind: 'snowman', x: -5, z: -20.5, radius: 4.8, label: 'Jolly Snowman' },
    ],
  },
  // Maple Hill's toys sit around the village streets, never in the building yard.
  firehouse: {
    washes: [],
    scales: [],
    xylophones: [{ id: 'fence-xylo', x: 16.5, z: 11.5, yaw: 0, keys: 7, label: 'Picket Fence Xylophone' }],
    gates: [],
    puddles: [{ id: 'puddle-lane', x: 21, z: 26, radius: 2.2, label: 'Leafy Splash Puddle' }],
    arches: [{ id: 'maple-arch', x: -1, z: 29, yaw: Math.PI / 2, kind: 'boost', label: 'Maple Boost Arch' }],
    knockables: [
      ...bowlingTriangle('maple-cones', 17.5, -7.5, -Math.PI / 2, 'cone', 1.05),
    ],
    toys: [
      { id: 'hay-maple', kind: 'hay', x: 26.5, z: 6, radius: 0.74, label: 'Rolling Hay Bale' },
    ],
    landmarks: [
      { id: 'fountain', kind: 'fountain', x: -8, z: 31.5, radius: 5.8, label: 'Village Green Fountain' },
      { id: 'pigeons', kind: 'pigeons', x: -14, z: 32, radius: 6.5, label: 'Village Pigeons' },
    ],
  },
}

const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz)

function localOffset(px, pz, ox, oz, yaw) {
  const dx = px - ox, dz = pz - oz
  const c = Math.cos(yaw), s = Math.sin(yaw)
  return { across: dx * c - dz * s, along: dx * s + dz * c }
}

export function createWorldInteractions(levelId, onEffect = () => {}) {
  const cfg = worldConfigs[levelId] || worldConfigs.free

  const washes = cfg.washes.map(w => ({ ...w, active: 0, sprayCooldown: 0, inside: false }))
  const scales = cfg.scales.map(s => ({ ...s, weight: 0, displayWeight: 0, depress: 0, occupied: false, lastVehicle: null }))
  const xylophones = cfg.xylophones.map(x => ({
    ...x,
    keyStates: Array.from({ length: x.keys }, () => ({ press: 0, cooldown: 0 })),
    playedKeys: new Set(),
  }))
  const gates = cfg.gates.map(g => ({ ...g, open: 0, opening: false, chimed: false }))
  const puddles = cfg.puddles.map(p => ({ ...p, splashCooldown: 0 }))
  const arches = cfg.arches.map(a => ({ ...a, swing: 0, swingVel: 0, cooldown: 0 }))
  const knockables = cfg.knockables.map(k => ({
    ...k,
    homeX: k.x,
    homeZ: k.z,
    vx: 0,
    vz: 0,
    knocked: false,
    tilt: 0,
    fallDir: 0,
    resetTimer: 0,
  }))
  const toys = cfg.toys.map(t => ({
    ...t,
    homeX: t.x,
    homeZ: t.z,
    vx: 0,
    vz: 0,
    rollX: 0,
    rollZ: 0,
    heading: 0,
    bumpCooldown: 0,
  }))
  const landmarks = cfg.landmarks.map(l => ({
    ...l,
    excited: 0,
    phase: 0,
    cooldown: 0,
  }))

  const hornWaves = []
  const echoFlashes = new Map() // vehicleType -> remaining seconds
  const discoveries = new Set()

  // Count distinct discoverable categories in this world.
  const discoveryKeys = new Set()
  for (const w of washes) discoveryKeys.add(w.id)
  for (const s of scales) discoveryKeys.add(s.id)
  for (const x of xylophones) discoveryKeys.add(x.id)
  for (const g of gates) discoveryKeys.add(g.id)
  if (puddles.length) discoveryKeys.add('puddles')
  for (const a of arches) discoveryKeys.add(a.id)
  if (knockables.length) discoveryKeys.add('knockables')
  for (const t of toys) discoveryKeys.add(t.id)
  for (const l of landmarks) discoveryKeys.add(l.kind)
  const totalDiscoveries = discoveryKeys.size

  let boostTimer = 0
  let boostTrailCooldown = 0
  let allFoundCelebrated = false
  const groupResetTimers = new Map()

  function discover(key, toast, icon = 'sparkle', spot = null, silentToast = false) {
    const isNew = !discoveries.has(key)
    discoveries.add(key)
    if (isNew && discoveries.size === totalDiscoveries && totalDiscoveries > 0 && !allFoundCelebrated) {
      allFoundCelebrated = true
      onEffect({ type: 'sound', sound: 'finish' })
      if (spot) onEffect({ type: 'celebrate', spot })
      onEffect({
        type: 'toast',
        key,
        isNew: true,
        text: `All ${totalDiscoveries} Attractions Discovered!`,
        icon: 'sparkle',
        spot,
        found: discoveries.size,
        total: totalDiscoveries,
      })
      return
    }
    if (toast && !silentToast) {
      onEffect({
        type: 'toast',
        key,
        isNew,
        text: toast,
        icon,
        spot,
        found: discoveries.size,
        total: totalDiscoveries,
      })
    }
  }

  function resetProps({ keepToys = false } = {}) {
    for (const k of knockables) {
      k.x = k.homeX
      k.z = k.homeZ
      k.vx = k.vz = 0
      k.knocked = false
      k.tilt = 0
      k.resetTimer = 0
    }
    groupResetTimers.clear()
    if (!keepToys) {
      for (const t of toys) {
        t.x = t.homeX
        t.z = t.homeZ
        t.vx = t.vz = t.rollX = t.rollZ = t.heading = 0
      }
    }
    for (const l of landmarks) {
      l.excited = 0
      l.cooldown = 0
    }
    hornWaves.length = 0
    echoFlashes.clear()
    boostTimer = 0
  }

  function exciteLandmark(l, source = 'horn', silentToast = false) {
    if (l.cooldown > 0 && source === 'proximity') return
    l.excited = Math.max(l.excited, l.kind === 'carousel' || l.kind === 'fountain' ? 5.5 : 3.2)
    l.cooldown = 2.6
    const spot = { x: l.x, z: l.z }
    if (l.kind === 'carousel') {
      onEffect({ type: 'sound', sound: 'carousel' })
      onEffect({ type: 'celebrate', spot })
      discover('carousel', 'Sunwheel Carousel!', 'sparkle', spot, silentToast)
    } else if (l.kind === 'fountain') {
      onEffect({ type: 'sound', sound: 'splash' })
      onEffect({ type: 'splash', spot, color: '#8ee5eb', count: 24, power: 1.55 })
      discover('fountain', 'Fountain Geyser!', 'splash', spot, silentToast)
    } else if (l.kind === 'snowman') {
      onEffect({ type: 'sound', sound: 'bonk' })
      onEffect({ type: 'splash', spot, color: '#ffffff', count: 24, power: 1.3 })
      discover('snowman', 'Jolly Snowman!', 'snow', spot, silentToast)
    } else if (l.kind === 'frogs') {
      onEffect({ type: 'sound', sound: 'ribbit' })
      onEffect({ type: 'splash', spot, color: '#7fd7d0', count: 14, power: 1.0 })
      discover('frogs', 'Hopping Marsh Frogs!', 'splash', spot, silentToast)
    } else if (l.kind === 'pigeons') {
      onEffect({ type: 'sound', sound: 'quack' })
      discover('pigeons', 'Plaza Pigeons!', 'sparkle', spot, silentToast)
    } else if (l.kind === 'tram') {
      onEffect({ type: 'sound', sound: 'tramBell' })
      discover('tram', 'Streetcar Bell!', 'bell', spot, silentToast)
    } else if (l.kind === 'lighthouse') {
      onEffect({ type: 'sound', sound: 'bell' })
      discover('lighthouse', 'Lighthouse Beacon!', 'sparkle', spot, silentToast)
    } else if (l.kind === 'radar') {
      onEffect({ type: 'sound', sound: 'scale' })
      discover('radar', 'Radar Sweep!', 'sparkle', spot, silentToast)
    } else if (l.kind === 'firestation') {
      onEffect({ type: 'sound', sound: 'tramBell' })
      discover('firestation', 'Airport Fire Station!', 'bell', spot, silentToast)
    } else if (l.kind === 'seagulls') {
      onEffect({ type: 'sound', sound: 'quack' })
      discover('seagulls', 'Circling Seagulls!', 'sparkle', spot, silentToast)
    } else if (l.kind === 'gazebo') {
      onEffect({ type: 'sound', sound: 'scale' })
      onEffect({ type: 'celebrate', spot })
      discover('gazebo', 'Marsh Picnic Gazebo!', 'sparkle', spot, silentToast)
    }
  }

  function triggerHorn(activeVehicle, fleet) {
    hornWaves.push({ x: activeVehicle.x, z: activeVehicle.z, age: 0, maxAge: 0.75 })
    // Excite landmarks in range, showing a toast only for the closest one so toasts never stomp each other.
    const inRange = landmarks
      .map(l => ({ l, d: dist(activeVehicle.x, activeVehicle.z, l.x, l.z) }))
      .filter(({ l, d }) => {
        const range = ['lighthouse', 'radar', 'tram', 'seagulls'].includes(l.kind) ? 55 : 18
        return d <= range + l.radius
      })
      .sort((a, b) => a.d - b.d)
    inRange.forEach(({ l }, idx) => exciteLandmark(l, 'horn', idx > 0))
    // Nearby parked fleet machines respond with a friendly beacon flash and mini echo-honk!
    if (fleet) {
      let echoed = false
      for (const other of Object.values(fleet)) {
        if (other === activeVehicle) continue
        if (dist(activeVehicle.x, activeVehicle.z, other.x, other.z) <= 11.5) {
          echoFlashes.set(other.type, 1.4)
          if (!echoed) {
            echoed = true
            onEffect({ type: 'echoHorn', vehicleType: other.type, spot: { x: other.x, z: other.z } })
          }
        }
      }
    }
  }

  function triggerLandmark(landmarkId) {
    const l = landmarks.find(item => item.id === landmarkId)
    if (l) {
      exciteLandmark(l, 'tap')
      return true
    }
    // Allow tapping arches, washes, scales directly for immediate delight
    const arch = arches.find(a => a.id === landmarkId)
    if (arch) {
      if (arch.kind === 'cowbell') {
        arch.swingVel = 8
        onEffect({ type: 'sound', sound: 'cowbell' })
        discover(arch.id, arch.label + '!', 'bell', { x: arch.x, z: arch.z })
      } else {
        onEffect({ type: 'celebrate', spot: { x: arch.x, z: arch.z } })
        onEffect({ type: 'sound', sound: 'boost' })
        discover(arch.id, arch.label + '!', 'sparkle', { x: arch.x, z: arch.z })
      }
      return true
    }
    const wash = washes.find(w => w.id === landmarkId)
    if (wash) {
      wash.active = 2.6
      onEffect({ type: 'sound', sound: 'wash' })
      onEffect({ type: 'splash', spot: { x: wash.x, z: wash.z }, color: '#d8f6ff', count: 20, power: 1.2 })
      discover(wash.id, wash.label + '!', 'wash', { x: wash.x, z: wash.z })
      return true
    }
    return false
  }

  function groundHeight(x, z) {
    for (const a of arches) {
      if (a.kind !== 'boost') continue
      const { across, along } = localOffset(x, z, a.x, a.z, a.yaw)
      if (Math.abs(across) <= 2.25 && Math.abs(along) <= 3.1) {
        const u = 1 - Math.abs(along) / 3.1
        return 0.56 * u * u * (3 - 2 * u)
      }
    }
    return 0
  }

  // `actor` is whoever is moving around: the walker on foot, else the active machine.
  function tick(dt, fleet, activeType, machines, heightAt, actor) {
    const v = actor ?? fleet[activeType]
    if (!v) return

    boostTimer = Math.max(0, boostTimer - dt)
    boostTrailCooldown = Math.max(0, boostTrailCooldown - dt)
    if (boostTimer > 0 && Math.abs(v.speed) > 2 && boostTrailCooldown <= 0) {
      boostTrailCooldown = 0.12
      onEffect({ type: 'splash', spot: { x: v.x - Math.sin(v.yaw) * 1.6, z: v.z - Math.cos(v.yaw) * 1.6 }, color: '#ffd966', count: 5, power: 0.65 })
    }

    // Update horn wave rings
    for (let i = hornWaves.length - 1; i >= 0; i--) {
      hornWaves[i].age += dt
      if (hornWaves[i].age >= hornWaves[i].maxAge) hornWaves.splice(i, 1)
    }

    // Update echo flashes
    for (const [type, remaining] of echoFlashes.entries()) {
      if (remaining - dt <= 0) echoFlashes.delete(type)
      else echoFlashes.set(type, remaining - dt)
    }

    // 1. Vehicle washes
    for (const w of washes) {
      const { across, along } = localOffset(v.x, v.z, w.x, w.z, w.yaw)
      const inBay = Math.abs(across) < 2.2 && Math.abs(along) < 2.3
      w.sprayCooldown = Math.max(0, w.sprayCooldown - dt)
      if (inBay) {
        w.active = Math.min(2.2, w.active + dt * 4)
        if (!w.inside) {
          w.inside = true
          onEffect({ type: 'sound', sound: 'wash' })
          discover(w.id, `Splish! ${w.label}`, 'wash', { x: w.x, z: w.z })
        }
        if (w.sprayCooldown <= 0) {
          w.sprayCooldown = 0.14
          onEffect({ type: 'splash', spot: { x: v.x, z: v.z }, color: '#ddf8ff', count: 8, power: 1.0 })
        }
      } else {
        if (w.inside) {
          w.inside = false
          onEffect({ type: 'celebrate', spot: { x: v.x, z: v.z } })
        }
        w.active = Math.max(0, w.active - dt * 1.4)
      }
    }

    // 2. Weighbridge scales
    for (const s of scales) {
      let heaviest = null
      for (const machine of [...Object.values(fleet), ...(actor ? [actor] : [])]) {
        const { across, along } = localOffset(machine.x, machine.z, s.x, s.z, s.yaw)
        if (Math.abs(across) < 2.1 && Math.abs(along) < 2.65) {
          // A person only registers on an empty scale.
          if (machine === actor && heaviest) break
          heaviest = machine
          if (machine === v && !actor) break
        }
      }
      const targetWeight = heaviest ? (vehicleWeights[heaviest.type] ?? 0.1) + (heaviest.loaded ? 2.4 : 0) : 0
      s.weight = targetWeight
      s.displayWeight += (targetWeight - s.displayWeight) * (1 - Math.exp(-7 * dt))
      s.depress += ((heaviest ? 0.065 : 0) - s.depress) * (1 - Math.exp(-10 * dt))
      if (heaviest && (!s.occupied || s.lastVehicle !== heaviest.type + '|' + Number(heaviest.loaded))) {
        s.occupied = true
        s.lastVehicle = heaviest.type + '|' + Number(heaviest.loaded)
        onEffect({ type: 'sound', sound: 'scale' })
        const loadedTag = heaviest.loaded ? ' · Loaded!' : ''
        discover(s.id, `${s.label} · ${targetWeight.toFixed(1)} t${loadedTag}`, 'scale', { x: s.x, z: s.z })
      } else if (!heaviest) {
        s.occupied = false
        s.lastVehicle = null
      }
    }

    // 3. Musical Xylophone Planks
    for (const xylo of xylophones) {
      const { across, along } = localOffset(v.x, v.z, xylo.x, xylo.z, xylo.yaw)
      const spacing = 0.92
      const halfSpan = ((xylo.keys - 1) * spacing) / 2
      for (let i = 0; i < xylo.keys; i++) {
        const ks = xylo.keyStates[i]
        ks.press = Math.max(0, ks.press - dt * 3.8)
        ks.cooldown = Math.max(0, ks.cooldown - dt)
        const keyZ = -halfSpan + i * spacing
        if (Math.abs(across) < 2.3 && Math.abs(along - keyZ) < 0.56 && Math.abs(v.speed) > 0.35 && ks.cooldown <= 0) {
          ks.press = 1
          ks.cooldown = 0.45
          onEffect({ type: 'marimba', note: i, spot: { x: v.x, z: v.z } })
          xylo.playedKeys.add(i)
          if (!discoveries.has(xylo.id)) {
            discover(xylo.id, `${xylo.label}!`, 'music', { x: xylo.x, z: xylo.z })
          } else if (xylo.playedKeys.size === xylo.keys) {
            xylo.playedKeys.clear()
            onEffect({ type: 'celebrate', spot: { x: v.x, z: v.z } })
            discover(xylo.id, `Full Scale on ${xylo.label}!`, 'music', { x: xylo.x, z: xylo.z })
          }
        }
      }
    }

    // 4. Automated Boom Gates
    for (const g of gates) {
      const near = [...Object.values(fleet), ...(actor ? [actor] : [])].some(machine => dist(machine.x, machine.z, g.x, g.z) < 6.8)
      if (near && !g.opening) {
        g.opening = true
        if (!g.chimed) {
          g.chimed = true
          onEffect({ type: 'sound', sound: 'gate' })
          discover(g.id, `${g.label} Open`, 'gate', { x: g.x, z: g.z })
        }
      } else if (!near && g.opening) {
        g.opening = false
        g.chimed = false
      }
      const target = g.opening ? 1 : 0
      g.open += (target - g.open) * (1 - Math.exp(-5.2 * dt))
    }

    // 5. Splash Puddles
    for (const p of puddles) {
      p.splashCooldown = Math.max(0, p.splashCooldown - dt)
      if (dist(v.x, v.z, p.x, p.z) < p.radius + 0.6 && Math.abs(v.speed) > 0.7 && p.splashCooldown <= 0) {
        p.splashCooldown = 0.24
        onEffect({ type: 'sound', sound: 'splash' })
        onEffect({ type: 'splash', spot: { x: v.x, z: v.z }, color: '#8adbd4', count: 10, power: 1.0 })
        if (!discoveries.has('puddles')) {
          discover('puddles', `Splash! ${p.label}`, 'splash', { x: p.x, z: p.z })
        }
      }
    }

    // 6. Stunt Boost & Alpine Cowbell Arches
    for (const a of arches) {
      a.cooldown = Math.max(0, a.cooldown - dt)
      // Damped harmonic swing for overhead cowbells
      a.swingVel += (-26 * a.swing - 2.6 * a.swingVel) * dt
      a.swing += a.swingVel * dt
      const { across, along } = localOffset(v.x, v.z, a.x, a.z, a.yaw)
      if (Math.abs(across) < 2.2 && Math.abs(along) < 1.25 && Math.abs(v.speed) > 0.5 && a.cooldown <= 0) {
        a.cooldown = 2.0
        if (a.kind === 'cowbell') {
          a.swingVel = 9.5 * Math.sign(v.speed || 1)
          onEffect({ type: 'sound', sound: 'cowbell' })
          onEffect({ type: 'celebrate', spot: { x: a.x, z: a.z } })
          discover(a.id, `${a.label}!`, 'bell', { x: a.x, z: a.z })
        } else {
          boostTimer = 2.1
          onEffect({ type: 'sound', sound: 'boost' })
          onEffect({ type: 'celebrate', spot: { x: a.x, z: a.z } })
          discover(a.id, `Whoosh! ${a.label}`, 'sparkle', { x: a.x, z: a.z })
        }
      }
    }

    // 7. Knockable Cones & Barrels
    const drag = Math.exp(-3.4 * dt)
    for (const k of knockables) {
      if (k.knocked) {
        k.x += k.vx * dt
        k.z += k.vz * dt
        k.vx *= drag
        k.vz *= drag
        k.tilt = Math.min(Math.PI * 0.48, k.tilt + dt * 7.5)
        k.resetTimer -= dt
        if (k.resetTimer <= 0 && !groupResetTimers.has(k.group)) {
          k.x = k.homeX
          k.z = k.homeZ
          k.vx = k.vz = 0
          k.knocked = false
          k.tilt = 0
        }
      }
      const ground = heightAt(k.x, k.z)
      const cone = k.kind === 'cone'
      for (const body of machines) {
        const machine = body.owner
        if (body.bottom > ground + (cone ? 0.8 : 1) || body.top <= ground) continue
        const hit = circleContact(k.x, k.z, cone ? 0.28 : 0.36, body)
        if (hit && (Math.abs(machine.speed) > 0.15 || !k.knocked)) {
          const { x: nx, z: nz } = hit
          const push = Math.max(3.6, Math.abs(machine.speed) * 1.45)
          k.vx = nx * push
          k.vz = nz * push
          k.fallDir = Math.atan2(nx, nz)
          if (!k.knocked) {
            k.knocked = true
            k.resetTimer = 14
            onEffect({ type: 'sound', sound: 'bonk' })
            const groupItems = knockables.filter(item => item.group === k.group)
            const down = groupItems.filter(item => item.knocked).length
            if (down === groupItems.length && groupItems.length >= 3) {
              groupResetTimers.set(k.group, 3.6)
              onEffect({ type: 'sound', sound: 'strike' })
              onEffect({ type: 'celebrate', spot: { x: k.x, z: k.z } })
              discover('knockables', `Strike! All ${groupItems.length} Down!`, 'sparkle', { x: k.x, z: k.z })
            } else if (!discoveries.has('knockables')) {
              discover('knockables', k.kind === 'barrel' ? 'Barrel Bonk!' : `Cone Knockdown (${down}/${groupItems.length})`, 'sparkle', { x: k.x, z: k.z })
            }
          }
        }
      }
    }
    // Auto-reset bowling sets after a strike celebration
    for (const [group, timer] of groupResetTimers.entries()) {
      if (timer - dt <= 0) {
        groupResetTimers.delete(group)
        for (const k of knockables) {
          if (k.group !== group) continue
          k.x = k.homeX
          k.z = k.homeZ
          k.vx = k.vz = 0
          k.knocked = false
          k.tilt = 0
          k.resetTimer = 0
        }
      } else {
        groupResetTimers.set(group, timer - dt)
      }
    }

    // 8. Pushable Rolling Toys (beach ball, hay bales, cable spool, snowball)
    const toyDrag = Math.exp(-1.55 * dt)
    for (const t of toys) {
      t.bumpCooldown = Math.max(0, t.bumpCooldown - dt)
      const prevX = t.x, prevZ = t.z
      t.vx *= toyDrag
      t.vz *= toyDrag
      const nextX = t.x + t.vx * dt
      const nextZ = t.z + t.vz * dt
      if (inDistrict(levelId, nextX, nextZ)) {
        t.x = nextX
        t.z = nextZ
      } else {
        if (inDistrict(levelId, nextX, t.z)) {
          t.x = nextX
          t.vz = -t.vz * 0.55
        } else if (inDistrict(levelId, t.x, nextZ)) {
          t.z = nextZ
          t.vx = -t.vx * 0.55
        } else {
          t.vx = -t.vx * 0.55
          t.vz = -t.vz * 0.55
        }
      }
      t.ground = heightAt(t.x, t.z)
      for (const body of machines) {
        const hit = sphereContact(t.x, t.ground + t.radius, t.z, t.radius, body)
        if (!hit) continue
        const pushedX = t.x + hit.x * hit.depth, pushedZ = t.z + hit.z * hit.depth
        if (inDistrict(levelId, pushedX, pushedZ)) {
          t.x = pushedX
          t.z = pushedZ
        }
        const approach = pushToy(t, hit, body)
        if (approach > 1.0 && t.bumpCooldown <= 0) {
          t.bumpCooldown = 0.45
          onEffect({ type: 'sound', sound: t.kind === 'ball' ? 'kick' : 'bonk' })
          if (t.kind === 'snowball') {
            onEffect({ type: 'splash', spot: { x: t.x, z: t.z }, color: '#ffffff', count: 10, power: 0.9 })
          }
          if (!discoveries.has(t.id)) {
            discover(t.id, `${t.label}!`, 'sparkle', { x: t.x, z: t.z })
          }
        }
      }
      const dx = t.x - prevX, dz = t.z - prevZ
      if (t.kind === 'hay' || t.kind === 'spool') {
        // Keep both rims on the ground. A sideways push slews the axle
        // towards the new heading, while reversing just unwinds the roll.
        if (dx || dz) {
          const s = Math.sin(t.heading), c = Math.cos(t.heading)
          const along = dx * s + dz * c, across = dx * c - dz * s
          const turn = Math.atan2(along < 0 ? -across : across, Math.abs(along))
          const limit = Math.hypot(dx, dz) / t.radius
          t.heading += Math.max(-limit, Math.min(limit, turn))
          t.rollX += (dx * Math.sin(t.heading) + dz * Math.cos(t.heading)) / t.radius
        }
      } else {
        t.rollX += dz / t.radius
        t.rollZ -= dx / t.radius
      }
    }

    // 9. Proximity-reactive landmarks (all local landmarks react when driven up to!)
    for (const l of landmarks) {
      l.excited = Math.max(0, l.excited - dt)
      l.cooldown = Math.max(0, l.cooldown - dt)
      l.phase += dt
      if (['frogs', 'pigeons', 'snowman', 'carousel', 'fountain', 'gazebo', 'firestation'].includes(l.kind)) {
        const triggerDist = l.radius + (['carousel', 'fountain', 'gazebo', 'firestation'].includes(l.kind) ? 2.6 : 0.4)
        if (dist(v.x, v.z, l.x, l.z) < triggerDist && Math.abs(v.speed) > 0.2 && l.cooldown <= 0) {
          exciteLandmark(l, 'proximity')
        }
      }
    }
  }

  function getExplorerItems() {
    const items = []
    for (const w of washes) items.push({ key: w.id, label: w.label, icon: 'wash', x: w.x, z: w.z, yaw: w.yaw, discovered: discoveries.has(w.id) })
    for (const s of scales) items.push({ key: s.id, label: s.label, icon: 'scale', x: s.x, z: s.z, yaw: s.yaw, discovered: discoveries.has(s.id) })
    for (const x of xylophones) {
      // Aim slightly past the far end of the musical strip so auto-drive plays across the keys!
      const s = Math.sin(x.yaw), c = Math.cos(x.yaw)
      const tx = x.x + s * 3.1, tz = x.z + c * 3.1
      const ok = inDistrict(levelId, tx, tz)
      items.push({ key: x.id, label: x.label, icon: 'music', x: ok ? tx : x.x, z: ok ? tz : x.z, yaw: x.yaw, discovered: discoveries.has(x.id) })
    }
    for (const g of gates) items.push({ key: g.id, label: g.label, icon: 'gate', x: g.x, z: g.z, yaw: g.yaw, discovered: discoveries.has(g.id) })
    if (puddles.length) {
      const p = puddles[0]
      items.push({ key: 'puddles', label: p.label, icon: 'splash', x: p.x, z: p.z, discovered: discoveries.has('puddles') })
    }
    for (const a of arches) {
      // Aim slightly past the arch so auto-drive clears the ramp / rings the cowbells cleanly.
      const s = Math.sin(a.yaw), c = Math.cos(a.yaw)
      const tx = a.x + s * 2.4, tz = a.z + c * 2.4
      const ok = inDistrict(levelId, tx, tz)
      items.push({ key: a.id, label: a.label, icon: a.kind === 'cowbell' ? 'bell' : a.kind, x: ok ? tx : a.x, z: ok ? tz : a.z, yaw: a.yaw, discovered: discoveries.has(a.id) })
    }
    if (knockables.length) {
      const k = knockables[0]
      items.push({ key: 'knockables', label: k.kind === 'barrel' ? 'Barrel Bonk' : 'Cone Bowling', icon: k.kind, x: k.homeX, z: k.homeZ, discovered: discoveries.has('knockables') })
    }
    for (const t of toys) items.push({ key: t.id, label: t.label, icon: t.kind, x: t.x, z: t.z, discovered: discoveries.has(t.id) })
    const seenLandmark = new Set()
    for (const l of landmarks) {
      if (seenLandmark.has(l.kind)) continue
      seenLandmark.add(l.kind)
      const isRemote = ['lighthouse', 'radar', 'tram', 'seagulls'].includes(l.kind)
      const visitX = l.kind === 'carousel' ? l.x - 5.4
        : l.kind === 'fountain' ? l.x - 5.6
        : l.kind === 'snowman' ? l.x + 3.2
        : l.kind === 'gazebo' ? l.x - 4.4
        : l.kind === 'firestation' ? l.x + 4.8
        : l.x
      const visitZ = l.kind === 'fountain' ? l.z : l.z
      items.push({
        key: l.kind,
        landmarkId: l.id,
        label: l.label,
        icon: l.kind,
        x: visitX,
        z: visitZ,
        remote: isRemote,
        discovered: discoveries.has(l.kind),
      })
    }
    return items
  }

  return {
    levelId,
    state: {
      washes,
      scales,
      xylophones,
      gates,
      puddles,
      arches,
      knockables,
      toys,
      landmarks,
      hornWaves,
      echoFlashes,
      discoveries,
      totalDiscoveries,
    },
    get boostActive() {
      return boostTimer > 0
    },
    tick,
    triggerHorn,
    triggerLandmark,
    groundHeight,
    resetProps,
    getExplorerItems,
    getSummary: () => ({ found: discoveries.size, total: totalDiscoveries }),
  }
}
