// Dates are stored as "YYYY-MM-DD" strings (like the Postgres "date" type).
// We always use the phone's local date, never UTC.

export function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(s: string, days: number): string {
  const d = parseISODate(s)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

// Adds months. If the target month is too short, uses its last day (31 Jan + 1 = 28 Feb).
export function addMonths(s: string, months: number): string {
  const d = parseISODate(s)
  const lastDay = new Date(d.getFullYear(), d.getMonth() + months + 1, 0).getDate()
  return toISODate(
    new Date(d.getFullYear(), d.getMonth() + months, Math.min(d.getDate(), lastDay)),
  )
}

// Whole days from a to b (rounded, because days around the clock change have 23 or 25 hours)
export function daysBetween(a: string, b: string): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86_400_000)
}

// The coming Saturday (today, if today is Saturday)
export function nextSaturday(today: string): string {
  return addDays(today, (6 - parseISODate(today).getDay() + 7) % 7)
}

// "Mittwoch, 30. Dezember"
export function longDate(s: string): string {
  return parseISODate(s).toLocaleDateString('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
}

// "Fr., 2. Jan.", with the year if it isn't the current one or close by
export function shortDate(s: string, today: string): string {
  const far = Math.abs(daysBetween(today, s)) > 180
  return parseISODate(s).toLocaleDateString('de-DE', {
    weekday: far ? undefined : 'short',
    day: 'numeric',
    month: 'short',
    year: far ? 'numeric' : undefined,
  })
}

// "Mi"
export function weekdayShort(s: string): string {
  return parseISODate(s).toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '')
}

// "heute", "morgen", "seit gestern", "seit 3 Tagen", "Fr., 2. Jan."
export function dueLabel(due: string, today: string): string {
  const days = daysBetween(today, due)
  if (days === 0) return 'heute'
  if (days === 1) return 'morgen'
  if (days === -1) return 'seit gestern'
  if (days < 0 && days >= -13) return `seit ${-days} Tagen`
  if (days < 0) return `seit ${shortDate(due, today)}`
  return shortDate(due, today)
}
