import { useRef, useState } from 'react'
import { DIFFICULTIES, type Difficulty } from '../engine/difficulty.ts'
import { completedBoxes, isOver } from '../game/selectors.ts'
import { ConfirmDialog } from './ConfirmDialog.tsx'
import { Controls } from './Controls.tsx'
import { SettingsDialog } from './SettingsDialog.tsx'
import { noticeText } from './noticeText.ts'
import { useDelayed } from './useDelayed.ts'
import { useGame, useGameStore } from './useGame.ts'
import { useMessages } from './useSettings.ts'

export function Panel() {
  const text = useMessages()
  const store = useGameStore()
  const current = useGame(({ game }) => game.puzzle.difficulty)
  const [asking, setAsking] = useState<Difficulty | null>(null)
  const asker = useRef<HTMLButtonElement>(null)

  const start = (next: Difficulty) => {
    void store.getState().newGame(next)
  }
  const answer = (act?: () => void) => () => {
    setAsking(null)
    // Before acting, because focus scrolls to the button and a new game scrolls back to the board.
    asker.current?.focus()
    act?.()
  }

  return (
    <div className="panel">
      <div className="message">
        <Message />
      </div>
      <Controls />
      <div className="levels" role="group" aria-label={text.newGame}>
        {DIFFICULTIES.map((choice) => (
          <button
            key={choice}
            type="button"
            className="button"
            aria-pressed={choice === current}
            onClick={(event) => {
              const { game } = store.getState()
              if (game.past.length === 0 || isOver(game)) {
                start(choice)
              } else {
                asker.current = event.currentTarget
                setAsking(choice)
              }
            }}
          >
            {text.difficulty[choice]}
          </button>
        ))}
      </div>
      <div className="footer">
        <Progress />
        <SettingsDialog />
      </div>
      {asking && (
        <ConfirmDialog
          choice={asking}
          onStart={answer(() => {
            start(asking)
          })}
          onRestart={answer(() => {
            store.getState().dispatch({ type: 'restart' })
          })}
          onCancel={answer()}
        />
      )}
    </div>
  )
}

function Message() {
  const text = useMessages()
  const notice = useGame(({ game }) => game.notice)
  const waiting = useDelayed(
    useGame((state) => state.preparing),
    200,
  )
  const message = waiting ? text.preparing : noticeText(notice, text)

  // Stays mounted, because screen readers only announce changes inside a live region.
  return <p role="status">{message}</p>
}

function Progress() {
  const text = useMessages()
  const empty = useGame(({ game }) => game.values.filter((value) => value === 0).length)
  const boxes = useGame(({ game }) => completedBoxes(game))

  return (
    <p className="progress">
      {empty === 0 && boxes === 9 ? text.allDone : text.progress(empty, boxes)}
    </p>
  )
}
