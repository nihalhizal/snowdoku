import type { Clock } from './clock.ts'

export interface Step {
  duration: number
  onProgress: (progress: number) => void
}

/**
 * Runs steps one after another and returns a function that cancels the rest.
 * Steps are functions, so each one can start from wherever things are by then.
 */
export function play(clock: Clock, steps: readonly (() => Step)[]): () => void {
  let cancelled = false
  let cancelStep = () => {}

  function run(index: number) {
    const step = steps[index]?.()
    if (!step) return
    cancelStep = clock.tween(step.duration, (progress) => {
      step.onProgress(progress)
      if (progress === 1 && !cancelled) run(index + 1)
    })
  }
  run(0)

  return () => {
    cancelled = true
    cancelStep()
  }
}
