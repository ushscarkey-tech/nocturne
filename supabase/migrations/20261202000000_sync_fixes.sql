-- Columns the app writes but the schema lacked, and a window that spans a full day.
--
-- 1. tasks.trimmed_minutes: minutes a rescue plan already cut, so a task is
--    never trimmed twice. Without it every save touching a rescued task failed.
-- 2. profiles.short_stops and profiles.sky_mode: the "Short Station Stops" and
--    "Window follows the journey" settings, which reverted on every reload.
-- 3. study_windows: 04:00–04:00 is a 24-hour window (the app accepts it), so the
--    end_time <> start_time check is dropped.

alter table public.tasks
  add column if not exists trimmed_minutes integer not null default 0 check (trimmed_minutes >= 0);

alter table public.profiles
  add column if not exists short_stops boolean not null default false,
  add column if not exists sky_mode text not null default 'local' check (sky_mode in ('local', 'journey'));

alter table public.study_windows drop constraint if exists study_windows_not_empty;
