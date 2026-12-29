// LABORATUVAR ÇÖZÜCÜSÜ (v0.38.0). Saf hesap; DOM ve Three yok.
//
// Yöntem: değiştirilmiş düğüm analizi (MNA). Her düğümün gerilimi bilinmeyen; elemanlar iletkenlik ve akım kaynağı olarak
// "yazılır" (stamp). Kondansatör ve bobin zaman adımında eşdeğer devreye çevrilir (yamuk kuralı; süreksizlik anında geri Euler),
// diyot ve LED Newton–Raphson ile çözülür (gerilim sınırlamalı). Kaynakların hepsinin sonlu iç direnci var:
// kısa devre bile tekil bir denklem değil, "şu kadar akım çeker" sonucu verir.
//
// Düğüm 0 = referans (toprak). Akım yönü: elemanın a ucundan b ucuna.

export type Tur = 'hata' | 'uyari' | 'bilgi';
export interface Tani { tur: Tur; metin: string }

export type Eleman =
  | { t: 'R'; a: number; b: number; r: number }
  | { t: 'C'; a: number; b: number; c: number; v0?: number }
  /** rs: sargının doğru akım direnci (varsa gizli bir düğümle seriye eklenir). */
  | { t: 'L'; a: number; b: number; l: number; rs?: number }
  /** a = anot, b = katot. is: doyma akımı, n: idealite, rs: gövde direnci; bv/ibv/nbv: Zener ters kırılma. */
  | { t: 'D'; a: number; b: number; is: number; n: number; rs?: number; bv?: number; ibv?: number; nbv?: number }
  /** a = artı uç. f(t): açık devre gerilimi; rs: iç direnç; ilim: akım sınırı (CV/CC kaynağı). kenar(t): sonraki süreksizlik anı. */
  | { t: 'V'; a: number; b: number; f: (t: number) => number; rs: number; ilim?: number; kenar?: (t: number) => number }
  | { t: 'S'; a: number; b: number; kapali: boolean }
  /** Röle kontağı. bobin: girdi listesindeki bobinin indeksi; cek/birak: akım eşikleri (A); kapaliyken: true NO, false NC. */
  | { t: 'K'; a: number; b: number; bobin: number; cek: number; birak: number; kapaliyken: boolean }
  /** 555 zamanlayıcı. a = Vcc, b = GND; bölücü 3 × 5 kΩ, boşaltma 18,75 Ω, çıkış (Vcc−1,4 V, 3 Ω / 19 Ω) ve harcama (1,875 kΩ) doğrusal kabul. */
  | { t: 'T'; a: number; b: number; tetik: number; esik: number; cont: number; reset: number; cikis: number; bos: number }
  /** Transistör. a = kolektör, b = emiter, g = taban; pol −1: PNP. Ebers–Moll, Early ve yüksek akımda düşen kazanç (transistor-fizik.ts ile aynı). */
  | { t: 'Q'; a: number; b: number; g: number; pol: 1 | -1; is: number; bf: number; br: number; ikf: number; va: number }
  /** MOSFET. a = savak, b = kaynak, g = kapı; pol −1: P kanal. Kapıdan akım geçmez. */
  | { t: 'M'; a: number; b: number; g: number; pol: 1 | -1; vth: number; k0: number; theta: number; lambda: number; n: number };

export interface Devre { n: number; el: Eleman[] }
export interface Olay { t: number; el: number; hal: boolean }

export const VT = 0.025852;
const GMIN = 1e-12;
/** Kapalı transistörün kaçağı (kabul): 9 V'ta 9 nA. Datasheet üst sınırları 50 nA – 1 µA. */
const KACAK = 1e-9;

