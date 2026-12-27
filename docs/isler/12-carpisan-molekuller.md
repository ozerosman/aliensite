# 12 · Kimya: çarpışan moleküller

**Amaç:** Tepkime sıcakta neden hızlanıyor? Kutuda moleküller çarpışıyor. Yeterince sert çarpışan iki A, B'ye dönüşüyor. Sıcaklığı ve eşiği ben ayarlıyorum; sayılar ezberden değil kutudaki çarpışmalardan çıkıyor.

**Oku:** `src/scripts/sim/dongu.ts`, `grafik.ts`, `src/sahneler/atom/Liste.astro` (Kimya'nın renkleri).

**Yeni dosyalar:** `src/scripts/kimya/gaz.ts` (saf), `src/scripts/kimya/gaz-sahne.ts`, `src/components/kimya/Carpisma.astro`, `tests/kimya-gaz.test.ts`, sayfa `src/content/kimya/carpisan-molekuller.mdx` (sira 1).

## Hesap
- İki boyutlu kutu, 400 eş disk, kütle 1, esnek çarpışma. Birim: Boltzmann sabiti 1, sıcaklık $T$ = ortalama hareket enerjisi (iki boyutta $\langle E\rangle = T$).
- Yakın komşuyu ızgarayla bul, bütün çiftlere bakma. İki disk **birbirine yaklaşıyorsa** çarpıştır; üst üste binerlerse hızları değiştirmeden ayır.
- Tepkime: çarpışma doğrultusundaki bağıl hız $v_n$ için $E_n = \frac{1}{4} v_n^2$. İkisi de A ise ve $E_n > E_a$ ise ikisi de B olur. Enerji değişmez (**kabul**, sayfada yazılacak).
- `sicaklikYap(T)`: hızları tek çarpanla ölçekler. Rastgelelik tohumlu.
- Sayaçlar: toplam çarpışma, eşiği geçen çarpışma, kalan A.

## Beklenen
- Dengede hız dağılımı $f(v) = \frac{v}{T} e^{-v^2/2T}$. Hepsi **aynı hızla** başlatılınca bile buna oturur: enerji $> E$ olanların oranı $e^{-E/T}$. $T = 1$: $E = 1$ için 0,368, $E = 3$ için 0,0498 (uzun ortalamada ±%8 göreli).
- Eşiği geçen çarpışmaların oranı da $e^{-E_a/T}$: $T = 1$, $E_a = 3$ için 0,0498; $T = 2$ için 0,223 (±%8, en az 20 000 çarpışma; bu testte tepkime kapalı, yalnız sayaç).
- Toplam enerji 10 000 adımda 1e-9 göreli sapmadan az; duvar yokken (sarmal kutu) toplam momentum korunur.

## Arayüz
- Kutu ekranın çoğunu kaplar. A ve B iki ayrı renk. Eşiği geçen çarpışmada o noktada kısa bir parlama; başka parlama yok.
- Kaydırıcılar: sıcaklık 0,3–4, eşik 0–6. Düğmeler: "Baştan", "Dur".
- Yanda iki grafik: hız dağılımı (çubuklar kutudan, çizgi formülden) ve kalan A'nın zamana karşı sayısı.
- Tek satır sonuç: "Son 1000 çarpışmanın 51'i eşiği geçti. Beklenen 50."
