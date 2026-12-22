import * as THREE from 'three'
import { mergeParts } from './batch-geometry.js'
import { diggerStars, diggerStrokes, showTimes } from './night.js'

const TAU = Math.PI * 2
const finishColor = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
const light = { transparent: true, depthWrite: false, fog: false }

// A sky full of twinkling points, thickest where the driving view sees them.
export function createStars() {
  let seed = 4711
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const count = 520
  const position = new Float32Array(count * 3), look = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const turn = random() * TAU, up = 0.03 + 1.35 * random() ** 1.5
    position[3 * i] = 235 * Math.sin(turn) * Math.cos(up)
    position[3 * i + 1] = 235 * Math.sin(up)
    position[3 * i + 2] = 235 * Math.cos(turn) * Math.cos(up)
    look[3 * i] = 1.5 + 2.7 * random() ** 5
    look[3 * i + 1] = random() * 40
    look[3 * i + 2] = random()
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('look', new THREE.BufferAttribute(look, 3))
  const uniforms = { time: { value: 0 }, shine: { value: 0 }, scale: { value: 1 } }
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    ...light,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: `
      attribute vec3 look;
      uniform float time, scale;
      varying float bright;
      varying float tint;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * p;
        gl_PointSize = look.x * scale * 2.0;
        // Pale near the horizon, like a real evening.
        bright = (0.55 + 0.45 * sin(time * (0.7 + look.z * 1.6) + look.y)) * smoothstep(2.0, 60.0, position.y);
        bright = mix(bright, 1.0, smoothstep(2.5, 4.0, look.x) * 0.5);
        tint = look.z;
      }`,
    fragmentShader: `
      uniform float shine;
      varying float bright;
      varying float tint;
      void main() {
        float d = length(gl_PointCoord * 2.0 - 1.0);
        gl_FragColor = vec4(mix(vec3(0.74, 0.85, 1.0), vec3(1.0, 0.92, 0.75), step(0.7, tint)), 1.0);
        ${finishColor}
        gl_FragColor.a = shine * bright * smoothstep(1.0, 0.15, d);
      }`,
  }))
  points.frustumCulled = false
  points.renderOrder = -9
  points.raycast = () => {}
  return { points, uniforms }
}

