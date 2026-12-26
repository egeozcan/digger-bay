import * as THREE from 'three'
import { layer, propPixels, size } from './prop-textures.js'
import { night } from './night-light.js'

// One shared material for moving loads, merged props and instanced scenery.
// The scale is in metres per repeat. Glass fills a pane and bale ends fill a cap.
function finish(tile, scale, roughness, metalness = 0) {
  return color => ({ color, tile, scale, roughness, metalness })
}
const paint = finish(layer.paint, 1.15, 0.49, 0.06)
export const enamel = finish(layer.enamel, 0.89, 0.38, 0.12)
export const rubber = finish(layer.rubber, 0.63, 0.81)
export const timber = finish(layer.timber, 1.72, 0.74)
export const decking = finish(layer.decking, 2.85, 0.81)
export const metal = finish(layer.steel, 1.05, 0.36, 0.55)
export const mineral = finish(layer.mineral, 1.25, 0.95)
export const fabric = finish(layer.canvas, 0.92, 0.89)
export const webbing = finish(layer.webbing, 0.48, 0.68)
export const glass = finish(layer.glass, 1, 0.22, 0.24)
export const plate = finish(layer.plate, 0.89, 0.43, 0.39)
export const straw = finish(layer.straw, 1.02, 0.99)
export const cable = finish(layer.cable, 0.9, 0.41, 0.16)
export const bristles = finish(layer.brush, 1.72, 0.75)
export const brick = finish(layer.brick, 1.6, 0.93)
export const shingles = finish(layer.shingle, 1.13, 0.67)
export const water = finish(layer.water, 1.87, 0.18, 0.15)
export const printed = (label, color) => ({
  label, color, tile: label < 4 ? layer.labels : layer.badges, scale: 1, roughness: 0.57, metalness: 0,
})

export function propTextures(pixels = propPixels()) {
  const texture = new THREE.DataArrayTexture(pixels, size, size, Object.keys(layer).length)
  texture.format = THREE.RGFormat
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

// Generate the tiles alongside the yard and send the buffer only once. The
// synchronous path also serves browsers that restrict workers or 2D canvases.
let tiles
export async function preparePropTextures() {
  if (tiles) return
  let pixels
  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
    let worker
    try {
      worker = new Worker(new URL('./prop-worker.js', import.meta.url), { type: 'module' })
      pixels = await new Promise((resolve, reject) => {
        worker.onmessage = event => resolve(event.data)
        worker.onerror = event => {
          event.preventDefault()
          reject(event.error)
        }
      })
    } catch {
      // The same deterministic generator runs locally when needed.
    } finally {
      worker?.terminate()
    }
  }
  tiles ??= propTextures(pixels)
}

