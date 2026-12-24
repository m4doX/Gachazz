-- Nightfold Vigil — friends, shared profiles and feedback.
--
-- Same rule as 0002: the browser is public, so nothing here trusts it. Every
-- decision is made by Postgres against auth.uid(), which comes from a signed
-- token the client cannot forge.
--
-- Two things in particular are deliberate.
--
-- Players never get an UPDATE policy on profiles. That table holds is_admin
-- and banned, and a policy generous enough to let someone set their own
-- display name is generous enough to let them make themselves an admin
-- unless every column is guarded by hand. Instead they call publish_card(),
-- a security-definer function that writes three columns and no others.
--
-- Nobody can list the player table. Finding someone takes their exact tag,
-- which they have to tell you. Without that an afternoon of guessing would
-- hand out the whole roster of accounts, and emails are in there.
--
-- Safe to run more than once.

-- ------------------------------------------------------- the public card
-- What a friend is allowed to see about you: a name, a tag and a snapshot of
-- the same figures the menu already shows you about yourself. No email.

alter table public.profiles add column if not exists tag     text;
alter table public.profiles add column if not exists name    text;
alter table public.profiles add column if not exists card    jsonb;
alter table public.profiles add column if not exists card_at timestamptz;

create unique index if not exists profiles_tag_key on public.profiles (tag);

-- A tag people can read aloud: no vowels, so it spells nothing, and no 0/O
-- or 1/I, which get misread every time.
create or replace function public.new_tag()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  alphabet constant text := '23456789BCDFGHJKLMNPQRSTVWXYZ';
  candidate text;
  n int;
begin
  for attempt in 1..40 loop
    candidate := '';
    for n in 1..5 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.profiles where tag = candidate);
    candidate := null;
  end loop;
  return candidate;
end;
$$;

-- Give every account that has not got one a tag, now and from here on.
update public.profiles set tag = public.new_tag() where tag is null;

create or replace function public.ensure_tag()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.tag is null then new.tag := public.new_tag(); end if;
  return new;
end;
$$;

drop trigger if exists profiles_tag on public.profiles;
create trigger profiles_tag before insert on public.profiles
  for each row execute function public.ensure_tag();

-- The only way a player writes to profiles. Three columns, their own row.
create or replace function public.publish_card(p_name text, p_card jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update public.profiles
     set name    = nullif(left(coalesce(p_name, ''), 24), ''),
         card    = p_card,
         card_at = now()
   where user_id = auth.uid();
end;
$$;

revoke all on function public.publish_card(text, jsonb) from public;
grant execute on function public.publish_card(text, jsonb) to authenticated;

-- Your own tag, so the game can show it to you.
create or replace function public.my_tag()
returns table (tag text, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.tag, p.name from public.profiles p where p.user_id = auth.uid();
$$;

grant execute on function public.my_tag() to authenticated;

-- ------------------------------------------------------------- the friends
--
-- A policy says WHICH ROWS a role may touch. It does not grant the role the
-- right to touch the table at all: that is a plain SQL grant, and without it
-- Postgres refuses the statement before any policy is consulted. 0001 and
-- 0002 both do this and this file did not, so every friend request came back
-- "permission denied for table friends" and the game, which was swallowing
-- the reason, said only that it could not send.

create table if not exists public.friends (
  asker      uuid not null references auth.users (id) on delete cascade,
  friend     uuid not null references auth.users (id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (asker, friend),
  constraint friends_not_self check (asker <> friend)
);

create index if not exists friends_friend_idx on public.friends (friend);

alter table public.friends enable row level security;

revoke all on public.friends from anon;
grant select, insert, update, delete on public.friends to authenticated;

drop policy if exists "see my own ties"  on public.friends;
drop policy if exists "ask"              on public.friends;
drop policy if exists "answer"           on public.friends;
drop policy if exists "drop"             on public.friends;

-- Either side of a tie can see it, so both the request you sent and the
-- request you were sent show up.
create policy "see my own ties" on public.friends
  for select to authenticated
  using (asker = auth.uid() or friend = auth.uid());

-- You may only ask as yourself, and only while you are not banned.
create policy "ask" on public.friends
  for insert to authenticated
  with check (asker = auth.uid() and not public.is_banned() and status = 'pending');

-- Only the person who was asked may accept, and accepting is the only
-- change they can make.
create policy "answer" on public.friends
  for update to authenticated
  using (friend = auth.uid())
  with check (friend = auth.uid() and status = 'accepted');

-- Either side can walk away, which covers refusing, cancelling and removing.
create policy "drop" on public.friends
  for delete to authenticated
  using (asker = auth.uid() or friend = auth.uid());

-- ---------------------------------------------------------- looking people up
-- By exact tag only. Returns a name and an id, never an email, and says
-- nothing at all if the tag is wrong.

create or replace function public.find_player(p_tag text)
returns table (user_id uuid, tag text, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.user_id, p.tag, p.name
    from public.profiles p
   where p.tag = upper(trim(coalesce(p_tag, '')))
     and p.user_id <> auth.uid()
     and not p.banned
   limit 1;
$$;

grant execute on function public.find_player(text) to authenticated;

-- Everyone you are tied to, which way the tie runs, and their card. One call
-- rather than one per friend, and it cannot be aimed at a stranger.
create or replace function public.my_friends()
returns table (user_id uuid, tag text, name text, card jsonb, card_at timestamptz,
               status text, direction text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.user_id, p.tag, p.name,
         case when f.status = 'accepted' then p.card else null end,
         case when f.status = 'accepted' then p.card_at else null end,
         f.status,
         case when f.asker = auth.uid() then 'sent' else 'got' end
    from public.friends f
    join public.profiles p
      on p.user_id = case when f.asker = auth.uid() then f.friend else f.asker end
   where (f.asker = auth.uid() or f.friend = auth.uid())
     and not p.banned
   order by f.status, p.name nulls last;
$$;

grant execute on function public.my_friends() to authenticated;

-- ------------------------------------------------------------- the feedback

create table if not exists public.feedback (
  id         bigserial primary key,
  user_id    uuid references auth.users (id) on delete set null,
  kind       text not null check (kind in ('bug', 'idea', 'balance', 'other')),
  body       text not null check (char_length(body) between 4 and 2000),
  version    text,
  created_at timestamptz not null default now(),
  handled    boolean not null default false
);

create index if not exists feedback_new_idx on public.feedback (handled, created_at desc);

alter table public.feedback enable row level security;

revoke all on public.feedback from anon;
grant select, insert, update on public.feedback to authenticated;
grant usage, select on sequence public.feedback_id_seq to authenticated;

drop policy if exists "leave feedback"    on public.feedback;
drop policy if exists "read my feedback"  on public.feedback;
drop policy if exists "admin reads all"   on public.feedback;
drop policy if exists "admin marks done"  on public.feedback;

create policy "leave feedback" on public.feedback
  for insert to authenticated
  with check (user_id = auth.uid() and not public.is_banned());

create policy "read my feedback" on public.feedback
  for select to authenticated
  using (user_id = auth.uid());

create policy "admin reads all" on public.feedback
  for select to authenticated
  using (public.is_admin());

create policy "admin marks done" on public.feedback
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