/** Transistörün akımları ve türevleri (büyüklük cinsinden): x = VBE, y = VBC. */
function bjtNokta(e: Extract<Eleman, { t: 'Q' }>, x: number, y: number) {
  const eF = Math.exp(Math.min(x / VT, 80)), eR = Math.exp(Math.min(y / VT, 80)), iF = e.is * (eF - 1), iR = e.is * (eR - 1), gF = (e.is * eF) / VT, gR = (e.is * eR) / VT;
  const v = x - y, er = v > 0 ? 1 + v / e.va : 1, de = v > 0 ? 1 / e.va : 0, h = iF > 0 ? iF / e.ikf : 0;
  return { ib: (iF / e.bf) * (1 + h) + iR / e.br, ic: (iF - iR) * er - iR / e.br, bx: (gF / e.bf) * (1 + 2 * h), by: gR / e.br, cx: gF * er + (iF - iR) * de, cy: -gR * er - (iF - iR) * de - gR / e.br };
}
/** MOSFET akımı ve türevleri: x = VGS, y = VDS ≥ 0. */
function mosNokta(e: Extract<Eleman, { t: 'M' }>, x: number, y: number) {
  const s = 2 * e.n * VT, u = (x - e.vth) / s, vov = u > 30 ? x - e.vth : s * Math.log1p(Math.exp(u)), dv = u > 30 ? 1 : 1 / (1 + Math.exp(-u)), k = e.k0 / (1 + e.theta * vov), dk = (-k * e.theta) / (1 + e.theta * vov);
  if (y < vov) { const f = vov * y - (y * y) / 2; return { i: k * f, gx: (dk * f + k * y) * dv, gy: k * (vov - y) }; }
  const er = 1 + e.lambda * (y - vov), f = (vov * vov) / 2;
  return { i: k * f * er, gx: (dk * f * er + k * vov * er - k * f * e.lambda) * dv, gy: k * f * e.lambda };
}
/** Savak ile kaynak yer değiştirince de geçerli: i (a→b yönünde, büyüklük) ve üç uca göre türevler. */
function mosUc(e: Extract<Eleman, { t: 'M' }>, x: number, y: number) {
  if (y >= 0) { const q = mosNokta(e, x, y); return { i: q.i, gg: q.gx, ga: q.gy }; }
  const q = mosNokta(e, x - y, -y); return { i: -q.i, gg: -q.gx, ga: q.gx + q.gy };
}

export interface Adim { v: Float64Array; akim: Float64Array; yakinsadi: boolean; cc: boolean[] }
export interface BenzetimDurum {
  v: Float64Array;
  vo: Float64Array;
  io: Float64Array;
  vd: Float64Array;
  vd2: Float64Array;
  mod: boolean[];
  hafiza: boolean[];
}

interface Ic { e: Eleman; orijinal: number; ek?: number }

/** Gizli düğümler ekleyerek (diyot gövde direnci, bobin sargı direnci) listeyi açar. */
function ac(d: Devre): { n: number; ic: Ic[] } {
  let n = d.n;
  const ic: Ic[] = [];
  d.el.forEach((e, k) => {
    if ((e.t === 'D' || e.t === 'L') && (e.rs ?? 0) > 0) {
      const g = n++;
      // iç elemanın b ucu gizli düğüme, ardından direnç g → b
      ic.push({ e: { ...e, b: g } as Eleman, orijinal: k });
      ic.push({ e: { t: 'R', a: g, b: e.b, r: e.rs! }, orijinal: -1, ek: k });
    } else ic.push({ e, orijinal: k });
  });
  return { n, ic };
}

export class Benzetim {
  readonly n: number;
  readonly ic: Ic[];
  readonly girdi: Devre;
  readonly hafizali: boolean;
  v: Float64Array;
  /** Kondansatör/bobin durumu: önceki gerilim ve akım (iç elaman indeksine göre). */
  private vo: Float64Array;
  private io: Float64Array;
  private mod: boolean[]; // V elemanı CC modunda mı
  private hafiza: boolean[]; // K ve T elemanlarının anlık hâli
  private hafizaIdx: number[]; // K ve T elemanlarının ic indeksleri
  private vd: Float64Array; // diyotların son gerilimi (Newton için)
  private vd2: Float64Array; // transistörün ikinci gerilimi (VBC ya da VDS)
  private A: Float64Array;
  private B: Float64Array;
  private ca: Float64Array;
  private cb: Float64Array;
  private cx: Float64Array;
  private vy: Float64Array;
  private ak: Float64Array;
  yakinsadiSon = true;
  adimSayisi = 0;
  olaylar: Olay[] = [];
  private yuzer: Uint8Array = new Uint8Array(0);
  sonAkim: Float64Array;
  sonCC: boolean[];

  constructor(d: Devre) {
    this.girdi = d;
    this.yuzer = yuzerler(d);
    const a = ac(d);
    this.n = a.n;
    this.ic = a.ic;
    this.v = new Float64Array(this.n);
    this.vy = new Float64Array(this.n);
    this.vo = new Float64Array(this.ic.length);
    this.io = new Float64Array(this.ic.length);
    this.vd = new Float64Array(this.ic.length);
    this.vd2 = new Float64Array(this.ic.length);
    this.mod = this.ic.map(() => false);
    this.hafiza = this.ic.map(() => false);
    this.hafizaIdx = [];
    for (let k = 0; k < this.ic.length; k++) {
      const t = this.ic[k].e.t;
      if (t === 'K' || t === 'T') this.hafizaIdx.push(k);
    }
    this.hafizali = this.hafizaIdx.length > 0;
    const m = Math.max(0, this.n - 1);
    this.A = new Float64Array(m * m);
    this.B = new Float64Array(m);
    this.ca = new Float64Array(m * m);
    this.cb = new Float64Array(m);
    this.cx = new Float64Array(m);
    this.ak = new Float64Array(this.ic.length);
    this.sonAkim = new Float64Array(d.el.length);
    this.sonCC = this.ic.map(() => false);
  }

