-- CPM2İlan Supabase başlangıç şeması
-- Supabase SQL Editor'da bir kez çalıştırın. Service role key'i asla tarayıcıya koymayın.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (char_length(username) between 3 and 24),
  avatar_url text,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 60),
  price bigint not null check (price > 0),
  description text not null default '' check (char_length(description) <= 1200),
  vehicle_model text not null default '' check (char_length(vehicle_model) <= 60),
  color text not null default '' check (char_length(color) <= 30),
  status text not null default 'pending' check (status in ('pending','published','rejected','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.listings(id) on delete set null,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (buyer_id <> seller_id),
  unique (listing_id, buyer_id, seller_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid references public.listings(id) on delete cascade,
  reported_user_id uuid references public.profiles(id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 500),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now(),
  check (listing_id is not null or reported_user_id is not null)
);

create index if not exists listings_public_sort on public.listings(status, created_at desc);
create index if not exists listings_price on public.listings(price);
create index if not exists messages_conversation_time on public.messages(conversation_id, created_at);
create index if not exists reports_status_time on public.reports(status, created_at);

create or replace function public.create_profile_for_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  base_name text;
begin
  base_name := coalesce(nullif(new.raw_user_meta_data->>'username',''), 'oyuncu_' || substr(new.id::text,1,8));
  insert into public.profiles(id, username)
  values (new.id, left(base_name,24))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute procedure public.create_profile_for_new_user();

-- Aynı şema tekrar çalıştırıldığında politika çakışmasını önle.
drop policy if exists "Profiles are visible to everyone" on public.profiles;
drop policy if exists "Users create own profile" on public.profiles;
drop policy if exists "Users update own profile" on public.profiles;
drop policy if exists "Published listings are public; owners see own" on public.listings;
drop policy if exists "Signed-in users create own pending listings" on public.listings;
drop policy if exists "Owners update own listings" on public.listings;
drop policy if exists "Owners delete own listings" on public.listings;
drop policy if exists "Photos follow listing visibility" on public.listing_photos;
drop policy if exists "Owners add listing photos" on public.listing_photos;
drop policy if exists "Owners remove listing photos" on public.listing_photos;
drop policy if exists "Conversation participants can read" on public.conversations;
drop policy if exists "Buyer starts conversation" on public.conversations;
drop policy if exists "Participants read messages" on public.messages;
drop policy if exists "Participants send messages" on public.messages;
drop policy if exists "Users manage their own blocks" on public.user_blocks;
drop policy if exists "Users submit reports" on public.reports;
drop policy if exists "Reporters see own reports; admins see all" on public.reports;
drop policy if exists "Public can view vehicle photos" on storage.objects;
drop policy if exists "Users upload to own folder" on storage.objects;
drop policy if exists "Users delete own vehicle photos" on storage.objects;

-- Kullanıcı kendi rolünü admin yapamasın.
create or replace function public.protect_profile_role()
returns trigger language plpgsql
as $$
begin
  if new.role is distinct from old.role and coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'admin' then
    raise exception 'Role change is not allowed';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_role_trigger on public.profiles;
create trigger protect_profile_role_trigger
before update on public.profiles
for each row execute procedure public.protect_profile_role();

alter table public.profiles enable row level security;
alter table public.listings enable row level security;
alter table public.listing_photos enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.user_blocks enable row level security;
alter table public.reports enable row level security;

drop policy if exists "Profiles are visible to everyone" on public.profiles;
create policy "Profiles are visible to everyone" on public.profiles
for select using (true);
drop policy if exists "Users create own profile" on public.profiles;
create policy "Users create own profile" on public.profiles
for insert to authenticated with check (id = auth.uid());
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "Published listings are public; owners see own" on public.listings;
create policy "Published listings are public; owners see own" on public.listings
for select using (status = 'published' or owner_id = auth.uid() or coalesce(auth.jwt()->'app_metadata'->>'role','') = 'admin');
drop policy if exists "Signed-in users create own pending listings" on public.listings;
create policy "Signed-in users create own pending listings" on public.listings
for insert to authenticated with check (owner_id = auth.uid() and status = 'pending');
drop policy if exists "Owners update own listings" on public.listings;
create policy "Owners update own listings" on public.listings
for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid() and status in ('pending','hidden'));
drop policy if exists "Owners delete own listings" on public.listings;
create policy "Owners delete own listings" on public.listings
for delete to authenticated using (owner_id = auth.uid());

drop policy if exists "Photos follow listing visibility" on public.listing_photos;
create policy "Photos follow listing visibility" on public.listing_photos
for select using (
  exists (select 1 from public.listings l where l.id = listing_id and (l.status = 'published' or l.owner_id = auth.uid()))
);
drop policy if exists "Owners add listing photos" on public.listing_photos;
create policy "Owners add listing photos" on public.listing_photos
for insert to authenticated with check (
  owner_id = auth.uid() and exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid())
);
drop policy if exists "Owners remove listing photos" on public.listing_photos;
create policy "Owners remove listing photos" on public.listing_photos
for delete to authenticated using (owner_id = auth.uid());

