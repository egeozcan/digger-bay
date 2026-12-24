import * as THREE from 'three'
import { icon } from './icons.js'
import { printLimit } from './roller-prints.js'

// The exact silhouettes on the cab buttons are also painted on the sand.
const designs = {
  excavator: ['stars', '#ffbc14', 'M32 5 41 22 59 25 46 39 49 58 32 49 15 58 18 39 5 25 23 22Z'],
  truck: ['hearts', '#ff4263', 'M32 57Q-5 33 8 15 19 2 32 18 45 2 56 15 69 33 32 57Z'],
  dozer: ['flowers', '#bd68f5', 'M22 18C18 1 46 1 42 18 58 9 67 34 49 36 63 50 39 65 32 47 25 65 1 50 15 36-3 34 6 9 22 18Z M27 31a5 5 0 1 0 10 0 5 5 0 1 0-10 0'],
  forklift: ['fish', '#08d5bc', 'M18 25Q36 -3 59 32 36 67 18 39L6 50V14Z M40 29a3 3 0 1 0 6 0 3 3 0 1 0-6 0'],
  horn: ['horn', '#ffc64a', 'M9 26H21Q31 26 41 13V51Q31 38 21 38H9ZM48 24 55 18M49 32H58M48 40 55 46'],
  crane: ['lightning', '#34aaff', 'M29 5H53L38 25H55L17 59 25 37H9Z'],
}
const types = Object.keys(designs)
export const printName = type => designs[type][0]
export function printIcon(type) {
  const [, fill, path] = designs[type]
  return icon(`<path fill="${fill}" fill-rule="evenodd" stroke-width="4" d="${path}"/>`, '0 0 64 64')
}

function atlas() {
  const sheet = document.createElement('canvas')
  sheet.width = types.length * 128
  sheet.height = 128
  const ctx = sheet.getContext('2d')
  ctx.scale(2, 2)
  ctx.lineJoin = 'round'
  for (const [, color, path] of Object.values(designs)) {
    const shape = new Path2D(path)
    ctx.strokeStyle = '#fffbe6'
    ctx.lineWidth = 8
    ctx.stroke(shape)
    ctx.strokeStyle = '#334369'
    ctx.lineWidth = 4
    ctx.stroke(shape)
    ctx.fillStyle = color
    ctx.fill(shape, 'evenodd')
    ctx.translate(64, 0)
  }
  const map = new THREE.CanvasTexture(sheet)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

// Ground stamps, rosettes and airborne shapes share one draw call. Up to
// ten distinct pairs can earn rosettes, each producing eight flying shapes.
export function createPrintPictures(scene) {
  const capacity = printLimit + 128
  const geometry = new THREE.PlaneGeometry(1, 1)
  const column = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1)
  geometry.setAttribute('column', column)
  const material = new THREE.MeshBasicMaterial({ map: atlas(), transparent: true, depthWrite: false, side: THREE.DoubleSide })
  material.forceSinglePass = true
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float column;\n' + shader.vertexShader.replace('#include <uv_vertex>',
      `#include <uv_vertex>\n vMapUv.x = (vMapUv.x + column) / ${types.length}.0;`)
  }
  const mesh = new THREE.InstancedMesh(geometry, material, capacity)
  mesh.name = 'Roller prints'
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  scene.add(mesh)
  const pose = new THREE.Object3D()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function draw(type, x, y, z, yaw, size, tilt = 0) {
    pose.position.set(x, y, z)
    pose.rotation.set(tilt - Math.PI / 2, yaw, 0, 'YXZ')
    pose.scale.setScalar(size)
    pose.updateMatrix()
    column.setX(mesh.count, types.indexOf(type))
    mesh.setMatrixAt(mesh.count++, pose.matrix)
  }
  return (prints, camera) => {
    mesh.count = 0
    if (!prints) return
    const { clock } = prints
    for (const { type, x, z, yaw, rosette, bounce, hint } of prints.marks) {
      const t = (clock - bounce) / 0.62
      const lift = t < 0 || t > 1 || reduced.matches ? 0 : Math.sin(t * Math.PI)
      if (rosette) draw(rosette, x, 0.023, z, yaw + 0.7, 1.65)
      if (hint !== undefined && clock - hint < 2.5) {
        const bob = reduced.matches ? 0 : 0.16 * Math.sin((clock - hint) * 9)
        draw('horn', x, 1.65 + bob, z, Math.atan2(camera.position.x - x, camera.position.z - z), 1.35, 1.2)
      }
      draw(type, x, 0.026 + lift * 0.75, z, yaw, 1 + lift * 0.28, lift * 0.8)
    }
    for (const f of prints.fountains) {
      const t = clock - f.start
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4
        const reach = reduced.matches ? 1 : 2 * t
        const y = reduced.matches ? 0.05 : 12 * t * (1 - t)
        draw(i % 2 ? f.type : f.other, f.x + Math.cos(a) * reach, y, f.z + Math.sin(a) * reach,
          Math.atan2(camera.position.x - f.x, camera.position.z - f.z), 0.72 * (1 - t * t), 1)
      }
    }
    if (mesh.count) column.needsUpdate = mesh.instanceMatrix.needsUpdate = true
  }
}