  /** Girdi indeksindeki hafızalı elemanın (K veya T) anlık hâli. */
  hal(elIndeks: number): boolean {
    for (let i = 0; i < this.hafizaIdx.length; i++) {
      const k = this.hafizaIdx[i];
      if (this.ic[k].orijinal === elIndeks) return this.hafiza[k];
    }
    return false;
  }

  /** Bütün enerji depoları boş: v = 0, kondansatörlerde v0, bobinlerde i = 0. */
  sifirla(): void {
    this.v.fill(0);
    this.io.fill(0);
    this.vo.fill(0);
    this.vd.fill(0);
    this.vd2.fill(0);
    this.mod.fill(false);
    this.hafiza.fill(false);
    this.olaylar.length = 0;
    this.adimSayisi = 0;
    this.ic.forEach((x, k) => {
      if (x.e.t === 'C' && x.e.v0) this.vo[k] = x.e.v0;
    });
  }

  /** Çözücünün anlık durumunu kopyalar (geri sarmak için). */
  durumAl(): BenzetimDurum {
    return {
      v: Float64Array.from(this.v),
      vo: Float64Array.from(this.vo),
      io: Float64Array.from(this.io),
      vd: Float64Array.from(this.vd),
      vd2: Float64Array.from(this.vd2),
      mod: this.mod.slice(),
      hafiza: this.hafiza.slice(),
    };
  }

  /** Anlık durumu var olan bir kopyaya yazar (adım başına ayırma yapmadan). */
  private durumYaz(d: BenzetimDurum): void {
    d.v.set(this.v);
    d.vo.set(this.vo);
    d.io.set(this.io);
    d.vd.set(this.vd);
    d.vd2.set(this.vd2);
    for (let k = 0; k < this.mod.length; k++) d.mod[k] = this.mod[k];
    for (let k = 0; k < this.hafiza.length; k++) d.hafiza[k] = this.hafiza[k];
  }

  /** Daha önce alınan durumu geri yükler. */
  durumKoy(d: BenzetimDurum): void {
    this.v.set(d.v);
    this.vo.set(d.vo);
    this.io.set(d.io);
    this.vd.set(d.vd);
    this.vd2.set(d.vd2);
    for (let k = 0; k < this.mod.length; k++) this.mod[k] = d.mod[k];
    for (let k = 0; k < this.hafiza.length; k++) this.hafiza[k] = d.hafiza[k];
  }

  /** Başka bir çözücünün depolarını alır (devre değişince kondansatör dolu, motor dönüyor kalsın). es[yeni eleman] = eski eleman ya da −1. */
  tasi(o: Benzetim, es: ArrayLike<number>): void {
    const yer = new Map<number, number>(); o.ic.forEach((x, k) => { if (x.orijinal >= 0) yer.set(x.orijinal, k); });
    this.ic.forEach((x, k) => { const j = x.orijinal >= 0 ? yer.get(es[x.orijinal]) : undefined; if (j === undefined || o.ic[j].e.t !== x.e.t) return; this.vo[k] = o.vo[j]; this.io[k] = o.io[j]; this.vd[k] = o.vd[j]; this.vd2[k] = o.vd2[j]; this.mod[k] = o.mod[j]; this.hafiza[k] = o.hafiza[j]; });
  }

  private hedefHafiza(k: number): boolean {
    const e = this.ic[k].e;
    const mevcut = this.hafiza[k];
    if (e.t === 'K') {
      const ia = Math.abs(this.sonAkim[e.bobin] ?? 0);
      if (!mevcut && ia >= e.cek) return true;
      if (mevcut && ia < e.birak) return false;
      return mevcut;
    }
    if (e.t === 'T') {
      const vb = this.v[e.b];
      if (this.v[e.a] - vb < 0.7 || this.v[e.reset] - vb < 0.7) return false;
      const vc = this.v[e.cont] - vb;
      if (this.v[e.tetik] - vb < vc * 0.5) return true;
      if (this.v[e.esik] - vb > vc) return false;
      return mevcut;
    }
    return mevcut;
  }

  private hafizaDegistiMi(): boolean {
    for (let i = 0; i < this.hafizaIdx.length; i++) {
      const k = this.hafizaIdx[i];
      if (this.hedefHafiza(k) !== this.hafiza[k]) return true;
    }
    return false;
  }

  /** DC yinelemesi için: tüm hafızalı elemanları eşzamanlı günceller, değişen varsa true döner. */
  hafizaGuncelle(): boolean {
    const hedefler = this.hafizaIdx.map((k) => this.hedefHafiza(k));
    let degisti = false;
    for (let i = 0; i < this.hafizaIdx.length; i++) {
      const k = this.hafizaIdx[i];
      if (hedefler[i] !== this.hafiza[k]) { this.hafiza[k] = hedefler[i]; degisti = true; }
    }
    return degisti;
  }

