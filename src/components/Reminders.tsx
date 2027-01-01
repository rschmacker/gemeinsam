import { useEffect, useState } from 'react'
import { disablePush, enablePush, getPushStatus, sendTestPush, type PushStatus } from '../push'
import { showToast } from '../toast'

// The part "Erinnerungen" under "Mehr"
export default function Reminders() {
  const [status, setStatus] = useState<PushStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Also check again after a visit to the phone's settings
  useEffect(() => {
    const update = () => {
      getPushStatus().then(setStatus)
    }
    update()
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])

  async function run(action: () => Promise<unknown>, message?: string) {
    setBusy(true)
    setError(null)
    try {
      await action()
      if (message) showToast({ text: message })
    } catch (e) {
      setError((e as Error).message)
    }
    setStatus(await getPushStatus())
    setBusy(false)
  }

  return (
    <section className="section">
      <h2>Erinnerungen</h2>
      {status === 'unsupported' && (
        <p className="hint">
          Das geht nur, wenn du Gemeinsam über das Symbol auf dem Home-Bildschirm öffnest. In
          Safari: Teilen → Zum Home-Bildschirm.
        </p>
      )}
      {status === 'denied' && (
        <p className="hint">
          Mitteilungen sind für Gemeinsam ausgeschaltet. Einschalten kannst du sie in den
          iPhone-Einstellungen unter Mitteilungen → Gemeinsam.
        </p>
      )}
      {status === 'off' && (
        <>
          <p className="hint">
            Um 7:00 und 16:00 Uhr, solange etwas fällig ist, das dich betrifft. Bei Aufgaben mit
            Uhrzeit auch eine Stunde vorher. Aufgaben ohne Termin samstags um 10:00 Uhr.
          </p>
          <button
            type="button"
            className="button spaced"
            disabled={busy}
            onClick={() => run(enablePush)}
          >
            Erinnerungen einschalten
          </button>
        </>
      )}
      {status === 'on' && (
        <>
          <p className="hint">
            Auf diesem Gerät eingeschaltet: um 7:00 und 16:00 Uhr, solange etwas fällig ist, das
            dich betrifft, und eine Stunde vor Aufgaben mit Uhrzeit. Aufgaben ohne Termin samstags
            um 10:00 Uhr.
          </p>
          <div className="button-row">
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => run(sendTestPush, 'Probe ist unterwegs.')}
            >
              Probe senden
            </button>
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => run(disablePush, 'Erinnerungen ausgeschaltet.')}
            >
              Ausschalten
            </button>
          </div>
        </>
      )}
      {error && (
        <p className="missing" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
