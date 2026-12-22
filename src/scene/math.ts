export const lerp = (from: number, to: number, progress: number) => from + (to - from) * progress

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

export const easeOut = (t: number) => 1 - (1 - t) ** 4

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

/** Rises from 0 to 1 and comes back. */
export const arch = (t: number) => Math.sin(t * Math.PI)
