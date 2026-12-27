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
