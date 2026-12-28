# 36 · Fizik: rüzgâr tüneli

**Amaç:** Akışın içine istediğim şekli çizeyim; arkasında girdaplar kendiliğinden kopsun, kanat kaldırsın. Denklemi değil, sonucu elle keşfedeyim.

**Oku:** `src/scripts/fizik/maxwell2b.ts` ve `maxwell2b-sahne.ts` (`paket-3`'te; fırça, ImageData, zaman bütçesi), `src/scripts/sim/dongu.ts`.

**Yeni dosyalar:** `src/scripts/fizik/akis2b.ts` (saf), `akis2b-isci.ts` (Web Worker), `akis2b-sahne.ts`, `src/components/fizik/RuzgarTuneli.astro`, `tests/akis2b.test.ts`, sayfa `src/content/fizik/akiskanlar/ruzgar-tuneli.mdx` (sira 1). `site.config.ts`'e tek satır: `{ id: 'akiskanlar', baslik: 'Akışkanlar', aciklama: 'Girdap, sürükleme ve kaldırma; akışın içine kendi şeklimi koyuyorum' }`.

## Hesap
- Kafes Boltzmann, D2Q9, iki durulma süreli (TRT, $\Lambda = 3/16$) çarpışma; $\nu = c_s^2(\tau - \frac12)$, $c_s^2 = 1/3$. Tek düz `Float32Array`, sıkışma etkisi küçük kalsın diye en büyük hız 0,1.
- Duvar: yarım yol geri sekme. Eğik yüzeyde aradeğerlemeli (Bouzidi) geri sekme. Giriş: verilen hız; çıkış: akışı geri itmeyen.
- Kuvvet: momentum değişimi yöntemi. Katsayılar $C = 2F/(\rho \bar U^2D)$. Strouhal $St = fD/\bar U$; frekans kaldırma kuvvetinin sıfır geçişlerinden.

## Beklenen
- İki duvar arası sabit kuvvetli akış: parabol, TRT ile 1e-6 içinde (bağıl). Duran sıvı duruyor; toplam kütle 1e-6 içinde sabit.
- Schäfer–Turek kıyası (kanal boyu 22D, eni 4,1D, silindir merkezi girişten 2D, alttan 2D, parabol giriş, $\bar U$ ortalama hız). $Re = 20$: $C_d$ 5,57–5,59. $Re = 100$: $C_{d,max}$ 3,22–3,24; $C_{l,max}$ 0,99–1,01; $St$ 0,295–0,305. D = 20 hücreyle aralıkların %5 içinde kal. D'yi iki kez değiştirip (10, 20) yaklaştığını göster.
- Bakışık cisimde $Re = 20$'de ortalama kaldırma 0,02'den küçük.
- $Re = 100$ testi uzun: 60 saniyeyi aşarsa ayrı işaretle (`test.skip` değil, süre sınırlı küçük kopya) ve raporda sayıyı ver.

## Arayüz
- Geniş tünel. Şekli çiz ya da seç: silindir, levha, damla, kanat, araba. Tut, döndür, taşı. Kanatta hücum açısı kaydırıcısı; belli açıdan sonra akış yüzeyden ayrılır.
- Görünümler: duman çizgileri, girdap (rotasyonel, iki renk), hız, basınç. Duman gerçekten akışla taşınan taneciklerden.
- Sürükleme ve kaldırma okları cismin üstünde, zaman grafiği altta. Reynolds kaydırıcısı ile düz akıştan girdap dizisine geçiş.
- "Kaldırma nereden": basınç farkını yüzey boyunca oklarla gösterir. "Üstteki hava alttakine yetişmek zorunda" açıklamasının yanlış olduğu **ölçülerek** görülsün: üstten ve alttan aynı anda geçen iki duman şeridinin kuyrukta buluşmadığını çiz.
- Kabul: iki boyut, düşük Reynolds (en çok birkaç yüz). Gerçek uçak ve arabada milyonlar; buradaki katsayılar onlara taşınmaz.
