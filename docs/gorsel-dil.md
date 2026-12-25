# Görsel dil

v0.11'de kuruldu (19 Aralık 2026). Kaynak: Osman'ın 19 Aralık'ta gönderdiği videolar (`vizyon.md`, bölüm 5, 6–17. maddeler). Her yeni araç, anlatı ve bölüm bu rehbere bakar. Rehber kısa tutulur; ayrıntı ilgili dosyanın başındaki yorumda.

## 1 · İlkeler

- **Ortada tek obje.** Sahne ekranın çoğunu kaplar; ana nesne ortada, etrafı boş. Başlık küçük bir şerit, açıklama altta.
- **Formül sahnenin parçası.** Formüldeki bir parça ile sahnedeki karşılığı aynı renktedir. Birinin üstüne gelince öteki parlar.
- **Her adımda tek değişiklik.** Bir fikir numaralı adımlarla anlatılır. Eski adımların izi soluk kalabilir.
- **Canlı sayılar HUD kutularında.** Monospace etiket, değer, gerekirse renk ölçeği ya da minik grafik.
- **Az ama canlı renk.** İnce çizgiler, yarı saydam dolgular, parlak ince kenarlar, koyu zemin.
- **Hiçbir şey zıplamaz.** Durum değişiklikleri yumuşak geçişle olur (`STIL.gecis`, 0.8 s).

## 2 · Logo

