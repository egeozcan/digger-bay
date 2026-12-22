import * as THREE from 'three'

export function createNightScenery(context, view) {
  const root = new THREE.Group()
  return { root, clickables: [], enter() {}, update() {} }
}
