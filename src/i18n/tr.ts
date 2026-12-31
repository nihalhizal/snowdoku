import type { Digit, Unit } from '../engine/board.ts'
import type { Technique } from '../engine/techniques.ts'

interface CellDescription {
  row: number
  column: number
  digit: number | null
  notes: readonly Digit[]
  clue: boolean
  mistake: boolean
  hinted: boolean
}

export interface StepDescription {
  digits: readonly Digit[]
  units: readonly Pick<Unit, 'kind' | 'index'>[]
  /** The first marked cell, counted from 1. */
  row: number
  column: number
  /** The marked cells are in one row, not in one column. */
  inRow: boolean
  /** Earlier steps of the same hint ruled something out. */
  chained: boolean
}

const IN_UNIT: Record<Unit['kind'], string> = { row: 'satırda', column: 'sütunda', box: 'kutuda' }
const OF_UNIT: Record<Unit['kind'], string> = { row: 'satırın', column: 'sütunun', box: 'kutunun' }
const TO_UNIT: Record<Unit['kind'], string> = { row: 'satıra', column: 'sütuna', box: 'kutuya' }

const both = (items: readonly unknown[]) => items.map(String).join(' ve ')
const kindOf = (units: StepDescription['units']) => units[0]?.kind ?? 'box'
const numbered = (units: StepDescription['units'], names: Record<Unit['kind'], string>) =>
  `${both(units.map(({ index }) => `${String(index + 1)}.`))} ${names[kindOf(units)]}`
const place = ({ row, column }: StepDescription) =>
  `${String(row)}. satır, ${String(column)}. sütun`

const GIFTS = [
  'atkısını',
  'ilk düğmesini',
  'ikinci düğmesini',
  'son düğmesini',
  'bir eldivenini',
  'öbür eldivenini',
  'beresini',
  'ponponunu',
]

/** Never names the digit to enter. */
const reason: Record<Technique, (step: StepDescription) => string> = {
  nakedSingle: (step) =>
    step.chained
      ? `${place(step)}: elediklerinden sonra buraya tek bir sayı kalıyor.`
      : `${place(step)}: buraya tek sayı sığıyor. Satırına, sütununa ve kutusuna bak.`,
  hiddenSingle: (step) =>
    `${place(step)}: ${step.chained ? 'elediklerinden sonra ' : ''}bu ${IN_UNIT[kindOf(step.units)]} bir sayı yalnızca buraya sığıyor.`,
  pointingPair: ({ digits, row, column, inRow }) =>
    `Bu kutuda ${both(digits)} ancak işaretli yerlere sığar. ${inRow ? `${String(row)}. satırda` : `${String(column)}. sütunda`} kutu dışındakileri ele.`,
  nakedPair: ({ digits, units }) =>
    `İşaretli iki hücre ${both(digits)} sayılarını paylaşıyor. Bu ${OF_UNIT[kindOf(units)]} kalanından onları ele.`,
  hiddenPair: ({ digits, units }) =>
    `Bu ${IN_UNIT[kindOf(units)]} ${both(digits)} yalnızca işaretli iki hücreye sığar. Oradaki diğer sayıları ele.`,
  xWing: ({ digits, units }) =>
    kindOf(units) === 'row'
      ? `${both(digits)}, ${numbered(units, IN_UNIT)} aynı iki sütuna sığıyor. O sütunların kalanından ele.`
      : `${both(digits)}, ${numbered(units, IN_UNIT)} aynı iki satıra sığıyor. O satırların kalanından ele.`,
}

