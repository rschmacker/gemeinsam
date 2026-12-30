import { useState } from 'react'
import PersonFilter from '../components/PersonFilter'
import TaskCard from '../components/TaskCard'
import Icon from '../icons'
import { useStore } from '../store'
import { tasksOf } from '../tasks'

export default function AllTasks() {
  const { tasks, categories } = useStore()
  const [person, setPerson] = useState<string | null>(null)
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const open = tasksOf(tasks, person)
  const shown = categories
    .filter((c) => categoryId === null || c.id === categoryId)
    .map((c) => ({ category: c, tasks: open.filter((t) => t.categoryId === c.id) }))
    .filter((group) => group.tasks.length > 0)

  return (
    <main className="page">
      <h1>Aufgaben</h1>
      <PersonFilter value={person} onChange={setPerson} />
      <div className="chips scroll" role="group" aria-label="Kategorie">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            className="chip"
            data-color={c.color}
            aria-pressed={categoryId === c.id}
            onClick={() => setCategoryId(categoryId === c.id ? null : c.id)}
          >
            <Icon name={c.icon} size={17} />
            {c.name}
          </button>
        ))}
      </div>

      {shown.map(({ category, tasks }) => (
        <section className="section" key={category.id} data-color={category.color}>
          <h2>
            {category.name} <span className="count">{tasks.length}</span>
          </h2>
          <ul className="tasks">
            {tasks.map((t) => (
              <TaskCard key={t.id} task={t} showDate />
            ))}
          </ul>
        </section>
      ))}
      {shown.length === 0 && <p className="empty">Hier ist gerade nichts offen.</p>}
    </main>
  )
}
