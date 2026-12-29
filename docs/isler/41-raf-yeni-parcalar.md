# 41 · Rafın yeni parçaları: motor, röle, buzzer, Zener, 555

**Yalnız hesap ve test.** Sahne, bileşen, MDX, CSS yok; parçaları 3B masaya ilk Merkez koyacak. Amaç: bu beş parça masadaki devrede, öbür parçalarla birlikte çözülsün.

**Yalnız şu dosyalara dokun:** `src/scripts/elektronik/lab/cozucu.ts`, yeni `src/scripts/elektronik/lab/raf-parcalari.ts`, yeni `tests/lab-raf-parcalari.test.ts`. `devre.ts`, `multimetre.ts`, `masa.ts`, `lab3b/` bu sırada Merkez'de değişiyor.

**Oku:** `lab/cozucu.ts` (tamamı), `lab/yari-iletken.ts` (`yariIletken`: parça → eleman biçimi), `docs/isler/05-zener-schottky.md`. Datasheet sabitleri duran iki dalda hazır; dosyayı taşıma, sabiti kaynağıyla birlikte al: `git show origin/elektronik-eyleyici:src/scripts/elektronik/eyleyici-fizik.ts`, `git show origin/elektronik-opamp-555:src/scripts/elektronik/ne555-fizik.ts`.

## A. Çözücü (`cozucu.ts`)
1. **Zener:** `'D'` elemanına `bv`, `ibv`, `nbv`. 05'in "Hesap" bölümünü ve tablosunu aynen uygula (1N4733A ve 1N5819). Bu alanlar yoksa sonuç bire bir bugünkü gibi.
2. **Röle kontağı:** yeni eleman `{ t: 'K', a, b, bobin, cek, birak, kapaliyken }`. `bobin` girdi listesindeki bobinin indeksi. Bobin akımının büyüklüğü `cek`e varınca röle çeker, `birak`ın altına inince bırakır, arada önceki hâlinde kalır. `kapaliyken: true` olan kontak röle çekince kapanır (NO), `false` olan açılır (NC). Aynı bobinin iki kontağı aynı anda değişir. Dirençler `'S'` ile aynı.
3. **555:** yeni eleman `{ t: 'T', a: vcc, b: gnd, tetik, esik, cont, reset, cikis, bos }`, içinde bir bitlik hafıza. Tetik gerilimi CONT'un yarısının altındaysa çıkış yüksek; değilse eşik gerilimi CONT'un üstündeyse çıkış düşük; ikisi de değilse hafıza. Reset `gnd + 0,7 V` altındaysa hep düşük. Bölücü 3 × 5 kΩ (CONT ortadaki uç). Boşaltma ucu çıkış düşükken 18,75 Ω ile toprağa bağlı. Çıkış yüksekken `Vcc − 1,4 V` ve 3 Ω, düşükken 19 Ω ile toprağa. Kendi harcaması için `vcc`–`gnd` arasına 1,875 kΩ. Çıkışın ve harcamanın doğrusal alınması **kabul**.
4. **Olay anı:** hafızası olan eleman bir adımın içinde değişirse adımı geri al (`durumAl` / `durumKoy`; hafıza da bunlara girsin) ve anı ikiye bölerek adımın 1/64'üne kadar bul. Değişimden sonraki ilk adım geri Euler. Olayın zamanı ve elemanı `olaylar: { t: number; el: number; hal: boolean }[]` listesinde kalsın.
5. **`dcCoz`:** hafıza oturana kadar yinele, en çok 8 tur. Oturmuyorsa (555 osilatörü) başlangıçtaki hâlini bırak ve sonuçta `salinim: true` ver.
6. Hafızalı eleman yoksa adım sayısı ve sonuçlar **bire bir** aynı kalsın; yavaşlama olmasın.

## B. Parçalar (`raf-parcalari.ts`)
Her biri `Eleman[]` döndüren saf işlev (düğümler ve `yeni()` ile, `yariIletken` gibi) ve çözümden okunan durum.
- **Motor** (FA-130RA-2270): ayrı eleman gerekmez, elektrik eşdeğeriyle yaz. Seri `R = 0,682 Ω` ve `L = 0,2 mH` (kabul), sonra paralel `C = J/ke²` (rotorun eylemsizliği) ve `Rs = 6,82 Ω` (sürtünme; hızla orantılı alınması kabul). `ke = 1,431e-3 V·s`. Bu kondansatörün gerilimi geri-EMK: `ω = v/ke`. Mildeki yük 0…1 paralel bir dirençle, elle tutulan mil 1 mΩ ile. Durum: devir/dakika ve yön, akım, tork.
- **Röle** (SRD-05VDC-SL-C): bobin 70 Ω ve 58 mH, `cek` 53,6 mA, `birak` 7,14 mA; uçlar bobin × 2, COM, NO, NC. Durum: çekili mi, bobin akımı. Armatürün yolda geçen süresi hesapta yok, kodda söyle.
- **Buzzer:** *aktif* 5 V: 167 Ω (kabul), 3 V'un üstünde öter, 2,3 kHz (kabul). *Pasif* Murata PKM13EPYH4000-A0: 5,5 nF; sesin frekansı ve düzeyi uçlarındaki gerilimin temel bileşeninden (`buzzerSPL`). Sabit gerilimde pasif ses çıkarmaz.
- **555:** bacak sırası 1 GND, 2 TRIG, 3 OUT, 4 RESET, 5 CONT, 6 THRES, 7 DISCH, 8 VCC. Durum: çıkış yüksek mi, frekans ve doluluk (`olaylar`dan).

## Beklenen (belirtilmeyen yerde %1 içinde)
| Durum | Sonuç |
|---|---|
| Zener ve Schottky | 05'in tablosu |
| Motor, 1,5 V, yüksüz | 0,200 A · 9100 devir/dk |
| Motor, 3 V, yüksüz | 0,400 A · 18 200 devir/dk |
| Motor, 1,5 V, mil tutulu | 2,20 A |
| Motor kalkışı | zaman sabiti 30,3 ms (%3) |
| Röle, 5 V verilince | 1,149 ms sonra çeker |
| Röle, 3,5 V | çekmez; 5 V ile çekildikten sonra 3,5 V'ta bırakmaz |
| Röle, bobine ters 1N4007, besleme kesilince | yaklaşık 1,26 ms sonra bırakır (%10) |
| 555, Ra 1 kΩ, Rb 10 kΩ, C 10 µF, 5 V | 6,73 Hz · doluluk %51,3 (ilk yazılan 6,86 Hz yanlıştı: boşalırken Ra'dan gelen akım unutulmuştu) |
| 555, Ra 10 kΩ, Rb 68 kΩ, C 10 nF, 9 V | 988 Hz |
| 555 tek atım, 10 kΩ, 10 µF | 0,110 s |

Ek testler: 555 frekansı adım yarıya inince %0,5'ten çok değişmiyor; 555 çıkışından 1 kΩ ile 2N3904, onunla röle, rölenin NO ucunda LED: hepsi birlikte yakınsıyor; ters bağlanan 555 ve boşta bacaklar NaN üretmiyor.

## Bitti sayılır
Var olan bütün `lab-*` testleri değişmeden geçiyor, `npm run check` 0 hata. Raporda parça başına bir satır, tutmayan sayı varsa açıkça.
