export type Sound = 'impact' | 'sweep' | 'engine' | 'giggle' | 'box' | 'solved'

/** Schedules a sound from now on. Everything is generated, so there are no files to load. */
export function playSound(context: BaseAudioContext, sound: Sound) {
  const start = context.currentTime
  switch (sound) {
    case 'impact':
      noise(context, { start, length: 0.16, peak: 0.3, filter: 'lowpass', from: 900, to: 250 })
      break
    case 'sweep':
      // As long as the plow takes to clear a cell.
      noise(context, { start, length: 0.56, peak: 0.12, filter: 'bandpass', from: 900, to: 2200 })
      break
    case 'engine':
      engine(context, start)
      break
    case 'giggle':
      giggle(context, start)
      break
    case 'box':
      bell(context, start, 784)
      break
    case 'solved':
      ;[523.25, 659.25, 783.99].forEach((frequency, index) => {
        bell(context, start + index * 0.17, frequency)
      })
  }
}

interface Noise {
  start: number
  length: number
  peak: number
  filter: BiquadFilterType
  /** The filter glides between these frequencies. */
  from: number
  to: number
}

/** Snow is noise: a low, short burst sounds like a thud, and a higher, longer one like a brush. */
function noise(context: BaseAudioContext, options: Noise) {
  const { start, length, peak, from, to } = options
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * length), context.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1

  const source = context.createBufferSource()
  source.buffer = buffer
  const filter = context.createBiquadFilter()
  filter.type = options.filter
  filter.frequency.setValueAtTime(from, start)
  filter.frequency.exponentialRampToValueAtTime(to, start + length)

  const volume = context.createGain()
  volume.gain.setValueAtTime(0, start)
  volume.gain.linearRampToValueAtTime(peak, start + length * 0.12)
  volume.gain.linearRampToValueAtTime(0, start + length)

  source.connect(filter).connect(volume).connect(context.destination)
  source.start(start)
}

/**
 * A small tractor: separate, soft puffs that come faster and slow down again, for as long as one
 * touch keeps the plow fast.
 */
function engine(context: BaseAudioContext, start: number) {
  const length = 0.95
  const rate = context.sampleRate
  const buffer = context.createBuffer(1, Math.ceil(rate * length), rate)
  const samples = buffer.getChannelData(0)
  let turn = 0
  let puffs = 0
  let age = 0
  for (let i = 0; i < samples.length; i++) {
    const time = i / rate
    // Puffs per second.
    turn += (13 + 15 * Math.sin(Math.PI * Math.min(1, time / length)) ** 2) / rate
    age += 1 / rate
    if (turn >= 1) {
      turn -= 1
      puffs++
      age = 0
    }
    // The second tone keeps it audible on the small speaker of a phone.
    const thump =
      Math.sin(2 * Math.PI * 105 * age) + 0.6 * Math.sin(2 * Math.PI * 230 * age + 0.4 * puffs)
    const breath = (Math.random() * 2 - 1) * 0.5 * Math.exp(-age / 0.008)
    // Every other puff is weaker, like in a motor with two cylinders.
    const strength = puffs % 2 === 0 ? 1 : 0.7
    samples[i] = strength * Math.min(1, age / 0.002) * (thump * Math.exp(-age / 0.02) + breath)
  }

  const source = context.createBufferSource()
  source.buffer = buffer
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 1100
  const volume = context.createGain()
  volume.gain.setValueAtTime(0, start)
  volume.gain.linearRampToValueAtTime(0.2, start + 0.06)
  volume.gain.setValueAtTime(0.2, start + 0.6)
  volume.gain.linearRampToValueAtTime(0, start + length)
  source.connect(filter).connect(volume).connect(context.destination)
  source.start(start)
}

/** Start and pitch of every "hi". Laughing people get faster and lower towards the end. */
const LAUGH = [
  [0, 500],
  [0.17, 560],
  [0.33, 510],
  [0.48, 450],
] as const

/** "Hi hi hi" in a high, small voice: breath for every h, and a tone shaped by a mouth. */
function giggle(context: BaseAudioContext, start: number) {
  const length = 0.7
  const voice = context.createOscillator()
  voice.type = 'sawtooth'
  const voiced = context.createGain()
  voiced.gain.setValueAtTime(0, start)

  for (const [offset, pitch] of LAUGH) {
    const at = start + offset
    voice.frequency.setValueAtTime(pitch * 0.92, at)
    voice.frequency.linearRampToValueAtTime(pitch * 1.08, at + 0.06)
    voice.frequency.linearRampToValueAtTime(pitch * 0.9, at + 0.13)
    voiced.gain.setValueAtTime(0, at + 0.025)
    voiced.gain.linearRampToValueAtTime(1, at + 0.05)
    voiced.gain.linearRampToValueAtTime(0, at + 0.13)
    noise(context, {
      start: at,
      length: 0.07,
      peak: 0.045,
      filter: 'bandpass',
      from: 2200,
      to: 2800,
    })
  }

  // The resonances of a small mouth that says "i".
  for (const [frequency, sharpness, peak] of [
    [520, 1.5, 0.23],
    [2700, 6, 0.16],
    [3500, 7, 0.07],
  ] as const) {
    const mouth = context.createBiquadFilter()
    mouth.type = 'bandpass'
    mouth.frequency.value = frequency
    mouth.Q.value = sharpness
    const volume = context.createGain()
    volume.gain.value = peak
    voiced.connect(mouth).connect(volume).connect(context.destination)
  }
  voice.connect(voiced)
  voice.start(start)
  voice.stop(start + length)
}

/** A soft bell: the note, and a quieter overtone that fades sooner. */
function bell(context: BaseAudioContext, start: number, frequency: number) {
  for (const [ratio, peak, length] of [
    [1, 0.12, 1.1],
    [2.76, 0.03, 0.4],
  ] as const) {
    const tone = context.createOscillator()
    tone.frequency.value = frequency * ratio
    const volume = context.createGain()
    volume.gain.setValueAtTime(0, start)
    volume.gain.linearRampToValueAtTime(peak, start + 0.008)
    volume.gain.exponentialRampToValueAtTime(0.0001, start + length)
    tone.connect(volume).connect(context.destination)
    tone.start(start)
    tone.stop(start + length)
  }
}
