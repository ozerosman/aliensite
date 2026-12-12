# Durum

Son güncelleme: 12 Aralık 2026 (Merkez sohbeti, v0.4.1 düzeltmesi).

## Sürüm
v0.4.1 (`package.json` ve Güncellemeler kaydı hazır; `v0.4.1` dalında, Osman birleştirince yayına çıkar). Git etiketleri: `v0.2.0` → `dd0f3ff`, `v0.3.0` → `d0e99f3`, `v0.4.0` → `22f3166`. `v0.4.1` etiketi birleştirmeden sonra Osman'ın Release'iyle gelecek. `v0.1.0` için etiket konmadı, bilerek atlandı.

## Şu an yayında olan
- Kod: https://github.com/ozerosman/aliensite
- Yayın: Vercel, https://aliensite.vercel.app/ (main'e her push'ta otomatik).
- Yayında v0.4.0 var (PR #3, `22f3166`).
- İçerik: ana sayfada WebGL kara delik ve yıldız alanı, yörüngede üç istasyon (Fizik, Elektronik, Matematik Tezgâhı); Fizik ve Elektronik liste sayfaları; basit sarkaç; ütüyle PCB proje yazısı; Matematik Tezgâhı › Koordinat Sistemleri (5 sayfa, yeni kalıpta); Araçlar (`/tezgah/`: Alan tezgâhı, Koordinat aracı); Hakkımda; Güncellemeler (v0.1.0–v0.4.1); 5 MDX şablonu.
- Site tek temalı, koyu. Köşede (HUD sol alt) sürüm etiketi; tıklayınca Güncellemeler.
- Yalnız yerelde (`npm run dev`) görünen: Kadim Dünya bölümü ve aydınlık palet deneme sayfası.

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
- Kara delik koyu zeminde, özellikle halesiyle iyi durmuyor (Claude söyledi, Osman onayladı). Halenin kaynağı büyük ihtimalle shader'daki foton halkasını yapay olarak güçlendiren terim. `donme` parametresi şimdilik sadece diskin iç kenarını değiştiriyor. Yenilenmesi Katman 2'nin ilk işi (vizyon.md, bölüm 8).
- 3B parça (Three.js + KaTeX) yaklaşık 800 kB; sadece araç ve türetme sayfalarında, ekrana yaklaşınca (ve "Neden böyle?" içindeyse bölüm açılınca) iniyor.
- Sayfa metinleri Osman'ın ağzından, etken çatıyla; v0.3 metinleri silinmeden katlandı, üstteki kısa metinler yeni. Osman'ın okuyup düzeltmesi bekleniyor.

## Kararlar
- Büyük resim ve bölüm kararları `docs/vizyon.md`'de.
- Çalışma biçimi: Merkez sohbetinde kararlar; her aşama ayrı sohbet; önce plan (PDF), onaydan sonra kod; aşama sonunda bu dosya güncellenir.
- v0.4 planındaki dört öneri Osman'ın onayıyla uygulandı: (1) girdi adreste saklanıyor (gömülü araçta adres yerine "Tek başına aç" bağlantısına; ayrıntı yukarıda, madde 6); (2) "Aynı alan üç sistemde" aracı kaldırıldı, işi "Üç sistemde göster" panelinde; (3) curl için dolaşım halkası eklendi, kutuyla aynı hesap modülünde; (4) vektör üç kutuya yazılıyor, tek satır yedek olarak çalışıyor.
- Plana küçük ekler: alan ifadelerinde hangi sistem seçilirse seçilsin bütün koordinat adları kullanılabiliyor; koordinat aracına "Hacim elemanı" katmanı (hacim elemanı sayfalarının üstteki aracı için); menüde ve ana sayfada "Araçlar".
- Commit yazarı: Claude'un commit'leri genel yazarla dala atılıyor, PR açılıyor; Osman GitHub'da "Squash and merge" ile birleştiriyor. Sürüm etiketini Osman GitHub Release ile koyuyor.

## Osman'ın yapacakları
1. `v0.4.1` dalının PR'ını "Squash and merge" ile birleştir.
2. GitHub'da `v0.4.1` Release'ini (etiketiyle) koy.
3. Yayında `/tezgah/alan`'ı dene; ders sayfalarının yeni kısa metinlerini oku, düzeltmek istediğin yerleri söyle.
4. Proje eşitlemesi: "Sync now".

## Merkez kararları (12 Aralık 2026, v0.3 sonrası)
- Temel ilke (vizyon.md başında): okunan değil, kullanışlı site. Her sayfa araçla açılır, metin kısa, türetmeler katlanabilir "Neden böyle?" bölümünde; her araçta kendi girdin; Matematik Tezgâhı araçları sayfadan bağımsız ve tam ekran açılabilir.
- Kara delik (12 Aralık 2026, v0.4 sonrası): koyu zemindeki görünümü ve halesi yenilenecek; Katman 2'nin ilk işi, v1.0.0'dan hemen sonra. Disk dokusu ve sürükleme aynı aşamada.
- Açık mod: kaldırılma sebebi, yapılmış açık modun iyi olmamasıydı; açık mod fikrinin kendisi reddedilmedi. Şimdilik site tek temalı, koyu.
- Sıra: v0.5 integraller (çizgi ve yüzey integralleri, Stokes ve diverjans teoreminin görsel hali), v0.6 fonksiyon çizici, v0.7 ek araçlar, v0.8 Günlük Düşünce.

## Sıradaki adım
v0.5 · Matematik Tezgâhı III – İntegraller (ayrı sohbet). Önce Merkez'de plan.
