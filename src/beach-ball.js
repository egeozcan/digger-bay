import { circleContact, pushToy, sphereContact } from './collisions.js'
import { goalLine, inDistrict } from './outings.js'

export const ballRadius = 0.67

export function createBeachBall() {
  return { x: -1.8, z: 5.8, vx: 0, vz: 0, height: 0, vy: 0, rollX: 0, rollZ: 0 }
}

export function rollBeachBall(ball, dt, heightAt, solids, run) {
  const { x, z } = ball
  // Integrate flight in world space. Only a rolling ball feels the slope.
  // Keep the public height relative to the surface for rendering and goals.
  const start = (ball.height > 0 ? ball.lastGround ?? heightAt(x, z) : heightAt(x, z)) + ball.height
  const flying = ball.height > 0 || ball.vy > 0
  if (!flying) {
    const drag = Math.exp(-1.3 * dt)
    ball.vx = (ball.vx - 17 * dt * (heightAt(x + 0.2, z) - heightAt(x - 0.2, z))) * drag
    ball.vz = (ball.vz - 17 * dt * (heightAt(x, z + 0.2) - heightAt(x, z - 0.2))) * drag
  }
  ball.x += ball.vx * dt
  ball.z += ball.vz * dt
  let bottom = flying ? start + dt * (ball.vy - 4.9 * dt) : heightAt(ball.x, ball.z)
  if (flying) ball.vy -= 9.8 * dt

  // The sloped mesh catches a shot, then lets it settle just inside the line.
  if (run && (run.hold || run.done) && ball.z < goalLine - 0.42) {
    ball.z = goalLine - 0.42
    ball.vz = Math.abs(ball.vz) * 0.04
    ball.vx *= 0.09
    ball.vy = Math.min(0, ball.vy)
  }

  for (const body of solids) {
    // Landing on top should never eject the ball sideways. A rising shot
    // and a descending one can both clear the same low stack of timber.
    if (bottom <= body.top && start >= body.top - 1e-7 && ball.vy <= 0 &&
        circleContact(ball.x, ball.z, 0.0001, body)) {
      bottom = body.top
      ball.vy = ball.vy < -1 ? -0.41 * ball.vy : 0
      continue
    }
    const hit = sphereContact(ball.x, bottom + ballRadius, ball.z, ballRadius, body)
    if (!hit) continue
    ball.x += hit.x * hit.depth
    ball.z += hit.z * hit.depth
    pushToy(ball, hit, body)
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
  ball.lastGround = heightAt(ball.x, ball.z)
  ball.height = flying ? Math.max(0, bottom - ball.lastGround) : 0
  if (!ball.height && ball.vy < 0) ball.vy = ball.vy < -1 ? -0.41 * ball.vy : 0
  ball.rollX += (ball.z - z) / ballRadius
  ball.rollZ -= (ball.x - x) / ballRadius
}
