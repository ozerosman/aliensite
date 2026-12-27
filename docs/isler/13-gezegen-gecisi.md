# 13 · Astronomi: yıldızın önünden geçen gezegen

**Amaç:** Uzak bir yıldızın gezegenini göremiyoruz, ama önünden geçerken yıldız azıcık kararıyor. Gezegeni elimle yıldızın önünden geçireyim, ışık eğrisi altta çizilsin; eğriden gezegenin boyu çıksın.

**Oku:** `src/scripts/sim/grafik.ts`, `src/components/astronomi/TeleskopGoz.astro` (düzen örneği).

**Yeni dosyalar:** `src/scripts/astronomi/gecis.ts` (saf), `src/scripts/astronomi/gecis-sahne.ts`, `src/components/astronomi/Gecis.astro`, `tests/gecis.test.ts`, sayfa `src/content/astronomi/samanyolu/gezegen-gecisi.mdx` (sira 2).

## Hesap
- $k = R_p/R_*$, $z$ = merkezler arası uzaklık (yıldız yarıçapı cinsinden).
- `ortuOrani(k, z)`: örtülen alanın yıldız alanına oranı. $z \ge 1+k$ ise 0; $z \le 1-k$ ise $k^2$; arada iki dairenin kesişim alanı.
- `akiKararmali(k, z, u1, u2)`: yıldızın kenarı ortasından sönük: $I(\mu) = 1 - u_1(1-\mu) - u_2(1-\mu)^2$, $\mu = \sqrt{1-r^2}$. Halka halka topla ($r$ üzerinden tek integral; halkanın örtülen açısı kapalı formülle). İki boyutlu nokta sayma kullanma, sürüklerken yavaş kalır.
- Süre: $\frac{P}{\pi}\arcsin\frac{\sqrt{(R_*+R_p)^2 - (bR_*)^2}}{a}$.
- Güneş yarıçapı 695 700 km, Dünya 6371 km, Jüpiter ortalama 69 911 km, AB 149 597 870,7 km.

## Beklenen
| Durum | Sonuç |
|---|---|
| `ortuOrani(0.1, z)`, z = 0 · 0,95 · 1 · 1,05 · 1,1 | 0,01 · 0,00797336 · 0,00489387 · 0,00188856 · 0 (±1e-7) |
| Güneş önünde Dünya | 83,86 ppm, merkezden geçiş 13,10 saat |
| Güneş önünde Jüpiter (a = 5,2038 AB, P = 4332,59 gün) | 10 098 ppm, 32,55 saat |
| HD 209458 b (Rp 1,359 × 71 492 km, R* 1,155 Güneş, a 0,04707 AB, P 3,52475 gün, b 0,507) | 14 620 ppm, 3,08 saat |
| `akiKararmali(0.1, z, 0.4, 0.25)`, z = 0 · 0,5 · 0,9 · 1 | 0,98789 · 0,98861 · 0,99180 · 0,99662 (±3e-5) |

$u_1 = u_2 = 0$ iken kararmalı hesap `1 − ortuOrani` ile aynı çıkar. HD 209458 b değerleri: Torres ve arkadaşları, 2008.

## Arayüz
- Üstte yıldız (kenarı sönük, sahnenin boyunun üçte ikisi), önünde siyah gezegen diski. Gezegeni fareyle sürüklüyorum; yukarı aşağı çekince geçiş çizgisi değişiyor.
- Altta ışık eğrisi, gezegen ilerledikçe çizilir. Düşey eksen düşüşe göre ölçeklenir, ölçek yazılır (Dünya'da milyonda 84).
- Hazır üçlü: Dünya, Jüpiter, HD 209458 b. Ayrıca "Gezegenin boyu" kaydırıcısı ve "Geçir" düğmesi.
- Tek cümle sonuç: eğrideki düşüşten hesaplanan yarıçap, yanında gerçek yarıçap. Kararma yüzünden kök almak az şaşırtır; farkı gizleme.