  /** Bir adım: t'ye kadar (t = adımın SONU), h adım. mod: 'dc' | 'tr' | 'be' (geri Euler). */
  adim(t: number, h: number, mod: 'dc' | 'tr' | 'be', tDeger = t): Adim {
    this.adimSayisi++;
    const n = this.n, m = n - 1;
    const A = this.A, B = this.B, vy = this.vy;
    const dc = mod === 'dc';
    let yak = true;
    let ccDegisti = true, tur = 0;
    while (ccDegisti && tur < 4) {
      ccDegisti = false; tur++;
      // Newton
      let it = 0;
      for (; it < 150; it++) {
        A.fill(0); B.fill(0);
        const G = (a: number, b: number, g: number) => {
          if (a > 0) A[(a - 1) * m + (a - 1)] += g;
          if (b > 0) A[(b - 1) * m + (b - 1)] += g;
          if (a > 0 && b > 0) { A[(a - 1) * m + (b - 1)] -= g; A[(b - 1) * m + (a - 1)] -= g; }
        };
        /** i: a'dan b'ye giden akım kaynağı (a'dan çıkar, b'ye girer) */
        const I = (a: number, b: number, i: number) => { if (a > 0) B[a - 1] -= i; if (b > 0) B[b - 1] += i; };
        /** p'den q'ya akan akım g·(V(r) − V(s)): başka bir uçun yönettiği akım */
        const GK = (p: number, q: number, r: number, s: number, g: number) => {
          if (p > 0) { if (r > 0) A[(p - 1) * m + (r - 1)] += g; if (s > 0) A[(p - 1) * m + (s - 1)] -= g; }
          if (q > 0) { if (r > 0) A[(q - 1) * m + (r - 1)] -= g; if (s > 0) A[(q - 1) * m + (s - 1)] += g; }
        };
        for (let k = 0; k < n - 1; k++) A[k * m + k] += this.yuzer[k + 1] ? 1e-6 : GMIN; // toprağa yolu olmayan düğüm 0 V'a tutulur, yoksa denklem çözülemez
        for (let k = 0; k < this.ic.length; k++) {
          const e = this.ic[k].e;
          switch (e.t) {
            case 'R': G(e.a, e.b, 1 / Math.max(e.r, 1e-9)); break;
            case 'S': G(e.a, e.b, e.kapali ? 1e3 : 1e-9); break;
            case 'K': {
              const kapali = e.kapaliyken ? this.hafiza[k] : !this.hafiza[k];
              G(e.a, e.b, kapali ? 1e3 : 1e-9);
              break;
            }
            case 'T': {
              // Bölücü 3 × 5 kΩ (CONT ortadaki uç: vcc–cont 5 kΩ, cont–gnd 10 kΩ) ve kendi harcaması (1,875 kΩ; doğrusal kabul)
              G(e.a, e.cont, 1 / 5000);
              G(e.cont, e.b, 1 / 10000);
              G(e.a, e.b, 1 / 1875);
              if (this.hafiza[k]) {
                // Çıkış yüksek: Vcc − 1,4 V ve 3 Ω (doğrusal kabul); boşaltma açık
                G(e.a, e.cikis, 1 / 3);
                I(e.cikis, e.a, 1.4 / 3);
                G(e.bos, e.b, 1e-9);
              } else {
                // Çıkış düşük: 19 Ω ile toprağa; boşaltma 18,75 Ω ile toprağa
                G(e.cikis, e.b, 1 / 19);
                G(e.bos, e.b, 1 / 18.75);
              }
              break;
            }
            case 'V': {
              const vs = e.f(tDeger);
              if (this.mod[k]) { // CC: sabit akım a'dan dışarı
                const sg = this.cckYon(k, vs);
                I(e.b, e.a, sg * (e.ilim ?? 0));
                G(e.a, e.b, 1e-9);
              } else { G(e.a, e.b, 1 / e.rs); I(e.b, e.a, vs / e.rs); }
              break;
            }
            case 'C': {
              if (dc) break;
              const g = (mod === 'tr' ? 2 : 1) * e.c / h;
              const ieq = g * this.vo[k] + (mod === 'tr' ? this.io[k] : 0);
              G(e.a, e.b, g); I(e.b, e.a, ieq);
              break;
            }
            case 'L': {
              if (dc) { G(e.a, e.b, 1e3); break; }
              const g = mod === 'tr' ? h / (2 * e.l) : h / e.l;
              const ieq = this.io[k] + (mod === 'tr' ? g * this.vo[k] : 0);
              G(e.a, e.b, g); I(e.a, e.b, ieq);
              break;
            }
            case 'D': {
              const nv = e.n * VT;
              const vk = this.vd[k];
              const ex = Math.exp(Math.min(vk / nv, 80));
              let i = e.is * (ex - 1) + GMIN * vk, g = e.is / nv * ex + GMIN;
              if (e.bv !== undefined && e.ibv !== undefined && e.nbv !== undefined) {
                const nrv = e.nbv * VT;
                const exr = Math.exp(Math.min(-(vk + e.bv) / nrv, 80));
                i -= e.ibv * exr;
                g += (e.ibv / nrv) * exr;
              }
              G(e.a, e.b, g); I(e.a, e.b, i - g * vk);
              break;
            }
            case 'Q': {
              const x = this.vd[k], y = this.vd2[k], q = bjtNokta(e, x, y), s = e.pol;
              // taban: B→E ve B→C uçlarına bölünmüş akım; kolektör akımı C→E
              GK(e.g, 0, e.g, e.b, q.bx); GK(e.g, 0, e.g, e.a, q.by); I(e.g, 0, s * (q.ib - q.bx * x - q.by * y));
              GK(e.a, 0, e.g, e.b, q.cx); GK(e.a, 0, e.g, e.a, q.cy); I(e.a, 0, s * (q.ic - q.cx * x - q.cy * y));
              GK(0, e.b, e.g, e.b, q.bx + q.cx); GK(0, e.b, e.g, e.a, q.by + q.cy); I(0, e.b, s * (q.ib + q.ic - (q.bx + q.cx) * x - (q.by + q.cy) * y));
              G(e.g, e.b, GMIN); G(e.g, e.a, GMIN); G(e.a, e.b, KACAK);
              break;
            }
            case 'M': {
              const x = this.vd[k], y = this.vd2[k], q = mosUc(e, x, y);
              GK(e.a, e.b, e.g, e.b, q.gg); GK(e.a, e.b, e.a, e.b, q.ga); I(e.a, e.b, e.pol * (q.i - q.gg * x - q.ga * y));
              G(e.a, e.b, KACAK);
              break;
            }
          }
        }
        const x = this.coz(m);
        if (!x) { return { v: this.v, akim: this.sonAkim, yakinsadi: false, cc: this.sonCC }; }
        // yeni düğüm gerilimleri
        let enBuyuk = 0;
        vy[0] = 0;
        for (let k = 1; k < n; k++) vy[k] = x[k - 1];
        let diyotVar = false;
        for (let k = 0; k < this.ic.length; k++) {
          const e = this.ic[k].e;
          if (e.t === 'Q') {
            diyotVar = true;
            const vc = VT * Math.log(VT / (Math.SQRT2 * e.is)), yx = e.pol * (vy[e.g] - vy[e.b]), yy = e.pol * (vy[e.g] - vy[e.a]), lx = pnjlim(yx, this.vd[k], VT, vc), ly = pnjlim(yy, this.vd2[k], VT, vc);
            enBuyuk = Math.max(enBuyuk, Math.abs(yx - lx) + Math.abs(lx - this.vd[k]), Math.abs(yy - ly) + Math.abs(ly - this.vd2[k]));
            this.vd[k] = lx; this.vd2[k] = ly; continue;
          }
          if (e.t === 'M') {
            diyotVar = true;
            const kis = (y: number, o: number) => o + Math.max(-1.5, Math.min(1.5, y - o)), yx = e.pol * (vy[e.g] - vy[e.b]), yy = e.pol * (vy[e.a] - vy[e.b]), lx = kis(yx, this.vd[k]), ly = kis(yy, this.vd2[k]);
            enBuyuk = Math.max(enBuyuk, Math.abs(yx - lx) + Math.abs(lx - this.vd[k]), Math.abs(yy - ly) + Math.abs(ly - this.vd2[k]));
            this.vd[k] = lx; this.vd2[k] = ly; continue;
          }
          if (e.t !== 'D') continue;
          diyotVar = true;
          const yeni = vy[e.a] - vy[e.b];
          let lim: number;
          if (e.bv !== undefined && e.ibv !== undefined && e.nbv !== undefined && yeni < -e.bv + 10 * e.nbv * VT) {
            const nrv = e.nbv * VT;
            const vcritR = nrv * Math.log(Math.max(nrv / (Math.SQRT2 * e.ibv), 1));
            lim = -e.bv - pnjlim(-(yeni + e.bv), -(this.vd[k] + e.bv), nrv, vcritR);
          } else {
            const nv = e.n * VT, vcrit = nv * Math.log(nv / (Math.SQRT2 * e.is));
            lim = pnjlim(yeni, this.vd[k], nv, vcrit);
          }
          enBuyuk = Math.max(enBuyuk, Math.abs(yeni - lim) + Math.abs(lim - this.vd[k]));
          this.vd[k] = lim;
        }
        let fark = 0;
        for (let k = 1; k < n; k++) fark = Math.max(fark, Math.abs(vy[k] - this.v[k]) - 1e-6 * Math.abs(vy[k]));
        this.v.set(vy);
        if (!diyotVar || (enBuyuk < 1e-9 && fark < 1e-9)) { yak = true; break; }
        if (it === 149) yak = false;
      }
      this.yakinsadiSon = yak;
      // akımları hesapla
      this.akimlar(t, h, mod, tDeger);
      // CC/CV geçişi
      for (let k = 0; k < this.ic.length; k++) {
        const e = this.ic[k].e;
        if (e.t !== 'V' || e.ilim === undefined) continue;
        const vs = e.f(tDeger), vab = this.v[e.a] - this.v[e.b];
        const i = this.mod[k] ? this.cckYon(k, vs) * e.ilim : (vs - vab) / e.rs;
        if (!this.mod[k] && Math.abs(i) > e.ilim * 1.0000001) { this.mod[k] = true; ccDegisti = true; }
        else if (this.mod[k] && Math.abs(vab) > Math.abs(vs) - e.rs * e.ilim) { this.mod[k] = false; ccDegisti = true; }
      }
    }
    // durumu ilerlet (dc'de ilerletilmez)
    if (!dc) {
      for (let k = 0; k < this.ic.length; k++) {
        const e = this.ic[k].e;
        if (e.t === 'C') { this.vo[k] = this.v[e.a] - this.v[e.b]; this.io[k] = this.ak[k]; }
        else if (e.t === 'L') { this.vo[k] = this.v[e.a] - this.v[e.b]; this.io[k] = this.ak[k]; }
      }
    } else {
      // DC çözümden sonra bobin akımını ve kondansatör gerilimini başlangıç durumu yap
      for (let k = 0; k < this.ic.length; k++) {
        const e = this.ic[k].e;
        if (e.t === 'C') { this.vo[k] = this.v[e.a] - this.v[e.b]; this.io[k] = 0; }
        if (e.t === 'L') { this.vo[k] = 0; this.io[k] = this.ak[k]; }
      }
    }
    for (let k = 0; k < this.ic.length; k++) this.sonCC[k] = this.mod[k];
    return { v: this.v, akim: this.sonAkim, yakinsadi: yak, cc: this.sonCC };
  }

