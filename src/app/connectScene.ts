import { completedBoxes, isSolved, mistakesOf } from '../game/selectors.ts'
import { eventsBetween } from '../game/events.ts'
import type { GameState } from '../game/game.ts'
import type { GameStore } from '../game/store.ts'
import { cellCenter } from '../layout/stage.ts'
import { runLoop } from '../scene/loop.ts'
import { createScene } from '../scene/scene.ts'
import type { SettingsStore } from '../settings/settings.ts'
import { createSoundPlayer } from '../sound/player.ts'
import type { Sound } from '../sound/sounds.ts'
import { popDigit } from '../ui/popDigit.ts'

/** Runs the scene in `host` and keeps it up to date with the game. Returns a stop function. */
export function connectScene(
  host: HTMLElement,
  store: GameStore,
  settings: SettingsStore,
): () => void {
  const player = createSoundPlayer()
  const play = (sound: Sound) => {
    if (settings.getState().settings.sound) player.play(sound)
  }
  const scene = createScene(host, {
    popDigit,
    onImpact: () => {
      play('impact')
      // Missing on iPhones.
      if (settings.getState().settings.vibration && 'vibrate' in navigator) navigator.vibrate(18)
    },
    onSweep: () => {
      play('sweep')
    },
    onBoost: () => {
      play('engine')
    },
    onTwinkle: () => {
      play('jingle')
    },
    onPoke: () => {
      play('snowSqueeze')
    },
    onWoken: () => {
      store.getState().dispatch({ type: 'notify', notice: { kind: 'snowmanWoken' } })
    },
  })
  const stops: (() => void)[] = []

  const follow = (game: GameState, previous: GameState | null) => {
    scene.lookAt(cellCenter(game.selected))
    scene.setMayDoze(mistakesOf(game).size === 0 && !isSolved(game))
    for (const event of eventsBetween(previous, game)) {
      scene.handle(event)
      if (event.type !== 'boxesChanged' || !previous) continue
      if (event.boxes === 9) play('solved')
      else if (event.boxes > completedBoxes(previous)) play('box')
    }
  }
  stops.push(
    store.subscribe((state, previous) => {
      if (state.game !== previous.game) follow(state.game, previous.game)
    }),
  )

  const onInput = () => {
    scene.wake()
    if (settings.getState().settings.sound) player.unlock()
  }
  // After the first paint.
  const preparing = window.setTimeout(() => {
    if (settings.getState().settings.sound) player.prepare()
  })
  stops.push(() => {
    window.clearTimeout(preparing)
  })
  // Some phones do not count the start of a touch as permission for sound, only its end.
  for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) {
    // Before the scene hears of it, so that the very first touch can already be heard.
    window.addEventListener(type, onInput, { capture: true })
    stops.push(() => {
      window.removeEventListener(type, onInput, { capture: true })
    })
  }
  stops.push(
    player.close,
    settings.subscribe(({ settings: { sound } }, { settings: before }) => {
      if (!sound || before.sound) return
      // Turning sound on plays a sample.
      player.unlock()
      player.play('box')
    }),
  )

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const followMotion = () => {
    scene.setCalm(reducedMotion.matches || settings.getState().settings.calmScene)
  }
  followMotion()
  stops.push(settings.subscribe(followMotion))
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
