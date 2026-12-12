// The simulation keeps its full grid. Flat, untouched tiles can be drawn
// as a fan with the same perimeter vertices as their detailed neighbours.
// The index buffer only changes when work reaches a new tile.
export function createSandTiles(geometry, columns, rows) {
  const size = 16
  const across = Math.ceil((columns - 1) / size)
  const down = Math.ceil((rows - 1) / size)
  const detailed = new Uint8Array(across * down)
  const { index } = geometry
  let dirty = true

  function reset() {
    detailed.fill(0)
    dirty = true
  }

  // A changed normal can reach one vertex past a changed height. Include
  // both cells sharing that vertex, even at a corner between four tiles.
  function refine(col, row) {
    const left = Math.max(0, Math.floor((col - 2) / size))
    const top = Math.max(0, Math.floor((row - 2) / size))
    const right = Math.min(across - 1, Math.floor((col + 1) / size))
    const bottom = Math.min(down - 1, Math.floor((row + 1) / size))
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const i = y * across + x
        if (!detailed[i]) dirty = true
        detailed[i] = 1
      }
    }
  }

  function update() {
    if (!dirty) return
    dirty = false
    let count = 0
    function triangle(a, b, c) {
      index.array[count++] = a
      index.array[count++] = b
      index.array[count++] = c
    }
    for (let y = 0; y < down; y++) {
      for (let x = 0; x < across; x++) {
        const start = y * size * columns + x * size
        const w = Math.min(size, columns - 1 - x * size)
        const h = Math.min(size, rows - 1 - y * size)
        if (detailed[y * across + x] || w < 2 || h < 2) {
          // Match PlaneGeometry's diagonal and the heightAt interpolation.
          for (let row = 0; row < h; row++) {
            for (let col = 0; col < w; col++) {
              const i = start + row * columns + col
              triangle(i, i + columns, i + 1)
              triangle(i + columns, i + columns + 1, i + 1)
            }
          }
        } else {
          const center = start + Math.floor(h / 2) * columns + Math.floor(w / 2)
          for (let i = start; i < start + w; i++) {
            triangle(center, i + 1, i)
            triangle(center, i + h * columns, i + h * columns + 1)
          }
          for (let i = start; i < start + h * columns; i += columns) {
            triangle(center, i, i + columns)
            triangle(center, i + w + columns, i + w)
          }
        }
      }
    }
    geometry.setDrawRange(0, count)
    index.clearUpdateRanges()
    index.addUpdateRange(0, count)
    index.needsUpdate = true
  }
  return { reset, refine, update }
}
