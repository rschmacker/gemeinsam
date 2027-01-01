-- Gemeinsam: database
-- Paste this whole file into Supabase: SQL Editor -> New query -> Run.
-- Safe to run again: it skips what already exists and never deletes tasks.
--
-- It runs in the Supabase project shared with the workout log, Kleinkind-Essen and the
-- brewing diary. It only creates things starting with "todo_". From Kleinkind-Essen it
-- uses, without changing them: households, household_members, my_household_id() and
-- ensure_household(). So whoever shares a family there shares the tasks here.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- The first name shown in the app
create table if not exists public.todo_people (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 30)
);

create table if not exists public.todo_categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.my_household_id()
    references public.households (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 40),
  icon text not null check (length(icon) between 1 and 20), -- a name from src/icons.tsx
  color text not null check (length(color) between 1 and 20), -- a name from src/index.css
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique (household_id, id) -- lets tasks point to categories of their own household only
);

create table if not exists public.todo_tasks (
  id uuid primary key default gen_random_uuid(),
  -- No "on delete cascade" on purpose: ensure_household() of Kleinkind-Essen removes a
  -- household it considers empty, and it doesn't know about tasks. This way the database
  -- refuses that as long as there are tasks, instead of deleting them.
  household_id uuid not null default public.my_household_id() references public.households (id),
  title text not null check (length(trim(title)) between 1 and 120),
  note text not null default '' check (length(note) <= 1000),
  category_id uuid not null,
  person_id uuid references auth.users (id) on delete set null, -- null = both
  due_on date, -- null = no deadline
  due_time time,
  -- Repeating tasks: all four filled in; one-off tasks: all four empty. See src/schedule.ts
  repeat_every int check (repeat_every between 1 and 99),
  repeat_unit text check (repeat_unit in ('day', 'week', 'month', 'year')),
  repeat_mode text check (repeat_mode in ('after_done', 'fixed')),
  repeat_start date,
  done boolean not null default false, -- one-off tasks only
  -- Goes up by one with every tick. The app sends the round it is showing, so if both of
  -- us tick the same task at the same time, it only counts once.
  round int not null default 0,
  created_at timestamptz not null default now(),
  foreign key (household_id, category_id) references public.todo_categories (household_id, id),
  constraint todo_tasks_repeat_complete check (
    num_nonnulls(repeat_every, repeat_unit, repeat_mode, repeat_start) in (0, 4)
  ),
  constraint todo_tasks_needs_date check (
    due_on is not null or (due_time is null and repeat_every is null)
  )
);

create index if not exists todo_tasks_household_open
  on public.todo_tasks (household_id) where not done;

-- One row per tick. Title and category are copied, so the list stays right when the task
-- is changed or deleted later.
create table if not exists public.todo_completions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.my_household_id() references public.households (id),
  task_id uuid references public.todo_tasks (id) on delete set null,
  title text not null,
  category_id uuid not null,
  due_on date, -- the due date before ticking, needed for undo
  round int not null, -- the task's round before ticking, needed for undo
  done_by uuid default auth.uid() references auth.users (id) on delete set null,
  done_at timestamptz not null default now(),
  foreign key (household_id, category_id) references public.todo_categories (household_id, id)
);

create index if not exists todo_completions_household_time
  on public.todo_completions (household_id, done_at desc);
create index if not exists todo_completions_task on public.todo_completions (task_id);

-- ---------------------------------------------------------------------------
-- Access: only logged-in users, and only the rows of their own household.
-- Other people have accounts in this Supabase project too, so being logged in is
-- never enough to see something.
-- ---------------------------------------------------------------------------

revoke all on public.todo_people, public.todo_categories, public.todo_tasks,
  public.todo_completions from anon, authenticated;
grant select, insert, update on public.todo_people to authenticated;
grant select, insert, update, delete on public.todo_categories, public.todo_tasks,
  public.todo_completions to authenticated;

alter table public.todo_people enable row level security;
alter table public.todo_categories enable row level security;
alter table public.todo_tasks enable row level security;
alter table public.todo_completions enable row level security;

