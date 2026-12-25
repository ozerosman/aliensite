// DİRENÇ AİLESİNİN 3B MODELLERİ (v0.17.1): Three.js geometrisi, hepsi kodda. Parça kimlikleri direnc.tanim.ts ile aynı.
// 1 birim = 1 mm, z yukarı. Eksenli parçalar x boyunca uzanır; kaplama y = 0 düzleminden ikiye ayrılır.
import * as THREE from 'three';
import type { BilesenModeli, BilesenTanimi, Egri, ModelAyar } from './tanim.ts';
import * as F from './direnc-fizik.ts';

export const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const TAU = 2 * Math.PI;

/** Tohumlu rastgele: model her açılışta aynı. */
function rastgele(t: number) {
  return () => { t = (t + 0x6d2b79f5) | 0; let a = Math.imul(t ^ (t >>> 15), 1 | t); a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a; return ((a ^ (a >>> 14)) >>> 0) / 4294967296; };
}

let yuvarlak: THREE.DataTexture | null = null;
function noktaMal(renk: string, boy: number): THREE.PointsMaterial {
  if (!yuvarlak) {
    const n = 32, d = new Uint8Array(n * n * 4);
    for (let i = 0; i < n * n; i++) {
      const r = Math.hypot((i % n) - 15.5, Math.floor(i / n) - 15.5) / 15.5;
      d.set([255, 255, 255, 255 * Math.min(1, Math.max(0, (1 - r) * 2.2))], i * 4);
    }
    yuvarlak = new THREE.DataTexture(d, n, n);
    yuvarlak.needsUpdate = true;
  }
  return new THREE.PointsMaterial({ color: renk, size: boy, map: yuvarlak, transparent: true, depthWrite: false, toneMapped: false });
}

/** Belli sayıda nokta; konumu her karede `yer(i)` verir. */
export class Noktalar {
  p: THREE.Points;
  n: number;
  constructor(n: number, renk: string, boy: number) {
    this.n = n;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.p = new THREE.Points(g, noktaMal(renk, boy));
    this.p.frustumCulled = false;
    this.p.visible = false;
    this.p.renderOrder = 5;
  }
  yaz(kac: number, yer: (i: number, v: THREE.Vector3) => void) {
    const a = this.p.geometry.attributes.position as THREE.BufferAttribute;
    const v = P(0, 0, 0);
    kac = Math.max(0, Math.min(this.n, Math.round(kac)));
    for (let i = 0; i < kac; i++) { yer(i, v); a.setXYZ(i, v.x, v.y, v.z); }
    this.p.geometry.setDrawRange(0, kac);
    a.needsUpdate = true;
  }
}

/** Kırık çizgi boyunca yer: s 0..1, uzunluğa göre. */
export class Yol {
  private ks: number[] = [0];
  n: THREE.Vector3[];
  constructor(n: THREE.Vector3[]) { this.n = n; for (let i = 1; i < n.length; i++) this.ks.push(this.ks[i - 1] + n[i].distanceTo(n[i - 1])); }
  get boy() { return this.ks[this.ks.length - 1]; }
  yer(s: number, v: THREE.Vector3) {
    const h = (((s % 1) + 1) % 1) * this.boy;
    let a = 0, b = this.ks.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (this.ks[m] <= h) a = m; else b = m; }
    v.lerpVectors(this.n[a], this.n[b], (h - this.ks[a]) / (this.ks[b] - this.ks[a] || 1));
  }
}

/** [x, r] profilini x ekseni çevresinde döndürür. yari: 'on' (y<0), 'arka' (y>0) ya da tam. */
export function donel(profil: [number, number][], yari?: 'on' | 'arka', dilim = 48): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(profil.map(([x, r]) => new THREE.Vector2(r, x)), dilim, yari === 'arka' ? Math.PI : 0, yari ? Math.PI : TAU);
  return g.rotateZ(-Math.PI / 2);
}
export const silindirX = (r: number, x0: number, x1: number) => new THREE.CylinderGeometry(r, r, x1 - x0, 40).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, 0, 0);
export const diskY = (r: number, y0: number, y1: number) => new THREE.CylinderGeometry(r, r, y1 - y0, 56).translate(0, (y0 + y1) / 2, 0);
export const diskZ = (r: number, z0: number, z1: number) => new THREE.CylinderGeometry(r, r, z1 - z0, 64).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2);
export const kutu = (x: number, y: number, z: number, w: number, d: number, h: number) => new THREE.BoxGeometry(w, d, h).translate(x, y, z);
export const boru = (n: THREE.Vector3[], r: number, par = n.length * 3) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(n, false, 'centripetal'), par, r, 10);

