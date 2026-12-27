# 19 · Astronomi: birbirine düşen iki yıldız

**Amaç:** İki ölü yıldız dönerken uzayı titretiyor, enerji kaybedip birbirine düşüyor. Kütleleri seçeyim, yörünge daralsın, dalga hızlansın ve **sesini duyayım**.

**Oku:** `src/scripts/ses/ortak.ts` ve sitenin ses açma düzeni (`src/scripts/ses.ts`), `src/scripts/sim/dongu.ts`.

**Yeni dosyalar:** `src/scripts/gorelilik/ikili.ts` (saf), `src/scripts/gorelilik/ikili-sahne.ts`, `src/components/gorelilik/Ikili.astro`, `tests/ikili.test.ts`, sayfa `src/content/fizik/genel-gorelilik/birbirine-dusen-yildizlar.mdx` (sira 2).

## Hesap (en düşük mertebe; sayfada böyle yazılacak)
- $GM_\odot = 1{,}32712440018\cdot10^{20}$, $c = 299792458$. Cıvıltı kütlesi $M_c = \frac{(m_1m_2)^{3/5}}{(m_1+m_2)^{1/5}}$. Dalganın frekansı $f$ yörüngeninkinin iki katı.
- Birleşmeye kalan süre: $\tau = \frac{5}{256}(\pi f)^{-8/3}\left(\frac{GM_c}{c^3}\right)^{-5/3}$ ve tersi $f(\tau)$.
- Genlik: $h = \frac4D\left(\frac{GM_c}{c^2}\right)^{5/3}\left(\frac{\pi f}{c}\right)^{2/3}$. Faz: $\phi(\tau) = -2\left(\frac{5GM_c}{c^3}\right)^{-5/8}\tau^{5/8}$.
- Yörünge aralığı Kepler'den. Hesap $r = 6GM/c^2$'de **durur**: $f_{son} = \frac{c^3}{6^{3/2}\pi GM}$. Birleşmenin kendisi bu hesapta yok; uydurma, tek satırla söyle.
- Dışmerkezli yörüngede periyodun azalması (Peters): $\dot P = -\frac{192\pi}{5}\left(\frac{2\pi G}{c^3P}\right)^{5/3}\frac{m_1m_2}{(m_1+m_2)^{1/3}}F(e)$, $F = \frac{1+\frac{73}{24}e^2+\frac{37}{96}e^4}{(1-e^2)^{7/2}}$ (kütleler kg).

## Beklenen (%0,1)
| Çift (Güneş) | $M_c$ | 35 Hz'de kalan | 20 Hz'de kalan | $f(1\,s)$ | $f_{son}$ |
|---|---|---|---|---|---|
| 36 + 29 | 28,0956 | 0,19011 s | 0,84548 s | 18,780 Hz | 67,65 Hz |
| 1,4 + 1,4 | 1,21877 | 35,497 s | 157,87 s | 133,47 Hz | 1570,4 Hz |

Genlik: 36+29, 100 Hz, 410 milyon parsek → 1,622e-21. 1,4+1,4, 100 Hz, 40 milyon parsek → 8,90e-23.
Hulse–Taylor: P = 27906,98 s, e = 0,6171334, 1,438 + 1,390 → $\dot P$ = −2,402e-12. Fazın türevi $2\pi f$ (sayısal türevle ±1e-4).

## Arayüz
- Üstte yörünge: iki cisim, aralığa göre ölçekli; yanında uzay-zaman ızgarası **iki kollu** sarmal dalgayla titrer (dalga dört kutuplu; tek merkezli halka çizme, yanlış olur). Büyütme çarpanı yazılsın.
- Altta $h(t)$ eğrisi, üstünde frekans. Kütle kaydırıcıları 1–80, uzaklık. Hazırlar: "36 + 29", "1,4 + 1,4".
- "Dinle": aynı $h(t)$ ses olarak, gerçek frekansında; 40 Hz altı hoparlörde duyulmaz, "8 kat tiz" seçeneği. Ses site ses ayarı kapalıysa da bu düğmeyle çalar, düzeyi düşük başlar, sayfadan çıkınca susar.
- Zaman: ağır çiftte gerçek süre, hafif çiftte son 5 saniye; hızı yaz.
