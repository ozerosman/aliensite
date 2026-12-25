// KONDANSATÖR AİLESİNİN PARÇA TANIMLARI (v0.34.0, veri). Geometri: kondansator.aile.ts. Fizik: kondansator-fizik.ts.
// Renk dili: artı yük = x (kırmızı), eksi yük = z (mavi), akım noktaları = aki, alan çizgisi ve atımları = gradyan (E = −∇V).
import type { BilesenTanimi, KaydiriciTanimi, ParcaTanimi, V3 } from './tanim.ts';
import { birimYaz, ondalik } from './direnc-fizik.ts';
import { SERAMIKLER } from './kondansator-fizik.ts';

const VOLT = (v: number) => `${ondalik(v, v < 10 ? 1 : 0)} V`;
const AMPER = (v: number) => `${ondalik(v, 2)} A`;
const DERECE = (v: number) => `${ondalik(v, 0)} °C`;
const METAL = { renk: '#cfd6e6', metalik: 1, puruz: 0.3 };
const BAKIR = { renk: '#c9824b', metalik: 1, puruz: 0.35 };

const kaynak = (max: number, varsayilan: number): KaydiriciTanimi => ({ id: 'kaynak', ad: 'Kaynak gerilimi', min: 1, max, adim: max > 20 ? 1 : 0.1, varsayilan, yaz: VOLT });
const dalga = (max: number, varsayilan = 0): KaydiriciTanimi => ({ id: 'dalga', ad: 'Dalgalanma akımı (rms)', min: 0, max, adim: max / 50, varsayilan, yaz: AMPER });
const ortam: KaydiriciTanimi = { id: 'ortam', ad: 'Ortam sıcaklığı', min: 0, max: 105, adim: 1, varsayilan: 25, yaz: DERECE };

const SATIR = {
  c: { ad: 'Kapasite', id: 'c', sonuc: true }, v: { ad: 'Gerilim (v)', id: 'v' }, q: { ad: 'Yük (Q)', id: 'q' }, e: { ad: 'Depolanan enerji', id: 'e' },
  i: { ad: 'Akım', id: 'i' }, tau: { ad: 'Zaman sabiti RC', id: 'tau' }, p: { ad: 'ESR\'de ısı', id: 'p' }, dt: { ad: 'Isınma', id: 'dt' },
};
const CALISTIR = (cumle: string) => ({ ac: 'Dol ve boşal', kapat: 'Durdur', cumle });

/** Gövde yarım kabukları (y = 0'dan ikiye ayrılır). */
const yari = (ad: string, cumle: string, renk: string, mesafe: number, nokta: V3, ofset: V3, opaklik = 1): ParcaTanimi[] => [
  { id: 'govde-on', ad, cumle, renk: 'kisit', malzeme: { renk, puruz: 0.45, opaklik }, acilma: { yon: [0, -1, 0], mesafe, opaklikAcik: 0.07 }, etiket: { nokta, ofset } },
  { id: 'govde-arka', ad: `${ad}, arka yarısı`, cumle, renk: 'kisit', malzeme: { renk, puruz: 0.45, opaklik }, acilma: { yon: [0, 1, 0], mesafe, opaklikAcik: 0.5 } },
];

