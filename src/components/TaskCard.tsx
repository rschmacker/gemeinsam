import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { dueLabel, shortDate } from '../dates'
import Icon from '../icons'
import { repeatLabel } from '../schedule'
import { completeTask, undoCompletion, useStore } from '../store'
import type { Task } from '../tasks'
import { showToast, toastError } from '../toast'
import { useToday } from '../useToday'
import Who from './Who'

// How long the tick animation runs before the card is gone (see .task in index.css)
const LEAVE_MS = 700

export default function TaskCard({ task, showDate }: { task: Task; showDate: boolean }) {
  const { categories } = useStore()
  const today = useToday()
  const [leaving, setLeaving] = useState(false)
  // Blocks a second tap at once; the state above only changes with the next drawing
  const ticked = useRef(false)
  const category = categories.find((c) => c.id === task.categoryId) ?? categories[0]

  async function tick() {
    if (ticked.current) return
    ticked.current = true
    setLeaving(true)
    try {
      const result = await completeTask(task, LEAVE_MS)
      if (!result) {
        showToast({ text: 'War schon erledigt.' })
      } else {
        showToast({
          text: result.next
            ? `Erledigt. Nächstes Mal: ${shortDate(result.next, today)}`
            : 'Erledigt.',
          undo: () => undoCompletion(result.completionId).catch(toastError),
        })
      }
    } catch (e) {
      toastError(e) // the card comes back
    }
    setLeaving(false)
    ticked.current = false
  }

  const details = [
    showDate && task.dueOn ? dueLabel(task.dueOn, today) : null,
    task.dueTime ? `${task.dueTime} Uhr` : null,
  ].filter(Boolean)

  return (
    <li className={leaving ? 'task leaving' : 'task'} data-color={category.color}>
      <div className="task-inner">
        <Link className="task-link" to={`/aufgabe/${task.id}`}>
          <span className="tile">
            <Icon name={category.icon} />
          </span>
          <span className="task-text">
            <span className="task-title">{task.title}</span>
            <span className="task-meta">
              {details.length > 0 && <span>{details.join(', ')}</span>}
              {task.repeat && (
                <span className="with-icon">
                  <Icon name="repeat" size={13} />
                  {repeatLabel(task.repeat)}
                </span>
              )}
              {details.length === 0 && !task.repeat && <span>{category.name}</span>}
            </span>
          </span>
          <Who personId={task.personId} />
        </Link>
        <button
          type="button"
          className="tick"
          aria-label={`„${task.title}“ erledigt`}
          onClick={tick}
        >
          <span className="tick-circle">
            <Icon name="check" size={16} />
          </span>
        </button>
      </div>
    </li>
  )
}
