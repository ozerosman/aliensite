// Galaksiler çarpışınca: kısıtlı üç cisim (Toomre ve Toomre 1972 yöntemi).
// İki çekirdek analitik Kepler yörüngesinde gider; disk yıldızları ve gaz kütlesiz deneme parçacıklarıdır,
// yalnız iki çekirdeğin (yumuşatılmış) çekimini hisseder. Yıldızlar birbirini çekmez, çekirdekleri de yavaşlatmaz.
// Zaman adımı sıçrayan kurbağa (KDK) olduğundan adım geri alınabilir: dt'yi eksi yaparsak başlangıç durumuna döneriz.
import { G, MYR_BIRIM, konumHiz, zamanAcidan, acidanUzaklik, cekirdekler, eksantriklikHizdan, donem, type Yorunge } from './ikicisim.ts';
import { rastgele, normal } from './rastgele.ts';
import { yapiskanAdim, type GazAyar } from './gaz.ts';

const DER = Math.PI / 180;

export interface KisitliAyar {
  /** Birinci galaksinin kütlesi, M☉. */
  m1: number;
  /** Kütle oranı q = m2 / m1. */
  q: number;
  /** Yakın nokta uzaklığı (ıskalama), kpc. */
  rp: number;
  /** Yaklaşma hızı çarpanı: başlangıç uzaklığında kaçış hızının katı (1 = parabol). */
  f: number;
  /** Başlangıç uzaklığı, kpc. */
  r0: number;
  /** Disk eğimleri i1, i2 (derece): diskin dönme ekseni ile yörünge ekseni arasındaki açı. i > 90 ters yönde döner. */
  egim: [number, number];
  /** Düğüm çizgisinin yakın nokta yönüne göre açısı ω1, ω2 (derece). */
  dugum: [number, number];
  /** Birinci diskin dış yarıçapı, kpc (ikincisi kütle oranının kareköküyle ölçeklenir). */
  yaricap: number;
  /** Birinci galaksideki yıldız parçacığı sayısı (ikincisi q ile ölçeklenir, en az 1500). */
  n1: number;
  /** Her galaksideki gaz parçacığı sayısı (0 = gaz yok). */
  ng: number;
  /** Yakın noktadan sonra benzetilecek süre, Myr. */
  sonra: number;
  /** Saklanacak kare sayısı. */
  kare: number;
  tohum: number;
  /** Çekim yumuşatması, kpc. */
  eps: number;
  /** Adım, Myr. */
  dt: number;
  gaz?: GazAyar;
}

export const VARSAYILAN: KisitliAyar = {
  m1: 1e11, q: 1, rp: 10, f: 1, r0: 60, egim: [45, 70], dugum: [0, 40], yaricap: 15,
  n1: 6000, ng: 2000, sonra: 1200, kare: 150, tohum: 7, eps: 0.6, dt: 0.5,
  gaz: { h: 1.2, beta: 0.7 },
};

/** Diskin kendi düzleminden (z = dönme ekseni) yörünge çerçevesine dönüşüm: R = Rz(ω) · Rx(i). */
export function diskDonusumu(egimDeg: number, dugumDeg: number): number[] {
  const ci = Math.cos(egimDeg * DER), si = Math.sin(egimDeg * DER), cw = Math.cos(dugumDeg * DER), sw = Math.sin(dugumDeg * DER);
  // Rx(i) = [[1,0,0],[0,ci,-si],[0,si,ci]], Rz(w) = [[cw,-sw,0],[sw,cw,0],[0,0,1]]
  return [cw, -sw * ci, sw * si, sw, cw * ci, -cw * si, 0, si, ci];
}

export const uygula = (R: number[], x: number, y: number, z: number): [number, number, number] =>
  [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z];

/** Sürükleyici düzlemde tüm yönlerde aynı disk dönüş yönünü çevirir: aynı düzlem, ters dönme. */
export function ters(a: Pick<KisitliAyar, 'egim' | 'dugum'>): Pick<KisitliAyar, 'egim' | 'dugum'> {
  return { egim: [180 - a.egim[0], 180 - a.egim[1]], dugum: [(a.dugum[0] + 180) % 360, (a.dugum[1] + 180) % 360] };
}

