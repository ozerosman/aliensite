# 05 · Rafa Zener ve Schottky

**Amaç:** Masadaki diyot bugün yalnız ileri yönde çalışıyor; ters gerilimde hiç delinmiyor. İki tür eklensin: **1N4733A** (Zener, 5,1 V) ve **1N5819** (Schottky).

**Oku:** `lab/cozucu.ts` (`Eleman` içinde `'D'`, `adim`, `akimlar`, `pnjlim`), `lab/devre.ts` (`DIYOT`), `lab/multimetre.ts` (`direncDevresiKur`), `lab/masa.ts` (diyot türü seçimi), `lab/parca-ciz.ts` (`case 'D'`), `lab/sema.ts` varsa şema simgesi.

## Hesap
- `'D'` elemanına isteğe bağlı `bv`, `ibv`, `nbv` alanları. Varsa akıma ters dal eklenir: `−ibv · exp(−(v + bv) / (nbv · VT))`. İletkenliği de ekle. `bv` yoksa sonuç **bire bir** bugünkü gibi kalsın.
- Yakınsama için ters dalda da `pnjlim`: `v < −bv + 10·nbv·VT` iken sınırlamayı `−(v + bv)` üzerinde uygula (SPICE'ın yaptığı).
- Üsteli 80'de kes, bugünkü ileri dal gibi.

| Tür | `is` | `n` | `rs` | `bv` | `ibv` | `nbv` |
|---|---|---|---|---|---|---|
| 1N4733A | 1e-9 | 1,7 | 5 | 4,855 | 0,049 | 3,79 |
| 1N5819 | 1,126e-6 | 1,1 | 0,16 | yok | | |

Zener değerleri datasheet'in iki satırından: 5,1 V @ 49 mA ve 7 Ω. Bu 7 Ω'un 5'ini gövde direncine vermek **kabul**. Schottky, datasheet'in iki ileri noktasından (0,34 V @ 0,1 A; 0,9 V @ 3 A); ters kaçağı modelde yok, kodda söyle.

## Görünüş
Seçim listesinde `1N4733A (Zener, 5,1 V)` ve `1N5819 (Schottky)`. Kılıf 1N4007 ile aynı siyah, yazısı değişir; bant katotta. Şemada Zener'in katot çizgisinin uçları kıvrık.

## Beklenen (%1 içinde)
| Durum | Sonuç |
|---|---|
| Zener ters, 49 mA | 5,10 V |
| Zener ters, 10 mA | 4,75 V |
| Zener ters, 1 mA | 4,48 V |
| 9 V pil, 220 Ω, ters Zener | 4,85 V · 18,7 mA |
| aynı, Zener'e paralel 1 kΩ | 4,80 V · Zener'den 14,1 mA |
| 1N5819 ileri, 20 mA | 0,281 V |
| 1N4007 ve 1N4148 | bugünkü sayılar, değişmeden |

Ek testler: sinüs 20 Vpp'de ters Zener yakınsıyor (`yakinsadi` doğru); kayıt ve bağlantı yeni türleri koruyor.
