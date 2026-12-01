# Yayın Rehberi — itch.io ve Samsung Galaxy Store

Bu rehber, **Zaman Kalesi**'ni iki mağazaya yüklemek için senin yapman gerekenleri sırayla anlatır.
Kodla ilgili hazırlıklar tamam; aşağıdaki adımlar hesap açma, kimlik bilgileri ve yükleme gibi yalnızca senin yapabileceğin işler.

---

## 0. Önce bir kez doldurulacak yer tutucular

| Nerede | Ne yazılacak | Zorunlu mu? |
|---|---|---|
| `www/privacy.html` → iletişim e-postası | ✅ `erenk8668@gmail.com` yazıldı | Tamam |
| `www/js/config.js` → `firebase.projectId`, `firebase.apiKey` | Firebase projenin değerleri | Hayır — boş kalırsa sıralama yalnızca cihazda (yerel) çalışır |
| `www/js/config.js` → `store.supportUrl` | itch.io sayfanın linki (web sürümünde "♥ Geliştiriciyi Destekle" butonu) | Hayır |
| `www/js/config.js` → `store.samsungMode` | Test sırasında `'test'`, **yayına göndermeden önce `'production'`** | **Evet** (Galaxy) |
| `capacitor.config.json` → `appId` | `com.chronodefense.zamankalesi` — istersen kendi alan adınla değiştir. **İlk yüklemeden sonra asla değiştirme.** | Kontrol et |
| `package.json` → `version` | Sürüm adı (şu an `2.0.0`) | Kontrol et |

Firebase kurulumu ve güvenlik kuralları için: [README.md](README.md) → "Firebase Firestore sıralaması".

---

## 1. itch.io (HTML5 / tarayıcı sürümü)

