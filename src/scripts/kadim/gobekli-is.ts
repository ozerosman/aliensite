// GÖBEKLİTEPE, "BİR DİKİLİTAŞ DİK": HESAP KATMANI. DOM ve Three.js yok; sahne bu sayıları kullanır, testler burayı sınar.
//
// Kaynaktan gelen: ortadaki dikilitaş 5,5 m ve yaklaşık 8-10 ton (DAI); yuvası yalnız 20 cm kadar derin (DAI); D ≈ 14 m, 11 çevre dikilitaşı
// (Haklay ve Gopher 2020); Nias adasında 525 kişi 4 metreküplük taşı 3 km'ye 3 günde çekmiş (Schröder 1917, Dietrich ve ark. 2012 içinde).
// Benim seçimim: dikilitaşın eni ve kalınlığı, kireçtaşının yoğunluğu, sürtünme katsayıları, kişi başı çekiş, kanalın eni ve derinliği.

export const G = 9.81;

/** Dikilitaşın ölçüleri (m): gövde eni, başın eni, başın yüksekliği, kalınlık. Yalnız boy kaynaktan. */
export const TAS = { boy: 5.5, govde: 1.25, bas: 2.2, basYuk: 1.2, kalin: 0.5, yogunluk: 2300 } as const;
export const YUVA = 0.2;
/** Bir insanın kısa süre dayanabildiği çekiş (N). Varsayım. */
export const KISI_N = 300;
export const KANAL = { en: 0.4, derin: 0.5 } as const;

export interface Zemin { id: string; ad: string; mu: number }
export const zeminler: Zemin[] = [
  { id: 'kaya', ad: 'Kuru kaya', mu: 0.6 },
  { id: 'kizak', ad: 'Kızak, kuru toprak', mu: 0.4 },
  { id: 'camur', ad: 'Kızak, ıslak çamur', mu: 0.2 },
];

export const hacim = () => (TAS.govde * (TAS.boy - TAS.basYuk) + TAS.bas * TAS.basYuk) * TAS.kalin;
export const kutle = () => hacim() * TAS.yogunluk;
export const agirlik = () => kutle() * G;

/** Ağırlık merkezinin tabandan uzaklığı (m), boy boyunca. */
export function merkez(): number {
  const g = TAS.boy - TAS.basYuk, ag = TAS.govde * g, ab = TAS.bas * TAS.basYuk;
  return (ag * (g / 2) + ab * (g + TAS.basYuk / 2)) / (ag + ab);
}

/** Düz yerde kaymayı sürdürmek için gereken kuvvet (N). */
export const cekmeKuvveti = (mu: number) => mu * agirlik();
export const kisiGerek = (n: number) => Math.ceil(n / KISI_N);

/**
 * Tabanından (dönme kenarı 0,0) kalkan taşı yerinden oynatmak için halattaki kuvvet (N).
 * aci: taşın yerle açısı (radyan). Halat başın ucuna bağlı, çekenlerin eli `uzak` metre ötede ve `el` metre yukarıda.
 * Moment dengesi: F * (halatın dönme kenarına dik uzaklığı) = W * (ağırlık merkezinin yatay uzaklığı).
 * Kalınlık da hesapta: taş dikilmeden biraz önce ağırlık merkezi dönme kenarının üstüne gelir ve gereken kuvvet sıfırlanır.
 */
export function kaldirmaKuvveti(aci: number, uzak = 26, el = 1.2): number {
  const c = Math.cos(aci), s = Math.sin(aci), k = TAS.kalin;
  // Yatarken alt yüz yerde: taş boyunca (-c, s), kalınlık boyunca (s, c)
  const gx = -merkez() * c + (k / 2) * s;
  if (gx >= 0) return 0;
  const px = -TAS.boy * c + k * s, pz = TAS.boy * s + k * c;
  const dx = uzak - px, dz = el - pz, u = Math.hypot(dx, dz);
  const kol = (pz * dx - px * dz) / u;
  return kol <= 0 ? Infinity : (agirlik() * -gx) / kol;
}

/** Verilen ekiple taşın kendi başına (halatla) kalkmaya başlayacağı en küçük açı (derece). */
export function baslamaAcisi(kisi: number): number {
  for (let a = 0; a <= 90; a += 0.5) if (kaldirmaKuvveti((a * Math.PI) / 180) <= kisi * KISI_N) return a;
  return 90;
}

