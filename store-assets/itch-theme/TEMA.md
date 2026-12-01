# itch.io Tema Ayarları — "Kale Ahşabı"

Oyunun kendi paletinden: koyu ahşap kahve, parşömen, altın, kale kırmızısı.
itch.io → **Temayı düzenle** panelinde şu değerleri gir:

## RENK
| Alan | Değer | Ne işe yarar |
|---|---|---|
| BG | `#2a211a` | Sayfanın dış arka planı (görsel yüklenmezse görünür) |
| BG 2 | `#3b2f25` | Orta sütun (açıklama alanı) |
| Metin | `#f3ead6` | Parşömen rengi yazı |
| Bağlantı | `#d9a441` | Altın sarısı linkler |

**Daha fazla seçenek…** altında:
| Alan | Değer |
|---|---|
| Button BG (Düğme arka planı) | `#d9a441` |
| Button text (Düğme yazısı) | `#1d1a17` |
| Border (Kenarlık) | `#1d1a17` |

## METİN
- Yazı Tipi: **Lato** kalabilir; başlıklar için listede varsa **Fredoka One**, **Russo One** ya da **Bangers** dene (oyunun kalın, çizgi film havasına uyar).
- Boyut: **Büyük**

## DÜZEN
- Ekran görüntüleri: **Sağ sütun** (açıklama solda, görseller sağda daha dolu durur)

## GÖRSELLER
| Alan | Dosya | Ayar |
|---|---|---|
| Afiş | `banner-960x260.png` | Hizalama: **Orta** |
| Arka plan | `background-1920x1200.jpg` | Repeat: **Hayır**, Pozisyon: **Üst orta**, "Fixed" açık |
| BG'yi Göm (embed arka planı) | `background-1920x1200.jpg` | Oyun çalışmadan önce iframe arkasında görünür |

Sonra **Kaydetmek** düğmesine bas.

## Oyunu düzenle (embed)
- Viewport: **1280 × 720** (sütun otomatik genişler)
- ✅ Mobile friendly · ✅ Fullscreen button
- "Click to launch in fullscreen" **kapalı** kalsın (masaüstünde iframe içinde rahat oynanıyor)

`preview.html` dosyasını Chrome'da açarak sayfanın kabaca nasıl görüneceğine bakabilirsin.
Görselleri yeniden üretmek için: `powershell -ExecutionPolicy Bypass -File tools/make-itch-theme.ps1`
