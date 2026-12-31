import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countDue, type Task } from '../src/tasks.ts'

function task(personId: string | null, dueOn: string | null): Task {
  return {
    id: `${personId} ${dueOn}`,
    title: 'x',
    note: '',
    categoryId: 'c',
    personId,
    dueOn,
    dueTime: null,
    repeat: null,
    round: 0,
  }
}

test('the number on the app icon counts my own and shared tasks up to today', () => {
  const tasks = [
    task(null, '2026-12-31'),
    task('me', '2026-12-20'),
    task('other', '2026-12-31'),
    task('me', '2027-01-01'),
    task(null, null),
  ]
  assert.equal(countDue(tasks, 'me', '2026-12-31'), 2)
})
