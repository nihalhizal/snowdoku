import { useEffect, useRef, useState } from 'react'
import type { Difficulty } from '../engine/difficulty.ts'
import { completedBoxes, isSolved } from '../game/selectors.ts'
import { tr } from '../i18n/tr.ts'
import { Controls } from './Controls.tsx'
import { noticeText } from './noticeText.ts'
import { useDelayed } from './useDelayed.ts'
import { useGame, useGameStore } from './useGame.ts'

const DIFFICULTIES = ['easy', 'medium', 'hard'] as const

export function Panel() {
  const store = useGameStore()
  const difficulty = useGame(({ game }) => game.puzzle.difficulty)
  const [asking, setAsking] = useState<Difficulty | null>(null)
  const asker = useRef<HTMLButtonElement>(null)

  const start = (next: Difficulty) => {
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
      <div className="levels" role="group" aria-label={tr.newGameDifficulty}>
        {DIFFICULTIES.map((level) => (
          <button
            key={level}
            type="button"
            className="button"
            aria-pressed={level === difficulty}
            onClick={(event) => {
              const { game } = store.getState()
              if (game.past.length === 0 || isSolved(game)) {
                start(level)
              } else {
                asker.current = event.currentTarget
                setAsking(level)
              }
            }}
          >
            {tr.difficulty[level]}
          </button>
        ))}
      </div>
      <Progress />
    </div>
  )
}

function Message({ hidden }: { hidden: boolean }) {
  const notice = useGame(({ game }) => game.notice)
  const waiting = useDelayed(
    useGame((state) => state.preparing),
    200,
  )
  const text = waiting ? tr.preparing : noticeText(notice)

  // Stays mounted, because screen readers only announce changes inside a live region.
  return <p role="status">{hidden ? '' : text}</p>
}

function ConfirmNewGame({ onStart, onCancel }: { onStart: () => void; onCancel: () => void }) {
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
      <p id="confirm-new-game">{tr.confirmNewGame}</p>
      <button type="button" className="button button-primary" onClick={onStart}>
        {tr.start}
      </button>
      <button type="button" className="button" ref={focusOnMount} onClick={onCancel}>
        {tr.cancel}
      </button>
    </div>
  )
}

const focusOnMount = (element: HTMLElement | null) => {
  element?.focus()
}

function Progress() {
  const empty = useGame(({ game }) => game.values.filter((value) => value === 0).length)
  const boxes = useGame(({ game }) => completedBoxes(game))

  return (
    <p className="progress">
      {empty === 0 && boxes === 9 ? tr.allDone : tr.progress(empty, boxes)}
    </p>
  )
}
