# Durum

Son güncelleme: 12 Aralık 2026 (v0.3 · Matematik Tezgâhı I – Koordinat sistemleri sohbeti).

## Sürüm
v0.3.0 (`package.json` ve Güncellemeler kaydı hazır). Git etiketleri: `v0.2.0` → `dd0f3ff`. `v0.3.0` etiketi, PR birleştirilince Osman'ın GitHub'dan koyacağı Release ile gelecek (aşağıda). `v0.1.0` için etiket konmadı, bilerek atlandı; Güncellemeler sayfasındaki v0.1.0 kaydı duruyor.

## Şu an yayında olan
- Kod: https://github.com/ozerosman/aliensite
- Yayın: Vercel, https://aliensite.vercel.app/ (main'e her push'ta otomatik).
- v0.3 işleri `v0.3-koordinat` dalında ve PR'da; main'e birleştirilince yayına çıkar. Birleşene kadar yayında v0.2.0 var.
- İçerik (birleşince): ana sayfada WebGL kara delik ve yıldız alanı, yörüngede üç istasyon (Fizik, Elektronik, Matematik Tezgâhı); Fizik ve Elektronik liste sayfaları; basit sarkaç (simülasyonlu); ütüyle PCB proje yazısı (fotoğraf yer tutuculu); Matematik Tezgâhı › Koordinat Sistemleri dersi (5 sayfa); Hakkımda; Güncellemeler (v0.1.0, v0.2.0, v0.3.0); 5 MDX şablonu.
- Site tek temalı, koyu. Köşede (HUD sol alt) sürüm etiketi; tıklayınca Güncellemeler.
- Yalnız yerelde (`npm run dev`) görünen: Kadim Dünya bölümü ve aydınlık palet deneme sayfası.

