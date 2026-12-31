import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { parseBoard } from '../engine/board.ts'
import { generatePuzzle, type Puzzle } from '../engine/generator.ts'
import { createGame } from '../game/game.ts'
import { createGameStore } from '../game/store.ts'
import {
  createSettingsStore,
  defaultSettings,
  type Settings,
  type SettingsStore,
} from '../settings/settings.ts'
import { App } from './App.tsx'

// Published on Wikipedia, "Sudoku". Row 1 starts 5 3 _ _ 7; its solution is 5 3 4 6 7 8 9 1 2.
const PUZZLE: Puzzle = {
  seed: 0,
  difficulty: 'easy',
  puzzle: parseBoard(
    '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79',
  ),
  solution: parseBoard(
    '534678912672195348198342567859761423426853791713924856961537284287419635345286179',
  ),
}

let settings: SettingsStore
let deliver: (puzzle: Puzzle) => Promise<void>

beforeEach(() => {
  vi.useFakeTimers()
  let resolve: (puzzle: Puzzle) => void
  const source = {
    take: () => new Promise<Puzzle>((done) => (resolve = done)),
  }
  deliver = (puzzle) =>
    act(async () => {
      resolve(puzzle)
      await Promise.resolve()
    })
  // jsdom has no sound. The browser tests listen to it.
  settings = createSettingsStore({ ...defaultSettings(['tr']), sound: false })
  render(<App store={createGameStore(createGame(PUZZLE), source)} settings={settings} />)
})

afterEach(() => {
  vi.useRealTimers()
})

const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name })
const cell = (name: string) => screen.getByRole('gridcell', { name })
const message = () => screen.getByRole('status').textContent
const press = (key: string, options = {}) => fireEvent.keyDown(document.body, { key, ...options })
const click = (name: string | RegExp) => fireEvent.click(button(name))

describe('scene', () => {
  test('is drawn once, hidden from screen readers, and removed with the app', () => {
    const drawings = document.querySelectorAll('[aria-hidden="true"] > .scene-front')
    expect(drawings).toHaveLength(1)

    cleanup()
    expect(document.querySelector('.scene-front')).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })

  test('keeps running without rendering React again', () => {
    const grid = screen.getByRole('grid')
    const board = grid.outerHTML
    const scene = document.querySelector('.scene-front')
    const before = scene?.innerHTML

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(scene?.innerHTML).not.toBe(before)
    expect(grid.outerHTML).toBe(board)
  })
})

describe('board', () => {
  test('is a labelled 9x9 grid with one tab stop', () => {
    const grid = screen.getByRole('grid', { name: 'Sudoku tahtası' })

    expect(within(grid).getAllByRole('row')).toHaveLength(9)
    const cells = within(grid).getAllByRole('gridcell')
    expect(cells).toHaveLength(81)
    expect(cells.filter((item) => item.tabIndex === 0)).toEqual([cell('1. satır 3. sütun, boş')])
  })

  test('describes clues, entries, notes and mistakes to screen readers', () => {
    expect(cell('1. satır 1. sütun, 5, verilen').getAttribute('aria-readonly')).toBe('true')

    press('4')
    expect(cell('1. satır 3. sütun, 4').getAttribute('aria-invalid')).toBe('false')

    press('5')
    expect(cell('1. satır 3. sütun, 5, hatalı').getAttribute('aria-invalid')).toBe('true')

    press('Backspace')
    press('n')
    press('1')
    press('4')
    expect(cell('1. satır 3. sütun, boş, notlar: 1, 4')).toBeTruthy()
  })
})

describe('playing', () => {
  test('with the on-screen buttons', () => {
    fireEvent.pointerDown(cell('1. satır 4. sütun, boş'))
    click(/^6/)
    expect(cell('1. satır 4. sütun, 6')).toBeTruthy()

    click('Geri al')
    expect(cell('1. satır 4. sütun, boş')).toBeTruthy()

    click(/^6/)
    click('Sil')
    expect(cell('1. satır 4. sütun, boş')).toBeTruthy()

    click('Not')
    expect(button('Not').getAttribute('aria-pressed')).toBe('true')
  })

  test('with the keyboard, moving focus along with the selection', () => {
    press('ArrowRight')
    expect(document.activeElement).toBe(cell('1. satır 4. sütun, boş'))

    press('6')
    press('z', { ctrlKey: true })
    expect(cell('1. satır 4. sütun, boş')).toBeTruthy()

    press('z', { metaKey: true, shiftKey: true })
    expect(cell('1. satır 4. sütun, 6')).toBeTruthy()

    press('z', { metaKey: true })
    press('y', { ctrlKey: true })
    expect(cell('1. satır 4. sütun, 6')).toBeTruthy()
  })

  test('leaves browser shortcuts alone', () => {
    press('1', { metaKey: true })

    expect(cell('1. satır 3. sütun, boş')).toBeTruthy()
  })

  test('explains mistakes in words', () => {
    press('5')
    expect(message()).toBe('Bu satırda zaten 5 var: 1. satır, 1. sütun.')

    press('1')
    expect(message()).toBe('1 burada kimseyle çakışmıyor ama bu hücreye ait değil.')
  })

  test('shows how many of a digit are left', () => {
    expect(button('4, 7 kaldı')).toBeTruthy()

    press('4')

    expect(button('4, 6 kaldı')).toBeTruthy()
  })
})