  private cckYon(k: number, vs: number): number { void k; return vs >= 0 ? 1 : -1; }

  private akimlar(t: number, h: number, mod: 'dc' | 'tr' | 'be', tDeger: number): void {
    void t;
    const dc = mod === 'dc';
    for (let k = 0; k < this.ic.length; k++) {
      const e = this.ic[k].e;
      const vab = this.v[e.a] - this.v[e.b];
      let i = 0;
      switch (e.t) {
        case 'R': i = vab / Math.max(e.r, 1e-9); break;
        case 'S': i = vab * (e.kapali ? 1e3 : 1e-9); break;
        case 'K': {
          const kapali = e.kapaliyken ? this.hafiza[k] : !this.hafiza[k];
          i = vab * (kapali ? 1e3 : 1e-9);
          break;
        }
        case 'T': {
          i = (this.v[e.a] - this.v[e.cont]) / 5000 + vab / 1875
            + (this.hafiza[k] ? (this.v[e.a] - 1.4 - this.v[e.cikis]) / 3 : 0);
          break;
        }
        case 'V': i = this.mod[k] ? this.cckYon(k, e.f(tDeger)) * (e.ilim ?? 0) : (e.f(tDeger) - vab) / e.rs; i = -i; break; // a→b akım: dışarıya akan −
        case 'C': {
          if (dc) { i = 0; break; }
          const g = (mod === 'tr' ? 2 : 1) * e.c / h;
          i = g * vab - (g * this.vo[k] + (mod === 'tr' ? this.io[k] : 0));
          break;
        }
        case 'L': {
          if (dc) { i = vab * 1e3; break; }
          const g = mod === 'tr' ? h / (2 * e.l) : h / e.l;
          i = g * vab + this.io[k] + (mod === 'tr' ? g * this.vo[k] : 0);
          break;
        }
        case 'D': {
          const nv = e.n * VT, vk = this.vd[k];
          i = e.is * (Math.exp(Math.min(vk / nv, 80)) - 1) + GMIN * vk;
          if (e.bv !== undefined && e.ibv !== undefined && e.nbv !== undefined) {
            i -= e.ibv * Math.exp(Math.min(-(vk + e.bv) / (e.nbv * VT), 80));
          }
          break;
        }
        case 'Q': i = e.pol * bjtNokta(e, this.vd[k], this.vd2[k]).ic; break;
        case 'M': i = e.pol * mosUc(e, this.vd[k], this.vd2[k]).i; break;
      }
      this.ak[k] = i;
    }
    this.sonAkim.fill(0);
    for (let k = 0; k < this.ic.length; k++) {
      const o = this.ic[k].orijinal;
      if (o >= 0) this.sonAkim[o] = this.ak[k];
    }
  }

