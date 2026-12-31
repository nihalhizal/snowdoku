# Snowdoku

A web sudoku with small characters living around the board. It is a portfolio project: code quality, reasoned decisions and measured results matter as much as looks.

Talk to the user in **Turkish**. Write code, commits, README and docs in **English**.

## Working rules

1. Do one roadmap step at a time, then stop until the user says to continue.
2. End each step by reporting: what was done, files changed, why, how it was verified (command and result), what to try by hand, and the next step.
3. Make small commits. Each is one logical change that builds on its own. Use Conventional Commits.
4. Never push, open a PR or deploy without explicit approval. List the commits first. Approval covers one push only.
5. Never add `Co-Authored-By: Claude`, "Generated with Claude Code", session links or similar to commits or PRs.
6. Do not change the design (characters, colors, scenes, effects, names) without asking first.
7. Never report a measurement or test that was not run. Say so when something does not work.
8. Object when a decision looks wrong, and recommend the best option with the reason.
9. Justify each new dependency in one sentence. Do not add one for something a few lines can do.

A step is done only when `typecheck`, `lint`, `format:check`, `test`, `build` and `test:e2e` all pass.

## Commands

Use the Node version in `.nvmrc` (`nvm use`).

- `npm run dev`: dev server
- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`: the CI checks
- `npm run test:e2e`: Playwright and axe against the production build (also in CI). Needs `npx playwright install chromium --only-shell` once.
- `npm run test:android`: only the Android part of `test:e2e`, in Chromium that imitates a Pixel 7
- `npm run format`: apply Prettier
- `npm run measure`: the numbers in README.md, from the last build. Update README.md when they change.
- `npx vitest run <file>`: a single test file

## Design

`docs/prototype/index.html` is the approved reference for look, characters, colors, timing and copy. Do not port its code as is.

- Snow gathers on the board's top edge, where the snowman lives. The plow, driven by a bird in a green beret, clears the snow at the bottom. Digits stay plain and readable. Characters enter cells only in response to an event.
- **Snowman:** looks at the selected cell, breathes, blinks, dozes off after 25 s without input, and is happy when touched.
- **Conflicting mistake:** the digit appears at once, snow covers the cell (digit still readable), and the snowman throws a snowball at the conflicting digit. Text says why and where.
- **Wrong but not conflicting:** no snowball; the snowman shakes his head. Can be turned off in settings, because it gives a hint. When off, nothing else may reveal it either, including the lives and the remaining-digit counts.
- **Correction:** the plow hops to the cell, clears it and returns. Several corrections queue up.
- **Plow, touched:** speeds up for a moment, nose up, with smoke behind it. Not while it clears a cell.
- **Cabin, touched:** the lights on the roof blink in turns for a few seconds, about once per second, to a short Christmas tune.
- **Progress:** each finished box earns a part: scarf, three buttons, two mittens, hat, pompom. The ninth lights the cabin and brings a small friend.
- **Solved:** once the wave over the board is done, a snow-capped card congratulates the player with the time and offers the next game.
- **Pen:** writes digits (or notes) straight into the cells. A tap selects, and a line that leaves its cell moves the selection along. Unclear writing asks again instead of guessing, because a wrong guess would cost a life.
- **Hint:** never gives the answer. First the row, column or box to look at; on the second press, the cell and the reason.
- **Time:** counted up in the sky above the board, only while the page is visible. It never runs out. Coming back to a game with moves, by tab or by reload, shows a card, and the time waits until it is closed. Without moves, a reload starts at zero.
- **Lives:** three per game. Entering a digit that is shown as a mistake costs one; undo does not bring it back. At zero the board locks, and a card with the time lets the player start over or pick a new game. It cannot be dismissed.
- No ads or required sign-up. Winter only for now, but keep the scene separable.

## Stack

React 19, TypeScript `~6.0` (`typescript-eslint` requires `<6.1`), Vite 8, Tailwind 4, Zustand 5, Vitest, fast-check, React Testing Library, Playwright, axe, vite-plugin-pwa. ESLint 9: see `docs/decisions/0001-stay-on-eslint-9.md`. Install each one in the step that first needs it.

- No backend.
- No animation library and no i18n library.
- Puzzles are generated in a Web Worker: see `docs/decisions/0002-generate-puzzles-in-a-worker.md`. The engine itself stays synchronous.
- Changing the generator, rng or techniques can change the puzzle for a given seed. The seed 2026 tests guard this.

## Architecture

```
src/
  engine/   pure TS: board, solver, techniques, humanSolver, difficulty, generator, rng
  layout/   pure TS: board geometry shared by ui and scene
  game/     reducer, actions, undo, Zustand store, persistence, game events
  scene/    clock, tween, snowman, plow, snowfield, particles, director
  pen/      pure TS: reads handwritten digits
  ui/       Board, Cell, NumberPad, Hint, Settings
  i18n/     typed tr/en dictionary
  sound/    six generated sounds and their player
  settings/ settings store, defaults, persistence
  app/      composition root: connects game, scene and ui
```

- Dependencies point `ui -> game -> engine`. ESLint enforces the layer boundaries in `eslint.config.js`.
- `scene` never changes the game. It listens to typed events from `game`, listed in `src/game/events.ts`.
- The director turns events into character behavior. Each character is a typed state machine. Plow jobs wait in a queue.
- Animation frames never trigger a React render; characters update through refs.
- The clock is injectable, so tests advance time by hand.
- Game state is serializable and survives a reload. Cells subscribe with narrow selectors.
- Design tokens live only in `src/index.css`.

## Motion and accessibility

Before animation work, read the relevant skill: `apple-design`, `animate`, `choreograph`, `mobile-native`. If a skill conflicts with this file, this file wins.

- Digit entry, selection and keyboard movement are instant, with no animation.
- No animation blocks input. Correcting a mistake while the snowball is in flight cancels cleanly and leaves no snow or snowball behind.
- No flashing. Snowfall and idle motion stay calm and never pass in front of digits.
- The loop stops while the tab is hidden. Settings include "calm the scene".
- `prefers-reduced-motion`: no snowfall, throwing or driving. Snow cover, marks and text appear in their final state, with the same information.
- Mistakes are never shown by color alone: use snow, outline, text and `aria-live` together.
- Sound and vibration are optional. Sound is on by default, but browsers keep it silent until the first touch or key press.
- At 360 px width, the board and number keys fit without scrolling.

## Skills

Skill folders are git-ignored; `skills-lock.json` is committed. Restore them with `npx skills@latest install`.
