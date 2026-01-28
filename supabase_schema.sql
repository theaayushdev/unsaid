create table if not exists public.feelings (
  id uuid primary key default gen_random_uuid(),
  content text not null,
  mood text,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.feelings
  add constraint feelings_content_length
  check (char_length(trim(content)) >= 1 and char_length(content) <= 800);

create index if not exists feelings_created_at_idx
  on public.feelings (created_at desc);

alter table public.feelings enable row level security;

create policy "Public can read all feelings"
  on public.feelings
  for select
  using (true);

create policy "Public can insert anonymous feelings"
  on public.feelings
  for insert
  with check (char_length(trim(content)) >= 1 and char_length(content) <= 800);

alter publication supabase_realtime add table public.feelings;
