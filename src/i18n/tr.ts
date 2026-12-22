import type { Digit, Unit } from '../engine/board.ts'

interface CellDescription {
  row: number
  column: number
  digit: number | null
  notes: readonly Digit[]
  clue: boolean
  mistake: boolean
}

const IN_UNIT: Record<Unit['kind'], string> = { row: 'satırda', column: 'sütunda', box: 'kutuda' }

export const tr = {
  board: 'Sudoku tahtası',
  cell: ({ row, column, digit, notes, clue, mistake }: CellDescription) =>
    [
      `${String(row)}. satır ${String(column)}. sütun`,
      digit ?? 'boş',
      ...(notes.length > 0 ? [`notlar: ${notes.join(', ')}`] : []),
      ...(clue ? ['verilen'] : []),
      ...(mistake ? ['hatalı'] : []),
    ].join(', '),

  controls: 'Sayılar ve araçlar',
  digitKey: (digit: Digit, remaining: number) => `${String(digit)}, ${String(remaining)} kaldı`,
  erase: 'Sil',
  notes: 'Not',
  undo: 'Geri al',
  redo: 'Yinele',
  hint: 'İpucu',

  newGameDifficulty: 'Yeni oyun zorluğu',
  difficulty: { easy: 'Kolay', medium: 'Orta', hard: 'Zor' },
  confirmNewGame: 'Bu oyun silinecek. Yeni oyuna başlansın mı?',
  start: 'Başlat',
  cancel: 'Vazgeç',
  preparing: 'Yeni bulmaca hazırlanıyor…',

  progress: (empty: number, boxes: number) =>
    `${String(empty)} boş hücre, ${String(boxes)}/9 kutu bitti`,
  allDone: 'Hepsi tamam',

  notice: {
    welcome: 'Bir hücre seç ve sayı yaz. Yanlış yazarsan kardan adam sana gösterir.',
    newGame: 'Yeni bulmaca hazır. İyi oyunlar!',
    clueLocked: 'Bu sayı bulmacayla geldi, değiştirilemez.',
    clearBeforeNotes: 'Not yazmak için önce hücreyi boşalt.',
    corrected: 'Doğrusu buymuş. Araç karı temizliyor.',
    mistakeErased: 'Silindi. Araç karı temizliyor.',
    snowmanWoken: 'Uyandı!',
    boxCompleted: 'Kutu bitti!',
    solved: 'Bulmaca bitti!',
    wrong: (digit: Digit) =>
      `${String(digit)} burada kimseyle çakışmıyor ama bu hücreye ait değil.`,
    conflict: (digit: Digit, unit: Unit['kind'], row: number, column: number) =>
      `Bu ${IN_UNIT[unit]} zaten ${String(digit)} var: ${String(row)}. satır, ${String(column)}. sütun.`,
  },
}
