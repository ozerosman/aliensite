# 18 · Fizik: iki kübit ve dolanıklık

**Amaç:** Tek kübit sayfası var. İkinciyi ekleyip kapılarla kendi devremi kurayım; dolanık olunca iki kürenin de okunun nasıl kısaldığını ve ölçümlerin nasıl birbirine bağlandığını göreyim.

**Oku:** `src/scripts/kubit/kubit-fizik.ts`, `kure.ts`, `src/components/kubit/KubitKure.astro`, `tests/kubit.test.ts`.

**Yeni dosyalar:** `src/scripts/kubit/iki-kubit.ts` (saf), `src/scripts/kubit/iki-kubit-sahne.ts`, `src/components/kubit/IkiKubit.astro`, `tests/iki-kubit.test.ts`, sayfa `src/content/fizik/kuantum-mekanigi/iki-kubit.mdx` (sira 4).

## Hesap
- Durum dört karmaşık genlik: $|00\rangle, |01\rangle, |10\rangle, |11\rangle$ (soldaki 1. kübit). Kapılar: X, Y, Z, H, S, T, $R_x, R_y, R_z(\theta)$ her kübite; CNOT (iki yönde), CZ, SWAP.
- `indirgenmis(durum, kubit)`: öbürünü görmezden gelince Bloch vektörü. `dolaniklik(durum)`: $C = 2|c_{00}c_{11} - c_{01}c_{10}|$.
- `beklenen(durum, a, b)`: iki yönde ölçümün çarpımının ortalaması $\langle \sigma_a \otimes \sigma_b\rangle$. `chsh(durum, a1, a2, b1, b2)` $= E(a_1b_1) + E(a_1b_2) + E(a_2b_1) - E(a_2b_2)$. En büyüğü: $2\sqrt{1+C^2}$.
- `olc(durum, kubit, eksen, rng)`: sonuç ve çöken durum. Tohumlu.

## Beklenen (±1e-9)
| Devre | Sonuç |
|---|---|
| H(1), CNOT(1→2) | $|00\rangle$ ve $|11\rangle$ yarı yarıya, $C = 1$, iki Bloch oku da 0 boyda |
| $R_y(60°)$(1), $R_y(40°)$(2) | $C = 0$, okların boyu 1 |
| $R_y(30°)$(1), CNOT(1→2) | $C = 0{,}5$, okların boyu 0,8660254, en büyük CHSH 2,2360680 |
| H(2), CNOT(2→1) | ilk satırla aynı durum |
| Bell durumu, a: 0°, 90°; b: 45°, −45° (z–x düzleminde) | CHSH = 2,8284271 |

CNOT = H(2)·CZ·H(2). Her kapı normu korur. Bell durumunda 100 000 ölçüm: aynı eksende sonuçlar hep aynı; 60° farkla uyuşma oranı 0,75 (±0,01).

## Arayüz
- Üstte iki satırlık devre: kapıyı rafından sürükleyip hatta bırakıyorum, tıklayınca siliniyor, sürükleyince yeri değişiyor. Bir çizgi devrenin üstünde yürüyebiliyor; her şey o andaki durumu gösteriyor.
- İki Bloch küresi yan yana, oklar indirgenmiş vektör. Dolanınca ok kısalıyor, merkeze iniyor. Altta dört genlik çubuk olarak: boy olasılık, renk faz.
- "Ölç": iki kübitin eksen açısı kaydırıcıları; bir kez ya da 1000 kez. Uyuşma oranı ve formülün verdiği. CHSH satırı: dört açı seçili iken sonuç, yanında klasik sınır 2.
- Hazır: Bell, ayrık durum, yarım dolanık.
- Tek satır not: ölçüm sonucu tek başına rastgele, bu yüzden bununla haber gönderilemez.
