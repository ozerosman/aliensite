# 10 · Kimya: elektron çiftleri birbirini itince

**Amaç:** Moleküllerin şekli için hesap. Merkez atomun çevresindeki elektron çiftleri birbirinden olabildiğince uzağa kaçıyor; açılar ezberden değil, bu itişmeden çıkıyor. **Yalnız hesap ve test**, sahneyi Merkez kuracak.

**Yeni dosya:** `src/scripts/kimya/cift-itme.ts`, `tests/cift-itme.test.ts`. Başka dosyaya dokunma.

## Hesap
- $n$ nokta birim kürede. Enerji $E = \sum_{i<j} \dfrac{q_i q_j}{|r_i - r_j|}$. Her noktanın ağırlığı $q$; bağ çifti 1, ortaklanmamış çift 1 ya da daha büyük (parametre).
- `adim(noktalar, q, dt)`: her noktayı küreye teğet kuvvetle biraz kaydırıp yeniden küreye oturtur. Enerji her adımda azalsın; artıyorsa adımı yarıla. Sahne bunu kare kare çağıracak, o yüzden durağan ve sonsuz olmayan sonuç versin.
- `otur(n, q, tohum)`: rastgele ama tohumlu başlangıçtan dengeye kadar gider. Yerel dengeye takılmasın diye birkaç tohum dener, en düşük enerjiliyi döndürür.
- `acilar(noktalar)`: bütün ikili açılar, küçükten büyüğe.
- Bu bir **model**: gerçekte itişmeyi Pauli ilkesi de belirler, küre üstünde yük benzetmesi yalnız şekli verir. Dosyanın başına yaz.

## Beklenen (bütün $q = 1$; enerji ±1e-6, açı ±0,01°)
| n | Enerji | Şekil | Açılar |
|---|---|---|---|
| 2 | 0,5 | doğru | 180 |
| 3 | 1,732050808 | üçgen | 120 |
| 4 | 3,674234614 | düzgün dörtyüzlü | 109,47 |
| 5 | 6,474691495 | üçgen çift piramit | 90 · 120 · 180 |
| 6 | 9,985281374 | düzgün sekizyüzlü | 90 · 180 |

Ek testler: iki farklı tohum aynı enerjiyi veriyor; $n = 4$'te bir noktanın $q$'su büyüyünce öbür üçünün arasındaki açı 109,47°'den **küçülüyor** (amonyaktaki gibi); iki noktanınki büyüyünce kalan ikisinin açısı daha da küçülüyor (sudaki gibi). Suyun 104,5°'sini tutturmak için $q$ uydurma, yalnız yönü sına.
