# Gemeinsam (shared to-dos / mental load)

Private web app (PWA) for a couple: shared one-off and repeating tasks. Used on two iPhones, added to the Home Screen. `PLAN.md` holds the steps and all decisions; this file holds the rules that always apply.

## Working style
- Do only **one step** from `PLAN.md`, then stop. Say exactly what to click to test it, and what I have to set up by hand (Supabase, GitHub, Google)
- Tick off finished points in `PLAN.md`; write new decisions there
- I am not a professional web developer: simple, readable code, explain any new package before adding it
- Built the same way as `../nutrient_log` (Kleinkind-Essen) and `../workout-log`. When in doubt, do it the way they do

## Stack
- Vite + React + TypeScript, `HashRouter`, GitHub Pages, Vite `base` = `/<repo-name>/`
- Supabase for login and data; live updates and scheduled functions from step 3 on. `src/store.ts` is the only place that reads and writes data
- UI text in German; code and comments in English
- Tests: `npm test` (Node's built-in test runner, no extra package)

## Shared address and shared Supabase project
- Other apps run on `rschmacker.github.io`. Every localStorage key and cache name starts with `gemeinsam-`; only ever delete our own
- The Supabase project is shared with the workout log, Kleinkind-Essen and the brewing diary. All our tables, functions and policies start with `todo_`. Never change objects of the other apps. We only use `households`, `household_members`, `my_household_id()` and `ensure_household()` from Kleinkind-Essen; no `db reset`, no `db push`, no triggers on `auth.users`
- "Logged in" does not mean "may see tasks": other people have accounts in this project. Policies always check `household_id = my_household_id()`
- Login settings (Site URL, sign-ups, email templates) apply to all apps: only suggest changes and name the consequences

## Privacy
- The repository may be public: no real names, email addresses, tasks or keys in it. Names and categories live in the database
- Secret keys (Supabase secret key, push key, Google key) only in Supabase's secrets, never in the app or the repository

## Task rules (`src/schedule.ts`, tested)
- Dates are `YYYY-MM-DD` in local time, never UTC
- Repeating "after_done": next date = day it was done + interval
- Repeating "fixed": next date of the series after today (or after the due date, if done early). Counted from the series start, so a task on the 31st returns to the 31st after a short month
- Missed rounds never pile up

## Look
- Warm cream background, aubergine as the only accent, one soft color + line icon per category (`src/index.css`, `src/icons.tsx`)
- Titles in Bricolage Grotesque (bundled, not loaded from Google), everything else in the iPhone's system font
- Overdue is shown calmly: no red, no warning symbols, no scores comparing the two of us
- Touch targets at least 44 px, light and dark mode, respect `prefers-reduced-motion`
