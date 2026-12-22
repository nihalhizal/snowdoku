import { useEffect } from 'react'
import { DIGITS } from '../engine/board.ts'
import type { Action } from '../game/game.ts'
import { focusCell } from './focusCell.ts'
import { useGameStore } from './useGame.ts'
import { useSettingsStore } from './useSettings.ts'

const ARROWS: Partial<Record<string, Action>> = {
  ArrowUp: { type: 'move', rows: -1, columns: 0 },
  ArrowDown: { type: 'move', rows: 1, columns: 0 },
  ArrowLeft: { type: 'move', rows: 0, columns: -1 },
  ArrowRight: { type: 'move', rows: 0, columns: 1 },
}

function actionFor(event: KeyboardEvent): Action | null {
  const key = event.key.toLowerCase()
  if (event.altKey) return null
  if (event.ctrlKey || event.metaKey) {
    if (key === 'z') return { type: event.shiftKey ? 'redo' : 'undo' }
    return key === 'y' && event.ctrlKey ? { type: 'redo' } : null
  }
  if (key === 'backspace' || key === 'delete' || key === '0') return { type: 'erase' }
  if (key === 'n') return { type: 'toggleNoteMode' }
  const digit = DIGITS.find((item) => String(item) === key)
  return digit ? { type: 'enter', digit } : null
}

const isCharacter = (event: KeyboardEvent) =>
  event.key.length === 1 && !event.ctrlKey && !event.metaKey

/**
 * Listens on the window, so typing works right after loading and after a click
 * on a button (Safari does not focus clicked buttons).
 */
export function useKeyboard() {
  const store = useGameStore()
  const settings = useSettingsStore()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // The settings are open.
      if (document.querySelector('dialog[open]')) return
      const { dispatch } = store.getState()
      const hasModifier = event.ctrlKey || event.metaKey || event.altKey || event.shiftKey
      const move = hasModifier ? undefined : ARROWS[event.key]
      const action = move ?? actionFor(event)
      if (!action) return
      const onBoard = event.target instanceof Element && event.target.closest('.board') !== null
      if (isCharacter(event) && !onBoard && !settings.getState().settings.shortcuts) return

      event.preventDefault()
      dispatch(action)
      if (move) focusCell(store.getState().game.selected)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [store, settings])
}
