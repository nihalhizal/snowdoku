import type { ReactNode } from 'react'
import { Board } from './Board.tsx'
import { Panel } from './Panel.tsx'
import { SolvedDialog } from './SolvedDialog.tsx'
import { useKeyboard } from './useKeyboard.ts'

/** `scene` is drawn around the board. The UI does not know what it is. */
export function Game({ scene }: { scene: ReactNode }) {
  useKeyboard()
  return (
    <main className="layout">
      <h1 className="sr-only">Snowdoku</h1>
      <Board scene={scene} />
      <Panel />
      <SolvedDialog />
    </main>
  )
}
