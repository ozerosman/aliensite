# Elektronik parça sohbeti: nasıl çalışılır

Her sohbet aşağıdaki tablodan **tek satır** alır. Bu dosya plan onayının yerine geçer: Osman satırı yapıştırdıysa plan onaylıdır, soru sormadan başla.

## Sıra

1. `docs/yeni-sohbet.md`, `docs/gorsel-dil.md` 5. ve 8. bölümleri oku. Örnek olarak `led` ve `direnc` sayfalarını tarayıcıda aç; görüntü çıtası onlar; anlatım çıtası daha yüksek, aşağıda. Roket sayfasını (`projeler/dikey-inis-roketi`) da oyna.
2. Satırdaki **ilk parçayı** uçtan uca bitir. Ekran görüntüsünü Osman'a gönder (görev, parça devralınca, en alt kat) ve beklemeden devam et. İtiraz gelirse kalanlara uygula.
3. Kalan parçalar, sayfalar, testler, denetim, PR.

## Sayfanın kalbi: önce sen yap, sonra parça yapsın

Ansiklopedi sayfası istemiyoruz. Parçanın kabuğunu açıp etiket okutmak yetmez. Her sayfa bir **görevle** başlar: okuyan, parçanın işini **eliyle** yapmayı dener, zorlanır, sonra parça devreye girer ve aynı işi kusursuz yapar. Parçanın neden var olduğu böyle anlaşılır. (Örnek düzen: roket sayfası; önce ben indiriyorum, sonra kontrolcü.)

1. **Görev.** Tek cümle, tek ekran, en çok iki tuş ya da tek sürükleme. Metin okumadan oynanır. Eldeki denemenin izi ekranda kalır, sonuç tek sayıyla ölçülür.
2. **Parça devralıyor.** Aynı ekran, aynı sinyal; bu kez parça yapıyor. İki iz üst üste.
3. **İçine in.** Kesintisiz tek yakınlaşma: kart, kabuk, iç yapı, elektronların gördüğü yer. Ölçek hep yazılı (cm, mm, µm, nm). Son katta görevdeki davranışın **nedeni** gözle görülür; eğri formülden çizilmez, oradaki olaylardan birikir.
4. **Boz.** Sınırı okuyan aşar: ısınma, delinme, çınlama, doyum. Ne olduğu sahnede yaşanır, sonra "Yenisini tak".
5. **Gerçek hayatta.** Tanıdık bir aletin içinde nerede durduğu ve nasıl bağlandığı. Şema simgesiyle bacaklar aynı renkte. Datasheet'te bakılacak en çok dört satır.

Ses fiziğin kendisinden geliyorsa kullanılır (hoparlör, buzzer, 555, kırpılan yükselteç); varsayılan kapalıdır.

Aile sayfası olan yerde (diyotlar gibi) her üye ayrı bir görevdir; aynı sahne, farklı iş.
Oyun puan tablosu, rozet, süre baskısı gibi şeylere dönmez. Görevi parçanın gerçek işi belirler.

## Görüntü çıtası: grafik değil, nesne (26 Aralık, ikinci tur)

İlk turda hesaplar iyi çıktı, sahneler ise grafik ekranı oldu: sinüs çizgisi, kutu, etiket. Olay, eğride değil **nesnede** yaşanmalı. Örnek sayfa: `kadim/medeniyetler/gobeklitepe` (kod: `src/scripts/kadim/gobekli-is-sahne.ts`). Onu baştan sona oyna.

