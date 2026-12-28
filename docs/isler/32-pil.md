# 32 · Kimya: elektron neden yürür

**Amaç:** İki metali iki kaba daldırıp telle bağlayınca akım geçiyor. Metalleri ben seçeyim, gerilimi ve hangi çubuğun eridiğini göreyim.

**Oku:** `src/scripts/kimya/gaz-sahne.ts`, `src/components/elektronik/lab/` altındaki parça çizimlerinden renk dili (değiştirme), `src/scripts/sim/grafik.ts`.

**Yeni dosyalar:** `src/scripts/kimya/pil.ts` (saf), `src/scripts/kimya/pil-sahne.ts`, `src/components/kimya/Pil.astro`, `tests/pil.test.ts`, sayfa `src/content/kimya/pil.mdx` (sira 5).

## Hesap (25 °C, etkinlik katsayısı 1: kabul)
- Standart indirgenme gerilimleri (V, CRC): Mg²⁺ −2,372 · Zn²⁺ −0,7618 · Fe²⁺ −0,447 · Ni²⁺ −0,257 · Pb²⁺ −0,1262 · Cu²⁺ 0,3419 · Ag⁺ 0,7996.
- $E = E^\circ - \frac{RT}{zF}\ln Q$; $z$ iki yarı tepkimenin ortak elektron sayısı. Yüksek gerilimli taraf katot.
- Kullanım: dış direnç $R$, iç direnç $r$ → $I = E/(R+r)$. Faraday: $n = It/zF$; derişimler ve çubuk kütleleri buna göre değişir (her kap 1 L).
- $\Delta G = -zFE$.

## Beklenen (±1e-4 V)
- Zn–Cu 1 M: 1,1037. Zn²⁺ 1, Cu²⁺ 0,001: 1,0150. Zn²⁺ 0,01, Cu²⁺ 1: 1,1629.
- Zn–Ag, ikisi 0,1 M: 1,5318. Derişim pili Cu 0,001 / 1 M: 0,08874.
- Zn–Cu $\Delta G^\circ$ = −212,98 kJ/mol. 1 Ah'te eriyen çinko 1,2197 g, biriken bakır 1,1855 g (±1e-3).
- Pil bitene kadar koşunca E → 0 ve toplam yük, tükenen iyonla %0,1 içinde.

## Arayüz
- İki kap, çubuklar, tuz köprüsü, tel ve ampul ya da ölçü aleti. Metali çubuğun üstünden değiştiririm, derişimi kaydırırım; çözeltinin rengi yalnız gerçekten renkli iyonlarda (Cu²⁺ mavi, Ni²⁺ yeşil, Fe²⁺ soluk yeşil), koyuluğu derişimle.
- Çubuk yüzeyine yakın bakış: atom elektronunu bırakıp çözeltiye geçer, öbür tarafta iyon elektron alıp çubuğa oturur. Hızı akımla orantılı; "gördüğün her tane şu kadar iyon" diye yaz.
- Elektron telden, iyonlar köprüden. Köprüyü kaldırınca akım durur; nedeni tek satır: yük birikir.
- "Kullan": zaman hızlandırılmış, gerilim eğrisi düşer, bir çubuk incelir öbürü kalınlaşır. Kaç kat hızlı olduğu yazılı.
- Yedi metalin gerilim merdiveni yanda; iki metal arasındaki basamak farkı pilin gerilimi.
- Kabul satırı: akım çekerken yalnız iç direnç düşüyor, yüzey kayıpları yok. Magnezyum suyla da tepkimeye girer; hesapta yok, yaz.
