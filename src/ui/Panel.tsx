import { useEffect, useRef, useState } from 'react'
import type { Difficulty } from '../engine/difficulty.ts'
import { completedBoxes, isLost, isOver } from '../game/selectors.ts'
import { Controls } from './Controls.tsx'
import { SettingsDialog } from './SettingsDialog.tsx'
import { noticeText } from './noticeText.ts'
import { useDelayed } from './useDelayed.ts'
import { useGame, useGameStore } from './useGame.ts'
import { useMessages } from './useSettings.ts'

type Choice = Difficulty | 'daily'

const CHOICES: readonly Choice[] = ['easy', 'medium', 'hard', 'daily']

export function Panel() {
  const text = useMessages()
  const store = useGameStore()
  const current = useGame(({ game }): Choice => (game.daily ? 'daily' : game.puzzle.difficulty))
  const [asking, setAsking] = useState<Choice | null>(null)
  const asker = useRef<HTMLButtonElement>(null)

  const start = (next: Choice) => {
    setAsking(null)
    void store.getState().newGame(next)
  }
  const cancel = () => {
    setAsking(null)
    asker.current?.focus()
  }

  return (
    <div className="panel">
      <div className="message">
        <Message hidden={asking !== null} />
        {!asking && <Restart />}
        {asking && (
          <ConfirmNewGame
            onStart={() => {
              start(asking)
              asker.current?.focus()
            }}
            onCancel={cancel}
          />
        )}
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
            {choice === 'daily' ? text.daily : text.difficulty[choice]}
          </button>
        ))}
      </div>
      <div className="footer">
        <Progress />
        <SettingsDialog />
      </div>
    </div>
  )
}

function Message({ hidden }: { hidden: boolean }) {
  const text = useMessages()
  const notice = useGame(({ game }) => game.notice)
  const lost = useGame(({ game }) => isLost(game))
  const waiting = useDelayed(
    useGame((state) => state.preparing),
    200,
  )
  const message = waiting ? text.preparing : lost ? text.lost : noticeText(notice, text)

  // Stays mounted, because screen readers only announce changes inside a live region.
  return <p role="status">{hidden ? '' : message}</p>
}

/** The only way on after the last life, next to choosing a new game. */
function Restart() {
  const text = useMessages()
  const lost = useGame(({ game }) => isLost(game))
  const dispatch = useGame((state) => state.dispatch)
  if (!lost) return null

  return (
    <button
      type="button"
      className="button button-primary restart"
      onClick={() => {
        dispatch({ type: 'restart' })
      }}
    >
      {text.restart}
    </button>
  )
}

function ConfirmNewGame({ onStart, onCancel }: { onStart: () => void; onCancel: () => void }) {
  const text = useMessages()
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onCancel])

  return (
    <div className="confirm" role="group" aria-labelledby="confirm-new-game">
      <p id="confirm-new-game">{text.confirmNewGame}</p>
      <button type="button" className="button button-primary" onClick={onStart}>
        {text.start}
      </button>
      <button type="button" className="button" ref={focusOnMount} onClick={onCancel}>
        {text.cancel}
      </button>
    </div>
  )
}

const focusOnMount = (element: HTMLElement | null) => {
  element?.focus()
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
