import { isSolved, mistakesOf } from '../game/selectors.ts'
import { eventsBetween } from '../game/events.ts'
import type { GameState } from '../game/game.ts'
import type { GameStore } from '../game/store.ts'
import { cellCenter } from '../layout/stage.ts'
import { runLoop } from '../scene/loop.ts'
import { createScene } from '../scene/scene.ts'
import { popDigit } from '../ui/popDigit.ts'

/** Runs the scene in `host` and keeps it up to date with the game. Returns a stop function. */
export function connectScene(host: HTMLElement, store: GameStore): () => void {
  const scene = createScene(host, {
    onHit: popDigit,
    onWoken: () => {
      store.getState().dispatch({ type: 'notify', notice: { kind: 'snowmanWoken' } })
    },
  })
  const stops: (() => void)[] = []

  const follow = (game: GameState, previous: GameState | null) => {
    scene.lookAt(cellCenter(game.selected))
    scene.setMayDoze(mistakesOf(game).size === 0 && !isSolved(game))
    for (const event of eventsBetween(previous, game)) scene.handle(event)
  }
  stops.push(
    store.subscribe((state, previous) => {
      if (state.game !== previous.game) follow(state.game, previous.game)
    }),
  )

  for (const type of ['pointerdown', 'keydown'] as const) {
    window.addEventListener(type, scene.wake)
    stops.push(() => {
      window.removeEventListener(type, scene.wake)
    })
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const followMotion = () => {
    scene.setCalm(reducedMotion.matches)
  }
  followMotion()
  reducedMotion.addEventListener('change', followMotion)
  stops.push(() => {
    reducedMotion.removeEventListener('change', followMotion)
  })

  follow(store.getState().game, null)
  stops.push(runLoop(scene.advance), scene.destroy)
  return () => {
    for (const stop of stops) stop()
  }
}
