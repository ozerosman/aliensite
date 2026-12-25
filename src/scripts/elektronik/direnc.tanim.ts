// DİRENÇ AİLESİNİN PARÇA TANIMLARI (v0.17.1, veri). Geometri: direnc.model.ts. Fizik: direnc-fizik.ts.
import type { BilesenTanimi, ParcaTanimi, V3 } from './tanim.ts';
import { birimYaz, ondalik } from './direnc-fizik.ts';

const DERECE = (v: number) => `${ondalik(v, 0)} °C`;
const YUZDE = (v: number) => `%${Math.round(v * 100)}`;
const METAL_UC = { renk: '#cfd6e6', metalik: 1, puruz: 0.3 };
const yari = (ad: string, cumle: string, renk: string, mesafe: number, nokta: V3, ofset: V3): ParcaTanimi[] => [
  { id: 'kaplama-on', ad, cumle, renk: 'kisit', malzeme: { renk, puruz: 0.45 }, acilma: { yon: [0, -1, 0], mesafe, opaklikAcik: 0.08 }, etiket: { nokta, ofset } },
  { id: 'kaplama-arka', ad: `${ad}, arka yarısı`, cumle, renk: 'kisit', malzeme: { renk, puruz: 0.45 }, acilma: { yon: [0, 1, 0], mesafe, opaklikAcik: 0.55 } },
];

function film(metal: boolean): BilesenTanimi {
  return {
    id: metal ? 'metal-film' : 'karbon-film',
    ad: metal ? 'Metal film' : 'Karbon film',
    olcek: { mm: 2, yazi: '2 mm' },
    kamera: { konum: [2.5, -14, 6], hedef: [0, 0, 0], yakinlik: [5, 40] },
    kaynak: `¼ W ${metal ? 'metal' : 'karbon'} film, 6,3 mm gövde. Filmin yüzey direnci ve sarmal ölçüleri benim seçtiğim temsili değerler; hesap ${metal ? '±50' : '−450'} ppm/K tipik sıcaklık katsayısını kullanıyor.`,
    hudHep: true,
  isik: 0.36,
    parcalar: [
      ...yari(metal ? 'Epoksi kaplama (açık mavi)' : 'Epoksi kaplama (bej)', 'Filmi nemden ve çizikten korur; renk bantları bunun üstünde.', metal ? '#6fa9cf' : '#d9b98a', 3.6, [1.9, 0, 1], [1.6, 0, 1.6]),
      {
        id: 'film', ad: metal ? 'Metal film (nikel–krom)' : 'Karbon film',
        cumle: metal ? 'Çubuğun üstüne buharlaştırılmış çok ince alaşım. Karbona göre daha düzgün ve sıcaklıktan daha az etkileniyor.' : 'Direnci yapan katman bu: çubuğun üstünde çok ince karbon. Sarmal kesik akımı uzun ve dar bir şeride zorluyor.',
        renk: 'sonuc', malzeme: metal ? { renk: '#9aa7b5', metalik: 0.85, puruz: 0.3 } : { renk: '#1d1f25', puruz: 0.9 },
        etiket: { nokta: [-0.6, 0, 0.86], ofset: [-1.6, 0, 1.9] },
      },
      { id: 'cubuk', ad: 'Seramik çubuk (ceramic rod)', cumle: 'Yalıtkan taşıyıcı: akım geçirmez, ısıyı uçlara taşır. Oluğun dibinde görünen beyaz yüzey o.', renk: 'gradyan', malzeme: { renk: '#f1ece1', puruz: 0.8 }, etiket: { nokta: [0.6, 0, -0.85], ofset: [1.6, 0, -1.7] } },
      { id: 'kapak', ad: 'Uç kapakları (end caps)', cumle: 'Çubuğun iki ucuna sıkıca geçirilmiş metal kapak: filmi bacaklara bağlar.', renk: 'aki', malzeme: METAL_UC, etiket: { nokta: [-2.7, 0, 0.95], ofset: [-1.4, 0, 0.9] } },
      { id: 'bacak', ad: 'Bacaklar (leads)', cumle: 'Kapaklara kaynaklı kalaylı bakır tel. Direncin yönü yoktur, iki bacak aynı işi görür.', renk: 'aki', malzeme: METAL_UC, etiket: { nokta: [4.4, 0, 0], ofset: [0.6, 0, -1.3] } },
    ],
    kaydiricilar: [
      { id: 'kesik', ad: 'Sarmal kesik', min: 0, max: 1, adim: 0.005, varsayilan: metal ? 1 : 0.72, yaz: YUZDE },
      { id: 'sicaklik', ad: 'Sıcaklık', min: -40, max: 125, adim: 1, varsayilan: 25, yaz: DERECE },
    ],
    calistir: {
      ac: 'Akım ver', kapat: 'Durdur',
      cumle: 'Akım filmde kalan şeridi izliyor: kesik uzadıkça yol uzuyor ve daralıyor, direnç R = ρL/A ile büyüyor. Noktaların hızı temsili.',
      hud: { baslik: 'Bu direnç', satirlar: [
        { ad: 'Akım yolu', id: 'yol' }, { ad: 'Şeridin eni', id: 'en' }, { ad: 'Direnç (25 °C)', id: 'r', sonuc: true }, { ad: `En yakın ${metal ? 'E96' : 'E24'}`, id: 'std' }, { ad: 'Sıcaklıkla kayma', id: 'kayma' },
      ] },
    },
  };
}

