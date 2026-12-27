# 01 · Masaya üç hazır devre

**Amaç:** Laboratuvar masasında (`/elektronik/laboratuvar/masa/`) bugün dört RC düğmesi var. Yanlarına üç devre gelsin: süzgeç, RLC rezonansı, doğrultucu. Düğmeye basınca devre, üreteç ve osiloskop ayarlarıyla birlikte kurulsun.

**Oku:** `src/scripts/elektronik/lab/hazir.ts` (asıl değişecek dosya), `devre.ts` (`Parca`, `Tel`, `Uretec`, `Osk`, `osiloskopCoz`), `masa.ts` içinde `HAZIRLAR` ve `hazirTani` geçen yerler, `tests/lab-devre.test.ts`.

## Yapı
`HazirDevre` yalnız RC bilen `r` ve `c` alanlarından çıkıp genelleşsin: `id`, `ad`, parçalar, isteğe bağlı tel, üreteç ve osiloskop farkları. `hazirKur(id)` her çağrıda yeni nesne döndürsün; paylaşılan diziyi masa değiştirmesin. Dört RC devresinin `id`'leri, adları ve sonuçları aynı kalsın. "τ = R·C (dört hazır devre)" testi `HAZIRLAR`'ın hepsini dolaşıyor; onu yalnız RC devrelerine sınırla, sayılarını gevşetme.

Üç devre de var olan telleri kullanır: üreteç + 7. sütun, CH1 7. sütun, CH2 13. sütun, 19. sütun toprak. RLC'de CH2 yine 13. sütunda.

## Devreler
Üreteç hepsinde sinüs, ofset 0. Tetik seviyesi 0 V. `tdiv` 1-2-5 dizisinden; ekranda 2 ile 5 periyot görünsün.

| id | Ad | Parçalar | Üreteç |
|---|---|---|---|
| `suzgec` | Süzgeç · 10 kΩ · 10 nF | R 10 kΩ 7b-13b, C 10 nF 13c-19c | 1,6 kHz, 4 Vpp |
| `rlc` | RLC · 10 mH · 10 nF | L 10 mH 7b-10b, C 10 nF 10c-13c, R 100 Ω 13b-19b | 15,9 kHz, 4 Vpp |
| `dogrultucu` | Doğrultucu · 1N4007 | D 1N4007 7b-13b (anot 7b), R 1 kΩ 13c-19c | 50 Hz, 10 Vpp |

## Beklenen (Merkez sitenin çözücüsüyle hesapladı, testler %3 içinde tutsun)
- **Süzgeç:** 1,6 kHz'te Vpp2/Vpp1 = 0,705, faz −45°. 160 Hz'te 0,994. 16 kHz'te 0,099.
- **RLC:** 15,9 kHz'te Vpp1 = 2,69 V, Vpp2 = 2,65 V, faz 1° civarı. 8 kHz'te Vpp2 = 0,268 V, faz +86°. Rezonansta **giriş de 4 V'tan 2,7 V'a iner**: L ve C birbirini götürünce üretecin 50 Ω'u ile 100 Ω baş başa kalır. Hata değil.
- **Doğrultucu:** CH2 en çok 4,17 V, en az 0 V. 1 kΩ'a paralel 100 µF takılınca (13d-19d, artı 13d) CH2 2,95 V ile 3,44 V arasında kalır. Kondansatörü hazır devreye koyma; okuyan raftan kendisi takacak. Testte koy.
- Üç devrede de `tani` boş, `hazirKur` iki kez çağrılınca iki ayrı nesne.

## Bitti sayılır
Yedi düğme var, her biri kendi üreteç ayarını da kuruyor, RC'ye geri dönünce üreteç kare dalga 100 Hz'e dönüyor. Kayıt ve bağlantı (`kayit.ts`) yeni devrelerde gidiş-dönüş aynı masayı veriyor.
