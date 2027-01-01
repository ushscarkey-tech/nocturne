-- The small steps inside a task, kept as one list: [{ id, title, done }].
alter table public.tasks add column if not exists steps jsonb;
