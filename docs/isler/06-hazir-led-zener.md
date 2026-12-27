# 06 · İki hazır devre: LED kısma, Zener

**Başlama koşulu:** 05 aynı dalda bitmiş olmalı (Zener için).

**Amaç:** Masadaki hazır devrelere iki pilli devre eklensin. İkisinde de üreteç kapalı.

**Oku:** `lab/hazir.ts`, `tests/lab-devre.test.ts` (yedi devre sayan test dokuz olacak).

## Devreler
`led-pot` · "LED · kısma"
- 9 V pil 1b (artı), 7b · R 330 Ω 1d-11d · pot 1 kΩ 11f, 15f, 19f, `poz` 0,25 · kırmızı LED 15b (anot), 17b
- Teller: 11e–11g, 15g–15e, 17a–7a

`zener` · "Zener · 5,1 V"
- 9 V pil 1b (artı), 7b · R 220 Ω 1d-11d · 1N4733A anot 17c, katot 11c · yük 1 kΩ 11b-17b
- Teller: 17a–7a, CH1 → 11e, osiloskop toprağı → 17e

Tellerin rengi kullanılan renklerden: artı kırmızı, eksi siyah, ara sarı. Pil devrelerinde üreteç telleri yok.

## Beklenen (%2 içinde)
| Devre | Sonuç |
|---|---|
| `led-pot`, poz 0 / 0,25 / 0,5 / 1 | 21,1 / 12,1 / 8,54 / 5,36 mA; hepsi `yaniyor` |
| `zener` | CH1 4,80 V |
| `zener`, yük çıkarılınca | CH1 4,85 V |

Ek testler: RC devresine dönünce üreteç yeniden açık ve kare 100 Hz; kayıt gidiş-dönüş aynı; her çağrı yeni nesne.
