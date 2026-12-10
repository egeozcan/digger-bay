import * as THREE from 'three'

export function lightScene(scene, shadows = true) {
  scene.add(new THREE.HemisphereLight('#e8f5ff', '#be8c67', 1.22))
  const sun = new THREE.DirectionalLight('#fff2d6', 2.85)
  sun.position.set(13, 23, -18)
  if (shadows) {
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 28, bottom: -28, near: 0.1, far: 85 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.radius = 3
    sun.shadow.normalBias = 0.025
    sun.shadow.bias = -0.00024
  }
  scene.add(sun)
  const rim = new THREE.DirectionalLight('#d7f0ff', 0.46)
  rim.position.set(12, 9, 15)
  scene.add(rim)
}

export function contactShadow(width, length) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, length),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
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

export function portraits(renderer, rigs, environment) {
  const studio = new THREE.Scene()
  studio.environment = environment
  studio.environmentIntensity = 0.45
  lightScene(studio, false)
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 65)
  const icons = {}
  renderer.setPixelRatio(1)
  renderer.setSize(236, 150, false)
  renderer.setClearColor(0, 0)
  const corners = new THREE.Vector3()
  const bounds = new THREE.Box3()
  for (const [type, rig] of Object.entries(rigs)) {
    const model = rig.root
    studio.add(model)
    model.updateMatrixWorld(true)
    const center = bounds.setFromObject(model, true).getCenter(new THREE.Vector3())
    camera.position.copy(center).add(new THREE.Vector3(-12, 5.4, 5.6))
    camera.lookAt(center)
    camera.updateMatrixWorld(true)
    // Fit the painted geometry to the icon instead of padding its bounding box.
    const screenBounds = new THREE.Box2()
    model.traverse((part) => {
      if (!part.isMesh || !part.visible) return
      const position = part.geometry.getAttribute('position')
      const transform = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, part.matrixWorld)
      for (let i = 0; i < position.count; i += 5) {
        corners.fromBufferAttribute(position, i).applyMatrix4(transform)
        screenBounds.expandByPoint(corners)
      }
    })
    const size = screenBounds.getSize(new THREE.Vector2())
    const midpoint = screenBounds.getCenter(new THREE.Vector2())
    const ratio = 236 / 150,
      half = Math.max(size.y, size.x / ratio) * 0.535
    camera.left = midpoint.x - half * ratio
    camera.right = midpoint.x + half * ratio
    camera.top = midpoint.y + half
    camera.bottom = midpoint.y - half
    camera.updateProjectionMatrix()
    renderer.render(studio, camera)
    icons[type] = renderer.domElement.toDataURL('image/png')
    studio.remove(model)
  }
  return icons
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
  root.add(dotted)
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
  scene.add(root)
  return (data, time) => {
    root.visible = Boolean(data)
    if (!data) return
    root.position.set(data.x, data.y, data.z)
    dotted.visible = Boolean(data.ground)
    spark.position.y = 0.54 + 0.09 * Math.sin(time * 2.7)
    spark.rotation.y = time * 0.9
    dotted.rotation.y = time * 0.11
  }
}

export function createParticles(scene) {
  const count = 72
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
  mesh.count = 0
  scene.add(mesh)
  function burst(action, spot) {
    const celebration = action === 'grade'
    const pouring = action === 'load' || action === 'bank'
    const n = celebration ? 28 : 18
    const palette = celebration
      ? ['#ffd051', '#3eb8ac', '#ff8051', '#fff4bd']
      : ['#b77840', '#d69d58', '#e3b469']
    for (let i = 0; i < n && grains.length < count; i++) {
      const t = Math.random() * Math.PI * 2,
        r = Math.random() * 0.6
      grains.push({
        x: spot.x + Math.cos(t) * r,
        z: spot.z + Math.sin(t) * r,
        y: pouring ? 2.45 : action === 'tip' ? 1.32 : 0.27,
        vx: Math.cos(t) * (0.25 + Math.random()) * (celebration ? 3 : 1),
        vz: Math.sin(t) * (0.25 + Math.random()) * (celebration ? 3 : 1),
        vy: pouring ? 0.15 : (2.1 + Math.random() * 2.5) * (celebration ? 1.35 : 0.74),
        age: 0,
        size: 0.05 + Math.random() * 0.093,
        thin: celebration ? 0.26 : 0.85,
        color: palette[i % palette.length],
      })
    }
  }
  function tick(dt) {
    for (let i = grains.length - 1; i >= 0; i--) {
      const p = grains[i]
      p.age += dt
      p.vy -= 8.5 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      if (p.y < 0 || p.age > 1.8) grains.splice(i, 1)
    }
    mesh.count = grains.length
    grains.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z)
      dummy.rotation.set(i + p.age * 3, p.age * 5, i)
      dummy.scale.set(p.size, p.size * p.thin, p.size)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, color.set(p.color))
    })
    if (grains.length) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor.needsUpdate = true
    }
  }
  function reset() {
    grains.length = 0
    mesh.count = 0
  }
  return { burst, tick, reset }
}

export function createTrackMarks(scene) {
  const stamp = document.createElement('canvas')
  stamp.width = 64
  stamp.height = 32
  const ink = stamp.getContext('2d')
  ink.fillStyle = '#93744f'
  for (const sign of [-1, 1]) {
    ink.save()
    ink.translate(sign < 0 ? 17 : 47, 16)
    ink.rotate(sign * 0.18)
    ink.beginPath()
    ink.roundRect(-13, -4.5, 26, 9, 2.5)
    ink.fill()
    ink.restore()
  }
  const map = new THREE.CanvasTexture(stamp)
  map.colorSpace = THREE.SRGBColorSpace
  const capacity = 520
  const geometry = new THREE.PlaneGeometry(0.57, 0.36)
  geometry.rotateX(-Math.PI / 2)
  const material = new THREE.MeshBasicMaterial({ map, opacity: 0.21, transparent: true, depthWrite: false })
  const prints = new THREE.InstancedMesh(geometry, material, capacity)
  prints.count = 0
  prints.frustumCulled = false
  prints.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  scene.add(prints)
  let next = 0
  let last = {}
  const pose = new THREE.Object3D()
  function stampTracks(vehicle, onSand) {
    const { x, z, yaw, type } = vehicle
    if (!last[type]) {
      last[type] = { x, z }
      return
    }
    if (Math.hypot(x - last[type].x, z - last[type].z) < 0.33) return
    last[type].x = x
    last[type].z = z
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    for (const side of [-1, 1]) {
      const px = x + side * c - 1.15 * s,
        pz = z - side * s - 1.15 * c
      if (!onSand(px, pz)) continue
      pose.position.set(px, 0.014, pz)
      pose.rotation.y = yaw
      pose.updateMatrix()
      prints.setMatrixAt(next, pose.matrix)
      next = (next + 1) % capacity
      prints.count = Math.min(capacity, prints.count + 1)
      prints.instanceMatrix.needsUpdate = true
    }
  }
  const transform = new THREE.Matrix4()
  function clearHole(spot) {
    for (let i = 0; i < prints.count; i++) {
      prints.getMatrixAt(i, transform)
      const m = transform.elements
      if (Math.hypot(m[12] - spot.x, m[14] - spot.z) < 2.3) {
        transform.makeScale(0, 0, 0)
        prints.setMatrixAt(i, transform)
      }
    }
    prints.instanceMatrix.needsUpdate = true
  }
  function reset() {
    prints.count = 0
    next = 0
    last = {}
  }
  return { stamp: stampTracks, clearHole, reset }
}
