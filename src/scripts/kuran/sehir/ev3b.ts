/**
 * Temsilî Mekke evleri, ayrıntılı: kerpiç ve taş evler, saz kulübeler, kıl çadırlar.
 * Biçimler Uruk sahnesindeki ev yapımından (uruk3b.ts) esinlenir; Mekke'ye göre kaynaklarda şu kadarı var:
 * evler kerpiç ve taştan, çatılar düz ve dallarla örtülü, Kâbe'den alçak. Köşe düzensizliği, avlu, gölgelik,
 * kapı ve pencere ölçüleri, çadırın kesiti temsilîdir (yorum) ve sahnede "temsilî" etiketiyle gelir.
 */
import * as THREE from 'three';
import { dokuEkle } from './arazi3b.ts';
import { rastgele, type Ev } from './yerlesim.ts';
import type { Engel } from './yurume.ts';

const DER = Math.PI / 180;

type V3 = [number, number, number];
interface Dizi {
  p: number[];
  c: number[];
  i: number[];
}

/** Yerel (ev) → dünya dönüşümü ve birikim: malzeme ve 90 m'lik parça başına bir geometri. */
class Birikim {
  private diziler = new Map<string, Dizi>();
  private cos = 1;
  private sin = 0;
  private ox = 0;
  private oy = 0;
  private oz = 0;
  private dizi!: Dizi;
  private renk = new THREE.Color();
  parca = '';
  yerel(ev: Ev) {
    const yaw = -ev.yon * DER;
    this.cos = Math.cos(yaw);
    this.sin = Math.sin(yaw);
    this.ox = ev.x;
    this.oy = ev.z;
    this.oz = -ev.y;
    // yakında küçük, uzakta büyük parça: bakış dışını eleme yakında işe yarar, uzakta çizim çağrısı azalır
    const b = Math.max(Math.abs(ev.x), Math.abs(ev.y)) < 360 ? 90 : 360;
    this.parca = `${b}_${Math.floor(ev.x / b)}_${Math.floor(ev.y / b)}`;
  }
  sec(istenen: string) {
    const malzeme = istenen === 'karanlik' ? 'ahsap' : istenen; // ikisi de düz köşe rengi: tek çizim
    const k = `${malzeme}|${this.parca}`;
    let d = this.diziler.get(k);
    if (!d) this.diziler.set(k, (d = { p: [], c: [], i: [] }));
    this.dizi = d;
  }
  /** yerel (lx, ly, lz) → dünya; yerel -z yüzü kapı yönü */
  dunya(lx: number, ly: number, lz: number): V3 {
    return [this.ox + lx * this.cos + lz * this.sin, this.oy + ly, this.oz - lx * this.sin + lz * this.cos];
  }
  /** Düzlemsel dörtgen (a,b,c,d saat yönünün tersi görünen yüzden); düz gölgeleme için her yüz ayrı köşe. */
  dortgen(a: V3, b: V3, c: V3, d: V3, hex: number, ton = 1) {
    const D = this.dizi;
    const n = D.p.length / 3;
    this.renk.setHex(hex);
    for (const q of [a, b, c, d]) {
      const w = this.dunya(q[0], q[1], q[2]);
      D.p.push(w[0], w[1], w[2]);
      D.c.push(this.renk.r * ton * 1.2, this.renk.g * ton * 1.2, this.renk.b * ton * 1.2);
    }
    D.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  ucgen(a: V3, b: V3, c: V3, hex: number, ton = 1) {
    const D = this.dizi;
    const n = D.p.length / 3;
    this.renk.setHex(hex);
    for (const q of [a, b, c]) {
      const w = this.dunya(q[0], q[1], q[2]);
      D.p.push(w[0], w[1], w[2]);
      D.c.push(this.renk.r * ton * 1.2, this.renk.g * ton * 1.2, this.renk.b * ton * 1.2);
    }
    D.i.push(n, n + 1, n + 2);
  }
  /** Sekiz köşeli gövde: k[bit0=x,bit1=y,bit2=z] */
  govde(k: V3[], hex: number, ton = 1, altYok = false) {
    const f: [number, number, number, number][] = [
      [1, 5, 7, 3], // +x
      [4, 0, 2, 6], // -x
      [2, 3, 7, 6], // +y
      [0, 4, 5, 1], // -y
      [4, 6, 7, 5], // +z
      [0, 1, 3, 2], // -z
    ];
    f.forEach((q, ix) => {
      if (altYok && ix === 3) return;
      const sh = ix === 2 ? 1.0 : ix === 3 ? 0.7 : 0.9 + 0.1 * (ix % 2);
      // yüz listesi içe bakan sırada: dışarıdan görünmesi için tersten ver (yoksa ekran kartı dış duvarı çizmez)
      this.dortgen(k[q[0]], k[q[3]], k[q[2]], k[q[1]], hex, ton * sh);
    });
  }
  kutu(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, hex: number, ton = 1, altYok = true) {
    const k: V3[] = [];
    for (let b = 0; b < 8; b++) k.push([cx + ((b & 1) - 0.5) * sx, cy + (((b >> 1) & 1) - 0.5) * sy, cz + (((b >> 2) & 1) - 0.5) * sz]);
    this.govde(k, hex, ton, altYok);
  }
  /** İki nokta arasında dört yüzlü ince çubuk (direk, kiriş, ip). */
  cubuk(a: V3, b: V3, r: number, hex: number, ton = 1) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    // dik iki yön
    let ux = -dz;
    let uy = 0;
    let uz = dx;
    let ul = Math.hypot(ux, uz);
    if (ul < 1e-4) {
      ux = 1;
      uz = 0;
      ul = 1;
    }
    ux = (ux / ul) * r;
    uz = (uz / ul) * r;
    // ikinci dik = d × u
    let vx = dy * uz - dz * uy;
    let vy = dz * ux - dx * uz;
    let vz = dx * uy - dy * ux;
    const vl = Math.hypot(vx, vy, vz) || 1;
    const dl = Math.hypot(dx, dy, dz) || 1;
    vx = (vx / vl) * r * 1;
    vy = (vy / vl) * r;
    vz = (vz / vl) * r;
    void dl;
    const c = (p: V3, s: number, t: number): V3 => [p[0] + ux * s + vx * t, p[1] + uy * s + vy * t, p[2] + uz * s + vz * t];
    const q: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) {
      const [s0, t0] = q[i];
      const [s1, t1] = q[(i + 1) % 4];
      this.dortgen(c(a, s0, t0), c(a, s1, t1), c(b, s1, t1), c(b, s0, t0), hex, 0.85 + 0.15 * (i % 2));
    }
  }
  /** Ayrı malzeme ve parça başına birleşik geometriler */
  bitir(): { malzeme: string; parca: string; geo: THREE.BufferGeometry }[] {
    const cikti: { malzeme: string; parca: string; geo: THREE.BufferGeometry }[] = [];
    for (const [k, d] of this.diziler) {
      if (!d.i.length) continue;
      const [malzeme, parca] = k.split('|');
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(d.p), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(d.c), 3));
      geo.setIndex(new THREE.BufferAttribute(new Uint32Array(d.i), 1));
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      cikti.push({ malzeme, parca, geo });
    }
    return cikti;
  }
}

