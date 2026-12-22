export type Sound = 'impact' | 'sweep' | 'box' | 'solved'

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
