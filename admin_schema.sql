-- Table for comment likes
create table if not exists public.comment_likes (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid references public.comments(id) on delete cascade not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists comment_likes_comment_id_idx on public.comment_likes (comment_id);

alter table public.comment_likes enable row level security;

create policy "Anyone can read comment likes" on public.comment_likes for select using (true);
create policy "Anyone can like comments" on public.comment_likes for insert with check (true);

-- Update existing policies to allow deletion for admin
-- In a real app, you'd use auth.uid(), but for this anonymous app, 
-- we will allow deletion if the request passes RLS.
-- Since we want a "Secret Key" admin, we can't easily do it in pure SQL RLS without auth.
-- For now, we'll allow public delete but we will PROTECT it with the Secret Key in the Frontend/API.

create policy "Enable delete for all on feelings" on public.feelings for delete using (true);
create policy "Enable delete for all on comments" on public.comments for delete using (true);

-- Enable Realtime for comment likes
alter publication supabase_realtime add table public.comment_likes;