export interface Ic {
  secenek(id: string, v: string): void;
  adim?(dt: number, acik: boolean): void;
  /** Çalıştır açıldı ya da kapandı (v0.34). */
  calistir?(acik: boolean): void;
  hud(): Record<string, string>;
  egri?(): Egri;
}
export interface Kap {
  t: BilesenTanimi;
  /** Tanımdaki malzemeyle parça ekler (birden çok geometri olabilir). */
  ekle(id: string, ...g: THREE.BufferGeometry[]): THREE.Group;
  mal(id: string): THREE.MeshStandardMaterial;
  nokta(n: number, boy: number, renk?: string): Noktalar;
  deger(id: string): string;
  sayi(id: string): number;
}

export function kur(t: BilesenTanimi, ayar: ModelAyar, icKur: (k: Kap) => Ic): BilesenModeli {
  const kok = new THREE.Group();
  const parcalar = new Map<string, THREE.Object3D>();
  const maller = new Map<string, THREE.MeshStandardMaterial>();
  const noktalar: Noktalar[] = [];
  const degerler = { ...ayar.secenekler };
  const mal = (id: string) => {
    let m = maller.get(id);
    if (!m) {
      const v = t.parcalar.find((p) => p.id === id)!.malzeme;
      const op = v.opaklik ?? 1;
      maller.set(id, (m = new THREE.MeshStandardMaterial({ color: v.renk, metalness: v.metalik ?? 0, roughness: v.puruz ?? 0.5, transparent: op < 1, opacity: op, depthWrite: op >= 1, side: THREE.DoubleSide })));
    }
    return m;
  };
  const ic = icKur({
    t, mal,
    ekle(id, ...g) {
      let grup = parcalar.get(id) as THREE.Group | undefined;
      if (!grup) { grup = new THREE.Group(); grup.name = id; parcalar.set(id, grup); kok.add(grup); }
      for (const x of g) grup.add(new THREE.Mesh(x, mal(id)));
      return grup;
    },
    nokta(n, boy, renk = ayar.aki) { const x = new Noktalar(n, renk, boy); noktalar.push(x); kok.add(x.p); return x; },
    deger: (id) => degerler[id],
    sayi: (id) => Number(degerler[id]),
  });
  let acik = false;
  return {
    kok, parcalar,
    secenek(id, v) { degerler[id] = v; ic.secenek(id, v); ic.adim?.(0, acik); },
    calistir(a) { acik = a; for (const x of noktalar) x.p.visible = a; ic.calistir?.(a); },
    adim: (dt) => ic.adim?.(dt, acik),
    hud: () => ic.hud(),
    egri: ic.egri ? () => ic.egri!() : undefined,
    yokEt() {
      kok.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const x of ([] as THREE.Material[]).concat(m.material ?? [])) { (x as THREE.MeshStandardMaterial).map !== yuvarlak && (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); }
      });
    },
  };
}
const orneklem = (a: number, b: number, n: number, f: (x: number) => number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const x = a + ((b - a) * i) / n; return [x, f(x)]; });

