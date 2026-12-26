# Yeni sohbet kuralları

Aynı anda birkaç sohbet kod yazıyor. Her sohbet işe başlamadan bunu okur. Projenin kendi talimatları da geçerli.

## Başlarken
1. Depoyu yazma izniyle ekle, klonla, `npm ci`. Oku: bu dosya, `docs/gorsel-dil.md`, `docs/durum.md`'nin ilgili bölümü, kendi işinin planı varsa o.
2. Kısa plan yaz (en çok bir sayfa): ne görünecek, neyle etkileşilecek, hangi veri nereden. Soruları önerinle birlikte tek seferde sor. Onaydan sonra kodla.
3. **Önce görüntüye bak.** Osman video eklediyse karelerini çıkar (`ffmpeg`), büyük aç, neyi alacağını yaz. v0.28.0 bu yapılmadığı için geri döndü: hesap doğruydu, sahne düz ve basitti.

## Sürüm numaraları
Numara işe bağlı, birleşme sırasına değil. Dosyalara Merkez yazar; sohbet numarayı PR başlığında kullanır.

| Sürüm | İş | Dal |
|---|---|---|
| v0.29.0 | Optik II: dalgalar (Merkez) | `optik-3-dalgalar` |
| v0.30.0 | Kadim Dünya: Sümer | `kadim-4-sumer` |
| v0.31.0 | Kuran: Mekke | `kuran-4-sehirler` |
| v0.31.1 | Kuran: Medine | `kuran-5-medine` |
| v0.32.0 | Astronomi: Teleskop | `astronomi-4-teleskop` |
| v0.33.0 | Astronomi: Samanyolu | `astronomi-5-samanyolu` |
| v0.34.0 | Elektronik: Kondansatör ailesi | `elektronik-2-kondansator` |
| v0.34.1 | Elektronik: Bobin ve trafo | `elektronik-3-bobin` |
| v0.35.0 | Astronomi: Galaksiler | `astronomi-6-galaksiler` |
| v0.36.0 | Matematik: limit, türev, matris | `matematik-yeni-1` |
| v0.37.0 | Elektronik'in kendi yüzü (Merkez) | `elektronik-yuz` |
| v0.38.0 | Elektronik: Laboratuvar | `elektronik-5-laboratuvar` |
| v0.39.0 | Astronomi: Güneş ve gezegenlerin içi | `astronomi-7-ic-yapi` |
| v0.40.0 | Kuran: Sureler 1 | `kuran-7-sureler` |

Eski planlardaki numaralar (ör. teleskop v0.22, kondansatör v0.17.2) geçersiz. Düzeltme gerekirse son hane artar.

## Görünüş çıtası
- Ölçü `src/scripts/optik/` ve `src/components/optik/`: gerçek malzeme, ışık, akan hareket, sahne sayfanın enine, altta göstergeler. Düz çizgi ve gri kutu yetmez.
- Her hareketin ve görselin fiziksel ya da tarihsel bir karşılığı var; süs yok.
- Hazır parçalar: `sahne3b/sahne.ts` (`sahneKur`, z yukarı), `sim/dongu.ts` (`donguKur`: ekranda değilken durur, azaltılmış harekete uyar), `optik/gorunum.ts` (pirinç, cam, parlayan ışın, oda ışığı), `fizik/emt.css`, `tezgah/tz.css`, `optik/ot.css`.

## Çakışmayı önlemek
- Kendi dalın, kendi klasörün. Ortak dosyalardan yalnız `src/site.config.ts`'e, yalnız kendi satırını ekle.
- **Dokunma:** `package.json` ve kilit dosyasındaki sürüm, `docs/durum.md`, `src/content/guncellemeler/`. Bunları birleştirirken Merkez yazar. PR açıklamasına "Güncellemeler metni" ve "durum.md notu" başlıklarını koy.
- PR'ı aç, birleştirme. Merkez inceleyip birleştirir.

## Denetim
- `npm run check`, `npm test`, `npm run build`. Sonra 1440 px'te tarayıcı: her durumun ekran görüntüsü, kaydırıcı, düğme, sürükleme, sayfadan çıkıp dönme, konsol. En az üç tur bak-düzelt.
- PR sonunda: kendi fikrin, denetleyemediklerin, bilinen eksikler. Denemediğini denedim diye yazma.
- Commit'te "Co-authored-by" yok.

## Ortamın sınırları
- Kabuk yalnız GitHub, npm ve pip'e ulaşıyor. Başka yerden veri gerekiyorsa Osman'a tam bağlantıyı ve dosya adını ver, o indirip sohbete eklesin.
- `gh pr create` çalışmıyor: `gh api repos/ozerosman/aliensite/pulls -f title=… -f head=… -f base=main -F body=@dosya.md`.
- Ekran kartı yok: Chrome'u `--use-angle=swiftshader --enable-unsafe-swiftshader --no-sandbox` ile aç.
- Kuran ham dosyaları: Tanzil metni depoda, `public/kuran/tanzil-uthmani-1.1.txt` (sha256 betiktekiyle aynı). QAC 0.4: `git clone --depth 1 https://github.com/cltk/arabic_morphology_quranic-corpus`, içindeki `quranic-corpus-morphology-0.4.txt`; depoya eklenmez.

## Fikir yolları

Yeni bir sayfa açıyorsan `src/data/yollar.ts`'e bak. Sayfan oradaki bir fikirden geçiyorsa o yola bir durak ekle (`sayfa` ve fikrin o sayfada nasıl göründüğünü anlatan bir cümle). Yalnız sayfada gerçekten anlatılan bağı yaz; uymuyorsa zorlama. Yeni bir yol öneriyorsan PR açıklamasında söyle.
