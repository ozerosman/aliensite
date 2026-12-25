# Yeni sohbet kuralları

Aynı anda birkaç sohbet kod yazıyor. Her sohbet işe başlamadan bunu okur. Projenin kendi talimatları da geçerli.

## Başlarken
1. Depoyu yazma izniyle ekle, klonla, `npm ci`. Oku: bu dosya, `docs/gorsel-dil.md`, `docs/durum.md`'nin ilgili bölümü, kendi işinin planı varsa o.
2. Kısa plan yaz (en çok bir sayfa): ne görünecek, neyle etkileşilecek, hangi veri nereden. Soruları önerinle birlikte tek seferde sor. Onaydan sonra kodla.
3. **Önce görüntüye bak.** Osman video eklediyse karelerini çıkar (`ffmpeg`), büyük aç, neyi alacağını yaz. v0.28.0 bu yapılmadığı için geri döndü: hesap doğruydu, sahne düz ve basitti.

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
