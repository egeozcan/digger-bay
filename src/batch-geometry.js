import { IcosahedronGeometry } from 'three'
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
