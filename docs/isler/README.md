# İş kutusu

Kodlama yardımcısı (Antigravity) buradan çalışır. Kural: **aşağıdaki tabloda durumu "sırada" olan bütün işleri numara sırasıyla yap.** Dal adı aynı olan işler tek dalda, her iş ayrı commit. Biri takılırsa onu bırak, nedenini rapora yaz, sıradakine geç.

| No | İş | Dal | Durum |
|---|---|---|---|
| 01 | [Masaya üç hazır devre](01-hazir-devreler.md) | `lab-hazir-devreler` | bitti |
| 02 | [LED akıma göre yansın, fazla akımda bozulsun](02-led-isik.md) | `lab-led-isik` | bitti |
| 03 | [Multimetreye AC kademesi](03-ac-kademe.md) | `lab-paket-1` | beklemede |
| 04 | [Osiloskop hesabını hızlandır](04-cozucu-hizi.md) | `lab-cozucu-hizi` | denetim bekliyor |
| 05 | [Rafa Zener ve Schottky](05-zener-schottky.md) | `lab-paket-1` | beklemede |
| 06 | [İki hazır devre: LED kısma, Zener](06-hazir-led-zener.md) | `lab-paket-1` | beklemede |
| 07 | [Takımyıldızları zamanla bozulsun](07-yildizlar-kayiyor.md) | `gokyuzu-oz-hareket` | bitti |
| 08 | [Yıldızlara yolculuk: hep 1 g ile](08-ivmeli-yolculuk.md) | `fizik-kimya-paket-1` | bitti |
| 09 | [Kimya: helyumdan bir elektron sök](09-tek-elektronlu-iyonlar.md) | `fizik-kimya-paket-1` | bitti |
| 10 | [Kimya: elektron çiftleri birbirini itince](10-cift-itmesi.md) | `fizik-kimya-paket-1` | bitti |
| 11 | [Fizik: çift sarkaç](11-cift-sarkac.md) | `gece-paketi-1` | denetim bekliyor |
| 12 | [Kimya: çarpışan moleküller](12-carpisan-molekuller.md) | `gece-paketi-1` | denetim bekliyor |
| 13 | [Astronomi: yıldızın önünden geçen gezegen](13-gezegen-gecisi.md) | `gece-paketi-1` | denetim bekliyor |
| 14 | [Astronomi: Lagrange noktaları](14-lagrange.md) | `gece-paketi-1` | denetim bekliyor |
| 15 | [Matematik: diferansiyel denklem, eğim alanı](15-egim-alani.md) | `gece-paketi-1` | denetim bekliyor |
| 16 | [Matematik: zarlardan çan eğrisi](16-zar-ve-can-egrisi.md) | `gece-paketi-1` | denetim bekliyor |
| 17 | [Fizik: dalga paketi ve tünel](17-dalga-paketi.md) | `gece-paketi-2` | sırada |
| 18 | [Fizik: iki kübit ve dolanıklık](18-iki-kubit.md) | `gece-paketi-2` | sırada |
| 19 | [Astronomi: birbirine düşen iki yıldız](19-kutlecekim-dalgasi.md) | `gece-paketi-2` | sırada |
| 20 | [Kimya: molekülün şekli](20-molekul-sekilleri.md) | `gece-paketi-2` | sırada |
| 21 | [Fizik: titreşen levha](21-titresen-levha.md) | `gece-paketi-2` | sırada |

Durumu yalnız Merkez değiştirir. "beklemede" ya da "denetim bekliyor" yazan işe başlama.

## Her işte
1. `main`'i çek, tabloda yazan adla dal aç (aynı paketin sonraki işlerinde o dalda devam et). O dal uzakta zaten varsa ve iş metninde "ikinci tur" notu yoksa dur, bunu söyle.
2. İş metnini ve orada adı geçen dosyaları oku. Bütün depoyu okuma.
3. Kısa plan yaz ve onay bekleme; iş metninde boşluk varsa en sade yolu seç, seçtiğini raporda yaz.
4. Hesap saf ve testli olsun (`tests/*.test.ts`, `node:test`). Beklenen sayılar iş metninde. Sayı tutmuyorsa toleransı gevşetme, rapora yaz.
5. Commit'le, dalı gönder. **PR açma, birleştirme.** Merkez derler, tarayıcıda dener, düzeltir, yayınlar.

## Dokunma
`package.json` ve kilit dosyası, `docs/`, `src/content/guncellemeler/`, iş metninde adı geçmeyen sayfalar. Yeni paket ekleme.

## Yeni sayfa açan işlerde
- MDX'i sen açarsın: `baslik`, `ozet`, `sira`, `etiketler`, bileşen ve **tek** tanıtım cümlesi. Gerisini Merkez yazar.
- Tuvalde yazı en az 14 px (`YAZI_HUD` 11 px, büyüt), yazılar birbirinin üstüne binmesin, uçtaki sayılar çakışmasın. Aynı sayıyı iki yerde yazma.
- Sahne aracın yarısından çoğunu kaplasın. 1440×900'de araç, menü payıyla birlikte yaklaşık 700 px yüksekliğe sığmalı; kaydırıcıları yana ya da tek sıraya koy.
- Rengi sayfanın değişkenlerinden al (`--vurgu`, `--metin`, `--soluk`). Fareyle sürükleme `setPointerCapture` ile; yüzeyde ölçeklenmiş tuvalde konumu `getBoundingClientRect` oranıyla çevir.
- Çizim yalnız bir şey değişince ya da oynarken; `donguKur` kullan. Sayfadan çıkınca dinleyiciler `ayrilirkenYap` ile sökülür.

## İkinci bakış (17'den sonraki işlerde)
Her işin testi geçince kendi kodunu baştan oku ve şunları ayrı bir commit ile düzelt: kare başına yeni dizi ya da nesne ayrılması, sekme gizliyken ya da hareket kapalıyken süren çizim, uç değerlerde (kaydırıcının iki ucu, boş giriş, çok küçük pencere) bozulan yer, birbirine binen yazı, metindeki kabulün sayfada söylenmemesi. Raporda ne bulduğunu yaz.

## Kurallar
- Site dili Türkçe; kod içi adlar ve yorumlar da çevredeki gibi Türkçe. Ondalık virgül: `4,17 V`.
- Var olan yardımcıları kullan (`degerYaz`, `muhendis`, `bosMasa`), aynısını yeniden yazma.
- Renk ve hareket fiziğe bağlı olsun; süs ekleme. `document.documentElement.dataset.anim === 'kapali'` iken hareket yok.
- **Ölçü aletinin ayarı sonucu değiştirmesin:** osiloskobun zaman ya da gerilim ayarı değişince parçanın akımı, durumu ve multimetrenin okuduğu aynı kalmalı. Ortalama ve etkin değer hep tam periyottan alınır, ekrandaki pencereden değil.
- Ölçülmemiş ya da varsayılmış sayı yazıda "kabul" diye belirtilir. Kaynak uydurma.
- Commit mesajına `Co-authored-by` ekleme, kimse adına e-posta uydurma.

## Rapor
Kısa yaz: değişen dosyalar; her testte beklenen ve çıkan sayı; **çalıştıramadıkların** (npm kurulamadıysa tür denetimi, derleme, tarayıcı); emin olmadığın yerler. Çalıştırmadığın bir şeyi doğrulandı diye yazma.
