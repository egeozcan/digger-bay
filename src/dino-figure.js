import * as THREE from 'three'
import { mergeParts } from './batch-geometry.js'
import { createPaintedProp } from './cargo.js'
import { ball, distanceField, egg, limb, pair, softShape } from './soft-shape.js'

// The T. rex, twice on one rig: as a museum skeleton in five pieces, and as a
// cuddly living animal. In profile he looks along +X; +Z is his near side,
// towards whoever stands in front of the museum board. Feet at y = 0.

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const TAU = Math.PI * 2
const smooth = THREE.MathUtils.smoothstep

export const boneColor = '#f7ecd0'
const jointColor = '#a8875a'

// Each joint hangs on the one named first and turns about its own point.
const joints = {
  hips: [null, [-0.3, 1.45, 0]],
  chest: ['hips', [0.3, 1.8, 0]],
  neck: ['chest', [0.66, 2.2, 0]],
  head: ['neck', [0.95, 2.55, 0]],
  jaw: ['head', [1.08, 2.52, 0]],
  lids: ['head', [1.46, 3.27, 0]],
  armL: ['chest', [0.72, 1.95, 0.4]],
  armR: ['chest', [0.72, 1.95, -0.4]],
  legL: ['hips', [-0.22, 1.35, 0.46]],
  legR: ['hips', [-0.22, 1.35, -0.46]],
  footL: ['legL', [-0.2, 0.28, 0.46]],
  footR: ['legR', [-0.2, 0.28, -0.46]],
  tail1: ['hips', [-0.75, 1.45, 0]],
  tail2: ['tail1', [-1.25, 1.42, 0]],
  tail3: ['tail2', [-1.75, 1.6, 0]],
}
const names = Object.keys(joints)

export function createDinoRig() {
  const bones = names.map((name) => Object.assign(new THREE.Bone(), { name }))
  const rig = {}
  names.forEach((name, i) => {
    const [parent, at] = joints[name]
    bones[i].position.fromArray(at)
    if (parent) {
      bones[i].position.sub(V(...joints[parent][1]))
      rig[parent].add(bones[i])
    }
    rig[name] = bones[i]
  })
  rig.hips.updateMatrixWorld(true)
  const skeleton = new THREE.Skeleton(bones)
  return { bones: rig, skeleton, rest: Object.fromEntries(names.map(name => [name, rig[name].position.clone()])) }
}

// Ready-made parts (teeth, claws) join a softShape on one bone.
function onBone(geometry, bone, color) {
  const count = geometry.attributes.position.count
  const tone = new THREE.Color(color), colors = new Float32Array(count * 3)
  const index = new Uint16Array(count * 4), weight = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    tone.toArray(colors, i * 3)
    index[i * 4] = names.indexOf(bone)
    weight[i * 4] = 1
  }
  geometry.deleteAttribute('uv')
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4))
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4))
  return geometry
}

// A row of rounded teeth just inside the lip: walk outwards from the middle
// of the mouth until the lip is met.
function toothRow({ field, bone, centre, count, spread, y, length, width, down, color = '#fffdf6', inset = 0.05 }) {
  const teeth = []
  for (let i = 0; i < count; i++) {
    const angle = (i / (count - 1) - 0.5) * 2 * spread
    const dx = Math.cos(angle), dz = Math.sin(angle)
    const level = typeof y === 'function' ? y(angle) : y
    let r = 0.05
    while (r < 1.2 && field(centre[0] + dx * r, level, centre[1] + dz * r) < -inset) r += 0.01
    const size = 1 - 0.28 * Math.abs(Math.sin(angle)) + (i % 2 ? 0 : 0.12)
    const tooth = new THREE.SphereGeometry(1, 8, 7)
    const p = tooth.attributes.position
    // An egg pulled to a soft point.
    for (let n = 0; n < p.count; n++) {
      const tip = (1 - p.getY(n) * (down ? 1 : -1)) / 2
      const slim = 1 - 0.55 * tip * tip
      p.setX(n, p.getX(n) * slim)
      p.setZ(n, p.getZ(n) * slim)
    }
    tooth.computeVertexNormals()
    tooth.scale(width * 0.62, length * size, width)
    tooth.rotateY(-angle)
    tooth.translate(centre[0] + dx * r, level + (down ? -1 : 1) * length * 0.35 * size, centre[1] + dz * r)
    teeth.push(onBone(tooth, bone, color))
  }
  return teeth
}