1. **Görev sahnesi üç boyutlu ve sahnede gerçek nesneler var**: krank, pil, lamba, motor, hoparlör, sokak lambası. En çok üç nesne ve parça; breadboard ve kablo yumağı yok. Okuyan nesneye dokunur (kolu çevirir, düğmeyi basılı tutar), sonuç nesnede görünür (lamba yanar, motor durur, çip duman çıkarır).
2. **Grafik yardımcıdır**: en çok bir tane, küçük, köşede. Grafiği kapatınca da görev anlaşılmalı.
3. **Tam genişlik tek sahne.** Görev, devralma, içine in ve boz ayrı kutular değil; aynı sahnenin durakları. Sol altta küçük bir kart: tek cümle, denetimler, tek ölçü satırı. Denetimler sahnenin içinde kalır, okuyan aşağı kaydırmaz. Tam ekran düğmesi olur.
4. **İçine in gerçek bir kamera hareketidir**: kamera aynı parçanın kabuğundan içeri girer. İki resmi üst üste soldurma, yarı saydam yama, üst üste binen yazı yok. Kabuk kesilir, metal metal gibi, silisyum silisyum gibi görünür.
5. **En alt katta enerji bir arazidir**: elektronlar yükseltisi enerji olan üç boyutlu bir yüzeyde yuvarlanır, tepeye tırmanır, uçurumdan düşer. Gerilim kaydırıcısı araziyi gözün önünde eğer. Sayaçlar ve testli hesap modülü aynen kullanılır.
6. **Bozulma yaşanır**: ısınma renkle, kıvılcım, duman, kopan tel. Yalnız yazıyla anlatılan bozulma sayılmaz.
7. **Ağırlık**: çizim yalnız bir şey değişince; gölge `autoUpdate=false`; gürültü piksel başına hesaplanmaz, dokuya bir kez yazılır; çözünürlük üst sınırı 1,5. Büyük sahne ekranı kaplarken `document.documentElement.dataset.onSahne` konur, arka plan durur.
8. Metin: sahnenin üstünde en çok iki cümle. Matematik ve datasheet aşağıda, açılır başlıkta.

## Kurallar

- Ölçü ve elektrik değerleri gerçek bir parçanın datasheet'inden; parça adını ve bağlantısını yaz. Ulaşamadığın sayı "tipik değer" diye işaretlenir. Uydurma.
- Hesap `src/scripts/elektronik/<parca>-fizik.ts` içinde, saf ve testli. Eğri formülden değil bu modülden çizilir.
- Dosya düzeni: `<parca>.tanim.ts` (parçalar, etiketler), `<parca>.model.ts` (geometri), `<parca>-fizik.ts`, `<parca>-araci.ts`, `components/elektronik/<Parca>Araci.astro`, MDX. Kayıt: `bilesenler.ts`, `goruntuleyici.ts` › `MODELLER`, `aileler.ts`, `src/sahneler/atolye/Parca.astro` (karttaki küçük resim ve şema simgesi). Buralara yalnız kendi satırını ekle; başka parçaların satırına dokunma.
- Laboratuvar masasına (`lab/`) ekleme yapma; yeni parçaları masaya Merkez topluca koyacak. PR'da parçanın devre modelini yaz (eğri, iç direnç, sınırlar).
- Osman'ın yaptığı bir devre gibi yazma, ondan fotoğraf ya da ölçüm isteme.
- Yazılar üst üste binmesin: eksen adı, eğri adı ve değer etiketlerini en uç kaydırıcı değerlerinde de kontrol et.
- `src/data/yollar.ts`'e uyan bir durak. Planda olmayan, parçanın kendisinden doğan bir fikir; PR'da ayrıca belirt.
- Denetim 1440 px'te en az üç tur; "Çalıştır", açma, tam ekran, kaydırıcı uçları, konsol, azaltılmış hareket, sayfadan çıkış.
- PR'ı birleştirme. Sürüm numarasına, `docs/durum.md`'ye ve güncellemeler klasörüne dokunma. PR sonunda "denetleyemediklerim ve bilinen eksikler".

## Satırlar

| Sürüm | Dal | Parçalar | Ders |
|---|---|---|---|
| v0.52.0 | `elektronik-diyot` | Doğrultucu, Zener, Schottky, köprü, TVS | temel-komponentler |
| v0.53.0 | `elektronik-transistor` | NPN/PNP BJT, N/P kanal MOSFET | aktif-komponentler |
| v0.54.0 | `elektronik-opamp-555` | Op-amp, karşılaştırıcı, 555 | entegreler |
| v0.55.0 | `elektronik-eyleyici` | Röle, DC motor, servo, buzzer, hoparlör | temel-komponentler |
| v0.56.0 | `elektronik-guc` | Doğrusal regülatör, buck, boost, pil | aktif-komponentler |
| v0.57.0 | `elektronik-sensor-1` | MEMS ivmeölçer, jiroskop, barometre | sensorler |
| v0.58.0 | `elektronik-sensor-2` | LDR, fotodiyot, termistör, Hall sensörü, ultrasonik | sensorler |
| v0.59.0 | `elektronik-kucukler` | Kristal, sigorta, buton, anahtar, potansiyometre, konnektör | temel-komponentler |
| v0.60.0 | `elektronik-sayisal` | Mantık kapıları, flip-flop, sayaç, mikrodenetleyici | entegreler |

