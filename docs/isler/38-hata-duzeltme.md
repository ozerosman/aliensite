# 38 · Kuantum: gürültülü çipte bilgi saklamak

**Amaç:** Tek kübit bozuluyor, kopyalayamıyorum, bakarsam bozuyorum. Yine de bilgiyi saklamanın yolu var. Yüzey kodunu elimle bozup kendim onarayım, sonra çözücüyle yarışayım.

**Oku:** `src/scripts/kubit/iki-kubit.ts`, `src/content/fizik/kuantum-mekanigi/iki-kubit.mdx`, `src/scripts/matematik/dagilim.ts` (grafik ve sayım).

**Yeni dosyalar:** `src/scripts/kubit/yuzey-kodu.ts` (saf), `eslestirme.ts` (saf), `yuzey-kodu-sahne.ts`, `src/components/kubit/YuzeyKodu.astro`, `tests/yuzey-kodu.test.ts`, sayfa `src/content/fizik/kuantum-mekanigi/hata-duzeltme.mdx` (sira 13).

## Hesap
- Tekrar kodu (n = 3, 5, 7): çoğunluk. $P = \sum_{k>n/2}\binom nk p^k(1-p)^{n-k}$.
- Döndürülmüş yüzey kodu, $d \times d$ veri kübiti (d = 3, 5, 7, 9). Köşesi $(r,c)$ olan yüz, $r, c = -1 \dots d-1$, dört komşudan kafeste olanları kapsar. $(r+c)$ çift → Z yüzü: içteki dörtlüler ve sol/sağ kenardaki ikililer. Tek → X yüzü: içtekiler ve üst/alt kenardaki ikililer.
- Yalnız X hatası (bit dönmesi), ölçüm hatasız. Sendrom = Z yüzlerinin tekliği. Mantıksal hata: kalan hatanın üst satırla ($Z_L$) ortak sayısı tek.
- Çözücü: sendromları birbiriyle ya da en yakın uygun kenarla **en az ağırlıklı tam eşleştirme** (küçük kümede tam, büyükte Blossom). d = 3 için bütün 512 hatayı deneyen tam başvuru.
- İkinci kip: ölçüm de yanlış okuyabilir (aynı p), d tur, üç boyutlu eşleştirme.

## Beklenen
- Tekrar kodu p = 0,01: 2,98e-4 · 9,8506e-6 · 3,41670e-7. p = 0,1: 0,028 · 0,00856 · 0,002728.
- d = 3: Z yüzleri (satır·3+sütun ile) {0,1,3,4}, {2,5}, {3,6}, {4,5,7,8}. En az ağırlıklı çözücünün mantıksal hatası, 512 durumun tam toplamı: p = 0,01 → 0,00173099 · 0,05 → 0,0368644 · 0,1 → 0,119695 · 0,15 → 0,216874 (eşitlikte $Z_L$ ile çift olan sınıf seçilir; ±1e-6).
- Her tek hata, her d'de onarılır; d = 5'te her iki hata onarılır.
- Eşik: d = 5 ve 9 eğrileri p = 0,103 ± 0,01'de kesişir (20 000 deneme, tohumlu). Ölçüm hatalı kipte 0,029 ± 0,005.

## Arayüz
- Kafes: veri kübitleri, iki renk yüzler. Kübite tıklayınca X hatası koyarım; hatanın kendisi "gizli" olabilir, yalnız yanan yüzler görünür. "Ben onarayım": düzeltmeyi ben tıklarım, sonra perde açılır: kurtardın ya da mantıksal bit döndü. Sayaç tutulur; aynı hatalarda çözücünün sonucu da yanında.
- Çözücünün eşleştirmesi çizgiyle. Kafesi boydan boya geçen zincirin neden yakalanmadığı görülsün.
- Grafik: mantıksal hata – fiziksel hata, d = 3, 5, 7, 9. Eşiğin altında büyük kod iyi, üstünde kötü; kendi p'mi sürüklerim. Hesap Web Worker'da.
- "Neden kopyalamıyorum" bölümü için tek küçük sahne: bilinmeyen durumu iki kübite CNOT'layınca kopya değil dolanıklık çıkıyor (`iki-kubit.ts` ile hesaplanır).
- Kabul: bağımsız hatalar, yalnız bit dönmesi. Gerçek çipte kapıların hepsi hata yapar, eşik bu yüzden yaklaşık binde birkaç ile yüzde bir arasında; gerçek bir çipin sonucunu yazma.
