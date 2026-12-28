# 23 · Fizik: ışığı kendin yap (Maxwell, iki boyut)

**Amaç:** Boş bir düzleme anten koyayım, metal ve cam çizeyim; dalga Maxwell denklemlerinden kendi çıksın, yansısın, kırılsın, yarıktan geçsin.

**Oku:** `src/scripts/fizik/levha-sahne.ts` (ImageData ve zaman birikimi), `src/scripts/sim/dongu.ts`.

**Yeni dosyalar:** `src/scripts/fizik/maxwell2b.ts` (saf), `src/scripts/fizik/maxwell2b-sahne.ts`, `src/components/fizik/Maxwell2B.astro`, `tests/maxwell2b.test.ts`, sayfa `src/content/fizik/elektromanyetik-teori/isigi-kendin-yap.mdx` (sira 20).

## Hesap ($c = 1$, hücre 1)
- Yee ızgarası, TM kip: $E_z$, $H_x$, $H_y$. $\partial_t H_x = -\partial_y E_z$, $\partial_t H_y = \partial_x E_z$, $\varepsilon\,\partial_t E_z = \partial_x H_y - \partial_y H_x - \sigma E_z$. $\Delta t = 0{,}5$. `Float32Array`, bir kez ayrılır.
- Malzeme haritası: boş, cam ($\varepsilon = n^2$), metal ($E_z = 0$), soğurucu (σ). Kenarda soğurucu katman (kademeli σ, en az 16 hücre; manyetik kayıp da eşleşsin ki yansıma az olsun).
- Kaynaklar: nokta anten (sinüs, yumuşak açılış), düz dalga (bir kenarda satır kaynağı), tek darbe.

## Beklenen
- Darbenin tepe hızı boşlukta 1, $n = 2$ camda 0,5 (±%1, dalga boyu en az 20 hücre).
- Dik geliş, $n = 2$ yüzey: yansıyan genlik/gelen −0,3333, yansıyan güç 0,1111 (±%3). Araya $n = \sqrt2$, kalınlığı $\lambda/(4\sqrt2)$ olan kaplama konunca yansıyan güç 0,01'in altında.
- Metal levha: yansıma −1 (±%2).
- Eni $a$ olan metal kanal: $\lambda > 2a$ ise genlik $e^{-\kappa x}$ ile söner, $\kappa = \sqrt{(\pi/a)^2 - (2\pi/\lambda)^2}$ (±%5; $a = 20$, $\lambda = 60$).
- Çift yarık, aralık $d = 60$, $\lambda = 20$: ilk aydınlık $\sin\theta = 1/3$, yani 19,5° (±1,5°).
- Kenar soğurucusundan dönen genlik gelenin %2'sinden az (dik gelişte).

## Arayüz
- Sahne geniş, yaklaşık 420×220 hücre. Renk $E_z$'nin işareti ve büyüklüğü. Fırça: metal, cam, soğurucu, sil; cam için $n$ kaydırıcısı (1,1–3). Anten eklenir, sürüklenir.
- Hazır düzenler: tek anten, iki anten (faz farkı kaydırıcısı dalgayı döndürür), çift yarık, cam mercek, dalga kılavuzu, kaplama.
- "Ortalama" görünümü: $E_z^2$'nin zaman ortalaması; girişim çizgileri ve odak burada net çıkar.
- Bir ölçüm noktası sürüklenir, altında $E_z(t)$.
- 60 kare/s: adımları süreye bağla, yetişmezse ızgarayı küçült. Kabul satırı: iki boyut, tek kutuplanma, cam bütün renklere aynı davranıyor.
