import * as THREE from 'three'
import { night } from './night-light.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

// These are data maps. Enamel stores finish variation, lost pigment and fine
// pitting. Scoured steel stores directional relief, roughness and mill scale.
const cabReflection = { value: null }, cavityMap = { value: null }, contactMap = { value: null }
const workSurfaces = { value: null }, workSurfacesReady = { value: false }
const enamelMap = { value: null }, steelMap = { value: null }, wearMap = { value: null }, tireMold = { value: null }
const cavityReady = { value: false }

const enamel = `
  float side = 1.0 - abs(n.y);
  vec3 b = abs(panel.xyz * 2.0 - 1.0);
  float nearEdge = max(min(b.x, b.y), min(b.z, max(b.x, b.y)));
  float corner = smoothstep(0.73, 1.0, nearEdge);
  float lower = 1.0 - smoothstep(0.0, 0.19, detailUv.x);
  float broadPanel = smoothstep(0.08, 0.30, detailUv.x + detailUv.y);
  vec3 scars = projected(wearMap, p * 0.82, blend);
  float exposed = panel.w;
  float collision = (1.0 - smoothstep(0.26, 0.82, panel.y)) * exposed;
  float abrasion = scars.r + corner * (0.25 + 0.28 * exposed + 0.23 * collision) + collision * 0.17;
  #ifdef DUMP_WALL
    // A loader rarely strikes the two ends of the bed with equal force.
    float endStrike = mix(0.05, 0.31, step(0.0, finishPoint.x));
    abrasion -= endStrike * smoothstep(0.21, 0.93, panel.z) + 0.09;
  #endif
  float chip = smoothstep(1.02, 1.18, abrasion);
  float primer = smoothstep(0.92, 1.07, abrasion);
  vec3 undercoat = mix(vec3(0.126, 0.071, 0.033), vec3(0.23, 0.22, 0.18), scars.b);
  color *= 0.73 + coat.r * 0.34;
  color = mix(color, undercoat, primer * 0.76);
  color = mix(color, mix(vec3(0.11, 0.094, 0.075), vec3(0.38, 0.37, 0.32), coat.b), chip);
  metal = mix(0.045, 0.76, chip);
  glossRoughness = mix(0.27 + coat.r * 0.24, 0.40, chip);
  float runoff = texture2D(wearMap, vec2((p.x + p.z) * 0.94, p.y * 0.72)).g;
  float streak = smoothstep(0.48, 0.90, runoff) * side * broadPanel;
  float seam = lower * side * (0.25 + 0.75 * scars.b);
  color *= 1.0 - 0.26 * streak - 0.24 * seam;
  dust = (0.028 + 0.21 * max(0.0, n.y) + 0.32 * seam) * (0.15 + 0.85 * coat.r);
  // A glancing impact drags paint sideways off the projecting lower lip.
  float drag = texture2D(steelMap, vec2((p.x + p.z) * 0.38, p.y * 1.9)).r;
  float scrape = collision * side * smoothstep(0.72, 0.94, drag + scars.r * 0.28) * corner;
  color = mix(color, vec3(0.34, 0.33, 0.29), scrape);
  metal = mix(metal, 0.76, scrape);
  height = 0.0007 * coat.b - 0.0025 * primer - 0.0016 * chip;
`

const metal = `
  vec3 steel = projected(steelMap, p * 1.7, blend);
  color *= 0.73 + 0.40 * steel.b;
  glossRoughness = 0.26 + 0.29 * steel.g;
  metal = 0.77;
  dust = 0.028 + 0.11 * coat.r;
  height = 0.0013 * steel.r;
`

