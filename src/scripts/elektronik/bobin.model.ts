// BOBİN AİLESİNİN ORTAK İŞİ (v0.34.1): sarım teli, manyetik alan çizgisi, akım noktaları, HUD ve B–H eğrisi.
// Geometri bobin.aile.ts'te, veri (ad, etiket, kaydırıcı) bobin.tanim.ts'te, hesap bobin-fizik.ts'te. 1 birim = 1 mm, z yukarı.
// Renk dili: manyetik alan çizgisi ve atımları = rotasyonel (∮B·dl = μ0 I: çizgiler akımı çevreler), akım noktaları = aki, L eğrisi = sonuc.
import * as THREE from 'three';
import type { Egri, ModelAyar } from './tanim.ts';
import { Noktalar, Yol, P, TAU, type Ic, type Kap } from './direnc.model.ts';
import { sinirla } from './kondansator.model.ts';
import { birimYaz } from './direnc-fizik.ts';
import * as F from './bobin-fizik.ts';

type V3 = THREE.Vector3;
export { P, TAU, sinirla };
export const PCT = (x: number) => `%${F.ondalik(x * 100, x < 0.1 ? 1 : 0)}`;

// ---------------------------------------------------------------- Tel
/** Eksen boyunca sarmal: eks 'x' ya da 'z'; sargı alttan (θ = −90°) başlar, tam tur sayısında yine altta biter. */
export function sarmal(eks: 'x' | 'z', r: number, a0: number, a1: number, tur: number, orn = 16): V3[] {
  const n = Math.round(tur * orn), pts: V3[] = [];
  for (let j = 0; j <= n; j++) {
    const u = j / n, th = -Math.PI / 2 + TAU * tur * u, a = a0 + (a1 - a0) * u;
    pts.push(eks === 'x' ? P(a, r * Math.cos(th), r * Math.sin(th)) : P(r * Math.cos(th), r * Math.sin(th), a));
  }
  return pts;
}
/** Dikdörtgen kesitli çekirdeğin (trafo) çevresine sarım: x ve y yarı boyları, z boyunca ilerler. */
export function dikdortgenSarmal(hx: number, hy: number, z0: number, z1: number, tur: number, orn = 24): V3[] {
  const n = Math.round(tur * orn), pts: V3[] = [];
  for (let j = 0; j <= n; j++) {
    const u = j / n, th = TAU * tur * u, c = Math.cos(th), s = Math.sin(th), m = Math.max(Math.abs(c), Math.abs(s));
    pts.push(P((hx * c) / m * 0.999, (hy * s) / m * 0.999, z0 + (z1 - z0) * u)); // kareye yakın yuvarlak dönüş
  }
  return pts;
}
export const telG = (pts: V3[], r: number, dilim = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.2), Math.max(12, pts.length * 2), r, dilim);
/** x ekseni çevresinde dönel halka: [x0, x1] ve [r0, r1] */
export const halkaX = (x0: number, x1: number, r0: number, r1: number, dilim = 48) =>
  new THREE.LatheGeometry([[r0, x0], [r1, x0], [r1, x1], [r0, x1], [r0, x0]].map(([r, x]) => new THREE.Vector2(r, x)), dilim).rotateZ(-Math.PI / 2);
/** z ekseni çevresinde dönel halka */
export const halkaZ = (z0: number, z1: number, r0: number, r1: number, dilim = 48) =>
  new THREE.LatheGeometry([[r0, z0], [r1, z0], [r1, z1], [r0, z1], [r0, z0]].map(([r, z]) => new THREE.Vector2(r, z)), dilim).rotateX(Math.PI / 2);

// ---------------------------------------------------------------- Manyetik alan çizgileri
/** Kapalı döngü: p[j] → p[j+1] (sonuncu başa bağlanır); ic[j] segmentin çekirdeğin içinde olup olmadığı. */
export interface Dongu { p: V3[]; ic: boolean[] }
export interface AlanAyar { renkler: ModelAyar['renkler']; grup: THREE.Object3D; k: Kap; cizgiYaricap: number; nokta: number }
/**
 * Çizgilerin sayısı ve parlaklığı B ile artar (akı yoğunluğu = birim alana düşen çizgi sayısı); atımlar akışın yönünü ve
 * hızını verir. Çekirdeğin dışındaki parçanın parlaklığı `kacak` ile çarpılır: toroidde ≈ 0, çubukta büyük.
 */
