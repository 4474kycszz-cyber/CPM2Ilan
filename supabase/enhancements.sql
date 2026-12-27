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