// Contact is evaluated in the tool's rest frame. The pattern stays fixed as
// the bucket curls, the forks lift, the bed tips and the track shoes travel.
const contactMasks = {
  bucket: `max(smoothstep(-0.2, 0.93, finishPoint.z),
    0.66 * (1.0 - smoothstep(-0.85, -0.46, finishPoint.y)))`,
  bed: `(1.0 - 0.86 * smoothstep(0.54, 1.02, abs(finishPoint.x))) *
    (1.0 - 0.56 * smoothstep(1.94, 2.62, finishPoint.z))`,
  fork: `0.15 + 0.85 * smoothstep(1.31, 2.65, finishPoint.z) * (0.45 + 0.55 * max(0.0, n.y))`,
  blade: `smoothstep(0.02, 0.55, n.z) * (1.0 - smoothstep(-0.33, 0.47,
    finishPoint.y - 0.27 * exp(-2.2 * pow(abs(finishPoint.x + 0.47), 2.0))
                  - 0.19 * exp(-8.0 * pow(abs(finishPoint.x - 0.8), 2.0))))`,
  shoe: `(0.24 + 0.76 * smoothstep(0.012, 0.046, finishPoint.y)) *
    (0.40 + 0.60 * max(0.0, n.y)) * (0.40 + 0.77 * scars.r)`,
  rail: `max(0.0, n.y * 0.78 - n.x * sign(finishPoint.x) * 0.30) * (0.57 + 0.59 * scars.r)`,
  lip: `0.52 + 0.42 * (1.0 - smoothstep(-0.49, -0.34, finishPoint.y))`,
}
function tool(kind) {
  return `
    // The finer grinding marks and the broader polished lanes share a direction.
    vec3 steel = projected(steelMap, p, blend);
    vec3 scars = projected(wearMap, p * 1.15, blend);
    float lane = texture2D(steelMap, vec2((p.y + p.z) * 0.23, p.x * 0.89 + p.y * 0.04)).r;
    float contact = ${contactMasks[kind]};
    float rubbed = smoothstep(0.16, 0.85, contact + (lane - 0.5) * 0.68 + (scars.r - 0.32) * 0.38);
    ${kind === 'blade' || kind === 'rail' ? '' : 'color = mix(color * 0.78, vec3(0.122, 0.093, 0.075), 0.36 + scars.b * 0.18);'}
    color *= 0.76 + 0.42 * steel.b;
    color = mix(color, vec3(0.52, 0.52, 0.49) * (0.70 + 0.43 * steel.r), rubbed);
    metal = mix(${kind === 'blade' || kind === 'rail' ? '0.05' : '0.49'}, 0.79, rubbed);
    glossRoughness = mix(0.58, 0.25, rubbed) + (steel.g - 0.5) * 0.25;
    dust = (1.0 - rubbed) * (0.045 + 0.31 * scars.b) + 0.007;
    ${kind === 'blade' || kind === 'lip' ? `
      // Fine embedded grit diffuses the reflection from the rolled apron.
      color = mix(color, vec3(0.59, 0.58, 0.54) * (0.78 + 0.30 * steel.r), rubbed * 0.77);
      metal = mix(metal, 0.59, rubbed);
      glossRoughness = mix(glossRoughness, 0.40 + 0.12 * steel.g, rubbed);
    ` : ''}
    ${kind === 'shoe' ? `
      // Dirt packs behind a grouser; the middle of its crown gets wiped clean.
      float pocket = (1.0 - smoothstep(0.02, 0.065, abs(finishPoint.z + 0.035))) *
        (1.0 - smoothstep(0.018, 0.041, finishPoint.y));
      float trackPolish = rubbed * smoothstep(0.18, 0.73, steel.b + (tileOffset.y - 0.5) * 0.36);
      color = mix(color * 0.58, vec3(0.34, 0.34, 0.32), trackPolish * 0.57);
      glossRoughness = mix(0.68, 0.41, trackPolish) + (steel.g - 0.5) * 0.11;
      dust += pocket * (0.19 + 0.32 * scars.b);
      color *= 1.0 - 0.30 * pocket;
    ` : ''}
    height = mix(0.0019 * coat.b, 0.0011 * steel.r, rubbed);
    ${kind === 'blade' || kind === 'bucket' ? `
      ${kind === 'blade' ? `
        vec2 faceUv = clamp((finishPoint.xy + vec2(1.50, 0.435)) / vec2(3.0, 1.09), 0.002, 0.998);
        faceUv.y = 0.5 + 0.5 * faceUv.y;
        float margin = finishPoint.y + 0.16 * (scars.b - 0.45) + 0.12 * sin(finishPoint.x * 2.8);
        float face = smoothstep(0.27, 0.63, n.z) * (1.0 - smoothstep(0.42, 0.74, margin));
      ` : `
        vec2 faceUv = clamp((finishPoint.zy + vec2(0.54, 0.89)) / vec2(1.35, 1.04), 0.002, 0.998);
        if (finishPoint.x < 0.0) faceUv = faceUv * 0.84 + vec2(0.12, 0.02);
        faceUv *= 0.5;
        float face = smoothstep(0.42, 0.54, abs(finishPoint.x)) * abs(n.x);
        face *= 1.0 - 0.67 * smoothstep(0.565, 0.598, abs(finishPoint.x));
      `}
      // Register metalness, relief and roughness to the actual color boundaries
      // between the silvery scour, darker patina and warm adhering soil.
      vec3 albedo = texture2D(workSurfaces, faceUv).rgb;
      float chroma = (albedo.r - albedo.b) / max(albedo.r, 0.025);
      float earth = smoothstep(0.24, 0.61, chroma);
      float silver = smoothstep(0.065, 0.33, albedo.g) * (1.0 - earth);
      vec3 iron = vec3(0.092, 0.096, 0.10) + albedo * 1.06 + silver * 0.105;
      face *= float(workSurfacesReady);
      color = mix(color, mix(iron, albedo * 1.18 + vec3(0.026, 0.019, 0.012), earth), face);
      metal = mix(metal, (0.28 + 0.43 * silver) * (1.0 - earth), face);
      glossRoughness = mix(glossRoughness, mix(0.63 - 0.40 * silver, 0.94, earth), face);
      dust *= 1.0 - face;
      height += face * (0.010 * earth * (0.34 + albedo.r) - 0.0012 * silver);
    ` : ''}
    ${kind === 'bucket' ? `
      // The shell is fillet welded to the side plates; three external runners
      // protect its curved back. Their toes retain soil while the crowns polish.
      float x = abs(finishPoint.x);
      float liner = abs(x - 0.483);
      float runner = abs(abs(mod(x + 0.18, 0.36) - 0.18) - 0.056);
      float back = max(-n.z, -n.y) * (1.0 - smoothstep(0.21, 0.32, finishPoint.z));
      float gap = mix(liner, min(liner, runner), smoothstep(0.38, 0.78, back));
      float along = finishPoint.z - 0.8 * finishPoint.y;
      float joined = (1.0 - abs(n.x)) * (1.0 - smoothstep(0.58, 0.73, finishPoint.z));
      float polish = 0.28 + 0.53 * rubbed;
      ${weldRelief}
      dust += joined * (toe - crown) * (0.18 + coat.r * 0.2);
    ` : ''}
    ${kind === 'blade' ? `
      float gap = abs(abs(finishPoint.x) - 1.434);
      float along = finishPoint.y - finishPoint.z * 0.4;
      float joined = smoothstep(0.4, 0.83, n.z) * smoothstep(-0.4, -0.31, finishPoint.y);
      float polish = 0.18 + 0.64 * rubbed;
      ${weldRelief}
    ` : ''}
  `
}

