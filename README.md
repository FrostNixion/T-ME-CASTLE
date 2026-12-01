# ZAMAN KALESİ — Chrono Defense (Android / Capacitor)

Orta Çağ'dan uzay çağına uzanan 2D Tower Defense. Grafikler kodla çizilen, gölgeli ve dokulu illüstrasyonlardan oluşuyor; sesler Web Audio API ile üretiliyor. Oyun hiçbir harici dosya, font, CDN ya da ağ isteği kullanmıyor, bu yüzden Capacitor içinde tamamen çevrimdışı çalışır.

## Özellikler

| Alan | İçerik |
|---|---|
| Görsel dil | Taktik masa üstü / stilize illüstrasyon. Mürekkep konturlar, ofsetli elips düşme gölgeleri (`shadowBlur` yok), dokulu zemin, kağıt-kart arayüz |
| Haritalar | Her oyunda yeniden üretilir. Yol Catmull-Rom spline ile soldan sağdaki kaleye kıvrılır ve kendini kesmez. Kule platformları ızgara yerine yol kıvrımlarının çevresine (öncelik iç kıvrımda) çarpışma kontrolüyle yerleşir |
| Çağ ortamları | **1000:** toprak yol, nehir ve köprü, köyler, değirmen, tarla, orman, kale surları. **2000:** otoyol, kavşak göbekleri, üst geçitler, rüzgar türbinleri, şehir blokları, parklar, kontrol noktası, helikopter pisti. **3000:** terraform gezegen, kraterler, gökdelenler, enerji köprüleri, kubbe üsler, park eden ve iniş/kalkış yapan uzay araçları |
| Menü | Yükleme ekranı → ana menü (OYNA / MARKET / AYARLAR) → sefer seçimi (çağ → stage → cephanelik) |
| Ekonomi | **Altın** stage içinde kullanılır: kule kurma, yükseltme ve değiştirme ile hava desteği. **Elmas** kalıcıdır: dalga ve stage geçtikçe kazanılır, Market'te harcanır |
| İlerleme | Oyuncu yalnızca Okçu Kulesi ile başlar. Ateş, Işın, Yavaşlatma ve Top/Füze rolleri Market'ten açılır ve her çağda o çağın sürümüyle gelir. Her çağda 3 stage vardır (son stage boss içerir). 1000 bitince 2000, o bitince 3000 açılır |
| Rebirth | Üç çağ bitince atılabilir. **R1:** 1000'de 2000 silahlarını kullanma. **R2:** 2000'de (ve 1000'de) 3000 silahlarını kullanma. Çağ ilerlemesi sıfırlanır; elmaslar ve Market açılımları korunur; seviye başına +%25 elmas |
| Hava desteği | Altınla çağrılır ve bekleme süresi vardır. **1000:** Ok Yağmuru. **2000:** Hava Saldırısı. **3000:** Yörünge İyon Bombardımanı. Seçilen bölgeye alan hasarı verir; yavaşlatır ya da sersemletir |
| Kuleler (5 rol × 3 çağ) | **1000:** Okçu, Kızgın Yağ, Güneş Aynası, Ayaz Rünü, Kuşatma Topu. **2000:** Çift Namlulu MG, Alev Püskürtücü, Taktik Lazer, Kriyo/Şok, Güdümlü Füze. **3000:** Plazma Pulse, Termal Ark, Kuantum Prizma, Graviton Stasis, Foton Torpido |
| Düşmanlar (6 arketip × 3 çağ) | **1000:** Goblin Akıncı, Berserker, Kaya Trolü, Gece Vampiri, Zırhlı Şövalye, Kara Ejderha. **2000:** Piyade, Komando, Juggernaut, Hayalet Drone, Muharebe Tankı, Gunship. **3000:** Nano-Drone, Biyo-Siborg, Titan Exo-Golem, Faz Hayaleti, Savaş Mechi, Ana Gemi |
| Taktik derinlik | Zayıflık matrisi, zırh, kalkan, yanma (DoT) ve iyileşme kesme, katlanan ışın, infaz (patlayıcı hasar hayalet tipleri tek vuruşta öldürür) ve Anti-Zırh hedefleme. Boss, kırmızı uyarı halkası gösterdikten sonra yakındaki kuleleri susturur |
| Ses | Her çağın kendi tınısı var: yay ve top, makineli ve füze, plazma ve foton |
| İpuçları | Çağ ve cephanelikteki adlarla dolan şablonlardan oluşur. Önerilen kule henüz açılmamışsa "Market'ten aç" notu eklenir. Karşı kule zaten kuruluysa ipucu gösterilmez |

## Klasör yapısı

```
www/                    ← Capacitor webDir
  index.html            ← meta etiketleri, HUD, yükleme ekranı, menü, sefer, Market, ayarlar, rehber
  css/style.css         ← taktik masa üstü arayüz stili
  js/config.js          ← GameConfig: çağlar, kuleler, arketipler, dalgalar, stage'ler, Market, Rebirth, destekler
  js/core.js            ← yardımcılar, nesne havuzu, depolama, haptik, çizim yardımcıları
  js/meta.js            ← kalıcı ilerleme (elmas, açılımlar, çağ/stage kilidi, Rebirth)
  js/audio.js           ← çağa özel prosedürel SFX
  js/effects.js         ← parçacıklar, zemin izleri, uçan altın, sarsıntı
  js/map.js             ← organik spline harita üreticisi ve çağa özel çizim
  js/camera.js          ← duyarlı kamera (otomatik 90° dönüş, pinch/pan) ve dokunmatik giriş
  js/render.js          ← kule, düşman, mermi ve ışın illüstrasyonları, boss uyarı halkası
  js/entities.js        ← savaş mantığı (hedefleme, matris, zırh, kalkan, DoT, sersemletme, balistik)
  js/support.js         ← altınla çağrılan hava desteği
  js/hints.js           ← koşullu, şablonlu ipuçları
  js/ui.js              ← menü akışı, HUD, paneller, oyun sonu
  js/game.js            ← döngü, dalgalar, ekonomi, ödüller
  js/main.js            ← yükleme sırası ve Capacitor entegrasyonu
assets/                 ← @capacitor/assets kaynak görselleri (tools/make-assets.ps1 üretir)
tools/serve.ps1         ← Node gerektirmeyen yerel test sunucusu
tools/make-assets.ps1   ← ikon ve splash üreticisi
```

## Tarayıcıda test

```powershell
powershell -ExecutionPolicy Bypass -File tools/serve.ps1
```

Ardından `http://localhost:5173/` adresini aç. Node kuruluysa `npm run serve` da kullanılabilir.

Masaüstü kısayolları: `Space` duraklatır, `1` `2` `3` hızı değiştirir, `E` erken dalga çağırır, `Q` hava desteğini açar, `Esc` geri gider.

Test kolaylığı için tarayıcı konsolunda şunu çalıştırabilirsin: `TD.Meta.debug({ diamonds: 500, allRoles: true, eraUnlocked: 2 })`.

## Android'e paketleme (APK / AAB)

Gerekenler: Node.js 20+, güncel Android Studio ve JDK 21.

```powershell
npm install
npx cap add android
npm run android:assets
npx cap sync android
npx cap open android
```

Android Studio'da **Build ▸ Generate Signed App Bundle / APK** ile imzalı bir AAB üret.

Notlar:
- **Hedef API:** `android/variables.gradle` içindeki `targetSdkVersion` değerini Play Store'un güncel şartıyla karşılaştır. Gerekirse Capacitor ve eklentileri en son ana sürüme yükselt.
- **Paket kimliği:** `capacitor.config.json` içinde `com.chronodefense.zamankalesi` olarak ayarlı. Yayından önce kendi alan adına göre değiştir.
- **Yön:** Oyun dikey ve yatayda çalışır. Yönü kilitlemek için MainActivity'ye `android:screenOrientation="sensorLandscape"` ekle.
- **Eklentiler** (`haptics`, `app`, `status-bar`, `splash-screen`) isteğe bağlıdır. Kod her eklentinin varlığını kontrol eder.

## Denge ayarı (`www/js/config.js`)

- `economy` / `diamonds`: altın, iade oranı, elmas ödülleri
- `eras[].hpMul` / `goldMul` / `armorMul`: çağ zorluğu
- `stageRules`: stage başına dalga kesiti, can çarpanı ve başlangıç altını
- `towers.*.levels`: kule kademeleri (2000/3000 kuleleri `scale()` ile 1000 değerlerinden türetilir)
- `archetypes.*.mult` / `executeBy` / `armor` / `shield`: zayıflık matrisi
- `market`: kule rolü fiyatları ve destek geliştirmeleri
- `rebirth`, `supports`, `mapGen`, `hints`

Botla yaptığım denge testlerinden öne çıkanlar:
- Yalnızca Okçu ile 1000 / Stage 1'in 9. dalgasında kaybediliyor.
- Okçu ve Kuşatma Topu ile aynı stage kazanılıyor.
- Tüm kuleler açıkken yarı rastgele yerleşimle çoğu stage kazanılıyor; boss stage'lerinde zaman zaman kayıp oluyor.
- Rebirth cephaneliği belirgin avantaj sağlıyor.

## Performans

- **Nesne havuzu:** Düşmanlar, mermiler, parçacıklar, yazılar ve sikkeler havuzdan gelir; oyun sırasında bellek ayrılmaz.
- **Önbellek:** Statik harita katmanı offscreen canvas'a bir kez çizilir. Bir haritanın üretimi yaklaşık 3 ms sürer.
- **Sabit adım:** Simülasyon 60 Hz sabit adımla çalışır, 1x/2x/3x hızlarda da aynı sonucu verir.
- **Çizim:** `shadowBlur` kullanılmaz; DPR üst sınırı 2'dir. Karenin CPU süresi yükselince efekt kalitesi otomatik düşer.

## Mağaza, IAP ve küresel sıralama

### Elmas paketleri ve özel paketler
Paketler `www/js/config.js` dosyasındaki `store` bloğunda tanımlı. `diamondPacks` tekrar tekrar alınabilen paketler, `bundles` ise hesap başına yalnızca bir kez alınabilen paketler. Her paketin `id` değeri mağazadaki (Galaxy Store Seller Portal / Play Console) ürün kimliğiyle **birebir aynı** olmalı. Tek seferlik paketler alındıktan sonra Market'te gri görünür ve "✓ Alındı" etiketi taşır.

### IAP (`www/js/iap.js`)
Oyun yalnızca `TD.IAP.purchase(id)` ve `TD.IAP.restore()` fonksiyonlarını çağırır. Ödeme işini ayrı bir sağlayıcı nesnesi yapar, bu yüzden sağlayıcı değiştirmek oyunun geri kalanını etkilemez.

- **Web (itch.io):** `store.sandbox: false` ve `store.webStore: false` iken tarayıcıda Elmas / Özel Paketler sekmeleri gizlenir; yalnızca oyun içi elmasla "Kule Aç" kalır. `store.supportUrl` doluysa Market'te "♥ Geliştiriciyi Destekle" linki çıkar.
- **Sandbox (`store.sandbox: true`):** Yalnızca geliştirme için. Gerçek ödeme alınmaz, "TEST MODU" uyarısı görünür. Yayın sürümünde **false** olmalı.
- **Samsung IAP (Galaxy Store, `nativeProvider: 'samsung'`):** Yerel eklenti `native/samsung-iap/SamsungIapPlugin.java`; `tools/setup-android.ps1` kurar. `samsungMode: 'test'` lisanslı test kullanıcıları içindir, yayında `'production'` yap. Ayrıntılar: [YAYIN_REHBERI.md](YAYIN_REHBERI.md).
- **Google Play (`nativeProvider: 'googleplay'`):** `npm i cordova-plugin-purchase`, Play Console'da aynı id'lerle ürünler. Galaxy Store APK'sına Google Play Billing **konmamalı**.
- **Güvenlik:** Üretimde makbuzları sunucu tarafında doğrula.

Her işlem `chrono.iapLedger` kaydına yazılır, böylece aynı işlem iki kez işlenmez. Ödüller yalnızca `TD.Meta.grantProduct` üzerinden verilir. "İlerlemeyi Sıfırla" yapıldığında gerçek parayla alınanlar (paketler, ünvan, elmas bakiyesi) korunur.

### Firebase Firestore sıralaması (`www/js/leaderboard.js`)
1. Firebase konsolunda bir proje oluştur (ücretsiz Spark planı yeterli) ve Firestore'u etkinleştir.
2. `config.js` içinde `firebase.projectId` ve `firebase.apiKey` değerlerini doldur. Değer `YOUR_` ile başladığı sürece sıralama yerel modda çalışır.
3. Authentication → Sign-in method → **Anonymous** girişini aç (her cihaz bir uid alır; oyuncu yalnızca kendi satırına yazabilir).
4. Güvenlik kuralları: [firestore.rules](firestore.rules) dosyasını Firestore → Rules sekmesine yapıştır. Kurallar alanları ve skoru doğrular, skorun düşürülmesini ve silmeyi engeller.
Adım adım kurulum: [FIREBASE_KURULUM.md](FIREBASE_KURULUM.md).

Sıralama ayrıntıları:
- Her çağın ayrı bir koleksiyonu var: `scores_1000`, `scores_2000`, `scores_3000`.
- Her oyuncunun tek bir satırı var; belge kimliği oyuncunun UUID'si ve yalnızca kişisel rekor yazılır.
- Sıralama tek bir `score` alanına göre yapılır. Bu alan öncelik sırasıyla dalga, öldürme, kalan can ve altını tek sayıda birleştirir; bu yüzden ek indeks gerekmez.
- Oyuncu adı ilk açılışta bir kez belirlenir ve sonradan değiştirilemez.
- Ünvanlar adın yanında görünür: Rebirth seviyesine göre [R1] veya [R2], Savaş Lordu paketi alındıysa "Savaş Lordu".
