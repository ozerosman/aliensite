// BOBİN AİLESİNİN PARÇA TANIMLARI (v0.34.1, veri). Geometri: bobin.aile.ts. Fizik: bobin-fizik.ts.
// Renk dili: sargı teli ve akım noktaları = aki, manyetik alan çizgisi ve atımları = rotasyonel (çizgiler akımı çevreler: ∮B·dl = μ0 I),
// çekirdek = rotasyonel (alanı taşıyan yol), gövde ve kalkan = kisit, L eğrisi = sonuc.
import type { BilesenTanimi, KaydiriciTanimi } from './tanim.ts';
import { birimYaz, ondalik } from './direnc-fizik.ts';

const AMPER = (v: number) => birimYaz(v, 'A');
const VOLT = (v: number) => `${ondalik(v, v < 10 ? 1 : 0)} V`;
const BAKIR = { renk: '#c9824b', metalik: 1, puruz: 0.35 };
const KALAY = { renk: '#cfd6e6', metalik: 1, puruz: 0.3 };
const FERRIT = { renk: '#3b3a42', metalik: 0.15, puruz: 0.55 };

const tepe = (min: number, max: number, varsayilan: number): KaydiriciTanimi => ({ id: 'tepe', ad: 'Tepe akım', min, max, adim: max > 2 ? 0.1 : 0.01, varsayilan, yaz: AMPER });
const SATIR = {
  L0: { ad: 'Başlangıç L₀', id: 'L0' }, i: { ad: 'Akım (i)', id: 'i' }, didt: { ad: 'di/dt (gerçek süreyle)', id: 'didt' },
  L: { ad: 'Endüktans L = dλ/di', id: 'L', sonuc: true }, oran: { ad: 'L / L₀', id: 'oran', sonuc: true }, v: { ad: 'Gerilim V = L·di/dt', id: 'v' },
  lam: { ad: 'Bağlaşan akı λ = N·Φ', id: 'lam' }, e: { ad: 'Depolanan enerji', id: 'e' }, b: { ad: 'Akı yoğunluğu B', id: 'b' },
  dur: { ad: 'Çekirdek', id: 'dur' }, kacak: { ad: 'Dışarı taşan alan', id: 'kacak' },
};
const IND_SATIRLAR = [SATIR.i, SATIR.didt, SATIR.L, SATIR.oran, SATIR.v, SATIR.lam, SATIR.e, SATIR.b, SATIR.dur, SATIR.kacak];
const IND_CALISTIR = (ek = '') => ({
  ac: 'Akımı yükselt', kapat: 'Durdur',
  cumle: `Akım 0'dan tepe değere çıkıp iniyor (ekranda 6 s, gerçekte 200 µs). Alan çizgilerinin sayısı ve parlaklığı B ile artıyor, atımlar yönü gösteriyor.${ek}`,
  hud: { baslik: 'Bu bobin', satirlar: IND_SATIRLAR },
});
const ORTAK_KAYNAK = 'Ekranda ≈6 s süren akım yükselişi gerçekte 200 µs sürer (30 000 kat yavaşlatılmış); di/dt ve V = L·di/dt bu gerçek süreyle hesaplanır. Doyma B = Bs·tanh(H/Hs) modeliyle gösterilir: temsilî bir eğri, bir katalog parçasının ölçümü değil. ';

