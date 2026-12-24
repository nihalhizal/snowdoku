export type Sound = 'impact' | 'sweep' | 'engine' | 'ugh' | 'jingle' | 'box' | 'solved'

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
    case 'ugh':
      ugh(context, start)
      break
    case 'jingle':
      jingle(context, start)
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

/** A short, surprised "ugh" in a small voice: the pitch falls while the mouth closes. */
function ugh(context: BaseAudioContext, start: number) {
  const end = start + 0.3
  const voice = context.createOscillator()
  voice.type = 'sawtooth'
  voice.frequency.setValueAtTime(270, start)
  voice.frequency.linearRampToValueAtTime(310, start + 0.05)
  voice.frequency.exponentialRampToValueAtTime(165, end)

  const voiced = context.createGain()
  voiced.gain.setValueAtTime(0, start)
  voiced.gain.linearRampToValueAtTime(1, start + 0.03)
  voiced.gain.linearRampToValueAtTime(0.75, start + 0.16)
  voiced.gain.linearRampToValueAtTime(0, end)
  voice.connect(voiced)

  // The resonances of a mouth that goes from an open "u" towards a "g".
  for (const [open, closed, sharpness, peak] of [
    [820, 420, 4, 0.34],
    [1450, 1050, 7, 0.2],
    [3100, 2700, 9, 0.07],
  ] as const) {
    const mouth = context.createBiquadFilter()
    mouth.type = 'bandpass'
    mouth.Q.value = sharpness
    mouth.frequency.setValueAtTime(open, start + 0.12)
    mouth.frequency.exponentialRampToValueAtTime(closed, end)
    const volume = context.createGain()
    volume.gain.value = peak
    voiced.connect(mouth).connect(volume).connect(context.destination)
  }
  voice.start(start)
  voice.stop(end)
  // A little breath makes it less like a machine.
  noise(context, { start, length: 0.2, peak: 0.02, filter: 'bandpass', from: 1700, to: 1100 })
}

/** The first line of the chorus of "Jingle Bells" (1857): beat and pitch. */
const CHORUS = [
  [0, 987.77],
  [1, 987.77],
  [2, 987.77],
  [4, 987.77],
  [5, 987.77],
  [6, 987.77],
  [8, 987.77],
  [9, 1174.66],
  [10, 783.99],
  [11.5, 880],
  [12, 987.77],
] as const
const BEAT = 0.2
/** Unrelated high tones, which is what makes a small bell sound like metal. */
const SLEIGH_BELL = [3870, 4630, 5410, 6290, 7230, 8110]

/** A music box with sleigh bells, for as long as the lights on the roof blink. */
function jingle(context: BaseAudioContext, start: number) {
  for (const [beat, frequency] of CHORUS) {
    bell(context, start + beat * BEAT, frequency, { peak: 0.07, length: 0.8 })
  }

  const rate = context.sampleRate
  const shake = context.createBuffer(1, Math.ceil(rate * 0.16), rate)
  const samples = shake.getChannelData(0)
  for (const tone of SLEIGH_BELL) {
    for (let i = 0; i < samples.length; i++) {
      const time = i / rate
      samples[i] =
        (samples[i] ?? 0) +
        Math.sin(2 * Math.PI * tone * time) * Math.min(1, time / 0.004) * Math.exp(-time / 0.035)
    }
  }
  const volume = context.createGain()
  volume.gain.value = 0.012
  volume.connect(context.destination)
  for (let beat = 0; beat <= 14; beat += 2) {
    const source = context.createBufferSource()
    source.buffer = shake
    source.connect(volume)
    source.start(start + beat * BEAT)
  }
}

/** A soft bell: the note, and a quieter overtone that fades sooner. */
function bell(
  context: BaseAudioContext,
  start: number,
  frequency: number,
  { peak: loudest = 0.12, length: longest = 1.1 } = {},
) {
  for (const [ratio, peak, length] of [
    [1, loudest, longest],
    [2.76, loudest / 4, longest * 0.36],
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
