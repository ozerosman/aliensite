// ROKET FİZİĞİ (v0.47.0): düzlemde (x yatay, z yukarı) tek gövde, değişen kütle, gimballi itki, rüzgâr ve sürükleme.
// Hiçbir DOM ya da aracın adı yok: her sayı AracTanimi'ndan gelir. Sabit adım (1 ms) ve RK4 ile ilerler.
//
// Denklemler (θ: burun +x'e doğru pozitif; δ: gimbal; ℓ: motorun kütle merkezinin altındaki uzaklığı):
//   m x'' = T sin(θ+δ) + F_x(aero)        m z'' = T cos(θ+δ) − m g + F_z(aero)
//   I θ'' = −T ℓ sin δ + τ_aero            m' = −T /(Isp g0)
// Yakıt tankın dibine çökmüş sayılır: kütle merkezi ve eylemsizlik momenti yakıtla birlikte kayar.
import type { AracTanimi, Senaryo } from './tanim.ts';
import type { RuzgarFn } from './ruzgar.ts';

export const G = 9.80665;
export const RHO = 1.2;

export const kisitla = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

export interface Kutle {
  m: number;
  /** Kuyruktan kütle merkezine uzaklık. */
  cm: number;
  I: number;
  /** Motorun kütle merkezinin altındaki kolu. */
  l: number;
}

export function kutleOzellik(a: AracTanimi, mp: number): Kutle {
  const g = a.govde;
  const y = a.yakit;
  const mk = g.kuruKutle;
  const Ik = g.kuruI ?? (mk * g.boy * g.boy) / 12 + mk * (g.boy / 2 - g.kuruKm) ** 2;
  const p = kisitla(mp, 0, y.kutle);
  const oran = y.kutle > 0 ? p / y.kutle : 0;
  const boy = y.tankBoy * oran;
  const yc = y.tankBas + boy / 2;
  const m = mk + p;
  const cm = (mk * g.kuruKm + p * yc) / m;
  const I = Ik + mk * (g.kuruKm - cm) ** 2 + (p * boy * boy) / 12 + p * (yc - cm) ** 2;
  return { m, cm, I, l: cm - a.motor.konum };
}

// ---------- motor sınırları ----------

export function itkiSiniri(a: AracTanimi): { alt: number; ust: number } {
  const T = a.motor.itkiMaks;
  return a.motor.tip === 'kisilabilir' ? { alt: a.motor.kismaAlt * T, ust: T } : { alt: T, ust: T };
}

export function egriItki(a: AracTanimi, t: number): number {
  const e = a.motor.egri;
  if (!e || e.length < 2 || t < e[0][0] || t > e[e.length - 1][0]) return 0;
  for (let i = 1; i < e.length; i++) {
    if (t <= e[i][0]) {
      const f = (t - e[i - 1][0]) / (e[i][0] - e[i - 1][0] || 1);
      return e[i - 1][1] + f * (e[i][1] - e[i - 1][1]);
    }
  }
  return 0;
}

/** İstenen itkiyi (N) motorun yapabildiğine çevirir. Kısılabilir: 0 ya da [alt, ust]. Sabit: 0 ya da en büyük. */
export function itkiIste(a: AracTanimi, Td: number): number {
  const { alt, ust } = itkiSiniri(a);
  if (a.motor.tip === 'kisilabilir') return Td < 0.5 * alt ? 0 : kisitla(Td, alt, ust);
  return Td >= 0.5 * ust ? ust : 0;
}

/** Pilotun kolu (0..1) → itki. 0 = kapalı; açıkken alt sınırdan en büyüğe doğrusal. */
export function kolItkisi(a: AracTanimi, lam: number): number {
  const { alt, ust } = itkiSiniri(a);
  if (lam <= 0) return 0;
  return a.motor.tip === 'kisilabilir' ? alt + Math.min(lam, 1) * (ust - alt) : ust;
}

/** kolItkisi'nin tersi: istenen itki için kol konumu (motor yanık kalır) */
export function kolBul(a: AracTanimi, T: number): number {
  const { alt, ust } = itkiSiniri(a);
  return ust > alt ? Math.max(1e-6, Math.min(1, (T - alt) / (ust - alt))) : 1;
}

export type AskiDurumu = 'durur' | 'fazlaGuclu' | 'yetersiz';

/** Roket havada asılı durabilir mi? En düşük itki ağırlıktan büyükse "fazlaGuclu"; en büyük itki küçükse "yetersiz". */
export function askiDurumu(a: AracTanimi, mp: number): AskiDurumu {
  const w = kutleOzellik(a, mp).m * G;
  const { alt, ust } = itkiSiniri(a);
  if (w < alt) return 'fazlaGuclu';
  if (w > ust) return 'yetersiz';
  return 'durur';
}