// ---------------------------------------------------------------- Karbon ve metal film
function filmGeo(f: F.Film, oran: number): THREE.BufferGeometry {
  const N = 120, x0 = -f.boy / 2, x1 = f.boy / 2, son = f.boy * oran;
  const k: number[] = [], nr: number[] = [];
  const dort = (p0: number, p1: number, a0: number, b0: number, a1: number, b1: number) => {
    const v = (x: number, p: number) => { k.push(x, f.r * Math.cos(p), f.r * Math.sin(p)); nr.push(0, Math.cos(p), Math.sin(p)); };
    v(a0, p0); v(b0, p0); v(b1, p1); v(a0, p0); v(b1, p1); v(a1, p1);
  };
  const kis = (x: number) => Math.min(x1, Math.max(x0, x));
  for (let i = 0; i < N; i++) {
    const p0 = (TAU * i) / N, p1 = (TAU * (i + 1)) / N;
    const g = (j: number, p: number) => x0 + f.adim * (j + p / TAU); // j. oluğun ortası
    const varMi = (j: number) => j >= 0 && f.adim * (j + (i + 0.5) / N) <= son;
    for (let j = -1; j === -1 || varMi(j); j++) {
      const s = varMi(j + 1);
      const a = (p: number) => (j < 0 ? x0 : kis(g(j, p) + f.oluk / 2));
      const b = (p: number) => (s ? kis(g(j + 1, p) - f.oluk / 2) : x1);
      if (b(p0) > a(p0) || b(p1) > a(p1)) dort(p0, p1, a(p0), Math.max(a(p0), b(p0)), a(p1), Math.max(a(p1), b(p1)));
    }
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(k, 3));
  o.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3));
  return o;
}
const filmKur = (metal: boolean) => (k: Kap): Ic => {
  const f = metal ? F.METAL : F.KARBON;
  const seri = metal ? F.E96 : F.E24;
  // Köpek kemiği biçimli kaplama
  const profil: [number, number][] = [[-3.2, 0.32], [-3.15, 0.8], [-2.95, 1.1], [-2.6, 1.2], [-2.2, 1.17], [-1.75, 1.03], [0, 1.0], [1.75, 1.03], [2.2, 1.17], [2.6, 1.2], [2.95, 1.1], [3.15, 0.8], [3.2, 0.32]];
  const rAt = (x: number) => { for (let i = 1; i < profil.length; i++) if (x <= profil[i][0]) { const [a, b] = [profil[i - 1], profil[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); } return 0.3; };
  const yerler = metal ? [-2.4, -1.35, -0.6, 0.15, 2.4] : [-2.4, -1.2, -0.3, 2.4];
  const bantMal = yerler.map(() => new THREE.MeshStandardMaterial({ roughness: 0.4 }));
  for (const y of ['on', 'arka'] as const) {
    const g = k.ekle(`kaplama-${y}`, donel(profil, y));
    yerler.forEach((x, i) => {
      const w = 0.19;
      const b = new THREE.Mesh(donel([-1, -0.5, 0, 0.5, 1].map((u) => [x + u * w, rAt(x + u * w) + 0.012] as [number, number]), y), bantMal[i]);
      g.add(b);
    });
  }
  k.ekle('cubuk', silindirX(f.r - 0.03, -2.9, 2.9));
  const filmMesh = new THREE.Mesh(new THREE.BufferGeometry(), k.mal('film'));
  k.ekle('film').add(filmMesh);
  k.ekle('kapak', silindirX(0.93, -2.95, -2.35), silindirX(0.93, 2.35, 2.95));
  k.ekle('bacak', silindirX(0.3, -7, -2.95), silindirX(0.3, 2.95, 7));
  const akim = k.nokta(90, 0.34);
  let yol = new Yol([P(-7, 0, 0), P(7, 0, 0)]);
  let faz = 0;
  let std = 0, kod: string[] = [];
  const hesap = () => F.filmDirenc(f, k.sayi('kesik'));
  function yenile() {
    const o = k.sayi('kesik');
    filmMesh.geometry.dispose();
    filmMesh.geometry = filmGeo(f, o);
    std = F.enYakin(hesap().R, seri);
    kod = F.degerdenKod(std, metal ? 5 : 4, metal ? 1 : 5)!;
    kod.forEach((id, i) => { const b = F.bantBul(id); bantMal[i].color.set(b.renk); bantMal[i].metalness = b.basamak === undefined ? 0.8 : 0; });
    // Akım: bacak → kapak → şeridin ortası → bacak
    const R = f.r + 0.06, n = [P(-7, 0, 0), P(-2.95, 0, 0), P(-2.75, 0, -0.95), P(-f.boy / 2, R, 0)];
    const tur = (f.boy * o) / f.adim;
    for (let i = 0; i <= tur * 40; i++) { const p = (TAU * i) / 40; n.push(P(Math.min(f.boy / 2, -f.boy / 2 + f.adim * (p / TAU + 0.5 - (tur < 0.5 ? 0.5 : 0))), R * Math.cos(p), R * Math.sin(p))); }
    const ps = TAU * tur;
    n.push(P(f.boy / 2, R * Math.cos(ps), R * Math.sin(ps)), P(2.75, 0.95 * Math.cos(ps), 0.95 * Math.sin(ps)), P(2.95, 0, 0), P(7, 0, 0));
    yol = new Yol(n);
  }
  yenile();
  return {
    secenek: (id) => id === 'kesik' && yenile(),
    adim(dt) { faz += (dt * 5) / yol.boy; akim.yaz(yol.boy / 0.75, (i, v) => yol.yer(faz + (i * 0.75) / yol.boy, v)); },
    hud() {
      const h = hesap(), ppm = metal ? 50 : -450, d = F.tcrKayma(ppm, k.sayi('sicaklik'));
      return {
        yol: `${F.ondalik(h.yol, 1)} mm`, en: `${F.ondalik(h.en, 2)} mm`, r: F.ohmYaz(h.R), std: `${F.ohmYaz(std)} ±%${metal ? 1 : 5}`,
        kayma: `${metal && d ? '±' : d > 0 ? '+' : ''}${F.ondalik(metal ? Math.abs(d * 100) : d * 100, 2)} %`,
      };
    },
    egri: () => ({ xAd: 'kesik (%)', yAd: 'R (Ω)', logY: true, noktalar: orneklem(0, 100, 60, (x) => F.filmDirenc(f, x / 100).R), simdi: [k.sayi('kesik') * 100, hesap().R], yYaz: F.ohmYaz }),
  };
};

// ---------------------------------------------------------------- Telli
const telliKur = (k: Kap): Ic => {
  const { tur, yaricap: r, boy } = F.TELLI;
  for (const y of ['on', 'arka'] as const) k.ekle(`kaplama-${y}`, kutu(0, y === 'on' ? -2 : 2, 0, 22, 4, 8));
  k.ekle('cubuk', silindirX(r - 0.12, -9, 9));
  k.ekle('bacak', silindirX(2.15, -9.6, -8.4), silindirX(2.15, 8.4, 9.6), silindirX(0.4, -17, -9.6), silindirX(0.4, 9.6, 17));
  const sarmal = (n: number, yon: number, R: number) => { const s = n * 24; return Array.from({ length: s + 1 }, (_, i) => { const u = i / s, p = yon * TAU * n * u; return P(-boy / 2 - 0.4 + (boy + 0.8) * u, R * Math.sin(p), R * Math.cos(p)); }); };
  const telGrup = k.ekle('tel');
  let yollar: Yol[] = [];
  const akim = k.nokta(420, 0.75);
  let faz = 0;
  const L = () => (k.deger('sarim') === 'tek' ? F.bobinL(tur, r, boy) : 0);
  const guc = () => k.sayi('akim') ** 2 * F.TELLI.R;
  const T = () => 25 + F.TELLI.isilDirenc * guc();
  function yenile() {
    for (const c of [...telGrup.children]) { (c as THREE.Mesh).geometry.dispose(); telGrup.remove(c); }
    const s = k.deger('sarim') === 'tek' ? [sarmal(tur, 1, r)] : [sarmal(tur / 2, 1, r), sarmal(tur / 2, -1, r + 0.2)];
    yollar = s.map((n) => new Yol([P(-17, 0, 0), P(-9.6, 0, 0), ...n.map((v) => P(v.x, v.y * 1.1, v.z * 1.1)), P(9.6, 0, 0), P(17, 0, 0)]));
    for (const n of s) telGrup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(n), n.length, 0.1, 6), k.mal('tel')));
  }
  function isi() {
    // Tel ancak Draper noktasından (≈ 525 °C) sonra gözle görülür kızarır
    const m = k.mal('tel');
    m.emissive.set('#ff3a12');
    m.emissiveIntensity = Math.max(0, Math.min(1.6, (T() - F.DRAPER) / 130));
  }
  yenile(); isi();
  return {
    secenek(id) { if (id === 'sarim') yenile(); if (id === 'akim') isi(); },
    adim(dt) {
      faz += (dt * 26 * k.sayi('akim')) / yollar[0].boy;
      const her = Math.floor(akim.n / yollar.length);
      akim.yaz(k.sayi('akim') > 0 ? akim.n : 0, (i, v) => yollar[Math.min(yollar.length - 1, Math.floor(i / her))].yer(faz + (i % her) / her, v));
    },
    hud: () => ({
      p: F.birimYaz(guc(), 'W'), oran: guc() <= F.TELLI.anma ? `%${Math.round((guc() / F.TELLI.anma) * 100)}` : `${F.ondalik(guc() / F.TELLI.anma, 1)} katı: aşırı yük`,
      t: `${Math.round(T())} °C${T() > F.DRAPER ? ' · kızarıyor' : ''}`, l: L() ? F.birimYaz(L(), 'H') : '≈ 0', z: F.ohmYaz(F.empedans(F.TELLI.R, L(), 10 ** k.sayi('frekans'))),
    }),
    egri: () => ({ xAd: 'frekans', yAd: '|Z| (Ω)', logY: true, noktalar: orneklem(2, 8, 80, (x) => F.empedans(F.TELLI.R, L(), 10 ** x)), simdi: [k.sayi('frekans'), F.empedans(F.TELLI.R, L(), 10 ** k.sayi('frekans'))], y: [5, 2000], xYaz: (x) => F.birimYaz(10 ** x, 'Hz'), yYaz: F.ohmYaz }),
  };
};