// ---------------------------------------------------------------- Hava çekirdekli
const havaCekirdekli: BilesenTanimi = {
  id: 'hava-cekirdekli', ad: 'Hava çekirdekli bobin', olcek: { mm: 5, yazi: '5 mm' },
  kamera: { konum: [8, -34, 16], hedef: [0, 0, -3], yakinlik: [8, 90] }, gorunum: 'tezgah', tabla: { z: -20.4, en: 70, boy: 50 },
  hudHep: true, canliHud: true, isik: 0.6,
  kaynak: `${ORTAK_KAYNAK}Hava çekirdekli bobin: 40 sarım, Ø10 mm × 20 mm, L = μ₀N²A/ℓ ≈ 7,9 µH (uzun solenoit yaklaşımı; kısa bobinde uç etkisi yüzünden gerçek değer biraz küçük). Hava doymadığı için eğriler düz.`,
  neden: 'Alanı yönlendirecek bir çekirdek yok: çizgiler sarımın içinden geçip dışarıda geniş halkalar çizerek geri dönüyor. Endüktans küçük kalıyor (µH), ama hava ne doyuyor ne de kayıp yapıyor; akım ne kadar büyürse büyüsün L aynı kalıyor. Sarımı sıklaştırmak ve kesiti büyütmek L = μ₀N²A/ℓ ile L\'yi büyütür.',
  parcalar: [
    { id: 'kalip', ad: 'Makara (former)', cumle: 'Sargıyı tutan ince plastik silindir; içi boş, çekirdek yok.', renk: 'kisit', malzeme: { renk: '#e8e3d4', puruz: 0.6, opaklik: 0.4 }, etiket: { nokta: [11.4, 0, 5.8], ofset: [3, -4, 5] } },
    { id: 'sargi', ad: 'Sargı (winding)', cumle: 'Emaye bakır tel, 40 sarım. Akım bu tel boyunca yürüyor, alan sarımın ekseninde toplanıyor.', renk: 'aki', malzeme: BAKIR, acilma: { yon: [0, 0, 1], mesafe: 16 }, etiket: { nokta: [-4, 0, 5.4], ofset: [-8, -3, 8] } },
    { id: 'uc', ad: 'Uç telleri (leads)', cumle: 'Sargının iki ucu; devreye buradan bağlanıyor.', renk: 'aki', malzeme: KALAY, etiket: { nokta: [-12, 0, -16], ofset: [-7, -3, 2] } },
  ],
  kaydiricilar: [tepe(0.5, 8, 4)],
  calistir: IND_CALISTIR(' Hava çekirdekte B, i ile orantılı büyüyor; eğri doğru, L düz çizgi.'),
};

// ---------------------------------------------------------------- Ferrit çubuk
const ferritCubuk: BilesenTanimi = {
  id: 'ferrit-cubuk', ad: 'Ferrit çubuk bobin', olcek: { mm: 10, yazi: '10 mm' },
  kamera: { konum: [10, -52, 22], hedef: [0, 0, -4], yakinlik: [12, 140] }, gorunum: 'tezgah', tabla: { z: -22.4, en: 90, boy: 50 },
  hudHep: true, canliHud: true, isik: 0.6,
  kaynak: `${ORTAK_KAYNAK}Ferrit çubuk: Ø8 × 50 mm, malzeme μr = 800; 24 mm boyunda 60 sarım. Çubuğun boy/çap oranı (6,25) demanyetizasyon çarpanını verir; etkin geçirgenlik μ_etkin ≈ 26, L ≈ 235 µH, doyma ≈ 3,9 A. Dış alanın bağıl parlaklığı (%70) temsilîdir.`,
  neden: 'Ferrit alanı çubuğun içinde toplayıp endüktansı katlıyor, ama çubuk kapalı bir halka değil: alan çubuğun uçlarından havaya taşıyor ve geri dönerken dışarıdan geniş bir yol çiziyor. Uçlardaki bu kutuplar kendi alanlarıyla çubuğun içindeki alanı zayıflatıyor (demanyetizasyon), o yüzden μr = 800 olsa da etkin geçirgenlik yalnızca 26 civarı. Alanın dışarı taşması anten için bir kazanç, bitişik devreler için bir sorun.',
  parcalar: [
    { id: 'cubuk', ad: 'Ferrit çubuk (ferrite rod)', cumle: 'Manyetik olarak yumuşak seramik; alan çizgilerini içinde toplar. Uçları serbest olduğu için alan oralardan havaya çıkıyor.', renk: 'rotasyonel', malzeme: { ...FERRIT, opaklik: 0.5 }, etiket: { nokta: [22, 0, 3.4], ofset: [4, -5, 8] } },
    { id: 'kalip', ad: 'Kâğıt makara (paper sleeve)', cumle: 'Sargı ile çubuk arasındaki ince yalıtkan kılıf; tel çubuğa sürtmesin diye.', renk: 'kisit', malzeme: { renk: '#e6dcc6', puruz: 0.8, opaklik: 0.6 }, acilma: { yon: [0, 0, 1], mesafe: 8 } },
    { id: 'sargi', ad: 'Sargı (winding)', cumle: 'İnce emaye bakır tel, 60 sarım; çubuğun orta bölümüne sıkıca sarılı.', renk: 'aki', malzeme: BAKIR, acilma: { yon: [0, 0, 1], mesafe: 18 }, etiket: { nokta: [-6, 0, 4.7], ofset: [-9, -4, 9] } },
    { id: 'uc', ad: 'Uç telleri (leads)', cumle: 'Sargının iki ucu.', renk: 'aki', malzeme: KALAY, etiket: { nokta: [14.3, 0, -16], ofset: [8, -3, 2] } },
  ],
  secenekler: [{ id: 'cekirdek', ad: 'Çekirdek', secenekler: [{ id: 'ferrit', ad: 'Ferrit çubuk' }, { id: 'hava', ad: 'Çubuk çıkarıldı (hava)' }], varsayilan: 'ferrit' }],
  kaydiricilar: [tepe(0.2, 10, 6)],
  calistir: IND_CALISTIR(' Çubuğu çıkarıp aynı akımla karşılaştır: L yaklaşık 25 kat düşüyor, doyma da yok oluyor.'),
};

