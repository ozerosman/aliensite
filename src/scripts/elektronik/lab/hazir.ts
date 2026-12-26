// HAZIR DEVRELER (v0.38.0). Her biri tahtaya kurulmuş gelir; parçaları çıkarıp "ne olur?" diye bakılır.
// Dört RC düzeneği: EE281 5. deneyin devreleri. Üreteç: kare dalga, 100 Hz, 1 V ile 3 V arası (ofset 2 V, 2 Vpp);
// CH1 = Vin (7. sütun), CH2 = VC (13. sütun), MATH = CH1 − CH2 = VR.
import { bosMasa, seramikKod, type Masa } from './devre.ts';

export interface HazirDevre { id: string; ad: string; r: number; c: number; tdiv: number }

export const HAZIRLAR: HazirDevre[] = [
  { id: 'rc-33k-4n7', ad: 'RC · 33 kΩ · 4,7 nF', r: 33e3, c: 4.7e-9, tdiv: 100e-6 },
  { id: 'rc-33k-10n', ad: '33 kΩ · 10 nF', r: 33e3, c: 10e-9, tdiv: 100e-6 },
  { id: 'rc-33k-47n', ad: '33 kΩ · 47 nF', r: 33e3, c: 47e-9, tdiv: 500e-6 },
  { id: 'rc-100k-47n', ad: '100 kΩ · 47 nF', r: 100e3, c: 47e-9, tdiv: 2e-3 },
];

export function hazirKur(id: string): Masa {
  const h = HAZIRLAR.find((x) => x.id === id) ?? HAZIRLAR[0];
  const m = bosMasa();
  m.osk.tdiv = h.tdiv;
  m.parcalar = [
    { id: 'R1', tur: 'R', deger: h.r, bacak: ['7b', '13b'] },
    { id: 'C1', tur: 'C', deger: h.c, bacak: ['13c', '19c'], renk: seramikKod(h.c) },
  ];
  m.teller = [
    { id: 'w1', a: { j: 'gen+' }, b: { d: '7a' }, renk: 'kirmizi' },
    { id: 'w2', a: { j: 'gen-' }, b: { d: '1T-' }, renk: 'siyah' },
    { id: 'w3', a: { d: '19a' }, b: { d: '19T-' }, renk: 'siyah' },
    { id: 'w4', a: { j: 'ch1' }, b: { d: '7e' }, renk: 'yesil' },
    { id: 'w5', a: { j: 'ch2' }, b: { d: '13e' }, renk: 'mavi' },
    { id: 'w6', a: { j: 'gnd' }, b: { d: '29T-' }, renk: 'siyah' },
  ];
  return m;
}
