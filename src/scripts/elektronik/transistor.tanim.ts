// TRANSİSTÖR AİLESİNİN PARÇA TANIMLARI (v0.53.0, veri). Geometri ve davranış: transistor.model.ts. Fizik: transistor-fizik.ts.
// Renk dili: elektron = z (mavi), delik = x (kırmızı), akım noktaları (konvansiyonel yön) ve metal = aki, tükenme bölgesi ve kapı alanı = gradyan,
// çip ve kılıf = kisit. n tipi katman mavi, p tipi katman kırmızı tonludur; PNP ve P kanalda aynı geometri tipleri değiş tokuş edilir.
import type { BilesenTanimi, KaydiriciTanimi, ParcaTanimi, SecenekTanimi } from './tanim.ts';
import { ohmYaz, ondalik } from './direnc-fizik.ts';
import { birimYaz } from './transistor-fizik.ts';

/** Çipin büyütülmüş kesitinin merkezi (mm). Kılıfın sağında, aynı yükseklikte. */
export const KESIT = { x: 14, z: 2.4 } as const;

const AMPER = (v: number) => birimYaz(v, 'A');
const VOLT = (v: number) => `${ondalik(v, v < 10 ? 1 : 0)} V`;
const OHM = (v: number) => ohmYaz(+(10 ** v).toPrecision(2));
const ALTIN = { renk: '#d4af37', metalik: 1, puruz: 0.3 };
const KALAY = { renk: '#cfd6e6', metalik: 1, puruz: 0.3 };

/** TO-92 kılıfı iki yarım kabuk; açılınca içindeki çerçeve ve çip görünür. */
const kilif = (ad: string, cumle: string): ParcaTanimi[] => [
  { id: 'govde-on', ad, cumle, renk: 'kisit', malzeme: { renk: '#1d2024', puruz: 0.5, opaklik: 0.94 }, acilma: { yon: [0, -1, 0], mesafe: 5, opaklikAcik: 0.07 }, etiket: { nokta: [0, -1.9, 3.1], ofset: [-3.2, -3, 4.5] } },
  { id: 'govde-arka', ad: `${ad}, arka yarısı`, cumle, renk: 'kisit', malzeme: { renk: '#1d2024', puruz: 0.5, opaklik: 0.94 }, acilma: { yon: [0, 1, 0], mesafe: 5, opaklikAcik: 0.4 } },
];

const ortakIc = (bacaklar: string, cipCumle: string): ParcaTanimi[] => [
  { id: 'cerceve', ad: 'Bacaklar ve çip tablası (leadframe)', cumle: `Kalaylı bakır şerit: üç bacak, ve en sağdaki bacağın ucundaki geniş tabla çipi taşır. ${bacaklar}`, renk: 'aki', malzeme: KALAY, etiket: { nokta: [1.27, 0, -7], ofset: [3.2, -2, -4] } },
  { id: 'tel', ad: 'Bağlantı telleri (bond wires)', cumle: 'Çipin üst yüzündeki iki alandan öbür bacaklara giden altın tel; saçtan ince, ısıyla lehim yerine basınçla kaynatılır.', renk: 'aki', malzeme: ALTIN, etiket: { nokta: [-0.4, 0, 1.75], ofset: [-3, -2, 2.4] }, bakis: { hedef: [0.4, 0, 2.2], uzaklik: 7 } },
  { id: 'cip', ad: 'Silisyum çip (die)', cumle: cipCumle, renk: 'kisit', malzeme: { renk: '#8b94a3', metalik: 0.55, puruz: 0.4 }, etiket: { nokta: [1.0, 0, 2.5], ofset: [-0.8, -2.6, 4.8] }, bakis: { hedef: [1.0, 0, 2.3], uzaklik: 5 } },
  { id: 'buyutec', ad: 'Büyütme çizgileri', cumle: 'Sağdaki kesit, soldaki çipin çok büyütülmüş görüntüsüdür; ölçekli değildir. Gerçek çip yaklaşık yarım milimetre.', renk: 'kisit', malzeme: { renk: '#a98bff', puruz: 0.5, opaklik: 0.4 } },
];

