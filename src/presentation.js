import { footprints, sampleTracks } from './track-path.js'
import * as THREE from 'three'
import { sunset, unlit } from './night-light.js'
import { ballRadius } from './beach-ball.js'
import { barriers, cargoFootprints, cones } from './worksite-geometry.js'

export function lightScene(scene, shadowSize = 2048) {
  const sky = new THREE.HemisphereLight('#e8f5ff', '#be8c67', 1.22)
  scene.add(sky)
  const sun = new THREE.DirectionalLight('#fff2d6', 2.85)
  sun.position.set(13, 23, -18)
  if (shadowSize) {
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(shadowSize)
    Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 0.1, far: 150 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.radius = 3 * shadowSize / 2048
    sun.shadow.normalBias = 0.025
    sun.shadow.bias = -0.00024
  }
  scene.add(sun)
  scene.add(sun.target)
  const rim = new THREE.DirectionalLight('#d7f0ff', 0.46)
  rim.position.set(12, 9, 15)
  scene.add(rim)
  // The same three lights turn to moonlight. None is added or removed, so no
  // material has to compile again in the middle of the dusk.
  const lamps = [
    [sun, 2.85, 1.5, new THREE.Color('#fff2d6'), new THREE.Color('#a9c1ff')],
    [sky, 1.22, 1.25, new THREE.Color('#e8f5ff'), new THREE.Color('#8ea6e8')],
    [rim, 0.46, 0.6, new THREE.Color('#d7f0ff'), new THREE.Color('#b9ccff')],
  ]
  const warmGround = new THREE.Color('#be8c67'), coolGround = new THREE.Color('#5a63a8'), evening = new THREE.Color('#ff9c66')
  return {
    night(t) {
      for (const [light, day, dark, bright, blue] of lamps) {
        light.intensity = day + (dark - day) * t
        light.color.lerpColors(bright, blue, t)
      }
      sun.color.lerp(evening, 0.7 * sunset(t))
      sky.groundColor.lerpColors(warmGround, coolGround, t)
      scene.environmentIntensity = 0.35 + (0.22 - 0.35) * t
    },
    update(x, z) {
      const sx = Math.round(x * 2) / 2
      const sz = Math.round(z * 2) / 2
      sun.target.position.set(sx, 0, sz)
      sun.position.set(sx + 13, 23, sz - 18)
    },
  }
}

export function contactShadow(width, length) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, length),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){
        vUv=uv;
        vec4 p=vec4(position,1.);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
      fragmentShader: `varying vec2 vUv; void main(){
      vec2 p=abs(vUv*2.-1.);
      float edge=pow(pow(p.x,3.)+pow(p.y,3.),.3333);
      gl_FragColor=vec4(.19,.13,.085,.27*(1.-smoothstep(.24,1.,edge)));
      #include <colorspace_fragment>
    }`,
    }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.034
  mesh.renderOrder = 1
  return mesh
}

