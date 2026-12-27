// İSTASYON YAKALAMA (saf hesap). Sargı ferrit çubuğun ortasındayken endüktans en büyük; uca kaydıkça altındaki ferrit alanı daha az topluyor.
// L(u) eğrisi temsilî (gerçekte çubuğun boyuna ve malzemesine bağlı). Rezonans: f = 1/(2π√LC). Yanıt: tek ayarlı devrenin genliği.
export const AYAR = { L0: 235e-6, dusus: 0.36, C: 118e-12, Q: 55, istasyon: 1062e3 } as const;
/** u: sargının yeri, −1 ile 1 arası (0 orta) */
export const endukt = (u: number) => AYAR.L0 * (1 - AYAR.dusus * u * u);
export const frekans = (L: number, C: number = AYAR.C) => 1 / (2 * Math.PI * Math.sqrt(L * C));
/** f0'a ayarlı devrenin f'deki istasyona yanıtı, 0-1 */
export const yanit = (f: number, f0: number, Q: number = AYAR.Q) => 1 / Math.hypot(1, Q * (f / f0 - f0 / f));
export const sinyal = (u: number) => yanit(AYAR.istasyon, frekans(endukt(u)));
/** İstasyonu tam ortalayan yer (0 ile 1 arası) */
export const dogruYer = () => Math.sqrt((1 - 1 / ((2 * Math.PI * AYAR.istasyon) ** 2 * AYAR.C * AYAR.L0)) / AYAR.dusus);
