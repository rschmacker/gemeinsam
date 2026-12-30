import { useState } from 'react'
import { Link } from 'react-router'
import PersonFilter from '../components/PersonFilter'
import TaskCard from '../components/TaskCard'
import WeekStrip from '../components/WeekStrip'
import { daysBetween, longDate } from '../dates'
import { useStore } from '../store'
import { groupForToday, tasksOf } from '../tasks'
import { useToday } from '../useToday'

function summary(today: number, overdue: number): string {
  const count = (n: number) => (n === 1 ? 'eine Aufgabe' : `${n} Aufgaben`)
  if (today === 0 && overdue === 0) return 'Heute steht nichts an.'
  if (today === 0) return `Heute nichts Neues, aber noch ${count(overdue)} von vorher.`
  return `Heute ${count(today)}${overdue > 0 ? ` und ${count(overdue)} von vorher` : ''}.`
}

export default function Today() {
  const { tasks } = useStore()
  const today = useToday()
  const [person, setPerson] = useState<string | null>(null)
  const open = tasksOf(tasks, person)
  const groups = groupForToday(open, today)
  const upcomingDays = [...new Set(groups.upcoming.map((t) => t.dueOn))]

  return (
    <main className="page">
      <header className="hero">
        <h1>{longDate(today)}</h1>
        <p className="muted">{summary(groups.today.length, groups.overdue.length)}</p>
      </header>

      <WeekStrip tasks={open} today={today} />
      <PersonFilter value={person} onChange={setPerson} />

      {groups.overdue.length > 0 && (
        <section className="section">
          <h2>Noch offen</h2>
          <ul className="tasks">
            {groups.overdue.map((t) => (
              <TaskCard key={t.id} task={t} showDate />
            ))}
          </ul>
        </section>
      )}

      <section className="section" id={`tag-${today}`}>
        <h2>Heute</h2>
        {groups.today.length > 0 ? (
          <ul className="tasks">
            {groups.today.map((t) => (
              <TaskCard key={t.id} task={t} showDate={false} />
            ))}
          </ul>
        ) : (
          <p className="empty">
            Alles erledigt. <Link to="/neu">Neue Aufgabe anlegen</Link>
          </p>
        )}
      </section>

      {upcomingDays.map((day) => (
        <section className="section" key={day} id={`tag-${day}`}>
          <h2>{daysBetween(today, day) === 1 ? 'Morgen' : longDate(day)}</h2>
          <ul className="tasks">
            {groups.upcoming
              .filter((t) => t.dueOn === day)
              .map((t) => (
                <TaskCard key={t.id} task={t} showDate={false} />
              ))}
          </ul>
        </section>
      ))}
    </main>
  )
}