  private coz(m: number): Float64Array | null {
    const a = this.ca, b = this.cb, x = this.cx;
    a.set(this.A);
    b.set(this.B);
    for (let k = 0; k < m; k++) {
      let p = k, mx = Math.abs(a[k * m + k]);
      for (let i = k + 1; i < m; i++) { const q = Math.abs(a[i * m + k]); if (q > mx) { mx = q; p = i; } }
      if (mx < 1e-300) return null;
      if (p !== k) {
        for (let j = 0; j < m; j++) { const t = a[k * m + j]; a[k * m + j] = a[p * m + j]; a[p * m + j] = t; }
        const t = b[k]; b[k] = b[p]; b[p] = t;
      }
      const d = a[k * m + k];
      for (let i = k + 1; i < m; i++) {
        const f = a[i * m + k] / d;
        if (f === 0) continue;
        for (let j = k; j < m; j++) a[i * m + j] -= f * a[k * m + j];
        b[i] -= f * b[k];
      }
    }
    for (let i = m - 1; i >= 0; i--) {
      let s = b[i];
      for (let j = i + 1; j < m; j++) s -= a[i * m + j] * x[j];
      x[i] = s / a[i * m + i];
    }
    return x;
  }

  /** Zamanda ilerle. cb: her adımdan sonra (t, v, akim). hHedef: en büyük adım. */
  /** hepBE: bütün adımlar geri Euler (gerçek zamanlı akışta: hızlı parçalar çınlamasın). */
  kos(t0: number, t1: number, hHedef: number, cb?: (t: number, s: Adim) => void, hepBE = false): boolean {
    // be: 0 = yamuk kuralı (tr), 1 = tam adımlı geri Euler (olay sonrası / ilk adım), 2 = kaynak kenarı sonrası kısa geri Euler
    let t = t0, be: 0 | 1 | 2 = 1, ok = true;
    let guard = 0;
    const once = this.hafizali ? this.durumAl() : null;
    while (t < t1 - 1e-15 && guard++ < 5e6) {
      let h = Math.min(hHedef, t1 - t);
      // kenardan hemen sonra çok kısa bir adım: direnç üstündeki sıçrama gibi anlık tepeler kayda geçsin
      if (be === 2 && t > t0) h = Math.min(h, hHedef * 1e-3);
      let kenar = Infinity;
      for (const x of this.ic) if (x.e.t === 'V' && x.e.kenar) kenar = Math.min(kenar, x.e.kenar(t));
      let sonrakiBE: 0 | 2 = 0;
      if (t + h >= kenar - 1e-15) { h = kenar - t; sonrakiBE = 2; }
      if (h < 1e-18) { h = Math.min(hHedef, t1 - t); }
      const mod: 'be' | 'tr' = be || hepBE ? 'be' : 'tr';
      const tDeger = sonrakiBE ? (t + h) * (1 - 1e-12) : t + h;
      if (!once) {
        const sonuc = this.adim(t + h, h, mod, tDeger);
        if (!sonuc.yakinsadi) ok = false;
        t += h;
        be = sonrakiBE;
        cb?.(t, sonuc);
        continue;
      }
      this.durumYaz(once);
      const sonuc = this.adim(t + h, h, mod, tDeger);
      if (!this.hafizaDegistiMi()) {
        if (!sonuc.yakinsadi) ok = false;
        t += h;
        be = sonrakiBE;
        cb?.(t, sonuc);
        continue;
      }
      // Hafızalı eleman adım içinde değişti: ikiye bölerek adımın 1/64'üne kadar olay anını bul
      let lo = 0, hi = h;
      for (let iter = 0; iter < 6; iter++) {
        const mid = 0.5 * (lo + hi);
        this.durumKoy(once);
        this.adim(t + mid, mid, mod, t + mid);
        if (this.hafizaDegistiMi()) hi = mid;
        else lo = mid;
      }
      this.durumKoy(once);
      const olaySonuc = this.adim(t + hi, hi, mod, hi === h && sonrakiBE ? (t + hi) * (1 - 1e-12) : t + hi);
      if (!olaySonuc.yakinsadi) ok = false;
      t += hi;
      for (let i = 0; i < this.hafizaIdx.length; i++) {
        const k = this.hafizaIdx[i];
        const yeni = this.hedefHafiza(k);
        if (yeni !== this.hafiza[k]) {
          this.hafiza[k] = yeni;
          this.olaylar.push({ t, el: this.ic[k].orijinal, hal: yeni });
        }
      }
      be = 1;
      cb?.(t, olaySonuc);
    }
    return ok;
  }
}

