import { useState, type FormEvent } from 'react'
import { appUrl, loginErrorFromUrl, supabase, toError } from './supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(loginErrorFromUrl)

  async function signInWithPassword(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    // On success the session changes and the app shows the Heute screen
    if (error) {
      setError(
        error.message === 'Invalid login credentials'
          ? 'E-Mail-Adresse oder Passwort stimmt nicht.'
          : toError(error).message,
      )
      setBusy(false)
    }
  }

  async function signInWithGitHub() {
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: { redirectTo: appUrl },
    })
    // On success the browser goes to GitHub, so we only handle errors here
    if (error) {
      setError(toError(error).message)
      setBusy(false)
    }
  }

  return (
    <main className="page welcome">
      <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="84" height="84" />
      <h1>Gemeinsam</h1>
      <p className="muted">Melde dich mit demselben Konto an wie bei Kleinkind-Essen.</p>

      <form onSubmit={signInWithPassword}>
        <label className="field">
          E-Mail
          <input
            type="email"
            inputMode="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="field">
          Passwort
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button className="button" disabled={busy}>
          Anmelden
        </button>
      </form>
      <button
        type="button"
        className="button secondary"
        onClick={signInWithGitHub}
        disabled={busy}
      >
        Mit GitHub anmelden
      </button>
      {error && (
        <p className="missing" role="alert">
          {error}
        </p>
      )}
    </main>
  )
}
