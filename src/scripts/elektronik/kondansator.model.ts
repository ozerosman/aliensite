// KONDANSATÖR AİLESİNİN 3B MODELLERİ (v0.34.0): Three.js geometrisi, hepsi kodda. Parça kimlikleri kondansator.tanim.ts ile aynı.
// 1 birim = 1 mm, z yukarı. Hesap: kondansator-fizik.ts. Ortak iş (alan çizgisi, yük noktası, akım, ısınma) burada bir kez yazıldı;
// her bileşen yalnız kendi geometrisini, yük konumlarını ve özel davranışını verir.
import * as THREE from 'three';
import type { BilesenModeli, BilesenTanimi, Egri, ModelAyar } from './tanim.ts';
import { Noktalar, Yol, P, TAU, kur, donel, silindirX, type Ic, type Kap } from './direnc.model.ts';
import { birimYaz } from './direnc-fizik.ts';
import * as F from './kondansator-fizik.ts';

type V3 = THREE.Vector3;
export const sinirla = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** Tohumlu rastgele: model her açılışta aynı. */
export function rng(t: number) {
  return () => { t = (t + 0x6d2b79f5) | 0; let a = Math.imul(t ^ (t >>> 15), 1 | t); a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a; return ((a ^ (a >>> 14)) >>> 0) / 4294967296; };
}
export const kutuG = (x: number, y: number, z: number, w: number, d: number, h: number) => new THREE.BoxGeometry(w, d, h).translate(x, y, z);
export const silZ = (r: number, z0: number, z1: number, dilim = 48) => new THREE.CylinderGeometry(r, r, z1 - z0, dilim).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2);
export const silX = (r: number, x0: number, x1: number, dilim = 48) => new THREE.CylinderGeometry(r, r, x1 - x0, dilim).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, 0, 0);
export const silY = (r: number, y0: number, y1: number, dilim = 48) => new THREE.CylinderGeometry(r, r, y1 - y0, dilim).translate(0, (y0 + y1) / 2, 0);
/** [z, r] profilini z ekseni çevresinde döndürür; yari 'on' → y < 0, 'arka' → y > 0 */
export function donelZ(profil: [number, number][], yari?: 'on' | 'arka', dilim = 56): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(profil.map(([z, r]) => new THREE.Vector2(r, z)), dilim, yari === 'arka' ? Math.PI / 2 : yari === 'on' ? -Math.PI / 2 : 0, yari ? Math.PI : TAU);
  return g.rotateX(Math.PI / 2);
}
export const boruG = (n: V3[], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(n, false, 'centripetal', 0.2), n.length * 6, r, 10);

/** Bir parçanın geometrisini yenisiyle değiştirir (kaydırıcı yeniden biçim verince). */
export function degistir(grup: THREE.Object3D, mal: THREE.Material, ...g: THREE.BufferGeometry[]) {
  for (const c of [...grup.children]) { if (!(c as THREE.Mesh).isMesh) continue; (c as THREE.Mesh).geometry.dispose(); grup.remove(c); }
  for (const x of g) grup.add(new THREE.Mesh(x, mal));
}

