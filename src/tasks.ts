import { addDays } from './dates.ts'
import type { Repeat } from './schedule.ts'

export type Category = { id: string; name: string; icon: string; color: string }

export type Person = { id: string; name: string }

// An open task. Ticked-off one-off tasks are only in the list of completions.
export type Task = {
  id: string
  title: string
  note: string
  categoryId: string
  personId: string | null // null = both of us
  dueOn: string | null // null = no deadline
  dueTime: string | null // "HH:MM"
  repeat: Repeat | null
  round: number // how often it was ticked off, see supabase/schema.sql
}

// One tick. Title and category are copied, so the list stays right if the task is
// changed or deleted later.
export type Completion = {
  id: string
  taskId: string | null // null = the task was deleted
  title: string
  categoryId: string
  doneAt: string // date and time (ISO)
  doneBy: string | null // null = the account was deleted
}

// Earliest first; tasks with a time before those without; no deadline last
export function compareTasks(a: Task, b: Task): number {
  return (
    (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999') ||
    (a.dueTime ?? '99').localeCompare(b.dueTime ?? '99') ||
    a.title.localeCompare(b.title, 'de')
  )
}

// Tasks a person is responsible for, own and shared (null = everybody's), sorted
export function tasksOf(tasks: Task[], personId: string | null): Task[] {
  return tasks
    .filter((t) => personId === null || t.personId === null || t.personId === personId)
    .sort(compareTasks)
}

// The number on the app icon: what this person has to do today or should have done
// earlier. The reminders count the same way (todo_claim_reminders in supabase/schema.sql).
export function countDue(tasks: Task[], personId: string, today: string): number {
  return tasksOf(tasks, personId).filter((t) => t.dueOn !== null && t.dueOn <= today).length
}

// The Heute screen: overdue, today, and the six days after today
export function groupForToday(tasks: Task[], today: string) {
  const until = addDays(today, 6)
  const dated = tasks.filter((t) => t.dueOn !== null) as (Task & { dueOn: string })[]
  return {
    overdue: dated.filter((t) => t.dueOn < today),
    today: dated.filter((t) => t.dueOn === today),
    upcoming: dated.filter((t) => t.dueOn > today && t.dueOn <= until),
  }
}

// Only the latest tick of a task can be undone, and only while the task still exists.
// `completions` must be sorted, newest first.
export function canUndo(completions: Completion[], completion: Completion): boolean {
  return (
    completion.taskId !== null &&
    completions.find((c) => c.taskId === completion.taskId)?.id === completion.id
  )
}
