import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { addDays, nextSaturday } from '../dates'
import Icon from '../icons'
import { repeatLabel, type Repeat, type RepeatUnit } from '../schedule'
import { deleteTask, saveTask, useStore } from '../store'
import type { Task } from '../tasks'
import { showToast } from '../toast'
import { useGoBack } from '../useGoBack'
import { useToday } from '../useToday'

type When = 'none' | 'date' | 'repeat'

const presets: { every: number; unit: RepeatUnit }[] = [
  { every: 1, unit: 'week' },
  { every: 2, unit: 'week' },
  { every: 1, unit: 'month' },
  { every: 3, unit: 'month' },
  { every: 1, unit: 'year' },
]

const units: { unit: RepeatUnit; one: string; many: string }[] = [
  { unit: 'day', one: 'Tag', many: 'Tage' },
  { unit: 'week', one: 'Woche', many: 'Wochen' },
  { unit: 'month', one: 'Monat', many: 'Monate' },
  { unit: 'year', one: 'Jahr', many: 'Jahre' },
]

export default function TaskForm() {
  const { id } = useParams()
  const { tasks } = useStore()
  const task = tasks.find((t) => t.id === id)
  const goBack = useGoBack()

  if (id && !task) {
    return (
      <main className="page">
        <h1>Aufgabe nicht gefunden</h1>
        <p className="muted">Vielleicht wurde sie gerade abgehakt oder gelöscht.</p>
        <button type="button" className="button" onClick={() => goBack('/')}>
          Zurück
        </button>
      </main>
    )
  }
  return <Form task={task} />
}

