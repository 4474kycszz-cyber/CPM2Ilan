# CPM2İlan — Supabase kurulum rehberi

Bu proje; üyelik, ilanlar, fotoğraflar, özel mesajlar, şikâyetler, takas teklifleri, favoriler, satıcı puanları ve yönetici moderasyonu için Supabase kullanır.

## SQL kurulum sırası

Supabase Dashboard → SQL Editor → New query bölümünde aşağıdaki dosyaları **sırayla** açıp tamamını çalıştır:

1. `schema.sql` — temel tablolar, fotoğraf alanı ve temel RLS kuralları.
2. `trade_fields.sql` — ilanlardaki takas durumu ve takas açıklaması.
3. `enhancements.sql` — favoriler, takas teklifleri, öne çıkarma, okunma bilgisi ve satıcı puanları.
4. `admin_moderation.sql` — yöneticilerin ilanları incelemesi ve şikâyetleri yönetmesi için gerekli RLS izinleri.

`community_features.sql`, satıcı doğrulama/puanlama özelliklerinin önceki ayrı migration dosyasıdır. `enhancements.sql` bu özellikleri zaten içerdiği için yeni kurulumda ayrıca çalıştırılması gerekmez.

## Kimlik doğrulama ve depolama

1. Authentication → Providers bölümünde Email girişini açık tut.
2. E-posta doğrulamasını kullanmak istiyorsan doğrulama ayarlarını etkinleştir.
3. Storage içindeki `vehicle-photos` bucket'ı `schema.sql` tarafından oluşturulur. Fotoğraflar JPEG, PNG veya WEBP olmalı ve her biri en fazla 5 MB olabilir.
4. Project Settings → API bölümündeki Project URL ve publishable/anon key değerlerini kullan. **service_role veya secret key'i tarayıcı koduna asla koyma.**

## Yönetici hesabı

Yönetici yetkisi profil tablosundaki `role` alanından veya normal kullanıcı metadata'sından verilmez. Yalnızca Supabase Dashboard üzerinden güvenilir şekilde `app_metadata.role = admin` atanmalıdır. Rol değişikliğinden sonra kullanıcının oturumu yenilenmelidir.

## Önemli davranışlar

- Yeni ilanlar `pending` durumunda açılır; yönetici onaylayınca yayınlanır.
- Ana sayfada yalnızca son 7 gün içinde oluşturulmuş yayınlanmış ilanlar gösterilir. Eski ilanlar veritabanından otomatik silinmez.
- E-posta adresleri herkese açık profil sorgularına dahil edilmez; kullanıcı yalnızca kendi hesap ekranında kendi e-posta adresini görür.
- Özel mesajlar ve şikâyetler Row Level Security kurallarıyla korunur.
- Fotoğraflar yönetici tarafından manuel incelenebilir; bu işlem için `admin_moderation.sql` migration'ı gereklidir.

## Yayına alma notu

Site statik HTML/CSS/JavaScript projesidir; `index.html` kök dizindedir. Vercel projesinin Root Directory değeri depo kökü olmalı ve Framework Preset statik/Other olarak ayarlanmalıdır. GitHub'daki commit'in Vercel'de yayınlanıp yayınlanmadığı Vercel Deployments ekranından ayrıca kontrol edilmelidir.

Bu SQL dosyaları veritabanını hazırlar; mevcut Supabase projesindeki migration'ların çalıştırılmış olduğunu bu depodan doğrulamak mümkün değildir.