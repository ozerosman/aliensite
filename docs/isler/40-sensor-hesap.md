# 40 · Sensörlerin hesabı

**Yalnız hesap ve test.** Sahne, bileşen, MDX, CSS, çizim yok; onları ilk Merkez kuracak. DOM ve Three.js içe aktarılmaz.

**Yer:** `src/scripts/elektronik/sensor/` altında sensör başına bir dosya, `tests/sensor-<ad>.test.ts`. Örnek alınacak biçim: `src/scripts/elektronik/tezgah3b/hesap.ts`. SI birimi kullan, sayı biçimleme (virgül, birim yazısı) koyma.

Her dosyada: sabitler tek nesnede, durağan formüller saf işlev, zamana bağlı olanlar `adim(durum, girdi, dt)` biçiminde; `dt` 1/60 s verilince de doğru sonuç çıkmalı (gerekirse içeride alt adım ya da kesin çözüm). Gürültü dışarıdan verilen `rng` ile.

## 1. `ivme.ts` · MEMS ivmeölçer
- Yaylı kütle: öz frekans 2 kHz, Q = 0,7, tarak aralığı 2 µm. Ölçtüğü şey özgül kuvvet (ivme eksi yerçekimi).
- Durağan kayma `a/ω²`: 1 g'de **62,1 nm**, aralığın **%3,1**'i. Basamak cevabında aşım **%4,05**.
- Eksenler: x ileri, y sola, z yukarı. Düz dururken (0, 0, **+1 g**), serbest düşmede (0, 0, 0). Yatış 30°: (0; 0,5; 0,866) g. Yunuslama 45°: (−0,707; 0; 0,707) g. Yatış 30° ve yunuslama 20°: (−0,342; 0,470; 0,814) g.
- Ters işlev: ölçülen üç eksenden yatış ve yunuslama. Gürültü: 100 µg/√Hz, bant genişliği parametre.

## 2. `jiroskop.ts`
- Sürülen kütle: 20 kHz, genlik 10 µm, tepe hızı **1,257 m/s**. Coriolis ivmesi `2vΩ`: 100°/s'de **4,39 m/s²**.
- Açı, hızın toplanmasıyla bulunur. Sıfır kayması 0,5°/s ise 60 s sonra hata **30°**. Rastgele yürüyüş 0,01 °/√s ise 60 s sonra standart sapma **0,0775°** (400 deneme, %10 içinde).
- Tümleyici süzgeç: jiroskop ile ivmeölçerin açısı, zaman sabiti τ. Dururken kalıcı hata = kayma·τ (0,5°/s, τ = 1 s: **0,5°**).

## 3. `barometre.ts`
- Standart atmosfer: `P = 101325·(1 − 2,25577e-5·h)^5,25588`. 1 m'de düşüş **12,01 Pa**, 3 m'de **36,03 Pa**; 1000 m'de **89 875 Pa**; 90 000 Pa **988,5 m**. İki yön de olsun.
- Zar: silisyum daire, yarıçap 0,5 mm, kalınlık 20 µm, E = 170 GPa, ν = 0,28, altı boşluk. Orta sehim `3(1−ν²)Pa⁴/(16Et³)`: deniz düzeyinde **0,805 µm**, 1 m çıkınca **0,095 nm** azalır.
- 1 Pa rms gürültünün yükseklik karşılığı yaklaşık 8,3 cm; n ölçümün ortalaması √n kadar azaltır.

## 4. `isik.ts` · LDR ve fotodiyot
- LDR: `R = 15 kΩ·(E/10 lx)^−0,7`. 1 lx **75,2 kΩ**, 100 lx **2,99 kΩ**, 1000 lx **597 Ω**. İletkenlik birinci dereceden izler, yükselme 30 ms, düşme 60 ms.
- Simetrik 30 ms ile küçük titreşimin genliği: 1 Hz'te 0,983, 10 Hz'te **0,469**, 100 Hz'te **0,053**.
- Fotodiyot: kuantum verimi 0,7; 650 nm'de 1 µW **0,367 µA**. 100 kΩ ve 10 pF ile kesim **159 kHz**.

## 5. `termistor.ts`
- NTC 10 kΩ, B = 3950 K. 0 °C **33,6 kΩ**, 35 °C **6,51 kΩ**, 100 °C **698 Ω**. Ters işlev.
- Isınma birinci dereceden: ısıl zaman sabiti 8 s, yayma sabiti 2 mW/K; ölçüm akımının kendi ısıtması hesaba girsin ve dengesi testli olsun.

## 6. `hall.ts`
- `V = IB/(nqt)`: 1 mA, 0,1 T, n = 1e21 m⁻³, t = 10 µm için **62,4 mV**; alan ters dönünce işaret değişir.
- Silindir mıknatısın eksenindeki alan: Br = 1,2 T, yarıçap ve boy 5 mm. Yüzeyde **424 mT**, 5 mm'de **112 mT**, 10 mm'de **32,6 mT**, 20 mm'de **6,26 mT**.
- Anahtar kipi: 10 mT'da açılır, 6 mT'da kapanır (histerezis testli).

## 7. `ultrasonik.ts`
- `c = 331,3·√(1 + T/273,15)`: 20 °C'de **343,2 m/s**. 1 m için gidiş dönüş **5,83 ms**. Hava 35 °C iken 20 °C varsayılırsa 1 m **0,975 m** okunur.
- Eğik duvar: yankı 2θ sapar; güç oranı `2^−(2θ/15°)²` (kabul). 5° **0,735**, 10° **0,292**, 15° **0,0625**. Eşik altında "yankı yok".
- Darbenin ve yankının t anındaki yeri: sahne bunu çizecek.

## Bitti sayılır
Kalın sayılar %0,5 içinde (belirtilen yerler dışında) testli; kabul olan her sabitin yanında "kabul" yazıyor. Raporda sensör başına bir satır.
