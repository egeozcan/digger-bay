import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createVehicle } from './vehicles.js'
import { captureCabReflection, loadVehicleTextures } from './vehicle-materials.js'
import { createChaseCamera } from './chase-camera.js'
import { hitGround, vehicleGroundPose } from './worksite-geometry.js'
import { createWorld } from './world.js'
import { createHUD } from './hud.js'
import { createYardRenderer } from './render.js'
import { createSound } from './sound.js'
import { outingPose, outingView } from './outing-motion.js'
import { bagInterval, dropDuration, goalLine, kickContact, strikeContact, timedOuting } from './outings.js'
import { createGame, sites, vehicles } from './game.js'
import { contactShadow, createMarker, createParticles, createPlayTrail, createTrackMarks, lightScene } from './presentation.js'

const canvas = document.querySelector('#world')
let renderer
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
} catch {
  const panel = document.createElement('main')
  panel.style.cssText =
    'position:fixed;inset:0;display:grid;place-content:center;justify-items:center;gap:12px;color:#213b42;font:600 16px system-ui;text-align:center;padding:20px'
  panel.innerHTML =
    '<h1>Digger Bay</h1><p>This playground needs WebGL. Turn on graphics acceleration in your browser and try again.</p><button type="button">Try again</button>'
  panel.querySelector('button').onclick = () => location.reload()
  document.body.append(panel)
}
if (renderer) start()

