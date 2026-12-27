# 15 · Matematik: diferansiyel denklem, eğim alanı

**Amaç:** Bir diferansiyel denklem her noktada "buradan şu eğimle geç" diyor. Denklemi kendim yazayım, her noktada küçük bir çizgi belirsin; bir yere tıklayınca eğri o çizgileri izleyerek aksın.

**Oku:** `src/scripts/mat/index.ts` (`derle`, `ayristir`; ifadeyi bunlarla oku, `eval` yok), `src/scripts/tezgah/fonksiyonCizici.ts` ve bileşeni (ifade kutusu, hata yazısı, eksen, yakınlaştırma örneği), `src/scripts/tezgah/duzlem2b.ts`.

**Yeni dosyalar:** `src/scripts/tezgah/egimAlani.ts` (saf), `src/scripts/tezgah/egimAlaniTezgahi.ts`, `src/components/tezgah/EgimAlani.astro`, `tests/egim-alani.test.ts`, sayfa `src/content/matematik-tezgahi/diferansiyel-denklemler/egim-alani.mdx` (sira 1).
`src/site.config.ts` içinde `matematik-tezgahi` › `dersler` listesinin sonuna yalnız şu satırı ekle:
`{ id: 'diferansiyel-denklemler', baslik: 'Diferansiyel denklemler', aciklama: 'Eğim alanı: denklemi yaz, noktayı bırak, eğri kendi yolunu bulsun' },`

## Hesap
- $y' = f(x, y)$. İki yöntem: Euler ve Runge-Kutta 4, adım $h$.
- `cozum(f, x0, y0, h, sinir, yon)`: tıklanan noktadan sağa ve sola yürür. Değer sonsuza giderse, tanımsızsa ya da görünümün çok dışına çıkarsa **orada durur**, düz çizgiyle birleştirmez.
- Görünen eğri için adımı kendin seç (hata küçük kalsın); "Euler ile karşılaştır" açıkken Euler'in adımını kullanıcı seçer.

## Beklenen (±1e-6)
| Denklem | Başlangıç | x | h | Euler | RK4 | Tam |
|---|---|---|---|---|---|---|
| `y` | (0, 1) | 1 | 0,5 | 2,25 | 2,717346 | 2,718282 |
| `y` | (0, 1) | 1 | 0,1 | 2,593742 | 2,718280 | 2,718282 |
| `x - y` | (0, 1) | 2 | 0,5 | 1,125 | 1,271100 | 1,270671 |
| `x - y` | (0, 1) | 2 | 0,1 | 1,243153 | 1,270671 | 1,270671 |
| `y*(1-y)` | (0, 0,1) | 5 | 0,5 | 0,951236 | 0,942775 | 0,942826 |
| `-20*y` | (0, 1) | 1,2 | 0,12 | 28,92547 | 0,002948 | 0 |

Son satır önemli: adım büyükse Euler küçülmesi gereken çözümü patlatıyor. `y^2`, (0, 1): çözüm $x = 1$'de sonsuza gidiyor, eğri 1'i geçmemeli.

## Arayüz
- İfade kutusu ve hazırlar: `y` · `x - y` · `y*(1-y)` · `sin(x)*y` · `-20*y`. Yanlış ifadede eski alan kalır, hata yazılır.
- Eğim çizgileri eşit boyda; rengi eğimin büyüklüğünden. Tıklayınca eğri tıklanan yerden iki yana akarak çizilir (hareket kapalıysa hemen). En çok 12 eğri, "Temizle". Bırakılan noktayı sürükleyince eğri canlı değişir.
- "Euler ile karşılaştır": aynı noktadan köşeli kırık çizgi, adım kaydırıcısı 0,01–1.
