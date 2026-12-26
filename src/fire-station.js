import * as THREE from 'three'
import { fabric, glass, metal, mineral, timber } from './prop-material.js'
import { createPaintedProp as model, roofSize } from './cargo.js'
import {
  apron, brickBay, brickStock, footprint, mixer, pad, roofStock, slabTop, slabTopHeight, wallTop,
} from './crew-site.js'

const TAU = Math.PI * 2
const clamp01 = (x) => Math.max(0, Math.min(1, x))
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const red = '#c4513d', cream = '#f4e6c6'
const width = footprint.maxX - footprint.minX, depth = footprint.maxZ - footprint.minZ
const wall = 0.24
const door = { width: 2.0, height: 2.05 }
// The footing is dug as an oval; the rebar mat is draped inside it.
const mat = { rx: 1.75, rz: 1.1 }
// The fire engine waits inside, then drives out onto the new driveway.
const engineIn = pad.z + 0.3, engineOut = apron.minZ + 0.4

// The Fire Station grows on its pad as the crew works. Every timed moment is
// read from the game's own clock (`crew`), never stamped here.
export function createFireStation() {
  const root = new THREE.Group()
  root.name = 'Fire station'
  root.visible = false
  const add = (mesh, x = 0, y = 0, z = 0) => {
    mesh.position.set(x, y, z)
    root.add(mesh)
    return mesh
  }

  // Stakes and orange strings mark the pad and the driveway from the start.
  const stakes = add(model('Pad stakes and strings', ({ box }) => {
    for (const [r, tall] of [[footprint, 0.62], [{ ...apron, maxZ: apron.maxZ - 0.15 }, 0.36]]) {
      const corners = [[r.minX, r.minZ], [r.maxX, r.minZ], [r.maxX, r.maxZ], [r.minX, r.maxZ]]
      for (const [x, z] of corners) {
        box(timber('#c99a62'), x, tall / 2, z, 0.07, tall, 0.07)
        box(r === footprint ? '#ef7a32' : '#f3b23c', x, tall - 0.03, z, 0.09, 0.07, 0.09)
      }
      const y = tall - 0.1
      box(fabric('#f07c2c'), (r.minX + r.maxX) / 2, y, r.minZ, r.maxX - r.minX, 0.018, 0.018)
      box(fabric('#f07c2c'), (r.minX + r.maxX) / 2, y, r.maxZ, r.maxX - r.minX, 0.018, 0.018)
      box(fabric('#f07c2c'), r.minX, y, (r.minZ + r.maxZ) / 2, 0.018, 0.018, r.maxZ - r.minZ)
      box(fabric('#f07c2c'), r.maxX, y, (r.minZ + r.maxZ) / 2, 0.018, 0.018, r.maxZ - r.minZ)
    }
  }))

  // Low kerb stones edge the driveway once dirt is tipped onto it.
  const kerbs = add(model('Driveway kerbs', ({ box }) => {
    const length = apron.maxZ - apron.minZ + 1
    for (const x of [apron.minX - 0.12, apron.maxX + 0.12]) {
      for (let i = 0; i < 6; i++) {
        box(mineral(i % 2 ? '#c9c4b8' : '#bdb7aa'), x, 0.05, apron.minZ - 0.75 + (i + 0.5) * length / 6, 0.2, 0.1, length / 6 - 0.03)
      }
    }
  }))

  // Timber formwork boxes the footing in.
  const formwork = add(model('Footing formwork', ({ box }) => {
    for (const z of [footprint.minZ - 0.04, footprint.maxZ + 0.04]) {
      box(timber('#c08a52'), pad.x, 0.12, z, width + 0.16, 0.24, 0.06)
      for (let i = 0; i <= 4; i++) box(timber('#9d6c3f'), footprint.minX + i * width / 4, 0.2, z + Math.sign(z - pad.z) * 0.06, 0.06, 0.4, 0.05)
    }
    for (const x of [footprint.minX - 0.04, footprint.maxX + 0.04]) {
      box(timber('#c99560'), x, 0.12, pad.z, 0.06, 0.24, depth + 0.16)
      for (let i = 0; i <= 3; i++) box(timber('#9d6c3f'), x + Math.sign(x - pad.x) * 0.06, 0.2, footprint.minZ + i * depth / 3, 0.05, 0.4, 0.06)
    }
  }))

  // Steel mesh draped over the dug footing; re-sampled while the sand settles.
  const bars = []
  for (let z = -mat.rz; z <= mat.rz + 1e-6; z += 0.3) {
    const half = mat.rx * Math.sqrt(Math.max(0, 1 - (z / mat.rz) ** 2))
    if (half > 0.2) bars.push({ from: [-half, z], to: [half, z] })
  }
  for (let x = -mat.rx; x <= mat.rx + 1e-6; x += 0.3) {
    const half = mat.rz * Math.sqrt(Math.max(0, 1 - (x / mat.rx) ** 2))
    if (half > 0.2) bars.push({ from: [x, -half], to: [x, half] })
  }
  const steps = 10
  const rebarPositions = new Float32Array(bars.length * steps * 6 * 3)
  const rebarGeometry = new THREE.BufferGeometry()
  rebarGeometry.setAttribute('position', new THREE.BufferAttribute(rebarPositions, 3))
  const rebar = add(new THREE.Mesh(rebarGeometry, new THREE.MeshStandardMaterial({ color: '#8b5f4a', roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide })))
  rebar.name = 'Draped rebar mat'
  rebar.frustumCulled = false
  function drape(heightAt) {
    let k = 0
    const put = (x, z) => {
      rebarPositions[k++] = pad.x + x
      rebarPositions[k++] = heightAt(pad.x + x, pad.z + z) + 0.03
      rebarPositions[k++] = pad.z + z
    }
    for (const { from, to } of bars) {
      const along = [to[0] - from[0], to[1] - from[1]]
      const length = Math.hypot(...along)
      const side = [-along[1] / length * 0.025, along[0] / length * 0.025]
      for (let i = 0; i < steps; i++) {
        const a = [from[0] + along[0] * i / steps, from[1] + along[1] * i / steps]
        const b = [from[0] + along[0] * (i + 1) / steps, from[1] + along[1] * (i + 1) / steps]
        put(a[0] - side[0], a[1] - side[1]); put(b[0] - side[0], b[1] - side[1]); put(a[0] + side[0], a[1] + side[1])
        put(b[0] - side[0], b[1] - side[1]); put(b[0] + side[0], b[1] + side[1]); put(a[0] + side[0], a[1] + side[1])
      }
    }
    rebarGeometry.attributes.position.needsUpdate = true
    rebarGeometry.computeVertexNormals()
  }

  // The concrete slab rises out of the footing when the mixer pours.
  const plinth = add(model('Concrete slab', ({ box }) => {
    box(mineral('#c9cbc6'), 0, -0.36, 0, width, 0.72, depth)
    box(mineral('#dadcd6'), 0, -0.012, 0, width - 0.08, 0.024, depth - 0.08)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box('#f2c230', sx * (width / 2 - 0.12), 0.01, sz * (depth / 2 - 0.12), 0.14, 0.03, 0.14)
  }), pad.x, slabTopHeight, pad.z)

  // A parked mixer truck pours the slab down its chute.
  const mixerTruck = add(model('Concrete mixer', ({ box, tube, globe }) => {
    const l = mixer.halfLength, w = mixer.halfWidth
    box(metal('#5d6769'), 0, 0.55, 0, w * 1.6, 0.24, l * 1.9)
    for (const z of [l * 0.72, l * 0.35, -l * 0.62]) for (const sx of [-1, 1]) {
      tube('#2f3437', sx * w * 0.82, 0.42, z, 0.42, 0.42, 0.3, 0, 0, Math.PI / 2, 14)
      tube(metal('#c4c7c4'), sx * w * 0.86, 0.42, z, 0.2, 0.2, 0.32, 0, 0, Math.PI / 2, 10)
    }
    // Cab to the south; the drum's chute at the back swings east to the pad.
    box('#f1c43c', 0, 1.35, -l * 0.62, w * 1.7, 1.3, 1.25)
    box('#9fd2e8', 0, 1.62, -l * 0.62 - 0.63, w * 1.45, 0.5, 0.04)
    box('#e9b632', 0, 2.05, -l * 0.62, w * 1.72, 0.12, 1.28)
    box(metal('#4b5355'), 0, 0.98, l * 0.95, w * 0.9, 0.55, 0.25)
    box(metal('#8a9091'), w * 0.8, 1.2, l * 0.88, 0.9, 0.1, 0.3, 0, 0, -0.3)
    globe('#ffdf7a', 0, 2.17, -l * 0.62, 0.12, 0.08, 0.12)
  }), mixer.x, 0, mixer.z)
  mixerTruck.rotation.y = mixer.yaw
  const drum = add(model('Mixer drum', ({ tube, box }) => {
    tube('#e7e1d2', 0, 0, 0, 0.82, 0.55, 2.4, Math.PI / 2, 0, 0, 16)
    tube('#e7e1d2', 0, 0, 1.45, 0.3, 0.55, 0.5, Math.PI / 2, 0, 0, 14)
    for (let i = 0; i < 4; i++) box(red, 0, 0.83 * Math.cos(i * TAU / 4), 0.83 * Math.sin(i * TAU / 4), 0.12, 0.05, 2.3, i * TAU / 4)
  }), mixer.x, 1.95, mixer.z + 0.6)
  const pour = add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1, 10), new THREE.MeshStandardMaterial({ color: '#b9bcb6', roughness: 0.9 })))
  pour.name = 'Concrete pour'

  // Paint at the brick stock and bay; sleepers under the waiting roof.
  function bayCorners(name, tint) {
    return model(name, ({ box }) => {
      for (const x of [-1.05, 1.05]) for (const z of [-0.95, 0.95]) {
        box(tint, x, 0.018, z * 0.78, 0.083, 0.026, 0.42)
        box(tint, x * 0.84, 0.017, z, 0.42, 0.024, 0.083)
      }
    })
  }
  add(bayCorners('Brick stock corners', '#e6bc55'), brickStock.x, 0, brickStock.z)
  const bay = add(bayCorners('Brick bay corners', '#ffffff'), brickBay.x, 0, brickBay.z)
  bay.material = new THREE.MeshBasicMaterial({ color: '#ffd04a', transparent: true })
  add(model('Roof sleepers', ({ box }) => {
    for (const x of [-1.6, 0, 1.6]) box(timber('#a57d54'), x, 0.09, 0, 0.3, 0.18, roofSize.halfDepth * 2 - 0.4)
  }), roofStock.x, 0, roofStock.z)

  // The red door frame and corner posts go up when the bricks are lifted.
  const frame = add(model('Door frame and corner posts', ({ box }) => {
    const z = footprint.minZ + wall / 2
    for (const sx of [-1, 1]) box(red, pad.x + sx * (door.width / 2 + 0.08), slabTopHeight + door.height / 2 + 0.06, z, 0.16, door.height + 0.12, wall + 0.06)
    box(red, pad.x, slabTopHeight + door.height + 0.1, z, door.width + 0.32, 0.16, wall + 0.06)
    for (const x of [footprint.minX + 0.12, footprint.maxX - 0.12]) for (const zz of [footprint.minZ + 0.12, footprint.maxZ - 0.12]) {
      box(timber('#b98a57'), x, slabTopHeight + 1.3, zz, 0.22, 2.6, 0.22)
    }
  }))

  // Honey-yellow brick walls with a tall red door opening in the south wall.
  const wallHeight = wallTop - slabTopHeight - 0.08
  const walls = add(model('Brick walls', ({ box }) => {
    const tints = ['#e1b25c', '#d9a44e', '#eac072']
    const course = 0.26
    const rows = Math.round(wallHeight / course)
    const h = wallHeight / rows
    const run = (x0, x1, z, along, row, top = Infinity) => {
      const y = (row + 0.5) * h
      if (y > top) return
      const length = Math.abs(x1 - x0)
      const count = Math.max(1, Math.round(length / 0.55))
      for (let i = 0; i < count; i++) {
        const a = x0 + (x1 - x0) * (i / count), b = x0 + (x1 - x0) * ((i + 1) / count)
        const tint = mineral(tints[(i * 7 + row * 3) % 3])
        if (along === 'x') box(tint, (a + b) / 2, y, z, Math.abs(b - a) - 0.02, h - 0.025, wall)
        else box(tint, z, y, (a + b) / 2, wall, h - 0.025, Math.abs(b - a) - 0.02)
      }
    }
    const fx0 = -width / 2, fx1 = width / 2, fz0 = -depth / 2, fz1 = depth / 2
    // Mortar backing keeps the gaps between bricks pale, not see-through.
    box(mineral('#efe3c9'), 0, wallHeight / 2, fz1 - wall / 2, width - 0.01, wallHeight, wall - 0.03)
    box(mineral('#efe3c9'), fx0 + wall / 2, wallHeight / 2, 0, wall - 0.03, wallHeight, depth - 0.01)
    box(mineral('#efe3c9'), fx1 - wall / 2, wallHeight / 2, 0, wall - 0.03, wallHeight, depth - 0.01)
    const side = (width - door.width) / 2 - 0.16
    box(mineral('#efe3c9'), fx0 + side / 2, wallHeight / 2, fz0 + wall / 2, side, wallHeight, wall - 0.03)
    box(mineral('#efe3c9'), fx1 - side / 2, wallHeight / 2, fz0 + wall / 2, side, wallHeight, wall - 0.03)
    const lintel = door.height + 0.18
    box(mineral('#efe3c9'), 0, (lintel + wallHeight) / 2, fz0 + wall / 2, door.width + 0.34, wallHeight - lintel, wall - 0.03)
    for (let row = 0; row < rows; row++) {
      run(fx0, fx1, fz1 - wall / 2, 'x', row)
      run(fz0, fz1, fx0 + wall / 2, 'z', row)
      run(fz0, fz1, fx1 - wall / 2, 'z', row)
      run(fx0, fx0 + side, fz0 + wall / 2, 'x', row)
      run(fx1 - side, fx1, fz0 + wall / 2, 'x', row)
      if ((row + 0.5) * h > lintel) run(fx0 + side, fx1 - side, fz0 + wall / 2, 'x', row)
    }
    // Cream fire-service band and a round red badge over the door.
    box(cream, 0, wallHeight - 0.32, fz0 - 0.005, width + 0.02, 0.16, 0.03)
    box(red, 0, wallHeight - 0.32, fz0 - 0.02, 0.5, 0.5, 0.03, 0, 0, Math.PI / 4)
    box('#ffd04a', 0, wallHeight - 0.32, fz0 - 0.035, 0.22, 0.22, 0.02, 0, 0, Math.PI / 4)
    // Two little windows on each side wall.
    for (const sx of [-1, 1]) for (const z of [-0.6, 0.6]) {
      box(glass('#6a9eb0'), sx * (width / 2 + 0.005), 1.45, z, 0.02, 0.55, 0.5)
      box(cream, sx * (width / 2 + 0.01), 1.14, z, 0.03, 0.06, 0.6)
    }
  }), pad.x, slabTopHeight, pad.z)

  // Timber wall plates and a little flag go on when the roof is lifted.
  const plates = add(model('Wall plates and flag', ({ box, tube, flag }) => {
    const y = wallTop - 0.04
    for (const z of [footprint.minZ + wall / 2, footprint.maxZ - wall / 2]) box(timber('#c99560'), pad.x, y, z, width, 0.08, wall + 0.04)
    for (const x of [footprint.minX + wall / 2, footprint.maxX - wall / 2]) box(timber('#bd8b57'), x, y, pad.z, wall + 0.04, 0.08, depth)
    tube(metal('#d8d8d0'), footprint.maxX - 0.15, wallTop + 0.6, footprint.minZ + 0.15, 0.025, 0.03, 1.2)
    flag(footprint.maxX - 0.15, wallTop + 1.15, footprint.minZ + 0.15, 0.55, 0.34, red)
  }))

  // Pulsing landing marks while the forklift or the crane is on its way.
  const outline = (() => {
    const w = roofSize.halfWidth, d = roofSize.halfDepth, t = 0.08
    const shape = new THREE.Shape([new THREE.Vector2(-w, -d), new THREE.Vector2(w, -d), new THREE.Vector2(w, d), new THREE.Vector2(-w, d)])
    shape.holes.push(new THREE.Path([new THREE.Vector2(-w + t, -d + t), new THREE.Vector2(-w + t, d - t), new THREE.Vector2(w - t, d - t), new THREE.Vector2(w - t, -d + t)]))
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: '#ffd04a', transparent: true, side: THREE.DoubleSide, depthWrite: false }))
    mesh.name = 'Roof landing outline'
    mesh.rotation.x = -Math.PI / 2
    return add(mesh, pad.x, wallTop + 0.03, pad.z)
  })()

  // The red roller door rolls up for the finale.
  const doorMesh = add(model('Red roller door', ({ box }) => {
    for (let i = 0; i < 10; i++) box(i % 2 ? '#c4513d' : '#b4472f', 0, door.height * (i + 0.5) / 10, 0, door.width, door.height / 10 - 0.01, 0.06)
    box(metal('#e8e2d0'), 0, 0.3, -0.04, 0.4, 0.06, 0.03)
  }), pad.x, slabTopHeight, footprint.minZ + wall / 2)
  const doorBox = add(new THREE.Mesh(new THREE.BoxGeometry(door.width + 0.1, 0.28, 0.3), new THREE.MeshStandardMaterial({ color: '#8f3328', roughness: 0.7 })))
  doorBox.position.set(pad.x, slabTopHeight + door.height - 0.12, footprint.minZ + wall / 2 + 0.1)

  // The child's own little fire engine.
  const engine = add(model('Fire engine', ({ box, tube, globe }) => {
    box(red, 0, 0.62, -0.1, 1.12, 0.7, 2.2)
    box(red, 0, 0.88, 0.85, 1.1, 0.8, 0.7)
    box('#9fd2e8', 0, 1.02, 1.21, 0.96, 0.36, 0.03)
    box(cream, 0, 0.5, 0, 1.14, 0.1, 2.9)
    box(metal('#cfd3cf'), 0, 1.03, -0.3, 0.34, 0.06, 1.9)
    for (let i = 0; i < 7; i++) box(metal('#cfd3cf'), 0, 1.07, -1.15 + i * 0.28, 0.4, 0.04, 0.04)
    for (const z of [-0.75, 0.75]) for (const sx of [-1, 1]) {
      tube('#2f3437', sx * 0.55, 0.24, z, 0.24, 0.24, 0.16, 0, 0, Math.PI / 2, 14)
      tube(metal('#c4c7c4'), sx * 0.6, 0.24, z, 0.11, 0.11, 0.06, 0, 0, Math.PI / 2, 10)
    }
    box('#2c3a3e', 0, 0.2, 1.24, 1.0, 0.12, 0.08)
    for (const sx of [-1, 1]) globe('#fff3c4', sx * 0.38, 0.62, 1.22, 0.08, 0.08, 0.04)
    tube(metal('#e2dfd4'), 0.38, 0.75, -1.27, 0.07, 0.07, 0.12, Math.PI / 2, 0, 0, 10)
  }), pad.x, slabTopHeight, engineIn)
  const lightbar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.16), new THREE.MeshBasicMaterial({ color: '#ff3b2f' }))
  lightbar.position.set(0, 1.33, 0.85)
  engine.add(lightbar)
  // Built facing +z; it drives out of the south door cab first.
  engine.rotation.y = Math.PI

  // A white cupola with a swinging bell crowns the finished roof.
  const ridge = wallTop + roofSize.ridgeHeight
  const cupola = add(model('Cupola', ({ box, tube }) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(cream, sx * 0.24, 0.32, sz * 0.24, 0.07, 0.64, 0.07)
    box(cream, 0, 0.02, 0, 0.62, 0.08, 0.62)
    box(cream, 0, 0.66, 0, 0.66, 0.08, 0.66)
    tube(red, 0, 0.95, 0, 0.02, 0.48, 0.5, 0, Math.PI / 4, 0, 4)
    tube(metal('#e8c24a'), 0, 1.3, 0, 0.02, 0.02, 0.3)
  }), pad.x, ridge - 0.02, pad.z)
  const bell = add(model('Station bell', ({ tube, globe }) => {
    tube(metal('#e2b443'), 0, -0.2, 0, 0.07, 0.17, 0.26, 0, 0, 0, 14)
    globe(metal('#c79a32'), 0, -0.36, 0, 0.04, 0.04, 0.04)
  }), pad.x, ridge + 0.6, pad.z)

  let stage = 0, built = 0, complete = false
  let drapeAge = 0, drapedOnce = false

  function setProject(on, stageNow, builtSteps, done) {
    root.visible = on
    stage = stageNow
    built = builtSteps
    complete = done
  }

  function update(time, crew, heightAt) {
    if (!root.visible) return
    const clock = crew?.clock ?? 0
    const since = (at) => (at == null ? Infinity : clock - at)
    stakes.visible = stage < 4
    kerbs.visible = built >= 3
    formwork.visible = built >= 1 && stage < 4
    rebar.visible = built >= 2 && stage < 4
    if (rebar.visible && heightAt) {
      drapeAge += 1 / 60
      if (!drapedOnce || drapeAge > 0.25) {
        drape(heightAt)
        drapedOnce = true
        drapeAge = 0
      }
    } else drapedOnce = false

    const poured = stage >= 4
    plinth.visible = poured
    const rise = smooth(0, 0.8, since(crew?.pourAt))
    plinth.position.y = slabTopHeight - 0.62 * (1 - rise)
    const pouring = poured && since(crew?.pourAt) < 0.9
    drum.rotation.z = time * (pouring ? 4 : 0.7)
    pour.visible = pouring
    if (pouring) {
      const from = new THREE.Vector3(mixer.x + mixer.halfWidth * 0.8 + 0.42, 1.08, mixer.z + mixer.halfLength * 0.88)
      const to = new THREE.Vector3(footprint.minX + 0.5, slabTopHeight, pad.z + 0.2)
      pour.position.copy(from).add(to).multiplyScalar(0.5)
      pour.scale.y = from.distanceTo(to)
      pour.lookAt(to)
      pour.rotateX(Math.PI / 2)
    }

    bay.visible = stage === 5
    bay.material.opacity = 0.45 + 0.45 * Math.sin(time * 6)
    frame.visible = built >= 5
    walls.visible = stage >= 6
    const up = smooth(0, 1, since(crew?.wallsAt))
    walls.scale.y = Math.max(0.02, up)
    doorMesh.visible = doorBox.visible = stage >= 6
    plates.visible = built >= 7
    outline.visible = stage === 7
    outline.material.opacity = 0.4 + 0.45 * Math.sin(time * 6)
    cupola.visible = bell.visible = complete

    // Finale: the door rolls up, the engine drives out, the bell swings.
    const show = complete ? since(crew?.finaleAt) : -1
    const open = complete ? smooth(0.3, 1.5, show) : 0
    doorMesh.scale.y = Math.max(0.04, 1 - open)
    doorMesh.position.y = slabTopHeight + door.height * open * 0.96
    engine.visible = complete
    const drive = smooth(1.5, 3.6, show)
    engine.position.z = engineIn + (engineOut - engineIn) * drive
    engine.position.y = heightAt ? heightAt(pad.x, engine.position.z) : slabTopHeight
    const flash = Math.floor(time * 6) % 2
    lightbar.material.color.set(complete && show < 8 ? (flash ? '#ff3b2f' : '#3b7bff') : '#c93a2e')
    bell.rotation.z = complete ? Math.sin(time * 7) * 0.5 * (1 - smooth(4, 6, show)) : 0
  }

  function groundHeight(x, z) {
    return root.visible ? slabTop(x, z, stage) : undefined
  }

  return { root, setProject, update, groundHeight }
}
