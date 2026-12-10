import * as THREE from 'three'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Reuse the visible scene's depth to shade creases, the underside of the
// chassis and the soil around the treads. The world is drawn only once.
export function createYardRenderer(renderer, scene, camera) {
  const direct = () => renderer.render(scene, camera)
  if (!renderer.extensions.has('EXT_color_buffer_float')) return { render: direct, resize() {} }
  const depth = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType)
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    depthTexture: depth,
    samples: Math.min(4, renderer.capabilities.maxSamples),
  })
  const ao = new GTAOPass(
    scene,
    camera,
    1,
    1,
    { depthTexture: depth },
    { radius: 0.9, thickness: 1.15, distanceExponent: 1.6, scale: 1.15, samples: 8 },
    { radius: 4, samples: 8, normalPhi: 3, depthPhi: 1.8 },
  )
  ao.output = GTAOPass.OUTPUT.Off
  const material = new THREE.ShaderMaterial({
    uniforms: { lighting: { value: target.texture }, aoMap: { value: ao.pdRenderTarget.texture } },
    vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D lighting; uniform sampler2D aoMap;
      void main(){
        vec3 color=texture2D(lighting,vUv).rgb;
        float visibility=texture2D(aoMap,vUv).r;
        color*=mix(vec3(.39,.46,.51),vec3(1.),visibility);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false,
    depthWrite: false,
  })
  const quad = new FullScreenQuad(material)
  let enabled = false
  return {
    resize(w, h, quality) {
      enabled = quality > 0.8
      target.setSize(enabled ? w : 1, enabled ? h : 1)
      ao.setSize(
        enabled ? Math.max(1, Math.round(w * 0.53)) : 1,
        enabled ? Math.max(1, Math.round(h * 0.53)) : 1,
      )
    },
    render() {
      if (!enabled) {
        direct()
        return
      }
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      ao.render(renderer, null, target)
      renderer.setRenderTarget(null)
      quad.render(renderer)
    },
  }
}