const telli: BilesenTanimi = {
  id: 'telli', ad: 'Telli güç direnci', olcek: { mm: 10, yazi: '10 mm' },
  kamera: { konum: [10, -42, 20], hedef: [0, 0, 0], yakinlik: [16, 100] },
  kaynak: '5 W, 10 Ω çimento dolgulu telli direnç, temsili. Bobin değeri uzun bobin yaklaşımıyla (L = μ₀N²A/l); ısıl direnç 40 K/W aldım.',
  hudHep: true,
  isik: 0.36,
  parcalar: [
    ...yari('Çimento dolgulu gövde', 'Isıyı yayar ve teli yerinde tutar. Yanmaz, bu yüzden güç dirençlerinde kullanılır.', '#e4e1d8', 9, [8, 0, 4], [3, 0, 4]),
    { id: 'tel', ad: 'Direnç teli (nikel–krom)', cumle: 'Direnci yapan tel. Çubuğa sarıldığı için aynı zamanda bir bobin: hızlı değişen akıma fazladan karşı koyar.', renk: 'sonuc', malzeme: { renk: '#b9a68c', metalik: 0.9, puruz: 0.35 }, etiket: { nokta: [-2, 0, 2.1], ofset: [-4, 0, 5.5] } },
    { id: 'cubuk', ad: 'Seramik çubuk', cumle: 'Telin sarıldığı, ısıya dayanıklı yalıtkan.', renk: 'gradyan', malzeme: { renk: '#f1ece1', puruz: 0.85 }, etiket: { nokta: [3, 0, -1.9], ofset: [4, 0, -5] } },
    { id: 'bacak', ad: 'Kapaklar ve bacaklar', cumle: 'Telin iki ucu kapaklara kaynaklı; akım buradan girip çıkar.', renk: 'aki', malzeme: METAL_UC, etiket: { nokta: [-13, 0, 0], ofset: [-1.5, 0, -4] } },
  ],
  secenekler: [{ id: 'sarim', ad: 'Sarım', varsayilan: 'tek', secenekler: [{ id: 'tek', ad: 'Tek yönlü' }, { id: 'ters', ad: 'İki ters sarım' }] }],
  kaydiricilar: [
    { id: 'akim', ad: 'Akım', min: 0, max: 1.3, adim: 0.01, varsayilan: 0.4, yaz: (v) => birimYaz(v, 'A') },
    { id: 'frekans', ad: 'Frekans', min: 2, max: 8, adim: 0.02, varsayilan: 3, yaz: (v) => birimYaz(10 ** v, 'Hz') },
  ],
  calistir: {
    ac: 'Akım ver', kapat: 'Durdur',
    cumle: 'Akım teli tur tur dolaşıyor. "İki ters sarım"da akım iki telde zıt yönde dönüyor: manyetik alanlar birbirini götürüyor, bobin etkisi kalmıyor (Ayrton–Perry sarımı).',
    hud: { baslik: 'Güç ve frekans', satirlar: [
      { ad: 'Güç I²R', id: 'p', sonuc: true }, { ad: 'Anma gücü (5 W)', id: 'oran' }, { ad: 'Tel sıcaklığı ≈', id: 't' }, { ad: 'Bobin değeri L', id: 'l' }, { ad: 'Toplam |Z|', id: 'z', sonuc: true },
    ] },
  },
};

