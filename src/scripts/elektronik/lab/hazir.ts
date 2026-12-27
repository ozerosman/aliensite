// HAZIR DEVRELER (v0.38.0 / v0.71.1). Her biri tahtaya kurulmuş gelir; parçaları çıkarıp "ne olur?" diye bakılır.
// Dört RC düzeneği (EE281 5. deney) + alçak geçiren süzgeç, seri RLC rezonansı ve yarım dalga doğrultucu.
// Varsayılan teller: üreteç + 7. sütun, CH1 7. sütun, CH2 13. sütun, 19. sütun toprak.
import { bosMasa, seramikKod, type Kanal, type Masa, type Osk, type Parca, type Tel, type Uretec } from './devre.ts';

export interface OskFark extends Partial<Omit<Osk, 'ch1' | 'ch2'>> {
  ch1?: Partial<Kanal>;
  ch2?: Partial<Kanal>;
}

export interface HazirDevre {
  id: string;
  ad: string;
  parcalar: Parca[];
  teller?: Tel[];
  uretec?: Partial<Uretec>;
  osk?: OskFark;
}

const VARSAYILAN_TELLER: Tel[] = [
  { id: 'w1', a: { j: 'gen+' }, b: { d: '7a' }, renk: 'kirmizi' },
  { id: 'w2', a: { j: 'gen-' }, b: { d: '1T-' }, renk: 'siyah' },
  { id: 'w3', a: { d: '19a' }, b: { d: '19T-' }, renk: 'siyah' },
  { id: 'w4', a: { j: 'ch1' }, b: { d: '7e' }, renk: 'yesil' },
  { id: 'w5', a: { j: 'ch2' }, b: { d: '13e' }, renk: 'mavi' },
  { id: 'w6', a: { j: 'gnd' }, b: { d: '29T-' }, renk: 'siyah' },
];

const rcHazir = (id: string, ad: string, r: number, c: number, tdiv: number): HazirDevre => ({
  id,
  ad,
  parcalar: [
    { id: 'R1', tur: 'R', deger: r, bacak: ['7b', '13b'] },
    { id: 'C1', tur: 'C', deger: c, bacak: ['13c', '19c'], renk: seramikKod(c) },
  ],
  osk: { tdiv },
});

export const HAZIRLAR: HazirDevre[] = [
  rcHazir('rc-33k-4n7', 'RC · 33 kΩ · 4,7 nF', 33e3, 4.7e-9, 100e-6),
  rcHazir('rc-33k-10n', '33 kΩ · 10 nF', 33e3, 10e-9, 100e-6),
  rcHazir('rc-33k-47n', '33 kΩ · 47 nF', 33e3, 47e-9, 500e-6),
  rcHazir('rc-100k-47n', '100 kΩ · 47 nF', 100e3, 47e-9, 2e-3),
  {
    id: 'suzgec',
    ad: 'Süzgeç · 10 kΩ · 10 nF',
    parcalar: [
      { id: 'R1', tur: 'R', deger: 10e3, bacak: ['7b', '13b'] },
      { id: 'C1', tur: 'C', deger: 10e-9, bacak: ['13c', '19c'], renk: seramikKod(10e-9) },
    ],
    uretec: { acik: true, sekil: 'sin', f: 1600, vpp: 4, ofset: 0 },
    osk: {
      tdiv: 200e-6,
      tetikSeviye: 0,
      math: false,
      ch1: { vdiv: 1, konum: 4 },
      ch2: { vdiv: 1, konum: 4 },
    },
  },
  {
    id: 'rlc',
    ad: 'RLC · 10 mH · 10 nF',
    parcalar: [
      { id: 'L1', tur: 'L', deger: 10e-3, bacak: ['7b', '10b'] },
      { id: 'C1', tur: 'C', deger: 10e-9, bacak: ['10c', '13c'], renk: seramikKod(10e-9) },
      { id: 'R1', tur: 'R', deger: 100, bacak: ['13b', '19b'] },
    ],
    uretec: { acik: true, sekil: 'sin', f: 15900, vpp: 4, ofset: 0 },
    osk: {
      tdiv: 20e-6,
      tetikSeviye: 0,
      math: false,
      ch1: { vdiv: 1, konum: 4 },
      ch2: { vdiv: 1, konum: 4 },
    },
  },
  {
    id: 'dogrultucu',
    ad: 'Doğrultucu · 1N4007',
    parcalar: [
      { id: 'D1', tur: 'D', deger: 1, bacak: ['7b', '13b'], renk: '1N4007' },
      { id: 'R1', tur: 'R', deger: 1e3, bacak: ['13c', '19c'] },
    ],
    uretec: { acik: true, sekil: 'sin', f: 50, vpp: 10, ofset: 0 },
    osk: {
      tdiv: 5e-3,
      tetikSeviye: 0,
      math: false,
      ch1: { vdiv: 2, konum: 4 },
      ch2: { vdiv: 2, konum: 4 },
    },
  },
];

export function hazirKur(id: string): Masa {
  const h = HAZIRLAR.find((x) => x.id === id) ?? HAZIRLAR[0];
  const m = bosMasa();
  m.parcalar = h.parcalar.map((p) => ({ ...p, bacak: [...p.bacak] }));
  m.teller = (h.teller ?? VARSAYILAN_TELLER).map((t) => ({ ...t, a: { ...t.a }, b: { ...t.b } }));
  if (h.uretec) m.uretec = { ...m.uretec, ...h.uretec };
  if (h.osk) {
    const { ch1, ch2, ...diger } = h.osk;
    m.osk = {
      ...m.osk,
      ...diger,
      ch1: { ...m.osk.ch1, ...ch1 },
      ch2: { ...m.osk.ch2, ...ch2 },
    };
  }
  return m;
}