// ---------------------------------------------------------------- SMD
const smdKur = (k: Kap): Ic => {
  const W = 0.95, FL = 1.25; // filmin eni ve boyu
  const parca = (x: number, y: number, L: number, w: number, h: number, uc: number) => [kutu(x, y, h / 2, L - 2 * uc, w, h)];
  const uclar = (x: number, y: number, L: number, w: number, h: number, uc: number) => [-1, 1].map((s) => kutu(x + s * (L / 2 - uc / 2), y, h / 2, uc, w + 0.03, h + 0.03));
  k.ekle('taban', kutu(0, 0, 0.225, 1.9, 1.25, 0.45));
  k.ekle('uc', ...uclar(0, 0, 2, 1.25, 0.47, 0.32));
  const film = new THREE.Mesh(new THREE.BufferGeometry(), k.mal('film'));
  k.ekle('film').add(film);
  const camMal = k.mal('cam');
  const cam = k.ekle('cam', kutu(0, 0, 0.51, 1.36, 1.2, 0.05));
  const yaziMal = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false });
  const yazi = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6).translate(0, 0, 0.545), yaziMal);
  cam.add(yazi);
  void camMal;
  // Öbür boylar: arka sırada, aynı ölçekte
  const sira: [number, number, number, number][] = [[-2.0, 1, 0.5, 0.35], [-0.35, 1.6, 0.8, 0.45], [2.05, 3.2, 1.6, 0.55]];
  const boylar = k.ekle('boylar', ...sira.flatMap(([x, L, w, h]) => parca(x, 2.1, L, w, h, L * 0.16)));
  for (const [x, L, w, h] of sira) for (const g of uclar(x, 2.1, L, w, h, L * 0.16)) boylar.add(new THREE.Mesh(g, k.mal('uc')));
  const akim = k.nokta(140, 0.075);
  const rnd = rastgele(5);
  const seritler = Array.from({ length: 140 }, () => [rnd(), rnd()]);
  let faz = 0;
  // Oluk x = −0.1'de, +y kenarından içeri girer; akım çizgileri kalan aralığa sıkışır
  const ust = (x: number) => W / 2 - k.sayi('oluk') * W * Math.exp(-(((x + 0.1) / 0.3) ** 2));
  function yenile() {
    const d = k.sayi('oluk') * W, s = new THREE.Shape(), y = W / 2, x = FL / 2, o = 0.035;
    s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y);
    if (d > 0) { s.lineTo(-0.1 + o, y); s.lineTo(-0.1 + o, y - d); s.lineTo(-0.1 - o, y - d); s.lineTo(-0.1 - o, y); }
    s.lineTo(-x, y); s.closePath();
    film.geometry.dispose();
    film.geometry = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false }).translate(0, 0, 0.455);
  }
  function kodYaz() {
    if (typeof document === 'undefined') return;
    const t = document.createElement('canvas');
    t.width = 512; t.height = 256;
    const c = t.getContext('2d')!;
    c.fillStyle = '#eef1f7'; c.font = '600 190px "Space Grotesk Variable", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(k.deger('kod'), 256, 136, 480);
    yaziMal.map?.dispose();
    yaziMal.map = new THREE.CanvasTexture(t);
    yaziMal.map.colorSpace = THREE.SRGBColorSpace;
    yaziMal.map.anisotropy = 8;
    yaziMal.needsUpdate = true;
  }
  yenile(); kodYaz();
  return {
    secenek(id) { if (id === 'oluk') yenile(); if (id === 'kod') kodYaz(); },
    adim(dt) {
      faz += dt * 0.35;
      akim.yaz(akim.n, (i, v) => {
        const x = -FL / 2 + FL * ((seritler[i][0] + faz) % 1), u = 0.04 + 0.92 * seritler[i][1];
        v.set(x, -W / 2 + u * (ust(x) + W / 2), 0.5);
      });
    },
    hud() {
      const kod = k.deger('kod'), r = F.smdKod(kod)!;
      const okunus = r === 0 ? 'köprü: 0 Ω' : kod.includes('R') ? 'R ondalık virgülü' : `${kod.slice(0, -1)} × 10${'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(kod.at(-1))]} Ω`;
      return { okunus, r: F.ohmYaz(r), artis: `+%${F.ondalik(100 * F.lazerArtisi(k.sayi('oluk'), FL / W), 0)}` };
    },
    egri: () => ({ xAd: 'oluk derinliği (enin %’si)', yAd: 'artış (%)', noktalar: orneklem(0, 75, 50, (x) => 100 * F.lazerArtisi(x / 100, FL / W)), simdi: [k.sayi('oluk') * 100, 100 * F.lazerArtisi(k.sayi('oluk'), FL / W)] }),
  };
};

