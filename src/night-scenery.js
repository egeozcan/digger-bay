import * as THREE from 'three'
import { createBeams, createGlows, createPools } from './night-glow.js'
import { createFirefly, createLantern } from './night-lanterns.js'
import { setNight } from './night-light.js'
import { createConstellation, createMoon, createStars } from './night-sky.js'
import { showTimes } from './night.js'
import { reflectAtNight } from './vehicle-materials.js'

const TAU = Math.PI * 2
const smooth = THREE.MathUtils.smoothstep
const hover = 4.3
const tint = Object.fromEntries(Object.entries({
  lamp: '#ffdf9a', beam: '#ffd68c', warm: '#ffb24d', golden: '#ffbe5a', amber: '#ffc873', violet: '#8a5cff', sleepy: '#8f9cff',
  firefly: '#e6ff8a', white: '#fff6dc', coral: '#ff7a5c', teal: '#5fe0cf', blue: '#8fb4ff', red: '#ff4a3a', green: '#7dffa2',
}).map(([name, hex]) => [name, new THREE.Color(hex)]))

// Lamps that belong to each place: [x, y, z, size, colour]. They come on with
// the night and cost nothing more than a few more dots in the same draw call.
const placeLamps = {
  free: [[-3.5, 3.4, -29.8, 0.9, 'warm'], [3.5, 3.4, -29.8, 0.9, 'warm']],
  road: [[0, 8.2, -51.9, 2.6, 'amber']],
  bridge: [[-51, 3.45, -24.35, 1.1, 'warm'], [-51, 3.45, -19.65, 1.1, 'warm']],
  depot: [[-7.45, 10.4, 35.8, 0.8, 'red']],
}

// How far right of the middle the moon rises: into the gap between the clouds.
const moonAside = { free: 0.02, depot: 0.02, road: 0.02 }

