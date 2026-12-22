import { Color, Vector3 } from 'three'

// The hour of the yard, shared by every material: 0 is day, 1 is night. By day
// each of these multiplies by one or mixes by nothing, so the picture is
// exactly the daytime one. One uniform moves them all, with no recompile.
export const night = { value: 0 }
// Halfway from yellow to blue lies grey. The evening takes a rosy way round:
// this swells from 0 to 1 and back to 0 between day and night.
export const sunset = (t) => 4 * t * (1 - t)
// The painted ground is orange sand or green grass. Lit by blue light alone it
// would turn grey, so its colour leans to blue, by a strength chosen per level:
// less on grass, which stays a little green, and deeper on the pale beach sand.
export const groundNight = { value: 0 }
export const groundTint = { value: new Vector3() }
const rosy = new Vector3(1.2, 0.78, 0.86)
const grounds = {
  free: [0.86, 0.40, 0.62, 1.36], sandpit: [0.86, 0.55, 0.84, 1.70], pond: [0.68, 0.46, 0.92, 1.54],
  road: [0.8, 0.56, 0.80, 1.50], depot: [0.78, 0.58, 0.84, 1.56], bridge: [0.72, 0.48, 0.85, 1.54], firehouse: [0.76, 0.56, 0.89, 1.70],
}

export function setNight(value, levelId) {
  night.value = value
  const [strength, r, g, b] = grounds[levelId] ?? grounds.free
  groundNight.value = value * strength
  groundTint.value.set(r, g, b).lerp(rosy, 0.9 * sunset(value))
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
