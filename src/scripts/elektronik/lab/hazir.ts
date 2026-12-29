// HAZIR DEVRELER (v0.38.0, v0.72.0). Her biri tahtaya kurulmuş gelir; parçaları çıkarıp "ne olur?" diye bakılır.
// Dört RC düzeneği (EE281 5. deney) + alçak geçiren süzgeç, seri RLC rezonansı ve yarım dalga doğrultucu.
// Varsayılan teller: üreteç + 7. sütun, CH1 7. sütun, CH2 13. sütun, 19. sütun toprak.
import { bosMasa, seramikKod, type Kanal, type Kaynak, type Masa, type Osk, type Parca, type Tel, type Uretec } from './devre.ts';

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
  kaynak?: Partial<Kaynak>;
  /** Kurulunca alttaki satırda çıkan cümle: neye basılacağı, ne görüleceği. */
  anlat?: string;
  /** Açılır listedeki başlığı; yoksa RC ve süzgeç */
  grup?: string;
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

const tel = (id: string, a: string, b: string, renk: string): Tel => ({ id, a: { d: a }, b: { d: b }, renk });
/** Güç kaynağı alttaki raylara, prob toprağı eksi raya */
const BESLEME: Tel[] = [
  { id: 'w1', a: { j: 'ps+' }, b: { d: '1B+' }, renk: 'kirmizi' },
  { id: 'w2', a: { j: 'ps-' }, b: { d: '1B-' }, renk: 'siyah' },
  { id: 'w3', a: { j: 'gnd' }, b: { d: '29B-' }, renk: 'siyah' },
];
/** Üreteç ve osiloskop kapalı, 9 V kaynak açık */
const DC = { uretec: { acik: false }, kaynak: { acik: true, v: 9, ilim: 0.2 }, osk: { math: false, tdiv: 1e-3, ch1: { acik: false }, ch2: { acik: false } } } as const;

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
  {
    id: 'npn-led',
    ad: 'Düğmeyle LED · NPN',
    grup: 'Transistör',
    anlat: 'Kırmızı düğmeye bas: tabana giren küçük akım transistörü açıyor, LED yanıyor. Transistöre tıklayınca akımları yazıyor.',
    parcalar: [
      { id: 'R1', tur: 'R', deger: 470, bacak: ['7h', '13h'] },
      { id: 'D1', tur: 'LED', deger: 1, bacak: ['13g', '15g'], renk: 'kirmizi' },
      { id: 'Q1', tur: 'Q', deger: 1, bacak: ['17h', '18h', '19h'], renk: '2N3904' },
      { id: 'R2', tur: 'R', deger: 10e3, bacak: ['18c', '24c'] },
      { id: 'S1', tur: 'BTN', deger: 1, bacak: ['24e', '24f'] },
    ],
    teller: [...BESLEME, tel('w4', '7j', '7B+', 'kirmizi'), tel('w5', '15j', '19j', 'sari'), tel('w6', '17j', '17B-', 'siyah'), tel('w7', '18e', '18f', 'yesil'), tel('w8', '24j', '25B+', 'kirmizi')],
    ...DC,
  },
  {
    id: 'mos-led',
    ad: 'Düğmeyle LED · MOSFET',
    grup: 'Transistör',
    anlat: 'Aynı devre MOSFET ile. Düğme kapıya 9 V veriyor, kapıya akım girmiyor. R2 düğme bırakılınca kapıyı boşaltıyor; onu çıkarırsan kapı boşta kalır.',
    parcalar: [
      { id: 'R1', tur: 'R', deger: 470, bacak: ['7h', '13h'] },
      { id: 'D1', tur: 'LED', deger: 1, bacak: ['13g', '15g'], renk: 'kirmizi' },
      { id: 'Q1', tur: 'M', deger: 1, bacak: ['17h', '18h', '19h'], renk: '2N7000' },
      { id: 'R2', tur: 'R', deger: 10e3, bacak: ['12c', '18c'] },
      { id: 'S1', tur: 'BTN', deger: 1, bacak: ['24e', '24f'] },
    ],
    teller: [...BESLEME, tel('w4', '7j', '7B+', 'kirmizi'), tel('w5', '15j', '19j', 'sari'), tel('w6', '17j', '17B-', 'siyah'), tel('w7', '18e', '18f', 'yesil'), tel('w8', '24j', '25B+', 'kirmizi'), tel('w9', '18a', '24a', 'yesil'), tel('w10', '12a', '11T-', 'siyah'), tel('w11', '28T-', '28B-', 'siyah')],
    ...DC,
  },
  {
    id: 'ldr-led',
    ad: 'Karanlıkta yanan LED',
    grup: 'Transistör',
    anlat: 'LDR\'ye tıkla, ışığı kıs: karanlıkta direnci büyüyor, akım transistörün tabanına kalıyor, LED yanıyor.',
    parcalar: [
      { id: 'R1', tur: 'R', deger: 470, bacak: ['7h', '13h'] },
      { id: 'D1', tur: 'LED', deger: 1, bacak: ['13g', '15g'], renk: 'beyaz' },
      { id: 'Q1', tur: 'Q', deger: 1, bacak: ['17h', '18h', '19h'], renk: '2N3904' },
      { id: 'R2', tur: 'R', deger: 47e3, bacak: ['18c', '24c'] },
      { id: 'LDR1', tur: 'LDR', deger: 1, bacak: ['12c', '18d'], poz: 0.75 },
    ],
    teller: [...BESLEME, tel('w4', '7j', '7B+', 'kirmizi'), tel('w5', '15j', '19j', 'sari'), tel('w6', '17j', '17B-', 'siyah'), tel('w7', '18e', '18f', 'yesil'), tel('w8', '24a', '25T+', 'kirmizi'), tel('w9', '29T+', '29B+', 'kirmizi'), tel('w10', '12a', '11T-', 'siyah'), tel('w11', '28T-', '28B-', 'siyah')],
    ...DC,
  },
  {
    id: 'yukselt',
    ad: 'Yükselteç',
    grup: 'Transistör',
    anlat: 'CH1 üreteçten giren küçük sinyal, CH2 transistörden çıkan: yaklaşık dört kat büyük ve ters. Üretecin genliğini aç, tepeler kırpılıyor.',
    parcalar: [
      { id: 'C1', tur: 'C', deger: 100e-9, bacak: ['4b', '10b'], renk: seramikKod(100e-9) },
      { id: 'R1', tur: 'R', deger: 68e3, bacak: ['10a', '16a'] },
      { id: 'R2', tur: 'R', deger: 12e3, bacak: ['4g', '10g'] },
      { id: 'R3', tur: 'R', deger: 2200, bacak: ['11c', '17c'] },
      { id: 'R4', tur: 'R', deger: 470, bacak: ['9i', '15i'] },
      { id: 'Q1', tur: 'Q', deger: 1, bacak: ['9d', '10d', '11d'], renk: '2N3904' },
    ],
    teller: [
      ...BESLEME, tel('w4', '29T+', '29B+', 'kirmizi'), { id: 'w5', a: { j: 'gen+' }, b: { d: '4a' }, renk: 'yesil' }, { id: 'w6', a: { j: 'gen-' }, b: { d: '1T-' }, renk: 'siyah' }, tel('w7', '28T-', '28B-', 'siyah'),
      tel('w8', '16b', '16T+', 'kirmizi'), tel('w9', '17a', '19T+', 'kirmizi'), tel('w10', '10e', '10f', 'yesil'), tel('w11', '9e', '9f', 'beyaz'), tel('w12', '4j', '4B-', 'siyah'), tel('w13', '15j', '15B-', 'siyah'),
      { id: 'w14', a: { j: 'ch1' }, b: { d: '4e' }, renk: 'yesil' }, { id: 'w15', a: { j: 'ch2' }, b: { d: '11e' }, renk: 'mavi' },
    ],
    uretec: { acik: true, sekil: 'sin', f: 1000, vpp: 0.4, ofset: 0 },
    kaynak: { acik: true, v: 9, ilim: 0.2 },
    osk: { tdiv: 200e-6, tetikSeviye: 0, math: false, ch1: { vdiv: 0.5, konum: 6, ac: true }, ch2: { vdiv: 0.5, konum: 3, ac: true } },
  },
];

export function hazirKur(id: string): Masa {
  const h = HAZIRLAR.find((x) => x.id === id) ?? HAZIRLAR[0];
  const m = bosMasa();
  m.parcalar = h.parcalar.map((p) => ({ ...p, bacak: [...p.bacak] }));
  m.teller = (h.teller ?? VARSAYILAN_TELLER).map((t) => ({ ...t, a: { ...t.a }, b: { ...t.b } }));
  if (h.uretec) m.uretec = { ...m.uretec, ...h.uretec };
  if (h.kaynak) m.kaynak = { ...m.kaynak, ...h.kaynak };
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
