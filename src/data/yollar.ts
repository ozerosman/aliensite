// FİKİR YOLLARI (v0.43.1): aynı fikrin geçtiği sayfalar. Yeni yol = bu listeye bir kayıt; yeni sayfa = bir durak.
// Harita (/yollar/) ve sayfa altındaki "Aynı fikir başka yerde" bölümü buradan üretilir (src/lib/yollar.ts).
// sayfa: içerik adresi (src/content altındaki yol, uzantısız). Yanlış adres derlemeyi durdurur.
// cumle: fikrin O sayfada nasıl göründüğü; sayfada gerçekten anlatılan bir şey olmalı.
export interface Yol { id: string; ad: string; fikir: string; duraklar: { sayfa: string; cumle: string }[] }

export const yollar: Yol[] = [
  { id: 'salinim', ad: 'Salınım', fikir: 'Bir şey dengeye geri çekiliyor ama hızı onu dengenin öbür yanına geçiriyorsa salınım var.', duraklar: [
    { sayfa: 'fizik/klasik-mekanik/basit-sarkac', cumle: 'Yerçekimi geri çekiyor, kütlenin hızı dengeyi aşırıyor.' },
    { sayfa: 'elektronik/temel-komponentler/bobin', cumle: 'LC devresi yaylı kütleyle aynı denklemi çözüyor: yük konum, bobin kütle.' },
    { sayfa: 'matematik-tezgahi/karmasik-seriler/karmasik-sayilar', cumle: 'Birim çemberde dönen bir ok; salınım onun bir eksendeki izi.' },
    { sayfa: 'matematik-tezgahi/karmasik-seriler/fourier-serisi', cumle: 'Köşeli dalga bile basit salınımların toplamı.' },
    { sayfa: 'fizik/lazer-ve-optik/kovuk-modlari', cumle: 'Gitar teli gibi: iki ayna arasında yalnız boyuna uyan dalgalar yaşıyor.' },
    { sayfa: 'fizik/kuantum-mekanigi/cipte-kubit', cumle: 'LC devresinin basamakları eşit; bobinin yerine Josephson eklemi girince eşitlik bozuluyor ve iki basamak ayrılıyor.' },
    { sayfa: 'projeler/dikey-inis-roketi', cumle: 'Kontrol kazancı yükselince geciken motor düzeltmeyi hataya çeviriyor, roket salınıyor.' },
  ] },
  { id: 'ust-uste', ad: 'Üst üste binme', fikir: 'İki dalga buluşunca toplanır. Bazen büyürler, bazen birbirini söndürürler.', duraklar: [
    { sayfa: 'fizik/dalga-optigi/cift-yarik', cumle: 'İki yarıktan gelen ışık ekranda çizgi çizgi toplanıyor.' },
    { sayfa: 'fizik/dalga-optigi/kirinim', cumle: 'Aralık çoğalınca ışık birkaç ince çizgide toplanıyor.' },
    { sayfa: 'fizik/dalga-optigi/girisimolcer', cumle: 'Toplamın değişmesi aynanın nanometre kaydığını söylüyor.' },
    { sayfa: 'fizik/lazer-ve-optik/kovuk-modlari', cumle: 'Bir turdan sonra kendisiyle uyuşmayan dalga kendini söndürüyor.' },
    { sayfa: 'matematik-tezgahi/karmasik-seriler/fourier-serisi', cumle: 'Harmonikler toplandıkça şekil beliriyor.' },
  ] },
  { id: 'bol-topla', ad: 'Böl ve topla', fikir: 'Bütünü hesaplayamıyorsan hesabını bildiğin küçük parçalara böl, sonra topla.', duraklar: [
    { sayfa: 'fizik/elektromanyetik-teori/cizgi-yuku', cumle: 'Çubuğu noktalara bölüp itişlerini topluyorum.' },
    { sayfa: 'fizik/elektromanyetik-teori/yuklu-disk', cumle: 'Diski halkalara bölüyorum.' },
    { sayfa: 'fizik/elektromanyetik-teori/yuklu-kure', cumle: 'Küreyi disklere dilimliyorum.' },
    { sayfa: 'matematik-tezgahi/koordinat-sistemleri/kuresel-hacim-elemani', cumle: 'Parçanın hacmi: küreselde küçük kutunun kenarları.' },
    { sayfa: 'matematik-tezgahi/integraller/cok-katli-integral', cumle: 'Toplamanın sırası değişince ne oluyor.' },
  ] },
  { id: 'yakindan', ad: 'Yakından bakınca', fikir: 'Karmaşık bir şeye yeterince yaklaşınca basitleşir. Ne kadar yaklaşmak gerektiği asıl sorudur.', duraklar: [
    { sayfa: 'matematik-tezgahi/fonksiyonlar/limit-ve-sureklilik', cumle: 'Noktaya varmadan ona yaklaşmak.' },
    { sayfa: 'matematik-tezgahi/fonksiyonlar/turev', cumle: 'Yaklaştıkça eğri düzleşiyor, doğruya benziyor.' },
    { sayfa: 'matematik-tezgahi/fonksiyonlar/taylor-serisi', cumle: 'Bir noktada uyan polinom, terim ekledikçe daha uzağa uyuyor.' },
    { sayfa: 'fizik/klasik-mekanik/basit-sarkac', cumle: 'Küçük açıda sarkaç yay gibi; büyük açıda bu yalan oluyor.' },
    { sayfa: 'fizik/elektromanyetik-teori/yuklu-disk', cumle: 'Yüzeye yaklaşınca alan uzaklıktan bağımsız.' },
    { sayfa: 'fizik/analog-kutlecekim/suda-ufuk', cumle: 'Ufka yaklaşınca her tümsek aynı: akış ve dalga hızı farkı bir doğruya dönüyor, geriye tek sayı, κ, kalıyor.' },
    { sayfa: 'projeler/dikey-inis-roketi', cumle: 'Eğimi küçük tutunca roketin dönmesi bir yaylı kütle denklemine iniyor; kazancı oradan okuyorum.' },
  ] },
  { id: 'alan', ad: 'Alan ve yokuş', fikir: 'Her noktaya bir sayı yaz; alan, o sayıların yokuşudur.', duraklar: [
    { sayfa: 'matematik-tezgahi/fonksiyonlar/gradyan', cumle: 'Yokuşun en dik yönü. Elektrik alanı da potansiyelin yokuşu.' },
    { sayfa: 'matematik-tezgahi/koordinat-sistemleri/grad-div-curl', cumle: 'Yokuş, kaynak ve dönme; üç koordinat sisteminde.' },
    { sayfa: 'fizik/elektromanyetik-teori/poisson', cumle: 'Boşlukta her noktanın potansiyeli komşularının ortalaması.' },
    { sayfa: 'fizik/elektromanyetik-teori/goruntu-yuku', cumle: 'Sınırda aynı değeri veren başka bir düzen, aynı alanı veriyor.' },
    { sayfa: 'elektronik/temel-komponentler/kondansator', cumle: 'Alanı iki levhanın arasına kapatıp yük biriktirmek.' },
  ] },
  { id: 'kirilma', ad: 'Sınırda kırılma', fikir: 'Bir ortamdan ötekine geçen şey sınırda yön değiştirir.', duraklar: [
    { sayfa: 'fizik/isin-optigi/kirilma', cumle: 'Işık en kısa süren yoldan gidince Snell yasası çıkıyor.' },
    { sayfa: 'fizik/isin-optigi/mercek', cumle: 'Eğri yüzeyde her ışın başka açıyla kırılıyor; odak bundan.' },
    { sayfa: 'fizik/isin-optigi/renkler', cumle: 'Her renk biraz farklı kırılıyor: tayf ve gökkuşağı.' },
    { sayfa: 'astronomi/teleskop/icinde', cumle: 'Teleskobun her yüzeyinde aynı yasa.' },
    { sayfa: 'fizik/elektromanyetik-teori/iki-dielektrik', cumle: 'Işık değil alan çizgisi kırılıyor; sebep sınırda biriken yük.' },
  ] },
  { id: 'isik', ad: 'Işığın doğuşu', fikir: 'Işık, enerjisi fazla gelen bir şeyin o fazlayı bırakmasıyla çıkar.', duraklar: [
    { sayfa: 'astronomi/gunes-sistemi/merkeze-yolculuk', cumle: "Güneş'in çekirdeğinde protonlar birleşiyor; foton yüzeye yavaş yavaş çıkıyor." },
    { sayfa: 'elektronik/temel-komponentler/led', cumle: 'Elektron daha düşük bir düzeye iniyor, aradaki fark tek renk foton.' },
    { sayfa: 'fizik/lazer-ve-optik/nufus-tersleme', cumle: 'Üst düzeyi alttakinden kalabalık tutmak.' },
    { sayfa: 'fizik/lazer-ve-optik/lazer-kosullari', cumle: 'Gelen foton bir eşini daha çıkarıyor; ışık çoğalıyor.' },
    { sayfa: 'astronomi/samanyolu/yildizlarin-haritasi', cumle: 'Bir yıldızın rengi yüzeyinin sıcaklığını söylüyor.' },
    { sayfa: 'astronomi/gunes-sistemi/gezgin', cumle: "Güneş'ten ışık gönder, gezegenlere ne zaman vardığını izle." },
  ] },
  { id: 'gor-olc', ad: 'Ne görüyorsun, ne ölçüyorsun', fikir: 'Gözüne ulaşan ışıkla, her yeri aynı anda ölçseydin bulacağın şey ayrı şeylerdir. Işığın yolculuğu ikisinin arasına girer.', duraklar: [
    { sayfa: 'fizik/ozel-gorelilik/isik-hizina-yaklasan-tren', cumle: 'Trenin ölçülen boyu kısalıyor; görünen hali ışığın varış süresi, renk ve sapmayla ayrıca değişiyor.' },
    { sayfa: 'fizik/ozel-gorelilik/isik-saati-ve-uzay-zaman', cumle: 'Aynı anda olmak çerçeveye bağlı; çizimde iki gözlemcinin "şimdi"si farklı çizgiler.' },
    { sayfa: 'astronomi/gunes-sistemi/gezgin', cumle: "Güneş'ten çıkan ışık gezegenlere vardığında gördüğüm, o anki halleri değil." },
    { sayfa: 'fizik/dalga-optigi/girisimolcer', cumle: 'Ölçtüğüm şey ışığın yol farkı; aynanın kaymasını ondan çıkarıyorum.' },
  ] },
  { id: 'gok', ad: 'Aynı gök', fikir: 'Ayetin andığı, gözün gördüğü ve hesabın çizdiği aynı gökyüzü. Biri ötekinin kanıtı değil; yan yana duruyorlar.', duraklar: [
    { sayfa: 'kuran/sureler/sems', cumle: "Güneş'e, ardından gelen Ay'a, gündüze ve geceye yemin." },
    { sayfa: 'kuran/sureler/tarik', cumle: 'Gece beliren yıldız; hangisi olduğunu ayet söylemiyor.' },
    { sayfa: 'kuran/sureler/yasin', cumle: '"Her biri bir felekte yüzüyor": felek kelimesinin yolu.' },
    { sayfa: 'astronomi/gokyuzu/takimyildizlari', cumle: 'Bu gece bulunduğun yerden ne görünüyor.' },
    { sayfa: 'astronomi/samanyolu/yildizlarin-haritasi', cumle: 'Aynı gökteki yıldızlar, bu kez sıcaklıklarına göre dizili.' },
    { sayfa: 'astronomi/gunes-sistemi/dunyadan-bakinca', cumle: 'Mevsim, tutulma ve geri giden Mars; aynı anda uzaydan ve yerden.' },
    { sayfa: 'astronomi/teleskop/bu-gece', cumle: 'Kendi teleskobumla bu gece neye bakabilirim.' },
  ] },
  { id: 'yerin-gunesi', ad: 'Bir yerin güneşi', fikir: 'Eski bir yeri kurarken ışığını o yerin ve o yılların Güneş hesabından alıyorum.', duraklar: [
    { sayfa: 'kadim/medeniyetler/gobeklitepe', cumle: 'Taşların gölgesi günün saatine göre yürüyor.' },
    { sayfa: 'kadim/medeniyetler/uruk', cumle: "MÖ 3300'ün gökyüzü altında Geç Uruk." },
    { sayfa: 'kadim/medeniyetler/eratosthenes', cumle: "MÖ 240'ın Güneş'iyle Syene'deki kuyu ve İskenderiye'deki gölge; yılı ve günü değiştiriyorsun." },
    { sayfa: 'kuran/vahiy/mekke-sokaklari', cumle: '7. yüzyıl başında Mekke; vadi ve dağlar gerçek yükseklikten.' },
    { sayfa: 'kuran/vahiy/medine-sokaklari', cumle: 'Hurma bahçeleri ve lav taşlıkları arasında Medine.' },
    { sayfa: 'kuran/vahiy/zulmecaz-panayiri', cumle: 'Akşam olunca ateş başları.' },
  ] },
  { id: 'kok', ad: 'Kökten dala', fikir: 'Bir kelimenin anlamı, aynı kökten çıkan ötekilerle birlikte açılır.', duraklar: [
    { sayfa: 'kuran/kokler/kok-agi', cumle: 'Bir kök seç, Kuran boyunca nerelerde geçtiğini gör.' },
    { sayfa: 'kuran/sureler/fatiha', cumle: 'Yirmi dokuz kelimenin her birinin kökü.' },
    { sayfa: 'kuran/sureler/alak', cumle: 'İlk ayetlerin kelimelerinden bütün Kuran’a yol.' },
    { sayfa: 'kuran/sureler/duha', cumle: 'Kuşluk ışığı ve çöken gece, kelime kelime.' },
  ] },
  { id: 'kendi-yonu', ad: 'Değişmeyen yön', fikir: 'Bir dönüşüm her şeyi değiştirirken bazı şeylerin yalnız boyu değişir. Sistemi tanımak için onları ara.', duraklar: [
    { sayfa: 'matematik-tezgahi/lineer-cebir/matris-donusumdur', cumle: 'Matris düzlemi döndürüyor, uzatıyor, kaydırıyor.' },
    { sayfa: 'matematik-tezgahi/lineer-cebir/ozdeger-ozvektor', cumle: 'Yönü değişmeyen oklar ve kaç kat uzadıkları.' },
    { sayfa: 'fizik/lazer-ve-optik/kovuk-modlari', cumle: 'Aynalar arasında bir turdan sonra biçimi değişmeyen demetler.' },
  ] },
  { id: 'icini-ac', ad: 'İçini açmak', fikir: 'Bir şeyin nasıl çalıştığını anlamanın yolu kabuğunu açıp içine bakmak.', duraklar: [
    { sayfa: 'astronomi/gunes-sistemi/gezegenlerin-ici', cumle: 'Kimsenin inmediği çekirdekleri nereden biliyoruz.' },
    { sayfa: 'astronomi/gunes-sistemi/merkeze-yolculuk', cumle: "Güneş'in ve Dünya'nın merkezine katman katman." },
    { sayfa: 'astronomi/teleskop/icinde', cumle: 'Işığın teleskobun içindeki yolu.' },
    { sayfa: 'elektronik/temel-komponentler/direnc', cumle: 'Karbon film, tel sargı, varistör: kabuğun altında ne var.' },
    { sayfa: 'elektronik/temel-komponentler/kondansator', cumle: 'Yedi kondansatörün içi.' },
    { sayfa: 'astronomi/galaksiler/carpisma', cumle: 'Yıldızları başlangıç halkasına göre boyayınca çarpışma bir galaksiyi halka halka açıyor: kuyruğa dış halkalar gidiyor, merkez içeride kalıyor.' },
  ] },
  { id: 'kart', ad: 'Karta giden yol', fikir: 'Şemadaki simgeden elde tutulan karta kadar.', duraklar: [
    { sayfa: 'elektronik/temel-komponentler/pasif-ve-aktif', cumle: 'Parçaların aile haritası.' },
    { sayfa: 'elektronik/temel-komponentler/direnc', cumle: 'Renk kodu, tolerans ve ne zaman yanacağı.' },
    { sayfa: 'elektronik/temel-komponentler/led', cumle: 'Seri direnç neden şart.' },
    { sayfa: 'elektronik/laboratuvar/masa', cumle: 'Devreyi önce breadboard’da kurup osiloskopta görmek.' },
    { sayfa: 'projeler/utuyle-pcb', cumle: 'Yolları ütüyle bakıra geçirip kartı basmak.' },
    { sayfa: 'projeler/dikey-inis-roketi', cumle: 'Kart uçuşta ne yapıyor: sensörden işlemciye, sürücüye, her adım kaç milisaniye.' },
  ] },
  { id: 'kervan', ad: 'Kervan yolu', fikir: 'Bir yolu şematik bir çizgi olarak koyuyorum; üstünde yürüyeni değil, yeri, ışığı, ayak sırasını ve tozu gösteriyorum.', duraklar: [
    { sayfa: 'kuran/sureler/kureys', cumle: 'Kışın güneye, yazın kuzeye giden yol; iki mevsimin sıcaklığı yan yana, müfessirin açıklaması ayrı yerde.' },
    { sayfa: 'kuran/sureler/fil', cumle: 'Tâif ile Mekke arasında sabit bir çizgi; koordinatını bulamadığım yere nokta koymuyorum.' },
    { sayfa: 'kuran/sureler/adiyat', cumle: 'Koşan atın ağır çekimi: ayakların yere basma sırası, toz ve taşın taşa çarptığı an.' },
    { sayfa: 'kuran/vahiy/zulmecaz-panayiri', cumle: 'Panayırda çadırlar, tezgâhlar ve develer; hepsi adsız ve temsilî.' },
    { sayfa: 'kuran/vahiy/mekke-sokaklari', cumle: 'Yolun vardığı yer: vadi ve dağlar gerçek yükseklikten, her yapı kaynaklı ya da temsilî.' },
  ] },
];