// ---------- durum ve türev ----------

export interface Durum {
  t: number;
  x: number;
  z: number;
  th: number;
  vx: number;
  vz: number;
  w: number;
  /** Kalan yakıt (kg). */
  mp: number;
  /** Gerçek (gecikmeli) itki, N. */
  Ta: number;
  /** Gerçek gimbal açısı, rad. */
  dl: number;
  /** Ateşlemeden beri geçen süre (eğri motor için). */
  tYanma: number;
  parasutAcik: boolean;
}

export interface Ortam {
  ruzgar: RuzgarFn;
  gecikenMotor: boolean;
}

export interface Girdi {
  /** İstenen itki (N); motor mantığı (itkiIste) kontrolcüde uygulanmış olmalı. */
  T: number;
  /** İstenen gimbal açısı (rad). */
  delta: number;
}

export interface Kuvvet {
  /** Gövde ekseni boyunca ve ona dik özgül kuvvet (ivmeölçerin okuduğu, m/s²). */
  fU: number;
  fN: number;
  ax: number;
  az: number;
}

type Y = [number, number, number, number, number, number, number, number, number];

function turev(a: AracTanimi, ort: Ortam, y: Y, Tdel: number, dKom: number, t: number, parasut: boolean, kv?: Kuvvet): Y {
  const [, z, th, vx, vz, w, mp, Ta, dl] = y;
  const km = kutleOzellik(a, mp);
  const s = Math.sin(th);
  const c = Math.cos(th);
  const Te = mp > 0 ? Math.max(Ta, 0) : 0;
  const ang = th + dl;
  let Fx = Te * Math.sin(ang);
  let Fz = Te * Math.cos(ang);
  const wx = ort.ruzgar(Math.max(z, 0), t);
  const rx = vx - wx;
  const va = rx * s + vz * c;
  const vn = rx * c - vz * s;
  const sCP = a.govde.cp - km.cm;
  const vnCp = vn + w * sCP;
  const Fa = -0.5 * RHO * a.govde.eksenCdA * Math.abs(va) * va;
  const Fn = -0.5 * RHO * a.govde.yanCdA * Math.abs(vnCp) * vnCp;
  Fx += Fa * s + Fn * c;
  Fz += Fa * c - Fn * s;
  if (parasut && a.parasut) {
    const vr = Math.hypot(rx, vz);
    Fx -= 0.5 * RHO * a.parasut.cdA * vr * rx;
    Fz -= 0.5 * RHO * a.parasut.cdA * vr * vz;
  }
  const ax = Fx / km.m;
  const az = Fz / km.m - G;
  const tork = -Te * km.l * Math.sin(dl) + sCP * Fn;
  if (kv) {
    kv.fU = (Fx * s + Fz * c) / km.m;
    kv.fN = (Fx * c - Fz * s) / km.m;
    kv.ax = ax;
    kv.az = az;
  }
  const mt = a.motor;
  const tau = ort.gecikenMotor ? mt.gecikenTau : mt.tau;
  const dTa = tau > 1e-4 ? (Tdel - Ta) / tau : 0;
  const gm = a.gimbal;
  let dDl = 0;
  if (gm) {
    const hedef = kisitla(dKom, -gm.maks, gm.maks);
    dDl = gm.tau > 1e-4 ? kisitla((hedef - dl) / gm.tau, -gm.hiz, gm.hiz) : 0;
    if ((dl >= gm.maks && dDl > 0) || (dl <= -gm.maks && dDl < 0)) dDl = 0;
  }
  return [vx, vz, w, ax, az, tork / km.I, mp > 0 ? -Te / (mt.isp * G) : 0, dTa, dDl];
}

export type SonucNedeni = 'yumusak' | 'sert' | 'egik' | 'devrildi' | 'yanal' | 'zaman' | 'kayboldu';

export interface Sonuc {
  neden: SonucNedeni;
  basari: boolean;
  /** Temas anındaki değerler. */
  vz: number;
  vx: number;
  egim: number;
  mp: number;
  x: number;
  t: number;
}

export class Ucus {
  readonly a: AracTanimi;
  readonly ort: Ortam;
  s: Durum;
  kuv: Kuvvet = { fU: 0, fN: 0, ax: 0, az: -G };
  sonuc: Sonuc | null = null;
  private kuyruk: { t: number; T: number }[] = [];
  private maxT: number;
  private zUst: number;