### Görevler ve en alt kat

- **Doğrultucu diyot.** Görev: dalga geliyor, anahtarı doğru anda açıp kapat, pile yalnız artı yarı geçsin. En alt kat: elektronların önünde bir enerji tepesi var; her birinin ısıl enerjisi farklı, tepeyi aşanlar sayılıyor. Gerilim tepeyi alçaltınca sayı katlanıyor ve I–V eğrisi bu sayımdan çiziliyor.
- **Köprü.** Görev: dört anahtarla iki yarıyı da pile yolla. **Zener.** Görev: kaynak dalgalanırken çıkışı 5,1 V'ta elinle tut. **Schottky.** Aynı tepe, daha alçak; hızlı anahtarlamada geri kaçan yükü yarıştır. **TVS.** Görev: ani darbeyi çip yanmadan yakala; elle yetişilemiyor.
- **BJT.** Görev: gelen fısıltıyı büyük bir vanayı elinle çevirerek büyüt. En alt kat: diyottaki tepe, bu kez yüksekliğini baz ayarlıyor; ince bazı geçen çoğunluk ile orada birleşen azınlık sayılıyor, oranı β. Boz: kırpılma, sesle.
- **MOSFET.** Görev: motoru kapıya dokunmadan, yalnız yaklaştırdığın yükle çalıştır. En alt kat: kapının alanı elektronları yüzeye çekiyor, kaynakla savak arasında kanal oluşuyor.
- **Op-amp.** Görev: iki göstergeyi elinle eşit tut, giriş oynuyor. Sonra op-amp aynı işi yapıyor; geri besleme direncini değiştirince kazancın nereden geldiği görünüyor. **Karşılaştırıcı.** Gürültülü sinyalde "büyük mü" de; histerezis neden gerekiyor.
- **555.** Görev: kondansatör 2/3'e varınca boşalt, 1/3'e inince doldur. Ritmi elinle tut, sonra 555 tutsun; hızlandıkça ses olsun.
- **DC motor.** Görev: komütatör sensin; rotor dönsün diye akımın yönünü doğru anda çevir. **Röle.** Küçük devreyle büyük devreyi aç; bırakınca bobinin geri tepmesi kontağı yakıyor, diyotu nereye koyacağını bul. **Servo.** Kolu verilen açıda elinle tut, sonra geri besleme tutsun. **Hoparlör ve buzzer.** Zarı elinle ileri geri sür, dalgayı çiz, sonra duy.
- **Buck ve boost.** Görev: anahtarı açıp kapatarak çıkışı 5 V'ta tut; bobin ve kondansatör olmadan neden olmadığını gör. Doğrusal regülatör aynı işi farkı yakarak yapıyor; ısıl kamera yan yana. **Pil.** İyonların yolu, iç direnç, ağır yükte çöken gerilim.
- **İvmeölçer.** Görev: yalnız içerideki kütleye bakarak kutunun nasıl eğildiğini bul. **Jiroskop.** Titreşen kütleyi dönerken izle, yana kaymayı oku. **Barometre.** Zarın çökmesinden kaçıncı katta olduğunu bul.
- **Işık, ısı, alan, ses sensörleri.** Görev: gözün kapalıyken yalnız tek bir gerilim iğnesine bakıp dışarıda ne olduğunu bul.
- **Kristal.** Görev: salıncağı iter gibi kuvarsı doğru anda dürt; yalnız kendi frekansında büyüyor. **Buton.** Bir kez bas, devre kaç kez bastığını saysın. **Sigorta.** Hattı yakmadan önce kopacak telin kalınlığını seç.
- **Sayısal.** Görev: anahtarlarla toplama yaptır; kapılardan bellek, bellekten sayaç, sayaçtan işlemci. Son sahnede işlemciyi adım adım sen çalıştırıyorsun.

Bunlar başlangıç fikri. Aynı parçayı daha iyi anlatan bir görev bulursan onu yap ve PR'da neden değiştirdiğini yaz.