// ---------------------------------------------------------------- BJT
const ISARETLER = (npn: boolean) => (npn ? { ibAd: 'Baz akımı (IB)', icAd: 'Kolektör akımı (IC)', vceAd: 'VCE', vbeAd: 'VBE' } : { ibAd: 'Baz akımı (IB, eksi: dışarı çıkıyor)', icAd: 'Kolektör akımı (IC)', vceAd: 'VCE', vbeAd: 'VBE' });

function bjt(npn: boolean): BilesenTanimi {
  const ad = npn ? 'NPN BJT (2N3904)' : 'PNP BJT (2N3906)';
  const tasiyici = npn ? 'elektron' : 'delik';
  const emR = npn ? 'z' : 'x', bazR = npn ? 'x' : 'z';
  const emM = npn ? '#2f5fb0' : '#b04a3a', bazM = npn ? '#b04a3a' : '#2f5fb0';
  const yazi = ISARETLER(npn);
  const kaynak = npn
    ? 'onsemi 2N3904, TO-92 (pin 1 emiter, 2 baz, 3 kolektör): VCEO 40 V, IC 200 mA, PD 625 mW (25 °C), RθJA 200 °C/W, hFE 100–300 @ 10 mA / VCE = 1 V, VCE(sat) ≤ 0,2 V @ 10 mA / 1 mA, fT ≥ 300 MHz (https://www.farnell.com/datasheets/3770732.pdf). Model: Ebers–Moll + Early + yüksek akımda β düşüşü; IS (VBE = 0,70 V @ 10 mA), βF = 220, βR = 5, IKF = 70 mA, VA = 100 V temsili değerlerdir. Çipin kesiti ölçekli değil.'
    : 'onsemi 2N3906, TO-92 (pin 1 emiter, 2 baz, 3 kolektör): VCEO −40 V, IC −200 mA, hFE 100–300 @ 10 mA / VCE = 1 V, VCE(sat) ≤ 0,25 V @ 10 mA ve ≤ 0,4 V @ 50 mA, RθJA 200 °C/W, fT ≥ 250 MHz (https://cdn.sparkfun.com/assets/learn_tutorials/4/2/3/2N3906.PDF). Model 2N3904 ile aynı denklemler; βF = 200, βR = 4, IKF = 60 mA, VA = 80 V temsili. Ekranda gerilim ve akımlar büyüklük olarak çizilir, HUD eksi işaretle yazar.';
  const parcalar: ParcaTanimi[] = [
    ...kilif('Epoksi kılıf (TO-92)', 'Çipi nemden ve darbeden koruyan siyah kalıplanmış epoksi. Düz yüzü bacak sırasını okumak için işaret.'),
    ...ortakIc(npn ? 'Soldan sağa emiter, baz, kolektör.' : 'Soldan sağa emiter, baz, kolektör (2N3906 da aynı sırada).', npn ? 'Üç katmanlı yarı iletken: n, p, n. Kolektör çipin arkasında, tablaya lehimli; emiter ve baz üst yüzde, tellerle bağlı.' : 'Üç katmanlı yarı iletken: p, n, p. Kolektör çipin arkasında, tablaya lehimli; emiter ve baz üst yüzde, tellerle bağlı.'),
    { id: 'emiter', ad: `Emiter (emitter, ${npn ? 'n+' : 'p+'})`, cumle: `Yoğun katkılanmış katman: ${tasiyici} bolluğuyla bazın içine ${tasiyici} saçıyor. "Emiter" saçan demek.`, renk: emR, malzeme: { renk: emM, puruz: 0.5, opaklik: 0.6 }, etiket: { nokta: [KESIT.x + 2.2, -1.0, KESIT.z + 1.3], ofset: [4.2, -3, 3.4] }, bakis: { hedef: [KESIT.x, 0, KESIT.z], uzaklik: 17 } },
    { id: 'baz', ad: `Baz (base, ${npn ? 'p' : 'n'})`, cumle: `Çok ince, az katkılı katman. ${tasiyici[0].toUpperCase() + tasiyici.slice(1)}ler bu aralığı difüzyonla geçiyor; birazı burada ${npn ? 'delikle' : 'elektronla'} birleşiyor, işte baz akımı bu kayıp.`, renk: bazR, malzeme: { renk: bazM, puruz: 0.5, opaklik: 0.65 }, etiket: { nokta: [KESIT.x + 5, -1.5, KESIT.z + 0.25], ofset: [4.4, -3, 1.4] } },
    { id: 'kolektor', ad: `Kolektör (collector, ${npn ? 'n' : 'p'})`, cumle: 'Kalın, orta katkılı katman; bazdan geçen taşıyıcıları toplar. Ters gerilimli kolektör jonksiyonundaki alan onları içeri çeker.', renk: emR, malzeme: { renk: emM, puruz: 0.5, opaklik: 0.5 }, etiket: { nokta: [KESIT.x + 4, -1.5, KESIT.z - 2], ofset: [4.4, -3, -2.4] } },
    { id: 'tukenme', ad: 'Tükenme bölgeleri (depletion regions)', cumle: 'Her iki jonksiyonda serbest taşıyıcıdan boşalmış, yalnız sabit iyonların kaldığı ince şerit; içinde güçlü bir alan var. İleri gerilimde daralır, ters gerilimde genişler.', renk: 'gradyan', malzeme: { renk: '#ffb454', puruz: 0.4, opaklik: 0.55 }, etiket: { nokta: [KESIT.x - 4.5, -1.5, KESIT.z - 0.9], ofset: [-4.5, -3, -2.8] }, bakis: { hedef: [KESIT.x, 0, KESIT.z - 0.4], uzaklik: 14 } },
    { id: 'kontak', ad: 'Metal kontaklar', cumle: 'Emiter ve bazın üstündeki alüminyum, kolektörün altındaki metal plaka: dışarıdaki bacaklara giden akımın çipe girdiği yerler.', renk: 'aki', malzeme: KALAY, etiket: { nokta: [KESIT.x, -1.0, KESIT.z + 2.12], ofset: [0, -3.4, 4] } },
  ];
  return {
    id: npn ? 'bjt-npn' : 'bjt-pnp', ad, olcek: { mm: 2, yazi: '2 mm' },
    kamera: { konum: [8, -36, 14], hedef: [8, 0, 2], yakinlik: [10, 90] }, gorunum: 'tezgah', tabla: { z: -14.3, en: 58, boy: 36 },
    hudHep: true, canliHud: true, isik: 0.55,
    kaynak, parcalar,
    neden: npn
      ? 'İki p–n eklemi arka arkaya: emiter–baz ileri yönde (VBE ≈ 0,7 V), baz–kolektör ters yönde. Emiter bazın içine elektron püskürtür; baz o kadar ince ki elektronların neredeyse hepsi karşı tarafa varıp kolektörün alanına yakalanır. Birleşip kaybolan birkaç tanesi baz akımıdır, yani küçük bir IB, ona oranlı büyük bir IC doğurur (IC ≈ β·IB). Bazın inceliği bu yüzden şart; kalın olsa elektronlar yolda biter.'
      : 'NPN\'in aynası: emiter p+ olduğu için bazın içine delik püskürtür ve baz kalın değil, ince n katmanıdır. Delikler elektronlardan yaklaşık üç kat yavaş hareket ettiği için aynı alanda PNP daha yavaş ve daha az kazançlı olur. Gerilimlerin hepsi ters çevrilir: emiter en yüksek uçtur ve baz emiterden 0,7 V aşağı çekildiğinde akım akar.',
    secenekler: [{ id: 'kullanim', ad: 'Sinyal', secenekler: [{ id: 'yukseltec', ad: 'Yükselteç (küçük sinyal)' }, { id: 'anahtar', ad: 'Anahtar (aç-kapa)' }], varsayilan: 'yukseltec' } satisfies SecenekTanimi],
    kaydiricilar: [
      { id: 'surucu', ad: npn ? 'Baz akımı (IB)' : 'Baz akımı (IB, çıkan)', min: 0, max: 500e-6, adim: 5e-6, varsayilan: 60e-6, yaz: (v) => (v === 0 ? '0' : birimYaz(v, 'A')) },
      { id: 'kaynak', ad: 'Besleme gerilimi (Vcc)', min: 3, max: 30, adim: 0.5, varsayilan: 12, yaz: VOLT },
      { id: 'yuk', ad: 'Yük direnci (RC)', min: 1.5, max: 4, adim: 0.02, varsayilan: Math.log10(470), yaz: OHM },
    ] satisfies KaydiriciTanimi[],
    calistir: {
      ac: 'Sinyal uygula', kapat: 'Durdur',
      cumle: `Yük doğrusu IC = (Vcc − VCE)/RC aygıt eğrisini kesiyor; çalışma noktası o kesişim. Çalıştır'da baz akımı değişiyor ve nokta doğru boyunca gidip geliyor. Mavi ve kırmızı noktalar çipin içinde ${tasiyici}, ${npn ? 'delik' : 'elektron'}; camgöbeği noktalar bacaklarda akım (konvansiyonel yön). Baz akımının noktaları 100 kat büyütülmüş ölçektedir, yoksa görünmezdi.`,
      hud: { baslik: 'Bu transistör', satirlar: [{ ad: yazi.ibAd, id: 'ib' }, { ad: yazi.icAd, id: 'ic', sonuc: true }, { ad: 'Kazanç IC/IB', id: 'kazanc' }, { ad: yazi.vbeAd, id: 'vbe' }, { ad: yazi.vceAd, id: 'vce' }, { ad: 'Bölge', id: 'bolge', sonuc: true }, { ad: 'Isı gücü', id: 'p' }, { ad: 'Eklem sıcaklığı', id: 'tj' }] },
    },
  };
}

