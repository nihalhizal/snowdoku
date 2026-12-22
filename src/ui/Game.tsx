import { Board } from './Board.tsx'
import { Panel } from './Panel.tsx'
import { useKeyboard } from './useKeyboard.ts'

export function Game() {
  useKeyboard()
  return (
    <main className="layout">
      <h1 className="sr-only">Snowdoku</h1>
      <Board />
      <Panel />
    </main>
  )
}
