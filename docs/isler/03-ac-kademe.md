# 03 · Multimetreye AC kademesi

**Amaç:** Masadaki multimetre bugün yalnız DC ölçüyor; sinüste 0 V gösteriyor. İki kademe gelsin: **AC V** ve **AC A**.

**Oku:** `lab/multimetre.ts` (`aktifOlc`, `multimetreOlc`), `lab/devre.ts` (`MultimetreKip`, `kur` içinde `mm`'in devreye girişi), `lab/masa.ts` (`MM_KIPLER`, `cizMultimetre`), `lab/kayit.ts`, `tests/lab-multimetre.test.ts`.

## Hesap
- Yeni kipler: `'VAC'` ve `'AAC'`. İç direnç DC'dekiyle aynı: gerilimde 10 MΩ, akımda 0,1 Ω şönt. `kur` içinde kipin `'V'` ya da `'A'` olduğuna bakılan **her yeri** yeni kipler için de düşün.
- Okunan sayı gerçek etkin değer (true RMS), DC'si atılmış: son bir tam periyotta `sqrt(ort(x²) − ort(x)²)`. Zaman ağırlıklı topla (`dt`), adımlar eşit değil.
- Üreteç kapalıysa ya da devrede değilse sonuç 0,00.
- AC A'da sigorta DC'deki gibi **tepe** akıma bakar (0,5 A). Sigorta atıkken AC A da açık devre.
- Alt satırda DC bileşeni göster: `DC 2,00 V ayrı`. Yalnız DC, okunan değerin %5'inden büyükse.
- Gerçek ucuz multimetre yüksek frekansta yanılır; bizimki yanılmıyor. Kodda bunu **kabul** diye yaz.

## Görünüş
Altı düğme olacak: DC V, DC A, AC V, AC A, Ω, Bip. Üç sütun, iki satır. Düğme yazıları kesilmesin, multimetre kutusu taşmasın.

## Beklenen (Merkez aynı çözücüyle hesapladı, %1 içinde)
| Devre | Problar | AC okuma | DC okuma |
|---|---|---|---|
| hazır `suzgec` | 7d, 19d | 1,411 V | 0 |
| hazır `suzgec` | 13d, 19d | 0,994 V | 0 |
| hazır `rlc` | 13d, 19d | 0,941 V | 0 |
| hazır `dogrultucu` | 13d, 19d | 1,590 V | 1,245 V |
| hazır `rc-33k-4n7` | 7d, 19d | 1,000 V | 2,000 V |
| üreteç sinüs 1 kHz 4 Vpp, 1 kΩ 7b-13b, akım kademesi 13d-19d | seri | 1,347 mA | 0 |

Ek testler: `osk.tdiv` değişince okuma aynı; kayıt ve bağlantı yeni kipleri koruyor; eski kayıtlar açılıyor; tanınmayan kip `'V'` oluyor.