// ---------------------------------------------------------------- Toroid
const toroid: BilesenTanimi = {
  id: 'toroid', ad: 'Toroid bobin', olcek: { mm: 5, yazi: '5 mm' },
  kamera: { konum: [20, -44, 30], hedef: [0, 0, -3], yakinlik: [10, 120] }, gorunum: 'tezgah', tabla: { z: -19.4, en: 70, boy: 70 },
  hudHep: true, canliHud: true, isik: 0.6,
  kaynak: `${ORTAK_KAYNAK}Ferrit halka: orta yarıçap 12 mm, kesit yarıçapı 4 mm, μr = 2000, Bs = 0,4 T; 40 sarım. L ≈ 2,7 mH, doyma ≈ 300 mA. Çizilen sarım sayısı gerçek sayıdır. Dışarı taşan alanın %1 olması temsilî bir değerdir.`,
  neden: 'Halka biçimi alan çizgilerine kendi içinde kapanabilecekleri bir yol veriyor: akının neredeyse tamamı çekirdekte kalıyor, dışarı çok az taşıyor. Bu iki işe yarıyor. Çevredeki devreler bobinden etkilenmiyor, kapalı yol da çekirdeğin geçirgenliğini tam kullandırıp endüktansı büyütüyor. Bedeli: hava aralığı olmadığı için çekirdek küçük bir akımda doyuyor.',
  parcalar: [
    { id: 'cekirdek', ad: 'Ferrit halka (ferrite ring)', cumle: 'Kapalı halka: alan çizgileri halkanın içinde dönüyor, dışarı çıkmıyor.', renk: 'rotasyonel', malzeme: { ...FERRIT, opaklik: 0.5 }, etiket: { nokta: [-12, 0, 2.5], ofset: [-9, -2, 5] } },
    { id: 'sargi', ad: 'Sargı (winding)', cumle: 'Halkanın kesiti çevresinde 40 kez dönen emaye bakır tel; alan halkanın çevresi boyunca, tel çevresinde oluşuyor.', renk: 'aki', malzeme: BAKIR, acilma: { yon: [0, 0, 1], mesafe: 22 }, etiket: { nokta: [13, 5, 4], ofset: [8, 3, 7] } },
    { id: 'uc', ad: 'Uç telleri (leads)', cumle: 'Sargının iki ucu; halkada boş bırakılan aralıktan çıkıyor.', renk: 'aki', malzeme: KALAY, etiket: { nokta: [-6, -12, -14], ofset: [-6, -6, 1] } },
  ],
  kaydiricilar: [tepe(0.05, 1, 0.5)],
  calistir: IND_CALISTIR(' Alan çizgileri halkanın dışına çıkmıyor; yanındaki satırda dışarı taşan alan ≈ %1.'),
};