// ---------------------------------------------------------------- Seramik disk
const seramikDisk: BilesenTanimi = {
  id: 'seramik-disk', ad: 'Seramik disk kondansatör', olcek: { mm: 2, yazi: '2 mm' },
  kamera: { konum: [8, -19, 4], hedef: [0, 0, -3], yakinlik: [3, 40] }, gorunum: 'tezgah', tabla: { z: -15.2, en: 40, boy: 30 },
  hudHep: true, canliHud: true, isik: 0.4,
  kaynak: 'Ø6 mm, 0,5 mm kalınlıkta disk; gerilim kaydırıcısı 1–50 V. C0G için εr = 30, X7R için 3000, Y5V için 10000: sınıf başına temsili değerler. Sınıf 2 seramikte DC alan altında kapasitenin düşüşü (C/C₀ = 1/(1+(E/E₀)²)) temsili bir eğridir, parçadan parçaya değişir.',
  neden: 'İki yüzü gümüş kaplanmış bir seramik levha var, bütün iş bu iki yüz arasındaki 0,5 mm\'de oluyor. Levha ne kadar ince ve geniş olursa C = ε₀εᵣA/d o kadar büyür; ama çok incelirse kırılır, o yüzden disk bu kalınlıkta bırakılmış. Üstteki yağlı damla kaplama nem girmesin ve bacaklar sağlam dursun diye var; bacaklar Ø0,5 mm; kaplamadan çıkınca 5 mm aralığa açılıyor ki delik aralığına uysun.',
  parcalar: [
    ...yari('Epoksi kaplama', 'Seramiği nemden ve darbeden korur, bacakların kök noktasını sabitler.', '#d96a2b', 3.2, [1.6, 0, 1.4], [3, 0, 2.2]),
    { id: 'seramik', ad: 'Seramik dielektrik (dielectric)', cumle: 'Barium titanat gibi bir seramik; εᵣ kullanılan sınıfa göre 30 ile on binler arasında. Alan buradan geçiyor.', renk: 'gradyan', malzeme: { renk: '#e9e0cf', puruz: 0.7, opaklik: 0.8 }, acilma: { yon: [0, 0, 1], mesafe: 0, opaklikAcik: 0.35 }, etiket: { nokta: [0, 0, 2.2], ofset: [-1.2, 0, 4.6] }, bakis: { hedef: [0, 0, 0], uzaklik: 9 } },
    { id: 'elektrot', ad: 'Gümüş elektrotlar (electrodes)', cumle: 'Seramiğin iki yüzüne basılmış ince gümüş katman: yük bu yüzlerde birikiyor.', renk: 'aki', malzeme: { renk: '#e4e7ee', metalik: 1, puruz: 0.25 }, etiket: { nokta: [-0.3, 0, -2.1], ofset: [-2.4, 0, -2.1] } },
    { id: 'bacak', ad: 'Bacaklar (leads)', cumle: 'Her bacak bir yüzdeki gümüşe lehimli kalaylı bakır tel. Seramik kondansatörün yönü yoktur.', renk: 'aki', malzeme: BAKIR, etiket: { nokta: [0, 2.5, -9], ofset: [0, 1.2, 2.6] } },
  ],
  secenekler: [{ id: 'seramik', ad: 'Seramik sınıfı', secenekler: SERAMIKLER.map((s) => ({ id: s.id, ad: s.ad })), varsayilan: 'x7r' }],
  kaydiricilar: [
    kaynak(50, 10),
    { id: 'kalinlik', ad: 'Disk kalınlığı', min: 0.2, max: 1, adim: 0.05, varsayilan: 0.5, yaz: (v) => `${ondalik(v, 2)} mm` },
  ],
  calistir: { ...CALISTIR('Artı yük bir yüzde, eksi yük diğerinde birikiyor; aralarındaki alan E = V/d. Akım noktaları bacaklarda yük taşıyor. Noktaların hızı temsili.'), hud: { baslik: 'Bu disk', satirlar: [SATIR.c, { ad: 'Alan (E)', id: 'alan' }, { ad: 'DC alanda kalan kapasite', id: 'bias' }, SATIR.v, SATIR.q, SATIR.e, SATIR.i, SATIR.tau] } },
};

