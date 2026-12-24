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
      ;[620, 740, 880].forEach((frequency, index) => {
        chirp(context, start + index * 0.1, frequency)
      })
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

/** A small motor that revs up and falls back, as long as one touch keeps the plow fast. */
function engine(context: BaseAudioContext, start: number) {
  const length = 0.95
  const tone = context.createOscillator()
  tone.type = 'sawtooth'
  tone.frequency.setValueAtTime(70, start)
  tone.frequency.exponentialRampToValueAtTime(190, start + 0.3)
  tone.frequency.exponentialRampToValueAtTime(85, start + length)
  // Takes the edge off, but leaves enough for the small speaker of a phone.
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 750

  const volume = context.createGain()
  volume.gain.setValueAtTime(0, start)
  volume.gain.linearRampToValueAtTime(0.13, start + 0.08)
  volume.gain.setValueAtTime(0.13, start + 0.5)
  volume.gain.linearRampToValueAtTime(0, start + length)
  tone.connect(filter).connect(volume).connect(context.destination)
  tone.start(start)
  tone.stop(start + length)
}

/** One "hi" of a giggle: a short tone that slides up. */
function chirp(context: BaseAudioContext, start: number, frequency: number) {
  const tone = context.createOscillator()
  tone.type = 'triangle'
  tone.frequency.setValueAtTime(frequency, start)
  tone.frequency.exponentialRampToValueAtTime(frequency * 1.35, start + 0.08)
  const volume = context.createGain()
  volume.gain.setValueAtTime(0, start)
  volume.gain.linearRampToValueAtTime(0.14, start + 0.015)
  volume.gain.linearRampToValueAtTime(0, start + 0.09)
  tone.connect(volume).connect(context.destination)
  tone.start(start)
  tone.stop(start + 0.09)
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
