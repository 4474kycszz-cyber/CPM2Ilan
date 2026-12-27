-- CPM2İlan birleşik Supabase kurulumu.
-- Supabase Dashboard > SQL Editor > New query bölümüne tamamını yapıştırıp Run'a bas.
-- Tekrar çalıştırılabilir olacak şekilde mevcut SQL dosyaları sırayla birleştirilmiştir.

-- ============================================================
-- supabase/schema.sql
-- ============================================================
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

-- ============================================================
-- supabase/trade_fields.sql
-- ============================================================
-- CPM2İlan: ilanlara takas bilgisi ekle
alter table public.listings
  add column if not exists trade_status boolean not null default false,
  add column if not exists trade_for text;

alter table public.listings
  drop constraint if exists listings_trade_for_length,
  drop constraint if exists listings_trade_details_consistent;

alter table public.listings
  add constraint listings_trade_for_length
    check (trade_for is null or char_length(trade_for) <= 120),
  add constraint listings_trade_details_consistent
    check ((trade_status = false and trade_for is null) or (trade_status = true and trade_for is not null and char_length(trim(trade_for)) > 0));

-- ============================================================
-- supabase/enhancements.sql
-- ============================================================
-- CPM2İlan ek özellikler: favoriler, takas teklifleri, öne çıkarma, okunmamış mesajlar
create table if not exists public.favorites(
 user_id uuid not null references public.profiles(id) on delete cascade,
 listing_id uuid not null references public.listings(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id,listing_id)
);
alter table public.listings add column if not exists featured_until timestamptz;
alter table public.messages add column if not exists read_at timestamptz;
create table if not exists public.trade_offers(
 id uuid primary key default gen_random_uuid(),
 listing_id uuid not null references public.listings(id) on delete cascade,
 buyer_id uuid not null references public.profiles(id) on delete cascade,
 seller_id uuid not null references public.profiles(id) on delete cascade,
 offer_description text not null check(char_length(offer_description) between 3 and 500),
 status text not null default 'pending' check(status in ('pending','accepted','rejected','cancelled')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(buyer_id<>seller_id)
);
create index if not exists trade_offers_seller_status on public.trade_offers(seller_id,status,created_at desc);
alter table public.favorites enable row level security;
alter table public.trade_offers enable row level security;
drop policy if exists "Users manage own favorites" on public.favorites;
create policy "Users manage own favorites" on public.favorites for all to authenticated
using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists "Participants read trade offers" on public.trade_offers;
create policy "Participants read trade offers" on public.trade_offers for select to authenticated
using(auth.uid() in (buyer_id,seller_id));
drop policy if exists "Buyer creates trade offer" on public.trade_offers;
create policy "Buyer creates trade offer" on public.trade_offers for insert to authenticated
with check(buyer_id=auth.uid() and exists(select 1 from public.listings l where l.id=listing_id and l.owner_id=seller_id and l.status='published' and l.trade_status=true));
drop policy if exists "Seller responds to trade offer" on public.trade_offers;
create policy "Seller responds to trade offer" on public.trade_offers for update to authenticated
using(seller_id=auth.uid() and status='pending')
with check(seller_id=auth.uid() and status in ('accepted','rejected'));
drop policy if exists "Participants mark messages read" on public.messages;
create policy "Participants mark messages read" on public.messages for update to authenticated
using(exists(select 1 from public.conversations c where c.id=conversation_id and auth.uid() in(c.buyer_id,c.seller_id)))
with check(exists(select 1 from public.conversations c where c.id=conversation_id and auth.uid() in(c.buyer_id,c.seller_id)));
create or replace function public.protect_featured_listing()
returns trigger language plpgsql as $$
begin
 if new.featured_until is distinct from old.featured_until and coalesce(auth.jwt()->'app_metadata'->>'role','')<>'admin' then
  raise exception 'Only admins can feature listings';
 end if;
 return new;
end;$$;
drop trigger if exists protect_featured_listing_trigger on public.listings;
create trigger protect_featured_listing_trigger before update on public.listings
for each row execute procedure public.protect_featured_listing();


-- Kullanıcılar yalnızca kendilerine gelen mesajları okundu olarak işaretleyebilir.
create or replace function public.protect_message_read_update()
returns trigger language plpgsql as $$
begin
 if new.conversation_id is distinct from old.conversation_id
    or new.sender_id is distinct from old.sender_id
    or new.body is distinct from old.body
    or new.created_at is distinct from old.created_at then
   raise exception 'Message content cannot be edited';
 end if;
 if new.read_at is distinct from old.read_at then
   if auth.uid() is null or auth.uid() = old.sender_id
      or not exists(select 1 from public.conversations c where c.id=old.conversation_id and auth.uid() in(c.buyer_id,c.seller_id)) then
     raise exception 'Only the recipient can mark a message as read';
   end if;
 end if;
 return new;
end; $$;
drop trigger if exists protect_message_read_update_trigger on public.messages;
create trigger protect_message_read_update_trigger before update on public.messages
for each row execute procedure public.protect_message_read_update();

-- Satıcı yalnızca bekleyen teklifin durumunu kabul / reddet olarak değiştirebilir.
create or replace function public.protect_trade_offer_update()
returns trigger language plpgsql as $$
begin
 if new.listing_id is distinct from old.listing_id
    or new.buyer_id is distinct from old.buyer_id
    or new.seller_id is distinct from old.seller_id
    or new.offer_description is distinct from old.offer_description
    or new.created_at is distinct from old.created_at then
   raise exception 'Trade offer details cannot be edited';
 end if;
 if old.status <> 'pending' or new.status not in ('accepted','rejected') or auth.uid() <> old.seller_id then
   raise exception 'Only the listing seller can accept or reject a pending offer';
 end if;
 return new;
end; $$;
drop trigger if exists protect_trade_offer_update_trigger on public.trade_offers;
create trigger protect_trade_offer_update_trigger before update on public.trade_offers
for each row execute procedure public.protect_trade_offer_update();


-- CPM2İlan topluluk özellikleri: doğrulanmış satıcı, puanlama, admin istatistikleri ve fotoğraf incelemesi
alter table public.profiles
  add column if not exists is_verified boolean not null default false;

create table if not exists public.seller_ratings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 400),
  created_at timestamptz not null default now(),
  unique (seller_id, reviewer_id),
  check (seller_id <> reviewer_id)
);
create index if not exists seller_ratings_seller_created
  on public.seller_ratings(seller_id, created_at desc);

