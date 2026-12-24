import { formatTime } from './formatTime.ts'
import { useGame } from './useGame.ts'
import { useMessages } from './useSettings.ts'

/** The time, in the sky above the board. */
export function GameStatus() {
  const text = useMessages()
  const seconds = useGame(({ game }) => game.seconds)

  return (
    <div className="status">
      <span role="timer" aria-label={text.time}>
        {formatTime(seconds)}
      </span>
    </div>
  )
}