// ---------- The skeleton: five pieces, found in this order ----------

// On the stand he is caught in mid-stride, so both legs show from the side.
export const stride = { legL: 0.34, legR: -0.3 }

export function boneSolids() {
  const leg = (s, S) => {
    const z = s * 0.46
    return [
      // Big cartoon knobs at the hip, the knee and the ankle.
      ball('leg' + S, [-0.32, 1.38, z], 0.2), ball('leg' + S, [-0.1, 1.44, z], 0.17),
      limb('leg' + S, [-0.2, 1.36, z], [0.1, 0.86, z], 0.14, 0.12),
      ball('leg' + S, [0.02, 0.8, z], 0.17), ball('leg' + S, [0.19, 0.91, z], 0.16),
      limb('leg' + S, [0.08, 0.8, z], [-0.2, 0.34, z], 0.13, 0.105),
      ball('leg' + S, [-0.22, 0.28, z], 0.16),
      limb('foot' + S, [-0.18, 0.24, z], [0.1, 0.12, z], 0.11, 0.1),
      ...[-0.2, 0, 0.2].flatMap((toe) => [
        limb('foot' + S, [0.08, 0.13, z + toe * 0.4], [0.42 - Math.abs(toe) * 0.3, 0.11, z + toe], 0.09, 0.09),
        ball('foot' + S, [0.46 - Math.abs(toe) * 0.3, 0.11, z + toe * 1.05], 0.11),
      ]),
    ]
  }
  // The spine: fat beads from the hips up to the skull.
  const line = new THREE.CatmullRomCurve3([V(-0.62, 1.52, 0), V(-0.2, 1.74, 0), V(0.25, 1.99, 0), V(0.58, 2.24, 0), V(0.8, 2.52, 0)])
  const beads = line.getSpacedPoints(8)
  const region = (i) => i < 3 ? 'hips' : i < 7 ? 'chest' : 'neck'
  const spine = beads.map((p, i) => ball(region(i), p.toArray(), 0.165 - 0.003 * i, { soft: 0.05 }))
  const crest = beads.slice(1, 8).map((p, i) =>
    limb(region(i + 1), [p.x - 0.02, p.y + 0.08, 0], [p.x - 0.13, p.y + 0.27, 0], 0.075, 0.06))
  // Barrel ribs: out, down and forward again, like brackets in profile.
  const ribs = [-0.02, 0.21, 0.44, 0.67].flatMap((x, i) => pair((s) => {
    const y = 1.86 + 0.53 * (x + 0.02), deep = [0.62, 0.78, 0.76, 0.56][i], wide = [0.42, 0.5, 0.5, 0.4][i]
    const points = [0, 0.18, 0.36, 0.54, 0.72, 0.88, 1].map((t) => {
      const a = t * 2.7
      return [x - 0.2 * Math.sin(a * 0.85) + 0.22 * t * t, y - deep * (1 - Math.cos(a)) / 1.9, s * (0.05 + wide * Math.sin(a) ** 0.8)]
    })
    return points.slice(1).map((p, n) => limb('chest', points[n], p, 0.066, 0.066))
  }))
  const body = [
    ...spine, ...crest, ...ribs,
    // Hip plates and tiny arms, stretched out for a hug.
    ...pair((s) => [egg('hips', [-0.34, 1.62, s * 0.2], [0.33, 0.2, 0.1], { tilt: 0.4 }),
      limb('hips', [-0.25, 1.5, s * 0.22], [-0.06, 1.12, s * 0.16], 0.09, 0.08), ball('hips', [-0.03, 1.08, s * 0.15], 0.11)]).flat(),
    ...pair((s, S) => [egg('chest', [0.62, 2.12, s * 0.34], [0.24, 0.1, 0.08], { tilt: 1.1 }),
      limb('arm' + S, [0.76, 1.98, s * 0.42], [0.9, 1.74, s * 0.46], 0.08, 0.07), ball('arm' + S, [0.9, 1.72, s * 0.46], 0.1),
      limb('arm' + S, [0.9, 1.72, s * 0.46], [1.16, 1.78, s * 0.46], 0.07, 0.065),
      limb('arm' + S, [1.16, 1.78, s * 0.46], [1.3, 1.9, s * 0.5], 0.06, 0.055), limb('arm' + S, [1.16, 1.78, s * 0.46], [1.33, 1.75, s * 0.42], 0.06, 0.055)]).flat(),
  ]
  const back = new THREE.CatmullRomCurve3([V(-0.74, 1.5, 0), V(-1.2, 1.42, 0), V(-1.65, 1.56, 0), V(-2.05, 1.88, 0), V(-2.24, 2.2, 0)]).getSpacedPoints(8)
  const tail = back.flatMap((p, i) => {
    const bone = i < 3 ? 'tail1' : i < 5 ? 'tail2' : 'tail3', r = 0.18 - 0.012 * i, next = back[i + 1]
    return [ball(bone, p.toArray(), r, { soft: 0.04 }),
      ...(next ? [limb(bone, p.toArray(), next.toArray(), r * 0.55, r * 0.5, { soft: 0.03 }),
        limb(bone, [p.x, p.y + r * 0.5, 0], [p.x - 0.08, p.y + r + 0.12 - 0.01 * i, 0], 0.065, 0.05)] : [])]
  })
  const skull = [
    egg('head', [0.98, 2.92, 0], [0.57, 0.56, 0.55]),
    egg('head', [1.58, 2.79, 0], [0.62, 0.37, 0.43]),
    ...pair((s) => [limb('head', [0.9, 2.62, s * 0.46], [1.4, 2.62, s * 0.42], 0.11, 0.1), ball('head', [1.36, 3.2, s * 0.32], 0.14)]).flat(),
  ]
  const jaw = [
    ...pair((s) => [limb('jaw', [0.92, 2.5, s * 0.36], [1.2, 2.24, s * 0.38], 0.11, 0.13), limb('jaw', [1.2, 2.24, s * 0.38], [1.8, 2.27, s * 0.24], 0.13, 0.13)]).flat(),
    limb('jaw', [1.82, 2.27, 0.18], [1.82, 2.27, -0.18], 0.15, 0.15),
  ]
  const holes = pair((s) => [ball('head', [1.2, 3.0, s * 0.55], 0.25), ball('head', [2.0, 2.95, s * 0.22], 0.085),
    egg('head', [1.66, 2.88, s * 0.45], [0.15, 0.1, 0.14])]).flat()
  return { legL: leg(1, 'L'), legR: leg(-1, 'R'), body, tail, skull, jaw, holes }
}

