// All data of our household, loaded from Supabase and kept in memory for the screens.
// The access rules in supabase/schema.sql make sure only our own rows arrive here.
import { useSyncExternalStore } from 'react'
import { todayISO } from './dates.ts'
import { nextDue, type Repeat } from './schedule.ts'
import { supabase, toError } from './supabase.ts'
import type { Category, Completion, Person, Task } from './tasks.ts'

export type Data = {
  me: string
  needsName: boolean // first visit: ask for a name
  people: Person[]
  categories: Category[]
  tasks: Task[] // open ones only
  completions: Completion[] // newest first, the latest 200
}

let data: Data | null = null
// Goes up with every change made here, so an older answer from the server that is
// still on its way doesn't overwrite it
let changes = 0
// How many ticks are being saved right now. Until they are done, nothing new is shown,
// otherwise the card would disappear in the middle of its animation
let ticking = 0
const listeners = new Set<() => void>()

function setData(next: Data | null) {
  data = next
  changes++
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// null = not loaded yet
export function useMaybeStore(): Data | null {
  return useSyncExternalStore(subscribe, () => data)
}

// For the screens, which are only shown once everything is loaded
export function useStore(): Data {
  const loaded = useMaybeStore()
  if (!loaded) throw new Error('Data not loaded yet')
  return loaded
}

function loaded(): Data {
  if (!data) throw new Error('Data not loaded yet')
  return data
}

// ---------- Loading ----------

type TaskRow = {
  id: string
  title: string
  note: string
  category_id: string
  person_id: string | null
  due_on: string | null
  due_time: string | null // "09:30:00"
  repeat_every: number | null
  repeat_unit: Repeat['unit'] | null
  repeat_mode: Repeat['mode'] | null
  repeat_start: string | null
  round: number
}

function toTask(row: TaskRow): Task {
  const { repeat_every: every, repeat_unit: unit, repeat_mode: mode, repeat_start: start } = row
  return {
    id: row.id,
    title: row.title,
    note: row.note,
    categoryId: row.category_id,
    personId: row.person_id,
    dueOn: row.due_on,
    dueTime: row.due_time?.slice(0, 5) ?? null,
    repeat: every && unit && mode && start ? { every, unit, mode, start } : null,
    round: row.round,
  }
}

const taskColumns =
  'id, title, note, category_id, person_id, due_on, due_time, repeat_every, repeat_unit, repeat_mode, repeat_start, round'

async function fetchData(me: string): Promise<Data> {
  const [members, names, categories, tasks, completions] = await Promise.all([
    supabase.from('household_members').select('user_id, email').order('created_at'),
    supabase.from('todo_people').select('user_id, name'),
    supabase.from('todo_categories').select('id, name, icon, color').order('position'),
    supabase.from('todo_tasks').select(taskColumns).eq('done', false),
    supabase
      .from('todo_completions')
      .select('id, task_id, title, category_id, done_at, done_by')
      .order('done_at', { ascending: false })
      .limit(200),
  ])
  for (const { error } of [members, names, categories, tasks, completions]) {
    if (error) throw toError(error)
  }

  const nameOf = new Map(
    (names.data as { user_id: string; name: string }[]).map((n) => [n.user_id, n.name]),
  )
  const people = (members.data as { user_id: string; email: string | null }[]).map((m) => ({
    id: m.user_id,
    // Until someone has entered a name, the part of the email address before the @
    name: nameOf.get(m.user_id) ?? m.email?.split('@')[0] ?? '?',
  }))
  return {
    me,
    needsName: !nameOf.has(me),
    people,
    categories: categories.data as Category[],
    tasks: (tasks.data as TaskRow[]).map(toTask),
    completions: (
      completions.data as {
        id: string
        task_id: string | null
        title: string
        category_id: string
        done_at: string
        done_by: string | null
      }[]
    ).map((c) => ({
      id: c.id,
      taskId: c.task_id,
      title: c.title,
      categoryId: c.category_id,
      doneAt: c.done_at,
      doneBy: c.done_by,
    })),
  }
}

// After login: joins or creates the household (same function as in Kleinkind-Essen),
// creates the first categories if needed, then loads everything
export async function loadData(me: string) {
  const household = await supabase.rpc('ensure_household')
  if (household.error) throw toError(household.error)
  const setup = await supabase.rpc('todo_setup')
  if (setup.error) throw toError(setup.error)
  setData(await fetchData(me))
}

// Loads everything again, e.g. when the app comes back to the front
export async function refresh() {
  if (!data) return
  if (ticking > 0) return refreshSoon()
  const { me } = data
  const before = changes
  const next = await fetchData(me)
  if (!data || data.me !== me) return // logged out meanwhile
  if (changes !== before) return refresh() // something changed meanwhile: ask again
  if (ticking > 0) return refreshSoon()
  setData(next)
}

// One tick changes several rows, and each one is reported on its own. Waiting a moment
// turns them into a single refresh.
let soon: ReturnType<typeof setTimeout> | undefined
function refreshSoon() {
  clearTimeout(soon)
  soon = setTimeout(() => refresh().catch(() => {}), 300)
}

// Listens for changes of our household (Supabase Realtime) and then loads everything
// again. Returns the function that stops it. If the connection drops, Supabase reconnects
// by itself.
export function startLiveUpdates(): () => void {
  const channel = supabase.channel('gemeinsam', {
    // Only report "SUBSCRIBED" once changes really arrive
    config: { postgres_changes_options: { wait: true } },
  })
  for (const table of ['todo_people', 'todo_categories', 'todo_tasks', 'todo_completions']) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, refreshSoon)
  }
  let stopped = false
  // Hand over the login first: without it, the access rules let nothing through
  supabase.realtime.setAuth().then(() => {
    if (stopped) return
    channel.subscribe((status) => {
      // Also after reconnecting: catch up on what we missed
      if (status === 'SUBSCRIBED') refreshSoon()
    })
  })
  return () => {
    stopped = true
    clearTimeout(soon)
    supabase.removeChannel(channel)
  }
}

