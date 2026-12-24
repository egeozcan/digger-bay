export const customers = ['Tow truck', 'Cement mixer', 'Snowplow']
export const parts = {
  wheels: ['Balloon tires', 'Tracks', 'Star wheels'],
  tool: ['Bubble blower', 'Spinning brush', 'Scoop'],
  hat: ['Bunny ears', 'Crown', 'Propeller'],
}
export const slots = Object.keys(parts)

export function createGarage() {
  let index = 0, selected = {}, slot = slots[0], driving = false
  const next = () => (index + 1) % customers.length
  const missing = () => slots.find(name => !selected[name])
  return {
    get customer() { return customers[index] },
    get nextCustomer() { return customers[next()] },
    get selected() { return selected },
    get slot() { return slot },
    get driving() { return driving },
    get ready() { return !missing() },
    edit(name) {
      if (!slots.includes(name)) return
      driving = false
      slot = name
    },
    fit(part) {
      if (driving || !parts[slot].includes(part)) return
      selected[slot] = part
      slot = missing() ?? slot
    },
    drive() { driving = !missing() },
    next() {
      if (!driving) return
      index = next()
      selected = {}
      slot = slots[0]
      driving = false
    },
  }
}