// ---------------------------------------------------------------- Potansiyometre
const potKur = (k: Kap): Ic => {
  const R0 = 10000, V = 5;
  const aciAt = (x: number) => (225 - 270 * x) * (Math.PI / 180); // sol alttan saat yönünde sağ alta
  k.ekle('taban', diskZ(8, 0, 1), kutu(0, -8, 0.5, 14, 4, 1));
  // İz: yay şeridi, köşe renkleri o noktanın gerilimi
  const N = 160, iz = new THREE.RingGeometry(5, 7, N, 1, aciAt(1), 1.5 * Math.PI).translate(0, 0, 1.05);
  iz.setAttribute('color', new THREE.BufferAttribute(new Float32Array(iz.attributes.position.count * 3), 3));
  const izMal = k.mal('iz');
  izMal.vertexColors = true;
  k.ekle('iz', iz);
  const halka = new THREE.RingGeometry(1.9, 3, 48).translate(0, 0, 1.05);
  const orta = k.ekle('bacak', ...[-5, 0, 5].map((x) => kutu(x, -11.5, 0.7, 1.6, 7, 0.4)), halka, kutu(0, -5.4, 1.03, 0.9, 5.4, 0.04));
  void orta;
  const silecek = k.ekle('silecek', kutu(3.4, 0, 1.9, 6, 1.1, 0.25), kutu(6, 0, 1.45, 0.7, 1, 0.75), kutu(2.4, 0, 1.45, 0.7, 1, 0.75), diskZ(1.7, 1.7, 2.3));
  const mil = k.ekle('mil', diskZ(3, 2.4, 13), kutu(0.7, 0, 15.5, 4.2, 5.2, 5));
  const y2 = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2);
  k.ekle('kapak', y2(new THREE.LatheGeometry([[8.3, 0.4], [8.3, 6], [3.6, 6], [3.6, 11], [3.15, 11], [3.15, 5.6], [7.9, 5.6], [7.9, 0.4]].map(([r, z]) => new THREE.Vector2(r, z)), 64)));
  const akim = k.nokta(60, 1.1);
  const yol = new Yol([P(5, -15, 1.4), P(5, -8, 1.4), ...Array.from({ length: 81 }, (_, i) => { const a = aciAt(1 - i / 80); return P(6 * Math.cos(a), 6 * Math.sin(a), 1.4); }), P(-5, -8, 1.4), P(-5, -15, 1.4)]);
  let faz = 0;
  const oran = () => F.potOran(k.sayi('aci'), k.deger('iz') as 'lin' | 'log');
  function boya() {
    const c = iz.attributes.color as THREE.BufferAttribute, p = iz.attributes.position, a = new THREE.Color('#1c1f2b'), b = new THREE.Color('#ff9a3d'), r = new THREE.Color();
    for (let i = 0; i < c.count; i++) {
      let d = Math.atan2(p.getY(i), p.getX(i)) * (180 / Math.PI);
      if (d < -90) d += 360;
      r.lerpColors(a, b, F.potOran(Math.min(1, Math.max(0, (225 - d) / 270)), k.deger('iz') as 'lin' | 'log'));
      c.setXYZ(i, r.r, r.g, r.b);
    }
    c.needsUpdate = true;
  }
  const dondur = () => { silecek.rotation.z = mil.rotation.z = aciAt(k.sayi('aci')); };
  boya(); dondur();
  return {
    secenek(id) { if (id === 'iz') boya(); dondur(); },
    adim(dt) { faz += (dt * 7) / yol.boy; akim.yaz(34, (i, v) => yol.yer(faz + i / 34, v)); },
    hud: () => ({ r1: F.ohmYaz(R0 * (1 - oran())), r2: F.ohmYaz(R0 * oran()), v: `${F.ondalik(V * oran(), 2)} V` }),
    egri: () => ({ xAd: 'milin dönüşü (°)', yAd: 'orta bacak (V)', noktalar: orneklem(0, 270, 60, (x) => V * F.potOran(x / 270, k.deger('iz') as 'lin' | 'log')), simdi: [k.sayi('aci') * 270, V * oran()] }),
  };
};

