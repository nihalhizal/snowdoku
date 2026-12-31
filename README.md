# Snowdoku

A calm sudoku in the browser, with a snowman who watches the board. Put a digit where it clashes, and he throws a snowball at the digit it clashes with. Correct it, and a small plow clears the snow.

**[Play it](https://playsnowdoku.vercel.app)**

![A wrong 4 costs a heart, is covered by snow, and a snowball hits the other 4. A pen writes the right 3 over it, and a plow clears the cell. The plow speeds up and the lights on the cabin blink when touched. The last digit solves the puzzle, and a card shows the time.](docs/demo.webp)

- **Mistakes explain themselves.** Text says what clashes and where, next to the snow and the outline.
- **Hints do not give the answer.** The first one names the row, column or box to look at. The second names the cell and the reason.
- **Three lives.** A digit that is shown as wrong costs one. When they run out, start the same puzzle over or pick a new one.
- **Write with a pen.** With an Apple Pencil or another stylus, draw digits straight into the cells, or glide over the board to move around. Unclear writing never costs a life.
- **Progress dresses the snowman.** Each finished box earns him something, and the last one brings a friend. Then a card shows your time and offers the next game.
- **The scene answers.** Touch the snowman and he smiles, the plow and it speeds off in a cloud of smoke, the cabin and its lights blink to a Christmas tune.
- **Calm by default.** The timer only counts up. Leave the page and the game pauses, until you come back and continue. Nothing is lost without asking first. No ads or accounts.
- Notes, undo, full keyboard and screen reader support, Turkish and English, sound (can be turned off), installable, works offline.

## Why it is built this way

**Difficulty is the hardest technique a puzzle needs.** The number of given digits says little about how hard a puzzle is. A solver that works like a person, from naked singles up to X-wing, rates every puzzle. The same solver writes the hints, so a hint is always a step a person could take.

**The generator runs in a Web Worker, because it was measured.** The plan was to add a worker only if generation took more than 50 ms on a 4x slower CPU. Hard puzzles took 218 ms at the median and over a second at worst. See [decision 2](docs/decisions/0002-generate-puzzles-in-a-worker.md).

**The scene never renders React.** The game emits typed events, such as `mistake`, `corrected` and `boxesChanged`. A director turns them into movement, and the characters update the DOM directly. The scene cannot change the game, and ESLint enforces the layer boundaries.

**The clock is passed in.** Tests move time by hand, so "the mistake is corrected while the snowball is in the air" is an ordinary unit test without waiting.

**Showing a wrong digit is a setting, because it is a hint.** When it is off, nothing else gives the digit away either: not the snowman, the lives, the remaining counts, the notes or the finished boxes. Only asking for a hint does, and it names just the box.

**Reduced motion keeps the information.** Nothing falls, flies or drives, but the snow, the outlines and the text still appear, in their final state.

**Handwriting is compared with 25 known shapes, not sent anywhere.** The recognizer is about a hundred lines without a model or a library. It would rather ask again than guess, since a wrong guess costs a life.

**No animation, i18n or audio library.** A tween, a typed dictionary and six generated sounds take a few small files.

## Measurements

Run `npm run build` and then `npm run measure` to repeat them. The script is [`scripts/measure.ts`](scripts/measure.ts).

| What                                              | Result                                            |
| ------------------------------------------------- | ------------------------------------------------- |
| Frame time, idle scene                            | p95 16.7 to 16.8 ms, worst 16.8 ms                |
| Frame time, during mistakes and corrections       | p95 16.7 to 16.8 ms, worst 16.8 to 33.4 ms        |
| Main thread work per frame                        | 3.7 to 4.3 ms idle, 4.0 to 4.7 ms during mistakes |
| Key press to next paint                           | p50 24 ms, p98 32 to 40 ms                        |
| Key press to next paint, with a full undo history | p50 24 to 32 ms, p98 32 to 40 ms                  |
| Cells rendered for one digit                      | 4 to 9 of 81                                      |
| App JavaScript                                    | 295.2 kB, 95.7 kB gzipped                         |
| Puzzle worker                                     | 5.2 kB, 2.1 kB gzipped                            |
| CSS                                               | 22.3 kB, 6.1 kB gzipped                           |

**Conditions.** Two runs on 24 December 2026, with a range where they differ: production build, headless Chromium from Playwright 1.66.1, on an Apple M2 with the CPU slowed down 4x, at 390 x 844 with a pixel ratio of 3. A headless browser on a laptop is not a phone: its graphics work differs, so these numbers show that the main thread keeps up, not how a certain phone feels. The sizes are from 31 December, after small changes to the dialogs and the tablet layout. The times are from before those changes.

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
| `npm run test:android`                                      | Only the Android ones among them                                    |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Static checks                                                       |
| `npm run measure`                                           | The measurements above                                              |

Decisions with their reasons are in [`docs/decisions`](docs/decisions).

## Known limits

- **Tests run in Chromium only.** Safari and Firefox are not covered automatically, and the Android tests imitate a phone and tablets (screen, touch and user agent) instead of using real ones.
- **Phones held sideways have to scroll,** because the board and the keys do not fit next to each other in full.
- **Two open tabs do not sync.** The tab that saved last wins.
- **Handwriting is tested with generated drawings and a simulated pen,** not with samples from many people.
- **Games stay on the device.** There is no account, so there is nothing to move them with.
- **Hints stop at X-wing.** The app never generates a puzzle that needs more.
- **Vibration does not work on iPhones,** which do not offer it to web pages. The setting is hidden there.

## Thanks

- [emilkowalski/skills](https://github.com/emilkowalski/skills) for the agent skills on motion, mobile and UI stress testing, and [mattpocock/skills](https://github.com/mattpocock/skills) for the one on test-driven development.
- [Impeccable](https://github.com/pbakaus/impeccable) for the design audit that pointed to a contrast problem.
- [Nunito](https://github.com/googlefonts/nunito), used under the SIL Open Font License.

## License

[MIT](LICENSE)
