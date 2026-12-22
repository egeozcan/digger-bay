// The first few harmonics carry the motors on small speakers without sharp
// high-frequency buzz. Speeds are normalized by the driving simulation.
const motors = {
  excavator: {
    horn: 287,
    wave: [1, 0.62, 0.31, 0.19, 0.09],
    idle: 70,
    rise: 34,
    hum: 0.087,
    grit: 0.05,
    band: 320,
    beat: 8,
    pulse: 0.2,
  },
  truck: {
    horn: 196,
    wave: [1, 0.49, 0.19, 0.12, 0.05],
    idle: 82,
    rise: 60,
    hum: 0.091,
    grit: 0.036,
    band: 480,
    beat: 5,
    pulse: 0.12,
  },
  dozer: {
    horn: 233,
    wave: [0.88, 0.75, 0.39, 0.27, 0.16],
    idle: 58,
    rise: 31,
    hum: 0.09,
    grit: 0.064,
    band: 420,
    beat: 13,
    pulse: 0.32,
  },
  forklift: {
    horn: 392,
    wave: [1, 0.18, 0.1, 0.03],
    idle: 148,
    rise: 73,
    hum: 0.057,
    grit: 0.02,
    band: 630,
    beat: 7,
    pulse: 0.05,
  },
  crane: {
    horn: 247,
    wave: [0.76, 0.64, 0.29, 0.15, 0.12],
    idle: 93,
    rise: 32,
    hum: 0.077,
    grit: 0.039,
    band: 355,
    beat: 6,
    pulse: 0.18,
  },
}

const hydraulic = [1, 0.24, 0.12, 0.05]
const gear = [1, 0.46, 0.22, 0.08, 0.045]
const electric = [1, 0.14, 0.06]
const tools = {
  dig: { wave: hydraulic, hz: 137, glide: 60, hum: 0.065, hiss: 0.1, band: 635, beat: 5, pulse: 0.08 },
  load: { wave: hydraulic, hz: 174, glide: -39, hum: 0.054, hiss: 0.046, band: 800, beat: 4, pulse: 0.07 },
  bank: { wave: hydraulic, hz: 164, glide: -46, hum: 0.052, hiss: 0.054, band: 640, beat: 4, pulse: 0.08 },
  tip: { wave: gear, hz: 107, glide: 44, hum: 0.068, hiss: 0.05, band: 510, beat: 6, pulse: 0.18 },
  grade: { wave: gear, hz: 82, glide: 24, hum: 0.062, hiss: 0.12, band: 500, beat: 12, pulse: 0.24 },
  pickup: { wave: electric, hz: 242, glide: 94, hum: 0.052, hiss: 0.03, band: 860, beat: 9, pulse: 0.07 },
  place: { wave: electric, hz: 298, glide: -112, hum: 0.046, hiss: 0.026, band: 690, beat: 7, pulse: 0.06 },
  hoist: { wave: gear, hz: 174, glide: 87, hum: 0.058, hiss: 0.052, band: 790, beat: 13, pulse: 0.2 },
  install: { wave: gear, hz: 220, glide: -71, hum: 0.052, hiss: 0.048, band: 690, beat: 11, pulse: 0.17 },
}

function mechanism(context, output, noise) {
  const oscillator = context.createOscillator()
  const hum = context.createGain()
  const grit = context.createBufferSource()
  const filter = context.createBiquadFilter()
  const hiss = context.createGain()
  const mix = context.createGain()
  const tremolo = context.createOscillator()
  const depth = context.createGain()
  hum.gain.value = hiss.gain.value = depth.gain.value = 0
  filter.type = 'bandpass'
  filter.Q.value = 0.62
  grit.buffer = noise
  grit.loop = true
  tremolo.type = 'sine'
  oscillator.connect(hum).connect(mix)
  grit.connect(filter).connect(hiss).connect(mix)
  tremolo.connect(depth).connect(mix.gain)
  mix.connect(output)
  oscillator.start()
  grit.start()
  tremolo.start()
  return {
    oscillator,
    hum: hum.gain,
    hiss: hiss.gain,
    band: filter.frequency,
    beat: tremolo.frequency,
    depth: depth.gain,
  }
}