export const tr = {
  board: 'Sudoku tahtası',
  cell: ({ row, column, digit, notes, clue, mistake, hinted }: CellDescription) =>
    [
      `${String(row)}. satır ${String(column)}. sütun`,
      digit ?? 'boş',
      ...(notes.length > 0 ? [`notlar: ${notes.join(', ')}`] : []),
      ...(clue ? ['verilen'] : []),
      ...(mistake ? ['hatalı'] : []),
      ...(hinted ? ['ipucunda işaretli'] : []),
    ].join(', '),

  time: 'Süre',
  lives: (lives: number) => `${String(lives)} hakkın kaldı`,
  lost: {
    title: 'Hakların bitti',
    detail: 'Bu sefer olmadı. Aynı bulmacayı baştan deneyebilirsin.',
  },
  yourTime: 'Süren',
  restart: 'Baştan başla',
  controls: 'Sayılar ve araçlar',
  digitKey: (digit: Digit, remaining: number) => `${String(digit)}, ${String(remaining)} kaldı`,
  erase: 'Sil',
  notes: 'Not',
  undo: 'Geri al',
  hint: 'İpucu',

  newGame: 'Yeni oyun',
  difficulty: { easy: 'Kolay', medium: 'Orta', hard: 'Zor' },
  confirm: {
    title: 'Bu oyun bitsin mi?',
    detail: 'Yeni oyuna geçersen bu oyundaki ilerlemen silinir.',
    start: (choice: string) => `Yeni oyun: ${choice}`,
    restart: 'Aynı bulmacaya baştan başla',
    cancel: 'Oyuna devam et',
  },
  paused: {
    title: 'Oyun durakladı',
    detail: 'Sen yokken süre işlemedi. Kaldığın yerden devam edebilirsin.',
    resume: 'Devam et',
  },
  preparing: 'Yeni bulmaca hazırlanıyor…',

  progress: (empty: number, boxes: number) =>
    `${String(empty)} boş hücre, ${String(boxes)}/9 kutu bitti`,
  allDone: 'Hepsi tamam',

  solved: {
    title: 'Tebrikler!',
    puzzle: {
      easy: 'Kolay bulmacayı bitirdin.',
      medium: 'Orta bulmacayı bitirdin.',
      hard: 'Zor bulmacayı bitirdin.',
    },
    close: 'Tahtaya bak',
  },

  settings: {
    title: 'Ayarlar',
    language: 'Dil',
    revealsWrong: 'Yanlış sayıları göster',
    revealsWrongDetail: 'Kapalıyken yalnızca başka bir sayıyla çakışanlar işaretlenir.',
    calmScene: 'Sahneyi sakinleştir',
    calmSceneDetail: 'Kar ve karakterler hareketsiz durur.',
    sound: 'Ses',
    soundDetail: 'Kartopu, kar aracı, ev ve biten kutular için kısa sesler.',
    vibration: 'Titreşim',
    vibrationDetail: 'Kartopu çarpınca kısa bir dokunuş.',
    shortcuts: 'Klavye kısayolları her yerde',
    shortcutsDetail: 'Kapalıyken sayılar ve N yalnızca tahta odaktayken çalışır.',
    close: 'Kapat',
  },

  hintArea: (units: StepDescription['units']) =>
    `Kardan adam ${numbered(units, TO_UNIT)} bakıyor. Bulamazsan ipucuna bir daha bas.`,
  hintReason: (technique: Technique, step: StepDescription) => reason[technique](step),

  notice: {
    welcome: 'Bir hücre seç ve sayı yaz. Yanlış yazarsan kardan adam sana gösterir.',
    newGame: 'Yeni bulmaca hazır. İyi oyunlar!',
    clueLocked: 'Bu sayı bulmacayla geldi, değiştirilemez.',
    clearBeforeNotes: 'Not yazmak için önce hücreyi boşalt.',
    corrected: 'Doğrusu buymuş. Araç karı temizliyor.',
    mistakeErased: 'Silindi. Araç karı temizliyor.',
    clashGone: 'Artık çakışan bir şey yok. Araç karı temizliyor.',
    snowmanWoken: 'Uyandı!',
    mistakesFirst: 'Önce karlı hücreyi düzelt, sonra ipucu vereyim.',
    noHint: 'Burada daha ileri bir teknik gerekiyor. Onu ben de bilmiyorum.',
    unclearWriting: 'Bunu okuyamadım. Bir daha, biraz daha büyük yazar mısın?',
    boxCompleted: (boxes: number) =>
      `Kutu bitti! Kardan adam ${GIFTS[boxes - 1] ?? 'bir parça'} kazandı.`,
    solved: 'Bulmaca bitti! Kulübenin ışıkları yandı, kardan adamın da bir arkadaşı oldu.',
    hiddenMistake: (box: number) =>
      `Kardan adam ${String(box)}. kutuda yanlış bir sayı görüyor. Önce onu düzelt.`,
    wrong: (digit: Digit) =>
      `${String(digit)} burada kimseyle çakışmıyor ama bu hücreye ait değil.`,
    conflict: (digit: Digit, unit: Unit['kind'], row: number, column: number) =>
      `Bu ${IN_UNIT[unit]} zaten ${String(digit)} var: ${String(row)}. satır, ${String(column)}. sütun.`,
  },
}