/** Nokta (boy boyunca u, en boyunca v) T biçiminin içinde mi? pay: biçimi her yana büyütür. */
export function tIcinde(u: number, v: number, pay = 0): boolean {
  const b = TAS.boy - TAS.basYuk;
  return (u >= -pay && u <= b + pay && Math.abs(v) <= TAS.govde / 2 + pay) || (u >= b - pay && u <= TAS.boy + pay && Math.abs(v) <= TAS.bas / 2 + pay);
}

/** Taşın çevresine açılacak kanalın hacmi (metreküp). kenarda: baş, uçurumun kenarına dayanmış; o yanda kaya yok. */
export function kanalHacmi(kenarda: boolean, adim = 0.02): number {
  let n = 0;
  for (let u = -0.6; u < TAS.boy + 0.6; u += adim)
    for (let v = -2; v < 2; v += adim) {
      const [a, b] = [u + adim / 2, v + adim / 2];
      if (kenarda && b < -TAS.bas / 2) continue;
      if (tIcinde(a, b, KANAL.en) && !tIcinde(a, b)) n++;
    }
  return n * adim * adim * KANAL.derin;
}

/** Işığın kabartmada bıraktığı gölge: h yüksekliğindeki çıkıntı, yüzeyle `aci` derece yapan ışıkta h/tan(aci). */
export const kabartmaGolgesi = (h: number, aci: number) => h / Math.tan((Math.max(0.5, aci) * Math.PI) / 180);

export interface Olay { yil: number; ad: string; metin: string }
/** Zaman şeridi. yil: MÖ eksi. Aralık verilen tarihlerin ortası ya da başı; ayrıntı aşağıdaki çizgide. */
export const olaylar: Olay[] = [
  { yil: -9500, ad: 'Halka kullanımda', metin: 'D yapısının sıvası MÖ 9745–9314 arasında bir tarih veriyor. Buraya gelenler avcı ve toplayıcı.' },
  { yil: -8900, ad: 'Moloz birikiyor', metin: 'Dolgudaki kömür MÖ 9127–8763. Yamaçtan kayan taş ve toprak içeriyi dolduruyor.' },
  { yil: -8500, ad: 'İlk evcil tahıl', metin: 'Evcilleşmiş tipte tahıl kalıntıları bölgede bu yüzyıllarda artıyor. Taşlar o sırada bin yıllık.' },
  { yil: -8000, ad: 'Tepe terk ediliyor', metin: 'Halka toprağın altında, üstünde ot bitiyor.' },
  { yil: -7400, ad: 'Çatalhöyük kuruluyor', metin: 'Buradan birkaç yüz kilometre batıda insanlar bitişik evlerde yaşamaya başlıyor.' },
  { yil: -3350, ad: 'İlk yazı', metin: 'Uruk’ta ilk tabletler. Taşlar gömüleli yaklaşık 4600 yıl oldu.' },
  { yil: -2560, ad: 'Büyük Piramit', metin: 'Piramit bitiyor. Bugün ona 4600 yıl uzaktayız; bu halka ona 7000 yıl uzaktaydı.' },
  { yil: 1995, ad: 'Kazı başlıyor', metin: 'Klaus Schmidt’in ekibi ilk çukuru açıyor. Dikilitaşların başları görünüyor.' },
  { yil: 2026, ad: 'Bugün', metin: 'Höyüğün büyük bölümü hâlâ kazılmadı.' },
];
export const YIL_BAS = -9500, YIL_SON = 2026;
export const olayBul = (yil: number) => olaylar.reduce((a, o) => (o.yil <= yil ? o : a), olaylar[0]);

/** Dolgunun oranı: 0 boş, 1 dikilitaşların üstü de örtülü. Kazıda D yapısı açılıyor. Eğrinin biçimi varsayım, uçları tarihlerden. */
export function dolgu(yil: number): number {
  if (yil >= 1995) return Math.max(0, 1 - (yil - 1995) / 14);
  return Math.min(1, Math.max(0, (yil + 9200) / 1200));
}
export const yilYazi = (y: number) => (y < 0 ? `MÖ ${Math.round(-y)}` : `MS ${Math.round(y)}`);