// A raised weld crown with a short darker toe on either side. Filter the
// overlapping puddles to a continuous bead when viewed from the chase camera.
const weldRelief = `
  float crown = 1.0 - smoothstep(0.001, 0.012, gap);
  float toe = 1.0 - smoothstep(0.011, 0.026, gap);
  float travel = along * 71.0 + gap * 46.0;
  float ripple = cos(6.2831853 * travel) * (1.0 - smoothstep(0.22, 0.7, fwidth(travel)));
  color *= 1.0 - joined * toe * (0.25 - 0.17 * crown);
  float bright = joined * crown * polish;
  color = mix(color, vec3(0.38, 0.37, 0.33), bright);
  metal = mix(metal, 0.77, bright);
  glossRoughness = mix(glossRoughness, 0.33, bright);
  height += joined * crown * (0.0065 + 0.0015 * ripple);
`

const dumpWall = `
  float inside = smoothstep(0.25, 0.85, -n.x * sign(finishPoint.x));
  float y = finishPoint.y, z = finishPoint.z;
  float slide = texture2D(steelMap, vec2(z * 0.28, y * 1.5)).r;
  float rubbed = inside * (1.0 - smoothstep(0.09, 0.74, y)) *
    smoothstep(0.32, 0.85, slide + 0.32 * scars.r);
  color = mix(color, vec3(0.33, 0.30, 0.24), rubbed);
  metal = mix(metal, 0.76, rubbed);
  // Rolled soil lodges along the foot of the wall and the welds at its ribs.
  float ribZ = z - (y - 0.14) * 0.26;
  float ribCenter = abs(mod(ribZ - 0.20 + 0.305, 0.61) - 0.305);
  float proud = smoothstep(1.184, 1.22, abs(finishPoint.x));
  float gap = abs(ribCenter - 0.083);
  float along = y;
  float joined = (1.0 - inside) * (1.0 - proud) * step(0.08, ribZ) * step(ribZ, 2.17)
    * smoothstep(0.135, 0.16, y) * (1.0 - smoothstep(0.765, 0.80, y));
  float polish = 0.13 + 0.33 * scars.b;
  ${weldRelief}
  dust += joined * (toe - crown) * 0.22 + 0.29 * inside * lower * (0.3 + scars.b * 0.7);
  // Both the recessed sheet and the ribs sample the gouge in bed coordinates.
  vec2 wallUv = clamp((vec2(z, y) + vec2(0.235, 0.03)) / vec2(3.1, 1.32), 0.002, 0.998);
  vec3 swipe = texture2D(contactMap, (wallUv + vec2(step(0.0, finishPoint.x), 1.0)) * 0.5).rgb;
  float outer = (1.0 - inside) * abs(n.x);
  float peel = outer * min(1.0, swipe.b * (0.48 + 1.7 * proud));
  float flake = smoothstep(0.08, 0.53, scars.r + 0.65 * swipe.r);
  float cut = outer * min(1.0, swipe.r * (0.47 + 1.8 * proud) + swipe.b * proud * 0.28) * flake;
  color = mix(color, vec3(0.17, 0.10, 0.049), peel);
  color = mix(color, vec3(0.42, 0.39, 0.33), cut);
  metal = mix(metal, 0.78, cut);
  glossRoughness = mix(glossRoughness, 0.39, cut);
  dust += swipe.g * outer * 0.44;
`