export const propMaterial = new THREE.MeshStandardMaterial({ vertexColors: true })
propMaterial.onBeforeCompile = shader => {
  shader.uniforms.propTiles = { value: tiles ??= propTextures() }
  shader.uniforms.night = night
  const varyings = `
    varying vec2 vPropUV;
    flat varying vec3 vFinish;
    varying vec4 vEdges;
  `
  shader.vertexShader = varyings + `
    attribute vec4 propUV;
    attribute vec3 finish;
  ` + shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    vPropUV = propUV.xy;
    #ifdef USE_INSTANCING
      if (finish.x == ${layer.timber}.0 || finish.x == ${layer.end}.0) {
        vPropUV += fract(float(gl_InstanceID) * vec2(0.618, 0.347));
      }
    #endif
    vFinish = vec3(finish.x, finish.yz / 255.0);
    // Signed face coordinates interpolate across a box. Their absolute
    // values at the corners give the half-extents. Zero disables that axis.
    vec2 p = propUV.zw;
    vEdges = vec4(p, abs(p) + step(abs(p), vec2(0.0)));
  `)
  shader.fragmentShader = varyings + `
    uniform highp sampler2DArray propTiles;
    uniform float night;
  ` + shader.fragmentShader.replace('#include <metalnessmap_fragment>', `
    #include <metalnessmap_fragment>
    vec2 texel = texture(propTiles, vec3(vPropUV, vFinish.x)).rg;
    vec2 detail = texel * 2.0 - 1.0;
    if (vFinish.x >= ${layer.labels}.0) {
      diffuseColor.rgb = diffuseColor.rgb * (1.0 - texel.r - texel.g)
        + vec3(0.018, 0.052, 0.065) * texel.r + vec3(1.0, 0.91, 0.69) * texel.g;
      detail = vec2(0.0);
    }
    vec2 inset = vEdges.zw - abs(vEdges.xy);
    float edge = min(inset.x, inset.y);
    float bevel = 1.0 - smoothstep(0.0, 0.014, edge);
    float visibility = 1.0 - smoothstep(0.009, 0.042, fwidth(edge));
    float glint = bevel * visibility;
    // Keep an irregular dark line just inside the light-catching edge. The
    // finish, including wear, lives in the same mipmapped sample as the grain.
    float border = (1.0 - smoothstep(0.0, 0.034, edge)) * visibility;
    diffuseColor.rgb *= (1.0 + detail.r) * (1.0 + 0.39 * glint - 0.22 * border);
    roughnessFactor = clamp(vFinish.y - 0.13 * detail.r - 0.09 * glint, 0.18, 1.0);
    metalnessFactor = vFinish.z;
    if (vFinish.x == ${layer.enamel}.0) {
      float wear = smoothstep(0.35, 0.79, -detail.g + border * (0.36 - detail.r));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.18, 0.15, 0.11) + 0.21 * detail.r, wear);
      metalnessFactor += 0.51 * wear;
    } else if (vFinish.x == ${layer.brick}.0) {
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.71, 0.6, 0.45), 0.72 * max(0.0, -detail.g));
    } else if (vFinish.x == ${layer.glass}.0) {
      diffuseColor.rgb += vec3(0.12, 0.18, 0.21) * max(0.0, detail.r);
    } else if (vFinish.x == ${layer.webbing}.0) {
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.84, 0.53), max(0.0, detail.g - 0.05));
    }
    vec2 height = vec2(0.006, -0.004) * vec2(detail.g, bevel);
  `).replace('#include <emissivemap_fragment>', `
    #include <emissivemap_fragment>
    // Somebody is home: every pane of scenery glows, warmest near the sill.
    if (abs(vFinish.x - ${layer.glass}.0) < 0.5) {
      float pane = 1.0 - 0.38 * smoothstep(0.1, 1.0, fract(vPropUV.y));
      totalEmissiveRadiance += night * pane * vec3(1.0, 0.57, 0.17) * (1.0 + 0.5 * detail.r);
    }
  `).replace('#include <normal_fragment_maps>', `
    #include <normal_fragment_maps>
    // Screen derivatives keep the relief attached to each part without tangents.
    vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
    vec3 tx = cross(dy, normal), ty = cross(normal, dx);
    float det = dot(dx, tx);
    vec2 weight = vec2(1.0, visibility);
    vec3 slope = dot(dFdx(height), weight) * tx + dot(dFdy(height), weight) * ty;
    normal = normalize(normal - slope * sign(det) / max(abs(det), 1e-8));
  `)
}

// Map in primitive space before transforms and merging. Rolling, carrying and
// instancing the result need no per-frame material or texture updates.
export function finishPart(source, tint, scale, seed) {
  const { tile, color, roughness, metalness, scale: repeat } = tint.tile === undefined ? paint(tint) : tint
  const tone = new THREE.Color(color)
  const { position, normal, uv } = source.attributes
  const colors = new Uint8Array(position.count * 3)
  const finish = new Uint8Array(position.count * 3)
  const coords = new Float32Array(position.count * 4)
  const box = source.type === 'BoxGeometry'
  const cylinder = source.type === 'CylinderGeometry'
  const sphere = source.type === 'SphereGeometry'
  const { x: w, y: h, z: d } = scale
  const lengthAxis = tint.axis ?? (w >= h && w >= d ? 0 : h >= d ? 1 : 2)
  const offsetU = (seed * 0.618) % 1, offsetV = (seed * seed * 0.413) % 1
  const radius = cylinder ? Math.max(source.parameters.radiusTop, source.parameters.radiusBottom) * w : 0
  const arc = sphere ? source.parameters.phiLength : 2 * Math.PI
  const wraps = Math.max(1, Math.round(arc * (cylinder ? radius : w) / repeat))
  const height = cylinder ? h * source.parameters.height : sphere ? h * source.parameters.thetaLength : Math.PI * h
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) * w, y = position.getY(i) * h, z = position.getZ(i) * d
    const nx = Math.abs(normal.getX(i)), ny = Math.abs(normal.getY(i)), nz = Math.abs(normal.getZ(i))
    let u, v, ex = 0, ey = 0, index = tile, shade = 1
    if (tint.label !== undefined) {
      const { label } = tint
      u = (label % 2 * 128 + 8 + uv.getX(i) * 112) / 256
      v = ((label >> 1 & 1) * 128 + 8 + (1 - uv.getY(i)) * 112) / 256
    } else if (box || !uv || source.type === 'PlaneGeometry' || source.type === 'RingGeometry') {
      const axis = nx > ny && nx > nz ? 0 : ny > nz ? 1 : 2
      u = axis === 0 ? z : x
      v = axis === 1 ? z : y
      if (box) {
        ex = u
        ey = v
        shade = 0.91 + 0.21 * y / h
        if (tile === layer.timber || tile === layer.webbing || tile === layer.decking) {
          if (lengthAxis === axis) index = tile === layer.webbing ? layer.canvas : layer.end
          else if (lengthAxis === (axis === 1 ? 2 : 1)) {
            u = ey
            v = ex
          }
        }
      }
      if (index === layer.end) {
        // A sawn face takes a different slice through the log on each plank.
        const diameter = Math.max(0.51, 1.4 * Math.max(Math.abs(ex), Math.abs(ey)))
        u = 0.24 + 0.52 * offsetU + u / diameter
        v = 0.21 + 0.58 * offsetV + v / diameter
      } else if (index === layer.webbing || index === layer.decking) {
        u = u / repeat + offsetU
        v = v > 0 ? 1 : 0
      } else if (tile === layer.glass && uv) {
        u = uv.getX(i)
        v = uv.getY(i)
      } else if (tile === layer.shingle) {
        // Project perpendicular to the fall of the roof. Both triangles of
        // a slope and neighbouring hips must start on the same course.
        u = (x * normal.getZ(i) - z * normal.getX(i)) / (repeat * Math.max(0.001, Math.hypot(nx, nz)))
        v = y * 1.85
      } else {
        u = u / repeat + offsetU
        v = v / repeat * (index === layer.timber ? 1.9 : 1) + offsetV
      }
    } else if (source.type === 'LatheGeometry') {
      // Turned shells have their wrap count and height baked into the UVs.
      u = uv.getX(i)
      v = uv.getY(i) / repeat
    } else if (cylinder && ny > 0.999) {
      u = x / repeat + offsetU
      v = z / repeat + offsetV
      if (tile === layer.straw) {
        index = layer.bale
        u = uv.getX(i)
        v = uv.getY(i)
      } else if (tile === layer.timber && height > radius) {
        index = layer.end
        u = 0.5 + x / (radius * 2.2)
        v = 0.5 + z / (radius * 2.2)
      }
    } else {
      u = uv.getX(i) * wraps
      v = uv.getY(i) * height / repeat
      if (cylinder) {
        ey = y
        shade = 0.9 + 0.2 * uv.getY(i)
        if (tile === layer.timber) {
          const along = v
          v = u
          u = along
        }
      }
      u += offsetU
      v += offsetV
    }
    const j = i * 3
    if (source.attributes.color) tone.fromBufferAttribute(source.attributes.color, i)
    colors[j] = Math.min(255, Math.round(tone.r * shade * 255))
    colors[j + 1] = Math.min(255, Math.round(tone.g * shade * 255))
    colors[j + 2] = Math.min(255, Math.round(tone.b * shade * 255))
    finish[j] = index
    finish[j + 1] = Math.round(roughness * 255)
    finish[j + 2] = Math.round(metalness * 255)
    coords[4 * i] = u
    coords[4 * i + 1] = v
    coords[4 * i + 2] = ex
    coords[4 * i + 3] = ey
  }
  // Only positions and normals change under the part transform. The batch
  // reads the original indices and never needs a second copy of the UVs.
  const part = new THREE.BufferGeometry()
  part.setIndex(source.index)
  part.setAttribute('position', position.clone())
  part.setAttribute('normal', normal.clone())
  part.setAttribute('color', new THREE.BufferAttribute(colors, 3, true))
  part.setAttribute('finish', new THREE.BufferAttribute(finish, 3))
  part.setAttribute('propUV', new THREE.BufferAttribute(coords, 4))
  return part
}