// ---------------------------------------------------------------- MLCC
const mlcc: BilesenTanimi = {
  id: 'mlcc', ad: 'Çok katmanlı seramik (MLCC)', olcek: { mm: 1, yazi: '1 mm' },
  kamera: { konum: [3.5, -9, 4.5], hedef: [0, 0, 1.2], yakinlik: [2, 20] }, gorunum: 'tezgah', tabla: { z: -0.95, en: 16, boy: 10 },
  hudHep: true, canliHud: true, isik: 0.45,
  kaynak: '3216 (1206) gövde, 3,2 × 1,6 × 1,6 mm. Çizilen katman sayısı en çok 28; gerçek bir çip yüzlerce katman taşır ve her katman birkaç µm\'dir, çizim ölçekli değil. Örtüşme alanı 2,2 mm², εᵣ sınıfa göre temsili; DC bias eğrisi temsili (E₀: X7R 4, Y5V 2 V/µm).',
  neden: 'Tek bir disk yerine yassı elektrot katmanlarını üst üste dizip bir tarak gibi iç içe geçirmişler: bir katman sol uca, bir sonraki sağ uca bağlanıyor. Her ara bir kondansatör olduğu için hepsi paralel çalışıyor ve kapasite (n−1) katla çarpılıyor. Dielektrik katmanı ne kadar ince olursa C = ε₀εᵣA/d büyür, ama aynı gerilimde E = V/d de büyür; sınıf 2 seramikte bu alan domain\'leri hizalayıp kapasiteyi düşürüyor.',
  parcalar: [
    ...yari('Seramik gövde', 'Katmanların arasındaki dielektrik; çip gövdesi sinterlenmiş seramik bir blok.', '#b99468', 1.6, [1.5, -0.8, 0.8], [2.2, -0.8, 1.5], 0.88),
    { id: 'elektrot', ad: 'Nikel elektrot katmanları (inner electrodes)', cumle: 'Bir katman sol uçtan, bir sonraki sağ uçtan giriyor; komşu katmanlar zıt kutuplu.', renk: 'kisit', malzeme: { renk: '#c7ccd6', metalik: 1, puruz: 0.35 }, etiket: { nokta: [0.4, 0, 0.3], ofset: [0.9, -1.2, 1.4] }, bakis: { hedef: [0, 0, 0], uzaklik: 5 } },
    { id: 'uc', ad: 'Uç kaplamaları (terminations)', cumle: 'Tek tek katman uçlarını bir araya toplayıp lehim pedine bağlayan kalaylı bakır uç.', renk: 'aki', malzeme: { renk: '#b8bdc8', metalik: 1, puruz: 0.3 }, etiket: { nokta: [-1.55, 0, 0.7], ofset: [-1.6, -1, 1.5] } },
    { id: 'domain', ad: 'Dipol domain\'leri (çok büyütülmüş)', cumle: 'Sınıf 2 seramikteki kutuplanmış bölgeler; üstteki çizim iki katman arasını büyütüyor. Güçlü DC alan hepsini alana çevirince daha fazla kutuplanmaya yer kalmıyor, kapasite düşüyor.', renk: 'sonuc', malzeme: { renk: '#ffcf5a', puruz: 0.4 }, etiket: { nokta: [1.3, 0, 2.8], ofset: [2.6, -1, 3.4] }, bakis: { hedef: [0, 0, 2.7], uzaklik: 5 } },
    { id: 'pad', ad: 'Lehim pedleri (solder pads)', cumle: 'Bakır yüzey; çip uç kaplamalarından buraya lehimlenir.', renk: 'aki', malzeme: BAKIR, etiket: { nokta: [-3.4, 0, -0.9], ofset: [-1.3, -0.5, 0.8] } },
  ],
  secenekler: [{ id: 'seramik', ad: 'Seramik sınıfı', secenekler: SERAMIKLER.filter((s) => s.id !== 'c0g').map((s) => ({ id: s.id, ad: s.ad })), varsayilan: 'x7r' }],
  kaydiricilar: [
    kaynak(50, 10),
    { id: 'katman', ad: 'Katman sayısı (çizilen)', min: 4, max: 28, adim: 2, varsayilan: 16, yaz: (v) => `${v}` },
    { id: 'kalinlik', ad: 'Katman kalınlığı (d)', min: 1, max: 20, adim: 0.5, varsayilan: 5, yaz: (v) => `${ondalik(v, 1)} µm` },
  ],
  calistir: { ...CALISTIR('Komşu katmanlarda alan zıt yönde; dipoller E ile hizalanıyor. Kaynağı ve katman kalınlığını değiştirip DC bias\'ın kapasiteyi nasıl düşürdüğüne bak.'), hud: { baslik: 'Bu çip', satirlar: [SATIR.c, { ad: 'Alan (E = V/d)', id: 'alan' }, { ad: 'DC alanda kalan kapasite', id: 'bias' }, { ad: 'Hizalanan dipol payı', id: 'hizali' }, SATIR.v, SATIR.q, SATIR.tau] } },
};

