# Küresel Sıralama — Firebase Kurulumu (≈10 dakika, ücretsiz)

Oyun, skorları Google'ın ücretsiz **Firebase Firestore** veritabanına yazar.
Ücretsiz Spark planı günde 50.000 okuma / 20.000 yazma verir; kredi kartı gerekmez.

## 1. Proje oluştur
1. https://console.firebase.google.com → Google hesabınla gir → **Proje oluştur / Create a project**
2. Ad: `zaman-kalesi` → Google Analytics: **kapalı** (gerekmez) → Oluştur.

## 2. Firestore veritabanını aç
1. Sol menü: **Build → Firestore Database → Create database**
2. Konum: `eur3 (europe-west)` (Türkiye'ye yakın) → **Production mode** → Create.
3. Üstte **Rules** sekmesi → içindekileri sil → projedeki [`firestore.rules`](firestore.rules) dosyasının tamamını yapıştır → **Publish**.

## 3. Anonim girişi aç
1. Sol menü: **Build → Authentication → Get started**
2. **Sign-in method** sekmesi → **Anonymous** → Enable → Save.
   (Oyuncudan e-posta/şifre istenmez; her cihaz arka planda gizli bir kimlik alır.
   Böylece herkes yalnızca kendi skorunu değiştirebilir.)

## 4. Web uygulaması ekle ve iki değeri al
1. Sol üstte ⚙️ → **Project settings** → aşağıda **Your apps** → `</>` (Web) simgesi.
2. Takma ad: `zaman-kalesi-web` → Register app (Hosting kutusunu işaretleme).
3. Çıkan kodda şu iki satır lazım:
   ```js
   apiKey: "AIza....",
   projectId: "zaman-kalesi-xxxxx",
   ```
   > Bu **apiKey gizli bir şifre değildir**; Firebase web anahtarları oyun koduna konmak üzere tasarlanmıştır.
   > Güvenliği `firestore.rules` sağlar.

## 5. Oyuna bağla
`www/js/config.js` → `firebase` bloğu:
```js
firebase: { projectId: 'zaman-kalesi-xxxxx', apiKey: 'AIza....', collectionPrefix: 'scores_', topLimit: 50, timeoutMs: 8000 },
```
(Ya da bu iki değeri bana gönder, ben yazayım.)

## 6. itch.io'yu güncelle
```powershell
powershell -ExecutionPolicy Bypass -File tools/build-itch.ps1
```
itch.io → Oyunu düzenle → Uploads → eski zip'i sil, yeni `dist/zaman-kalesi-web-v2.0.0.zip`'i yükle
→ "played in the browser" işaretle → Save.

## 7. Test
1. Oyunu itch.io'da aç → bir stage oyna → bitiş ekranında **Skoru Kaydet & Sıralamaya Gir**.
2. 🏆 SIRALAMALAR → durum satırında "Küresel sıralama · Yıl 1000" yazmalı ve adın listede görünmeli.
3. Firebase Console → Firestore → `scores_1000` koleksiyonunda bir satır görmelisin.

## Güvenlik özeti
| Koruma | Nasıl |
|---|---|
| Başkasının skorunu ezmek | Belge kimliği = anonim uid; kural `request.auth.uid == uid` |
| Uydurma skor | Skor, alanlardan kuralda yeniden hesaplanır; dalga ≤ 15, öldürme/altın ≤ 99999, can ≤ 99 |
| Skoru düşürmek / silmek | Güncellemede skor geriye gidemez, silme kapalı |
| Uygunsuz ad | 3–12 karakter, yalnızca harf ve rakam (kural + oyun içi kontrol) |

Bir skoru elle silmek istersen: Firebase Console → Firestore → ilgili satır → ⋮ → Delete document.