// ---------------------------------------------------------------- SMD güç bobini
const smdGuc: BilesenTanimi = {
  id: 'smd-guc', ad: 'SMD güç bobini', olcek: { mm: 2, yazi: '2 mm' },
  kamera: { konum: [7, -14, 8], hedef: [0, 0, 0], yakinlik: [4, 40] }, gorunum: 'tezgah', tabla: { z: -2.05, en: 22, boy: 18 },
  hudHep: true, canliHud: true, isik: 0.55,
  kaynak: `${ORTAK_KAYNAK}7 × 7 × 3,2 mm kalkanlı bobin: Ø3,4 mm orta direk, 12 sarım, ferrit etkin geçirgenlik 40 (hava aralığı yüzünden), Bs = 0,35 T. L ≈ 11 µH, doyma ≈ 3,5 A: temsilî değerler. Dışarı taşan alanın %5 olması temsilî.`,
  neden: 'Davul biçimli bir ferrit makaranın üzerine sargı, onun üstüne de bir ferrit kalkan geçiyor: alan makaranın direğinden yukarı çıkıp kalkanın duvarından geri dönüyor, dışarı pek taşmıyor. Direğin ortasındaki küçük hava aralığı etkin geçirgenliği düşürüyor; endüktans azalıyor ama çekirdek çok daha büyük akıma kadar doymuyor. Güç bobini enerjiyi depolayıp bırakır; o yüzden endüktans kadar doyma akımı da belirleyici.',
  parcalar: [
    { id: 'kalkan', ad: 'Ferrit kalkan (shield)', cumle: 'Sargıyı saran ferrit kılıf: alanın dönüş yolu ve dışarıya karşı kalkan.', renk: 'kisit', malzeme: { renk: '#2d2f36', puruz: 0.6, opaklik: 0.5 }, acilma: { yon: [0, 0, 1], mesafe: 10, opaklikAcik: 0.18 }, etiket: { nokta: [3.5, 0, 1.2], ofset: [4, -3, 3] } },
    { id: 'sargi', ad: 'Sargı (winding)', cumle: 'Direğin çevresine 12 sarım; uçları alttaki terminallere iniyor.', renk: 'aki', malzeme: BAKIR, acilma: { yon: [0, 0, 1], mesafe: 5 }, etiket: { nokta: [-2.2, 0, 0.5], ofset: [-4, -3, 3] } },
    { id: 'makara', ad: 'Ferrit makara (drum core)', cumle: 'Ortadaki direk ile iki flanştan oluşan davul. Alan direkte yukarı, flanşta yana akıyor.', renk: 'rotasyonel', malzeme: { ...FERRIT, opaklik: 0.6 }, etiket: { nokta: [0, -2.9, -1.2], ofset: [0, -4, -2] } },
    { id: 'bosluk', ad: 'Hava aralığı (air gap)', cumle: 'Direğin ortasındaki ince aralık; etkin geçirgenliği düşürüp doymayı geciktiriyor.', renk: 'gradyan', malzeme: { renk: '#4aa3df', puruz: 0.4, opaklik: 0.9 }, etiket: { nokta: [1.7, 0, 0], ofset: [4, -2, 0] } },
    { id: 'terminal', ad: 'Terminaller (terminals)', cumle: 'Kartta lehimlenen iki bakır pad.', renk: 'aki', malzeme: BAKIR, etiket: { nokta: [2.7, -2.1, -1.8], ofset: [3, -2, -1] } },
    { id: 'uc', ad: 'Sargı uçları (lead-outs)', cumle: 'Sargı uçlarını terminallere bağlayan tel.', renk: 'aki', malzeme: KALAY },
  ],
  kaydiricilar: [tepe(0.2, 8, 5)],
  calistir: IND_CALISTIR(' Akımı 3,5 A\'in üstüne çıkarınca eğri düzleşiyor, L düşüyor: bobin artık gerilimi taşıyamaz.'),
};

