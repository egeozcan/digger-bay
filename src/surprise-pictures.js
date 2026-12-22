import { createDinoScenery } from './dino-scenery.js'
import { createNightScenery } from './night-scenery.js'
import { createMolePicture } from './mole-figure.js'

// The pictures for the three surprises. Each reads its feature's `view` and
// returns { root, clickables, enter(levelId), update(dt, time) }. A clickable
// mesh, or a parent of it, carries `userData.surprise`, the name passed to tap().
export function createSurprisePictures(context) {
  const { scene, game } = context
  const { dino, night, mole } = game.surprises.features
  const pictures = [
    ['dino', createDinoScenery(context, dino.view)],
    ['night', createNightScenery(context, night.view)],
    ['mole', createMolePicture(context, mole.view)],
  ]
  for (const [, picture] of pictures) scene.add(picture.root)
  const shown = (object) => {
    for (let node = object; node; node = node.parent) if (!node.visible) return false
    return true
  }
  return {
    enter(levelId) {
      for (const [, picture] of pictures) picture.enter(levelId)
    },
    update(dt, time) {
      for (const [, picture] of pictures) picture.update(dt, time)
    },
    // Run one job by daylight, whatever the hour.
    daylight: (job) => pictures[1][1].daylight(job),
    // The nearest tappable picture under the finger.
    hit(ray) {
      let best = null
      for (const [id, picture] of pictures) {
        const found = ray.intersectObjects(picture.clickables, true).find(({ object }) => shown(object))
        if (!found || (best && best.distance <= found.distance)) continue
        let node = found.object
        while (node && node.userData.surprise === undefined) node = node.parent
        if (node) best = { id, what: node.userData.surprise, distance: found.distance }
      }
      return best
    },
  }
}