const hub = `
  float r = length(detailUv);
  float angle = floor(atan(detailUv.y, detailUv.x) / 1.0472 + 0.5) * 1.0472;
  float stud = length(detailUv - 0.39 * vec2(cos(angle), sin(angle)));
  float socket = exp(-12.0 * abs(r - 0.305)) + 0.85 * exp(-26.0 * abs(stud - 0.066));
  float flange = exp(-33.0 * abs(r - 0.49));
  float grit = texture2D(wearMap, detailUv * 0.73 + tileOffset).r;
  bool painted = max(color.r, color.g) > 0.41;
  if (painted) {
    color *= vec3(0.77, 0.74, 0.69) * (0.9 + 0.18 * coat.r);
    float nick = smoothstep(0.67, 1.01, flange * 0.58 + grit);
    color = mix(color, vec3(0.21, 0.17, 0.12), nick);
    metal = mix(0.07, 0.71, nick);
  } else {
    color *= 0.82 + 0.32 * coat.b;
    metal = 0.69;
  }
  color *= 1.0 - 0.36 * min(1.0, socket);
  dust = (0.03 + 0.32 * socket + 0.17 * flange) * (0.33 + 0.66 * grit);
  glossRoughness = 0.33 + 0.20 * coat.r;
  height = -0.0032 * flange - 0.0023 * socket + 0.0012 * coat.b;
`

const bearing = `
  float r = length(detailUv);
  float seal = exp(-16.0 * abs(r - 0.39)) + 0.65 * exp(-23.0 * abs(r - 0.73));
  float grease = min(1.0, seal * (0.53 + coat.b * 1.1));
  float ring = 1.0 - smoothstep(0.017, 0.045, abs(r - 0.89));
  color = mix(color * (0.73 + coat.b * 0.31), vec3(0.039, 0.031, 0.021), grease * 0.79);
  color = mix(color, vec3(0.33, 0.34, 0.32), ring * 0.40);
  metal = 0.65 * (1.0 - grease);
  glossRoughness = mix(0.39, 0.16, grease);
  dust = (0.04 + 0.20 * (1.0 - grease)) * coat.r;
  height = coat.b * 0.0009 - seal * 0.0017;
`

const lens = `
  vec2 cells = detailUv * vec2(12.0, 5.0);
  vec2 flutes = abs(fract(cells) - 0.5) * 2.0;
  float filterWidth = max(fwidth(cells.x), fwidth(cells.y));
  float prism = mix(0.5, max(flutes.x, flutes.y), 1.0 - smoothstep(0.35, 1.1, filterWidth));
  float rim = min(min(detailUv.x, 1.0 - detailUv.x), min(detailUv.y, 1.0 - detailUv.y));
  vec2 center = detailUv * 2.0 - 1.0;
  float dish = length(center);
  float facets = 0.5 + 0.5 * cos(atan(center.y, center.x) * 8.0 + dish * 9.0);
  float backing = 0.29 + 0.32 * facets + 0.65 * exp(-15.0 * abs(dish - 0.67)) + 0.64 * exp(-5.0 * dish);
  color *= backing * (0.74 + 0.38 * prism) * (0.60 + 0.40 * smoothstep(0.012, 0.07, rim));
  glossRoughness = 0.11 + 0.09 * prism;
  metal = 0.19;
  height = prism * 0.0017;
`

const casting = `
  // Sand-cast counterweights retain pebbled paint in the pits even where an
  // impact has rubbed the high spots down to the primer.
  vec3 pits = projected(steelMap, p * 3.8, blend);
  float tooth = smoothstep(0.20, 0.53, pits.b);
  glossRoughness = mix(0.55 + 0.15 * pits.g, 0.41, chip);
  color *= 0.93 + 0.095 * tooth;
  height += (tooth * 0.0010 + pits.b * 0.00055) * (1.0 - 0.68 * chip);
  dust += 0.050 * (1.0 - tooth) * (0.32 + 0.68 * collision);
  float around = atan(panel.z - 0.5, panel.x - 0.5) / 6.2831853 + 0.5;
  vec3 swipe = texture2D(contactMap, (clamp(vec2(around, panel.y), 0.002, 0.998) +
    vec2(step(0.5, panel.x), 0.0)) * 0.5).rgb;
  color = mix(color, undercoat, swipe.b * side);
  color = mix(color, vec3(0.35, 0.34, 0.30), swipe.r * side);
  metal = mix(metal, 0.78, swipe.r * side);
  dust += 0.30 * swipe.g * side;
`