function start() {
  loadVehicleTextures()
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(42, 1, 0.13, 380)
  const studio = new RoomEnvironment()
  const generator = new THREE.PMREMGenerator(renderer)
  const env = generator.fromScene(studio, 0.04, 0.1, 100, { size: 64 })
  scene.environment = env.texture
  scene.environmentIntensity = 0.35
  generator.dispose()
  studio.dispose()
  const lights = lightScene(scene)
  const world = createWorld(scene)
  const chase = createChaseCamera(camera, world.cameraObstacles)
  const rigs = Object.fromEntries(vehicles.map((t) => [t, createVehicle(t)]))
  const sound = createSound()
  const bests = {}
  let muted = false
  let savedLevel = 'sandpit'
  try {
    for (const id of ['sandpit','pond','road','depot','bridge','free']) {
      const value = localStorage.getItem('digger-bay-best-' + id)
      if (value !== null && Number.isFinite(+value) && +value >= 0) bests[id] = +value
    }
    muted = localStorage.getItem('digger-bay-sound') === 'off'
    savedLevel = localStorage.getItem('digger-bay-level') || 'sandpit'
  } catch {
    /* Optional preference storage. */
  }
  sound.setMuted(muted)
  const particles = createParticles(scene, world.groundHeight, rigs.excavator.parts, rigs.truck.parts)
  const trail = createPlayTrail(scene)
  const mark = createMarker(scene)
  const tracks = createTrackMarks(scene)
  const keys = new Set()
  const joy = new THREE.Vector2()
  let hud
  let pointer = null
  let windowFocused = true
  let gamePaused = false
  let pendingTerrain
  function syncSound() {
    sound.setPaused(gamePaused || document.hidden || !windowFocused)
  }
  const game = createGame(
    {
      levelStart(id) {
        releasePointer()
        chase.recenter()
        keys.clear()
        joy.set(0, 0)
        hud?.release()
        sound.drive(0)
        sound.tool(undefined, 0)
        tracks.reset()
        particles.reset()
        pendingTerrain = null
        world.resetWorksite(id)
        try {
          localStorage.setItem('digger-bay-level', id)
        } catch {
          /* Optional preference storage. */
        }
      },
      change(state) {
        if (gamePaused !== state.paused) {
          gamePaused = state.paused
          syncSound()
        }
        world.setProject(state.levelId, state.builtSteps, state.complete, sites)
        hud?.setState({ ...state, muted, outingBest: bests[state.levelId] })
      },
      outingEffect(name, run) {
        sound.effect(name)
        if (name === 'finish') {
          const best = bests[run.id]
          if (best == null || (timedOuting(run.id) ? run.score < best : run.score > best)) {
            bests[run.id] = run.score
            try { localStorage.setItem('digger-bay-best-' + run.id, String(run.score)) } catch { /* Optional storage. */ }
          }
        }
        const cab = game.fleet[game.active]
        if (name === 'toot') {
          sound.horn(cab.type)
          if (run.id === 'pond') sound.effect('quack')
        }
        if (name === 'bag') {
          sound.marimba(run.unloaded - 1)
          particles.celebrate({ x: 10.9, y: 1.15, z: 17.3 }, 9)
        }
        if (name === 'boost') particles.splash(cab, '#ffcb38', 19, 1.18)
        if (name === 'kick') particles.splash(game.ball, '#ffe965', 12, 0.84)
        if (name === 'hitch') particles.splash(run.followers.at(-1), '#ffdf46')
        if (name === 'place') particles.celebrate({ x: (0.5 - run.lastSwing) * 13.5, z: 20.7, y: 1.2 })
        if (name === 'bell') particles.celebrate({ x: -26, y: 5.2, z: 3.5 }, 52)
        if (name === 'checkpoint') particles.celebrate({ ...cab, y: 2.8 }, 42)
        if (name === 'goal' || name === 'finish') {
          const focus = {
            pond: { x: 5, z: 21.7, y: 1.35 },
            bridge: { x: 0, z: 20.7, y: 2 },
            sandpit: { x: -26, z: 3.5, y: 3.8 },
            depot: { x: 11, z: 17.3, y: 1.3 },
            road: { x: 0, z: -17, y: 2.55 },
            free: { x: 0, z: goalLine, y: 1.75 },
          }[run.id]
          for (const sign of [-1, 1]) particles.celebrate({ ...focus, x: focus.x + sign * 2.2 }, 55)
        }
      },
      select() {
        chase.recenter()
        sound.effect('select')
        clearInput()
      },
      sand(terrain, spot) {
        pendingTerrain = terrain
        if (spot) tracks.clearHole(spot)
      },
      dig(spot) {
        world.setDig(spot.depth, spot.x, spot.z)
        tracks.clearHole(spot)
      },
      cargo(items) {
        world.setCargo(items)
      },
      interactions(instance) {
        world.setInteractions(instance)
      },
      interactionEffect(ev) {
        if (ev.type === 'sound') sound.effect(ev.sound)
        else if (ev.type === 'marimba') sound.marimba(ev.note)
        else if (ev.type === 'echoHorn') sound.echoHorn(ev.vehicleType)
        else if (ev.type === 'splash') particles.splash(ev.spot, ev.color, ev.count, ev.power)
        else if (ev.type === 'celebrate') particles.celebrate(ev.spot)
        else if (ev.type === 'toast') hud?.showDiscovery(ev)
      },
      contact(action, spot) {
        sound.effect(action)
        if (action === 'bank' || action === 'tip') tracks.clearHole(spot)
        if (action === 'grade') {
          particles.celebrate(spot)
          if (game.getState().levelId !== 'free') hud.celebrate()
        }
      },
      finish(id) {
        sound.effect('finish')
        if (id === 'pond' || id === 'bridge' || id === 'depot') {
          particles.celebrate(game.resultFocus)
          hud.celebrate()
        }
      },
    },
    savedLevel,
  )

  function work(which) {
    sound.wake()
    const state = game.getState()
    if (state.outing) { game.action(which); return }
    if (state.canAct) {
      joy.set(0, 0)
      keys.clear()
      hud.release()
      sound.effect('start')
      game.action(which)
    }
  }
  function select(type) {
    sound.wake()
    game.select(type)
  }
  function toggleSound() {
    sound.wake()
    muted = !muted
    sound.setMuted(muted)
    try {
      localStorage.setItem('digger-bay-sound', muted ? 'off' : 'on')
    } catch {
      /* Play without persistence. */
    }
    hud.setState({ muted })
    if (!muted) sound.effect('select')
  }
  function pause() {
    sound.wake()
    const paused = !game.getState().paused
    clearInput()
    game.setPaused(paused)
  }
  hud = createHUD({
    onAction: work,
    onWinch: x => game.steering(x, 0),
    onOuting(id) {
      sound.wake()
      clearInput()
      if (id) {
        const state = game.getState()
        if (state.levelId !== id) game.startLevel(id)
        else game.setPaused(false)
      }
      game.startOuting()
      sound.effect('select')
    },
    onEndOuting() {
      clearInput()
      game.endOuting()
    },
    onLevel(id) {
      sound.wake()
      game.startLevel(id)
      sound.effect('select')
    },
    onResetVehicles() {
      clearInput()
      game.resetVehicles()
      chase.recenter()
    },
    onResetWorld: game.resetWorld,
    onSelect: select,
    onSound: toggleSound,
    onHorn() {
      sound.wake()
      sound.horn(game.active)
      game.honk()
    },
    onBeacon: game.toggleBeacon,
    onVisitAttraction(item) {
      sound.wake()
      if (item.remote && item.landmarkId) {
        sound.horn(game.active)
        game.interactLandmark(item.landmarkId)
        return
      }
      clearInput()
      sound.effect('select')
      // Try exact destination, or fallback to a nearby offset if a fixture/vehicle is on that spot
      if (!game.goTo(item.x, item.z, item.yaw)) {
        for (const [dx, dz] of [[2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5], [3.8, 2], [-3.8, -2]]) {
          if (game.goTo(item.x + dx, item.z + dz)) break
        }
      }
    },
    onPause: pause,
    onMove(x, y) {
      if (x || y) sound.wake()
      joy.set(x, y)
      readInput()
    },
  })
  hud.setState({ ...game.getState(), muted, outingBest: bests[game.getState().levelId] })

  for (const type of vehicles) {
    const rig = rigs[type]
    scene.add(rig.root)
    const soft = contactShadow(type === 'truck' ? 3.5 : 3.85, type === 'truck' ? 6.0 : 4.9)
    rig.root.add(soft)
  }

  const yardRenderer = createYardRenderer(renderer, scene, camera)
  let quality = 1,
    redraw = true
  function resize() {
    const w = window.innerWidth,
      h = window.innerHeight
    chase.resize(w / h)
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.65, Math.sqrt(3200000 / (w * h))) * quality
    renderer.setPixelRatio(pixelRatio)
    renderer.setSize(w, h, false)
    yardRenderer.resize(canvas.width, canvas.height, quality)
    redraw = true
  }
  resize()
  window.addEventListener('resize', resize)
  function moveCamera(dt, marker) {
    const v = game.fleet[game.active]
    const view = outingView(game.outing, v, camera.aspect)
    chase.update(v, dt, rigs[game.active].root.position.y, game.fleet,
      view || game.resultFocus, pointer?.dragging, marker)
  }
  moveCamera(0, game.marker())

  function readInput() {
    const x =
      joy.x +
      Number(keys.has('ArrowRight') || keys.has('KeyD')) -
      Number(keys.has('ArrowLeft') || keys.has('KeyA'))
    const y =
      joy.y +
      Number(keys.has('ArrowUp') || keys.has('KeyW')) -
      Number(keys.has('ArrowDown') || keys.has('KeyS'))
    game.steering(x, y)
  }
  function clearInput() {
    releasePointer()
    keys.clear()
    joy.set(0, 0)
    hud?.release()
    game.steering(0, 0)
  }
  const driving = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD'])
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault()
      if (!e.repeat) pause()
      return
    }
    if (game.getState().paused) return
    if (driving.has(e.code)) {
      e.preventDefault()
      sound.wake()
      keys.add(e.code)
      readInput()
    } else if (e.code === 'Space') {
      if (e.target.closest?.('.vehicle-signals button:focus-visible, .empty-bucket:focus-visible, .outing-panel button:focus-visible, .outing-launch:focus-visible')) return
      e.preventDefault()
      if (!e.repeat) work()
    } else if (e.code === 'KeyH' && !e.repeat) {
      sound.wake()
      sound.horn(game.active)
      game.honk()
    } else if (e.code === 'KeyB' && !e.repeat) {
      sound.wake()
      game.toggleBeacon()
    } else if (/^Digit[1-5]$/.test(e.code) && !e.repeat) select(vehicles[Number(e.code[5]) - 1])
  })
  window.addEventListener('keyup', (e) => {
    if (driving.has(e.code)) {
      keys.delete(e.code)
      readInput()
    }
  })
  window.addEventListener('blur', () => {
    windowFocused = false
    clearInput()
    syncSound()
  })
  window.addEventListener('focus', () => {
    windowFocused = true
    syncSound()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInput()
    syncSound()
  })

  const ray = new THREE.Raycaster()
  const groundHit = new THREE.Vector3()
  const goal = new THREE.Plane(new THREE.Vector3(0, 0, 1), -goalLine)
  function releasePointer() {
    if (!pointer) return
    const { id } = pointer
    pointer = null
    canvas.classList.remove('orbiting')
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (pointer || e.button !== 0 || gamePaused) return
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false }
    canvas.setPointerCapture(e.pointerId)
  })
  function movePointer(e) {
    if (pointer?.id !== e.pointerId) return
    const dx = e.clientX - pointer.x
    const dy = e.clientY - pointer.y
    if (!pointer.dragging) {
      const slop = e.pointerType === 'touch' ? 12 : 5
      if (Math.hypot(dx, dy) <= slop) return
      pointer.dragging = true
      canvas.classList.add('orbiting')
    }
    const scale = Math.PI * 1.5 / Math.min(canvas.clientWidth, canvas.clientHeight)
    chase.orbit(-dx * scale, dy * scale * 0.55)
    pointer.x = e.clientX
    pointer.y = e.clientY
  }
  canvas.addEventListener('pointermove', movePointer)
  for (const event of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, (e) => {
      if (pointer?.id === e.pointerId) releasePointer()
    })
  }
  canvas.addEventListener('pointerup', (e) => {
    if (pointer?.id !== e.pointerId) return
    movePointer(e)
    const { dragging } = pointer
    releasePointer()
    if (dragging || gamePaused) return
    sound.wake()
    ray.setFromCamera(
      new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2),
      camera,
    )
    const hits = ray.intersectObjects(
      vehicles.map((t) => rigs[t].root),
      true,
    )
    const hit = hits.find(({ object }) => {
      if (!object.isMesh || !object.material.depthWrite) return false
      for (let node = object; node; node = node.parent) if (!node.visible) return false
      return true
    })
    const outing = game.outing
    if (outing?.done) {
      let toy = world.hitOuting(ray)?.object
      while (toy && toy.userData.playmate === undefined) toy = toy.parent
      if (toy) work({ playmate: toy.userData.playmate })
      return
    }
    if (outing) {
      // The object itself is an action button too. A wide tap area around
      // the illustrated finger covers small or partly obscured toys.
      if (outing.shot || outing.hold) return
      if (outing.id === 'free' && outing.ready && ray.ray.intersectPlane(goal, groundHit) &&
          Math.abs(groundHit.x) <= 3.8 && groundHit.y >= -0.5 && groundHit.y < 3.6) {
        work({ aim: groundHit.x })
        return
      }
      const object = world.hitOuting(ray)
      if (outing.ready && (object || hit || outing.id === 'bridge' || outing.id === 'sandpit')) {
        work()
        return
      }
      if ((outing.guided && hit) || (outing.id === 'road' && outing.arrived && object)) {
        work()
        return
      }
    }
    if (!outing && !game.getState().busy) {
      const landmark = world.hitOuting(ray)
      if (landmark && (!hit || landmark.distance < hit.distance)) {
        clearInput()
        game.startOuting()
        sound.effect('select')
        return
      }
    }
    const interactive = !outing && world.hitInteractive(ray)
    if (interactive && (!hit || interactive.distance < hit.distance)) {
      if (game.interactLandmark(interactive.id)) return
    }
    if (hit) {
      let target = hit.object
      while (target && !vehicles.some((t) => rigs[t].root === target)) target = target.parent
      const type = vehicles.find((t) => rigs[t].root === target)
      if (type) {
        if (type !== game.active) select(type)
        return
      }
    }
    if (
      hitGround(ray.ray, world.groundHeight, groundHit) &&
      game.canDriveTo(groundHit.x, groundHit.z)
    ) {
      const marker = game.marker()
      if (marker && Math.hypot(groundHit.x - marker.x, groundHit.z - marker.z) < 1.6) {
        game.goTo(marker.x, marker.z)
      } else game.goTo(groundHit.x, groundHit.z)
    }
  })

  const cab = new THREE.Vector3()
  const bearing = new THREE.Vector3()
  function updateArrow() {
    const destination = game.direction
    if (!destination) return
    const v = game.fleet[game.active]
    camera.updateMatrixWorld()
    cab.copy(rigs[game.active].root.position).project(camera)
    bearing.set(destination.x - v.x, 0, destination.z - v.z).transformDirection(camera.matrixWorldInverse)
    const angle = Math.atan2(bearing.x, bearing.y)
    const offset = THREE.MathUtils.clamp(innerHeight * 0.13, 45, 98)
    const x = (1 + cab.x) * innerWidth / 2 + offset * Math.sin(angle)
    const y = (1 - cab.y) * innerHeight / 2 - offset * Math.cos(angle)
    hud.pointArrow(
      THREE.MathUtils.clamp(x, 28, innerWidth - 28),
      THREE.MathUtils.clamp(y, innerHeight * 0.23, innerHeight * 0.75),
      angle,
    )
  }

  let reflectedLevel
  const previousYaw = {}
  let lastTime,
    time = 0,
    seconds = 0,
    frames = 0
  renderer.setAnimationLoop((stamp) => {
    const elapsed = lastTime === undefined ? 0 : (stamp - lastTime) * 0.001
    lastTime = stamp
    if (document.hidden) return
    const dt = Math.min(0.085, elapsed)
    const { paused, levelId } = game.getState()
    if (paused && !redraw) return
    if (!paused) {
      time += dt
      for (const type of vehicles) previousYaw[type] = game.fleet[type].yaw
      // Substeps keep driving and animation contact stable on slower GPUs.
      let remaining = dt
      while (remaining > 0) {
        const step = Math.min(1 / 45, remaining)
        game.tick(step)
        remaining -= step
      }
      if (pendingTerrain) {
        world.setSandboxSand(pendingTerrain)
        pendingTerrain = null
      }
      for (const type of vehicles) {
        const rig = rigs[type],
          v = game.fleet[type]
        const ground = vehicleGroundPose(v, world.groundHeight)
        const echoLeft = game.interactions?.state.echoFlashes.get(type) ?? 0
        const echoHop = echoLeft > 0.7 ? Math.sin(((echoLeft - 0.7) / 0.7) * Math.PI) * 0.14 : 0
        rig.root.position.set(v.x, ground.height + echoHop, v.z)
        const playPose = type === game.active ? outingPose(game.outing, v) : null
        const oldForward = rig.root.userData.forward ?? 0
        const forward = rig.root.userData.forward = playPose?.forward ?? 0
        rig.root.position.x += forward * Math.sin(v.yaw)
        rig.root.position.z += forward * Math.cos(v.yaw)
        rig.root.rotation.set(ground.pitch, v.yaw, ground.roll, 'YXZ')
        tracks.stamp(v, game.onSand)
        const work = type === game.active ? game.work : null
        const yawChange = v.yaw - previousYaw[type]
        rig.update({
          time,
          motion: (v.speed + (dt && playPose ? (forward - oldForward) / dt : 0)) / 5,
          turnRate: dt > 0 ? Math.atan2(Math.sin(yawChange), Math.cos(yawChange)) / dt : 0,
          beaconOn: v.beaconOn || (type === game.active && game.outing?.toot > 0) || Boolean(game.interactions?.state.echoFlashes.has(type)),
          phase: work?.job.phase || work?.job.action || 'idle',
          progress: work?.progress || 0,
          retreat: !!work?.job.retreat,
          loaded: v.loaded,
          cargoKind: v.cargoKind,
          spanHalfWidth: game.spanHalfWidth,
          bucketLift: playPose ? 0 : v.bucketLift,
          toolYaw: work?.toolYaw,
          toolReach: work?.toolReach,
          digDepth: work?.digDepth || 0,
          ...playPose,
          yaw: v.yaw,
          baseY: (work?.target.y ?? 0) - (levelId === 'free' ? rig.root.position.y : 0),
        })
      }
      world.update(dt, time, game.ball, game.outingScene)
      if (reflectedLevel !== levelId) {
        const eye = rigs[game.active].root.position.clone()
        eye.y += 2.1
        for (const rig of Object.values(rigs)) rig.root.visible = false
        captureCabReflection(renderer, scene, eye)
        for (const rig of Object.values(rigs)) rig.root.visible = true
        reflectedLevel = levelId
      }
      const marker = game.marker()
      if (marker?.parking) marker.y += world.groundHeight(marker.x, marker.z)
      mark(marker, time)
      trail(game.outing, game.fleet[game.active], game.ball, dt)
      particles.tick(dt, game.work, game.grains)
      sound.drive(Math.abs(game.fleet[game.active].speed) / 5, game.active)
      const run = game.outing
      if (run?.id === 'depot' && run.done && run.unloadTime < 6 * bagInterval) {
        sound.tool('pickup', (run.unloadTime / bagInterval) % 1)
      } else if (run?.id === 'bridge' && run.hold) {
        sound.tool('hoist', run.actionTime / dropDuration)
      } else if (run?.id === 'bridge' && !run.done && Math.abs(run.velocity) > 0.035) {
        sound.tool('hoist', Math.min(0.75, Math.abs(run.velocity) + 0.1))
      } else if (run?.shot && run.shot.age < 2 * kickContact && game.active === 'excavator') {
        sound.tool('dig', run.shot.age / (2 * kickContact))
      } else if (run?.hold && run.useBucket && run.actionTime < 2 * strikeContact) {
        sound.tool('dig', run.actionTime / (2 * strikeContact))
      } else sound.tool(game.work?.job.action, game.work?.progress || 0)
      moveCamera(dt, marker)
      lights.update(game.fleet[game.active].x, game.fleet[game.active].z)
      camera.updateMatrixWorld()
      hud.updateOuting(game.fleet[game.active], camera, game.ball)
      updateArrow()
    }
    yardRenderer.render()
    redraw = false
    if (elapsed < 1 && !paused) {
      seconds += elapsed
      frames++
      if (seconds > 3.5) {
        const fps = frames / seconds
        const next =
          fps < 33 ? Math.max(0.72, quality - 0.12) : fps > 56 ? Math.min(1, quality + 0.06) : quality
        if (next !== quality) {
          quality = next
          resize()
        }
        seconds = 0
        frames = 0
      }
    }
  })
}
