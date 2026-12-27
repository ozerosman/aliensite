# İş kutusu

Kodlama yardımcısı (Antigravity) buradan çalışır. Kural: **aşağıdaki tabloda durumu "sırada" olan bütün işleri numara sırasıyla yap.** Dal adı aynı olan işler tek dalda, her iş ayrı commit. Biri takılırsa onu bırak, nedenini rapora yaz, sıradakine geç.

| No | İş | Dal | Durum |
|---|---|---|---|
| 01 | [Masaya üç hazır devre](01-hazir-devreler.md) | `lab-hazir-devreler` | bitti |
| 02 | [LED akıma göre yansın, fazla akımda bozulsun](02-led-isik.md) | `lab-led-isik` | bitti |
| 03 | [Multimetreye AC kademesi](03-ac-kademe.md) | `lab-paket-1` | beklemede |
| 04 | [Osiloskop hesabını hızlandır](04-cozucu-hizi.md) | `lab-paket-1` | beklemede |
| 05 | [Rafa Zener ve Schottky](05-zener-schottky.md) | `lab-paket-1` | beklemede |
| 06 | [İki hazır devre: LED kısma, Zener](06-hazir-led-zener.md) | `lab-paket-1` | beklemede |
| 07 | [Takımyıldızları zamanla bozulsun](07-yildizlar-kayiyor.md) | `gokyuzu-oz-hareket` | denetim bekliyor |
| 08 | [Yıldızlara yolculuk: hep 1 g ile](08-ivmeli-yolculuk.md) | `fizik-kimya-paket-1` | sırada |
| 09 | [Kimya: helyumdan bir elektron sök](09-tek-elektronlu-iyonlar.md) | `fizik-kimya-paket-1` | sırada |
| 10 | [Kimya: elektron çiftleri birbirini itince](10-cift-itmesi.md) | `fizik-kimya-paket-1` | sırada |

Durumu yalnız Merkez değiştirir. "beklemede" ya da "denetim bekliyor" yazan işe başlama.

## Her işte
1. `main`'i çek, tabloda yazan adla dal aç (aynı paketin sonraki işlerinde o dalda devam et). O dal uzakta zaten varsa ve iş metninde "ikinci tur" notu yoksa dur, bunu söyle.
2. İş metnini ve orada adı geçen dosyaları oku. Bütün depoyu okuma.
3. Kısa plan yaz ve onay bekleme; iş metninde boşluk varsa en sade yolu seç, seçtiğini raporda yaz.
4. Hesap saf ve testli olsun (`tests/*.test.ts`, `node:test`). Beklenen sayılar iş metninde. Sayı tutmuyorsa toleransı gevşetme, rapora yaz.
5. Commit'le, dalı gönder. **PR açma, birleştirme.** Merkez derler, tarayıcıda dener, düzeltir, yayınlar.

## Dokunma
`package.json` ve kilit dosyası, `docs/`, `src/content/guncellemeler/`, iş metninde adı geçmeyen sayfalar. Yeni paket ekleme.

## Kurallar
- Site dili Türkçe; kod içi adlar ve yorumlar da çevredeki gibi Türkçe. Ondalık virgül: `4,17 V`.
- Var olan yardımcıları kullan (`degerYaz`, `muhendis`, `bosMasa`), aynısını yeniden yazma.
- Renk ve hareket fiziğe bağlı olsun; süs ekleme. `document.documentElement.dataset.anim === 'kapali'` iken hareket yok.
- **Ölçü aletinin ayarı sonucu değiştirmesin:** osiloskobun zaman ya da gerilim ayarı değişince parçanın akımı, durumu ve multimetrenin okuduğu aynı kalmalı. Ortalama ve etkin değer hep tam periyottan alınır, ekrandaki pencereden değil.
- Ölçülmemiş ya da varsayılmış sayı yazıda "kabul" diye belirtilir. Kaynak uydurma.
- Commit mesajına `Co-authored-by` ekleme, kimse adına e-posta uydurma.

## Rapor
Kısa yaz: değişen dosyalar; her testte beklenen ve çıkan sayı; **çalıştıramadıkların** (npm kurulamadıysa tür denetimi, derleme, tarayıcı); emin olmadığın yerler. Çalıştırmadığın bir şeyi doğrulandı diye yazma.
