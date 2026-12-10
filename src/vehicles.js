import * as THREE from 'three'
import { craneReachOffset } from './worksite-geometry.js'
import { createCargo } from './cargo.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Vehicle-local +Z is forward. Each moving assembly is batched independently.
const colors = {
  yellow: '#ffc329',
  yellowLight: '#ffda56',
  yellowDark: '#d89413',
  black: '#243339',
  rubber: '#293639',
  tread: '#39484a',
  dark: '#17292d',
  steel: '#687b79',
  silver: '#c4d2c8',
  cream: '#fff2ca',
  glass: '#68aeb4',
  red: '#f56640',
  redLight: '#ff8255',
  orange: '#fba136',
  bed: '#eea83e',
  green: '#36a991',
  greenLight: '#6ac9a3',
  teal: '#207768',
  sand: '#cd9150',
}
const surfaces = {
  reflector: new THREE.MeshBasicMaterial({ vertexColors: true }),
  paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.12 }),
  rubber: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.89 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.48 }),
  glass: new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.22,
    metalness: 0.12,
    transparent: true,
    opacity: 0.53,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
}
const axisY = new THREE.Vector3(0, 1, 0)
const v = (p) => new THREE.Vector3(...p)
const clamp = THREE.MathUtils.clamp
const mix = THREE.MathUtils.lerp
function smooth(a, b, t) {
  const n = clamp((t - a) / (b - a), 0, 1)
  return n * n * (3 - 2 * n)
}
function pulse(t, a, b, c, d) {
  return smooth(a, b, t) * (1 - smooth(c, d, t))
}
function group(parent, name, x = 0, y = 0, z = 0) {
  const g = new THREE.Group()
  g.name = name
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
function part(parent, geometry, color, x = 0, y = 0, z = 0, surface = 'paint') {
  const m = new THREE.Mesh(geometry, surfaces[surface])
  m.position.set(x, y, z)
  m.userData.tint = new THREE.Color(color)
  parent.add(m)
  return m
}
function box(parent, width, height, length, x, y, z, color, radius = 0.045, surface = 'paint') {
  const r = Math.min(radius, width * 0.45, height * 0.45, length * 0.45)
  return part(
    parent,
    r > 0.008
      ? new RoundedBoxGeometry(width, height, length, 1, r)
      : new THREE.BoxGeometry(width, height, length),
    color,
    x,
    y,
    z,
    surface,
  )
}
function segment(parent, a, b, radius, color, surface = 'metal', sides = 10, endRadius = radius) {
  const start = v(a),
    end = v(b),
    length = start.distanceTo(end)
  const mesh = part(
    parent,
    new THREE.CylinderGeometry(endRadius, radius, length, sides),
    color,
    0,
    0,
    0,
    surface,
  )
  mesh.position.addVectors(start, end).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(axisY, end.sub(start).normalize())
  return mesh
}
function axle(parent, x, y, z, radius, width, color, surface = 'metal', sides = 18) {
  return segment(parent, [x - width / 2, y, z], [x + width / 2, y, z], radius, color, surface, sides)
}
// A rounded, extruded side silhouette, described by forward distance and height.
function profile(parent, points, width, x, y, z, color, radius = 0.07, bevel = 0.025, surface = 'paint') {
  const s = new THREE.Shape()
  for (let i = 0; i < points.length; i++) {
    const p = new THREE.Vector2(...points[i]),
      a = new THREE.Vector2(...points[(i + points.length - 1) % points.length]),
      b = new THREE.Vector2(...points[(i + 1) % points.length])
    const cut = Math.min(radius, a.distanceTo(p) * 0.38, b.distanceTo(p) * 0.38)
    const before = a.sub(p).normalize().multiplyScalar(cut).add(p),
      after = b.sub(p).normalize().multiplyScalar(cut).add(p)
    if (!i) s.moveTo(before.x, before.y)
    else s.lineTo(before.x, before.y)
    s.quadraticCurveTo(p.x, p.y, after.x, after.y)
  }
  s.closePath()
  const geom = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    curveSegments: 3,
  })
  geom.translate(0, 0, -width / 2)
  geom.rotateY(-Math.PI / 2)
  return part(parent, geom, color, x, y, z, surface)
}
function ellipsoid(parent, x, y, z, rx, ry, rz, color, surface = 'paint') {
  const mesh = part(parent, new THREE.SphereGeometry(1, 14, 9), color, x, y, z, surface)
  mesh.scale.set(rx, ry, rz)
  return mesh
}
function pane(parent, vertices, color = colors.glass) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices.flat(), 3))
  g.setIndex([0, 1, 2, 0, 2, 3])
  g.computeVertexNormals()
  return part(parent, g, color, 0, 0, 0, 'glass')
}
function batch(parent) {
  const batches = new Map()
  for (const child of [...parent.children]) {
    if (child.isInstancedMesh) continue
    if (!child.isMesh) {
      batch(child)
      continue
    }
    child.updateMatrix()
    const geom = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry
    geom.applyMatrix4(child.matrix)
    for (const attr of Object.keys(geom.attributes))
      if (attr !== 'position' && attr !== 'normal') geom.deleteAttribute(attr)
    const n = geom.getAttribute('position').count,
      array = new Float32Array(n * 3),
      tint = child.userData.tint
    for (let i = 0; i < n; i++) tint.toArray(array, i * 3)
    geom.setAttribute('color', new THREE.BufferAttribute(array, 3))
    if (!batches.has(child.material)) batches.set(child.material, [])
    batches.get(child.material).push(geom)
    parent.remove(child)
    if (geom !== child.geometry) child.geometry.dispose()
  }
  for (const [material, geometries] of batches) {
    const m = new THREE.Mesh(mergeGeometries(geometries), material)
    m.castShadow = material !== surfaces.glass
    m.receiveShadow = m.castShadow
    parent.add(m)
    for (const g of geometries) g.dispose()
  }
}
function rail(parent, points, color = colors.silver, radius = 0.035) {
  for (let i = 1; i < points.length; i++) segment(parent, points[i - 1], points[i], radius, color)
  for (const point of points.slice(1, -1)) ellipsoid(parent, ...point, radius, radius, radius, color, 'metal')
}
function lamp(parent, x, y, z, w = 0.28) {
  box(parent, w, 0.19, 0.13, x, y, z, colors.black)
  box(parent, w * 0.77, 0.12, 0.035, x, y, z + 0.071, colors.cream, 0.025)
}
// A soft flare on the reflector face sweeps past the viewer once per revolution.
const beaconFlare = new THREE.Mesh(
  new THREE.PlaneGeometry(0.86, 0.66),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vUv;
      void main() {
        float glow = max(0., 1. - length(2. * vUv - 1.));
        gl_FragColor = vec4(mix(vec3(1., .42, .035), vec3(1., .95, .59), glow * glow) * 2., glow * glow);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }),
)
beaconFlare.position.z = 0.1
beaconFlare.rotation.x = -0.35