export function createNightScenery({ scene, camera, world, game, rigs, lights, renderer, touch }, view) {
  const root = new THREE.Group()
  root.name = 'Night Shift'
  root.visible = false
  const glows = createGlows(180), pools = createPools(16), beams = createBeams(16)
  const stars = createStars(), moon = createMoon(), constellation = createConstellation()
  const sky = new THREE.Group()
  sky.add(stars.points, moon.mesh)
  root.add(sky, constellation.root, glows.mesh, pools.mesh, beams.mesh)

  // Found by a tap, never drawn.
  const unseen = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
  const lanterns = view.lanterns.map(({ kind, id }) => {
    const lantern = createLantern(kind)
    lantern.root.visible = false
    lantern.root.userData.surprise = id
    // A generous target for a small finger.
    const target = new THREE.Mesh(new THREE.SphereGeometry(1.25, 8, 6), unseen)
    lantern.root.add(target)
    root.add(lantern.root)
    return { ...lantern, target, warm: 0, face: 0, blink: 1 + id * 0.7 }
  })
  const zeds = createZeds(15)
  const guide = createFirefly()
  root.add(zeds.mesh, guide.root)
  // During the sky shot a tap anywhere is a tap on the sky.
  const curtain = new THREE.Mesh(new THREE.SphereGeometry(60, 8, 6), unseen)
  curtain.userData.surprise = 'sky'
  curtain.visible = false
  root.add(curtain)

  const lamps = Object.entries(rigs).flatMap(([type, rig]) =>
    rig.root.getObjectsByProperty('name', 'headlight').map(spot => ({ type, spot, rig })))
  const bright = Object.fromEntries(Object.keys(rigs).map(type => [type, 0]))
  const point = new THREE.Vector3(), ahead = new THREE.Vector3()
  const matrix = new THREE.Matrix4(), tilt = new THREE.Matrix4().makeRotationX(0.12)
  const steady = new THREE.Quaternion(), upright = new THREE.Euler(), size = new THREE.Vector3(1, 1, 1)
  let shown = 0, wheel = null, beacon = null, moonHeading = null, warmUp = touch ? 3 : 0
  const flies = Array.from({ length: 22 }, (_, i) => ({ x: (i * 37) % 84 - 42, z: (i * 53) % 64 - 40, phase: i * 1.7 }))

  function light(value) {
    shown = value
    setNight(value, game.levelId)
    lights.night(value)
    world.paintSky()
    reflectAtNight(value)
  }

  function drawLanterns(dt, time) {
    const { show, clock } = view
    const day = smooth(view.level, 0, 0.55)
    for (const [i, lamp] of view.lanterns.entries()) {
      const it = lanterns[i]
      const awake = lamp.state === 'awake'
      it.warm = THREE.MathUtils.damp(it.warm, awake ? 1 : 0, awake ? 5 : 20, dt)
      it.wake.value = it.warm
      it.flash.value = awake ? Math.max(0, 1 - lamp.since * 1.3) : 0
      const flying = Boolean(show?.up)
      // Out of the ground one by one, and folded away by day.
      let grow = flying ? 1 : day * lamp.up * (1 + 0.35 * Math.sin(Math.PI * smooth(lamp.up, 0.45, 1)))
      const { root: model } = it
      const bob = 0.13 * Math.sin(clock * (awake ? 1.7 : 1.05) + i * 1.9)
      if (flying) {
        // All five drift up past the lens, turning, on their way to the stars.
        const t = show.age - 0.3 - i * 0.55
        // A tall phone has room only below the digger, so there they rise slowly.
        const tall = camera.aspect < 1, half = camera.aspect * Math.tan(camera.fov * Math.PI / 360)
        const side = [-0.74, 0.72, -0.3, 0.42, -0.6][i] * half * (tall ? 0.8 : 1), deep = 11 + (i * 3.1) % 7
        const turn = show.heading - Math.atan(side)
        model.position.set(show.x + deep * Math.sin(turn), show.y + (tall ? t * (0.95 + i * 0.05) - 2.4 : t * (2.3 + i * 0.12) - 5), show.z + deep * Math.cos(turn))
        it.wake.value = 1
      } else {
        const tiptoe = lamp.state === 'sneaking' ? Math.abs(Math.sin(clock * 9)) * 0.28 - 0.5 : 0
        model.position.set(lamp.x, (hover + lamp.lift) * smooth(lamp.up, 0, 0.9) * (0.4 + 0.6 * day) + bob + tiptoe, lamp.z)
      }
      // Never a wall in front of the lens.
      grow *= smooth(point.copy(model.position).distanceTo(camera.position), 2.4, 5.2)
      model.visible = grow > 0.01 && (flying || lamp.present)
      if (!model.visible) continue
      const jolly = lamp.laugh > 0 ? Math.min(1, lamp.laugh * 2) : 0
      const wobble = jolly * Math.sin(clock * 17)
      const stretch = awake ? 0.24 * Math.exp(-lamp.since * 3.2) * Math.sin(lamp.since * 15) : 0
      const breath = awake ? 0 : 0.025 * Math.sin(clock * 1.5 + i)
      model.scale.set(1 - stretch * 0.6 + breath, 1 + stretch - breath, 1 - stretch * 0.6 + breath).multiplyScalar(grow * 1.12)
      // Always a face, never a back.
      const toLens = Math.atan2(camera.position.x - model.position.x, camera.position.z - model.position.z)
      it.face = toLens + 0.16 * Math.sin(clock * 0.6 + i * 2)
      const nod = awake || flying ? 0 : 0.09
      model.rotation.set(nod + Math.min(0.4, Math.max(0, (model.position.y - camera.position.y) * 0.035)), it.face,
        0.07 * Math.sin(clock * 0.9 + i) + 0.13 * wobble + (awake || flying ? 0 : 0.08), 'YXZ')
      it.blink -= dt
      if (it.blink < -0.13) it.blink = 2 + (i * 1.37 + clock) % 2.6
      const peeking = lamp.state === 'sneaking'
      it.mood(awake || flying || peeking ? (jolly > 0.3 && !peeking ? 'happy' : it.blink < 0 ? 'happy' : 'open') : 'asleep')
      const { x, y, z } = model.position
      const pulse = 0.94 + 0.06 * Math.sin(clock * 2.2 + i * 2)
      // The halo hangs behind the paper, so faces keep their own colours.
      const back = 0.9
      const hx = x - back * Math.sin(toLens), hz = z - back * Math.cos(toLens)
      glows.add(hx, y, hz, (1.9 + (flying ? 0.1 : 0.9) * it.wake.value + 1.6 * it.flash.value) * grow, it.wake.value > 0.5 ? tint.warm : tint.sleepy,
        grow * pulse * (0.5 + 0.2 * it.wake.value))
      if (flying) continue
      const ground = world.groundHeight(lamp.x, lamp.z) + 0.07
      const near = 0.8 + 0.2 * Math.sin(clock * 1.5 + i)
      if (it.warm < 0.98) pools.add(lamp.x, ground, lamp.z, 0, 2.7 * lamp.up, 2.7 * lamp.up, 1, i * 7, tint.violet, (1 - it.warm) * day * near * 1.4)
      if (it.warm > 0.02) pools.add(lamp.x, ground, lamp.z, 0, 5.4, 5.4, 2, 0, tint.golden, it.warm * day * 0.72 * pulse)
      if (!awake && !peeking) for (let k = 0; k < 3; k++) {
        // Z's climb out of the nightcap.
        const t = (clock * 0.34 + k / 3 + i * 0.21) % 1
        const across = 0.5 + 0.55 * t + 0.14 * Math.sin(t * 7 + i)
        zeds.add(x + across * Math.cos(toLens), y + 0.75 + 1.35 * t, z - across * Math.sin(toLens), (0.16 + 0.2 * t) * grow,
          Math.min(1, 5 * t) * (1 - smooth(t, 0.6, 1)) * day)
      }
    }
  }

  function drawMachines(dt, level) {
    for (const type in bright) {
      const on = type === game.active ? 1 : 0.28
      bright[type] = THREE.MathUtils.damp(bright[type], on, 5, dt)
    }
    for (const type in rigs) {
      const rig = rigs[type], power = bright[type] * level
      // One pool in front of the whole machine, on the ground it stands on.
      if (bright[type] < 0.35) continue
      const spot = lamps.find(l => l.type === type).spot
      spot.updateWorldMatrix(true, false)
      ahead.set(0, 0, 1).transformDirection(spot.matrixWorld)
      const yaw = Math.atan2(ahead.x, ahead.z), long = 5.2
      const start = type === 'excavator' ? 1.9 : 2.2
      point.setFromMatrixPosition(rig.root.matrixWorld)
      const x = point.x + ahead.x * (start + long), z = point.z + ahead.z * (start + long)
      pools.add(x, Math.max(world.groundHeight(x, z), 0) + 0.08, z, yaw, 4.1, long, 0, 0, tint.beam, (power - 0.28) * 1.25)
    }
    for (const { type, spot } of lamps) {
      spot.updateWorldMatrix(true, false)
      point.setFromMatrixPosition(spot.matrixWorld)
      ahead.set(0, 0, 1).transformDirection(spot.matrixWorld)
      // Lamps flare when they look at the lens and only shimmer from behind.
      const facing = Math.max(0, ahead.x * (camera.position.x - point.x) + ahead.y * (camera.position.y - point.y) + ahead.z * (camera.position.z - point.z)) /
        point.distanceTo(camera.position)
      glows.add(point.x, point.y, point.z, 0.34 + 0.5 * facing, tint.lamp, level * bright[type] * (0.35 + 0.65 * facing))
      if (bright[type] > 0.35) {
        matrix.copy(spot.matrixWorld).multiply(tilt)
        beams.add(matrix, 1.75, 9.5, tint.beam, level * (bright[type] - 0.28) * 0.55)
      }
    }
  }

  // A hero light for each place, and small lamps where people would hang them.
  function drawPlace(time, level) {
    const id = game.levelId
    for (const [x, y, z, radius, color] of placeLamps[id] ?? []) glows.add(x, y, z, radius, tint[color], level * (0.8 + 0.1 * Math.sin(time * 1.7 + x)))
    if (id === 'free') {
      beacon ??= scene.getObjectByName('Lighthouse beacon')
      if (beacon) {
        beacon.updateWorldMatrix(true, false)
        point.setFromMatrixPosition(beacon.matrixWorld)
        glows.add(point.x, point.y, point.z, 3.4, tint.white, level * 0.95)
        for (const flip of [0, Math.PI]) {
          upright.set(0.05, beacon.rotation.y + flip, 0)
          matrix.compose(point, steady.setFromEuler(upright), size)
          beams.add(matrix, 5, 46, tint.beam, level * 1.4)
        }
      }
    } else if (id === 'sandpit') {
      // Bulbs run round the big wheel, three colours chasing one another.
      wheel ??= scene.getObjectByName('Wheel spokes')
      if (wheel) {
        wheel.updateWorldMatrix(true, false)
        for (let i = 0; i < 36; i++) {
          const a = i * TAU / 36, chase = (((i / 36 * 6 - time * 0.9) % 1) + 1) % 1
          point.set(7.75 * Math.cos(a), 7.75 * Math.sin(a), 0.95).applyMatrix4(wheel.matrixWorld)
          glows.add(point.x, point.y, point.z, 0.75 + 0.6 * chase, i % 3 ? i % 3 === 1 ? tint.coral : tint.teal : tint.amber, level * (0.35 + 0.65 * chase))
        }
        point.set(0, 0, 1.9).applyMatrix4(wheel.matrixWorld)
        glows.add(point.x, point.y, point.z, 3, tint.amber, level * 0.6)
      }
    } else if (id === 'depot') {
      // Runway lights race toward take-off.
      for (let i = 0; i < 29; i++) {
        const chase = Math.max(0, 1 - ((((time * 1.1 - i / 9) % 1) + 1) % 1) * 2.2)
        for (let side = -1; side <= 1; side += 2) {
          glows.add((i - 14) * 5, 0.55, 30 + 4.25 * side, 0.55 + 0.7 * chase, side > 0 ? tint.amber : tint.white, level * (0.4 + 0.6 * chase))
        }
      }
    }
    if (id === 'pond' || id === 'firehouse' || id === 'bridge') {
      const count = id === 'pond' ? 22 : 10
      for (let i = 0; i < count; i++) {
        const { x, z, phase } = flies[i]
        const on = Math.max(0, Math.sin(time * 0.9 + phase * 2.3))
        glows.add(x + 2.6 * Math.sin(time * 0.31 + phase), 1.1 + 0.6 * Math.sin(time * 0.7 + phase), z + 2.6 * Math.cos(time * 0.23 + phase * 1.4),
          0.42, tint.firefly, level * on * 0.95)
      }
    }
  }

  const trail = Array.from({ length: 7 }, () => new THREE.Vector3())
  let trailAge = 0, guideShown = 0
  function drawGuide(dt, time) {
    const { guide: at } = view
    const was = guideShown
    guideShown = THREE.MathUtils.damp(guideShown, at.on ? 1 : 0, 5, dt)
    guide.root.visible = guideShown > 0.02
    if (!guide.root.visible) return
    const circle = at.there ? 1.5 : 0.35
    let x = at.x + circle * Math.sin(time * 2.4), z = at.z + circle * Math.cos(time * 2.4)
    // A sleeper may lie behind the viewer. The firefly then waits at the edge of
    // the picture on that side, never beyond it.
    point.set(x, 1.5, z).applyMatrix4(camera.matrixWorldInverse)
    const deep = Math.max(9.5, -point.z), edge = 0.68 * deep * camera.aspect * Math.tan(camera.fov * Math.PI / 360)
    if (deep > -point.z || Math.abs(point.x) > edge) {
      point.set(THREE.MathUtils.clamp(point.x, -edge, edge), point.y, -deep).applyMatrix4(camera.matrixWorld)
      x = point.x
      z = point.z
    }
    const y = world.groundHeight(x, z) + 2.5 + 0.35 * Math.sin(time * 3.1)
    const { position } = guide.root
    if (was <= 0.02) for (const p of trail) p.set(x, y, z)
    guide.fly(x, y, z, camera, time, guideShown)
    if ((trailAge += dt) > 0.07) {
      trailAge = 0
      for (let i = trail.length - 1; i > 0; i--) trail[i].copy(trail[i - 1])
      trail[0].copy(position)
    }
    glows.add(position.x, position.y - 0.08, position.z, 1.5 + 0.2 * Math.sin(time * 6), tint.firefly, guideShown * 0.95)
    for (const [i, p] of trail.entries()) glows.add(p.x, p.y, p.z, 0.42 - i * 0.045, tint.firefly, guideShown * (0.6 - i * 0.075))
    pools.add(position.x, world.groundHeight(position.x, position.z) + 0.07, position.z, 0, 1.7, 1.7, 2, 0, tint.firefly, guideShown * 0.3)
  }

  function drawSky(time, level) {
    const { show } = view
    sky.position.copy(camera.position)
    stars.uniforms.time.value = time
    stars.uniforms.shine.value = smooth(level, 0.45, 1) * (show?.up ? 0.62 : 0.9)
    stars.uniforms.scale.value = renderer.getPixelRatio() * Math.max(0.85, Math.min(1.25, renderer.domElement.clientHeight / 720))
    // It rises in front of the child and then stays there.
    if (moonHeading === null) {
      camera.getWorldDirection(ahead)
      moonHeading = Math.atan2(ahead.x, ahead.z) - (moonAside[game.levelId] ?? 0.18)
    }
    const up = -0.05 + 0.092 * smooth(level, 0.2, 1)
    moon.mesh.position.set(225 * Math.sin(moonHeading) * Math.cos(up), 225 * Math.sin(up), 225 * Math.cos(moonHeading) * Math.cos(up))
    moon.mesh.scale.setScalar(17)
    moon.mesh.lookAt(camera.position)
    moon.uniforms.shine.value = smooth(level, 0.25, 0.9)
    moon.mesh.visible = !show?.up
    constellation.update(show, time)
    if (!show?.up) return
    // Shooting stars cross behind the digger once it is finished, and after.
    const { heading } = show
    for (let k = 0; k < 3; k++) {
      const t = (show.age - [1.6, showTimes.drawn + 0.2, 5.6][k]) / 0.9
      if (t <= 0 || t >= 1) continue
      const from = [-0.2, 0.16, -0.05][k], high = [0.76, 0.72, 0.8][k]
      for (let i = 0; i < 9; i++) {
        const s = t - i * 0.028
        const a = heading + from + (k % 2 ? 0.34 : -0.34) * s, e = high - 0.2 * s
        glows.add(show.x + 160 * Math.sin(a) * Math.cos(e), show.y + 160 * Math.sin(e), show.z + 160 * Math.cos(a) * Math.cos(e),
          4.2 - i * 0.36, tint.white, (1 - i / 9) * Math.sin(Math.PI * t))
      }
    }
  }

  return {
    root,
    clickables: [...lanterns.map(it => it.target), curtain],
    daylight(job) {
      const before = shown, visible = root.visible
      light(0)
      root.visible = false
      try { job() } finally {
        root.visible = visible
        light(before)
      }
    },
    enter() {
      wheel = null
      if (!view.on) moonHeading = null
      for (const it of lanterns) it.warm = 0
      light(smooth(view.level, 0, 1))
    },
    update(dt, time) {
      const level = smooth(view.level, 0, 1)
      if (level !== shown) light(level)
      // Textures arrive late; keep the reflections down once they do.
      else if (level) reflectAtNight(level)
      root.visible = level > 0
      if (!root.visible) {
        moonHeading = null
        // Prepare the shaders on a tablet while nothing happens, so that the
        // first dusk does not stutter.
        if (warmUp > 0 && (warmUp -= dt) <= 0) renderer.compile(root, camera, scene)
        return
      }
      const { show } = view
      if (show?.up && !constellation.root.visible) constellation.stand(show, camera.aspect < 1 ? 0.95 : 1)
      curtain.visible = Boolean(show?.up)
      if (show?.up) curtain.position.set(show.x, show.y, show.z)
      glows.begin()
      pools.begin()
      beams.begin()
      zeds.begin()
      pools.time.value = time
      drawSky(time, level)
      drawLanterns(dt, time)
      if (!show?.up) {
        drawMachines(dt, smooth(level, 0.35, 0.9))
        drawPlace(time, smooth(level, 0.3, 1))
      }
      drawGuide(dt, time)
      glows.end()
      pools.end()
      beams.end()
      zeds.end()
    },
  }
}