// ---------------------------------------------------------------- Elektrolitik
const elektrolitik: BilesenTanimi = {
  id: 'elektrolitik', ad: 'Alüminyum elektrolitik', olcek: { mm: 5, yazi: '5 mm' },
  kamera: { konum: [20, -30, 36], hedef: [-3, -6, 6.5], yakinlik: [10, 110] }, gorunum: 'tezgah', tabla: { z: -5.3, en: 60, boy: 50 },
  hudHep: true, canliHud: true, isik: 0.5,
  kaynak: 'Ø9 × 13,5 mm radyal tip, anma 25 V; folyo eni 11 mm, sarım uzunluğu Arşimet sarmalından hesap (≈174 mm, yüzey çarpanı 50 dağlama için temsili). Oksit 1,4 nm/V; ESR 0,25 Ω, Rth 50 K/W, 105 °C sınıfı, 2000 saat: temsili, tipik radyal parça. Ömür 10 °C kuralı: 10 °C düşünce iki katı. Ters bağlama süreci temsili bir zaman çizelgesidir.',
  neden: 'Alüminyum folyoyu asitte dağlayıp yüzeyini onlarca kat artırıyorlar, sonra üzerinde elektrokimyasal olarak alüminyum oksit büyütüyorlar: dielektrik o oksit. Kalınlığı gerilimle orantılı, volt başına yaklaşık 1,2 ile 1,5 nm; yani 25 V\'luk bu parçada yaklaşık 35 nm, yüksek gerilimli parçalarda yüzlerce nm. Bu kadar büyük alan ve bu kadar ince bir dielektrik büyük kapasite veriyor; folyoyu, ıslak kâğıdı (elektrolit) ve ikinci folyoyu sarıp silindire koymak da uzun bir şeridi küçük hacme sığdırmanın yolu. Oksit yalnız anot folyoda var, o yüzden parça kutupludur: ters bağlayınca oksit korumuyor, kaçak akım artıyor, elektrolit ısınıp gaz çıkarıyor, üstteki çentikli vana bu yüzden var.',
  parcalar: [
    ...yari('Alüminyum kutu (can)', 'Sargıyı ve elektroliti taşıyan ince alüminyum silindir; üstündeki şerit eksi bacağı gösterir.', '#8b94a3', 12, [4.5, -0.1, 7], [9, -3, 9], 1).map((p) => ({ ...p, malzeme: { ...p.malzeme, metalik: 0.85, puruz: 0.4 } })),
    { id: 'anot', ad: 'Anot folyosu (oksitli)', cumle: 'Dağlanmış alüminyum folyo; üstündeki alüminyum oksit (volt başına ≈ 1,4 nm; bu parçada ≈ 35 nm) dielektrik görevi görür. Artı bacağa bağlı.', renk: 'x', malzeme: { renk: '#dfe3ea', metalik: 1, puruz: 0.45 }, etiket: { nokta: [1.9, -1, 8], ofset: [6, -3, 11] }, bakis: { hedef: [0, 0, 7.5], uzaklik: 17 } },
    { id: 'katot', ad: 'Katot folyosu', cumle: 'Elektrolitle temas eden ikinci folyo; eksi bacağa bağlı. Asıl eksi plaka elektrolittir, bu folyo ona akım taşır.', renk: 'z', malzeme: { renk: '#a9b2c0', metalik: 1, puruz: 0.5 }, etiket: { nokta: [3.1, -0.5, 10], ofset: [6, -3, 13] } },
    { id: 'kagit', ad: 'Elektrolit emdirilmiş kâğıt (separator)', cumle: 'Folyoların birbirine değmesini önleyen ve sıvı elektroliti taşıyan kâğıt.', renk: 'kisit', malzeme: { renk: '#d9c8a2', puruz: 0.9 }, etiket: { nokta: [-2.4, 0.3, 5], ofset: [-6.6, 0, 7] } },
    { id: 'tapa', ad: 'Kauçuk tapa (rubber seal)', cumle: 'Elektrolit sızmasın diye alt ucu kapatır; bacaklar buradan geçer.', renk: 'aki', malzeme: { renk: '#222428', puruz: 0.9 }, etiket: { nokta: [3.8, 0, 0.7], ofset: [7.5, 0, 0] } },
    { id: 'vana', ad: 'Basınç vanası (vent)', cumle: 'Kutunun üstündeki çentikli bölge; iç basınç artınca açılıp gazı dışarı bırakır, parça patlamaz.', renk: 'sonuc', malzeme: { renk: '#7f8896', metalik: 0.85, puruz: 0.4, opaklik: 0.55 }, etiket: { nokta: [0, -2.5, 13.55], ofset: [-6, -4, 16] } },
    { id: 'bacak', ad: 'Bacaklar (leads)', cumle: 'Uzun bacak artı, kısa bacak eksi; folyolara perçinlenmiş şeritlerle bağlanır.', renk: 'aki', malzeme: METAL, etiket: { nokta: [0, 1.75, -4], ofset: [0, 4, -1] } },
  ],
  secenekler: [{ id: 'yon', ad: 'Bağlantı yönü', secenekler: [{ id: 'duz', ad: 'Doğru' }, { id: 'ters', ad: 'Ters bağlı' }], varsayilan: 'duz' }],
  kaydiricilar: [
    { id: 'ac', ad: 'Sargıyı aç', min: 0, max: 1, adim: 0.01, varsayilan: 0, kadrajaKat: 0.25, yaz: (v) => `${ondalik(v * 70, 0)} mm folyo` },
    kaynak(25, 10), dalga(2, 0), ortam,
  ],
  calistir: {
    ...CALISTIR('Anot ile elektrolit arasındaki oksitte alan var; folyolarda artı ve eksi yük birikiyor. Dalgalanma akımı ESR\'de ısı yapar, ısı ömrü kısaltır.'),
    cumleTers: 'Oksit yalnız bir yönde yalıtıyor: ters gerilimde kaçak akım artıyor, iç ısı ve gaz basıncı yükseliyor; sonunda vana açıyor. Kapasitenin ne kadar düştüğü ve olayın süresi temsili.',
    hud: { baslik: 'Bu kondansatör', satirlar: [SATIR.c, SATIR.v, SATIR.q, SATIR.e, SATIR.i, SATIR.p, SATIR.dt, { ad: 'Tahmini ömür', id: 'omur' }, { ad: 'Durum', id: 'durum' }] },
  },
};

