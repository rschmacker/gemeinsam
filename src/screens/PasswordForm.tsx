import { useState, type FormEvent } from 'react'
import Icon from '../icons'
import { supabase, toError } from '../supabase'
import { showToast } from '../toast'
import { useGoBack } from '../useGoBack'

const MIN_LENGTH = 8

// What Supabase can answer, in German
const messages: Record<string, string> = {
  same_password: 'Das ist dein bisheriges Passwort. Wähl ein anderes.',
  weak_password: 'Das Passwort ist zu einfach. Wähl ein längeres.',
}

export default function PasswordForm({ email }: { email: string | undefined }) {
  const goBack = useGoBack()
  const [password, setPassword] = useState('')
  const [repeated, setRepeated] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (password.length < MIN_LENGTH) {
      setError(`Das Passwort braucht mindestens ${MIN_LENGTH} Zeichen.`)
      return
    }
    if (password !== repeated) {
      setError('Die beiden Passwörter sind nicht gleich.')
      return
    }
    setBusy(true)
    setError(null)
    // Supabase keeps this phone logged in and logs out all other devices and apps
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      setError(messages[error.code ?? ''] ?? toError(error).message)
      setBusy(false)
      return
    }
    showToast({ text: 'Passwort geändert.' })
    goBack('/einstellungen')
  }

  return (
    <main className="page">
      <button type="button" className="back" onClick={() => goBack('/einstellungen')}>
        <Icon name="back" />
        Zurück
      </button>
      <h1>Passwort ändern</h1>
      <p className="hint">
        Es gilt auch für Kleinkind-Essen und die anderen Apps mit diesem Konto. Dort und auf
        anderen Geräten musst du dich danach neu anmelden. „Mit GitHub anmelden“ geht weiterhin.
      </p>

      <form className="password-form" onSubmit={save} noValidate>
        {/* Not shown: tells the iPhone which account the new password belongs to */}
        <input type="email" autoComplete="username" value={email ?? ''} readOnly hidden />
        <label className="field">
          Neues Passwort (mindestens {MIN_LENGTH} Zeichen)
          <input
            type="password"
            autoComplete="new-password"
            maxLength={72}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label className="field">
          Noch einmal
          <input
            type="password"
            autoComplete="new-password"
            maxLength={72}
            value={repeated}
            onChange={(e) => setRepeated(e.target.value)}
          />
        </label>
        {error && (
          <p className="missing" role="alert">
            {error}
          </p>
        )}
        <button className="button" disabled={busy}>
          Passwort speichern
        </button>
      </form>
    </main>
  )
}
