import { useState, type FormEvent } from 'react'
import { saveName } from '../store'
import { showToast } from '../toast'

// Used on the first visit and under "Mehr"
export default function NameForm({ initial, button }: { initial: string; button: string }) {
  const [name, setName] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setError('Trag deinen Vornamen ein.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await saveName(name.trim())
      showToast({ text: 'Name gespeichert.' })
    } catch (e) {
      setError((e as Error).message)
    }
    setBusy(false)
  }

  return (
    <form onSubmit={save}>
      <label className="field">
        Dein Vorname
        <input
          autoComplete="given-name"
          maxLength={30}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      {error && (
        <p className="missing" role="alert">
          {error}
        </p>
      )}
      <button className="button" disabled={busy}>
        {button}
      </button>
    </form>
  )
}
