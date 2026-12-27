# 16 · Matematik: zarlardan çan eğrisi

**Amaç:** Bir zar atınca her sayı eşit olası. Zarları toplayınca ise hep aynı şekil çıkıyor: çan eğrisi. Bunu atışlar yığılırken görmek istiyorum. Sonra bu kuralın tutmadığı bir dağılım da olsun.

**Oku:** `src/scripts/sim/grafik.ts`, `dongu.ts`, `src/scripts/kubit/kubit-fizik.ts` (`mulberry32`), `src/content/integraller/gauss.mdx`.

**Yeni dosyalar:** `src/scripts/matematik/dagilim.ts` (saf), `src/scripts/matematik/dagilim-sahne.ts`, `src/components/matematik/CanEgrisi.astro`, `tests/dagilim.test.ts`, sayfa `src/content/matematik-tezgahi/olasilik/zarlardan-can-egrisi.mdx` (sira 1).
`src/site.config.ts` içinde `matematik-tezgahi` › `dersler` listesinin sonuna yalnız şu satırı ekle:
`{ id: 'olasilik', baslik: 'Olasılık', aciklama: 'Zarları topla, çan eğrisi kendiliğinden çıksın' },`

## Hesap
- $n$ zarın toplamının tam dağılımı: tek zarınkini $n$ kez katla (konvolüsyon). Ortalama $3{,}5n$, varyans $\frac{35}{12}n$.
- Kaynaklar: zar · hileli zar (altı yarı yarıya, öbürleri 0,1) · 0 ile 1 arası düzgün sayı · Cauchy ($\tan(\pi(u - \frac12))$). İlk üçünde $n$ sayının **toplamı**, Cauchy'de **ortalaması**.
- Rastgelelik tohumlu. Örnekler histogramda birikir; ham örnekleri saklama, sayaç tut.

## Beklenen
| n zar | Ortalama | Standart sapma | En olası toplamın olasılığı | Çan eğrisiyle en büyük fark (birikimli, yarım kaydırmalı) |
|---|---|---|---|---|
| 2 | 7 | 2,41523 | 0,166667 | 0,016355 |
| 5 | 17,5 | 3,81881 | 0,100309 | 0,005395 |
| 10 | 35 | 5,40062 | 0,072693 | 0,002624 |
| 30 | 105 | 9,35414 | 0,042423 | 0,000870 |

(±1e-6.) Yarım kaydırma: $k$ toplamında çan eğrisinin birikimlisi $k + \frac12$'de okunur.
Hileli zar: tek zarın ortalaması 4,5, varyansı 3,25. Cauchy: 1 sayının ve 100 sayının ortalamasının çeyrekleri aynı, −1 ve 1 (100 000 örnekte ±0,03). Ortalama almak hiçbir şeyi daraltmıyor.

## Arayüz
- Zarlar üstten düşer gibi değil, doğrudan sütuna eklenir: her atışta toplamın sütunu bir birim yükselir. Hız: tek tek · 100 · 10 000.
- $n$ kaydırıcısı 1–30, kaynak seçimi. Çubuklar atışlardan, ince çizgi tam dağılımdan, parlak eğri çandan. Üçü ayırt edilsin.
- Yatay eksen "toplam" ya da "ortalamaya göre standart sapma" olarak değiştirilebilsin; ikincide $n$ değişince çan yerinde durur, şekil ona yaklaşır.
- Cauchy seçilince çan eğrisi çizilmez (varyansı yok). Tek cümle: "Bu dağılımın varyansı yok; ne kadar çok sayının ortalamasını alırsan al daralmıyor."
