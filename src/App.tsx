import { useEffect, useState } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router'
import NameForm from './components/NameForm'
import TabBar from './components/TabBar'
import Toast from './components/Toast'
import Login from './Login'
import AllTasks from './screens/AllTasks'
import CategoryForm from './screens/CategoryForm'
import Done from './screens/Done'
import PasswordForm from './screens/PasswordForm'
import Settings from './screens/Settings'
import TaskForm from './screens/TaskForm'
import Today from './screens/Today'
import { forgetData, loadData, refresh, startLiveUpdates, useMaybeStore } from './store'
import { supabase } from './supabase'
import { useSession } from './useSession'

function NotFound() {
  return (
    <main className="page">
      <h1>Seite nicht gefunden</h1>
      <Link className="button" to="/">
        Zur Startseite
      </Link>
    </main>
  )
}

export default function App() {
  const session = useSession()
  const userId = session?.user.id
  const data = useMaybeStore()
  const [error, setError] = useState<string | null>(null)
  const { pathname } = useLocation()
  const isForm = /^\/(neu|aufgabe|kategorie|passwort)(\/|$)/.test(pathname)

  // Load everything after logging in, forget it after logging out
  useEffect(() => {
    if (!userId) return
    loadData(userId).then(
      () => setError(null),
      (e: Error) => setError(e.message),
    )
    return forgetData
  }, [userId])

  // Show the other phone's changes right away while the app is open
  useEffect(() => {
    if (userId) return startLiveUpdates()
  }, [userId])

  // The live connection sleeps with the app, so also fetch when it comes back to the front.
  // Without a connection, the screen just keeps what it has.
  useEffect(() => {
    const update = () => {
      if (document.visibilityState === 'visible') refresh().catch(() => {})
    }
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])

  // Every screen starts at the top
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  if (session === null) return <Login />
  if (session && error && !data) {
    return (
      <main className="page welcome">
        <h1>Das hat nicht geklappt</h1>
        <p className="muted">{error}</p>
        <button type="button" className="button" onClick={() => window.location.reload()}>
          Neu laden
        </button>
        <button
          type="button"
          className="button secondary"
          onClick={() => supabase.auth.signOut({ scope: 'local' })}
        >
          Abmelden
        </button>
      </main>
    )
  }
  if (!session || !data) {
    return (
      <main className="page">
        <p className="muted">Lädt …</p>
      </main>
    )
  }
  if (data.needsName) {
    return (
      <main className="page welcome">
        <h1>Wie heißt du?</h1>
        <p className="muted">So sieht die andere Person, wer zuständig ist und wer was erledigt hat.</p>
        <NameForm initial="" button="Weiter" />
      </main>
    )
  }

  return (
    <>
      <Routes>
        <Route path="/" element={<Today />} />
        <Route path="/aufgaben" element={<AllTasks />} />
        <Route path="/neu" element={<TaskForm key="new" />} />
        <Route path="/aufgabe/:id" element={<TaskForm key="edit" />} />
        <Route path="/erledigt" element={<Done />} />
        <Route path="/einstellungen" element={<Settings email={session.user.email} />} />
        <Route path="/passwort" element={<PasswordForm email={session.user.email} />} />
        <Route path="/kategorie/neu" element={<CategoryForm key="new" />} />
        <Route path="/kategorie/:id" element={<CategoryForm key="edit" />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <Toast />
      {!isForm && <TabBar />}
    </>
  )
}
