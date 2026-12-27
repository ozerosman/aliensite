# İş kutusu

Kodlama yardımcısı (Antigravity) buradan çalışır. Kural: **aşağıdaki tabloda durumu "sırada" olan ilk işi yap, yalnız onu.**

| No | İş | Dal | Durum |
|---|---|---|---|
| 01 | [Masaya üç hazır devre](01-hazir-devreler.md) | `lab-hazir-devreler` | bitti |
| 02 | [LED akıma göre yansın, fazla akımda bozulsun](02-led-isik.md) | `lab-led-isik` | bitti |
| 03 | [Takımyıldızları zamanla bozulsun](03-yildizlar-kayiyor.md) | `gokyuzu-oz-hareket` | sırada |

Durumu yalnız Merkez değiştirir.

## Her işte
1. `main`'i çek, tabloda yazan adla dal aç. O dal uzakta zaten varsa ve iş metninde "ikinci tur" notu yoksa dur, bunu söyle.
2. İş metnini ve orada adı geçen dosyaları oku. Bütün depoyu okuma.
3. Kısa plan yaz ve onay bekleme; iş metninde boşluk varsa en sade yolu seç, seçtiğini raporda yaz.
4. Hesap saf ve testli olsun (`tests/*.test.ts`, `node:test`). Beklenen sayılar iş metninde.
5. Commit'le, dalı gönder. **PR açma, birleştirme.** Merkez derler, tarayıcıda dener, düzeltir, yayınlar.

## Dokunma
`package.json` ve kilit dosyası, `docs/`, `src/content/guncellemeler/`, iş metninde adı geçmeyen sayfalar. Yeni paket ekleme.

## Kurallar
- Site dili Türkçe; kod içi adlar ve yorumlar da çevredeki gibi Türkçe. Ondalık virgül: `4,17 V`.
- Var olan yardımcıları kullan (`degerYaz`, `muhendis`, `bosMasa`), aynısını yeniden yazma.
- Renk ve hareket fiziğe bağlı olsun; süs ekleme. `document.documentElement.dataset.anim === 'kapali'` iken hareket yok.
- Ölçülmemiş ya da varsayılmış sayı yazıda "kabul" diye belirtilir. Kaynak uydurma.
- Commit mesajına `Co-authored-by` ekleme, kimse adına e-posta uydurma.

## Rapor
Kısa yaz: değişen dosyalar; her testte beklenen ve çıkan sayı; **çalıştıramadıkların** (npm kurulamadıysa tür denetimi, derleme, tarayıcı); emin olmadığın yerler. Çalıştırmadığın bir şeyi doğrulandı diye yazma.