function beacon(parent, x, y, z) {
  segment(parent, [x, y, z], [x, y + 0.07, z], 0.125, colors.black)
  segment(parent, [x, y + 0.06, z], [x, y + 0.2, z], 0.095, '#ff9625', 'paint', 14, 0.079)
  ellipsoid(parent, x, y + 0.19, z, 0.08, 0.045, 0.08, '#ffd64c')
  const rotor = group(parent, 'beacon reflector', x, y + 0.13, z)
  part(rotor, new THREE.CylinderGeometry(0.084, 0.1, 0.14, 12, 1, true, -1.25, 2.5), '#fff3a0', 0, 0, 0, 'reflector')
  return rotor
}
function exhaust(parent, x, y, z, h) {
  segment(parent, [x, y, z], [x, y + h, z], 0.068, colors.dark)
  segment(parent, [x, y + 0.08, z], [x, y + h * 0.64, z], 0.104, colors.steel)
  segment(parent, [x, y + h - 0.02, z], [x, y + h + 0.055, z - 0.12], 0.075, colors.black)
}
function stripes(parent, x, y, z, count, color = colors.black) {
  for (let i = 0; i < count; i++) {
    const fin = box(parent, 0.025, 0.24, 0.093, x, y, z + i * 0.19, color, 0.006)
    fin.rotation.x = -0.52
  }
}
function tracks(parent, halfStraight = 1.33, radius = 0.5, centerX = 1.05, width = 0.65) {
  const c = radius + 0.035
  box(parent, centerX * 1.91, 0.42, halfStraight * 2.03, 0, c, 0, colors.black, 0.09)
  const circumference = 4 * halfStraight + 2 * Math.PI * radius
  const count = Math.round(circumference / 0.25)
  const geometry = new RoundedBoxGeometry(width + 0.102, 0.065, 0.18, 1, 0.015)
  const tint = new THREE.Color(colors.tread),
    rgb = new Float32Array(geometry.getAttribute('position').count * 3)
  for (let i = 0; i < rgb.length; i += 3) tint.toArray(rgb, i)
  geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
  const pads = new THREE.InstancedMesh(geometry, surfaces.rubber, count * 2)
  pads.castShadow = pads.receiveShadow = true
  pads.name = 'moving track pads'
  pads.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  parent.add(pads)
  const pose = new THREE.Object3D()
  let beltDistance = 0,
    lastTime
  function placePads() {
    for (let i = 0; i < count; i++) {
      let d = ((i * circumference) / count + beltDistance) % circumference,
        z,
        y,
        angle
      if (d < halfStraight * 2) {
        z = -halfStraight + d
        y = radius
        angle = 0
      } else if ((d -= 2 * halfStraight) < Math.PI * radius) {
        angle = d / radius
        z = halfStraight + radius * Math.sin(angle)
        y = radius * Math.cos(angle)
      } else if ((d -= Math.PI * radius) < 2 * halfStraight) {
        z = halfStraight - d
        y = -radius
        angle = Math.PI
      } else {
        angle = Math.PI + (d - 2 * halfStraight) / radius
        z = -halfStraight + radius * Math.sin(angle)
        y = radius * Math.cos(angle)
      }
      pose.rotation.x = angle
      for (let track = 0; track < 2; track++) {
        pose.position.set(track ? centerX : -centerX, c + y, z)
        pose.updateMatrix()
        pads.setMatrixAt(i + track * count, pose.matrix)
      }
    }
    pads.instanceMatrix.needsUpdate = true
  }
  placePads()
  pads.computeBoundingSphere()
  for (const side of [-1, 1]) {
    const x = centerX * side,
      outer = x + (width / 2) * side
    const outline = []
    for (let i = 0; i <= 12; i++) {
      const a = (i * Math.PI) / 12
      outline.push([halfStraight + Math.sin(a) * radius, Math.cos(a) * radius])
    }
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI + (i * Math.PI) / 12
      outline.push([-halfStraight + Math.sin(a) * radius, Math.cos(a) * radius])
    }
    profile(parent, outline, width, x, c, 0, colors.rubber, 0.01, 0.022, 'rubber')
    const inner = outline.map(([z, y]) => [z * 0.978, y * 0.77])
    profile(parent, inner, width + 0.035, x, c, 0, colors.dark, 0.02, 0.014, 'rubber')
    for (let i = 0; i < 6; i++) {
      const z = mix(-halfStraight, halfStraight, i / 5),
        r = i === 0 || i === 5 ? radius * 0.77 : radius * 0.56
      const y = c - (i === 0 || i === 5 ? 0 : 0.055)
      axle(parent, outer + 0.032 * side, y, z, r, 0.07, colors.steel, 'paint')
      axle(parent, outer + 0.077 * side, y, z, r * 0.79, 0.045, colors.black)
      axle(parent, outer + 0.103 * side, y, z, r * 0.39, 0.037, colors.steel)
      axle(parent, outer + 0.137 * side, y, z, r * 0.16, 0.026, colors.silver, 'metal', 8)
    }
  }
  return (time, motion) => {
    const dt = clamp(time - (lastTime ?? time), 0, 0.1)
    lastTime = time
    if (Math.abs(motion) < 0.001 || !dt) return
    beltDistance = (beltDistance + motion * 5 * dt + circumference) % circumference
    placePads()
  }
}
function cab(parent, x, floor, z, w, h, depth, body, roof) {
  const cabin = group(parent, 'cab', x, floor, z),
    side = w / 2,
    back = -depth / 2,
    front = depth / 2
  const roofFront = front - 0.16,
    roofBack = back + 0.06
  box(cabin, w + 0.08, 0.24, depth + 0.07, 0, 0.05, 0, body, 0.085)
  box(cabin, w, 0.2, depth, 0, 0.22, 0, colors.black)
  const belt = 0.34,
    top = h - 0.13
  for (const s of [-1, 1]) {
    const xp = side * s
    pane(cabin, [
      [xp, belt, back],
      [xp, belt, front],
      [xp, top, roofFront],
      [xp, top, roofBack],
    ])
    segment(cabin, [xp, belt - 0.1, front], [xp, top, roofFront], 0.057, colors.dark, 'paint', 8)
    segment(cabin, [xp, belt - 0.1, back], [xp, top, roofBack], 0.068, colors.dark, 'paint', 8)
    segment(
      cabin,
      [xp, belt, back + depth * 0.29],
      [xp, top, roofBack + depth * 0.28],
      0.033,
      colors.black,
      'paint',
      8,
    )
    segment(cabin, [xp, belt, back], [xp, belt, front], 0.058, colors.black, 'paint', 8)
    box(cabin, 0.064, 0.052, 0.19, xp * 1.04, belt + 0.15, back + depth * 0.47, colors.cream, 0.014)
  }
  pane(cabin, [
    [-side, belt, front],
    [side, belt, front],
    [side, top, roofFront],
    [-side, top, roofFront],
  ])
  pane(cabin, [
    [side, belt, back],
    [-side, belt, back],
    [-side, top, roofBack],
    [side, top, roofBack],
  ])
  box(cabin, w + 0.14, 0.105, depth + 0.095, 0, top, -0.018, colors.black, 0.05)
  box(cabin, w + 0.18, 0.16, depth + 0.15, 0, h - 0.025, -0.018, roof, 0.073)
  box(cabin, w * 0.78, 0.06, depth * 0.69, 0, h + 0.054, -0.033, roof, 0.028)
  box(cabin, w * 0.44, 0.54, 0.19, 0, 0.49, -0.21, colors.black, 0.08)
  box(cabin, w * 0.46, 0.15, 0.41, 0, 0.31, -0.04, colors.black, 0.06)
  const shoulder = Math.min(h * 0.42, 0.62)
  ellipsoid(cabin, 0, shoulder, 0, w * 0.21, 0.29, 0.16, '#397a89')
  ellipsoid(cabin, 0, shoulder + 0.29, 0.04, 0.153, 0.18, 0.14, '#dba271')
  ellipsoid(cabin, 0, shoulder + 0.42, 0.05, 0.186, 0.14, 0.179, colors.yellow)
  ellipsoid(cabin, 0, shoulder + 0.37, 0.075, 0.205, 0.036, 0.196, colors.yellowLight)
  lamp(cabin, side * 0.64, top + 0.01, roofFront + 0.123, 0.19)
  lamp(cabin, -side * 0.64, top + 0.01, roofFront + 0.123, 0.19)
  return cabin
}
function earth(parent, x, y, z, width, height, length) {
  const g = group(parent, 'loose soil', x, y, z)
  const lumps = [
    [0, 0.03, 0, 0.48, 0.54, 0.46],
    [-0.23, 0.008, -0.15, 0.24, 0.31, 0.23],
    [0.23, 0.02, -0.12, 0.22, 0.39, 0.26],
    [0.17, 0.01, 0.19, 0.27, 0.29, 0.23],
    [-0.19, 0.02, 0.16, 0.26, 0.35, 0.25],
  ]
  lumps.forEach(([px, py, pz, rx, ry, rz], i) => {
    const m = part(
      g,
      new THREE.DodecahedronGeometry(1, 0),
      ['#cb944f', '#d2a35d', '#dbad67', '#ce9957', '#d7a65d'][i],
      px * width,
      py * height,
      pz * length,
      'rubber',
    )
    m.scale.set(rx * width, ry * height, rz * length)
    m.rotation.y = i * 1.23
  })
  return g
}
function joint(parent, x, y, z, r, w) {
  axle(parent, x, y, z, r, w, colors.yellowDark, 'paint')
  axle(parent, x, y, z, r * 0.73, w + 0.085, colors.black)
  axle(parent, x, y, z, r * 0.37, w + 0.13, colors.silver, 'metal', 12)
}
function ram(parent, start, child, finish, barrelRadius = 0.1) {
  const base = v(start),
    localEnd = v(finish),
    end = new THREE.Vector3(),
    dir = new THREE.Vector3()
  const barrel = group(parent, 'hydraulic cylinder'),
    rod = group(parent, 'piston rod')
  segment(barrel, [0, 0, 0], [0, 1, 0], barrelRadius, colors.yellowDark, 'paint', 12)
  segment(barrel, [0, 0.81, 0], [0, 0.99, 0], barrelRadius * 1.12, colors.black, 'metal', 12)
  segment(rod, [0, 0, 0], [0, 1, 0], barrelRadius * 0.57, colors.silver, 'metal', 12)
  return () => {
    end.copy(localEnd).applyQuaternion(child.quaternion).add(child.position)
    const distance = end.distanceTo(base),
      sleeve = Math.min(distance * 0.76, 0.9)
    dir.copy(end).sub(base).normalize()
    barrel.quaternion.setFromUnitVectors(axisY, dir)
    barrel.position.copy(base)
    barrel.scale.y = sleeve
    rod.quaternion.copy(barrel.quaternion)
    rod.position.copy(base).addScaledVector(dir, sleeve - 0.025)
    rod.scale.y = distance - sleeve + 0.025
  }
}
function excavator(root, parts) {
  const chassis = group(root, 'crawler undercarriage'),
    moveTracks = tracks(chassis)
  segment(chassis, [0, 0.8, -0.04], [0, 1.21, -0.04], 0.83, colors.black, 'metal', 30)
  segment(chassis, [0, 1.05, -0.04], [0, 1.18, -0.04], 0.91, colors.steel, 'metal', 30)
  const upper = group(root, 'slewing house', 0, 1.13, -0.04)
  box(upper, 2.45, 0.29, 2.94, 0, 0.13, -0.04, colors.black, 0.13)
  box(upper, 2.48, 0.16, 2.8, 0, 0.28, -0.11, colors.yellowDark, 0.075)
  // The rounded rear counterweight overhangs the revolving frame.
  box(upper, 2.46, 0.74, 1.27, 0, 0.61, -0.89, colors.yellow, 0.21)
  box(upper, 2.27, 0.12, 1.04, 0, 0.97, -0.9, colors.yellowLight, 0.058)
  box(upper, 1.63, 0.18, 0.07, 0, 0.58, -1.527, colors.black, 0.032)
  box(upper, 0.64, 0.07, 0.08, 0, 0.58, -1.563, colors.cream, 0.025)
  box(upper, 0.96, 0.7, 1.65, 0.71, 0.57, -0.31, colors.yellow, 0.13)
  box(upper, 0.77, 0.14, 0.98, 0.73, 0.94, -0.48, colors.yellowLight)
  box(upper, 0.039, 0.32, 0.94, 1.207, 0.68, -0.42, colors.dark, 0.02)
  for (let i = 0; i < 7; i++) {
    const fin = box(upper, 0.054, 0.32, 0.052, 1.232, 0.68, -0.79 + i * 0.12, colors.yellowDark, 0.013)
    fin.rotation.x = -0.2
  }
  box(upper, 0.5, 0.045, 0.79, 0.53, 1.044, -0.93, colors.dark, 0.023)
  for (let i = 0; i < 7; i++) box(upper, 0.49, 0.027, 0.043, 0.53, 1.07, -1.23 + i * 0.1, colors.steel, 0.011)
  stripes(upper, -1.239, 0.62, -1.27, 3)
  stripes(upper, 1.239, 0.62, -1.31, 2)
  exhaust(upper, 0.94, 0.94, -0.95, 0.63)
  cab(upper, -0.67, 0.37, 0.25, 0.99, 1.58, 1.38, colors.yellow, colors.yellowLight)
  parts.beacon = beacon(upper, -0.94, 2.04, -0.12)
  rail(
    upper,
    [
      [-1.25, 0.29, -0.77],
      [-1.25, 0.72, -0.77],
      [-1.25, 0.83, -0.65],
      [-1.25, 0.83, -0.44],
      [-1.25, 0.65, -0.39],
    ],
    colors.silver,
    0.031,
  )
  box(upper, 0.28, 0.1, 0.91, -1.17, 0.27, 0.31, colors.steel, 0.031)
  rail(
    upper,
    [
      [-0.21, 1.35, 1.05],
      [-0.21, 1.63, 1.1],
      [-0.03, 1.63, 1.13],
    ],
    colors.black,
    0.026,
  )
  box(upper, 0.12, 0.17, 0.09, 0, 1.6, 1.13, colors.dark, 0.03)
  const boom = group(upper, 'main boom', 0.38, 0.77, 0.7),
    boomLen = 2.67
  const boomShape = [
    [-0.18, -0.17],
    [0.33, -0.22],
    [1.32, 0.08],
    [1.62, 0.16],
    [2.67, -0.145],
    [2.79, -0.09],
    [2.8, 0.12],
    [1.63, 0.57],
    [1.42, 0.61],
    [0.15, 0.26],
    [-0.18, 0.17],
  ]
  profile(boom, boomShape, 0.39, 0, 0, 0, colors.yellow, 0.08, 0.045)
  profile(
    boom,
    [
      [0.27, 0.14],
      [1.45, 0.48],
      [1.63, 0.45],
      [2.46, 0.16],
      [1.62, 0.35],
      [1.44, 0.37],
    ],
    0.012,
    -0.241,
    0,
    0,
    colors.yellowLight,
    0.017,
    0.002,
  )
  for (const side of [-1, 1]) {
    const x = 0.248 * side
    profile(
      boom,
      [
        [0.89, 0.16],
        [1.36, 0.27],
        [1.36, 0.34],
        [0.89, 0.23],
      ],
      0.014,
      x,
      0,
      0,
      colors.black,
      0.012,
      0.002,
    )
    for (let i = 0; i < 2; i++)
      profile(
        boom,
        [
          [1.42 + i * 0.1, 0.27],
          [1.47 + i * 0.1, 0.29],
          [1.49 + i * 0.1, 0.37],
          [1.44 + i * 0.1, 0.36],
        ],
        0.014,
        x,
        0,
        0,
        colors.black,
        0.009,
        0.002,
      )
  }
  rail(
    boom,
    [
      [0.1, 0.3, 0.21],
      [0.1, 0.66, 1.44],
      [0.1, 0.63, 1.68],
      [0.1, 0.36, 2.34],
    ],
    colors.black,
    0.03,
  )
  rail(
    boom,
    [
      [-0.013, 0.3, 0.21],
      [-0.013, 0.65, 1.44],
      [-0.013, 0.62, 1.68],
      [-0.013, 0.36, 2.34],
    ],
    colors.steel,
    0.023,
  )
  joint(boom, 0, 0, 0, 0.225, 0.5)
  const stick = group(boom, 'dipper arm', 0, 0, boomLen),
    stickLen = 2.7
  profile(
    stick,
    [
      [-0.42, -0.19],
      [-0.25, -0.28],
      [0.28, -0.23],
      [2.69, -0.12],
      [2.81, -0.03],
      [2.79, 0.11],
      [0.44, 0.22],
      [-0.33, 0.22],
    ],
    0.285,
    0,
    0,
    0,
    colors.yellow,
    0.065,
    0.035,
  )
  joint(stick, 0, 0, 0, 0.176, 0.48)
  for (const side of [-1, 1])
    profile(
      stick,
      [
        [0.24, 0.13],
        [1.99, 0.062],
        [2.08, 0.04],
        [0.21, 0.06],
      ],
      0.014,
      side * 0.18,
      0,
      0,
      colors.yellowLight,
      0.015,
      0.001,
    )
  rail(
    stick,
    [
      [0.095, 0.24, -0.16],
      [0.095, 0.3, 0.45],
      [0.095, 0.21, 1.33],
      [0.095, 0.16, 2.02],
    ],
    colors.black,
    0.029,
  )
  const hinge = group(stick, 'bucket hinge', 0, 0, stickLen)
  const bucket = group(hinge, 'digging bucket')
  // The digging lip faces the cab. The shell, teeth and carried soil share this frame.
  bucket.rotation.y = Math.PI
  const shell = [
    [-0.28, 0.12],
    [-0.49, -0.13],
    [-0.53, -0.42],
    [-0.39, -0.66],
    [-0.1, -0.82],
    [0.29, -0.88],
    [0.78, -0.77],
    [0.81, -0.65],
    [0.28, -0.73],
    [-0.06, -0.68],
    [-0.25, -0.55],
    [-0.35, -0.34],
    [-0.33, -0.15],
    [-0.18, 0.05],
  ]
  profile(bucket, shell, 1.03, 0, 0, 0, colors.black, 0.09, 0.029, 'metal')
  const cheek = [
    [-0.4, -0.05],
    [-0.23, 0.12],
    [0.03, 0.12],
    [0.19, -0.22],
    [0.74, -0.7],
    [0.77, -0.77],
    [0.25, -0.86],
    [-0.14, -0.8],
    [-0.41, -0.61],
    [-0.51, -0.34],
  ]
  for (const side of [-1, 1]) {
    profile(bucket, cheek, 0.063, side * 0.53, 0, 0, colors.tread, 0.07, 0.024, 'metal')
    profile(
      bucket,
      [
        [-0.3, -0.1],
        [-0.18, 0.17],
        [0.06, 0.19],
        [0.18, 0.01],
        [0.08, -0.28],
        [-0.15, -0.31],
      ],
      0.078,
      side * 0.245,
      0,
      0,
      colors.black,
      0.035,
      0.015,
      'metal',
    )
  }
  box(bucket, 1.16, 0.11, 0.21, 0, -0.753, 0.72, colors.steel, 0.036, 'metal')
  for (let i = 0; i < 5; i++)
    profile(
      bucket,
      [
        [0.68, -0.7],
        [0.85, -0.68],
        [1.01, -0.74],
        [1.03, -0.79],
        [0.72, -0.83],
      ],
      0.133,
      -0.44 + i * 0.22,
      0,
      0,
      colors.silver,
      0.019,
      0.01,
      'metal',
    )
  joint(bucket, 0, 0, 0, 0.14, 0.68)
  const dirt = earth(bucket, 0, -0.54, 0.12, 1.02, 0.91, 1.13)
  const hydraulic = [
    ram(upper, [0.38, 0.44, 1.17], boom, [0, -0.11, 1.27], 0.111),
    ram(boom, [0, 0.57, 1.49], stick, [0, 0.115, -0.34], 0.088),
    ram(stick, [0, 0.23, 0.46], hinge, [0, -0.24, 0.37], 0.071),
  ]
  // Key the cutting edge itself so the teeth enter the soil, pull through it,
  // then carry it level. Solve the boom and stick around the bucket pin.
  // Entries give time, reach from the turret, tooth height and bucket pitch.
  const empty = [0, 3.48, 0.69, 0.06]
  const full = [1, 3.31, 1.12, 0.66]
  const scoop = [
    empty,
    [0.26, 4.86, 0.18, -0.84],
    [0.43, 4.68, -0.15, -0.68],
    [0.62, 3.93, -0.22, 0.02],
    [0.79, 3.27, 0.48, 0.66],
    full,
  ]
  const unload = [
    [0, ...full.slice(1)],
    [0.24, 3.46, 2.93, 0.69],
    [0.48, 4.22, 3.14, 0.57],
    [0.66, 4.36, 2.52, -0.98],
    [0.77, 4.29, 2.73, -0.69],
    [0.89, 3.94, 2.65, 0.04],
    [1, ...empty.slice(1)],
  ]
  return ({ time, motion, phase, progress: t, loaded, digDepth = 0 }) => {
    moveTracks(time, motion)
    let reach = loaded ? full[1] : empty[1]
    let height = loaded ? full[2] : empty[2]
    let pitch = loaded ? full[3] : empty[3]
    if (phase === 'dig' || phase === 'load') {
      const poses = phase === 'dig' ? scoop : unload
      const end = poses.findIndex((pose, i) => i > 0 && t <= pose[0])
      const i = end < 0 ? poses.length - 1 : end
      const a = poses[i - 1],
        b = poses[i],
        u = smooth(a[0], b[0], t)
      reach = mix(a[1], b[1], u)
      height = mix(a[2], b[2], u)
      pitch = mix(a[3], b[3], u)
      if (phase === 'dig') height -= digDepth * pulse(t, 0.21, 0.42, 0.64, 0.85)
    }
    const tipY = -0.77,
      tipZ = -1.02
    const pinZ = reach - tipY * Math.sin(pitch) - tipZ * Math.cos(pitch) - boom.position.z
    const pinY = height - tipY * Math.cos(pitch) + tipZ * Math.sin(pitch) - upper.position.y - boom.position.y
    const length = Math.min(boomLen + stickLen - 0.005, Math.hypot(pinZ, pinY))
    const elbow = Math.acos(
      clamp((boomLen ** 2 + length ** 2 - stickLen ** 2) / (2 * boomLen * length), -1, 1),
    )
    const boomAngle = -Math.atan2(pinY, pinZ) - elbow
    const stickAngle = Math.atan2(-pinY - boomLen * Math.sin(boomAngle), pinZ - boomLen * Math.cos(boomAngle))
    upper.rotation.y = phase === 'load' ? 1.14 * pulse(t, 0.17, 0.49, 0.78, 0.99) : 0
    upper.rotation.z = Math.sin(time * 8) * Math.min(1, Math.abs(motion)) * 0.009
    boom.rotation.x = boomAngle
    stick.rotation.x = stickAngle - boomAngle
    hinge.rotation.x = pitch - stickAngle
    hydraulic.forEach((update) => update())
    dirt.visible = !!loaded
  }
}
function tire(parent, side, x, y, z, radius) {
  const wheel = group(parent, 'road wheel', x, y, z),
    w = radius * 0.72
  const points = [
    [0.31, -0.5],
    [0.81, -0.5],
    [0.94, -0.44],
    [1, -0.28],
    [1, 0.28],
    [0.94, 0.44],
    [0.81, 0.5],
    [0.31, 0.5],
    [0.31, -0.5],
  ].map(([r, n]) => new THREE.Vector2(r * radius, n * w))
  const tire = part(wheel, new THREE.LatheGeometry(points, 24), colors.rubber, 0, 0, 0, 'rubber')
  tire.rotation.z = -Math.PI / 2
  for (let i = 0; i < 20; i++) {
    const a = (i * 2 * Math.PI) / 20
    const pad = box(
      wheel,
      w * 0.91,
      0.062,
      radius * 0.21,
      0,
      Math.cos(a) * radius,
      Math.sin(a) * radius,
      colors.tread,
      0.02,
      'rubber',
    )
    pad.rotation.x = a
  }
  axle(wheel, side * w * 0.52, 0, 0, radius * 0.61, 0.052, colors.black)
  axle(wheel, side * w * 0.575, 0, 0, radius * 0.51, 0.064, colors.cream, 'paint')
  axle(wheel, side * w * 0.64, 0, 0, radius * 0.3, 0.054, colors.steel)
  axle(wheel, side * w * 0.71, 0, 0, radius * 0.17, 0.054, colors.dark)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    axle(
      wheel,
      side * w * 0.67,
      Math.cos(a) * radius * 0.39,
      Math.sin(a) * radius * 0.39,
      0.034,
      0.028,
      colors.silver,
      'metal',
      6,
    )
  }
  wheel.userData.radius = radius
  return wheel
}
function truck(root, parts) {
  const frame = group(root, 'truck frame')
  box(frame, 1.71, 0.31, 4.52, 0, 0.79, 0, colors.black, 0.085)
  box(frame, 2.22, 0.19, 0.32, 0, 0.76, -2.16, colors.steel, 0.055)
  const wheels = []
  for (const s of [-1, 1]) {
    for (const z of [-1.56, -0.52, 1.44]) wheels.push(tire(frame, s, s * 1.04, 0.562, z, 0.525))
    box(frame, 0.37, 0.31, 0.71, s * 0.89, 0.64, 0.31, colors.steel, 0.06)
    box(frame, 0.47, 0.091, 0.76, s * 1.01, 0.7, 0.38, colors.black, 0.035)
    box(frame, 0.32, 0.079, 0.7, s * 1.09, 0.49, 0.39, colors.silver, 0.031)
    box(frame, 0.13, 0.34, 0.15, s * 0.95, 0.76, -2.3, '#f77c60', 0.03)
  }
  const tractor = group(root, 'truck cab and bonnet')
  box(tractor, 2.06, 0.36, 1.92, 0, 1.09, 1.27, colors.red, 0.14)
  cab(tractor, 0, 1.23, 0.9, 1.78, 1.29, 1.03, colors.red, colors.cream)
  box(tractor, 1.82, 0.48, 1.0, 0, 1.32, 1.8, colors.red, 0.14)
  box(tractor, 1.32, 0.105, 0.68, 0, 1.56, 1.81, colors.redLight, 0.05)
  box(tractor, 0.91, 0.26, 0.062, 0, 1.28, 2.29, colors.dark, 0.025)
  for (let i = 0; i < 3; i++) box(tractor, 0.82, 0.023, 0.078, 0, 1.2 + i * 0.073, 2.302, colors.steel, 0.01)
  for (const s of [-1, 1]) {
    box(tractor, 0.47, 0.15, 1.2, s * 0.98, 1.15, 1.43, colors.redLight, 0.06)
    lamp(tractor, 0.74 * s, 1.33, 2.231, 0.35)
    rail(
      tractor,
      [
        [s * 0.89, 2.25, 1.35],
        [s * 1.14, 2.28, 1.4],
        [s * 1.18, 2.2, 1.4],
      ],
      colors.black,
      0.027,
    )
    box(tractor, 0.11, 0.22, 0.11, s * 1.17, 2.17, 1.4, colors.black, 0.032)
    stripes(tractor, s * 1.03, 1.12, 0.63, 2, colors.cream)
  }
  box(tractor, 2.21, 0.23, 0.26, 0, 0.91, 2.31, colors.steel, 0.07)
  box(tractor, 0.6, 0.13, 0.06, 0, 0.94, 2.452, colors.cream, 0.035)
  exhaust(tractor, 0.82, 1.18, 0.22, 1.2)
  parts.beacon = beacon(tractor, 0.65, 2.6, 0.65)
  const bed = group(root, 'tipping bed', 0, 1.18, -2.07)
  box(bed, 2.25, 0.17, 2.91, 0, 0.025, 1.27, colors.yellowDark, 0.075)
  const wall = [
    [-0.2, 0.04],
    [-0.21, 0.94],
    [0.03, 0.98],
    [0.34, 0.83],
    [2.47, 0.83],
    [2.69, 1.22],
    [2.84, 1.22],
    [2.77, 0.91],
    [2.6, 0.08],
    [2.43, -0.04],
    [0.07, -0.04],
  ]
  for (const side of [-1, 1]) {
    const x = 1.09 * side
    profile(bed, wall, 0.13, x, 0.037, 0, colors.bed, 0.043, 0.027)
    rail(
      bed,
      [
        [x, 1.015, -0.17],
        [x, 1.03, 0.02],
        [x, 0.9, 0.34],
        [x, 0.9, 2.48],
        [x, 1.27, 2.7],
        [x, 1.27, 2.85],
      ],
      colors.yellowLight,
      0.066,
    )
    for (let i = 0; i < 4; i++) {
      const z = 0.14 + i * 0.61
      profile(
        bed,
        [
          [z, 0.14],
          [z + 0.12, 0.14],
          [z + 0.29, 0.8],
          [z + 0.17, 0.8],
        ],
        0.076,
        side * 1.18,
        0,
        0,
        colors.yellowDark,
        0.025,
        0.014,
      )
    }
    box(bed, 0.09, 0.11, 2.67, side * 1.16, 0.12, 1.18, colors.yellowLight, 0.043)
  }
  box(bed, 2.18, 0.86, 0.14, 0, 0.47, -0.15, colors.bed, 0.061)
  box(bed, 2.38, 0.13, 0.21, 0, 0.94, -0.155, colors.yellowLight, 0.05)
  for (let i = 0; i < 3; i++)
    box(bed, 0.12, 0.62, 0.082, (i - 1) * 0.66, 0.47, -0.25, colors.yellowDark, 0.03)
  const headboard = box(bed, 2.25, 1.19, 0.14, 0, 0.62, 2.61, colors.bed, 0.065)
  headboard.rotation.x = 0.16
  box(bed, 2.4, 0.12, 0.48, 0, 1.25, 2.8, colors.yellowLight, 0.05)
  const cargo = earth(bed, 0, 0.39, 1.27, 2.08, 1.72, 2.79)
  const tipRam = ram(root, [0, 0.86, -0.88], bed, [0, -0.08, 1.92], 0.14)
  const roll = animateWheels(wheels)
  return ({ time, motion, phase, progress, loaded }) => {
    roll(time, motion)
    const tip = phase === 'tip' ? pulse(progress, 0, 0.43, 0.69, 1) : 0
    bed.rotation.x = -0.96 * tip
    tipRam()
    cargo.visible = phase === 'tip' ? progress < 0.72 : !!loaded
    cargo.position.z = 1.27 - (phase === 'tip' ? smooth(0.46, 0.72, progress) * 0.72 : 0)
    cargo.scale.setScalar(phase === 'tip' ? 1 - smooth(0.53, 0.73, progress) * 0.95 : 1)
    tractor.position.y = Math.sin(time * 12) * Math.min(1, Math.abs(motion)) * 0.02
  }
}
function dozer(root, parts) {
  const chassis = group(root, 'dozer undercarriage'),
    moveTracks = tracks(chassis, 1.04, 0.47, 0.94, 0.64)
  const body = group(root, 'dozer body')
  box(body, 2.1, 0.29, 2.64, 0, 1.0, 0, colors.teal, 0.115)
  box(body, 1.85, 0.56, 1.44, 0, 1.26, -0.53, colors.green, 0.15)
  box(body, 1.49, 0.73, 1.75, 0, 1.4, 0.63, colors.green, 0.14)
  box(body, 1.27, 0.12, 1.4, 0, 1.757, 0.61, colors.greenLight, 0.056)
  box(body, 1.11, 0.48, 0.06, 0, 1.42, 1.515, colors.dark, 0.027)
  for (let i = 0; i < 6; i++)
    box(body, 0.086, 0.446, 0.09, -0.46 + i * 0.185, 1.42, 1.531, colors.teal, 0.028)
  for (const s of [-1, 1]) {
    box(body, 0.56, 0.14, 2.54, s * 0.98, 1.079, 0, colors.greenLight, 0.064)
    box(body, 0.036, 0.34, 0.72, s * 0.744, 1.44, 0.78, colors.dark, 0.02)
    for (let i = 0; i < 5; i++)
      box(body, 0.055, 0.34, 0.047, s * 0.77, 1.44, 0.49 + i * 0.14, colors.teal, 0.015).rotation.x = 0.2
    rail(
      body,
      [
        [s * 1.12, 1.14, -1.02],
        [s * 1.12, 1.67, -1.02],
        [s * 1.12, 1.72, -0.92],
        [s * 1.12, 1.72, -0.56],
        [s * 1.12, 1.17, -0.5],
      ],
      colors.silver,
      0.039,
    )
    box(body, 0.3, 0.087, 0.58, s * 1.1, 0.91, -0.4, colors.steel, 0.025)
    stripes(body, s * 0.929, 1.29, -1.04, 3, colors.cream)
    lamp(body, s * 0.58, 1.66, 1.48, 0.21)
  }
  cab(body, 0, 1.36, -0.57, 1.41, 1.37, 1.18, colors.green, colors.cream)
  parts.beacon = beacon(body, -0.54, 2.81, -0.88)
  exhaust(body, 0.51, 1.75, 0.52, 0.68)
  segment(body, [-0.42, 1.79, 0.65], [-0.42, 2.11, 0.65], 0.083, colors.black)
  ellipsoid(body, -0.42, 2.13, 0.65, 0.14, 0.064, 0.14, colors.dark)
  const lift = group(root, 'blade lift assembly', 0, 0.6, -0.3)
  for (const side of [-1, 1]) {
    profile(
      lift,
      [
        [-0.16, -0.1],
        [0.07, -0.19],
        [1.94, -0.14],
        [2.48, -0.01],
        [2.48, 0.18],
        [2.01, 0.12],
        [0.08, 0.14],
      ],
      0.17,
      side * 1.32,
      0,
      0,
      colors.teal,
      0.045,
      0.02,
    )
    axle(lift, side * 1.31, 0, 0, 0.135, 0.29, colors.steel)
  }
  const blade = group(lift, 'curved grading blade', 0, 0, 2.5)
  // The moldboard is concave in the direction of travel, with a bright cutting edge.
  const bladeSection = [
    [-0.03, 0.83],
    [-0.17, 0.77],
    [-0.27, 0.45],
    [-0.24, 0.14],
    [-0.09, -0.15],
    [0.18, -0.43],
    [0.37, -0.43],
    [0.38, -0.34],
    [0.1, -0.08],
    [-0.05, 0.17],
    [-0.07, 0.42],
    [0.0, 0.64],
    [0.09, 0.79],
  ]
  profile(blade, bladeSection, 2.99, 0, 0, 0, colors.green, 0.06, 0.045)
  for (const side of [-1, 1]) {
    profile(
      blade,
      [
        [-0.1, 0.83],
        [-0.23, 0.73],
        [-0.3, 0.42],
        [-0.26, 0.02],
        [0.13, -0.41],
        [0.36, -0.44],
        [0.47, -0.33],
        [0.27, -0.12],
        [0.12, 0.19],
        [0.13, 0.47],
        [0.16, 0.69],
      ],
      0.1,
      side * 1.52,
      0,
      0,
      colors.teal,
      0.044,
      0.026,
    )
    profile(
      blade,
      [
        [-0.24, -0.15],
        [-0.53, -0.01],
        [-0.47, 0.31],
        [-0.18, 0.52],
      ],
      0.12,
      side * 0.94,
      0,
      0,
      colors.teal,
      0.033,
      0.02,
    )
  }
  box(blade, 3.1, 0.105, 0.17, 0, 0.82, 0.018, colors.greenLight, 0.044)
  const edge = box(blade, 3.19, 0.14, 0.19, 0, -0.415, 0.31, colors.silver, 0.03, 'metal')
  edge.rotation.x = -0.19
  for (let i = 0; i < 7; i++)
    segment(
      blade,
      [-1.31 + i * 0.435, -0.409, 0.389],
      [-1.31 + i * 0.435, -0.409, 0.421],
      0.032,
      colors.steel,
      'metal',
      6,
    )
  const hydraulics = [-1, 1].map((side) =>
    ram(root, [side * 0.96, 1.03, 0.78], lift, [side * 1.12, 0.04, 2.22], 0.097),
  )
  return ({ time, motion, phase, progress: t }) => {
    moveTracks(time, motion)
    const grade = phase === 'grade' ? pulse(t, 0, 0.17, 0.8, 1) : 0
    lift.rotation.x = -0.082 + 0.149 * grade
    blade.rotation.x = 0.045 - 0.15 * grade
    body.rotation.z = Math.sin(time * 8) * Math.min(1, Math.abs(motion)) * 0.008
    hydraulics.forEach((update) => update())
  }
}
function animateWheels(wheels) {
  let previous
  return (time, motion) => {
    const dt = clamp(time - (previous ?? time), 0, 0.1)
    previous = time
    for (const wheel of wheels)
      wheel.rotation.x = (wheel.rotation.x + (motion * 5 * dt) / wheel.userData.radius) % (2 * Math.PI)
  }
}

