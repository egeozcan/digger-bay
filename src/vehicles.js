import * as THREE from 'three'
import { craneReachOffset } from './worksite-geometry.js'
import { soilMaterial } from './soil-material.js'
import { setCavityCoordinates } from './vehicle-cavities.js'
import { vehicleFinishes } from './vehicle-materials.js'
import { createCargo } from './cargo.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeParts } from './batch-geometry.js'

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
}
const surfaces = {
  soil: soilMaterial({ vertexColors: true }),
  reflector: new THREE.MeshBasicMaterial({ vertexColors: true }),
  paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.12 }),
  ...vehicleFinishes,
  impact: vehicleFinishes.enamel,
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
  m.userData.exposed = surface === 'impact' || surface === 'wall' || surface === 'cast'
  parent.add(m)
  return m
}
function box(parent, width, height, length, x, y, z, color, radius = 0.045, surface = 'enamel') {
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
function profile(parent, points, width, x, y, z, color, radius = 0.07, bevel = 0.025, surface = 'enamel') {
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
  const u = 2 * (parent.userData.probe % 2), v = 2 * (1 - Math.floor(parent.userData.probe / 2))
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u, v, u + 1, v, u + 1, v + 1, u, v + 1], 2))
  g.setIndex([0, 1, 2, 0, 2, 3])
  g.computeVertexNormals()
  return part(parent, g, color, 0, 0, 0, 'glass')
}
const decalCell = { excavator: 0, truck: 1, dozer: 2, forklift: 3, crane: 4, caution: 5, plate: 6, step: 7 }
function marking(parent, label, width, height, x, y, z, yaw, pitch = 0) {
  const geom = new THREE.PlaneGeometry(width, height)
  const uv = geom.getAttribute('uv'), cell = decalCell[label]
  for (let i = 0; i < uv.count; i++) {
    // Inset half a texel to keep adjacent atlas cells out of the filtered edge.
    uv.setXY(i, (cell % 4 + 0.002 + 0.996 * uv.getX(i)) / 4,
      (1 - Math.floor(cell / 4) + 0.004 + 0.992 * uv.getY(i)) / 2)
  }
  const decal = part(parent, geom, '#ffffff', x, y, z, 'marking')
  decal.rotation.set(pitch, yaw, 0, 'YXZ')
  return decal
}

function addPanelCoordinates(geom, exposed) {
  geom.computeBoundingBox()
  const { min, max } = geom.boundingBox
  const p = geom.getAttribute('position'), panel = new Uint8Array(p.count * 4)
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    panel[4 * i] = 255 * (p.getX(i) - min.x) / (max.x - min.x || 1)
    panel[4 * i + 1] = 255 * (p.getY(i) - min.y) / (max.y - min.y || 1)
    panel[4 * i + 2] = 255 * (p.getZ(i) - min.z) / (max.z - min.z || 1)
    panel[4 * i + 3] = exposed ? 255 : 36
    uv[2 * i] = p.getY(i) - min.y
    uv[2 * i + 1] = max.y - p.getY(i)
  }
  geom.setAttribute('panelCoords', new THREE.BufferAttribute(panel, 4, true))
  geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}

