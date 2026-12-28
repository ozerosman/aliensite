# 26 · Kimya: kristalin içi ve X ışını

**Amaç:** Atomları üst üste dizeyim, kristal çıksın. Sonra X ışını tutup içini görmeden aralığını ölçeyim.

**Oku:** `src/scripts/kimya/molekul-sahne.ts`, `src/scripts/sahne3b/sahne.ts`, `src/scripts/sim/grafik.ts`.

**Yeni dosyalar:** `src/scripts/kimya/kristal.ts` (saf), `src/scripts/kimya/kristal-sahne.ts`, `src/components/kimya/Kristal.astro`, `tests/kristal.test.ts`, sayfa `src/content/kimya/kristalin-ici.mdx` (sira 3).

## Hesap
- Yapılar: basit kübik, bcc, fcc, elmas, NaCl. `hucre(yapi)` taban atomları; `komsu(yapi)` en yakın komşu sayısı ve uzaklığı ($a$ cinsinden); `doluluk(yapi)` değen eş kürelerle.
- Yansıma: $d = a/\sqrt{h^2+k^2+l^2}$, Bragg $\lambda = 2d\sin\theta$. Yapı çarpanı $F = \sum f_j e^{2\pi i(hx_j+ky_j+lz_j)}$; $f$ sabit ve atom numarasıyla orantılı (**kabul**). Şiddet ∝ kat sayısı × $|F|^2$ × $\frac{1+\cos^22\theta}{\sin^2\theta\cos\theta}$.
- Toz deseni: 2θ 10–100°, en büyüğü 100'e ölçekli.

## Beklenen
- Doluluk: 0,523599 · 0,680175 · 0,740480 · elmas 0,340087. Komşu: 6 · 8 · 12 · 4; uzaklık/a: 1 · 0,866025 · 0,707107 · 0,433013.
- λ = 1,5406 Å (Cu Kα1):

| Kristal (a, Å) | 2θ |
|---|---|
| NaCl (5,6402) | 111: 27,366 · 200: 31,703 · 220: 45,447 · 222: 56,472 |
| Fe, bcc (2,8665) | 110: 44,672 · 200: 65,020 · 211: 82,331 |
| Cu, fcc (3,6149) | 111: 43,318 · 200: 50,451 · 220: 74,129 |

(±0,01°). Kaybolan çizgiler: bcc'de h+k+l tek olanlar, fcc'de karışık tek-çift olanlar, elmasta ayrıca hepsi çift ve toplamı 4'e bölünmeyenler: $|F| < 10^{-9}$. NaCl'de 111, 200'den zayıf.

## Arayüz
- Üstte seçim, solda 3B hücre (sürükleyip çevirme; "hücre / 3×3×3 / değen küreler"). Seçilen $(hkl)$ düzlemi kristalin içinde yarı saydam görünür.
- Sağda iki düzleme gelen ışın: açıyı elimle çeviririm, iki dalganın yol farkı çizilir, tam kata gelince birleşir. Bu açı altta toz deseninde bir çizgi olarak yanar.
- Altta toz deseni. "Hangi kristal?" oyunu: deseni verir, aralıkları ölçüp yapıyı ve $a$'yı ben bulurum; cevap düğmesi.
- WebGL yoksa 2B kısım çalışsın.
