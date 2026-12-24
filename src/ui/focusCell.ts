export const cellId = (cell: number) => `cell-${String(cell)}`

export function focusCell(cell: number) {
  document.getElementById(cellId(cell))?.focus({ preventScroll: true })
}

/** The cell that contains an element of the page, if any. */
export function cellAt(target: EventTarget | null): { index: number; element: Element } | null {
  const element = target instanceof Element ? target.closest('.cell') : null
  return element ? { index: Number(element.id.replace('cell-', '')), element } : null
}