function batch(parent, vehicle) {
  const batches = new Map()
  for (const child of [...parent.children]) {
    if (child.isInstancedMesh) continue
    if (!child.isMesh) {
      batch(child, vehicle)
      continue
    }
    child.updateMatrix()
    const geom = child.geometry
    if (child.material === surfaces.bearing) {
      // The cylinder is still in its native Y-up frame before batching.
      const pos = geom.getAttribute('position'), uv = new Float32Array(pos.count * 2)
      const r = child.userData.bearingRadius
      for (let i = 0; i < pos.count; i++) {
        uv[2 * i] = pos.getX(i) / r
        uv[2 * i + 1] = pos.getZ(i) / r
      }
      geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    }
    geom.applyMatrix4(child.matrix)
    const keepUv = [surfaces.glass, surfaces.marking, surfaces.bearing, surfaces.lens, surfaces.chrome, surfaces.rope].includes(child.material)
    for (const attr of Object.keys(geom.attributes))
      if (attr !== 'position' && attr !== 'normal' && !(attr === 'uv' && keepUv)) geom.deleteAttribute(attr)
    const pos = geom.getAttribute('position')
    if (child.material.defines?.PANEL_WEAR) addPanelCoordinates(geom, child.userData.exposed)
    if (child.material === surfaces.tire || child.material === surfaces.hub) {
      // Map the sidewall in radii so molded markings fit every wheel size.
      const uv = new Float32Array(pos.count * 2)
      for (let i = 0; i < pos.count; i++) {
        uv[2 * i] = pos.getY(i) / parent.userData.radius
        uv[2 * i + 1] = pos.getZ(i) / parent.userData.radius
      }
      geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
      const offset = new Uint8Array(pos.count * 2)
      const u = Math.round(255 * THREE.MathUtils.euclideanModulo(parent.position.z * 0.713 + parent.position.x * 0.37, 1))
      const v = Math.round(255 * THREE.MathUtils.euclideanModulo(parent.position.x * 0.819 - parent.position.z * 0.29, 1))
      for (let i = 0; i < pos.count; i++) {
        offset[2 * i] = u
        offset[2 * i + 1] = v
      }
      geom.setAttribute('grimeOffset', new THREE.BufferAttribute(offset, 2, true))
    }
    const n = pos.count,
      array = new Float32Array(n * 3),
      tint = child.userData.tint
    for (let i = 0; i < n; i++) tint.toArray(array, i * 3)
    geom.setAttribute('color', new THREE.BufferAttribute(array, 3))
    if (!batches.has(child.material)) batches.set(child.material, [])
    batches.get(child.material).push(geom)
    parent.remove(child)
  }
  for (const [material, geometries] of batches) {
    const geometry = mergeParts(geometries)
    if (vehicle && material.userData.cavityShading) setCavityCoordinates(geometry, vehicle, parent.name)
    const m = new THREE.Mesh(geometry, material)
    m.castShadow = material !== surfaces.glass && material !== surfaces.marking
    m.receiveShadow = material !== surfaces.glass
    parent.add(m)
    for (const g of geometries) g.dispose()
  }
}
function rail(parent, points, color = colors.silver, radius = 0.035, surface = 'metal') {
  for (let i = 1; i < points.length; i++) segment(parent, points[i - 1], points[i], radius, color, surface)
  for (const point of points.slice(1, -1)) ellipsoid(parent, ...point, radius, radius, radius, color, surface)
}
function lamp(parent, x, y, z, w = 0.28) {
  box(parent, w, 0.19, 0.13, x, y, z, colors.black)
  box(parent, w * 0.83, 0.13, 0.035, x, y, z + 0.071, '#d3cab0', 0.022, 'lens')
  for (const side of [-1, 1])
    box(parent, w * 0.31, 0.086, 0.023, x + side * w * 0.188, y, z + 0.091, '#fff4cc', 0.012, 'lens')
  // Night Shift hangs its light here, so it follows the cab and the turret.
  group(parent, 'headlight', x, y, z + 0.11)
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
  segment(parent, [x, y + 0.06, z], [x, y + 0.2, z], 0.095, '#ff9625', 'lens', 14, 0.079)
  ellipsoid(parent, x, y + 0.19, z, 0.08, 0.045, 0.08, '#ffd64c', 'lens')
  const rotor = group(parent, 'beacon reflector', x, y + 0.13, z)
  part(rotor, new THREE.CylinderGeometry(0.084, 0.1, 0.14, 12, 1, true, -1.25, 2.5), '#fff3a0', 0, 0, 0, 'reflector')
  return rotor
}
function exhaust(parent, x, y, z, h) {
  segment(parent, [x, y, z], [x, y + h, z], 0.068, colors.dark)
  segment(parent, [x, y + 0.08, z], [x, y + h * 0.64, z], 0.104, colors.steel)
  for (const at of [0.23, 0.53])
    segment(parent, [x, y + h * at, z], [x, y + h * at + 0.032, z], 0.111, colors.silver)
  segment(parent, [x, y + h - 0.02, z], [x, y + h + 0.055, z - 0.12], 0.075, colors.black)
  segment(parent, [x, y + h + 0.054, z - 0.12], [x, y + h + 0.068, z - 0.142], 0.077, '#929c91')
  segment(parent, [x, y + h + 0.068, z - 0.142], [x, y + h + 0.07, z - 0.145], 0.056, '#172427')
}
function stripes(parent, x, y, z, count, color = colors.black) {
  for (let i = 0; i < count; i++) {
    const fin = box(parent, 0.025, 0.24, 0.093, x, y, z + i * 0.19, color, 0.006)
    fin.rotation.x = -0.52
  }
}
function tracks(parent, halfStraight = 1.33, radius = 0.5, centerX = 1.05, width = 0.65) {
  const c = radius + 0.051
  box(parent, centerX * 1.91, 0.42, halfStraight * 2.03, 0, c, 0, colors.black, 0.09)
  const circumference = 4 * halfStraight + 2 * Math.PI * radius
  const count = Math.round(circumference / 0.25)
  // The rib and shoe share one draw call across both belts. The exposed
  // working edge is lighter than the recessed links around the idler.
  function instances(template, quantity, name) {
    batch(template)
    const [model] = template.children
    const mesh = new THREE.InstancedMesh(model.geometry, model.material, quantity)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    parent.add(mesh)
    return mesh
  }
  const shoe = new THREE.Group()
  box(shoe, width + 0.065, 0.046, 0.211, 0, 0, 0, colors.tread, 0, 'shoe')
  box(shoe, width + 0.097, 0.035, 0.047, 0, 0.034, -0.035, '#69766e', 0, 'shoe')
  const pads = instances(shoe, count * 2, 'moving track pads')

  const casting = new THREE.Group()
  axle(casting, 0, 0, 0, 1, 0.18, '#7b8880', 'bearing').userData.bearingRadius = 1
  axle(casting, 0.105, 0, 0, 0.81, 0.08, colors.dark, 'bearing').userData.bearingRadius = 1
  axle(casting, 0.162, 0, 0, 0.51, 0.10, '#8a9588', 'bearing').userData.bearingRadius = 1
  axle(casting, 0.23, 0, 0, 0.23, 0.09, colors.steel, 'bearing', 8).userData.bearingRadius = 1
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5
    axle(casting, 0.16, 0.66 * Math.cos(a), 0.66 * Math.sin(a), 0.082, 0.046, colors.silver, 'bearing', 6).userData.bearingRadius = 1
  }
  const rollers = instances(casting, 12, 'crawler road wheels')
  const pose = new THREE.Object3D()
  const travel = [0, 0]
  let lastTime
  function placeBelt(track) {
    const side = track * 2 - 1
    const x = centerX * side
    pose.scale.setScalar(1)
    pose.rotation.set(0, 0, 0)
    for (let i = 0; i < count; i++) {
      let d = THREE.MathUtils.euclideanModulo((i * circumference) / count + travel[track], circumference),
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
      pose.position.set(x, c + y, z)
      pose.updateMatrix()
      pads.setMatrixAt(i + track * count, pose.matrix)
    }
    for (let i = 0; i < 6; i++) {
      const endWheel = i === 0 || i === 5
      const r = radius * (endWheel ? 0.78 : 0.57)
      pose.position.set(x + (width / 2 + 0.045) * side, c - (endWheel ? 0 : 0.075), mix(-halfStraight, halfStraight, i / 5))
      pose.scale.setScalar(r)
      pose.rotation.set(travel[track] / r, side === 1 ? 0 : Math.PI, 0)
      pose.updateMatrix()
      rollers.setMatrixAt(i + track * 6, pose.matrix)
    }
    pads.instanceMatrix.needsUpdate = true
    rollers.instanceMatrix.needsUpdate = true
  }
  placeBelt(0)
  placeBelt(1)
  pads.computeBoundingSphere()
  rollers.computeBoundingSphere()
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
    // The carrier rollers support the returning shoes above the road wheels.
    for (const z of [-halfStraight * 0.46, halfStraight * 0.46]) {
      axle(parent, outer, c + radius * 0.64, z, radius * 0.28, 0.075, colors.steel)
      axle(parent, outer + 0.042 * side, c + radius * 0.64, z, radius * 0.12, 0.032, colors.black)
    }
  }
  return (time, motion, turnRate = 0) => {
    const dt = clamp(time - (lastTime ?? time), 0, 0.1)
    lastTime = time
    if ((!motion && !turnRate) || !dt) return
    for (let track = 0; track < 2; track++) {
      const x = (track * 2 - 1) * centerX
      travel[track] += (5 * motion - x * turnRate) * dt
      placeBelt(track)
    }
  }
}
function operatorHead(parent, name, y, z, skin) {
  const head = group(parent, name, 0, y, z)
  ellipsoid(head, 0, 0.105, 0, 0.151, 0.179, 0.138, skin)
  ellipsoid(head, 0, 0.098, 0.126, 0.043, 0.043, 0.043, skin)
  ellipsoid(head, 0, 0.237, 0, 0.186, 0.14, 0.179, colors.yellow)
  ellipsoid(head, 0, 0.187, 0.026, 0.205, 0.034, 0.196, colors.yellowLight)
  box(head, 0.051, 0.044, 0.17, 0, 0.366, -0.007, colors.yellowLight, 0.021)
  for (const s of [-1, 1]) {
    ellipsoid(head, s * 0.059, 0.139, 0.123, 0.014, 0.019, 0.009, colors.dark)
    ellipsoid(head, s * 0.152, 0.118, -0.016, 0.042, 0.074, 0.055, colors.dark)
    ellipsoid(head, s * 0.179, 0.12, -0.016, 0.024, 0.052, 0.043, colors.orange)
  }
  return head
}
function cab(parent, x, floor, z, w, h, depth, body, roof, probe, controls = 'levers') {
  const cabin = group(parent, 'cab', x, floor, z),
    side = w / 2,
    back = -depth / 2,
    front = depth / 2
  cabin.userData.probe = probe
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
    const doorZ = back + depth * 0.63
    box(cabin, 0.034, 0.26, depth * 0.65, xp, belt - 0.084, doorZ, colors.dark, 0.024)
    box(cabin, 0.038, 0.214, depth * 0.60, xp + s * 0.012, belt - 0.083, doorZ, body, 0.024)
    box(cabin, 0.036, 0.09, 0.2, xp + s * 0.025, belt - 0.047, back + depth * 0.44, colors.black, 0.017)
    box(cabin, 0.034, 0.034, 0.145, xp + s * 0.049, belt - 0.032, back + depth * 0.44, colors.silver, 0.01)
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
  box(cabin, w * 0.70, 0.041, depth * 0.60, 0, h + 0.061, 0, colors.tread, 0.02)
  box(cabin, w * 0.66, 0.046, depth * 0.56, 0, h + 0.081, 0, roof, 0.02)
  for (const s of [-1, 1]) {
    box(cabin, 0.04, 0.026, depth * 0.39, s * w * 0.21, h + 0.11, 0, roof, 0.01)
    axle(cabin, s * w * 0.17, h + 0.094, -depth * 0.29, 0.029, 0.102, colors.steel)
  }
  // Park the wipers on the rake of the glass, clear of the operator's sightline.
  for (const isFront of [false, true]) {
    const atGlass = (u, level) => [
      u * side,
      mix(belt, top, level),
      mix(isFront ? front : back, isFront ? roofFront : roofBack, level) + (isFront ? 0.024 : -0.024),
    ]
    segment(cabin, atGlass(-0.74, 0.04), atGlass(0.13, 0.32), 0.018, colors.black, 'paint', 6)
    segment(cabin, atGlass(-0.25, 0.24), atGlass(0.55, 0.41), 0.022, colors.dark, 'rubber', 6)
  }
  box(cabin, w * 0.44, 0.54, 0.19, 0, 0.49, -0.21, colors.black, 0.08)
  box(cabin, w * 0.46, 0.15, 0.41, 0, 0.31, -0.04, colors.black, 0.06)
  const shoulder = Math.min(h * 0.42, 0.62)
  // The operator climbs out when the player walks, leaving an empty seat.
  const operator = group(cabin, 'operator')
  ellipsoid(operator, 0, shoulder, 0, 0.209, 0.28, 0.16, '#db923f')
  const handZ = Math.min(0.33, front * 0.62)
  for (const s of [-1, 1]) {
    const handX = s * 0.185
    box(operator, 0.047, 0.30, 0.03, s * 0.098, shoulder - 0.014, 0.133, colors.cream, 0.01).rotation.z = -s * 0.1
    segment(operator, [s * 0.15, shoulder + 0.13, 0], [s * 0.242, shoulder - 0.042, 0.14], 0.076, '#397a89', 'paint')
    segment(operator, [s * 0.242, shoulder - 0.042, 0.14], [handX, shoulder + 0.015, handZ], 0.052, '#dba271', 'paint')
    ellipsoid(operator, handX, shoulder + 0.015, handZ, 0.058, 0.054, 0.058, colors.tread)
  }
  if (controls === 'wheel') {
    segment(cabin, [0, belt, handZ + 0.09], [0, shoulder, handZ], 0.041, colors.dark)
    const wheel = part(cabin, new THREE.TorusGeometry(0.176, 0.021, 6, 16), colors.dark, 0, shoulder + 0.018, handZ)
    wheel.rotation.x = -0.78
  } else {
    for (const s of [-1, 1]) {
      box(cabin, 0.13, 0.12, 0.37, s * 0.22, 0.35, 0.13, colors.tread, 0.028)
      segment(cabin, [s * 0.22, 0.39, handZ - 0.05], [s * 0.185, shoulder, handZ], 0.025, colors.black)
    }
  }
  operatorHead(operator, 'cab operator head', shoulder + 0.18, 0.035, '#dba271')
  lamp(cabin, side * 0.64, top + 0.01, roofFront + 0.123, 0.19)
  lamp(cabin, -side * 0.64, top + 0.01, roofFront + 0.123, 0.19)
  return cabin
}
function earth(parent, x, y, z, halfWidth, height, halfLength) {
  const load = group(parent, 'loose soil', x, y, z)
  // The skirt sits inside the tool. A rounded, off-centre crest breaks into
  // shallow runnels along the sides where grains have slid down the heap.
  const positions = [], indices = []
  const sectors = 36
  const rings = [[1, 0], [0.94, 0.26], [0.72, 0.49], [0.47, 0.72], [0.23, 0.92], [0.08, 0.99]]
  for (const [radius, rise] of rings) {
    for (let i = 0; i < sectors; i++) {
      const t = i * Math.PI * 2 / sectors, c = Math.cos(t), s = Math.sin(t)
      const r = radius * (0.97 + 0.028 * Math.cos(3 * t + rise) + 0.014 * Math.sin(7 * t))
      const seam = 0.08 * Math.sin(t * 5 + rise) * Math.sin(Math.PI * rise)
      positions.push(
        halfWidth * (Math.sign(c) * Math.abs(c) ** 0.74 * r - rise * 0.09),
        height * (rise + seam),
        halfLength * (Math.sign(s) * Math.abs(s) ** 0.68 * r + rise * 0.14),
      )
    }
  }
  const peak = positions.length / 3
  positions.push(-0.09 * halfWidth, height, 0.14 * halfLength)
  for (let row = 0; row < rings.length; row++) {
    for (let i = 0; i < sectors; i++) {
      const a = row * sectors + i, b = row * sectors + (i + 1) % sectors
      if (row === rings.length - 1) indices.push(a, peak, b)
      else indices.push(a, a + sectors, b, b, a + sectors, b + sectors)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  part(load, geometry, '#cea16d', 0, 0, 0, 'soil')
  return load
}
function joint(parent, x, y, z, r, w) {
  for (const [radius, width, tint, sides] of [
    [r, w, colors.yellowDark, 18],
    [r * 0.73, w + 0.085, colors.black, 18],
    [r * 0.37, w + 0.13, colors.silver, 12],
  ]) axle(parent, x, y, z, radius, width, tint, 'bearing', sides).userData.bearingRadius = r
}
function ram(parent, start, child, finish, barrelRadius, sleeveLength, telescopic = false) {
  const base = v(start),
    localEnd = v(finish),
    end = new THREE.Vector3(),
    dir = new THREE.Vector3()
  const barrel = group(parent, 'hydraulic cylinder'),
    rod = group(parent, 'piston rod')
  barrel.position.copy(base)
  segment(barrel, [0, 0.02, 0], [0, sleeveLength, 0], barrelRadius, colors.yellowDark, 'paint', 12)
  const gland = Math.min(0.082, sleeveLength * 0.14)
  segment(barrel, [0, sleeveLength - gland, 0], [0, sleeveLength, 0], barrelRadius * 1.13, colors.black)
  axle(barrel, 0, 0, 0, barrelRadius * 0.84, barrelRadius * 2.4, colors.steel, 'metal', 12)
  segment(barrel, [0, gland * 1.5, 0], [0, gland * 2.3, 0], barrelRadius * 1.05, colors.steel)
  segment(rod, [0, -sleeveLength, 0], [0, 0, 0], barrelRadius * 0.52, colors.silver, 'chrome', 12)
  axle(rod, 0, 0, 0, barrelRadius * 0.83, barrelRadius * 2.3, colors.steel, 'metal', 12)
  let stage
  if (telescopic) {
    stage = group(parent, 'intermediate hoist sleeve')
    segment(stage, [0, -sleeveLength, 0], [0, 0, 0], barrelRadius * 0.78, colors.steel)
    segment(stage, [0, -gland * 0.8, 0], [0, 0, 0], barrelRadius * 0.88, colors.silver)
  }
  return () => {
    end.copy(localEnd).applyQuaternion(child.quaternion).add(child.position)
    dir.copy(end).sub(base).normalize()
    barrel.quaternion.setFromUnitVectors(axisY, dir)
    rod.quaternion.copy(barrel.quaternion)
    rod.position.copy(end)
    if (stage) {
      stage.quaternion.copy(barrel.quaternion)
      stage.position.copy(base).addScaledVector(dir, (sleeveLength + end.distanceTo(base)) / 2)
    }
  }
}
function excavator(root, parts) {
  const chassis = group(root, 'crawler undercarriage'),
    moveTracks = tracks(chassis)
  segment(chassis, [0, 0.8, -0.04], [0, 1.21, -0.04], 0.83, colors.black, 'metal', 30)
  segment(chassis, [0, 1.05, -0.04], [0, 1.18, -0.04], 0.91, colors.steel, 'metal', 30)
  const upper = group(root, 'slewing house', 0, 1.13, -0.04)
  box(upper, 2.45, 0.29, 2.94, 0, 0.13, -0.04, colors.black, 0.13)
  box(upper, 2.48, 0.16, 2.8, 0, 0.28, -0.11, colors.yellowDark, 0.075, 'impact')
  // The rounded rear counterweight overhangs the revolving frame.
  box(upper, 2.46, 0.74, 1.27, 0, 0.61, -0.89, colors.yellow, 0.21, 'cast')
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
  // Reflective corner markings flank the recessed service handle on the counterweight.
  for (const side of [-1, 1]) {
    const x = side * 0.9
    box(upper, 0.4, 0.215, 0.032, x, 0.61, -1.526, colors.dark, 0.015)
    for (const offset of [-0.105, 0.04]) {
      const slash = box(upper, 0.078, 0.172, 0.018, x + side * offset, 0.61, -1.547, colors.yellowLight, 0.005)
      slash.rotation.z = side * -0.42
    }
    box(upper, 0.23, 0.067, 0.045, x, 0.805, -1.51, '#d95b43', 0.015, 'reflector')
  }
  box(upper, 0.67, 0.036, 0.49, -0.55, 1.047, -0.94, colors.yellowDark, 0.018)
  box(upper, 0.6, 0.032, 0.42, -0.55, 1.073, -0.94, colors.yellowLight, 0.015)
  rail(upper, [[-0.7, 1.08, -1.03], [-0.7, 1.145, -1.03], [-0.43, 1.145, -1.03], [-0.43, 1.08, -1.03]], colors.dark, 0.023)
  marking(upper, 'excavator', 0.82, 0.22, 0, 0.79, -1.528, Math.PI)
  marking(upper, 'caution', 0.26, 0.13, -0.62, 0.795, -1.528, Math.PI)
  stripes(upper, -1.239, 0.62, -1.27, 3)
  stripes(upper, 1.239, 0.62, -1.31, 2)
  exhaust(upper, 0.94, 0.94, -0.95, 0.63)
  cab(upper, -0.67, 0.37, 0.25, 0.99, 1.58, 1.38, colors.yellow, colors.yellowLight, 0)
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
  box(upper, 0.28, 0.1, 0.91, -1.17, 0.27, 0.31, colors.steel, 0.031, 'deck')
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
  profile(boom, boomShape, 0.39, 0, 0, 0, colors.yellow, 0.08, 0.045, 'impact')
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
  // The boom lift rod pins into the underslung clevis, below the box section.
  for (const side of [-1, 1]) {
    profile(boom, [[1.02, 0.04], [1.32, 0.15], [1.48, 0.13], [1.37, -0.13],
      [1.29, -0.192], [1.22, -0.183]], 0.054, side * 0.129, 0, 0, colors.yellowDark, 0.035, 0.009)
  }
  axle(boom, 0, -0.11, 1.27, 0.056, 0.356, colors.silver, 'metal', 10)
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
  rail(stick, [[-0.015, 0.24, -0.16], [-0.015, 0.3, 0.45], [-0.015, 0.23, 0.74]], colors.steel, 0.027)
  for (const z of [0.63, 1.47, 2.26]) {
    const y = z < 1 ? 0.3 + (z - 0.21) * 0.29 : 0.66 - Math.max(0, z - 1.65) * 0.41
    box(boom, 0.23, 0.061, 0.063, 0.042, y, z, colors.silver, 0.009, 'metal')
  }
  // Flexible jump hoses bridge the two runs of hard line across the moving knuckle.
  const bends = 9
  const hoseShape = new THREE.CylinderGeometry(0.034, 0.034, 1, 8, 1, true)
  const hoseColor = new THREE.Color(colors.black)
  const hoseTint = new Float32Array(hoseShape.getAttribute('position').count * 3)
  for (let i = 0; i < hoseTint.length; i += 3) hoseColor.toArray(hoseTint, i)
  hoseShape.setAttribute('color', new THREE.BufferAttribute(hoseTint, 3))
  const hoses = new THREE.InstancedMesh(hoseShape, surfaces.rubber, bends * 2)
  hoses.name = 'boom knuckle hoses'
  hoses.castShadow = true
  hoses.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  hoses.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.4, boomLen), 1.2)
  boom.add(hoses)
  const bend = new THREE.CubicBezierCurve3(v([0, 0.36, 2.34]), v([0, 0.37, 2.83]), v([0, 0, 0]), v([0, 0, 0]))
  const hoseEnd = v([0, 0.24, -0.16]), hoseLead = v([0, 0.29, -0.61])
  const previous = new THREE.Vector3(), next = new THREE.Vector3(), direction = new THREE.Vector3()
  const hosePose = new THREE.Object3D()
  let hoseAngle
  function bendHoses() {
    if (hoseAngle === stick.rotation.x) return
    hoseAngle = stick.rotation.x
    bend.v2.copy(hoseLead).applyQuaternion(stick.quaternion).add(stick.position)
    bend.v3.copy(hoseEnd).applyQuaternion(stick.quaternion).add(stick.position)
    previous.copy(bend.v0)
    for (let i = 0; i < bends; i++) {
      bend.getPoint((i + 1) / bends, next)
      direction.subVectors(next, previous)
      hosePose.scale.y = direction.length() + 0.014
      hosePose.quaternion.setFromUnitVectors(axisY, direction.normalize())
      hosePose.position.addVectors(previous, next).multiplyScalar(0.5)
      for (let line = 0; line < 2; line++) {
        hosePose.position.x = line ? 0.1 : -0.015
        hosePose.updateMatrix()
        hoses.setMatrixAt(line * bends + i, hosePose.matrix)
      }
      previous.copy(next)
    }
    hoses.instanceMatrix.needsUpdate = true
  }
  const hinge = group(stick, 'bucket hinge', 0, 0, stickLen)
  const bucket = group(hinge, 'digging bucket')
  // The digging lip faces the cab. The shell, teeth and carried soil share this frame.
  bucket.rotation.y = Math.PI
  parts.bucketEdge = group(bucket, 'cutting edge', 0, -0.77, 1.02)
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
  profile(bucket, shell, 1.03, 0, 0, 0, colors.black, 0.09, 0.029, 'bucket')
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
    profile(bucket, cheek, 0.063, side * 0.53, 0, 0, colors.tread, 0.07, 0.024, 'bucket')
    // Bolt-on side cutters protect the cheek and follow the slope down to the teeth.
    profile(bucket, [[0.08, -0.21], [0.21, -0.31], [0.71, -0.705], [0.66, -0.739], [0.47, -0.66], [0.12, -0.40]],
      0.034, side * 0.584, 0, 0, colors.steel, 0.017, 0.005, 'bucket')
    for (const [z, y] of [[0.183, -0.36], [0.47, -0.602]]) {
      axle(bucket, side * 0.61, y, z, 0.034, 0.025, colors.silver, 'metal', 6)
    }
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
  box(bucket, 1.16, 0.11, 0.21, 0, -0.753, 0.72, colors.steel, 0.036, 'bucket')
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
      'bucket',
    )
  joint(bucket, 0, 0, 0, 0.14, 0.68)
  // Replaceable wear runners follow the curve around the back of the bucket.
  for (const x of [-0.36, 0, 0.36]) {
    profile(bucket, [[-0.46, -0.13], [-0.545, -0.38], [-0.42, -0.65], [-0.11, -0.835], [0.28, -0.9],
      [0.33, -0.864], [-0.07, -0.77], [-0.35, -0.61], [-0.48, -0.38]], 0.093, x, 0, 0, colors.steel, 0.024, 0.005, 'bucket')
  }
  // The cylinder acts on a rocker. Its two cheeks and the short bucket link
  // meet on a floating pin, found at the intersection of two equal-radius arcs.
  const rocker = group(stick, 'bucket rocker', 0, 0.08, 2.24)
  const link = group(stick, 'bucket tipping link')
  const linkLength = 0.49
  for (const side of [-1, 1]) {
    for (const [member, x, color] of [[rocker, 0.214, colors.yellowDark], [link, 0.29, colors.tread]]) {
      profile(member, [[-0.065, -0.061], [0.08, -0.078], [linkLength, -0.068], [linkLength + 0.07, -0.025],
        [linkLength + 0.06, 0.053], [linkLength - 0.04, 0.081], [0.05, 0.059], [-0.065, 0.055]],
        0.065, x * side, 0, 0, color, 0.027, 0.007, 'metal')
    }
    profile(hinge, [[0, -0.12], [0.34, -0.065], [0.407, 0.005], [0.382, 0.086], [0.30, 0.11], [0, 0.09]],
      0.082, side * 0.221, 0, 0, colors.black, 0.021, 0.01, 'metal')
  }
  axle(rocker, 0, 0, 0, 0.057, 0.56, colors.silver)
  axle(link, 0, 0, 0, 0.056, 0.69, colors.silver)
  axle(hinge, 0, 0.02, 0.34, 0.059, 0.7, colors.silver)
  const bucketPin = v([0, 0.02, 0.34]), pin = new THREE.Vector3()
  function curlLinkage() {
    pin.copy(bucketPin).applyQuaternion(hinge.quaternion).add(hinge.position)
    const dy = pin.y - rocker.position.y, dz = pin.z - rocker.position.z
    const distance = Math.hypot(dy, dz)
    const rise = Math.sqrt(Math.max(0, linkLength ** 2 - distance ** 2 / 4)) / distance
    link.position.set(0, rocker.position.y + dy / 2 + rise * dz, rocker.position.z + dz / 2 - rise * dy)
    rocker.rotation.x = Math.atan2(rocker.position.y - link.position.y, link.position.z - rocker.position.z)
    link.rotation.x = Math.atan2(link.position.y - pin.y, pin.z - link.position.z)
  }
  const dirt = earth(bucket, 0, -0.69, 0.12, 0.50, 0.63, 0.59)
  const hydraulic = [
    ram(upper, [0.38, 0.3, 0.77], boom, [0, -0.11, 1.27], 0.111, 0.94),
    ram(boom, [0, 0.57, 1.49], stick, [0, 0.115, -0.34], 0.088, 0.87),
    ram(stick, [0, 0.29, 0.48], rocker, [0, 0, linkLength], 0.083, 1.39),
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
  // Carry velocity across keyframes on a continuous stroke. At a reversal
  // the tangent is zero, so the cutting edge never overshoots a keyed depth.
  function tangent(poses, i, channel) {
    if (!i || i === poses.length - 1) return 0
    const a = poses[i - 1], b = poses[i], c = poses[i + 1]
    const before = (b[channel] - a[channel]) / (b[0] - a[0])
    const after = (c[channel] - b[channel]) / (c[0] - b[0])
    return before * after > 0 ? 2 * before * after / (before + after) : 0
  }
  function stroke(poses, i, channel, t) {
    const a = poses[i - 1], b = poses[i], duration = b[0] - a[0]
    const u = clamp((t - a[0]) / duration, 0, 1)
    const slope = (1 - u) * tangent(poses, i - 1, channel) - u * tangent(poses, i, channel)
    return mix(a[channel], b[channel], u * u * (3 - 2 * u)) + duration * u * (1 - u) * slope
  }
  return ({ time, motion, turnRate, phase, progress: t, loaded, bucketLift = 0, digDepth = 0, toolReach, toolYaw, baseY = 0 }) => {
    moveTracks(time, motion, turnRate)
    let reach = loaded ? full[1] : empty[1]
    let height = (loaded ? full[2] : empty[2]) + bucketLift
    let pitch = loaded ? full[3] : empty[3]
    const playing = phase === 'kick' || phase === 'strike'
    if (playing) {
      // Back of the curled bucket for football, underside of the bowl for
      // the bell. Key the teeth relative to these two shell contact points.
      if (phase === 'strike') {
        reach = 2.72
        height = 1.55
        pitch = 0.26
      }
      const rest = [0, reach, height, pitch]
      const path = phase === 'kick' ? [
        rest, [0.26, 2.42, 0.53, -0.18],
        [0.50, toolReach - 2.19, 0.21, -0.07],
        [0.68, 4.52, 1.19, 0.22], [1, reach, height, pitch],
      ] : [
        rest, [0.28, 3.04, 2.63, 0.36],
        [0.50, toolReach - 0.73, 1.23, 0],
        [0.71, 3.31, 1.97, 0.32], [1, reach, height, pitch],
      ]
      const i = path.findIndex((key, index) => index > 0 && t <= key[0])
      reach = stroke(path, i, 1, t)
      height = stroke(path, i, 2, t)
      pitch = stroke(path, i, 3, t)
    } else if (phase === 'dig' || phase === 'load') {
      const poses = phase === 'dig' ? scoop : unload
      const end = poses.findIndex((pose, i) => i > 0 && t <= pose[0])
      const i = end < 0 ? poses.length - 1 : end
      reach = stroke(poses, i, 1, t)
      height = stroke(poses, i, 2, t) + bucketLift * (1 - pulse(t, 0, 0.24, 0.8, 1))
      pitch = stroke(poses, i, 3, t)
      if (phase === 'load' && toolReach !== undefined) {
        const aim = pulse(t, 0.17, 0.49, 0.78, 0.99)
        reach += (toolReach - 4.36) * aim
        height += baseY * aim
      }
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
    upper.rotation.y = phase === 'load' ? (toolYaw ?? 1.14) * pulse(t, 0.17, 0.49, 0.78, 0.99)
      : phase === 'park' ? toolYaw
      : playing ? toolYaw * pulse(t, 0, 0.38, 0.62, 1)
      : phase === 'dig' ? (toolYaw ?? 0) * pulse(t, 0, 0.25, 0.73, 1) : 0
    upper.rotation.z = Math.sin(time * 8) * Math.min(1, Math.abs(motion)) * 0.009
    boom.rotation.x = boomAngle
    stick.rotation.x = stickAngle - boomAngle
    hinge.rotation.x = pitch - stickAngle
    curlLinkage()
    bendHoses()
    hydraulic.forEach((update) => update())
    let fill = loaded ? 1 : 0
    if (phase === 'dig') fill = smooth(0.41, 0.69, t)
    if (phase === 'load') fill = 1 - smooth(0.565, 0.715, t)
    parts.bucketFill = fill
    dirt.visible = fill > 0.005
    dirt.scale.set(0.62 + 0.38 * fill, fill, 0.62 + 0.38 * fill)
    dirt.position.y = -0.76 + 0.07 * fill
    dirt.position.z = 0.12 + (1 - fill) * (phase === 'load' ? 0.61 : 0.31)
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
  const tire = part(wheel, new THREE.LatheGeometry(points, 24), colors.rubber, 0, 0, 0, 'tire')
  tire.rotation.z = -Math.PI / 2
  // Paired lugs sweep back across the crown and taper onto each shoulder.
  const block = new THREE.BoxGeometry(1, 1, 1).toNonIndexed()
  const corners = block.getAttribute('position'), tread = []
  for (let i = 0; i < 18; i++) {
    const a = (i * 2 * Math.PI) / 18, c = Math.cos(a), s = Math.sin(a)
    for (const half of [-1, 1]) {
      for (let k = 0; k < corners.count; k++) {
        const x = corners.getX(k), shoulder = half * x + 0.5
        const r = radius * (1.008 - 0.152 * shoulder + corners.getY(k) * (0.092 + 0.07 * shoulder))
        const z = radius * (0.092 - 0.22 * shoulder + corners.getZ(k) * (0.148 + 0.05 * shoulder))
        tread.push(w * (half * 0.27 + x * 0.47), c * r - s * z, s * r + c * z)
      }
    }
  }
  block.dispose()
  const lugs = new THREE.BufferGeometry()
  lugs.setAttribute('position', new THREE.Float32BufferAttribute(tread, 3))
  lugs.computeVertexNormals()
  part(wheel, lugs, colors.tread, 0, 0, 0, 'tire')
  axle(wheel, side * w * 0.52, 0, 0, radius * 0.61, 0.052, colors.black, 'hub')
  axle(wheel, side * w * 0.575, 0, 0, radius * 0.51, 0.064, colors.cream, 'hub')
  axle(wheel, side * w * 0.64, 0, 0, radius * 0.3, 0.054, colors.steel, 'hub')
  axle(wheel, side * w * 0.71, 0, 0, radius * 0.17, 0.054, colors.dark, 'hub')
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    axle(
      wheel,
      side * w * 0.67,
      Math.cos(a) * radius * 0.39,
      Math.sin(a) * radius * 0.39,
      radius * 0.067,
      0.028,
      colors.silver,
      'hub',
      6,
    )
  }
  wheel.rotation.order = 'YXZ'
  wheel.rotation.x = z * 1.71 + side
  wheel.userData.radius = radius
  return wheel
}
function truck(root, parts) {
  const frame = group(root, 'truck frame')
  // The ladder frame and driveline are revealed as the body lifts.
  for (const x of [-0.69, 0.69]) {
    box(frame, 0.16, 0.28, 4.48, x, 0.79, 0, colors.black, 0.022)
    box(frame, 0.22, 0.045, 4.48, x, 0.94, 0, colors.steel, 0.007)
  }
  for (const z of [-2.04, -0.87, 0.07, 1.46, 2.08])
    box(frame, 1.34, 0.16, 0.15, 0, 0.8, z, colors.black, 0.013)
  box(frame, 0.85, 0.36, 0.64, 0, 0.82, 0.73, colors.steel, 0.06)
  segment(root, [0, 0.57, -1.56], [0, 0.64, 0.62], 0.086, colors.steel)
  for (const z of [-1.36, -0.31, 0.41])
    segment(root, [0, 0.61, z - 0.07], [0, 0.61, z + 0.07], 0.114, colors.black)
  rail(frame, [[-0.31, 0.97, 0.57], [-0.46, 0.96, 0.31], [-0.46, 0.86, -0.68],
    [-0.16, 0.87, -0.88]], colors.dark, 0.046)
  box(frame, 2.22, 0.19, 0.32, 0, 0.76, -2.16, colors.steel, 0.055)
  const wheels = []
  for (const z of [-1.56, -0.52, 1.44]) {
    axle(root, 0, 0.562, z, 0.085, 2.0, colors.steel, 'metal', 10)
    ellipsoid(root, 0, 0.56, z, 0.23, 0.21, 0.18, colors.dark, 'metal')
  }
  for (const s of [-1, 1]) {
    for (const z of [-1.56, -0.52, 1.44]) wheels.push(tire(root, s, s * 1.04, 0.562, z, 0.525))
    box(frame, 0.37, 0.31, 0.71, s * 0.89, 0.64, 0.31, colors.steel, 0.06)
    for (const z of [0.09, 0.54])
      box(frame, 0.385, 0.32, 0.043, s * 0.89, 0.64, z, colors.dark, 0.007)
    box(frame, 0.47, 0.091, 0.76, s * 1.01, 0.7, 0.38, colors.black, 0.035)
    box(frame, 0.32, 0.079, 0.7, s * 1.09, 0.49, 0.39, colors.silver, 0.031)
    for (const z of [0.18, 0.38, 0.58])
      box(frame, 0.23, 0.016, 0.045, s * 1.09, 0.535, z, colors.black, 0)
    // Axle equalizer, tandem mudflap and its retaining strip.
    axle(frame, s * 0.91, 0.62, -1.04, 0.13, 0.13, colors.steel)
    for (const z of [-1.54, -0.54])
      segment(frame, [s * 0.91, 0.59, z], [s * 0.91, 0.66, -1.04], 0.072, colors.black)
    box(frame, 0.48, 0.51, 0.075, s * 1.03, 0.47, -2.12, colors.rubber, 0.016, 'rubber')
    box(frame, 0.43, 0.06, 0.033, s * 1.03, 0.66, -2.17, colors.silver, 0.005)
    box(frame, 0.39, 0.2, 0.105, s * 0.86, 0.77, -2.32, colors.dark, 0.036)
    box(frame, 0.17, 0.123, 0.03, s * 0.82, 0.775, -2.381, '#e34b38', 0.018, 'lens')
    box(frame, 0.09, 0.123, 0.03, s * 0.97, 0.775, -2.381, colors.orange, 0.014, 'lens')
  }
  box(frame, 0.51, 0.16, 0.04, 0, 0.77, -2.333, colors.dark, 0.017)
  box(frame, 0.43, 0.093, 0.018, 0, 0.77, -2.36, colors.cream, 0.005)
  const tractor = group(frame, 'truck cab and bonnet')
  box(tractor, 2.06, 0.36, 1.92, 0, 1.09, 1.27, colors.red, 0.14)
  cab(tractor, 0, 1.23, 0.9, 1.78, 1.29, 1.03, colors.red, colors.cream, 1, 'wheel')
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
  for (const x of [-0.76, -0.22, 0, 0.22, 0.76]) {
    box(tractor, 0.105, 0.065, 0.15, x, 2.566, 1.31, colors.black, 0.016)
    box(tractor, 0.082, 0.054, 0.105, x, 2.599, 1.329, colors.orange, 0.016)
  }
  parts.beacon = beacon(tractor, 0.65, 2.6, 0.65)
  const bed = group(frame, 'tipping bed', 0, 1.18, -2.07)
  box(bed, 2.25, 0.17, 2.91, 0, 0.025, 1.27, colors.yellowDark, 0.075, 'impact')
  box(bed, 2.04, 0.023, 2.72, 0, 0.116, 1.23, '#977b57', 0.006, 'bed')
  for (const x of [-0.62, 0.62]) {
    box(bed, 0.13, 0.16, 2.49, x, -0.093, 1.19, colors.bed, 0.022)
    box(bed, 0.2, 0.055, 2.51, x, -0.156, 1.19, colors.yellowDark, 0.012)
    axle(frame, x, 1.18, -2.07, 0.13, 0.23, colors.steel)
  }
  axle(frame, 0, 0.86, -0.88, 0.13, 0.55, colors.steel)
  axle(bed, 0, -0.08, 1.92, 0.13, 0.55, colors.steel)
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
    profile(bed, wall, 0.13, x, 0.037, 0, colors.bed, 0.043, 0.027, 'wall')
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
      'rail',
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
        'wall',
      )
    }
    box(bed, 0.09, 0.11, 2.67, side * 1.16, 0.12, 1.18, colors.yellowLight, 0.043, 'impact')
  }
  for (const side of [-1, 1]) {
    marking(bed, 'truck', 0.355, 0.17, side * 1.185, 0.61, 1.224, side * Math.PI / 2)
  }
  marking(frame, 'plate', 0.421, 0.138, 0, 0.77, -2.372, Math.PI)
  const gate = group(bed, 'gravity tailgate', 0, 0.975, -0.205)
  box(gate, 2.09, 0.88, 0.13, 0, -0.48, 0, colors.bed, 0.043, 'impact')
  box(gate, 2.14, 0.11, 0.17, 0, -0.11, -0.01, colors.yellowLight, 0.03)
  box(gate, 2.13, 0.12, 0.14, 0, -0.85, -0.023, colors.yellowDark, 0.023)
  for (const side of [-1, 1]) {
    const stiffener = box(gate, 0.095, 0.62, 0.084, side * 0.66, -0.45, -0.082, colors.yellowDark, 0.016)
    stiffener.rotation.z = -side * 0.19
    // The clevis is welded to the sidewall; the middle knuckle travels with the door.
    axle(bed, side * 1.095, 0.975, -0.205, 0.085, 0.23, colors.steel)
    axle(gate, side * 0.92, 0, 0, 0.1, 0.21, colors.yellowDark, 'paint')
    axle(bed, side * 1.22, 0.975, -0.205, 0.056, 0.035, colors.silver, 'metal', 8)
    axle(gate, side * 0.89, -0.8, -0.08, 0.05, 0.25, colors.silver)
  }
  for (const [y, color] of [[-0.35, colors.cream], [-0.5, '#c45035']]) {
    const tape = new THREE.BufferGeometry()
    tape.setAttribute('position', new THREE.Float32BufferAttribute([
      -0.35, -0.19, 0, 0, 0, 0, 0.35, -0.19, 0, 0.35, -0.28, 0, 0, -0.09, 0, -0.35, -0.28, 0,
    ], 3))
    tape.setIndex([0, 1, 4, 0, 4, 5, 1, 2, 3, 1, 3, 4])
    tape.computeVertexNormals()
    part(gate, tape, color, 0, y, -0.071)
  }
  const catches = group(bed, 'tailgate locking shaft', 0, 0.01, -0.245)
  axle(catches, 0, 0, 0, 0.035, 2.01, colors.steel, 'metal', 8)
  for (const x of [-0.89, 0.89])
    profile(catches, [[0.04, -0.04], [-0.085, -0.03], [-0.114, 0.18], [-0.07, 0.22],
      [0.004, 0.212], [0.008, 0.173], [-0.053, 0.165], [-0.036, 0.065], [0.04, 0.06]],
      0.073, x, 0, 0, colors.steel, 0.012, 0.005, 'metal')
  const headboard = box(bed, 2.25, 1.19, 0.14, 0, 0.62, 2.61, colors.bed, 0.065)
  headboard.rotation.x = 0.16
  box(bed, 2.4, 0.12, 0.48, 0, 1.25, 2.8, colors.yellowLight, 0.05)
  const cargo = earth(bed, 0, 0.14, 1.27, 1, 1.12, 1.27)
  parts.loadFloor = group(bed, 'bed floor', 0, 0.14, 1.27)
  const tipRam = ram(frame, [0, 0.86, -0.88], bed, [0, -0.08, 1.92], 0.14, 0.7, true)
  const roll = animateWheels(wheels)
  const reverseLights = group(frame, 'reverse lamps')
  for (const x of [-0.55, 0.55]) {
    box(frame, 0.134, 0.102, 0.035, x, 0.775, -2.328, colors.silver, 0.012)
    box(reverseLights, 0.116, 0.081, 0.018, x, 0.775, -2.351, '#fff8d8', 0.005, 'reflector')
  }
  let compression = 0, heapFill = 0
  return ({ time, motion, turnRate = 0, phase, progress, loaded }) => {
    const dt = roll(time, motion, turnRate)
    const tipping = phase === 'tip'
    const t = tipping ? progress : 0
    const tip = pulse(t, 0.025, 0.48, 0.68, 0.98)
    const emptied = smooth(0.35, 0.64, t), weight = tipping ? 1 - emptied : Number(!!loaded)
    compression = mix(compression, weight, 1 - Math.exp(-dt * 11))
    frame.position.y = -0.052 * compression
    frame.rotation.x = -0.016 * compression - 0.015 * tip * weight
    bed.rotation.x = -1.01 * tip
    catches.rotation.x = -1.23 * pulse(t, 0.035, 0.16, 0.92, 0.995)
    gate.rotation.x = -bed.rotation.x * smooth(0.09, 0.31, t)
      + 0.24 * pulse(t, 0.32, 0.46, 0.61, 0.8)
      + 0.06 * pulse(t, 0.915, 0.946, 0.946, 0.974)
    tipRam()
    heapFill = loaded ? (time === 0 ? 1 : Math.min(1, heapFill + dt / 0.32)) : 0
    const fill = tipping ? 1 : smooth(0, 1, heapFill)
    const footprint = Math.sqrt(fill)
    cargo.visible = tipping ? t < 0.64 : !!loaded
    cargo.position.z = 1.27 - 1.36 * smooth(0.23, 0.64, t)
    cargo.scale.set(footprint * (1 - 0.52 * emptied), fill * (1 - 0.95 * emptied),
      footprint * (1 - 0.85 * emptied))
    reverseLights.visible = motion < -0.03
    tractor.position.y = Math.sin(time * 12) * Math.min(1, Math.abs(motion)) * 0.02
  }
}
function dozer(root, parts) {
  const chassis = group(root, 'dozer undercarriage'),
    moveTracks = tracks(chassis, 1.04, 0.47, 0.94, 0.64)
  const body = group(root, 'dozer body')
  box(body, 2.1, 0.29, 2.64, 0, 1.0, 0, colors.teal, 0.115, 'impact')
  box(body, 1.85, 0.56, 1.44, 0, 1.26, -0.53, colors.green, 0.15)
  box(body, 1.49, 0.73, 1.75, 0, 1.4, 0.63, colors.green, 0.14)
  box(body, 1.27, 0.12, 1.4, 0, 1.757, 0.61, colors.greenLight, 0.056)
  box(body, 1.11, 0.48, 0.06, 0, 1.42, 1.515, colors.dark, 0.027)
  for (let i = 0; i < 6; i++)
    box(body, 0.086, 0.446, 0.09, -0.46 + i * 0.185, 1.42, 1.531, colors.teal, 0.028)
  for (const s of [-1, 1]) {
    box(body, 0.56, 0.14, 2.54, s * 0.98, 1.079, 0, colors.greenLight, 0.064, 'deck')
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
  for (const side of [-1, 1]) {
    marking(body, 'dozer', 0.39, 0.14, side * 0.747, 1.55, 0.17, side * Math.PI / 2)
    marking(body, 'step', 0.28, 0.53, side * 1.10, 0.955, -0.4, 0, -Math.PI / 2)
  }
  cab(body, 0, 1.36, -0.57, 1.41, 1.37, 1.18, colors.green, colors.cream, 2)
  parts.beacon = beacon(body, -0.54, 2.81, -0.88)
  exhaust(body, 0.51, 1.75, 0.52, 0.68)
  segment(body, [-0.42, 1.79, 0.65], [-0.42, 2.11, 0.65], 0.083, colors.black)
  ellipsoid(body, -0.42, 2.13, 0.65, 0.14, 0.064, 0.14, colors.dark)
  // The rear scarifier hangs from two parallel sets of draw links. Its beam
  // stays upright as the cylinder pulls the teeth up for a grading pass.
  box(body, 1.7, 0.32, 0.24, 0, 1.19, -1.255, colors.teal, 0.055)
  const ripper = group(body, 'ripper lower links', 0, 1.02, -1.27)
  const upperLinks = group(body, 'ripper upper links', 0, 1.26, -1.27)
  const head = group(ripper, 'scarifier beam', 0, 0, -0.61)
  box(head, 1.94, 0.29, 0.25, 0, 0.095, 0, colors.green, 0.038)
  for (const side of [-1, 1]) {
    const x = side * 0.63
    for (const arm of [ripper, upperLinks]) {
      profile(arm, [[0.08, -0.04], [0.02, -0.094], [-0.62, -0.061], [-0.681, 0],
        [-0.62, 0.083], [-0.07, 0.066], [0.04, 0.082]], 0.112, x, 0, 0, colors.teal, 0.024, 0.008)
      axle(arm, x, 0, 0, 0.048, 0.18, colors.silver)
    }
    box(head, 0.14, 0.41, 0.17, x, 0.12, 0.027, colors.teal, 0.029)
    for (const y of [0, 0.24]) axle(head, x, y, 0, 0.053, 0.2, colors.silver)
    box(body, 0.25, 0.105, 0.06, x, 1.42, -1.281, colors.dark, 0.018)
    box(body, 0.192, 0.069, 0.028, x, 1.42, -1.321, '#d95b43', 0.011, 'reflector')
  }
  for (const x of [-0.77, 0, 0.77]) {
    box(head, 0.215, 0.31, 0.25, x, -0.005, -0.04, colors.teal, 0.024)
    profile(head, [[-0.045, 0.24], [-0.17, 0.24], [-0.21, -0.22], [-0.17, -0.47], [-0.03, -0.65],
      [0.056, -0.63], [-0.035, -0.42], [-0.063, -0.24]], 0.108, x, 0, 0, colors.tread, 0.023, 0.011, 'metal')
    profile(head, [[-0.17, -0.48], [-0.09, -0.645], [0.112, -0.735], [0.155, -0.73], [0.024, -0.534]],
      0.135, x, 0, 0, colors.steel, 0.017, 0.008, 'metal')
    axle(head, x, 0.09, -0.11, 0.036, 0.25, colors.silver, 'metal', 8)
  }
  for (const x of [-0.11, 0.11]) {
    profile(body, [[-1.23, 1.24], [-1.46, 1.25], [-1.5, 1.405], [-1.414, 1.47], [-1.24, 1.43]],
      0.058, x, 0, 0, colors.teal, 0.016, 0.007)
  }
  axle(body, 0, 1.39, -1.43, 0.048, 0.31, colors.steel)
  const ripperCylinder = ram(body, [0, 1.39, -1.43], ripper, [0, 0.03, -0.55], 0.083, 0.30)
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
  profile(blade, bladeSection, 2.99, 0, 0, 0, colors.green, 0.06, 0.045, 'blade')
  for (const side of [-1, 1]) {
    // A broad replaceable corner bit wraps each end of the cutting edge.
    profile(blade, [[-0.18, 0.03], [-0.018, 0.06], [0.20, -0.25], [0.451, -0.34],
      [0.36, -0.446], [0.13, -0.417]], 0.042, side * 1.601, 0, 0, colors.steel, 0.021, 0.006, 'metal')
    for (const [z, y] of [[-0.057, -0.012], [0.195, -0.339]]) {
      axle(blade, side * 1.636, y, z, 0.038, 0.027, colors.silver, 'metal', 6)
    }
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
  // The slotted spill guard lets the driver see the cutting edge through its openings.
  box(blade, 2.67, 0.08, 0.072, 0, 1.106, -0.07, colors.greenLight, 0.023)
  box(blade, 2.55, 0.041, 0.054, 0, 0.965, -0.025, colors.teal, 0.013)
  for (const x of [-1.28, -0.64, 0, 0.64, 1.28]) {
    const support = box(blade, 0.065, 0.33, 0.066, x, 0.965, -0.029, colors.teal, 0.011)
    support.rotation.x = -0.29
  }
  const edge = box(blade, 3.19, 0.14, 0.19, 0, -0.415, 0.31, colors.silver, 0.03, 'lip')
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
  const hydraulics = [ripperCylinder]
  for (const side of [-1, 1]) {
    axle(lift, side * 1.32, 0.12, 1.61, 0.081, 0.22, colors.steel)
    axle(blade, side * 0.94, 0.37, -0.33, 0.078, 0.19, colors.steel)
    hydraulics.push(
      ram(root, [side * 0.96, 1.03, 0.78], lift, [side * 1.32, 0.04, 2.22], 0.097, 0.94),
      ram(lift, [side * 1.32, 0.12, 1.61], blade, [side * 0.94, 0.37, -0.33], 0.072, 0.53),
    )
  }
  return ({ time, motion, turnRate, phase, progress: t, retreat }) => {
    moveTracks(time, motion, turnRate)
    const grading = phase === 'grade'
    const pass = grading ? Math.min(1, t / (retreat ? 0.53 : 1)) : 0
    const bite = pulse(pass, 0, 0.19, 0.78, 1)
    const unload = pulse(pass, 0.64, 0.86, 0.9, 1)
    const backOut = grading && retreat ? pulse(t, 0.43, 0.58, 0.85, 1) : 0
    lift.rotation.x = -0.082 + 0.153 * bite - 0.056 * backOut
    blade.rotation.x = 0.045 - 0.15 * bite + 0.11 * unload
    if (phase === 'kick') {
      lift.rotation.x += 0.1 * pulse(t, 0, 0.24, 0.4, 0.51) - 0.18 * pulse(t, 0.44, 0.63, 0.7, 1)
      blade.rotation.x -= 0.21 * pulse(t, 0.4, 0.65, 0.69, 1)
    }
    const stow = grading ? pulse(t, 0, 0.18, 0.84, 1) : 0
    ripper.rotation.x = 0.07 + 0.28 * stow
    upperLinks.rotation.x = ripper.rotation.x
    head.rotation.x = -ripper.rotation.x
    body.rotation.x = 0.012 * bite - 0.009 * unload
    body.rotation.z = Math.sin(time * 8) * Math.min(1, Math.abs(motion)) * 0.008
    hydraulics.forEach((update) => update())
  }
}
function animateWheels(wheels, steeringAxle = 'front') {
  const steerable = wheels.filter(wheel =>
    steeringAxle === 'all' || (steeringAxle === 'front') === (wheel.position.z > 0))
  const fixed = wheels.filter(wheel => !steerable.includes(wheel))
  const pivotZ = fixed.length ? fixed.reduce((sum, wheel) => sum + wheel.position.z, 0) / fixed.length : 0
  const maxLock = Math.tan(0.58)
  const minTurnRadius = Math.max(...steerable.map(wheel =>
    Math.abs(wheel.position.z - pivotZ) / maxLock + Math.abs(wheel.position.x)))
  let previous
  return (time, motion, turnRate = 0) => {
    const dt = clamp(time - (previous ?? time), 0, 0.1)
    previous = time
    const speed = motion * 5
    const curvature = clamp((speed < -0.02 ? -1 : 1) * turnRate / Math.max(0.75, Math.abs(speed)),
      -1 / minTurnRadius, 1 / minTurnRadius)
    for (const wheel of wheels) {
      const { x, z } = wheel.position
      const forward = speed - turnRate * x
      if (steerable.includes(wheel)) {
        const angle = Math.atan2(curvature * (z - pivotZ), 1 - curvature * x)
        wheel.rotation.y = mix(wheel.rotation.y, angle, 1 - Math.exp(-12 * dt))
      }
      const alongTire = forward * Math.cos(wheel.rotation.y) + turnRate * z * Math.sin(wheel.rotation.y)
      wheel.rotation.x = (wheel.rotation.x + (alongTire * dt) / wheel.userData.radius) % (2 * Math.PI)
    }
    return dt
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
    'cast',
  )
  box(body, 1.64, 0.15, 0.77, 0, 1.43, -1.03, sky, 0.074)
  box(body, 1.46, 0.19, 0.16, 0, 0.65, -1.62, navy, 0.07, 'impact')
  // Recessed cooling grille and a captive recovery pin in the rear casting.
  box(body, 0.93, 0.31, 0.066, 0, 1.08, -1.638, colors.dark, 0.045)
  for (let i = 0; i < 3; i++)
    box(body, 0.83 - i * 0.06, 0.037, 0.048, 0, 1.0 + i * 0.082, -1.68, navy, 0.007)
  for (const x of [-0.12, 0.12])
    box(body, 0.074, 0.14, 0.19, x, 0.666, -1.715, colors.steel, 0.025, 'metal')
  axle(body, 0, 0.68, -1.77, 0.045, 0.36, colors.silver, 'metal', 8)
  for (const s of [-1, 1]) {
    box(body, 0.16, 0.12, 0.077, s * 0.6, 1.17, -1.634, '#ff8366', 0.026)
    box(body, 0.2, 0.11, 0.07, s * 0.54, 0.76, -1.674, colors.cream, 0.024)
    stripes(body, s * 0.847, 1.11, -1.28, 3, colors.cream)
    box(body, 0.22, 0.11, 0.7, s * 0.8, 0.6, 0.04, colors.steel, 0.036, 'metal')
    for (let i = 0; i < 5; i++)
      box(body, 0.16, 0.021, 0.041, s * 0.82, 0.662, -0.21 + i * 0.115, colors.black, 0.004)
    box(body, 0.46, 0.13, 0.98, s * 0.74, 1.05, 0.72, blue, 0.06)
  }
  for (const side of [-1, 1]) {
    marking(body, 'forklift', 0.59, 0.22, side * 0.856, 1.09, -0.79, side * Math.PI / 2)
    marking(body, 'step', 0.19, 0.55, side * 0.80, 0.658, 0.04, 0, -Math.PI / 2)
  }
  const wheels = []
  for (const s of [-1, 1]) {
    wheels.push(tire(body, s, s * 0.83, 0.543, 0.72, 0.51))
    wheels.push(tire(body, s, s * 0.8, 0.436, -0.99, 0.4))
  }
  const roll = animateWheels(wheels, 'rear')

  // LPG bottle with clamp straps and valve, across the back of the machine.
  axle(body, 0, 1.63, -1.08, 0.22, 1.13, colors.cream, 'bottle', 20)
  for (const s of [-1, 1]) {
    ellipsoid(body, s * 0.56, 1.63, -1.08, 0.11, 0.209, 0.209, colors.cream, 'bottle')
    axle(body, s * 0.33, 1.63, -1.08, 0.233, 0.07, colors.steel)
    box(body, 0.08, 0.12, 0.12, s * 0.33, 1.51, -1.28, colors.dark, 0.018)
  }
  // Open collar protects the red shutoff wheel on the valve end of the bottle.
  const collar = part(body, new THREE.TorusGeometry(0.167, 0.022, 6, 16), colors.cream, 0.788, 1.63, -1.08)
  collar.rotation.y = Math.PI / 2
  for (const dz of [-0.145, 0.145])
    axle(body, 0.68, 1.63, -1.08 + dz, 0.021, 0.22, colors.cream, 'paint', 6)
  axle(body, 0.679, 1.63, -1.08, 0.048, 0.13, colors.yellowDark, 'metal', 6)
  const valve = part(body, new THREE.TorusGeometry(0.07, 0.018, 6, 12), colors.red, 0.743, 1.63, -1.08)
  valve.rotation.y = Math.PI / 2
  segment(body, [0.743, 1.562, -1.08], [0.743, 1.698, -1.08], 0.014, colors.red, 'paint', 6)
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
  const operator = group(body, 'operator')
  ellipsoid(operator, 0, 1.52, -0.035, 0.25, 0.32, 0.19, '#e98137')
  for (const s of [-1, 1])
    segment(operator, [s * 0.105, 1.75, -0.105], [s * 0.15, 1.47, -0.174], 0.036, colors.cream, 'paint', 6)
  const head = operatorHead(operator, 'forklift operator looking along forks', 1.77, 0, '#c98e60')
  segment(operator, [-0.18, 1.65, 0], [-0.22, 1.49, 0.2], 0.076, '#e98137', 'paint')
  segment(operator, [-0.22, 1.49, 0.2], [-0.16, 1.55, 0.31], 0.059, '#c98e60', 'paint')
  ellipsoid(operator, -0.16, 1.55, 0.31, 0.058, 0.054, 0.058, colors.tread)
  segment(body, [0, 1.1, 0.44], [0, 1.48, 0.37], 0.068, colors.black)
  const steeringWheel = part(body, new THREE.TorusGeometry(0.164, 0.024, 7, 18), colors.dark, 0, 1.52, 0.35)
  steeringWheel.rotation.x = -1.15
  segment(body, [0.46, 1.04, 0.22], [0.46, 1.37, 0.28], 0.022, colors.silver)
  ellipsoid(body, 0.46, 1.38, 0.28, 0.046, 0.054, 0.042, colors.dark)
  const lever = group(body, 'hydraulic lift lever', 0.33, 1.07, 0.22)
  const grip = v([0, 0.31, 0.06])
  segment(lever, [0, 0, 0], grip.toArray(), 0.023, colors.silver)
  ellipsoid(lever, 0, 0.31, 0.06, 0.057, 0.059, 0.05, colors.tread)
  const sleeve = group(operator, 'operator sleeve', 0.18, 1.65, 0)
  const forearm = group(operator, 'operator forearm')
  const armLength = 0.236
  segment(sleeve, [0, 0, 0], [0, armLength, 0], 0.076, '#e98137', 'paint')
  segment(forearm, [0, 0, 0], [0, armLength, 0], 0.055, '#c98e60', 'paint')
  const hand = new THREE.Vector3(), reach = new THREE.Vector3(), elbow = new THREE.Vector3()
  function pullLever(angle) {
    lever.rotation.x = angle
    hand.copy(grip).applyQuaternion(lever.quaternion).add(lever.position)
    reach.copy(hand).sub(sleeve.position)
    const halfReach = reach.length() / 2
    reach.normalize()
    // Place the elbow below and outside the arm, keeping both bones at length.
    elbow.set(0.7, -1, -0.25)
    elbow.addScaledVector(reach, -elbow.dot(reach)).normalize()
    forearm.position.copy(sleeve.position).addScaledVector(reach, halfReach)
      .addScaledVector(elbow, Math.sqrt(Math.max(0, armLength ** 2 - halfReach ** 2)))
    sleeve.quaternion.setFromUnitVectors(axisY, elbow.copy(forearm.position).sub(sleeve.position).normalize())
    forearm.quaternion.setFromUnitVectors(axisY, reach.copy(hand).sub(forearm.position).normalize())
  }

  const mastPivot = group(root, 'mast tilt trunnion', 0, 0.55, 1.15)
  const mast = group(mastPivot, 'forklift mast', 0, -0.55, -1.15)
  const inner = group(mast, 'inner lift rails and piston')
  const pulleyY = 2.56, pulleyZ = 1.16, pulleyRadius = 0.108
  const pulleys = group(inner, 'chain sheaves', 0, pulleyY, pulleyZ)
  for (const s of [-1, 1]) {
    // Flanged channels, nested slide rails and the twin lift chains.
    box(mast, 0.13, 2.65, 0.26, s * 0.62, 1.5, 1.14, colors.black, 0.032)
    box(mast, 0.22, 2.65, 0.075, s * 0.61, 1.5, 1.04, navy, 0.021)
    box(inner, 0.11, 2.33, 0.12, s * 0.51, 1.45, 1.25, colors.steel, 0.018, 'metal')
    axle(pulleys, s * 0.39, 0, 0, pulleyRadius, 0.12, colors.dark)
    axle(pulleys, s * 0.39, 0, 0, 0.06, 0.145, colors.silver, 'metal', 6)
    box(pulleys, 0.151, 0.031, 0.154, s * 0.39, 0, 0, colors.steel, 0, 'metal')
    axle(mast, s * 0.63, 0.55, 1.15, 0.135, 0.23, navy)
    axle(mast, s * 0.66, 0.55, 1.15, 0.073, 0.24, colors.silver, 'metal', 6)
  }
  box(mast, 1.34, 0.15, 0.16, 0, 2.83, 1.035, navy, 0.041)
  box(inner, 1.08, 0.13, 0.145, 0, pulleyY, 1.25, colors.steel, 0.02, 'metal')
  box(mast, 1.25, 0.2, 0.24, 0, 0.42, 1.15, colors.black, 0.055)
  segment(mast, [0, 0.47, 1.12], [0, 1.68, 1.12], 0.095, blue, 'paint')
  segment(mast, [0, 1.58, 1.12], [0, 1.73, 1.12], 0.11, colors.black)
  segment(inner, [0, 1.29, 1.12], [0, pulleyY, 1.12], 0.061, colors.silver, 'chrome')
  axle(inner, 0, pulleyY, pulleyZ, 0.065, 0.89, colors.steel)

  // Both ends of each leaf chain are pinned. The crosshead travels half as
  // far as the carriage, so the same length of chain passes over each sheave.
  const fixedEnd = 0.57, carriageEnd = 0.8
  const arc = Math.PI * pulleyRadius
  const chainLength = 2 * pulleyY - fixedEnd - carriageEnd + arc
  const linkCount = Math.round(chainLength / 0.085)
  const pitch = chainLength / linkCount
  const link = new THREE.Group()
  box(link, 0.063, pitch * 0.93, 0.043, 0, 0, 0, colors.dark, 0, 'metal')
  axle(link, 0, pitch * 0.4, 0, 0.014, 0.078, colors.silver, 'metal', 6)
  batch(link)
  const chains = new THREE.InstancedMesh(link.children[0].geometry, surfaces.metal, 2 * linkCount)
  chains.name = 'reeved leaf chains'
  chains.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mast.add(chains)
  const linkPose = new THREE.Object3D()
  let lastLift
  function reeve(lift) {
    if (lift === lastLift) return
    lastLift = lift
    const top = pulleyY + lift / 2
    inner.position.y = lift / 2
    pulleys.rotation.x = -lift / (2 * pulleyRadius)
    for (let i = 0; i < linkCount; i++) {
      const length = (i + 0.5) * pitch
      const angle = clamp((length - (top - fixedEnd)) / pulleyRadius, 0, Math.PI)
      const rise = Math.min(fixedEnd + length, top)
      const drop = Math.max(0, length - (top - fixedEnd) - arc)
      linkPose.rotation.x = angle
      linkPose.position.set(-0.39, rise + pulleyRadius * Math.sin(angle) - drop, pulleyZ - pulleyRadius * Math.cos(angle))
      linkPose.updateMatrix()
      chains.setMatrixAt(i, linkPose.matrix)
      linkPose.position.x = 0.39
      linkPose.updateMatrix()
      chains.setMatrixAt(i + linkCount, linkPose.matrix)
    }
    chains.instanceMatrix.needsUpdate = true
    chains.computeBoundingSphere()
  }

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
      'fork',
    )
  }
  box(carriage, 1.35, 0.11, 0.15, 0, 1.14, 1.37, colors.black, 0.026)
  box(carriage, 1.39, 0.17, 0.17, 0, 0.45, 1.35, colors.black, 0.034)
  box(carriage, 1.3, 0.09, 0.13, 0, 0.76, 1.36, colors.steel, 0.025)
  parts.cargoMount = group(carriage, 'pallet attachment', 0, 0, 2.1)
  for (const s of [-1, 1]) {
    box(carriage, 0.102, 0.13, 0.16, s * 0.39, carriageEnd, 1.3, navy, 0.012)
    box(mast, 0.102, 0.12, 0.12, s * 0.39, fixedEnd, pulleyZ - pulleyRadius, colors.steel, 0.009, 'metal')
  }
  return ({ time, motion, turnRate = 0, phase, progress, loaded, baseY = 0 }) => {
    roll(time, motion, turnRate)
    const travelHeight = 0.7
    if (phase === 'pickup')
      carriage.position.y = baseY + (travelHeight - baseY) * smooth(0.32, 0.86, progress)
    else if (phase === 'place')
      carriage.position.y =
        mix(travelHeight, baseY, smooth(0.06, 0.68, progress)) * (1 - smooth(0.7, 1, progress))
    else carriage.position.y = loaded ? travelHeight : 0
    if (phase === 'kick') carriage.position.y += 0.85 * pulse(progress, 0.31, 0.68, 0.73, 1)
    const carry = phase === 'pickup' ? smooth(0.63, 0.97, progress)
      : phase === 'place' ? 1 - smooth(0.02, 0.3, progress) : Number(!!loaded)
    mastPivot.rotation.x = -0.086 * carry
    head.rotation.y = 0.38 * clamp(turnRate, -1, 1) - 0.78 * smooth(0, 0.28, -motion)
    const working = phase === 'pickup' || phase === 'place'
    const leverAngle = phase === 'pickup'
      ? -0.28 * pulse(progress, 0.25, 0.39, 0.75, 0.88)
      : phase === 'place' ? 0.23 * pulse(progress, 0.02, 0.13, 0.56, 0.69) : 0
    pullLever(leverAngle)
    head.rotation.x = working ? 0.13 * (1 - carry) * pulse(progress, 0, 0.19, 0.83, 1) : 0
    reeve(carriage.position.y)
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
  box(carrier, 1.83, 0.13, 3.6, 0, 1.17, 0, colors.steel, 0.055, 'deck')
  const wheels = [],
    stabilizers = []
  for (const z of [-1.83, 1.83])
    box(carrier, 2.14, 0.23, 0.29, 0, 0.8, z, colors.black, 0.045)
  for (const s of [-1, 1]) {
    for (const z of [-1.23, 1.23]) {
      wheels.push(tire(carrier, s, s * 1.065, 0.624, z, 0.59))
      box(carrier, 0.6, 0.13, 1.15, s * 0.99, 1.21, z, orange, 0.058, 'impact')
    }
    box(carrier, 0.27, 0.11, 0.75, s * 1.1, 0.64, 0, colors.silver, 0.035, 'deck')
    for (const z of [-1.83, 1.83]) {
      const arm = group(carrier, 'telescoping stabilizer', s * 1.01, 0, z)
      box(arm, 1.12, 0.159, 0.21, -s * 0.32, 0.8, 0, colors.steel, 0.016, 'metal')
      box(arm, 0.21, 0.21, 0.25, s * 0.21, 0.8, 0, red, 0.025)
      segment(arm, [s * 0.22, 0.43, 0], [s * 0.22, 0.91, 0], 0.085, lightOrange, 'paint')
      segment(arm, [s * 0.22, 0.443, 0], [s * 0.22, 0.505, 0], 0.099, colors.dark)
      const jack = group(arm, 'stabilizer jack', s * 0.22, 0, 0)
      segment(jack, [0, 0.23, 0], [0, 0.58, 0], 0.051, colors.silver, 'chrome')
      box(jack, 0.42, 0.09, 0.35, 0, 0.216, 0, colors.black, 0.035, 'impact')
      segment(jack, [0, 0.25, 0], [0, 0.29, 0], 0.096, colors.steel, 'metal', 10)
      stabilizers.push({ arm, jack, side: s })
    }
  }
  const roll = animateWheels(wheels, 'all')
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
  box(upper, 1.99, 0.25, 2.68, 0, 0.13, -0.09, red, 0.095, 'impact')
  box(upper, 2.02, 0.72, 0.94, 0, 0.53, -1.0, orange, 0.175, 'cast')
  box(upper, 1.89, 0.12, 0.77, 0, 0.88, -1.0, lightOrange, 0.046)
  box(upper, 1.4, 0.17, 0.065, 0, 0.56, -1.483, colors.cream, 0.031)
  for (let i = 0; i < 5; i++)
    box(upper, 0.087, 0.16, 0.024, -0.5 + i * 0.245, 0.56, -1.529, red, 0.009).rotation.z = -0.44
  box(upper, 0.75, 0.66, 1.41, 0.63, 0.47, -0.26, orange, 0.1)
  box(upper, 0.048, 0.29, 0.8, 1.013, 0.55, -0.37, colors.dark, 0.016)
  for (let i = 0; i < 6; i++)
    box(upper, 0.057, 0.27, 0.05, 1.039, 0.55, -0.69 + i * 0.127, red, 0.013).rotation.x = 0.12
  exhaust(upper, 0.76, 0.8, -0.81, 0.53)
  cab(upper, -0.7, 0.29, 0.39, 0.91, 1.38, 1.24, orange, colors.cream, 3)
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
  const middle = group(boom, 'middle telescope')
  const fly = group(boom, 'fly jib and sheave head')
  parts.boomTip = group(fly, 'boom tip', 0, 0, boomLength)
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
  box(middle, 0.46, 0.43, 2.42, 0, 0.025, 3.19, lightOrange, 0.048, 'slide')
  box(middle, 0.52, 0.48, 0.16, 0, 0.025, 4.35, red, 0.035)
  box(fly, 0.33, 0.31, boomLength - 3.7, 0, 0.026, (boomLength + 3.7) / 2, colors.cream, 0.045, 'slide')
  for (const s of [-1, 1]) {
    // Replaceable bronze slider shoes and visible extension marks.
    box(boom, 0.085, 0.106, 0.19, s * 0.264, -0.157, 2.81, colors.black, 0.014)
    box(middle, 0.065, 0.086, 0.16, s * 0.196, -0.129, 4.43, colors.black, 0.011)
    for (let i = 0; i < 6; i++)
      box(fly, 0.012, i % 2 ? 0.05 : 0.099, 0.035, s * 0.17, -0.035, 4.55 + i * 0.34, red, 0)
  }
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
      fly,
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
  axle(fly, 0, 0, boomLength, 0.143, 0.49, colors.dark)
  axle(fly, 0, 0, boomLength, 0.077, 0.59, colors.silver)
  for (const side of [-1, 1]) {
    marking(boom, 'crane', 0.71, 0.24, side * 0.323, 0.015, 2.11, side * Math.PI / 2)
    marking(upper, 'caution', 0.24, 0.12, side * 0.63, 0.76, -1.472, Math.PI)
  }
  const piston = ram(upper, [0, 0.26, 0.88], boom, [0, -0.22, 2.01], 0.135, 1.15)
  const drum = group(upper, 'hoist winch drum', 0, 1.09, -1.02)
  axle(drum, 0, 0, 0, 0.195, 0.71, colors.steel)
  for (const s of [-1, 1]) {
    box(upper, 0.101, 0.28, 0.42, s * 0.47, 0.995, -1.02, red, 0.034)
    axle(drum, s * 0.37, 0, 0, 0.242, 0.066, lightOrange, 'metal')
    axle(upper, s * 0.47, 1.09, -1.02, 0.119, 0.13, colors.dark, 'metal', 12)
    box(drum, 0.024, 0.078, 0.383, s * 0.411, 0, 0, colors.cream, 0.007, 'metal')
  }
  const windings = []
  for (let i = 0; i <= 88; i++) {
    const theta = i * Math.PI / 4
    windings.push(new THREE.Vector3(mix(-0.334, 0.334, i / 88), 0.202 * Math.cos(theta), 0.202 * Math.sin(theta)))
  }
  part(drum, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(windings), 110, 0.019, 5, false), colors.silver, 0, 0, 0, 'metal')
  axle(boom, 0, 0.356, -0.1, 0.086, 0.23, colors.steel)
  segment(upper, [0, 1.292, -1.02], [0, 1.15, -0.766], 0.025, colors.dark)
  segment(boom, [0, 0.438, -0.1], [0, 0.37, 2.77], 0.025, colors.dark)
  const boomRope = group(boom, 'top hoist rope', 0, 0.37, 2.77)
  segment(boomRope, [0, 0, 0], [0, 1, 0], 0.025, colors.dark, 'rope', 8)

  const lines = [-0.087, 0.087].map((x) => {
    const line = group(upper, 'hoist cable', x, 0, radius)
    segment(line, [0, 0, 0], [0, 1, 0], 0.025, colors.dark, 'rope', 8)
    return line
  })
  const hook = group(upper, 'crane hook', 0, 0, radius)
  parts.hook = hook
  box(hook, 0.33, 0.3, 0.21, 0, 0.37, 0, lightOrange, 0.05)
  for (const s of [-1, 1])
    for (const x of [-0.074, 0.074])
      box(hook, 0.045, 0.173, 0.019, x, 0.37, s * 0.109, colors.dark, 0).rotation.z = -0.36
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
  segment(hook, [0.038, 0.196, 0], [0.096, 0.115, 0], 0.016, colors.silver, 'metal', 6)
  const attachment = group(hook, 'deck attachment', 0, -1.63, 0)
  parts.cargoMount = attachment
  // One sling set per load: the bridge span's deck lugs, or the eyes at a
  // roof's eaves. Drop is the hook's height above the load's underside.
  const rigging = {
    span: { drop: 1.63, link: 1.597, lugs: { x: 1.65, y: 0.31, z: 0.82 } },
    roof: { drop: 2.05, link: 2.0, lugs: { x: 2.2, y: 0.22, z: 1.7 } },
  }
  const slings = {}
  for (const [kind, { link, lugs }] of Object.entries(rigging)) {
    const sling = slings[kind] = group(attachment, kind === 'span' ? 'four lifting slings' : 'four roof slings')
    const masterLink = part(sling, new THREE.TorusGeometry(0.081, 0.023, 6, 14), colors.yellowDark, 0, link, 0, 'metal')
    masterLink.scale.y = 1.32
    const top = link - 0.087
    const along = (x, z, f) => [x * f, top + (lugs.y - top) * f, z * f]
    for (const x of [-lugs.x, lugs.x])
      for (const z of [-lugs.z, lugs.z]) {
        segment(sling, [0, top, 0], [x, lugs.y, z], 0.03, '#48605c', 'metal', 8)
        segment(sling, along(x, z, 0.76), along(x, z, 0.94), 0.042, '#47877c', 'rubber', 8)
        axle(sling, x, lugs.y, z, 0.046, 0.139, colors.yellowDark, 'metal', 8)
      }
  }
  const left = -Math.PI / 4,
    right = Math.PI / 4,
    carried = 3.55,
    empty = 1.86
  return ({ time, motion, turnRate = 0, phase, progress: t, loaded, yaw = 0, baseY = 0, toolReach, toolYaw, rigKind }) => {
    roll(time, motion, turnRate)
    const kind = rigging[rigKind] ? rigKind : 'span'
    const { drop } = rigging[kind]
    attachment.position.y = -drop
    let loadY = loaded ? carried : empty
    let slew = left
    let reach = loaded ? 1 : 0
    let lifted = loaded ? 1 : 0
    if (phase === 'hoist') {
      reach = smooth(0.04, 0.29, t)
      lifted = smooth(0.34, 0.85, t)
      loadY = mix(empty, baseY, smooth(0.04, 0.32, t)) + (carried - baseY) * smooth(0.32, 0.85, t)
    } else if (phase === 'install') {
      reach = 1 - smooth(0.74, 0.99, t)
      lifted = 1 - smooth(0.43, 0.67, t)
      const swing = smooth(0.03, 0.46, t) * (1 - smooth(0.79, 1, t))
      slew = mix(left, right, swing)
      // After setting a load down high up (a roof on its walls), lift the
      // empty hook clear of it before the boom swings away.
      const clear = Math.max(empty, baseY + 1.4)
      loadY =
        mix(carried + 0.28 * pulse(t, 0, 0.18, 0.38, 0.55), baseY, smooth(0.43, 0.68, t)) +
        (clear - baseY) * smooth(0.68, 0.85, t) + (empty - clear) * smooth(0.88, 1, t)
    }
    const aim = phase === 'hoist' ? pulse(t, 0, 0.30, 0.48, 1) : 0
    if (toolYaw !== undefined) slew += Math.atan2(Math.sin(toolYaw - left), Math.cos(toolYaw - left)) * aim
    upper.rotation.y = slew
    // Luff the boom under load and telescope to hold the hook over the deck lugs.
    const boomAngle = mix(0.66, angle, reach) + 0.078 * lifted
    const tipZ = radius - 1.1 * (1 - reach) + ((toolReach ?? radius) - radius) * aim
    const length = (tipZ - pivotZ) / Math.cos(boomAngle)
    const tipY = hingeY + Math.sin(boomAngle) * length
    boom.rotation.x = -boomAngle
    middle.position.z = (length - boomLength) * 0.43
    fly.position.z = length - boomLength
    const ropeRun = length - boomRope.position.z
    const ropeRise = 0.145 - boomRope.position.y
    boomRope.rotation.x = Math.atan2(ropeRun, ropeRise)
    boomRope.scale.y = Math.hypot(ropeRun, ropeRise)
    piston()
    hook.position.z = tipZ
    hook.position.y = loadY + drop - pivotY
    // The hoist swivel lets the suspended road deck keep its world alignment.
    attachment.rotation.y = -yaw - slew
    for (const line of lines) {
      line.position.z = tipZ
      line.position.y = hook.position.y + 0.49
      line.scale.y = Math.max(0.02, tipY - line.position.y)
    }
    // Two falls pay out twice the hook travel, plus the changing run along the jib.
    drum.rotation.x = -(2 * lines[0].scale.y + length) / 0.202
    parts.cargo.visible = !!loaded
    const rigged = !!loaded || (phase === 'hoist' && t >= 0.21) || (phase === 'install' && t <= 0.73)
    for (const [name, sling] of Object.entries(slings)) sling.visible = rigged && name === kind
    const working = phase === 'hoist' || phase === 'install'
    const deploy = working ? pulse(t, 0, 0.115, 0.925, 1) : 0
    const plant = working ? pulse(t, 0.10, 0.19, 0.85, 0.93) : 0
    for (const { arm, jack, side } of stabilizers) {
      arm.position.x = side * (1.01 + 0.58 * deploy)
      jack.position.y = -0.165 * plant
    }
  }
}

