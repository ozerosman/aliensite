// KOZMİK TAKVİM, HESAP (v0.103.0). DOM'a dokunmaz. Evrenin yaşı seçilen yılın tamamına yayılır: 1 Ocak 00:00 büyük patlama, 31 Aralık gece yarısı bugün.
// Takvim zamanı "duvar saati"dir: ms değerleri yılın başından sayılır, saat dilimi işe karışmaz.
import { evrenYasi, olcekCarpani, PLANCK } from './kozmoloji.ts';
import { dizilisler, gunesBoylamMs, sar, tutulma } from './bakis.ts';

export const SN = 1000, DK = 60 * SN, SA = 60 * DK, GUN = 24 * SA;
/** Evrenin yaşı, yıl (Planck 2018) */
export const YAS = evrenYasi() * 1e9;
export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const artik = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const yilMs = (y: number) => (artik(y) ? 366 : 365) * GUN;
export const ayBoyu = (y: number, a: number) => new Date(Date.UTC(y, a + 1, 0)).getUTCDate();
/** Yılın başından bu yana geçen ms → ay, gün, haftanın günü, saat */
export function tarih(y: number, t: number) { const d = new Date(Date.UTC(y, 0, 1) + t); return { ay: d.getUTCMonth(), gun: d.getUTCDate(), hafta: d.getUTCDay(), sa: d.getUTCHours(), dk: d.getUTCMinutes(), sn: d.getUTCSeconds() }; }
export const gunBasi = (y: number, ay: number, gun: number) => Date.UTC(y, ay, gun) - Date.UTC(y, 0, 1);
/** Gerçek bir anın takvimdeki yeri (bulunulan yerin saatiyle) */
export const simdiYeri = (d: Date) => ({ y: d.getFullYear(), t: Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds()) - Date.UTC(d.getFullYear(), 0, 1) });

/** Takvim yeri → evrenin yaşı (yıl) ve tersi */
export const yasi = (y: number, t: number) => (t / yilMs(y)) * YAS;
export const yeri = (y: number, yas: number) => (yas / YAS) * yilMs(y);
export const onceden = (y: number, once: number) => yeri(y, YAS - once);

/** Yıldız doğum hızı (Madau ve Dickinson 2014, denklem 15), Güneş kütlesi / yıl / Mpc³ */
export const dogum = (z: number) => (0.015 * (1 + z) ** 2.7) / (1 + ((1 + z) / 2.9) ** 5.6);
/** İlk yıldızların yaktığı çağ, yıl. Öncesinde yıldız yok. */
export const ILK_YILDIZ = 1e8;
let tablo: Float64Array | null = null;
/** Evrenin yaşına göre yıldız doğumu, tepesi 1 */
export function parlaklik(yas: number): number {
  if (yas < ILK_YILDIZ) return 0;
  const N = 300; if (!tablo) { tablo = new Float64Array(N + 1); let m = 0; for (let i = 0; i <= N; i++) { const t = ILK_YILDIZ + ((YAS - ILK_YILDIZ) * i) / N; m = Math.max(m, (tablo[i] = dogum(1 / kaba(t) - 1))); } for (let i = 0; i <= N; i++) tablo[i] /= m; }
  const q = Math.min(N, ((yas - ILK_YILDIZ) / (YAS - ILK_YILDIZ)) * N), i = Math.min(N - 1, Math.floor(q)); return tablo[i] + (tablo[i + 1] - tablo[i]) * (q - i);
}
/** Ölçek çarpanı, düz evrenin kapalı formülü (ışınım yok; 100 milyon yıldan sonra farkı %1'in altında). Tablo için yeter ve hızlı. */
export function kaba(yil: number): number { const { Om, H0 } = PLANCK, OL = 1 - Om, tH = 977.792 / H0; return (Om / OL) ** (1 / 3) * Math.sinh(1.5 * Math.sqrt(OL) * (yil / 1e9 / tH)) ** (2 / 3); }
/** Genişlemenin hızlanmaya başladığı an: madde çekimi ile karanlık enerjinin itmesi eşitlenince, a = (Om / 2 OL)^(1/3) */
export function hizlanma(): number { const a = (PLANCK.Om / (2 * (1 - PLANCK.Om))) ** (1 / 3); let lo = 1e9, hi = YAS; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (kaba(m) < a) lo = m; else hi = m; } return lo; }
export const olcek = (yas: number) => olcekCarpani(yas / 1e9);

