// Digby the mole: three rounds of hide-and-seek, then a friend on the cab roof.
export function createMole(yard, stage) {
  const view = { visible: false }
  return {
    id: 'mole',
    view,
    get leading() { return false },
    start() {},
    tick() {},
    wants: () => false,
    tap: () => false,
    visit() {},
    tile: () => ({ id: 'mole', met: false, found: 0, total: 3 }),
  }
}
