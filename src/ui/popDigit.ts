import { cellId } from './focusCell.ts'

/** Draws the eye to a digit for a moment. */
export function popDigit(cell: number) {
  const digit = document.getElementById(cellId(cell))?.querySelector('.cell-digit')
  // Two snowballs can hit the same digit. Starting over would make it jump.
  if (!digit || digit.getAnimations().length > 0) return
  digit.animate([{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], {
    duration: 380,
    easing: 'ease-in-out',
  })
}
