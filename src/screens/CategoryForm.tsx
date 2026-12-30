import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import Icon from '../icons'
import { deleteCategory, saveCategory, useStore } from '../store'
import type { Category } from '../tasks'
import { showToast } from '../toast'
import { useGoBack } from '../useGoBack'

// The names are defined in index.css; the German words are for screen readers
const colors = [
  ['moss', 'Moosgrün'],
  ['apricot', 'Aprikose'],
  ['sky', 'Himmelblau'],
  ['plum', 'Pflaume'],
  ['honey', 'Honig'],
  ['teal', 'Petrol'],
  ['rose', 'Rosé'],
  ['stone', 'Stein'],
]

// Icons to choose from, defined in icons.tsx
const categoryIcons = [
  'house',
  'child',
  'calendar',
  'paper',
  'bag',
  'heart',
  'gift',
  'car',
  'tree',
  'tools',
  'food',
  'money',
  'book',
  'star',
]

export default function CategoryForm() {
  const { id } = useParams()
  const { categories } = useStore()
  const goBack = useGoBack()
  const category = categories.find((c) => c.id === id)
  if (id && !category) {
    return (
      <main className="page">
        <h1>Kategorie nicht gefunden</h1>
        <button type="button" className="button" onClick={() => goBack('/einstellungen')}>
          Zurück
        </button>
      </main>
    )
  }
  return <Form category={category} />
}

function Form({ category }: { category: Category | undefined }) {
  const { categories } = useStore()
  const goBack = useGoBack()
  const [name, setName] = useState(category?.name ?? '')
  const [icon, setIcon] = useState(category?.icon ?? 'star')
  const [color, setColor] = useState(category?.color ?? 'sky')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Where the tasks go when this category is deleted
  const fallback = categories.filter((c) => c.id !== category?.id).at(-1)

  async function run(action: () => Promise<void>, message: string) {
    setBusy(true)
    setError(null)
    try {
      await action()
      showToast({ text: message })
      goBack('/einstellungen')
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  function save(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setError('Gib der Kategorie einen Namen.')
      return
    }
    run(() => saveCategory({ name: name.trim(), icon, color }, category?.id), 'Gespeichert.')
  }

  function remove() {
    if (!category || !fallback) return
    if (!confirm(`„${category.name}“ löschen? Ihre Aufgaben kommen nach „${fallback.name}“.`)) return
    run(() => deleteCategory(category.id, fallback.id), 'Kategorie gelöscht.')
  }

  return (
    <main className="page">
      <button type="button" className="back" onClick={() => goBack('/einstellungen')}>
        <Icon name="back" />
        Zurück
      </button>
      <form onSubmit={save}>
        <label className="title-label" htmlFor="name">
          Name der Kategorie
        </label>
        <input
          id="name"
          className="title-input"
          autoComplete="off"
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <fieldset>
          <legend>Farbe</legend>
          <div className="picker">
            {colors.map(([value, label]) => (
              <button
                key={value}
                type="button"
                className="swatch"
                data-color={value}
                aria-label={label}
                aria-pressed={color === value}
                onClick={() => setColor(value)}
              >
                {color === value && <Icon name="check" size={16} />}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset data-color={color}>
          <legend>Symbol</legend>
          <div className="picker">
            {categoryIcons.map((value, i) => (
              <button
                key={value}
                type="button"
                className="icon-choice"
                aria-label={`Symbol ${i + 1}`}
                aria-pressed={icon === value}
                onClick={() => setIcon(value)}
              >
                <Icon name={value} />
              </button>
            ))}
          </div>
        </fieldset>

        {error && (
          <p className="missing" role="alert">
            {error}
          </p>
        )}
        {category && fallback && (
          <button type="button" className="text-button delete" disabled={busy} onClick={remove}>
            Kategorie löschen
          </button>
        )}
        <div className="save-bar">
          <button className="button" disabled={busy}>
            Speichern
          </button>
        </div>
      </form>
    </main>
  )
}