// The sleeping crescent from the button hangs low over the yard.
export function createMoon() {
  const uniforms = { shine: { value: 0 } }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    ...light,
    uniforms,
    vertexShader: 'varying vec2 at; void main() { at = position.xy * 1.9; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float shine;
      varying vec2 at;
      float lid(vec2 p, vec2 c) {
        p -= c;
        // The lower half of a small ring: an eye that is fast asleep.
        return smoothstep(0.045, 0.02, abs(length(p * vec2(1.0, 1.15)) - 0.12)) * smoothstep(0.03, -0.01, p.y);
      }
      void main() {
        vec2 p = mat2(0.94, -0.34, 0.34, 0.94) * at;
        float disc = smoothstep(1.0, 0.975, length(p));
        float bite = smoothstep(0.80, 0.825, length(p - vec2(0.55, 0.12)));
        float body = disc * bite;
        vec3 color = mix(vec3(1.0, 0.70, 0.30), vec3(1.0, 0.88, 0.58), smoothstep(1.0, 0.45, length(p + vec2(0.18, 0.0))));
        float ink = lid(p, vec2(-0.72, 0.16)) + lid(p, vec2(-0.40, 0.16));
        vec2 m = p - vec2(-0.55, -0.12);
        ink += smoothstep(0.04, 0.018, abs(length(m) - 0.13)) * smoothstep(-0.03, -0.06, m.y);
        color = mix(color, vec3(0.42, 0.2, 0.07), clamp(ink, 0.0, 1.0));
        float blush = smoothstep(0.12, 0.05, length((p - vec2(-0.80, -0.06)) * vec2(1.0, 1.4)));
        color = mix(color, vec3(1.0, 0.5, 0.32), 0.5 * blush);
        float halo = pow(max(0.0, 1.0 - length(p + vec2(0.2, 0.0)) / 1.62), 2.2) * 0.42;
        gl_FragColor = vec4(mix(vec3(1.0, 0.86, 0.6), color, body), 1.0);
        ${finishColor}
        gl_FragColor.a = shine * max(body, halo);
      }`,
  }))
  mesh.renderOrder = -8
  mesh.raycast = () => {}
  return { mesh, uniforms }
}

// The digger made of stars. Four rigid pieces, each on its own joint, so the
// finished picture can lift its arm and scoop. Positions are on the 32-unit
// square of the button icons, y down; one unit is `unit` metres here.
const flip = ([x, y]) => [x - 17, 16 - y]
const joints = { boom: flip([15.4, 15.4]), stick: flip(diggerStars[9]), bucket: flip(diggerStars[10]) }
const pieces = {
  base: { stars: [0, 1, 2, 3, 4, 5, 6, 7, 8], strokes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] },
  boom: { stars: [9], strokes: [10] },
  stick: { stars: [10], strokes: [11] },
  bucket: { stars: [11, 12, 13], strokes: [12, 13, 14, 15] },
}
export function createConstellation() {
  const uniforms = { drawn: { value: 0 }, fill: { value: 0 }, shine: { value: 0 }, flash: { value: 0 }, time: { value: 0 } }
  const total = diggerStrokes.length
  // When a star is first reached: that is when it lights up.
  const reached = diggerStars.map((_, i) => {
    const first = diggerStrokes.findIndex(([, b]) => b === i), from = diggerStrokes.findIndex(([a]) => a === i)
    return Math.min(first < 0 ? total : first + 1, from < 0 ? total : from)
  })
  const material = new THREE.ShaderMaterial({
    ...light,
    side: THREE.DoubleSide,
    uniforms,
    vertexShader: `
      attribute vec3 look;
      varying vec2 at;
      varying vec3 kind;
      varying float high;
      void main() {
        at = uv;
        kind = look;
        high = (modelMatrix * vec4(position, 1.0)).y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float drawn, fill, shine, flash, time;
      varying vec2 at;
      varying vec3 kind;
      varying float high;
      void main() {
        vec3 color;
        float alpha;
        if (kind.x < 0.5) {
          // The body of the digger glows like a drawing in a star atlas, in the
          // colours of the excavator in the yard: gold, dark tracks, a clear cab.
          color = kind.y < 0.5 ? vec3(1.0, 0.50, 0.05) : kind.y < 1.5 ? vec3(0.62, 0.86, 1.0) : vec3(0.16, 0.24, 0.62);
          alpha = fill * (kind.y < 0.5 ? 0.86 : 0.78);
          color = mix(color, vec3(1.0, 0.9, 0.6), 0.45 * flash);
        } else if (kind.x < 1.5) {
          float along = drawn - mix(kind.y, kind.z, at.x);
          float line = smoothstep(1.0, 0.2, abs(at.y));
          color = mix(vec3(0.35, 0.58, 1.0), vec3(0.95, 0.98, 1.0), smoothstep(0.35, 0.0, abs(at.y)) * (0.45 + 0.4 * flash));
          color = mix(color, vec3(1.0, 0.95, 0.7), smoothstep(0.8, 0.0, along));
          alpha = smoothstep(0.0, 0.05, along) * line * (0.88 + 0.12 * flash);
        } else {
          float lit = smoothstep(-0.02, 0.18, drawn - kind.y);
          float d = length(at);
          float pop = 1.0 + 0.7 * lit * smoothstep(1.4, 0.2, drawn - kind.y);
          float twinkle = 0.86 + 0.14 * sin(time * 3.0 + kind.z * 2.4);
          float core = smoothstep(0.30, 0.16, d / pop);
          float halo = pow(max(0.0, 1.0 - d), 2.4) * (0.25 + 0.65 * lit);
          vec2 q = abs(at);
          float rays = max(0.0, 1.0 - d) * smoothstep(0.075, 0.0, min(q.x, q.y)) * lit;
          color = mix(vec3(1.0, 0.80, 0.42), vec3(1.0, 0.97, 0.82), core);
          alpha = twinkle * max(core * (0.55 + 0.45 * lit), max(halo, rays * 0.8));
        }
        gl_FragColor = vec4(color, 1.0);
        ${finishColor}
        gl_FragColor.a = clamp(alpha, 0.0, 1.0) * shine;
      }`,
  })

  function build(name) {
    const parts = [], [ox, oy] = name === 'base' ? [0, 0] : joints[name]
    function add(points, uvs, index, kind, z) {
      const part = new THREE.BufferGeometry()
      part.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(([x, y]) => [x - ox, y - oy, z]), 3))
      part.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.flat(), 2))
      part.setAttribute('look', new THREE.Float32BufferAttribute(points.flatMap(() => kind), 3))
      part.setIndex(index)
      parts.push(part)
    }
    function solid(outline, glow, z = 0) {
      const shape = new THREE.Shape(outline.map(p => new THREE.Vector2(...flip(p))))
      const flat = new THREE.ShapeGeometry(shape, 8)
      const { position } = flat.attributes
      const points = Array.from({ length: position.count }, (_, i) => [position.getX(i), position.getY(i)])
      add(points, points.map(() => [0, 0]), [...flat.index.array], [0, glow, 0], z)
    }
    const arc = (x, y, r, from, to, n = 8) => Array.from({ length: n + 1 }, (_, i) => {
      const a = from + (to - from) * i / n
      return [x + r * Math.cos(a), y + r * Math.sin(a)]
    })
    // Filled shapes follow the picture on the game's own buttons.
    if (name === 'base') {
      solid([[1.2, 24], [19.4, 24], [17, 29.4], [3, 29.4]], 2)
      for (let i = 0; i < 4; i++) solid(arc(4.6 + i * 3.7, 26.7, 1.15, 0, TAU, 14), 1, 0.02)
      solid([[1.2, 23.2], [1.6, 16.6], [7, 16], [7.6, 7.6], [13.6, 7.6], [16.4, 16.4], [19, 23.2]], 0)
      solid([[8.9, 9.1], [12.6, 9.1], [14.6, 15.4], [8.5, 15.4]], 1, 0.02)
    }
    if (name === 'boom') solid([[14.6, 15], [20, 1.9], [22.6, 1.5], [22.9, 3.4], [17.6, 16.6]], 0)
    if (name === 'stick') solid([[19.9, 3.2], [22.3, 1.5], [29.1, 11.9], [27, 13.4]], 0, -0.02)
    if (name === 'bucket') solid([[27.2, 11.8], [28.9, 12.2], [31.6, 19.6], [28, 23.4], [22, 21.6], [26.6, 18.6]], 2)
    for (const s of pieces[name].strokes) {
      const a = flip(diggerStars[diggerStrokes[s][0]]), b = flip(diggerStars[diggerStrokes[s][1]])
      const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy), w = 0.27
      const px = -dy / n * w, py = dx / n * w
      add([[a[0] + px, a[1] + py], [b[0] + px, b[1] + py], [b[0] - px, b[1] - py], [a[0] - px, a[1] - py]],
        [[0, 1], [1, 1], [1, -1], [0, -1]], [0, 1, 2, 0, 2, 3], [1, s, s + 1], 0.05)
    }
    for (const i of pieces[name].stars) {
      const [x, y] = flip(diggerStars[i]), r = 2.25
      add([[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]],
        [[-1, -1], [1, -1], [1, 1], [-1, 1]], [0, 1, 2, 0, 2, 3], [2, reached[i], i], 0.1)
    }
    const mesh = new THREE.Mesh(mergeParts(parts), material)
    mesh.renderOrder = -7
    mesh.frustumCulled = false
    mesh.raycast = () => {}
    return mesh
  }
  const root = new THREE.Group(), base = new THREE.Group(), boom = new THREE.Group(), stick = new THREE.Group(), bucket = new THREE.Group()
  const hang = (parent, child, [x, y], [px, py] = [0, 0]) => {
    child.position.set(x - px, y - py, 0)
    parent.add(child)
  }
  base.add(build('base'))
  hang(base, boom, joints.boom)
  hang(boom, stick, joints.stick, joints.boom)
  hang(stick, bucket, joints.bucket, joints.stick)
  boom.add(build('boom'))
  stick.add(build('stick'))
  bucket.add(build('bucket'))
  root.add(base)
  root.name = 'Star digger'
  root.visible = false
  const smooth = THREE.MathUtils.smoothstep
  return {
    root, uniforms,
    // 18 degrees wide and 20 to 40 degrees up, 170 m from the lens.
    stand(show, size) {
      const distance = 170, up = 30.5 * Math.PI / 180, unit = 2 * distance * Math.tan(9 * Math.PI / 180) / 30.4
      root.position.set(
        show.x + distance * Math.sin(show.heading) * Math.cos(up),
        show.y + distance * Math.sin(up),
        show.z + distance * Math.cos(show.heading) * Math.cos(up),
      )
      root.scale.setScalar(unit * size)
      root.lookAt(show.x, show.y, show.z)
    },
    update(show, time) {
      root.visible = Boolean(show?.up)
      if (!root.visible) return
      const { age } = show
      const span = showTimes.drawn - showTimes.draw
      uniforms.time.value = time
      uniforms.shine.value = smooth(age, showTimes.cut, showTimes.cut + 0.4)
      uniforms.drawn.value = Math.max(-0.4, (age - showTimes.draw) / span * total)
      uniforms.fill.value = smooth(age, showTimes.drawn - 0.3, showTimes.drawn + 0.55)
      uniforms.flash.value = smooth(age, showTimes.drawn - 0.05, showTimes.drawn + 0.12) * (1 - smooth(age, showTimes.drawn + 0.2, showTimes.drawn + 1.2))
      // It scoops once and waves: a real digger, not a drawing of one.
      const t = age - showTimes.dig
      const down = smooth(t, 0, 0.55) - smooth(t, 0.95, 1.6)
      const curl = smooth(t, 0.45, 1.0) - smooth(t, 1.7, 2.3)
      boom.rotation.z = -0.36 * down + 0.13 * smooth(t, 1.3, 1.9)
      stick.rotation.z = 0.3 * down - 0.22 * smooth(t, 0.7, 1.2) * (1 - smooth(t, 1.4, 2.1))
      bucket.rotation.z = 0.42 * down - 0.6 * curl
      base.position.y = 0.25 * Math.abs(Math.sin(Math.max(0, t - 1.5) * 7)) * (1 - smooth(t, 1.9, 2.6)) * smooth(t, 1.4, 1.6)
    },
  }
}
