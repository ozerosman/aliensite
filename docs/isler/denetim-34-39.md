# 34–39 denetimi (29 Aralık 2026)

Merkez 2, `paket-4` dalı. Yalnız hesap, testler ve tür hataları; görünüşe bakılmadı, sahneler tarayıcıda açılmadı, hiçbiri yayında değil. `main` (v0.80.0) ve `paket-3` düzeltmeleri dala birleştirildi, çakışma çıkmadı. Tür hatası yoktu.

| İş | Hesap | Bu denetimde düzeltilen |
|---|---|---|
| 34 · Kara deliğe iniş | doğru | yok |
| 35 · Evrenin tarifi | dört yerde yanlıştı | olay ufku, kader, yaş, büyük yırtılma |
| 36 · Rüzgâr tüneli | gövde doğru, çıkış kenarı patlıyordu | çıkış koşulu, kısa testin penceresi |
| 37 · Kimyasal bağ | doğru | yok |
| 38 · Hata düzeltme | doğru | yok |
| 39 · Ufuktan ışıma | doğru, bir testi yanlış şeyi ölçüyordu, sahnesi süreyi kısa alıyor | K = 0,3 testi |

## 34 · Kara deliğe iniş
- Sapma, gölge, frekans kayması, öz süre iş metniyle tutuyor. Diskin yaklaşan yanı gerçekten parlak yan (ışın izleyiciyle g = 1,307 ve 0,595).
- Shader'ın TS kopyasını 4500 rastgele ışında ince adımlı integralle kıyasladım: sonuç (gök, disk, ufuk) hepsinde aynı, bir ışında açı farkı 1e-3'ü aşıyor (2,3e-3). GLSL'in kendisi çalıştırılmadı, yalnız kopyayla satır satır aynı olduğu okundu.
- **Sahne için:** "Bırak kendini" kipinde Doppler ya da çekim kayması tek başına kapatılınca ufukta sıçrama var (Doppler kapalıyken g 20'den 1'e). Bu ayırma duran göze göre yapılıyor, ufukta duran göz yok. İkisi açıkken sıçrama yok. Düşüş kipinde bu iki düğme birlikte çalışmalı ya da kapalı durmalı.

## 35 · Evrenin tarifi
- İş metnindeki bütün sayılar tutuyordu; hatalar metnin denemediği yerlerdeydi:
  - Çöken evrende olay ufku eksikti: Ωm = 2 için 3,1416 c/H₀ çıkıyordu, doğrusu 3π/2 = 4,7124. Işık çöküşün a = 0'da bittiği yere kadar gider, kod a = 1'de kesiyordu.
  - Kader 30 milyar yıllık çizim penceresine bağlıydı: düzlemde denenen 1830 noktanın 389'unda çöken evrene "Sonsuza genişler" diyordu (Ωm = 1,1 gibi).
  - Yaşı 20 milyar yılı geçen evrende yaş boş kalıyor, ekranda "yok (sıçrama)" yazıyordu (H₀ = 40, boş evren).
  - w, −1'e yakınken büyük yırtılma zamanı %0,5–0,7 kısa çıkıyordu (w = −1,05: 230,9 yerine 232,6 milyar yıl).
- Düzeltince 1830 noktanın hepsi analitik sınırlarla aynı. Üç yeni test eklendi.

## 36 · Rüzgâr tüneli
Schäfer–Turek kıyası, D = 20, akış oturduktan sonra (yeni çıkış koşuluyla):

| Nicelik | Kıyas | D = 10 | D = 14 | D = 20 | D = 20'nin aralığa uzaklığı |
|---|---|---|---|---|---|
| Re = 20, C_d | 5,57–5,59 | 5,660 | – | 5,632 | %0,8 |
| Re = 100, C_d en büyük | 3,22–3,24 | 3,119 | 3,345 | 3,286 | %1,4 |
| Re = 100, C_l en büyük | 0,99–1,01 | 0,667 | 0,927 | 0,947 | %4,3 |
| Re = 100, St | 0,295–0,305 | 0,306 | 0,301 | 0,302 | içinde |

