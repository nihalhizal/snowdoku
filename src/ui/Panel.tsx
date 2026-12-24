import { useRef, useState } from 'react'
import { completedBoxes, isOver } from '../game/selectors.ts'
import { type Choice, choiceName, choiceOf, CHOICES } from './choices.ts'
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
  const current = useGame(({ game }) => choiceOf(game))
  const [asking, setAsking] = useState<Choice | null>(null)
  const asker = useRef<HTMLButtonElement>(null)

  const start = (next: Choice) => {
    void store.getState().newGame(next)
  }
  const answer = (act?: () => void) => () => {
    setAsking(null)
    act?.()
    asker.current?.focus()
  }

  return (
    <div className="panel">
      <div className="message">
        <Message />
      </div>
      <Controls />
      <div className="levels" role="group" aria-label={text.newGame}>
        {CHOICES.map((choice) => (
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
            {choiceName(choice, text)}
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