// Ground the small, movable props even on screens without ambient occlusion.
// The whole yard shares a single draw. No buffer uploads while at rest.
export function createPropContacts(scene) {
  const { geometry, material } = contactShadow(1, 1)
  geometry.rotateX(-Math.PI / 2)
  const mesh = new THREE.InstancedMesh(geometry, material, 32)
  mesh.name = 'Prop contact shadows'
  mesh.count = 0
  mesh.renderOrder = 1
  scene.add(mesh)
  const pose = new THREE.Matrix4()
  let count, dirty, fixedCount = 0, previousLevel
  function patch(x, y, z, width, depth = width, yaw = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw)
    pose.set(c * width, 0, s * depth, x, 0, 1, 0, y + 0.016, -s * width, 0, c * depth, z, 0, 0, 0, 1)
    const data = mesh.instanceMatrix.array
    for (let i = 0; i < 16; i++) {
      if (data[count * 16 + i] === Math.fround(pose.elements[i])) continue
      mesh.setMatrixAt(count, pose)
      dirty = true
      break
    }
    count++
  }
  function fixedContacts(level) {
    if (!level) return
    if (level.levelId === 'free') {
      for (const [x, z, scale] of cones) patch(x, 0, z, 0.98 * scale)
      for (const { x, z, yaw } of barriers) {
        for (const s of [-0.92, 0.92]) patch(x + s * Math.cos(yaw), 0, z - s * Math.sin(yaw), 0.82, 1.11, yaw)
      }
    }
    for (const { x, z, kind } of level.state.landmarks) {
      if (kind === 'snowman') patch(x, 0, z, 2.16)
      if (kind === 'fountain') patch(x, 0, z, 6.35)
      if (kind === 'carousel') patch(x, 0, z, 8.46)
      if (kind === 'gazebo') patch(x, 0, z, 5.78)
    }
    for (const { kind, x, z, yaw } of level.state.arches) {
      const offset = kind === 'cowbell' ? 2.65 : 2.48
      for (const s of [-offset, offset]) patch(x + s * Math.cos(yaw), 0, z - s * Math.sin(yaw), 1.27)
    }
  }
  return (level, cargo, ball, ground) => {
    dirty = false
    if (level !== previousLevel) {
      count = 0
      fixedContacts(level)
      fixedCount = count
      previousLevel = level
    }
    count = fixedCount
    const state = level?.state
    if (state) {
      for (const k of state.knockables) {
        const cone = k.kind === 'cone', width = cone ? 0.98 : 1.26
        const reach = (cone ? 0.31 : 0.46) * Math.sin(k.tilt)
        patch(k.x + Math.sin(k.fallDir) * reach, 0, k.z + Math.cos(k.fallDir) * reach, width, width + reach, k.fallDir)
      }
      for (const toy of state.toys) {
        const diameter = 2.85 * toy.radius
        const rolling = toy.kind === 'spool' || toy.kind === 'hay'
        patch(toy.x, toy.ground ?? 0, toy.z, diameter, rolling ? diameter * 0.79 : diameter, toy.heading)
      }
    }
    for (const load of cargo.values()) {
      if (!load.visible) continue
      const [w, d] = cargoFootprints[load.userData.kind]
      const { x, y, z } = load.position
      // A loose span can bridge a trench. Don't suspend its shadow in midair.
      if (load.userData.kind === 'span' && y > 0.16) continue
      patch(x, y, z, w * 3.2, d * 3.2 * load.scale.z, load.rotation.y)
    }
    if (ball && ball.height < ballRadius) {
      patch(ball.x, ground, ball.z, (ballRadius - ball.height) * 2.76)
    }
    if (dirty || count !== mesh.count) {
      mesh.count = count
      mesh.instanceMatrix.needsUpdate = dirty
      mesh.computeBoundingSphere()
    }
  }
}

export function createMarker(scene) {
  const root = new THREE.Group()
  const dotted = new THREE.Group()
  const gold = new THREE.MeshBasicMaterial({
    color: '#fff3b1',
    transparent: true,
    opacity: 0.91,
    depthWrite: false,
  })
  for (let i = 0; i < 10; i++) {
    const arc = new THREE.Mesh(new THREE.RingGeometry(1.11, 1.19, 9, 1, (i / 10) * Math.PI * 2, 0.4), gold)
    arc.rotation.x = -Math.PI / 2
    dotted.add(arc)
  }
  const parking = new THREE.Mesh(
    new THREE.RingGeometry(1.22, 1.55, 64),
    new THREE.MeshBasicMaterial({ color: '#318b84', transparent: true, opacity: 0.62, depthWrite: false }),
  )
  parking.rotation.x = -Math.PI / 2
  root.add(dotted, parking)
  // Two little diamonds float directly over the work target.
  const spark = new THREE.Group()
  const shape = new THREE.OctahedronGeometry(0.18)
  const material = new THREE.MeshStandardMaterial({
    color: '#ffcb47',
    emissive: '#ad6d10',
    emissiveIntensity: 0.32,
  })
  for (let i = 0; i < 2; i++) {
    const mesh = new THREE.Mesh(shape, material)
    mesh.position.set(i * 0.32, i * 0.21, 0)
    mesh.scale.setScalar(i ? 0.53 : 1)
    mesh.scale.y *= 1.6
    spark.add(mesh)
  }
  root.add(spark)
  const flag = new THREE.Group()
  const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.48),
    new THREE.MeshStandardMaterial({ color: '#ffc551', emissive: '#ad6c25', emissiveIntensity: 0.34 }))
  pin.scale.y = 1.65
  flag.add(pin)
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.061, 6, 24), gold)
  stripe.rotation.x = Math.PI / 2
  flag.add(stripe)
  root.add(flag)
  scene.add(root)
  return (data, time) => {
    root.visible = Boolean(data)
    if (!data) return
    root.position.set(data.x, data.y, data.z)
    flag.visible = Boolean(data.outing && !data.racing)
    flag.position.y = 3.05 + Math.sin(time * 2.8) * 0.24
    flag.rotation.y = time * 1.55
    spark.visible = !data.outing
    parking.visible = Boolean(data.parking || data.outing)
    dotted.scale.setScalar(data.parking ? 1.32 : 1)
    dotted.position.y = 0.012
    dotted.visible = Boolean(data.ground)
    spark.position.y = 0.54 + 0.09 * Math.sin(time * 2.7)
    spark.rotation.y = time * 0.9
    dotted.rotation.y = time * 0.11
  }
}

