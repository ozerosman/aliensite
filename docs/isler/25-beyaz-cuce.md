# 25 · Astronomi: ağırlaştıkça küçülen yıldız

**Amaç:** Beyaz cüceye kütle ekledikçe büyümüyor, küçülüyor; sonunda duramıyor. Sınırı elimle bulayım.

**Oku:** `src/scripts/astronomi/lagrange-sahne.ts`, `src/scripts/sim/grafik.ts`.

**Yeni dosyalar:** `src/scripts/astronomi/beyaz-cuce.ts` (saf), `src/scripts/astronomi/beyaz-cuce-sahne.ts`, `src/components/astronomi/BeyazCuce.astro`, `tests/beyaz-cuce.test.ts`, sayfa `src/content/astronomi/samanyolu/beyaz-cuce.mdx` (sira 4).

## Hesap (SI; sıfır sıcaklık, dönmeyen, Newton çekimi)
- $x = p_F/m_ec$. $\rho = Bx^3$, $B = \frac{8\pi(m_ec)^3\mu_e m_u}{3h^3}$; $P = A[x(2x^2-3)\sqrt{1+x^2}+3\,\mathrm{arsinh}\,x]$, $A = \frac{\pi m_e^4c^5}{3h^3}$, $dP/dx = 8Ax^4/\sqrt{1+x^2}$.
- $dP/dr = -Gm\rho/r^2$, $dm/dr = 4\pi r^2\rho$; RK4, adımı yoğunluğa göre küçült, $x$ merkezdekinin milyonda birine inince dur. Küçük $x$'te $P$ formülü yuvarlamadan bozulur: orada $\frac85Ax^5$.
- `kutledenYaricap(M)`: merkez yoğunluğu üzerinden ikiye bölme. Sınır: $M_{Ch} = 2{,}01824\frac{\sqrt{3\pi}}2\left(\frac{\hbar c}G\right)^{3/2}\frac1{(\mu_em_u)^2}$.
- Sabitler: $m_u = 1{,}66053907\cdot10^{-27}$, $G = 6{,}6743\cdot10^{-11}$, $M_\odot = 1{,}98841\cdot10^{30}$, $h$, $c$, $m_e$ CODATA.

## Beklenen ($\mu_e = 2$, %0,2)
| Merkez ρ (kg/m³) | Kütle (Güneş) | Yarıçap (km) |
|---|---|---|
| 1e8 | 0,14874 | 16369 |
| 1e9 | 0,40081 | 10958 |
| 1e10 | 0,81514 | 7085,0 |
| 1e11 | 1,18051 | 4327,6 |
| 1e12 | 1,36723 | 2470,1 |

$M_{Ch} = 1{,}4563$ (bu sabitlerle ve $m_u$ ile). $M$ küçükken $R \propto M^{-1/3}$: 0,01 ile 0,02 arasında üs −0,333 ± 0,01.

## Arayüz
- Solda yıldız, yanında **aynı ölçekte** Dünya (6371 km). Kütle kaydırıcısı 0,1–1,45; "madde ekle" düğmesi basılı tutulunca kütle yavaşça artar, yıldız küçülür.
- Kesit: içten dışa yoğunluk ve elektronların hızı ($v/c = x/\sqrt{1+x^2}$) aynı eksende. Kütle arttıkça merkezde hız ışık hızına yaklaşır; asıl neden bu, öne çıksın.
- Yarıçap–kütle eğrisi, üstünde ben. "Hız sınırı olmasaydı" eğrisi ($P \propto \rho^{5/3}$) kesikli: o hiç sıfıra inmez.
- Sınıra gelince sahne durur ve tek cümle: bu hesap burada bitiyor. Patlama ya da çökme canlandırma, denklemde yok.
- Kabul satırı: genel görelilik, elektrik etkileri ve sıcaklık yok; gerçek sınır biraz daha düşük. Yıldızın rengi hesaptan çıkmıyor, bunu da yaz.
