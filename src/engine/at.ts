/** Reads an index that must exist, so callers do not handle an impossible `undefined`. */
export function at<T>(items: ArrayLike<T>, index: number): T {
  const item = items[index]
  if (item === undefined) throw new RangeError(`Index ${String(index)} is out of range`)
  return item
}
