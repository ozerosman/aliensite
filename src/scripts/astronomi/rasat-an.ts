// RASAT SAHNESİ, hesap (v0.41.0): arka planda hangi anın göğü çizilecek, teleskop neye bakacak, kamera nereye dönecek.
// Çizim rasat-gok.ts'te. Saf fonksiyonlar; test: tests/rasat.test.ts
import * as G from './gokyuzu.ts';
import { boy, fark, konum, type GezegenId, type V3 } from './yorunge.ts';
import { ayKadiri, gezegenKadiri } from './teleskop-gece.ts';
import { cisimBul } from './cisimler.ts';

const D = Math.PI / 180;
/** Güneş bu yüksekliğin altındaysa gök karanlık sayılır (denizcilik alacakaranlığının sonu). */
export const KARANLIK = -12;

/** Şimdi karanlıksa şimdiki an; değilse bir sonraki akşamın karardığı an (`simdi: false`). */
export function anSec(ms: number, yer: G.YerK): { ms: number; simdi: boolean } {
  if (G.gunesYuk(ms, yer) <= KARANLIK) return { ms, simdi: true };
  const adim = 10 * 60e3;
  // Güneş'in alçalarak sınırı geçtiği ilk an (sabah tanı değil, akşam)
  for (let t = ms, h = G.gunesYuk(t, yer); t < ms + 2 * G.GUN; t += adim) {
    const y = G.gunesYuk(t + adim, yer);
    if (y < h && y <= KARANLIK) {
      let a = t, b = t + adim;
      for (let i = 0; i < 14; i++) { const o = (a + b) / 2; if (G.gunesYuk(o, yer) > KARANLIK) a = o; else b = o; }
      return { ms: b, simdi: false };
    }
    h = y;
  }
  return { ms, simdi: false }; // beyaz gece: karanlık yok
}

/** Havanın soldurması (kadir): ufka yakın ışık daha kalın havadan geçer. Hava kütlesi Rozenberg 1966, sönüm 0,25 kadir. */
export function havaKutlesi(yukDerece: number): number {
  const s = Math.sin(Math.max(0, yukDerece) * D);
  return 1 / (s + 0.025 * Math.exp(-11 * s));
}
export const sonum = (yukDerece: number) => 0.25 * (havaKutlesi(yukDerece) - 1);

export interface Cisim { id: string; ad: string; v: V3; kadir: number; renk: string }
const GEZ: GezegenId[] = ['merkur', 'venus', 'mars', 'jupiter', 'saturn'];

/** Ay ve çıplak gözle görünen gezegenler, ufuk eksenlerinde. `ayAydin`: Ay'ın aydınlık oranı. */
export function cisimler(ms: number, yer: G.YerK): { liste: Cisim[]; ayAydin: number; gunes: V3 } {
  const M = G.gokMatrisi(ms, yer), gunes = G.carp(M, G.gunesYonu(ms)), dunya = konum('dunya', ms);
  const ay = G.ayUfukta(ms, M), uzanim = Math.acos(Math.max(-1, Math.min(1, G.nokta(ay, gunes)))) / D, evre = 180 - uzanim;
  const liste: Cisim[] = [{ id: 'ay', ad: 'Ay', v: ay, kadir: ayKadiri(evre), renk: '#f1ede0' }];
  for (const id of GEZ) {
    const p = konum(id, ms), g = fark(p, dunya), r = boy(p), del = boy(g), R = boy(dunya);
    const i = Math.acos(Math.max(-1, Math.min(1, (r * r + del * del - R * R) / (2 * r * del)))) / D;
    liste.push({ id, ad: cisimBul(id).ad, v: G.carp(M, G.gezegenYonu(id, ms)), kadir: gezegenKadiri(id, r, del, i), renk: cisimBul(id).renk });
  }
  return { liste, ayAydin: (1 + Math.cos(evre * D)) / 2, gunes };
}

/** Teleskobun hedefi: uygun yerdeki (varsayılan: 10°–62° yükseklik) en parlak cisim; hiçbiri yoksa verilen yıldızlardan en parlağı. */
export function hedefSec(adaylar: Cisim[], yildizlar: Cisim[], uygun = (c: Cisim) => { const y = G.yukseklik(c.v); return y >= 10 && y <= 62; }): Cisim | null {
  const enParlak = (l: Cisim[]) => l.filter(uygun).sort((a, b) => a.kadir - b.kadir)[0] ?? null;
  return enParlak(adaylar) ?? enParlak(yildizlar);
}

/** Hedef ekranın sağında, istenen yatay yerde dursun diye kameranın bakacağı azimut. `xs`: stereografik yatay konum. */
export function bakisBul(v: V3, yuk: number, xs: number): number {
  const az = G.azimut(v);
  let a = 0, b = 85; // kamera hedefin ne kadar solunda
  for (let i = 0; i < 30; i++) {
    const o = (a + b) / 2, p = G.stereo(G.carp(G.kamera(az - o, yuk), v));
    if (p && p[0] < xs) a = o; else b = o;
  }
  return (az - (a + b) / 2 + 360) % 360;
}

// J2000 ekvatorundan galaksi eksenlerine: kuzey kutbu 192,859° / +27,128°, merkez 266,405° / −28,936°
const zK = G.yon(192.85948, 27.12825), xK = G.yon(266.40499, -28.93617);
const yK: V3 = [zK[1] * xK[2] - zK[2] * xK[1], zK[2] * xK[0] - zK[0] * xK[2], zK[0] * xK[1] - zK[1] * xK[0]];
/** Galaksi boylamı ve enlemi (derece, l: −180..180) */
export const galaktik = (v: V3): [number, number] => [Math.atan2(G.nokta(v, yK), G.nokta(v, xK)) / D, Math.asin(Math.max(-1, Math.min(1, G.nokta(v, zK)))) / D];
