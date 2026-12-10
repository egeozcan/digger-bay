import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createVehicle } from './vehicles.js'
import { createChaseCamera } from './chase-camera.js'
import { createWorld } from './world.js'
import { createHUD } from './hud.js'
import { createYardRenderer } from './render.js'
import { createSound } from './sound.js'
import { createGame, sites, vehicles } from './game.js'
import { contactShadow, createMarker, createParticles, createTrackMarks, lightScene } from './presentation.js'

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
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(42, 1, 0.13, 230)
  const studio = new RoomEnvironment()
  const generator = new THREE.PMREMGenerator(renderer)
  const env = generator.fromScene(studio, 0.04, 0.1, 100, { size: 64 })
  scene.environment = env.texture
  scene.environmentIntensity = 0.35
  generator.dispose()
  studio.dispose()
  lightScene(scene)
  const world = createWorld(scene)
  const chase = createChaseCamera(camera, world.cameraObstacles)
  const rigs = Object.fromEntries(vehicles.map((t) => [t, createVehicle(t)]))
  const sound = createSound()
  let muted = false
  let savedLevel = 'sandpit'
  try {
    muted = localStorage.getItem('digger-bay-sound') === 'off'
    savedLevel = localStorage.getItem('digger-bay-level') || 'sandpit'
  } catch {
    /* Optional preference storage. */
  }
  sound.setMuted(muted)
  const particles = createParticles(scene, world.groundHeight, rigs.excavator.parts, rigs.truck.parts)
  const mark = createMarker(scene)
  const tracks = createTrackMarks(scene)
  const keys = new Set()
  const joy = new THREE.Vector2()
  let hud
  let pointer = null
  let windowFocused = true
  let gamePaused = false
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
        hud?.setState({ ...state, muted })
      },
      select() {
        chase.recenter()
        sound.effect('select')
        clearInput()
      },
      sand(terrain, spot) {
        world.setSandboxSand(terrain)
        if (spot) tracks.clearHole(spot)
      },
      dig(spot) {
        world.setDig(spot.depth, spot.x, spot.z)
        tracks.clearHole(spot)
      },
      fill(state, spot) {
        // The visible piles form as the falling sand reaches them.
        if (state === 'flat') world.setFill(state, spot.x, spot.z)
      },
      cargo(items) {
        world.setCargo(items)
      },
      contact(action, spot) {
        sound.effect(action)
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
    if (game.getState().canAct) {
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
    },
    onBeacon: game.toggleBeacon,
    onPause: pause,
    onMove(x, y) {
      if (x || y) sound.wake()
      joy.set(x, y)
      readInput()
    },
  })
  hud.setState({ ...game.getState(), muted })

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
  function moveCamera(dt) {
    chase.update(
      game.fleet[game.active], dt, rigs[game.active].root.position.y,
      game.fleet, game.resultFocus, pointer?.dragging, game.marker(),
    )
  }
  moveCamera(0)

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
      if (e.target.closest?.('.vehicle-signals button:focus-visible, .empty-bucket:focus-visible')) return
      e.preventDefault()
      if (!e.repeat) work()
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
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const groundHit = new THREE.Vector3()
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
      ray.ray.intersectPlane(ground, groundHit) &&
      Math.abs(groundHit.x) <= 14 &&
      groundHit.z >= -9 &&
      groundHit.z <= 16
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
      for (const type of vehicles) {
        const rig = rigs[type],
          v = game.fleet[type]
        const c = Math.cos(v.yaw),
          s = Math.sin(v.yaw)
        const heightAt = (x, z) => world.groundHeight(v.x + c * x + s * z, v.z - s * x + c * z)
        const axle = type === 'truck' ? 1.7 : 1.27
        const fl = heightAt(-1, axle),
          fr = heightAt(1, axle)
        const rl = heightAt(-1, -axle),
          rr = heightAt(1, -axle)
        rig.root.position.set(v.x, (fl + fr + rl + rr) / 4, v.z)
        rig.root.rotation.set(
          Math.atan2(rl + rr - fl - fr, axle * 4),
          v.yaw,
          Math.atan2(fr + rr - fl - rl, 4),
          'YXZ',
        )
        tracks.stamp(v, game.onSand)
        const work = type === game.active ? game.work : null
        const yawChange = v.yaw - previousYaw[type]
        rig.update({
          time,
          motion: v.speed / 5,
          turnRate: dt > 0 ? Math.atan2(Math.sin(yawChange), Math.cos(yawChange)) / dt : 0,
          beaconOn: v.beaconOn,
          phase: work?.job.phase || work?.job.action || 'idle',
          progress: work?.progress || 0,
          retreat: !!work?.job.retreat,
          loaded: v.loaded,
          cargoKind: v.cargoKind,
          toolYaw: work?.toolYaw,
          toolReach: work?.toolReach,
          digDepth: work?.digDepth || 0,
          yaw: v.yaw,
          baseY: (work?.target.y ?? 0) - (levelId === 'free' ? rig.root.position.y : 0),
        })
        if (levelId !== 'free' && work?.job.action === 'tip' && rig.parts.tippedFraction > 0) {
          world.setFill('pile', work.target.x, work.target.z, rig.parts.tippedFraction)
        }
      }
      world.update(dt, time, game.ball)
      const marker = game.marker()
      if (marker?.parking) marker.y += world.groundHeight(marker.x, marker.z)
      mark(marker, time)
      const deposit = particles.tick(dt, game.work, levelId === 'free')
      if (deposit && levelId !== 'free') world.setFill('pile', deposit.spot.x, deposit.spot.z, deposit.fraction)
      sound.drive(Math.abs(game.fleet[game.active].speed) / 5, game.active)
      sound.tool(game.work?.job.action, game.work?.progress || 0)
      moveCamera(dt)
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
