// GİZA sayfası: sahne ve bölümler arası ortak durum. Sayfadan çıkınca sıfırlanır.
import { ayrilirkenYap } from '../sayfa';
import { SURTUNME, KISI_GUCU, TAS_KUTLE, YIL_VARSAYILAN, type RampaTur, type Nokta } from './giza-geo.ts';

export type Tas = 'tura' | 'cekirdek';
export interface GizaDurum {
  adim: number; // 1..6
  tas: Tas;
  yil: number; // MÖ takvim yılı (Güneş modeli için)
  gun: number; // ekinoksun üstünden gün
  saat: number;
  seviye: number; // m: bugünkü yükseklik verisine göre ova suyu
  kutle: number;
  yuzey: 'islak' | 'kuru';
  kisiGucu: number;
  kisi: number; // 0: hesabın söylediği kadar
  rampa: RampaTur;
  genislik: number;
  uretimYil: number;
  gunlukSaat: number;
  ilerleme: number; // 0..1 yapım ilerlemesi (adım 4, 6)
  kaplama: boolean;
  kazik: Nokta[];
  kazikGun: 'ekinoks' | 'gundonumu';
  hataCm: number;
  gezi: 'kus' | 'yuru';
}
const VARSAYILAN: GizaDurum = {
  adim: 1, tas: 'tura', yil: 2560, gun: 0, saat: 10, seviye: 20, kutle: TAS_KUTLE, yuzey: 'islak', kisiGucu: KISI_GUCU, kisi: 0,
  rampa: 'duz', genislik: 10, uretimYil: YIL_VARSAYILAN, gunlukSaat: 10, ilerleme: 1, kaplama: true, kazik: [], kazikGun: 'ekinoks', hataCm: 3, gezi: 'kus',
};
let D: GizaDurum = { ...VARSAYILAN, kazik: [] };
const aboneler = new Set<(p: Partial<GizaDurum>) => void>();
let kayitli = false;

export function oturumBaslat() {
  if (kayitli) return;
  kayitli = true;
  ayrilirkenYap(() => { D = { ...VARSAYILAN, kazik: [] }; aboneler.clear(); kayitli = false; });
}
export const durum = (): Readonly<GizaDurum> => D;
export function ayarla(p: Partial<GizaDurum>) {
  Object.assign(D, p);
  for (const f of [...aboneler]) f(p);
}
export function abone(f: (p: Partial<GizaDurum>) => void) { aboneler.add(f); return () => aboneler.delete(f); }
export const mu = () => SURTUNME[D.yuzey];
