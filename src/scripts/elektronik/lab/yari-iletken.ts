// MASADAKİ TRANSİSTÖR, MOSFET, LDR VE NTC (v0.82.0). Saf hesap: parça → çözücü elemanları, okunan akımlar, durum cümlesi.
// Bacak sırası düz yüz sana dönükken soldan sağa: 2N3904/2N3906 E-B-C, 2N7000 S-G-D, BS250P S-G-D (Diodes Inc., E-Line).
import { BS250, N3904, N3906, N7000, type BjtParca, type MosParca } from '../transistor-fizik.ts';
import { ldrDirenci } from '../sensor/isik.ts';
import { TERMISTOR, direnc as ntcDirenci } from '../sensor/termistor.ts';
import type { Eleman, Tani } from './cozucu.ts';
import { adP, degerYaz, type Iz, type Masa, type Parca } from './devre.ts';

export const BJT: Record<string, BjtParca> = { '2N3904': N3904, '2N3906': N3906 };
export const MOS: Record<string, MosParca> = { '2N7000': N7000, BS250P: BS250 };
export const bjt = (p: Parca) => BJT[p.renk ?? ''] ?? N3904;
export const mos = (p: Parca) => MOS[p.renk ?? ''] ?? N7000;
export const ucBacakli = (tur: string) => tur === 'POT' || tur === 'SW' || tur === 'Q' || tur === 'M';
export const bacakHarf = (tur: string): string[] => (tur === 'Q' ? ['E', 'B', 'C'] : ['S', 'G', 'D']);
/** Sürgü 0…1 → aydınlık 0,1…10 000 lx (logaritmik) ve sıcaklık −10…100 °C */
export const isikLx = (poz = 0.6) => Math.pow(10, -1 + 5 * poz);
export const sicaklikC = (poz = 0.32) => -10 + 110 * poz;
export const isikYaz = (lx: number) => `${lx < 1 ? lx.toFixed(1).replace('.', ',') : Math.round(lx)} lx`;
export const isikNe = (lx: number) => (lx < 1 ? 'gece' : lx < 20 ? 'loş' : lx < 200 ? 'oda' : lx < 2000 ? 'aydınlık oda' : 'gölge, açık hava');
export const direncOku = (p: Parca) => (p.tur === 'LDR' ? ldrDirenci(isikLx(p.poz)) : ntcDirenci(TERMISTOR.sifirC + sicaklikC(p.poz)));

/** Parçanın çözücü elemanları. b: bacakların düğümleri; yeni(): gizli bir düğüm açar. İlk eleman ana akımı, ikincisi taban akımını taşır. */
export function yariIletken(p: Parca, b: number[], yeni: () => number): Eleman[] {
  if (p.tur === 'LDR' || p.tur === 'NTC') return [{ t: 'R', a: b[0], b: b[1], r: direncOku(p) }];
  if (p.tur === 'Q') {
    const q = bjt(p), ic = yeni(); // 10 Ω: tabanın gövde direnci (kabul); akımı taban akımını verir
    return [{ t: 'Q', a: b[2], b: b[0], g: ic, pol: q.kutup === 'npn' ? 1 : -1, is: q.Is, bf: q.betaF, br: q.betaR, ikf: q.IKF, va: q.VA }, { t: 'R', a: b[1], b: ic, r: 10 }];
  }
  if (p.tur === 'M') {
    const q = mos(p), n = q.kutup === 'n'; // gövde diyodu: N kanalda kaynaktan savağa bakar
    return [{ t: 'M', a: b[2], b: b[0], g: b[1], pol: n ? 1 : -1, vth: q.Vth, k0: q.k0, theta: q.theta, lambda: q.lambda, n: q.n }, { t: 'D', a: n ? b[0] : b[2], b: n ? b[2] : b[0], is: 1e-13, n: 1, rs: 0.5 }];
  }
  return [];
}