export function createSound() {
  let context, output, noise, motor, implement
  let muted = false,
    paused = false,
    resuming = false
  let lastMotor, lastSpeed, lastTool, lastProgress
  const waves = new Map()
  const transients = new Set()

  function wake() {
    if (!context) {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
      if (!Audio) return
      try {
        context = new Audio()
        output = context.createGain()
        output.gain.value = muted || paused ? 0 : 0.64
        output.connect(context.destination)
        noise = context.createBuffer(1, Math.ceil(context.sampleRate * 1.9), context.sampleRate)
        const grains = noise.getChannelData(0)
        for (let i = 0; i < grains.length; i++) grains[i] = Math.random() * 2 - 1
        motor = mechanism(context, output, noise)
        implement = mechanism(context, output, noise)
      } catch {
        context?.close?.()?.catch(() => {})
        context = null
        return
      }
    }
    if ((context.state === 'suspended' || context.state === 'interrupted') && !resuming) {
      resuming = true
      Promise.resolve(context.resume())
        .catch(() => {})
        .finally(() => {
          resuming = false
        })
    }
  }

  function audible() {
    return context && !muted && !paused && context.state !== 'closed'
  }

  function waveform(oscillator, amplitudes) {
    if (!waves.has(amplitudes)) {
      const imag = Float32Array.from([0, ...amplitudes])
      waves.set(amplitudes, context.createPeriodicWave(new Float32Array(imag.length), imag))
    }
    oscillator.setPeriodicWave(waves.get(amplitudes))
  }

  function smooth(parameter, target, time = 0.045) {
    parameter.setTargetAtTime(target, context.currentTime, time)
  }

  function drive(speed = 0, type = 'excavator') {
    if (!audible()) return
    const profile = motors[type] || motors.excavator
    const throttle = Math.round(Math.min(1, Math.abs(speed)) * 60) / 60
    if (profile === lastMotor && throttle === lastSpeed) return
    if (profile !== lastMotor) {
      waveform(motor.oscillator, profile.wave)
      smooth(motor.depth, profile.pulse)
    }
    lastMotor = profile
    lastSpeed = throttle
    const intensity = Math.sqrt(throttle)
    smooth(motor.oscillator.frequency, profile.idle + profile.rise * throttle, 0.085)
    smooth(motor.beat, profile.beat * (1 + 0.66 * throttle), 0.085)
    smooth(motor.band, profile.band * (0.84 + 0.54 * throttle), 0.075)
    smooth(motor.hum, profile.hum * intensity, 0.067)
    smooth(motor.hiss, profile.grit * intensity, 0.067)
  }

  function tool(action, progress = 0) {
    if (!audible()) return
    const profile = tools[action]
    if (!profile) {
      if (lastTool) {
        smooth(implement.hum, 0, 0.03)
        smooth(implement.hiss, 0, 0.036)
      }
      lastTool = null
      return
    }
    const p = Math.round(Math.min(1, Math.max(0, progress)) * 70) / 70
    if (profile === lastTool && p === lastProgress) return
    if (profile !== lastTool) {
      waveform(implement.oscillator, profile.wave)
      smooth(implement.depth, profile.pulse)
    }
    lastTool = profile
    lastProgress = p
    const weight = Math.sin(Math.PI * p)
    const intensity = Math.min(1, 0.2 + p * 7, 0.08 + (1 - p) * 7) * (0.68 + 0.32 * weight)
    smooth(implement.oscillator.frequency, profile.hz + profile.glide * p + 16 * weight)
    smooth(implement.band, profile.band * (0.78 + 0.48 * weight))
    smooth(implement.beat, profile.beat * (0.78 + 0.55 * weight))
    smooth(implement.hum, profile.hum * intensity)
    smooth(implement.hiss, profile.hiss * intensity)
  }

  // Every scheduled note and grain is tracked, including future notes in the
  // finish tune. Muting or pausing can cancel the whole cue immediately.
  function strike(source, chain, delay, duration, level, attack, offset = 0, hold = 0) {
    const t = context.currentTime + delay
    const volume = context.createGain()
    volume.gain.value = 0
    volume.gain.setValueAtTime(0.0001, t)
    volume.gain.exponentialRampToValueAtTime(level, t + attack)
    if (hold) volume.gain.setValueAtTime(level, t + attack + hold)
    volume.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    let end = source
    for (const node of chain) end = end.connect(node)
    end.connect(volume).connect(output)
    transients.add(source)
    source.onended = () => {
      transients.delete(source)
      source.disconnect()
      for (const node of chain) node.disconnect()
      volume.disconnect()
    }
    if (source.buffer) source.start(t, offset)
    else source.start(t)
    source.stop(t + duration + 0.006)
  }

  function tone(hz, endHz, delay, duration, volume, type = 'sine', attack = 0.008, hold = 0) {
    const oscillator = context.createOscillator()
    const t = context.currentTime + delay
    oscillator.type = type
    oscillator.frequency.setValueAtTime(hz, t)
    oscillator.frequency.exponentialRampToValueAtTime(endHz, t + duration)
    strike(oscillator, [], delay, duration, volume, attack, 0, hold)
  }

  function horn(type) {
    if (!audible()) return
    const hz = motors[type].horn
    tone(hz, hz * 0.985, 0, 0.34, 0.16, 'sawtooth', 0.025, 0.22)
    tone(hz * 1.25, hz * 1.23, 0.014, 0.31, 0.12, 'triangle', 0.018, 0.21)
  }

  function echoHorn(type) {
    if (!audible()) return
    const hz = (motors[type]?.horn ?? 280) * 1.12
    tone(hz, hz * 0.99, 0.26, 0.22, 0.09, 'triangle', 0.018, 0.12)
    tone(hz * 1.25, hz * 1.24, 0.275, 0.2, 0.065, 'sine', 0.015, 0.11)
  }

  const marimbaNotes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66]
  function marimba(index = 0) {
    if (!audible()) return
    const hz = marimbaNotes[Math.abs(index) % marimbaNotes.length]
    tone(hz, hz * 0.998, 0, 0.36, 0.16, 'sine', 0.005)
    tone(hz * 4, hz * 3.98, 0, 0.09, 0.04, 'triangle', 0.003)
    wood(hz * 0.5, 0, 0.055)
  }

  function brush(hz, endHz, delay, duration, volume, attack = 0.026) {
    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    source.buffer = noise
    filter.type = 'bandpass'
    filter.Q.value = 0.62
    const t = context.currentTime + delay
    filter.frequency.setValueAtTime(hz, t)
    filter.frequency.exponentialRampToValueAtTime(endHz, t + duration)
    strike(source, [filter], delay, duration, volume, attack, Math.random() * 0.56)
  }

  function wood(hz, delay, level) {
    tone(hz, hz * 0.57, delay, 0.12, level, 'triangle')
    tone(hz * 2.7, hz * 1.65, delay, 0.066, level * 0.27)
    brush(860, 330, delay, 0.092, level * 0.66, 0.006)
  }

  function metal(hz, delay, level) {
    tone(hz, hz * 0.985, delay, 0.2, level)
    tone(hz * 1.53, hz * 1.5, delay, 0.107, level * 0.35)
    brush(1450, 680, delay, 0.042, level * 0.55, 0.005)
  }

  // A music box: a round note with a small bright edge and a long tail.
  function chime(hz, delay, level, length = 0.9) {
    tone(hz, hz, delay, length, level, 'sine', 0.006)
    tone(hz * 2.01, hz * 2, delay, length * 0.45, level * 0.22, 'sine', 0.004)
    tone(hz * 4.1, hz * 4.08, delay, 0.09, level * 0.12, 'sine', 0.003)
  }
  function giggle(delay, level) {
    for (const [i, hz] of [720, 860, 790, 940].entries()) tone(hz, hz * 1.28, delay + i * 0.085, 0.07, level, 'sine', 0.012)
  }

  function effect(name) {
    if (!audible()) return
    // Sixteen little bells climb while the stars join up.
    if (name.startsWith('starline')) {
      const step = +name.slice(8)
      chime(261.63 * 2 ** (Math.floor(step / 5) + [0, 2, 4, 7, 9][step % 5] / 12), 0, 0.07, 0.8)
      return
    }
    switch (name) {
      case 'bell':
      case 'clang':
        metal(name === 'bell' ? 1260 : 513, 0, 0.135)
        tone(name === 'bell' ? 940 : 323, name === 'bell' ? 939 : 305, 0.035, 0.82, 0.09)
        break
      case 'siren':
        // Two-tone wail, three cycles.
        for (let i = 0; i < 3; i++) {
          tone(660, 880, i * 0.47, 0.23, 0.07, 'triangle', 0.02)
          tone(880, 660, i * 0.47 + 0.23, 0.23, 0.07, 'triangle', 0.02)
        }
        break
      case 'spray':
      case 'hiss':
        brush(2400, 1500, 0, 0.5, 0.16, 0.02)
        if (name === 'spray') brush(900, 500, 0.05, 0.3, 0.08, 0.01)
        break
      case 'pour':
        // The mixer's drum rumbles and the chute hisses.
        tone(70, 62, 0, 0.8, 0.08, 'sawtooth', 0.05, 0.4)
        brush(700, 420, 0.1, 0.7, 0.1, 0.05)
        break
      case 'splash':
        brush(1650, 520, 0, 0.28, 0.18, 0.012)
        tone(340, 620, 0.02, 0.11, 0.065, 'sine', 0.008)
        tone(480, 790, 0.07, 0.1, 0.05, 'sine', 0.008)
        break
      case 'wash':
        brush(1900, 920, 0, 0.72, 0.19, 0.08)
        brush(720, 1340, 0.12, 0.55, 0.12, 0.06)
        tone(420, 580, 0.06, 0.22, 0.05, 'sine', 0.02)
        break
      case 'scale':
        metal(1046.5, 0, 0.12)
        tone(1567.98, 1565, 0.04, 0.42, 0.085, 'sine', 0.006)
        break
      case 'boing':
        tone(264, 920, 0, 0.18, 0.12, 'triangle', 0.008)
        tone(920, 530, 0.15, 0.21, 0.08, 'sine')
        break
      case 'bonk':
        tone(220, 108, 0, 0.13, 0.15, 'triangle', 0.005)
        wood(185, 0.01, 0.11)
        break
      case 'strike':
        for (const [i, hz] of [523.25, 659.25, 783.99, 1046.5].entries()) {
          tone(hz, hz, i * 0.075, 0.28, 0.11, 'triangle', 0.006)
        }
        break
      case 'gate':
        metal(784, 0, 0.085)
        metal(659.25, 0.17, 0.085)
        break
      case 'ribbit':
        tone(240, 420, 0, 0.09, 0.11, 'sawtooth', 0.012)
        tone(290, 520, 0.13, 0.11, 0.11, 'sawtooth', 0.012)
        break
      case 'cowbell':
        for (const [i, hz] of [587.33, 739.99, 880].entries()) {
          metal(hz, i * 0.09, 0.115)
          tone(hz * 0.5, hz * 0.495, i * 0.09, 0.34, 0.065, 'triangle')
        }
        break
      case 'tramBell':
        metal(1180, 0, 0.12)
        metal(1180, 0.16, 0.11)
        break
      case 'carousel':
        for (const [i, hz] of [523.25, 659.25, 783.99, 659.25, 1046.5].entries()) {
          tone(hz, hz, i * 0.1, 0.22, 0.095, 'sine', 0.008)
          tone(hz * 2, hz * 2, i * 0.1, 0.11, 0.025, 'triangle')
        }
        break
      case 'quack':
        tone(970, 1550, 0, 0.14, 0.1)
        for (const t of [0.24, 0.42]) tone(571, 332, t, 0.12, 0.08, 'sawtooth', 0.02)
        break
      case 'hitch':
        metal(467, 0, 0.13)
        wood(213, 0.09, 0.07)
        break
      case 'boost':
        brush(460, 1890, 0, 0.58, 0.16, 0.08)
        tone(253, 689, 0, 0.42, 0.073, 'triangle', 0.042)
        break
      case 'kick':
        tone(124, 54, 0, 0.15, 0.18)
        brush(544, 180, 0, 0.1, 0.13, 0.005)
        break
      case 'checkpoint':
      case 'goal':
        for (const [i, hz] of [523, 659, 784].entries()) tone(hz, hz, i * 0.085, 0.22, 0.092, 'triangle')
        break
      case 'tap':
      case 'start':
        tone(305, 399, 0, 0.092, 0.095, 'triangle')
        break
      case 'select':
        tone(424, 535, 0, 0.115, 0.1)
        tone(602, 627, 0.063, 0.12, 0.05)
        break
      case 'dig':
        brush(1250, 440, 0, 0.32, 0.23, 0.04)
        wood(164, 0.075, 0.105)
        brush(930, 560, 0.18, 0.13, 0.068)
        break
      case 'load':
        brush(1680, 580, 0, 0.37, 0.22, 0.025)
        metal(281, 0.068, 0.071)
        wood(137, 0.16, 0.08)
        break
      case 'bank':
        brush(1070, 365, 0, 0.41, 0.22, 0.055)
        wood(120, 0.135, 0.12)
        break
      case 'tip':
        brush(665, 1320, 0, 0.34, 0.19, 0.075)
        brush(1280, 380, 0.21, 0.38, 0.2, 0.03)
        wood(124, 0.35, 0.13)
        break
      case 'grade':
        brush(1010, 370, 0, 0.44, 0.22, 0.075)
        brush(600, 280, 0.19, 0.26, 0.12)
        tone(116, 76, 0.17, 0.22, 0.087, 'triangle')
        break
      case 'pickup':
        wood(247, 0, 0.125)
        metal(538, 0.047, 0.061)
        break
      case 'place':
        wood(167, 0, 0.145)
        wood(197, 0.068, 0.098)
        break
      case 'hoist':
        metal(682, 0, 0.09)
        metal(438, 0.063, 0.068)
        tone(164, 193, 0.045, 0.147, 0.079, 'triangle')
        break
      case 'install':
        wood(119, 0, 0.16)
        metal(301, 0.025, 0.104)
        metal(382, 0.099, 0.063)
        break
      case 'finish':
        // A little mallet phrase with a soft F-major landing.
        for (const [hz, t, d] of [
          [349.23, 0, 0.2],
          [440, 0.13, 0.21],
          [523.25, 0.25, 0.25],
          [783.99, 0.41, 0.22],
          [698.46, 0.6, 0.46],
        ]) {
          tone(hz, hz, t, d, 0.126, 'sine', 0.009)
          tone(hz * 2, hz * 2, t, d * 0.42, 0.023)
        }
        tone(349.23, 349.23, 0.6, 0.46, 0.057)
        tone(440, 440, 0.6, 0.43, 0.045)
        break
      // Digby the mole: soft paws, little squeaks and one enormous sneeze.
      case 'moleSqueak':
        tone(1180, 1720, 0, 0.09, 0.06, 'sine', 0.012)
        tone(1320, 1980, 0.13, 0.11, 0.055, 'sine', 0.012)
        break
      case 'moleGiggle':
        for (const [i, hz] of [1240, 1400, 1180, 1480, 1300].entries()) tone(hz, hz * 1.16, i * 0.105, 0.07, 0.048, 'sine', 0.01)
        break
      case 'molePop':
        tone(210, 760, 0, 0.13, 0.13, 'sine', 0.006)
        brush(820, 420, 0.02, 0.17, 0.09, 0.01)
        break
      case 'moleDig':
        for (const t of [0, 0.16, 0.32, 0.48]) brush(520, 300, t, 0.12, 0.085, 0.03)
        break
      case 'hatchRattle':
        for (const [i, hz] of [520, 610, 540, 640, 560].entries()) metal(hz, i * 0.095, 0.032)
        break
      case 'moleGulp':
        tone(330, 640, 0, 0.24, 0.07, 'sine', 0.05)
        break
      case 'moleDive':
        tone(720, 190, 0, 0.17, 0.1, 'sine', 0.008)
        brush(760, 330, 0.12, 0.2, 0.11, 0.015)
        break
      case 'moleSlide':
        // Two hills trade places to a slow, sleepy scale.
        for (const [i, hz] of [392, 440, 494, 523, 494, 440, 392].entries()) tone(hz, hz, i * 0.4, 0.3, 0.05, 'triangle', 0.04)
        break
      case 'moleAchoo':
        tone(420, 980, 0, 0.24, 0.07, 'sine', 0.09)
        brush(2100, 640, 0.3, 0.34, 0.16, 0.01)
        tone(880, 260, 0.3, 0.2, 0.08, 'triangle', 0.01)
        break
      case 'moleLeap':
        tone(300, 1060, 0, 0.3, 0.09, 'triangle', 0.02)
        tone(1060, 760, 0.3, 0.28, 0.05, 'sine', 0.02)
        break
      case 'moleLand':
        wood(172, 0, 0.12)
        tone(250, 390, 0.05, 0.15, 0.08, 'triangle', 0.01)
        break
      case 'moleTada':
        for (const [hz, t, d] of [[523.25, 0, 0.12], [659.25, 0.11, 0.12], [783.99, 0.22, 0.14], [1046.5, 0.36, 0.42]]) {
          tone(hz, hz, t, d, 0.1, 'triangle', 0.008)
          tone(hz * 2, hz * 2, t, d * 0.5, 0.022)
        }
        break
      // Dino Dig.
      case 'dinoStep':
        // One soft, heavy footfall.
        tone(92, 46, 0, 0.17, 0.15, 'sine', 0.01)
        brush(420, 190, 0.01, 0.13, 0.05, 0.012)
        break
      case 'boneUp':
        tone(330, 660, 0, 0.11, 0.08, 'triangle', 0.01)
        tone(494, 880, 0.1, 0.13, 0.07, 'triangle', 0.01)
        break
      case 'boneHide':
        tone(620, 280, 0, 0.2, 0.07, 'triangle', 0.012)
        brush(700, 320, 0.08, 0.18, 0.06)
        break
      case 'boneOut':
        // Pop out of the sand, then a whirling flight.
        tone(210, 640, 0, 0.13, 0.12, 'triangle', 0.008)
        brush(520, 1500, 0.05, 0.75, 0.075, 0.2)
        tone(392, 988, 0.12, 1.15, 0.032, 'sine', 0.25)
        break
      case 'boneClick':
        wood(262, 0, 0.13)
        wood(392, 0.06, 0.09)
        break
      case 'bootHop':
        for (const [i, hz] of [196, 220, 247, 262, 294].entries()) {
          tone(hz, hz * 1.9, i * 0.62, 0.16, 0.085, 'triangle', 0.012)
          wood(130, i * 0.62 + 0.58, 0.06)
        }
        break
      case 'fishFlop':
        for (let i = 0; i < 7; i++) {
          tone(i % 2 ? 520 : 390, i % 2 ? 330 : 610, i * 0.5, 0.1, 0.07, 'sine', 0.01)
          brush(i % 2 ? 1300 : 900, 500, i * 0.5 + 0.02, 0.07, 0.07, 0.006)
        }
        break
      case 'bonesRattle':
        for (let i = 0; i < 9; i++) wood(300 + ((i * 5) % 7) * 45, 0.02 + i * i * 0.004 + i * 0.075, 0.035 + i * 0.005)
        brush(900, 520, 0.1, 1, 0.035, 0.4)
        break
      case 'boardClap':
        wood(150, 0, 0.16)
        wood(205, 0.03, 0.12)
        brush(640, 250, 0.02, 0.26, 0.1, 0.01)
        break
      case 'dinoPop':
        tone(180, 760, 0, 0.12, 0.15, 'triangle', 0.006)
        for (const [i, hz] of [523.25, 659.25, 783.99, 1046.5].entries()) tone(hz, hz, 0.08 + i * 0.055, 0.34, 0.075, 'sine', 0.008)
        break
      case 'dinoRoar':
        // A silly low toot that wobbles up at the end, like a happy tuba.
        tone(98, 131, 0, 1.15, 0.1, 'sawtooth', 0.09, 0.8)
        tone(196, 262, 0, 1.15, 0.11, 'triangle', 0.09, 0.8)
        tone(147, 196, 0.04, 1.05, 0.07, 'triangle', 0.1, 0.7)
        for (let i = 0; i < 5; i++) tone(233 + i * 9, 262 + i * 9, 0.14 + i * 0.17, 0.12, 0.03, 'triangle', 0.02)
        break
      case 'dinoStomp':
        tone(84, 42, 0, 0.16, 0.16, 'sine', 0.008)
        brush(380, 170, 0, 0.1, 0.05, 0.008)
        break
      case 'dinoSettle':
        tone(784, 262, 0, 0.42, 0.07, 'triangle', 0.02)
        for (let i = 0; i < 5; i++) wood(420 - i * 45, 0.1 + i * 0.07, 0.06)
        break
      // Night Shift: everything is a music box, soft enough for bedtime.
      case 'dusk':
        for (const [i, hz] of [880, 783.99, 659.25, 523.25, 440].entries()) chime(hz, i * 0.24, 0.07, 1.1)
        break
      case 'dawn':
        for (const [i, hz] of [440, 523.25, 659.25, 783.99, 880].entries()) chime(hz, i * 0.12, 0.075, 0.7)
        break
      case 'lantern1':
      case 'lantern2':
      case 'lantern3':
      case 'lantern4':
      case 'lantern5': {
        // Each lantern brings the next bar of a lullaby, after a giggle.
        giggle(0, 0.05)
        const bar = [[523.25, 659.25, 783.99], [698.46, 659.25, 587.33], [659.25, 783.99, 880], [783.99, 698.46, 587.33], [659.25, 587.33, 523.25]][name[7] - 1]
        for (const [i, hz] of bar.entries()) chime(hz, 0.26 + i * 0.25, 0.1, i === 2 ? 1.3 : 0.6)
        tone(bar[2] / 2, bar[2] / 2, 0.76, 1, 0.045, 'sine', 0.05)
        break
      }
      case 'giggle':
        giggle(0, 0.07)
        break
      case 'tiptoe':
        giggle(0, 0.055)
        for (let i = 0; i < 6; i++) tone(i % 2 ? 587.33 : 493.88, i % 2 ? 560 : 470, 0.42 + i * 0.17, 0.08, 0.055, 'triangle', 0.006)
        break
      case 'constellation':
        for (const [i, hz] of [523.25, 659.25, 783.99, 1046.5, 1318.5].entries()) chime(hz, i * 0.09, 0.1, 1.7)
        for (const hz of [261.63, 329.63, 392]) tone(hz, hz, 0.1, 1.9, 0.045, 'sine', 0.12, 0.6)
        break
      case 'stardig':
        // The digger in the sky hums as it scoops, then says good night.
        tone(147, 196, 0, 0.55, 0.05, 'triangle', 0.08, 0.2)
        tone(196, 139, 0.6, 0.5, 0.045, 'triangle', 0.08, 0.2)
        for (const t of [1.25, 1.55]) {
          tone(392, 388, t, 0.2, 0.055, 'triangle', 0.02, 0.09)
          tone(493.88, 490, t, 0.2, 0.045, 'triangle', 0.02, 0.09)
        }
        break
    }
  }

  function updateOutput() {
    if (!context) return
    const t = context.currentTime
    output.gain.cancelScheduledValues(t)
    if (muted || paused) {
      output.gain.setValueAtTime(0, t)
      for (const source of transients) source.stop(t)
      for (const layer of [motor, implement])
        for (const gain of [layer.hum, layer.hiss]) {
          gain.cancelScheduledValues(t)
          gain.setValueAtTime(0, t)
        }
      lastMotor = lastTool = null
    } else {
      output.gain.setTargetAtTime(0.64, t, 0.01)
    }
  }

  return {
    wake,
    effect,
    horn,
    echoHorn,
    marimba,
    drive,
    tool,
    setMuted(value) {
      if (muted === value) return
      muted = value
      updateOutput()
    },
    setPaused(value) {
      if (paused === value) return
      paused = value
      updateOutput()
    },
  }
}
