# Elektronik parça sohbeti: nasıl çalışılır

Her sohbet aşağıdaki tablodan **tek satır** alır. Bu dosya plan onayının yerine geçer: Osman satırı yapıştırdıysa plan onaylıdır, soru sormadan başla.

## Sıra

1. `docs/yeni-sohbet.md`, `docs/gorsel-dil.md` 5. ve 8. bölümleri oku. Örnek olarak `led` ve `direnc` sayfalarını tarayıcıda aç; çıta onlar.
2. Satırdaki **ilk parçayı** uçtan uca bitir. Ekran görüntüsünü Osman'a gönder (kapalı, açık, çalışırken) ve beklemeden devam et. İtiraz gelirse kalanlara uygula.
3. Kalan parçalar, sayfalar, testler, denetim, PR.

## Bir parça sayfasında ne olur

Soru sırası hep aynı. Okuyan kişi parçayı ilk kez görüyor olabilir.

1. **Ne işe yarar?** Tek cümle ve gerçek bir kullanım yeri. Hemen altında 3B parça (`<Goruntuleyici>`).
2. **İçinde ne var?** Kabuk açılır, her iç parça tıklanır. "Çalıştır" içeride gerçekten olanı gösterir: akım, alan, yük, hareket. Süs hareketi yok.
3. **Bir değeri oynat.** Tek araç, en çok üç kaydırıcı. Sonuç hem 3B parçada hem tek grafikte görünür. Aynı ekrana sığar.
4. **Nasıl bağlanır?** Şema simgesi ile gerçek bacaklar aynı renkte. Küçük, çalışan bir örnek devre.
5. **Neyi yanlış yaparsan bozulur?** Ters bağlama, aşırı akım, ısı. Sahnede göster, korkutma.
6. **Nasıl seçilir?** Datasheet'te bakılacak en çok dört satır.

Aile sayfası olan yerde (diyotlar gibi) üyeler tek görüntüleyicide seçilir; her üyenin farkı tek cümle ve tek harekettir. Uzun anlatım açılır kutuda durur.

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

| Sürüm | Dal | Parçalar | Ders | Sahnenin kalbi |
|---|---|---|---|---|
| v0.52.0 | `elektronik-diyot` | Doğrultucu, Zener, Schottky, köprü, TVS | temel-komponentler | Eklemde boşaltılmış bölge ileri gerilimde daralıyor, terste genişliyor. Köprüde dalganın eksi yarısı yukarı katlanıyor. |
| v0.53.0 | `elektronik-transistor` | NPN/PNP BJT, N/P kanal MOSFET | aktif-komponentler | Küçük akım ya da gerilim büyük akımı açıyor. MOSFET'te kapıya gerilim verince kanal gözle beliriyor. Anahtar ve yükselteç aynı yük doğrusunda. |
| v0.54.0 | `elektronik-opamp-555` | Op-amp, karşılaştırıcı, 555 | entegreler | Geri besleme iki girişi eşitliyor. 555'in içinde kondansatör 1/3 ile 2/3 arasında dolup boşalıyor, çıkış ona göre atlıyor. |
| v0.55.0 | `elektronik-eyleyici` | Röle, DC motor, servo, buzzer, hoparlör | temel-komponentler | Akım alana, alan harekete dönüyor. Röle açılınca bobinin geri tepmesi ve onu tutan diyot. |
| v0.56.0 | `elektronik-guc` | Doğrusal regülatör, buck, boost, pil | aktif-komponentler | Doğrusal regülatör farkı ısıya çeviriyor, buck anahtarlayıp bobinde saklıyor. Aynı yükte iki verim yan yana. |
| v0.57.0 | `elektronik-sensor-1` | MEMS ivmeölçer, jiroskop, barometre | sensorler | Mikrometrelik kütle yaylarda kayıyor, tarak kondansatörün sığası değişiyor. Jiroskopta titreşen kütleyi Coriolis yana itiyor. |
| v0.58.0 | `elektronik-sensor-2` | LDR, fotodiyot, termistör, Hall sensörü, ultrasonik | sensorler | Işık, sıcaklık, alan ve ses; her birinde fiziksel büyüklüğün gerilime dönüştüğü yer. |
| v0.59.0 | `elektronik-kucukler` | Kristal, sigorta, buton, anahtar, potansiyometre, konnektör | temel-komponentler | Kuvars gerilimle bükülüp belli frekansta çınlıyor. Butonun teması kapanırken birkaç kez sekiyor. |
| v0.60.0 | `elektronik-sayisal` | Mantık kapıları, flip-flop, sayaç, mikrodenetleyici | entegreler | Kapı iki transistör çiftinden kuruluyor; kapılardan bellek, bellekten sayaç, sayaçtan işlemci. |
