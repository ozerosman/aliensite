# Uzaylı · Site vizyonu

Son güncelleme: 12 Aralık 2026 (Merkez sohbeti: v0.3 sonrası kararlar — kullanışlı site ilkesi, alan tezgâhı öne alındı). Bu dosya sitenin büyük resmidir: hangi bölümler var, her birinde ne olacak, hangi sırayla yapılacak.

Konum: v0.2 aşamasında bu dosya ve `durum.md` deponun `docs/` klasörüne taşındı. Asıl kopya artık `docs/vizyon.md`.

Site birkaç yılda büyüyecek; bölümler eklenecek, bazıları silinecek. Bu yüzden hiçbir bölüm, ders ya da tema koda sabit yazılmaz. Hepsi `src/site.config.ts` ve MDX frontmatter'ından üretilir.

---

## Temel ilke: okunan değil, kullanışlı bir site

- **Her sayfa bir araçla açılır.** Sayfanın en üstünde oynatılabilen araç durur; metin onun altında ve kısa olur.
- **Uzun açıklama katlanır.** Türetmeler ve uzun açıklamalar katlanabilir bir **"Neden böyle?"** bölümünde durur; isteyen açar, istemeyen aracı kullanmaya devam eder.
- **Girdi benim.** Her araçta kendi girdimi (fonksiyon, alan, değer) yazabilirim. Hazır örnekler sadece başlangıç noktasıdır, aracın sınırı değil.
- **Araçlar sayfadan bağımsız.** Matematik Tezgâhı'ndaki her aracın kendi adresi vardır ve tam ekran açılabilir. Ders sayfaları aynı aracı gömer; araç sayfaya bağlı yaşamaz.

Bu ilke yeni yazılan her sayfa için geçerlidir; eski sayfalar sırası gelince bu kalıba getirilir.

---

## 0. Diğer ilkeler

- **Site koyu.** Global açık mod yok; tema seçici kaldırılır. Aydınlık olan tek yer Kadim Dünya'dır ve bu bir tema değil, o dünyanın kendi atmosferidir.
- **Öncelik masaüstü.** Araçlar ve sahneler masaüstü için tasarlanır. Telefonda çalışması yeter: tek sütun, dokunmatik sürükleme, okunur yazı. Telefon için ayrı tasarım yapılmaz.
- **Matematik Tezgâhı en öncelikli bölüm.** Katman 1'in büyük kısmı ona ayrılır.
- **Her araçta "bu nerede çıkar" bağlantısı.** Matematik Tezgâhı'ndaki her araç, onu kullanan fizik sayfalarına (ve tersine) bağlanır. Bağlantılar frontmatter'dan üretilir (`kullanildigiYer`, `gerekenAraclar` gibi alanlar), elle liste tutulmaz.
- **Statik site, ücretli API yok.** Canlı yapay zekâ ya da sunucu gerektiren bir özellik şimdilik yok.
- **Yayın Vercel'de.** GitHub Pages kullanılmaz; kod GitHub'da durur (ayrı yedek gerekmez).

---

## 1. Ana fikir: tek site, birden fazla dünya

Site tek bir "fizik sitesi" değil; her biri kendi atmosferi olan dünyalardan oluşuyor. Dünya = bir grup bölüm + ortak görünüm (arka plan sahnesi, renk paleti, isteğe bağlı ambiyans müziği).

| Dünya | Atmosfer | Bölümler |
| --- | --- | --- |
| Uzay | Kara delik, yıldız alanı, koyu | Fizik, Astronomi, Matematik Tezgâhı |
| Atölye | Kokpit / laboratuvar tezgâhı, devre çizgileri, koyu | Elektronik, Kimya, Projeler |
| Kadim Dünya | Yeşil, sıcak, taş ve tapınak; günışığı, **aydınlık** (sitenin tek aydınlık dünyası) | Kadim Dünya |
| Kuran | Sade, sakin, kum ve gece tonları | Kuran |
| Kütüphane | Ahşap raflar, loş ışık | Kütüphane (Okumalar buraya taşınır) |
| Gözlem | Kuzey ışıkları (aurora) altında gece gökyüzü | Galeri, Günlük Düşünce |

Config karşılığı (taslak):

```ts
export const dunyalar = [
  { id: 'uzay',  ad: 'Uzay',        sahne: 'kara-delik', palet: 'koyu',   muzik: null },
  { id: 'kadim', ad: 'Kadim Dünya', sahne: 'tapinak',    palet: 'aydinlik-yesil', muzik: null },
  { id: 'kuran', ad: 'Kuran',       sahne: null,         palet: 'kum-gece',
    muzik: { varsayilan: 'acik', parcalar: ['ruzgar', 'gece'] } },
  // ...
];
// Her bölüm bir dünyaya bağlanır:
{ id: 'fizik', baslik: 'Fizik', dunya: 'uzay', ... }
```

Yeni dünya eklemek = bir satır + bir sahne dosyası. Bir sahne henüz yoksa o dünya düz renkli zeminle çalışır.

---

## 2. Sürüm sistemi

- Site **v0.1.0** ile başladı (ilk yükleme, 17 Kasım 2026).
- Her aşama orta haneyi artırır: v0.2.0, v0.3.0, … Aşama içindeki ya da sonrasındaki düzeltmeler son haneyi artırır: v0.2.1, v0.2.2, …
- Katman 1 bitince site **v1.0.0** olur. Katman 2 aşamaları v1.1, v1.2, … diye devam eder.
- Sitede **Güncellemeler** sayfası: her sürüm bir kayıt (sürüm, tarih, başlık, ne değişti). Kayıtlar `src/content/guncellemeler/` altındaki MDX dosyalarının frontmatter'ından üretilir; sayfa elle yazılmaz.
- Sayfanın köşesinde **sürüm etiketi** (ör. `v0.2.0`); tıklayınca Güncellemeler sayfasına gider. Etiket en yeni kayıttan okunur.
- `package.json` içindeki `version` en yeni kayıtla aynı olmak zorunda; derleme sırasında kontrol edilir.
- GitHub'da her sürüm bir **git etiketi** (`v0.2.0`, `v0.3.0`, …). v0.1.0 için etiket konmadı (bilerek atlandı); o sürüm sadece Güncellemeler sayfasındaki kaydıyla duruyor. Etiketler `v0.2.0` ile başlıyor.

