import { playSound, type Sound } from './sounds.ts'

export interface SoundPlayer {
  /** Starting the audio took 156 ms on a 4x slower CPU. Do it before the first touch needs that. */
  prepare: () => void
  /** Browsers allow sound only after a tap or a key press. Call this from one. */
  unlock: () => void
  /** Silent until unlocked. */
  play: (sound: Sound) => void
  close: () => void
}

export function createSoundPlayer(): SoundPlayer {
  let context: AudioContext | null = null

  const prepare = () => (context ??= new AudioContext())

  return {
    prepare,
    unlock() {
      const context = prepare()
      // Phones also pause it when the app goes to the background.
      if (context.state !== 'running') context.resume().catch(() => {})
    },
    play(sound) {
      if (context) playSound(context, sound)
    },
    close() {
      context?.close().catch(() => {})
      context = null
    },
  }
}