describe('starting a new game', () => {
  const next = generatePuzzle(1, 'hard')

  test('starts at once when there is no progress to lose', async () => {
    click('Zor')
    await deliver(next)

    expect(message()).toBe('Yeni bulmaca hazır. İyi oyunlar!')
    expect(button('Zor').getAttribute('aria-pressed')).toBe('true')
  })

  test('asks before it discards progress', async () => {
    press('4')
    click('Zor')

    expect(screen.getByRole('dialog', { name: 'Bu oyun bitsin mi?' })).toBeTruthy()
    expect(document.activeElement).toBe(button('Oyuna devam et'))
    // Only the level that is being played can be played again.
    expect(screen.queryByRole('button', { name: 'Aynı bulmacaya baştan başla' })).toBeNull()

    click('Oyuna devam et')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(button('Zor'))
    expect(cell('1. satır 3. sütun, 4')).toBeTruthy()

    click('Zor')
    click('Yeni oyun: Zor')
    await deliver(next)
    expect(message()).toBe('Yeni bulmaca hazır. İyi oyunlar!')
  })

  test('offers to start the same puzzle over', () => {
    press('4')
    click('Kolay')
    click('Aynı bulmacaya baştan başla')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(cell('1. satır 3. sütun, boş')).toBeTruthy()
  })

  test('mentions the wait only when it is noticeable', async () => {
    click('Zor')
    act(() => {
      vi.advanceTimersByTime(199)
    })
    expect(message()).not.toBe('Yeni bulmaca hazırlanıyor…')

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(message()).toBe('Yeni bulmaca hazırlanıyor…')

    await deliver(next)
    expect(message()).toBe('Yeni bulmaca hazır. İyi oyunlar!')
  })
})

describe('hints', () => {
  const status = () => screen.getByRole('status').textContent
  const marked = () => screen.queryAllByRole('gridcell', { name: /ipucunda işaretli/ })

  test('say where to look first, and then why, without naming the digit', () => {
    fireEvent.click(button('İpucu'))
    expect(status()).toMatch(/^Kardan adam \d\. (kutuya|satıra|sütuna) bakıyor/)
    expect(marked()).toHaveLength(9)

    fireEvent.click(button('İpucu'))
    const [hinted, ...others] = marked()
    expect(others).toEqual([])
    expect(hinted?.getAttribute('aria-selected')).toBe('true')
    const place = hinted?.getAttribute('aria-label')?.split(', ')[0]?.replace('satır ', 'satır, ')
    expect(status()).toContain(`${place ?? ''}:`)
    expect(status().split(':')[1]).not.toMatch(/\d/)
  })

  test('ask to clear the snow first', () => {
    fireEvent.keyDown(window, { key: '5' })
    fireEvent.click(button('İpucu'))
    expect(status()).toBe('Önce karlı hücreyi düzelt, sonra ipucu vereyim.')
  })
})

describe('settings', () => {
  const change = (changes: Partial<Settings>) => {
    act(() => {
      settings.getState().change(changes)
    })
  }

  test('switch the language of everything, including the current message', () => {
    press('5')
    click('Ayarlar')
    click('English')

    expect(document.documentElement.lang).toBe('en')
    expect(message()).toBe('This row already has a 5: row 1, column 1.')
    expect(cell('row 1 column 3, 5, mistake')).toBeTruthy()
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeTruthy()
  })

  test('hide wrong digits that clash with nothing, everywhere', () => {
    change({ revealsWrong: false })
    press('1')

    expect(cell('1. satır 3. sütun, 1').getAttribute('aria-invalid')).toBe('false')
    expect(message()).toBe('')
  })

  test('limit typing to the board, for people whose software types by accident', () => {
    change({ shortcuts: false })
    press('4')
    press('n')
    expect(cell('1. satır 3. sütun, boş')).toBeTruthy()
    expect(button('Not').getAttribute('aria-pressed')).toBe('false')

    fireEvent.keyDown(cell('1. satır 3. sütun, boş'), { key: '4' })
    expect(cell('1. satır 3. sütun, 4')).toBeTruthy()
  })

  test('keep the board untouched while they are open', () => {
    click('Ayarlar')
    press('4')
    expect(cell('1. satır 3. sütun, boş')).toBeTruthy()

    click('Kapat')
    press('4')
    expect(cell('1. satır 3. sütun, 4')).toBeTruthy()
  })

  test('calm the scene', () => {
    const scene = document.querySelector('.scene')
    change({ calmScene: true })
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    const still = scene?.innerHTML
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(scene?.innerHTML).toBe(still)
  })
})

