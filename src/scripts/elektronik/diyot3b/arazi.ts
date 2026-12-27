// ENERJİ ARAZİSİ: en alt kat. Yükseklik = bir elektronun enerjisi (eV). Elektronlar bu yüzeyde yuvarlanır, tepeye tırmanır, aşabilenler aşar.
// Sayım, tepe yüksekliği ve eğri diyot-fizik.ts'ten gelir; burada yalnız görüntü var. Yerel eksenler: x diyot ekseni (anot solda), y yanlamasına, z yükseklik.
import * as THREE from 'three';
import { Q_E, akim, asanOran, denemeAkimi, genislik, isilEnerji, nPayi, poisson, rng, tepe, vt, type DiyotPar } from '../diyot-fizik';
import { eklemGerilimiDiyot } from './yardim';

/** 1 yerel birim = 1,1 µm (cm cinsinden) */
export const BIRIM_CM = 1.1e-4;
export const KZ = 2.8; // yerel birim / eV
const EN_YUKSEK = 4; // yerel birim: tepe bundan yüksekse düşey ölçek küçülür (hud.olcek yazıda söylenir)
const NX = 130, NY = 14, X0 = -3.2, X1 = 9.6, LY = 3.4;
const W_REF = (p: DiyotPar) => genislik(0, p);

export interface AraziHud { akim: number; tepe: number; w: number; net: number; nPer: number; v: number; olcek: number }

export class Arazi {
  grup = new THREE.Group();
  p: DiyotPar;
  /** 0 = kesit yüzü gibi düz, 1 = tam yükselmiş */
  yukselme = 0;
  hud: AraziHud = { akim: 0, tepe: 0, w: 0, net: 0, nPer: 1, v: 0, olcek: 1 };
  private kz = KZ;
  /** (V, I) ölçüm noktaları: sayımdan birikir */
  olcum = new Map<number, number>();
  private yuzey: THREE.Mesh;
  private cizgi: THREE.LineSegments;
  private perde: THREE.Mesh;
  private yPos: Float32Array; private cPos: Float32Array; private lPos: Float32Array; private lRenk: Float32Array; private pPos: Float32Array;
  private top: THREE.InstancedMesh;
  private N = 150;
  private bx = new Float32Array(this.N); private be = new Float32Array(this.N); private bd = new Float32Array(this.N); private bz = new Float32Array(this.N);
  private btur = new Uint8Array(this.N); private bt = new Float32Array(this.N);
  private v = 0; private vj = 0; private Wd = 0; private hTepe = 0; private xp = 0; private xn = 0; private pay = 0;
  private r = rng(7);
  private sayac = { pencere: 0, zaman: 0, kutu: -99999 };
  private dummy = new THREE.Object3D();
  private renkler = { arka: new THREE.Color(0x6fa9ff), gecen: new THREE.Color(0xffd24a), geri: new THREE.Color(0x9aa3b2), son: new THREE.Color(0xff8a3d) };