- İstenen %5 tutuyor. C_d en büyük değer D ile tekdüze yaklaşmıyor (önce altında, sonra üstünde); C_l tekdüze yaklaşıyor.
- D = 20, Re = 100 koşusu bu makinede yaklaşık 2 dakika. Testte D = 14 kopyası var. Eski pencere (8500–12 000. adım) akış oturmadan ölçüyordu; 14 000–18 000 oldu, C_d toleransı %6'dan %5'e indi. |C_l| toleransı %8 kaldı.
- **Patlama:** sahnenin kendi ayarında (240 × 104, U = 0,065) ilk girdap çıkışa varınca bütün alan geçersiz sayıya dönüyordu: silindir Re = 300'de yaklaşık 3700., dik levha Re = 120'de 2900. adımda. Çıkış basıncı tutmuyor, kenardan içeri dönen akışı büyütüyordu. Yeni çıkış yoğunluğu ses dalgasını yansıtmadan tutuyor ve içeri akışı kesiyor. Sekiz şekil 30 000 adım sağlam, ortalama yoğunluk 0,996–1,012. Testi eklendi.
- Kanat: kaldırmanın işareti doğru, bakışık kanat 0°'de sıfır veriyor.
- **Sahne için:** hücum açısı 40°'ye kadar kaldırma katsayısı düşmüyor (Re = 200: 9° → 0,57 · 15° → 0,76 · 25° → 1,11 · 40° → 1,62; eski çıkış koşuluyla ölçüldü). "Belli açıdan sonra kaldırma düşer" yazılmasın; akışın ayrıldığı ve sürüklemenin arttığı söylenebilir.
- Elle çizilen şekilde kenar yarım hücre sayılıyor ve Reynolds hâlâ son seçilen şeklin boyuyla hesaplanıyor.

## 37 · Kimyasal bağ
- LCAO sayılarının hepsi, virial ve 2p örtüşmeleri tutuyor.
- Tam çözüm toleransın içinde ama biraz derin: R = 2'de −0,603131 (doğrusu −0,602634), dip R = 1,993 ve 2,806 eV (doğrusu 1,997 ve 2,793). Izgara 120 × 168 olunca −0,602759'a yaklaşıyor.
- **Sahne için:** ekrana 2,81 eV yazılacaksa "ızgara hatası 0,01 eV" notu gerekir, ya da 2,79 iş metnindeki değer olarak verilir.

## 38 · Hata düzeltme
Bağımsız kıyas: PyMatching ve NetworkX, yüzler iş metninden ayrıca kuruldu.

- Yüzler d = 3, 5, 7, 9'da aynı. d = 3'ün 512 durumluk toplamı dört p'de de tutuyor. Tekrar kodu tutuyor.
- Blossom: küçük kümede 6000 rastgele grafik tam başvuruyla, 16–60 düğümde 300 grafik NetworkX ile aynı ağırlığı veriyor. Testte yalnız 9 düğüme kadar deneniyor.

| Kip | p | d = 5 site | d = 5 PyMatching | d = 9 site | d = 9 PyMatching |
|---|---|---|---|---|---|
| 2B | 0,093 | 0,1051 | 0,1067 | 0,1036 | 0,1038 |
| 2B | 0,103 | 0,1299 | 0,1308 | 0,1386 | 0,1396 |
| 3B | 0,024 | 0,0599 | 0,0576 | 0,0453 | 0,0446 |
| 3B | 0,029 | 0,0955 | 0,0887 | 0,1028 | 0,0967 |

