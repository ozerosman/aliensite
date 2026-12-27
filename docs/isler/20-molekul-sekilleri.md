# 20 · Kimya: molekülün şekli

**Amaç:** `cift-itme.ts` hazır, sahnesi yok. Merkez atoma elektron çiftlerini ben takayım, birbirlerini itip yerlerine otursunlar; suyun neden bükük olduğunu göreyim.

**Oku:** `src/scripts/kimya/cift-itme.ts` ve testi, `src/scripts/sahne3b/sahne.ts` (`sahneKur`, `webglVar`), `src/scripts/sahne3b/surukle3b.ts`, `src/sahneler/atom/Liste.astro` (renkler).

**Yeni dosyalar:** `src/scripts/kimya/molekul.ts` (saf), `src/scripts/kimya/molekul-sahne.ts`, `src/components/kimya/Molekul.astro`, `tests/molekul.test.ts`, sayfa `src/content/kimya/molekulun-sekli.mdx` (sira 2). `cift-itme.ts`'i değiştirme.

## Hesap
- `sekilAdi(bag, yalniz)`: bağ ve ortaklanmamış çift sayısından ad. 2/0 doğrusal · 3/0 düzlem üçgen · 2/1 bükük · 4/0 dörtyüzlü · 3/1 üçgen piramit · 2/2 bükük · 5/0 üçgen çift piramit · 4/1 tahterevalli · 3/2 T biçimli · 2/3 doğrusal · 6/0 sekizyüzlü · 5/1 kare piramit · 4/2 kare düzlem.
- Yalnız çift ağırlığı $q$ 1'den büyük (**kabul**, varsayılan 1,15; kaydırıcıyla 1–1,5). 5 ve 6 çiftte yalnız çiftlerin hangi yere oturduğu enerjiden çıksın: hepsini dene, en düşük enerjiliyi seç.
- Hazır moleküller: CO₂ 2/0, BF₃ 3/0, SO₂ 2/1, CH₄ 4/0, NH₃ 3/1, H₂O 2/2, PCl₅ 5/0, SF₄ 4/1, ClF₃ 3/2, XeF₂ 2/3, SF₆ 6/0, BrF₅ 5/1, XeF₄ 4/2.

## Beklenen
- Adların hepsi tabloyla aynı; 13 hazır molekülün her birinde ad doğru.
- $q = 1$: bütün açılar ideal (109,47° ve ötekiler, ±0,05°).
- $q = 1{,}15$: NH₃'te bağ açısı 109,47°'den küçük, H₂O'da ondan da küçük. Kesin sayıyı hedefleme.
- 4/2'de iki yalnız çift karşı karşıya (180° ± 1), dört bağ aynı düzlemde. 3/2'de ve 2/3'te yalnız çiftler ekvatorda, 2/3'te iki bağ arası 180° ± 1. Çıkmazsa **zorlama**, hangi $q$'da çıktığını raporla.

## Arayüz
- Üç boyutlu: ortada atom, bağ çiftleri çubuk ve top, yalnız çiftler yarı saydam damla. Sürükleyerek çeviriyorum.
- "Bağ ekle", "Yalnız çift ekle", tıklayınca sil (toplam en çok 6). Eklenen çift rastgele bir yerden girer, hepsi `adim` ile kare kare yerine kayar. Bir topu tutup çekince öbürleri kaçışır, bırakınca geri oturur.
- Açı yayı iki bağ arasında, değeri yanında. Şeklin adı ve yaptığım bileşim bir molekülse adı.
- Çizim oturunca dursun. WebGL yoksa tek cümle uyarı ve şeklin adı.
