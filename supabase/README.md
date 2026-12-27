# CPM2İlan — Supabase bağlantı hazırlığı

Bu klasör gerçek üyelik, ilanlar, fotoğraflar, özel mesajlar, engelleme ve şikâyet sistemi için veritabanı başlangıcını içerir.

## Kurulum
1. Supabase üzerinde yeni bir proje oluştur.
2. Project Dashboard → SQL Editor → New query bölümünü aç.
3. `schema.sql` dosyasının tamamını yapıştırıp çalıştır.
4. Authentication → Providers bölümünde Email girişini açık tut. E-posta doğrulamasını etkinleştir.
5. Storage içinde `vehicle-photos` bucket'ı SQL tarafından oluşturulur. Yükleme sınırı 5 MB; JPEG, PNG ve WebP kabul edilir.
6. Project Settings → API bölümünden Project URL ve anon/publishable key değerlerini al. **service_role/secret key'i asla paylaşma ve site koduna koyma.**

## Önemli
- Bu SQL veritabanı tablolarını ve temel RLS kurallarını hazırlar; tek başına web arayüzünü Supabase'e bağlamaz.
- İlanlar ilk olarak `pending` durumunda açılır. Güvenli moderasyon/onay akışı bağlanmadan otomatik yayınlanmamalıdır.
- Admin yetkisi normal profil alanından verilemez; yalnızca güvenilir sunucu tarafından `app_metadata.role=admin` olarak atanmalıdır.
- Bu başlangıç şeması üretim öncesi güvenlik testi, spam sınırları, görsel moderasyonu, parola sıfırlama ekranı ve yönetici paneli gerektirir.
- Gizli anahtar, parola veya erişim belirteci göndermeyin. Bağlantı için yalnızca Project URL ve public anon/publishable key kullanılabilir.