export function yorungeOf(a: KisitliAyar): Yorunge {
  const gm = G * a.m1 * (1 + a.q);
  return { e: eksantriklikHizdan(a.f, a.rp, a.r0), rp: a.rp, gm };
}

export class Kisitli {
  readonly a: KisitliAyar;
  readonly y: Yorunge;
  readonly m1: number; readonly m2: number;
  readonly n: number; readonly nYildiz: number; readonly nGaz: number;
  /** Parçacık sırası: [galaksi 1 yıldız | galaksi 2 yıldız | galaksi 1 gaz | galaksi 2 gaz]. */
  readonly x: Float64Array; readonly v: Float64Array;
  /** Parçacığın galaksisi (0 ya da 1). */
  readonly galaksi: Uint8Array;
  /** Başlangıç yarıçapı / dış yarıçap, 0–1: rengi ve kuyruğun nereden geldiğini göstermek için. */
  readonly halka: Float32Array;
  /** Zaman, kpc/(km/s) birimiyle (yakın nokta = 0). */
  t = 0;
  readonly tBas: number; readonly tSon: number;
  /** Kareler (konumlar, yalnız saklanan sayı kadar), her biri 3 n sayı. */
  readonly kareler: Float32Array[] = [];
  readonly zamanlar: number[] = [];
  /** Gaz için, her karede "karşı galaksiden gelen gaz sayısı" (sıkışma). */
  readonly sikisma: Uint8Array[] = [];
  /** Gazdan kaybolan kinetik enerjinin toplamı (≥ 0). */
  gazKayip = 0;
  private adimToplam: number; private adimYapilan = 0; private adimBasinaKare: number;
  private dt: number;
  private gazIdx: number[] = [];
  private gazKonum: Float64Array; private gazHiz: Float64Array; private gazGal: Uint8Array;

