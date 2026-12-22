type OnProgress = (progress: number) => void

export interface Clock {
  /** Milliseconds of scene time. It stands still while the scene is paused. */
  readonly now: number
  /** True when nothing should move. States still change, but at once. */
  readonly calm: boolean
  setCalm: (calm: boolean) => void
  advance: (ms: number) => void
  /** Calls `onProgress` with 0..1 on every frame. Returns a function that cancels the tween. */
  tween: (duration: number, onProgress: OnProgress) => () => void
}

interface Tween {
  start: number
  duration: number
  onProgress: OnProgress
}

/** The scene's only source of time. Tests advance it by hand. */
export function createClock(): Clock {
  let now = 0
  let calm = false
  const tweens = new Set<Tween>()

  return {
    get now() {
      return now
    },
    get calm() {
      return calm
    },
    setCalm(value) {
      calm = value
      if (!calm) return
      for (const tween of tweens) {
        tweens.delete(tween)
        tween.onProgress(1)
      }
    },
    advance(ms) {
      now += ms
      for (const tween of tweens) {
        const progress = Math.min(1, (now - tween.start) / tween.duration)
        if (progress === 1) tweens.delete(tween)
        tween.onProgress(progress)
      }
    },
    tween(duration, onProgress) {
      if (calm) {
        onProgress(1)
        return () => {}
      }
      const tween = { start: now, duration, onProgress }
      tweens.add(tween)
      return () => {
        tweens.delete(tween)
      }
    },
  }
}
