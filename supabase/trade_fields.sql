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