// ---------------------------------------------------------------- Tantal
const tantal: BilesenTanimi = {
  id: 'tantal', ad: 'Tantal kondansatör', olcek: { mm: 1, yazi: '1 mm' },
  kamera: { konum: [4, -11, 6.5], hedef: [0, 0, 2.0], yakinlik: [3, 24] }, gorunum: 'tezgah', tabla: { z: -1, en: 18, boy: 12 },
  hudHep: true, canliHud: true, isik: 0.45,
  kaynak: 'A kasası (3,2 × 1,6 × 1,6 mm), pelet 1,6 × 1,3 × 1,0 mm. Toz tanesi 3 µm, gözeneklilik %65, Ta₂O₅ εᵣ = 27, oksit 1,7 nm/V × 2,5 (oluşturma gerilimi anmanın 2,5 katı): temsili değerler. Üstteki tane yığını yüz bin kez büyütülmüş çizimdir.',
  neden: 'Tantal tozunu preslenip sinterleyerek içi delik deşik bir blok yapıyorlar; her tanenin yüzeyi anotlanıp Ta₂O₅ ile kaplanıyor (oksit kalınlığı oluşturma gerilimiyle orantılı; bu parçada yaklaşık 40 nm). Aynı hacimde düz bir bloğa göre yüzlerce kat yüzey çıkıyor, dielektrik de nanometre ölçeğinde ince, o yüzden küçük bir parça büyük kapasite veriyor. Eksi plaka tanelerin aralarına dolmuş mangan dioksit; kutuplu olduğu için kasanın bir ucunda artı işareti var.',
  parcalar: [
    ...yari('Reçine kasa (molded case)', 'Peleti koruyan kalıplanmış reçine; artı ucunu gösteren şerit burada.', '#e0a333', 1.6, [1.5, -0.8, 0.8], [2.3, -0.8, 1.5], 0.9),
    { id: 'pelet', ad: 'Sinterlenmiş tantal pelet', cumle: 'Tantal tozunun preslenip pişirilmesiyle oluşan gözenekli blok; yüzey alanı düz bir bloğunun yüzlerce katı.', renk: 'x', malzeme: { renk: '#8e939e', metalik: 0.8, puruz: 0.75 }, etiket: { nokta: [0.4, 0, 0.1], ofset: [1.2, -0.4, 1.9] }, bakis: { hedef: [0, 0, 0], uzaklik: 4 } },
    { id: 'tane', ad: 'Tane yığını (çok büyütülmüş)', cumle: 'Peletin içindeki tozun yüz binlerce kat büyütülmüş görüntüsü: birbirine kaynamış tantal taneler.', renk: 'kisit', malzeme: { renk: '#9aa0ad', metalik: 0.85, puruz: 0.5 }, etiket: { nokta: [0, 0, 3.7], ofset: [1.6, 0, 4.4] }, bakis: { hedef: [0, 0, 3.6], uzaklik: 2.6 } },
    { id: 'oksit', ad: 'Tantal pentoksit (Ta₂O₅)', cumle: 'Her tanenin üstünde onlarca nanometre (bu parçada ≈ 40 nm) kalınlığında dielektrik; çizimde kalınlığı çok abartıldı.', renk: 'gradyan', malzeme: { renk: '#6aa7d8', puruz: 0.3, opaklik: 0.55 }, etiket: { nokta: [0.35, 0, 3.55], ofset: [1.7, 0, 3.2] } },
    { id: 'uc', ad: 'Uç çerçevesi (leadframe)', cumle: 'Bir uç anot telini, öbür uç katot kaplamasını dış pedlere taşıyor.', renk: 'aki', malzeme: { renk: '#b8bdc8', metalik: 1, puruz: 0.3 }, etiket: { nokta: [-1.7, 0, -0.5], ofset: [-1.4, -1, 0.7] } },
    { id: 'pad', ad: 'Lehim pedleri (solder pads)', cumle: 'Bakır yüzey; kasanın iki ucu buraya lehimlenir.', renk: 'aki', malzeme: BAKIR, etiket: { nokta: [3.4, 0, -1], ofset: [1.4, -0.4, 0.8] } },
  ],
  kaydiricilar: [kaynak(16, 10), { id: 'gozenek', ad: 'Gözeneklilik', min: 0.4, max: 0.8, adim: 0.01, varsayilan: 0.65, yaz: (v) => `%${Math.round(v * 100)}` }, dalga(1, 0), ortam],
  calistir: { ...CALISTIR('Oksit çok ince olduğu için sınırlı bir gerilimde bile alan çok büyük; yük tanelerin yüzeyinde birikiyor. Gözenekliliği değiştirip yüzeyin nasıl değiştiğine bak.'), hud: { baslik: 'Bu parça', satirlar: [SATIR.c, { ad: 'Yüzey / düz blok', id: 'kat' }, SATIR.v, SATIR.q, SATIR.e, SATIR.p, SATIR.dt, SATIR.tau] } },
};

