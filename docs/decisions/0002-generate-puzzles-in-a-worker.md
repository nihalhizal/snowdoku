# 2. Generate puzzles in a Web Worker

Date: 2026-12-22. Status: accepted. The worker is added in step 3, together with the UI that uses it.

## Context

We agreed not to add a worker up front, and to add one only if generation takes more than 50 ms with a 4x CPU slowdown.

Difficulty depends on the hardest technique a puzzle needs, not on its clue count. The generator therefore carves random puzzles until one has the requested rating. Hard puzzles (hidden pair or X-wing) are rare, so they take many attempts.

## Measurement

`generatePuzzle` bundled with Rolldown and run on the main thread of headless Chrome 159 on an Apple M2. CPU slowdown was set with `Emulation.setCPUThrottlingRate` over the DevTools protocol, after a warm-up of 20 puzzles. Each row uses seeds from 0 upward, within a fixed time budget. Times are in milliseconds.

| Slowdown | Difficulty | Puzzles | p50   | p95    | Max    |
| -------- | ---------- | ------- | ----- | ------ | ------ |
| 1x       | easy       | 200     | 0.3   | 0.3    | 0.4    |
| 1x       | medium     | 200     | 10.1  | 33.7   | 72.2   |
| 1x       | hard       | 171     | 61.5  | 326.9  | 559.5  |
| 4x       | easy       | 200     | 1.0   | 1.4    | 1.7    |
| 4x       | medium     | 101     | 47.1  | 122.3  | 169.8  |
| 4x       | hard       | 49      | 217.6 | 1334.5 | 1395.9 |

The 4x hard row has only 49 samples, so its p95 is a rough figure.

## Decision

Generate puzzles in a Web Worker. Medium and hard both exceed the limit, and hard exceeds it even without a slowdown.

We also tried removing a clue only while the puzzle stays solvable with the techniques of the target level. It needs fewer attempts, but each one costs more: the median was slower at every level, so we kept the simpler approach.

## Consequences

- Starting a game is asynchronous, so the UI needs a waiting state.
- The engine stays synchronous and unaware of the worker, which keeps it easy to test.

## Update, 24 December 2026

Medium puzzles now keep 34 given digits instead of 28, because 28 was close to hard (24) and far from easy (46). Fewer of them need a medium technique, so they take more attempts: p50 40 ms, p95 175 ms, max 296 ms over 200 seeds in Node 26 on the same machine without a slowdown. The table above is older and shows the time with 28. This makes the worker more useful, not less.