const deck = `
  // Two crossing rows of rolled lozenges. Smooth away the relief before the
  // lozenges become subpixel, keeping the walkway stable in the chase view.
  vec2 grid = vec2(p.x + p.z, p.z - p.x) * 11.0;
  vec2 a = abs(fract(grid) - 0.5), b = abs(fract(grid + 0.5) - 0.5);
  float d = min(a.x * 2.45 + a.y * 10.0, b.y * 2.45 + b.x * 10.0);
  float aa = max(fwidth(d), 0.025);
  float lozenge = (1.0 - smoothstep(0.78 - aa, 0.90 + aa, d)) * smoothstep(0.5, 0.91, n.y);
  float contact = lozenge * (0.37 + 0.56 * coat.r);
  color *= 0.72 + 0.32 * coat.b;
  color = mix(color, vec3(0.37, 0.36, 0.32), contact);
  metal = 0.45 + 0.36 * lozenge;
  glossRoughness = 0.63 - 0.29 * contact;
  dust = (1.0 - lozenge) * (0.09 + 0.20 * coat.r);
  height = lozenge * 0.005 + coat.b * 0.001;
`

const chrome = `
  float gland = exp(-24.0 * abs(detailUv.y - 0.12));
  float oldStroke = exp(-110.0 * abs(detailUv.y - 0.63));
  float oil = (0.74 * gland + 0.45 * oldStroke) * (0.69 + 0.32 * coat.r);
  color = mix(vec3(0.77, 0.79, 0.79), vec3(0.25, 0.18, 0.10), oil);
  metal = 0.96 - 0.38 * oil;
  glossRoughness = 0.105 + 0.045 * coat.b + 0.10 * oil;
`

const bottle = `
  float belt = abs(abs(finishPoint.x) - 0.33);
  float halo = exp(-33.0 * belt);
  float weld = exp(-240.0 * abs(finishPoint.x));
  float underside = 1.0 - smoothstep(-0.2, 0.65, n.y);
  float rub = halo * smoothstep(0.24, 0.78, coat.b);
  color *= 0.83 + coat.r * 0.18;
  color = mix(color, vec3(0.24, 0.21, 0.16), rub * 0.85 + weld * 0.26);
  metal = 0.06 + rub * 0.64;
  glossRoughness = 0.29 + coat.r * 0.14;
  dust = 0.03 + 0.13 * underside * coat.r + halo * 0.16;
  height = weld * 0.0025 + coat.b * 0.0007;
`

const rope = `
  // Rope-scale axial distance is passed from the vertex stage for the paying-out lines.
  float lay = detailUv.x * 6.0 - ropeLength * 21.0;
  float wire = 0.5 + 0.5 * cos(lay * 6.2831853);
  wire = mix(wire, 0.5, smoothstep(0.20, 0.8, fwidth(lay)));
  color = mix(vec3(0.064, 0.058, 0.046), vec3(0.27, 0.28, 0.26), wire * (0.69 + 0.31 * coat.b));
  metal = mix(0.43, 0.82, wire);
  glossRoughness = 0.51 - 0.20 * wire;
  height = wire * 0.0017;
`

const slide = `
  // Replaceable pads at the lower corners wipe narrow paths in the enamel.
  float sidePad = abs(panel.y - 0.115);
  float bottomPad = abs(abs(panel.x - 0.5) - 0.31);
  float face = abs(n.x);
  float d = mix(bottomPad, sidePad, face);
  float lane = 1.0 - smoothstep(0.044, 0.067, d + (coat.b - 0.5) * 0.016);
  float stroke = (1.0 - smoothstep(0.85, 0.965, panel.z)) * max(face, max(-n.y, 0.0));
  float wiped = lane * stroke;
  float grease = stroke * exp(-95.0 * abs(d - 0.065)) * (0.38 + 0.50 * coat.r);
  color *= 0.97 + 0.05 * coat.r;
  color = mix(color, vec3(0.40, 0.37, 0.28), wiped * (0.37 + 0.40 * coat.b));
  color = mix(color, vec3(0.085, 0.071, 0.045), grease * 0.66);
  glossRoughness = mix(0.42 + coat.r * 0.05, 0.23, max(wiped, grease));
  metal = 0.055 + 0.51 * wiped;
  dust = (1.0 - wiped) * coat.r * (0.035 + 0.08 * max(n.y, 0.0));
  height = (1.0 - wiped) * coat.b * 0.0004;
`