alter table public.seller_ratings enable row level security;
drop policy if exists "Public read seller ratings" on public.seller_ratings;
create policy "Public read seller ratings" on public.seller_ratings
  for select using (true);
drop policy if exists "Users create own seller rating" on public.seller_ratings;
create policy "Users create own seller rating" on public.seller_ratings
  for insert to authenticated
  with check (
    reviewer_id = auth.uid()
    and seller_id <> auth.uid()
    and exists (
      select 1 from public.listings l
      where l.owner_id = seller_id and l.status = 'published'
    )
  );

-- Yalnızca sunucu tarafında admin rolü olan kullanıcılar doğrulama rozetini değiştirebilir.
create or replace function public.protect_profile_verification()
returns trigger language plpgsql as $$
begin
  if new.is_verified is distinct from old.is_verified
     and coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'admin' then
    raise exception 'Only admins can verify sellers';
  end if;
  return new;
end;
$$;
drop trigger if exists protect_profile_verification_trigger on public.profiles;
create trigger protect_profile_verification_trigger
  before update on public.profiles
  for each row execute procedure public.protect_profile_verification();

drop policy if exists "Admins update seller verification" on public.profiles;
create policy "Admins update seller verification" on public.profiles
  for update to authenticated
  using (coalesce(auth.jwt()->'app_metadata'->>'role','') = 'admin')
  with check (coalesce(auth.jwt()->'app_metadata'->>'role','') = 'admin');

-- ============================================================
-- supabase/admin_moderation.sql
-- ============================================================
-- CPM2İlan yönetim ve moderasyon güvenlik güncellemesi
-- Yönetici yetkisi yalnızca Supabase Dashboard üzerinden app_metadata.role = 'admin' yapılarak verilir.
-- Kullanıcılar user_metadata veya profil alanlarından yönetici olamaz.

drop policy if exists "Admins manage listing moderation" on public.listings;
create policy "Admins manage listing moderation" on public.listings
for update to authenticated
using (coalesce(auth.jwt()->'app_metadata'->>'role','') = 'admin')
with check (coalesce(auth.jwt()->'app_metadata'->>'role','') = 'admin');

drop policy if exists "Admins review all listing photos" on public.listing_photos;
create policy "Admins review all listing photos" on public.listing_photos
for select to authenticated
using (coalesce(auth.jwt()->'app_metadata'->>'role','') = 'admin');

drop policy if exists "Admins update report status" on public.reports;
create policy "Admins update report status" on public.reports
for update to authenticated
using (coalesce(auth.jwt()->'app_metadata'->>'role','') = 'admin')
with check (coalesce(auth.jwt()->'app_metadata'->>'role','') = 'admin');

drop policy if exists "Admins view all reports" on public.reports;
create policy "Admins view all reports" on public.reports
for select to authenticated
using (coalesce(auth.jwt()->'app_metadata'->>'role','') = 'admin');

-- ============================================================
-- supabase/community_setup.sql
-- ============================================================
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

-- ============================================================
-- supabase/message_delete_policy.sql
-- ============================================================
-- CPM2İlan: kullanıcıların yalnızca kendi gönderdikleri DM mesajlarını silmesine izin ver.
-- Supabase SQL Editor'da bir kez çalıştırın. Tekrar çalıştırılabilir.

alter table public.messages enable row level security;

drop policy if exists "Senders delete own messages" on public.messages;
create policy "Senders delete own messages" on public.messages
for delete to authenticated
using (
  sender_id = auth.uid()
  and exists (
    select 1
    from public.conversations c
    where c.id = conversation_id
      and auth.uid() in (c.buyer_id, c.seller_id)
  )
);
