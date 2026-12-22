const THIN_LAYER = 3

export interface Snowfield {
  readonly heights: readonly number[]
  gather: (ms: number) => void
  /** Clears the snow around `x`, as a plow standing there for `ms` would. */
  clear: (x: number, ms: number) => void
  /** The outline of the snow lying on the ground at height `y`, as an SVG path. */
  outline: (y: number) => string
}

interface Options {
  from: number
  to: number
  initial: readonly number[]
  limit: (index: number) => number
  /** Units of snow per millisecond. */
  growth: number
  /** Rounds off both ends, for snow that lies on a ledge. */
  tapered?: boolean
}

/** A strip of snow: evenly spaced heights, drawn as one smooth line. */
export function createSnowfield(options: Options): Snowfield {
  const { from, to, limit, growth, tapered = false } = options
  const heights = [...options.initial]
  const last = heights.length - 1
  const spacing = (to - from) / last

  const visibleHeight = (height: number, index: number) =>
    tapered ? height * Math.min(1, Math.min(index, last - index) / 2.5) : height

  return {
    heights,
    gather(ms) {
      heights.forEach((height, index) => {
        heights[index] = Math.min(limit(index), height + ms * growth)
      })
    },
    clear(x, ms) {
      const center = Math.round((x - from) / spacing)
      heights.forEach((height, index) => {
        if (index >= center - 2 && index <= center + 1 && height > THIN_LAYER) {
          heights[index] = Math.max(THIN_LAYER, height - ms * 0.09)
        }
      })
    },
    outline(y) {
      const points = heights.map((height, index) => ({
        x: from + spacing * index,
        y: y - visibleHeight(height, index),
      }))
      const curves = points.slice(0, -1).map((point, index) => {
        const next = points[index + 1] ?? point
        return `Q${short(point.x)} ${short(point.y)} ${short((point.x + next.x) / 2)} ${short((point.y + next.y) / 2)}`
      })
      const start = short(points[0]?.y ?? y)
      const ground = short(y + 7)
      return `M${short(from)} ${ground}L${short(from)} ${start}${curves.join('')}L${short(to)} ${ground}z`
    },
  }
}

const short = (value: number) => String(Math.round(value * 10) / 10)