const rubber = `
  color *= 0.79 + 0.25 * coat.b;
  dust = 0.018 + 0.09 * coat.r;
  glossRoughness = 0.77 + 0.15 * coat.r;
  height = coat.b * 0.0010;
`
const tire = `
  float radius = length(detailUv);
  float sidewall = smoothstep(0.5, 0.92, abs(n.x));
  float crown = smoothstep(0.93, 1.04, radius) *
    max(0.0, dot(n.yz, detailUv / max(radius, 0.001)));
  float shoulder = smoothstep(0.80, 0.97, radius);
  float mold = texture2D(tireMold, detailUv * 0.5 + 0.5).r * sidewall;
  float valley = shoulder * (1.0 - crown);
  float embeddedDirt = texture2D(wearMap, detailUv * 0.73 + tileOffset).r;
  float bead = exp(-23.0 * abs(radius - 0.64));
  color = mix(color * (0.69 + coat.b * 0.24), vec3(0.057, 0.061, 0.059), mold * 0.63);
  dust = (0.016 + 0.28 * valley + 0.16 * bead + 0.075 * sidewall * shoulder) *
    (0.20 + 0.43 * coat.r + (0.47 + tileOffset.x * 0.98) * embeddedDirt);
  glossRoughness = 0.83 - 0.17 * crown - 0.10 * mold;
  height = 0.0008 * coat.b + 0.0018 * mold;
  // Turn the atlas with the wheel and face the embossing out on both sides.
  vec2 wheelUv = vec2(-sign(n.x) * detailUv.y, detailUv.x) * 0.5 + 0.5;
  // The upper quadrant carries an earthmover size code. Use the clean cheek
  // there on smaller tires, preserving their own molded lettering.
  float wheelRadius = length(finishPoint.yz) / max(radius, 0.01);
  vec2 tireUv = clamp(wheelUv, 0.002, 0.998);
  vec3 skin = texture2D(workSurfaces, (tireUv + vec2(1.0, 0.0)) * 0.5).rgb;
  float stamp = smoothstep(0.58, 0.65, radius) * (1.0 - smoothstep(0.91, 1.0, radius)) * sidewall;
  stamp *= mix(1.0 - smoothstep(0.66, 0.76, wheelUv.y), 1.0, step(0.56, wheelRadius));
  stamp *= float(workSurfacesReady);
  color = mix(color, vec3(0.006) + skin * 0.61, stamp);
  glossRoughness = mix(glossRoughness, 0.66 + 0.19 * smoothstep(0.015, 0.12, skin.g), stamp);
  dust *= 1.0 - 0.60 * stamp;
  height = mix(height, 0.010 * skin.g + 0.0004 * coat.b, stamp);
`
const glass = `
  vec2 pane = mod(detailUv, 2.0);
  vec2 rim = min(pane, 1.0 - pane);
  float gasket = 1.0 - smoothstep(0.012, 0.070, min(rim.x, rim.y) + (coat.r - 0.5) * 0.026);
  // The parked wiper sweeps an annulus, leaving a dusty crescent at the corners.
  vec2 sweep = (pane - vec2(0.13, 0.04)) * vec2(1.0, 0.86);
  float wiped = smoothstep(0.21, 0.24, length(sweep)) * (1.0 - smoothstep(0.80, 0.83, length(sweep))) *
    smoothstep(0.05, 0.16, sweep.y) * abs(n.z);
  dust = (0.045 + 0.11 * coat.r) * (1.0 - 0.87 * wiped) + gasket * (0.12 + coat.r * 0.25);
  color = mix(vec3(0.055, 0.15, 0.16), vec3(0.017, 0.064, 0.073), smoothstep(0.77, 1.0, pane.y));
  metal = 0.08;
  glossRoughness = 0.065 + 0.15 * dust;
`

const varying = `
  varying vec3 finishPoint;
  varying vec3 finishNormal;
  varying vec2 detailUv;
  varying vec2 tileOffset;
  #ifdef WIRE_ROPE
    varying float ropeLength;
  #endif
  varying vec4 cavity;
  #ifdef CAB_REFLECTION
    varying vec3 localView;
  #endif
  #ifdef PANEL_WEAR
    varying vec4 panel;
  #endif
`