export interface TransistorDurum { ana: number; taban: number; v: number; guc: number; hal: 'kapali' | 'yari' | 'acik' | 'ters'; cumle: string }
const akim = (i: number) => degerYaz(Math.abs(i) < 1e-3 ? Math.round(i * 1e7) / 1e7 : Math.round(i * 1e4) / 1e4, 'A');

export function transistorDurumlari(m: Masa, iz: Iz): Map<string, TransistorDurum> {
  const o = new Map<string, TransistorDurum>(), K = iz.kurulum, N = iz.kareler.length;
  if (!N) return o;
  for (const p of m.parcalar) {
    if (p.tur !== 'Q' && p.tur !== 'M') continue;
    const el = K.parcaEl.get(p.id), d = p.bacak.map((x) => K.dugum(x)); if (!el || d.some((x) => x === undefined)) continue;
    const s = p.tur === 'Q' ? (bjt(p).kutup === 'npn' ? 1 : -1) : mos(p).kutup === 'n' ? 1 : -1;
    let ana = 0, taban = 0, v = 0, guc = 0;
    for (const k of iz.kareler) {
      const i = s * k.akim[el[0]], ib = p.tur === 'Q' ? s * k.akim[el[1]] : 0, vv = s * (k.v[d[2]!] - k.v[d[0]!]), vg = s * (k.v[d[1]!] - k.v[d[0]!]);
      ana += i / N; taban += ib / N; v += vv / N; guc += (i * vv + ib * vg) / N;
    }
    const q = p.tur === 'Q', hal = v < -0.3 ? 'ters' : ana < 2e-5 ? 'kapali' : v < 0.35 ? 'acik' : 'yari';
    const cumle = hal === 'ters' ? `Bu yönde çalışmaz: ${q ? 'C ile E' : 'D ile S'} arasındaki gerilim ters.`
      : hal === 'kapali' ? (q ? 'Kapalı: tabana akım girmiyor.' : 'Kapalı: kapıda onu açacak gerilim yok.')
      : hal === 'acik' ? (q ? `Sonuna kadar açık: tabandaki ${akim(taban)}, ${akim(ana)} geçiriyor.` : `Açık: ${akim(ana)} geçiyor, kapıya akım girmiyor.`)
      : q ? `Yarı açık: tabandaki ${akim(taban)}, ${Math.round(ana / Math.max(taban, 1e-12))} katını geçiriyor (${akim(ana)}).` : `Yarı açık: ${akim(ana)} geçiyor.`;
    o.set(p.id, { ana, taban, v, guc, hal, cumle });
  }
  return o;
}

export function transistorTanilari(m: Masa, durum: Map<string, TransistorDurum>, bagliMi: (d: string) => boolean): Tani[] {
  const o: Tani[] = [];
  for (const p of m.parcalar) {
    if (p.tur !== 'Q' && p.tur !== 'M') continue;
    const d = durum.get(p.id), sinir = p.tur === 'Q' ? { i: bjt(p).ICmax, w: bjt(p).Pd } : { i: mos(p).IDmax, w: mos(p).Pd };
    if (p.tur === 'M' && !bagliMi(p.bacak[1])) o.push({ tur: 'uyari', metin: `${adP(p)}: kapısı (G) boşta. Gerçek parça böyle rastgele açılıp kapanır; kapıyı 10 kΩ gibi bir dirençle S'ye bağla.` });
    if (!d) continue;
    if (d.guc > sinir.w) o.push({ tur: 'uyari', metin: `${adP(p)}: ${degerYaz(Math.round(d.guc * 100) / 100, 'W')} ısıya dönüyor, sınırı ${degerYaz(sinir.w, 'W')}. Gerçek parça yanar.` });
    else if (d.ana > sinir.i) o.push({ tur: 'uyari', metin: `${adP(p)}: ${akim(d.ana)} geçiyor, sınırı ${degerYaz(sinir.i, 'A')}. Yüke seri direnç koy.` });
  }
  return o;
}
