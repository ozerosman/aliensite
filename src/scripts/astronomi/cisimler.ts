// GÜNEŞ SİSTEMİ CİSİMLERİ (v0.20). Yalnız veri: yarıçap, dönme ekseni ve dönme hızı.
// Kutup (sağ açıklık, dik açıklık) ve başlangıç boylamı W: IAU Kartografik Koordinatlar Çalışma Grubu değerleri, J2000 (yuvarlanmış).
//   W(t) = W0 + Wg · (J2000'den beri gün). Eksi Wg: ters dönen (Venüs, Uranüs, Plüton'un kuralı farklı).
// buyut: "görünür ölçek" ucunda yarıçapın kaç kat çizildiği. Hepsi aynı kat olsaydı ya Merkür kaybolur ya Jüpiter
// yörüngeleri yutardı; bu yüzden cisme göre değişir ve HUD'da her zaman yazılır.
import type { GezegenId } from './yorunge.ts';

export type CisimId = 'gunes' | 'ay' | GezegenId;
export interface Cisim {
  id: CisimId;
  ad: string;
  /** ortalama yarıçap, km */
  r: number;
  buyut: number;
  kutup: [number, number];
  W: [number, number];
  renk: string;
  doku: boolean;
  cumle: string;
}

export const CISIMLER: Cisim[] = [
  { id: 'gunes', ad: 'Güneş', r: 695700, buyut: 26, kutup: [286.13, 63.87], W: [84.176, 14.1844], renk: '#ffce7a', doku: true, cumle: 'Sistemdeki kütlenin %99,8’inden fazlası burada.' },
  { id: 'merkur', ad: 'Merkür', r: 2439.7, buyut: 2200, kutup: [281.01, 61.41], W: [329.55, 6.1385], renk: '#b7a99a', doku: true, cumle: 'Yörüngesi en basık gezegen: Güneş’e uzaklığı 0,31 ile 0,47 AB arasında değişir.' },
  { id: 'venus', ad: 'Venüs', r: 6051.8, buyut: 1500, kutup: [272.76, 67.16], W: [160.2, -1.48137], renk: '#e8cf9a', doku: true, cumle: 'Ters yönde ve çok yavaş döner: kendi çevresinde bir dönüşü 243 gün, yılı 225 gün.' },
  { id: 'dunya', ad: 'Dünya', r: 6371, buyut: 1500, kutup: [0, 90], W: [190.147, 360.9856235], renk: '#7cc4ff', doku: true, cumle: 'Güneş 1 m olsaydı Dünya 9 mm’lik bir bilye olur, 107 m uzakta dururdu.' },
  { id: 'ay', ad: 'Ay', r: 1737.4, buyut: 1500, kutup: [270, 66.54], W: [0, 0], renk: '#d9d9de', doku: true, cumle: 'Ortalama 384 400 km uzakta: araya yaklaşık 30 Dünya sığar.' },
  { id: 'mars', ad: 'Mars', r: 3389.5, buyut: 2000, kutup: [317.68, 52.89], W: [176.63, 350.89198], renk: '#ff9470', doku: true, cumle: 'Dünya’ya uzaklığı 0,37 ile 2,7 AB arasında değişir; bu yüzden parlaklığı çok oynar.' },
  { id: 'jupiter', ad: 'Jüpiter', r: 69911, buyut: 620, kutup: [268.06, 64.5], W: [284.95, 870.536], renk: '#e7bf95', doku: true, cumle: 'En büyük gezegen en hızlı döner: bir günü 9 saat 56 dakika.' },
  { id: 'saturn', ad: 'Satürn', r: 58232, buyut: 620, kutup: [40.59, 83.54], W: [38.9, 810.7939], renk: '#ecd9a4', doku: true, cumle: 'Halkaları 280 bin km genişliğinde ama çoğu yerde yalnız onlarca metre kalınlığında.' },
  { id: 'uranus', ad: 'Uranüs', r: 25362, buyut: 1300, kutup: [257.31, -15.18], W: [203.81, -501.16009], renk: '#a8e6e8', doku: true, cumle: 'Ekseni yörünge düzlemine yatık: kutuplarında yaklaşık 42 yıl gündüz, 42 yıl gece sürer.' },
  { id: 'neptun', ad: 'Neptün', r: 24622, buyut: 1300, kutup: [299.36, 43.46], W: [253.18, 536.31285], renk: '#7f9dff', doku: true, cumle: 'Keşfedildiği 1846’dan beri Güneş çevresindeki ilk turunu 2011’de bitirdi.' },
  { id: 'pluton', ad: 'Plüton', r: 1188.3, buyut: 6000, kutup: [132.99, -6.16], W: [302.695, 56.36252], renk: '#cdb8a6', doku: false, cumle: 'Cüce gezegen. Yörüngesinin bir bölümünde Güneş’e Neptün’den daha yakındır.' },
];
export const cisimBul = (id: string) => CISIMLER.find((c) => c.id === id)!;

/** Çizilen yarıçapın gerçeğe oranı; s = 0 gerçek ölçek, s = 1 görünür ölçek (arada üstel). */
export const buyutme = (c: Pick<Cisim, 'buyut'>, s: number) => Math.pow(c.buyut, s);