// Triplanar projection uses dimensions in model units and needs no UV seams.
function finish(name, treatment, defines = {}, options = {}) {
  const material = new THREE.MeshStandardMaterial({ name, vertexColors: true, ...options })
  Object.assign(material.defines, defines)
  material.userData.cavityShading = true
  material.defaultAttributeValues = { cavityCoord: [0, 0, 0, 0], grimeOffset: [0, 0] }
  material.customProgramCacheKey = () => name
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { enamelMap, steelMap, wearMap, tireMold, cabReflection, cavityMap, cavityReady, contactMap, workSurfaces, workSurfacesReady, night })
    shader.vertexShader = varying + `
      attribute vec4 cavityCoord;
      attribute vec2 grimeOffset;
      #ifdef PANEL_WEAR
        attribute vec4 panelCoords;
      #endif
    ` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      finishPoint = position;
      cavity = cavityCoord;
      #ifdef PANEL_WEAR
        panel = panelCoords;
      #endif
      finishNormal = normal;
      detailUv = uv;
      #ifdef WIRE_ROPE
        ropeLength = position.y * length(modelMatrix[1].xyz);
      #endif
      #ifdef CAB_REFLECTION
        localView = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz - position;
      #endif
      tileOffset = grimeOffset;
      #ifdef USE_INSTANCING
        tileOffset = fract(float(gl_InstanceID) * vec2(0.618, 0.754));
      #endif
    `)
    if (name === 'blade') {
      // Interpolate the forming radius of the rolled steel between the profile's sections.
      shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float face = smoothstep(0.53, 0.86, normal.z) * (1.0 - abs(normal.x));
        float slope = mix(0.98, -0.52, smoothstep(-0.38, 0.79, position.y));
        objectNormal = normalize(mix(objectNormal, normalize(vec3(0.0, slope, 1.0)), face));
      `)
    }
    shader.fragmentShader = varying + `
      uniform sampler2D enamelMap, steelMap, wearMap, tireMold, cabReflection, cavityMap, contactMap, workSurfaces;
      uniform bool cavityReady, workSurfacesReady;
      uniform float night;
      float cavitySlice(vec2 xy, float z, vec2 brick) {
        vec2 slice = brick + vec2(mod(z, 8.0), floor(z / 8.0));
        return texture2D(cavityMap, (slice * 48.0 + xy + 0.5) / vec2(1536.0, 1728.0)).r;
      }
      float accessibility() {
        if (!cavityReady || cavity.w < 0.01) return 1.0;
        float id = floor(cavity.w * 32.0 + 0.5) - 1.0;
        vec2 brick = vec2(mod(id, 4.0) * 8.0, floor(id / 4.0) * 6.0);
        vec3 q = clamp(cavity.xyz, 0.0, 1.0) * 47.0;
        return mix(cavitySlice(q.xy, floor(q.z), brick), cavitySlice(q.xy, ceil(q.z), brick), fract(q.z));
      }
      vec3 projected(sampler2D t, vec3 p, vec3 w) {
        return texture2D(t, p.zy + tileOffset + vec2(0.11, 0.38)).rgb * w.x
             + texture2D(t, p.zx + tileOffset + vec2(0.53, 0.71)).rgb * w.y
             + texture2D(t, p.yx + tileOffset + vec2(0.34, 0.19)).rgb * w.z;
      }
    ` + shader.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      vec3 n = normalize(finishNormal);
      vec3 blend = n * n * n * n;
      blend /= max(dot(blend, vec3(1.0)), 1e-5);
      vec3 p = finishPoint * 0.68;
      vec3 coat = projected(enamelMap, p, blend);
      vec3 color = diffuseColor.rgb;
      float dust = 0.0, metal = metalnessFactor, glossRoughness = roughnessFactor, height = 0.0;
      ${treatment}
      float access = accessibility();
      #ifdef ROLLED_APRON
        access = mix(access, 1.0, smoothstep(0.25, 0.8, n.z) * 0.82);
      #endif
      float crevice = (1.0 - access) * (1.0 - access);
      dust = mix(dust, 0.48, crevice * (0.32 + 0.56 * coat.r));
      color *= mix(vec3(0.39, 0.33, 0.27), vec3(1.0), access);
      diffuseColor.rgb = mix(color, vec3(0.195, 0.145, 0.092), dust);
      roughnessFactor = mix(glossRoughness, 0.92, dust);
      metalnessFactor = metal * (1.0 - dust);
    `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${name === 'cab glass' ? `
        float grazing = 1.0 - abs(dot(normal, normalize(vViewPosition)));
        diffuseColor.a = 0.29 + 0.46 * pow(grazing, 2.3) + dust * 0.47 + 0.11 * smoothstep(0.76, 0.99, pane.y);
      ` : `
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 tx = cross(dy, normal), ty = cross(normal, dx);
        float det = dot(dx, tx);
        normal = normalize(normal - sign(det) * (dFdx(height) * tx + dFdy(height) * ty) / max(abs(det), 1e-8));
      `}
    `)
    shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
      reflectedLight.indirectDiffuse *= access;
      reflectedLight.indirectSpecular *= mix(access, 1.0, 0.24);
    `)
    if (treatment === glass) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        #ifdef USE_ENVMAP
          vec3 sky = getIBLRadiance(normalize(vViewPosition), normal, roughnessFactor);
          // The far field is world-locked. The near field is a transparent probe
          // of the actual bodywork below each cab, baked with articulated tools hidden.
          vec3 ray = reflect(-normalize(localView), n);
          float groundHit = clamp(finishPoint.y / max(0.04, -ray.y), 0.45, 12.0);
          vec3 nearRay = normalize(ray * groundHit + finishPoint - vec3(0.0, 0.88, 0.0));
          vec2 pano = vec2(atan(nearRay.z, nearRay.x) / 6.2831853, asin(nearRay.y) / 3.1415927) + 0.5;
          vec4 bodywork = texture2D(cabReflection, (floor(detailUv / 2.0) + clamp(pano, 0.004, 0.996)) * 0.5);
          sky = mix(sky, bodywork.rgb * mix(vec3(1.08), vec3(0.16, 0.22, 0.42), night), bodywork.a);
          float fresnel = 0.105 + 0.83 * pow(grazing, 3.2);
          // Reflection is added at the outside surface, ahead of the tinted pane.
          outgoingLight += sky * fresnel / max(0.01, diffuseColor.a);
        #endif
        #include <opaque_fragment>
      `)
    }
  }
  return material
}

