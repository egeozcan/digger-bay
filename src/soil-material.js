import * as THREE from 'three'
import { groundNight, groundTint } from './night-light.js'

// One mipmapped tile holds independent scales of mineral grain and mottling.
// Filtering the grain in the texture keeps it stable as the camera moves away.
function grainTexture() {
  const size = 256
  let seed = 9301
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  function noise(cells) {
    const grid = Float32Array.from({ length: cells * cells }, random)
    return (x, y) => {
      const u = x * cells / size, v = y * cells / size
      const i = Math.floor(u), j = Math.floor(v)
      const right = (i + 1) % cells, below = (j + 1) % cells
      const sx = THREE.MathUtils.smootherstep(u - i, 0, 1), sy = THREE.MathUtils.smootherstep(v - j, 0, 1)
      const a = THREE.MathUtils.lerp(grid[j * cells + i], grid[j * cells + right], sx)
      const b = THREE.MathUtils.lerp(grid[below * cells + i], grid[below * cells + right], sx)
      return THREE.MathUtils.lerp(a, b, sy)
    }
  }
  const grit = noise(76), clusters = noise(26), patches = noise(7)
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      data[i] = 255 * (0.50 * random() + 0.50 * grit(x, y))
      data[i + 1] = 255 * clusters(x, y)
      data[i + 2] = 255 * patches(x, y)
      data[i + 3] = 255
    }
  }
  const tile = new THREE.DataTexture(data, size, size)
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping
  tile.magFilter = THREE.LinearFilter
  tile.minFilter = THREE.LinearMipmapLinearFilter
  tile.generateMipmaps = true
  tile.anisotropy = 4
  tile.needsUpdate = true
  return tile
}

const grain = grainTexture()

export function soilMaterial(options = {}, cutSurface = false) {
  const material = new THREE.MeshStandardMaterial({ roughness: 1, ...options })
  // Only intact beach sand carries wind ripples. Worked ground uses the same
  // grain as the material in the bucket, without the original surface marks.
  material.userData.windRipples = { value: 0 }
  if (cutSurface) material.defines = { ...material.defines, CUT_SURFACE: 1 }
  material.onBeforeCompile = shader => {
    shader.uniforms.soilGrain = { value: grain }
    shader.uniforms.windRipples = material.userData.windRipples
    shader.uniforms.groundNight = groundNight
    shader.uniforms.groundTint = groundTint
    shader.vertexShader = `
      varying vec3 soilPoint;
      varying vec3 soilNormal;
      #ifdef CUT_SURFACE
        attribute float pitInterior;
        varying float exposed;
      #endif
    ` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      soilPoint = position;
      soilNormal = normal;
      #ifdef CUT_SURFACE
        exposed = pitInterior;
      #endif
    `)
    shader.fragmentShader = `
      uniform sampler2D soilGrain;
      uniform float windRipples;
      uniform float groundNight;
      uniform vec3 groundTint;
      varying vec3 soilPoint;
      varying vec3 soilNormal;
      #ifdef CUT_SURFACE
        varying float exposed;
      #endif
    ` + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      // The ground atlas stores bare-earth coverage in its alpha channel.
      float coverage = smoothstep(0.35, 1.0, diffuseColor.a);
      diffuseColor.a = 1.0;
      vec2 p = soilPoint.xz;
      vec3 grains = texture2D(soilGrain, p * 0.43).rgb;
      #if defined(CUT_SURFACE) || !defined(USE_MAP)
        // Keep individual grains round on the sides of a deep cut or a full bucket.
        vec3 axis = pow(abs(soilNormal), vec3(4.0));
        axis /= max(dot(axis, vec3(1.0)), 1e-5);
        grains = grains * axis.y + texture2D(soilGrain, soilPoint.zy * 0.43).rgb * axis.x
          + texture2D(soilGrain, soilPoint.xy * 0.43).rgb * axis.z;
      #endif
      vec3 beds = texture2D(soilGrain, mat2(0.8, 0.6, -0.6, 0.8) * p * 0.067).rgb;
      float dry = windRipples * coverage;
      #ifdef CUT_SURFACE
        float depth = smoothstep(0.0, 1.35, -soilPoint.y + 0.11 * (beds.b - 0.5));
        vec3 earth = mix(vec3(0.59, 0.356, 0.171), vec3(0.245, 0.129, 0.061), depth);
        diffuseColor.rgb = mix(diffuseColor.rgb, earth, exposed);
        coverage = max(coverage, exposed);
        dry *= 1.0 - exposed;
      #endif
      float phase = dot(p, vec2(10.5, 23.0)) + 6.0 * beds.b + 2.8 * grains.b;
      float ripple = sin(phase) * dry * smoothstep(0.28, 0.81, beds.b)
        * (1.0 - smoothstep(0.8, 3.1, fwidth(phase)));
      float flecks = (grains.r - 0.5) * 0.62 + (grains.g - 0.5) * 0.28;
      float mottling = (grains.b - 0.5) * 0.17 + (beds.g - 0.5) * 0.25 + (beds.b - 0.5) * 0.23;
      diffuseColor.rgb *= 1.0 + coverage * (flecks + mottling * vec3(0.80, 1.0, 1.18)) + 0.046 * ripple;
      // Moonlight takes the orange out of the sand without turning it grey.
      diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) * groundTint, groundNight);
      float relief = coverage * dot(grains, vec3(0.004, 0.009, 0.018)) + 0.008 * ripple;
    `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
      vec3 tx = cross(dy, normal), ty = cross(normal, dx);
      float det = dot(dx, tx);
      normal = normalize(normal - (dFdx(relief) * tx + dFdy(relief) * ty) * sign(det) / max(abs(det), 1e-8));
    `)
  }
  return material
}
