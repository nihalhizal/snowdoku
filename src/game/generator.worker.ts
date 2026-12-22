import { generatePuzzle } from '../engine/generator.ts'
import type { GenerateRequest, GenerateResponse } from './workerGenerator.ts'

addEventListener('message', ({ data }: MessageEvent<GenerateRequest>) => {
  const { id, seed, difficulty } = data
  const response: GenerateResponse = { id, puzzle: generatePuzzle(seed, difficulty) }
  postMessage(response)
})
