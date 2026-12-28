# 35 · Astronomi: evreni kendin tarif et

**Amaç:** Madde, ışınım ve karanlık enerjiyi ben koyayım; evren ona göre genişlesin, dursun ya da çöksün. Sonra kendi evrenimle gökyüzünün neye benzeyeceğini göreyim.

**Oku:** `src/scripts/astronomi/kozmoloji.ts` (var olan işlevleri yeniden yazma, düz evren için onlar kalsın), `tests/` altındaki kozmoloji testi, `src/scripts/astronomi/donme-egrisi-sahne.ts` (`paket-3`'te).

**Yeni dosyalar:** `src/scripts/astronomi/friedmann.ts` (saf), `friedmann-sahne.ts`, `src/components/astronomi/Friedmann.astro`, `tests/friedmann.test.ts`, sayfa `src/content/astronomi/galaksiler/evrenin-tarifi.mdx` (sira 3).

## Hesap
- $E^2(a) = \Omega_ra^{-4} + \Omega_ma^{-3} + \Omega_ka^{-2} + \Omega_\Lambda a^{-3(1+w)}$, $\Omega_k = 1 - \sum\Omega$. $a(t)$ geçmişe ve geleceğe; dönüş noktası, büyük patlamasız çözüm ve $w < -1$ (büyük yırtılma) ayrıca tanınır.
- Uzaklıklar: eş hareketli, enine (eğrilik için sin/sinh), parlaklık $(1+z)$, açısal $/(1+z)$. Parçacık ufku, olay ufku, Hubble yarıçapı.

## Beklenen ($H_0 = 67{,}4$; $\Omega_m = 0{,}315$; $\Omega_r = 9{,}2\cdot10^{-5}$; düz)
- Yaş 13,7907 milyar yıl. z = 1 → 5,8407 · 3 → 2,1384. Eş hareketli: z = 0,5 → 1951,3 · 1 → 3400,9 · 3 → 6504,6 · 1089 → 13864,2 Mpc (±%0,05).
- Hızlanmanın başlaması z = 0,6322. Açısal uzaklığın tepesi z = 1,588. Parçacık ufku 46,13, olay ufku 16,68 milyar ışık yılı.
- $H_0 = 70$: yalnız madde → yaş 9,3123; boş evren → 13,9685. $\Omega_m = 2$, başka şey yok: en büyük $a = 2$, sonra çöker; genişleme ve çöküş simetrik (±1e-4).

## Arayüz
- $(\Omega_m, \Omega_\Lambda)$ düzleminde bir nokta sürüklerim; düzlem bölgelere ayrılı (sonsuza genişler, çöker, patlamasız), sınırları hesaptan. Yanında $a(t)$ eğrisi, bugün sabit, geçmiş ve gelecek değişir.
- "Genişleyen ızgara": galaksiler eş hareketli yerlerinde, araları açılır; bir galaksiden çıkan ışık yolda uzar, rengi kayar. Galaksilerin kendisi büyümez. Hangisine geçersem geçeyim merkez benmişim gibi görünür: tıklayınca bakış oraya geçer.
- Uzay-zaman çizimi (eş hareketli uzaklık–zaman): geçmiş ışık konisi, Hubble yarıçapı, olay ufku. Işıktan hızlı uzaklaşan galaksiyi hâlâ görebildiğim bölge boyalı.
- "Aynı boyda galaksi": z arttıkça açısal boyu küçülür, sonra yeniden büyür.
- Tip Ia noktaları gerekiyorsa **uydurma**: "bugünkü değerlerden üretilmiş örnek" yaz. Ölçülen değerlerin kaynağı `kozmoloji.ts`'teki.