// ---------------------------------------------------------------- MOSFET
function mos(n: boolean): BilesenTanimi {
  const ad = n ? 'N kanal MOSFET (2N7000)' : 'P kanal MOSFET (BS250P)';
  const tasiyici = n ? 'elektron' : 'delik';
  const kanR = n ? 'z' : 'x', govR = n ? 'x' : 'z';
  const kuyuM = n ? '#2f5fb0' : '#b04a3a', govdeM = n ? '#b04a3a' : '#2f5fb0';
  const parcalar: ParcaTanimi[] = [
    ...kilif(n ? 'Epoksi kılıf (TO-92)' : 'Epoksi kılıf (E-Line, TO-92 uyumlu)', 'Çipi koruyan siyah kalıplanmış epoksi. Düz yüzden bakınca soldan sağa kaynak, kapı, savak.'),
    ...ortakIc('Soldan sağa kaynak (source), kapı (gate), savak (drain).', n ? 'Gerçek 2N7000 çipi akımı dikey taşıyan bir DMOS yapısıdır; sağdaki kesit ders kitabındaki yatay biçimi gösteriyor, ilke aynı. Savak çipin arkasında, tablaya lehimli.' : 'Gerçek BS250P çipi akımı dikey taşıyan bir DMOS yapısıdır; sağdaki kesit ders kitabındaki yatay biçimi gösteriyor, ilke aynı. Savak çipin arkasında, tablaya lehimli.'),
    { id: 'govde-si', ad: `Gövde (body, ${n ? 'p' : 'n'} tipi silisyum)`, cumle: `Kanalın içinde oluşacağı taban. ${n ? 'p tipinde çoğunluk taşıyıcı delik' : 'n tipinde çoğunluk taşıyıcı elektron'}; kapı alanı bunları aşağı iter.`, renk: govR, malzeme: { renk: govdeM, puruz: 0.5, opaklik: 0.5 }, etiket: { nokta: [KESIT.x, -1.5, KESIT.z - 1.5], ofset: [0, -3.4, -3] }, bakis: { hedef: [KESIT.x, 0, KESIT.z], uzaklik: 17 } },
    { id: 'kaynak', ad: `Kaynak (source, ${n ? 'n+' : 'p+'})`, cumle: `Taşıyıcıların kanala girdiği uç: ${tasiyici}ler buradan kanala salınır. Gövdeye bağlı kabul ediyorum.`, renk: kanR, malzeme: { renk: kuyuM, puruz: 0.5, opaklik: 0.7 }, etiket: { nokta: [KESIT.x - 4.1, -1.0, KESIT.z - 0.1], ofset: [-4.2, -3, -1.2] } },
    { id: 'savak', ad: `Savak (drain, ${n ? 'n+' : 'p+'})`, cumle: 'Taşıyıcıların kanaldan çıkıp devreye döndüğü uç. Yük buraya bağlı.', renk: kanR, malzeme: { renk: kuyuM, puruz: 0.5, opaklik: 0.7 }, etiket: { nokta: [KESIT.x + 4.1, -1.0, KESIT.z - 0.1], ofset: [4.2, -3, -1.2] } },
    { id: 'oksit', ad: 'Kapı oksiti (gate oxide, SiO₂)', cumle: 'Birkaç on nanometre kalınlığında cam yalıtkan: kapıdan gövdeye akım geçmez, yalnız alan geçer. Kapının akım çekmemesinin sebebi bu.', renk: 'gradyan', malzeme: { renk: '#dfe7f2', puruz: 0.2, opaklik: 0.55 }, etiket: { nokta: [KESIT.x - 1.2, -1.5, KESIT.z + 0.1], ofset: [-4.4, -3, 1.4] } },
    { id: 'kapi', ad: 'Kapı (gate, polisilisyum)', cumle: `Yalıtılmış elektrot. Üstüne ${n ? 'artı' : 'eksi'} yük koyunca altındaki alan ${tasiyici}leri yüzeye çağırıyor.`, renk: govR, malzeme: { renk: '#9aa0ad', metalik: 0.8, puruz: 0.45 }, etiket: { nokta: [KESIT.x + 1.4, -1.5, KESIT.z + 0.45], ofset: [4.6, -3, 3.2] } },
    { id: 'tukenme', ad: 'Tükenme bölgesi (depletion region)', cumle: `Kapı gerilimi artınca çoğunluk taşıyıcıları yüzeyden uzaklaşıyor; geride yalnız sabit iyonlar kalıyor. Eşiğe kadar derinleşir, sonra derinleşmeyi bırakıp kanal yükü birikir.`, renk: 'gradyan', malzeme: { renk: '#ffb454', puruz: 0.4, opaklik: 0.4 }, etiket: { nokta: [KESIT.x - 1.5, -1.5, KESIT.z - 1.2], ofset: [-4.6, -3, -3.4] } },
    { id: 'kanal', ad: `Kanal (channel): evirme tabakası`, cumle: `Eşiğin üstünde kapının altında ${tasiyici}lerden oluşan ince bir tabaka beliriyor; kaynakla savak arasında iletken bir yol açılıyor. Kalınlığı kapı gerilimiyle büyür, savak ucunda ince düşer.`, renk: kanR, malzeme: { renk: n ? '#4fa4ff' : '#ff7a6b', puruz: 0.3, opaklik: 0.85 }, etiket: { nokta: [KESIT.x - 1.2, -1.5, KESIT.z - 0.15], ofset: [0, -3.6, -0.6] }, bakis: { hedef: [KESIT.x, 0, KESIT.z - 0.1], uzaklik: 10 } },
    { id: 'kontak', ad: 'Metal kontaklar', cumle: 'Kaynak, kapı ve savak için alüminyum alanlar; çipin üstündeki tellerle bacaklara bağlanıyor.', renk: 'aki', malzeme: KALAY, etiket: { nokta: [KESIT.x, -1.0, KESIT.z + 1.2], ofset: [0, -3.4, 3.2] } },
  ];
  const kaynak = n
    ? 'onsemi 2N7000, TO-92 (pin 1 kaynak, 2 kapı, 3 savak): VDSS 60 V, ID 200 mA sürekli, VGS(th) 0,8 / 2,1 tipik / 3 V @ 1 mA, RDS(on) 1,2 Ω tipik ve 5 Ω en çok @ VGS = 10 V / 500 mA, gFS 100 mS en az ve 320 mS tipik @ 200 mA, PD 400 mW, RθJA 312,5 °C/W, Ciss 20 pF tipik (https://www.onsemi.com/pub/Collateral/NDS7002A-D.PDF). Model: kare yasa, k = k0/(1 + θ·Vov); k0 = 0,41 A/V² ve θ = 0,36 V⁻¹ bu üç tipik noktaya (VGS(th), RDS(on), gFS) uydurulmuştur; λ = 0,02 V⁻¹ temsili.'
    : 'Diodes Inc. BS250P, E-Line (soldan sağa kaynak, kapı, savak): VDS −45 V, ID −230 mA, PD 700 mW, VGS(th) −1…−3,5 V @ −1 mA, RDS(on) en çok 14 Ω @ VGS = −10 V / −200 mA, Ciss 60 pF tipik (https://diodes.com/part/view/BS250P; tipik RDS(on) = 9 Ω için Philips BS250 sayfası). Tipik değerler: VGS(th) = −2 V (aralığın ortası değil, tipik bir seçim), RDS(on) = 9 Ω. k = 1/(9·8) A/V² bu RDS(on)\'dan hesaplandı; kare yasa modeli gFS\'yi tipik 125 mS yerine yaklaşık 75 mS veriyor, bu modelin bilinen sınırı. RθJA = (150 − 25)/0,7 = 179 °C/W hesaplandı.';
  return {
    id: n ? 'mosfet-n' : 'mosfet-p', ad, olcek: { mm: 2, yazi: '2 mm' },
    kamera: { konum: [8, -36, 14], hedef: [8, 0, 2], yakinlik: [10, 90] }, gorunum: 'tezgah', tabla: { z: -14.3, en: 58, boy: 36 },
    hudHep: true, canliHud: true, isik: 0.55,
    kaynak, parcalar,
    neden: n
      ? 'Kapı yalıtılmış bir levha, altındaki silisyum öbür levha: bir kondansatör. Kapıya artı gerilim verince levhaların arasındaki alan p tipi gövdedeki delikleri aşağı iter, eşikte yüzeyde elektronlar toplanır ve kaynakla savak arasında iletken bir kanal açılır. Akımı kapının akımı değil gerilimi yönetir; kapıdan sabit akım geçmez. Savak gerilimi yükselince savak ucunda kapı ile kanal arasındaki fark küçülür, kanal orada incelip sıkışır; akım bundan sonra neredeyse savak geriliminden bağımsızdır.'
      : 'N kanalın aynası: gövde n tipi, kaynak ve savak p+, kanal deliklerden oluşuyor. Bütün gerilimler ters çevrilir: kaynak en yüksek uçtur ve kapı kaynaktan eşik kadar aşağı çekilince kanal açılır. Delikler elektronlardan yavaş olduğu için aynı çip boyutunda P kanal daha yüksek dirençlidir; bu yüzden BS250P\'nin RDS(on) değeri 2N7000\'inkinden altı kat büyük.',
    secenekler: [{ id: 'kullanim', ad: 'Sinyal', secenekler: [{ id: 'yukseltec', ad: 'Yükselteç (küçük sinyal)' }, { id: 'anahtar', ad: 'Anahtar (aç-kapa)' }], varsayilan: 'yukseltec' } satisfies SecenekTanimi],
    kaydiricilar: [
      { id: 'surucu', ad: n ? 'Kapı gerilimi (VGS)' : 'Kapı gerilimi (VSG, kaynağa göre)', min: 0, max: 10, adim: 0.05, varsayilan: n ? 3.4 : 4.2, yaz: (v) => `${ondalik(v, 2)} V` },
      { id: 'kaynak', ad: 'Besleme gerilimi (Vcc)', min: 3, max: 40, adim: 0.5, varsayilan: 12, yaz: VOLT },
      { id: 'yuk', ad: 'Yük direnci (RD)', min: 1.3, max: 3.7, adim: 0.02, varsayilan: n ? 2 : 2.7, yaz: OHM },
    ] satisfies KaydiriciTanimi[],
    calistir: {
      ac: 'Sinyal uygula', kapat: 'Durdur',
      cumle: `Kapı gerilimi değişiyor, kanalın kalınlığı onunla birlikte değişiyor. Savak ucunda kanal incelirken noktalar hızlanıyor: akım hep aynı, yük yoğunluğu azaldıkça hız artmak zorunda. Camgöbeği noktalar bacaklarda akım (konvansiyonel yön); kapı bacağında akım yok.`,
      hud: { baslik: 'Bu transistör', satirlar: [{ ad: n ? 'Kapı gerilimi (VGS)' : 'Kapı gerilimi (VGS)', id: 'vgs' }, { ad: 'Savak akımı (ID)', id: 'id', sonuc: true }, { ad: 'Savak gerilimi (VDS)', id: 'vds' }, { ad: 'Bölge', id: 'bolge', sonuc: true }, { ad: 'Kanal yükü (kaynak ucu)', id: 'qkanal' }, { ad: 'Kapı akımı', id: 'ig' }, { ad: 'Isı gücü', id: 'p' }, { ad: 'Eklem sıcaklığı', id: 'tj' }] },
    },
  };
}

export const TRANSISTOR_AILESI: BilesenTanimi[] = [bjt(true), bjt(false), mos(true), mos(false)];
export { AMPER };
