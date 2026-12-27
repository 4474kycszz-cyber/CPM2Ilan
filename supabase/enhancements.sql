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
