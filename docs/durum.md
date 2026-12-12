# Durum

Son güncelleme: 12 Aralık 2026 (v0.2 · Altyapı sohbeti).

## Sürüm
v0.2.0. Git etiketleri: `v0.1.0` → `31b5966` (ilk yükleme, geriye dönük), `v0.2.0` → `0c6de9a`.
Etiketler Claude'un oturumunda hazır ama GitHub'a çıkamadı (oturumun git bağlantısı etiket push'unu 403 ile reddetti). Osman'ın bilgisayarından iki komutla konur; komutlar aşağıda "Osman'ın yapacakları"nda.

## Şu an yayında olan
- Kod: https://github.com/ozerosman/aliensite
- Yayın: Vercel, https://aliensite.vercel.app/ (her push'ta otomatik). GitHub Pages iş akışı silindi.
- İçerik: ana sayfada WebGL kara delik ve yıldız alanı; Fizik ve Elektronik liste sayfaları; basit sarkaç (simülasyonlu); ütüyle PCB proje yazısı (fotoğraf yer tutuculu); Hakkımda; Güncellemeler sayfası (v0.1.0, v0.2.0); 5 MDX şablonu.
- Site tek temalı, koyu. Köşede (HUD sol alt) sürüm etiketi; tıklayınca Güncellemeler.
- Yalnız yerelde (`npm run dev`) görünenler: Matematik Tezgâhı bölümü ve içindeki küresel hacim elemanı türetme denemesi; Kadim Dünya bölümü ve aydınlık palet deneme sayfası.

## v0.2'de yapılanlar
1. **Temizlik:** `vizyon.md` ve `durum.md` → `docs/`; README bunları gösteriyor, Pages ve GitHub Pages domain anlatımları çıktı. `.github/workflows/yayinla.yml` silindi. `astro.config.mjs`: `site = https://aliensite.vercel.app`, `BASE_PATH` yok.
2. **Gündüz teması kaldırıldı:** Base.astro'daki Tema satırı, `ayarlar.js` tema işlevleri, `global.css` ve ana sayfadaki gündüz kuralları silindi. Tarayıcıdaki eski `uzayli-tema` kaydı ilk açılışta temizleniyor. Animasyon ayarı duruyor.
3. **Sürüm sistemi:** `src/content/guncellemeler/` koleksiyonu (frontmatter `surum`, `tarih`, `baslik`, `ozet`), `/guncellemeler` sayfası, HUD etiketi. `src/lib/surum-kontrol.mjs` Astro eklentisi: `package.json` sürümü en yeni kayıtla aynı değilse `npm run build` hata verip duruyor (dev'de uyarı).
4. **Dünyalar sistemi:** `site.config.ts` → `dunyalar` (id, ad, sahne, palet, muzik) ve her bölümde `dunya`. Sayfa `<html data-dunya data-palet>` yazıyor. Paletler `src/styles/paletler/` (koyu, aydinlik-yesil, kum-gece). Sahne `src/sahneler/<sahne>/Sahne.astro`, yoksa düz zemin. Kara delik + yıldız alanı `src/sahneler/kara-delik/` (Uzay) altına taşındı, görünüm aynı. Bölüm atamaları: Fizik, Sorular, Matematik Tezgâhı → Uzay; Elektronik, Projeler → Atölye; Okumalar → Kütüphane; Kadim Dünya → Kadim. Müzik alanı şemada (Kuran `varsayilan: 'acik'`), çalar yok. Yeni alan `yayinda: false`: bölüm sadece yerelde görünür.
5. **Simülasyon kütüphanesi** `src/scripts/sim/`: `donguKur` (rAF, sekme gizliyken/ekran dışındayken/animasyon kapalıyken durur), `euler`, `rk4`, `verlet`, `coz`, `tuvalHazirla`, `renkler`, `Eksen`, `guzelAdim`, `sayiYaz`, `birimYaz`, `aciYaz`, `yuzdeYaz`, `surukle`. `Sarkac.astro` bu kütüphaneye geçti; görünüm ve sonuçlar aynı (periyotlar 2.006 s / 2.153 s, fark %7.32 varsayılan değerlerde).
6. **Matematik motoru** `src/scripts/mat/` (math.js yok, `eval` yok): sözcük çözümleyici → Pratt ayrıştırıcı → kapanışlara derleme. Yan yana yazma çarpma (`2x`, `3(x+1)`), sabitler (pi, π, e, tau, inf), 40 civarı fonksiyon, vektör/matris (nokta, vektörel çarpım, det, ters, devrik, iz, matris kuvveti), ifadeden KaTeX, sayısal türev/ikinci türev/gradyan, Riemann, Simpson, uyarlamalı integral. Hatalar Türkçe ve ifadenin altında `^^^` ile yer gösteriyor; yazım hatasına öneri ("sinn" → "sin"). Ad çözümü `Object.hasOwn` ile (kullanıcının yazdığı ad JS özelliklerine ulaşamıyor). `tests/mat.test.ts`, `npm test` ile 10 test grubu geçiyor.
7. **3B sahne motoru** `src/scripts/sahne3b/` (Three.js 0.181): z yukarı kamera, OrbitControls, KaTeX etiketleri (CSS2D), istendiğinde çizim, yumuşak kamera geçişi, belirip kaybolma; eksen, ızgara, ok, açı yayı (dolu dilim), daire, tüp, nokta, yarı saydam kutu, eğri kutu, küresel/silindirik nokta. Three.js sadece dinamik içe aktarmayla yükleniyor.
8. **Türetme oynatıcısı** `src/components/turetme/` (`<Turetme gorsel>` + `<Adim baslik denklem durum>`): denklem derlemede KaTeX'e dönüyor; geçmiş adımlar soluk denklem olarak kalıyor; ileri/geri, klavye okları, adım çubuğu, adres `#<id>-<adım>`; JS yoksa bütün adımlar alt alta. Görseller `src/gorseller/<ad>.ts` (`adimaGit(n, durum, gecisli)`), oynatıcı ekrana yaklaşınca yükleniyor. Deneme: `src/gorseller/kuresel-hacim.ts` + `src/content/matematik-tezgahi/kuresel-hacim-elemani.mdx` (6 adım: nokta ve açılar, dr, r dθ, r sinθ dφ, kutu, bütün küre ve 4πR³/3 kontrolü). Masaüstünde iki sütun, telefonda tek sütun; telefonda yatay taşma yok.

## Bilinen sorunlar ve notlar
- Atölye ve Kütüphane dünyalarının sahnesi yok: Elektronik, Projeler ve Okumalar sayfaları şimdilik yıldız alanı olmadan düz koyu zeminde. Geri istenirse `site.config.ts`'de Atölye'nin `sahne` değerini `'kara-delik'` yapmak yeter.
- Atölye, Kütüphane ve Gözlem şimdilik `koyu` paletini kullanıyor; kendi paletleri kendi aşamalarında.
- Kara delik shader'ında foton halkasını güçlendiren yapay bir terim var; `donme` parametresi şimdilik sadece diskin iç kenarını değiştiriyor (değişmedi).
- Tip denetimi (`astro check`) kurulu değil; derleme esbuild ile tip denetimi yapmadan geçiyor.
- 3B görsel parçası (Three.js + KaTeX) yaklaşık 800 kB; sadece türetme sayfasında, ekrana yaklaşınca iniyor.

## Kararlar
- Büyük resim ve bölüm kararları `docs/vizyon.md`'de.
- Çalışma biçimi: Merkez sohbetinde kararlar; her aşama ayrı sohbet; önce plan, onaydan sonra kod; aşama sonunda bu dosya güncellenir.
- v0.2'de onaylanan dört nokta uygulandı: ifade ayrıştırıcı kendimiz; Three.js sayfa başına; commit'leri Claude attı ve push etti (etiketler yukarıdaki nedenle Osman'da); `docs/` taşındı.
- Commit yazarı olarak deponun mevcut kimliği (Alien38) kullanıldı, Vercel yayınları engellemesin diye; her commit'te Claude ortak yazar satırı var.

## Osman'ın yapacakları
- claude.ai proje ayarlarında GitHub eşitlemesine `/docs` klasörünü ekle; projedeki eski `vizyon.md` ve `durum.md`'yi sil.
- Git etiketlerini koy (deponun klasöründe, `git pull` sonrası):
  ```bash
  git tag -a v0.1.0 31b5966 -m "v0.1.0 · İlk yükleme (17 Kasım 2026)"
  git tag -a v0.2.0 0c6de9a -m "v0.2.0 · Altyapı (12 Aralık 2026)"
  git push origin v0.1.0 v0.2.0
  ```

## Sıradaki adım
v0.3 · Matematik Tezgâhı I – Koordinat sistemleri (ayrı sohbet, önce plan): üç sistem tek 3B sahnede, sürüklenen nokta, birim vektörler, açıların ölçüldüğü yaylar, hacim ve yüzey elemanlarının türetme oynatıcısıyla kurulumu (küresel deneme sayfası asıl haline geçer, silindirik dV = s ds dφ dz eklenir), grad-div-curl her sistemde. Matematik Tezgâhı `yayinda: false` kaldırılınca menüye gelir.
