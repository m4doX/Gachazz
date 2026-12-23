-- Nightfold Vigil — cloud saves.
-- One row per player. Row-level security means a signed-in player can reach
-- their own row and no other, so the publishable key in the client grants
-- nothing on its own. Safe to run more than once.

create table if not exists public.saves (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb       not null,
  updated_at timestamptz not null default now()
);

alter table public.saves enable row level security;

-- anonymous visitors have no business here; signed-in players touch their own row
revoke all on public.saves from anon;
grant select, insert, update, delete on public.saves to authenticated;

drop policy if exists "read own save"   on public.saves;
drop policy if exists "insert own save" on public.saves;
drop policy if exists "update own save" on public.saves;
drop policy if exists "delete own save" on public.saves;

create policy "read own save"   on public.saves
  for select to authenticated using (auth.uid() = user_id);
create policy "insert own save" on public.saves
  for insert to authenticated with check (auth.uid() = user_id);
create policy "update own save" on public.saves
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own save" on public.saves
  for delete to authenticated using (auth.uid() = user_id);

-- stamp the time server-side, so a client cannot misreport when it saved
create or replace function public.touch_saves()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists saves_touch on public.saves;
create trigger saves_touch
  before insert or update on public.saves
  for each row execute function public.touch_saves();

-- a save is a few kilobytes; refuse anything that is not
alter table public.saves drop constraint if exists saves_data_size;
alter table public.saves add constraint saves_data_size
  check (pg_column_size(data) < 262144);
