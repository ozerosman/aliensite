# 17 · Fizik: dalga paketi ve tünel

**Amaç:** Kuantumda bir parçacık duvara çarpınca bir kısmı öbür yana geçiyor. Paketi ben fırlatayım, duvarı ben çizeyim; ne kadarının geçtiğini gözümle göreyim.

**Oku:** `src/scripts/sim/dongu.ts`, `grafik.ts`, `src/components/kubit/KubitKure.astro` (düzen).

**Yeni dosyalar:** `src/scripts/kuantum/dalga-paketi.ts` (saf), `src/scripts/kuantum/dalga-paketi-sahne.ts`, `src/components/kuantum/DalgaPaketi.astro`, `tests/dalga-paketi.test.ts`, sayfa `src/content/fizik/kuantum-mekanigi/dalga-paketi.mdx` (sira 3).

## Hesap ($\hbar = m = 1$)
- $i\,\partial_t \psi = -\frac12 \psi'' + V\psi$. Crank–Nicolson, üç köşegenli çözüm (Thomson yöntemi, karmaşık sayılar iki ayrı `Float64Array`). Uçlarda duvar; ekranın dışında yumuşak soğurucu bölge (**kabul**, testte kapatılabilir).
- Başlangıç: $\psi \propto e^{-(x-x_0)^2/4\sigma^2} e^{ik_0x}$, normalize.
- `gecme(E, V0, a)`: dikdörtgen engelden düzlem dalganın geçme olasılığı. $E < V_0$: $\left[1 + \frac{V_0^2\sinh^2(\kappa a)}{4E(V_0-E)}\right]^{-1}$, $\kappa=\sqrt{2(V_0-E)}$. $E > V_0$: $\sinh \to \sin$, $\kappa \to \sqrt{2(E-V_0)}$, payda $4E(E-V_0)$. $E = V_0$ sınırını da doğru ver.
- `paketGecme`: aynı şeyi paketin momentum dağılımı ($e^{-2\sigma^2(k-k_0)^2}$) üzerinden ortalar.

## Beklenen
- `gecme`: (0,5; 1; 1) 0,419974 · (0,5; 1; 2) 0,070651 · (2; 1; 1) 0,891297 · (1,125; 2; 1) 0,244528 (±1e-6).
- `paketGecme`: $k_0{=}1, \sigma{=}10, V_0{=}1, a{=}1$ → 0,41992 · (1,5; 5; 2; 1) → 0,24673 · (2; 5; 1; 1) → 0,88923 (±1e-4). Aynı üç durumda **zaman simülasyonundan** çıkan geçen kısım bununla %2 içinde tutsun.
- Serbest paket: $\sigma{=}1$ iken genişlik $t = 1, 2, 5$'te 1,1180 · 1,4142 · 2,6926 (±%0,5). Soğurucu kapalıyken 5000 adımda toplam olasılık 1e-9 içinde 1.
- Harmonik kuyu $V = x^2/2$: kaydırılmış taban durumunun merkezi $x_0\cos t$ gider, bir tam turda (2π) geri döner (±%1).

## Arayüz
- $|\psi|^2$ dolu alan, rengi fazdan (dönen renk); üstünde $V(x)$. Hazır duvarlar: tek engel, iki engel, basamak, kuyu, yay. Ayrıca **fareyle çizilen** potansiyel.
- Kaydırıcılar: hız $k_0$, genişlik σ, engelin yüksekliği ve eni. "Fırlat", "Dur".
- Altta iki sayı: solda kalan, sağa geçen; yanında düzlem dalga formülü. "Ölç" düğmesi: $|\psi|^2$'ye göre rastgele tek bir yer seçer, orada nokta kalır; tekrar tekrar basınca noktalar dağılımı doldurur (paketi değiştirme, her ölçüm yeni bir deney; tek satırla yaz).
