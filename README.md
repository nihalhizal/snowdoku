# Snowdoku

A calm sudoku in the browser, with a snowman who watches the board. It has a daily puzzle, hints that explain instead of answering, Turkish and English, and works offline.

## Measurements

Run `npm run build` and then `npm run measure` to repeat them. The script is [`scripts/measure.ts`](scripts/measure.ts).

| What                                              | Result                                            |
| ------------------------------------------------- | ------------------------------------------------- |
| Frame time, idle scene                            | p95 16.7 ms, worst 16.8 ms                        |
| Frame time, during mistakes and corrections       | p95 16.8 ms, worst 16.8 ms                        |
| Main thread work per frame                        | 3.3 to 3.9 ms idle, 3.9 to 4.6 ms during mistakes |
| Key press to next paint                           | p50 24 ms, p98 32 ms                              |
| Key press to next paint, with a full undo history | p50 24 ms, p98 32 to 40 ms                        |
| Cells rendered for one digit                      | 4 to 9 of 81                                      |
| App JavaScript                                    | 279.7 kB, 90.6 kB gzipped                         |
| Puzzle worker                                     | 5.2 kB, 2.1 kB gzipped                            |
| CSS                                               | 18.5 kB, 5.1 kB gzipped                           |

**Conditions.** Two runs on 22 December 2026, with a range where they differ: production build, headless Chromium from Playwright 1.66.1, on an Apple M2 with the CPU slowed down 4x, at 390 x 844 with a pixel ratio of 3. A headless browser on a laptop is not a phone: its graphics work differs, so these numbers show that the main thread keeps up, not how a certain phone feels.

**Frames.** Gaps between `requestAnimationFrame` calls. At 60 Hz, 16.7 ms means that no frame was missed. Main thread work is Chromium's `TaskDuration` divided by the number of frames.

**Key presses.** 36 presses: a wrong digit, a correction and the right digit in each of 12 cells. Durations come from the Event Timing API, which rounds them to 8 ms and leaves out anything under 16 ms. The script counts those as 8 ms. A full undo history holds 200 steps, all of which are saved after every press.

**Rendered cells.** The range over every empty cell of the easy puzzle with seed 2026. A digit renders its own cell and the cells that show the same digit, because those light up. [`src/ui/renders.test.tsx`](src/ui/renders.test.tsx) checks this on every run.

## Development

Use the Node version in `.nvmrc`.

| Command                                                     |                                                                     |
| ----------------------------------------------------------- | ------------------------------------------------------------------- |
| `npm run dev`                                               | Dev server                                                          |
| `npm test`                                                  | Unit tests                                                          |
| `npm run test:e2e`                                          | Browser tests with Playwright and axe, against the production build |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Static checks                                                       |
| `npm run measure`                                           | The measurements above                                              |

Decisions with their reasons are in [`docs/decisions`](docs/decisions).
