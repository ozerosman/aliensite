// Michelson girişimölçerinin halkaları, hesap (v0.42.0). Çizim fizik-girisim.ts'te; test: tests/fizik-girisim.test.ts
export const NM_PIKSEL = 0.6;
/** Görünen alandaki halka sayısı. Gerçekte kol farkına ve merceğe bağlı; burada gösterim için seçildi. */
export const HALKA = 5;
/** Merkeze uzaklığı u (0..1, kenarda 1) olan noktada ışık (0..1). Yol farkı 2d·cosθ; küçük açıda faz u² ile azalır. */
export const siddet = (u: number, dNm: number, nm: number) => Math.cos(Math.PI * ((2 * dNm) / nm - HALKA * u * u)) ** 2;
export const halkaSayisi = (dNm: number, nm: number) => (2 * dNm) / nm;
