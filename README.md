# Gemeinsam

Private Web-App (PWA) für gemeinsame Aufgaben zu zweit: einmalig, regelmäßig oder ohne Frist. Bauplan und Entscheidungen stehen in `PLAN.md`, die Regeln für die Entwicklung in `CLAUDE.md`.

Vite + React + TypeScript, Daten in Supabase, Hosting über GitHub Pages: https://rschmacker.github.io/gemeinsam/

## Einmalige Einrichtung

### 1. Supabase (dasselbe Projekt wie Workout Log und Kleinkind-Essen)
1. SQL Editor → New query → den ganzen Inhalt von `supabase/schema.sql` einfügen → Run. Das Skript ist wiederholbar und legt nur Dinge an, die mit `todo_` beginnen.
2. Die Tabelle, die danach erscheint, zeigt, wer Aufgaben miteinander teilt. Beide müssen in **derselben Zeile** stehen.
3. Authentication → URL Configuration → Redirect URLs: `https://rschmacker.github.io/gemeinsam/` und `http://localhost:5175/gemeinsam/` hinzufügen (nur für „Mit GitHub anmelden“ nötig). Die Site URL nicht ändern, sie gilt für alle Apps.

### 2. GitHub
1. Neues Repository `gemeinsam` anlegen, öffentlich, ohne README, .gitignore und Lizenz.
2. Settings → Secrets and variables → Actions → New repository secret: `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY` mit den Werten aus `.env.local`.
3. Settings → Pages → Build and deployment → Source: „GitHub Actions“.
4. Den Code hochladen: `git push -u origin main`. Jeder weitere Push veröffentlicht die neue Version (Fortschritt unter „Actions“).

### 3. iPhone
Adresse in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Mit demselben Konto anmelden wie bei Kleinkind-Essen.

### 4. Erinnerungen
`DEIN-PROJEKT` ist der Teil vor `.supabase.co` in der Projektadresse (steht in `.env.local`).
1. `supabase/schema.sql` im SQL Editor ausführen (wie oben, wiederholbar).
2. `npx supabase login` und im Browser bestätigen. `npx supabase` ist das Werkzeug von Supabase, um Funktionen hochzuladen; es wird nicht Teil der App.
3. Schlüssel für Mitteilungen in `.env.push.local` (wird nicht hochgeladen, neu erzeugen mit `npx web-push generate-vapid-keys`): `TODO_VAPID_PUBLIC_KEY=…` und `TODO_VAPID_PRIVATE_KEY=…`. Dann `npx supabase secrets set --env-file .env.push.local --remote=DEIN-PROJEKT`. Mit neuen Schlüsseln müssen alle Geräte die Erinnerungen neu einschalten.
4. `npx supabase functions deploy todo-push --use-api --remote=DEIN-PROJEKT`, auch nach jeder Änderung an der Funktion.
5. `supabase/schedule.sql` im SQL Editor ausführen, vorher `YOUR-PROJECT-REF` ersetzen.
6. In der App auf jedem iPhone: Mehr → Erinnerungen einschalten → „Probe senden“.

Kommt nichts an: Supabase → Edge Functions → `todo-push` → Logs.

## Passwort
Ändern: in der App unter Mehr → Konto → „Passwort ändern“. Danach meldet Supabase alle anderen Geräte und Apps mit diesem Konto ab.

Vergessen: in Supabase im SQL Editor ein neues setzen und die Abfrage danach löschen, weil das Passwort darin steht. Das Konto **nicht** löschen.

```sql
update auth.users
set encrypted_password = extensions.crypt('NEUES-PASSWORT', extensions.gen_salt('bf')),
    updated_at = now()
where email = lower('E-MAIL')
returning email;
```

## Wer sieht was
Alle in einer Familie (Kleinkind-Essen → Einstellungen → Familie) sehen dieselben Aufgaben. Andere Konten im Supabase-Projekt sehen nichts davon.

## Lokal starten
`.env.example` nach `.env.local` kopieren und ausfüllen, dann:

```
npm install
npm run dev
```

Prüfen: `npm test`, `npm run lint`, `npm run build`.