---

## 3. Bölümler

### Matematik Tezgâhı (en öncelikli)
Amaç: fizik için gereken matematiği görerek, temelden kurmak. Araçlar ortak ve sayfadan bağımsız (kendi adresleri, tam ekran); ders sayfaları araçları gömer. Her araçta kendi girdini yazarsın, hazır örnekler başlangıçtır. Her araçta "bu nerede çıkar" bağlantısı vardır.

**1) Koordinat sistemleri aracı (v0.3'te yayında).** Kartezyen, silindirik ve küresel koordinatlar tek 3B sahnede; sürüklenen P, üç panel birlikte değişir; birim vektörler, açıların nereden ölçüldüğü, sabit koordinat yüzeyleri, z = 0'a kilitleyince kutupsal. Ders: üç sistem, birim vektörler ve ölçek çarpanları, silindirik ve küresel hacim/yüzey elemanları, grad-div-curl. v0.4'te bu ders sayfaları temel ilkeye göre yeniden düzenlendi (araç üstte, metin kısa, türetmeler "Neden böyle?" içinde) ve grad-div-curl sayfası alan tezgâhını gömüyor.

**2) Alan tezgâhı (v0.4'te yayında, `/tezgah/alan`).** Skaler ve vektör alanlarını oynatarak anlamak:
- Alanı kendin yazarsın: skaler alan f ya da vektör alanı F; değişkenler kartezyen (x, y, z), silindirik (s, φ, z) ya da küresel (r, θ, φ) seçilebilir; vektör alanı o sistemin birim vektörleri cinsinden yazılır.
- Skaler alanda eş-değer yüzeyler (3B) ve kontur çizgileri (bir kesit düzleminde), gradyan okları (konturlara dik).
- Vektör alanında 3B ok ızgarası, akan parçacıklar (diverjans: kaynakta doğup kuyuda kaybolurlar), alanın içine bırakılan dönen çarklar (rotasyonel).
- Sürüklenebilir P noktasında grad, div, curl ve Laplasyen değerleri, seçilen sistemin bileşenleriyle.
- Diverjans kutusu P'ye taşınır: kutunun yüzlerinden çıkan akı canlı hesaplanır, kutu küçüldükçe akı/hacim div'e yaklaşır.
- Hazır örnekler: nokta yük, düz tel, dönen alan, sabit alan, konum vektörü ve birkaç skaler alan.
- v0.7'de: çizgi ve yüzey integrali, Stokes ve diverjans teoremi görsel olarak, alan tezgâhının üstüne kurulu (12 Aralık 2026, v0.6 planının 1. onay noktası).

**3) İntegral modu (v0.6).** İntegralin nasıl alındığını 3B gösteren mod: bölgenin küçük elemanlara bölünmesi, iç integralin bir doğru/şerit boyunca toplanması, dış integralin bu şeritleri süpürmesi; integral sırası değişince bölgenin nasıl farklı dilimlendiği; koordinat değişiminde elemanın şeklinin değişmesi (Jakobiyen). İntegrali alınan fonksiyonu ve sınırları kendin yazarsın.

**4) Sık kullanılan integraller kütüphanesi (v0.6).** Her kayıt: formül, adım adım türetme ("Neden böyle?" içinde), fizikte nerede çıktığı (bağlantılı) ve kendi parametrelerinle sayısal kontrol. Örnekler: Gauss integralleri ve momentleri, ∫ xⁿ e^(−ax) dx ve Gama fonksiyonu, ∫ dx/(x²+a²)^(3/2) (yük dağılımları), ∫ sinⁿ, cosⁿ, ortogonallik integralleri (Fourier), Planck integrali ∫ x³/(eˣ−1) dx, eliptik integraller (büyük açılı sarkaç). Yeni integral = yeni MDX dosyası.

**5) Fonksiyon çizici (v0.8).** İfade yazılır (`sin(x)/x`, `x^2*exp(-x)`), grafik çizilir. Limit: x bir noktaya ya da sonsuza giderken değerlerin akışı, epsilon–delta kaydırıcısı. Türev: teğet doğrusu ve türev grafiği yan yana. Taylor serisi terim terim. Riemann toplamları. Birden fazla fonksiyonu üst üste koyup ilişkisini görme (f, f', ∫f, f∘g).

**6) Ek araçlar.**
- **Karmaşık düzlem:** sayılar ok olarak, çarpma = döndürme + ölçekleme, e^(iθ), bir fonksiyonun düzlemi nasıl büktüğü (ızgara dönüşümü).
- **Fourier:** bir sinyalin terim terim kurulması, kare ve testere dişi dalga, Gibbs olayı, spektrum.
- **Seriler:** Taylor ve Maclaurin terim terim, yakınsama yarıçapı, kısmi toplamların fonksiyona yaklaşması.
- **Lagrange çarpanları:** kısıt eğrisi ve seviye eğrileri, gradyanların paralel olduğu nokta.
- **Matris hesap makinesi:** çarpım, determinant, ters, özdeğer ve özvektör; her sonucun yanında matrisin uzayı nasıl dönüştürdüğü (ızgara bükülür, determinant = alan/hacim değişimi).

