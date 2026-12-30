import { useEffect, useState } from 'react'
import { todayISO } from './dates'

// Today's date. Updates when the app comes back to the front, so an app that stayed
// open overnight doesn't keep showing yesterday.
export function useToday(): string {
  const [today, setToday] = useState(todayISO)
  useEffect(() => {
    const update = () => setToday(todayISO())
    const timer = setInterval(update, 60_000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return today
}
