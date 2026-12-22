/** The player's own calendar day, such as 2026-12-22. */
export function dateKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Everyone gets the same puzzle on the same day, without a server. */
export const dailySeed = (key: string) => Number(key.replaceAll('-', ''))
