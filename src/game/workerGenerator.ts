import type { Difficulty } from '../engine/difficulty.ts'
import { generatePuzzle, type Puzzle } from '../engine/generator.ts'
import { randomSeed } from './randomSeed.ts'

export interface GenerateRequest {
  id: number
  seed: number
  difficulty: Difficulty
}

export interface GenerateResponse {
  id: number
  puzzle: Puzzle
}

/** Generates random puzzles off the main thread. See docs/decisions/0002. */
export function createWorkerGenerator(): (difficulty: Difficulty) => Promise<Puzzle> {
  const worker = new Worker(new URL('./generator.worker.ts', import.meta.url), { type: 'module' })
  const waiting = new Map<number, { request: GenerateRequest; resolve: (puzzle: Puzzle) => void }>()
  let nextId = 0
  let failed = false

  worker.addEventListener('message', ({ data }: MessageEvent<GenerateResponse>) => {
    waiting.get(data.id)?.resolve(data.puzzle)
    waiting.delete(data.id)
  })

  // If the worker cannot load, a short freeze is better than a game that never starts.
  worker.addEventListener('error', () => {
    failed = true
    for (const { request, resolve } of waiting.values()) {
      resolve(generatePuzzle(request.seed, request.difficulty))
    }
    waiting.clear()
  })

  return (difficulty) =>
    new Promise((resolve) => {
      const request = { id: nextId++, seed: randomSeed(), difficulty }
      if (failed) {
        resolve(generatePuzzle(request.seed, difficulty))
        return
      }
      waiting.set(request.id, { request, resolve })
      worker.postMessage(request)
    })
}