export function createParticles(scene, groundHeight, excavator, truck) {
  const count = 340
  const mesh = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ roughness: 1 }),
    count,
  )
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const dummy = new THREE.Object3D()
  const color = new THREE.Color()
  const grains = []
  const gravity = 8.5
  const pourCount = 156
  const soilColors = ['#b78d61', '#cca075', '#dfb986', '#c69a68']
  const lip = new THREE.Vector3(), across = new THREE.Vector3()
  const previousLip = new THREE.Vector3(), previousAcross = new THREE.Vector3()
  const source = new THREE.Vector3(), widthAxis = new THREE.Vector3(), floor = new THREE.Vector3()
  let lastWork, lastMass = 0
  mesh.count = 0
  scene.add(mesh)

  function splash(spot, tint = '#8ce3e8', amount = 14, power = 1) {
    const tints = [tint, '#ffffff', tint]
    for (let i = 0; i < amount && grains.length < count; i++) {
      const t = Math.random() * Math.PI * 2,
        r = Math.random() * 0.85
      grains.push({
        x: spot.x + Math.cos(t) * r,
        z: spot.z + Math.sin(t) * r,
        y: 0.45 + Math.random() * 0.4,
        vx: Math.cos(t) * (0.5 + Math.random() * 2.1) * power,
        vz: Math.sin(t) * (0.5 + Math.random() * 2.1) * power,
        vy: (2.2 + Math.random() * 2.6) * power,
        age: 0, spin: i, size: 0.065 + Math.random() * 0.085, thin: 0.88, floor: 0,
        color: tints[i % tints.length],
      })
    }
  }

  function celebrate(spot, amount = 28) {
    const palette = ['#ffd051', '#3eb8ac', '#ff8051', '#fff4bd']
    for (let i = 0; i < amount && grains.length < count; i++) {
      const t = Math.random() * Math.PI * 2,
        r = Math.random() * 0.6
      grains.push({
        x: spot.x + Math.cos(t) * r,
        z: spot.z + Math.sin(t) * r,
        y: spot.y ?? 0.27,
        vx: Math.cos(t) * (0.25 + Math.random()) * 3,
        vz: Math.sin(t) * (0.25 + Math.random()) * 3,
        vy: (2.1 + Math.random() * 2.5) * 1.35,
        age: 0, spin: i, size: 0.05 + Math.random() * 0.093, thin: 0.26, floor: 0,
        color: palette[i % palette.length],
      })
    }
  }

  function shedSoil(work, dt) {
    const action = work?.job.action
    const digging = action === 'dig'
    if (!digging && action !== 'load') {
      lastWork = null
      return
    }
    // Measure discharge by the amount leaving the bucket. Interpolate the lip
    // between rendered poses so slower frames still lay down a continuous stream.
    const mass = digging ? 38 * excavator.bucketFill : pourCount * (1 - excavator.bucketFill)
    excavator.bucketEdge.updateWorldMatrix(true, false)
    lip.setFromMatrixPosition(excavator.bucketEdge.matrixWorld)
    across.setFromMatrixColumn(excavator.bucketEdge.matrixWorld, 0).normalize()
    if (lastWork !== work) {
      lastWork = work
      lastMass = 0
      previousLip.copy(lip)
      previousAcross.copy(across)
    }
    if (action === 'load' && mass > lastMass) truck.loadFloor.getWorldPosition(floor)
    for (let i = Math.floor(lastMass) + 1; i <= mass && grains.length < count; i++) {
      const u = (i - lastMass) / (mass - lastMass)
      const side = Math.random() * 2 - 1
      widthAxis.lerpVectors(previousAcross, across, u).normalize()
      source.lerpVectors(previousLip, lip, u).addScaledVector(widthAxis, 0.46 * side)
      const bedY = action === 'load' ? floor.y : undefined
      let vx, vy, vz
      if (digging) {
        const scatter = side * (0.48 + 0.66 * Math.random())
        const drag = 0.14 / Math.max(dt, 0.001)
        vx = widthAxis.x * scatter + (lip.x - previousLip.x) * drag
        vz = widthAxis.z * scatter + (lip.z - previousLip.z) * drag
        vy = 1.65 + 1.06 * Math.random()
      } else {
        vy = -0.75 - 0.65 * Math.random()
        const drop = Math.max(0, source.y - bedY)
        const flight = Math.max(0.1, (vy + Math.sqrt(vy * vy + 2 * gravity * drop)) / gravity)
        const spread = side * (0.34 + 0.26 * Math.random())
        vx = (work.target.x + spread * widthAxis.x - source.x) / flight
        vz = (work.target.z + spread * widthAxis.z - source.z) / flight
      }
      grains.push({
        x: source.x, y: source.y, z: source.z, vx, vy, vz,
        age: (1 - u) * dt, spin: i, size: 0.020 + Math.random() ** 2.5 * 0.058,
        thin: 0.7 + 0.29 * Math.random(), color: soilColors[i % soilColors.length], floor: bedY,
      })
    }
    lastMass = mass
    previousLip.copy(lip)
    previousAcross.copy(across)
  }

  function tick(dt, work, discharged = []) {
    for (const p of grains) p.age += dt
    shedSoil(work, dt)
    let visible = 0
    for (let i = grains.length - 1; i >= 0; i--) {
      const p = grains[i]
      const x = p.x + p.age * p.vx, z = p.z + p.age * p.vz
      const y = p.y + p.age * (p.vy - gravity * p.age * 0.5)
      const surface = p.floor ?? groundHeight(x, z)
      if ((y < surface && p.vy < gravity * p.age) || p.age > 1.8) {
        grains.splice(i, 1)
        continue
      }
      dummy.position.set(x, y, z)
      dummy.rotation.set(p.spin + p.age * 3, p.age * 5, p.spin)
      dummy.scale.set(p.size, p.size * p.thin, p.size)
      dummy.updateMatrix()
      mesh.setMatrixAt(visible, dummy.matrix)
      mesh.setColorAt(visible, color.set(p.color))
      visible++
    }
    for (const grain of discharged) {
      if (grain.age < 0 || visible >= count) continue
      dummy.position.set(grain.x, grain.y, grain.z)
      dummy.rotation.set(grain.spin + grain.age * 3, grain.age * 5, grain.spin)
      dummy.scale.set(grain.size, grain.size * 0.8, grain.size)
      dummy.updateMatrix()
      mesh.setMatrixAt(visible, dummy.matrix)
      mesh.setColorAt(visible, color.set(soilColors[grain.spin % soilColors.length]))
      visible++
    }
    mesh.count = visible
    if (visible) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor.needsUpdate = true
    }
  }
  function reset() {
    grains.length = 0
    mesh.count = 0
    lastWork = null
    lastMass = 0
  }
  return { celebrate, splash, tick, reset }
}