/** SPICE'taki gerilim sınırlama: üstel dalda Newton'un uçup gitmesini engeller. */
function pnjlim(vnew: number, vold: number, vt: number, vcrit: number): number {
  if (vnew > vcrit && Math.abs(vnew - vold) > 2 * vt) {
    if (vold > 0) {
      const arg = 1 + (vnew - vold) / vt;
      return arg > 0 ? vold + vt * Math.log(arg) : vcrit;
    }
    return vt * Math.log(vnew / vt);
  }
  return vnew;
}

export interface DcSonuc { v: Float64Array; akim: Float64Array; yakinsadi: boolean; tani: Tani[]; cc: boolean[]; salinim?: boolean }

/** Doğru akım çalışma noktası: kondansatör açık, bobin kısa; kaynaklar t anındaki değerinde. */
export function dcCoz(d: Devre, t = 0): DcSonuc {
  const s = new Benzetim(d);
  s.sifirla();
  const tani = analiz(d);
  if (!s.hafizali) {
    const r = s.adim(t, 1, 'dc');
    if (!r.yakinsadi) tani.push({ tur: 'uyari', metin: 'Newton yöntemi yakınsamadı: diyotlu kısmın gerilimleri tam oturmadı.' });
    return { v: Float64Array.from(r.v.subarray(0, d.n)), akim: Float64Array.from(r.akim), yakinsadi: r.yakinsadi, tani, cc: [...r.cc] };
  }
  let r = s.adim(t, 1, 'dc');
  let oturdu = !s.hafizaGuncelle();
  for (let tur = 1; !oturdu && tur < 8; tur++) {
    r = s.adim(t, 1, 'dc');
    oturdu = !s.hafizaGuncelle();
  }
  if (!oturdu) {
    s.sifirla();
    r = s.adim(t, 1, 'dc');
  }
  if (!r.yakinsadi) tani.push({ tur: 'uyari', metin: 'Newton yöntemi yakınsamadı: diyotlu kısmın gerilimleri tam oturmadı.' });
  const sonuc: DcSonuc = { v: Float64Array.from(r.v.subarray(0, d.n)), akim: Float64Array.from(r.akim), yakinsadi: r.yakinsadi, tani, cc: [...r.cc] };
  if (!oturdu) sonuc.salinim = true;
  return sonuc;
}

