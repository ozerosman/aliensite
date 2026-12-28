# 33 · Matematik: kaosun haritası

**Amaç:** $x \to rx(1-x)$. Tek satır. $r$'yi biraz büyütünce önce tek sayıya oturuyor, sonra iki, dört, sekiz, sonra hiçbir şeye. Haritanın içine istediğim kadar gireyim.

**Oku:** `src/scripts/tezgah/egimAlaniTezgahi.ts`, `src/content/fizik/klasik-mekanik/cift-sarkac.mdx` (aynı fikrin öbür yüzü).

**Yeni dosyalar:** `src/scripts/matematik/lojistik.ts` (saf), `src/scripts/matematik/lojistik-sahne.ts`, `src/components/matematik/Lojistik.astro`, `tests/lojistik.test.ts`, sayfa `src/content/matematik-tezgahi/diferansiyel-denklemler/kaosun-haritasi.mdx` (sira 2).

## Hesap
- `yorunge(r, x0, n)`, `periyot(r)` (en çok 64; 1e-9 içinde tekrar), `lyapunov(r)` $= \langle\ln|r(1-2x)|\rangle$.
- Süper kararlı noktalar: $f^{2^k}(1/2) = 1/2$ kökleri. `feigenbaum()` bunların aralık oranlarından.
- Harita: her sütunda ısınma, sonra sayım; parlaklık sayımın logaritması. Yakınlaşınca $r$ ve $x$ aralığı yeniden hesaplanır; işi karelere böl, düğmeler donmasın.

## Beklenen
- Oturduğu yer: $r = 2{,}8$ → 0,642857. $r = 3{,}2$ → 0,513045 ve 0,799455 (±1e-6).
- Periyot: 3,2 → 2 · 3,5 → 4 · 3,55 → 8 · 3,83 → 3. İkiye ayrılma 3; dörde ayrılma $1+\sqrt6 = 3{,}449490$; üçlü pencere $1+\sqrt8 = 3{,}828427$.
- Süper kararlı: 2 · 3,236068 · 3,498562 · 3,554641 · 3,566667 (±1e-6). Bunlardan oranlar sırayla 4,7089 · 4,6808 · 4,6630 (±1e-3); sınır 4,6692.
- Lyapunov: 2,8 → −0,2231 · 3,2 → −0,9163 · 3,5 → −0,8725 · 3,83 → −0,3697 (±1e-3) · 4 → 0,6931 (±5e-3).

## Arayüz
- Büyük harita: tekerlekle ya da dikdörtgen çizerek yakınlaş, "geri" ile adım adım çık. Kaç kat büyüttüğüm yazılı. Bütünün küçüğü her dalın ucunda yeniden çıkar.
- Haritada bir $r$'ye dokununca yanda örümcek ağı çizimi (parabol, köşegen, merdiven) ve $x_n$ dizisi. $x_0$ sürüklenir.
- "Ses": dizi nota gibi çalınır (x → perde), varsayılan kapalı; periyot 2 iki nota, kaos dağınık. Sayfadan çıkınca susar.
- Altta aynı $r$ ekseninde Lyapunov eğrisi: sıfırın altı düzen, üstü kaos.
- "Mandelbrot'un omurgası": $c = r/2 - r^2/4$ dönüşümüyle aynı noktayı Mandelbrot kümesinin gerçek ekseninde gösteren küçük harita. Süs değil, aynı denklem; tek satırla söyle.
- Çift duyarlık sınırına (yaklaşık $10^{13}$ kat) gelince yakınlaşma durur ve nedenini yazar.
