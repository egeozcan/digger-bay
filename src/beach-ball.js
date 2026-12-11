import { cargoFootprints, halfFootprint } from './worksite-geometry.js'
import { inDistrict } from './outings.js'

export const ballRadius = 0.67

export function createBeachBall() {
  return { x: -1.8, z: 5.8, vx: 0, vz: 0, rollX: 0, rollZ: 0 }
}

export function rollBeachBall(ball, dt, sand, fleet, cargo) {
  const { x, z } = ball
  // Gravity draws a loose ball down a spoil heap or into a freshly dug bowl.
  const drag = Math.exp(-1.3 * dt)
  ball.vx = (ball.vx - 17 * dt * (sand.heightAt(x + 0.2, z) - sand.heightAt(x - 0.2, z))) * drag
  ball.vz = (ball.vz - 17 * dt * (sand.heightAt(x, z + 0.2) - sand.heightAt(x, z - 0.2))) * drag
  ball.x += ball.vx * dt
  ball.z += ball.vz * dt

  function bounce(body, width, back, front, speed) {
    const dx = ball.x - body.x, dz = ball.z - body.z
    if (Math.hypot(dx, dz) > Math.hypot(width, Math.max(back, front)) + ballRadius) return
    const c = Math.cos(body.yaw), s = Math.sin(body.yaw)
    const across = dx * c - dz * s, along = dx * s + dz * c
    let nx = across - Math.max(-width, Math.min(width, across))
    let nz = along - Math.max(-back, Math.min(front, along))
    const gap = Math.hypot(nx, nz)
    if (gap >= ballRadius) return
    let push = ballRadius - gap
    if (gap > 0) {
      nx /= gap
      nz /= gap
    } else {
      // A load can be set down around a resting ball. Roll out the nearest side.
      const edge = Math.min(width - Math.abs(across), front - along, back + along)
      push += edge
      if (edge === width - Math.abs(across)) nx = Math.sign(across) || 1
      else nz = edge === front - along ? 1 : -1
    }
    const normalX = c * nx + s * nz, normalZ = -s * nx + c * nz
    ball.x += normalX * push
    ball.z += normalZ * push
    const approach = speed * nz - ball.vx * normalX - ball.vz * normalZ
    if (approach > 0) {
      ball.vx += 1.45 * approach * normalX
      ball.vz += 1.45 * approach * normalZ
    }
  }

  for (const v of Object.values(fleet)) {
    const [width, length] = halfFootprint[v.type]
    bounce(v, width, length, v.type === 'dozer' ? 2.6 : length, v.speed)
  }
  for (const item of cargo) {
    if (item.carried || item.kind === 'span') continue
    const [width, length] = cargoFootprints[item.kind]
    bounce(item, width, length, length, 0)
  }
  // Keep the toy within reach of the fleet across the island, piers, and jetty.
  if (!inDistrict('free', ball.x, ball.z)) {
    const canX = inDistrict('free', ball.x, z)
    const canZ = inDistrict('free', x, ball.z)
    if (canX && !canZ) {
      ball.z = z
      ball.vz = -ball.vz * 0.5
    } else if (canZ && !canX) {
      ball.x = x
      ball.vx = -ball.vx * 0.5
    } else {
      ball.x = x
      ball.z = z
      ball.vx = -ball.vx * 0.5
      ball.vz = -ball.vz * 0.5
    }
  }
  ball.rollX += (ball.z - z) / ballRadius
  ball.rollZ -= (ball.x - x) / ballRadius
}
