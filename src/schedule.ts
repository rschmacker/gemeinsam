import { addDays, addMonths } from './dates.ts'

export type RepeatUnit = 'day' | 'week' | 'month' | 'year'

export type Repeat = {
  every: number // e.g. 2 with unit "week" = every two weeks
  unit: RepeatUnit
  // after_done: the next date counts from the day it was done (default)
  // fixed: the dates stay the same, no matter when it was done
  mode: 'after_done' | 'fixed'
  // First date of a fixed series. Later dates are counted from here, so a task on the
  // 31st goes back to the 31st after a short month.
  start: string
}

function addInterval(date: string, repeat: Repeat, times: number): string {
  const n = repeat.every * times
  switch (repeat.unit) {
    case 'day':
      return addDays(date, n)
    case 'week':
      return addDays(date, n * 7)
    case 'month':
      return addMonths(date, n)
    case 'year':
      return addMonths(date, n * 12)
  }
}

// The next due date after ticking off a repeating task. Missed rounds don't pile up:
// the result is always after today.
export function nextDue(repeat: Repeat, dueOn: string, doneOn: string): string {
  if (repeat.mode === 'after_done') return addInterval(doneOn, repeat, 1)
  // Done early: skip the round that was just done. Done late: skip all missed rounds.
  const after = dueOn > doneOn ? dueOn : doneOn
  let times = 0
  while (addInterval(repeat.start, repeat, times) <= after) times++
  return addInterval(repeat.start, repeat, times)
}

// "wöchentlich", "alle 2 Wochen", "monatlich" …
export function repeatLabel({ every, unit }: Pick<Repeat, 'every' | 'unit'>): string {
  const one = { day: 'täglich', week: 'wöchentlich', month: 'monatlich', year: 'jährlich' }
  const many = { day: 'Tage', week: 'Wochen', month: 'Monate', year: 'Jahre' }
  return every === 1 ? one[unit] : `alle ${every} ${many[unit]}`
}
