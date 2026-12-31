-- Gemeinsam: wakes the function "todo-push" every 5 minutes, so it can send reminders.
-- Run once in the SQL Editor, after schema.sql and after uploading the function.
-- Replace YOUR-PROJECT-REF first (the part before ".supabase.co" in the project address).
-- Running it again replaces the old schedule. To stop: select cron.unschedule('todo-reminders');

create extension if not exists pg_cron with schema pg_catalog; -- runs things on a schedule
create extension if not exists pg_net with schema extensions; -- calls web addresses

select cron.schedule(
  'todo-reminders',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/todo-push',
    body := '{"action": "remind"}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);
