import * as THREE from 'three'

// Painted light for the night: halos, beams and pools. No real lamps, and one
// draw call for each of the three, however many there are.
// Brightness goes into alpha after the colour is encoded, so that screens with
// and without the extra render pass show about the same glow.
const finishColor = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
const options = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }

function instanced(geometry, attributes, capacity, material) {
  const shape = new THREE.InstancedBufferGeometry()
  shape.index = geometry.index
  for (const name of ['position', 'normal', 'uv']) shape.setAttribute(name, geometry.attributes[name])
  const arrays = {}
  for (const name of attributes) {
    arrays[name] = new Float32Array(capacity * 4)
    const attribute = new THREE.InstancedBufferAttribute(arrays[name], 4)
    attribute.setUsage(THREE.DynamicDrawUsage)
    shape.setAttribute(name, attribute)
  }
  shape.instanceCount = 0
  const mesh = new THREE.Mesh(shape, material)
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  let count = 0
  return {
    mesh,
    arrays,
    begin() { count = 0 },
    // The offset for the next instance, or -1 when all are used.
    next() { return count < capacity ? 4 * count++ : -1 },
    end() {
      shape.instanceCount = count
      mesh.visible = count > 0
      if (count) for (const name of attributes) shape.attributes[name].needsUpdate = true
    },
  }
}

// Round halos that always face the viewer.
export function createGlows(capacity) {
  const batch = instanced(new THREE.PlaneGeometry(2, 2), ['spot', 'tint'], capacity, new THREE.ShaderMaterial({
    ...options,
    vertexShader: `
      attribute vec4 spot;
      attribute vec4 tint;
      varying vec2 at;
      varying vec4 glow;
      void main() {
        at = position.xy;
        glow = tint;
        vec4 center = modelViewMatrix * vec4(spot.xyz, 1.0);
        center.xy += position.xy * spot.w;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      varying vec2 at;
      varying vec4 glow;
      void main() {
        float near = max(0.0, 1.0 - length(at));
        float core = pow(near, 7.0);
        gl_FragColor = vec4(mix(glow.rgb, vec3(1.0, 0.97, 0.88), core * 0.75), 1.0);
        ${finishColor}
        float light = 0.5 * near * near + core;
        // The extra render pass adds light before encoding, where a faint edge
        // shows far more. A steeper slope there gives the same soft halo.
        if (linearToOutputTexel(vec4(0.2)).r < 0.3) light = 0.8 * pow(light, 1.5) + 0.1 * light;
        gl_FragColor.a = glow.a * light;
      }`,
  }))
  batch.mesh.renderOrder = 6
  const { spot, tint } = batch.arrays
  batch.add = (x, y, z, size, color, strength) => {
    if (strength <= 0.004) return
    const i = batch.next()
    if (i < 0) return
    spot[i] = x
    spot[i + 1] = y
    spot[i + 2] = z
    spot[i + 3] = size
    tint[i] = color.r
    tint[i + 1] = color.g
    tint[i + 2] = color.b
    tint[i + 3] = strength
  }
  return batch
}

