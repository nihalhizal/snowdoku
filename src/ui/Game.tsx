import { type ReactNode, useEffect } from 'react'
import { isOver } from '../game/selectors.ts'
import { Board } from './Board.tsx'
import { LostDialog } from './LostDialog.tsx'
import { Panel } from './Panel.tsx'
import { PausedDialog } from './PausedDialog.tsx'
import { SolvedDialog } from './SolvedDialog.tsx'
import { useGame, useGameStore } from './useGame.ts'
import { useKeyboard } from './useKeyboard.ts'

/** `scene` is drawn around the board. The UI does not know what it is. */
export function Game({ scene }: { scene: ReactNode }) {
  useKeyboard()
  const store = useGameStore()
  // A pen can finish the game just after the player has left. Then there is nothing to resume.
  const paused = useGame((state) => state.paused && !isOver(state.game))

  // On small phones the buttons for a new game are below the board, and the board is out of sight.
  useEffect(
    () =>
      store.subscribe(({ game }, { game: previous }) => {
        if (game.puzzle !== previous.puzzle) document.documentElement.scrollTop = 0
      }),
    [store],
  )

  return (
    <main className="layout">
      <h1 className="sr-only">Snowdoku</h1>
      <Board scene={scene} />
      <Panel />
      <SolvedDialog />
      <LostDialog />
      {paused && <PausedDialog />}
    </main>
  )
}
