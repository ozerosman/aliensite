# 39 · Analog kütleçekim: ufuktan çıkan ışıma

**Amaç:** Akışta bir ufuk kurayım, içeri dalga yollayayım. Hawking'in ısıl ışıması denklemin içinden kendi çıksın; sıcaklığını ben ölçeyim.

**Oku:** `src/scripts/fizik/analog/suUfku.ts`, `src/content/fizik/analog-kutlecekim/suda-ufuk.mdx` (oradaki açıklamayı tekrar etme, o sayfayı değiştirme), `src/scripts/kuantum/dalga-paketi.ts` (paket ve sahne düzeni).

**Yeni dosyalar:** `src/scripts/fizik/analog/ufuk-isima.ts` (saf, kendi FFT'i), `ufuk-isima-isci.ts` (Web Worker), `ufuk-isima-sahne.ts`, `src/components/fizik/UfukIsima.astro`, `tests/ufuk-isima.test.ts`, sayfa `src/content/fizik/analog-kutlecekim/ufuktan-isima.mdx` (sira 2).

## Hesap ($c = 1$, $\hbar = k_B = 1$)
- $(\partial_t + \partial_xU)(\partial_t + U\partial_x)\varphi = -F^2(-i\partial_x)\varphi$, $F^2 = k^2/(1 + k^2/K^2)$. İki alan: $\partial_t\varphi = \pi - U\varphi'$, $\partial_t\pi = -(U\pi)' - F^2\varphi$. Türevler Fourier'de, zamanda RK4.
- Akış: $U = -1 + D\tanh(\kappa(x-x_h)/D)$, $D = 0{,}4$; uzakta ($x \approx 1400$, genişlik 30) yumuşakça $-1{,}4$'e döner ki kutu sarmal olsun. Ufuk $U = -1$'de, yüzey çekimi $\kappa$.
- **Ölçme yolu:** ufuktan uzaklaşan bir paketi ($k_0 = \omega_0/D$, $\varphi$'nin zarfı $e^{-(x-x_p)^2s^2/2}$, $s = 0{,}18\,k_0$, $\pi = -iF\varphi$) zamanda **geri** yürüt. Ufka varınca kısa dalgalara dönüp geri gelir ve iki parçadır: artı ve eksi normlu.
- Norm: $N = i\int(\varphi^*\pi - \varphi\pi^*)dx$. Kipte $a_\pm = \frac12(F\tilde\varphi \pm i\tilde\pi)$, $N_\pm = \pm\sum\frac{2|a_\pm|^2}F$. Eksi parçanın büyüklüğü $|\beta|^2$ (başlangıç normuna bölünmüş).
- Beklenti: $|\beta|^2 = 1/(e^{2\pi\omega/\kappa}-1)$, paketin frekanslarında ağırlıklı ortalama. Ağırlık $\omega e^{-((\omega-\omega_0)/0{,}18\omega_0)^2}$, aralık 0,3–1,8 $\omega_0$. Yani $T = \kappa/2\pi$.

## Beklenen (Merkez hesapladı: kutu 1600, 2048 nokta, dt 0,06, $x_h = 600$, $x_p = 900$, $K = 1{,}5$)
| κ | ω₀ | süre | benzetim | formül |
|---|---|---|---|---|
| 0,1 | 0,02 | 1100 | 0,38749 | 0,39929 |
| 0,1 | 0,03 | 1100 | 0,18152 | 0,18082 |
| 0,1 | 0,05 | 1100 | 0,04815 | 0,04689 |
| 0,2 | 0,05 | 1000 | 0,26819 | 0,26410 |
| 0,3 | 0,05 | 1000 | 0,54842 | 0,54191 |

Benzetim sütunu ±0,001. $N_+ + N_-$ 1e-4 içinde 1. Aynı ızgarada $K = 3$ **çalışmaz** (dalga kutuyu dolanır); kaydırıcı $K \le 1{,}5$. $K$'yı 0,3'e indirince ısıl formülden ayrılmalı: ölç ve raporla.

## Arayüz
- Üstte akış ve dalga: ufuk çizgisi, akışın hızı oklarla, paket ileri ya da geri oynar (hesap önceden Worker'da yapılır, kareler saklanır). Artı ve eksi normlu parçalar iki renk.
- Altta uzay-zaman çizimi: ışınlar ufukta nasıl yığılıyor, dağınım açıkken nasıl geri dönüyor.
- "Ölç": birkaç frekansta koşup noktaları ısıl eğrinin üstüne koyar. Eğriye uyan sıcaklığı ben kaydırıcıyla bulurum; $\kappa/2\pi$ sonra görünür.
- $\kappa$, $K$, $\omega_0$ kaydırıcıları. "Aynı formül gerçek kara delikte": Güneş kütlesi için 6,17e-8 K, su kanalı için $\kappa$'dan çıkan değer; ikisi de hesaplanır.
- Söylenecek sınır: bu klasik dalga denklemi. Eksi normun kuantumda parçacık çifti demek olduğu ek bir adım; sayfada "ölçtüğüm karışma oranı" denir, "Hawking ışıması gördüm" denmez.