/** Topraktan (0) hiçbir elemanla ulaşılamayan düğümler: 1 */
export function yuzerler(d: Devre): Uint8Array {
  const kom: number[][] = Array.from({ length: d.n }, () => []), y = new Uint8Array(d.n).fill(1), kuyruk = [0];
  for (const e of d.el) {
    if (e.a !== e.b) { kom[e.a].push(e.b); kom[e.b].push(e.a); }
    if (e.t === 'Q') { kom[e.g].push(e.a, e.b); kom[e.a].push(e.g); kom[e.b].push(e.g); }
    if (e.t === 'T') {
      for (const u of [e.cont, e.cikis]) {
        if (u !== e.a) { kom[u].push(e.a); kom[e.a].push(u); }
        if (u !== e.b) { kom[u].push(e.b); kom[e.b].push(u); }
      }
    }
  }
  y[0] = 0;
  while (kuyruk.length) for (const k of kom[kuyruk.pop()!]) if (y[k]) { y[k] = 0; kuyruk.push(k); }
  return y;
}

/** Devrenin yapısal sorunları: referanssız (toprağa hiçbir yoldan bağlı olmayan) düğümler. */
export function analiz(d: Devre): Tani[] {
  const tani: Tani[] = [];
  const kom: number[][] = Array.from({ length: d.n }, () => []);
  for (const e of d.el) {
    if (e.t === 'Q') { kom[e.g].push(e.a, e.b); kom[e.a].push(e.g); kom[e.b].push(e.g); }
    if (e.t === 'T') {
      for (const u of [e.cont, e.cikis]) {
        if (u !== e.a) { kom[u].push(e.a); kom[e.a].push(u); }
        if (u !== e.b) { kom[u].push(e.b); kom[e.b].push(u); }
      }
    }
    if (e.a === e.b) continue;
    kom[e.a].push(e.b); kom[e.b].push(e.a);
  }
  const gor = new Uint8Array(d.n);
  const kuyruk = [0]; gor[0] = 1;
  while (kuyruk.length) { const x = kuyruk.pop()!; for (const y of kom[x]) if (!gor[y]) { gor[y] = 1; kuyruk.push(y); } }
  for (let k = 1; k < d.n; k++) if (!gor[k] && kom[k].length) tani.push({ tur: 'uyari', metin: `Düğüm ${k} toprağa hiçbir yoldan bağlı değil; gerilimi tanımsız, 0 V alındı.` });
  return tani;
}
