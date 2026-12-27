# 11 · Fizik: çift sarkaç

**Amaç:** Bir sarkacın ucuna bir sarkaç daha. Neredeyse aynı bırakılan iki çift sarkaç yan yana sallanıyor; bir süre birlikte gidiyor, sonra bambaşka yollara ayrılıyor. Bunu kendi elimle bırakıp görmek istiyorum.

**Oku:** `src/components/sim/Sarkac.astro` ve betiği (sürükleyip bırakma örneği), `src/scripts/sim/dongu.ts`, `grafik.ts`.

**Yeni dosyalar:** `src/scripts/fizik/cift-sarkac.ts` (saf), `src/scripts/fizik/cift-sarkac-sahne.ts`, `src/components/fizik/CiftSarkac.astro`, `tests/cift-sarkac.test.ts`, sayfa `src/content/fizik/klasik-mekanik/cift-sarkac.mdx` (sira 2).

## Hesap
Kütleler $m_1, m_2$, ipler (ağırlıksız çubuk) $l_1, l_2$, açılar düşeyden, sürtünme yok, $g = 9{,}81$. $\Delta = \theta_1 - \theta_2$, $P = 2m_1 + m_2 - m_2\cos 2\Delta$:

$$\ddot\theta_1 = \frac{-g(2m_1+m_2)\sin\theta_1 - m_2 g\sin(\theta_1-2\theta_2) - 2\sin\Delta\, m_2(\dot\theta_2^2 l_2 + \dot\theta_1^2 l_1\cos\Delta)}{l_1 P}$$

$$\ddot\theta_2 = \frac{2\sin\Delta\,(\dot\theta_1^2 l_1(m_1+m_2) + g(m_1+m_2)\cos\theta_1 + \dot\theta_2^2 l_2 m_2\cos\Delta)}{l_2 P}$$

Runge-Kutta 4, sabit adım 1 ms. Kare süresi ne olursa olsun adım aynı kalsın (birikimli).

## Beklenen ($m = 1$ kg, $l = 1$ m, durgun bırakılıyor)
| Bırakma | 1 s sonra θ1, θ2 | 2 s | 5 s |
|---|---|---|---|
| 90°, 90° | −35,815 · −59,277 | −27,672 · −75,862 | −35,935 · −74,560 |
| 10°, 10° | −4,969 · −10,682 | 1,408 · −0,217 | 5,912 · 11,547 |
| 120°, 120° | −16,823 · −53,714 | −109,525 · −108,281 | −119,000 · −91,508 |

Açılar ±0,01°. 30 s boyunca enerji 1e-6 J'den az sapar. Küçük salınımın iki açısal frekansı $\sqrt{g(2 \mp \sqrt2)/l}$: 2,397 ve 5,787 rad/s.
Kaos: θ1'i 1e-6 rad farklı bırakınca iki sarkacın arası 10 s sonra 120°,120°'de yaklaşık 0,06 rad, 10°,10°'de hâlâ 2e-6'nın altında. (0,06 için iki kat pay bırak, ötekinde bırakma.)

## Arayüz
- Aynı askı noktasında iki sarkaç üst üste: biri parlak, öbürü yarı saydam ve başka renkte. Alt topların geçtiği yol iz bırakır, iz zamanla söner.
- Topları tutup sürükleyerek bırakıyorum. "İkisinin farkı" seçimi: 0 · 0,001° · 0,1° · 1°. "Bırak", "Dur", "Baştan".
- Altta küçük grafik: iki sarkaç arasındaki açı farkı, logaritmik eksende, zamana karşı. Küçük açıda düz kalıyor, büyük açıda doğru gibi tırmanıyor.
