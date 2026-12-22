import * as THREE from 'three'

export function createDinoScenery(context, view) {
  const root = new THREE.Group()
  return { root, clickables: [], enter() {}, update() {} }
}
