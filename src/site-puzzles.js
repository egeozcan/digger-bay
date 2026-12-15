// Key by project and completed jobs. Several jobs share the same tool,
// sometimes even the very same job object, within a single build.
const orders = {
  sandpit: { 3: 'mould' },
  pond: { 1: 'ducks' },
  road: { 1: 'paint' },
  depot: { 1: 'bay' },
  bridge: { 1: 'span' },
  firehouse: { 2: 'flag', 5: 'bricks' },
}

const shapes = ['circle', 'square', 'triangle']
const numbers = [1, 2, 3, 4, 5]
const pools = {
  mould: shapes,
  flag: shapes,
  ducks: numbers,
  bricks: numbers,
  span: numbers,
  paint: ['red', 'blue', 'yellow'],
  bay: ['A', 'B', 'M', 'O', 'T'],
}

export function createSitePuzzles(random = Math.random) {
  const previous = new Map()
  const pick = items => items[Math.floor(random() * items.length)]

  return function puzzleFor(levelId, stage) {
    const kind = orders[levelId]?.[stage]
    if (!kind) return null

    // On replay, remembering either the old picture or its position
    // shouldn't be enough. Keep this history local to the current game.
    const last = previous.get(kind)
    const target = pick(pools[kind].filter(value => value !== last?.target))
    const slot = pick([0, 1, 2].filter(i => i !== last?.slot))
    const others = pools[kind].filter(value => value !== target)
    const first = pick(others)
    const choices = [first, pick(others.filter(value => value !== first))]
    choices.splice(slot, 0, target)
    previous.set(kind, { target, slot })
    return { kind, target, choices, missed: null, solved: false }
  }
}
