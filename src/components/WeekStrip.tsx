import { addDays, longDate, parseISODate, weekdayShort } from '../dates'
import { useStore } from '../store'
import type { Task } from '../tasks'

// Seven days from today, each with one dot per task in its category's color.
// Tapping a day scrolls to it.
export default function WeekStrip({ tasks, today }: { tasks: Task[]; today: string }) {
  const { categories } = useStore()
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i))
  return (
    <div className="week">
      {days.map((day) => {
        const due = tasks.filter((t) => t.dueOn === day)
        return (
          <button
            key={day}
            type="button"
            className={day === today ? 'day is-today' : 'day'}
            disabled={due.length === 0}
            aria-label={`${longDate(day)}: ${due.length} ${due.length === 1 ? 'Aufgabe' : 'Aufgaben'}`}
            onClick={() =>
              document
                .getElementById(`tag-${day}`)
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
          >
            <span className="day-name">{weekdayShort(day)}</span>
            <span className="day-number">{parseISODate(day).getDate()}</span>
            <span className="day-dots">
              {due.slice(0, 4).map((t) => (
                <i key={t.id} data-color={categories.find((c) => c.id === t.categoryId)?.color} />
              ))}
            </span>
          </button>
        )
      })}
    </div>
  )
}