// ---------------------------------------------------------------- Film
const film: BilesenTanimi = {
  id: 'film', ad: 'Film kondansatör', olcek: { mm: 5, yazi: '5 mm' },
  kamera: { konum: [13, -34, 20], hedef: [0, 0, 8], yakinlik: [8, 80] }, gorunum: 'tezgah', tabla: { z: -1.2, en: 50, boy: 38 },
  hudHep: true, canliHud: true, isik: 0.45,
  kaynak: 'Radyal kutu tipi, polipropilen (εᵣ = 2,2), film 3 µm, ESR 15 mΩ, Rth 60 K/W: temsili. Çizilen katman sayısı en çok 20; gerçek parça metal kaplı filmi yüzlerce kez sarar. Temizleme yarıçapı r ≈ 0,3 µm/V (en az 8 µm) temsili; gerçekte 10–100 µm mertebesinde.',
  neden: 'Plastik filmin bir yüzüne buharlaştırılarak metal kaplanmış, iki şerit üst üste sarılıp kutuya konmuş. Polipropilen düşük kayıplı ve gerilime dayanıklı, o yüzden ESR küçük, ısınma az. Metal katman o kadar ince ki bir delik bir kısa devre yapınca, kısa devre akımı çevredeki metali buharlaştırıp deliği yalıtkan bir dairenin içinde bırakıyor; buna kendini onarma deniyor, parça çalışmaya devam ediyor.',
  parcalar: [
    ...yari('Kutu (plastik kasa)', 'Sargıyı toplayan yangına dayanıklı plastik kutu; içi reçineyle doldurulur.', '#d8d04a', 7, [5.6, -0.1, 5], [8, -3, 8], 0.9),
    { id: 'film', ad: 'Polipropilen film (dielectric)', cumle: 'Şeffaf plastik şerit; kalınlığı birkaç µm. Alan buradan geçiyor.', renk: 'gradyan', malzeme: { renk: '#bcd4ea', puruz: 0.2, opaklik: 0.28 }, etiket: { nokta: [0, 1.4, 3.3], ofset: [3, 4, 6] }, bakis: { hedef: [0, 0, 5], uzaklik: 16 } },
    { id: 'metal', ad: 'Metal kaplama (metallization)', cumle: 'Filmin yüzüne buharlaştırılmış alüminyum veya çinko; birkaç on nm kalınlıkta. Komşu katmanlar zıt kutuplu.', renk: 'kisit', malzeme: { renk: '#c7ccd6', metalik: 1, puruz: 0.3 }, etiket: { nokta: [1.2, -2.5, 5.2], ofset: [4, -5, 8] } },
    { id: 'onarim', ad: 'Kendini onarma bölgesi (self-healing, büyütülmüş)', cumle: 'Filmdeki bir delik kısa devre yapınca çevredeki metal buharlaşıp deliği temiz bir daireyle çevreliyor.', renk: 'sonuc', malzeme: { renk: '#9aa3b2', metalik: 0.5, puruz: 0.6 }, etiket: { nokta: [0, 0, 12.5], ofset: [5, 0, 14.5] }, bakis: { hedef: [0, 0, 12.6], uzaklik: 9 } },
    { id: 'bacak', ad: 'Bacaklar (leads)', cumle: 'Sargının iki ucundaki püskürtülmüş metal uçlara kaynaklı tel.', renk: 'aki', malzeme: BAKIR, etiket: { nokta: [-7.5, 0, -0.9], ofset: [-3, 0, -3] } },
  ],
  kaydiricilar: [
    kaynak(63, 12), { id: 'katman', ad: 'Katman sayısı (çizilen)', min: 4, max: 20, adim: 2, varsayilan: 12, yaz: (v) => `${v}` },
    dalga(6, 0), { id: 'onarma', ad: 'Delik ve temizleme', min: 0, max: 1, adim: 0.01, varsayilan: 0, yaz: (v) => (v <= 0 ? 'delik yok' : `%${Math.round(v * 100)}`) }, ortam,
  ],
  calistir: { ...CALISTIR('Komşu metal katmanlar zıt kutupta; alan filmin kalınlığından geçiyor. Dalgalanma akımı çok yüksek bile olsa ESR küçük olduğu için ısınma az kalır.'), hud: { baslik: 'Bu parça', satirlar: [SATIR.c, SATIR.v, SATIR.q, SATIR.e, SATIR.p, SATIR.dt, { ad: 'Temizlenen dairenin yarıçapı', id: 'temiz' }, { ad: 'Delikle kapasite kaybı', id: 'kayip' }] } },
};