drop policy if exists "todo: read names of own household" on public.todo_people;
create policy "todo: read names of own household" on public.todo_people
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.household_members m
      where m.user_id = todo_people.user_id
        and m.household_id = (select public.my_household_id())
    )
  );

drop policy if exists "todo: add own name" on public.todo_people;
create policy "todo: add own name" on public.todo_people
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "todo: change own name" on public.todo_people;
create policy "todo: change own name" on public.todo_people
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "todo: manage own categories" on public.todo_categories;
create policy "todo: manage own categories" on public.todo_categories
  for all to authenticated
  using (household_id = (select public.my_household_id()))
  with check (household_id = (select public.my_household_id()));

-- A task can only be given to someone of the same household
drop policy if exists "todo: manage own tasks" on public.todo_tasks;
create policy "todo: manage own tasks" on public.todo_tasks
  for all to authenticated
  using (household_id = (select public.my_household_id()))
  with check (
    household_id = (select public.my_household_id())
    and (
      person_id is null
      or exists (
        select 1 from public.household_members m
        where m.user_id = person_id and m.household_id = (select public.my_household_id())
      )
    )
  );

drop policy if exists "todo: manage own completions" on public.todo_completions;
create policy "todo: manage own completions" on public.todo_completions
  for all to authenticated
  using (household_id = (select public.my_household_id()))
  with check (household_id = (select public.my_household_id()));

-- ---------------------------------------------------------------------------
-- Functions the app calls. They run with the rights of the logged-in user, so the
-- access rules above apply inside them as well.
-- ---------------------------------------------------------------------------

-- Creates the first categories of a household. Does nothing if there are any.
create or replace function public.todo_setup() returns void
language plpgsql set search_path = '' as $$
declare
  hid uuid := public.my_household_id();
begin
  if hid is null then
    raise exception 'No household';
  end if;
  -- If both of us open the app for the first time at the same moment, one waits
  perform pg_advisory_xact_lock(hashtext('todo_setup ' || hid::text));
  if exists (select 1 from public.todo_categories where household_id = hid) then
    return;
  end if;
  insert into public.todo_categories (household_id, name, icon, color, position) values
    (hid, 'Haushalt', 'house', 'moss', 1),
    (hid, 'Kind', 'child', 'apricot', 2),
    (hid, 'Termine', 'calendar', 'sky', 3),
    (hid, 'Papierkram', 'paper', 'plum', 4),
    (hid, 'Einkauf & Besorgungen', 'bag', 'honey', 5),
    (hid, 'Gesundheit', 'heart', 'teal', 6),
    (hid, 'Familie & Freunde', 'gift', 'rose', 7),
    (hid, 'Sonstiges', 'star', 'stone', 8);
end;
$$;

-- Ticks a task off. next_due is the next date of a repeating task (worked out by the app,
-- src/schedule.ts) and null for a one-off task. Returns the id of the tick, or null if the
-- task was already ticked off or deleted on the other phone.
create or replace function public.todo_complete_task(task uuid, task_round int, next_due date)
returns uuid
language plpgsql set search_path = '' as $$
declare
  t public.todo_tasks;
  completion uuid;
begin
  select * into t from public.todo_tasks
  where id = task and round = task_round and not done
  for update;
  if not found then
    return null;
  end if;
  if (t.repeat_every is null) <> (next_due is null) then
    raise exception 'Next date does not fit the task';
  end if;

  update public.todo_tasks
  set due_on = coalesce(next_due, due_on), done = (next_due is null), round = round + 1
  where id = task;

  insert into public.todo_completions
    (household_id, task_id, title, category_id, due_on, round, done_by)
  values (t.household_id, t.id, t.title, t.category_id, t.due_on, t.round, auth.uid())
  returning id into completion;
  return completion;
end;
$$;

-- Undoes the latest tick of a task. Returns false if there is nothing to undo any more.
create or replace function public.todo_undo_completion(completion uuid) returns boolean
language plpgsql set search_path = '' as $$
declare
  c public.todo_completions;
begin
  select * into c from public.todo_completions where id = completion;
  if not found then
    return false;
  end if;
  update public.todo_tasks
  set due_on = c.due_on, done = false, round = c.round
  where id = c.task_id and round = c.round + 1;
  if not found then
    return false;
  end if;
  delete from public.todo_completions where id = completion;
  return true;
