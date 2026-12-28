# 37 · Kimya: iki atom neden birleşir

**Amaç:** İki protonu ve bir elektronu ben yaklaştırayım; enerji bir yerde dibe otursun. Bağın çubuk değil, iki merkezi birden saran bir dalga olduğunu göreyim.

**Oku:** `src/scripts/kimya/atom.ts`, `src/scripts/kimya/molekul-sahne.ts`, `src/content/kimya/molekulun-sekli.mdx`, atom sahnesinin orbital çizimi (`src/sahneler/atom`).

**Yeni dosyalar:** `src/scripts/kimya/bag.ts` (saf), `bag-sahne.ts`, `src/components/kimya/Bag.astro`, `tests/bag.test.ts`, sayfa `src/content/kimya/kimyasal-bag.mdx` (sira 6).

## Hesap (atom birimi: $a_0$, hartree = 27,211386 eV)
- $H_2^+$, 1s'lerin toplamı ve farkı, üs $\zeta$. $p = \zeta R$, $S = e^{-p}(1 + p + p^2/3)$, $m = \zeta e^{-p}(1+p)$.
- $H_{AA} = \frac{\zeta^2}2 - \zeta - \frac1R + e^{-2p}(\zeta + \frac1R)$, $H_{AB} = -\frac{\zeta^2}2S + (\zeta-2)m$. $E_\pm = \frac{H_{AA} \pm H_{AB}}{1 \pm S} + \frac1R$.
- Kinetik ve potansiyel enerjiyi ayrı ver (virial: en iyi $\zeta$ ve $R$'de $2T + V = 0$).
- **Tam çözüm de olsun:** silindirik $(\rho, z)$ ızgarada iki protonun alanında en düşük durum (sanal zaman ya da ters yineleme). Tekillik için ızgarayı çekirdeklerde sıklaştır.
- $p$ orbitalleri: iki atomun $2p$'leri için σ ve π örtüşmesi, sayısal integralle.

## Beklenen
- ζ = 1: $S(2) = 0{,}586453$; $E_+(2) = -0{,}553771$; $E_-(2) = -0{,}160854$. Dip R = 2,49283, E = −0,564831, bağ enerjisi 1,7641 eV (±1e-5).
- ζ serbest: R = 2,00330, ζ = 1,23803, E = −0,586507, 2,3540 eV. Orada $|2T+V| < 10^{-5}$.
- Tam: R = 2'de E = −0,602634 (±1e-3). Dip R = 1,997, 2,793 eV.
- Ölçülen değerler tablosu (kaynağı NIST diye yaz, başka sayı ekleme): $H_2^+$ 105,7 pm · $H_2$ 74,1 pm.

## Arayüz
- İki çekirdek sürüklenir. Ortada elektronun yoğunluğu (gerçek $|\psi|^2$), iki işaretli dalga ayrıca. "Topla / çıkar" düğmesi: toplayınca araya birikir, çıkarınca arada düğüm düzlemi açılır ve çekirdekler itişir.
- Altta $E(R)$: iki eğri, üstünde ben. Bırakınca çekirdekler eğride kayıp titreşir (indirgenmiş kütle gerçek; yavaş çekim katı yazılı).
- "Fark" görünümü: molekül yoğunluğu eksi iki ayrı atom. Elektronun nereye gittiği.
- Enerji basamakları: elektronları tek tek yerleştir (1–4): $H_2^+$, $H_2$, $He_2^+$, $He_2$; bağ derecesi 0,5 · 1 · 0,5 · 0. Tek elektron hesabının yalnız $H_2^+$ için olduğu, öbürlerinde elektronların itişmesinin katılmadığı yazılı.
- Yaygın yanlış: "elektron araya girip çekirdekleri yapıştırıyor" yarım doğru; kinetik ve potansiyel payı R'ye karşı göster, sözü grafik söylesin.
