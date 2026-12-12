# Durum

Son güncelleme: 12 Aralık 2026 (v0.5 · Kara delik sohbeti).

## Sürüm
v0.5.0 (`v0.5-kara-delik` dalında, PR bekliyor). Yayında v0.4.1. Git etiketleri: `v0.2.0` → `dd0f3ff`, `v0.3.0` → `d0e99f3`, `v0.4.0` → `22f3166`, `v0.4.1` → `7e8e6df`. Dal adları sürüm etiketleriyle aynı olmasın (ör. `v0.5-kara-delik`), yoksa Release sırasında etiket yanlış commit'e gidebilir. `v0.1.0` için etiket konmadı, bilerek atlandı.

## Şu an yayında olan
- Kod: https://github.com/ozerosman/aliensite
- Yayın: Vercel, https://aliensite.vercel.app/ (main'e her push'ta otomatik).
- Yayında v0.4.1 var (PR #4, `7e8e6df`). v0.5.0, PR birleşince yayına çıkar.
- İçerik: ana sayfada WebGL kara delik ve yıldız alanı, yörüngede üç istasyon (Fizik, Elektronik, Matematik Tezgâhı); Fizik ve Elektronik liste sayfaları; basit sarkaç; ütüyle PCB proje yazısı; Matematik Tezgâhı › Koordinat Sistemleri (5 sayfa, yeni kalıpta); Araçlar (`/tezgah/`: Alan tezgâhı, Koordinat aracı); Hakkımda; Güncellemeler (v0.1.0–v0.4.1); 5 MDX şablonu.
- Site tek temalı, koyu. Köşede (HUD sol alt) sürüm etiketi; tıklayınca Güncellemeler.
- Yalnız yerelde (`npm run dev`) görünen: Kadim Dünya bölümü, aydınlık palet deneme sayfası ve kara delik deneme sayfası (`/deneme/kara-delik`).

## v0.5'te yapılanlar
1. **Hale:** Ana sayfadaki kalın beyaz-mavi halenin asıl kaynağı elle eklenen halka terimi değil, gökyüzündeki parlak bir kaynağın kameranın tam karşısında, deliğin arkasında durmasıydı (Einstein halkası). Bunu aşama başında iki terimi tek tek kapatarak gördük; Osman'ın onayıyla kaynak ~25° yana kaydı (`gokyuzu` içinde ilk `kaynak`). Elle eklenen foton halkası terimi de kaldırıldı.
2. **Işın yolu:** `kara-delik.js` artık her ışını kendi düzleminde, Binet denklemiyle (u'' = −u + 1.5u², r_s = 1) sabit φ adımında RK4 ile çözüyor (masaüstü adım 0.04, en fazla 400; telefon 0.07, 220). Disk geçişleri φ_c + kπ'de, u Hermite ara değeriyle. Foton halkası ince ve kendiliğinden.
3. **Renk:** `src/scripts/kara-delik-renk.js` (saf hesap): Planck × CIE 1931 (Wyman yaklaşımı) → doğrusal sRGB ve parlaklık; 256'lık tablo shader'a doku olarak gidiyor. Disk sıcaklığı T ∝ r^(−3/4)(1 − √(r_iç/r))^(1/4), en sıcak yer 49/36 r_iç. g = √(1 − 3/(2r)) / (1 − Ω L_y) (dairesel yörünge için tam); tabloya g·T ile bakılıyor. Ton eşleme ACES yaklaşımı.
4. **Doku:** üç doku (`lif`, `bant`, `karma`); Osman `lif`'i seçti. Sıcaklık seçeneklerinden (4500, 6500, 11000 K) Osman karar veremedi, Claude 6500 K'yi önerdi ve öyle kaldı (`sicaklik` parametresi).
5. **Zemin:** tuval gökyüzünü sadece ışığın belirgin büküldüğü yerde (sapma ≈ 0.22–0.75 rad) çiziyor, gerisinde sayfanın yıldız alanı görünüyor; eski kenar soldurması kalktı. Osman'ın önerisiyle deliğin çevresine hafif violet eklendi: motorun bulutsusu violete çekildi, `.sahne`'nin arkasında violet ışıma var.
6. **Sürükleme:** `<KaraDelik surukleAlani="#giris">` (Sahne.astro). Boş yerde sürükleyince azimut (0.35°/px) ve eğim (0.25°/px, 3°–177°); bırakınca 0.35 s bekleyip ~0.55 s zaman sabitiyle varsayılan açıya dönüyor. Bağlantı, düğme, paragraf üstünde başlamıyor. Telefonda `touch-action: pan-y`: yatay sürükleme döndürüyor, dikey sayfayı kaydırıyor. Gökyüzünün fareyle kayması kalktı. Ana sayfadaki istasyon yörüngesi `kamera()` ile eğim ve azimutu izliyor.
7. **Yeni parametreler:** `sicaklik`, `doku`, `renk` ('fiziksel' | 'mavi'), `sinematik`; motor `surukle`, `birak`, `kamera` döndürüyor.
8. **Deneme sayfası** `src/pages/deneme/[sayfa].astro`: yayın derlemesinde üretilmiyor; bütün parametreler kaydırıcıyla, başlangıç değerleri adresten (`?doku=bant&sicaklik=4500`).
9. WebGL yoksa gösterilen `public/kara-delik.webp` yeni motordan.
10. Testler: `tests/kara-delik.test.ts` (4 test). `npm test` 38/38, `npm run check` 0 hata 0 uyarı, `npm run build` temiz (deneme sayfası derlemede yok).
11. Kontrol (SwiftShader): ana sayfa 1440 × 900 ve 390 px telefon, sürükleme ve geri dönüş, metin üstünden sürüklemenin başlamaması, tekerlekle kaydırma; konsolda hata yok.

## v0.4.1'de yapılanlar (Merkez)
- Alan tezgâhında sistem değiştirme: vektör alanında sistem değişince alan aynı kalıyor, bileşenler yeni sistemin birim vektörlerine çevrilip kutulara yazılıyor (`alan.ts` → `sistemDegistir`; birim vektör iç çarpım tablosu, tek satır vektörü de bölüyor; sonuç 0, ±1, bir koordinat ya da eski bileşenlerden birine sayısal olarak eşitse sade haliyle). Yazım hatası varsa çevirmeden sadece sistem değişiyor. Yardım metni (`araclar/alan.mdx`) buna göre. İki yeni test; `npm test` 34/34, `npm run check` 0 hata, `npm run build` temiz.

## v0.4'te yapılanlar
1. **Alan hesabı** `src/scripts/tezgah/alan.ts` (saf hesap): `alanDerle` kutulardaki ifadeleri matematik motoruyla derliyor (değişkenler x, y, z, s, r, θ, φ; phi/theta eşleri; hangi sistem seçilirse seçilsin hepsi kullanılabiliyor), vektör bileşenlerini seçili sistemin birim vektörlerinden kartezyene çeviriyor; boş vektör kutusu 0; ilk kutuda tek satır vektör (`[-y, x, 0]`, diğerleri boşsa). Hatalar kutu numarası ve MatHata yeriyle. `noktada`: 5 noktalı merkezi farkla değer, grad, Laplasyen (skaler), div, curl (vektör); iki adım boyuyla karşılaştırıp tutmuyorsa "tekil" diyor. `ucSistemde`: her sistemin kendi eğri koordinat formülüyle (koordinat.ts). `kutuAkisi`: P'de seçili sistemin kutusu (kenarlar ≈ d), her yüzden akı Gauss–Legendre 6×6, hacim ∭h1h2h3; `kutuSiniri` kutunun eksene/merkeze değmeyeceği en büyük boy. `halkaDolasimi`: n'ye dik halkada yamuk kuralı. Izgara örnekleme ve üç doğrusal ara değer (parçacıklar için), yüzdelik. `ORNEKLER`: 5 vektör, 4 skaler alan.
2. **Izgarada yürüme** `src/scripts/tezgah/yuruyus.ts`: konturlar (karelerde yürüme, eyer durumu ortalamayla), eş-değer yüzey (dörtyüzlülerde yürüme; büyük tablo yok, üçgen yönleri tutarlı).
3. **3B motor** `src/scripts/sahne3b/alan3b.ts`: `okIzgarasi` (InstancedMesh, tek çizim çağrısı), `cizgiParcalari`, `dokuluDuzlem` (renk haritası), `ucgenYuzey`, `parcaciklar` (baş-kuyruk çizgileri), `cark`.
4. **Alan tezgâhı** `<AlanTezgahi>` + `src/scripts/tezgah/alanTezgahi.ts`. Mod (skaler/vektör), sistem, ifade kutuları (hata kutunun altında ^^^ ile), KaTeX önizleme. Skaler katmanlar: renk haritası (renkler yüzdeliğe göre, 1/r gibi alanlarda da okunur), kontur (9 yüzdelik seviye), gradyan okları (düzlemdeki bileşen), eş-değer yüzeyler (34³ ızgara, seviye ve 1–3 yüzey). Kesit: konum, eğim, yön kaydırıcıları. Vektör katmanlar: ok ızgarası (yoğunluk 4–11, ok boyu, ölçek Otomatik/Doğrusal/Logaritmik), parçacıklar (masaüstü 2600, telefon 700; RK4 sim kütüphanesinden; hız F/medyan|F|; div > 0 hücrelerden diverjansla orantılı doğuyor, div < 0'da orantılı olasılıkla kayboluyor), çarklar (P'nin yüksekliğindeki 3×3 + P'de bir çark; ω = ½|curl|, parçacıklarla aynı zaman ölçeğinde). Diverjans kutusu (yüzler akı işaretine göre turuncu/mor, opaklık büyüklüğe göre; yüz adları r⁺, θ⁻…; panelde altı akı, akı/hacim, div ve boy küçüldükçe grafik). Dolaşım halkası (n̂: seçili sistemin üç birim vektörü ya da curl yönü; halka üstünde yön okları; grafik). P paneli seçili sistemde; eksendeyse kartezyende yazıp uyarıyor. "Üç sistemde göster" tablosu. "Düzleme bak": P z = 0, kamera yukarıdan, oklar tek kat, parçacıklar düzlemde. Akış döngüsü sadece görünürken ve gerektiğinde çalışıyor; animasyonlar kapalıysa akış duraklı başlıyor ("Akışı başlat").
5. **Araç kabuğu** `<Arac>` (`src/components/tezgah/Arac.astro` + `src/scripts/tezgah/kabuk.ts`): ad, "ornek" yuvası, "Tek başına aç" (gömülüyken) ya da "Bağlantıyı kopyala" (kendi sayfasında), tam ekran (Fullscreen API; yoksa sayfayı kaplayan görünüm, Esc ile çıkış), altta aracın frontmatter'ından "Bu nerede çıkar". Araçlar sahne yüksekliğini `--sahne-yukseklik`'ten alıyor.
6. **Adres durumu** (onay noktası 1): araç kendi sayfasındayken girdi adrese yazılıyor (alan: `mod, sistem, f | F1 F2 F3, katman, P, kilit`; koordinat: `P, katman, sistem, kilit`), sayfa açılınca okunuyor. Ders sayfasına gömülü araç sayfanın adresine dokunmuyor (aynı sayfada başka araç ve türetme adresleri var); onun yerine "Tek başına aç" bağlantısı o anki girdiyle güncelleniyor.
7. **Araçlar koleksiyonu** `src/content/araclar/` (`alan.mdx`, `koordinat.mdx`; şema: baslik, aciklama, ilgili, sira) ve sayfalar `/tezgah/` (liste) ile `/tezgah/[arac]/` (dosyanın gövdesi: araç + kısa kullanım metni). `icerik` koleksiyonu `araclar/` klasörünü dışarıda bırakıyor. Menüye ve ana sayfa sektörlerine "Araçlar" (`ekSayfalar`).
8. **"Neden böyle?"** `<NedenBoyle baslik>`: `<details>` (JS'siz de çalışıyor). `src/scripts/yakinda.ts`: öğe ekrana yaklaşınca VE kapalı bir bölümün içinde değilse yükle; Turetme, KoordinatAraci, AlanTezgahi bunu kullanıyor. Adres bir türetme adımını gösteriyorsa bölüm kendiliğinden açılıyor.
9. **Koordinat aracı** kabuğa geçti, `/tezgah/koordinat`'ta tek başına açılıyor; yeni "Hacim elemanı" katmanı (P'de her sistemin kutusu, kenar adları dx…, ds · s dφ · dz, dr · r dθ · r sinθ dφ).
10. **Ders sayfaları** yeni kalıpta: araç üstte, 3–5 cümle ve gerekli formüller/tablolar, eski metin ve türetmeler silinmeden "Neden böyle?" bölümlerine taşındı. Üç sistem: üç sistemli araç üstte, kutupsal (kilitli) araç kutupsal bölümünün içinde. Birim vektörler: küresel birim vektör + yüzey aracı üstte. Hacim elemanı sayfaları: hacim katmanı açık koordinat aracı. grad-div-curl: alan tezgâhı (dönen alan, ok + parçacık + diverjans kutusu + renk/kontur), genel formüller, h tablosu, formül sekmeleri görünür; "Aynı alan üç sistemde" notu tezgâhın "Üç sistemde göster" düğmesine yönlendiriyor.
11. **Kaldırılan** (onay noktası 2): `<AlanKarsilastir>` ve `alanlar.ts`; testi `alan.test.ts`'teki "üç sistemde" testine geçti.
12. **Matematik motoru**: `derle(..., { esler })` değişken eşleri; yazım önerisi eşleri de biliyor.
13. **Testler**: `tests/alan.test.ts` (13 test: derleme ve hatalar, tek satır vektör, sistem çevirisi, nokta yük/dönen alan/düz tel/konum vektörü, skaler grad ve Laplasyen, üç sistem tutarlılığı, kutu akısı → div üç sistemde, küresel kutu hacmi, halka → curl·n, ızgara ara değeri, kontur ve eş-değer yüzey). `npm test`: 32 test geçiyor. `npm run check`: 0 hata, 0 uyarı. `npm run build` temiz.
14. **Kontrol**: tarayıcıda (SwiftShader) alan tezgâhı masaüstünde vektör (kutu + halka, küresel bileşenler) ve skaler (renk, kontur, gradyan, eş-değer, eğik kesit) halleriyle, 390 px telefon genişliğinde (yatay taşma yok), grad-div-curl sayfası ve içindeki "Neden böyle?" türetmesi (açılınca yükleniyor), küresel hacim sayfasındaki hacim katmanı açılıp bakıldı; konsolda hata yok.

## Bilinen sorunlar ve notlar
- Bütün türevler ve integraller sayısal; sonuçlar kesin değerden 5.–6. basamakta ayrılabiliyor, araçta yazıyor.
- Parçacıklar 23³ ızgaradan ara değerle akıyor; tekil alanlarda (r̂/r² merkezinin yanında) hız kırpılıyor, akış orada yaklaşık. Doğma/kaybolma için diverjans ızgara farklarıyla (kaba) hesaplanıyor; nokta yükte merkez komşusu hücreler "kaynak" görünüyor, bu da fiziğe uygun.
- Kesitte gradyan oklarının sadece düzlemdeki bileşeni çiziliyor (konturlara dik görünsün diye).
- Atölye, Kütüphane ve Gözlem şimdilik `koyu` paletini kullanıyor; kendi paletleri ve sahneleri kendi aşamalarında.
- Kara delikte `donme` parametresi hâlâ sadece diskin iç kenarını değiştiriyor; ışık yolları Schwarzschild (Kerr geodezikleri Katman 3). Telefonda düşük kalitede disk biraz taneli görünüyor. Performans gerçek GPU'da ölçülmedi (burada sadece yazılım çizici var); kareler yavaşsa otomatik kalite çözünürlüğü düşürüyor.
- 3B parça (Three.js + KaTeX) yaklaşık 800 kB; sadece araç ve türetme sayfalarında, ekrana yaklaşınca (ve "Neden böyle?" içindeyse bölüm açılınca) iniyor.
- Sayfa metinleri Osman'ın ağzından, etken çatıyla; v0.3 metinleri silinmeden katlandı, üstteki kısa metinler yeni. Osman'ın okuyup düzeltmesi bekleniyor.

## Kararlar
- Büyük resim ve bölüm kararları `docs/vizyon.md`'de.
- Çalışma biçimi: Merkez sohbetinde kararlar; her aşama ayrı sohbet; önce plan (PDF), onaydan sonra kod; aşama sonunda bu dosya güncellenir.
- v0.4 planındaki dört öneri Osman'ın onayıyla uygulandı: (1) girdi adreste saklanıyor (gömülü araçta adres yerine "Tek başına aç" bağlantısına; ayrıntı yukarıda, madde 6); (2) "Aynı alan üç sistemde" aracı kaldırıldı, işi "Üç sistemde göster" panelinde; (3) curl için dolaşım halkası eklendi, kutuyla aynı hesap modülünde; (4) vektör üç kutuya yazılıyor, tek satır yedek olarak çalışıyor.
- Plana küçük ekler: alan ifadelerinde hangi sistem seçilirse seçilsin bütün koordinat adları kullanılabiliyor; koordinat aracına "Hacim elemanı" katmanı (hacim elemanı sayfalarının üstteki aracı için); menüde ve ana sayfada "Araçlar".
- v0.5 planındaki dört öneri Osman'ın onayıyla uygulandı: (1) sürükleme kamerayı döndürüyor, bırakınca varsayılan açıya dönüyor; (2) ana sayfada fiziksel (kara cisim) renk, mavi palet motorda parametre; (3) varsayılan bakış ~80°, kenardan; (4) doku ve renk seçenekleri görüntüyle sunuldu. Ek karar: Einstein halkasına yol açan parlak kaynak kaldırılmadı, yana kaydırıldı (Claude önerdi, Osman onayladı).
- Commit yazarı: Claude'un commit'leri genel yazarla dala atılıyor, PR açılıyor; Osman GitHub'da "Squash and merge" ile birleştiriyor. Sürüm etiketini Osman GitHub Release ile koyuyor.

## Osman'ın yapacakları
1. `v0.5-kara-delik` dalının PR'ını açıp ana sayfayı Vercel önizlemesinde kendi bilgisayarında ve telefonunda dene (akıcılık, sürükleme).
2. Beğenirsen "Squash and merge" ile birleştir, dalı sil; sonra GitHub Release ile `v0.5.0` etiketi.
3. Proje eşitlemesi: "Sync now".

## Merkez kararları (12 Aralık 2026, v0.3 sonrası)
- Temel ilke (vizyon.md başında): okunan değil, kullanışlı site. Her sayfa araçla açılır, metin kısa, türetmeler katlanabilir "Neden böyle?" bölümünde; her araçta kendi girdin; Matematik Tezgâhı araçları sayfadan bağımsız ve tam ekran açılabilir.
- Kara delik (12 Aralık 2026, v0.4 sonrası): koyu zemindeki görünümü ve halesi yenilenecek. Katman 2'den öne alındı, v0.5 oldu; integraller ve sonrası bir numara kaydı.
- Açık mod: kaldırılma sebebi, yapılmış açık modun iyi olmamasıydı; açık mod fikrinin kendisi reddedilmedi. Şimdilik site tek temalı, koyu.
- Sıra: v0.5 kara delik, v0.6 integraller (çizgi ve yüzey integralleri, Stokes ve diverjans teoreminin görsel hali), v0.7 fonksiyon çizici, v0.8 ek araçlar, v0.9 Günlük Düşünce, v1.0.0 Kepler + EMT.

## Sıradaki adım
v0.6 · İntegraller (çizgi ve yüzey integralleri, Stokes ve diverjans teoremi). Önce Merkez'de plan.
