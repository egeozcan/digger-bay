import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry } from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

// Hundreds of stones and tree crowns use the same smooth primitive. Share
// vertices before copying it into batches, preserving UV and normal seams.
export const roundedRock = mergeVertices(new IcosahedronGeometry(1, 1))

// Three requires every part of a batch to use the same indexing mode.
// Keep shared vertices and give triangle-soup parts indices in their original order.
export function mergeParts(parts) {
  if (parts.some(part => part.index)) {
    for (const part of parts) {
      if (part.index) continue
      const indices = Array.from({ length: part.attributes.position.count }, (_, i) => i)
      part.setIndex(indices)
    }
  }
  return mergeGeometries(parts)
}

// A small chamfer catches light around enamel housings and moulded feet.
// Each corner has three vertices, one for each adjacent face. Connecting
// those same vertices across the chamfer lets the face normals roll over it.
function blockTemplate() {
  const positions = [], normals = [], indices = []
  for (let corner = 0; corner < 8; corner++) {
    const signs = [1, 2, 4].map(bit => corner & bit ? 1 : -1)
    for (let axis = 0; axis < 3; axis++) {
      positions.push(...signs)
      normals.push(...signs.map((s, i) => axis === i ? s : 0))
    }
    const a = corner * 3
    if (signs[0] * signs[1] * signs[2] > 0) indices.push(a, a + 1, a + 2)
    else indices.push(a, a + 2, a + 1)
  }
  function quad(a, b, c, d, flip) {
    if (flip) indices.push(a, d, b, b, d, c)
    else indices.push(a, b, d, b, c, d)
  }
  for (let axis = 0; axis < 3; axis++) {
    const j = (axis + 1) % 3, k = (axis + 2) % 3
    // Toggling a corner bit skips three vertices per intervening corner.
    const u = 3 << j, v = 3 << k, length = 3 << axis
    for (const a of [axis, axis + length]) quad(a, a + u, a + u + v, a + v, a === axis)
    for (const a of [0, u, v, u + v]) {
      quad(a + j, a + k, a + k + length, a + j + length, a === u || a === v)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geo.setIndex(indices)
  return geo
}
const block = blockTemplate()

export function moulding(width, height, depth, radius) {
  const geo = block.clone()
  const half = [width / 2, height / 2, depth / 2]
  const cut = Math.min(radius, ...half) * 0.99
  const { position, normal } = geo.attributes
  for (let i = 0; i < position.array.length; i++) {
    position.array[i] *= half[i % 3] - (normal.array[i] ? 0 : cut)
  }
  return geo
}
