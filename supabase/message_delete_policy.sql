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
