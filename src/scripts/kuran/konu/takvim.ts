// GÜNEŞ YILI VE AY YILI (saf hesap). Ay yılı 12 kavuşum ayı. Gün cinsinden.
export const GUNES_YILI = 365.24219, AY = 29.530589, AY_YILI = 12 * AY;
/** Aynı sürede kaç ay yılı geçer */
export const ayYili = (gunesYili: number) => (gunesYili * GUNES_YILI) / AY_YILI;
/** Ay takviminin öne geçtiği yıl sayısı; tamsayı olduğu anda yılbaşı mevsimleri bir kez dolaşmıştır */
export const fark = (gunesYili: number) => ayYili(gunesYili) - gunesYili;
/** Farkın k olduğu an, güneş yılı olarak (bir tur 32,6 yıl) */
export const turSonu = (k: number) => k / fark(1);