export interface EvSonuc {
  grup: THREE.Group;
  /** avlu duvarları: yürüme engelleri */
  engeller: Engel[];
  /** gece ve akşam kapı/çadır ağzı ışığı: 0–1 */
  isikAyarla: (v: number) => void;
  /** ışıklı kapıların yer listesi (x, y, z): oyuncuya yakın birkaçına nokta ışık konur */
  isikli: { x: number; y: number; z: number }[];
  /** Uzaktaki ince ayrıntıyı (kapı, kiriş, direk) gizler; (x, y) kameranın yeri, uzak metre */
  ayrintiSinir: (x: number, y: number, uzak: number) => void;
  /** çizim sayıları */
  sayilar: { parca: number; uc: number };
}

const KERPIC = [0xb59a6f, 0xa88c62, 0xc0a678, 0x9d8460];
const TAS = [0x948b7b, 0x8a8172, 0xa09685];
const CATI = [0xd6bf90, 0xcab684, 0xdcc89c]; // çatı yüzeyi duvardan açık: kuşbakışında görünsün
const HASIR = [0xa88f5c, 0x9a8250, 0xb59a66];
const AHSAP = [0x5b4630, 0x4a3825, 0x6a5238];
const KIL = [0x4a3d30, 0x5a4a38, 0x6a5a44, 0x3a3026, 0x7a6850];