// ---------------------------------------------------------------- Ortak: alan çizgisi, yük noktası, akım
/** [başlangıç (artı levhada), bitiş (eksi levhada)]: alan artıdan eksiye doğru. */
export type Cizgi = [V3, V3];
export interface AlanAyar {
  k: Kap;
  renkler: ModelAyar['renkler'];
  artilar: V3[];
  eksiler: V3[];
  cizgiler: Cizgi[];
  /** Akım noktalarının yürüdüğü yollar: [artı bacağı (dıştan levhaya), eksi bacağı (levhadan dışa)] */
  yollar: [V3[], V3[]];
  /** Çizgi ve yük noktalarının bağlı olduğu grup; parça açılırken birlikte gitsin diye. Yoksa kök. */
  grup?: THREE.Object3D;
  nokta?: number;
  cizgiYaricap?: number;
  /** Bacaktaki akım noktalarının boyu */
  akimBoy?: number;
}
/** Plakalardaki yük, aralarındaki alan, bacaklardaki akım. Hepsi 0..1 oranlarla sürülür. */
export class AlanYuk {
  readonly ar: Noktalar;
  readonly ek: Noktalar;
  readonly akim: [Noktalar, Noktalar];
  readonly atim: Noktalar;
  cizgiler: THREE.InstancedMesh | null = null;
  private cizgiMal: THREE.MeshBasicMaterial;
  private yol: [Yol, Yol];
  private faz = Array.from({ length: 14 }, (_, i) => i / 14);
  private atimFaz: number[];
  private artilar: V3[] = [];
  private eksiler: V3[] = [];
  private lines: Cizgi[] = [];
  private cizgiSahibi: THREE.Object3D | null = null;
  private tohum = rng(7);
  /** kapasite: sonradan ayarla() ile verilebilecek en çok nokta ve çizgi sayısı */
  readonly a: AlanAyar;
  constructor(ayar: AlanAyar, kapasite = { yuk: ayar.artilar.length, cizgi: ayar.cizgiler.length }) {
    const a = ayar; this.a = a;
    const { k, renkler } = a, nokta = a.nokta ?? 0.5;
    this.ar = k.nokta(Math.max(1, kapasite.yuk), nokta, renkler.x);
    this.ek = k.nokta(Math.max(1, kapasite.yuk), nokta, renkler.z);
    this.akim = [k.nokta(14, a.akimBoy ?? 0.6, renkler.aki), k.nokta(14, a.akimBoy ?? 0.6, renkler.aki)];
    this.yol = [new Yol(a.yollar[0]), new Yol(a.yollar[1])];
    const n = Math.min(70, Math.max(1, kapasite.cizgi));
    this.atim = k.nokta(n, nokta * 0.95, renkler.gradyan);
    this.atimFaz = Array.from({ length: n }, () => this.tohum());
    this.cizgiMal = new THREE.MeshBasicMaterial({ color: renkler.gradyan, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.cizgiSahibi = a.grup ?? null;
    if (a.grup) a.grup.add(this.ar.p, this.ek.p, this.atim.p);
    this.ayarla(a.artilar, a.eksiler, a.cizgiler);
  }
  /** Yük ve alan çizgisi konumlarını yenile (parça biçim değiştirince). */
  ayarla(artilar: V3[], eksiler: V3[], cizgiler: Cizgi[]) {
    const kar = (d: V3[]) => { const c = [...d]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(this.tohum() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; };
    this.artilar = kar(artilar); this.eksiler = kar(eksiler); this.lines = cizgiler;
    const gorunur = this.cizgiler?.visible ?? false, ust = this.cizgiler?.parent ?? this.cizgiSahibi ?? this.ar.p.parent;
    if (this.cizgiler) { this.cizgiler.removeFromParent(); this.cizgiler.geometry.dispose(); this.cizgiler.dispose(); this.cizgiler = null; }
    if (!cizgiler.length) return;
    const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(this.a.cizgiYaricap ?? 0.016, this.a.cizgiYaricap ?? 0.016, 1, 6), this.cizgiMal, cizgiler.length);
    const q = new THREE.Matrix4(), yon = new THREE.Vector3(), orta = new THREE.Vector3(), dik = new THREE.Quaternion(), ol = new THREE.Vector3();
    cizgiler.forEach(([b, s], i) => {
      yon.copy(s).sub(b); const boy = yon.length(); orta.copy(b).add(s).multiplyScalar(0.5);
      dik.setFromUnitVectors(new THREE.Vector3(0, 1, 0), yon.normalize());
      m.setMatrixAt(i, q.compose(orta, dik, ol.set(1, boy, 1)));
    });
    m.frustumCulled = false; m.renderOrder = 4; m.visible = gorunur;
    ust?.add(m);
    this.cizgiler = m;
  }
  gorunur(acik: boolean) { if (this.cizgiler) this.cizgiler.visible = acik; }
  /** q: 0..1 levhadaki yük, e: 0..1 alan, ak: −1..1 akım, ters: yük işaretleri yer değiştirir. */
  guncelle(q: number, e: number, ak: number, dt: number, ters = false) {
    const u = sinirla(q, 0, 1), [kA, kE] = ters ? [this.eksiler, this.artilar] : [this.artilar, this.eksiler], cizgiler = this.lines;
    const say = (n: number) => (u > 0 && n > 0 ? Math.max(1, Math.round(n * u)) : 0);
    this.ar.yaz(say(kA.length), (i, v) => v.copy(kA[i]));
    this.ek.yaz(say(kE.length), (i, v) => v.copy(kE[i]));
    this.cizgiMal.opacity = 0.85 * sinirla(e, 0, 1) ** 0.7;
    const hareket = Math.abs(ak) > 0.02;
    for (let i = 0; i < 14; i++) this.faz[i] = (this.faz[i] + dt * 0.4 * ak + 1) % 1;
    this.akim[0].yaz(hareket ? 14 : 0, (i, v) => this.yol[0].yer(this.faz[i], v));
    this.akim[1].yaz(hareket ? 14 : 0, (i, v) => this.yol[1].yer(this.faz[i], v));
    const adet = e > 0.02 && cizgiler.length ? this.atimFaz.length : 0;
    for (let i = 0; i < adet; i++) this.atimFaz[i] = (this.atimFaz[i] + dt * (0.12 + 0.55 * sinirla(e, 0, 1))) % 1;
    this.atim.yaz(adet, (i, v) => { const [b, s] = cizgiler[i % cizgiler.length]; v.lerpVectors(ters ? s : b, ters ? b : s, this.atimFaz[i]); });
  }
}

// ---------------------------------------------------------------- Ortak iç: döngü, HUD, ısınma
export interface Veri { ESR: number; Rth: number; Ir: number; Tanma: number; /** dış seri direnç (Ω) */ Rdis: number; /** kaynak kaydırıcısının en büyüğü (V) */ Vmax: number }
export interface Ozel {
  /** Şu anki kapasite (F) */
  C(): number;
  /** Kaynak gerilimi (V) */
  V0(): number;
  /** 1.0 sayılacak yük (C): plakadaki nokta sayısı buna göre */
  qRef(): number;
  /** HUD'a eklenecek özel satırlar */
  hud(d: { v: number; i: number; T: number }): Record<string, string>;
  kare?(d: { v: number; i: number; dt: number; T: number; faz: string; acik: boolean; q: number; e: number }): void;
  /** Yük çarpanı (1 = normal): ters bağlı elektrolitikte oksit tutmadığı için düşer */
  yuk?(): number;
  /** ESR dışındaki ek ısı gücü (W): ters bağlı elektrolitikteki kaçak */
  ekGuc?(): number;
  egri?(s: number): Egri;
  secenek?(id: string, v: string): void;
  calistir?(a: boolean): void;
  ters?(): boolean;
  /** Ortam sıcaklığı, varsayılan 25 °C */
  ortam?(): number;
  /** Isınma kaydırıcısının adı, varsayılan 'dalga' */
  dalga?(): number;
}
const TAU_ANIM = 1.3; // ekranda 1 τ kaç saniye sürsün
export function ortakIc(k: Kap, veri: Veri, alan: AlanYuk, isiMal: THREE.MeshStandardMaterial[], ozel: Ozel): Ic {
  let s = 0, dT = 0, acik = false;
  const sicak = new THREE.Color('#ff5a1e'), kavruk = new THREE.Color('#3a2418');
  const taban = isiMal.map((m) => m.color.clone());
  const Rt = veri.Rdis + veri.ESR;
  const dalga = () => (ozel.dalga ? ozel.dalga() : k.sayi('dalga') || 0);
  const ortam = () => (ozel.ortam ? ozel.ortam() : 25);
  const boya = (frac: number) => {
    const u = sinirla((frac - 0.55) / 0.55, 0, 1);
    isiMal.forEach((m, i) => { m.emissive.copy(sicak).multiplyScalar(u * 0.85); m.color.copy(taban[i]).lerp(kavruk, u * 0.4); });
  };
  const durum = () => F.donguDurum(s, ozel.V0(), Rt);
  return {
    secenek(id, v) { ozel.secenek?.(id, v); },
    calistir(a) { acik = a; alan.gorunur(a); if (!a) { s = 0; dT = 0; boya(0); alan.guncelle(0, 0, 0, 0); } ozel.calistir?.(a); },
    adim(dt, a) {
      acik = a;
      if (!a) return;
      s += dt / TAU_ANIM;
      const d = durum(), C = ozel.C(), V0 = Math.max(ozel.V0(), 1e-9);
      const hedef = F.isinma(F.esrGucu(Math.hypot(dalga(), d.i), veri.ESR) + (ozel.ekGuc?.() ?? 0), veri.Rth);
      dT += (hedef - dT) * sinirla(dt / 1.6, 0, 1);
      const q = (ozel.yuk?.() ?? 1) * (C * d.v) / Math.max(ozel.qRef(), 1e-30), e = d.v / V0;
      alan.guncelle(q, e, d.i / (V0 / Rt), dt, ozel.ters?.() ?? false);
      boya((ortam() + dT) / veri.Tanma);
      ozel.kare?.({ v: d.v, i: d.i, dt, T: dT, faz: d.faz, acik: a, q, e });
    },
    hud() {
      // Oksit tutmuyorsa (ters bağlı) gösterilen kapasite de düşer; Q = C·v ve E = ½C·v² ekranda hep tutsun
      const C = ozel.C() * (acik ? ozel.yuk?.() ?? 1 : 1), d = durum(), P = F.esrGucu(Math.hypot(dalga(), d.i), veri.ESR) + (ozel.ekGuc?.() ?? 0);
      const yaz = (x: string) => (acik ? x : '—');
      return {
        c: F.kapasiteYaz(C), tau: birimYaz(Rt * C, 's'),
        v: yaz(F.gerilimYaz(d.v)), q: yaz(birimYaz(C * d.v, 'C')), e: yaz(birimYaz(F.enerji(C, d.v), 'J')),
        i: yaz(birimYaz(d.i, 'A')), p: yaz(birimYaz(P, 'W')), dt: yaz(`+${F.ondalik(dT, 1)} °C`),
        ...ozel.hud({ v: d.v, i: d.i, T: dT }),
      };
    },
    egri: ozel.egri ? () => ozel.egri!(s) : undefined,
  };
}
/** Dolma-boşalma eğrisi: bir döngünün v/V0 değeri ve o anki nokta. */
export function donguEgrisi(s: number, V0: number, Rt: number): Egri {
  const n = 90, noktalar: [number, number][] = Array.from({ length: n + 1 }, (_, i) => { const u = (F.DONGU_SURE * i) / n; return [u, F.donguDurum(u, V0, Rt).v / Math.max(V0, 1e-9)]; });
  const u = ((s % F.DONGU_SURE) + F.DONGU_SURE) % F.DONGU_SURE, d = F.donguDurum(u, V0, Rt);
  return { xAd: 'zaman (τ)', yAd: 'v / V₀', noktalar, simdi: [u, d.v / Math.max(V0, 1e-9)], x: [0, F.DONGU_SURE], y: [0, 1], xYaz: (x) => `${F.ondalik(x, 0)} τ`, yYaz: (y) => F.ondalik(y, 2) };
}
export { kur, donel, Noktalar, Yol, P, TAU };
export type { Ic, Kap, BilesenModeli, BilesenTanimi, Egri, ModelAyar };