  constructor(a: KisitliAyar) {
    this.a = a;
    this.y = yorungeOf(a);
    this.m1 = a.m1; this.m2 = a.m1 * a.q;
    const n2 = Math.max(1500, Math.round(a.n1 * a.q));
    this.nYildiz = a.n1 + n2;
    this.nGaz = a.ng > 0 ? Math.round(a.ng * (1 + Math.min(1, a.q))) : 0;
    const ng1 = a.ng, ng2 = this.nGaz ? this.nGaz - ng1 : 0;
    this.n = this.nYildiz + this.nGaz;
    this.x = new Float64Array(3 * this.n); this.v = new Float64Array(3 * this.n);
    this.galaksi = new Uint8Array(this.n); this.halka = new Float32Array(this.n);

    // Başlangıç ve bitiş zamanı
    const y = this.y;
    const rBas = y.e < 1 ? Math.min(a.r0, 0.98 * (y.rp * (1 + y.e)) / (1 - y.e)) : a.r0;
    this.tBas = zamanAcidan(y, acidanUzaklik(y, rBas));
    this.tSon = a.sonra / MYR_BIRIM;
    const toplamAdim = Math.max(a.kare - 1, Math.round(((this.tSon - this.tBas) * MYR_BIRIM) / a.dt));
    this.adimBasinaKare = Math.max(1, Math.round(toplamAdim / (a.kare - 1)));
    this.adimToplam = this.adimBasinaKare * (a.kare - 1);
    this.dt = (this.tSon - this.tBas) / this.adimToplam;
    this.t = this.tBas;

    const { c1, c2 } = this.cekirdekKonum(this.tBas);
    const { v: rv } = konumHiz(y, this.tBas);
    const M = this.m1 + this.m2;
    const cv1: [number, number] = [(-this.m2 / M) * rv[0], (-this.m2 / M) * rv[1]];
    const cv2: [number, number] = [(this.m1 / M) * rv[0], (this.m1 / M) * rv[1]];

    const R1 = this.a.yaricap, R2 = this.a.yaricap * Math.sqrt(a.q);
    let i0 = 0;
    const diskKur = (adet: number, g: 0 | 1, m: number, R: number, c: number[], cv: number[], seed: number) => {
      const rnd = rastgele(seed);
      const Rm = diskDonusumu(this.a.egim[g], this.a.dugum[g]);
      for (let k = 0; k < adet; k++) {
        const i = i0 + k;
        const u = rnd();
        const r = R * (0.03 + 0.97 * Math.pow(u, 0.65));
        const th = 2 * Math.PI * rnd();
        const z = 0.01 * R * normal(rnd);
        const vc = Math.sqrt((G * m * r * r) / Math.pow(r * r + this.a.eps * this.a.eps, 1.5));
        const sd = 0.04 * vc;
        const vx = -vc * Math.sin(th) + sd * normal(rnd), vy = vc * Math.cos(th) + sd * normal(rnd), vz = sd * normal(rnd);
        const p = uygula(Rm, r * Math.cos(th), r * Math.sin(th), z), w = uygula(Rm, vx, vy, vz);
        this.x[3 * i] = c[0] + p[0]; this.x[3 * i + 1] = c[1] + p[1]; this.x[3 * i + 2] = p[2];
        this.v[3 * i] = cv[0] + w[0]; this.v[3 * i + 1] = cv[1] + w[1]; this.v[3 * i + 2] = w[2];
        this.galaksi[i] = g; this.halka[i] = r / R;
      }
      i0 += adet;
    };
    diskKur(a.n1, 0, this.m1, R1, c1, cv1, a.tohum * 2 + 1);
    diskKur(n2, 1, this.m2, R2, c2, cv2, a.tohum * 2 + 2);
    if (this.nGaz) {
      diskKur(ng1, 0, this.m1, R1, c1, cv1, a.tohum * 2 + 101);
      diskKur(ng2, 1, this.m2, R2, c2, cv2, a.tohum * 2 + 102);
      for (let i = this.nYildiz; i < this.n; i++) this.gazIdx.push(i);
    }
    this.gazKonum = new Float64Array(3 * this.nGaz); this.gazHiz = new Float64Array(3 * this.nGaz); this.gazGal = new Uint8Array(this.nGaz);
    for (let k = 0; k < this.nGaz; k++) this.gazGal[k] = this.galaksi[this.nYildiz + k];
    this.kaydet();
  }

  /** Çekirdeklerin kütle merkezi çerçevesindeki konumu (t = yakın noktadan beri geçen zaman). */
  cekirdekKonum(t: number): { c1: [number, number, number]; c2: [number, number, number] } {
    const { r } = konumHiz(this.y, t);
    const { c1, c2 } = cekirdekler(r, this.m1, this.m2);
    return { c1: [c1[0], c1[1], 0], c2: [c2[0], c2[1], 0] };
  }

  private ivme(t: number, out: Float64Array) {
    const { c1, c2 } = this.cekirdekKonum(t);
    const e2 = this.a.eps * this.a.eps, k1 = G * this.m1, k2 = G * this.m2;
    const x = this.x;
    for (let i = 0; i < this.n; i++) {
      const px = x[3 * i], py = x[3 * i + 1], pz = x[3 * i + 2];
      let dx = px - c1[0], dy = py - c1[1], dz = pz - c1[2];
      let s = dx * dx + dy * dy + dz * dz + e2;
      let w = k1 / (s * Math.sqrt(s));
      let ax = -w * dx, ay = -w * dy, az = -w * dz;
      dx = px - c2[0]; dy = py - c2[1]; dz = pz - c2[2];
      s = dx * dx + dy * dy + dz * dz + e2;
      w = k2 / (s * Math.sqrt(s));
      out[3 * i] = ax - w * dx; out[3 * i + 1] = ay - w * dy; out[3 * i + 2] = az - w * dz;
    }
  }