export class ManyetikAlan {
  private ic: THREE.InstancedMesh | null = null;
  private dis: THREE.InstancedMesh | null = null;
  private icMal: THREE.MeshBasicMaterial;
  private disMal: THREE.MeshBasicMaterial;
  private cumIc: number[] = [];
  private cumDis: number[] = [];
  private uzun: number[][] = [];
  private faz: number[] = [];
  readonly atim: Noktalar;
  private n = 0;
  private a: AlanAyar;
  constructor(a: AlanAyar, donguler: Dongu[]) {
    this.a = a;
    const mk = () => new THREE.MeshBasicMaterial({ color: a.renkler.rotasyonel, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.icMal = mk(); this.disMal = mk();
    this.atim = a.k.nokta(90, a.nokta, a.renkler.rotasyonel);
    a.grup.add(this.atim.p);
    this.ayarla(donguler);
  }
  ayarla(donguler: Dongu[]) {
    for (const m of [this.ic, this.dis]) if (m) { m.removeFromParent(); m.geometry.dispose(); m.dispose(); }
    this.n = donguler.length;
    this.cumIc = []; this.cumDis = []; this.uzun = [];
    const ic: [V3, V3][] = [], dis: [V3, V3][] = [];
    donguler.forEach((d) => {
      const L = [0];
      d.p.forEach((a, j) => {
        const b = d.p[(j + 1) % d.p.length];
        (d.ic[j] ? ic : dis).push([a, b]);
        L.push(L[j] + a.distanceTo(b));
      });
      this.uzun.push(L); this.cumIc.push(ic.length); this.cumDis.push(dis.length);
    });
    this.faz = Array.from({ length: 90 }, (_, i) => (i * 0.618034) % 1);
    const yap = (seg: [V3, V3][], mal: THREE.Material) => {
      if (!seg.length) return null;
      const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(this.a.cizgiYaricap, this.a.cizgiYaricap, 1, 5), mal, seg.length);
      const q = new THREE.Matrix4(), yon = new THREE.Vector3(), orta = new THREE.Vector3(), dik = new THREE.Quaternion(), ol = new THREE.Vector3();
      seg.forEach(([b, s], i) => {
        yon.copy(s).sub(b); const boy = yon.length() || 1e-6; orta.copy(b).add(s).multiplyScalar(0.5);
        dik.setFromUnitVectors(new THREE.Vector3(0, 1, 0), yon.normalize());
        m.setMatrixAt(i, q.compose(orta, dik, ol.set(1, boy * 1.04, 1))); // uçlar birbirine değsin
      });
      m.frustumCulled = false; m.renderOrder = 4; m.visible = false; m.userData.kadrajDisi = true;
      this.a.grup.add(m);
      return m;
    };
    this.ic = yap(ic, this.icMal);
    this.dis = yap(dis, this.disMal);
    this.donguler = donguler;
  }
  private donguler: Dongu[] = [];
  gorunur(acik: boolean) { if (this.ic) this.ic.visible = acik; if (this.dis) this.dis.visible = acik; this.atim.p.visible = acik; }
  /** b: 0..1 akı yoğunluğu (B / Bs), yon: −1..1 akış yönü, kacak: dışarıdaki parçanın göreli parlaklığı */
  guncelle(b: number, yon: number, kacak: number, dt: number) {
    const u = sinirla(Math.abs(b), 0, 1), kac = u > 0.004 ? Math.max(1, Math.ceil(this.n * u ** 0.6)) : 0;
    if (this.ic) this.ic.count = kac ? this.cumIc[kac - 1] : 0;
    if (this.dis) this.dis.count = kac ? this.cumDis[kac - 1] : 0;
    this.icMal.opacity = 0.9 * u ** 0.6;
    this.disMal.opacity = 0.9 * (u * sinirla(kacak, 0, 1)) ** 0.6;
    const say = Math.min(90, kac * 3), hiz = 0.22 * (0.25 + 0.75 * u) * (yon >= 0 ? 1 : -1);
    for (let i = 0; i < say; i++) this.faz[i] = (this.faz[i] + dt * hiz + 1) % 1;
    const gor = u > 0.02 ? say : 0, v = new THREE.Vector3();
    this.atim.yaz(gor, (i, o) => {
      const l = i % Math.max(1, kac), L = this.uzun[l], d = this.donguler[l], h = this.faz[i] * L[L.length - 1];
      let s = 0; while (s < L.length - 2 && L[s + 1] <= h) s++;
      v.copy(d.p[(s + 1) % d.p.length]); o.copy(d.p[s]).lerp(v, (h - L[s]) / (L[s + 1] - L[s] || 1));
    });
  }
}

// ---------------------------------------------------------------- Sargıdaki akım noktaları
export class TelAkimi {
  readonly nokta: Noktalar;
  private yol: Yol;
  private faz = Array.from({ length: 30 }, (_, i) => i / 30);
  constructor(k: Kap, yol: V3[], grup: THREE.Object3D, renk: string, boy = 0.5, n = 30) {
    this.nokta = k.nokta(n, boy, renk); grup.add(this.nokta.p);
    this.yol = new Yol(yol);
    this.faz = Array.from({ length: n }, (_, i) => i / n);
  }
  yenile(yol: V3[]) { this.yol = new Yol(yol); }
  guncelle(i: number, iRef: number, dt: number) {
    const a = Math.abs(i) / Math.max(iRef, 1e-12);
    for (let j = 0; j < this.faz.length; j++) this.faz[j] = (this.faz[j] + dt * 0.18 * Math.sign(i) * (0.2 + 0.8 * sinirla(a, 0, 1)) + 1) % 1;
    this.nokta.yaz(a > 0.01 ? this.faz.length : 0, (j, v) => this.yol.yer(this.faz[j], v));
  }
}

// ---------------------------------------------------------------- Ortak iç: tek bobin (akım yükselir, alan büyür, çekirdek doyar)
export const SURE = 6; // ekranda bir yükseliş-iniş (s)
export interface IndAyar {
  /** Şu anki çekirdek (çubukta "çıkarılmış" seçilince değişir) */
  c(): F.Cekirdek;
  tepe(): number;
  /** Eğri ekseninin sonu: kaydırıcının en büyük akımı */
  imax: number;
  alan: ManyetikAlan;
  tel: TelAkimi;
  /** Çekirdeğin dışına taşan alanın göreli parlaklığı ve HUD'daki oranı (temsilî) */
  kacak(): number;
  /** B / (parlaklık için ölçek): hava çekirdekte sabit bir B tavanı, doyan çekirdekte Bs */
  bTavan(): number;
  secenek?(id: string, v: string): void;
  ekHud?(): Record<string, string>;
}
export function indIc(k: Kap, a: IndAyar): Ic {
  let s = 0, acik = false, i = 0, didt = 0;
  const durum = (t: number) => {
    const T = SURE, u = ((t % T) + T) % T / T, tp = a.tepe();
    i = (tp * (1 - Math.cos(TAU * u))) / 2;
    didt = (tp * Math.PI * Math.sin(TAU * u)) / F.GERCEK_SURE; // gerçek süreyle (bkz. F.GERCEK_SURE)
  };
  const yerlestir = (dt: number) => {
    const c = a.c(), b = Math.abs(F.Bnet(c, i)) / a.bTavan();
    a.alan.guncelle(b, 1, a.kacak(), dt);
    a.tel.guncelle(i, a.tepe(), dt);
  };
  durum(0);
  return {
    secenek(id, v) { a.secenek?.(id, v); },
    calistir(ac) { acik = ac; a.alan.gorunur(ac); if (!ac) { s = 0; durum(0); a.alan.guncelle(0, 1, 0, 0); a.tel.guncelle(0, 1, 0); } },
    adim(dt, ac) {
      acik = ac;
      if (!ac) return;
      s += dt; durum(s); yerlestir(dt);
    },
    hud() {
      const c = a.c(), x = F.konum(c, i), Ldi = F.Ld(c, i), v = Ldi * didt;
      const dur = !Number.isFinite(c.Isat) ? 'Doymaz (çekirdek yok)' : x < 0.5 ? 'Doğrusal bölge' : x < 1.5 ? 'Dirsekte' : 'Doymuş';
      return {
        i: birimYaz(i, 'A'), didt: acik ? birimYaz(didt, 'A/s') : '—',
        L: F.henryYaz(Ldi), oran: `${PCT(Ldi / c.L0)} (L₀ = ${F.henryYaz(c.L0)})`, v: acik ? birimYaz(v, 'V') : '—',
        lam: birimYaz(F.aki(c, i), 'Wb'), e: birimYaz(F.enerji(c, i), 'J'),
        b: birimYaz(F.Bnet(c, i), 'T'), dur, ...(a.ekHud?.() ?? {}),
      };
    },
    egri() {
      const c = a.c(), n = 80, lin = !Number.isFinite(c.Isat), im = a.imax;
      const bB = (x: number) => (lin ? x / im : F.bOran(c, x)), lL = (x: number) => (lin ? 1 : F.Ld(c, x) / c.L0);
      const nok = (f: (x: number) => number): [number, number][] => Array.from({ length: n + 1 }, (_, j) => [(im * j) / n, f((im * j) / n)]);
      return {
        xAd: lin ? 'akım i (H ∝ i)' : `akım i (H ∝ i) · Isat ${F.akimYaz(c.Isat)}`,
        yAd: lin ? 'B / B(en çok)' : 'B / Bs', noktalar: nok(bB), simdi: [Math.min(i, im), bB(Math.min(i, im))], renk: 'rotasyonel',
        ek: { yAd: 'L / L₀', noktalar: nok(lL), simdi: [Math.min(i, im), lL(Math.min(i, im))], renk: 'sonuc' },
        x: [0, im], y: [0, 1], xYaz: (v: number) => F.akimYaz(v), yYaz: (v: number) => F.ondalik(v, 2),
      } as Egri;
    },
  };
}