export function evleriKur(evler: Ev[], tohum: number, malz: { kerpic: THREE.Material; tas: THREE.Material }): EvSonuc {
  const rnd = rastgele(tohum + 4242);
  const b = new Birikim();
  const engeller: Engel[] = [];
  const isikli: { x: number; y: number; z: number }[] = [];
  const sec = <T,>(a: T[]) => a[Math.floor(rnd() * a.length) % a.length];
  const j = (s: number) => (rnd() - 0.5) * 2 * s;
  /** yerel kutu engeli → ENU yürüme engeli */
  const engel = (e: Ev, lx: number, lz: number, hx: number, hz: number) => {
    const c = Math.cos(e.yon * DER);
    const s = Math.sin(e.yon * DER);
    engeller.push({ tur: 'kutu', x: e.x + lx * c - lz * s, y: e.y - lx * s - lz * c, yariX: hx, yariY: hz, yon: e.yon });
  };

  for (const e of evler) {
    b.yerel(e);
    const W = e.boy / 2;
    const D = e.en / 2;
    const H = e.yuk;
    const ton = 0.92 + e.ton * 0.16;
    const yanik = rnd() < 0.6; // kapıda ocak ışığı
    if (e.tur === 'cadir') {
      cadirYap(b, e, rnd, yanik, isikli);
      continue;
    }
    if (e.tur === 'saz') {
      sazYap(b, e, rnd, yanik, isikli);
      continue;
    }
    const tas = e.tur === 'tas';
    const duvar = tas ? sec(TAS) : sec(KERPIC);
    const gm = tas ? 'tas' : 'govde';
    // ——— gövde: köşeleri hafif oynak, üstü düzensiz; tabana doğru hafif genişler ———
    b.sec(gm);
    const k: V3[] = [];
    const jt = 0.07;
    for (let q = 0; q < 8; q++) {
      const sx = (q & 1) * 2 - 1;
      const sy = (q >> 1) & 1;
      const sz = ((q >> 2) & 1) * 2 - 1;
      const bat = sy ? 0 : 0.1; // taban biraz geniş (şev)
      k.push([sx * (W + bat) + j(jt), sy * H + (sy ? j(0.12) : -0.35), sz * (D + bat) + j(jt)]);
    }
    b.govde(k, duvar, ton);
    // taş dibek/alt sıra: kerpiç evlerin alt sırası taş
    if (!tas) {
      b.sec('tas');
      b.kutu(0, 0.1, 0, e.boy + 0.34, 0.75, e.en + 0.34, sec(TAS), 0.95, true);
    }
    // ——— çatı: düz damın kenarı (korkuluk, aralıklı), üstünde hasır/dal örtü ———
    b.sec(gm);
    const ust = H + 0.0;
    const pk = 0.32 + rnd() * 0.12;
    const segN = Math.max(3, Math.round(e.boy / 1.3));
    const sw = e.boy / segN;
    for (let s = 0; s < segN; s++) {
      if (rnd() < 0.12) continue; // çökmüş/eksik parça
      const y1 = pk * (0.7 + rnd() * 0.6);
      b.kutu(-W + sw * (s + 0.5), ust + y1 / 2, -D + 0.1, sw * 0.97, y1, 0.22, duvar, 1.05);
      b.kutu(-W + sw * (s + 0.5), ust + y1 / 2, D - 0.1, sw * 0.97, y1, 0.22, duvar, 1.05);
    }
    const segM = Math.max(2, Math.round(e.en / 1.3));
    const sd = e.en / segM;
    for (let s = 0; s < segM; s++) {
      const y1 = pk * (0.7 + rnd() * 0.6);
      b.kutu(-W + 0.1, ust + y1 / 2, -D + sd * (s + 0.5), 0.22, y1, sd * 0.97, duvar, 1.05);
      b.kutu(W - 0.1, ust + y1 / 2, -D + sd * (s + 0.5), 0.22, y1, sd * 0.97, duvar, 1.05);
    }
    b.sec('hasir');
    const kapladi = rnd() < 0.7;
    if (kapladi) {
      const aw = e.boy * (0.5 + rnd() * 0.35);
      const ad = e.en * (0.45 + rnd() * 0.3);
      const ax = j(e.boy * 0.12);
      const az = j(e.en * 0.1);
      b.kutu(ax, ust + 0.05, az, aw, 0.1, ad, sec(HASIR), 1.0, true);
      // üstte uzanan dallar
      for (let s = 0; s < 3; s++) {
        const zz = az - ad / 2 + (ad * (s + 0.5)) / 3;
        b.cubuk([ax - aw / 2 - 0.1, ust + 0.14, zz], [ax + aw / 2 + 0.1, ust + 0.14, zz + j(0.1)], 0.045, sec(AHSAP));
      }
    }
    // dam üstü: açık kerpiç kaplama (kuşbakışında renk: açık ton)
    b.sec(gm);
    b.kutu(0, ust + 0.02, 0, e.boy - 0.4, 0.06, e.en - 0.4, sec(CATI), 1.0, true);
    // ——— kapıya bakan yüz (-z): kiriş uçları, kapı, lento, söve, pencere ———
    b.sec('ahsap');
    const nK = Math.max(3, Math.round(e.boy / 0.9));
    for (let s = 0; s < nK; s++) {
      const xx = -W + 0.4 + ((e.boy - 0.8) * s) / (nK - 1);
      b.cubuk([xx, H - 0.28, -D + 0.1], [xx, H - 0.28, -D - 0.34 - rnd() * 0.12], 0.06, sec(AHSAP));
    }
    const kw = 0.95;
    const kh = Math.min(1.95, H - 0.55);
    const kx = j(Math.max(0, W - 1.0));
    b.cubuk([kx - kw / 2 - 0.22, H - 0.5, -D - 0.12], [kx + kw / 2 + 0.22, H - 0.5, -D - 0.12], 0.1, sec(AHSAP)); // lento kütüğü
    b.cubuk([kx - kw / 2 - 0.06, -0.3, -D - 0.1], [kx - kw / 2 - 0.06, kh, -D - 0.1], 0.07, sec(AHSAP)); // söve
    b.cubuk([kx + kw / 2 + 0.06, -0.3, -D - 0.1], [kx + kw / 2 + 0.06, kh, -D - 0.1], 0.07, sec(AHSAP));
    // kapı boşluğu: ışık varsa ışık malzemesi
    b.sec(yanik ? 'isik' : 'karanlik');
    b.kutu(kx, kh / 2 - 0.3 + 0.12, -D - 0.03, kw, kh, 0.12, yanik ? 0xffa545 : 0x120d09, 1, true);
    if (yanik) {
      const w = b.dunya(kx, 0.5, -D - 1.2);
      isikli.push({ x: w[0], y: w[2] * -1, z: w[1] });
    }
    // eşik taşı
    b.sec('tas');
    b.kutu(kx, -0.28, -D - 0.28, kw + 0.5, 0.14, 0.5, sec(TAS), 1.0, true);
    // pencere: dar yarık, ahşap kepenkli
    if (rnd() < 0.7) {
      const px = kx + (kx > 0 ? -1 : 1) * (kw / 2 + 0.7 + rnd() * 0.5);
      if (Math.abs(px) < W - 0.4) {
        b.sec('karanlik');
        b.kutu(px, H - 0.85, -D - 0.02, 0.22, 0.4, 0.1, 0x0e0a07, 1, true);
        b.sec('ahsap');
        b.kutu(px, H - 0.62, -D - 0.08, 0.34, 0.05, 0.1, sec(AHSAP), 1, true);
      }
    }
    // yan ve arka yüzler: çatı kirişi uçları, su oluğu, kerpiç sıvası dökülmüş yamalar (daha açık/koyu kutu yamalar)
    b.sec('ahsap');
    const nZ = Math.max(2, Math.round(e.en / 1.2));
    for (const sx of [-1, 1]) {
      for (let s = 0; s < nZ; s++) {
        if (rnd() < 0.2) continue;
        const zz = -D + 0.5 + ((e.en - 1) * s) / Math.max(1, nZ - 1);
        b.cubuk([sx * (W - 0.1), H - 0.28, zz], [sx * (W + 0.3 + rnd() * 0.12), H - 0.28 + j(0.02), zz], 0.055, sec(AHSAP));
      }
    }
    if (rnd() < 0.5) b.cubuk([W - 0.2, H - 0.12, D * 0.3], [W + 0.75, H - 0.2, D * 0.3], 0.07, sec(AHSAP)); // damdan çıkan su oluğu
    b.sec(gm);
    for (let s = 0; s < 3; s++) {
      if (rnd() < 0.5) continue;
      const yz = rnd() < 0.5 ? -1 : 1;
      const pw = 0.7 + rnd() * 1.4;
      const ph = 0.5 + rnd() * 0.9;
      const f = rnd() < 0.5 ? 1.12 : 0.82; // sıva yaması açık, dökülen yer koyu
      b.kutu(j(W * 0.7), 0.7 + rnd() * (H - 1.7), yz * (D + 0.02), pw, ph, 0.05, duvar, f, true);
    }
    // yan yüz: küçük havalandırma yarıkları
    if (rnd() < 0.5) {
      b.sec('karanlik');
      b.kutu(W + 0.02, H - 0.9, j(D * 0.5), 0.08, 0.36, 0.18, 0x0e0a07, 1, true);
    }
    // ——— gölgelik: dört direk, eğimli hasır örtü; kapının önünde ———
    if (rnd() < 0.38 && !e.avlu) {
      const gw = Math.min(e.boy * 0.8, 3.6);
      const z0 = -D - 0.05;
      const z1 = -D - 1.7;
      b.sec('ahsap');
      for (const sx of [-1, 1]) b.cubuk([kx + sx * (gw / 2), -0.3, z1], [kx + sx * (gw / 2), 2.15, z1], 0.055, sec(AHSAP));
      b.cubuk([kx - gw / 2, H - 0.35, z0], [kx + gw / 2, H - 0.35, z0], 0.05, sec(AHSAP));
      b.sec('hasir');
      b.dortgen([kx - gw / 2 - 0.1, H - 0.3, z0], [kx + gw / 2 + 0.1, H - 0.3, z0], [kx + gw / 2 + 0.1, 2.2, z1 - 0.1], [kx - gw / 2 - 0.1, 2.2, z1 - 0.1], sec(HASIR), 1);
      b.dortgen([kx - gw / 2 - 0.1, 2.2, z1 - 0.1], [kx + gw / 2 + 0.1, 2.2, z1 - 0.1], [kx + gw / 2 + 0.1, H - 0.3, z0], [kx - gw / 2 - 0.1, H - 0.3, z0], sec(HASIR), 0.7);
      engel(e, kx - gw / 2, z1 * 1, 0.1, 0.1);
      engel(e, kx + gw / 2, z1 * 1, 0.1, 0.1);
    }
    // ——— avlu: kapının önünde duvarlı, kapılı avlu; içinde ocak taşları, küpler ———
    if (e.avlu) {
      const YD = 3.4;
      const yw = W + 0.9;
      const zc = -D - YD / 2 - 0.1;
      const ya = 1.35 + rnd() * 0.3;
      b.sec(gm);
      for (const sx of [-1, 1]) {
        // yan duvarlar: parça parça, yükseklik oynak
        const n = 4;
        for (let s = 0; s < n; s++) {
          const zz = -D - 0.1 - (YD * (s + 0.5)) / n;
          const yy = ya * (0.88 + rnd() * 0.24);
          b.kutu(sx * yw, yy / 2 - 0.3, zz, 0.38, yy + 0.3, YD / n + 0.04, duvar, 0.96);
        }
        engel(e, sx * yw, zc, 0.2, YD / 2);
      }
      const gap = 1.3;
      const gx0 = j(Math.max(0, yw - gap));
      const zf = -D - YD - 0.1;
      // ön duvar: kapı aralığı bırakılır
      const sol = gx0 - gap / 2 - -yw;
      const sag = yw - (gx0 + gap / 2);
      if (sol > 0.3) {
        b.kutu(-yw + sol / 2, ya / 2 - 0.3, zf, sol, ya + 0.3, 0.38, duvar, 0.96);
        engel(e, -yw + sol / 2, zf, sol / 2, 0.2);
      }
      if (sag > 0.3) {
        b.kutu(yw - sag / 2, ya / 2 - 0.3, zf, sag, ya + 0.3, 0.38, duvar, 0.96);
        engel(e, yw - sag / 2, zf, sag / 2, 0.2);
      }
      // kapı aralığının yanında iki kütük direk
      b.sec('ahsap');
      b.cubuk([gx0 - gap / 2, -0.3, zf], [gx0 - gap / 2, ya + 0.5, zf], 0.07, sec(AHSAP));
      b.cubuk([gx0 + gap / 2, -0.3, zf], [gx0 + gap / 2, ya + 0.5, zf], 0.07, sec(AHSAP));
      // avlu içi: ocak taşları, küpler
      b.sec('tas');
      const ox = (kx > 0 ? -1 : 1) * (0.5 + rnd());
      for (let s = 0; s < 6; s++) {
        const a = (s / 6) * Math.PI * 2;
        b.kutu(ox + Math.cos(a) * 0.36, -0.22, zc + Math.sin(a) * 0.36, 0.2, 0.2, 0.2, sec(TAS), 0.9, true);
      }
      b.sec('govde');
      for (let s = 0; s < 2; s++) {
        const jx = sx2(rnd()) * (yw - 0.8);
        const jz = zc + (rnd() - 0.5) * 1.6;
        b.kutu(jx, -0.05, jz, 0.46, 0.7, 0.46, 0x8d5f3c, 1, true);
      }
    }
    // ek oda: üçte biri L biçimli: yana bitişik daha alçak kutu
    if (!e.avlu && rnd() < 0.3) {
      const yan = rnd() < 0.5 ? -1 : 1;
      const aw = 1.8 + rnd() * 1.2;
      const ah = H * (0.65 + rnd() * 0.2);
      const ad = e.en * (0.55 + rnd() * 0.3);
      b.sec(gm);
      const kk: V3[] = [];
      for (let q = 0; q < 8; q++) {
        const sx = (q & 1) * 2 - 1;
        const sy = (q >> 1) & 1;
        const sz = ((q >> 2) & 1) * 2 - 1;
        kk.push([yan * (W + aw / 2) + sx * (aw / 2 + (sy ? 0 : 0.05)) + j(0.05), sy * ah + (sy ? j(0.1) : -0.35), sz * (ad / 2) + (sz > 0 ? 0 : 0) + j(0.05) + (D - ad / 2)]);
      }
      b.govde(kk, duvar, ton * 0.96);
      b.sec(gm);
      b.kutu(yan * (W + aw / 2), ah + 0.02, D - ad / 2, aw - 0.2, 0.06, ad - 0.2, sec(CATI), 1, true);
      engel(e, yan * (W + aw / 2), D - ad / 2, aw / 2, ad / 2);
    }
    // küp: kapı yanında dayalı
    if (rnd() < 0.45) {
      b.sec('govde');
      const jx = kx + (rnd() < 0.5 ? -1 : 1) * (kw / 2 + 0.55);
      if (Math.abs(jx) < W) b.kutu(jx, 0.05, -D - 0.45, 0.42, 0.7, 0.42, 0x8d5f3c, 1, true);
    }
  }

  // ——— malzemeler ve ağlar ———
  const sade = (extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, ...extra });
  (malz.kerpic as THREE.MeshStandardMaterial).vertexColors = true;
  (malz.tas as THREE.MeshStandardMaterial).vertexColors = true;
  const mats: Record<string, THREE.Material> = {
    govde: malz.kerpic,
    tas: malz.tas,
    ahsap: sade({ roughness: 0.9 }),
    hasir: (() => {
      const m = sade();
      dokuEkle(m, 'kil'); // yatay saz demetleri
      return m;
    })(),
    kumas: (() => {
      const m = sade({ side: THREE.DoubleSide });
      dokuEkle(m, 'kil');
      return m;
    })(),
    karanlik: sade({ roughness: 1 }),
    isik: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: new THREE.Color(0xff8a2a), emissiveIntensity: 0 }),
  };
  const isikMat = mats.isik as THREE.MeshStandardMaterial;
  const grup = new THREE.Group();
  let parca = 0;
  let uc = 0;
  const ince: THREE.Mesh[] = [];
  for (const { malzeme, geo } of b.bitir()) {
    const m = new THREE.Mesh(geo, mats[malzeme]);
    m.castShadow = malzeme !== 'karanlik' && malzeme !== 'isik';
    m.receiveShadow = true;
    if (malzeme === 'govde' || malzeme === 'tas') m.userData.kayitMat = true;
    grup.add(m);
    if (malzeme === 'ahsap') ince.push(m);
    parca++;
    uc += (geo.index?.count ?? 0) / 3;
  }
  const ayrintiSinir = (x: number, y: number, uzak: number) => {
    for (const m of ince) {
      const k = m.geometry.boundingSphere!;
      m.visible = Math.hypot(k.center.x - x, k.center.z + y) - k.radius < uzak;
    }
  };
  return { grup, engeller, ayrintiSinir, isikAyarla: (v) => (isikMat.emissiveIntensity = v * 2.2), isikli, sayilar: { parca, uc } };
}