function forklift(root, parts) {
  const blue = '#3683cc',
    sky = '#6eace3',
    navy = '#285680'
  const body = group(root, 'forklift counterweight and undercarriage')
  box(body, 1.52, 0.34, 2.56, 0, 0.54, -0.1, colors.black, 0.12)
  // The deep cast rear counterweight slopes down into the open cab floor.
  profile(
    body,
    [
      [-1.55, 0.59],
      [-1.59, 1.14],
      [-1.42, 1.43],
      [-0.65, 1.45],
      [-0.43, 1.24],
      [-0.35, 0.93],
      [0.47, 0.84],
      [0.75, 1.06],
      [1.08, 1.05],
      [1.1, 0.6],
    ],
    1.56,
    0,
    0,
    0,
    blue,
    0.12,
    0.075,
  )
  box(body, 1.64, 0.15, 0.77, 0, 1.43, -1.03, sky, 0.074)
  box(body, 1.46, 0.19, 0.16, 0, 0.65, -1.62, navy, 0.07)
  box(body, 0.97, 0.17, 0.047, 0, 1.02, -1.662, navy, 0.02)
  for (const s of [-1, 1]) {
    box(body, 0.16, 0.12, 0.077, s * 0.6, 1.17, -1.634, '#ff8366', 0.026)
    box(body, 0.2, 0.11, 0.07, s * 0.54, 0.76, -1.674, colors.cream, 0.024)
    stripes(body, s * 0.847, 1.11, -1.28, 3, colors.cream)
    box(body, 0.22, 0.11, 0.7, s * 0.8, 0.6, 0.04, colors.steel, 0.036, 'metal')
    box(body, 0.46, 0.13, 0.98, s * 0.74, 1.05, 0.72, blue, 0.06)
  }
  const wheels = []
  for (const s of [-1, 1]) {
    wheels.push(tire(body, s, s * 0.83, 0.543, 0.72, 0.51))
    wheels.push(tire(body, s, s * 0.8, 0.436, -0.99, 0.4))
  }
  const roll = animateWheels(wheels)

  // LPG bottle with clamp straps and valve, across the back of the machine.
  axle(body, 0, 1.63, -1.08, 0.22, 1.13, colors.cream, 'paint', 20)
  for (const s of [-1, 1]) {
    ellipsoid(body, s * 0.56, 1.63, -1.08, 0.11, 0.209, 0.209, colors.cream)
    axle(body, s * 0.33, 1.63, -1.08, 0.233, 0.07, colors.steel)
    box(body, 0.08, 0.12, 0.12, s * 0.33, 1.51, -1.28, colors.dark, 0.018)
  }
  rail(
    body,
    [
      [0.63, 1.65, -1.08],
      [0.69, 1.65, -1.08],
      [0.69, 1.49, -0.91],
      [0.53, 1.44, -0.8],
    ],
    colors.black,
    0.025,
  )

  // An open overhead guard leaves the operator and the pallet visible from behind.
  for (const s of [-1, 1]) {
    rail(
      body,
      [
        [s * 0.68, 1.12, -0.69],
        [s * 0.68, 2.38, -0.69],
        [s * 0.67, 2.64, -0.56],
        [s * 0.65, 2.64, 0.65],
        [s * 0.67, 2.53, 0.81],
        [s * 0.72, 0.98, 0.79],
      ],
      navy,
      0.059,
    )
    box(body, 0.13, 0.105, 1.52, s * 0.67, 2.68, 0.04, colors.cream, 0.045)
    lamp(body, s * 0.57, 2.59, 0.77, 0.22)
    rail(
      body,
      [
        [s * 0.72, 1.24, 0.71],
        [s * 0.77, 1.45, 0.66],
        [s * 0.77, 1.55, 0.53],
      ],
      colors.silver,
      0.03,
    )
  }
  for (let i = 0; i < 5; i++) box(body, 1.38, 0.094, 0.155, 0, 2.69, -0.55 + i * 0.295, colors.cream, 0.04)
  parts.beacon = beacon(body, -0.54, 2.75, -0.53)
  box(body, 0.56, 0.14, 0.56, 0, 1.14, -0.07, colors.black, 0.065)
  box(body, 0.58, 0.48, 0.16, 0, 1.38, -0.31, colors.black, 0.066).rotation.x = -0.14
  ellipsoid(body, 0, 1.52, -0.035, 0.25, 0.32, 0.19, '#e98137')
  ellipsoid(body, 0, 1.87, 0.0, 0.16, 0.2, 0.15, '#c98e60')
  ellipsoid(body, 0, 2.025, -0.005, 0.193, 0.143, 0.186, colors.yellow)
  ellipsoid(body, 0, 1.974, 0.025, 0.218, 0.039, 0.207, colors.yellowLight)
  for (const s of [-1, 1]) {
    segment(body, [s * 0.18, 1.65, 0.0], [s * 0.22, 1.49, 0.2], 0.076, '#e98137', 'paint')
    segment(body, [s * 0.22, 1.49, 0.2], [s * 0.16, 1.55, 0.31], 0.059, '#c98e60', 'paint')
  }
  segment(body, [0, 1.1, 0.44], [0, 1.48, 0.37], 0.068, colors.black)
  const steeringWheel = part(body, new THREE.TorusGeometry(0.164, 0.024, 7, 18), colors.dark, 0, 1.52, 0.35)
  steeringWheel.rotation.x = -1.15
  for (const x of [0.33, 0.45]) {
    segment(body, [x, 1.04, 0.22], [x, 1.37, 0.28], 0.022, colors.silver)
    ellipsoid(body, x, 1.38, 0.28, 0.046, 0.054, 0.042, colors.dark)
  }

  const mast = group(root, 'forklift mast')
  for (const s of [-1, 1]) {
    // Flanged channels, nested slide rails and the twin lift chains.
    box(mast, 0.13, 2.65, 0.26, s * 0.62, 1.5, 1.14, colors.black, 0.032)
    box(mast, 0.22, 2.65, 0.075, s * 0.61, 1.5, 1.04, navy, 0.021)
    box(mast, 0.11, 2.52, 0.12, s * 0.48, 1.5, 1.25, colors.steel, 0.022, 'metal')
    segment(mast, [s * 0.39, 0.42, 1.16], [s * 0.39, 2.7, 1.16], 0.023, colors.dark)
    axle(mast, s * 0.43, 2.72, 1.16, 0.116, 0.14, colors.steel)
    axle(mast, s * 0.63, 0.55, 1.15, 0.135, 0.23, navy)
  }
  box(mast, 1.34, 0.16, 0.23, 0, 2.83, 1.15, navy, 0.05)
  box(mast, 1.25, 0.2, 0.24, 0, 0.42, 1.15, colors.black, 0.055)
  segment(mast, [0, 0.47, 1.12], [0, 1.68, 1.12], 0.095, blue, 'paint')
  segment(mast, [0, 1.62, 1.12], [0, 2.36, 1.12], 0.056, colors.silver)

  const carriage = group(mast, 'fork carriage')
  parts.carriage = carriage
  for (const s of [-1, 1]) {
    box(carriage, 0.1, 1.1, 0.14, s * 0.63, 0.6, 1.37, colors.black, 0.026)
    box(carriage, 0.08, 0.92, 0.11, s * 0.225, 0.62, 1.37, colors.steel, 0.022)
    // One-piece bent forks taper to a thin nose inside the pallet slots.
    profile(
      carriage,
      [
        [1.31, 0.089],
        [1.31, 0.83],
        [1.45, 0.83],
        [1.45, 0.15],
        [2.67, 0.149],
        [2.84, 0.113],
        [2.84, 0.091],
      ],
      0.19,
      s * 0.44,
      0,
      0,
      colors.steel,
      0.023,
      0.013,
      'metal',
    )
  }
  box(carriage, 1.35, 0.11, 0.15, 0, 1.14, 1.37, colors.black, 0.026)
  box(carriage, 1.39, 0.17, 0.17, 0, 0.45, 1.35, colors.black, 0.034)
  box(carriage, 1.3, 0.09, 0.13, 0, 0.76, 1.36, colors.steel, 0.025)
  parts.cargoMount = group(carriage, 'pallet attachment', 0, 0, 2.1)
  return ({ time, motion, phase, progress, loaded, baseY = 0 }) => {
    roll(time, motion)
    const travelHeight = 0.7
    if (phase === 'pickup')
      carriage.position.y = baseY + (travelHeight - baseY) * smooth(0.32, 0.86, progress)
    else if (phase === 'place')
      carriage.position.y =
        mix(travelHeight, baseY, smooth(0.06, 0.68, progress)) * (1 - smooth(0.7, 1, progress))
    else carriage.position.y = loaded ? travelHeight : 0
    parts.cargo.visible = !!loaded
  }
}

