export const rooms = ['Duck', 'Mole', 'Rabbit']
export const roofs = ['Windmill', 'Rocket', 'Party hat']
export const floors = 4

// The wrecking ball is playful, even when pressed by accident. Keep the
// whole stack until the child starts another one.
export function createClubhouse() {
  let stack = [], saved = []
  return {
    get stack() { return stack },
    get restoring() { return saved.length > 0 },
    get choices() { return stack.length < floors ? rooms : roofs },
    add(part) {
      if (!this.choices.includes(part)) return
      saved = []
      // Swap the roof in place so every ending is one tap away.
      stack[Math.min(stack.length, floors)] = part
    },
    knockDown() {
      if (!stack.length) return
      saved = stack
      stack = []
    },
    undo() {
      if (saved.length) {
        stack = saved
        saved = []
      } else stack.pop()
    },
  }
}
