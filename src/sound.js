// Short, soft cues distinguish an empty scoop, a load, a tip, and a finished patch.
export function createSound() {
  let context, output, engine, engineVolume, engineFilter, sandNoise
  let muted = false
  let paused = false

  function wake() {
    if (!context) {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) return
      context = new Audio()
      output = context.createGain()
      output.gain.value = muted ? 0 : 0.52
      output.connect(context.destination)
      engine = context.createOscillator()
      engine.type = 'triangle'
      engineFilter = context.createBiquadFilter()
      engineFilter.frequency.value = 150
      engineVolume = context.createGain()
      engineVolume.gain.value = 0
      engine.connect(engineFilter).connect(engineVolume).connect(output)
      engine.start()
      sandNoise = context.createBuffer(1, context.sampleRate * 0.6, context.sampleRate)
      const grains = sandNoise.getChannelData(0)
      for (let i = 0; i < grains.length; i++) grains[i] = Math.random() * 2 - 1
    }
    if (context.state === 'suspended') context.resume().catch(() => {})
  }

  function tone(hz, offset, length, level, type = 'sine', endHz = hz) {
    if (!context || muted || paused) return
    const t = context.currentTime + offset
    const osc = context.createOscillator()
    const envelope = context.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(hz, t)
    osc.frequency.exponentialRampToValueAtTime(endHz, t + length)
    envelope.gain.setValueAtTime(0.0001, t)
    envelope.gain.exponentialRampToValueAtTime(level, t + 0.014)
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + length)
    osc.connect(envelope).connect(output)
    osc.start(t)
    osc.stop(t + length + 0.01)
    osc.onended = () => {
      osc.disconnect()
      envelope.disconnect()
    }
  }

  function sandSound(length) {
    if (!context || muted || paused) return
    const t = context.currentTime
    const source = context.createBufferSource()
    source.buffer = sandNoise
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(1650, t)
    filter.frequency.exponentialRampToValueAtTime(480, t + length)
    filter.Q.value = 0.48
    const volume = context.createGain()
    volume.gain.setValueAtTime(0.001, t)
    volume.gain.exponentialRampToValueAtTime(0.19, t + 0.045)
    volume.gain.exponentialRampToValueAtTime(0.001, t + length)
    source.connect(filter).connect(volume).connect(output)
    source.start(t)
    source.stop(t + length)
    source.onended = () => {
      source.disconnect()
      filter.disconnect()
      volume.disconnect()
    }
  }
  function effect(name) {
    if (name === 'select') tone(430, 0, 0.12, 0.11, 'sine', 570)
    if (name === 'start') tone(310, 0, 0.11, 0.085, 'sine', 380)
    if (name === 'dig' || name === 'load' || name === 'bank' || name === 'tip') {
      sandSound(name === 'tip' ? 0.54 : 0.32)
      tone(107, 0, 0.24, 0.17, 'triangle', 58)
      tone(name === 'dig' ? 350 : 494, 0.13, 0.24, 0.105)
      tone(name === 'dig' ? 440 : 587, 0.21, 0.28, 0.08)
    }
    if (name === 'grade') {
      const chime = [392, 494, 587, 784]
      chime.forEach((hz, i) => tone(hz, i * 0.105, 0.38, 0.13))
    }
  }

  return {
    wake,
    effect,
    drive(speed) {
      if (!context) return
      const t = context.currentTime
      engine.frequency.setTargetAtTime(43 + speed * 29, t, 0.1)
      engineVolume.gain.setTargetAtTime(paused ? 0 : speed * 0.067, t, 0.09)
    },
    setMuted(value) {
      muted = value
      if (output) output.gain.setTargetAtTime(value || paused ? 0 : 0.52, context.currentTime, 0.025)
    },
    setPaused(value) {
      paused = value
      if (output) output.gain.setTargetAtTime(value || muted ? 0 : 0.52, context.currentTime, 0.025)
    },
  }
}