// ---------------------------------------------------------------- Disk biçimli parçalar (termistör, varistör)
/** Disk içinde rastgele yerlerde, bir yüzden öbürüne giden taşıyıcılar. */
function tasiyici(k: Kap, n: number, boy: number, R: number, kalin: number) {
  const nk = k.nokta(n, boy), rnd = rastgele(11);
  const yer = Array.from({ length: n }, () => { const r = R * 0.93 * Math.sqrt(rnd()), a = TAU * rnd(); return [r * Math.cos(a), r * Math.sin(a), rnd()]; });
  let faz = 0;
  return (dt: number, kac: number) => { faz += dt * 0.35; nk.yaz(kac, (i, v) => v.set(yer[i][0], -kalin / 2 + kalin * ((yer[i][2] + faz) % 1), yer[i][1])); };
}
/** Basık küre kaplamanın bir yarısı. */
function damla(rx: number, ry: number, rz: number, yari: 'on' | 'arka') {
  const g = new THREE.SphereGeometry(1, 48, 32, yari === 'on' ? 0 : Math.PI, Math.PI).rotateX(Math.PI / 2);
  return g.scale(rx, ry, rz);
}
const termistorKur = (k: Kap): Ic => {
  const R = 2.3, h = 0.9;
  for (const y of ['on', 'arka'] as const) k.ekle(`kaplama-${y}`, damla(2.85, 1.4, 2.95, y));
  k.ekle('oksit', diskY(R, -h / 2, h / 2));
  k.ekle('elektrot', diskY(R * 0.92, -h / 2 - 0.07, -h / 2), diskY(R * 0.92, h / 2, h / 2 + 0.07));
  k.ekle('bacak', boru([P(1.2, -h / 2 - 0.2, 0.8), P(1.2, -h / 2 - 0.2, -2.4), P(1.27, 0, -3.6), P(1.27, 0, -11)], 0.22, 40), boru([P(-1.2, h / 2 + 0.2, 0.8), P(-1.2, h / 2 + 0.2, -2.4), P(-1.27, 0, -3.6), P(-1.27, 0, -11)], 0.22, 40));
  const at = tasiyici(k, 420, 0.24, R, h);
  const f = () => (k.deger('tur') === 'ntc' ? F.ntcDirenc : F.ptcDirenc);
  const enAz = () => (k.deger('tur') === 'ntc' ? F.ntcDirenc(170) : F.PTC.R25);
  const T = () => k.sayi('sicaklik');
  return {
    secenek: () => {},
    adim: (dt) => at(dt, Math.max(1, 420 * (enAz() / f()(T())))),
    hud() {
      const r = f()(T()), o = r / f()(25), e = (f()(T() + 0.5) / f()(T() - 0.5) - 1) * 100;
      return { r: F.ohmYaz(r), oran: o >= 1 ? `${F.ondalik(o, o < 10 ? 2 : 0)} katı` : `${F.ondalik(1 / o, 1 / o < 10 ? 2 : 0)} kat küçük`, egim: `${e > 0 ? '+' : ''}${F.ondalik(e, 1)} %` };
    },
    egri: () => ({ xAd: 'sıcaklık (°C)', yAd: 'R', logY: true, noktalar: orneklem(-20, 170, 120, f()), simdi: [T(), f()(T())], yYaz: F.ohmYaz }),
  };
};

