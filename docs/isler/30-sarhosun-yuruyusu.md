# 30 · Fizik: rastgele yürüyüşten ısıya

**Amaç:** Tek tanecik nereye gideceğini bilmiyor, bir milyonu kusursuz bir çan çiziyor. Isının neden sıcaktan soğuğa aktığını bu kalabalıktan çıkarayım.

**Oku:** `src/scripts/matematik/dagilim.ts` (`normalYogunluk`), `src/scripts/fizik/levha-sahne.ts` (ImageData).

**Yeni dosyalar:** `src/scripts/fizik/yayilma.ts` (saf), `src/scripts/fizik/yayilma-sahne.ts`, `src/components/fizik/Yayilma.astro`, `tests/yayilma.test.ts`, sayfa `src/content/fizik/istatistik-fizik/rastgele-yuruyus.mdx` (sira 2). Ders satırı 22. işte eklendi; yoksa oradaki satırı ekle.

## Hesap
- 1B ve 2B kafes yürüyüşü, tohumlu. $\langle r^2\rangle = N$ adım². $D = \frac{\ell^2}{2d\,\Delta t}$ ($d$: boyut).
- Isı denklemi $u_t = D\nabla^2u$: 1B Crank–Nicolson, 2B açık şema ($D\Delta t/\Delta x^2 \le 0{,}2$). Kenar: sabit sıcaklık ya da yalıtılmış.
- 2N adımda başa dönme: $\binom{2N}{N}2^{-2N}$.

## Beklenen
- 20 000 yürüyüşçü, 400 adım: $\langle x^2\rangle = 400$ (±%4), dağılım normalle en büyük birikimli fark 0,02'den az (tek-çift boşluğu için yarım kaydırma).
- 10 adımda başa dönme 0,246094 · 100 adımda 0,0795892 (tam, ±1e-7).
- Uçları 0, başlangıcı $\sin\pi x$, $D = 1$, $t = 0{,}1$: tepe 0,372708 (±1e-3).
- Basamak ($x<0$'da 1), $Dt = 0{,}01$: $x = 0;\ 0{,}1;\ 0{,}2$ → 0,5 · 0,239750 · 0,078650 (±2e-3).
- Yalıtılmış kenarda toplam ısı 5000 adımda 1e-9 içinde sabit.

## Arayüz
- Üstte 2B alan: fareyle sıcak ve soğuk boya, yalıtkan duvar çiz. "Tanecikler" görünümü aynı başlangıcı binlerce yürüyüşçüyle gösterir, "Sıcaklık" görünümü denklemle; ikisi yan yana aynı lekeyi yayar.
- Tek yürüyüşçünün izi ayrıca parlak; "bir daha" ile yenisi. Hiçbiri öbürüne benzemez, kalabalık hep aynı.
- Altta genişlik–zaman grafiği: noktalar kalabalıktan, çizgi $\sqrt{2Dt}$. İki kat uzağa dört kat sürede.
- "Filmi geri sar": tanecik hareketini tersten oynatır. Tek tanecikte fark anlaşılmıyor, kalabalıkta hemen anlaşılıyor; tek satır.
- Kabul satırı: birimler seçilmiş, malzeme verisi değil.
