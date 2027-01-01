# Gemeinsam: Bauplan

To-do- und Mental-Load-App für zwei, unter https://rschmacker.github.io/gemeinsam/

Immer nur **einen Schritt** umsetzen, dann anhalten, damit ich testen kann.

## Entscheidungen (30.12.2026)
- Eigene App mit eigenem Repository und eigener Adresse, im **gemeinsamen Supabase-Projekt**
  (wie Kleinkind-Essen). Der dort vorhandene Haushalt beider Eltern wird mitbenutzt.
- Beide nutzen ein iPhone. Die App liegt auf dem Home-Bildschirm.
- **Für wen:** beide (Standard) oder nur eine Person. Bei „beide“ reicht ein Haken.
  Einzelaufgaben sehen beide, erinnert wird nur die zuständige Person.
- **Wann:** ohne Frist, Datum (auf Wunsch mit Uhrzeit) oder regelmäßig.
- **Regelmäßig:** Standard ist „ab dem letzten Erledigen“. Alternative je Aufgabe: fester
  Rhythmus. Verpasste Runden stapeln sich nie, ein Haken räumt alles bis heute ab.
- **Erinnerungen:** 7:00 am Fälligkeitstag, 16:00 falls noch offen, danach (Annahme) an
  jedem weiteren Tag wieder um 7:00 und 16:00, bis die Aufgabe erledigt ist. Mit Uhrzeit
  zusätzlich eine Stunde vorher. Aufgaben ohne Termin: einmal pro Woche, samstags um 10:00
  (ergänzt am 01.01.2027, weil sie sonst nie erinnern).
- **Formular:** „Aufgabe anlegen“ ist immer antippbar und sagt, was noch fehlt (30.12.2026
  ergänzt nach dem ersten Test; ein grauer Knopf war nicht verständlich).
- **Google Kalender:** der gemeinsame Kalender liegt im Google-Konto des Besitzers dieser
  App. Alle Aufgaben mit Datum kommen hinein, bei Einzelaufgaben mit Namen, erledigte mit ✓.
  Nur eine Richtung: Änderungen in Google kommen nicht zurück.
- **Kategorien:** Haushalt, Kind (mit Namen), Termine, Papierkram, Einkauf & Besorgungen,
  Gesundheit, Familie & Freunde, Sonstiges.
- **Aussehen:** warme Cremetöne, je Kategorie eine sanfte Farbe und ein Linien-Icon, kleine
  Animation beim Abhaken, Dunkelmodus. Überfälliges ruhig zeigen, ohne Alarmfarben.

## Grenzen
- Eine Web-App kann auf dem iPhone keine Mitteilung bis zum Erledigen festpinnen und keinen
  „Erledigt“-Knopf in der Mitteilung zeigen. Ersatz: Wiederholung und Zahl am App-Icon.
- Das kostenlose Supabase-Projekt wird bei zu wenig Aktivität über 7 Tage pausiert. Dann
  kommen auch keine Erinnerungen.

## Schritte

### 1. Gerüst und Aussehen
- [x] Vite, React, TypeScript, Manifest, Icons, Farben, Schrift
- [x] Bildschirme Heute, Aufgaben, Neu/Bearbeiten, Erledigt, Einstellungen
- [x] Beispielaufgaben, nur auf dem Gerät gespeichert
- [x] Rechenregeln für Wiederholungen mit Tests
- [ ] Aussehen auf dem iPhone abgenommen

### 2. Datenbank, Login, online stellen
- [x] `supabase/schema.sql`: nur `todo_`-Objekte, Zugriff nur für den eigenen Haushalt
- [x] Login mit E-Mail und Passwort oder GitHub, Haushalt über `ensure_household()`
- [x] Namen und Kategorien aus der Datenbank, Kategorien bearbeiten
- [x] Abhaken und Rückgängig als Datenbankfunktionen, damit zwei gleichzeitige Haken nur
      einmal zählen (aus Schritt 3 vorgezogen, weil Abhaken sonst nicht mehr ginge)
- [x] Beispieldaten entfernt, Veröffentlichung über GitHub Pages vorbereitet
- [x] Von Hand (siehe `README.md`): SQL ausführen, GitHub-Repository anlegen, veröffentlichen
- [x] Prüfen, dass beide Konten im selben Haushalt sind (letzte Tabelle nach dem SQL)
- [ ] Aussehen auf beiden iPhones abgenommen
- [x] „Passwort ändern“ unter Mehr (ergänzt am 31.12.2026). Supabase meldet danach alle anderen
      Geräte und Apps mit diesem Konto ab; der Bildschirm sagt das vorher

`ensure_household()` von Kleinkind-Essen bleibt unverändert: Die Datenbank verweigert von
sich aus, einen Haushalt mit Aufgaben zu löschen.

### 3. Live-Abgleich
- [x] Änderungen erscheinen sofort auf dem anderen Handy, solange die App offen ist (Supabase
      Realtime). Sonst wie bisher, sobald sie wieder in den Vordergrund kommt
- [x] `supabase/schema.sql` meldet dafür unsere vier Tabellen bei Realtime an. Eine Meldung heißt
      nur „es gibt etwas Neues“, die App lädt dann alles neu
- [x] Von Hand: `supabase/schema.sql` noch einmal ausführen, neue Version hochladen
- [ ] Auf beiden iPhones geprüft

### 4. Erinnerungen
- [x] Service Worker (`public/sw.js`), Mitteilungen unter Mehr → Erinnerungen einschalten, mit
      „Probe senden“; Geräte in `todo_devices`
- [x] Regeln in der Datenbank (`todo_claim_reminders` in `supabase/schema.sql`), rechnet in
      Europe/Berlin. Die Funktion `todo-push` verschickt nur
- [x] Alle 5 statt 15 Minuten, damit „eine Stunde vorher“ genauer ist (`supabase/schedule.sql`)
- [x] Eine Mitteilung pro Zeitpunkt für alles Offene statt einer pro Aufgabe
- [x] Samstags um 10:00 eine Mitteilung für Aufgaben ohne Termin
- [x] Von Hand: dafür `supabase/schema.sql` noch einmal ausführen
- [x] Beim Abmelden bekommt das Gerät keine Erinnerungen mehr
- [x] Zahl am App-Icon: heute Fälliges und Überfälliges, das mich betrifft
- [x] Von Hand (siehe `README.md`): SQL, Funktion, Schlüssel, Zeitplan
- [ ] Auf beiden iPhones geprüft

Grenze: Die Zahl am Icon ändert sich nur, wenn die App offen ist oder eine Erinnerung kommt.
Hakt die andere Person etwas ab, bleibt sie bis dahin stehen (Apple erlaubt keine unsichtbaren
Mitteilungen).

### 5. Google Kalender
- [ ] Zuerst ein einzelner Testeintrag über ein technisches Google-Konto (Service Account).
      Klappt das nicht: Anmeldung mit dem eigenen Google-Konto
- [ ] Einträge anlegen, verschieben, abhaken, löschen; Fehlgeschlagenes später nachholen

### 6. Feinschliff
- [ ] Öffnen und Abhaken ohne Internet
- [ ] Auf Wunsch: Widget für den Sperrbildschirm (Scriptable), vorher testen