// Sleepy Z's that always face the viewer.
function createZeds(capacity) {
  const outline = [[-0.8, 1], [0.85, 1], [0.85, 0.55], [-0.12, -0.52], [0.85, -0.52], [0.85, -1], [-0.85, -1], [-0.85, -0.56], [0.12, 0.52], [-0.8, 0.52]]
  const shape = new THREE.InstancedBufferGeometry().copy(new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)))))
  const spots = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
  const fades = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1)
  shape.setAttribute('spot', spots.setUsage(THREE.DynamicDrawUsage))
  shape.setAttribute('fade', fades.setUsage(THREE.DynamicDrawUsage))
  const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    vertexShader: `
      attribute vec4 spot;
      attribute float fade;
      varying float alpha;
      void main() {
        alpha = fade;
        vec4 center = modelViewMatrix * vec4(spot.xyz, 1.0);
        float lean = 0.22 * sin(spot.y * 3.0);
        center.xy += mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * position.xy * spot.w;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      varying float alpha;
      void main() {
        gl_FragColor = vec4(0.72, 0.80, 1.0, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.a = alpha;
      }`,
  }))
  mesh.frustumCulled = false
  mesh.renderOrder = 7
  mesh.raycast = () => {}
  let count = 0
  return {
    mesh,
    begin() { count = 0 },
    add(x, y, z, size, fade) {
      if (count >= capacity) return
      spots.setXYZW(count, x, y, z, size)
      fades.setX(count++, fade)
    },
    end() {
      shape.instanceCount = count
      mesh.visible = count > 0
      spots.needsUpdate = fades.needsUpdate = count > 0
    },
  }
}
