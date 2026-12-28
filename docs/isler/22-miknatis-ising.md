# 22 · Fizik: mıknatıs nasıl karar veriyor (Ising)

**Amaç:** Demiri ısıtınca mıknatıslığı bir anda kayboluyor. Milyonlarca küçük okun yalnız komşusuna bakarak topluca karar verdiğini göreyim; sıcaklığı elimle çevireyim.

**Oku:** `src/scripts/sim/dongu.ts`, `grafik.ts`, `src/scripts/kimya/gaz.ts` (`mulberry32`), `src/components/fizik/Levha.astro` (düzen).

**Yeni dosyalar:** `src/scripts/fizik/ising.ts` (saf), `src/scripts/fizik/ising-sahne.ts`, `src/components/fizik/Ising.astro`, `tests/ising.test.ts`, sayfa `src/content/fizik/istatistik-fizik/miknatis.mdx` (sira 1). `src/site.config.ts` içinde fizik derslerine tek satır: `{ id: 'istatistik-fizik', baslik: 'İstatistik Fizik', aciklama: 'Çok sayıda parçacığın birlikte verdiği karar' }`.

## Hesap ($J = k_B = 1$)
- Kare ızgara, kenarlar sarmal, $E = -\sum_{kom} s_i s_j - h\sum s_i$. Spinler `Int8Array`.
- Metropolis (dama tahtası sırasıyla, olasılıklar tablodan) ve Wolff kümesi ($p = 1 - e^{-2/T}$, yalnız $h=0$). İkisi de tohumlu.
- `Tc = 2/ln(1+√2)`. Onsager: $m(T) = [1-\sinh^{-4}(2/T)]^{1/8}$, $T \ge T_c$'de 0. Spin başına enerji $u(T) = -\coth(2\beta)\left[1 + \frac2\pi(2\tanh^2 2\beta - 1)K(k)\right]$, $k = 2\sinh 2\beta/\cosh^2 2\beta$; $K$ aritmetik-geometrik ortalamayla.
- `tamToplam(L, T)`: $L \le 4$ için bütün durumları sayarak spin başına ortalama enerji ve $|m|$.

## Beklenen
- $T_c = 2{,}269185$. $m$: T = 1,5 → 0,986500 · 2 → 0,911319 · 2,2 → 0,784755 (±1e-6).
- $u$: 1,5 → −1,951117 · 2 → −1,745565 · 2,5 → −1,106079 · 3 → −0,817310 · 4 → −0,557272 (±1e-5).
- 3×3 tam sayım (sarmal; her spin iki bağ sayar): T = 2 → u −1,767678, |m| 0,925985 · T = 3 → −1,154886, 0,701167 (±1e-6).
- 3×3'te Metropolis ve Wolff uzun koşuda tam sayımla %1 içinde. 64×64'te T = 2 ve 3'te u, Onsager'la %1 içinde.

## Arayüz
- Büyük ızgara (256×256, `ImageData`), iki renk. Sıcaklık kaydırıcısı, $T_c$ kaydırıcıda işaretli. Fareyle basınca bir bölgeyi yukarı, sağ tıkla ya da "aşağı" seçiliyken aşağı çevirir.
- Yanda $|m|$–T grafiği: Onsager eğrisi çizgi, benim gezdiğim noktalar üstüne düşer. Isıtıp soğutunca iz kalır.
- "Dış alan" kaydırıcısı; alanı bir uçtan öbürüne götürünce $T_c$ altında gecikme halkası (histerezis) ikinci grafikte çizilir.
- "Adım" seçimi: tek tek (Metropolis) ya da küme (Wolff); alan varken küme kapalı, nedeni tek satır.
- $T_c$ yakınında "yakınlaş": görüntüyü 2×2 çoğunlukla küçülten düğme. Aynı dokunun her ölçekte sürdüğü görülsün.
- Sonlu ızgarada geçiş keskin değil: tek satırla söyle.