// ---------------------------------------------------------------- Süper kondansatör
const super_: BilesenTanimi = {
  id: 'super', ad: 'Süper kondansatör (EDLC)', olcek: { mm: 5, yazi: '5 mm' },
  kamera: { konum: [20, -34, 20], hedef: [3, 0, 5.5], yakinlik: [10, 90] }, gorunum: 'tezgah', tabla: { z: -5.3, en: 60, boy: 46 },
  hudHep: true, canliHud: true, isik: 0.5,
  kaynak: 'Ø10 × 14 mm radyal hücre, elektrot başına 0,1 g aktif karbon; özgül yüzey varsayılan 1500 m²/g. Çift katmanda εᵣ = 10, aralık 0,5 nm (varsayım) ⇒ 0,177 F/m²; hücre iki elektrotun seri bağlısı. Anma 2,7 V, ESR 0,2 Ω, Rth 20 K/W: temsili. Sağdaki çift katman çizimi çok büyütülmüştür, ölçekli değil.',
  neden: 'Hiçbir dielektrik levha yok: yük, karbonun gözenekli yüzeyi ile elektrolit iyonları arasındaki yarım nanometrelik çift katmanda duruyor. Aktif karbonun yüzeyi gramda bin metrekareyi geçtiği için A büyük, d de iyonların büyüklüğü kadar olduğu için küçük; C = ε₀εᵣA/d bu yüzden farad mertebesine çıkıyor. İki elektrot seri bağlı olduğu için hücre tek elektrotun yarısı kadar. Gerilim sınırı 2,7 V civarında, çünkü elektrolit daha yükseğinde ayrışıyor.',
  parcalar: [
    ...yari('Alüminyum kutu', 'Hücreyi saran silindir; içeride iki karbon elektrot ve aradaki ayırıcı yığılı.', '#8b94a3', 8, [5, -0.1, 11], [9, -3, 13], 1).map((p) => ({ ...p, malzeme: { ...p.malzeme, metalik: 0.85, puruz: 0.4 } })),
    { id: 'elektrot-a', ad: 'Artı karbon elektrot (activated carbon)', cumle: 'İçi gözenek dolu aktif karbon; yüzeyi gramda bin metrekare mertebesinde. Burada elektronlar eksik, yüzey artı.', renk: 'x', malzeme: { renk: '#23262d', puruz: 0.95 }, etiket: { nokta: [3, -1, 9], ofset: [8, -3, 12] }, bakis: { hedef: [0, 0, 9], uzaklik: 18 } },
    { id: 'ayirici', ad: 'Ayırıcı (separator)', cumle: 'Elektrotların değmesini önleyen ince gözenekli zar; iyonlar buradan geçebilir, elektronlar geçemez.', renk: 'kisit', malzeme: { renk: '#e6dcc2', puruz: 0.9, opaklik: 0.9 }, etiket: { nokta: [3.5, 0, 7], ofset: [8.5, 0, 7] } },
    { id: 'elektrot-b', ad: 'Eksi karbon elektrot', cumle: 'Karşı elektrot: yüzeyi elektron fazlası, eksi.', renk: 'z', malzeme: { renk: '#23262d', puruz: 0.95 }, etiket: { nokta: [3, -1, 4.8], ofset: [8, -3, 3.5] } },
    { id: 'cift-katman', ad: 'Elektriksel çift katman (çok büyütülmüş)', cumle: 'Karbon yüzeyindeki artı yük ile elektrolitin eksi iyonları arasındaki ~0,5 nm\'lik boşluk: asıl dielektrik bu.', renk: 'gradyan', malzeme: { renk: '#9aa0ad', metalik: 0.3, puruz: 0.6, opaklik: 0.5 }, etiket: { nokta: [10.5, 0, 8], ofset: [11, 0, 12] }, bakis: { hedef: [10.5, 0, 8], uzaklik: 7 } },
    { id: 'tapa', ad: 'Kauçuk tapa', cumle: 'Elektrolit sızmasın diye alt ucu kapatır; bacaklar buradan geçer.', renk: 'aki', malzeme: { renk: '#222428', puruz: 0.9 }, etiket: { nokta: [4.7, 0, 0.5], ofset: [9, 0, 0] } },
    { id: 'bacak', ad: 'Bacaklar (leads)', cumle: 'Her bacak bir akım toplayıcı folyoya bağlı. Uzun bacak artı.', renk: 'aki', malzeme: METAL, etiket: { nokta: [0, 1.75, -4], ofset: [0, 4, -1] } },
  ],
  kaydiricilar: [
    { id: 'kaynak', ad: 'Kaynak gerilimi', min: 0.5, max: 2.7, adim: 0.1, varsayilan: 2.5, yaz: VOLT },
    { id: 'yuzey', ad: 'Karbonun özgül yüzeyi', min: 500, max: 2500, adim: 50, varsayilan: 1500, yaz: (v) => `${ondalik(v, 0)} m²/g` },
    dalga(1, 0), ortam,
  ],
  calistir: { ...CALISTIR('Yük, karbonun yüzeyinde ve ona dayanan iyon katmanında birikiyor. Sağdaki çizimde bu çift katman büyütülmüş; hücre şarj olurken iyonlar yüzeye göç ediyor.'), hud: { baslik: 'Bu hücre', satirlar: [SATIR.c, { ad: 'Elektrot yüzeyi', id: 'yuz' }, SATIR.v, SATIR.q, SATIR.e, SATIR.p, SATIR.dt, SATIR.tau] } },
};