- Yön 2 · Uzaylı imzası: kesikli üçgen (LISA'nın üçgeni, uydusuz), üç altın dalga halkası (#F2B544), ortada sitenin kara delik halkası.
- Dosyalar `araclar/marka.mjs`'ten üretilir: `node araclar/marka.mjs`. Çıktılar `public/favicon.svg` ve `public/marka/` altında: `logo.svg` (renkli), `logo-tek.svg` / `logo-tek-koyu.svg` (tek renk), `logo-kucuk.svg` (üst şerit ve favicon; kalın, düz çizgi), `logo-yazili.svg`, `logo-dikey.svg`.
- PNG'ler `public/marka/kapak.html` şablonundan tarayıcıyla çekilir:
  - `?oran=og` → `paylasim.png` (1200×630)
  - `?oran=profil` → `instagram-profil.png` (1080×1080; daire kırpmada çalışır)
  - `?oran=gonderi` ve `?oran=reels` → gönderi ve reels kapakları
  - Başlığın eğik kelimesi `*yıldız*` içinde yazılır: `&baslik=Determinant%20bir%20*hacimdir*`.
  - Komut: `google-chrome --headless=new --window-size=1200,630 --screenshot=paylasim.png "file://…/kapak.html?oran=og"`

## 3 · Yazı tipleri

Hepsi serbest lisanslı, `@fontsource` ile.

- Başlık: Space Grotesk (kalın) + Instrument Serif (eğik), birlikte. Bir kelime eğik yazılır: frontmatter'da `egik: "elemanı"` (`src/lib/baslik.ts`).
- HUD, etiket, düğme: JetBrains Mono, büyük harf, harf aralığı açık.
- Metin: Inter.

## 4 · Renkler

### Paletler

Her dünyanın bir paleti var (`site.config.ts → dunyalar`, dosyalar `src/styles/paletler/`). Bir dünya `paletler` listesi verirse Ayar panelinde "Renk havası" seçicisi çıkar. Seçim tarayıcıda dünya başına hatırlanır (`uzayli-palet-<dünya>`).

Matematik Tezgâhı'nda üç palet var (Osman üçünün de kalmasını istedi):

| Palet | Zemin | Soğuk (seçili) | İkincil | Sonuç |
|---|---|---|---|---|
| Altın gece (varsayılan) | #0A0A1C lacivert-mor | #5FE3FF camgöbeği | #E25AA8 magenta | #F2B544 altın |
| Bordo gece | #160A0F bordo | #63D2E0 camgöbeği | #FF4F8B magenta | #F2B544 altın |
| Derin uzay | #06070B siyaha yakın | #6CB8FF gök mavisi | #9B7BFF menekşe | #F2B544 altın |

Gözlem dünyasının paleti `gozlem` (aurora yeşili `--vurgu`, mor `--vurgu-2`, sıcak sarı vurgu); Matematik Tezgâhı'ndaki gibi seçici yok, tek palet.

Yeni palet eklerken `koyu.css`'teki bütün değişkenler tanımlanır. Test bunu denetler.

Palet değişince:
- CSS renkleri anında değişir.
- Anlatılar sahnelerini aynı adımda yeniden kurar (`uzayli:palet` olayı).
- Sayfada çalışmaya başlamış bir 3B araç varsa sayfa aynı adresle yenilenir. Araç sayfalarında girdi adreste durduğu için kaybolmaz.

### Renk sözlüğü

Matematik nesneleri her araçta, formülde ve sahnede aynı renktedir. Kaynak `src/scripts/gorsel/renkler.ts`; CSS'te `--r-<ad>` ve `.r-<ad>`.

| Ad | Ne için | Renk |
|---|---|---|
| x, y, z | x̂ ŷ ẑ, matrisin 1. 2. 3. sütunu | sabit: #FF7A6B, #6BD98C, #5AA9FF |
| sonuc | sonuç, hacim, determinant (det > 0) | paletin altını |
| secili | seçili ya da üstüne gelinen, özvektör | paletin soğuk rengi |
| rotasyonel | dönme, det < 0 | paletin ikincil rengi |
| aki | akı, diverjans | paletin soğuk rengi |
| gradyan | gradyan | sabit #FFA24A |
| kisit | kısıt, çekirdek (Lagrange, matris) | sabit #A98BFF |
| sinir | sınır eğrisi ∂S | metin rengi |

Sarı (altın) eksene verilmez; sarı her zaman "sonuç"tur.

## 5 · Ortak bileşenler

- `<Formul tex="…">` (`src/components/gorsel/Formul.astro`): `\parca{kimlik}{renk}{içerik}` işaretli ve sahneye bağlı parça; `\renk{renk}{içerik}` sadece boyar. Araç panellerindeki formüller de bu makroları tanır (`ortak.ts → tex`).
- `<Anlati>` ve `<Adim>` (`src/components/anlati/`): numaralı adımlar, ileri/geri, Oynat, adım çubuğu, "Şimdi sen dene", 9:16 kayıt. Görseller `src/gorseller/<ad>.ts` içinde, `GorselKur` arayüzüyle (`tip.ts`). Eski `<Turetme>` bunun içine alındı.
- `<Hud>` ve `hudKutusu()` (`src/scripts/gorsel/hud.ts`): canlı sayı kutuları. Araçlarda sahnenin sol altına binen `.tz-hud` yerinde durur. Telefonda iki sütun olur, yine sahnenin içinde kalır.
- `<Yardim>` (`src/components/gorsel/Yardim.astro`): panelde uzun yardım metni yerine "?" düğmesi.
- 3B stil (`src/scripts/sahne3b/stil.ts`):
  - `STIL` ölçüleri: dolgu 0.2, kenar 0.95, tek ok stili.
  - `camCisim`: yarı saydam dolgu ve parlak kenar.
  - `yukseklikYuzeyi`: yükseklik renkli yüzey ve tel kafes.
  - `pusulaHalkasi`: açı işaretli halka.
  - `inceIzgara`, yumuşak ışık.
  - Araçlar kendi sayılarını yazmaz; buradan alır.

## 6 · Sayfa düzeni

- `/tezgah/<arac>/`: araç ilk ekranı kaplar. Sahne yüksekliği `100svh − 18rem`; başlık küçük bir şerit; açıklama aracın altında.
- Ders sayfalarında (bölümde `aracUstte: true`): başlık sıkışık, sayfadaki ilk araç ya da anlatı metnin önüne alınır, etiketler yazının sonuna iner. Bir sayfada istenmezse frontmatter'a `aracUstte: false` yazılır.
- Menü tek satır. Bir bölümün ekleri (Araçlar, İntegraller) menüde ayrı durmaz; bölüm başlığının altında sekme olur.

## 7 · Bir aracı yeni dile taşımak

v0.12'de kalan yedi araç için kontrol listesi:

1. Kök öğeye `data-dil="v11"` (çerçevesiz sahne, HUD dilinde panel kutuları, yumuşak geçişler).
2. Renkleri `sozlukRenkleri()` ile sözlükten al. Aracın kendi hex rengi kalmasın.
3. Formüllerde ilgili parçaları `\renk{…}` ya da `\parca{…}` ile boya.
4. Sahnenin içine `<div class="hud-kutular tz-hud" data-hud-yer>` koy; canlı sayıları `hudKutusu` + `hudYaz` ile yaz.
5. Panelde uzun yardım metinlerini `<Yardim>` içine al.
6. 3B'de ızgara, halka, cam cisim ve ok için `stil.ts`'i kullan.
7. Aynı açıdan önce/sonra görüntüsü al: masaüstü 1440 px, telefon 390 px.

## 8 · Elektronik görüntüleyici (v0.17)

Bileşen modelleri (`src/components/elektronik/Goruntuleyici.astro`) aynı sözlüğü kullanır:

- **Akım yolu = `aki`** (cyan): akım noktaları anottan tele, telden çipe yürür; yön yalnız ileri yönde çizilir, ters yönde akım yoktur (HUD'da "≈ 0").
- **Işık = `sonuc`** (sıcak): fotonlar ve ışınlar çipten çıkar, çanakta yansır, mercekten çıkar. Işınların yönü ışın izleme hesabından gelir (`led-optik.ts`), süs değildir.
- **Kısıt / gradyan**: bağlantı telleri ve bacaklar `aki`, çanak ve çip `gradyan`/`sonuc`; parça listesindeki nokta rengi modeldeki rengin aynısıdır.
- Sayfa kaydırması sahneyi döndürmez: tekerlek yakınlaştırması yalnız Ctrl (⌘) ile ya da tam ekranda. Etiketler kabuk açılınca (>%25) belirir.
- **Kondansatör ailesi (v0.34)**: artı yük = `x` (kırmızı), eksi yük = `z` (mavi), akım noktaları = `aki`, alan çizgileri ve alan atımları = `gradyan` ($E = -\nabla V$, artıdan eksiye). MLCC'deki dipol okları `sonuc`. Alan çizgisi yoğunluğu o anki $v/V_0$ ile orantılı; yük noktası sayısı $q/q_{\text{ref}}$ ile. Bu aile `gorunum: 'tezgah'` ile optik tezgâhının tablasını, pirinç kenarını ve odak ışığını kullanır; LED ve direnç eski düz zeminde kalır. Büyütülmüş çizimler (tane yığını, çift katman, dipol, kendini onarma) ölçekli değildir ve parça adında "çok büyütülmüş" yazar.
- **Tezgâh görünümünde kadraj ve etiketler otomatik (v0.34)**: kamera uzaklığı parçanın sınır kutusundan (kapalı ve açık hâl, bacaklar dahil) hesaplanır; bakış yönü tanımdaki `kamera.konum`/`hedef` farkından gelir. Açılan bir kaydırıcı (örn. folyo şeridi) kadraja girsin diye `kadrajaKat` (0–1) verilir. Etiketler ekranda yerleşir: parçaya en yakın boş yer, sahne içinde, üst üste binmeden; kılavuz çizgisi kısa kalır. `etiket.ofset` yalnız hangi yanın tercih edildiğini söyler.
- **Bobin ailesi (v0.34.1)**: manyetik alan çizgileri ve alan atımları = `rotasyonel` ($\oint B\cdot dl \neq 0$, alan akımı sarar), sargı teli ve akım noktaları = `aki`, kalkan/gövde = `kisit`, $L$ eğrisi = `sonuc`. Çizgi sayısı ve parlaklığı $B^{0{,}6}$ ile, atım hızı $B$ ile büyür; dışarı taşan kısım sızıntı çarpanıyla ölçeklenir (toroid ≈ %1, çubuk ≈ %70). Çekirdekler yarı saydamdır (opaklık 0,5–0,6) ki içteki alan görünsün; alan çizgileri `kadrajDisi` taşır. Ortak sahne kamerasının uzak düzlemi 2000 mm'dir (trafo açık hâlde 228 mm uzaktan kadrajlanır) ve ana ışık kadraj uzaklığı 120 mm'yi aşınca uzaklıkla ölçeklenir.
- **LC ↔ yaylı kütle sahnesi (v0.34.2)**: tek tam genişlikte 3B sahne, optik tezgâhının dilinde (ahşap tabla, pirinç, cam, oda ışığı). Renk kuralı iki yanda aynı: konum ve yük = sıcak (`#ffb454`), hız ve akım = cyan (`#5ee0ff`). Aynı büyüklük iki düzenekte aynı renkle ve aynı oranda parlar. Enerji şeridi iki yanda aynı biçimde: sıcak = depodaki enerji (yay, kondansatör), cyan = hareket enerjisi (kütle, bobin), koyu = ısıya giden. $\gamma$ sabittir (başlangıç yükü her zaman 10 µC ↔ 5 cm); $L$ kütleyi, $C$ yayın kalınlığını ($k = 1/(C\gamma^2)$) değiştirir. Yük noktası sayısı değil boyutu $|q|$ ile büyür; akım noktaları $i$'nin işaretine göre yön değiştirir.
- Yeni bileşen eklemek: `<bilesen>.tanim.ts` (parçalar, etiketler, seçenekler, HUD), `<bilesen>.model.ts` (geometri) ve `bilesenler.ts` / `goruntuleyici.ts` içindeki iki kayıt satırı.

## 9 · 2B anlatılar ve 9:16 (v0.14)

- 2B anlatı görseli `src/gorseller/duzlem.ts` üzerine kurulur: `duzlemKur(kap, görünüm, çiz)`, `durumGit` (sayısal durumu geçişle taşır), `kafesCiz`, `okCiz`, `cokgenCiz`, `yaziCiz`. Renkler `sozlukRenkleri` ve `renkler`'den gelir; koda renk gömülmez. Örnekler: `eliminasyon.ts`, `ters.ts`, `ozdeger.ts`.
- Ana sayfa: başlık logo + kalın sans + eğik serif (`site.config.ts → adEgik`). İstasyon yörüngesi `src/scripts/yorunge.ts`'te saf hesap; kartlar diskin dışında kalır, sığmıyorsa sahnenin altına dizilir. Sektör kartlarında durum satırı (`● 3 kayıt` ya da `○ yakında`, boş sektör soluk).
- 9:16 kayıt akışı (`Anlati.astro → bastanSona`): açılış kartı ≈1,5 sn, her adım varsayılan 2,5 sn (`sure` ile değişir), kapanış kartı ≈2 sn. Geçişler `gecisAyari.carpan = 0.7`. Kamera `uzayli:sinema` olayıyla: 3B sahne döner ve yaklaşır, 2B hafifçe yaklaşır; adımda `kamera="…"` ile değişir.
- 9:16 kadrajda sürekli duran formül ve geçmiş adımlar gizli; sahne ana nesne, HUD sahnenin alt kenarında. Kenar boşlukları (üst %8,5, alt %15, sağ %10) Instagram arayüzü içindir.

