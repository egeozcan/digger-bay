// Contact positions, print widths and pitch follow the modeled undercarriages.
export const footprints = {
  excavator: { x: 1.05, z: -1.33, width: 0.74, pitch: 0.25, crawler: true },
  dozer: { x: 0.94, z: -1.04, width: 0.73, pitch: 0.25, crawler: true },
  truck: { x: 1.04, z: -1.56, width: 0.38, pitch: 0.27 },
  forklift: { x: 0.8, z: -0.99, width: 0.29, pitch: 0.21 },
  crane: { x: 1.065, z: -1.23, width: 0.43, pitch: 0.30 },
}

// Follow both wheels separately so even turning in place draws two arcs.
// Carry the unused distance into the next step regardless of the frame rate.
export function sampleTracks({ x, z, yaw, type }, contacts, pitch, stamp, offset = 0) {
  const footprint = footprints[type]
  const c = Math.cos(yaw), s = Math.sin(yaw)
  for (let i = 0; i < 2; i++) {
    const axleX = (2 * i - 1) * footprint.x
    const px = x + c * axleX + s * (footprint.z - offset)
    const pz = z - s * axleX + c * (footprint.z - offset)
    const prior = contacts[i]
    if (!prior) {
      contacts[i] = { x: px, z: pz, yaw, gap: pitch }
      continue
    }
    const dx = px - prior.x, dz = pz - prior.z
    const distance = Math.hypot(dx, dz)
    if (!distance) continue
    // Worksite setup can move a parked vehicle to an available bay.
    if (distance > 1.5) prior.gap = pitch
    else {
      const angle = Math.atan2(Math.sin(yaw - prior.yaw), Math.cos(yaw - prior.yaw))
      while (prior.gap <= distance) {
        const t = prior.gap / distance
        stamp(prior.x + dx * t, prior.z + dz * t, prior.yaw + angle * t)
        prior.gap += pitch
      }
      prior.gap -= distance
    }
    prior.x = px
    prior.z = pz
    prior.yaw = yaw
  }
}