const bone = new THREE.Color(boneColor), joint = new THREE.Color(jointColor)
function paintBone(point, normal, part, color, depth) {
  // Old bones are browner underneath, and dark inside the eye holes.
  color.copy(bone).lerp(joint, 0.3 * smooth(-normal.y, 0.1, 1)).lerp(joint, 0.95 * smooth(depth, 0.03, 0.09))
  color.multiplyScalar(1 - 0.45 * smooth(depth, 0.06, 0.24))
}

export function* boneGeometries() {
  const solids = boneSolids(), result = {}
  const make = (list, more) => softShape({ solids: list, soft: 0.07, cell: 0.05, paint: paintBone, bones: names, blend: 0.03, ...more })
  for (const name of ['legL', 'legR', 'body', 'tail']) result[name] = yield* make(solids[name])
  const upper = distanceField(solids.skull, [], 0.12), lower = distanceField(solids.jaw, [], 0.08)
  result.skull = mergeParts([
    yield* make(solids.skull, { holes: solids.holes, soft: 0.12, cell: 0.042 }),
    yield* make(solids.jaw, { soft: 0.08 }),
    ...toothRow({ field: upper, bone: 'head', centre: [1.4, 0], count: 13, spread: 1.75, y: 2.53, length: 0.15, width: 0.085, down: true, color: '#ffffff', inset: 0.03 }),
    ...toothRow({ field: lower, bone: 'jaw', centre: [1.55, 0], count: 7, spread: 1.4, y: 2.37, length: 0.1, width: 0.075, down: false, color: '#ffffff', inset: 0.02 }),
  ])
  return result
}

