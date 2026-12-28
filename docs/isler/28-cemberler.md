# 28 · Matematik: çizdiğimi çemberler çizsin

**Amaç:** Bir şekil çizeyim, dönen çemberlerin ucu aynı şekli çizsin. Fourier serisinin düzlemdeki halini gözümle göreyim.

**Oku:** `src/scripts/sim/dongu.ts`, `src/content/matematik-tezgahi/karmasik-seriler/fourier-serisi.mdx` (aynı şeyi tekrar etme; o tek değişkenli fonksiyon, bu düzlemde eğri).

**Yeni dosyalar:** `src/scripts/matematik/cemberler.ts` (saf), `src/scripts/matematik/cemberler-sahne.ts`, `src/components/matematik/Cemberler.astro`, `tests/cemberler.test.ts`, sayfa `src/content/matematik-tezgahi/karmasik-seriler/cizen-cemberler.mdx` (sira 10).

## Hesap
- Kapalı eğri $z(t) = x + iy$, $t \in [0,1)$. Çizilen noktaları **yay uzunluğuna göre** eşit aralıkla $N = 1024$'e örnekle, uçları düz çizgiyle kapat.
- $c_n = \frac1N\sum z_k e^{-2\pi ink/N}$, $n = -512 \dots 511$; kendi FFT'in (2'nin kuvveti).
- `topla(c, secili, t)`: seçili çemberlerle uç nokta. Sıra: 0'dan sonra büyükten küçüğe.
- `hata(c, M)`: en büyük $M$ çemberle ortalama karekök uzaklık; Parseval'dan (atılan $|c_n|^2$ toplamı).
- Alan: $A = \pi\sum n|c_n|^2$ (işaretli).

## Beklenen
- Çember: yalnız $c_1$. Elips (yarı eksenler 3 ve 1; $t$ açıyla): $c_1 = 2$, $c_{-1} = 1$, gerisi 1e-12 altında.
- Kare, köşesi $(1,-1)$'den başlayıp saat yönünün tersine, yarı kenar 1: $c_1 = 0{,}81057(1-i)$, $c_{-3} = 0{,}09006(1-i)$, $c_5 = 0{,}03242(1-i)$, $c_{-7} = 0{,}01654(1-i)$; öbürleri 0 (±2e-4). Alan 4 (±%0,1).
- FFT, doğrudan toplamla 1e-10 içinde. Parseval ±1e-10. Bütün çemberlerle yeniden kurulan noktalar örneklerle 1e-10 içinde aynı.

## Arayüz
- Büyük tuval: fareyle çiz, bırakınca kapanır ve çemberler başlar. Üstünde soluk benim çizgim, parlak çemberlerin çizdiği.
- Çember sayısı kaydırıcısı (1–200, logaritmik); hata sayısı yanında. Bir turun süresi kaydırıcıyla.
- Altta $|c_n|$ sütunları, ortada $n = 0$, sağ saat yönünün tersi, sol saat yönü. Sütuna tıklayınca o çember kapanıp açılır. Sütunun başındaki kol sürüklenince çemberin boyu ve açısı değişir, şekil bozulur: ters yönden de oynanabilsin.
- "Yakından bak": görünüm uç noktayı izler; küçük çemberler görünür olur.
- Hazır: kare, yıldız, kalp eğrisi, bir harf (eğrisini kendin yaz; yazı tipinden alma).
- Köşede titreme (Gibbs değil, yuvarlanma) tek satır.
