import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const TAU = Math.PI * 2

// Each prop is painted once and baked into a single mesh. Switching projects
// only moves and reveals existing meshes; road segments share their geometry.
export function createProjects(scene) {
  const scenery = new THREE.Group()
  scenery.name = 'Construction projects'
  scene.add(scenery)
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 })
  const boxShape = new THREE.BoxGeometry(1, 1, 1)
  const ball = new THREE.SphereGeometry(1, 16, 11)
  const pebble = new THREE.IcosahedronGeometry(1, 1)
  const poles = new Map()
  const transform = new THREE.Object3D()

  function model(name, draw) {
    const parts = []
    function shape(geometry, color, x, y, z, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
      const part = geometry.index ? geometry.toNonIndexed() : geometry.clone()
      part.deleteAttribute('uv')
      transform.position.set(x, y, z)
      transform.scale.set(w, h, d)
      transform.rotation.set(rx, ry, rz)
      transform.updateMatrix()
      part.applyMatrix4(transform.matrix)
      const tone = new THREE.Color(color)
      const colors = new Float32Array(part.attributes.position.count * 3)
      for (let i = 0; i < colors.length; i += 3) tone.toArray(colors, i)
      part.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      parts.push(part)
    }
    function box(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
      shape(boxShape, color, x, y, z, w, h, d, rx, ry, rz)
    }
    function globe(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
      shape(ball, color, x, y, z, w, h, d, rx, ry, rz)
    }
    function stone(color, x, y, z, w, h, d, spin = 0) {
      shape(pebble, color, x, y, z, w, h, d, 0, spin)
    }
    function tube(color, x, y, z, top, bottom, height, rx = 0, ry = 0, rz = 0, sides = 12) {
      const key = top + '/' + bottom + '/' + sides
      if (!poles.has(key)) poles.set(key, new THREE.CylinderGeometry(top, bottom, 1, sides))
      shape(poles.get(key), color, x, y, z, 1, height, 1, rx, ry, rz)
    }
    function hoop(color, x, y, z, rad, width, rx = 0, ry = 0, rz = 0, arc = TAU) {
      const torus = new THREE.TorusGeometry(rad, width, 6, 32, arc)
      shape(torus, color, x, y, z, 1, 1, 1, rx, ry, rz)
      torus.dispose()
    }
    function flag(x, y, z, width, height, color) {
      // The folded diamond profile reads from either side of the pole.
      const cloth = new THREE.BufferGeometry()
      const a = [0, 0, 0],
        b = [0, -height, 0],
        c = [width * 0.49, -height * 0.2, -width * 0.08]
      const e = [width * 0.49, -height * 0.7, -width * 0.08],
        f = [width, -height * 0.5, width * 0.07]
      const face = [a, b, c, b, e, c, c, e, f]
      const back = [...face].reverse()
      cloth.setAttribute('position', new THREE.Float32BufferAttribute([...face, ...back].flat(), 3))
      cloth.computeVertexNormals()
      shape(cloth, color, x, y, z)
      cloth.dispose()
    }
    draw({ box, globe, stone, tube, hoop, flag })
    const geometry = mergeGeometries(parts, false)
    parts.forEach((part) => part.dispose())
    const mesh = new THREE.Mesh(geometry, paint)
    mesh.name = name
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }

  function project(name) {
    const group = new THREE.Group()
    group.name = name
    group.visible = false
    scenery.add(group)
    return group
  }

  const sandpit = project('Sandbox')
  const flag = model('Sandbox flag', ({ tube, globe, flag }) => {
    tube('#985f36', -2.27, 0.85, 1.58, 0.045, 0.065, 1.7)
    globe('#efbd5d', -2.27, 1.76, 1.58, 0.085, 0.09, 0.085)
    flag(-2.27, 1.68, 1.58, 0.7, 0.41, '#ed7752')
    tube('#bc9566', -2.27, 0.09, 1.58, 0.14, 0.18, 0.18)
  })
  sandpit.add(flag)
  const castle = model('Timber sandbox with sandcastle', ({ box, globe, tube, hoop, flag }) => {
    for (const side of [-1, 1]) {
      box('#a86e40', 0, 0.17, side * 1.5, 4.52, 0.29, 0.19)
      box('#d59b60', 0, 0.34, side * 1.5, 4.52, 0.065, 0.24)
      box('#af7747', side * 2.15, 0.17, 0, 0.19, 0.29, 2.88)
      box('#dba770', side * 2.15, 0.34, 0, 0.24, 0.065, 2.88)
      for (const z of [-1.5, 1.5]) {
        box('#d8a56a', side * 2.15, 0.23, z, 0.34, 0.39, 0.33)
        box('#e2bd82', side * 2.15, 0.43, z, 0.39, 0.055, 0.38)
        tube('#7f6851', side * 2.15, 0.465, z, 0.036, 0.036, 0.016)
      }
    }
    const castleX = -0.48,
      castleZ = 0.4
    box('#e6b570', castleX, 0.45, castleZ, 1.27, 0.76, 0.95)
    box('#efc58a', castleX, 0.86, castleZ, 1.32, 0.11, 0.99)
    box('#956837', castleX, 0.36, castleZ - 0.485, 0.31, 0.4, 0.038)
    globe('#956837', castleX, 0.55, castleZ - 0.5, 0.156, 0.155, 0.02)
    for (const x of [-0.54, 0.54])
      for (const z of [-0.39, 0.39]) {
        tube('#e6b369', castleX + x, 0.58, castleZ + z, 0.255, 0.34, 0.93)
        tube('#f0c687', castleX + x, 1.04, castleZ + z, 0.32, 0.28, 0.13)
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU
          box(
            '#e9bc76',
            castleX + x + 0.218 * Math.cos(a),
            1.16,
            castleZ + z + 0.218 * Math.sin(a),
            0.145,
            0.2,
            0.14,
            0,
            -a,
          )
        }
      }
    tube('#db9c57', castleX, 1.1, castleZ, 0.23, 0.27, 0.54)
    tube('#e9b46b', castleX, 1.51, castleZ, 0.025, 0.32, 0.32)
    tube('#906540', castleX, 1.81, castleZ, 0.027, 0.029, 0.44)
    flag(castleX, 2.02, castleZ, 0.43, 0.24, '#ed674b')
    // A hollow coral pail with a curved handle, beside a child's blue spade.
    const bx = 1.12,
      bz = 0.22
    tube('#e56849', bx, 0.32, bz, 0.33, 0.23, 0.48)
    tube('#ff966c', bx, 0.57, bz, 0.355, 0.355, 0.065)
    tube('#963e33', bx, 0.608, bz, 0.281, 0.281, 0.012)
    hoop('#f9c84e', bx, 0.57, bz, 0.313, 0.033, 0, 0, 0, Math.PI)
    box('#2f9295', 1.33, 0.27, -0.46, 0.21, 0.34, 0.075, -0.12, 0, -0.32)
    box('#d3a76a', 1.45, 0.54, -0.46, 0.062, 0.46, 0.057, 0, 0, -0.32)
    hoop('#37a3a1', 1.54, 0.78, -0.46, 0.084, 0.027, 0, 0, -0.32)
  })
  sandpit.add(castle)

  const pond = project('Duck pond')
  const rim = model('Pond stones and reeds', ({ stone, tube, globe }) => {
    const colors = ['#aca593', '#bda98b', '#9caaa0', '#c7b499']
    for (let i = 0; i < 14; i++) {
      const a = (i * TAU) / 14 + 0.1
      const r = 2.06 + 0.075 * Math.sin(i * 2.8)
      const size = 0.14 + 0.095 * Math.abs(Math.sin(i * 1.4))
      stone(colors[i % 4], Math.cos(a) * r, 0.06, Math.sin(a) * r, size * 1.31, size * 0.72, size, i)
    }
    for (const [x, z] of [
      [-1.68, 1.35],
      [1.55, 1.58],
    ]) {
      for (let i = 0; i < 6; i++) {
        const a = i * 2.36,
          dx = 0.18 * Math.cos(a),
          dz = 0.17 * Math.sin(a)
        const height = 0.55 + 0.19 * Math.sin(i * 1.6)
        tube(
          '#698752',
          x + dx,
          height * 0.49,
          z + dz,
          0.018,
          0.027,
          height,
          0.075 * Math.sin(a),
          0,
          0.085 * Math.cos(a),
          7,
        )
        if (i % 2 === 0) globe('#8f623b', x + dx, height + 0.06, z + dz, 0.048, 0.12, 0.048)
        globe(
          i % 2 ? '#80a75e' : '#679353',
          x + dx * 1.4,
          0.22,
          z + dz * 1.5,
          0.047,
          0.25,
          0.071,
          0.38 * Math.sin(a),
          0,
          0.38 * Math.cos(a),
        )
      }
    }
  })
  pond.add(rim)
  const pool = model('Spring water', ({ tube, hoop, globe }) => {
    // A submerged disk reaches behind the existing pit wall, giving the
    // water an actual shoreline at whichever depth the spring was dug.
    tube('#41b9c9', 0, -0.18, 0, 2.31, 2.31, 0.07, 0, 0, 0, 48)
    for (const [x, z, r] of [
      [-0.1, 0.03, 0.87],
      [0.06, -0.05, 1.35],
    ]) {
      hoop('#91ddd9', x, -0.135, z, r, 0.012, Math.PI / 2, 0, 0.33, r > 1 ? 1.86 : 2.62)
    }
    for (const [x, z, s] of [
      [-0.84, 0.74, 0.19],
      [-1.02, 0.52, 0.11],
      [1.2, -0.44, 0.14],
    ]) {
      globe('#79a66b', x, -0.129, z, s, 0.018, s * 0.82)
    }
  })
  pond.add(pool)
  const duck = model('Rubber duck', ({ globe }) => {
    const yellow = '#ffcf3b',
      light = '#ffdd52'
    globe(yellow, 0, 0.26, 0, 0.44, 0.28, 0.56)
    globe(light, 0, 0.62, 0.27, 0.31, 0.31, 0.3)
    globe('#edb22e', 0, 0.26, -0.46, 0.255, 0.17, 0.255, -0.38)
    globe('#ffc43a', 0, 0.42, -0.5, 0.17, 0.18, 0.22, -0.48)
    for (const side of [-1, 1]) {
      globe(light, side * 0.35, 0.31, -0.025, 0.115, 0.15, 0.28, -0.2)
      globe('#283e47', side * 0.235, 0.68, 0.432, 0.055, 0.061, 0.041)
      globe('#fff7d9', side * 0.254, 0.705, 0.465, 0.017, 0.019, 0.016)
    }
    globe('#ea8035', 0, 0.532, 0.526, 0.18, 0.066, 0.176)
    globe('#f89b42', 0, 0.577, 0.54, 0.183, 0.067, 0.187)
    for (const side of [-1, 1]) globe('#c87939', side * 0.071, 0.635, 0.582, 0.016, 0.009, 0.025)
  })
  pond.add(duck)

  const road = project('Bay road')
  const unfinished = model('Chalk guides and gravel', ({ box, stone }) => {
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        box('#f6e8c5', side * 1.54, 0.018, -1.23 + i * 0.81, 0.095, 0.02, 0.49)
      }
    stone('#8c8c82', 0, 0.014, 0, 0.94, 0.46, 0.71)
    const gravel = ['#a7a597', '#858980', '#b6a992', '#9c9b8e']
    for (let i = 0; i < 43; i++) {
      const angle = i * 2.4,
        radius = Math.sqrt((i + 0.5) / 43) * 1.12
      const size = 0.083 + 0.069 * Math.abs(Math.sin(i * 1.3))
      const x = Math.cos(angle) * radius * 0.95,
        z = Math.sin(angle) * radius * 0.71
      const y = 0.017 + 0.45 * Math.sqrt(Math.max(0, 1 - radius * radius)) + size * 0.2
      stone(gravel[i % 4], x, y, z, size * 1.47, size * 0.74, size, angle)
    }
  })
  const pavement = model('Freshly paved road with lane markings', ({ box }) => {
    box('#746f62', 0, 0.054, 0, 3.55, 0.105, 3.298)
    box('#4f6269', 0, 0.117, 0, 3.28, 0.074, 3.298)
    for (const x of [-1.42, 1.42]) box('#f3e7c7', x, 0.162, 0, 0.082, 0.014, 3.298)
    box('#f7cd6b', 0, 0.164, 0, 0.105, 0.017, 1.23)
    for (let i = 0; i < 22; i++) {
      const x = Math.sin(i * 2.39) * 1.48,
        z = Math.cos(i * 1.35) * 1.48
      box(i % 2 ? '#647378' : '#586970', x, 0.156, z, 0.023, 0.005, 0.033, 0, i)
    }
  })
  const sections = Array.from({ length: 3 }, (_, i) => {
    const segment = new THREE.Group()
    const gravel = i === 0 ? unfinished : unfinished.clone(),
      asphalt = i === 0 ? pavement : pavement.clone()
    segment.add(gravel, asphalt)
    road.add(segment)
    return { segment, gravel, asphalt }
  })
  const roadSign = model('Road works sign', ({ box, tube }) => {
    tube('#8e7155', 1.99, 0.64, 0.76, 0.045, 0.056, 1.28)
    box('#51626a', 1.99, 1.38, 0.76, 0.61, 0.61, 0.095, 0, 0, Math.PI / 4)
    for (const face of [-1, 1]) {
      box('#f8c34a', 1.99, 1.38, 0.76 + 0.062 * face, 0.53, 0.53, 0.036, 0, 0, Math.PI / 4)
      for (const d of [-1, 1]) {
        box('#48545a', 1.99 + d * 0.091, 1.38, 0.76 + 0.085 * face, 0.037, 0.315, 0.019, 0, 0, d * 0.12)
      }
      box('#48545a', 1.99, 1.38, 0.76 + 0.088 * face, 0.024, 0.102, 0.017)
    }
  })
  road.add(roadSign)

  function setProject(levelId, stage = 0, complete = false, sites) {
    sandpit.visible = levelId === 'sandpit'
    pond.visible = levelId === 'pond'
    road.visible = levelId === 'road'
    if (sandpit.visible) {
      sandpit.position.set(sites.sandpit.x, 0, sites.sandpit.z)
      castle.visible = complete
    } else if (pond.visible) {
      pond.position.set(sites.pond.x, 0, sites.pond.z)
      pool.visible = duck.visible = complete
    } else if (road.visible) {
      for (let i = 0; i < sections.length; i++) {
        const { segment, gravel, asphalt } = sections[i],
          site = sites.road[i]
        segment.position.set(site.x, 0, site.z)
        asphalt.visible = complete || i < stage
        gravel.visible = !asphalt.visible
      }
      const end = sites.road[sites.road.length - 1]
      roadSign.position.set(end.x, 0, end.z)
    }
  }
  function update(time) {
    if (!pond.visible || !duck.visible) return
    duck.position.set(
      -0.42 + Math.sin(time * 0.49) * 0.3,
      -0.13 + Math.sin(time * 1.75) * 0.028,
      0.22 + Math.cos(time * 0.49) * 0.23,
    )
    duck.rotation.set(
      Math.sin(time * 1.53) * 0.035,
      3.52 + Math.sin(time * 0.49) * 0.42,
      Math.sin(time * 1.62) * 0.055,
    )
  }
  return { setProject, update }
}
