import type { Unit } from '../engine/board.ts'
import type { Technique } from '../engine/techniques.ts'
import type { Messages } from './messages.ts'
import type { StepDescription } from './tr.ts'

const both = (items: readonly unknown[]) => items.map(String).join(' and ')
const kindOf = (units: StepDescription['units']): Unit['kind'] => units[0]?.kind ?? 'box'
/** "box 3", or "rows 2 and 7". */
const named = (units: StepDescription['units']) =>
  `${kindOf(units)}${units.length > 1 ? 's' : ''} ${both(units.map(({ index }) => index + 1))}`
const place = ({ row, column }: StepDescription) => `Row ${String(row)}, column ${String(column)}`

const GIFTS = [
  'a scarf',
  'the first button',
  'the second button',
  'the last button',
  'a mitten',
  'the other mitten',
  'a hat',
  'a pompom',
]

/** Never names the digit to enter. */
const reason: Record<Technique, (step: StepDescription) => string> = {
  nakedSingle: (step) =>
    step.chained
      ? `${place(step)}: after what you ruled out, only one digit is left here.`
      : `${place(step)}: only one digit fits here. Check its row, column and box.`,
  hiddenSingle: (step) =>
    `${place(step)}: ${step.chained ? 'after what you ruled out, ' : ''}one digit of this ${kindOf(step.units)} fits only here.`,
  pointingPair: ({ digits, row, column, inRow }) =>
    `In this box, ${both(digits)} fits only in the marked cells. Rule it out in the rest of ${inRow ? `row ${String(row)}` : `column ${String(column)}`}.`,
  nakedPair: ({ digits, units }) =>
    `The two marked cells share ${both(digits)}. Rule them out in the rest of this ${kindOf(units)}.`,
  hiddenPair: ({ digits, units }) =>
    `In this ${kindOf(units)}, ${both(digits)} fit only in the marked cells. Rule out other digits there.`,
  xWing: ({ digits, units }) => {
    const crossing = kindOf(units) === 'row' ? 'columns' : 'rows'
    return `In ${named(units)}, ${both(digits)} fits in the same two ${crossing}. Rule it out in the rest of them.`
  },
}

export const en: Messages = {
  board: 'Sudoku board',
  cell: ({ row, column, digit, notes, clue, mistake, hinted }) =>
    [
      `row ${String(row)} column ${String(column)}`,
      digit ?? 'empty',
      ...(notes.length > 0 ? [`notes: ${notes.join(', ')}`] : []),
      ...(clue ? ['given'] : []),
      ...(mistake ? ['mistake'] : []),
      ...(hinted ? ['marked by the hint'] : []),
    ].join(', '),

  time: 'Time',
  lives: (lives) => (lives === 1 ? '1 life left' : `${String(lives)} lives left`),
  lost: {
    title: 'No lives left',
    detail: 'Not this time. You can try the same puzzle again.',
  },
  yourTime: 'Your time',
  restart: 'Start over',
  controls: 'Digits and tools',
  digitKey: (digit, remaining) => `${String(digit)}, ${String(remaining)} left`,
  erase: 'Erase',
  notes: 'Notes',
  undo: 'Undo',
  hint: 'Hint',

  newGame: 'New game',
  difficulty: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
  confirm: {
    title: 'End this game?',
    detail: 'A new game replaces this one, and your progress is lost.',
    start: (choice: string) => `New game: ${choice}`,
    restart: 'Start this puzzle over',
    cancel: 'Keep playing',
  },
  paused: {
    title: 'Game paused',
    detail: 'The time stood still while you were away. Pick up where you left off.',
    resume: 'Continue',
  },
  preparing: 'Preparing a new puzzle…',

  progress: (empty, boxes) => `${String(empty)} empty, ${String(boxes)}/9 boxes done`,
  allDone: 'All done',

  solved: {
    title: 'Well done!',
    puzzle: {
      easy: 'You finished the easy puzzle.',
      medium: 'You finished the medium puzzle.',
      hard: 'You finished the hard puzzle.',
    },
    close: 'Look at the board',
  },

  settings: {
    title: 'Settings',
    language: 'Language',
    revealsWrong: 'Show wrong digits',
    revealsWrongDetail: 'When off, only digits that clash with another one are marked.',
    calmScene: 'Calm the scene',
    calmSceneDetail: 'The snow and the characters hold still.',
    sound: 'Sound',
    soundDetail: 'Short sounds for snowballs, the plow, the cabin and finished boxes.',
    vibration: 'Vibration',
    vibrationDetail: 'A short tap when a snowball hits.',
    shortcuts: 'Keyboard shortcuts everywhere',
    shortcutsDetail: 'When off, digits and N work only while the board has focus.',
    close: 'Close',
  },

  hintArea: (units) =>
    `The snowman is looking at ${named(units)}. Press hint again if you need more.`,
  hintReason: (technique, step) => reason[technique](step),

  notice: {
    welcome: 'Pick a cell and type a digit. If it is wrong, the snowman will show you.',
    newGame: 'The new puzzle is ready. Have fun!',
    clueLocked: 'This digit came with the puzzle and cannot be changed.',
    clearBeforeNotes: 'Clear the cell before you write notes.',
    corrected: 'That is the one. The plow is clearing the snow.',
    mistakeErased: 'Erased. The plow is clearing the snow.',
    clashGone: 'Nothing clashes here anymore. The plow is clearing the snow.',
    snowmanWoken: 'He is awake!',
    mistakesFirst: 'Fix the snowy cell first, then I will give you a hint.',
    noHint: 'This needs a more advanced technique. I do not know it either.',
    unclearWriting: 'I could not read that. Try again, a little bigger?',
    boxCompleted: (boxes) => `Box done! The snowman got ${GIFTS[boxes - 1] ?? 'a gift'}.`,
    solved: 'Puzzle solved! The cabin lights are on, and the snowman has a friend.',
    hiddenMistake: (box) =>
      `The snowman sees a wrong digit in box ${String(box)}. Fix it first, then ask again.`,
    wrong: (digit) => `${String(digit)} clashes with nothing, but it does not belong here.`,
    conflict: (digit, unit, row, column) =>
      `This ${unit} already has a ${String(digit)}: row ${String(row)}, column ${String(column)}.`,
  },
}
