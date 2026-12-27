# 14 · Astronomi: Lagrange noktaları

**Amaç:** Dünya ile Ay'ın birlikte döndüğü düzlemde beş özel yer var. Oraya bir taş bırakayım: ikisinin yanında kalıyor mu, kaçıyor mu? James Webb teleskobunun durduğu yer de bunlardan biri.

**Oku:** `src/scripts/sim/dongu.ts`, `grafik.ts`, `src/scripts/astronomi/yorunge.ts`.

**Yeni dosyalar:** `src/scripts/astronomi/lagrange.ts` (saf), `src/scripts/astronomi/lagrange-sahne.ts`, `src/components/astronomi/Lagrange.astro`, `tests/lagrange.test.ts`, sayfa `src/content/astronomi/gunes-sistemi/lagrange-noktalari.mdx` (sira 5).

## Hesap
Birlikte dönen çerçeve, iki cismin arası 1, açısal hız 1, toplam kütle 1. Küçük cismin payı $\mu$; büyük $(-\mu, 0)$'da, küçük $(1-\mu, 0)$'da. $r_1, r_2$ taşın ikisine uzaklığı:

$$\ddot x = 2\dot y + x - \frac{(1-\mu)(x+\mu)}{r_1^3} - \frac{\mu(x-1+\mu)}{r_2^3}, \quad \ddot y = -2\dot x + y - \frac{(1-\mu)y}{r_1^3} - \frac{\mu y}{r_2^3}$$

- L1, L2, L3: x ekseninde kuvvetin sıfır olduğu yer (ikiye bölme). L4, L5: $(\frac12 - \mu, \pm\frac{\sqrt3}{2})$.
- Korunan sayı: $C = x^2 + y^2 + \frac{2(1-\mu)}{r_1} + \frac{2\mu}{r_2} - \dot x^2 - \dot y^2$.
- Runge-Kutta 4; cisimlere yaklaşınca adımı küçült. Çarpınca (yarıçap içine girince) dur.

## Beklenen (±1e-5)
| Çift | μ | L1 | L2 | L3 |
|---|---|---|---|---|
| Dünya–Ay | 0,0121505856 | 0,836915 | 1,155682 | −1,005063 |
| Güneş–Dünya | 3,0035e-6 | 0,990027 | 1,010034 | −1,000001 |
| Güneş–Jüpiter | 9,537e-4 | 0,932370 | 1,068826 | −1,000397 |

Dünya–Ay'da $C$ (durgun): L1 3,188341 · L2 3,172160 · L3 3,012147 · L4 2,987997.
Taş, noktanın 0,001 sağına durgun bırakılıyor (Dünya–Ay): L4'te 50 birim zaman boyunca en çok 0,016 uzaklaşıyor (±0,002). L1'de 1 birimde 0,0126, 2 birimde 0,114 uzakta (±%3). 50 birimde $C$ sapması 1e-8'den az.
L4 yalnız $\mu < 0{,}03852$ iken kararlı: 0,03'te kalıyor, 0,05'te kaçıyor.

## Arayüz
- Üstten bakış, beş nokta işaretli ve adlı. Boş bir yere tıklayınca taş **durgun** bırakılır ve yolu çizilir. Birden çok taş olabilir (en çok 12), "Temizle".
- Çift seçimi: Dünya–Ay, Güneş–Jüpiter. Güneş–Dünya'da L1 ile L2 Dünya'ya çok yakın; o çift için Dünya'nın çevresini büyüten ayrı görünüm.
- Zeminde $C$'nin eş yükselti çizgileri (hafif). Çerçevenin birlikte döndüğünü tek satırla yaz.
- Zaman kaydırıcısı değil hız seçimi: 1×, 4×. "Bir tam tur" gerçek süreyle yazılsın (Dünya–Ay 27,3 gün).