const movKur = (k: Kap): Ic => {
  const R = 5.6, h = 2, rnd = rastgele(3);
  for (const y of ['on', 'arka'] as const) k.ekle(`kaplama-${y}`, damla(7, 2.6, 7, y));
  k.ekle('elektrot', diskY(R * 0.93, -h / 2 - 0.12, -h / 2), diskY(R * 0.93, h / 2, h / 2 + 0.12));
  k.ekle('bacak', boru([P(2.6, -1.3, 2), P(2.6, -1.3, -6), P(3.75, 0, -8.5), P(3.75, 0, -20)], 0.4, 50), boru([P(-2.6, 1.3, 2), P(-2.6, 1.3, -6), P(-3.75, 0, -8.5), P(-3.75, 0, -20)], 0.4, 50));
  // Taneler: sıkı dizilmiş, biraz kaydırılmış çok yüzlüler
  const yer: THREE.Vector3[] = [], a = 1.02;
  for (let j = 0; j < 2; j++) for (let s = -7; s <= 7; s++) for (let i = -7; i <= 7; i++) {
    const v = P((i + (s & 1) / 2 + j * 0.5) * a + (rnd() - 0.5) * 0.2, -0.5 + j + (rnd() - 0.5) * 0.12, s * a * 0.87 + j * 0.3 + (rnd() - 0.5) * 0.2);
    if (Math.hypot(v.x, v.z) < R - 0.35) yer.push(v);
  }
  const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.6, 0), k.mal('taneler'), yer.length);
  k.mal('taneler').flatShading = true;
  const d = new THREE.Object3D(), c = new THREE.Color();
  yer.forEach((v, i) => {
    d.position.copy(v); d.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); d.scale.set(1, 0.86, 1); d.updateMatrix();
    m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.setHSL(0.13 + rnd() * 0.05, 0.12, 0.42 + rnd() * 0.26));
  });
  k.ekle('taneler').add(m);
  const at = tasiyici(k, 420, 0.62, R, h + 0.4);
  const V = () => k.sayi('gerilim');
  const say = () => { const i = F.movAkim(V()); return V() <= 0 ? 0 : Math.max(0, (Math.log10(i) + 6) / 8.5) * 420; }; // 1 µA → 0
  return {
    secenek: () => {},
    adim: (dt) => at(dt, say()),
    hud() { const i = F.movAkim(V()); return { i: F.birimYaz(i, 'A'), r: V() > 0 && i > 1e-15 ? F.ohmYaz(V() / i) : '∞', p: F.birimYaz(V() * i, 'W') }; },
    egri: () => ({ xAd: 'gerilim (V)', yAd: 'akım', logY: true, y: [1e-6, 1e3], noktalar: orneklem(300, 750, 90, F.movAkim), simdi: [V(), F.movAkim(V())], x: [200, 750], yYaz: (y) => F.birimYaz(y, 'A') }),
  };
};

