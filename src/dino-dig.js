// Dino Dig: follow the footprints, dig up five bones, wake the T. rex.
export function createDinoDig(yard, stage) {
  const view = { visible: false }
  return {
    id: 'dino',
    view,
    bodies: [],
    start(level) { view.visible = level === 'free' },
    tick() {},
    wants: () => false,
    offer: () => null,
    use() {},
    tap: () => false,
    visit() {},
    unearthed() {},
    card: () => null,
    tile: () => ({ id: 'dino', met: false, found: 0, total: 5 }),
  }
}