// ---------- The living T. rex ----------
// [x, y, z on either side, radius]: darker spots, then the bumps down his back.
const spots = [
  [-0.45, 2.1, 0.45, 0.2], [-0.05, 2.34, 0.42, 0.15], [-0.78, 1.78, 0.42, 0.14], [-0.35, 1.4, 0.84, 0.18], [0.0, 1.12, 0.82, 0.11], [-0.62, 1.1, 0.8, 0.1],
  [-1.2, 1.66, 0.25, 0.15], [-1.62, 1.72, 0.2, 0.12], [-1.98, 1.95, 0.12, 0.09], [0.46, 3.08, 0.5, 0.14], [0.7, 3.32, 0.4, 0.09], [0.5, 2.72, 0.5, 0.09],
]
const crest = [
  [0.36, 3.3, 'head', 0.12], [0.2, 2.94, 'neck', 0.14], [0.02, 2.58, 'chest', 0.16], [-0.34, 2.36, 'hips', 0.17], [-0.74, 2.06, 'hips', 0.16],
  [-1.12, 1.82, 'tail1', 0.14], [-1.5, 1.79, 'tail2', 0.12], [-1.84, 1.9, 'tail3', 0.1], [-2.08, 2.12, 'tail3', 0.08],
]
const smile = { at: [1.7, 2.54, 0], radii: [0.68, 0.15, 0.85], tilt: -0.2 }

function fleshSolids() {
  return [
    // A pear of a body on two fat legs.
    egg('hips', [-0.12, 1.55, 0], [0.84, 0.82, 0.72]),
    egg('chest', [0.36, 1.98, 0], [0.58, 0.58, 0.54]),
    limb('neck', [0.5, 2.15, 0], [0.8, 2.6, 0], 0.48, 0.48),
    egg('head', [0.96, 2.92, 0], [0.72, 0.66, 0.74]),
    egg('head', [1.52, 2.82, 0], [0.6, 0.42, 0.58]),
    ...pair((s) => [ball('head', [1.92, 3.08, s * 0.2], 0.13), ball('head', [1.26, 3.24, s * 0.4], 0.3)]).flat(),
    egg('jaw', [1.4, 2.42, 0], [0.62, 0.27, 0.5]),
    limb('jaw', [0.9, 2.5, 0], [1.2, 2.44, 0], 0.42, 0.36),
    limb('tail1', [-0.7, 1.45, 0], [-1.25, 1.38, 0], 0.54, 0.37),
    limb('tail2', [-1.25, 1.38, 0], [-1.75, 1.56, 0], 0.37, 0.24),
    limb('tail3', [-1.75, 1.56, 0], [-2.2, 2.05, 0], 0.24, 0.11),
    ...pair((s, S) => {
      const z = s * 0.5
      return [
        egg('leg' + S, [-0.2, 1.08, z], [0.47, 0.56, 0.35]),
        limb('leg' + S, [-0.12, 0.75, z], [-0.18, 0.3, z], 0.28, 0.24),
        egg('foot' + S, [0.05, 0.18, z], [0.44, 0.18, 0.31]),
        ...[-0.2, 0, 0.2].map((toe) => ball('foot' + S, [0.38 - Math.abs(toe) * 0.45, 0.145, z + toe], 0.15)),
        limb('arm' + S, [0.68, 1.98, s * 0.42], [0.95, 1.76, s * 0.6], 0.16, 0.13),
        limb('arm' + S, [0.95, 1.76, s * 0.6], [1.18, 1.86, s * 0.58], 0.13, 0.11),
        limb('arm' + S, [1.18, 1.86, s * 0.58], [1.31, 1.97, s * 0.63], 0.072, 0.066, { soft: 0.04 }),
        limb('arm' + S, [1.18, 1.86, s * 0.58], [1.35, 1.84, s * 0.51], 0.072, 0.066, { soft: 0.04 }),
      ]
    }).flat(),
    ...crest.map(([x, y, bone, r]) => egg(bone, [x, y, 0], [r * 1.15, r * 1.3, r * 0.75], { soft: 0.05 })),
  ]
}

const coatColor = '#76d2ac'
const eyeAt = [1.46, 3.27, 0.43], eyeRadius = 0.32, eyeTurn = 0.4