// ---------------------------------------------------------------- LDR
const ldrKur = (k: Kap): Ic => {
  const R = 2.5;
  k.ekle('taban', diskZ(R, 0, 1.3));
  // Zikzağın orta çizgisi: disk içinde kalan yatay geçişler
  const orta: [number, number][] = [];
  const satir = 6, ara = 0.66;
  for (let s = 0; s < satir; s++) {
    const y = (s - (satir - 1) / 2) * ara, x = Math.sqrt((R - 0.42) ** 2 - y * y) - 0.05, yon = s % 2 ? -1 : 1;
    orta.push([-yon * x, y], [yon * x, y]);
  }
  const egri = new Yol(orta.map(([x, y]) => P(x, y, 1.42)));
  const w = 0.3, pos: number[] = [];
  // Şerit: her parça bir dikdörtgen, köşelerde küçük kare
  const dik = (x0: number, y0: number, x1: number, y1: number) => { const a = Math.min(x0, x1) - w / 2, b = Math.max(x0, x1) + w / 2, c = Math.min(y0, y1) - w / 2, d = Math.max(y0, y1) + w / 2, z = 1.41; pos.push(a, c, z, b, c, z, b, d, z, a, c, z, b, d, z, a, d, z); };
  for (let i = 1; i < orta.length; i++) {
    const [p, q] = [orta[i - 1], orta[i]];
    if (Math.abs(p[1] - q[1]) < 1e-9) dik(...p, ...q);
    else { const x = Math.sign(p[0]) * Math.min(Math.abs(p[0]), Math.abs(q[0])); dik(p[0], p[1], x, p[1]); dik(x, p[1], x, q[1]); dik(x, q[1], q[0], q[1]); }
  }
  // Zikzağın iki ucu diskin kenarına uzanır: elektrotları ikiye böler
  dik(orta[0][0], orta[0][1], orta[0][0] - 0.3, orta[0][1]);
  dik(orta.at(-1)![0], orta.at(-1)![1], orta.at(-1)![0] - 0.3, orta.at(-1)![1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  k.ekle('iz', g);
  k.ekle('elektrot', diskZ(R - 0.18, 1.3, 1.37));
  k.ekle('kapak', diskZ(R + 0.12, 0.1, 2.1));
  k.ekle('bacak', boru([P(0, -1.75, 1.45), P(0, -1.75, -1), P(0, -1.75, -9)], 0.22), boru([P(0, 1.75, 1.45), P(0, 1.75, -1), P(0, 1.75, -9)], 0.22), ...[-1.75, 1.75].map((y) => new THREE.SphereGeometry(0.24, 20, 12).translate(0, y, 1.45)));
  const foton = k.nokta(160, 0.2, '#ffe27a'), elektron = k.nokta(220, 0.17);
  const rnd = rastgele(9), fy = Array.from({ length: 160 }, () => { const r = R * Math.sqrt(rnd()), a = TAU * rnd(); return [r * Math.cos(a), r * Math.sin(a), rnd()]; });
  const ey = Array.from({ length: 220 }, () => [rnd(), rnd()]);
  let faz = 0;
  const lux = () => 10 ** k.sayi('isik');
  const pay = () => (k.sayi('isik') + 1) / 5;
  const ev = P(0, 0, 0), ev2 = P(0, 0, 0);
  return {
    secenek: () => {},
    adim(dt) {
      faz += dt * 0.6;
      foton.yaz(160 * pay(), (i, v) => v.set(fy[i][0], fy[i][1], 1.45 + 7 * (1 - ((fy[i][2] + faz) % 1))));
      elektron.yaz(220 * pay() ** 1.3, (i, v) => {
        egri.yer(ey[i][0], ev); egri.yer(ey[i][0] + 0.004, ev2);
        const tx = ev2.x - ev.x, ty = ev2.y - ev.y, l = Math.hypot(tx, ty) || 1, u = ((ey[i][1] + faz) % 1) - 0.5;
        v.set(ev.x - (ty / l) * u * w * 1.5, ev.y + (tx / l) * u * w * 1.5, 1.5);
      });
    },
    hud: () => ({ r: F.ohmYaz(F.ldrDirenc(lux())), v: `${F.ondalik(F.bolucu(5, F.ldrDirenc(lux()), 10000), 2)} V` }),
    egri: () => ({ xAd: 'ışık (lüks)', yAd: 'R', logY: true, noktalar: orneklem(-1, 4, 60, (x) => F.ldrDirenc(10 ** x)), simdi: [k.sayi('isik'), F.ldrDirenc(lux())], xYaz: (x) => F.birimYaz(10 ** x, 'lx').replace(' lx', ''), yYaz: F.ohmYaz }),
  };
};

const IC: Record<string, (k: Kap) => Ic> = {
  'karbon-film': filmKur(false), 'metal-film': filmKur(true), telli: telliKur, smd: smdKur,
  potansiyometre: potKur, termistor: termistorKur, ldr: ldrKur, varistor: movKur,
};
export const AILE_MODELLERI: Record<string, (t: BilesenTanimi, a: ModelAyar) => BilesenModeli> = Object.fromEntries(Object.entries(IC).map(([id, f]) => [id, (t: BilesenTanimi, a: ModelAyar) => kur(t, a, f)]));
