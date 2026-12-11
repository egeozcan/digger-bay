import { MathUtils } from 'three'
import { bellPad, followerStart, goalLine, kickContact, strikeContact } from './outings.js'

const { smoothstep, lerp } = MathUtils

// The turntable is 4 cm behind the crawler centre. Its arm works in a
// vertical plane 38 cm to the side. Aim the plane at the point of contact.
function aimBucket(v, target) {
  const x = target.x - v.x + 0.04 * Math.sin(v.yaw)
  const z = target.z - v.z + 0.04 * Math.cos(v.yaw)
  const reach = Math.sqrt(Math.max(0, x * x + z * z - 0.38 ** 2))
  const delta = Math.atan2(x, z) - v.yaw - Math.atan2(0.38, reach)
  return { toolReach: reach, toolYaw: Math.atan2(Math.sin(delta), Math.cos(delta)) }
}

// For machines without a boom, roll forward until the bumper, blade or
// fork tips reach the near side of the ball. Reversing restores the stance.
const fronts = { truck: 2.45, dozer: 2.51, forklift: 2.75, crane: 1.99 }
export function outingPose(run, v) {
  if (run?.shot) {
    const t = run.shot.age
    const progress = Math.min(1, t / (2 * kickContact))
    if (v.type === 'excavator') {
      return { phase: 'kick', progress, ...aimBucket(v, run.shot) }
    }
    const lunge = smoothstep(t, 0.12, kickContact + 0.14)
    const returnTrip = smoothstep(t, kickContact + 0.16, 1.21)
    const travel = (4.12 - 0.67 - fronts[v.type]) / smoothstep(kickContact, 0.12, kickContact + 0.14)
    return { phase: 'kick', progress, forward: travel * (lunge - returnTrip) }
  }
  if (run?.id === 'bridge' && v.type === 'excavator' && run.ready) {
    return { phase: 'park', toolYaw: -1.38 * smoothstep(run.elapsed, 0, 0.85) }
  }
  if (run?.id === 'sandpit' && v.type === 'excavator' &&
      (run.hold ? run.useBucket : run.guided && !run.approach && run.ready)) {
    const progress = run.hold ? Math.min(1, run.actionTime / (2 * strikeContact)) : 0
    return { phase: 'strike', progress, ...aimBucket(v, bellPad) }
  }
}

// A fixed bearing at each attraction keeps the action and its consequence
// in the same frame. Width is the minimum horizontal span on a tall screen.
export function outingView(run, v, aspect) {
  if (!run?.arrived) return null
  const portrait = aspect < 0.88
  const view = (x, y, z, heading, width, radius, pitch) => ({
    x, y, z, heading, width, radius, pitch, attraction: true,
  })
  const { id, ready, done } = run
  if (id === 'free' && v.z < -11) {
    const shot = run.shot?.hit || run.hold || done
    const towardGoal = shot ? 0.68 : 0.42
    const x = lerp(v.x, 0, towardGoal)
    const heading = Math.PI + (portrait ? 0.24 : 0.82) + Math.atan2(v.x, 14)
    return view(x, 0.9, lerp(v.z, goalLine, towardGoal), heading, portrait ? 10 : 16, 16.8, portrait ? 0.78 : 0.49)
  }
  if (id === 'road' && !done) {
    return view(v.x + 2.3 * Math.sin(v.yaw), 0.85, v.z + 2.3 * Math.cos(v.yaw), v.yaw + 0.22, 8, 16, 0.51)
  }
  const pickingUp = run.autoIn > 0 && run.followers.length
  if (!pickingUp && !ready && !done && !run.hold) {
    if (run.followers.length) {
      // Keep the train in view while heading to the next pickup.
      const offset = run.followers.length * 0.95
      return view(v.x - offset * Math.sin(v.yaw), 0.6, v.z - offset * Math.cos(v.yaw),
        v.yaw + 0.42, 9.5, 16, 0.74)
    }
    return null
  }
  if (id === 'sandpit') return view(-23.6, 2.4, 3.5, -0.69, 11.5, 14.45, 0.29)
  // Look over the parked boom so all three prizes stay tappable.
  if (id === 'bridge' && done) return view(0, 0.65, 20.7, 0, 11.6, 10.6, 0.61)
  if (id === 'bridge') return view(0, 1.7, 20.25, 0.12, 17.6, 15.4, 0.55)
  if (id === 'road') return view(0, 1.25, -17, 2.62, 10.5, 13, 0.34)
  const stop = pickingUp ? run.previousTarget : run.target
  if (!pickingUp && id === 'pond' && run.step === 3) return view(5.15, 0.48, 21.2, 0.24, 8.2, 10.1, 0.38)
  if (!pickingUp && id === 'depot' && run.step === 2) return view(8.6, 1.36, 19.45, 0.23, 18.5, 16.8, 0.5)
  if (id === 'pond' || id === 'depot') {
    const p = followerStart(id, stop)
    return view(lerp(v.x, p.x, 0.6), 0.64, lerp(v.z, p.z, 0.6), 2.98, 9, 11.8, 0.56)
  }
  return null
}
