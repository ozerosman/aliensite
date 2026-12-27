# 02 · LED akıma göre yansın, fazla akımda bozulsun

**Başlama koşulu:** 01 `main`'e girmiş olmalı.

**Amaç:** Masadaki LED bugün hep aynı görünüyor. İçinden geçen akıma göre parlasın; direnç takmadan pile bağlayan, LED'i yakıp yenisini taksın.

**Oku:** `src/scripts/elektronik/lab/devre.ts` (`kur`, `Kurulum.parcaEl`, `osiloskopCoz` ve kareleri), `parca-ciz.ts` (`case 'LED'`), `masa.ts` (`kareBul`, `cizParcalar`, seçili parça paneli, sigorta düğmesi örnek), `kayit.ts`, `led-fizik.ts` (`goreliParlaklik`, `AKIM_ANMA`, `AKIM_SINIR`, `cipBul`).

## Hesap (yeni dosya: `lab/led-durum.ts`, saf ve testli)
- Girdi: çözülen penceredeki LED akımı örnekleri. Çıktı: ortalama ileri akım, tepe akımı, 0…1 parlaklık, durum (`sonuk`, `yaniyor`, `fazla`, `yanik`).
- Göz ortalamayı görür: parlaklık ileri akımın ortalamasından gelir (ters akım sayılmaz). `goreliParlaklik` 20 mA'de 1 verir; ekrandaki değer 1'de kesilsin, küçük akımlar seçilsin diye 1/2,2 üssü alınsın.
- `fazla`: ortalama 30 mA'in (`AKIM_SINIR`) üstünde. Uyarı: "D1: 45 mA geçiyor, sınır 30 mA. Seri dirençle azalt."
- `yanik`: ortalama 60 mA'in üstünde. Bu eşik **kabul**; koddaki yoruma ve uyarı metnine öyle yaz. Gerçekte ısı ve süre belirler.
- `Parca`'ya `yanik?: boolean`. Yanık LED kalıcıdır, `kur` içinde açık devredir. Yanma olunca devre bir kez daha çözülür; döngüye girmesin.

## Görünüş
- Gövdenin rengi `cipBul(...).renk`. Işıma, parlaklıkla büyüyen yumuşak bir ışık dairesi: sönükken **hiç yok**. Kızılötesi (`gorunur: false`) ekranda ışımaz.
- Yanık LED: gövde grileşir, çipin yerinde koyu leke. Kıvılcım, duman, titreme yok.
- Yanık LED seçiliyken panelde "Yenisini tak" düğmesi (sigortadaki düğme gibi).

## Beklenen (kırmızı LED, 9 V pil, sitenin çözücüsü)
| Seri direnç | Akım | Durum |
|---|---|---|
| 330 Ω | 21,1 mA | yanıyor |
| 47 Ω | 130 mA | yanık |
| ters takılı, 330 Ω | 0'a yakın | sönük |

Ek testler: yanık LED'de akım 0; "Yenisini tak" sonrası 330 Ω'da yine 21,1 mA; `yanik` alanı kayıtta ve bağlantıda korunuyor, eski kayıtlar bozulmadan açılıyor.

## Bitti sayılır
Testler geçiyor. Potansiyometreyle akım değişince parlaklık değişiyor. LED'siz devrelerde görünüş ve hız aynı.
