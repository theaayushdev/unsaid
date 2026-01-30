-- Comments table
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  feeling_id uuid references public.feelings(id) on delete cascade not null,
  content text not null,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.comments
  add constraint comments_content_length
  check (char_length(trim(content)) >= 1 and char_length(content) <= 500);

create index if not exists comments_feeling_id_idx
  on public.comments (feeling_id);

alter table public.comments enable row level security;

create policy "Anyone can read comments"
  on public.comments
  for select
  using (true);

create policy "Anyone can post comments"
  on public.comments
  for insert
  with check (char_length(trim(content)) >= 1 and char_length(content) <= 500);

-- Likes table
create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  feeling_id uuid references public.feelings(id) on delete cascade not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists likes_feeling_id_idx
  on public.likes (feeling_id);

alter table public.likes enable row level security;

create policy "Anyone can read likes"
  on public.likes
  for select
  using (true);

create policy "Anyone can like"
  on public.likes
  for insert
  with check (true);

-- No way to unlike since we don't have auth/user_id, 
-- but we will enforce one like per session/device via localStorage on client.

-- Enable realtime for new tables
alter publication supabase_realtime add table public.comments;
alter publication supabase_realtime add table public.likes;