export function* fleshGeometry() {
  const solids = fleshSolids()
  const skin = yield* softShape({
    solids, holes: [egg('jaw', smile.at, smile.radii, { tilt: smile.tilt })],
    soft: 0.16, edge: 0.05, cell: 0.055, bones: names, blend: 0.26,
    // Black means "coat": the material paints it from the resting pose.
    paint: (_p, _n, _part, color) => color.set('#000000'),
  })
  const head = distanceField(solids.filter(p => p.bone === 'head'), [], 0.16)
  const jaw = distanceField(solids.filter(p => p.bone === 'jaw'), [], 0.16)
  const tongue = new THREE.SphereGeometry(1, 20, 12)
  tongue.scale(0.4, 0.09, 0.27)
  tongue.translate(1.46, 2.46, 0)
  const teeth = '#fffdf6'
  // Eyelids: caps that sit back over the brow and roll down to blink.
  const lids = pair((s) => {
    const lid = new THREE.SphereGeometry(eyeRadius * 1.07, 20, 8, 0, TAU, 0, 1.45)
    lid.rotateZ(1.05)
    lid.translate(eyeAt[0], eyeAt[1], s * eyeAt[2])
    return [onBone(lid, 'lids', '#5fc49c')]
  })
  return mergeParts([
    skin,
    onBone(tongue, 'jaw', '#ff8f98'), ...lids,
    ...toothRow({ field: head, bone: 'head', centre: [1.36, 0], count: 9, spread: 1.42, y: 2.63, length: 0.12, width: 0.115, down: true, color: teeth, inset: 0.07 }),
    ...toothRow({ field: jaw, bone: 'jaw', centre: [1.36, 0], count: 4, spread: 0.62, y: 2.45, length: 0.09, width: 0.1, down: false, color: teeth, inset: 0.08 }),
  ])
}

// The coat is painted per pixel in the resting pose, so the edges of his
// spots, tummy and mouth stay crisp however he bends.
export function createFleshMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })
  const marks = [...spots, ...crest.map(([x, y, , r]) => [x, y, 0, r * 1.36])].map(m => new THREE.Vector4(...m))
  const tone = (hex) => ({ value: new THREE.Color(hex) })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      marks: { value: marks }, mint: tone(coatColor), cream: tone('#ffe9b8'), spot: tone('#3f9c86'), blush: tone('#ff9382'), inside: tone('#96304a'),
    })
    const shared = 'varying vec3 vRest; varying vec3 vRestNormal;\n'
    shader.vertexShader = shared + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vRest = position; vRestNormal = normal;`)
    shader.fragmentShader = shared + `uniform vec4 marks[${marks.length}]; uniform vec3 mint, cream, spot, blush, inside;
      float edge(float d) { float w = max(fwidth(d), 0.004); return 1.0 - smoothstep(-w, w, d); }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (vColor.r + vColor.g + vColor.b < 0.01) {
        vec3 p = vec3(vRest.xy, abs(vRest.z)), n = normalize(vRestNormal);
        vec3 coat = mint;
        for (int i = 0; i < ${marks.length}; i++) coat = mix(coat, spot, edge(distance(p, marks[i].xyz) - marks[i].w));
        // Tummy, throat and chin in one sweep, then the underside of the tail.
        float front = max(
          max((length((p.xy - vec2(0.62, 1.62)) * vec2(1.0, 0.72)) - 0.62), p.z - 0.42 + 0.1 * abs(p.y - 1.6)),
          0.25 - n.x + 0.3 * n.y);
        front = min(front, max(max(max(p.y - 2.5 - 0.18 * (1.9 - p.x), 2.12 - p.y), 0.8 - p.x + 1.3 * (p.y - 2.2)), -0.12 - n.x * 0.35 + n.y));
        front = min(front, max(p.x + 0.7, n.y + 0.55));
        float tummy = edge(front * 0.5);
        coat = mix(coat, cream * (0.93 + 0.07 * smoothstep(0.0, 0.02, abs(fract(p.y * 5.0) - 0.5) - 0.04)), tummy);
        coat = mix(coat, blush, 0.85 * (1.0 - smoothstep(0.12, 0.22, distance(p, vec3(1.2, 2.86, 0.74)))));
        coat = mix(coat, spot * 0.55, edge(distance(p, vec3(2.05, 3.11, 0.2)) - 0.055));
        // Three round claws on every foot.
        float across = p.z - 0.5, toe = clamp(floor(across / 0.2 + 0.5), -1.0, 1.0) * 0.2;
        coat = mix(coat, cream, edge(length(vec3(p.x - 0.51 + 0.45 * abs(toe), p.y - 0.13, across - toe)) - 0.098));
        vec2 m = mat2(${Math.cos(smile.tilt).toFixed(4)}, ${(-Math.sin(smile.tilt)).toFixed(4)}, ${Math.sin(smile.tilt).toFixed(4)}, ${Math.cos(smile.tilt).toFixed(4)}) * (p.xy - vec2(${smile.at[0]}, ${smile.at[1]}));
        float lip = length(vec3(m, p.z) / vec3(${smile.radii.join(', ')})) - (m.y < 0.0 ? 1.12 : 1.05);
        coat = mix(coat, inside, edge(lip * 0.2));
        // Soft shade towards the sand.
        diffuseColor.rgb = coat * (0.84 + 0.16 * smoothstep(0.0, 0.8, p.y));
      }
    `).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // He stands with his back to the sun: a little light of his own.
      totalEmissiveRadiance += diffuseColor.rgb * 0.17;
    `)
  }
  return material
}

