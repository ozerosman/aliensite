# 29 · Fizik: üç cisim ve sekiz çizen yıldızlar

**Amaç:** İki cismin yörüngesi tek formül. Üçüncüyü ekleyince formül bitiyor. Kendi sistemimi kurayım; dağılsın, sonra kaosun içindeki düzenli dansı bulayım.

**Oku:** `src/scripts/fizik/cift-sarkac-sahne.ts` (iki kopya ve fark grafiği), `src/scripts/sim/dongu.ts`.

**Yeni dosyalar:** `src/scripts/fizik/uc-cisim.ts` (saf), `src/scripts/fizik/uc-cisim-sahne.ts`, `src/components/fizik/UcCisim.astro`, `tests/uc-cisim.test.ts`, sayfa `src/content/fizik/klasik-mekanik/uc-cisim.mdx` (sira 4).

## Hesap ($G = 1$, düzlem)
- 2–5 cisim, Newton çekimi, **yumuşatma yok**. Uyarlanır adımlı 8(5,3) ya da 5(4) Runge–Kutta (kendin yaz), bağıl hata 1e-10. Çok yakın geçişte adım 1e-9'un altına inerse dur ve "çarpıştılar" de.
- `enerji`, `momentum`, `acisalMomentum`, kütle merkezi.

## Beklenen
- Sekiz: $m = 1,1,1$; $r_1 = (0{,}97000436; -0{,}24308753)$, $r_2 = -r_1$, $r_3 = 0$; $v_3 = (-0{,}93240737; -0{,}86473146)$, $v_1 = v_2 = -v_3/2$. Enerji −1,287142. $T = 6{,}32591398$ sonra başlangıca 1e-6 içinde döner.
- Lagrange üçgeni: eş kütle 1, kenar 1, $\omega = \sqrt3$: bir turda (3,627599) başa döner (±1e-6).
- İki cisim: $a = 1$, toplam kütle 1, $e = 0{,}5$ → periyot 6,283185; 10 turda enerji ±1e-8.
- Pisagor: kütleler 3, 4, 5; yerler (1,3), (−2,−1), (1,−1); durgun. Enerji −12,816667. $t = 70$'e varınca 3 kütleli olan kaçar, 4 ile 5 çift kalır. Enerji sapması 1e-6 altında; tutmazsa rapora yaz.

## Arayüz
- Büyük tuval: cismi sürükle, hız okunu ucundan çek, kütleyi kaydır (boy kütlenin küp köküyle). İzler sönerek kalır, görünüm kütle merkezini izler ve kaçan olunca açılır.
- Hazırlar: sekiz, üçgen, Pisagor, iki yıldız ve gezegen.
- "Az oynat": aynı sistemin milyonda bir kaymış kopyası soluk gider; altta fark logaritmik grafikte. Sekiz uzun süre dayanır, Pisagor dağılır.
- Zaman: hız kaydırıcısı; yakın geçişte görüntü kendiliğinden yavaşlasın ve bunu yazsın.
- Enerjinin ne kadar oynadığı tek küçük sayı.