**İleride:** 3B yüzey çizici (z = f(x,y), parametrik yüzeyler), diferansiyel denklemler (eğim alanı, faz portreleri), kısmi diferansiyel denklemler, tensörler (indis gösterimi, metrik tensörün yüzey üzerinde görselleştirilmesi; GG'ye köprü).

Önerilen öğrenme sırası: koordinat sistemleri → alanlar ve vektör kalkülüs → integraller → fonksiyonlar, limit, türev → seriler ve karmaşık sayılar → lineer cebir → Fourier → ODE ve PDE → tensörler.

### Fizik
- **Tatilde ağırlık: EMT ve klasik mekanik.** Osman bu iki konuda sağlam bir altyapı kurmak istiyor (19 Aralık 2026); v1.0'ın konusu. Gelecek dönem kuantum mekaniği dersi alacağı için kuantum tarafına da yavaş yavaş girilir.
- **Klasik mekanik:** basit ve büyük açılı sarkaç, faz uzayı, çift sarkaç (kaos), Kepler. Kepler türetmesi türetme oynatıcısının örneklerinden biri (bkz. bölüm 4): 3B yörünge → açısal momentum vektörü sabit olduğu için hareket bir düzlemde → kutupsal koordinatlar, φ seçimi → dA = ½ r² dφ, taranan alan canlı boyanır → dA/dt = L/2m, eşit zamanda eşit alan. Etkin potansiyel grafiği yörüngeyle eş zamanlı.
- **Elektromanyetik teori:** sürükle-bırak yükler ile alan çizgileri ve eşpotansiyeller, Laplace çözücü (gevşetme yöntemi), görüntü yükleri, dipol, dielektrik. Matematik Tezgâhı'ndaki vektör alanı ve koordinat motorunu kullanır.
  - Örnek düzen (Osman beğendi, 25 Aralık 2026; cowawa videosu): her konu tek sahne, üstte formül, ortada döndürülebilir 3B nesne, altta canlı değer ve grafikte yürüyen nokta. İlk altı: sonlu çizgi yükü, yüklü disk, dolu yüklü küre, topraklanmış küre ve görüntü yükü, Poisson denklemi, iki katmanlı dielektrik. Sonda altısı tek haritada.
- **Özel görelilik:** hız kaydırıcılı Minkowski diyagramı, ikizler paradoksu, 3B ışık konisi.
- **Genel görelilik:** kara deliği kaydırıcılarla kontrol (kütle, dönme, uzaklık, eğim, fizik aç/kapa), **kara deliği fareyle sürükleme** (karar 4), Schwarzschild metriği, ışığın yörüngesi, etkin potansiyel, gömme diyagramları (Flamm paraboloidi), **solucan delikleri** (Morris–Thorne gömme diyagramı, solucan deliğinden bakış ışın izlemesi), uzun vadede Kerr geodezikleri. "Interstellar modu": filmdeki gibi Doppler parlaması kapalı; fiziksel mod: açık.
- **Kütleçekim dalgaları:** dalga geçerken halka şeklindeki parçacıkların + ve × polarizasyonuyla bükülmesi, ikili sistemin sarmalı ve "chirp" (frekans ve genlik artışı, sesli), LIGO interferometresinde kol boyu değişimi, gerçek açık veri (GWOSC) ile ilk olay.
- **Optik ve lazer (optik tezgâhı):** 3B, kullanıcı dostu, eğlenceli bir optik masa. Sahne baştan 3B: masaya üstten, yandan, masa hizasından, istenen her açıdan dönüp bakılır (Osman, 19 Aralık 2026). Örnek: lazer kavitesi videosu (bölüm 5) — aynalar, kazanç kristali, prizma; altında faz çemberi, zaman grafiği ve harmonik spektrumu, adımlar numaralı sekmelerde. Kaynaklar: farklı LED'ler (spektrum, bant genişliği), sürekli (CW) ve darbeli lazerler (çizgi genişliği, darbe enerjisi, tepe gücü), Gauss demeti. Elemanlar: ince/kalın mercek, ayna, prizma, ışın bölücü, kırınım ağı, fiber. Işın izleme (Snell ile tam), sapınçlar (aberasyon), girişim (Michelson). Lazer fiziği: nüfus terslenmesi (3 ve 4 seviyeli), dejenerelik, kazanç, eşik, rezonatör modları, eş fazlılık uzunluğu. Zemax kadar teknik değil; hesap önce paraksiyel, sonra tam ışın izleme, ama görünüm baştan 3B.
- **Atom ve kuantum** (kimyadan taşınan konular dahil): enerji seviyeleri, salma ve soğurma spektrumları (astronomi ve aurora ile bağlantı), gerçek dalga fonksiyonundan hesaplanmış orbital bulutları; dalga paketi, kuyu ve tünelleme, Bloch küresi, kübitler; uzun vadede kuantum çip tasarımına köprü.
  - Açılış fikri (Osman beğendi, 25 Aralık 2026): "Elektronlar yörüngede dönmez." Dönen nokta olasılık bulutuna dağılır. Bulut, tek tek konum ölçümleri birikerek oluşsun; orbitaller gerçek dalga fonksiyonundan.
- **Modern fizik ve parçacık fiziği:** temel parçacıklar, kim neyi ne zaman nasıl keşfetti (zaman çizelgesi), Standart Model'in 3B etkileşimli tablosu, Feynman diyagramları, açık sorular (karanlık madde, nötrino kütlesi, kütleçekim).
- Sorular ve Paradokslar: her dersten bir problem.

### Astronomi
- **Evren gezgini (Osman, 19 Aralık 2026):** Google Maps gibi kesintisiz yakınlaşılıp uzaklaşılan tek bir ortam: Güneş Sistemi → Orion Kolu → Samanyolu → Andromeda → galaksiler; kara delikler ve diğer nesneler içinde yerinde. Aşağıdaki maddeler bu gezginin durakları olur. Örnek: üç cisim videosu (bölüm 5) — yörüngeler üstte, aynı cisimlerin uzay-zamanda açtığı çukurlar altta.
  - Eğri uzay-zaman (Osman beğendi, 25 Aralık 2026): çukur ağı ve farklı yörüngelerde saat taşıyan gemiler. Yörüngedeki saat için dτ/dt = √(1 − 3GM/rc²); çukurun uzayın eğriliğini gösteren bir çizim olduğu yazılır.
- **Güneş Sistemi gezisi:** gerçek ölçek / görünür ölçek düğmesi (gerçek ölçekte gezegenlerin kaybolması başlı başına öğretici), gezegen ve Güneş katmanları, manyetik alanlar, gerçek yörünge verisiyle Kepler yasalarının kontrolü.
- **Komşu yıldızlar → Samanyolu → galaksiler → kozmik ağ → gözlemlenebilir evren → olası evrenler** (kozmoloji; spekülatif kısımlar etiketli).
- **Gökyüzü:** Ankara (ya da seçilen konum) ve tarih için gökyüzü, takımyıldızları, hangisi ne zaman nereden görünür; teleskopla gözlem planlayıcı.
- **Kuzey ışıkları:** güneş rüzgârı, manyetosfer, renklerin kaynağı (oksijen 557.7 nm yeşil, 630 nm kırmızı; azot mor-mavi). Aynı zamanda Gözlem dünyasının arka planı (perde perde dalgalanan ışık; v0.15'te 2B tuvalde yapıldı, WebGL gerekmedi).
- **Gözlemevleri ve araştırma kurumları:** dünya haritası üzerinde (LIGO, CERN, ALMA, TÜBİTAK Ulusal Gözlemevi, Doğu Anadolu Gözlemevi...).

### Elektronik
Öğretici bir dizi; Osman'ın verdiği sıra (19 Aralık 2026). Aşağıdakiler örnek; her basamak genişletilecek.
1. **Temeller:** pasif ve aktif bileşen farkı; LED'ler (tek renk, RGB, adreslenebilir, kızılötesi…), buzzer (aktif/pasif), direnç ve renk kodu; bunların farklı birleşimlerle nasıl kullanıldığı.
2. **Mikrodenetleyici temelleri:** 3V3, 5V, GND, GPIO, PWM, ADC, haberleşme (I2C, SPI, UART). Pratik projeler: dijital zar gibi.
3. **Çevre birimleri ve sensörler;** evde kullanılabilecek zekice, pratik projeler.
4. **Mikrodenetleyici aileleri:** Arduino, Teensy, ESP32, Pico…
5. **Yarı iletkenler ve analog:** MOSFET, transistör, pull-up / pull-down, RLC filtreler, op-amp'ler, entegreler (555 ile başlar; karar 5), sürücüler, motorlar, "evde kendi motorunu yap".
6. Datasheet okuma, pinler ve paketler, PCB.

Bu bölümün parçaları:
- **Bileşen görüntüleyici:** içi bilinen her şey için (sadece buzzer ve LED değil): dışarıdan görünüşü, yaklaşınca ya da kaydırınca kabuğun açılıp iç yapının ve yerleşimin görünmesi. Buzzer (piezo disk ya da bobin ve mıknatıs), LED (çip, ince tel, yansıtıcı çanak), direnç, kondansatör, motorlar, röle, trafo, entegrenin içindeki silikon parça… Elektroniğin dışında da kullanılır (roket motoru, teleskop). Modeller kodla ya da Osman'ın Blender'da yaptığı `.glb` dosyalarıyla.
- **3B sanal laboratuvar:** masa üstünde breadboard; kenardaki raftan parça seçilip yerleştirilir (op-amp, direnç, kondansatör…). Sinyal üreteci ve osiloskop gerçek ön panelleriyle: CH1/CH2 probları, volt/bölme, zaman/bölme, tetikleme düğmeleri; "gerçek bir şey kullanıyormuş gibi". EE281 devreleri hazır kurulu. Kalbi tarayıcıda çalışan bir devre çözücü (SPICE benzeri); doğruluğu Osman'ın LTspice'ta kurduğu devrelerin çıktılarıyla karşılaştıran testlerle sağlanır. İleride oyuna dönüşebilir: zamana karşı görevler, kısıtlı malzemeyle bir devreyi çalıştırmak.
- **KiCad görüntüleyici:** `.kicad_pcb` (sonra `.kicad_sch`) dosyası tarayıcıda yüklenir, dosya sunucuya gitmez. Kart 3B, katmanlar ayrı ayrı; bir pine ya da yola tıklayınca o ağın bütün bağlantıları parlar. Roket ve model uydu takımları kartlarını burada inceleyebilir. Osman KiCad kullanıyor; EasyEDA ve Gerber sonra.
- Örnek: LC filtresi videosu (bölüm 5) — devreye parça parça eklenen elemanlar, her adımda grafikte yeni renkli bir eğri.

### Bilgisayar (elektroniğin devamı)
İkilik sistem, mantık kapıları, işlemcinin içi, gömülü sistemler.

### Roket ve model uydu
- **Teorik roket bilimi:** Tsiolkovsky denklemi, lüleler, şok elmasları, yanma; kesilmiş roket motoru videosu (bölüm 5) tarzında, simülasyon ile gerçeği yan yana.
- **Takımlar için simülasyon ortamları:** Osman'ın yönetim kurulunda olduğu roket ve model uydu takımlarının deneme yapabileceği ortamlar; site güzel hal aldıkça.

### Projeler
Mevcut haliyle devam. Ek olarak **uçuş verisi yükleme** (karar 6): uçuş verisi dosyası tarayıcıda yüklenir ve sayfada çizilir; dosya sunucuya gitmez.

### Kimya (öncelik düşük)
Orbitaller, enerji seviyeleri ve spektrumlar Fizik > Atom ve kuantum'a taşındı; kimya bu sayfalara bağlantı verir.
- **Periyodik tablo, sıradan olmayan:** her elementte fotoğraf, keşif hikâyesi (kim, neden, hangi şartlarda), kullanım alanları ve gelecekte olası kullanımlar, elektron dizilimi; orbital ve spektrum için fizik sayfasına bağlantı.
- **Bağ tezgâhı:** 2–4 atom bırakılır; elektronegatiflik farkı ile iyonik/kovalent, Lewis yapısı, VSEPR ile 3B molekül geometrisi. Gerçek kuantum kimyası simülasyonu değil; kurallar + bilinen moleküller veritabanı. Bu sınır sayfada açıkça yazılır.

### Kadim Dünya
Sitenin tek aydınlık dünyası. Alt başlıklar:
- **Medeniyetler:** Göbeklitepe, Sümer, Mısır, Antik Hint, Yunan.
- **Metinler ve inançlar:** Tevrat, İncil, Enok Kitabı, mitolojiler (Sümer, Mısır, Yunan, Hint).
- **Gizemler:** Nefilim, düşmüş melekler ve benzeri anlatılar.
İlke: metin ne diyor (ana kaynak), tarihsel bağlam, akademik görüşler, spekülatif yorumlar ayrı etiketle. Görünüm: yeşil, sıcak, günışığı, tapınak ve taş dokuları; kendi çizimimiz ya da açık lisanslı fotoğraflar.

### Kuran (ayrı bölüm)
- Sure sure ilerleme; her ayette Arapça metin, meal, tarihsel bağlam (nüzul ortamı), tefsirlerde kim ne demiş. Ana kaynak her zaman Kuran'ın kendisi.
- Kelime katmanı: Arapça kelime, kökü, kökün diğer anlamları, aynı kökün başka ayetlerde kullanımı; dikkat çekici okumalar "yorum" etiketiyle.
- Metin ve meal kaynakları açık lisanslı olacak (bkz. bölüm 6).
- **Ambiyans müziği varsayılan olarak açık.** Bir anahtarla kapanır; parça seçiciyle değiştirilir (rüzgâr, gece, …). Seçim tarayıcıda saklanır. Teknik not: tarayıcılar sesin kendiliğinden başlamasını engellediği için müzik sayfadaki ilk tıklama ya da tuş basımıyla başlar; anahtar baştan "açık" görünür.

### Kütüphane
3B raflar; her kitap bir sırt (kapak görseli yerine kendi tasarladığımız sırt: başlık, yazar, renk). Kitaba tıklayınca notlar ve özetler. Schutz özetleri buraya taşınır. Frontmatter: yazar, durum (okunuyor/okundu/sırada), raf.

### Galeri (ileride)
Kendi çektiğin doğa ve gökyüzü fotoğrafları. Fotoğraf bilgileri (lens, pozlama, ISO) dosyanın kendisinden otomatik okunur; görüntüler otomatik küçültülür.

### Günlük Düşünce
Her gün siteye girince bir düşünme sorusu: "Bu neden böyle olabilir?", Fermi tahmini, gözlem sorusu, mantık, tarih, etik. Gizli "bir düşünme yolu" ipucu; cevabını yazabileceğin ve tarayıcında saklanan bir kutu. Haftada bir daha zor soru.
- Sorular **statik havuzdan** tarihe göre seçilir. Havuzu partiler halinde Claude yazar.
- **"Claude'da tartış" düğmesi:** soruyu ve yazdığın cevabı hazır bir mesaj olarak Claude'a taşır (yeni sohbet, mesaj kutusu dolu gelir; gönderme kararı sende). Bağlantı yöntemi o aşamada denenir; çalışmazsa yedek yol: mesaj panoya kopyalanır ve Claude açılır.
- Ücretli API şimdilik yok.

### Sorular ve Paradokslar, Hakkımda
Mevcut haliyle devam.

### Onaylanan ek bölümler
- **Zaman:** zamanın doğası üzerine kesişen bir yol: özel ve genel görelilikte zaman, entropi ve zamanın oku, saatler, nedensellik. Fizik, felsefe ve kütüphaneden sayfaları bir araya getiren bir "rota" sayfası.
- **Laboratuvarda kara delik (analog kütleçekim):** su dalgalarında, akışkanlarda ve Bose–Einstein yoğuşmalarında ufuk analogları, laboratuvarda Hawking ışıması deneyleri.
- **Filmlerdeki ve dizilerdeki fizik:** Interstellar (Gargantua, zaman genişlemesi, solucan deliği), Dark (zaman döngüleri, nedensellik paradoksları), The Man from Earth (tarih ve inançlarla da bağlantılı).

### Öneri olarak duran
- **Keşif:** gönüllü bilim projeleri (asteroit arama, galaksi sınıflandırma) ve keşfetme heyecanı üzerine. Henüz onaylanmadı.

---

## 4. Ortak bileşenler

- **Simülasyon kütüphanesi** (`src/scripts/sim/`): döngü ve görünürlük yönetimi, ODE çözücüler, grafik, birim biçimleyici, sürükleme, ses.
- **Türetme oynatıcısı** (`<Turetme>`): genel bir bileşen; her türetmede kullanılır. Bir türetmenin her adımı = denklem (KaTeX) + açıklama + görselin o adımdaki hali. İleri/geri ile adım adım; görsel adımla birlikte değişir. Görsel 2B ya da **3B** olabilir (3B sahne motoruyla; kamera adımlar arasında yumuşak geçer, nesneler belirir ya da kaybolur). Kepler bunun örneklerinden sadece biri; koordinat sistemlerindeki hacim elemanı, integral kütüphanesindeki türetmeler, EMT ve GG türetmeleri aynı bileşeni kullanır.
- **Anlatı oynatıcısı (v0.11):** numaralı adımlardan oluşan sahneler; her adımda tek değişiklik ve tek cümle, ileri/geri ya da kendiliğinden oynar. Formülün bir parçası ile sahnedeki karşılığı aynı renkte ve birbirini vurgular. Dikey (9:16) videoya da çıkarılabilir: sitedeki sahneler Instagram gönderisi ve reels olur. Türetme oynatıcısı bunun bir türü.
- **"Neden böyle?" bölümü:** türetmeleri ve uzun açıklamaları saklayan katlanabilir bölüm; sayfa açılınca kapalı gelir, türetme oynatıcısı içine konabilir.
- **Araç kabuğu:** Matematik Tezgâhı araçlarını sayfadan bağımsız kılan çerçeve: her aracın kendi adresi, tam ekran düğmesi, kendi girdisini yazma kutusu ve hazır örnek seçicisi. Ders sayfası aracı ayarlarıyla gömer.
- **Etiketli görsel** (`<Etiketli>`): 3B sahnede bir noktaya bağlı çizgiyle denklem ya da açıklama etiketi (ilham görsellerindeki gibi: ISCO çizgisi, sıcaklık profili).
- **Kod ve görüntü yan yana:** bir shader ya da simülasyonun kodunu görüntüsüyle birlikte gösteren bileşen; kodda bir satıra gelince görüntüde etkisi vurgulanır.
- **3B sahne motoru:** WebGL sahneler (kara delik, aurora, tapınak, Matematik Tezgâhı araçları, türetme oynatıcısı) için ortak motor; Three.js sadece gereken sayfada yüklenir.
- **Matematik motoru:** ifade ayrıştırıcı (yazılan fonksiyonu güvenli şekilde hesaplar), vektör ve matris işlemleri; Matematik Tezgâhı ve fizik simülasyonları ortak kullanır.
- **"Bu nerede çıkar" bağlantıları:** araç ↔ sayfa bağlantılarını frontmatter'dan üreten ortak kutu.
- **Ses ve müzik:** dünya başına isteğe bağlı ambiyans. Varsayılan kapalı; **Kuran'da varsayılan açık** (bkz. Kuran). Ses ilk etkileşimle başlar; telifsiz parçalar. Osman (19 Aralık 2026): "telifsiz, gizemli, matematik ve fizik, özellikle uzay gibi arkadan ambiyans"; 9:16 videolarda da olsun. İlk ambiyans tarayıcıda kodla üretilir (Web Audio; dosya ve telif yok), v0.12'de. v0.13'te bütün siteye ses havaları ve dünya başına karışık çalma listesi (Osman: "sırayla, random"; her hava 4–6 dk, yumuşak geçiş). **Kadim Dünya (Osman'ın önerisi, 19 Aralık):** mistik, eski zamanı hatırlatan sesler — akan su ve uzak şelale, çöl rüzgârı ve kum (Mısır), taş tapınak yankısı ve damlalar, gece ve ateş; doğa sesleri kodla yapay kalırsa CC0 lisanslı gerçek kayıtlar. **Kuran:** daha sufi bir hava — ney, uzun zemin tonu, seyrek bendir; makamlar (Hicaz, Uşşak, Saba); kıraat kaydı arka plan sesi olarak kullanılmaz (çoğu telifli, ve arka plan müziği olarak uygun düşmez); gerçek bir ney kaydı bulunursa o.
- **Sürüm etiketi ve Güncellemeler sayfası** (bkz. bölüm 2).

---

## 5. Görsel dil ve ilham

Osman'ın beğendiği görseller (12 Aralık 2026):
1. **Gargantua yeniden yorumları:** diske neredeyse tam kenardan bakış, merceklenen disk deliğin üstünde kemer gibi; tek renk mavi palet; diskte yörünge yönünde uzanan ince, lifli çizgiler. Bizim diskin gürültü dokusundan çok daha zarif. Hedef: lifli, yörünge yönünde uzamış disk dokusu.
2. **Solucan deliği shader'ı, kod yanında:** solucan deliğinin içinden başka bir gökyüzü görünüyor; solda görüntüyü üreten kod. Hedef: kod–görüntü yan yana bileşeni, GG'de solucan deliği sayfası.
3. **Kerr kara deliği, denklem etiketli:** ISCO formülü, disk sıcaklık profili, kara cisim ışıması ve renk dönüşüm matrisi, çizgilerle görüntüye bağlı. Hedef: etiketli görsel bileşeni; disk renklerini kara cisim sıcaklığından hesaplamak.
4. **Morris–Thorne gömme diyagramı:** siyah üstüne beyaz tel ızgara, yanında metrik. Hedef: GG'de gömme diyagramları için sade tel ızgara stili.
5. **Kenardan ince disk, turuncu, yörünge çizgisi ve denklemler:** minimal, siyah zemin. Hedef: aynı etiket dili.

Osman'ın gönderdiği videolar (19 Aralık 2026; "bu tarza yakın görsel estetik, gerçekten hoş duran ve işe yarayan kullanışlı şeyler"):
6. **Geometry of Mathematics (çok değişkenli kalkülüs gezgini):** solda yükseklik renkli, tel kafesli yüzey; sağda düzenli kontrol paneli. Bizim alan tezgâhının yaptığı işin güzel hali.
7. **Determinant 3B:** matris üstte, birim küp ortada paralelyüze dönüşüyor, altta "Volume = 2.0 u³" ve tek satır açıklama; sütun renkleri oklarla aynı.
8. **Küresel integral:** formülün bir parçası kutuya alınınca sahnede o eleman beliriyor; dρ → dφ → dθ ile eleman → dilim → yarım küre.
9. **LC filtresi:** ① AC ② diyot ③ bobin ④ kondansatör; her adımda devreye tek parça, grafikte yeni renkli eğri, eskiler soluk kalıyor.
10. **4rchive.md kalkülüs serisi (Claude ile yapılmış):** kısmi türev, Lagrange, küresel integral, diverjans; koyu kırmızı-mor zemin, magenta-turuncu yüzeyler, nesnenin çevresinde pusula halkaları, "A ball of *curved bricks*" gibi iki yazı tipli başlık, altta canlı sayılı küçük HUD kutuları.
11. **Üç cisim problemi:** yörüngeler üstte, uzay-zaman çukurları altta, canlı hızlar.
12. **Kesilmiş roket motoru:** simülasyon üstte, gerçek test çekimi altta, aynı anlar.
13. **Helyum:** aynı element sahnede süperakışkan, plazma, atom. Foto-gerçekçi render; tarayıcıda hedef değil, alınacak şey "ortada tek obje, altında seçici" düzeni.
14. **Siklotron:** sahne üstte, formüller altta adım adım, önemli olanlar sarı kutuda; üç parçacığın yarışı.
15. **Ampère yasası:** halkanın sınırladığı yüzey yarım küreye, sonra diske dönüşüyor; formül renkleri sahneyle eşleşik.
16. **Elektrik hatları (HVDC):** sinematik hikâye, büyük sayılarla anlatım.
17. **Optik kavite (lazer):** optik masa, titreşen ışık, altta paneller, numaralı adım sekmeleri.

Bu videolardan çıkan kurallar v0.11 · Görsel dil'de sitenin ortak parçalarına çevrilir: sahne ekranın çoğunu kaplar ve ortada tek ana obje durur; formül ile sahne aynı renkle eşleşir; numaralı adımlarla anlatı; canlı sayılar küçük HUD kutularında; az ama canlı renk, ince çizgiler, yarı saydam dolgular, yumuşak geçişler; her dünyanın kendi renk atmosferi; başlıkta kalın sans ile eğik serif. Osman sinematik görüntüleri çok seviyor.

**Logo ve Instagram:** LISA sunumunun kapak çizimi (altın sarısı dalga halkaları, kesikli üçgen, üç uydu) logonun çıkış noktası; bize özgü bir şeye çevrilecek. Logo ileride açılacak Instagram hesabının da kimliği: daire kırpmada çalışmalı; gönderi ve reels için ortak kapak düzeni, yazı tipi ve renkler.

Ortak çizgi: siyah zemin, ışığın kendisi parlak, sade tipografi, denklemler görüntünün parçası. Yeni ilham görselleri geldikçe bu listeye bir satırlık tarifle eklenir (görselin kendisi proje dosyalarına konmaz).

---

## 6. Kaynak ve lisans ilkeleri

- Fotoğraflar: kendi fotoğrafların ya da açık lisanslı kaynaklar (Wikimedia Commons vb.), kaynak ve lisans sayfada yazılır.
- Kitap kapakları, datasheet görselleri, kitap sayfaları kopyalanmaz; kendi tasarımımız ya da resmi kaynağa bağlantı.
- Kuran metni ve mealler: açık lisanslı metinler (lisans koşullarına uyarak) ya da Osman'ın kendi çevirisi; modern meallerin çoğu telifli, kullanmadan önce kontrol.
- Ambiyans müzikleri: telifsiz ya da açık lisanslı parçalar, lisansı sayfada yazılır.
- Veri setleri (yıldız katalogları, periyodik tablo verileri, kütleçekim dalgası verileri): açık lisanslı olanlar, lisansı kontrol edilerek.
- Spekülatif içerik (antik gizemler, olası evrenler) "yorum" ya da "spekülasyon" etiketiyle ayrılır.

---

## 7. Geliştirme planı PDF'indeki 9 kararın sonucu

1. Süpernova kalıntısı (açık mod sahnesi): **iptal.** Açık mod da kaldırıldı.
2. Gerek görülmedi.
3. Gerek görülmedi.
4. Kara deliği sürükleme: **evet.**
5. Entegreler dersi 555 ile: **evet.**
6. Uçuş verisi yükleme: **evet.**
7. Aşama sırası: bu dosyadaki yeni yol haritası (bölüm 8).
8. Yayın: **Vercel ile devam.** GitHub Pages iş akışı silinir.
9. Ayrı yedek: **gerek yok**, kod GitHub'da.

---

## 8. Yol haritası

Katman 1 · Temel (v0.2 → v1.0.0)
- **v0.2 · Altyapı** — tamamlandı.
- **v0.3 · Matematik Tezgâhı I – Koordinat sistemleri** — tamamlandı.
- **v0.4 · Matematik Tezgâhı II – Alan tezgâhı:** skaler ve vektör alanı yazma (kartezyen/silindirik/küresel değişkenlerle), eş-değer yüzeyler ve kontur, gradyan okları, 3B ok ızgarası, akan parçacıklar (div), dönen çarklar (curl), sürüklenebilir P'de grad/div/curl değerleri, diverjans kutusunu P'ye taşıma, hazır örnekler. Aynı aşamada araç kabuğu ve "Neden böyle?" bileşeni; v0.3 sayfaları temel ilkeye göre düzenlenir, grad-div-curl sayfası alan tezgâhını gömer.
- **v0.5 · Kara delik:** ana sayfadaki kara deliğin yenilenmesi. Kara delik koyu zeminde, özellikle halesiyle iyi durmuyor (Claude söyledi, Osman onayladı). Haleyi yapay parlatan terim kalkar, halka sadece ışın izlemeden gelir; disk lifli, yörünge yönünde uzamış dokuyla ve kara cisim renkleriyle yenilenir (bölüm 5'teki ilhamlar); kara delik fareyle döndürülür. Ana sayfanın ilk görünen şeyi olduğu için Katman 2'den öne alındı (12 Aralık 2026). Plan: `docs/planlar/v0.5-kara-delik.md`.
- **v0.6 · Matematik Tezgâhı III – İntegraller:** integral tezgâhı (`/tezgah/integral`) + sık kullanılan integraller kütüphanesi (ilk parti, 8 kayıt) + iki ders sayfası. Plan: `docs/planlar/v0.6-integraller.md`.
- **v0.7 · Matematik Tezgâhı IV – Alan integralleri:** çizgi ve yüzey integralleri, Stokes ve diverjans teoreminin görsel hali; alan tezgâhının üstüne kurulur. v0.6 planında ayrı aşama olarak önerildi, Osman onayladı (12 Aralık 2026).
- **v0.8 · Matematik Tezgâhı V – Fonksiyon çizici:** 2B grafik, limit, türev, Taylor, Riemann.
- **v0.9 · Matematik Tezgâhı VI – Karmaşık düzlem ve seriler:** karmaşık düzlem aracı (sayılar, Euler, dönüşüm, renkli alan), seriler aracı (sayı serileri, kuvvet serileri ve yakınsama diski), fonksiyon çiziciye parametrik ve kutupsal eğriler. Eski "Ek araçlar" ikiye bölündü (Claude önerdi, Osman onayladı, 13 Aralık 2026). Plan: `docs/planlar/v0.9-karmasik-seriler.md`.
- **v0.10 · Matematik Tezgâhı VII – Fourier, matris ve Lagrange:** Fourier serisi ve sinyalin sinüslere ayrılması, matris hesap makinesi ve dönüşümlerin görsel hali (özvektörler), Lagrange çarpanları (alan tezgâhının üstünde).
- **v0.11 · Görsel dil I:** 19 Aralık videolarından çıkan görsel kurallar, logo (yön 2 · Uzaylı imzası), Matematik Tezgâhı'nda üç renk havası arasında anahtar, anlatı oynatıcısı (9:16 kayıtla), formül–sahne renk bağı, HUD kutuları, ortak 3B stil, araç sayfası düzeni, menünün tek başlıkta birleşmesi; alan, matris ve integral tezgâhının yeni dile taşınması; üç anlatı. Claude önerdi, Osman kabul etti (19 Aralık 2026). Plan: `docs/planlar/v0.11-gorsel-dil.md`, kurallar: `docs/gorsel-dil.md`.
- **v0.12 · Anlaşılırlık ve fizik:** her araca "İlk adım", matrisin baştan anlaşılır hale gelmesi, integral tezgâhına fizik modu, yuvarlanma yarışı ve Monte Carlo; hatalar ve varsayılan palet (derin uzay). Osman'ın v0.11 denemesinden sonra (19 Aralık 2026). Plan: `docs/planlar/v0.12-anlasilirlik.md`.
- **v0.13 · Ses, matris ve keşif:** ses sayfalar arasında kesilmesin (sayfa geçişi), ses havaları (derin uzay, karanlık — Osman'ın en sevdiği dizi *Dark*'ın havasından esinlenen —, kristal, darbe, ilham; Matematik Tezgâhı'nda karışık çalma listesi), matriste ters, devrik ve özdeğer–özvektör adım adım, yuvarlanma yarışı integral tezgâhında görünür bir sekme. Osman'ın v0.12 geri bildirimi (19 Aralık 2026). Plan: `docs/planlar/v0.13-ses-matris-gorsel.md`.
- **v0.14 · Görsel dil II:** kalan yedi araç, ana sayfa, 9:16 kaydın sinematikleşmesi (v0.13 planının onay noktası 1'e bağlı).
- **v0.15 · Günlük Düşünce:** ilk 60 soru + "Claude'da tartış" düğmesi; Gözlem dünyası aurora sahnesiyle açıldı. Tamamlandı (22 Aralık 2026).
- **v1.0.0 · EMT ve klasik mekanik:** Kepler türetmesi ve EMT alan çizgileriyle başlar (EMT alan tezgâhının motorunu kullanır); Osman tatilde bu iki konuda sağlam bir altyapı istiyor, gerekirse iki aşamaya bölünür. Bu aşama bitince Katman 1 tamam.

Katman 2 · Büyüme (v1.x)
- GG kontrol sayfası, gömme diyagramları, solucan deliği.
- **Elektronik dizisi** (bölüm 3'teki sıra): bileşen görüntüleyici, temeller, mikrodenetleyiciler, sensörler, aileler, yarı iletkenler ve analog; 3B sanal laboratuvar ve devre çözücü (LTspice ile doğrulanır); KiCad görüntüleyici. Projeler'de uçuş verisi yükleme.
- Bilgisayar: ikilik sistem, mantık kapıları, gömülü sistemler.
- Optik tezgâhı (baştan 3B).
- Astronomi: evren gezgininin ilk durağı, Güneş Sistemi.
- Roket: teorik roket bilimi; takımlar için simülasyon ortamları.
- Kuantum: gelecek dönemki derse paralel ilk sayfalar.
- Kütüphane ve Kadim Dünya iskeleti (Kadim Dünya'nın aydınlık sahnesi dahil).

Katman 3 · Uzun vade
Kütleçekim dalgaları, Atom ve kuantum (orbitaller, enerji seviyeleri, spektrumlar dahil), Standart Model, Kuran bölümü (varsayılan açık ambiyans), Galeri, Kerr geodezikleri, aurora ve gökyüzü, Zaman, Laboratuvarda kara delik, Filmlerdeki fizik, Kimya ve periyodik tablo (öncelik düşük).

Sıra esnektir; her aşamanın başında bu dosyaya bakılarak karar verilir.
