-- CPM2İlan community feature
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1200),
  created_at timestamptz not null default now()
);
create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create table if not exists public.community_likes (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);
create table if not exists public.user_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(blocker_id,blocked_id),
  check(blocker_id <> blocked_id)
);
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_likes enable row level security;
alter table public.user_blocks enable row level security;
drop policy if exists "Community posts public read" on public.community_posts;
create policy "Community posts public read" on public.community_posts for select using (true);
drop policy if exists "Users create own community posts" on public.community_posts;
create policy "Users create own community posts" on public.community_posts for insert to authenticated with check (auth.uid() = author_id);
drop policy if exists "Authors or admins delete community posts" on public.community_posts;
create policy "Authors or admins delete community posts" on public.community_posts for delete to authenticated using (auth.uid() = author_id or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Community comments public read" on public.community_comments;
create policy "Community comments public read" on public.community_comments for select using (true);
drop policy if exists "Users create own community comments" on public.community_comments;
create policy "Users create own community comments" on public.community_comments for insert to authenticated with check (auth.uid() = author_id);
drop policy if exists "Authors delete own comments" on public.community_comments;
create policy "Authors delete own comments" on public.community_comments for delete to authenticated using (auth.uid() = author_id or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Community likes visible" on public.community_likes;
create policy "Community likes visible" on public.community_likes for select using (true);
drop policy if exists "Users manage own likes" on public.community_likes;
create policy "Users manage own likes" on public.community_likes for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users read own blocks" on public.user_blocks;
create policy "Users read own blocks" on public.user_blocks for select to authenticated using (auth.uid() = blocker_id);
drop policy if exists "Users manage own blocks" on public.user_blocks;
create policy "Users manage own blocks" on public.user_blocks for all to authenticated using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);
create index if not exists community_posts_created_idx on public.community_posts(created_at desc);
create index if not exists community_comments_post_idx on public.community_comments(post_id,created_at);
