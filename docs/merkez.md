# Merkez devri

Yeni Merkez sohbeti önce bunu okur. `durum.md` uzun; yalnız gereken bölümü arayıp oku.

## Şu an (27 Aralık 2026)
- Yayındaki sürüm **v0.104.0**. Sıradaki boş numara 0.105.0 (0.75.0 Kuran'da yeni konuya ayrıldı); açık PR'ların numaraları aşağıda ayrılmış.
- Merkez planlar, denetler, düzeltir, birleştirir, yayınlar. Hesabı ve testi olan işler `docs/isler/` üzerinden Antigravity'ye gider. Görünüşü önemli sahneler, Kuran metinleri ve son denetim Merkez'de kalır.
- Osman token'ı idareli kullanmak istiyor: küçük işte tek denetim, istenmeden yeni sahne yok, ekran görüntüsü yalnız gerektiğinde.

- **28 Aralık, ek:** 07 (v0.74.0) 08-10 (v0.76.0) , 11-16 (v0.77.0) ve 04 (v0.77.1) yayınlandı. 17-21 (`gece-paketi-2`) v0.78.0'da yayınlandı; 10'un sahnesi 20'de kuruldu. Antigravity'de sırada: 34-39 (`paket-4`, `paket-3`'ün üstünde: kara deliğe iniş, Friedmann, rüzgâr tüneli, kimyasal bağ, yüzey kodu, ufuktan ışıma). Denetim bekleyen: 22-33 (`paket-3`: Ising, Maxwell 2B, karanlık madde, beyaz cüce, kristal, asit-baz, çizen çemberler, üç cisim, yayılma, Roche, pil, lojistik harita). Metinleri Merkez yazar; hepsi tek sürümde ya da ikiye bölünerek yayınlanır. v0.75.0 Kuran'da yeni konuya ayrıldı.
- **Bölüşüm (28 Aralık):** Antigravity'de sırada iş 07 var (takımyıldızlarının zamanla bozulması). Bitince `takimyildizlari.mdx` metni de yazılacak. Güneş'in plazma halkaları v0.89.0'da yayınlandı.

- **Görünüş kararı (29 Aralık):** Osman kart haritasını (yüzey düzeninin "Bütün yüzey" görünümü) sevmedi, elektronikteki kartlara da bakılacak. "Kutu, düğme, kaydırıcı" kalıbında yeni sayfa yayınlanmaz. Yeni düzen `components/sahne/SahneSayfa.astro`: sahne ekranı doldurur, yazı yandaki defterde, haritası yok. İlk örnek `ZarMasasi.astro` (v0.79.0). Her sayfanın görünüşü kendi konusundan gelir; sahneleri ilk Merkez kurar, Antigravity yalnız hesap ve test yazar. 22-39 bu sahneler kurulmadan yayınlanmaz. **v0.102.0:** kart haritası bütün siteden kalktı; varsayılan `duzen: sahne`, kod `scripts/yuzey/sahne-duzeni.ts`. Kondansatör, direnç ve bobinin devre kartı duruyor (Osman kondansatörü beğenmişti).
- **22-33:** hesapları denetlendi, sonuç `docs/isler/denetim-22-33.md`. Hangilerinin sayfa olacağını Osman seçer; hepsi yapılmak zorunda değil.
- **Elektronik tezgâhı (v0.80.0):** diyotun açılışı, LED ve Pasif ve aktif ortak 3B masada (`scripts/elektronik/tezgah3b/`: `kit.ts` parçalar, `hesap.ts` testli). Elektronikte kart haritası kalmadı. Kart haritası hâlâ fizik, astronomi, kimya, matematik ve kadimdeki sayfaların çoğunda var; sıra onlarda.

- **3B masa (29 Aralık, Osman istedi: "kondansatördeki gibi"):** v0.85.0'da bitti ve eski masanın yerine geçti. v0.86.0'da motor, röle, buzzer, Zener, 555 ve ayrıntılı osiloskop geldi (Osman örnek olarak bir Hantek fotoğrafı attı; birebir çizilmedi, FELEKTRON adlı kendi tasarımımız). Sırada: servo, hoparlör, pil/regülatör/buck/boost, op-amp, buton/sigorta/kristal, sayısal.
- **Elektronikte yön (29 Aralık, Osman):** v0.81.0'ın kesit sahnesi anlaşılmadı. Parçayı devre kurabilmek için istiyor: her parça önce laboratuvar rafına, hazır bir devreyle gelir; içini gösteren sahne ayrı plan. Aşağıdaki sıra raf için geçerli, kesit sahnesi istemeden yapılmaz.
- **Elektronik parça sırası (29 Aralık, Osman onayladı):** 1 transistör ve MOSFET, 2 ivmeölçer, jiroskop, barometre, 3 röle, motor, servo, hoparlör, 4 pil, regülatör, buck, boost, 5 op-amp, 555 ve öbür sensörler, 6 küçükler ve sayısal. Sahneler ilk Merkez'de; iş 40 (sensör hesabı) ana dalda: `scripts/elektronik/sensor/`.
- **22–39 hazır hesaplar:** Osman 29 Aralık'ta 16'sını beğendi; 27 (asit-baz) ve 32 (pil) seçilmedi, yapma. Yayında: 34. Sırası: 39, 29, 24, 36, 35, 22, 33, 28, 23, 37, 25, 31, 26, 30, 38. Sahneleri ilk Merkez kurar; dallardaki kutulu arayüz kullanılmaz, yalnız hesap ve gölgelendirici alınır. Raporlar `docs/isler/denetim-22-33.md` ve `denetim-34-39.md`; düzeltilmiş kod `paket-3` ve `paket-4` dallarında (`paket-4` ikisini de içerir). Birleştirirken test süresi 7 dakikaya çıkıyor: ağır testler ayrılacak. 39 seçilirse sahnesinin süresi K ve ω₀ ile uzamalı.

## Bekleyen PR'lar
| PR | İş | Not |
|---|---|---|
| #109 | v0.54.0 Op-amp, 555 | ikinci tur bekleniyor |
| #104 | v0.55.0 Röle, motor, servo | ikinci tur bekleniyor |
| #110 | v0.49.1 Giza | ikinci tur bekleniyor; piramit yüksekliği SRTM'den alınmaz |

## Antigravity akışı
1. Osman'ın Antigravity'ye yazdığı tek cümle: "main'i çek, docs/isler/README.md'yi oku, sıradaki işleri yap." İşler paket hâlinde verilir: tek dal, iş başına bir commit; Merkez hepsini bir derleme ve bir tarayıcı turuyla denetler, tek sürüm çıkarır.
2. Bitince Osman "bak" der. Dalı çek, farkı oku, `araclar/merkez/yeniden.sh`, sonra sayfayı tarayıcıda gerçek fareyle dene, düzelt.
3. Sürüm numarası, Güncellemeler notu ve `durum.md` Merkez'den; aynı PR'da `docs/isler/README.md` tablosunda işi "bitti", sonrakini "sırada" yap.
4. Antigravity'nin ortamında npm yok: tür denetimi, derleme ve tarayıcı denetimi yapılmamış sayılır.

## Araçlar (`araclar/merkez/`)
Bir kez: `npm ci && npm i --no-save puppeteer-core`.
- `yeniden.sh` tür denetimi, test, derleme, 4330'da önizleme.
- `bak.mjs /yol/ ...` ekran görüntüsü, konsol, yatay taşma.
- `masa.mjs` Laboratuvar masasını fareyle dener.
- `gonder.sh dal "başlık" govde.md` PR, birleştirme, yayını bekleme. Commit mesajı gövdesiz; `Co-authored-by` yok.

GitHub'da GraphQL kapalı, `gh api repos/...` kullan. Etiket, release ve dal silme buradan yapılamıyor.

## Kararlar
- Yalnız masaüstü. Site fiziği görmek için, sınav çalışmak için değil.
- Bilgi aşağı akmaz: sayfa gezilen bir yüzeydir, bilgi nesnenin üstünde, türetme defterde. Her branşın kendi anlatım biçimi olur.
- **Elektronik:** ortada planlanmış bir devre yok, varılacak yer radyo değil. Parçalar kendi sayfalarında kendi işini yapar; ileride bir yerde birbirine bağlanabilir. Radyo kartı yalnız Direnç, Kondansatör ve Bobin'in bugünkü zemini.
- **Laboratuvar masası şimdilik yeterli (28 Aralık):** oraya yeni iş açma, önerme. 03–06 numaralı masa işleri yazılı duruyor; Osman istemeden sıraya alma.
- **Kuran:** konu ve ayet temelli, gerçek etkileşim, ayetin altında çeviri, mucize iddiası yok. Peygamberler, Hz. Peygamber'in ailesi, sahabe ve siyerde adı geçenler hiçbir biçimde çizilmez. Kaynak uydurulmaz; Tanzil metni aynen.
- **Kadim Dünya:** ilk medeniyetler, tufan, antik dinler. Osman kendi yazılarını getirecek; o gelene kadar oraya metin yok, ara sıra hatırlat.
- **Astrobiyoloji:** metinler Osman'ın kitaplardan getireceklerini bekliyor.
- Osman'ın attığı örnekler beğeni göstermek içindir, ekleme isteği değildir. İstenmeyen yeni şey ekleme.
- Adlar: Fizik, Kimya ve Astrobiyoloji'nin öz adı yok. Elementropol, Ekzobahçe, Yaşamanyolu, Simyatom ve yeni "-gâh" sevilmedi; Kuarkipel düşünülüyor.
- Lazer II beklemede; Instagram çok sonra; baskı devre asitleme fikri kapandı.

## İstenirse
Yeni Kuran konuları, öbür elementlerin ölçülmüş tayfı, teleskobun içine ışıkla girmek, Jakobiyen, Yaratılış Sütunları, sensör sayfası.

## Bekleyen release'ler
Osman "release" yazana kadar bekler. Yazınca hepsi tek mesajda başlık, kısa not ve hedef commit ile bu sırayla verilir. Notlar `src/content/guncellemeler/`. Yeni sürüm çıkınca buraya satır ekle.

| Etiket | Başlık | Commit |
|---|---|---|
| v0.18.1 | Göbeklitepe 3B | `b56f3ff` |
| v0.19.0 | Kuran · Vahyin 23 yılı | `8aa83b5` |
| v0.20.0 | Astronomi I, Güneş Sistemi gezgini | `0892ea4` |
| v0.20.1 | Gezegenlerin içi, uydular ve halka | `4802780` |
| v0.17.1 | Direnç ailesi | `4e0eafb` |
| v0.18.2 | Taş Tepeler | `5fc611f` |
| v0.19.1 | Fâtiha, kelime kelime | `2386ae7` |
| v0.20.2 | Dünya'dan bakınca | `26e0b86` |
| v0.21.0 | Gradyan arazisi | `a82df9c` |
| v0.22.0 | Elektromanyetik teori başlıyor | `d4672a9` |
| v0.23.0 | Gökyüzü ve 88 takımyıldızı | `67b02ce` |
| v0.24.0 | Görüntü yükü ve Poisson | `d815db1` |
| v0.25.0 | İki dielektrik ve elektrostatiğin haritası | `bea9958` |
| v0.26.0 | Kök ağı ve Alak 1–5 | `c083d17` |
| v0.27.0 | Kadim Dünya ve Kuran'ın sesi | `705c4ae` |
| v0.28.0 | Optik tezgâhı | `8088ca7` |
| v0.28.1 | Optik tezgâhının yeni görünüşü | `2146edb` |
| v0.29.0 | Dalga optiği | `63af698` |
| v0.33.0 | Yıldızlar ve Samanyolu | `998026b` |
| v0.30.0 | Uruk ve kil tablet | `a613f07` |
| v0.32.0 | Teleskop | `c15fc9d` |
| v0.34.0 | Kondansatör ailesi | `c15fc9d` |
| v0.34.1 | Bobin ailesi | `0a5249d` |
| v0.34.2 | LC devresi ile yaylı kütle | `0479488` |
| v0.31.0 | Mekke sokakları | `29b8888` |
| v0.31.3 | Mekke hızlandı, Kepler düğmesi çalışıyor | `f21d608` |
| v0.33.1 | Gezginde gerçek tam ekran | `64a997d` |
| v0.37.0 | Elektronik bir baskı devre oldu | `9e1befd` |
| v0.35.0 | Samanyolu'ndan evrenin ufkuna | `6a378c7` |
| v0.37.1 | Mavi defter, beyaz kalem | `4a8a805` |
| v0.31.1 | Medine sokakları ve hurma bahçeleri | `59f2e94` |
| v0.37.2 | Elektronik artık Devregâh | `f19e727` |
| v0.37.3 | Fizikâinat ve Matematlas | `5d344da` |
| v0.36.0 | Limit, türev ve matris baştan | `a90f05e` |
| v0.40.0 | Gökyüzü ayetleri | `b4d9977` |
| v0.39.0 | Merkeze yolculuk | `c2826fd` |
| v0.40.1 | Tam ekran şehirler, Rasatron ve Uzaylıyum | `e525d6e` |
| v0.31.2 | Zülmecâz panayırı | `c9972ae` |
| v0.41.0 | Felektron ve Ankara'nın göğü | `5500d82` |
| v0.42.0 | Gece laboratuvarı | `ad22e32` |
| v0.43.0 | Hira'dan bakış | `76f3e26` |
| v0.43.1 | Fikir göğü | `b4e7ce4` |
| v0.38.0 | Laboratuvar masası | `90b35af` |
| v0.50.0 | Yıldızların haritası | `edaba66` |
| v0.49.0 | Kadim Dünya · Eratosthenes: gölge ve kuyu | `7bbe6be` |
| v0.46.0 | Fizik · Özel görelilik, başlangıç | `3a64eb4` |
| v0.48.0 | Fizik · Tek kübit | `ab07c3c` |
| v0.39.1 | Astronomi · Jüpiter, Satürn ve Mars’ın içi | `8524c63` |
| v0.45.0 | Fizik · Suda ufuk | `32770b0` |
| v0.44.0 | Kuran · Yolculuk sureleri | `0f75ce4` |
| v0.51.0 | Astronomi · Galaksiler çarpışınca | `01e4fed` |
| v0.47.0 | Projeler · Dikey iniş roketi | `bcccbb2` |
| v0.51.1 | Roket kolaylaştı, matematiğin yeni yüzü | `7ad052c` |
| v0.61.0 | Göbeklitepe: bir dikilitaş dik | `bf382b0` |
| v0.61.1 | Göbeklitepe hafifledi | `ad41efa` |
| v0.61.2 | Göbeklitepe'de takılma düzeldi | `551b734` |
| v0.61.3 | Elektronik defteri yeşil oldu | `66851af` |
| v0.62.0 | Kondansatör artık gezilen bir radyo kartı | `6271b12` |
| v0.63.0 | Konu sayfaları aşağı akmıyor, içinde geziliyor | `dea3051` |
| v0.64.0 | Direnç, kondansatör ve bobin aynı radyoda | `92a600b` |
| v0.65.0 | Matematik araçları tek ekranda, yazısı defterde | `d27061b` |
| v0.66.0 | Kuran'da konular açıldı, ilki Arı | `64f5c06` |
| v0.66.1 | Arıyı sen gezdiriyorsun | `db78a21` |
| v0.67.0 | Uzayı bük | `1d294de` |
| v0.68.0 | Astrobiyoloji, Jüpiter'in bulutlarında | `4c01402` |
| v0.68.1 | Jüpiter artık piksel piksel değil | `9a7361b` |
| v0.69.0 | Kimya, tek bir atomdan tabloya | `ce30bf2` |
| v0.70.0 | Mağara, yıldızdan yıldıza çizim ve hidrojenin ışığı | `0843b16` |
| v0.71.0 | Laboratuvar masasına multimetre | `3fb1dca` |
| v0.52.0 | Beş diyot, tek ekran | `eb64671` |
| v0.72.0 | Masaya süzgeç, rezonans ve doğrultucu | `865c0ad` |
| v0.73.0 | LED akıma göre yanıyor | `9643eef` |
| v0.74.0 | Takımyıldızları zamanla bozuluyor | `8d00f99` |
| v0.76.0 | Yıldızlara yolculuk ve helyumun çizgileri | `c4bc919` |
| v0.77.0 | Altı yeni sayfa | `b8a969c` |
| v0.77.1 | Osiloskop düşük frekansta beklemiyor | `986ca09` |
| v0.78.0 | Tünel, dolanıklık ve düşen yıldızlar | `737ba3a` |
| v0.78.1 | Kimya'da menü, yıldızlarda yavaş ses | `82a0098` |
| v0.79.0 | Zarlar masaya indi | `e953320` |
| v0.79.1 | Hiçbir zar masadan kalkmıyor | `d3e4d77` |
| v0.80.0 | Elektronik tezgâhı | `99c046f` |
| v0.81.0 | Transistör | `fd150a0` |
| v0.82.0 | Masada transistör | `5baf444` |
| v0.83.0 | 3B laboratuvar masası, ilk adım | `c338713` |
| v0.83.1 | 3B masa dönüyor | `d61809d` |
| v0.84.0 | Büyük tahta, düğme türleri | `113dbd5` |
| v0.85.0 | Laboratuvar tamam | `34d702e` |
| v0.86.0 | Motor, röle, buzzer, Zener, 555; yeni osiloskop | `c0c8304` |
| v0.87.0 | Her bacağın durumu | `d73157f` |
| v0.88.0 | Akan şema | `64d43bc` |
| v0.89.0 | Güneş'in halkaları | `99ca2d8` |
| v0.90.0 | Kara deliğe iniş | `83056a0` |
| v0.91.0 | İki saat, bir düşüş | `f302e73` |
| v0.91.1 | Yüzdeler rakamla | `7857f0d` |
| v0.92.0 | Akan uzay | `c1fa402` |
| v0.93.0 | Zaman neden yavaşlar | `6c8c498` |
| v0.93.1 | Sade son adım | `77233cc` |
| v0.94.0 | Akıntı gitti, roket geldi | `38bd263` |
| v0.94.1 | Taşan yazı | `c620590` |
| v0.95.0 | Kara delik geri geldi | `74f204d` |
| v0.96.0 | İlk simülasyon kendi sayfasında | `e50f571` |
| v0.97.0 | Tek kara delik sayfası | `49972ba` |
| v0.98.0 | Dönen kara delik | `524f5ec` |
| v0.99.0 | Şu an | `fb5c24b` |
| v0.100.0 | Zamanın oku | `b328ba2` |
| v0.101.0 | Geçmişe gitmek | `8b53157` |
| v0.101.1 | Yazı düzeltmeleri | `4044a5e` |
| v0.102.0 | Harita gitti, sahne geldi | `e41c8fd` |
| v0.102.1 | Rasatron hafifledi | `76a4df3` |
| v0.103.0 | Kozmik takvim | `30e633e` |
| v0.104.0 | Kozmik takvim baştan | (birleşince) |