export function createTrackMarks(scene) {
  const capacity = 520
  const pose = new THREE.Object3D()
  const transform = new THREE.Matrix4()
  const last = {}
  function makePrints(crawler) {
    const stamp = document.createElement('canvas')
    stamp.width = 64
    stamp.height = 32
    const ink = stamp.getContext('2d')
    ink.fillStyle = '#93744f'
    if (crawler) {
      // The broad contact patch is shallow. The crosswise grouser digs deeper.
      ink.globalAlpha = 0.32
      ink.beginPath()
      ink.roundRect(2, 4, 60, 25, 4)
      ink.fill()
      ink.globalAlpha = 1
      ink.fillRect(1, 16, 62, 6)
    } else {
      for (const sign of [-1, 1]) {
        ink.save()
        ink.translate(sign < 0 ? 17 : 47, 16)
        ink.rotate(sign * 0.41)
        ink.beginPath()
        ink.roundRect(-14, -4.5, 28, 9, 2.5)
        ink.fill()
        ink.restore()
      }
    }
    const map = new THREE.CanvasTexture(stamp)
    map.colorSpace = THREE.SRGBColorSpace
    const geometry = new THREE.PlaneGeometry(1, 1)
    geometry.rotateX(-Math.PI / 2)
    const material = unlit(new THREE.MeshBasicMaterial({ map, opacity: 0.23, transparent: true, depthWrite: false }))
    const mesh = new THREE.InstancedMesh(geometry, material, capacity)
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    scene.add(mesh)
    return { mesh, next: 0 }
  }
  const shoes = makePrints(true), tires = makePrints(false)
  function stampTracks(vehicle, onSand) {
    const { type } = vehicle
    const { crawler, width, pitch } = footprints[type]
    const prints = crawler ? shoes : tires
    sampleTracks(vehicle, last[type] ??= [], pitch, (x, z, yaw) => {
      if (!onSand(x, z)) return
      pose.position.set(x, 0.014, z)
      pose.rotation.y = yaw
      pose.scale.set(width, 1, pitch * 0.96)
      pose.updateMatrix()
      prints.mesh.setMatrixAt(prints.next, pose.matrix)
      prints.next = (prints.next + 1) % capacity
      prints.mesh.count = Math.min(capacity, prints.mesh.count + 1)
      prints.mesh.instanceMatrix.needsUpdate = true
    })
  }
  function clearHole(spot) {
    for (const { mesh } of [shoes, tires]) {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, transform)
        const m = transform.elements
        if (Math.hypot(m[12] - spot.x, m[14] - spot.z) < 2.3) {
          transform.makeScale(0, 0, 0)
          mesh.setMatrixAt(i, transform)
        }
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  }
  function reset() {
    for (const prints of [shoes, tires]) {
      prints.mesh.count = 0
      prints.next = 0
    }
    for (const type of Object.keys(last)) delete last[type]
  }
  return { stamp: stampTracks, clearHole, reset }
}