const sx2 = (r: number) => (r < 0.5 ? -1 : 1);

/** Saz kulübe: hasır duvar, beşik çatı (eksen yerel x). */
function sazYap(b: Birikim, e: Ev, rnd: () => number, yanik: boolean, isikli: { x: number; y: number; z: number }[]) {
  const W = e.boy / 2;
  const D = e.en / 2;
  const duvarH = 1.15 + rnd() * 0.2;
  const tepe = e.yuk;
  const j = (s: number) => (rnd() - 0.5) * 2 * s;
  const renk = HASIR[Math.floor(rnd() * HASIR.length)];
  b.sec('hasir');
  // iki yan duvar (uzun kenarlar) ve alın; üstünde yarım silindir tonoz
  const N = 7;
  for (let s = 0; s < N; s++) {
    const a0 = Math.PI * (s / N);
    const a1 = Math.PI * ((s + 1) / N);
    const p = (a: number, x: number): V3 => [x, duvarH + Math.sin(a) * (tepe - duvarH), Math.cos(a) * D];
    const ton = 0.85 + 0.25 * Math.sin((a0 + a1) / 2);
    const sw = s % 2 === 0 ? renk : HASIR[(Math.floor(rnd() * 3) + 1) % 3];
    b.dortgen(p(a0, -W), p(a0, W), p(a1, W), p(a1, -W), sw, ton);
  }
  // alınlar: yarım daire (üçgen dilimler)
  for (const sx of [-1, 1]) {
    for (let s = 0; s < N; s++) {
      const a0 = Math.PI * (s / N);
      const a1 = Math.PI * ((s + 1) / N);
      b.ucgen([sx * W, duvarH, 0], [sx * W, duvarH + Math.sin(a0) * (tepe - duvarH), Math.cos(a0) * D], [sx * W, duvarH + Math.sin(a1) * (tepe - duvarH), Math.cos(a1) * D], renk, 0.8);
      b.ucgen([sx * W, duvarH, 0], [sx * W, duvarH + Math.sin(a1) * (tepe - duvarH), Math.cos(a1) * D], [sx * W, duvarH + Math.sin(a0) * (tepe - duvarH), Math.cos(a0) * D], renk, 0.8);
    }
  }
  // duvar gövdesi (düşük)
  b.kutu(0, duvarH / 2 - 0.15, 0, e.boy, duvarH + 0.3, e.en, renk, 0.82, true);
  // bağlayıcı ipler/çubuklar: hasırı tutan yatay kuşaklar
  b.sec('ahsap');
  for (let s = 0; s < 3; s++) {
    const a = Math.PI * ((s + 1) / 4);
    const y = duvarH + Math.sin(a) * (tepe - duvarH) + 0.03;
    const z = Math.cos(a) * D;
    b.cubuk([-W - 0.05, y, z], [W + 0.05, y, z], 0.03, AHSAP[0]);
  }
  // kapı: alın değil uzun kenarın ortasında (-z yüzü kapıya bakan)
  const kx = j(W * 0.4);
  b.sec(yanik ? 'isik' : 'karanlik');
  b.kutu(kx, 0.55, -D - 0.04, 0.8, 1.25, 0.1, yanik ? 0xffa545 : 0x120d09, 1, true);
  if (yanik) {
    const w = b.dunya(kx, 0.5, -D - 1.1);
    isikli.push({ x: w[0], y: -w[2], z: w[1] });
  }
  b.sec('ahsap');
  b.cubuk([kx - 0.5, -0.3, -D - 0.06], [kx - 0.5, 1.3, -D - 0.06], 0.045, AHSAP[1]);
  b.cubuk([kx + 0.5, -0.3, -D - 0.06], [kx + 0.5, 1.3, -D - 0.06], 0.045, AHSAP[1]);
  b.cubuk([kx - 0.55, 1.3, -D - 0.06], [kx + 0.55, 1.3, -D - 0.06], 0.06, AHSAP[1]);
}

