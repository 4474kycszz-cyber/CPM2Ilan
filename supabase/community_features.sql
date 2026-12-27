-- CPM2İlan yeni topluluk özellikleri için tek seferlik migration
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