// A ribbon records the real path of the ball or the two sides of the
// chassis. Keeping the last half-second of centres makes it bend on turns.
export function createPlayTrail(scene) {
  const capacity = 64
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.84, depthWrite: false }),
    capacity * 6,
  )
  const colors = ['#fa564b', '#ffbe28', '#53ebe0'].map(hex => new THREE.Color(hex))
  const piece = new THREE.Object3D()
  const axis = new THREE.Vector3(0, 0, 1)
  const direction = new THREE.Vector3()
  const path = []
  mesh.frustumCulled = false
  mesh.count = 0
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  scene.add(mesh)
  let current
  return (run, v, ball, dt) => {
    if (run !== current) path.length = 0
    current = run
    const racing = run?.id === 'road'
    const showing = racing ? run.boost > 0 && !run.done : run?.shot?.hit
    for (const sample of path) sample.age += dt
    while (path.length && (path[0].age > 0.57 || path.length >= capacity)) path.shift()
    if (showing) {
      const row = { age: 0, lanes: [] }
      if (racing) {
        const c = Math.cos(v.yaw), s = Math.sin(v.yaw)
        for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
          const across = side * (0.79 + i * 0.22)
          row.lanes.push(new THREE.Vector3(v.x + c * across - s * 1.5, 0.18, v.z - s * across - c * 1.5))
        }
      } else {
        for (let i = 0; i < 3; i++) row.lanes.push(new THREE.Vector3(ball.x, ball.height + 0.85 - i * 0.19, ball.z))
      }
      path.push(row)
    }
    let count = 0
    for (let j = 1; j < path.length; j++) {
      const a = path[j - 1], b = path[j]
      if (a.age - b.age > 0.12) continue
      const thickness = (1 - b.age / 0.57) * 0.24
      for (let i = 0; i < b.lanes.length; i++) {
        direction.subVectors(b.lanes[i], a.lanes[i])
        const length = direction.length()
        if (length < 0.001) continue
        piece.position.lerpVectors(b.lanes[i], a.lanes[i], 0.5)
        piece.quaternion.setFromUnitVectors(axis, direction.normalize())
        piece.scale.set(thickness, racing ? 0.04 : thickness, length + 0.055)
        piece.updateMatrix()
        mesh.setMatrixAt(count, piece.matrix)
        mesh.setColorAt(count++, colors[i % 3])
      }
    }
    mesh.count = count
    if (count) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor.needsUpdate = true
    }
  }
}