  constructor(a: AracTanimi, sen: Senaryo, ort: Ortam, { mp0, maxT = 90 }: { mp0?: number; maxT?: number } = {}) {
    this.a = a;
    this.ort = ort;
    this.maxT = maxT;
    this.zUst = sen.irtifa + 600;
    const km = kutleOzellik(a, mp0 ?? a.yakit.kutle);
    // Senaryodaki irtifa, ayak ucunun yerden yüksekliğidir: kütle merkezi buna göre konur.
    const z0 = sen.irtifa + (km.cm + a.govde.bacakBoy) * Math.cos(sen.egim) + a.govde.bacakAciklik * Math.abs(Math.sin(sen.egim));
    this.s = { t: 0, x: sen.konumX, z: z0, th: sen.egim, vx: sen.hizX, vz: sen.hizZ, w: 0, mp: mp0 ?? a.yakit.kutle, Ta: 0, dl: 0, tYanma: 0, parasutAcik: false };
  }

  /** Ayak ucunun yerden yüksekliği. */
  ayakYuksekligi(s: Durum = this.s): number {
    const km = kutleOzellik(this.a, s.mp);
    const g = this.a.govde;
    return s.z - (km.cm + g.bacakBoy) * Math.cos(s.th) - g.bacakAciklik * Math.abs(Math.sin(s.th));
  }

  private gecikmisKomut(): number {
    const olu = this.ort.gecikenMotor ? this.a.motor.gecikenOluZaman : this.a.motor.oluZaman;
    const hedefT = this.s.t - olu;
    let v = 0;
    const k = this.kuyruk;
    let i = 0;
    while (i < k.length && k[i].t <= hedefT) {
      v = k[i].T;
      i++;
    }
    if (i > 1) k.splice(0, i - 1);
    return v;
  }

  adim(dt: number, g: Girdi): void {
    if (this.sonuc) return;
    const s = this.s;
    const a = this.a;
    if (a.motor.tip === 'egri') {
      if (g.T > 0) s.tYanma += dt;
    }
    const Tk = a.motor.tip === 'egri' ? (g.T > 0 ? egriItki(a, s.tYanma) : 0) : g.T;
    this.kuyruk.push({ t: s.t, T: s.mp > 0 ? Tk : 0 });
    const Tdel = this.gecikmisKomut();
    if (a.inisTuru === 'parasut' && a.parasut && !s.parasutAcik && this.ayakYuksekligi() <= a.parasut.acilmaIrtifa) s.parasutAcik = true;
    const tauMotor = this.ort.gecikenMotor ? a.motor.gecikenTau : a.motor.tau;
    if (tauMotor <= 1e-4) s.Ta = Tdel;
    if (a.gimbal && a.gimbal.tau <= 1e-4) s.dl = kisitla(g.delta, -a.gimbal.maks, a.gimbal.maks);
    const y0: Y = [s.x, s.z, s.th, s.vx, s.vz, s.w, s.mp, s.Ta, s.dl];
    const f = (y: Y, t: number, kv?: Kuvvet) => turev(a, this.ort, y, Tdel, g.delta, t, s.parasutAcik, kv);
    const ekle = (y: Y, d: Y, h: number): Y => y.map((v, i) => v + h * d[i]) as Y;
    const k1 = f(y0, s.t, this.kuv);
    const k2 = f(ekle(y0, k1, dt / 2), s.t + dt / 2);
    const k3 = f(ekle(y0, k2, dt / 2), s.t + dt / 2);
    const k4 = f(ekle(y0, k3, dt), s.t + dt);
    const y1 = y0.map((v, i) => v + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])) as Y;
    if (y1[6] < 0) y1[6] = 0;
    [s.x, s.z, s.th, s.vx, s.vz, s.w, s.mp, s.Ta, s.dl] = y1;
    s.t += dt;
    if (this.ayakYuksekligi() <= 0 && s.vz < 0) this.bitir();
    else if (s.t >= this.maxT) this.sonuc = this.ozet('zaman');
    else if (this.ayakYuksekligi() > this.zUst || Math.abs(s.x) > 800) this.sonuc = this.ozet('kayboldu');
  }

  private bitir(): void {
    const s = this.s;
    const l = this.a.inis;
    const dik = -s.vz;
    let neden: SonucNedeni;
    if (Math.abs(s.th) > Math.PI / 2) neden = 'devrildi';
    else if (dik > l.maxDikey) neden = 'sert';
    else if (Math.abs(s.th) > l.maxEgim) neden = 'egik';
    else if (Math.abs(s.vx) > l.maxYatay) neden = 'yanal';
    else neden = 'yumusak';
    this.sonuc = this.ozet(neden);
  }

  private ozet(neden: SonucNedeni): Sonuc {
    const s = this.s;
    return { neden, basari: neden === 'yumusak', vz: s.vz, vx: s.vx, egim: s.th, mp: s.mp, x: s.x, t: s.t };
  }
}

/** Terminal hız (paraşüt ya da eksen sürüklemesi): v = sqrt(2 m g /(ρ Cd A)). */
export function sonHiz(m: number, cdA: number): number {
  return Math.sqrt((2 * m * G) / (RHO * cdA));
}