// Big glossy eyes, turned from one profile so the pupil has a crisp edge.
export function eyeGeometry() {
  const rows = [], colors = []
  const add = (angle, color) => { rows.push(new THREE.Vector2(Math.sin(angle), Math.cos(angle))); colors.push(new THREE.Color(color)) }
  for (const [from, to, color] of [[0, 0.7, '#17131c'], [0.702, 0.9, '#7a4a22'], [0.902, Math.PI, '#fffefb']]) {
    const steps = Math.ceil((to - from) / 0.24)
    for (let i = 0; i <= steps; i++) add(from + (to - from) * i / steps, color)
  }
  rows.reverse()
  colors.reverse()
  const eye = new THREE.LatheGeometry(rows, 32)
  const tint = new Float32Array(eye.attributes.position.count * 3)
  for (let i = 0; i < tint.length / 3; i++) colors[i % rows.length].toArray(tint, i * 3)
  eye.setAttribute('color', new THREE.BufferAttribute(tint, 3))
  // A ball's normals are its points; the painted rings must not show as ridges.
  eye.attributes.normal.copy(eye.attributes.position)
  const parts = [eye]
  // Two bright glints painted on, so the eyes sparkle in any light.
  for (const [x, y, r] of [[-0.3, 0.26, 0.22], [0.2, -0.24, 0.1]]) {
    const glint = new THREE.CircleGeometry(r, 20)
    glint.rotateX(-Math.PI / 2)
    const p = glint.attributes.position
    for (let i = 0; i < p.count; i++) {
      const gx = p.getX(i) + x, gz = p.getZ(i) + y
      p.setXYZ(i, gx, Math.sqrt(Math.max(0, 1.03 - gx * gx - gz * gz)), gz)
    }
    glint.computeVertexNormals()
    glint.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1.5), 3))
    parts.push(glint)
  }
  for (const part of parts) part.deleteAttribute('uv')
  const one = mergeParts(parts)
  // The pole looks along +Y; turn it to look along +X with the big glint up.
  one.rotateZ(-Math.PI / 2)
  one.scale(eyeRadius, eyeRadius, eyeRadius)
  const origin = joints.head[1]
  return mergeParts([1, -1].map((s) => {
    const eye = one.clone()
    eye.rotateZ(0.06)
    eye.rotateY(-s * eyeTurn)
    return eye.translate(eyeAt[0] - origin[0], eyeAt[1] - origin[1], s * eyeAt[2])
  }))
}

// A crew hat in the same yellow as the site worker's, worn a little askew.
export function createCrewHat() {
  return createPaintedProp('T. rex crew hat', ({ shape, box, globe }) => {
    const yellow = '#ffc02e'
    const dome = new THREE.SphereGeometry(1, 24, 9, 0, TAU, 0, Math.PI / 2)
    shape(dome, yellow, 0, 0, 0, 0.5, 0.42, 0.46)
    dome.dispose()
    const brim = new THREE.CylinderGeometry(1, 1.04, 1, 28)
    shape(brim, '#f3a91a', 0.05, 0.0, 0, 0.62, 0.055, 0.55)
    brim.dispose()
    for (const z of [-0.17, 0, 0.17]) {
      const rib = new THREE.TorusGeometry(1, 0.09, 6, 18, Math.PI)
      shape(rib, '#ffd35c', 0, 0.01, z, 0.5 - Math.abs(z) * 0.32, 0.43 - Math.abs(z) * 0.3, 0.5)
      rib.dispose()
    }
    box('#fff8e6', 0.485, 0.17, 0, 0.05, 0.17, 0.17, 0, 0, 0.32)
    globe('#2f9f8a', 0.52, 0.175, 0, 0.03, 0.055, 0.055)
  })
}