## v0.3'te yapılanlar
1. **Koordinat hesabı** `src/scripts/tezgah/koordinat.ts` (çizimden ayrı, saf hesap): kartezyen ↔ silindirik ↔ küresel dönüşümler (φ için `atan2`, θ için `atan2(s, z)`), tekil yer bayrakları (z ekseni, merkez), birim vektörler, ölçek çarpanları, bileşen dönüşümü, eğri koordinatlarda sayısal grad, div, curl, Laplasyen. `tests/koordinat.test.ts`: gidiş-dönüş, aralıklar, tekil yerler, diklik ve sağ el kuralı, ∂r/∂q = h q̂, üç sistemde aynı div/curl/grad/Laplasyen, hazır alanların tutarlılığı. `npm test`: 20 test geçiyor.
2. **3B motor eklemeleri** `src/scripts/sahne3b/`: `surukle3B` (nokta düzlemle ışın kesişimiyle sürükleniyor; yatay mod z sabit, dikey mod kameraya dönük düşey düzlem; tutarken sahne dönmüyor), sabit koordinat yüzeyleri (`kureYuzeyi`, `koniYuzeyi`, `yarimDuzlem`, `silindirYuzeyi`, `yatayDuzlem`, genel `yuzey`).
3. **Koordinat aracı** `<KoordinatAraci>` (`src/components/tezgah/` + `src/scripts/tezgah/koordinatAraci.ts`): tek sahnede P; üç panel (kutuya yazınca diğer ikisi değişiyor, açılar derece + radyan); katmanlar: uzunluk ve açılar, birim vektörler, izdüşüm, sabit koordinat yüzeyleri; düğmeler: z = 0'a kilitle (silindirik paneli "kutupsal (s, φ)" oluyor, z ve θ kutuları kilitleniyor, kamera düzleme yukarıdan bakıyor), sürükleme modu (masaüstünde Shift), noktayı gezdir, baştan. Tekil yerde açı kutuları kesikli, açıya bağlı vektörler soluk. Ayarlar: `sistemler`, `katmanlar`, `nokta`, `kilit`, `baslik`. Three.js araç ekrana yaklaşınca iniyor; JS yoksa paneller ve formüller kalıyor.
4. **Ders sayfaları** `src/content/matematik-tezgahi/koordinat-sistemleri/`: (1) Üç koordinat sistemi: kutupsal (kilitli araçla) → silindirik → küresel, aralıklar, tekil yerler, harf geleneği notu; (2) Birim vektörler ve ölçek çarpanları (9 adımlı türetme, sonunda birim vektörlerin dönmesi ve hız örneği; yay uzunluğu elemanı); (3) Silindirik hacim ve yüzey elemanı (8 adım, πR²h ve 2πRh kontrolü); (4) Küresel hacim ve yüzey elemanı (deneme sayfası asıl haline geçti, taslak kalktı; dA adımı ve 4πR² kontrolü, genel kural h1h2h3 eklendi; 8 adım); (5) grad, div, curl ve Laplasyen (grad df = ∇f·dℓ'den, div ve curl küçük kutudan 6 adımlı türetmeyle, Laplasyen div(grad)'dan; Silindirik/Küresel/Kartezyen formül sekmeleri; "Neden r̂/r² özel" notu; "Aynı alan üç sistemde" aracı).
5. **Yeni görseller** `src/gorseller/`: `birim-vektorler`, `silindirik-hacim`, `diverjans-kutusu`; `kuresel-hacim` genişledi. Ortak kalıp `ortak.ts` (`adimliSahne`: adlı gruplar + adım başına görünürlük ve kamera; `bak`, `lin`, `yarim`, `egriNoktalari`).
6. **Aynı alan üç sistemde** `<AlanKarsilastir>` + `src/scripts/tezgah/alanlar.ts`: nokta yük, düz tel, dönen alan, sabit alan, konum vektörü. Her alan her sistemde ayrı yazılı; P'de div ve curl her sistemin kendi formülüyle hesaplanıyor; curl o sistemin bileşenleriyle ve boyuyla. Tekil yerde uyarı. Yeni alan = listeye bir kayıt.
7. **Sekmeler** `src/components/Sekmeler.astro` (slot="s0", "s1", …; JS yoksa alt alta).
8. **"Bu nerede çıkar"**: şemada `gerekenAraclar` ve `kullanildigiYer` (tek değer ya da liste); `[...yol].astro` iki yönlü birleştirip sayfa sonunda "Bu nerede çıkar" / "Kullandığı araçlar" kutusu çıkarıyor; boşken görünmüyor. Şu an hiçbir sayfada yazılı değil.
9. **Yapılandırma**: Matematik Tezgâhı `yayinda: false` kalktı, `kapi: true` (ana sayfada İstasyon 03), ders `koordinat-sistemleri`. Atölye ve Kütüphane `sahne: 'kara-delik'` (kendi sahneleri kendi aşamalarında).
10. **Tip denetimi**: `@astrojs/check`, `typescript`, `@types/node` geliştirme bağımlılığı; `npm run check` 0 hata, 0 uyarı. Bunun için matematik motorunda `hata` ok fonksiyonundan `function` bildirimine geçti (TypeScript'in "bundan sonrası çalışmaz" çıkarımı için); bileşenlerde `aria-pressed` değerleri `'true' | 'false'`. Derleme (`npm run build`) tip denetimini çalıştırmıyor; elle `npm run check`.
11. **Belgeler**: `docs/vizyon.md`'deki v0.1.0 cümleleri "etiket konmadı, etiketler v0.2.0 ile başlıyor" diye düzeltildi. Güncellemeler kaydı `v0-3-0.mdx`.
12. **Kontrol**: araç (masaüstü ve 390 px telefon), kilitli araç, birim vektör türetmesinin 2. ve 8. adımı, silindirik kutu, diverjans kutusunun 1. ve 5. adımı, karşılaştırma aracı, formül sekmeleri ve ana sayfa tarayıcıda açılıp bakıldı; konsolda hata yok, telefonda yatay taşma yok.

## Bilinen sorunlar ve notlar
- Atölye, Kütüphane ve Gözlem şimdilik `koyu` paletini kullanıyor; kendi paletleri ve sahneleri kendi aşamalarında.
- Kara delik shader'ında foton halkasını güçlendiren yapay bir terim var; `donme` parametresi şimdilik sadece diskin iç kenarını değiştiriyor (değişmedi).
- 3B parça (Three.js + KaTeX) yaklaşık 800 kB; sadece araç ve türetme sayfalarında, ekrana yaklaşınca iniyor. Üç koordinat sistemi sayfasında iki araç var; ikisi aynı parçayı paylaşıyor.
- Karşılaştırma aracındaki türevler sayısal (merkezi fark); sonuçlar kesin değerden 5.–6. basamakta ayrılabiliyor, sayfada bu yazıyor.
- Sayfa metinleri Osman'ın ağzından, etken çatıyla yazıldı; Osman'ın yapmadığı bir şey yapılmış gibi anlatılmıyor. Osman'ın okuyup düzeltmesi bekleniyor.
- Oturum içinde: bir gizlilik kuralı, commit komutunda deponun yazar e-postasının geçmesini reddetti. Bu yüzden v0.3'ün son commit'i genel yazarla (Claude) atıldı ve iş PR olarak gönderildi (Kararlar'a bakın).

## Kararlar
- Büyük resim ve bölüm kararları `docs/vizyon.md`'de.
- Çalışma biçimi: Merkez sohbetinde kararlar; her aşama ayrı sohbet; önce plan (PDF), onaydan sonra kod; aşama sonunda bu dosya güncellenir.
- v0.3 planındaki beş karar önerildiği gibi uygulandı: sabit koordinat yüzeyleri var (varsayılan kapalı); grad ve div tam türetme, curl tek yüzde dolaşımla, Laplasyen div(grad); "aynı alan üç sistemde" hazır alanlarla ve sayısal kontrolle (kullanıcının kendi alanı v0.5'te); "bu nerede çıkar" şeması ve kutusu şimdi; Matematik Tezgâhı ana sayfa istasyonu.
- Osman'ın v0.3 ekleri uygulandı: birinci sayfada kutupsal koordinatlar ve araçta "z = 0'a kilitle"; `astro check` kuruldu; vizyon.md'deki v0.1.0 cümlesi düzeltildi; Atölye ve Kütüphane şimdilik kara delik sahnesinde.
- Commit yazarı: v0.3'e kadar deponun kimliği (Alien38) kullanıldı. v0.3'ten itibaren Claude'un commit'leri genel yazarla bir dala atılıyor, PR açılıyor; Osman GitHub'da "Squash and merge" ile birleştiriyor (main'e Osman'ın adıyla giriyor, Vercel yayınlıyor). Sürüm etiketini Osman GitHub Release ile koyuyor.

## Osman'ın yapacakları
Şu an bekleyen bir şey yok. v0.3 main'e birleştirildi, `v0.3.0` etiketi (Release) ve proje eşitlemesi tamam. v0.3 ders metinleri v0.4'te yeni ilkeye göre kısaltılacağı için okuma o aşamanın sonuna kaldı.

## Merkez kararları (12 Aralık 2026, v0.3 sonrası)
- Temel ilke (vizyon.md başında): okunan değil, kullanışlı site. Her sayfa araçla açılır, metin kısa, türetmeler katlanabilir "Neden böyle?" bölümünde; her araçta kendi girdin; Matematik Tezgâhı araçları sayfadan bağımsız ve tam ekran açılabilir.
- Geri bildirim: grad-div-curl sayfası kullanışlı değil; koordinat aracındaki gibi oynatılabilmeli ve kendi fonksiyonunu yazabilmelisin (şu an sadece x, y, z değeri giriliyor).
- Vektör alanı tezgâhı öne alındı: v0.4 = Alan tezgâhı + v0.3 sayfalarının yeni ilkeye göre düzenlenmesi. İntegraller v0.5'e, fonksiyon çizici v0.6'ya, ek araçlar v0.7'ye, Günlük Düşünce v0.8'e kaydı.

## Sıradaki adım
v0.4 · Matematik Tezgâhı II – Alan tezgâhı (ayrı sohbet). Plan Merkez'de hazırlandı: `docs/planlar/v0.4-alan-tezgahi.md` (PDF'i Osman'da). Onaylanınca doğrudan koda geçilir.