drop policy if exists "Conversation participants can read" on public.conversations;
create policy "Conversation participants can read" on public.conversations
for select to authenticated using (auth.uid() in (buyer_id, seller_id));
drop policy if exists "Buyer starts conversation" on public.conversations;
create policy "Buyer starts conversation" on public.conversations
for insert to authenticated with check (
  buyer_id = auth.uid()
  and exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = seller_id and l.status = 'published')
  and not exists (select 1 from public.user_blocks b where
    (b.blocker_id = buyer_id and b.blocked_id = seller_id) or
    (b.blocker_id = seller_id and b.blocked_id = buyer_id))
);

drop policy if exists "Participants read messages" on public.messages;
create policy "Participants read messages" on public.messages
for select to authenticated using (
  exists (select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.buyer_id,c.seller_id))
);
drop policy if exists "Participants send messages" on public.messages;
create policy "Participants send messages" on public.messages
for insert to authenticated with check (
  sender_id = auth.uid()
  and exists (select 1 from public.conversations c where c.id = conversation_id and auth.uid() in (c.buyer_id,c.seller_id))
  and not exists (select 1 from public.conversations c join public.user_blocks b
    on (b.blocker_id = c.buyer_id and b.blocked_id = c.seller_id) or (b.blocker_id = c.seller_id and b.blocked_id = c.buyer_id)
    where c.id = conversation_id)
);

drop policy if exists "Users manage their own blocks" on public.user_blocks;
create policy "Users manage their own blocks" on public.user_blocks
for all to authenticated using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

drop policy if exists "Users submit reports" on public.reports;
create policy "Users submit reports" on public.reports
for insert to authenticated with check (reporter_id = auth.uid());
drop policy if exists "Reporters see own reports; admins see all" on public.reports;
create policy "Reporters see own reports; admins see all" on public.reports
for select to authenticated using (reporter_id = auth.uid() or coalesce(auth.jwt()->'app_metadata'->>'role','') = 'admin');

-- Fotoğraf bucket'ı: herkese okuma, yalnızca giriş yapan kullanıcı kendi klasörüne yükleme.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vehicle-photos','vehicle-photos',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "Public can view vehicle photos" on storage.objects;
create policy "Public can view vehicle photos" on storage.objects
for select using (bucket_id = 'vehicle-photos');
drop policy if exists "Users upload to own folder" on storage.objects;
create policy "Users upload to own folder" on storage.objects
for insert to authenticated with check (
  bucket_id = 'vehicle-photos' and (storage.foldername(name))[1] = auth.uid()::text
);
drop policy if exists "Users delete own vehicle photos" on storage.objects;
create policy "Users delete own vehicle photos" on storage.objects
for delete to authenticated using (
  bucket_id = 'vehicle-photos' and (storage.foldername(name))[1] = auth.uid()::text
);