- 3B'deki yüzde birkaçlık fazlalığın büyük kısmı, eşit ağırlıklı çözümler arasındaki seçimden geliyor: eşitliği rastgele bozunca p = 0,034'te 0,135 → 0,130 (PyMatching 0,128). Ağırlık en az olduğu için hata sayılmaz.
- **Eşik:** d = 5 ve 9 eğrileri 0,103'te değil, yaklaşık 0,0945'te kesişiyor (iki programda da); 3B'de yaklaşık 0,0275. 0,103 ve 0,029 sonsuz büyük kodun değeri. İş metninin aralığında ama 2B testi sınıra yakın: p = 0,093'te iki eğri yalnız 0,0016 ayrı, 20 000 denemenin gürültüsü 0,003. Test tohum sabit olduğu için geçiyor; tohum değişirse kalabilir.
- **Sahne için:** grafik çizgisi "eşik ≈ %10,3" diyor, eğriler %9,5 civarında kesişiyor; "çok büyük kodlarda %10,3" yazılmalı. Worker d = 9'da 1600 (2B) ve 450 (3B) deneme yapıyor, kesişim bu sayıyla gürültüde kalıyor.

## 39 · Ufuktan ışıma
Denetim sürerken sahnesi de geldi (`6eefb15`); tür hatası yok, site derleniyor. Sahneden yalnız worker'ın hesabı nasıl çağırdığına bakıldı.

- Beş satır tutuyor; dördünü iki kat sık ızgara ve yarım adımla da koştum, en büyük fark 1e-4. Norm korunuyor. Worker'ın kaba adımı (0,22) beş satırda da aynı sayıyı veriyor.
- Benzetim ile formül arasındaki küçük fark fizik: dağınım paketin ortalama frekansını 0,05'ten 0,0503'e kaydırıyor. Formül gerçek frekansta alınınca (ω₀ = 0,05) κ = 0,1'de 0,04818 / 0,04815, κ = 0,2'de 0,26871 / 0,26818, κ = 0,3'te 0,54968 / 0,54795.
- **İş metnindeki tablonun ilk satırı erken kesilmiş:** κ = 0,1, ω₀ = 0,02 için 0,38749 süre 1100'ün değeri; paket geniş olduğundan daha oturmuyor. Süre 1500 ve sonrasında 0,40026–0,40028, gerçek frekansta formül de 0,40028. Test tablodaki süreyle doğru, değiştirilmedi.
- **K = 0,3 testi yanlış şeyi ölçüyordu:** süre 1000'de paket ufka varmamış oluyor, bulunan 0,0045 "sapma" değil, yarım kalmış koşu. Süre 3000'de 0,1846, 4000'de 0,1870. Gerçek frekansta formül 0,396; sapma gerçek, sayısı farklı. Test düzeltildi.
- **Sahnede hata:** worker süreyi hep 1000–1100 alıyor, K ve ω₀ kaydırıcısına bakmıyor. κ = 0,2, ω₀ = 0,05'te sahnenin göstereceği ve oturmuş değer:

| K | sahnede | oturmuş |
|---|---|---|
| 1,5 | 0,268 | 0,268 |
| 0,6 | 0,246 | 0,278 |
| 0,45 | 0,126 | 0,265 |
| 0,3 | 0,004 | yaklaşık 0,187 |

- Küçük ω₀'da da aynı: κ = 0,3, ω₀ = 0,02'de 1,73 yerine 1,92. Denediğim noktalarda süre 1500, K = 1,5 (ω₀ = 0,02) ve K = 0,6 (ω₀ = 0,05) için yetti; K = 0,45 için 2000, K = 0,3 için 4000 gerekti. Küçük K ile küçük ω₀ birlikte denenmedi. Sahnedeki zaman ekseni de bu süreyi kullandığı için düzeltmeyi sahneyi kurana bırakıyorum.
- Ölçüm noktaları grafikte ω₀'a konuyor; küçük K'da paketin gerçek frekansına (ω = −0,6k + F(k)) konmalı, yoksa ısıl eğriden sapma yanlış görünür.

## Bakılmayanlar
- Sahnelerin hiçbiri tarayıcıda açılmadı, worker'lar tarayıcıda çalıştırılmadı. 39'un sahne dosyası baştan sona okunmadı.
- 36: D = 20'den ince ızgara, Re > 300.
- 38: d = 7 için bağımsız eşik kıyası.
- Bütün test takımı bu makinede yaklaşık 7 dakika sürüyor (denetimden önce 4,5); ağırlık 36, 38 ve 39'da.
