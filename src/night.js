// Night Shift: the moon button, five sleepy lanterns and a digger made of stars.
export const duskSeconds = 2.5

export function createNight(yard, stage) {
  // `level` eases 0 (day) to 1 (night). A press half-way simply turns it round.
  const view = { on: false, level: 0, badge: Boolean(yard.memory.constellation) }
  return {
    id: 'night',
    view,
    get leading() { return false },
    start() {},
    tick(dt) {
      const step = dt / duskSeconds
      view.level = Math.min(1, Math.max(0, view.level + (view.on ? step : -step)))
    },
    toggle() {
      view.on = !view.on
      yard.effect({ type: 'sound', sound: view.on ? 'dusk' : 'dawn' })
      yard.notify()
    },
    wants: () => false,
    tap: () => false,
    visit() { if (!view.on) this.toggle() },
    tile: () => ({ id: 'night', met: view.on, found: 0, total: 5 }),
  }
}