const smd: BilesenTanimi = {
  id: 'smd', ad: 'SMD', olcek: { mm: 1, yazi: '1 mm' },
  kamera: { konum: [2.0, -6.6, 6.0], hedef: [0.45, 0.75, 0.2], yakinlik: [2.4, 16] },
  kaynak: '0805 kılıf (2,0 × 1,25 mm). Yanındakiler aynı ölçekte 0402, 0603 ve 1206. Anma güçleri tipik: 1/16, 1/10, 1/8, 1/4 W. Kesik hesabı ince kesik yaklaşımı.',
  hudHep: true,
  isik: 0.36,
  parcalar: [
    { id: 'cam', ad: 'Cam koruma ve kod', cumle: 'Filmi örten cam tabaka. Değer kodu bunun üstüne basılıyor; 0402 gibi küçüklerde kod genelde yok.', renk: 'kisit', malzeme: { renk: '#17191f', puruz: 0.35 }, acilma: { yon: [0, 0, 1], mesafe: 1.1, opaklikAcik: 0.85 }, etiket: { nokta: [0.4, 0.3, 0.55], ofset: [0.8, 0.2, 0.5] } },
    { id: 'film', ad: 'Kalın film (rutenyum oksit)', cumle: 'Direnci yapan katman: seramiğe macun gibi basılıp fırınlanıyor. Lazer oluğu değeri tam istenen yere getiriyor.', renk: 'sonuc', malzeme: { renk: '#4a4038', puruz: 0.7 }, etiket: { nokta: [-0.3, 0.3, 0.5], ofset: [-1.1, 0.4, 0.55] } },
    { id: 'taban', ad: 'Seramik taban (alümina)', cumle: 'Yalıtkan taşıyıcı; ısıyı uçlara, oradan karttaki bakıra geçirir.', renk: 'gradyan', malzeme: { renk: '#f4f2ec', puruz: 0.8 }, etiket: { nokta: [0, -0.62, 0.2], ofset: [-0.4, -0.5, -0.6] } },
    { id: 'uc', ad: 'Uç metalleri (terminations)', cumle: 'Lehimin tuttuğu kalaylı uçlar. Bacak yok: parça doğrudan karttaki iki pede oturuyor.', renk: 'aki', malzeme: METAL_UC, etiket: { nokta: [0.95, 0, 0.3], ofset: [0.9, -0.3, -0.4] } },
    { id: 'boylar', ad: 'Öbür boylar: 0402, 0603, 1206', cumle: 'Ad, inç cinsinden ölçü: 0402 yaklaşık 0,04 × 0,02 inç, yani 1,0 × 0,5 mm. Büyüdükçe atabildiği ısı artıyor.', renk: 'x', malzeme: { renk: '#17191f', puruz: 0.4 }, etiket: { nokta: [-1.9, 2, 0.4], ofset: [-0.4, 0.3, 0.7] } },
  ],
  secenekler: [{ id: 'kod', ad: 'Üstündeki kod', varsayilan: '472', secenekler: ['472', '103', '101', '4R7', '1002', '000'].map((k) => ({ id: k, ad: k })) }],
  kaydiricilar: [{ id: 'oluk', ad: 'Lazer oluğu', min: 0, max: 0.75, adim: 0.01, varsayilan: 0.4, yaz: (v) => `enin %${Math.round(v * 100)}’i` }],
  calistir: {
    ac: 'Akım ver', kapat: 'Durdur',
    cumle: 'Akım oluğun ucunda sıkışıyor: aynı akım daha dar yerden geçiyor, direnç artıyor. Akım çizgileri temsili, artış yüzdesi hesap.',
    hud: { baslik: 'Kod', satirlar: [{ ad: 'Okunuşu', id: 'okunus' }, { ad: 'Değer', id: 'r', sonuc: true }, { ad: 'Oluğun getirdiği artış', id: 'artis' }] },
  },
};