// ---------- Evrenin olayları ----------
export interface Olay { id: string; ad: string; cumle: string; /** Yıl önce */ once?: number; /** Evrenin o andaki yaşı, yıl */ yas?: number; /** Tarihi yazılı olay: MS yıl (MÖ için eksi) */ yil?: number; kaynak: string; /** Küçük olan önce yer bulur */ o: number; url?: string; yaklasik?: boolean }
export const OLAYLAR: Olay[] = [
  { id: 'patlama', ad: 'Büyük patlama', yas: 0, o: 0, cumle: 'Zamanı buradan sayıyorum. Hidrojenle helyumun çekirdekleri ilk birkaç dakikada oluştu; bu takvimde bir saniyenin milyonda birinden kısa.', kaynak: 'Planck 2018' },
  { id: 'cmb', ad: 'Evren saydamlaştı', yas: 3.72e5, o: 1, cumle: 'Elektronlar çekirdeklere bağlandı, ışık ilk defa serbest kaldı. O ışığı bugün kozmik mikrodalga ardalan (CMB) olarak ölçüyoruz.', kaynak: 'Planck 2018' },
  { id: 'ilk-yildiz', ad: 'İlk yıldızlar', yas: 1.5e8, o: 1, yaklasik: true, cumle: 'Karanlık çağ bitiyor. Kimse bu yıldızları doğrudan görmedi; 100 ile 250 milyon yıl arası, modellerden çıkan bir aralık.', kaynak: 'Bromm 2013' },
  { id: 'mom', ad: 'MoM-z14', yas: 2.8e8, o: 3, cumle: 'Uzaklığı tayfla doğrulanmış en uzak galaksi (Ocak 2026’da duyuruldu, rekor değişebilir). Işığı buradan yola çıktı.', kaynak: 'Naidu ve ark. 2026' },
  { id: 'disk', ad: 'Samanyolu’nun kalın diski', once: 1.3e10, o: 2, yaklasik: true, cumle: 'Galaksimizin diskinde yıldızlar doğmaya başladı.', kaynak: 'Xiang ve Rix 2022', url: '/astronomi/gunes-sistemi/gezgin/' },
  { id: 'iyon', ad: 'Sis dağıldı', yas: 1e9, o: 3, yaklasik: true, cumle: 'İlk yıldızların ve galaksilerin ışığı aradaki hidrojeni yeniden iyonlaştırdı (yeniden iyonlaşma, reionization).', kaynak: 'Planck 2018; Robertson 2022' },
  { id: 'tepe', ad: 'En çok yıldızın doğduğu zaman', yas: 3.5e9, o: 1, yaklasik: true, cumle: 'Evrende yıldız doğumu tepeye vardı. Bugün hız bunun onda biri kadar.', kaynak: 'Madau ve Dickinson 2014' },
  { id: 'enceladus', ad: 'Samanyolu bir galaksiyi yuttu', once: 1e10, o: 2, yaklasik: true, cumle: 'Gaia-Enceladus bizimkiyle birleşti. Yıldızları hâlâ çevremizde, ters yörüngelerde dolanıyor.', kaynak: 'Helmi ve ark. 2018' },
  { id: 'hizlan', ad: 'Genişleme hızlanmaya başladı', yas: hizlanma(), o: 1, cumle: 'Madde seyreldi, karanlık enerji baskın çıktı. Tarih, sitenin kullandığı evren modelinden hesaplandı.', kaynak: 'düz ΛCDM, Planck 2018' },
  { id: 'gunes', ad: 'Güneş Sistemi', once: 4.567e9, o: 0, cumle: 'Göktaşlarındaki en eski katı taneler bu yaşta. Yılın üçte ikisi geçti, biz daha yeni geliyoruz.', kaynak: 'Connelly ve ark. 2012', url: '/astronomi/gunes-sistemi/gezgin/' },
  { id: 'ay', ad: 'Ay', once: 4.5e9, o: 2, yaklasik: true, cumle: 'Dünya’ya Mars büyüklüğünde bir cisim çarptı, Ay savrulan maddeden toplandı. Yaşı 4,35 ile 4,51 milyar yıl arasında tartışılıyor.', kaynak: 'Barboni ve ark. 2017' },
  { id: 'zirkon', ad: 'En eski kristal', once: 4.374e9, o: 4, cumle: 'Batı Avustralya’dan bir zirkon tanesi. Dünya’nın o zaman katı bir kabuğu olduğunu gösteriyor.', kaynak: 'Valley ve ark. 2014' },
  { id: 'yasam', ad: 'Yaşamın ilk izleri', once: 3.48e9, o: 0, yaklasik: true, cumle: 'Pilbara’daki stromatolitler: mikropların katman katman bıraktığı kayalar. Daha eski izler öne sürüldü, tartışmalı.', kaynak: 'Van Kranendonk ve ark. 2008' },
  { id: 'oksijen', ad: 'Havada oksijen birikti', once: 2.4e9, o: 1, yaklasik: true, cumle: 'Siyanobakteriler ışıktan oksijen üretti, sonunda atmosferde birikti.', kaynak: 'Lyons ve ark. 2014' },
  { id: 'okaryot', ad: 'Çekirdekli hücreler', once: 1.65e9, o: 1, yaklasik: true, cumle: 'Bitkilerin, mantarların ve bizim hücrelerimizin atası olan hücreler.', kaynak: 'Javaux ve Lepot 2018' },
  { id: 'kambriyen', ad: 'Kambriyen', once: 5.388e8, o: 1, cumle: 'Hayvanlar kısa sürede çeşitlendi: kabuk, göz, bacak. Yılın bitmesine iki hafta kaldı.', kaynak: 'ICS 2023' },
  { id: 'bitki', ad: 'Karada bitkiler', once: 4.7e8, o: 3, yaklasik: true, cumle: 'İlk kara bitkilerinin sporları.', kaynak: 'Rubinstein ve ark. 2010' },
  { id: 'tiktaalik', ad: 'Karaya çıkış', once: 3.75e8, o: 2, yaklasik: true, cumle: 'Tiktaalik: yüzgecinin içinde bilek taşıyan bir balık.', kaynak: 'Daeschler ve ark. 2006' },
  { id: 'permiyen', ad: 'En büyük yok oluş', once: 2.519e8, o: 2, cumle: 'Denizdeki türlerin büyük bölümü silindi. Sibirya’daki dev yanardağ püskürmeleriyle aynı zamanda.', kaynak: 'Burgess ve ark. 2014' },
  { id: 'dino', ad: 'Dinozorlar', once: 2.33e8, o: 2, yaklasik: true, cumle: 'Bilinen en eski dinozor kemikleri Arjantin ve Brezilya’dan.', kaynak: 'Langer ve ark. 2018' },
  { id: 'kus', ad: 'Archaeopteryx', once: 1.5e8, o: 4, yaklasik: true, cumle: 'Dişleri ve tüyleri bir arada olan hayvan.', kaynak: 'Foth ve Rauhut 2017' },
  { id: 'cicek', ad: 'Çiçekler', once: 1.3e8, o: 3, yaklasik: true, cumle: 'Çiçekli bitkilerin kesin fosilleri bu sıralarda başlıyor.', kaynak: 'Coiro ve ark. 2019' },
  { id: 'goktasi', ad: 'Dinozorları bitiren göktaşı', once: 6.604e7, o: 1, cumle: 'Chicxulub’a yaklaşık 10 km’lik bir cisim çarptı. Kuşlar dışındaki dinozorlar yok oldu.', kaynak: 'Renne ve ark. 2013' },
  { id: 'ayrilma', ad: 'Şempanzeyle yolumuz ayrıldı', once: 6.5e6, o: 1, yaklasik: true, cumle: 'Ortak atamızdan ayrılan iki soy. 31 Aralık’ın akşamı.', kaynak: 'Almécija ve ark. 2021' },
  { id: 'alet', ad: 'İlk taş aletler', once: 3.3e6, o: 1, cumle: 'Lomekwi, Kenya. Aletler bizim cinsimizden (Homo) daha eski.', kaynak: 'Harmand ve ark. 2015' },
  { id: 'lucy', ad: 'Lucy', once: 3.18e6, o: 3, cumle: 'İki ayak üstünde yürüyen Australopithecus.', kaynak: 'Walter 1994' },
  { id: 'ates', ad: 'Ateş', once: 1e6, o: 1, yaklasik: true, cumle: 'Wonderwerk Mağarası’nda ateş kullanıldığının izleri.', kaynak: 'Berna ve ark. 2012' },
  { id: 'sapiens', ad: 'Homo sapiens', once: 3e5, o: 0, yaklasik: true, cumle: 'Fas’taki Jebel Irhoud kemikleri. Gece yarısına on iki dakikadan az var.', kaynak: 'Hublin ve ark. 2017' },
  { id: 'resim', ad: 'Mağara resimleri', once: 5.12e4, o: 1, yaklasik: true, cumle: 'Sulawesi’de bir domuzla insanlar: en az bu kadar eski bir sahne.', kaynak: 'Oktaviana ve ark. 2024' },
  { id: 'gobekli', ad: 'Göbeklitepe', yil: -9500, o: 0, yaklasik: true, cumle: 'Tarımdan önce dikilen taşlar.', kaynak: 'Dietrich ve ark. 2013', url: '/kadim/medeniyetler/gobeklitepe/' },
  { id: 'yazi', ad: 'Yazı', yil: -3300, o: 0, yaklasik: true, cumle: 'Uruk’ta kil tabletler. Yazılı tarihin hepsi son 12 saniyeye sığıyor.', kaynak: 'Woods 2010' },
  { id: 'giza', ad: 'Giza piramitleri', yil: -2560, o: 1, yaklasik: true, cumle: 'Khufu’nun piramidi.', kaynak: 'Bronk Ramsey ve ark. 2010' },
  { id: 'eratos', ad: 'Eratosthenes Dünya’yı ölçtü', yil: -240, o: 2, yaklasik: true, cumle: 'Bir kuyu ve bir gölgeyle.', kaynak: 'Kleomedes' },
  { id: 'yengec', ad: 'Yengeç süpernovası', yil: 1054, o: 2, cumle: 'Çinli gökbilimciler gündüz görünen bir yıldız kaydetti. Kalıntısı bugünkü Yengeç Bulutsusu.', kaynak: 'Stephenson ve Green 2002' },
  { id: 'galileo', ad: 'Galileo teleskobu göğe çevirdi', yil: 1610, o: 0, cumle: 'Jüpiter’in uyduları. Modern fiziğin tamamı son bir saniyede.', kaynak: 'Sidereus Nuncius' },
  { id: 'newton', ad: 'Principia', yil: 1687, o: 1, cumle: 'Newton’un hareket yasaları ve kütleçekimi.', kaynak: 'Newton 1687' },
  { id: 'maxwell', ad: 'Maxwell denklemleri', yil: 1865, o: 1, cumle: 'Işık bir elektromanyetik dalgaymış.', kaynak: 'Maxwell 1865' },
  { id: 'einstein', ad: 'Genel görelilik', yil: 1915, o: 1, cumle: 'Kütleçekimi, uzay-zamanın eğriliği.', kaynak: 'Einstein 1915' },
  { id: 'apollo', ad: 'Ay’a ayak basıldı', yil: 1969, o: 1, cumle: 'Apollo 11.', kaynak: 'NASA' },
  { id: 'ligo', ad: 'İlk kütleçekim dalgası', yil: 2015, o: 1, cumle: 'GW150914: iki kara deliğin birleşmesi.', kaynak: 'LIGO 2016' },
];
/** MS yıl (MÖ eksi) → kaç yıl önce. Yıl 0 yok. */
export const yilOnce = (yil: number, bugun: number) => bugun - yil - (yil < 0 ? 1 : 0);
export const olayYasi = (o: Olay, bugun: number) => o.yas ?? YAS - (o.once ?? yilOnce(o.yil!, bugun));

