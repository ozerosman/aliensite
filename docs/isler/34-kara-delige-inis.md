# 34 · Genel görelilik: kara deliğe iniş

**Amaç:** Kara deliğin çevresinde gerçekten uçayım: uzakta durayım, yörüngeye gireyim, içine düşeyim. Gördüğüm her pikselin ışığı Schwarzschild uzayında izlenmiş olsun.

**Oku:** `src/scripts/gorelilik/bukme.ts`, `uzayBuk.glsl.ts`, `uzayBuk.ts` (aynı kabuğu ve gökyüzünü kullan; o sayfayı değiştirme), `src/scripts/gorelilik/tren.ts` (sapma ve Doppler).

**Yeni dosyalar:** `src/scripts/gorelilik/inis.ts` (saf), `inis.glsl.ts`, `inis-sahne.ts`, `src/components/gorelilik/Inis.astro`, `tests/inis.test.ts`, sayfa `src/content/fizik/genel-gorelilik/kara-delige-inis.mdx` (sira 4).

## Hesap ($G = c = M = 1$, ufuk $r = 2$)
- Işın: $u'' = -u + 3u^2$, piksel başına shader'da; aynı integral TS'de testli.
- Gözlemci: duran ($r > 2$), dairesel yörüngede ($r > 3$), sonsuzdan durgun bırakılıp düşen. Düşen için Painlevé–Gullstrand çerçevesi: $\beta = \sqrt{2/r}$, ufkun içinde de sürer. Işının yerel yönü gözlemcinin dörtlüsünden (tetrad) kurulur, sonra sapma ve frekans kayması ayrıca uydurulmaz, aynı dörtlüden çıkar.
- Disk: ince, $6 \le r \le 20$, dairesel jeodezikte. $g = \nu_{göz}/\nu_{yay} = \sqrt{1-3/r}\,/(1 - \Omega b_\phi)$ (uzaktaki duran göz), $\Omega = r^{-3/2}$. Sıcaklık $T \propto [r^{-3}(1-\sqrt{6/r})]^{1/4}$; görünen sıcaklık $gT$, parlaklık $g^4$. Renk kara cisimden (var olan renk yardımcısını ara).

## Beklenen
- Kritik $b = 3\sqrt3 = 5{,}196152$. Sapma: b = 6 → 1,719388 · 10 → 0,590396 · 20 → 0,236136 · 100 → 0,041223 rad (±1e-5).
- Duran gözün gördüğü gölgenin yarı açısı: r = 6 → 45,0000° · 10 → 27,6946° · 30 → 9,6327° (±1e-3).
- Kenardan bakışta teğet ışınlar: r = 6'da g = 1,41421 ve 0,47140; r = 10'da 1,29424 ve 0,61812. Tam üstten r = 6'da 0,70711.
- Düşen göz: r = 6'dan ufka öz süre $\frac{\sqrt2}3(6^{3/2} - 2^{3/2}) = 5{,}594870$, merkeze 6,928203. Ufku geçerken görüntüde sıçrama yok (iki yanda komşu değerlerin farkı küçük).
- Shader'daki integral ile TS'deki 30 ışında 1e-3 içinde.

## Arayüz
- Tam sahne. Üç kip: "Dur", "Yörünge", "Bırak kendini". Uzaklık kaydırıcısı, başı çevirmek fareyle.
- Diskin bir yanı parlak ve mavi, öbür yanı sönük; arkası deliğin üstünden ve altından görünür. "Neden?" düğmeleri tek tek kapatır: bükülme, Doppler, çekim kayması.
- Köşede yandan kesit: ben neredeyim, seçtiğim pikselin ışını hangi yoldan gelmiş. Piksele tıklayınca o yol çizilir.
- Saat: benimki ve uzaktakinin. Güneş ve M87* kütlesi için gerçek süre ve kilometre.
- Ufku geçince ekranda özel bir işaret yok; yalnız uzaktakinin saati "bana hiç ulaşmayacak" der. Merkeze yakında dur: hesap orada bitiyor.
- Kabul: dönmeyen delik, ışığı geçirmeyen ince disk, diskin parlaklığı model. 60 kare/s için çözünürlük kendiliğinden düşsün; hareket yokken tam çözünürlük.