const pot: BilesenTanimi = {
  id: 'potansiyometre', ad: 'Potansiyometre', olcek: { mm: 10, yazi: '10 mm' },
  kamera: { konum: [9, -48, 40], hedef: [0, -1, 6], yakinlik: [16, 90] },
  kaynak: '16 mm, 10 kΩ döner potansiyometre, uçlarında 5 V. Logaritmik iz üstel eğriyle; gerçek parçalar bunu iki doğrusal parçayla taklit eder. Trimpot aynı düzenin tornavidayla dönen küçüğü.',
  hudHep: true,
  isik: 0.36,
  parcalar: [
    { id: 'kapak', ad: 'Metal kapak ve yuva', cumle: 'İzi tozdan korur, mili yerinde tutar.', renk: 'kisit', malzeme: { renk: '#aeb6c4', metalik: 0.9, puruz: 0.35 }, acilma: { yon: [0, 0, 1], mesafe: 17, opaklikAcik: 0.22 }, etiket: { nokta: [6, 0, 6], ofset: [5, 0, 3] } },
    { id: 'mil', ad: 'Mil (shaft)', cumle: 'Elinle döndürdüğün parça; sileceği taşır.', renk: 'x', malzeme: { renk: '#c9ced8', metalik: 0.9, puruz: 0.3 }, acilma: { yon: [0, 0, 1], mesafe: 9, opaklikAcik: 0.6 }, etiket: { nokta: [0, 0, 15], ofset: [-7, 0, 3] } },
    { id: 'silecek', ad: 'Silecek (wiper)', cumle: 'İzin üstünde kayan yaylı metal dil. Değdiği noktanın gerilimini orta bacağa taşır.', renk: 'secili', malzeme: { renk: '#ffd45e', metalik: 1, puruz: 0.25 }, etiket: { nokta: [0, 1.5, 2.6], ofset: [-9, 3, 3] } },
    { id: 'iz', ad: 'Direnç izi (karbon)', cumle: 'Yay biçimli direnç. Renk o noktadaki gerilim: parlak uç 5 V, koyu uç 0 V.', renk: 'sonuc', malzeme: { renk: '#ffffff', puruz: 0.7 }, etiket: { nokta: [5.6, 2, 1.2], ofset: [6, 1, 1] } },
    { id: 'taban', ad: 'Yalıtkan taban', cumle: 'İzi ve bacakları taşıyan plaka.', renk: 'gradyan', malzeme: { renk: '#6b4a2e', puruz: 0.75 }, etiket: { nokta: [-7, 2, 0.8], ofset: [-5, 0, -2] } },
    { id: 'bacak', ad: 'Üç bacak', cumle: 'Dıştaki ikisi izin uçları, ortadaki silecek. Yalnız orta ve bir dış bacağı kullanırsan ayarlı direnç olur.', renk: 'aki', malzeme: METAL_UC, etiket: { nokta: [5, -12, 0.6], ofset: [6, -1, -1] } },
  ],
  secenekler: [{ id: 'iz', ad: 'İz', varsayilan: 'lin', secenekler: [{ id: 'lin', ad: 'Doğrusal (B)' }, { id: 'log', ad: 'Logaritmik (A)' }] }],
  kaydiricilar: [{ id: 'aci', ad: 'Mil', min: 0, max: 1, adim: 0.005, varsayilan: 0.35, yaz: (v) => `${Math.round(v * 270)}°` }],
  calistir: {
    ac: 'Akım ver', kapat: 'Durdur',
    cumle: 'Akım izin bir ucundan öbürüne akıyor; orta bacak yalnız gerilimi okuyor. Mili çevirince akım değişmiyor, okuduğun nokta değişiyor.',
    hud: { baslik: '10 kΩ, uçlarda 5 V', satirlar: [{ ad: 'Üstteki kol R₁', id: 'r1' }, { ad: 'Alttaki kol R₂', id: 'r2' }, { ad: 'Orta bacak', id: 'v', sonuc: true }] },
  },
};

