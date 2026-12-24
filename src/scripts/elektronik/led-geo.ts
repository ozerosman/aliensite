// 5 mm LED'in ölçüleri (milimetre). Model (led.model.ts) ve ışın izleyici (led-optik.ts) AYNI sayıları kullanır;
// çizilen çanak ve mercek ile hesaplanan ışık konisi böylece birbirinden ayrılmaz.
// Eksen z; z = 0 gövdenin alt yüzü (kenar halkasının tabanı). Kesit düzlemi y = 0: iki bacak, çanak ve çip bu düzlemde.
// Ölçüler tipik 5 mm (T-1¾) LED paketine yakın: gövde Ø 5,0 mm, toplam yükseklik ≈ 8,6 mm, bacak aralığı 2,54 mm.
// Çanağın ve çipin iç ölçüleri paketten pakete değişir; burada tipik bir kesit seçildi (sahnede de yazıyor).

export type UcBicimi = 'yuvarlak' | 'duz';

export const LED = {
  /** Gövde yarıçapı (Ø 5,0 mm). */
  R: 2.5,
  /** Alt kenar halkası: yarıçap, kalınlık ve katot tarafındaki düz kesiğin x konumu. */
  halka: { r: 2.9, kalinlik: 1.0, duzX: -2.4 },
  /** Silindir kısmının bittiği yükseklik; yuvarlak uçta kubbe buradan başlar (kubbe yarıçapı = R). */
  zSilindir: 6.1,
  /** Düz uçlu gövdenin tepe yüksekliği. */
  zDuz: 8.0,
  /** Epoksinin kırılma indisi (tipik 1,5 – 1,55). */
  n: 1.5,
  /** Bacaklar: x konumları (aralık 2,54 mm), kesit kenarı, gövde altındaki boyları. Anot daha uzun. */
  bacak: { anotX: 1.27, katotX: -1.27, kenar: 0.5, anotBoy: 27, katotBoy: 25 },
  /** Yansıtıcı çanak: taban ve üst kenar (yarıçap, yükseklik). Duvar 45°. */
  canak: { zTaban: 3.6, rTaban: 0.4, zUst: 4.3, rUst: 1.1, yansitma: 0.92 },
  /** Çip: 0,3 × 0,3 mm taban, 0,15 mm yükseklik; p-n birleşimi çipin üst yüzüne yakın. */
  cip: { w: 0.3, h: 0.15 },
  /** Anot ayağının (bağlantı direğinin) üst yüksekliği. */
  anotUst: 4.4,
  /** Altın telin çizimde kullanılan yarıçapı: gerçek tel ≈ 0,025 mm çaplı; görünsün diye yaklaşık 3 kat kalın. */
  telYaricap: 0.04,
} as const;

/** Çipin üstü (çanağın tabanından çip yüksekliği kadar yukarısı). */
export const cipUstZ = LED.canak.zTaban + LED.cip.h;
/** p-n birleşiminin yüksekliği: çipin üst yüzünün biraz altı (ışığın doğduğu ince katman). */
export const eklemZ = cipUstZ - 0.03;
/** Gövdenin tepe noktası. */
export const tepeZ = (uc: UcBicimi): number => (uc === 'yuvarlak' ? LED.zSilindir + LED.R : LED.zDuz);