/** Evrenin o yaştaki hâli, tek cümle */
export function cag(yas: number): string {
  const o = YAS - yas;
  if (yas < 3.72e5) return 'Evren sıcak ve opak: ışık serbest değil.';
  if (yas < 1.2e8) return 'Karanlık çağ. Gaz var, yıldız yok.';
  if (yas < 1e9) return 'İlk yıldızlar ve galaksiler yanıyor.';
  if (yas < 3.5e9) return 'Yıldız doğumu hızlanıyor.';
  if (o > 4.567e9) return 'Yıldız doğumu yavaşlıyor, galaksiler büyüyor. Güneş daha yok.';
  if (o > 4.0e9) return 'Dünya genç, yüzeyi göktaşı bombardımanı altında.';
  if (o > 2.5e9) return 'Dünya’da yalnız mikroplar var, havada oksijen yok denecek kadar az.';
  if (o > 5.388e8) return 'Dünya’da hayat neredeyse hep tek hücreli.';
  if (o > 2.519e8) return 'Denizler hayvan dolu, hayat karaya yayılıyor.';
  if (o > 6.604e7) return 'Dinozorların çağı.';
  return o > 3e5 ? 'Memelilerin çağı.' : 'İnsanın bulunduğu zaman.';
}

// ---------- Yazıyla sayılar ----------
const bicim = (v: number, n: number) => v.toLocaleString('tr-TR', { maximumFractionDigits: n });
const anlam = (v: number) => (v >= 100 ? 0 : v >= 10 ? 1 : 2);
export function sure(yil: number): string {
  const a = Math.abs(yil); if (a >= 9.995e8) return `${bicim(a / 1e9, anlam(a / 1e9))} milyar yıl`; if (a >= 9.995e5) return `${bicim(a / 1e6, anlam(a / 1e6))} milyon yıl`; if (a >= 1e4) return `${bicim(a / 1e3, anlam(a / 1e3))} bin yıl`;
  return a >= 10 ? `${bicim(a, 0)} yıl` : `${bicim(a, 1)} yıl`;
}
/** "66 milyon", "3,2 milyar yıl önce", "1969", "MÖ 3200" → kaç yıl önce; anlaşılmazsa null */
export function coz(s: string, bugun: number): number | null {
  const k = s.toLocaleLowerCase('tr').trim(), m = k.match(/\d[\d.,]*/); if (!m) return null;
  let h = m[0].replace(/[.,]$/, ''); const birim = /milyar/.test(k) ? 1e9 : /milyon/.test(k) ? 1e6 : /\bbin\b/.test(k) ? 1e3 : 1;
  h = h.includes(',') ? h.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(h) ? h.replace(/\./g, '') : h;
  const v = Number(h) * birim; if (!Number.isFinite(v)) return null;
  const once = /(mö|m\.ö)/.test(k) ? v + bugun - 1 : birim === 1 && !/önce/.test(k) && v <= bugun ? bugun - v : v;
  return once >= 0 && once <= YAS ? once : null;
}