const termistor: BilesenTanimi = {
  id: 'termistor', ad: 'Termistör', olcek: { mm: 2, yazi: '2 mm' },
  kamera: { konum: [7, -17, 6], hedef: [0, 0, -1], yakinlik: [6, 45] },
  kaynak: 'NTC: 25 °C’de 10 kΩ, B = 3950 K (Beta denklemi). PTC: 50 Ω, eşik 130 °C; eşikteki sıçramanın biçimi temsili.',
  hudHep: true,
  isik: 0.36,
  parcalar: [
    ...yari('Epoksi damla', 'Oksidi nemden korur. Küçük tutulur ki sıcaklığı çabuk izlesin.', '#2f3a2e', 4.2, [1.6, 0, 2], [2.4, 0, 1.4]),
    { id: 'elektrot', ad: 'Gümüş elektrotlar', cumle: 'Oksidin iki yüzünü kaplar; akım bir yüzden öbürüne geçer.', renk: 'aki', malzeme: { ...METAL_UC, opaklik: 0.38 }, etiket: { nokta: [2, -0.6, 0], ofset: [2.6, 0, -0.6] } },
    { id: 'oksit', ad: 'Yarı iletken oksit', cumle: 'NTC’de metal oksit: ısındıkça daha çok taşıyıcı serbest kalıyor. PTC’de baryum titanat: eşikte tane sınırlarında engel oluşuyor.', renk: 'sonuc', malzeme: { renk: '#4b4f57', puruz: 0.75, opaklik: 0.55 }, etiket: { nokta: [-2.2, 0, 0.4], ofset: [-2.6, 0, 1.2] } },
    { id: 'bacak', ad: 'Bacaklar', cumle: 'İki yüze lehimli teller. Yönü yok.', renk: 'aki', malzeme: METAL_UC, etiket: { nokta: [-1.2, 0.6, -6], ofset: [-2.4, 0, 0] } },
  ],
  secenekler: [{ id: 'tur', ad: 'Tür', varsayilan: 'ntc', secenekler: [{ id: 'ntc', ad: 'NTC' }, { id: 'ptc', ad: 'PTC' }] }],
  kaydiricilar: [{ id: 'sicaklik', ad: 'Sıcaklık', min: -20, max: 170, adim: 1, varsayilan: 25, yaz: DERECE }],
  calistir: {
    ac: 'Akım ver', kapat: 'Durdur',
    cumle: 'Görünen nokta sayısı iletkenlikle (1/R) orantılı. NTC ısındıkça doluyor; PTC eşiği geçince neredeyse boşalıyor ve akımı kesiyor.',
    hud: { baslik: 'Şu an', satirlar: [{ ad: 'Direnç', id: 'r', sonuc: true }, { ad: '25 °C’ye göre', id: 'oran' }, { ad: '1 °C’de değişim', id: 'egim' }] },
  },
};

const ldr: BilesenTanimi = {
  id: 'ldr', ad: 'Foto direnç (LDR)', olcek: { mm: 2, yazi: '2 mm' },
  kamera: { konum: [4, -12, 14], hedef: [0, 0, 1], yakinlik: [6, 45] },
  kaynak: '5 mm LDR (GL55 türü): 10 lükste ≈ 15 kΩ, γ = 0,7, karanlıkta ≈ 1 MΩ. Tepkisi yavaş (onlarca ms). Kadmiyum içerdiği için yeni ürünlerde yerini foto diyot alıyor.',
  hudHep: true,
  isik: 0.36,
  parcalar: [
    { id: 'kapak', ad: 'Şeffaf kapak', cumle: 'Işığı geçirir, kadmiyum sülfürü nemden korur.', renk: 'kisit', malzeme: { renk: '#dfe8ff', puruz: 0.1, opaklik: 0.28 }, acilma: { yon: [0, 0, 1], mesafe: 3.5, opaklikAcik: 0.12 }, etiket: { nokta: [2, 0, 2], ofset: [2.4, 0, 1] } },
    { id: 'iz', ad: 'Kadmiyum sülfür izi (CdS)', cumle: 'Işık vurunca elektronlar serbest kalır, iz iletmeye başlar. Zikzak olması izi geniş ve kısa yapar: karanlıkta bile ölçülebilir akım.', renk: 'sonuc', malzeme: { renk: '#e2702a', puruz: 0.55 }, etiket: { nokta: [-0.8, 0.9, 1.6], ofset: [-3.4, 0.6, 1] } },
    { id: 'elektrot', ad: 'İki metal elektrot', cumle: 'Zikzağın iki yanı ayrı elektrot. Akım izin boyunca değil, enine geçiyor.', renk: 'aki', malzeme: METAL_UC, etiket: { nokta: [1.4, -1.4, 1.5], ofset: [2.6, -0.8, 0.4] } },
    { id: 'taban', ad: 'Seramik taban', cumle: 'Yalıtkan taşıyıcı.', renk: 'gradyan', malzeme: { renk: '#efe9dd', puruz: 0.85 }, etiket: { nokta: [-2.4, -0.5, 0.8], ofset: [-2.4, -0.8, -0.8] } },
    { id: 'bacak', ad: 'Bacaklar', cumle: 'Her biri bir elektroda bağlı. Yönü yok.', renk: 'aki', malzeme: METAL_UC, etiket: { nokta: [0, -1.75, -3], ofset: [3, 0, -0.5] } },
  ],
  kaydiricilar: [{ id: 'isik', ad: 'Işık', min: -1, max: 4, adim: 0.02, varsayilan: 2, yaz: (v) => `${birimYaz(10 ** v, 'lx').replace('mlx', 'mlx')} · ${v < 0.3 ? 'alacakaranlık' : v < 1.7 ? 'loş oda' : v < 3 ? 'aydınlık oda' : 'dışarısı, gölge'}` }],
  calistir: {
    ac: 'Işığı aç', kapat: 'Durdur',
    cumle: 'Sarı noktalar gelen fotonlar, mavi noktalar izin enine geçen elektronlar. İkisinin sayısı da ışığın logaritmasıyla artıyor: gerçek oranlar ekrana sığmaz.',
    hud: { baslik: 'Şu an', satirlar: [{ ad: 'Direnç', id: 'r', sonuc: true }, { ad: '5 V, 10 kΩ ile bölücü', id: 'v' }] },
  },
};

