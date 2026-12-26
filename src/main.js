import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createVehicle } from './vehicles.js'
import { captureCabReflection, loadVehicleTextures } from './vehicle-materials.js'
import { createChaseCamera } from './chase-camera.js'
import { createWalkerFigure } from './walker-figure.js'
import { hitGround, vehicleGroundPose } from './worksite-geometry.js'
import { preparePropTextures } from './prop-material.js'
import { createWorld } from './world.js'
import { createHUD } from './hud.js'
import { spaceFocusSelector } from './outing-hud.js'
import { createRenderQuality, createYardRenderer } from './render.js'
import { outingPose, outingView } from './outing-motion.js'
import { bagInterval, dropDuration, goalLine, kickContact, outings, strikeContact, timedOuting } from './outings.js'
import { doorFocus, pad } from './crew-site.js'
import { createGame, sites, vehicles } from './game.js'
import { createPrintPictures } from './roller-art.js'
import { createSurprisePictures } from './surprise-pictures.js'
import { contactShadow, createMarker, createParticles, createPlayTrail, createTrackMarks, lightScene } from './presentation.js'

const canvas = document.querySelector('#world')

export async function start(initialLevel, sound, menu) {
  const propsReady = preparePropTextures()
  const touch = matchMedia('(any-pointer: coarse)').matches
  const quality = createRenderQuality(touch)
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  loadVehicleTextures()
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(42, 1, 0.13, 380)
  const studio = new RoomEnvironment()
  const generator = new THREE.PMREMGenerator(renderer)
  const env = generator.fromScene(studio, 0.04, 0.1, 100, { size: 64 })
  scene.environment = env.texture
  scene.environmentIntensity = 0.35
  generator.dispose()
  studio.dispose()
  const lights = lightScene(scene, touch ? 1536 : 2048)
  const world = createWorld(scene, undefined, initialLevel)
  const rigs = Object.fromEntries(vehicles.map((t) => [t, createVehicle(t)]))
  const chase = createChaseCamera(camera, world.cameraObstacles, rigs.crane.parts.boomTip)
  const bests = {}
  try {
    for (const id of ['sandpit','pond','road','depot','bridge','firehouse','free']) {
      const value = localStorage.getItem('digger-bay-best-' + id)
      if (value !== null && Number.isFinite(+value) && +value >= 0) bests[id] = +value
    }
  } catch {
    /* Optional preference storage. */
  }
  const particles = createParticles(scene, world.groundHeight, rigs.excavator.parts, rigs.truck.parts)
  const trail = createPlayTrail(scene)
  const mark = createMarker(scene)
  const tracks = createTrackMarks(scene)
  let printPictures
  const keys = new Set()
  const joy = new THREE.Vector2()
  let hud
  let pointer = null
  let windowFocused = true
  let gamePaused = false
  let inWorkshop = false
  let puzzleOpen = false
  let pendingTerrain
  let pictures
  const memory = {}
  try { memory.constellation = localStorage.getItem('digger-bay-constellation') === 'yes' } catch { /* Optional storage. */ }
  let lastTime, lastShadow = -Infinity
  function syncSound() {
    sound.setPaused(gamePaused || inWorkshop || document.hidden || !windowFocused)
  }
  function syncPlayback() {
    lastTime = undefined
    quality.reset()
    renderer.setAnimationLoop(gamePaused || inWorkshop || document.hidden ? null : frame)
    syncSound()
  }
  const game = createGame(
    {
      levelStart(id) {
        lastShadow = -Infinity
        lastTime = undefined
        quality.reset()
        releasePointer()
        chase.recenter()
        keys.clear()
        joy.set(0, 0)
        hud?.release()
        hud?.resetWorkshop()
        sound.drive(0)
        sound.tool(undefined, 0)
        tracks.reset()
        particles.reset()
        pendingTerrain = null
        world.resetWorksite(id)
        pictures?.enter(id)
      },
      change(state) {
        if (state.puzzle && !puzzleOpen) clearInput()
        puzzleOpen = Boolean(state.puzzle)
        if (gamePaused !== state.paused) {
          gamePaused = state.paused
          syncPlayback()
        }
        world.setProject(state.levelId, state.builtSteps, state.complete, sites, { stage: state.stage })
        hud?.setState({ ...state, outingBest: bests[state.levelId] })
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
        if (name === 'spray') {
          const basket = (run.done ? run.target : run.previousTarget)?.basket
          if (basket) particles.splash({ ...basket, y: 1.1 }, '#8fd8ff', 24, 1.1)
        }
        if (name === 'goal' || name === 'finish') {
          const focus = {
            pond: { x: 5, z: 21.7, y: 1.35 },
            bridge: { x: 0, z: 20.7, y: 2 },
            sandpit: { x: -26, z: 3.5, y: 3.8 },
            depot: { x: 11, z: 17.3, y: 1.3 },
            road: { x: 0, z: -17, y: 2.55 },
            free: { x: 0, z: goalLine, y: 1.75 },
            firehouse: { ...outings.firehouse.stops.at(-1).basket, y: 1.2 },
          }[run.id]
          for (const sign of [-1, 1]) particles.celebrate({ ...focus, x: focus.x + sign * 2.2 }, 55)
        }
      },
      firstCrossing: () => hud.hintHorn(),
      hop(boarded) {
        chase.recenter()
        clearInput()
        sound.effect(boarded ? 'start' : 'select')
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
        else if (ev.type === 'horn') sound.horn(ev.vehicleType)
        else if (ev.type === 'confetti') particles.celebrate(ev.spot, ev.count)
        else if (ev.type === 'cheer') hud?.celebrate()
        // A quarter-second wink hides a jump of the camera.
        else if (ev.type === 'blink') hud?.blink()
        else if (ev.type === 'remember') {
          try { localStorage.setItem('digger-bay-' + ev.key, 'yes') } catch { /* Optional storage. */ }
        }
      },
      contact(action, spot) {
        sound.effect(action)
        if (action === 'bank' || action === 'tip') tracks.clearHole(spot)
        if (action === 'grade') {
          particles.celebrate(spot)
          // The Fire Station's driveway is only the halfway point.
          if (game.levelId !== 'free' && game.levelId !== 'firehouse') hud.celebrate()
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
    initialLevel,
    { surprises: true, memory },
  )

  function work(which) {
    sound.wake()
    const state = game.getState()
    if (state.offered) {
      clearInput()
      sound.effect('start')
      game.action()
      return
    }
    if (state.onFoot) { game.hopOn(); return }
    if (state.outing) { game.action(which); return }
    if (state.complete && state.busy) { sound.effect('bell'); return }
    if (state.guidance === 'choose') return select(state.suggested)
    if (state.guidance === 'drive') {
      const ring = game.marker()
      if (ring && !state.drivingToRing) {
        clearInput()
        if (game.goTo(ring.x, ring.z)) sound.effect('select')
      }
      return
    }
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
  // Fire Station moments, fired on the game's own clock as it crosses each mark.
  let crewClock = 0
  function crewCues(crew) {
    const cue = (at, mark, fire) => {
      if (at != null && crewClock < at + mark && crew.clock >= at + mark) fire()
    }
    cue(crew.pourAt, 0, () => sound.effect('pour'))
    cue(crew.wallsAt, 0.05, () => {
      sound.effect('place')
      particles.splash({ x: pad.x, y: 0.4, z: pad.z }, '#e3cfa4', 30, 1.2)
    })
    cue(crew.finaleAt, 0, () => sound.effect('bell'))
    cue(crew.finaleAt, 0.6, () => sound.effect('bell'))
    cue(crew.finaleAt, 1.5, () => sound.effect('siren'))
    cue(crew.finaleAt, 3.2, () => {
      for (const sign of [-1, 1]) particles.celebrate({ ...doorFocus, x: doorFocus.x + sign * 2.2, y: 2.4 }, 55)
      hud.celebrate()
    })
    vehicles.forEach((type, i) => cue(crew.finaleAt, 3.6 + i * 0.28, () => sound.horn(type)))
    crewClock = crew.clock
  }
  function pause() {
    sound.wake()
    clearInput()
    game.setPaused(!gamePaused)
  }
  function toggleWalk() {
    sound.wake()
    if (game.walker) game.hopOn()
    else game.hopOff()
  }
  await propsReady
  hud = createHUD({
    onAction: work,
    onWorkshop(open) {
      clearInput()
      inWorkshop = open
      syncPlayback()
    },
    onAnswer(puzzle, choice) {
      sound.wake()
      const matched = game.answerPuzzle(puzzle, choice)
      if (matched !== undefined) sound.effect(matched ? 'checkpoint' : 'tap')
    },
    onWalk: toggleWalk,
    onWinch: x => game.steering(x, 0),
    onOuting(id) {
      sound.wake()
      clearInput()
      if (id) {
        if (game.levelId !== id) game.startLevel(id)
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
      game.setPaused(false)
      game.resetVehicles()
      chase.recenter()
    },
    onResetWorld: game.resetWorld,
    onSelect: select,
    menu,
    onHorn() {
      sound.wake()
      sound.horn(game.active)
      game.honk()
    },
    onBeacon: game.toggleBeacon,
    onRoller: game.toggleRoller,
    onNight() {
      sound.wake()
      if (gamePaused) game.setPaused(false)
      game.surprises.toggleNight()
    },
    onVisitSurprise(id) {
      sound.wake()
      clearInput()
      sound.effect('select')
      game.surprises.visit(id)
    },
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
  hud.setState({ ...game.getState(), outingBest: bests[game.levelId] })

  for (const type of vehicles) {
    const rig = rigs[type]
    scene.add(rig.root)
    const soft = contactShadow(type === 'truck' ? 3.5 : 3.85, type === 'truck' ? 6.0 : 4.9)
    rig.root.add(soft)
  }
  const figure = createWalkerFigure()
  figure.root.visible = false
  figure.root.add(contactShadow(0.9, 0.9))
  scene.add(figure.root)
  pictures = createSurprisePictures({ scene, camera, world, game, rigs, figure, lights, particles, renderer, touch })
  pictures.enter(game.levelId)
  function placeFigure(dt) {
    const w = game.walker
    figure.root.visible = Boolean(w)
    if (!w) return
    figure.root.position.set(w.x, world.groundHeight(w.x, w.z), w.z)
    const turned = Math.atan2(Math.sin(w.yaw - figure.root.rotation.y), Math.cos(w.yaw - figure.root.rotation.y))
    figure.root.rotation.y = w.yaw
    figure.update({ speed: w.speed, dt, time, hop: w.hop, turn: dt > 0 ? turned / dt : 0 })
  }

  const yardRenderer = createYardRenderer(renderer, scene, camera, touch)
  let width, height
  function resize() {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    const pixelRatio = quality.pixelRatio(w, h, window.devicePixelRatio || 1)
    if (w === width && h === height && renderer.getPixelRatio() === pixelRatio) return
    width = w
    height = h
    chase.resize(w / h)
    renderer.setDrawingBufferSize(w, h, pixelRatio)
    yardRenderer.resize(canvas.width, canvas.height, quality.scale)
    quality.reset()
    // Rotation while paused still needs one frame behind the menu.
    if (gamePaused) yardRenderer.render()
  }
  resize()
  new ResizeObserver(resize).observe(canvas)
  function moveCamera(dt, marker) {
    // The sky shot looks up, which the chase camera never does.
    const shot = game.surprises.shot
    if (shot) {
      camera.position.set(shot.x, shot.y, shot.z)
      const tilt = camera.aspect < 1 ? shot.tiltTall ?? shot.tilt : shot.tilt
      const flat = Math.cos(tilt)
      camera.lookAt(shot.x + Math.sin(shot.heading) * flat, shot.y + Math.sin(tilt), shot.z + Math.cos(shot.heading) * flat)
      return
    }
    const w = game.walker
    const v = w ?? game.fleet[game.active]
    const view = outingView(game.outing, v, camera.aspect)
    const ground = w ? world.groundHeight(w.x, w.z) : rigs[game.active].root.position.y
    const painting = height <= 400 && !w && !game.outing && !game.work && game.prints?.enabled(v.type)
    chase.update(v, dt, ground, game.fleet,
      view || game.resultFocus, pointer?.dragging, marker, painting)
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
    game.steering(x, y, chase.viewYaw())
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
    if (inWorkshop || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('.install-help[open]')) return
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault()
      if (!e.repeat) pause()
      return
    }
    if (gamePaused) return
    // The work shortcut must never activate a puzzle tile, even after Tab.
    if (puzzleOpen) {
      if (e.code === 'Space' || e.key === ' ' || (e.key === 'Enter' && e.repeat)) e.preventDefault()
      return
    }
    if (driving.has(e.code)) {
      e.preventDefault()
      sound.wake()
      keys.add(e.code)
      readInput()
    } else if (e.code === 'Space') {
      // Returning from pause or an outing, or choosing a vehicle, leaves focus
      // on that control. Space must still operate the next pictured action.
      if (e.target.matches?.(spaceFocusSelector)) return
      e.preventDefault()
      if (!e.repeat) work()
    } else if (e.code === 'KeyH' && !e.repeat) {
      sound.wake()
      sound.horn(game.active)
      game.honk()
    } else if ((e.code === 'KeyE' || e.code === 'KeyF') && !e.repeat) {
      toggleWalk()
    } else if (e.code === 'KeyB' && !e.repeat) {
      sound.wake()
      game.toggleBeacon()
    } else if (/^Digit[1-5]$/.test(e.code) && !e.repeat) select(vehicles[Number(e.code[5]) - 1])
  })
  window.addEventListener('keyup', (e) => {
    if (inWorkshop) return
    if (!gamePaused && puzzleOpen && (e.code === 'Space' || e.key === ' ')) e.preventDefault()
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
    syncPlayback()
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
    // Two fingers on the yard are neither a tap-to-drive nor a camera drag.
    // A second finger on a control still works independently.
    if (pointer && e.pointerType === 'touch') {
      releasePointer()
      return
    }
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
    const scale = Math.PI * 1.5 / Math.min(width, height)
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
      new THREE.Vector2((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2),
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
    if (game.surprises.holding) return
    const surprise = !game.outing && pictures.hit(ray)
    if (surprise && (!hit || surprise.distance < hit.distance) && game.surprises.tap(surprise.id, surprise.what)) return
    if (game.walker) {
      const interactive = world.hitInteractive(ray)
      if (interactive && (!hit || interactive.distance < hit.distance) && game.interactLandmark(interactive.id)) return
      let target = hit?.object
      while (target && !vehicles.some((t) => rigs[t].root === target)) target = target.parent
      const type = vehicles.find((t) => rigs[t].root === target)
      if (type) {
        if (!game.hopOn(type)) game.walkTo(game.fleet[type])
      } else if (hitGround(ray.ray, world.groundHeight, groundHit) && game.canDriveTo(groundHit.x, groundHit.z)) {
        game.walkTo({ x: groundHit.x, z: groundHit.z })
      }
      return
    }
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
    cab.copy(rigs[game.active].root.position).project(camera)
    bearing.set(destination.x - v.x, 0, destination.z - v.z).transformDirection(camera.matrixWorldInverse)
    const angle = Math.atan2(bearing.x, bearing.y)
    const offset = THREE.MathUtils.clamp(height * 0.13, 45, 98)
    const x = (1 + cab.x) * width / 2 + offset * Math.sin(angle)
    const y = (1 - cab.y) * height / 2 - offset * Math.cos(angle)
    hud.pointArrow(
      THREE.MathUtils.clamp(x, 28, width - 28),
      THREE.MathUtils.clamp(y, height * 0.23, height * 0.75),
      angle,
    )
  }

  let reflectedLevel
  const previousYaw = {}
  let time = 0
  function frame(stamp) {
    const elapsed = lastTime === undefined ? 0 : (stamp - lastTime) * 0.001
    lastTime = stamp
    if (quality.sample(elapsed)) resize()
    update(Math.min(0.085, elapsed))
    yardRenderer.render()
  }
  function update(dt) {
    const { levelId } = game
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
        driver: type === game.active && !game.walker,
        beaconOn: v.beaconOn || (type === game.active && game.outing?.toot > 0) || Boolean(game.interactions?.state.echoFlashes.has(type)),
        phase: work?.job.phase || work?.job.action || 'idle',
        progress: work?.progress || 0,
        retreat: !!work?.job.retreat,
        loaded: v.loaded,
        cargoKind: v.cargoKind,
        rigKind: work?.item?.kind ?? v.cargoKind ?? (levelId === 'firehouse' ? 'roof' : undefined),
        spanHalfWidth: game.spanHalfWidth,
        bucketLift: playPose ? 0 : v.bucketLift,
        toolYaw: work?.toolYaw,
        toolReach: work?.toolReach,
        digDepth: work?.digDepth || 0,
        ...playPose,
        yaw: v.yaw,
        baseY: (work?.target.y ?? 0) - (levelId === 'free' || levelId === 'firehouse' ? rig.root.position.y : 0),
      })
    }
    if (game.prints?.marks.length && !printPictures) printPictures = createPrintPictures(scene)
    printPictures?.(game.outing ? null : game.prints, camera)
    const crew = game.crew()
    world.setCrew(crew)
    crewCues(crew)
    world.update(dt, time, game.ball, game.outingScene)
    placeFigure(dt)
    pictures.update(dt, time)
    const focus = game.walker ?? game.fleet[game.active]
    lights.update(focus.x, focus.z)
    if (reflectedLevel !== levelId) {
      const eye = rigs[game.active].root.position.clone()
      eye.y += 2.1
      for (const rig of Object.values(rigs)) rig.root.visible = false
      // All six faces see the same scenery and can share one shadow map.
      renderer.shadowMap.needsUpdate = true
      // Taken by daylight even when the level starts at night: glass only
      // turns its reflections down after dark.
      pictures.daylight(() => captureCabReflection(renderer, scene, eye))
      for (const rig of Object.values(rigs)) rig.root.visible = true
      reflectedLevel = levelId
    }
    const marker = game.marker()
    if (marker?.parking) marker.y += world.groundHeight(marker.x, marker.z)
    mark(marker, time)
    trail(game.outing, game.fleet[game.active], game.ball, dt)
    particles.tick(dt, game.work, game.grains)
    sound.drive(game.walker ? 0 : Math.abs(game.fleet[game.active].speed) / 5, game.active)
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
    // Reuse shadows between refreshes on high-refresh touch screens.
    // Level changes always refresh immediately with the fleet visible.
    if (!touch || time - lastShadow >= 1 / 30 - 0.001) {
      renderer.shadowMap.needsUpdate = true
      lastShadow = time
    }
    camera.updateMatrixWorld()
    hud.updateOuting(game.fleet[game.active], camera, game.ball, width, height)
    updateArrow()
  }
  syncPlayback()
  if (import.meta.env.DEV) {
    // For screenshots and checks: jump ahead without drawing every frame.
    window.yard = {
      game, camera, scene, renderer, world, pictures, hud,
      skip(seconds) { for (let t = 0; t < seconds; t += 1 / 30) update(1 / 30) },
    }
  }
}
