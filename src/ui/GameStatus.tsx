import { LIVES } from '../game/game.ts'
import { formatTime } from './formatTime.ts'
import { useGame } from './useGame.ts'
import { useMessages } from './useSettings.ts'

const HEART = 'M12 21C5 15.5 2 12 2 8a5 5 0 0 1 10-1.5A5 5 0 0 1 22 8c0 4-3 7.5-10 13z'

/** The lives and the time, in the sky above the board. */
export function GameStatus() {
  const text = useMessages()
  const seconds = useGame(({ game }) => game.seconds)
  const lives = useGame(({ game }) => game.lives)

  return (
    <div className="status">
      <span className="lives">
        <span className="sr-only" aria-live="polite">
          {text.lives(lives)}
        </span>
        {Array.from({ length: LIVES }, (_, index) => (
          <svg key={index} viewBox="0 0 24 24" aria-hidden="true" data-lost={index >= lives}>
            <path d={HEART} />
          </svg>
        ))}
      </span>
      <span role="timer" aria-label={text.time}>
        {formatTime(seconds)}
      </span>
    </div>
  )
}