// ---------------------------------------------------------------- Ayarlı
const ayarli: BilesenTanimi = {
  id: 'ayarli', ad: 'Ayarlı kondansatör (hava dielektrikli)', olcek: { mm: 10, yazi: '10 mm' },
  kamera: { konum: [60, -105, 58], hedef: [4, 0, 0], yakinlik: [30, 260] }, gorunum: 'tezgah', tabla: { z: -26, en: 110, boy: 90 },
  hudHep: true, canliHud: true, isik: 0.5,
  kaynak: 'Yarım disk levhalar, R = 24 mm, r = 7 mm, aralık 0,3 mm; 8 rotor, 9 stator. C(θ) örtüşme açısından hesaplanıyor (Cmax ≈ 416 pF, Cmin 25 pF). Radyo hesabında L = 240 µH bobin sabit; f = 1/(2π√LC): temsili değerler.',
  neden: 'Dielektrik hava; aralarındaki mesafe sabit, değişen şey levhaların örtüşme alanı. Rotoru çevirince yarım dairelerin üst üste bindiği açı değişiyor ve C = ε₀A/d bu alanla doğru orantılı değişiyor. Çok sayıda ince levhayı iç içe geçirmek, tek çift levhanın alanını küçük bir hacme sığdırıyor. Bir bobinle birlikte kullanıldığında C\'yi ayarlamak rezonans frekansını kaydırıyor, eski radyoların kanal çevirmesi buydu.',
  parcalar: [
    { id: 'stator', ad: 'Stator levhaları', cumle: 'Sabit levha paketi; dört çubukla birbirine ve kasaya bağlı. Devrede tek bir uç.', renk: 'x', malzeme: { renk: '#cfd3dc', metalik: 1, puruz: 0.3 }, etiket: { nokta: [20, 0, 10], ofset: [32, 0, 22] }, bakis: { hedef: [10, 0, 0], uzaklik: 60 } },
    { id: 'rotor', ad: 'Rotor levhaları', cumle: 'Mile bağlı döner levhalar; dönünce statorla örtüşen alan değişiyor.', renk: 'z', malzeme: { renk: '#b8bdc8', metalik: 1, puruz: 0.3 }, etiket: { nokta: [-18, 0, -10], ofset: [-30, 0, -22] } },
    { id: 'mil', ad: 'Mil (shaft)', cumle: 'Rotoru çeviren çubuk; üstündeki düğme radyodaki kanal düğmesi.', renk: 'aki', malzeme: { renk: '#8e939e', metalik: 1, puruz: 0.35 }, etiket: { nokta: [0, 8, 0], ofset: [-8, 12, 14] } },
    { id: 'yalitkan', ad: 'Yalıtkan destek', cumle: 'Stator çubuklarını kasadan yalıtan seramik ayaklar.', renk: 'kisit', malzeme: { renk: '#e8e0cf', puruz: 0.8 }, etiket: { nokta: [26, -6, -4], ofset: [36, -6, -12] } },
  ],
  kaydiricilar: [
    { id: 'aci', ad: 'Rotor açısı', min: 0, max: 180, adim: 1, varsayilan: 20, yaz: (v) => `${ondalik(v, 0)}°` },
    { id: 'kaynak', ad: 'Kaynak gerilimi', min: 1, max: 30, adim: 1, varsayilan: 12, yaz: VOLT },
  ],
  calistir: { ...CALISTIR('Yük yalnız statorla rotorun örtüştüğü bölgede birikiyor. Rotoru çevirdikçe örtüşme azalıyor, C düşüyor, rezonans frekansı yükseliyor.'), hud: { baslik: 'Bu kondansatör', satirlar: [SATIR.c, { ad: 'Örtüşme', id: 'ortus' }, SATIR.v, SATIR.q, { ad: '240 µH ile rezonans', id: 'f', sonuc: true }, { ad: 'Orta dalga bandı mı?', id: 'bant' }] } },
};

export const KONDANSATOR_AILESI: BilesenTanimi[] = [seramikDisk, mlcc, elektrolitik, tantal, film, super_, ayarli];
export { birimYaz };
