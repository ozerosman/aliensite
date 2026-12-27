# 08 · Yıldızlara yolculuk: hep 1 g ile

**Amaç:** Özel göreliliğe yeni bir araç. Roket yolun yarısına kadar sabit ivmeyle hızlanıyor, dönüp yarısında yavaşlıyor; içindeki kişi hep aynı ağırlığı hissediyor. Hedefi ve ivmeyi ben seçiyorum, iki saat yan yana işliyor: gezginin saati ve Dünya'nın saati. Galaksinin merkezi gezgine 20 yıl, Dünya'da 26 000 yıl.

**Oku:** `src/scripts/gorelilik/hesap.ts` (`gamma`, `hizdan`, `C`), `src/components/gorelilik/IsikSaati.astro` ile `isikSaati.ts` (yapı ve düğme düzeni örneği), `src/scripts/sim/grafik.ts`, `tests/gorelilik.test.ts`.

## Hesap (yeni dosya: `src/scripts/gorelilik/ivmeli.ts`, saf ve testli)
Birimler ışık yılı ve yıl, $c = 1$. Yıl 365,25 gün. $g = 9{,}80665$ m/s² bu birimde 1,0323. $\tau$ gezginin, $t$ Dünya'nın saati. Hızlanma boyunca:

$$v = \tanh(a\tau),\quad x = \frac{\cosh(a\tau) - 1}{a},\quad t = \frac{\sinh(a\tau)}{a}$$

- $d$ uzaklığındaki hedef için, ortada dönüşle: $\tau = \frac{2}{a}\,\mathrm{arcosh}(1 + ad/2)$, $t = 2\sqrt{(d/2)^2 + d/a}$, en büyük $\gamma = 1 + ad/2$.
- `durum(tau, d, a)`: yolun her anında konum, Dünya zamanı, hız, $\gamma$. İkinci yarı birincinin aynadaki hâli.
- **Sayı tuzağı:** Andromeda'da hız 1'e 3e-13 kadar yakın. `1 − v` farkını $v$'den çıkararak bulma, $\gamma$'dan bul: $1 - v = 1/(\gamma^2(1+v))$.

## Beklenen (%0,1 içinde)
| Hedef | Uzaklık (ışık yılı) | İvme | Gezgin | Dünya | En büyük γ |
|---|---|---|---|---|---|
| Alfa Centauri | 4,37 | 1 g | 3,582 yıl | 6,003 yıl | 3,256 |
| Vega | 25 | 1 g | 6,440 | 26,87 | 13,90 |
| Galaksinin merkezi | 26 000 | 1 g | 19,76 | 26 002 | 13 421 |
| Andromeda | 2 500 000 | 1 g | 28,60 | 2 500 002 | 1 290 370 |
| Vega | 25 | 0,5 g | 10,45 | 28,61 | 7,452 |
| Vega | 25 | 2 g | 3,857 | 25,95 | 26,81 |

Gezginin saatiyle 1 yıl, 1 g: hız 0,7748c, yol 0,5636 ışık yılı, Dünya'da 1,187 yıl. İvme çok küçükken ve yol kısayken Newton sonucu: $\tau \approx 2\sqrt{d/a}$.

## Arayüz (yeni bileşen: `src/components/gorelilik/Yolculuk.astro` ve `src/scripts/gorelilik/yolculuk.ts`)
- Hedef düğmeleri (dördü), ivme kaydırıcısı 0,1–3 g, gezginin saatini sürükleyen bir kaydırıcı, "Yola çık" ve "Dur".
- Tuval: yolun üstünde roketin yeri; dönme noktası işaretli. Alev hep itişin tersine, yarıdan sonra yön değiştirir.
- İki saat yan yana: "Gezginin saati", "Dünya'nın saati". Altında hız. Hız 0,99c'yi geçince "ışık hızının 3·10⁻¹³ kadar altında" biçiminde yaz.
- Işık yılı ekseni hedefe göre ölçeklenir. Uzaklıklar **yaklaşık**, öyle yaz.
- Sahne dışındayken ya da hareket kapalıyken çizim durur.
- Sayfa (MDX) **oluşturma**, metni ve sahnenin son görünüşünü Merkez yapacak. Bileşeni denemek için geçici sayfa açtıysan commit'e koyma.
