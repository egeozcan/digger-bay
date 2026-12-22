import * as THREE from 'three'
import { layer, propTextures } from './prop-textures.js'
import { night } from './night-light.js'

// One shared material for moving loads, merged props and instanced scenery.
// The scale is in metres per repeat. Glass fills a pane and bale ends fill a cap.
function finish(tile, scale, roughness, metalness = 0) {
  return color => ({ color, tile, scale, roughness, metalness })
}
const paint = finish(layer.paint, 1.15, 0.49, 0.06)
export const timber = finish(layer.timber, 1.85, 0.78)
export const metal = finish(layer.steel, 1.05, 0.36, 0.55)
export const mineral = finish(layer.mineral, 1.25, 0.95)
export const fabric = finish(layer.canvas, 0.92, 0.89)
export const glass = finish(layer.glass, 1, 0.22, 0.24)
export const plate = finish(layer.plate, 0.88, 0.43, 0.39)
export const straw = finish(layer.straw, 1.02, 0.99)
export const cable = finish(layer.cable, 0.9, 0.41, 0.16)
export const bristles = finish(layer.brush, 1.72, 0.75)
export const brick = finish(layer.brick, 1.6, 0.93)

const tiles = propTextures()
export const propMaterial = new THREE.MeshStandardMaterial({ vertexColors: true })
propMaterial.onBeforeCompile = shader => {
  shader.uniforms.propTiles = { value: tiles }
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
    vec2 detail = texture(propTiles, vec3(vPropUV, vFinish.x)).rg * 2.0 - 1.0;
    vec2 inset = vEdges.zw - abs(vEdges.xy);
    float edge = min(inset.x, inset.y);
    float bevel = 1.0 - smoothstep(0.0, 0.016, edge);
    float visibility = 1.0 - smoothstep(0.012, 0.055, fwidth(edge));
    float glint = bevel * visibility;
    diffuseColor.rgb *= (1.0 + detail.r) * (1.0 + 0.17 * glint);
    roughnessFactor = clamp(vFinish.y - 0.13 * detail.r - 0.09 * glint, 0.18, 1.0);
    metalnessFactor = vFinish.z;
    vec2 height = vec2(0.006, -0.004) * vec2(detail.g, bevel);
  `).replace('#include <emissivemap_fragment>', `
    #include <emissivemap_fragment>
    // Somebody is home: every pane of scenery glows, warmest near the sill.
    if (abs(vFinish.x - ${layer.glass}.0) < 0.5) {
      float pane = 0.62 + 0.38 * smoothstep(1.0, 0.1, fract(vPropUV.y));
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
export function finishPart(part, source, tint, scale, seed) {
  const { tile, color, roughness, metalness, scale: repeat } = tint.tile === undefined ? paint(tint) : tint
  const tone = new THREE.Color(color)
  const { position, normal, uv } = part.attributes
  const colors = new Uint8Array(position.count * 3)
  const finish = new Uint8Array(position.count * 3)
  const coords = new Float32Array(position.count * 4)
  const box = source.type === 'BoxGeometry'
  const cylinder = source.type === 'CylinderGeometry'
  const sphere = source.type === 'SphereGeometry'
  const { x: w, y: h, z: d } = scale
  const lengthAxis = w >= h && w >= d ? 0 : h >= d ? 1 : 2
  const offsetU = (seed * 0.618) % 1, offsetV = (seed * seed * 0.413) % 1
  const radius = cylinder ? Math.max(source.parameters.radiusTop, source.parameters.radiusBottom) * w : 0
  const arc = sphere ? source.parameters.phiLength : 2 * Math.PI
  const wraps = Math.max(1, Math.round(arc * (cylinder ? radius : w) / repeat))
  const height = cylinder ? h * source.parameters.height : sphere ? h * source.parameters.thetaLength : Math.PI * h
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) * w, y = position.getY(i) * h, z = position.getZ(i) * d
    const nx = Math.abs(normal.getX(i)), ny = Math.abs(normal.getY(i)), nz = Math.abs(normal.getZ(i))
    let u, v, ex = 0, ey = 0, index = tile, shade = 1
    if (box || !uv) {
      const axis = nx > ny && nx > nz ? 0 : ny > nz ? 1 : 2
      u = axis === 0 ? z : x
      v = axis === 1 ? z : y
      if (box) {
        ex = u
        ey = v
        shade = 0.95 + 0.12 * y / h
        if (tile === layer.timber) {
          if (lengthAxis === axis) index = layer.end
          else if (lengthAxis === (axis === 1 ? 2 : 1)) {
            u = ey
            v = ex
          }
        }
      }
      u = u / repeat + offsetU
      v = v / repeat * (index === layer.timber ? 1.65 : 1) + offsetV
      if (tile === layer.glass && uv) {
        u = uv.getX(i)
        v = uv.getY(i)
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
      } else if (tile === layer.timber && height > radius) index = layer.end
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
  part.deleteAttribute('uv')
  part.setAttribute('color', new THREE.BufferAttribute(colors, 3, true))
  part.setAttribute('finish', new THREE.BufferAttribute(finish, 3))
  part.setAttribute('propUV', new THREE.BufferAttribute(coords, 4))
}
