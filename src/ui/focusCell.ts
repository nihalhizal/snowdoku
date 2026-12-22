export const cellId = (cell: number) => `cell-${String(cell)}`

export function focusCell(cell: number) {
  document.getElementById(cellId(cell))?.focus({ preventScroll: true })
}
