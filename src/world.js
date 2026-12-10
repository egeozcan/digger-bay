import * as THREE from 'three'
import { ballRadius } from './beach-ball.js'
import { sandPatch } from './sandbox-sand.js'
import { scoopDepth } from './game.js'
import { createLevelScenery } from './level-worlds.js'
import { paintLevelGround } from './level-ground.js'
import { createProjects } from './projects.js'
import { createCargo, spanDeckHeight, spanHalfLength } from './cargo.js'
import { barriers, cones, rockGardens } from './worksite-geometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const TAU = Math.PI * 2
const forward = new THREE.Vector2(0.58, 0.815).normalize()
const right = new THREE.Vector2(-forward.y, forward.x)
const surfaceSize = 66
const digX = 0,
  digZ = 4.6,
  digRadius = 2.05
const fillX = -7,
  fillZ = 6

function fromView(u, v) {
  return [right.x * u + forward.x * v, right.y * u + forward.y * v]
}

function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function groundMap(geometry) {
  const pos = geometry.attributes.position
  const uv = []
  for (let i = 0; i < pos.count; i++)
    uv.push(pos.getX(i) / surfaceSize + 0.5, 0.5 - pos.getZ(i) / surfaceSize)
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return geometry
}

function sandTexture(rand) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1536
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#e0b87f'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.scale(canvas.width / surfaceSize, canvas.height / surfaceSize)
  ctx.translate(surfaceSize / 2, surfaceSize / 2)

  for (let i = 0; i < 250; i++) {
    const x = (rand() - 0.5) * 55,
      z = (rand() - 0.5) * 55,
      r = 1 + rand() * 4
    const gradient = ctx.createRadialGradient(x, z, 0.1, x, z, r)
    gradient.addColorStop(0, i % 4 === 0 ? 'rgba(177,116,69,.19)' : 'rgba(248,213,147,.25)')
    gradient.addColorStop(1, 'rgba(236,199,143,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(x - r, z - r, r * 2, r * 2)
  }

  // Parallel pressed ruts, with pairs of small chevrons from the tires.
  function track(points, width, opacity) {
    const path = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)))
    const stamps = Math.floor(path.getLength() / 0.34)
    for (const side of [-1, 1]) {
      ctx.beginPath()
      for (let i = 0; i <= stamps; i++) {
        const p = path.getPointAt(i / stamps),
          t = path.getTangentAt(i / stamps)
        const x = p.x + t.z * side * width,
          z = p.z - t.x * side * width
        if (i === 0) ctx.moveTo(x, z)
        else ctx.lineTo(x, z)
      }
      ctx.strokeStyle = 'rgba(143,102,64,' + opacity * 0.38 + ')'
      ctx.lineWidth = 0.48
      ctx.lineCap = 'round'
      ctx.stroke()
      for (let i = 0; i <= stamps; i++) {
        const p = path.getPointAt(i / stamps),
          t = path.getTangentAt(i / stamps)
        ctx.save()
        ctx.translate(p.x + t.z * side * width, p.z - t.x * side * width)
        ctx.rotate(Math.atan2(t.z, t.x))
        ctx.strokeStyle = 'rgba(131,91,55,' + opacity * (0.42 + rand() * 0.52) + ')'
        ctx.lineWidth = 0.072
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(-0.08, -0.18)
        ctx.lineTo(0.015, -0.035)
        ctx.moveTo(0.015, 0.035)
        ctx.lineTo(0.12, 0.18)
        ctx.stroke()
        ctx.restore()
      }
    }
  }
  track(
    [
      [-18, -9],
      [-10, -6],
      [-4, -3],
      [0, -3],
      [5, -1],
      [7, 4],
      [12, 8],
      [18, 10],
    ],
    0.9,
    0.4,
  )
  track(
    [
      [-12, -11],
      [-8, -5],
      [-5, 1],
      [-5, 6],
      [-6, 10],
      [-11, 14],
    ],
    0.76,
    0.27,
  )
  track(
    [
      [3, -17],
      [3, -12],
      [4, -8],
      [4, -3],
      [4, 2],
      [4, 7],
      [6, 11],
    ],
    0.77,
    0.25,
  )
  track(
    [
      [-13, 3],
      [-9, 7],
      [-8, 10],
      [-3, 13],
      [5, 13],
      [10, 14],
      [16, 18],
    ],
    0.96,
    0.31,
  )

  for (let i = 0; i < 30000; i++) {
    const size = 0.009 + rand() ** 3 * 0.052
    ctx.fillStyle = i % 3 ? 'rgba(133,95,58,.17)' : 'rgba(255,235,191,.58)'
    ctx.fillRect((rand() - 0.5) * 61, (rand() - 0.5) * 61, size * 1.5, size)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function createWorld(scene, sandMap) {
  const rng = randomSequence(7205)
  const between = (a, b) => a + (b - a) * rng()
  const cameraObstacles = []
  const coast = new THREE.Group()
  coast.name = 'Digger Bay coast'
  scene.add(coast)
  const fixed = new THREE.Group()
  scene.add(fixed)
  const palette = new Map()
  function material(color) {
    if (typeof color !== 'string') return color
    if (!palette.has(color)) palette.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.88 }))
    return palette.get(color)
  }
  function put(parent, geo, mat, x, y, z, cast = true) {
    const mesh = new THREE.Mesh(geo, material(mat))
    mesh.position.set(x, y, z)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const block = new THREE.BoxGeometry(1, 1, 1)
  function box(p, x, y, z, w, h, d, color) {
    const mesh = put(p, block, color, x, y, z)
    mesh.scale.set(w, h, d)
    return mesh
  }
  const sphere = new THREE.SphereGeometry(1, 14, 10)
  const waterPatch = new THREE.CircleGeometry(1, 12)
  waterPatch.rotateX(-Math.PI / 2)
  const faceted = new THREE.IcosahedronGeometry(1, 0)
  const softRock = new THREE.IcosahedronGeometry(1, 1)
  function blob(p, x, y, z, w, h, d, color, geo = sphere) {
    const mesh = put(p, geo, color, x, y, z)
    mesh.scale.set(w, h, d)
    return mesh
  }
  function cylinder(p, x, y, z, rt, rb, h, col, n = 12) {
    return put(p, new THREE.CylinderGeometry(rt, rb, h, n), col, x, y, z)
  }
  const unitBar = new THREE.CylinderGeometry(1, 1, 1, 6)
  function beam(p, a, b, r, c) {
    const av = new THREE.Vector3(...a),
      bv = new THREE.Vector3(...b)
    const dir = bv.clone().sub(av)
    const mesh = put(p, unitBar, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    mesh.scale.set(r, dir.length(), r)
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
    return mesh
  }
  function group(x, y, z, rotation = 0, p = fixed) {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.rotation.y = rotation
    p.add(g)
    return g
  }
  function viewGroup(u, v, rotation = 0, y = 0) {
    const [x, z] = fromView(u, v)
    return group(x, y, z, rotation)
  }

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      low: { value: new THREE.Color('#d0e7f2') },
      mid: { value: new THREE.Color('#91caf0') },
      high: { value: new THREE.Color('#4a95dc') },
    },
    vertexShader:
      'varying vec3 v; void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 v;uniform vec3 low;uniform vec3 mid;uniform vec3 high;
    void main(){float h=normalize(v).y;vec3 c=mix(low,mid,smoothstep(-.16,.11,h)); c=mix(c,high,smoothstep(-.02,.37,h));gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`,
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(152, 36, 22), skyMat)
  sky.renderOrder = -10
  scene.add(sky)
  scene.fog = new THREE.FogExp2('#c0dcec', 0.009)
  scene.background = new THREE.Color('#bfe0df')

  // A cutout in the island top provides an actual depression, continuous with the sand.
  const coastline = []
  const coastCenter = new THREE.Vector2(0, 2)
  for (let i = 0; i < 80; i++) {
    const t = (i / 80) * TAU,
      edge = 1 + 0.035 * Math.sin(5 * t + 0.6) + 0.026 * Math.cos(8 * t)
    const x = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.81 * 23 * edge
    const z = 2 + Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.84 * 21 * edge
    coastline.push(new THREE.Vector2(x, z))
  }
  const island = new THREE.Shape(coastline.map((v) => new THREE.Vector2(v.x, -v.y)))
  const mainland = new THREE.Shape().moveTo(-130, -130).lineTo(-130, 130).lineTo(130, 130).lineTo(130, -130)
  let top = island
  const segments = 48
  function cutRadius(t) {
    return digRadius * (1 + 0.045 * Math.cos(3 * t) + 0.03 * Math.sin(5 * t + 0.3))
  }
  const sand = new THREE.MeshStandardMaterial({ map: sandMap ?? sandTexture(rng), roughness: 1 })
  const groundSurface = put(scene, new THREE.BufferGeometry(), sand, 0, 0, 0, false)
  function refreshGround() {
    const ground = new THREE.ShapeGeometry(top)
    ground.rotateX(-Math.PI / 2)
    groundMap(ground)
    groundSurface.geometry.dispose()
    groundSurface.geometry = ground
  }
  refreshGround()
  function openPit(cx, cz) {
    const hole = new THREE.Path()
    for (let i = 0; i < segments; i++) {
      const t = (i / segments) * TAU,
        r = cutRadius(t),
        x = cx + Math.cos(t) * r,
        z = cz + Math.sin(t) * r
      if (!i) hole.moveTo(x, -z)
      else hole.lineTo(x, -z)
    }
    hole.closePath()
    top.holes.push(hole)
    refreshGround()
  }

  function band(coast, y1, y2, s1, s2, baseColor) {
    const pos = [],
      colors = []
    for (let i = 0; i < coast.length; i++) {
      const col = new THREE.Color(baseColor).offsetHSL(between(-0.008, 0.008), 0, between(-0.026, 0.026))
      const a = coast[i],
        b = coast[(i + 1) % coast.length]
      const pt = (v, s, h) => [
        coastCenter.x + (v.x - coastCenter.x) * s,
        h,
        coastCenter.y + (v.y - coastCenter.y) * s,
      ]
      for (const vertex of [
        pt(a, s1, y1),
        pt(b, s1, y1),
        pt(b, s2, y2),
        pt(a, s1, y1),
        pt(b, s2, y2),
        pt(a, s2, y2),
      ]) {
        pos.push(...vertex)
        colors.push(col.r, col.g, col.b)
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    put(fixed, geo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), 0, 0, 0)
  }
  band(coastline, 0, -0.55, 1, 1.012, '#d7ad75')
  band(coastline, -0.55, -1.23, 1.012, 1.003, '#b97d58')
  band(coastline, -1.23, -1.78, 1.003, 1.02, '#dfb078')
  band(coastline, -1.78, -2.36, 1.02, 1.055, '#b77d60')

  const digMat = new THREE.MeshStandardMaterial({ map: sand.map, vertexColors: true, roughness: 1 })
  digMat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float pitInterior; varying float freshEarth;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfreshEarth=pitInterior;',
      )
    shader.fragmentShader =
      'varying float freshEarth;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.411,.182),freshEarth);',
      )
  }
  const pits = []
  const digRings = [0, 0.35, 0.57, 0.72, 0.83, 0.88, 0.94, 1]
  const ringDepths = [1, 0.99, 0.91, 0.72, 0.5, 0.3, 0.095, 0]

  let sandbox, editableSurface, beachBall
  function setSandboxSand(terrain) {
    sandbox = terrain
    if (!editableSurface) {
      const { minX, maxX, minZ, maxZ } = sandPatch
      const geometry = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ, terrain.columns - 1, terrain.rows - 1)
      geometry.rotateX(-Math.PI / 2)
      geometry.translate((maxX + minX) / 2, 0, (maxZ + minZ) / 2)
      groundMap(geometry)
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(terrain.heights.length * 3), 3))
      editableSurface = put(scene, geometry, new THREE.MeshStandardMaterial({ map: sand.map, vertexColors: true, roughness: 1 }), 0, 0, 0, false)
      editableSurface.name = 'Sandbox sand'
    }
    if (!top.holes.length) {
      const { minX, maxX, minZ, maxZ } = sandPatch
      const opening = new THREE.Path()
      opening.moveTo(minX, -minZ).lineTo(maxX, -minZ).lineTo(maxX, -maxZ).lineTo(minX, -maxZ).closePath()
      top.holes.push(opening)
      refreshGround()
    }
    editableSurface.visible = true
    const geometry = editableSurface.geometry
    const { position, color } = geometry.attributes
    for (let i = 0; i < terrain.heights.length; i++) {
      const y = terrain.heights[i], mark = terrain.worked[i]
      const depth = Math.max(0, -y)
      position.setY(i, y)
      color.setXYZ(i, 1 - 0.12 * mark - 0.14 * depth, 1 - 0.18 * mark - 0.21 * depth, 1 - 0.27 * mark - 0.22 * depth)
    }
    position.needsUpdate = color.needsUpdate = true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
  }

  function groundHeight(x, z) {
    if (sandbox) {
      let height = sandbox.heightAt(x, z)
      for (const mesh of cargoMeshes.values()) {
        if (mesh.visible && mesh.userData.kind === 'span' &&
          Math.abs(x - mesh.position.x) <= spanHalfLength && Math.abs(z - mesh.position.z) <= 1) {
          height = Math.max(height, mesh.position.y + spanDeckHeight)
        }
      }
      return height
    }
    const bridgeSurface = projects.groundHeight(x, z)
    if (bridgeSurface !== undefined) return bridgeSurface
    for (const pit of pits) {
      const dx = x - pit.x,
        dz = z - pit.z
      if (Math.abs(dx) > 2.3 || Math.abs(dz) > 2.3) continue
      const r = Math.hypot(dx, dz) / cutRadius(Math.atan2(dz, dx))
      if (r >= 1) continue
      const end = digRings.findIndex((limit, i) => i > 0 && limit >= r)
      const t = (r - digRings[end - 1]) / (digRings[end] - digRings[end - 1])
      return -pit.depth * THREE.MathUtils.lerp(ringDepths[end - 1], ringDepths[end], t)
    }
    return 0
  }
  function setDig(amount, cx = digX, cz = digZ) {
    let pit = pits.find((p) => Math.hypot(p.x - cx, p.z - cz) < 4.5)
    if (!pit) {
      openPit(cx, cz)
      const surface = new THREE.BufferGeometry()
      const mesh = put(scene, surface, digMat, 0, 0, 0, false)
      pit = { x: cx, z: cz, surface, mesh }
      pits.push(pit)
    }
    const digSurface = pit.surface
    const depth = Math.min(3, Math.max(0, amount)) * scoopDepth
    if (pit.depth === depth) return
    if (pit.depth !== undefined) digSurface.dispose()
    pit.depth = depth
    const pos = [],
      colors = [],
      indices = [],
      fresh = []
    for (let j = 0; j < digRings.length; j++)
      for (let i = 0; i < segments; i++) {
        const r = digRings[j],
          t = (i / segments) * TAU
        const rr = cutRadius(t) * r
        const elevation = ringDepths[j]
        const varY = 0.045 * Math.sin(t * 4 + 0.9) * Math.sin(r * Math.PI) * Math.min(depth, 1)
        pos.push(pit.x + Math.cos(t) * rr, -depth * elevation + varY, pit.z + Math.sin(t) * rr)
        const shade = 1 - Math.min(0.81, depth * 1.28) * elevation * (0.91 + 0.08 * Math.cos(t))
        const stratum = j === 4 ? 0.82 : 1
        fresh.push(depth > 0 ? Math.min(1, (1 - r) * 9) : 0)
        colors.push(
          shade * stratum,
          shade * stratum * (1 - (1 - shade) * 0.24),
          shade * stratum * (1 - (1 - shade) * 0.39),
        )
        if (j < digRings.length - 1) {
          const a = j * segments + i,
            b = j * segments + ((i + 1) % segments),
            c = a + segments,
            d = b + segments
          indices.push(a, d, c, a, b, d)
        }
      }
    if (depth > 0) {
      // Small freshly broken clods along one end of the rim and on the pit floor.
      const unit = faceted.attributes.position
      for (let n = 0; n < 11; n++) {
        const rim = n < 7
        const t = rim ? 1.8 + n * 0.33 : n * 2.39
        const radius = rim
          ? cutRadius(t) * (1.015 + 0.05 * Math.cos(n * 4))
          : digRadius * (0.13 + 0.14 * Math.abs(Math.sin(n)))
        const cx = pit.x + Math.cos(t) * radius,
          cz = pit.z + Math.sin(t) * radius
        const scale =
          (0.078 + 0.098 * Math.abs(Math.sin(n * 2.72 + 0.35))) * Math.min(1.45, 0.65 + depth * 0.5)
        const cy = (rim ? 0 : -depth) + scale * 0.22
        for (let i = 0; i < unit.count; i++) {
          indices.push(pos.length / 3)
          fresh.push(1)
          pos.push(
            cx + unit.getX(i) * scale * 1.72,
            cy + unit.getY(i) * scale * 0.73,
            cz + unit.getZ(i) * scale,
          )
          colors.push(rim ? 0.69 : 0.36, rim ? 0.56 : 0.26, rim ? 0.43 : 0.19)
        }
      }
    }
    digSurface.setAttribute('pitInterior', new THREE.Float32BufferAttribute(fresh, 1))
    digSurface.setIndex(indices)
    digSurface.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    digSurface.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    groundMap(digSurface)
    digSurface.computeVertexNormals()
    digSurface.computeBoundingSphere()
  }

  const fillPile = group(fillX, 0, fillZ, 0, scene)
  fillPile.name = 'Delivered sand'
  // Soil rolls away from the back of the tipping bed and settles in a rough cone.
  const moundPositions = [],
    moundColors = [],
    moundIndex = []
  const profile = [
    [0, 1],
    [0.22, 0.93],
    [0.41, 0.7],
    [0.65, 0.43],
    [0.82, 0.2],
    [1, 0],
  ]
  for (let j = 0; j < profile.length; j++)
    for (let i = 0; i < 20; i++) {
      const [r, h] = profile[j],
        t = (i * TAU) / 20,
        edge = 1 + 0.09 * Math.sin(t * 5) + 0.055 * Math.cos(t * 3)
      const y = h + (0.04 * Math.sin(i * 2.2 + j) + 0.024 * Math.sin(i * 3 - j)) * r
      moundPositions.push(
        r * edge * 1.63 * Math.cos(t) - 0.23 * (1 - r),
        Math.max(0.015, y),
        r * edge * 1.28 * Math.sin(t),
      )
      const col = new THREE.Color('#c89859').offsetHSL(
        0.008 * Math.cos(t),
        0,
        0.033 * Math.sin(t * 2 + j) + 0.02 * h,
      )
      moundColors.push(col.r, col.g, col.b)
      if (j < profile.length - 1) {
        const a = j * 20 + i,
          b = j * 20 + ((i + 1) % 20)
        moundIndex.push(a, b + 20, a + 20, a, b, b + 20)
      }
    }
  const mound = new THREE.BufferGeometry()
  mound.setIndex(moundIndex)
  mound.setAttribute('position', new THREE.Float32BufferAttribute(moundPositions, 3))
  mound.setAttribute('color', new THREE.Float32BufferAttribute(moundColors, 3))
  mound.computeVertexNormals()
  put(fillPile, mound, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 0, 0, 0)
  for (let i = 0; i < 7; i++) {
    const t = 0.28 + i * 0.74,
      r = 1.0 + 0.19 * Math.sin(i * 3.1),
      sz = 0.12 + 0.08 * Math.abs(Math.sin(i * 1.8))
    blob(
      fillPile,
      Math.cos(t) * r * 1.45,
      0.039,
      Math.sin(t) * r * 1.17,
      sz * 1.56,
      sz * 0.78,
      sz,
      '#c29a68',
      faceted,
    )
  }
  fillPile.visible = false

  // A low rounded pad of tamped earth. Closely spaced ripples and the warmer
  // exposed soil at its edges make the dozer's pass visible from the cab.
  const padPositions = [],
    padColors = [],
    padIndex = []
  const cols = 40,
    rows = 16
  for (let row = 0; row <= rows; row++) {
    const v = (row / rows) * 2 - 1
    for (let col = 0; col <= cols; col++) {
      const u = (col / cols) * 2 - 1
      const edge = 1 - Math.max(Math.abs(u), Math.abs(v))
      const lip = THREE.MathUtils.smoothstep(edge, 0, 0.24)
      const x = u * (2.02 - 0.27 * Math.abs(v) ** 4) + 0.04 * Math.sin(v * 4 + u) * lip
      const z = v * (1.46 - 0.31 * Math.abs(u) ** 4) + 0.05 * Math.cos(u * 6) * v
      const blade = Math.cos((u * 8 + 0.1 * Math.sin(v * 3)) * Math.PI)
      const tread = Math.abs(u) > 0.61 && Math.abs(u) < 0.79 ? 1 : 0
      const height = 0.012 + lip * (0.095 + blade * 0.019 - tread * 0.026)
      padPositions.push(x, height, z)
      const color = new THREE.Color('#cea16b').offsetHSL(
        0,
        0,
        (blade * 0.023 - tread * 0.033) * lip + 0.011 * Math.sin(row + col * 1.52),
      )
      padColors.push(color.r, color.g, color.b)
      if (row < rows && col < cols) {
        const a = row * (cols + 1) + col,
          b = a + 1,
          c = a + cols + 1,
          d = c + 1
        padIndex.push(a, c, b, b, c, d)
      }
    }
  }
  const padGeometry = new THREE.BufferGeometry()
  padGeometry.setAttribute('position', new THREE.Float32BufferAttribute(padPositions, 3))
  padGeometry.setAttribute('color', new THREE.Float32BufferAttribute(padColors, 3))
  padGeometry.setIndex(padIndex)
  padGeometry.computeVertexNormals()
  const maxPads = 16,
    gradedSites = []
  const pads = new THREE.InstancedMesh(
    padGeometry,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
    maxPads,
  )
  pads.name = 'Graded sand'
  pads.count = 0
  pads.receiveShadow = true
  scene.add(pads)

  function setFill(state, x = fillX, z = fillZ, fraction = 1) {
    fillPile.visible = state === 'pile' && fraction > 0
    if (fillPile.visible) {
      fillPile.position.set(x, 0, z)
      const height = Math.sqrt(fraction), width = Math.sqrt(height)
      fillPile.scale.set(width, height, width)
    }
    if (state !== 'flat') return
    // Overlapping deliveries are one finishing pass. Preserve distant pads
    // and recycle the oldest only when all sixteen places are occupied.
    const nearby = gradedSites.findIndex((site) => Math.abs(site.x - x) < 4.06 && Math.abs(site.z - z) < 2.95)
    if (nearby >= 0) gradedSites.splice(nearby, 1)
    else if (gradedSites.length === maxPads) gradedSites.shift()
    gradedSites.push({ x, z })
    const transform = new THREE.Matrix4()
    for (let i = 0; i < gradedSites.length; i++) {
      const site = gradedSites[i]
      pads.setMatrixAt(i, transform.makeTranslation(site.x, 0, site.z))
    }
    pads.count = gradedSites.length
    pads.instanceMatrix.needsUpdate = true
    pads.computeBoundingSphere()
  }

  // The water is still and graphic, with small glints and a pale fringe at island edges.
  const oceanMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.01 })
  oceanMat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 seaPosition;\n' +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nseaPosition = (modelMatrix * vec4(transformed,1.)).xyz;',
      )
    shader.fragmentShader =
      'varying vec3 seaPosition;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec2 oceanPoint=seaPosition.xz;
      float reach=smoothstep(18.,68.,length(oceanPoint));
      float wash=.24*sin(oceanPoint.x*.14+oceanPoint.y*.21)+.16*cos(oceanPoint.y*.39-oceanPoint.x*.16)+.10*cos(oceanPoint.y*.91+oceanPoint.x*.65);
      vec3 teal=mix(vec3(.091,.51,.51),vec3(.055,.34,.47),clamp(reach+wash*.38,0.,1.));
      diffuseColor.rgb*=teal*(.92+wash*.14);`,
      )
  }
  const sea = new THREE.PlaneGeometry(280, 280)
  sea.rotateX(-Math.PI / 2)
  put(fixed, sea, oceanMat, 0, -2.22, 0, false)
  const shallows = new THREE.MeshBasicMaterial({ color: '#82d4ce' })
  const foam = new THREE.MeshBasicMaterial({ color: '#d9efe0' })
  for (let i = 0; i < coastline.length; i++) {
    const a = coastline[i],
      b = coastline[(i + 1) % coastline.length],
      x = (a.x + b.x) * 0.5,
      z = (a.y + b.y) * 0.5
    const strip = blob(fixed, x * 1.045, -2.2, 2 + (z - 2) * 1.045, 2.12, 0.025, 1.8, shallows)
    strip.geometry = waterPatch
    strip.castShadow = false
    if (i % 3 !== 0) {
      const lap = blob(fixed, x * 1.06, -2.151, 2 + (z - 2) * 1.06, between(0.8, 2), 0.014, 0.13, foam)
      lap.rotation.y = -Math.atan2(b.y - a.y, b.x - a.x)
      lap.geometry = waterPatch
      lap.castShadow = false
    }
  }
  for (let i = 0; i < 155; i++) {
    const [x, z] = fromView(between(-61, 61), between(20, 88))
    const wave = blob(
      fixed,
      x,
      -2.18,
      z,
      between(0.35, 2.4),
      0.012,
      between(0.04, 0.13),
      i % 4 ? shallows : foam,
    )
    wave.rotation.y = 0.62
    wave.geometry = waterPatch
    wave.castShadow = false
  }

  const bark = '#805b40',
    leaf = ['#528d63', '#6da86e', '#84ad66', '#a5bd71', '#467c62']
  function tree(p, x, y, z, scale = 1, variant = 0) {
    const g = group(x, y, z, rng() * TAU, p)
    g.scale.setScalar(scale)
    cylinder(g, 0, 1.1, 0, 0.15, 0.25, 2.2, bark, 8)
    beam(g, [0, 1.15, 0], [-0.56, 2.06, 0], 0.115, bark)
    if (variant % 3 === 0) {
      for (let j = 0; j < 3; j++) {
        const cone = cylinder(
          g,
          0,
          1.8 + j * 0.66,
          0,
          0.07,
          1.12 - j * 0.21,
          1.64 - j * 0.16,
          leaf[(variant + j + 4) % leaf.length],
          8,
        )
        cone.rotation.y = j * 0.5
      }
    } else {
      blob(g, -0.5, 2.28, 0, 0.91, 1.04, 0.91, leaf[variant % 5], softRock)
      blob(g, 0.36, 2.62, 0.08, 0.92, 1.23, 0.94, leaf[(variant + 1) % 5], softRock)
      blob(g, 0.07, 3.1, 0, 0.88, 0.94, 0.86, leaf[variant % 5], softRock)
    }
  }
  const cliffMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide })
  // Muted overlapping hills recede behind the bay.
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < 8; i++) {
      const u = -106 + i * 30 + (layer === 0 ? 10 : 0),
        v = layer === 0 ? 105 : 82
      const [x, z] = fromView(u, v + between(-6, 6)),
        land = group(x, -2.62, z, 0.62)
      const h = between(2.1, 5.4)
      blob(land, 0, 0, 0, between(16, 25), h, between(5, 9), layer === 0 ? '#84aab5' : '#84a9a7', softRock)
      blob(
        land,
        7,
        -0.26,
        1,
        between(7, 14),
        h * 0.67,
        between(3, 6),
        layer === 0 ? '#94b2bb' : '#88aba7',
        softRock,
      )
    }
  }
  function cliffIsland(u, v, w, d, h, trees, tint) {
    const [x, z] = fromView(u, v)
    const p = group(x, -2.22, z, 0.62)
    const count = 26,
      contour = [],
      slope = []
    const seed = between(0, TAU)
    for (let i = 0; i < count; i++) {
      const t = (i * TAU) / count,
        variation =
          1 +
          0.088 * Math.sin(3 * t + seed) +
          0.048 * Math.sin(6 * t + seed * 0.5) +
          0.028 * Math.cos(8 * t - seed)
      contour.push([Math.cos(t) * w * variation, Math.sin(t) * d * variation])
      slope.push(0.87 + 0.09 * Math.sin(t * 2 + seed) + 0.075 * Math.cos(t * 3 - seed))
    }
    const levels = [
      [1.065, 0],
      [1, 0.17],
      [0.95, 0.36],
      [0.92, 0.47],
      [0.89, 0.76],
      [0.84, 0.91],
      [0.78, 1],
    ]
    const shades = [tint, '#c69675', '#d5aa81', '#c89c78', '#d2b58a', '#90b47d']
    const verts = [],
      colors = []
    function vertex(i, level) {
      const t = (i * TAU) / count,
        [factor, y] = levels[level]
      const scale = factor + (level === 3 ? 0.015 * Math.cos(t * 3 + seed) : 0)
      return [contour[i][0] * scale, h * y * slope[i], contour[i][1] * scale]
    }
    for (let level = 0; level < levels.length - 1; level++) {
      for (let i = 0; i < count; i++) {
        const k = (i + 1) % count,
          shade = new THREE.Color(shades[level]).offsetHSL(
            0,
            0,
            0.026 * Math.sin(i * 0.72 + seed) + between(-0.015, 0.015),
          )
        for (const v of [
          vertex(i, level),
          vertex(i, level + 1),
          vertex(k, level + 1),
          vertex(i, level),
          vertex(k, level + 1),
          vertex(k, level),
        ]) {
          verts.push(...v)
          colors.push(shade.r, shade.g, shade.b)
        }
      }
    }
    for (let i = 0; i < count; i++) {
      const shade = new THREE.Color('#8bb079').offsetHSL(0, 0, 0.025 * Math.sin(i))
      for (const v of [[0, h * 1.04, 0], vertex((i + 1) % count, 6), vertex(i, 6)]) {
        verts.push(...v)
        colors.push(shade.r, shade.g, shade.b)
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    put(p, geo, cliffMat, 0, 0, 0)
    // Lobed green hillocks and clusters of trees soften the sandstone rim.
    if (trees > 6) {
      for (let i = 0; i < 4; i++) {
        const x = between(-0.26, 0.26) * w,
          z = between(-0.29, 0.29) * d
        blob(
          p,
          x,
          h * 0.91,
          z,
          w * between(0.24, 0.5),
          h * between(0.21, 0.42),
          d * between(0.36, 0.6),
          ['#87a977', '#91af78', '#98b47e', '#83a978'][i],
          softRock,
        )
      }
    }
    const groves = []
    for (let i = 0; i < Math.max(1, Math.round(trees / 4)); i++) {
      const t = rng() * TAU,
        r = Math.sqrt(rng()) * 0.6
      groves.push([Math.cos(t) * w * r, Math.sin(t) * d * r])
    }
    for (let i = 0; i < trees; i++) {
      const [cx, cz] = groves[i % groves.length]
      const tx = cx + between(-0.13, 0.13) * w,
        tz = cz + between(-0.15, 0.15) * d
      const r = Math.hypot(tx / w, tz / d),
        angle = (Math.atan2(tz / d, tx / w) + TAU) % TAU
      const edge = slope[Math.floor((angle / TAU) * count) % count],
        elev = h * (1.04 - ((1.04 - edge) * r) / 0.78)
      tree(p, tx, elev - 0.09, tz, between(0.51, 1.1), i % 4)
      if (i % 3 === 0)
        blob(p, tx + 0.54, elev + 0.05, tz + 0.42, 1.02, 0.52, 0.71, leaf[(i + 2) % 5], softRock)
    }
    for (let i = 0; i < 9; i++) {
      const t = rng() * TAU,
        rx = Math.cos(t) * w,
        rz = Math.sin(t) * d
      const stone = blob(
        p,
        rx,
        0.12,
        rz,
        between(0.59, 1.44),
        between(0.43, 1.08),
        between(0.62, 1.4),
        i % 2 ? '#b8a78d' : '#b99e7f',
        softRock,
      )
      stone.rotation.y = t
      const surf = put(p, waterPatch, shallows, rx, 0.043, rz, false)
      surf.scale.set(2.6, 1, 1.65)
      surf.rotation.y = t
      const lip = put(p, waterPatch, foam, rx, 0.055, rz, false)
      lip.scale.set(1.59, 1, 1.04)
      lip.rotation.y = t
    }
    return p
  }
  cliffIsland(-31, 43, 17, 7, 5.3, 25, '#bda08a')
  cliffIsland(-13, 61, 13, 6, 3.2, 22, '#ae9989')
  const lighthouseLand = cliffIsland(14, 39, 7.2, 3.6, 2.8, 4, '#c69777')
  cliffIsland(42, 43, 16, 8, 7.2, 23, '#bc9d80')
  cliffIsland(35, 68, 16, 6.2, 6.9, 22, '#baa18b')
  cliffIsland(-45, 20, 10, 5.8, 3.5, 8, '#c4a17d')

  // A striped lighthouse gives the water a recognizable landmark.
  const light = group(0, 2.8, 0, 0, lighthouseLand)
  cylinder(light, 0, 0.2, 0, 0.89, 1.03, 0.4, '#a09b83', 12)
  cylinder(light, 0, 0.92, 0, 0.65, 0.79, 1.15, '#f9e3be', 14)
  cylinder(light, 0, 1.97, 0, 0.56, 0.67, 0.95, '#cb624c', 14)
  cylinder(light, 0, 2.91, 0, 0.49, 0.56, 0.93, '#fff0ce', 14)
  cylinder(light, 0, 3.45, 0, 0.75, 0.7, 0.19, '#40595e', 14)
  cylinder(light, 0, 3.83, 0, 0.4, 0.42, 0.67, '#b1e6e3', 10)
  for (let j = 0; j < 6; j++) {
    const t = (j / 6) * TAU
    cylinder(light, 0.4 * Math.cos(t), 3.8, 0.4 * Math.sin(t), 0.037, 0.037, 0.66, '#486069', 6)
  }
  cylinder(light, 0, 4.25, 0, 0.08, 0.64, 0.4, '#b85040', 14)
  cylinder(light, 0, 4.56, 0, 0.045, 0.045, 0.25, '#546469', 6)
  box(light, 0, 1.2, -0.69, 0.2, 0.3, 0.05, '#495f63')
  box(light, 0, 0.7, -0.76, 0.36, 0.7, 0.06, '#7c6757')

  // A distant sailboat can be spotted between the islands.
  const boat = viewGroup(2.4, 36, 0.9, -2.12)
  blob(boat, 0, 0.15, 0, 0.46, 0.23, 1.24, '#c57852', softRock)
  beam(boat, [0, 0.15, 0], [0, 2.65, 0], 0.045, '#976e4d')
  function sail(positions, color) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    g.computeVertexNormals()
    put(boat, g, new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide }), 0, 0, 0, false)
  }
  sail([0, 2.52, 0, 0, 0.59, 0.97, 0.1, 0.55, 0.06], '#f6deb1')
  sail([0, 2.1, -0.06, 0, 0.55, -0.89, 0.06, 0.55, -0.07], '#df8861')

  function cloud(u, v, y, size) {
    const [x, z] = fromView(u, v),
      p = group(x, y, z, 0.62)
    p.scale.setScalar(size)
    for (const [a, b, c, sw, sh, sd] of [
      [-2.1, 0, 0, 1.5, 0.52, 0.79],
      [-1.02, 0.35, 0, 1.5, 1, 1.1],
      [0.45, 0.68, 0, 1.55, 1.33, 1.08],
      [1.91, 0.27, 0.15, 1.28, 0.88, 0.89],
      [2.83, -0.06, 0, 1.05, 0.48, 0.69],
      [0, -0.1, 0.08, 2.4, 0.53, 1.12],
    ]) {
      const part = blob(p, a, b, c, sw, sh, sd, '#fff0d6')
      part.castShadow = false
    }
  }
  cloud(-31, 56, 10, 1.76)
  cloud(-6, 61, 11, 1.38)
  cloud(25, 60, 9.5, 1.58)
  cloud(46, 45, 19, 1.2)
  cloud(-48, 42, 16, 1)
  cloud(6, 76, 8, 0.95)

  const yellow = '#ebad3e',
    golden = '#ce8232',
    cream = '#ffefc9',
    steel = '#53656a',
    dark = '#485356'
  // Trussed tower crane with its hoist, operator cab, concrete ballast and ladders.
  const crane = viewGroup(-11.0, 12.7, -2.62)
  cameraObstacles.push({ x: crane.position.x, z: crane.position.z, radius: 0.96, height: 8.6 })
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      box(crane, a * 0.68, 0.17, b * 0.68, 0.82, 0.34, 0.82, '#a69b83')
      beam(crane, [a * 0.57, 0.32, b * 0.57], [a * 0.57, 6.32, b * 0.57], 0.082, yellow)
    }
  for (let i = 0; i < 5; i++) {
    const y = 0.38 + 1.15 * i,
      topY = y + 1.15
    for (const side of [-0.57, 0.57]) {
      beam(crane, [-0.57, y, side], [0.57, i % 2 ? topY : y, side], 0.043, golden)
      beam(crane, [-0.57, i % 2 ? topY : y, side], [0.57, i % 2 ? y : topY, side], 0.061, yellow)
      beam(crane, [side, y, -0.57], [side, topY, 0.57], 0.063, yellow)
      beam(crane, [side, y, 0.57], [side, y, -0.57], 0.054, golden)
    }
  }
  for (let i = 0; i < 17; i++)
    beam(crane, [-0.16, 0.5 + i * 0.32, -0.61], [0.16, 0.5 + i * 0.32, -0.61], 0.023, steel)
  for (const x of [-0.16, 0.16]) beam(crane, [x, 0.4, -0.61], [x, 6, -0.61], 0.026, steel)
  box(crane, 0, 6.15, 0, 1.66, 0.25, 1.56, golden)
  cylinder(crane, 0, 6.46, 0, 0.57, 0.63, 0.4, dark, 14)
  const jib = group(0, 6.68, 0, 0, crane)
  for (const z of [-0.32, 0.32]) beam(jib, [-3.65, 0, z], [7.08, 0, z], 0.085, yellow)
  beam(jib, [-3.65, 0.69, 0], [7.08, 0.46, 0], 0.075, yellow)
  for (let i = 0; i < 13; i++) {
    const x = -3.65 + i * 0.83,
      y = 0.69 - (i / 13) * 0.23
    for (const z of [-0.32, 0.32]) {
      beam(jib, [x, 0, z], [x + 0.43, y, 0], 0.041, golden)
      beam(jib, [x + 0.43, y, 0], [x + 0.83, 0, z], 0.041, yellow)
    }
    beam(jib, [x, 0, -0.32], [x, 0, 0.32], 0.045, golden)
  }
  beam(jib, [-0.46, 0.08, 0], [0.04, 1.91, 0], 0.09, yellow)
  beam(jib, [0.6, 0.08, 0], [0.04, 1.91, 0], 0.09, yellow)
  beam(jib, [0.04, 1.88, 0], [5.87, 0.36, 0], 0.028, steel)
  beam(jib, [0.04, 1.88, 0], [-3.24, 0.5, 0], 0.028, steel)
  for (let i = 0; i < 3; i++)
    box(jib, -3.22 + i * 0.34, -0.11, 0, 0.3, 0.83, 1.05, i % 2 ? '#9b9f91' : '#adb0a0')
  box(jib, 0.03, -0.12, -0.76, 1.03, 0.22, 0.85, golden)
  box(jib, 0.04, 0.32, -0.76, 0.86, 0.72, 0.69, '#e7bc69')
  box(jib, 0.04, 0.37, -1.12, 0.66, 0.48, 0.025, '#608c98')
  box(jib, 0.49, 0.37, -0.76, 0.035, 0.47, 0.47, '#739ca3')
  box(jib, 0, 0.74, -0.76, 1.1, 0.12, 0.87, cream)
  box(jib, 4.87, -0.08, 0, 0.56, 0.18, 0.84, '#526364')
  for (const side of [-0.09, 0.09]) beam(jib, [4.87 + side, -0.13, 0], [4.87 + side, -2.14, 0], 0.023, dark)
  box(jib, 4.87, -2.22, 0, 0.37, 0.31, 0.23, golden)
  const craneHook = put(
    jib,
    new THREE.TorusGeometry(0.14, 0.045, 7, 12, Math.PI * 1.65),
    dark,
    4.87,
    -2.45,
    0,
  )
  craneHook.rotation.z = 0.6

  function cone(p, x, z, s = 1) {
    const g = group(x, 0, z, between(0, 0.1), p)
    g.scale.setScalar(s)
    box(g, 0, 0.07, 0, 0.55, 0.13, 0.55, '#735e51')
    box(g, 0, 0.139, 0, 0.5, 0.055, 0.5, '#c96137')
    cylinder(g, 0, 0.285, 0, 0.151, 0.22, 0.25, '#ea7b42', 12)
    cylinder(g, 0, 0.467, 0, 0.111, 0.154, 0.118, cream, 12)
    cylinder(g, 0, 0.615, 0, 0.055, 0.114, 0.19, '#eb7947', 12)
    cylinder(g, 0, 0.722, 0, 0.048, 0.055, 0.025, '#dd7541', 12)
  }
  function barrier(p, x, z, rotation = 0) {
    const g = group(x, 0, z, rotation, p)
    for (const a of [-0.92, 0.92]) {
      box(g, a, 0.501, 0, 0.13, 0.98, 0.14, '#745f48')
      box(g, a, 0.1, 0, 0.34, 0.2, 0.63, '#7c7564')
    }
    box(g, 0, 0.74, 0, 2.52, 0.38, 0.16, cream)
    for (let i = -2; i <= 2; i++) {
      const strip = box(g, i * 0.47, 0.74, -0.088, 0.235, 0.38, 0.012, '#df7950')
      strip.geometry = strip.geometry.clone()
      const p = strip.geometry.attributes.position
      for (let j = 0; j < p.count; j++) p.setX(j, p.getX(j) + p.getY(j) * 0.74)
      p.needsUpdate = true
    }
    for (const a of [-0.91, 0.91]) {
      box(g, a, 0.99, 0, 0.19, 0.15, 0.16, '#79624b')
      blob(g, a, 1.121, 0, 0.113, 0.121, 0.11, '#f3a448')
    }
  }
  for (const { x, z, yaw } of barriers) {
    const edge = group(x, 0, z, yaw)
    barrier(edge, 0, 0)
  }
  for (const [x, z, scale] of cones) cone(fixed, x, z, scale)

  // Timber safety fence with short open sections on the horizon.
  function fence(uStart, uEnd, v) {
    const length = uEnd - uStart,
      n = Math.max(2, Math.round(length / 2.95))
    let last
    for (let i = 0; i <= n; i++) {
      const uv = uStart + (length * i) / n
      const [x, z] = fromView(uv, v + 0.25 * Math.sin(i * 0.8))
      box(fixed, x, 0.56, z, 0.155, 1.13, 0.155, '#9b7151')
      box(fixed, x, 1.13, z, 0.176, 0.09, 0.176, '#d7ad79')
      if (last) {
        for (const y of [0.4, 0.81]) beam(fixed, [last[0], y, last[1]], [x, y, z], 0.056, '#bb9067')
      }
      last = [x, z]
    }
  }
  fence(-15, -5.7, 15)
  fence(3.2, 15.2, 16.9)
  // A sea-green site office, window awning, step and white-framed door.
  const office = viewGroup(10.3, 15.6, 0.21)
  cameraObstacles.push({ x: office.position.x, z: office.position.z, radius: 2.45, height: 2.75 })
  for (const x of [-1.4, 1.4]) box(office, x, 0.19, 0, 0.45, 0.36, 1.7, '#a59a80')
  box(office, 0, 1.35, 0, 4.0, 2.23, 2.1, '#69988d')
  for (let i = 0; i < 17; i++) box(office, -1.9 + 0.238 * i, 1.39, -1.061, 0.037, 2.08, 0.028, '#83aa99')
  for (const x of [-1.97, 1.97]) box(office, x, 1.38, -1.087, 0.11, 2.2, 0.09, '#e0c498')
  box(office, 0, 2.49, 0, 4.25, 0.18, 2.34, '#e8c999')
  box(office, 0, 2.6, 0, 4.31, 0.1, 2.4, '#596a64')
  box(office, -0.65, 1.55, -1.1, 1.42, 0.88, 0.07, '#f0d7b1')
  box(office, -0.65, 1.55, -1.15, 1.25, 0.7, 0.05, '#628b8d')
  box(office, -0.65, 1.55, -1.185, 0.06, 0.71, 0.05, '#e4d8ba')
  const awning = box(office, -0.65, 2.1, -1.28, 1.72, 0.1, 0.53, '#bf7852')
  awning.rotation.x = -0.15
  box(office, 1.14, 1.23, -1.1, 0.89, 1.95, 0.09, '#e7d0a6')
  box(office, 1.14, 1.24, -1.16, 0.69, 1.76, 0.06, '#bc8962')
  box(office, 1.14, 1.6, -1.21, 0.48, 0.55, 0.06, '#7c9a98')
  box(office, 1.37, 1.11, -1.23, 0.07, 0.09, 0.04, dark)
  box(office, 1.12, 0.16, -1.47, 1.1, 0.28, 0.59, '#a29a85')
  cylinder(office, -1.02, 2.97, 0.45, 0.1, 0.1, 0.7, '#67736c', 9)
  cylinder(office, -1.02, 3.35, 0.45, 0.18, 0.14, 0.12, '#405757', 9)

  // Wind sock and supply stacks make the yard look occupied without blocking play.
  const windsock = viewGroup(6.6, 15.2, 0.24)
  cylinder(windsock, 0, 1.86, 0, 0.037, 0.063, 3.72, '#8a8477')
  blob(windsock, 0, 3.77, 0, 0.082, 0.08, 0.08, '#f1cb80')
  for (let i = 0; i < 5; i++) {
    const a = 1 - i / 5,
      b = 1 - (i + 1) / 5
    const tube = cylinder(
      windsock,
      0.17 + i * 0.27,
      3.62 + i * 0.015,
      0,
      0.055 + b * 0.15,
      0.055 + a * 0.15,
      0.285,
      i % 2 ? cream : '#e58050',
      10,
    )
    tube.rotation.z = -Math.PI * 0.49
  }
  const supplies = viewGroup(-13.0, 8.4, -0.86)
  for (const x of [-1.08, 1.08]) box(supplies, x, 0.12, 0, 0.26, 0.23, 2.6, '#856344')
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 3 - j; i++) {
      const z = (i - (2 - j) / 2) * 0.75,
        y = 0.58 + j * 0.65
      const pipe = cylinder(supplies, 0, y, z, 0.389, 0.389, 3.14, '#8b9b93', 16)
      pipe.rotation.z = Math.PI / 2
      for (const x of [-1.583, 1.583]) {
        const hole = cylinder(supplies, x, y, z, 0.285, 0.285, 0.012, '#405c5a', 16)
        hole.rotation.z = Math.PI / 2
        const ring = put(supplies, new THREE.TorusGeometry(0.344, 0.041, 6, 16), '#aeb4a3', x, y, z)
        ring.rotation.y = Math.PI / 2
      }
    }
  const lumber = viewGroup(13.9, 12.14, -0.94)
  for (const x of [-0.9, 0.9]) box(lumber, x, 0.11, 0, 0.3, 0.2, 1.83, '#795d45')
  for (let y = 0; y < 4; y++)
    for (let row = 0; row < 5; row++) {
      box(
        lumber,
        between(-0.06, 0.06),
        0.29 + y * 0.182,
        (row - 2) * 0.3,
        3.08,
        0.15,
        0.276,
        ['#b9885c', '#d6a36f', '#c39162'][(y + row) % 3],
      )
    }
  for (const x of [-0.85, 0.85]) box(lumber, x, 0.93, 0, 0.095, 0.03, 1.49, '#6b7770')

  const yardTrees = [
    [-15.1, 13.7, 1.04],
    [-16.4, 11.4, 0.88],
    [-19.0, 8.9, 1.27],
    [-17.9, 5.7, 0.76],
    [14.2, 16.2, 0.94],
    [17, 14.4, 1.07],
    [17.7, 11, 0.9],
    [19, 4.4, 1.23],
    [19.9, 2.3, 0.77],
    [-19.1, 0.2, 0.87],
  ]
  for (let i = 0; i < yardTrees.length; i++) {
    const [u, v, s] = yardTrees[i],
      [x, z] = fromView(u, v)
    blob(fixed, x, 0.035, z, 1.97 * s, 0.19, 1.63 * s, '#95a76b', softRock)
    tree(fixed, x, 0.12, z, s, i % 4)
    cameraObstacles.push({ x, z, radius: 1.4 * s, height: 0.12 + 4.1 * s })
    for (let j = 0; j < 3; j++)
      blob(
        fixed,
        x + between(-1.6, 1.6),
        0.2,
        z + between(-1.1, 1.1),
        between(0.43, 0.88),
        between(0.28, 0.65),
        0.67,
        leaf[(i + j) % 5],
        softRock,
      )
  }
  for (let i = 0; i < 112; i++) {
    const x = between(-16, 17),
      z = between(-12, 17)
    if (Math.hypot(x - digX, z - digZ) < 2.33 || Math.hypot(x - fillX, z - fillZ) < 2.3) continue
    const s = between(0.031, 0.125) * (i % 10 === 0 ? 1.7 : 1)
    const pebble = blob(
      fixed,
      x,
      s * 0.28,
      z,
      s * 1.45,
      s * 0.49,
      s,
      ['#c39263', '#d4a778', '#b59c76', '#d1b892'][i % 4],
      faceted,
    )
    pebble.rotation.y = rng() * TAU
  }
  // Coastal rock gardens hug the outer corners of the worksite.
  for (const [x, z] of rockGardens) {
    for (let i = 0; i < 5; i++) {
      const sz = between(0.18, 0.61),
        px = x + between(-1, 1),
        pz = z + between(-0.8, 0.8)
      const rock = blob(
        fixed,
        px,
        0.11,
        pz,
        sz * 1.16,
        sz * 0.77,
        sz,
        ['#a5947e', '#b3ac94', '#b4a083'][i % 3],
        softRock,
      )
      rock.rotation.y = rng() * TAU
      if (i % 2 === 0)
        for (let j = 0; j < 3; j++) {
          const stalk = cylinder(
            fixed,
            px + 0.28 + j * 0.07,
            0.17,
            pz + 0.14,
            0.006,
            0.054,
            between(0.27, 0.5),
            j % 2 ? '#95a568' : '#abb57c',
            4,
          )
          stalk.rotation.z = (j - 1) * 0.39
        }
    }
  }

  const birds = []
  for (const [u, v, h, s] of [
    [2.3, 32, 8.3, 0.48],
    [4, 32.4, 8.8, 0.35],
    [19, 38, 5.4, 0.41],
    [-9, 36, 6.6, 0.33],
  ]) {
    const [x, z] = fromView(u, v),
      p = group(x, h, z, 0.56, coast)
    p.scale.setScalar(s)
    const left = group(0, 0, 0, 0, p),
      rightWing = group(0, 0, 0, 0, p)
    for (const [wing, sign] of [
      [left, -1],
      [rightWing, 1],
    ]) {
      const a = blob(wing, sign * 0.31, 0.07, 0, 0.38, 0.071, 0.11, '#f9eddb')
      a.rotation.z = sign * 0.25
      const tip = blob(wing, sign * 0.8, 0.087, -0.025, 0.26, 0.056, 0.084, '#687a7a')
      tip.rotation.z = -sign * 0.24
    }
    birds.push({ p, left, rightWing, x, z, h, phase: rng() * TAU })
  }

  // The opposite shore comes into view while reversing or turning around.
  const harbor = cliffIsland(18, -40, 6.7, 4.1, 2.0, 0, '#bda285')
  const hut = group(0.6, 2.06, 0.33, 0.26, harbor)
  box(hut, 0, 0.8, 0, 2.9, 1.6, 1.85, '#e4d7b6')
  for (const sign of [-1, 1]) {
    const roof = box(hut, 0, 1.74, sign * 0.55, 3.36, 0.18, 1.35, '#bc5948')
    roof.rotation.x = sign * 0.39
    box(hut, sign * 1.4, 0.79, 0.956, 0.12, 1.58, 0.08, '#70a49d')
  }
  box(hut, -0.59, 0.7, 0.959, 0.9, 1.42, 0.09, '#659b98')
  box(hut, 0.65, 1.01, 0.961, 0.77, 0.6, 0.1, '#f2dfbe')
  box(hut, 0.65, 1.01, 1.026, 0.62, 0.44, 0.05, '#638e97')
  box(hut, 0.65, 1.01, 1.063, 0.055, 0.43, 0.04, '#e1ccac')
  box(hut, 0.69, 2.01, -0.33, 0.3, 0.88, 0.32, '#b58c70')
  for (const [tx, tz, scale] of [
    [-2.6, -0.6, 0.79],
    [-1.9, -1.7, 0.74],
    [2.5, -1.56, 0.94],
    [3.3, -1.0, 0.62],
  ])
    tree(harbor, tx, 1.84, tz, scale, tx < 0 ? 1 : 0)
  for (const z of [3.7, 5.25])
    for (const x of [-0.55, 0.55]) cylinder(harbor, x, 0.57, z, 0.085, 0.11, 1.12, '#927755', 8)
  for (let i = 0; i < 11; i++)
    box(harbor, 0, 1.08, 3.55 + i * 0.19, 1.45, 0.12, 0.17, i % 3 ? '#ae8960' : '#c49b6a')
  cliffIsland(-35, -29, 6.0, 3.3, 1.8, 5, '#c7a582')
  cliffIsland(44, -20, 7.5, 4.1, 2.4, 8, '#bfa58a')
  for (const [u, v] of [
    [4, -33],
    [-5, -38],
    [35, -10],
    [-33, 0],
  ]) {
    const buoy = viewGroup(u, v, 0, -2.2)
    cylinder(buoy, 0, 0.24, 0, 0.24, 0.46, 0.54, '#d96f4e', 12)
    cylinder(buoy, 0, 0.58, 0, 0.19, 0.23, 0.2, '#efdbc1', 12)
    cylinder(buoy, 0, 0.77, 0, 0.115, 0.18, 0.18, '#d97750', 10)
    const ring = put(buoy, new THREE.TorusGeometry(0.098, 0.027, 6, 12), '#67736c', 0, 0.95, 0)
    ring.rotation.y = 0.6
  }
  for (let i = 0; i < 60; i++) {
    const [x, z] = fromView(between(-48, 48), between(-57, -23))
    const glint = put(fixed, waterPatch, i % 4 ? shallows : foam, x, -2.18, z, false)
    glint.scale.set(between(0.43, 1.9), 1, between(0.055, 0.11))
    glint.rotation.y = 0.68
  }
  cloud(10, -53, 8.2, 1.35)
  cloud(-30, -45, 10, 1.18)
  cloud(36, -44, 7.5, 1.0)
  cloud(53, 0, 10.6, 1.3)
  cloud(-50, -6, 9.3, 0.96)

  // Batch static geometry by material and shadow settings for a low draw-call count.
  fixed.updateMatrixWorld(true)
  const batches = new Map()
  const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })
  fixed.traverse((obj) => {
    if (!obj.isMesh) return
    const original = obj.material
    const solid =
      original !== oceanMat &&
      original.isMeshStandardMaterial &&
      !original.map &&
      !original.vertexColors &&
      original.side === THREE.FrontSide
    const mat = solid ? solidMat : original,
      key = mat.uuid + '|' + obj.castShadow
    if (!batches.has(key)) batches.set(key, { mat, cast: obj.castShadow, parts: [] })
    const geo = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone()
    if (!mat.map) geo.deleteAttribute('uv')
    if (solid) {
      const colors = new Float32Array(geo.attributes.position.count * 3)
      for (let i = 0; i < colors.length; i += 3) original.color.toArray(colors, i)
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    } else if (!mat.vertexColors) geo.deleteAttribute('color')
    geo.applyMatrix4(obj.matrixWorld)
    batches.get(key).parts.push(geo)
  })
  scene.remove(fixed)
  for (const { mat, cast, parts } of batches.values()) {
    const geo = mergeGeometries(parts, false)
    if (!geo) throw new Error('Could not batch yard geometry.')
    put(coast, geo, mat, 0, 0, 0, cast)
    for (const part of parts) part.dispose()
  }

  const shoreObstacles = [...cameraObstacles]
  const beachMap = sand.map
  const skies = {
    free: ['#d0e7f2', '#91caf0', '#4a95dc', '#c0dcec'],
    sandpit: ['#ffdcba', '#eebcc0', '#8bb8e2', '#f1d6c6'],
    pond: ['#e6efd3', '#b5dbca', '#83b8c2', '#cfdfc4'],
    road: ['#f4d6b7', '#bed2de', '#90b3d4', '#d8cec5'],
    depot: ['#d3e2ef', '#96c8ea', '#5697d1', '#c4d7e2'],
    bridge: ['#ece8ee', '#b9c9e2', '#879cca', '#c8cbd7'],
  }
  let levelId = 'free', scenery, localTime = 0, finishedAt = null
  function enterDestination(id) {
    localTime = 0
    finishedAt = null
    if (levelId === id) {
      scenery?.update(0, null)
      return
    }
    if (scenery) {
      scene.remove(scenery.root)
      scenery.dispose()
      if (sand.map !== beachMap) sand.map.dispose()
    }
    levelId = id
    coast.visible = id === 'free'
    scenery = coast.visible ? null : createLevelScenery(id)
    if (scenery) scene.add(scenery.root)
    cameraObstacles.splice(0, cameraObstacles.length, ...(scenery?.obstacles ?? shoreObstacles))
    top = coast.visible ? island : mainland
    sand.map = digMat.map = coast.visible ? beachMap : (sandMap ?? paintLevelGround(id, surfaceSize))
    const [low, mid, high, fog] = skies[id]
    skyMat.uniforms.low.value.set(low)
    skyMat.uniforms.mid.value.set(mid)
    skyMat.uniforms.high.value.set(high)
    scene.fog.color.set(fog)
    refreshGround()
  }

  const projects = createProjects(scene)
  function setProject(id, stage, complete, sites) {
    projects.setProject(id, stage, complete, sites)
    if (!complete) finishedAt = null
    else if (finishedAt === null) finishedAt = localTime
  }
  const cargoMeshes = new Map()
  function setCargo(items) {
    const present = new Set()
    for (const item of items) {
      present.add(item.id)
      let mesh = cargoMeshes.get(item.id)
      if (mesh && mesh.userData.kind !== item.kind) {
        scene.remove(mesh)
        mesh = undefined
      }
      if (!mesh) {
        mesh = createCargo(item.kind)
        mesh.userData.kind = item.kind
        mesh.userData.cargoId = item.id
        cargoMeshes.set(item.id, mesh)
        scene.add(mesh)
      }
      mesh.visible = !item.carried
      mesh.position.set(item.x, item.y ?? 0, item.z)
      mesh.rotation.y = item.yaw ?? 0
    }
    for (const [id, mesh] of cargoMeshes) {
      if (!present.has(id)) {
        scene.remove(mesh)
        cargoMeshes.delete(id)
      }
    }
  }
  function resetWorksite(id = levelId) {
    setCargo([])
    sandbox = null
    if (editableSurface) editableSurface.visible = false
    if (beachBall) beachBall.visible = false
    if (top.holes.length) {
      for (const { mesh, surface } of pits) {
        scene.remove(mesh)
        surface.dispose()
      }
      pits.length = 0
      top.holes.length = 0
      refreshGround()
    }
    gradedSites.length = 0
    pads.count = 0
    fillPile.visible = false
    projects.setProject('free')
    enterDestination(id)
  }

  function update(dt, time, ball) {
    if (ball) {
      if (!beachBall) {
        const shell = new THREE.SphereGeometry(ballRadius, 36, 20).toNonIndexed()
        const points = shell.attributes.position
        const colors = []
        const stripes = ['#e66c4e', '#fdf1cf', '#40a9a4', '#fdf1cf', '#f1bb47', '#fdf1cf']
        for (let i = 0; i < points.count; i += 3) {
          const angle = Math.atan2(points.getZ(i) + points.getZ(i + 1) + points.getZ(i + 2),
            points.getX(i) + points.getX(i + 1) + points.getX(i + 2))
          const panel = Math.floor((angle / TAU + 1) * stripes.length) % stripes.length
          const color = new THREE.Color(Math.abs(points.getY(i + 1)) > ballRadius * 0.95 ? '#ffe4aa' : stripes[panel])
          for (let j = 0; j < 3; j++) colors.push(color.r, color.g, color.b)
        }
        shell.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
        beachBall = put(scene, shell, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56 }), 0, 0, 0)
        beachBall.name = 'Striped beach ball'
      }
      beachBall.visible = true
      beachBall.position.set(ball.x, groundHeight(ball.x, ball.z) + ballRadius, ball.z)
      beachBall.rotation.set(ball.rollX, 0, ball.rollZ)
    }
    projects.update(time)
    if (scenery) {
      localTime += dt
      scenery.update(localTime, finishedAt)
      return
    }
    for (const { p, left, rightWing, x, z, h, phase } of birds) {
      const swing = Math.sin(time * 1.8 + phase) * 0.24
      left.rotation.z = -swing
      rightWing.rotation.z = swing
      p.position.set(
        x + Math.sin(time * 0.12 + phase) * 2.1,
        h + Math.sin(time * 0.52 + phase) * 0.16,
        z + Math.cos(time * 0.12 + phase) * 0.48,
      )
    }
  }
  return {
    update,
    setDig,
    setSandboxSand,
    setFill,
    setCargo,
    groundHeight,
    resetWorksite,
    setProject,
    cameraObstacles,
  }
}