function Form({ task: opened }: { task: Task | undefined }) {
  // The task as it was when this screen opened, even if the data is refreshed meanwhile
  const [task] = useState(opened)
  const { categories, people } = useStore()
  const today = useToday()
  const goBack = useGoBack()
  const [title, setTitle] = useState(task?.title ?? '')
  const [categoryId, setCategoryId] = useState(task?.categoryId ?? categories[0].id)
  const [personId, setPersonId] = useState<string | null>(task?.personId ?? null)
  const [when, setWhen] = useState<When>(
    task?.repeat ? 'repeat' : task && !task.dueOn ? 'none' : 'date',
  )
  const [dueOn, setDueOn] = useState(task?.dueOn ?? today)
  const [dueTime, setDueTime] = useState(task?.dueTime ?? '')
  const [every, setEvery] = useState(task?.repeat?.every ?? 1)
  const [unit, setUnit] = useState<RepeatUnit>(task?.repeat?.unit ?? 'week')
  const [mode, setMode] = useState<Repeat['mode']>(task?.repeat?.mode ?? 'after_done')
  const isPreset = (e: number, u: RepeatUnit) => presets.some((p) => p.every === e && p.unit === u)
  const [custom, setCustom] = useState(!isPreset(every, unit))
  const [note, setNote] = useState(task?.note ?? '')
  // What was missing when saving; the message disappears once it is filled in
  const [missing, setMissing] = useState<'title' | 'date' | null>(null)
  const titleMissing = missing === 'title' && !title.trim()
  const dateMissing = missing === 'date' && when !== 'none' && !dueOn

  const quickDates = [
    { label: 'Heute', date: today },
    { label: 'Morgen', date: addDays(today, 1) },
    { label: 'Samstag', date: nextSaturday(today) },
    { label: 'In 1 Woche', date: addDays(today, 7) },
  ].filter((q, i, all) => all.findIndex((other) => other.date === q.date) === i)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>, message: string) {
    setBusy(true)
    setError(null)
    try {
      await action()
      showToast({ text: message })
      goBack('/')
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  function save(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || (when !== 'none' && !dueOn)) {
      const field = title.trim() ? 'date' : 'title'
      setMissing(field)
      document.getElementById(field)?.focus()
      return
    }
    // Same rhythm and date as before: keep the start, so a task on the 31st stays on the 31st
    const old = task?.repeat
    const unchanged =
      old && old.every === every && old.unit === unit && old.mode === mode && task.dueOn === dueOn
    const values = {
      title: title.trim(),
      note: note.trim(),
      categoryId,
      personId,
      dueOn: when === 'none' ? null : dueOn,
      dueTime: when === 'none' || !dueTime ? null : dueTime,
      repeat: when === 'repeat' ? { every, unit, mode, start: unchanged ? old.start : dueOn } : null,
    }
    run(() => saveTask(values, task), task ? 'Gespeichert.' : 'Aufgabe angelegt.')
  }

  function remove() {
    if (!task || !confirm(`„${task.title}“ löschen?`)) return
    run(() => deleteTask(task.id), 'Gelöscht.')
  }

  return (
    <main className="page form-page">
      <button type="button" className="back" onClick={() => goBack('/')}>
        <Icon name="back" />
        Zurück
      </button>

      <form onSubmit={save} noValidate>
        <label className="title-label" htmlFor="title">
          Was ist zu tun?
        </label>
        <input
          id="title"
          className="title-input"
          placeholder="z. B. Fenster putzen"
          aria-invalid={titleMissing}
          aria-describedby={titleMissing ? 'title-missing' : undefined}
          autoComplete="off"
          enterKeyHint="done"
          maxLength={120}
          autoFocus={!task}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        {titleMissing && (
          <p className="missing" id="title-missing" role="alert">
            Schreib hier kurz, was zu tun ist.
          </p>
        )}

        <fieldset>
          <legend>Kategorie</legend>
          <div className="chips">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                className="chip"
                data-color={c.color}
                aria-pressed={categoryId === c.id}
                onClick={() => setCategoryId(c.id)}
              >
                <Icon name={c.icon} size={17} />
                {c.name}
              </button>
            ))}
          </div>
        </fieldset>

        {people.length > 1 && (
          <fieldset>
            <legend>Für wen</legend>
            <div className="segmented">
              {[{ id: null, name: 'Beide' }, ...people].map((p) => (
                <button
                  key={p.id ?? 'both'}
                  type="button"
                  aria-pressed={personId === p.id}
                  onClick={() => setPersonId(p.id)}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset>
          <legend>Wann</legend>
          <div className="segmented">
            {(
              [
                ['date', 'Einmalig'],
                ['repeat', 'Regelmäßig'],
                ['none', 'Ohne Frist'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={when === value}
                onClick={() => setWhen(value)}
              >
                {label}
              </button>
            ))}
          </div>

          {when === 'repeat' && (
            <>
              <div className="chips">
                {presets.map((p) => (
                  <button
                    key={`${p.every}${p.unit}`}
                    type="button"
                    className="chip"
                    aria-pressed={!custom && every === p.every && unit === p.unit}
                    onClick={() => {
                      setCustom(false)
                      setEvery(p.every)
                      setUnit(p.unit)
                    }}
                  >
                    {repeatLabel(p)}
                  </button>
                ))}
                <button
                  type="button"
                  className="chip"
                  aria-pressed={custom}
                  onClick={() => setCustom(true)}
                >
                  Eigener Abstand
                </button>
              </div>

              {custom && (
                <div className="custom-interval">
                  <span>Alle</span>
                  <button
                    type="button"
                    className="step"
                    aria-label="Weniger"
                    disabled={every <= 1}
                    onClick={() => setEvery(every - 1)}
                  >
                    −
                  </button>
                  <output>{every}</output>
                  <button
                    type="button"
                    className="step"
                    aria-label="Mehr"
                    disabled={every >= 99}
                    onClick={() => setEvery(every + 1)}
                  >
                    +
                  </button>
                  <select
                    aria-label="Einheit"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as RepeatUnit)}
                  >
                    {units.map((u) => (
                      <option key={u.unit} value={u.unit}>
                        {every === 1 ? u.one : u.many}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="options" role="group" aria-label="Der nächste Termin zählt">
                <button
                  type="button"
                  className="option"
                  aria-pressed={mode === 'after_done'}
                  onClick={() => setMode('after_done')}
                >
                  <strong>Ab dem letzten Erledigen</strong>
                  <span>Später gemacht, später wieder dran. Gut fürs Putzen.</span>
                </button>
                <button
                  type="button"
                  className="option"
                  aria-pressed={mode === 'fixed'}
                  onClick={() => setMode('fixed')}
                >
                  <strong>Fester Rhythmus</strong>
                  <span>Immer an denselben Tagen. Gut für die Müllabfuhr.</span>
                </button>
              </div>
            </>
          )}

          {when !== 'none' && (
            <>
              <div className="chips">
                {quickDates.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    className="chip"
                    aria-pressed={dueOn === q.date}
                    onClick={() => setDueOn(q.date)}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
              <div className="fields">
                <label>
                  {when === 'repeat' ? (task ? 'Nächstes Mal am' : 'Zum ersten Mal am') : 'Fällig am'}
                  <input
                    id="date"
                    type="date"
                    aria-invalid={dateMissing}
                    aria-describedby={dateMissing ? 'date-missing' : undefined}
                    value={dueOn}
                    onChange={(e) => setDueOn(e.target.value)}
                  />
                </label>
                <label>
                  Uhrzeit (optional)
                  <input type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
                </label>
              </div>
              {dateMissing && (
                <p className="missing" id="date-missing" role="alert">
                  Wähl ein Datum oder „Ohne Frist“.
                </p>
              )}
            </>
          )}
          {when === 'none' && (
            <p className="hint">
              Steht nur unter „Aufgaben“. Kein Kalendereintrag, keine Erinnerung.
            </p>
          )}
        </fieldset>

        <fieldset>
          <legend>Notiz</legend>
          <textarea
            aria-label="Notiz"
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </fieldset>

        {error && (
          <p className="missing" role="alert">
            {error}
          </p>
        )}
        {task && (
          <button type="button" className="text-button delete" disabled={busy} onClick={remove}>
            Aufgabe löschen
          </button>
        )}

        <div className="save-bar">
          <button className="button" disabled={busy}>
            {task ? 'Speichern' : 'Aufgabe anlegen'}
          </button>
        </div>
      </form>
    </main>
  )
}
