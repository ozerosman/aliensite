# 07 · Takımyıldızları zamanla bozulsun

**Amaç:** Takımyıldızları sayfasında (`/astronomi/gokyuzu/takimyildizlari/`) bir kaydırıcı olsun: 100 bin yıl öncesinden 100 bin yıl sonrasına. Çekince her yıldız kendi hızıyla kaysın, Büyük Ayı'nın kepçesi gözün önünde bozulsun. Bugünkü şekil arkada silik kalsın.

**Oku:** `src/scripts/astronomi/gokyuzu-cizim.ts` (`Y` dizisinin kurulduğu yer, `gokCiz`, `yanCiz`, kaydırıcılar, `kay`), `src/scripts/astronomi/gokyuzu.ts` (`yon`, `birim`, `nokta`), `src/components/astronomi/Gokyuzu.astro`, `tests/gokyuzu-takim.test.ts`.

## Veri hazır, yenisini arama
`public/astronomi/gokyuzu-hiz.json` › `hiz`: `gokyuzu.json` ile **aynı sırada**, yıldız başına üç tam sayı:
1. öz hareket doğuya, mas/yıl (cos dec içinde, tekrar çarpma),
2. öz hareket kuzeye, mas/yıl,
3. görüş doğrultusu hızı, 0,1 km/s; artı uzaklaşıyor.

`gokyuzu.json` içinde yıldız altı sayı: RA ve Dec (binde bir derece), kadir×100, renk×100, uzaklık (0,1 parsek), takım. Uzaklığı bilinmeyen 105 yıldızda uzaklık 0 ya da eksi.

## Hesap (yeni dosya: `src/scripts/astronomi/oz-hareket.ts`, saf ve testli)
Yıldız düz bir çizgide, sabit hızla gider. $u$ bugünkü yön, $e$ doğu, $n$ kuzey birim vektörü, $d$ uzaklık:

$$p(t) = u\,(1 + v_r t / d) + (\mu_e\, e + \mu_n\, n)\, t$$

- Yeni yön $p/|p|$, yeni uzaklık $d\,|p|$, yeni kadir $m + 5\log_{10}|p|$ (yaklaşan yıldız parlar).
- $\mu$ radyan/yıl; 1 km/s = 1,0227122e-6 parsek/yıl.
- Uzaklığı bilinmeyende $v_r$ terimi yok, kadir değişmez.
- `t = 0` bugünkü değerleri birebir versin.

## Beklenen (Merkez katalogla ayrı yoldan karşılaştırdı)
`ad` tablosundaki sırayla. Kayma ±0,03°, uzaklık oranı ±0,002.

| Yıldız | Sıra | −100 bin yıl: kayma, uzaklık oranı | +100 bin yıl |
|---|---|---|---|
| Dubhe | 37 | 3,80° · 1,027 | 3,99° · 0,978 |
| Alkaid | 39 | 3,27° · 1,037 | 3,51° · 0,967 |
| Arcturus | 2 | 46,58° · 1,521 | 49,16° · 1,460 |
| Vega | 4 | 8,33° · 1,173 | 11,44° · 0,856 |
| Betelgeuse | 9 | 0,82° · 0,986 | 0,80° · 1,014 |

Dubhe ile Alkaid arası: −100 bin yılda 24,27°, bugün 25,71°, +100 bin yılda 27,18°. Ortadaki beş yıldız (Merak, Phecda, Megrez, Alioth, Mizar) birlikte gider: hepsinin doğuya öz hareketi artı, Dubhe ile Alkaid'inki eksi. Kepçeyi bozan bu ikisi.

## Arayüz
- Hem "Yerden bak" hem "Yandan bak" görünümünde duran tek kaydırıcı: **Yıldızlar kaysın**, −100 000 … +100 000 yıl, adım 1000. Yazısı: `bugün`, `42 000 yıl sonra`, `42 000 yıl önce`. Yanında "Bugüne dön".
- Kaydırıcı sıfır değilken seçili takımyıldızının bugünkü çizgileri kesikli ve silik görünür, yeni şekil üstünde parlak. Sıfırdayken sayfa bugünküyle aynı.
- Yıldızın yeri, parlaklığı ve yandan bakıştaki uzaklığı birlikte değişir. Çizim sırası parlaklığa göre; `gokCiz` içindeki `if (y.kadir > L) break` satırı sıralı diziye güveniyor. Kadir değişince orada `continue` gerekir.
- Takımyıldızının ortası ve sınırı (`orta`, `dec`, `yari`) bugünkü yerinde kalsın; kamera şeklin peşinden gitmesin.
- Kaydırıcının yanında tek satır not: "Yalnız yıldızların kendi hareketi. Dünya'nın ekseni, Güneş ve gezegenler seçtiğin tarihte duruyor."
- Hız dosyası ilk kaydırmada yüklensin. Yüklenemezse kaydırıcı kapansın, sayfanın kalanı çalışsın.
- Çizim yine yalnız bir şey değişince yapılır. Kendi kendine oynatma ekleme. 5071 yıldızın hesabı kaydırırken takılmasın: diziyi bir kez ayır, içine yaz.

## Bitti sayılır
Testler geçiyor. Büyük Ayı seçiliyken kaydırıcı uçtan uca gidince şekil değişiyor, "Bugüne dön" ilk hali aynen getiriyor. Tarih, yer, "Oynat" ve tıklayıp seçme eskisi gibi çalışıyor. Sayfa metnine (`takimyildizlari.mdx`) dokunma, onu Merkez yazacak.
