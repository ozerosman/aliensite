// GİZA rampa yolları (saf geometri, testli): taşın tırmanacağı orta çizgi. Üç.js'siz.
// Yerel çerçeve: x doğu, y kuzey, z yukarı (piramidin tabanından, m); orijin piramidin merkezi.
import type { RampaTur } from './giza-geo.ts';

const RAD = Math.PI / 180;
export type P3 = [number, number, number];
export interface YolGirdi { tur: RampaTur; H: number; taban: number; alfaDeg: number; n: number; w: number; /** rampanın geldiği yön: 0 = doğu, 1 = kuzey, 2 = batı, 3 = güney (dolananda başlangıç yüzü) */ yon: number }
export interface Yol { nokta: P3[]; uzunluk: number; zSon: number; /** dolananda kaç tam tur */ tur: number }

const yonAcisi = (k: number) => (k * Math.PI) / 2;

/** Orta çizgi: düz ve Hatnub tipinde tek doğru; dolananda yüzü çevreleyen sarmal; içte içeri çekilmiş sarmal. */
export function rampaYolu(g: YolGirdi, adimM = 2): Yol {
  const tanA = Math.tan(g.alfaDeg * RAD);
  const nokta: P3[] = [];
  if (g.tur === 'duz' || g.tur === 'hatnub') {
    const Lh = g.n * g.H;
    const a = yonAcisi(g.yon), c = Math.cos(a), s = Math.sin(a);
    const adet = Math.max(2, Math.ceil(Lh / adimM));
    for (let i = 0; i <= adet; i++) { const sh = (Lh * i) / adet; const r = Lh - sh; nokta.push([c * r, s * r, sh / g.n]); }
    return { nokta, uzunluk: Lh * Math.sqrt(1 + 1 / (g.n * g.n)), zSon: g.H, tur: 0 };
  }
  // sarmal: z yüksekliğinde kare yarı kenar hs(z); orta çizgi yüzden dışarıda (dolanan) ya da içeride (iç)
  const kayma = g.tur === 'dolanan' ? g.w / 2 : -(g.w / 2 + 4);
  const hs = (z: number) => g.taban / 2 - z / tanA + kayma;
  let fi = 0.125 + g.yon * 0.25; // çevre kesri: seçilen yüzün ortası
  let z = 0, uz = 0;
  const dz = adimM / g.n;
  let onceki: P3 | null = null;
  const nok = (f: number, h: number): P3 => {
    const t = (((f % 1) + 1) % 1) * 4, k = Math.floor(t), u = t - k;
    const e = (u * 2 - 1) * h;
    switch (k) { case 0: return [h, e, 0]; case 1: return [-e, h, 0]; case 2: return [-h, -e, 0]; default: return [e, -h, 0]; }
  };
  while (z <= g.H + 1e-9) {
    const h = hs(z);
    if (h < 6) break;
    const p = nok(fi, h); p[2] = z;
    nokta.push(p);
    if (onceki) uz += Math.hypot(p[0] - onceki[0], p[1] - onceki[1], p[2] - onceki[2]);
    onceki = p;
    fi += (g.n * dz) / (8 * h);
    z += dz;
  }
  return { nokta, uzunluk: uz, zSon: z - dz, tur: (fi - (0.125 + g.yon * 0.25)) };
}

/** Yol üzerinde s (m, yay uzunluğu) konumundaki nokta ve birim teğet. */
export function yolNokta(y: Yol, s: number): { p: P3; t: P3 } {
  const n = y.nokta;
  let acc = 0;
  for (let i = 1; i < n.length; i++) {
    const d = Math.hypot(n[i][0] - n[i - 1][0], n[i][1] - n[i - 1][1], n[i][2] - n[i - 1][2]);
    if (acc + d >= s || i === n.length - 1) {
      const u = d ? Math.max(0, Math.min(1, (s - acc) / d)) : 0;
      const a = n[i - 1], b = n[i];
      return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], t: d ? [(b[0] - a[0]) / d, (b[1] - a[1]) / d, (b[2] - a[2]) / d] : [1, 0, 0] };
    }
    acc += d;
  }
  return { p: n[0], t: [1, 0, 0] };
}

/** Platoda, piramidin yüzünden (taban/2) dışarı doğru, zemin Hufu tabanının `dusus` m altına inene kadar uzaklık (m). yuk: (e, n) → yükseklik. */
export function platoUzunlugu(yuk: (e: number, n: number) => number, zTaban: number, taban: number, yon: number, dusus = 10, adim = 10, enFazla = 4000) {
  const a = yonAcisi(yon), c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
  for (let r = taban / 2; r < enFazla; r += adim) if (yuk(c * r, s * r) < zTaban - dusus) return r - taban / 2;
  return enFazla;
}

/** Bir yol boyunca (nokta dizisi, e,n,z) en dik eğim (yükselme/yatay), pencere uzunluğu `pen` m. */
export function enDikEgim(nokta: { x: number; y: number; z: number }[], pen = 100) {
  let en = 0;
  for (let i = 0; i < nokta.length; i++) {
    for (let j = i + 1; j < nokta.length; j++) {
      const yat = Math.hypot(nokta[j].x - nokta[i].x, nokta[j].y - nokta[i].y);
      if (yat < pen) continue;
      en = Math.max(en, Math.abs(nokta[j].z - nokta[i].z) / yat);
      break;
    }
  }
  return en;
}