const mov: BilesenTanimi = {
  id: 'varistor', ad: 'Varistör (MOV)', olcek: { mm: 5, yazi: '5 mm' },
  kamera: { konum: [16, -36, 10], hedef: [0, 0, -2], yakinlik: [14, 90] },
  kaynak: '14 mm, 275 V AC şebeke varistörü: 1 mA’de 430 V, 50 A’de 710 V. Aradaki eğri I = kV^α. Taneler gerçekte 10–20 µm; burada yüz kat kadar büyük çizildi.',
  hudHep: true,
  isik: 0.36,
  parcalar: [
    ...yari('Epoksi kaplama', 'Yalıtım. Varistör çok yorulunca bu kaplama çatlar, karartı görünür.', '#2d63c8', 9, [4, 0, 5.4], [5, 0, 3]),
    { id: 'elektrot', ad: 'İki elektrot', cumle: 'Diskin iki yüzünü kaplar.', renk: 'aki', malzeme: { ...METAL_UC, opaklik: 0.2 }, etiket: { nokta: [5.4, -1.4, 0], ofset: [6, 0, -1] } },
    { id: 'taneler', ad: 'Çinko oksit taneleri (ZnO)', cumle: 'Her tane iyi iletir, ama iki tanenin arasındaki sınır yaklaşık 3 V’a kadar akımı durdurur. Gerilim yüzlerce sınıra bölünür; hepsi aşılınca disk birden iletir.', renk: 'sonuc', malzeme: { renk: '#ffffff', puruz: 0.7 }, etiket: { nokta: [-4.5, -1, 2], ofset: [-6, 0, 3] } },
    { id: 'bacak', ad: 'Bacaklar', cumle: 'Korunacak hattın iki ucuna, devreye paralel bağlanır.', renk: 'aki', malzeme: METAL_UC, etiket: { nokta: [-2.5, 0, -12], ofset: [-6, 0, 0] } },
  ],
  kaydiricilar: [{ id: 'gerilim', ad: 'Gerilim', min: 0, max: 750, adim: 5, varsayilan: 325, yaz: (v) => `${v} V${v === 325 ? ' · şebekenin tepesi' : ''}` }],
  calistir: {
    ac: 'Gerilim ver', kapat: 'Durdur',
    cumle: 'Şebekenin 325 V’luk tepesinde neredeyse hiç akım yok. Gerilimi 600 V’un üstüne çıkar: akım milyon kat artıyor, fazlayı kendi üstüne alıyor. Nokta sayısı akımın logaritması.',
    hud: { baslik: 'Şu an', satirlar: [{ ad: 'Akım', id: 'i', sonuc: true }, { ad: 'Direnci V/I', id: 'r' }, { ad: 'O anki güç', id: 'p' }] },
  },
};

export const DIRENC_AILESI: BilesenTanimi[] = [film(false), film(true), telli, smd, pot, termistor, ldr, mov];