end;
$$;

-- Deletes a category after moving its tasks and ticks to another one
create or replace function public.todo_delete_category(category uuid, move_to uuid)
returns void
language plpgsql set search_path = '' as $$
begin
  if category = move_to then
    raise exception 'Choose another category';
  end if;
  update public.todo_tasks set category_id = move_to where category_id = category;
  update public.todo_completions set category_id = move_to where category_id = category;
  delete from public.todo_categories where id = category;
end;
$$;

revoke execute on function public.todo_setup() from public, anon;
revoke execute on function public.todo_complete_task(uuid, int, date) from public, anon;
revoke execute on function public.todo_undo_completion(uuid) from public, anon;
revoke execute on function public.todo_delete_category(uuid, uuid) from public, anon;
grant execute on function public.todo_setup() to authenticated;
grant execute on function public.todo_complete_task(uuid, int, date) to authenticated;
grant execute on function public.todo_undo_completion(uuid) to authenticated;
grant execute on function public.todo_delete_category(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Live updates: report changes in our four tables to the open app (Supabase Realtime).
-- The access rules above apply here too: others could at most notice that something
-- changed or see the random id of a deleted row, never a title or name.
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['todo_people', 'todo_categories', 'todo_tasks', 'todo_completions']
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reminders. Every 5 minutes supabase/schedule.sql wakes the function "todo-push"
-- (supabase/functions/todo-push). It asks todo_claim_reminders() what is due and sends it.
-- ---------------------------------------------------------------------------

-- Phones that want notifications. The address is given by Apple, Google, ... and only
-- those are accepted, so nobody can make our function call other websites.
create table if not exists public.todo_devices (
  endpoint text primary key check (
    length(endpoint) < 1000
    and endpoint ~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
  ),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- For encrypting: only this phone can read the message, Apple and Google can't
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  created_at timestamptz not null default now()
);

create index if not exists todo_devices_user on public.todo_devices (user_id);

-- What was already sent, so nothing arrives twice. Only used by todo_claim_reminders()
create table if not exists public.todo_reminders_sent (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null, -- 'morning', 'afternoon', 'weekly' or 'task <id> <time>'
  primary key (user_id, day, kind)
);

revoke all on public.todo_devices, public.todo_reminders_sent from anon, authenticated;
grant select, delete on public.todo_devices to authenticated, service_role;
alter table public.todo_devices enable row level security;
alter table public.todo_reminders_sent enable row level security; -- no rule = no access

drop policy if exists "todo: see own devices" on public.todo_devices;
create policy "todo: see own devices" on public.todo_devices
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "todo: remove own devices" on public.todo_devices;
create policy "todo: remove own devices" on public.todo_devices
  for delete to authenticated using (user_id = (select auth.uid()));

-- Saves this phone for the logged-in person. If someone else was logged in on it before,
-- it moves over, which is why this function may touch rows of others.
create or replace function public.todo_save_device(endpoint text, p256dh text, auth text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_household_id() is null then
    raise exception 'No household';
  end if;
  insert into public.todo_devices as d (endpoint, user_id, p256dh, auth)
  values (todo_save_device.endpoint, (select auth.uid()), todo_save_device.p256dh, todo_save_device.auth)
  on conflict on constraint todo_devices_pkey do update
  set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end;
$$;

-- Returns the notifications to send now, one entry per phone, and remembers them as sent.
--   7:00 and 16:00: everything due today or earlier that is still open, in one message.
--   With a time: also one hour before.
--   Saturday at 10:00: open tasks without a date, so they aren't forgotten.
-- A late run catches up for two hours. `at` is only there for testing.
create or replace function public.todo_claim_reminders(at timestamptz default now())
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  clock timestamp := at at time zone 'Europe/Berlin';
  today date := clock::date;
  slot text := case
    when clock::time >= '07:00' and clock::time < '09:00' then 'morning'
    when clock::time >= '16:00' and clock::time < '18:00' then 'afternoon'
    when extract(isodow from clock) = 6
      and clock::time >= '10:00' and clock::time < '12:00' then 'weekly'
  end;
  result jsonb;
begin
  delete from public.todo_reminders_sent where day < today - 30;

  with people as (
    select m.user_id, m.household_id from public.household_members m
    where exists (select 1 from public.todo_devices d where d.user_id = m.user_id)
  ),
  -- Open tasks each person is responsible for
  open_tasks as (
    select p.user_id, t.id, t.title, t.due_on, t.due_time, t.created_at,
      to_char(t.due_time, 'HH24:MI') || ' Uhr' as clock_time,
      'task ' || t.id || ' ' || t.due_time as kind
    from people p
    join public.todo_tasks t on t.household_id = p.household_id
    where not t.done and (t.person_id is null or t.person_id = p.user_id)
  ),
  -- What belongs in the message of this time slot. Without a date: oldest first
  listed as (
    select *, count(*) over (partition by user_id) as total,
      row_number() over (
        partition by user_id
        order by due_on, due_time nulls last, case when slot = 'weekly' then created_at end, title
      ) as nr
    from open_tasks
    where case when slot = 'weekly' then due_on is null else due_on <= today end
  ),
  new_slot as (
    insert into public.todo_reminders_sent (user_id, day, kind)
    select user_id, today, slot from people where slot is not null
    on conflict do nothing returning user_id
  ),
  new_soon as (
    insert into public.todo_reminders_sent (user_id, day, kind)
    select user_id, due_on, kind from open_tasks
    where due_on + due_time > clock and due_on + due_time <= clock + interval '1 hour'
    on conflict do nothing returning user_id, kind
  ),
  messages as (
    -- One task: its title. Several: how many, and the first four
    select user_id,
      case
        when max(total) = 1 then max(title)
        when slot = 'morning' then 'Heute: ' || max(total) || ' Aufgaben'
        when slot = 'weekly' then 'Ohne Termin: ' || max(total) || ' Aufgaben'
        else 'Noch offen: ' || max(total) || ' Aufgaben'
      end as title,
      case
        when max(total) > 1 then
          string_agg(title || coalesce(' (' || clock_time || ')', ''), E'\n' order by nr)
            filter (where nr <= 4)
          || case when max(total) > 4 then E'\nund ' || max(total) - 4 || ' weitere' else '' end
        when slot = 'weekly' then 'Noch offen, ohne Termin'
        when max(due_on) = today then 'Heute fällig' || coalesce(', ' || max(clock_time), '')
        when max(due_on) = today - 1 then 'Seit gestern offen'
        else 'Seit ' || today - max(due_on) || ' Tagen offen'
      end as body
    from listed where user_id in (select user_id from new_slot)
    group by user_id
    union all
    select t.user_id, t.title,
      case when t.due_on = today then 'Heute um ' else 'Morgen um ' end || t.clock_time
    from new_soon s join open_tasks t on t.user_id = s.user_id and t.kind = s.kind
    -- Not twice at the same moment: a task for 8:00 is already in the message at 7:00
    where s.user_id not in (select user_id from new_slot) or t.due_on > today or slot = 'weekly'
  )
  select jsonb_agg(jsonb_build_object(
    'endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth,
    'title', m.title, 'body', m.body,
    -- The number on the app icon
    'badge', (select count(*) from open_tasks t where t.user_id = m.user_id and t.due_on <= today)
  ))
  into result
  from messages m join public.todo_devices d on d.user_id = m.user_id;

  return coalesce(result, '[]');
end;
$$;

revoke execute on function public.todo_save_device(text, text, text) from public, anon;
grant execute on function public.todo_save_device(text, text, text) to authenticated;
-- Contains titles and phone addresses of everybody: only for our function on the server
revoke execute on function public.todo_claim_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.todo_claim_reminders(timestamptz) to service_role;

-- ---------------------------------------------------------------------------
-- Check: who shares tasks with whom. Both of us must be in the SAME row.
-- ---------------------------------------------------------------------------

select string_agg(coalesce(email, user_id::text), ' + ' order by created_at) as "Gemeinsame Aufgaben",
  count(*) as "Personen"
from public.household_members
group by household_id
order by count(*) desc;
