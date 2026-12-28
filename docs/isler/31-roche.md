# 31 · Astronomi: parçalanan uydu ve halka

**Amaç:** Bir uyduyu gezegene yaklaştırayım, bir yerden sonra kendi çekimi onu bir arada tutamasın. Satürn'ün halkasının neden uydu olmadığını göreyim.

**Oku:** `src/scripts/astronomi/lagrange.ts` (dönen çerçeve), `src/scripts/astronomi/carpisma/kisitli.ts`, `src/scripts/kimya/gaz.ts` (hücre ızgarası).

**Yeni dosyalar:** `src/scripts/astronomi/roche.ts` (saf), `src/scripts/astronomi/roche-sahne.ts`, `src/components/astronomi/Roche.astro`, `tests/roche.test.ts`, sayfa `src/content/astronomi/gunes-sistemi/parcalanan-uydu.mdx` (sira 6).

## Hesap (gezegenin yarıçapı ve kütlesi 1, $G = 1$)
- Uydu: 300–500 eş parça, küre biçiminde gevşek yığın. Parçalar birbirini çeker ve değince sönümlü iter. Gezegen nokta kütle, yüzeyi geçen parça yutulur. Hareket düzlemde ve ince bir katmanda (3B konum, dikey dar).
- Gelgit ivmesi $2GMs/d^3$. Hill yarıçapı $d(m/3M)^{1/3}$.
- Sınırlar: katı küre $1{,}26(\rho_M/\rho_m)^{1/3}R$; sıvı $2{,}44(\rho_M/\rho_m)^{1/3}R$. İkisi de ekranda çember.
- Leapfrog; adım, çarpışma süresinin 1/20'si.

## Beklenen
- Sıvı sınırı: yoğunluk oranı 1 → 2,44 · 2 → 3,0742 · 0,5 → 1,9366 (±1e-3). Katı: 1 → 1,26 · 2 → 1,5875 · 0,5 → 1,0001.
- Yığın yalnızken (gezegen yok) 50 serbest düşme süresinde yarıçapı %5'ten az değişir.
- Yoğunluk oranı 1: $d = 4$'te 5 tur sonra parçaların en az %95'i Hill yarıçapı içinde; $d = 1{,}5$'te 5 tur sonra %40'tan azı. Aradaki geçişin nerede olduğunu ölçüp raporla, hedefe zorlama.
- Çarpışma kapalıyken toplam enerji 5 turda %0,5'ten az oynar.

## Arayüz
- Uydu yörüngede; uzaklığı kaydırıcı ya da elle sürükleme. Sınırı geçince önce gezegene doğru uzar, sonra iki ucundan dökülür ve yörüngeye yayılıp halka olur. Yakın görünüm (uyduyla giden) ve uzak görünüm yan yana.
- Kaydırıcı: uydunun yoğunluğu. Parçaların rengi başlangıçta gezegene bakan ve bakmayan yarı.
- Hazır: "Satürn'ün ana halkası" (dış kenar 2,27 Satürn yarıçapı), "Ay bugün" (60,3 Dünya yarıçapı), "Phobos" (2,76 Mars yarıçapı); yoğunluk oranları 0,687/0,93 · 5,51/3,34 · 3,93/1,86.
- Kabul satırı: gerçek uyduların kayası bir arada tutma gücü taşır, bu yığın taşımıyor. Halkaların nasıl oluştuğu hâlâ tartışmalı; sayfa kesin konuşmasın.