export function forgetData() {
  setData(null)
}

// ---------- Tasks ----------

export async function saveTask(task: Omit<Task, 'id' | 'round'>, existing: Task | undefined) {
  const row = {
    title: task.title,
    note: task.note,
    category_id: task.categoryId,
    person_id: task.personId,
    due_on: task.dueOn,
    due_time: task.dueTime,
    repeat_every: task.repeat?.every ?? null,
    repeat_unit: task.repeat?.unit ?? null,
    repeat_mode: task.repeat?.mode ?? null,
    repeat_start: task.repeat?.start ?? null,
  }
  // Only change the task if it wasn't ticked off meanwhile, otherwise the old date
  // would come back
  const { data: rows, error } = existing
    ? await supabase
        .from('todo_tasks')
        .update(row)
        .eq('id', existing.id)
        .eq('round', existing.round)
        .eq('done', false)
        .select(taskColumns)
    : await supabase.from('todo_tasks').insert(row).select(taskColumns)
  if (error) throw toError(error)
  if (rows.length === 0) {
    refresh().catch(() => {})
    throw new Error('Die Aufgabe wurde inzwischen abgehakt oder gelöscht. Bitte öffne sie neu.')
  }
  const saved = toTask(rows[0] as TaskRow)
  const now = loaded()
  setData({ ...now, tasks: [...now.tasks.filter((t) => t.id !== saved.id), saved] })
}

export async function deleteTask(id: string) {
  const { error } = await supabase.from('todo_tasks').delete().eq('id', id)
  if (error) throw toError(error)
  const now = loaded()
  setData({
    ...now,
    tasks: now.tasks.filter((t) => t.id !== id),
    completions: now.completions.map((c) => (c.taskId === id ? { ...c, taskId: null } : c)),
  })
}

// Ticks a task off. The screen changes after `minWait` ms at the earliest, so the
// animation can finish. Returns the entry for "Rückgängig" and the next date, if it
// repeats, or null if the task was already ticked off on the other phone.
export async function completeTask(
  task: Task,
  minWait: number,
): Promise<{ completionId: string; next: string | null } | null> {
  const today = todayISO()
  const next = task.repeat ? nextDue(task.repeat, task.dueOn ?? today, today) : null
  ticking++
  const [{ data: completionId, error }] = await Promise.all([
    supabase.rpc('todo_complete_task', {
      task: task.id,
      task_round: task.round,
      next_due: next,
    }),
    new Promise((resolve) => setTimeout(resolve, minWait)),
  ]).finally(() => ticking--)
  if (error) throw toError(error)
  if (!completionId) {
    await refresh()
    return null
  }
  const now = loaded()
  setData({
    ...now,
    tasks: next
      ? now.tasks.map((t) => (t.id === task.id ? { ...t, dueOn: next, round: task.round + 1 } : t))
      : now.tasks.filter((t) => t.id !== task.id),
    completions: [
      {
        id: completionId as string,
        taskId: task.id,
        title: task.title,
        categoryId: task.categoryId,
        doneAt: new Date().toISOString(),
        doneBy: now.me,
      },
      ...now.completions,
    ],
  })
  return { completionId: completionId as string, next }
}

export async function undoCompletion(id: string) {
  const { data: undone, error } = await supabase.rpc('todo_undo_completion', { completion: id })
  if (error) throw toError(error)
  await refresh()
  if (!undone) throw new Error('Das lässt sich nicht mehr rückgängig machen.')
}

// ---------- Name and categories ----------

export async function saveName(name: string) {
  const { me } = loaded()
  const { error } = await supabase.from('todo_people').upsert({ user_id: me, name })
  if (error) throw toError(error)
  const now = loaded()
  setData({
    ...now,
    needsName: false,
    people: now.people.map((p) => (p.id === me ? { ...p, name } : p)),
  })
}

export async function saveCategory(category: Omit<Category, 'id'>, id: string | undefined) {
  const { name, icon, color } = category
  const { error } = id
    ? await supabase.from('todo_categories').update({ name, icon, color }).eq('id', id)
    : await supabase
        .from('todo_categories')
        // New ones go to the end of the list
        .insert({ name, icon, color, position: Math.floor(Date.now() / 1000) })
  if (error) throw toError(error)
  await refresh()
}

// Its tasks move to another category
export async function deleteCategory(id: string, moveTo: string) {
  const { error } = await supabase.rpc('todo_delete_category', { category: id, move_to: moveTo })
  if (error) throw toError(error)
  await refresh()
}