function crane(root, parts) {
  const orange = '#f47935',
    lightOrange = '#ffad57',
    red = '#b84d2b'
  const carrier = group(root, 'rough terrain crane carrier')
  box(carrier, 1.97, 0.41, 3.98, 0, 0.78, 0, colors.black, 0.14)
  box(carrier, 2.18, 0.25, 3.95, 0, 1.01, 0, orange, 0.11)
  box(carrier, 1.83, 0.13, 3.6, 0, 1.17, 0, colors.steel, 0.055)
  const wheels = [],
    stabilizers = []
  for (const s of [-1, 1]) {
    for (const z of [-1.23, 1.23]) {
      wheels.push(tire(carrier, s, s * 1.065, 0.624, z, 0.59))
      box(carrier, 0.6, 0.13, 1.15, s * 0.99, 1.21, z, orange, 0.058)
    }
    box(carrier, 0.27, 0.11, 0.75, s * 1.1, 0.64, 0, colors.silver, 0.035, 'metal')
    for (const z of [-1.83, 1.83]) {
      const arm = group(carrier, 'telescoping stabilizer', s * 1.01, 0, z)
      box(arm, 0.48, 0.16, 0.23, s * 0.07, 0.8, 0, colors.dark, 0.043)
      segment(arm, [s * 0.22, 0.43, 0], [s * 0.22, 0.91, 0], 0.085, lightOrange, 'paint')
      const jack = group(arm, 'stabilizer jack', s * 0.22, 0, 0)
      segment(jack, [0, 0.23, 0], [0, 0.58, 0], 0.051, colors.silver)
      box(jack, 0.4, 0.09, 0.32, 0, 0.216, 0, colors.black, 0.035)
      stabilizers.push({ arm, jack, side: s })
    }
  }
  const roll = animateWheels(wheels)
  for (const z of [-2.0, 2.0]) {
    box(carrier, 2.27, 0.23, 0.17, 0, 0.86, z, colors.cream, 0.055)
    for (let i = 0; i < 7; i++) {
      const stripe = box(
        carrier,
        0.14,
        0.214,
        0.027,
        -0.9 + 0.3 * i,
        0.86,
        z + Math.sign(z) * 0.092,
        red,
        0.006,
      )
      stripe.rotation.z = -0.42
    }
  }
  for (const x of [-0.79, 0.79]) lamp(carrier, x, 1.07, 1.96, 0.28)
  segment(carrier, [0, 1.15, 0], [0, 1.44, 0], 0.79, colors.black, 'metal', 28)
  segment(carrier, [0, 1.23, 0], [0, 1.32, 0], 0.842, colors.steel, 'metal', 28)

  // Chassis and slewing house are independent, keeping the operator camera stable.
  const pivotY = 1.36
  const upper = group(root, 'crane slewing house', 0, pivotY, 0)
  parts.turret = upper
  box(upper, 1.99, 0.25, 2.68, 0, 0.13, -0.09, red, 0.095)
  box(upper, 2.02, 0.72, 0.94, 0, 0.53, -1.0, orange, 0.175)
  box(upper, 1.89, 0.12, 0.77, 0, 0.88, -1.0, lightOrange, 0.046)
  box(upper, 1.4, 0.17, 0.065, 0, 0.56, -1.483, colors.cream, 0.031)
  for (let i = 0; i < 5; i++)
    box(upper, 0.087, 0.16, 0.024, -0.5 + i * 0.245, 0.56, -1.529, red, 0.009).rotation.z = -0.44
  box(upper, 0.75, 0.66, 1.41, 0.63, 0.47, -0.26, orange, 0.1)
  box(upper, 0.048, 0.29, 0.8, 1.013, 0.55, -0.37, colors.dark, 0.016)
  for (let i = 0; i < 6; i++)
    box(upper, 0.057, 0.27, 0.05, 1.039, 0.55, -0.69 + i * 0.127, red, 0.013).rotation.x = 0.12
  exhaust(upper, 0.76, 0.8, -0.81, 0.53)
  cab(upper, -0.7, 0.29, 0.39, 0.91, 1.38, 1.24, orange, colors.cream)
  parts.beacon = beacon(upper, -0.98, 1.75, 0.02)
  rail(
    upper,
    [
      [-1.11, 0.26, -1.14],
      [-1.11, 0.7, -1.14],
      [-1.11, 0.8, -0.98],
      [-1.11, 0.8, -0.48],
      [-1.11, 0.31, -0.42],
    ],
    colors.silver,
    0.03,
  )

  const radius = Math.SQRT2 * craneReachOffset,
    angle = 0.62,
    pivotZ = -0.51,
    hingeY = 0.85
  const boomLength = (radius - pivotZ) / Math.cos(angle)
  const boom = group(upper, 'telescoping crane boom', 0, hingeY, pivotZ)
  boom.rotation.x = -angle
  profile(
    boom,
    [
      [-0.33, -0.25],
      [0.18, -0.34],
      [2.62, -0.21],
      [2.78, -0.14],
      [2.78, 0.27],
      [0.32, 0.37],
      [-0.29, 0.24],
    ],
    0.55,
    0,
    0,
    0,
    orange,
    0.08,
    0.046,
  )
  box(boom, 0.67, 0.61, 0.2, 0, 0.015, 2.71, red, 0.045)
  box(boom, 0.46, 0.43, 1.82, 0, 0.025, 3.51, lightOrange, 0.058)
  box(boom, 0.52, 0.48, 0.16, 0, 0.025, 4.35, red, 0.036)
  box(boom, 0.33, 0.31, boomLength - 4.31, 0, 0.026, (boomLength + 4.31) / 2, colors.cream, 0.046)
  for (const s of [-1, 1]) {
    const x = s * 0.327
    profile(
      boom,
      [
        [0.44, 0.03],
        [1.53, 0.03],
        [1.6, 0.15],
        [0.5, 0.15],
      ],
      0.012,
      x,
      0,
      0,
      colors.cream,
      0.014,
      0.003,
    )
    profile(
      boom,
      [
        [1.62, 0.03],
        [1.76, 0.03],
        [1.84, 0.15],
        [1.68, 0.15],
      ],
      0.014,
      x,
      0,
      0,
      colors.cream,
      0.012,
      0.002,
    )
    profile(
      boom,
      [
        [boomLength - 0.3, -0.14],
        [boomLength + 0.09, -0.15],
        [boomLength + 0.16, 0.04],
        [boomLength + 0.03, 0.17],
        [boomLength - 0.28, 0.14],
      ],
      0.068,
      s * 0.22,
      0,
      0,
      orange,
      0.035,
      0.017,
    )
  }
  axle(boom, 0, 0, 0, 0.23, 0.76, colors.steel)
  axle(boom, 0, 0, 0, 0.135, 0.82, colors.black)
  axle(boom, 0, 0, boomLength, 0.143, 0.49, colors.dark)
  axle(boom, 0, 0, boomLength, 0.077, 0.59, colors.silver)
  const piston = ram(upper, [0, 0.26, 0.88], boom, [0, -0.22, 2.01], 0.135)
  piston()
  // A line on the top of the jib runs from the winch to the sheaves at its nose.
  rail(
    boom,
    [
      [0, 0.4, 0.43],
      [0, 0.4, 2.78],
      [0, 0.2, boomLength - 0.09],
      [0, 0.15, boomLength],
    ],
    colors.dark,
    0.025,
  )
  axle(upper, 0, 0.71, -0.19, 0.25, 0.54, colors.dark)

  const tipY = hingeY + Math.sin(angle) * boomLength
  const lines = [-0.087, 0.087].map((x) => {
    const line = group(upper, 'hoist cable', x, 0, radius)
    segment(line, [0, 0, 0], [0, 1, 0], 0.025, colors.dark, 'metal', 8)
    return line
  })
  const hook = group(upper, 'crane hook', 0, 0, radius)
  parts.hook = hook
  box(hook, 0.33, 0.3, 0.21, 0, 0.37, 0, lightOrange, 0.05)
  for (const s of [-1, 1]) {
    axle(hook, s * 0.151, 0.39, 0, 0.105, 0.047, colors.dark)
    axle(hook, s * 0.181, 0.39, 0, 0.043, 0.023, colors.silver)
  }
  segment(hook, [0, 0.18, 0], [0, 0.28, 0], 0.058, colors.steel)
  const hookCurve = part(
    hook,
    new THREE.TorusGeometry(0.115, 0.043, 8, 17, Math.PI * 1.68),
    colors.black,
    0,
    0.095,
    0,
    'metal',
  )
  hookCurve.rotation.z = 0.51
  const attachment = group(hook, 'deck attachment', 0, -1.63, 0)
  parts.cargoMount = attachment
  const sling = group(attachment, 'four lifting slings')
  for (const x of [-1.65, 1.65])
    for (const z of [-0.82, 0.82]) {
      segment(sling, [0, 1.64, 0], [x, 0.27, z], 0.032, '#48605c', 'metal', 8)
      ellipsoid(sling, x, 0.27, z, 0.075, 0.052, 0.075, colors.steel, 'metal')
    }
  const left = -Math.PI / 4,
    right = Math.PI / 4,
    carried = 1.64,
    empty = 1.86
  return ({ time, motion, phase, progress: t, loaded, yaw = 0, baseY = 0 }) => {
    roll(time, motion)
    let loadY = loaded ? carried : empty
    let slew = left
    if (phase === 'hoist') {
      loadY = mix(empty, baseY, smooth(0.04, 0.32, t)) + (carried - baseY) * smooth(0.32, 0.85, t)
    } else if (phase === 'install') {
      const swing = smooth(0.03, 0.46, t) * (1 - smooth(0.79, 1, t))
      slew = mix(left, right, swing)
      loadY =
        mix(carried + 0.28 * pulse(t, 0, 0.18, 0.38, 0.55), baseY, smooth(0.43, 0.68, t)) +
        (empty - baseY) * smooth(0.68, 0.85, t)
    }
    upper.rotation.y = slew
    hook.position.y = loadY + 1.63 - pivotY
    // The hoist swivel lets the suspended road deck keep its world alignment.
    attachment.rotation.y = -yaw - slew
    for (const line of lines) {
      line.position.y = hook.position.y + 0.49
      line.scale.y = Math.max(0.02, tipY - line.position.y)
    }
    parts.cargo.visible = !!loaded
    sling.visible = !!loaded || (phase === 'hoist' && t >= 0.21) || (phase === 'install' && t <= 0.73)
    const deploy = phase === 'hoist' || phase === 'install' ? pulse(t, 0, 0.16, 0.84, 1) : 0
    for (const { arm, jack, side } of stabilizers) {
      arm.position.x = side * (1.01 + 0.58 * deploy)
      jack.position.y = -0.165 * deploy
    }
  }
}

const builders = { excavator, truck, dozer, forklift, crane }
const cargoKinds = { forklift: 'pallet', crane: 'span' }
const idle = { time: 0, motion: 0, phase: 'idle', progress: 0, loaded: false }

export function createVehicle(type) {
  if (!Object.hasOwn(builders, type)) throw new Error(`Unknown construction vehicle ${type}`)
  const root = new THREE.Group()
  root.name = type
  const parts = {}
  const animate = builders[type](root, parts)
  batch(root)
  parts.beacon.add(beaconFlare.clone())
  if (parts.cargoMount) {
    parts.cargo = createCargo(cargoKinds[type])
    parts.cargoMount.add(parts.cargo)
  }
  const update = (state) => {
    const pose = { ...idle, ...state }
    animate(pose)
    parts.beacon.visible = !!pose.beaconOn
    if (pose.beaconOn) parts.beacon.rotation.y = pose.time * Math.PI * 2
  }
  update()
  return { root, update, parts }
}
