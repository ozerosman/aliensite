# 27 · Kimya: damla damla asit ve baz

**Amaç:** Asidin içine baz damlatırken pH uzun süre kıpırdamıyor, sonra bir damlada fırlıyor. Damlayı ben bırakayım; tampon çözeltinin neden direndiğini göreyim.

**Oku:** `src/scripts/kimya/gaz-sahne.ts` (üç tuvalli düzen), `src/scripts/sim/grafik.ts`.

**Yeni dosyalar:** `src/scripts/kimya/asit-baz.ts` (saf), `src/scripts/kimya/asit-baz-sahne.ts`, `src/components/kimya/AsitBaz.astro`, `tests/asit-baz.test.ts`, sayfa `src/content/kimya/asit-ve-baz.mdx` (sira 4).

## Hesap (25 °C, $K_w = 10^{-14}$, etkinlik katsayısı 1: kabul)
- Yaklaşık formül kullanma. Yük dengesi: $[H^+] + [Na^+] = [OH^-] + \sum_j j[H_{n-j}A^{j-}]$; paylar asitlik sabitlerinden. pH −1 ile 15 arasında ikiye bölme.
- Asitler: HCl ($K = 10^6$), asetik ($1{,}75\cdot10^{-5}$), fosforik ($7{,}1\cdot10^{-3}$; $6{,}3\cdot10^{-8}$; $4{,}5\cdot10^{-13}$). Baz NaOH.
- `paylar(pH, K)`: türlerin oranı. `gosterge(pH, pK, asitRengi, bazRengi)`: $\frac1{1+10^{pK-pH}}$ ile karışım.
- `tamponGucu`: $d(baz)/d(pH)$.

## Beklenen (25 mL 0,1 M asit, 0,1 M NaOH; ±0,005)
| NaOH (mL) | 0 | 12,5 | 24,9 | 25 | 25,1 | 50 |
|---|---|---|---|---|---|---|
| HCl | 1,000 | 1,477 | 3,698 | 7,000 | 10,300 | 12,523 |
| asetik | 2,881 | 4,757 | 7,153 | 8,728 | 10,300 | 12,523 |

Fosforik: 0 → 1,632 · 12,5 → 2,285 · 25 → 4,704 · 37,5 → 7,201 · 50 → 9,662 · 75 → 12,175.
Tampon: 100 mL içinde 0,1 M asetik + 0,1 M asetat, 1 mL 1 M NaOH: 4,757 → 4,844. Aynı damla 100 mL saf suda: 7 → 11,996.

## Arayüz
- Solda büret ve kap: "damla" (0,05 mL), basılı tutunca akar, musluk kaydırıcısı. Sıvının rengi seçili göstergeden: fenolftalein (pK 9,4; renksiz–pembe), metil oranj (3,5; kırmızı–sarı), bromtimol mavisi (7,1; sarı–mavi).
- Ortada pH–hacim eğrisi **damlattıkça** çizilir; gizli tam eğri düğmeyle açılır. Göstergenin döndüğü aralık yatay bant.
- Sağda türlerin payları çubuk (HA, A⁻, …): dirençli bölgede bazın HA'yı A⁻'ye çevirdiği görülsün.
- "Tampon mu su mu": iki kap yan yana, ikisine de aynı damla.
- "Bilinmeyen": derişimi gizli asit; dönüm noktasını yakalayıp derişimi ben yazarım, kaç yüzde şaştığımı söyler.
- Sayıları kapta görünen moleküllerle anlatırsan ölçek yaz; molekül sayısı uydurma.