  private acc = new Float64Array(0);
  /** Tek KDK adımı; dt eksi olabilir (geri alma). */
  adim(dt: number) {
    if (this.acc.length !== 3 * this.n) this.acc = new Float64Array(3 * this.n);
    const a = this.acc, v = this.v, x = this.x, n3 = 3 * this.n;
    this.ivme(this.t, a);
    for (let i = 0; i < n3; i++) v[i] += 0.5 * dt * a[i];
    for (let i = 0; i < n3; i++) x[i] += dt * v[i];
    this.t += dt;
    this.ivme(this.t, a);
    for (let i = 0; i < n3; i++) v[i] += 0.5 * dt * a[i];
  }

  private gazUygula(): Uint8Array | null {
    if (!this.nGaz || !this.a.gaz) return null;
    const o = this.nYildiz;
    for (let k = 0; k < 3 * this.nGaz; k++) { this.gazKonum[k] = this.x[3 * o + k]; this.gazHiz[k] = this.v[3 * o + k]; }
    const s = yapiskanAdim(this.gazKonum, this.gazHiz, this.gazGal, this.a.gaz);
    for (let k = 0; k < 3 * this.nGaz; k++) this.v[3 * o + k] = this.gazHiz[k];
    this.gazKayip += s.kayip;
    return s.karsi;
  }

  private kaydet(karsi?: Uint8Array | null) {
    const f = new Float32Array(3 * this.n);
    for (let i = 0; i < 3 * this.n; i++) f[i] = this.x[i];
    this.kareler.push(f); this.zamanlar.push(this.t);
    this.sikisma.push(karsi ?? new Uint8Array(this.nGaz));
  }

  get bitti() { return this.adimYapilan >= this.adimToplam; }
  get ilerleme() { return this.adimYapilan / this.adimToplam; }

  /** En çok `n` adım ilerler; bittiyse true döner. Gaz her 4 adımda bir yapışkan adımına girer. */
  ilerle(n: number): boolean {
    for (let k = 0; k < n && !this.bitti; k++) {
      this.adim(this.dt);
      this.adimYapilan++;
      let karsi: Uint8Array | null = null;
      if (this.nGaz && this.adimYapilan % 4 === 0) karsi = this.gazUygula();
      if (this.adimYapilan % this.adimBasinaKare === 0) {
        this.kaydet(karsi ?? this.sikisma[this.sikisma.length - 1]);
      }
    }
    return this.bitti;
  }

  /** t anındaki (yakın noktadan beri, Myr) kare: saklanan iki kare arasında doğrusal ara değer. Zamanın saf bir işlevidir. */
  konumlar(tMyr: number, hedef?: Float32Array): Float32Array {
    const ts = tMyr / MYR_BIRIM;
    const z = this.zamanlar;
    const out = hedef ?? new Float32Array(3 * this.n);
    const kk = this.kareler.length;
    if (kk === 1 || ts <= z[0]) { out.set(this.kareler[0]); return out; }
    if (ts >= z[kk - 1]) { out.set(this.kareler[kk - 1]); return out; }
    const aralik = (z[kk - 1] - z[0]) / (kk - 1);
    const j = Math.min(kk - 2, Math.floor((ts - z[0]) / aralik));
    const u = (ts - z[j]) / (z[j + 1] - z[j]);
    const A = this.kareler[j], B = this.kareler[j + 1];
    for (let i = 0; i < out.length; i++) out[i] = A[i] + u * (B[i] - A[i]);
    return out;
  }

  /** Zaman çubuğunun uçları, yakın noktaya göre Myr. */
  get aralikMyr(): [number, number] { return [this.tBas * MYR_BIRIM, this.tSon * MYR_BIRIM]; }

  /** Son karedeki çerçevede parçacıkların toplam kütle merkezi (yalnız yıldızlar), kpc. */
  periyot(): number { return donem(this.y) * MYR_BIRIM; }
}

export function kisitliCalistir(a: KisitliAyar): Kisitli {
  const s = new Kisitli(a);
  while (!s.ilerle(2000)) { /* devam */ }
  return s;
}