  constructor(p: DiyotPar, soldaMetal = false) {
    this.p = p;
    const nxn = NX + 1, nyn = NY + 1;
    this.yPos = new Float32Array(nxn * nyn * 3);
    const col = new Float32Array(nxn * nyn * 3);
    const idx: number[] = [];
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * nxn + i; idx.push(a, a + nxn, a + 1, a + 1, a + nxn, a + nxn + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.yPos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    this.yuzey = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide }));
    this.yuzey.frustumCulled = false;
    // çizgiler: x yönünde her 2 satır, y yönünde her 8 sütun
    const seg: number[] = [];
    this.lPos = new Float32Array(0);
    const satirlar: number[] = []; for (let j = 0; j <= NY; j += 2) satirlar.push(j);
    const sutunlar: number[] = []; for (let i = 0; i <= NX; i += 8) sutunlar.push(i);
    this.lPos = new Float32Array((satirlar.length * NX + sutunlar.length * NY) * 2 * 3);
    this.lRenk = new Float32Array(0);
    this.cizgiIdx = { satirlar, sutunlar };
    void seg;
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(this.lPos, 3));
    this.cizgi = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x0b0d12, transparent: true, opacity: 0.45 }));
    this.cizgi.frustumCulled = false;
    // perde: iki yan kenarda yüzeyin altı (kesit gibi)
    this.cPos = new Float32Array(nxn * 4 * 3);
    const pi: number[] = [];
    for (let i = 0; i < NX; i++) { const a = i * 4; pi.push(a, a + 4, a + 1, a + 1, a + 4, a + 5, a + 2, a + 6, a + 3, a + 3, a + 6, a + 7); }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(this.cPos, 3));
    pg.setIndex(pi);
    pg.computeVertexNormals();
    this.perde = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: soldaMetal ? 0x4a4d57 : 0x3b4a63, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide }));
    this.perde.frustumCulled = false;
    this.pPos = new Float32Array(0);
    // toplar
    this.top = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.1, emissive: 0x112244, emissiveIntensity: 0.6 }), this.N);
    this.top.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.top.frustumCulled = false;
    this.top.setColorAt(0, this.renkler.arka);
    for (let i = 0; i < this.N; i++) this.bTohum(i, true);
    this.grup.add(this.yuzey, this.cizgi, this.perde, this.top);
    this.grup.scale.setScalar(BIRIM_CM);
    this.kur(0);
  }
  private cizgiIdx: { satirlar: number[]; sutunlar: number[] };

  // ---- profil ----
  /** x yerel birimde Ec (eV): p tarafı solda plato, n tarafı sağda taban */
  private Ec(xl: number): number {
    const x = xl * (W_REF(this.p) / 3); // yerel 3 birim = V=0'daki boşaltılmış bölge
    if (x <= -this.xp) return this.hTepe;
    if (x >= this.xn) return 0;
    if (x < 0) { const u = 1 + x / this.xp; return this.hTepe - this.hTepe * (1 - this.pay) * u * u; /* eğim −xp'de sıfır, eklemde en dik */ }
    const u = (this.xn - x) / this.xn;
    return this.hTepe * this.pay * u * u;
  }
  private yeniRenk(xl: number, h: number): [number, number, number] {
    // zemin: anot tarafı kırmızımsı, katot tarafı mavimsi silikon; yükseklik turuncuya doğru ısınır
    const t = Math.min(1, h / 2.6);
    const solu = xl < 0 ? 1 : 0;
    const bz: [number, number, number] = solu ? [0.62, 0.34, 0.4] : [0.26, 0.42, 0.72];
    return [bz[0] + (1.0 - bz[0]) * t * 0.7, bz[1] + (0.62 - bz[1]) * t * 0.7, bz[2] + (0.18 - bz[2]) * t * 0.7];
  }

  kur(v: number) {
    const p = this.p;
    this.v = v;
    this.vj = eklemGerilimiDiyot(v, p);
    this.Wd = genislik(v, p);
    this.pay = nPayi(p);
    this.xn = this.Wd * this.pay;
    this.xp = this.Wd * (1 - this.pay);
    this.hTepe = tepe(this.vj, p);
    this.hud.olcek = Math.max(1, (this.hTepe * KZ) / EN_YUKSEK); this.kz = KZ / this.hud.olcek;
    const nxn = NX + 1;
    const col = (this.yuzey.geometry.getAttribute('color') as THREE.BufferAttribute).array as Float32Array;
    const ec = new Float32Array(nxn);
    for (let i = 0; i <= NX; i++) ec[i] = this.Ec(X0 + ((X1 - X0) * i) / NX);
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const xl = X0 + ((X1 - X0) * i) / NX, yl = -LY + (2 * LY * j) / NY, k = (j * nxn + i) * 3, h = ec[i] * this.kz;
      this.yPos[k] = xl; this.yPos[k + 1] = yl; this.yPos[k + 2] = h * this.yukselme;
      const c = this.yeniRenk(xl, h);
      col[k] = c[0]; col[k + 1] = c[1]; col[k + 2] = c[2];
    }
    (this.yuzey.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.yuzey.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    this.yuzey.geometry.computeVertexNormals();
    // çizgiler
    let n = 0;
    const L = this.lPos;
    const yz = (i: number, j: number) => (j * nxn + i) * 3;
    for (const j of this.cizgiIdx.satirlar) for (let i = 0; i < NX; i++) { const a = yz(i, j), b = yz(i + 1, j); L.set([this.yPos[a], this.yPos[a + 1], this.yPos[a + 2] + 0.01, this.yPos[b], this.yPos[b + 1], this.yPos[b + 2] + 0.01], n); n += 6; }
    for (const i of this.cizgiIdx.sutunlar) for (let j = 0; j < NY; j++) { const a = yz(i, j), b = yz(i, j + 1); L.set([this.yPos[a], this.yPos[a + 1], this.yPos[a + 2] + 0.01, this.yPos[b], this.yPos[b + 1], this.yPos[b + 2] + 0.01], n); n += 6; }
    (this.cizgi.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    // perde: her sütunda dört nokta: ön kenar yüzey, ön taban, arka kenar yüzey, arka taban
    for (let i = 0; i <= NX; i++) {
      const xl = X0 + ((X1 - X0) * i) / NX, h = ec[i] * this.kz * this.yukselme, k = i * 12;
      this.cPos.set([xl, -LY, h, xl, -LY, -1.6, xl, LY, h, xl, LY, -1.6], k);
    }
    (this.perde.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    this.perde.geometry.computeVertexNormals();
    this.hud.v = v; this.hud.tepe = this.hTepe; this.hud.w = this.Wd; this.hud.akim = akim(v, p);
  }

  /** 0..1: yüzey düzden relief'e yükselir */
  yukselt(u: number) { if (Math.abs(u - this.yukselme) < 1e-4) return; this.yukselme = u; this.kur(this.v); }

  // ---- toplar ----
  private yukseklik(xl: number) { return this.Ec(xl); }
  private bTohum(i: number, ilk = false) {
    const r = this.r;
    this.btur[i] = 0; this.bt[i] = 0;
    this.bx[i] = ilk ? 0.5 + r() * 8.5 : 7 + r() * 2.5;
    this.bd[i] = r() < 0.5 ? -1 : 1;
    this.be[i] = Math.max(0.0005, this.Ec(this.bx[i]) + 3 * vt() + isilEnerji(r)); // gösterilen toplar: enerjisi en az 3kT olan elektronlardan seçilmiş temsilciler
    this.bz[i] = (r() * 2 - 1) * (LY - 0.35);
  }

  /** dt saniye ilerle. gorunur: toplar çizilsin mi */
  adim(dt: number, gorunur: boolean) {
    const p = this.p, r = this.r;
    const vj = this.vj, v = this.v;
    const ileri = (denemeAkimi(p) * asanOran(vj, p)) / Q_E;
    const geri = (v < 0 ? Math.max(p.is, -akim(v, p)) : p.is) / Q_E;
    this.hud.nPer = Math.pow(10, Math.max(0, Math.ceil(Math.log10(Math.max(ileri, geri, 1) / 45))));
    this.hud.net = ileri - geri;
    const nPer = this.hud.nPer;
    const nf = poisson((ileri / nPer) * dt, r), ng = poisson((geri / nPer) * dt, r);
    this.sayac.pencere += nf - ng; this.sayac.zaman += dt;
    const kutu = v < 0 ? -1000 - Math.round(-v / 0.1) : Math.round(v / 0.02);
    if (this.sayac.kutu !== kutu) { this.sayac.kutu = kutu; this.sayac.pencere = 0; this.sayac.zaman = 0; }
    else if (this.sayac.zaman > 0.8) {
      const iOl = (((v < 0 ? -this.sayac.pencere : this.sayac.pencere) * nPer) / this.sayac.zaman) * Q_E;
      if (Math.abs(v) > 0.05 && iOl > 1e-10) this.olcum.set(kutu, iOl);
      this.sayac.pencere = 0; this.sayac.zaman = 0;
    }
    if (!gorunur) return;
    // yeni olaylar: boşta bir top al
    const ac = (tur: number, e: number, x: number, d: number) => { for (let i = 0; i < this.N; i++) if (this.btur[i] === 0 && this.bt[i] >= 0 && i >= 90) { this.btur[i] = tur; this.be[i] = e; this.bx[i] = x; this.bd[i] = d; this.bt[i] = 0; this.bz[i] = (r() * 2 - 1) * (LY - 0.35); return; } };
    const tMax = this.hTepe;
    for (let k = 0; k < Math.min(nf, 4); k++) ac(1, tMax + 0.03 + 0.3 * isilEnerji(r), 9.2, -1);
    for (let k = 0; k < Math.min(ng, 4); k++) { const x = -3 + 2 * r(); ac(2, this.Ec(x), x, 1); }
    const SPD = 2.6;
    const T = this.top, d = this.dummy;
    for (let i = 0; i < this.N; i++) {
      const tur = this.btur[i];
      if (i >= 90 && tur === 0) { d.position.set(0, 0, -50); d.scale.setScalar(0.0001); d.updateMatrix(); T.setMatrixAt(i, d.matrix); continue; }
      let x = this.bx[i];
      const e = this.be[i];
      const U = this.Ec(x);
      let ke = e - U;
      if (tur === 3) { // sönen
        this.bt[i] += dt;
        if (this.bt[i] > 0.5) { this.btur[i] = 0; this.bt[i] = -1; if (i < 90) this.bTohum(i); }
      } else {
        const sp = Math.sqrt(Math.max(0, 2 * ke)) * SPD;
        let nx = x + this.bd[i] * Math.max(sp, 0.25) * dt;
        if (this.Ec(nx) > e) { this.bd[i] = -this.bd[i]; nx = x; }
        if (nx > X1 - 0.3) { this.bd[i] = -1; nx = X1 - 0.3; }
        if (tur === 0 && nx < X0 + 0.3) { this.bd[i] = 1; nx = X0 + 0.3; }
        x = nx; this.bx[i] = x;
        if (tur === 1 && x < -2.9) { this.btur[i] = 3; this.bt[i] = 0; }
        if (tur === 2 && x > 9.2) { this.btur[i] = 0; this.bt[i] = -1; }
        ke = e - this.Ec(x);
      }
      const yy = this.btur[i] === 3 ? Math.max(this.Ec(x), e) : this.Ec(x);
      const sc = this.btur[i] === 3 ? 1 + 2.5 * this.bt[i] : 1;
      d.position.set(x, this.bz[i], (yy * this.kz + 0.17) * this.yukselme + (1 - this.yukselme) * 0.17);
      d.scale.setScalar(sc); d.updateMatrix(); T.setMatrixAt(i, d.matrix);
      const c = this.btur[i] === 0 ? this.renkler.arka : this.btur[i] === 1 ? this.renkler.gecen : this.btur[i] === 2 ? this.renkler.geri : this.renkler.son;
      T.setColorAt(i, c);
    }
    T.instanceMatrix.needsUpdate = true;
    if (T.instanceColor) T.instanceColor.needsUpdate = true;
    this.hud.akim = akim(v, p);
  }

  /** Sağ üst I–V: eğri modülden, noktalar sayımdan */
  egriCiz(cv: HTMLCanvasElement, ters = false) {
    const g = cv.getContext('2d')!;
    const w = cv.width, h = cv.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(10,13,20,0.78)'; g.fillRect(0, 0, w, h);
    const p = this.p, x0 = 38, y0 = 20, gw = w - x0 - 10, gh = h - y0 - 22;
    const xm = ters ? (p.id === 'tvs' ? 16 : 6) : 1.0, lo = -9, hi = ters ? 1.2 : 0.7;
    const VX = (u: number) => x0 + (u / xm) * gw;
    const IY = (i: number) => y0 + gh - ((Math.log10(Math.max(i, 1e-12)) - lo) / (hi - lo)) * gh;
    const ak = (u: number) => (ters ? -akim(-u, p) : akim(u, p));
    g.strokeStyle = '#3b4252'; g.lineWidth = 1; g.strokeRect(x0, y0, gw, gh);
    g.fillStyle = '#aab2c3'; g.font = '11px system-ui, sans-serif';
    g.fillText(ters ? 'I–V, ters yön (log akım)' : 'I–V, ileri yön (log akım)', x0, 13);
    for (const d of [-8, -6, -4, -2, 0]) { g.fillText(d === 0 ? '1 A' : `1e${d}`.replace('-', '−'), 4, IY(10 ** d) + 4); g.beginPath(); g.moveTo(x0, IY(10 ** d)); g.lineTo(x0 + gw, IY(10 ** d)); g.strokeStyle = '#262c39'; g.stroke(); }
    for (const u of ters ? [0, 1, 2, 3].map((k) => (k * (xm === 16 ? 15 : 6)) / 3) : [0, 0.5, 1]) g.fillText(`${ters && u ? '−' : ''}${u.toString().replace('.', ',')} V`, VX(u) - 10, h - 6);
    g.beginPath();
    for (let k = 0; k <= 100; k++) { const u = (k / 100) * xm; const i = ak(u); k ? g.lineTo(VX(u), IY(i)) : g.moveTo(VX(u), IY(i)); }
    g.strokeStyle = '#ffb454'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#7fd6ff';
    for (const [k, i] of this.olcum) { const u = k <= -1000 ? (-k - 1000) * 0.1 : k * 0.02; if ((ters && k <= -1000) || (!ters && k > -1000)) { g.beginPath(); g.arc(VX(u), IY(i), 2.6, 0, 6.3); g.fill(); } }
    const uu = ters ? -this.v : this.v;
    if (uu > 0) { g.fillStyle = '#fff'; g.beginPath(); g.arc(VX(Math.min(uu, xm)), IY(ak(Math.min(uu, xm))), 4, 0, 6.3); g.fill(); }
  }
}
