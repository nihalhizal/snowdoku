import { type RefObject, useEffect } from 'react'
import { connectPen } from './connectPen.ts'
import { useGameStore } from './useGame.ts'

/** Lets the player write into the cells with a pen, such as an Apple Pencil. */
export function usePen(grid: RefObject<HTMLElement | null>) {
  const store = useGameStore()

  useEffect(() => {
    if (!grid.current) return
    const { dispatch } = store.getState()
    return connectPen(grid.current, {
      select: (cell) => {
        dispatch({ type: 'select', cell })
      },
      write: (cell, digit) => {
        dispatch({ type: 'select', cell })
        dispatch({ type: 'enter', digit })
      },
      onUnclear: () => {
        dispatch({ type: 'notify', notice: { kind: 'unclearWriting' } })
      },
    })
  }, [grid, store])
}