// ---------- Bu yılın günleri ----------
export interface Gercek { t: number; ad: string; tur: 'tatil' | 'gok' | 'dolunay' | 'yeniay'; saat?: string }
const SABIT: [number, number, string, 'tatil' | 'gok'][] = [
  [0, 1, 'Yılbaşı', 'tatil'], [3, 23, 'Ulusal Egemenlik ve Çocuk Bayramı', 'tatil'], [4, 1, 'Emek ve Dayanışma Günü', 'tatil'], [4, 19, 'Atatürk’ü Anma, Gençlik ve Spor Bayramı', 'tatil'], [6, 15, 'Demokrasi ve Milli Birlik Günü', 'tatil'], [7, 30, 'Zafer Bayramı', 'tatil'], [9, 29, 'Cumhuriyet Bayramı', 'tatil'],
  [0, 3, 'Quadrantid göktaşı yağmuru', 'gok'], [3, 22, 'Lyrid göktaşı yağmuru', 'gok'], [4, 6, 'Eta Aquariid göktaşı yağmuru', 'gok'], [7, 12, 'Perseid göktaşı yağmuru', 'gok'], [9, 21, 'Orionid göktaşı yağmuru', 'gok'], [10, 17, 'Leonid göktaşı yağmuru', 'gok'], [11, 14, 'Geminid göktaşı yağmuru', 'gok'], [11, 22, 'Ursid göktaşı yağmuru', 'gok'],
];
const TUTULMA = { tam: 'Tam', halkali: 'Halkalı', parcali: 'Parçalı' } as const;
/** Yılın resmî tatilleri, mevsim başları, Ay evreleri, tutulmalar. Gökyüzü olaylarını site kendi hesaplıyor. */
export function yilinGunleri(y: number): Gercek[] {
  const L: Gercek[] = SABIT.map(([a, g, ad, tur]) => ({ t: gunBasi(y, a, g), ad, tur })), koy = (ms: number, ad: string, tur: Gercek['tur']) => { const s = simdiYeri(new Date(ms)); if (s.y !== y) return; const d = tarih(y, s.t); L.push({ t: s.t, ad, tur, saat: `${String(d.sa).padStart(2, '0')}:${String(d.dk).padStart(2, '0')}` }); };
  const bas = new Date(y, 0, 1).getTime(), bit = new Date(y + 1, 0, 1).getTime();
  for (const [aci, ay, ad] of [[0, 2, 'İlkbahar ekinoksu'], [90, 5, 'Yaz gündönümü'], [180, 8, 'Sonbahar ekinoksu'], [270, 11, 'Kış gündönümü']] as const) { let a = Date.UTC(y, ay, 15), b = Date.UTC(y, ay, 28); for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (sar(gunesBoylamMs(m) - aci) < 0) a = m; else b = m; } koy(b, ad, 'gok'); }
  for (const z of dizilisler(bas, bit)) { koy(z.ms, z.tur === 'dolunay' ? 'Dolunay' : 'Yeniay', z.tur); const q = tutulma(z); if (q !== 'yok') koy(z.ms, `${TUTULMA[q]} ${z.tur === 'dolunay' ? 'Ay' : 'Güneş'} tutulması`, 'gok'); }
  return L.sort((p, q) => p.t - q.t);
}