### Paketi oluştur
```powershell
powershell -ExecutionPolicy Bypass -File tools/build-itch.ps1
```
Çıktı: `dist/zaman-kalesi-web-v2.0.0.zip` (`index.html` zip'in kökünde).

> Web sürümünde gerçek para ile satın alma **kapalıdır** (itch.io'da Samsung/Google ödeme sistemi çalışmaz).
> Market'te yalnızca oyun içi elmasla "🛒 Kule Aç" sekmesi görünür. Gelir için itch.io'nun kendi
> "Bağış / Name your own price" özelliğini kullan.

### itch.io'da proje oluştur
1. https://itch.io/game/new adresine git.
2. **Title:** `Zaman Kalesi — Chrono Defense`
3. **Kind of project:** `HTML`
4. **Uploads:** zip dosyasını yükle → **"This file will be played in the browser"** kutusunu işaretle.
5. **Embed options:**
   - Viewport: **1280 × 720**
   - ✅ Mobile friendly (Orientation: *Default*; oyun dikey/yatayı kendisi döndürüyor)
   - ✅ Fullscreen button
   - ✅ Automatically start on page load (isteğe bağlı)
6. **Pricing:** `$0 or donate` (önerilen) — kullanıcı istediği kadar bağış yapabilir.
7. **Cover image:** `store-assets/itch-cover-630x500.png`
8. **Screenshots:** `store-assets/screenshot-1..4-1920x1080.png`
9. **Description / Genre / Tags:** `store-assets/STORE_LISTING.md` içinden kopyala.
10. **Visibility:** önce *Draft* olarak kaydet, sayfayı açıp oyunu test et, sonra *Public* yap.

### Test listesi (itch.io)
- [ ] Oyun iframe içinde açılıyor, yükleme ekranı → menü geliyor
- [ ] Tam ekran butonu çalışıyor
- [ ] Telefonda dokunma, kaydırma ve iki parmakla yakınlaştırma çalışıyor
- [ ] Market'te yalnızca "Kule Aç" sekmesi var
- [ ] Ayarlar → "Gizlilik Politikası" açılıyor

---

## 2. Samsung Galaxy Store (Android APK + Samsung IAP)

### 2.1 Bilgisayara kurulacaklar (bir kez)
1. **Node.js LTS** — https://nodejs.org (kurulumdan sonra terminali yeniden aç)
2. **Android Studio** — https://developer.android.com/studio (ilk açılışta SDK'yı indirmesine izin ver)
3. **Samsung IAP SDK** — https://developer.samsung.com/iap → *Download* → SDK içindeki
   `samsung-iap-x.y.z.aar` dosyasını (ilk derlemeden sonra oluşacak) `android/app/libs/` klasörüne kopyala.

### 2.2 Samsung hesapları
1. **Samsung Account** ile https://seller.samsungapps.com adresinde **Seller Portal** hesabı aç.
2. Ücretli içerik satacaksan: *Seller Portal → Profile* altında **Commercial Seller** başvurusu yap
   (vergi ve banka bilgileri — bu kısmı Samsung'un formunda sen doldurursun). Onay birkaç gün sürebilir.

### 2.3 İmza anahtarı (bir kez — **kaybetme!**)
```powershell
powershell -ExecutionPolicy Bypass -File tools/make-keystore.ps1
```
- `keystore/zaman-kalesi-release.jks` ve `keystore.properties` oluşur (ikisi de `.gitignore`'da).
- Bu dosyayı ve şifreyi **yedekle** (USB/bulut). Kaybedersen oyunu bir daha güncelleyemezsin.

### 2.4 İlk Android kurulumu
```powershell
powershell -ExecutionPolicy Bypass -File tools/setup-android.ps1
```
Bu komut `npm install`, `npx cap add android`, Samsung IAP eklentisini kopyalama, imza ayarları,
izinler (`com.samsung.android.iap.permission.BILLING`), ikon/splash üretimi ve `cap sync` işlerini yapar.
`.aar` eksikse uyarı verir → 2.1/3. adımdaki dosyayı `android/app/libs/` içine koy ve komutu tekrar çalıştır.

### 2.5 Seller Portal'da uygulama ve ürünler
1. *Applications → Add New Application → Android*, dil: Türkçe (+ İngilizce).
2. **In-App Purchase** sekmesinde ürünleri oluştur. **Item ID'ler birebir aynı olmalı:**

| Item ID | Tür | Fiyat (TRY) | İçerik |
|---|---|---|---|
| `dia_starter` | Consumable | 29,99 | 80 💎 |
| `dia_small` | Consumable | 59,99 | 200 + 20 💎 |
| `dia_medium` | Consumable | 129,99 | 500 + 100 💎 |
| `dia_large` | Consumable | 279,99 | 1200 + 300 💎 |
| `dia_mega` | Consumable | 599,99 | 2800 + 900 💎 |
| `bundle_hero` | Non-consumable | 49,99 | 150 💎 + Patlama kulesi + 3 hava desteği + 10 dalga 2× altın |
| `bundle_command` | Non-consumable | 129,99 | 400 💎 + Işın & Yavaşlatma kuleleri + 5 hava desteği |
| `bundle_warlord` | Non-consumable | 249,99 | 1000 💎 + tüm kuleler + 10 hava desteği + %25 rebirth bonusu + "Savaş Lordu" |

   (Fiyatları değiştirirsen `www/js/config.js` → `store` bloğunu da güncelle; oyunda görünen fiyat oradan gelir.)

3. *In-App Purchase → Tester* bölümüne kendi Samsung hesabını **lisanslı test kullanıcısı** olarak ekle.

### 2.6 Test derlemesi (gerçek ödeme alınmaz)
`config.js` → `samsungMode: 'test'` iken:
```powershell
powershell -ExecutionPolicy Bypass -File tools/build-galaxy.ps1 -VersionCode 1
```
APK'yı Samsung telefona kur (USB ile `adb install` ya da dosyayı kopyalayıp aç) ve test et:
- [ ] Market'te 💎 Elmas ve 🎁 Özel Paketler sekmeleri görünüyor
- [ ] Bir elmas paketi satın alınca Samsung ödeme ekranı açılıyor, elmaslar ekleniyor
- [ ] Aynı paket tekrar alınabiliyor (consume çalışıyor)
- [ ] Tek seferlik paket alındıktan sonra "✓ Alındı" görünüyor
- [ ] Uygulamayı silip tekrar kur → "Satın Alımları Geri Yükle" paketleri geri getiriyor
- [ ] Geri tuşu menülerde doğru çalışıyor, uygulama arka plana atılıp dönünce oyun duraklıyor

> `SamsungIapPlugin.java` Samsung IAP SDK 6.x API'sine göre yazıldı ancak gerçek cihazda henüz denenmedi.
> SDK sürümün farklıysa Android Studio'da derleme hatası alırsan hatayı bana göster, düzeltelim.

### 2.7 Yayın derlemesi
1. `www/js/config.js` → `samsungMode: 'production'`
2. Her yeni yüklemede `-VersionCode` değerini **1 artır**:
```powershell
powershell -ExecutionPolicy Bypass -File tools/build-galaxy.ps1 -VersionCode 1
```
Çıktı: `dist/zaman-kalesi-galaxy-v2.0.0-1.apk`

### 2.8 Seller Portal formları
| Sekme | Ne girilecek |
|---|---|
| **Binary** | `dist/zaman-kalesi-galaxy-v...apk` yükle |
| **App Information** | Başlık, açıklamalar, etiketler → `store-assets/STORE_LISTING.md` |
| | İkon: `store-assets/icon-512.png` |
| | Ekran görüntüleri: `store-assets/screenshot-1..4-1920x1080.png` (en az 4) |
| | Kapak (opsiyonel): `store-assets/galaxy-cover-1920x1080.png` |
| | Kategori: Games → Strategy |
| | Gizlilik politikası URL'si: `privacy.html`'i herkese açık bir yerde yayınla (GitHub Pages / Netlify Drop) ve linki gir |
| **Age Rating** | IARC anketi → cevaplar `STORE_LISTING.md` içinde |
| **Country/Region & Price** | Uygulama: **Ücretsiz** (gelir IAP'den). Ülkeleri seç. |
| **In-App Purchase** | 2.5'teki ürünlerin *Active* olduğundan emin ol |

**Submit** → Samsung incelemesi genelde 3–7 iş günü sürer. Reddedilirse sebep e-postayla gelir.

---

## 3. Güncelleme yaparken
1. `package.json` → `version` değerini artır (ör. `2.0.1`).
2. itch.io: `tools/build-itch.ps1` → yeni zip'i yükle, eskisini sil.
3. Galaxy: `tools/build-galaxy.ps1 -VersionCode <bir öncekinden büyük>` → Seller Portal'da *Update*.
4. **Aynı keystore** ile imzala (otomatik, `keystore.properties` kullanılır).

## 4. Dosya özeti
| Dosya | Görevi |
|---|---|
| `tools/build-itch.ps1` | itch.io zip'i |
| `tools/make-keystore.ps1` | Yayın imza anahtarı |
| `tools/setup-android.ps1` | Android projesini + Samsung IAP'yi kurar |
| `tools/build-galaxy.ps1` | İmzalı yayın APK'sı |
| `native/samsung-iap/SamsungIapPlugin.java` | Samsung IAP Capacitor eklentisi |
| `www/privacy.html` | Gizlilik politikası (TR + EN) |
| `store-assets/` | İkon, kapak, tanıtım görseli, ekran görüntüleri, mağaza metinleri |
