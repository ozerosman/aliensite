// Izgarada yürüyerek eş-değer çizgi ve yüzey bulma. Saf hesap; çıktılar ızgara indeksi cinsinden
// (0..n−1), çizen taraf bunları uzaya taşır.
//
//   konturlar     : 2B ızgarada f = seviye çizgileri (karelerde yürüme, "marching squares")
//   esDegerYuzey  : 3B ızgarada f = seviye yüzeyi (dörtyüzlülerde yürüme, "marching tetrahedra")
//
// Fikir ikisinde de aynı: hücrenin köşelerinden bazıları seviyenin üstünde, bazıları altındaysa
// çizgi (yüzey) o hücreden geçiyor. Geçtiği yer, işaret değiştiren kenarlarda doğrusal ara
// değerle bulunur: f(a) ile f(b) arasında seviyeye t = (seviye − f(a)) / (f(b) − f(a)) oranında.
// Tanımsız (NaN) köşesi olan hücre atlanır.

/**
 * 2B kontur. deger[i + nu·j], (i, j) ızgara noktası. Dönüş: [u1, v1, u2, v2, ...] parça listesi.
 * Eyer durumunda (çapraz köşeler aynı tarafta) hücre ortasındaki ortalamaya bakılır.
 */
export function konturlar(deger: ArrayLike<number>, nu: number, nv: number, seviye: number): number[] {
  const cikis: number[] = [];
  const ara = (a: number, b: number) => {
    const t = (seviye - a) / (b - a);
    return Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0.5;
  };
  for (let j = 0; j < nv - 1; j++)
    for (let i = 0; i < nu - 1; i++) {
      // Köşeler saat yönünün tersine: 0 (i, j), 1 (i+1, j), 2 (i+1, j+1), 3 (i, j+1)
      const a = deger[i + nu * j];
      const b = deger[i + 1 + nu * j];
      const c = deger[i + 1 + nu * (j + 1)];
      const d = deger[i + nu * (j + 1)];
      if (!(Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(d))) continue;
      const durum = (a > seviye ? 1 : 0) | (b > seviye ? 2 : 0) | (c > seviye ? 4 : 0) | (d > seviye ? 8 : 0);
      if (durum === 0 || durum === 15) continue;
      // Kenar noktaları: alt (0-1), sağ (1-2), üst (3-2), sol (0-3)
      const kenar = (k: number): [number, number] => {
        if (k === 0) return [i + ara(a, b), j];
        if (k === 1) return [i + 1, j + ara(b, c)];
        if (k === 2) return [i + ara(d, c), j + 1];
        return [i, j + ara(a, d)];
      };
      const parca = (k1: number, k2: number) => cikis.push(...kenar(k1), ...kenar(k2));
      switch (durum) {
        case 1: case 14: parca(3, 0); break;
        case 2: case 13: parca(0, 1); break;
        case 3: case 12: parca(3, 1); break;
        case 4: case 11: parca(1, 2); break;
        case 6: case 9: parca(0, 2); break;
        case 7: case 8: parca(3, 2); break;
        case 5:
        case 10: {
          const orta = (a + b + c + d) / 4 > seviye;
          // 5: a ve c üstte. Ortası da üstteyse a ile c birleşik: iki parça b ve d'yi ayırır.
          if ((durum === 5) === orta) {
            parca(3, 2);
            parca(0, 1);
          } else {
            parca(3, 0);
            parca(1, 2);
          }
          break;
        }
      }
    }
  return cikis;
}

// Küpün 8 köşesi ve küpü ana köşegen (0–6) çevresinde bölen 6 dörtyüzlü.
const KOSE: [number, number, number][] = [
  [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0],
  [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1],
];
const DORTYUZ = [
  [0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6],
  [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6],
];

/**
 * 3B eş-değer yüzey. deger[i + n(j + n k)]. Dönüş: üçgen köşeleri [x, y, z, ...] (ızgara indeksi
 * cinsinden), her üçgen 9 sayı. Üçgenlerin yönü tutarlı: normal, değerin arttığı tarafa bakar.
 */
export function esDegerYuzey(deger: ArrayLike<number>, n: number, seviye: number): Float32Array {
  const cikis: number[] = [];
  const v = new Array<number>(8);
  const p = new Array<[number, number, number]>(8);
  const ara = (a: number, b: number): [number, number, number] => {
    const t = Math.min(1, Math.max(0, (seviye - v[a]) / (v[b] - v[a])));
    const A = p[a];
    const B = p[b];
    return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
  };
  const ucgen = (q1: number[], q2: number[], q3: number[], yukari: number[]) => {
    // Normal = (q2 − q1) × (q3 − q1); değerin arttığı yöne (yukari) bakmıyorsa sırayı çevir
    const a = [q2[0] - q1[0], q2[1] - q1[1], q2[2] - q1[2]];
    const b = [q3[0] - q1[0], q3[1] - q1[1], q3[2] - q1[2]];
    const nn = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    if (nn[0] * yukari[0] + nn[1] * yukari[1] + nn[2] * yukari[2] < 0) cikis.push(...q1, ...q3, ...q2);
    else cikis.push(...q1, ...q2, ...q3);
  };
  for (let k = 0; k < n - 1; k++)
    for (let j = 0; j < n - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        let sonlu = true;
        let ust = 0;
        for (let c = 0; c < 8; c++) {
          const [a, b, d] = KOSE[c];
          v[c] = deger[i + a + n * (j + b + n * (k + d))];
          p[c] = [i + a, j + b, k + d];
          if (!Number.isFinite(v[c])) sonlu = false;
          else if (v[c] > seviye) ust++;
        }
        if (!sonlu || ust === 0 || ust === 8) continue;
        for (const t of DORTYUZ) {
          const usttekiler = t.filter((c) => v[c] > seviye);
          const alttakiler = t.filter((c) => v[c] <= seviye);
          if (!usttekiler.length || !alttakiler.length) continue;
          // Değerin arttığı yön: üstteki köşelerin ortası − alttakilerin ortası
          const orta = (cs: number[]) => [0, 1, 2].map((e) => cs.reduce((s, c) => s + p[c][e], 0) / cs.length);
          const o1 = orta(usttekiler);
          const o2 = orta(alttakiler);
          const yukari = [o1[0] - o2[0], o1[1] - o2[1], o1[2] - o2[2]];
          if (usttekiler.length === 1 || alttakiler.length === 1) {
            const [tek, digerleri] = usttekiler.length === 1 ? [usttekiler[0], alttakiler] : [alttakiler[0], usttekiler];
            ucgen(ara(tek, digerleri[0]), ara(tek, digerleri[1]), ara(tek, digerleri[2]), yukari);
          } else {
            const [a, b] = usttekiler;
            const [c, d] = alttakiler;
            // Dörtgen: ac, ad, bd, bc sırasıyla çevrili; iki üçgene böl
            const ac = ara(a, c);
            const ad = ara(a, d);
            const bd = ara(b, d);
            const bc = ara(b, c);
            ucgen(ac, ad, bd, yukari);
            ucgen(ac, bd, bc, yukari);
          }
        }
      }
  return new Float32Array(cikis);
}
