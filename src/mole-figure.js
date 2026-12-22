import * as THREE from 'three'

export function createMolePicture(context, view) {
  const root = new THREE.Group()
  return { root, clickables: [], enter() {}, update() {} }
}
