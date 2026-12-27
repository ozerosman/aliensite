# 21 · Fizik: titreşen levha

**Amaç:** Kare bir zara parmağımla vurayım, dalgalar kenardan dönsün. Sonra belli bir frekansta sürekli titreteyim, kum taneleri kıpırdamayan çizgilere toplansın.

**Oku:** `src/scripts/sim/dongu.ts`, `grafik.ts`, `src/scripts/ses/ortak.ts`.

**Yeni dosyalar:** `src/scripts/fizik/levha.ts` (saf), `src/scripts/fizik/levha-sahne.ts`, `src/components/fizik/Levha.astro`, `tests/levha.test.ts`, sayfa `src/content/fizik/klasik-mekanik/titresen-levha.mdx` (sira 3).

## Hesap
- Kenarı sabit gergin kare zar: $u_{tt} = c^2\nabla^2u - 2\gamma u_t$ + itme. Kenar 1, $c = 1$. 129×129 ızgara, ikinci mertebe sonlu fark, $\Delta t = 0{,}5\,\Delta x$. Diziler bir kez ayrılır.
- Öz frekanslar $f_{mn} = \frac12\sqrt{m^2+n^2}$.
- Kum: taneler yerel titreşim genliğiyle orantılı rastgele kayar, genliğin sıfır olduğu çizgilerde kalır (**kabul**, sayfada yazılacak). 6000 tane, tohumlu.
- Maske: daire zar da seçilebilsin (ızgarada merdiven kenar, yaklaşık diye yaz).

## Beklenen
- $f_{11} = 0{,}707107$, $f_{12} = 1{,}118034$, $f_{22} = 1{,}414214$, $f_{13} = 1{,}581139$, $f_{23} = 1{,}802776$. Simülasyonda öz şekille başlatıp ölçülen frekans ±%0,2.
- Sönümsüz, itmesiz enerji 5000 adımda %0,1'den az sapar (yarım adımlı enerji tanımıyla).
- $f_{22}$ ile ortadan **kaymış** bir noktadan sürülünce kumun en az %60'ı iki orta çizginin 0,06 yakınına toplanır. Tam ortadan sürülünce (2,2) hiç uyanmaz: orta nokta onun düğümü.
- $f_{12}$ ile $f_{21}$ aynı frekansta: sürme noktasını köşegende kaydırınca düğüm çizgisi köşegen olur.
- Daire: ikinci ile birinci frekansın oranı 1,593 (±%2).

## Arayüz
- Zar üstten ve hafif eğik; yükseklik renkle ve gölgeyle. Tıklayınca vuruyorum, sürükleyince iz bırakarak itiyorum. Çizim 2B tuvalde `ImageData` ile; üç boyutlu kütüphane yok.
- "Sürekli titret": frekans kaydırıcısı, öz frekanslar kaydırıcının altında işaretli; yakınına gelince titreşim büyür. Titretme noktası sürüklenir.
- "Kum serp", "Sustur", kare ve daire seçimi. Frekansı duymak için isteğe bağlı ses (1 birim = 220 Hz diye yaz), varsayılan kapalı.
- 60 kare/s hedefi: adımları ölç, yetişmiyorsa ızgarayı 97'ye düşür.
