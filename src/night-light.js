import { Color, Vector3 } from 'three'

// The hour of the yard, shared by every material: 0 is day, 1 is night. By day
// each of these multiplies by one or mixes by nothing, so the picture is
// exactly the daytime one. One uniform moves them all, with no recompile.
export const night = { value: 0 }
// The painted ground is orange sand or green grass. Lit by blue light alone it
// would turn grey, so its colour leans to blue, by a strength chosen per level:
// less on grass, which stays a little green, and deeper on the pale beach sand.
export const groundNight = { value: 0 }
export const groundTint = { value: new Vector3() }
const grounds = {
  free: [0.8, 0.58, 0.80, 1.45], sandpit: [0.8, 0.58, 0.80, 1.45], pond: [0.55, 0.72, 1.02, 1.60],
  road: [0.75, 0.74, 0.98, 1.60], depot: [0.72, 0.74, 0.98, 1.60], bridge: [0.6, 0.72, 0.98, 1.60], firehouse: [0.62, 0.70, 0.98, 1.60],
}

export function setNight(value, levelId) {
  night.value = value
  const [strength, r, g, b] = grounds[levelId] ?? grounds.free
  groundNight.value = value * strength
  groundTint.value.set(r, g, b)
}

// Surf, foam, signs, snow and fountain drops are drawn without any light, so
// they would glare in the dark. They dim with the same uniform.
const dusk = new Color('#8793c9')
const dim = [dusk.r, dusk.g, dusk.b].map(c => c.toFixed(4)).join()
function dimmed(shader) {
  shader.uniforms.night = night
  shader.fragmentShader = 'uniform float night;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
    outgoingLight *= mix(vec3(1.0), vec3(${dim}), night);
    #include <opaque_fragment>`)
}
export function unlit(material) {
  material.onBeforeCompile = dimmed
  return material
}
