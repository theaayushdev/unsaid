-- Unsaid: complete database schema.
--
-- Run this whole file in the Supabase SQL editor. It is safe on a brand-new
-- project, on the original project, and to run more than once. It never deletes
-- posts, comments or likes.
--
-- Security model: the browser never talks to the database. Only the Next.js
-- server does, with the service role key. The public (anon) key can do nothing.

begin;

-- 1. Tables -----------------------------------------------------------------

create table if not exists public.feelings (
  id uuid primary key default gen_random_uuid(),
  content text not null,
  mood text,
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  feeling_id uuid not null references public.feelings(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  feeling_id uuid not null references public.feelings(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.comment_likes (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.comments(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  feeling_id uuid references public.feelings(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  reporter text not null,
  reason text not null,
  created_at timestamptz not null default now(),
  constraint reports_one_target check (num_nonnulls(feeling_id, comment_id) = 1)
);

create table if not exists public.rate_limits (
  key text primary key,
  hits integer not null,
  expires_at timestamptz not null
);

-- hidden:   not shown publicly (reported or hidden by the admin)
-- reviewed: the admin approved it, so reports no longer hide it automatically
alter table public.feelings
  add column if not exists like_count integer not null default 0,
  add column if not exists comment_count integer not null default 0,
  add column if not exists hidden boolean not null default false,
  add column if not exists reviewed boolean not null default false,
  add column if not exists recipient text,
  add column if not exists allow_replies boolean not null default true,
  add column if not exists owner_hash text;

-- Lets people browse everything addressed to the same person, however it was typed.
alter table public.feelings
  add column if not exists recipient_key text generated always as (lower(recipient)) stored;

comment on column public.feelings.created_at is
  'When the post becomes public. A future date means it is sealed until then.';
comment on column public.feelings.owner_hash is
  'Hash of the random token in the writer''s private link. Says nothing about who they are.';

alter table public.comments
  add column if not exists like_count integer not null default 0,
  add column if not exists hidden boolean not null default false,
  add column if not exists reviewed boolean not null default false;

-- Set on replies. Always points at a top-level comment, so threads are one level deep.
alter table public.comments
  add column if not exists parent_id uuid references public.comments(id) on delete cascade;

-- visitor is a keyed hash of a random cookie. Null on likes made before this.
alter table public.likes add column if not exists visitor text;
alter table public.comment_likes add column if not exists visitor text;

-- 2. Constraints and indexes ------------------------------------------------

alter table public.feelings drop constraint if exists feelings_content_length;
alter table public.feelings add constraint feelings_content_length
  check (char_length(trim(content)) >= 1 and char_length(content) <= 800);

alter table public.feelings drop constraint if exists feelings_recipient_length;
alter table public.feelings add constraint feelings_recipient_length
  check (char_length(recipient) between 1 and 40);

alter table public.comments drop constraint if exists comments_content_length;
alter table public.comments add constraint comments_content_length
  check (char_length(trim(content)) >= 1 and char_length(content) <= 500);

create index if not exists feelings_feed_idx on public.feelings (created_at desc, id desc) where not hidden;
create index if not exists feelings_recipient_idx on public.feelings (recipient_key, created_at desc) where not hidden;
create index if not exists comments_thread_idx on public.comments (feeling_id, created_at);
create index if not exists comments_parent_idx on public.comments (parent_id);
create unique index if not exists likes_once_idx on public.likes (feeling_id, visitor);
create unique index if not exists comment_likes_once_idx on public.comment_likes (comment_id, visitor);
create unique index if not exists reports_feeling_once_idx on public.reports (feeling_id, reporter);
create unique index if not exists reports_comment_once_idx on public.reports (comment_id, reporter);
create index if not exists rate_limits_expires_idx on public.rate_limits (expires_at);

-- 3. Counters, kept by triggers ---------------------------------------------

create or replace function public.bump_feeling_likes() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.feelings set like_count = like_count + 1 where id = new.feeling_id;
  else
    update public.feelings set like_count = greatest(like_count - 1, 0) where id = old.feeling_id;
  end if;
  return null;
end $$;

create or replace function public.bump_comment_likes() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.comments set like_count = like_count + 1 where id = new.comment_id;
  else
    update public.comments set like_count = greatest(like_count - 1, 0) where id = old.comment_id;
  end if;
  return null;
end $$;

-- Only visible comments are counted.
create or replace function public.bump_comment_count() returns trigger
language plpgsql set search_path = '' as $$
declare
  delta integer := 0;
begin
  if tg_op <> 'INSERT' and not old.hidden then delta := delta - 1; end if;
  if tg_op <> 'DELETE' and not new.hidden then delta := delta + 1; end if;
  if delta <> 0 then
    update public.feelings set comment_count = greatest(comment_count + delta, 0)
    where id = coalesce(new.feeling_id, old.feeling_id);
  end if;
  return null;
end $$;

create or replace trigger likes_count after insert or delete on public.likes
  for each row execute function public.bump_feeling_likes();
create or replace trigger comment_likes_count after insert or delete on public.comment_likes
  for each row execute function public.bump_comment_likes();
create or replace trigger comments_count after insert or delete or update of hidden on public.comments
  for each row execute function public.bump_comment_count();

update public.comments c set like_count =
  (select count(*) from public.comment_likes l where l.comment_id = c.id);
update public.feelings f set
  like_count = (select count(*) from public.likes l where l.feeling_id = f.id),
  comment_count = (select count(*) from public.comments c where c.feeling_id = f.id and not c.hidden);

-- 4. Functions called by the server -----------------------------------------

-- Counts one hit. Returns true while the caller is within the limit.
create or replace function public.take_rate_limit(p_key text, p_limit integer, p_seconds integer)
returns boolean language plpgsql set search_path = '' as $$
declare
  current_hits integer;
begin
  if random() < 0.02 then
    delete from public.rate_limits where expires_at < now();
  end if;

  insert into public.rate_limits as r (key, hits, expires_at)
  values (p_key, 1, now() + make_interval(secs => p_seconds))
  on conflict (key) do update set
    hits = case when r.expires_at < now() then 1 else r.hits + 1 end,
    expires_at = case when r.expires_at < now() then excluded.expires_at else r.expires_at end
  returning hits into current_hits;

  return current_hits <= p_limit;
end $$;

-- Files a report. Three different reporters hide an item until it is reviewed.
create or replace function public.report_item(p_type text, p_id uuid, p_reporter text, p_reason text)
returns void language plpgsql set search_path = '' as $$
begin
  if p_type = 'feeling' then
    insert into public.reports (feeling_id, reporter, reason)
    values (p_id, p_reporter, p_reason) on conflict do nothing;
    update public.feelings set hidden = true
    where id = p_id and not reviewed and not hidden
      and (select count(*) from public.reports where feeling_id = p_id) >= 3;
  elsif p_type = 'comment' then
    insert into public.reports (comment_id, reporter, reason)
    values (p_id, p_reporter, p_reason) on conflict do nothing;
    update public.comments set hidden = true
    where id = p_id and not reviewed and not hidden
      and (select count(*) from public.reports where comment_id = p_id) >= 3;
  else
    raise exception 'unknown type';
  end if;
end $$;

create or replace function public.random_feeling()
returns setof public.feelings language sql volatile set search_path = '' as $$
  select * from public.feelings where not hidden and created_at <= now() order by random() limit 1;
$$;

-- 5. Lock everything down ---------------------------------------------------

-- Remove every old policy, including the ones that let anyone delete.
do $$
declare p record;
begin
  for p in select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('feelings','comments','likes','comment_likes','reports','rate_limits')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

alter table public.feelings enable row level security;
alter table public.comments enable row level security;
alter table public.likes enable row level security;
alter table public.comment_likes enable row level security;
alter table public.reports enable row level security;
alter table public.rate_limits enable row level security;

revoke all on public.feelings, public.comments, public.likes, public.comment_likes,
  public.reports, public.rate_limits from anon, authenticated;
grant select, insert, update, delete on public.feelings, public.comments, public.likes,
  public.comment_likes, public.reports, public.rate_limits to service_role;

revoke execute on function public.take_rate_limit(text, integer, integer),
  public.report_item(text, uuid, text, text), public.random_feeling(),
  public.bump_feeling_likes(), public.bump_comment_likes(), public.bump_comment_count()
  from public, anon, authenticated;
grant execute on function public.take_rate_limit(text, integer, integer),
  public.report_item(text, uuid, text, text), public.random_feeling() to service_role;

-- Stop broadcasting rows over Supabase Realtime.
do $$
declare t text;
begin
  for t in select tablename from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename in ('feelings','comments','likes','comment_likes')
  loop
    execute format('alter publication supabase_realtime drop table public.%I', t);
  end loop;
end $$;

commit;

-- Tell the API about new columns straight away.
notify pgrst, 'reload schema';