const builders = { excavator, truck, dozer, forklift, crane }
const cargoKinds = { forklift: 'pallet', crane: 'span' }
const idle = { time: 0, motion: 0, turnRate: 0, phase: 'idle', progress: 0, loaded: false }

export function createVehicle(type) {
  if (!Object.hasOwn(builders, type)) throw new Error(`Unknown construction vehicle ${type}`)
  const root = new THREE.Group()
  root.name = type
  const parts = {}
  const animate = builders[type](root, parts)
  batch(root, type)
  const head = root.getObjectByName('cab operator head')
  const operators = root.getObjectsByProperty('name', 'operator')
  let lastLookTime = 0, lookIntoTurn = 0
  parts.beacon.add(beaconFlare.clone())
  if (parts.cargoMount) {
    parts.cargo = createCargo(cargoKinds[type])
    parts.cargo.userData.kind = cargoKinds[type]
    parts.cargoMount.add(parts.cargo)
  }
  const update = (state) => {
    const pose = { ...idle, ...state }
    if (parts.cargoMount && pose.cargoKind && pose.cargoKind !== parts.cargo.userData.kind) {
      parts.cargoMount.remove(parts.cargo)
      parts.cargo = createCargo(pose.cargoKind)
      parts.cargo.userData.kind = pose.cargoKind
      parts.cargoMount.add(parts.cargo)
    }
    if (type === 'crane') parts.cargoMount.scale.z = pose.spanHalfWidth ?? 1
    animate(pose)
    if (head) {
      const { phase, progress, motion, turnRate } = pose
      const working = phase === 'idle' ? 0 : pulse(progress, 0, 0.27, 0.74, 1)
      const lookBack = smooth(0, 0.48, -motion)
      const checkingBed = phase === 'tip' ? working : 0
      const dt = clamp(pose.time - lastLookTime, 0, 0.1)
      lastLookTime = pose.time
      lookIntoTurn = THREE.MathUtils.damp(lookIntoTurn, clamp(turnRate * 0.19, -0.42, 0.42), 8, dt)
      head.rotation.y = lookIntoTurn + lookBack * 0.97 + checkingBed * 0.85
      head.rotation.x = (type === 'crane' ? -0.26 : 0.17) * working
    }
    for (const operator of operators) operator.visible = pose.driver !== false
    parts.beacon.visible = !!pose.beaconOn
    if (pose.beaconOn) parts.beacon.rotation.y = pose.time * Math.PI * 2
  }
  update()
  return { root, update, parts }
}
