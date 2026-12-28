# 24 · Astronomi: yıldızlar neden bu kadar hızlı

**Amaç:** Galaksinin dışındaki yıldızlar, gördüğüm kütlenin tutabileceğinden hızlı dönüyor. Karanlık maddeyi elimle ekleyip eğriyi tutturayım; eklemezsem galaksi dağılsın.

**Oku:** `src/scripts/sim/grafik.ts`, `src/scripts/astronomi/gecis-sahne.ts` (iki tuvalli düzen), `src/content/astronomi/galaksiler/carpisma.mdx`.

**Yeni dosyalar:** `src/scripts/astronomi/donme-egrisi.ts` (saf), `src/scripts/astronomi/donme-egrisi-sahne.ts`, `src/components/astronomi/DonmeEgrisi.astro`, `tests/donme-egrisi.test.ts`, sayfa `src/content/astronomi/galaksiler/karanlik-madde.mdx` (sira 2).

## Hesap (kpc, km/s, Güneş kütlesi; $G = 4{,}30091\cdot10^{-6}$)
- Üstel disk (Freeman): $v_d^2 = \frac{2GM}{R_d} y^2 [I_0K_0 - I_1K_1]$, $y = R/2R_d$. Bessel'leri seri ve asimptotikle kendin yaz.
- Hale: $v_h^2 = v_\infty^2\left[1 - \frac{r_c}{R}\arctan\frac{R}{r_c}\right]$. Toplam $v = \sqrt{v_d^2 + v_h^2}$.
- Hale kütlesi $M(<R) = v_h^2R/G$. Disk kütlesi $M(<R) = M[1-(1+R/R_d)e^{-R/R_d}]$.
- MOND seçeneği: $g = \frac{g_N}{2}\left(1+\sqrt{1+4a_0/g_N}\right)$, $a_0 = 1{,}2\cdot10^{-10}$ m/s². $g_N$ yalnız diskten.
- Yıldızlar: merkezi alanda gerçek yörünge (leapfrog), alan seçili modelden.

## Beklenen ($M = 5\cdot10^{10}$, $R_d = 3$; $v_\infty = 200$, $r_c = 5$)
| R (kpc) | 3 | 6,6 | 10 | 20 | 30 |
|---|---|---|---|---|---|
| disk | 141,155 | 166,537 | 155,984 | 110,818 | 87,102 |
| hale | 63,024 | 109,757 | 133,630 | 163,529 | 175,011 |
| toplam | 154,585 | 199,452 | 205,397 | 197,541 | 195,488 |

(±0,01). Diskin tepesi R = 6,45 kpc'te 166,57. 30 kpc içinde hale 2,1365e11, disk 4,9975e10 Güneş kütlesi. Leapfrog'da enerji 20 turda %0,1'den az oynasın. MOND'da çok uzakta $v^4 \to GMa_0$ (±%1).

## Arayüz
- Solda üstten galaksi: 3000 yıldız gerçekten dönüyor, başlangıç hızları **ölçülen** eğriden. "Karanlık madde"yi kapatınca alan azalıyor ve dıştaki yıldızlar kaçıyor; kaçma ekranda görülsün.
- Sağda dönme eğrisi: disk, hale, toplam. Üstünde tutturulacak noktalar. **Noktalar örnek bir galaksi**, yukarıdaki modelden küçük tohumlu sapmayla üretilir; ekranda "örnek galaksi, gerçek ölçüm değil" yazar. Gerçek galaksi adı kullanma.
- Kaydırıcılar: disk kütlesi, disk boyu, hale hızı, çekirdek boyu; uyum tek sayıyla (ortalama sapma, km/s). "Karanlık madde / Kütleçekimi değiştir (MOND)" seçimi.
- Halenin kendisi bulut olarak çizilmez; istenirse kütle içinde kalan pay sayı ve çubukla. Zaman ölçeği yazılsın.