// Light lying on the ground. `style`: 0 a headlight's fan, 1 speckled, 2 plain.
export function createPools(capacity) {
  const plane = new THREE.PlaneGeometry(2, 2)
  plane.rotateX(-Math.PI / 2)
  const time = { value: 0 }
  const batch = instanced(plane, ['place', 'shape', 'tint'], capacity, new THREE.ShaderMaterial({
    ...options,
    // Light that also covers a little of the blue below stays golden, not pink.
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { time },
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: `
      attribute vec4 place;
      attribute vec4 shape;
      attribute vec4 tint;
      varying vec2 at;
      varying vec4 pool;
      flat varying vec2 kind;
      void main() {
        at = vec2(position.x, position.z);
        pool = tint;
        kind = shape.zw;
        vec2 p = position.xz * shape.xy;
        float c = cos(place.w), s = sin(place.w);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(place.x + c * p.x + s * p.y, place.y, place.z - s * p.x + c * p.y, 1.0);
      }`,
    fragmentShader: `
      uniform float time;
      varying vec2 at;
      varying vec4 pool;
      flat varying vec2 kind;
      vec2 scatter(vec2 cell) {
        return fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3))) + kind.y) * 4375.85);
      }
      void main() {
        float r = length(at), light;
        vec3 color = pool.rgb;
        if (kind.x < 0.5) {
          // Narrow at the bumper, wide and soft further out.
          float along = at.y * 0.5 + 0.5;
          float across = at.x / mix(0.34, 1.0, along);
          light = smoothstep(1.0, 0.1, abs(across)) * smoothstep(0.0, 0.16, along) * pow(1.0 - along, 1.25) * 1.5;
        } else {
          light = exp(-3.2 * r * r) * smoothstep(1.0, 0.55, r);
          if (kind.x < 1.5) {
            light = light * 0.75 + 0.35 * smoothstep(1.0, 0.86, r) * smoothstep(0.62, 0.92, r);
            // Little stars drift in the violet light. Nothing like the ring of a job.
            vec2 p = at * 4.6 + vec2(0.0, 0.05 * time);
            vec2 cell = floor(p), chance = scatter(cell);
            float speck = smoothstep(0.26, 0.05, length(fract(p) - 0.25 - 0.5 * chance));
            speck *= step(0.3, chance.x) * smoothstep(1.0, 0.7, r) * (0.65 + 0.35 * sin(time * 2.0 + 17.0 * chance.y));
            light = light * 0.8 + speck;
            color = mix(color, vec3(0.93, 0.84, 1.0), speck * 0.7);
          }
        }
        gl_FragColor = vec4(color, 1.0);
        ${finishColor}
        light = min(1.0, pool.a * light);
        gl_FragColor = vec4(gl_FragColor.rgb * light, light * 0.55);
      }`,
  }))
  batch.mesh.renderOrder = 2
  const { place, shape, tint } = batch.arrays
  batch.time = time
  batch.add = (x, y, z, yaw, halfWidth, halfLength, style, seed, color, strength) => {
    if (strength <= 0.004) return
    const i = batch.next()
    if (i < 0) return
    place[i] = x
    place[i + 1] = y
    place[i + 2] = z
    place[i + 3] = yaw
    shape[i] = halfWidth
    shape[i + 1] = halfLength
    shape[i + 2] = style
    shape[i + 3] = seed
    tint[i] = color.r
    tint[i + 1] = color.g
    tint[i + 2] = color.b
    tint[i + 3] = strength
  }
  return batch
}

// Soft beams. The unit cone starts at the origin and opens along +z.
export function createBeams(capacity) {
  const cone = new THREE.CylinderGeometry(1, 0, 1, 28, 1, true)
  cone.translate(0, 0.5, 0)
  cone.rotateX(Math.PI / 2)
  const tints = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
  cone.setAttribute('tint', tints)
  const mesh = new THREE.InstancedMesh(cone, new THREE.ShaderMaterial({
    ...options,
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec4 tint;
      varying float along;
      varying vec3 side;
      varying vec3 toEye;
      varying vec4 beam;
      void main() {
        along = position.z;
        beam = tint;
        mat4 pose = modelViewMatrix * instanceMatrix;
        vec3 scale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        side = mat3(pose) * (vec3(normal.xy, 0.0) / (scale * scale));
        vec4 p = pose * vec4(position, 1.0);
        toEye = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying float along;
      varying vec3 side;
      varying vec3 toEye;
      varying vec4 beam;
      void main() {
        // Thick in the middle, melting away at both sides and at the far end.
        float body = abs(dot(normalize(side), normalize(toEye)));
        float light = pow(body, 1.7) * pow(1.0 - along, 1.6) * smoothstep(0.0, 0.04, along);
        light *= smoothstep(0.4, 3.0, length(toEye));
        gl_FragColor = vec4(beam.rgb, 1.0);
        ${finishColor}
        gl_FragColor.a = beam.a * light;
      }`,
  }), capacity)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  tints.setUsage(THREE.DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  mesh.raycast = () => {}
  const pose = new THREE.Matrix4()
  let count = 0
  return {
    mesh,
    begin() { count = 0 },
    add(matrix, radius, length, color, strength) {
      if (strength <= 0.004 || count >= capacity) return
      pose.copy(matrix)
      const e = pose.elements
      for (let i = 0; i < 4; i++) {
        e[i] *= radius
        e[4 + i] *= radius
        e[8 + i] *= length
      }
      mesh.setMatrixAt(count, pose)
      tints.setXYZW(count++, color.r, color.g, color.b, strength)
    },
    end() {
      mesh.count = count
      mesh.visible = count > 0
      mesh.instanceMatrix.needsUpdate = tints.needsUpdate = count > 0
    },
  }
}
