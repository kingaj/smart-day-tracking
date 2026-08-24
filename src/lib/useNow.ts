import { useEffect, useState } from 'react'

/**
 * A ticking clock for anything whose truth changes with time — "muted until
 * 14:00" has to stop being true on its own, without the user touching anything.
 */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}
