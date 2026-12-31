import { Link } from 'react-router'
import NameForm from '../components/NameForm'
import Who from '../components/Who'
import Icon from '../icons'
import { useStore } from '../store'
import { supabase } from '../supabase'

export default function Settings({ email }: { email: string | undefined }) {
  const { me, people, categories } = useStore()
  return (
    <main className="page">
      <h1>Mehr</h1>

      <section className="section">
        <h2>Wir</h2>
        <ul className="plain-list">
          {people.map((p) => (
            <li key={p.id}>
              <Who personId={p.id} />
              {p.name}
              {p.id === me && <span className="muted">(du)</span>}
            </li>
          ))}
        </ul>
        {people.length < 2 && (
          <p className="hint">
            Noch bist du allein hier. Lade die zweite Person in Kleinkind-Essen unter
            Einstellungen → Familie ein, dann teilt ihr auch diese Aufgaben.
          </p>
        )}
        <NameForm initial={people.find((p) => p.id === me)?.name ?? ''} button="Name ändern" />
      </section>

      <section className="section">
        <h2>Kategorien</h2>
        <ul className="plain-list">
          {categories.map((c) => (
            <li key={c.id} data-color={c.color}>
              <Link to={`/kategorie/${c.id}`}>
                <span className="tile">
                  <Icon name={c.icon} />
                </span>
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
        <Link className="button secondary" to="/kategorie/neu">
          Neue Kategorie
        </Link>
      </section>

      <section className="section">
        <h2>Konto</h2>
        <p className="hint">Angemeldet als {email ?? 'unbekannt'}</p>
        <div className="button-row">
          <Link className="button secondary" to="/passwort">
            Passwort ändern
          </Link>
          <button
            type="button"
            className="button secondary"
            // "local": only this phone; the other apps and devices stay logged in
            onClick={() => supabase.auth.signOut({ scope: 'local' })}
          >
            Abmelden
          </button>
        </div>
      </section>
    </main>
  )
}
