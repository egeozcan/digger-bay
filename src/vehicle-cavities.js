import { BufferAttribute } from 'three'

// Local bounds for the 48³ contact-shading volumes baked from the rigid assemblies.
const frames = {
  'excavator/crawler undercarriage': [0, -1.61300, -0.15100, -2.03127, 3.22600, 1.54100, 4.06255],
  'excavator/slewing house': [1, -1.49000, -0.19500, -1.78300, 2.92900, 2.65000, 3.39300],
  'excavator/cab': [2, -0.76500, -0.25000, -0.96300, 1.53000, 2.13300, 1.89850],
  'excavator/main boom': [3, -0.49500, -0.43903, -0.40500, 0.99000, 1.30953, 3.42634],
  'excavator/dipper arm': [4, -0.48500, -0.48891, -0.62270, 0.97000, 0.99791, 3.64014],
  'excavator/digging bucket': [5, -0.80250, -1.08179, -0.72858, 1.60500, 1.46393, 1.94386],
  'truck/truck frame': [6, -1.45000, 0.03500, -2.57600, 2.90000, 1.45302, 4.99600],
  'truck/truck cab and bonnet': [7, -1.40500, 0.61500, -0.14334, 2.81000, 2.40000, 2.80534],
  'truck/tipping bed': [8, -1.41750, -0.38803, -0.47000, 2.83500, 1.90402, 3.69000],
  'truck/gravity tailgate': [9, -1.25000, -1.10000, -0.45500, 2.50000, 1.37848, 0.88000],
  'truck/cab': [10, -1.16000, -0.25000, -0.78800, 2.32000, 1.84300, 1.54850],
  'dozer/dozer body': [11, -1.44000, 0.67500, -1.68390, 2.88000, 2.55000, 3.44640],
  'dozer/dozer undercarriage': [12, -1.49800, -0.15100, -1.71127, 2.99600, 1.34400, 3.42255],
  'dozer/curved grading blade': [13, -1.82950, -0.67602, -0.72401, 3.65900, 2.00202, 1.38316],
  'dozer/cab': [14, -0.97500, -0.25000, -0.86300, 1.95000, 1.92300, 1.69850],
  'forklift/forklift counterweight and undercarriage': [15, -1.15000, 0.19000, -1.99500, 2.30000, 2.97500, 3.38500],
  'forklift/forklift mast': [16, -0.96000, -0.00500, 0.68000, 1.92000, 3.09000, 0.88000],
  'forklift/inner lift rails and piston': [17, -0.74500, 0.10500, 0.75075, 1.49000, 2.70000, 0.88000],
  'forklift/fork carriage': [18, -0.87500, -0.13000, 1.04000, 1.75000, 1.50500, 1.99300],
  'crane/rough terrain crane carrier': [19, -1.47000, 0.39500, -2.28550, 2.94000, 1.22500, 4.57100],
  'crane/crane slewing house': [20, -1.31954, -0.17500, -1.72100, 2.56704, 2.34000, 3.15100],
  'crane/cab': [21, -0.72500, -0.25000, -0.89300, 1.45000, 1.93300, 1.75850],
  'crane/telescoping crane boom': [22, -0.59000, -0.56259, -0.54970, 1.18000, 1.20558, 3.63470],
  'crane/hoist winch drum': [23, -0.60300, -0.44000, -0.44000, 1.20600, 0.88000, 0.88000],
}

// A normal offset samples the air just outside the surface. All coordinates
// are in the assembly's own frame, including after the bed or boom rotates.
export function setCavityCoordinates(geometry, vehicle, assembly) {
  const frame = frames[vehicle + '/' + assembly]
  if (!frame) return
  const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal')
  const coords = new Uint16Array(p.count * 4)
  for (let i = 0; i < p.count; i++) {
    for (let axis = 0; axis < 3; axis++) {
      const t = (p.getComponent(i, axis) - frame[1 + axis]) / frame[4 + axis]
        + n.getComponent(i, axis) * 0.60 / 47
      coords[i * 4 + axis] = Math.round(Math.max(0, Math.min(1, t)) * 65535)
    }
    coords[i * 4 + 3] = Math.round((frame[0] + 1) * 65535 / 32)
  }
  geometry.setAttribute('cavityCoord', new BufferAttribute(coords, 4, true))
}
