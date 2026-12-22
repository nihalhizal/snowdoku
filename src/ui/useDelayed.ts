import { useEffect, useState } from 'react'

/** Becomes true once `active` has been true for `delay` milliseconds. */
export function useDelayed(active: boolean, delay: number): boolean {
  const [elapsed, setElapsed] = useState(false)

  useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => {
      setElapsed(true)
    }, delay)
    return () => {
      clearTimeout(timer)
      setElapsed(false)
    }
  }, [active, delay])

  return active && elapsed
}