// ---------------------------------------------------------------- Trafo
const trafo: BilesenTanimi = {
  id: 'trafo', ad: 'Trafo (EI çekirdek)', olcek: { mm: 10, yazi: '10 mm' },
  kamera: { konum: [50, -88, 56], hedef: [0, 0, 0], yakinlik: [30, 280] }, gorunum: 'tezgah', tabla: { z: -25.4, en: 120, boy: 90 },
  hudHep: true, canliHud: true, isik: 0.6,
  kaynak: 'Silisli çelik EI çekirdek: 60 × 50 mm, yığın 20 mm, μi = 4000, Bs = 1,5 T; birincil 500 sarım, 50 Hz. L₀ ≈ 2,5 H, doyma akısı λs = 0,3 V·s, yani birincilde ≈ 94 V tepe gerilimde çekirdek doyar. Çizilen sac sayısı 20 (gerçekte yüzlerce), çizilen sarım sayısı birincilde 18, ikincilde 12: sadece görüntü, hesap gerçek sarım sayılarıyla yapılıyor. Ekranda 2 s süren periyot gerçekte 20 ms (100 kat yavaş). Kayıp yok, sargı direnci yok: temsilî ideale yakın trafo.',
  neden: 'İki sargı aynı çekirdeğin orta bacağında; akı ortak olduğu için birincilde üretilen değişen akı ikincile aynen bağlaşıyor. Gerilim oranı sarım oranına eşit çünkü aynı akı her sargının her sarımında aynı gerilimi indüklüyor. E-I biçimi akıya kapalı bir yol veriyor, orta bacağın akısı iki dış bacağa bölünüyor, bu yüzden dış bacaklar yarı genişlikte. Çekirdek birbirinden yalıtılmış ince saclardan yapılıyor: masif demirde değişen akı, çekirdeğin içinde girdap akımları doğurup onu ısıtırdı.',
  parcalar: [
    { id: 'cekirdek-e', ad: 'E çekirdek (E core, lamine)', cumle: 'Üç bacaklı, ince sac yığını. Orta bacak ortak akıyı taşıyor, dış bacaklar geri dönüş yolu.', renk: 'rotasyonel', malzeme: { renk: '#8f95a3', metalik: 0.6, puruz: 0.5, opaklik: 0.55 }, etiket: { nokta: [-30, -10, -2], ofset: [-12, -6, -8] } },
    { id: 'cekirdek-i', ad: 'I çekirdek (I core)', cumle: 'E\'nin üstünü kapatan düz sac yığını; akıyı kapalı bir halkaya tamamlıyor.', renk: 'rotasyonel', malzeme: { renk: '#8f95a3', metalik: 0.6, puruz: 0.5, opaklik: 0.55 }, acilma: { yon: [0, 0, 1], mesafe: 30 }, etiket: { nokta: [20, -10, 25], ofset: [10, -6, 10] } },
    { id: 'makara', ad: 'Makara (bobbin)', cumle: 'Sargıları çekirdekten yalıtan ve tutan plastik gövde.', renk: 'kisit', malzeme: { renk: '#e8e3d4', puruz: 0.6, opaklik: 0.5 } },
    { id: 'birincil', ad: 'Birincil sargı (primary)', cumle: 'Şebekeye bağlanan sargı: gerilim burada akıyı kuruyor.', renk: 'aki', malzeme: BAKIR, etiket: { nokta: [-12, -4, -7], ofset: [-16, -8, -5] } },
    { id: 'ikincil', ad: 'İkincil sargı (secondary)', cumle: 'Yükü besleyen sargı: sarım sayısı gerilimi belirliyor.', renk: 'aki', malzeme: { renk: '#d8b04a', metalik: 1, puruz: 0.35 }, acilma: { yon: [0, 0, 1], mesafe: 22 }, etiket: { nokta: [12, -4, 7], ofset: [16, -8, 6] } },
    { id: 'uc', ad: 'Uçlar (terminals)', cumle: 'İki sargının dört ucu.', renk: 'aki', malzeme: KALAY },
  ],
  kaydiricilar: [
    { id: 'n2', ad: 'İkincil sarım sayısı N₂', min: 20, max: 1000, adim: 5, varsayilan: 125, yaz: (v) => `${ondalik(v, 0)}` },
    { id: 'yuk', ad: 'Yük direnci', min: 2, max: 200, adim: 1, varsayilan: 20, yaz: (v) => `${ondalik(v, 0)} Ω` },
    { id: 'v1', ad: 'Birincil gerilim (tepe)', min: 5, max: 130, adim: 1, varsayilan: 24, yaz: VOLT },
    { id: 'dc', ad: 'Doğru akım ofseti', min: 0, max: 80, adim: 1, varsayilan: 0, yaz: (v) => `%${ondalik(v, 0)} Isat` },
  ],
  calistir: {
    ac: 'Şebekeyi aç', kapat: 'Durdur',
    cumle: 'Bir şebeke periyodu ekranda 2 s sürüyor (gerçekte 20 ms). Çekirdekteki ortak akı iki sargıyı da kesiyor; çizgilerin yönü akının işaretini, parlaklığı |B|/Bs\'yi gösteriyor.',
    hud: { baslik: 'Bu trafo', satirlar: [
      { ad: 'Sarım oranı N₁ : N₂', id: 'oran' }, { ad: 'Birincil gerilim v₁', id: 'v1' }, { ad: 'İkincil gerilim v₂', id: 'v2', sonuc: true },
      { ad: 'Birincil akım i₁', id: 'i1' }, { ad: 'İkincil akım i₂', id: 'i2' }, { ad: 'Ortak akı Φ', id: 'phi' }, { ad: 'Akı yoğunluğu B', id: 'b' },
      { ad: 'Birincil güç P₁', id: 'p1' }, { ad: 'İkincil güç P₂', id: 'p2', sonuc: true }, { ad: 'Mıknatıslanma akımı (tepe)', id: 'im' },
      { ad: 'Tepe B / Bs', id: 'bm' }, { ad: 'Doyma gerilimi (tepe)', id: 'dsat' },
    ] },
  },
};

export const BOBIN_AILESI: BilesenTanimi[] = [havaCekirdekli, ferritCubuk, toroid, smdGuc, trafo];
