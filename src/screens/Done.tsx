import Who from '../components/Who'
import { daysBetween, longDate, toISODate } from '../dates'
import Icon from '../icons'
import { undoCompletion, useStore } from '../store'
import { canUndo } from '../tasks'
import { toastError } from '../toast'
import { useToday } from '../useToday'

export default function Done() {
  const { categories, completions } = useStore()
  const today = useToday()
  const days = [...new Set(completions.map((c) => toISODate(new Date(c.doneAt))))]

  function dayTitle(day: string) {
    const ago = daysBetween(day, today)
    return ago === 0 ? 'Heute' : ago === 1 ? 'Gestern' : longDate(day)
  }

  return (
    <main className="page">
      <h1>Erledigt</h1>
      {days.length === 0 && <p className="empty">Noch nichts abgehakt.</p>}
      {days.map((day) => (
        <section className="section" key={day}>
          <h2>{dayTitle(day)}</h2>
          <ul className="tasks">
            {completions
              .filter((c) => toISODate(new Date(c.doneAt)) === day)
              .map((c) => {
                const category = categories.find((k) => k.id === c.categoryId) ?? categories[0]
                const time = new Date(c.doneAt).toLocaleTimeString('de-DE', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
                return (
                  <li className="done-row" key={c.id} data-color={category.color}>
                    <span className="tile">
                      <Icon name={category.icon} />
                    </span>
                    <span className="task-text">
                      <span className="task-title">{c.title}</span>
                      <span className="task-meta">{time} Uhr</span>
                    </span>
                    {canUndo(completions, c) && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => undoCompletion(c.id).catch(toastError)}
                      >
                        Rückgängig
                      </button>
                    )}
                    {c.doneBy && <Who personId={c.doneBy} />}
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
    </main>
  )
}