export const vehicleFinishes = {
  enamel: finish('machine enamel', enamel, { PANEL_WEAR: 1 }),
  metal: finish('machined steel', metal),
  rubber: finish('rubber', rubber),
  tire: finish('molded tire', tire),
  hub: finish('wheel hub', hub),
  bearing: finish('greased bearing', bearing),
  lens: finish('prismatic lens', lens),
  wall: finish('dump wall', enamel + dumpWall, { PANEL_WEAR: 1, DUMP_WALL: 1 }),
  cast: finish('cast counterweight', enamel + casting, { PANEL_WEAR: 1 }),
  deck: finish('nonslip deck', deck),
  bottle: finish('pressure vessel', bottle),
  rope: finish('running wire rope', rope, { WIRE_ROPE: 1 }),
  slide: finish('telescope slide', slide, { PANEL_WEAR: 1 }),
  glass: finish('cab glass', glass, { CAB_REFLECTION: 1 }, { transparent: true, side: THREE.DoubleSide, depthWrite: false }),
  marking: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.61, metalness: 0.12, alphaTest: 0.38, polygonOffset: true, polygonOffsetFactor: -1 }),
  chrome: finish('hydraulic chrome', chrome),
  ...Object.fromEntries(Object.keys(contactMasks).map(name => [
    name, finish(name, tool(name), name === 'blade' ? { ROLLED_APRON: 1 } : {}),
  ])),
}

export function loadVehicleTextures() {
  const loader = new THREE.TextureLoader()
  function tile(url) {
    const t = loader.load(url)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 4
    return t
  }
  enamelMap.value = tile(new URL('./finishes/enamel.webp', import.meta.url).href)
  steelMap.value = tile(new URL('./finishes/scoured-steel.webp', import.meta.url).href)
  wearMap.value = tile(new URL('./finishes/wear.webp', import.meta.url).href)
  const markings = loader.load(new URL('./finishes/markings.webp', import.meta.url).href)
  markings.colorSpace = THREE.SRGBColorSpace
  markings.anisotropy = 4
  vehicleFinishes.marking.map = markings
  cavityMap.value = loader.load(new URL('./finishes/cavities.webp', import.meta.url).href, () => {
    cavityReady.value = true
  })
  cavityMap.value.flipY = false
  cavityMap.value.generateMipmaps = false
  cavityMap.value.minFilter = THREE.LinearFilter
  contactMap.value = loader.load(new URL('./finishes/contact-marks.webp', import.meta.url).href)
  workSurfaces.value = loader.load(new URL('./finishes/work-surfaces.webp', import.meta.url).href, () => {
    workSurfacesReady.value = true
  })
  workSurfaces.value.colorSpace = THREE.SRGBColorSpace
  workSurfaces.value.anisotropy = 4
  cabReflection.value = loader.load(new URL('./finishes/cab-reflections.webp', import.meta.url).href)
  cabReflection.value.colorSpace = THREE.SRGBColorSpace
  tireMold.value = loader.load(new URL('./finishes/tire-mold.webp', import.meta.url).href)
  new HDRLoader().load(new URL('./finishes/yard-sky.hdr', import.meta.url).href, sky => {
    sky.mapping = THREE.EquirectangularReflectionMapping
    for (const material of Object.values(vehicleFinishes)) {
      if (material === vehicleFinishes.glass && material.envMap) continue
      material.envMap = sky
      material.envMapIntensity = material === vehicleFinishes.glass ? 1.7 : 0.88
      material.needsUpdate = true
    }
  })
}

// Capture the current level once at cab height. The operator can drive, orbit,
// or change machines without another reflection render.
let yardReflection
export function captureCabReflection(renderer, scene, position) {
  const generator = new THREE.PMREMGenerator(renderer)
  const target = generator.fromScene(scene, 0, 0.15, 220, { size: 64, position })
  generator.dispose()
  vehicleFinishes.glass.envMap = target.texture
  vehicleFinishes.glass.envMapIntensity = 1.12
  vehicleFinishes.glass.needsUpdate = true
  yardReflection?.dispose()
  yardReflection = target
}

// The reflected sky was taken by day. Paint and glass mirror less of it at night.
export function reflectAtNight(t) {
  for (const material of Object.values(vehicleFinishes)) {
    if (!material.envMap) continue
    const glass = material === vehicleFinishes.glass
    const day = !glass ? 0.88 : yardReflection ? 1.12 : 1.7
    material.envMapIntensity = day + ((glass ? 0.14 : 0.34) - day) * t
  }
}