/** Kıl çadır: iki ana direk ve sırık, sarkan kıl örtü (sütun başına dokuma şerit rengi), ön örtü iki direkle kaldırılmış, urganlar ve kazıklar. */
function cadirYap(b: Birikim, e: Ev, rnd: () => number, yanik: boolean, isikli: { x: number; y: number; z: number }[]) {
  const W = e.boy / 2;
  const D = e.en / 2;
  const H = e.yuk;
  const j = (s: number) => (rnd() - 0.5) * 2 * s;
  const sutun = Math.max(5, Math.round(e.boy / 0.75));
  const sw = e.boy / sutun;
  const onY = 1.55; // ön örtünün alt kenarı (ağız): yerden
  const arka = 0.12;
  // direkler ve sırık
  b.sec('ahsap');
  const p1 = -W * 0.55;
  const p2 = W * 0.55;
  b.cubuk([p1, -0.3, 0], [p1, H, 0], 0.055, AHSAP[0]);
  b.cubuk([p2, -0.3, 0], [p2, H, 0], 0.055, AHSAP[0]);
  b.cubuk([-W - 0.1, H - 0.02, 0], [W + 0.1, H - 0.02, 0], 0.04, AHSAP[1]);
  const onDirekZ = -D + 0.15;
  b.cubuk([-W + 0.25, -0.3, onDirekZ], [-W + 0.25, onY + 0.08, onDirekZ], 0.04, AHSAP[1]);
  b.cubuk([W - 0.25, -0.3, onDirekZ], [W - 0.25, onY + 0.08, onDirekZ], 0.04, AHSAP[1]);
  // iç: halı ve karanlık (arka örtünün iç yüzü)
  b.sec('karanlik');
  b.kutu(0, -0.28, -D * 0.3, e.boy * 0.8, 0.04, D * 1.3, yanik ? 0x8a5a3c : 0x6a4a34, 1, true);
  if (yanik) {
    b.sec('isik');
    b.kutu(0, 0.45, D * 0.55, e.boy * 0.5, 0.8, 0.06, 0xffa545, 0.55, true);
    const w = b.dunya(0, 0.5, -D - 1.3);
    isikli.push({ x: w[0], y: -w[2], z: w[1] });
  } else {
    b.kutu(0, 0.45, D * 0.55, e.boy * 0.5, 0.8, 0.06, 0x0e0a07, 1, true);
  }
  // örtü: sütun şeritleri; sırttan ön ve arkaya sarkar, iki direk arasında sarkma
  b.sec('kumas');
  const sarkma = (x: number) => -0.16 * (1 - Math.pow((x - (p1 + p2) / 2) / ((p2 - p1) / 2 + 0.001), 2)) * (Math.abs(x) <= Math.abs(p2) ? 1 : 0) + (Math.abs(x) > Math.abs(p2) ? -0.05 * (Math.abs(x) - Math.abs(p2)) : 0);
  const sirtY = (x: number) => H + Math.min(0, sarkma(x)) * 0.25;
  for (let s = 0; s < sutun; s++) {
    const x0 = -W + s * sw;
    const x1 = x0 + sw;
    const renk = KIL[Math.floor(rnd() * KIL.length)];
    // arka (+z): sırttan yere
    const hem0 = arka + (s % 2 === 0 ? 0.12 : 0) + j(0.04);
    const hem1 = arka + (s % 2 === 0 ? 0 : 0.12) + j(0.04);
    b.dortgen([x0, sirtY(x0), 0], [x1, sirtY(x1), 0], [x1 + 0.02, hem1, D], [x0 - 0.02, hem0, D], renk, 0.9);
    // ön (-z): sırttan ağız yüksekliğine; kenarda dalgalı kenar
    const f0 = onY + (s % 2 === 0 ? 0 : -0.1) + j(0.03);
    const f1 = onY + (s % 2 === 0 ? -0.1 : 0) + j(0.03);
    b.dortgen([x1, sirtY(x1), 0], [x0, sirtY(x0), 0], [x0, f0, -D], [x1, f1, -D], renk, 1.0);
  }
  // yan örtüler (alın): sırt ucundan yere iki üçgen; ön tarafı ağızdan aşağı açık
  for (const sx of [-1, 1]) {
    const renk = KIL[Math.floor(rnd() * KIL.length)];
    const x = sx * (W + 0.02);
    b.ucgen([x, sirtY(x), 0], [x, arka, D], [x, onY, -D], renk, 0.78);
    b.ucgen([x, sirtY(x), 0], [x, onY, -D], [x, arka, D], renk, 0.78);
  }
  // urganlar ve kazıklar
  b.sec('ahsap');
  const ip = 0xa08a60;
  const uclar: [number, number, number][] = [
    [-W, onY, -D],
    [W, onY, -D],
    [-W, arka + 0.1, D],
    [W, arka + 0.1, D],
    [0, onY, -D],
  ];
  for (const u of uclar) {
    const dz = u[2] < 0 ? -1 : 1;
    const dx = Math.abs(u[0]) < 0.1 ? 0 : Math.sign(u[0]);
    const kaz: V3 = [u[0] + dx * 1.3 + j(0.1), -0.3, u[2] + dz * 1.9 + j(0.1)];
    b.cubuk([u[0], u[1], u[2]], kaz, 0.012, ip);
    b.cubuk([kaz[0], kaz[1], kaz[2]], [kaz[0] - dx * 0.05, kaz[1] + 0.32, kaz[2] - dz * 0.1], 0.03, AHSAP[0]);
  }
}
