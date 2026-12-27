# 09 · Kimya: helyumdan bir elektron sök

**Amaç:** Kimya'nın açılışında hidrojenin elektronunu düşürünce ışığı tayf şeridine iniyor. Aynı şey tek elektronu kalmış helyumla (He⁺) ve lityumla (Li²⁺) da yapılabilsin. Güzel yanı şu: He⁺'da 6'dan 4'e düşüş, hidrojenin kırmızı çizgisinin neredeyse üstüne geliyor (656,20 ve 656,47 nm). Aradaki küçük fark çekirdeğin ağırlığından.

**Oku:** `src/scripts/kimya/atom.ts` (`RH`, `hidrojenNm`, `fotonEv`), `src/scripts/kimya/tayf.ts`, `src/sahneler/atom/Liste.astro` (`data-h` bölümü ve `dusur`), `tests/kimya-atom.test.ts`.

## Hesap (`atom.ts`'e ekle, testli)
- $R_\infty = 10973731{,}568$ 1/m. Çekirdek kütlesi $M$ ile $R_M = R_\infty / (1 + m_e/M)$.
- Kütleler (u): elektron 5,48579909e-4 · proton 1,007276467 · He-4 çekirdeği 4,001506179 · Li-7 çekirdeği 7,014357704.
- $\dfrac{1}{\lambda} = R_M Z^2 \left(\dfrac{1}{alt^2} - \dfrac{1}{ust^2}\right)$. Dalga boyları **boşlukta**. Adı `iyonNm(Z, ust, alt)`. `hidrojenNm` ve bugünkü testi değişmesin.

## Beklenen (nm, ±0,02)
| Düşüş | H | He⁺ | Li²⁺ |
|---|---|---|---|
| 3 → 2 | 656,47 | 164,05 | 72,91 |
| 4 → 3 | 1875,63 | 468,72 | 208,31 |
| 6 → 4 | 2625,88 | 656,20 | 291,63 |
| 8 → 4 | 1945,10 | 486,08 | 216,02 |
| 5 → 4 | 4052,28 | 1012,66 | 450,04 |
| 7 → 5 | 4653,79 | 1162,97 | 516,85 |
| 9 → 6 | 5908,23 | 1476,46 | 656,16 |

Son elektronu da sökmek için gereken enerji: 13,60 · 54,42 · 122,44 eV (±0,01).

## Arayüz
- Hidrojen seçiliyken "Elektronu düşür" düğmelerinin üstüne üç düğme: **H**, **He⁺**, **Li²⁺**. Seçime göre düşüş düğmeleri değişir: H bugünkü beşi; He⁺ 4→3, 6→4, 7→4, 8→4; Li²⁺ 5→4, 7→5, 9→6.
- İyon değişince hidrojenin yaktığı çizgiler şeritte silik kalsın ki üst üste geldiği görülsün; yeni iyonun çizgileri parlak. "Temizle" düğmesi hepsini kaldırır.
- `dusur` bugün orbitali de değiştiriyor (`k.uyar`). İyonlarda orbitali **değiştirme**, yalnız şerit çalışsın; atomun resmini Merkez bağlayacak. `tablo.ts` ve `atom.glsl.ts` dosyalarına dokunma.
- H seçiliyken sayfa bugünküyle birebir aynı davransın.