test('the time runs while the page is visible', () => {
  const time = () => screen.getByRole('timer', { name: 'Süre' }).textContent
  const wait = (ms: number) => {
    act(() => {
      vi.advanceTimersByTime(ms)
    })
  }
  expect(time()).toBe('0:00')
  wait(65_000)
  expect(time()).toBe('1:05')

  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  wait(5000)
  hidden.mockRestore()
  expect(time()).toBe('1:05')
})

test('leaving the page pauses a game with moves until the player goes on', () => {
  const time = () => screen.getByRole('timer', { name: 'Süre' }).textContent
  const wait = (ms: number) => {
    act(() => {
      vi.advanceTimersByTime(ms)
    })
  }
  const leaveAndReturn = () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    fireEvent(document, new Event('visibilitychange'))
    wait(5000)
    hidden.mockRestore()
    fireEvent(document, new Event('visibilitychange'))
  }
  wait(3000)
  leaveAndReturn()
  expect(screen.queryByRole('dialog')).toBeNull()

  press('4')
  leaveAndReturn()
  const dialog = screen.getByRole('dialog', { name: 'Oyun durakladı' })
  expect(within(dialog).getByText('0:03')).toBeTruthy()
  wait(5000)
  press('6')
  expect(time()).toBe('0:03')
  expect(cell('1. satır 3. sütun, 4')).toBeTruthy()

  click('Devam et')
  expect(screen.queryByRole('dialog')).toBeNull()
  wait(2000)
  expect(time()).toBe('0:05')
})

test('three mistakes end the game, and starting over clears the board', () => {
  press('5')
  expect(screen.getByText('2 hakkın kaldı')).toBeTruthy()
  press('1')
  press('3')
  act(() => {
    vi.advanceTimersByTime(1300)
  })
  const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Hakların bitti' })
  expect(within(dialog).getByText('0:00')).toBeTruthy()
  // It cannot be waved away.
  expect(fireEvent(dialog, new Event('cancel', { cancelable: true }))).toBe(false)

  click('Baştan başla')
  expect(dialog.open).toBe(false)
  expect(cell('1. satır 3. sütun, boş')).toBeTruthy()
  expect(screen.getByText('3 hakkın kaldı')).toBeTruthy()
  expect(message()).toBe('Yeni bulmaca hazır. İyi oyunlar!')
})

describe('solving the puzzle', () => {
  const dialog = () => screen.queryByRole('dialog', { name: 'Tebrikler!' })
  const solve = () => {
    PUZZLE.solution.forEach((digit, index) => {
      if (PUZZLE.puzzle[index] !== 0) return
      fireEvent.pointerDown(screen.getAllByRole('gridcell')[index] as HTMLElement)
      press(String(digit))
    })
  }
  const wait = (ms: number) => {
    act(() => {
      vi.advanceTimersByTime(ms)
    })
  }

  test('congratulates after the celebration, with the time and the next game', async () => {
    wait(62_000)
    solve()
    expect(dialog()).toBeNull()
    wait(1500)

    const shown = within(dialog() as HTMLElement)
    expect(shown.getByText('Kolay bulmacayı bitirdin.')).toBeTruthy()
    expect(shown.getByText('1:02')).toBeTruthy()

    fireEvent.click(shown.getByRole('button', { name: 'Zor' }))
    expect(dialog()).toBeNull()
    await deliver(generatePuzzle(1, 'hard'))
    expect(message()).toBe('Yeni bulmaca hazır. İyi oyunlar!')
    wait(5000)
    expect(dialog()).toBeNull()
  })

  test('stays silent when the next game starts before it', async () => {
    solve()
    click('Zor')
    await deliver(generatePuzzle(1, 'hard'))
    wait(5000)
    expect(dialog()).toBeNull()
  })
})
