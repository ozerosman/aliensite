# 04 · Osiloskop hesabını hızlandır

**Amaç:** Yavaş işaret ile çok kısa zaman ayarı bir araya gelince masa bir iki saniye donuyor. Üreteç sinüs 1 Hz, `tdiv` 10 µs iken `osiloskopCoz` 1,8 s sürüyor (Merkez ölçtü), çünkü 2,5 periyodun tamamı en ince adımla kaydediliyor.

**Oku:** `lab/devre.ts` içinde `osiloskopCoz`, `lab/cozucu.ts` içinde `Benzetim`, `lab/olcu.ts`.

## Yapı
1. Kayıt iki hızda yürüsün: periyodun geneli kaba adımla (`T/400`), yalnız ekranda görünen pencere ince adımla (`pencere/800`). Pencere zaten periyoda yakınsa bugünkü tek adım kalsın.
2. Pencerenin yeri tetikten bulunur, yani önce kaba geçişte tetik anı bulunur. `Benzetim`'e durumunu alıp geri koyan iki küçük yöntem ekle (`v`, `vo`, `io`, `vd`, `mod`); pencereden az önceki kaba andan geri dönüp o aralığı ince adımla yeniden çöz. Tetik anını da ince geçişte tazele.
3. **Dikkat:** adımlar artık eşit değil. Örnekleri sayarak alınan her ortalama yanlış olur: `olc.ort1`, `olc.ort2` ve `Iz.ileri` (LED bunu kullanıyor) zaman ağırlıklı toplanmalı. `Iz.ileri` yine son iki **tam** periyottan gelsin.
4. `Benzetim.adim` her çağrıda yeni dizi açıyor (`vy`, `coz` içinde `a`, `b`, `x`). Bunları sınıfta bir kez aç, yeniden kullan. Dışarı verilen `v` kopyalanmadan saklanıyorsa bozulur: `anlik` zaten `Float64Array.from` yapıyor, öbür kullananları kontrol et.
5. `Iz`'e `adimSayisi: number` ekle.

## Beklenen
- Sinüs 1 Hz, 10 Vpp, `tdiv` 10 µs: `adimSayisi` 10 000'in altında (bugün 250 000'e yakın).
- Aynı devre `tdiv` 0,1 s: ekran eğrisi eskisiyle aynı, fark Vpp'nin %0,5'inden küçük.
- LED akımı (100 Ω seri, sinüs 10 Vpp): 1 Hz'te ve 50 Hz'te, `tdiv` 10 µs ile 0,5 s arasında hep 4,95 mA, %3 içinde.
- Bugünkü testlerin hepsi, toleransları değişmeden geçiyor.

Raporda aynı bilgisayarda önceki ve sonraki süreyi yaz.
