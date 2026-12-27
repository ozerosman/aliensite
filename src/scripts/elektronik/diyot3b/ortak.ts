// ORTAK DURAKLAR: İçine in (kamera uçuşu, kesit, enerji arazisi) ve Boz (ısınma, çatlama, duman). Her diyot sahnesi görevini kendi kurar, bu iki durağı buradan alır.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BOZ, type Boz, type DiyotPar } from '../diyot-fizik';
import { kesitKur, olcekYaz, yum, kis, kar, tr, DO41, CIP_X, type Diyot, type Motor, type Kesit } from './cekirdek';
import { Arazi, BIRIM_CM } from './arazi';
import { animAcik } from '../../ayarlar.js';

export type Durak = 1 | 2 | 3 | 4;
export interface OrtakAyar {
  kok: HTMLElement; m: Motor; P: DiyotPar; boz: Boz;
  diyot: Diyot; dGrup: THREE.Group; dGorev: number;
  /** genel görünüm: kameranın baktığı nokta ve uzaklığı (cm) */
  genel: { hedef: THREE.Vector3; mesafe: number };
  gerilim: [number, number, number];
  /** 1/2. duraklara dönünce sahne kendini sıfırlar */
  durakDegisti(n: Durak): void;
  kilit(n: Durak): boolean;
  /** düğme, iğne ve kart bölümlerini sahnenin kendi durumuna göre günceller */
  yazDis(): void;
}
export const ustlu = (x: number) => { if (x === 0) return '0'; const e = Math.floor(Math.log10(Math.abs(x))); return `${tr(x / 10 ** e, 1)}·10${String(e).replace(/[-0-9]/g, (h) => (h === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[+h]))}`; };

export class Ortak {
  durak: Durak = 1; u = 0; uOto = 0; vArazi = 0; dScale: number;
  tj = 25; tjHedef = 25; bozX: number; bozKirik = false; bozZaman = 0; tjKir = 0;
  gorevBitti = false; devralBitti = false;
  arazi: Arazi; orbit: OrbitControls; kes: Kesit;
  private araziSar = new THREE.Group();
  private dumanMal: THREE.PointsMaterial; private duman: THREE.Points; private dGeo = new THREE.BufferGeometry();
  private dPos = new Float32Array(70 * 3); private dYas = new Float32Array(70).fill(9);
  private catlak: THREE.Mesh;
  private hedefTut = new THREE.Vector3(); private yonTut = new THREE.Vector3();
  private o: Record<string, HTMLElement & HTMLInputElement & HTMLButtonElement & HTMLCanvasElement>;
  private kcv: CanvasRenderingContext2D;
  private MESAFE: [number, number][];

  constructor(public c: OrtakAyar) {
    const { kok, m } = c;
    const q = (s: string) => kok.querySelector<HTMLElement & HTMLInputElement & HTMLButtonElement & HTMLCanvasElement>(s)!;
    this.o = { kose: q('[data-kose]'), yak: q('[data-yak]'), gerilim: q('[data-gerilim]'), gerilimY: q('[data-gerilim-yaz]'), araziKont: q('[data-arazi-kont]'), bozX: q('[data-boz-x]'), bozY: q('[data-boz-yaz]'), yeni: q('[data-yeni]'), olcu: q('[data-olcu]'), baslik: q('[data-baslik]'), gorev: q('[data-gorev]') };
    this.kcv = this.o.kose.getContext('2d')!;
    this.dScale = c.dGorev;
    this.bozX = c.boz.x.varsayilan;
    this.MESAFE = [[0, c.genel.mesafe], [0.28, 7], [0.42, 1.6], [0.56, 0.5], [0.7, 0.13], [0.84, 0.0075], [1, 0.0021]];
    this.arazi = new Arazi(c.P);
    this.arazi.grup.rotation.x = -Math.PI / 2; // yerel z (yükseklik) → dünya +y; yerel y (yanlama) → dünya −z
    this.araziSar.add(this.arazi.grup); this.araziSar.visible = false;
    this.araziSar.position.set(c.dGrup.position.x + CIP_X.pn, c.dGrup.position.y, 3.6 * BIRIM_CM);
    m.sahne.add(this.araziSar);
    this.kes = kesitKur(m.sahne, m.renderer, c.diyot.parcalar, c.diyot.bant);
    this.kes.koy(1e3); this.kes.goster(false);
    // duman ve çatlak
    const dt = (() => { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d')!; const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(210,210,215,0.9)'); gr.addColorStop(1, 'rgba(210,210,215,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(k); })();
    this.dGeo.setAttribute('position', new THREE.BufferAttribute(this.dPos, 3));
    this.dumanMal = new THREE.PointsMaterial({ map: dt, size: 1.2, sizeAttenuation: true, transparent: true, opacity: 0.5, depthWrite: false, color: 0x9a9aa0 });
    this.duman = new THREE.Points(this.dGeo, this.dumanMal); this.duman.frustumCulled = false; this.duman.visible = false;
    m.sahne.add(this.duman);
    // çatlak: kılıfın yüzeyini dolanan kırık çizgi
    const cz = [0.02, -0.012, 0.018, -0.006, 0.026, 0.004, -0.014, 0.01].map((dx, i, t) => { const h = -0.9 + (2.1 * i) / (t.length - 1); return new THREE.Vector3(0.03 + dx, DO41.R * Math.sin(h), DO41.R * Math.cos(h)); });
    const cy = new THREE.CurvePath<THREE.Vector3>(); for (let i = 1; i < cz.length; i++) cy.add(new THREE.LineCurve3(cz[i - 1], cz[i]));
    this.catlak = new THREE.Mesh(new THREE.TubeGeometry(cy, 56, 0.0045, 6, false), new THREE.MeshStandardMaterial({ color: 0x9a8c7c, roughness: 1 }));
    this.catlak.visible = false; c.diyot.grup.add(this.catlak);
    // kamera
    this.orbit = new OrbitControls(m.kamera, m.renderer.domElement);
    Object.assign(this.orbit, { enableZoom: false, enablePan: false, enableDamping: false, minPolarAngle: 0.9, maxPolarAngle: 1.75, minAzimuthAngle: -0.7, maxAzimuthAngle: 0.7 });
    this.orbitSifirla();
    this.orbit.addEventListener('change', () => m.iste());
    // denetimler
    const { yak, gerilim, gerilimY, bozX, bozY, yeni } = this.o;
    gerilim.min = String(c.gerilim[0]); gerilim.max = String(c.gerilim[1]); gerilim.value = String(c.gerilim[2]); this.vArazi = c.gerilim[2];
    gerilimY.textContent = `${tr(this.vArazi, 2).replace('-', '−')} V`;
    const et = c.kok.querySelector('[data-boz-etiket]'); if (et) et.textContent = c.boz.x.ad; bozX.setAttribute('aria-label', c.boz.x.ad);
    bozX.min = String(c.boz.x.min); bozX.max = String(c.boz.x.max); bozX.value = String(this.bozX); bozY.textContent = `${tr(this.bozX, 2)} ${c.boz.x.birim}`;
    yak.addEventListener('input', () => { this.u = Number(yak.value) / 1000; this.uOto = 0; m.iste(); this.yaz(); });
    gerilim.addEventListener('input', () => { this.vArazi = Number(gerilim.value); gerilimY.textContent = `${tr(this.vArazi, 2).replace('-', '−')} V`; this.arazi.kur(this.vArazi); m.iste(); this.yaz(); });
    bozX.addEventListener('input', () => { this.bozX = Number(bozX.value); bozY.textContent = `${tr(this.bozX, 2)} ${c.boz.x.birim}`; this.tjHedef = c.boz.y_(this.bozX); m.iste(); });
    yeni.addEventListener('click', () => { this.bozSifirla(); this.yaz(); m.iste(); });
    this.arazi.kur(this.vArazi);
  }

  orbitSifirla() {
    const { genel, m } = this.c;
    this.orbit.target.copy(genel.hedef);
    m.kamera.position.set(genel.hedef.x, genel.hedef.y + genel.mesafe * 0.15, genel.hedef.z + genel.mesafe);
    m.kamera.near = 0.05; m.kamera.far = 600; m.kamera.updateProjectionMatrix();
    this.orbit.update();
  }
  mesafe(x: number) { const M = this.MESAFE; for (let i = 1; i < M.length; i++) if (x <= M[i][0]) { const a = M[i - 1], b = M[i]; const t = yum(0, 1, (x - a[0]) / (b[0] - a[0])); return Math.exp(kar(Math.log(a[1]), Math.log(b[1]), t)); } return M[M.length - 1][1]; }

  git(n: Durak, zorla = false) {
    if (!zorla && this.c.kilit(n)) return;
    this.durak = n;
    this.orbit.enabled = n <= 2; this.c.m.golgeCanli = n <= 2; this.c.m.golgeBir = true;
    if (n <= 2) { this.u = 0; this.uOto = 0; this.o.yak.value = '0'; this.orbitSifirla(); this.dScale = this.c.dGorev; this.kes.goster(false); this.kes.duzlem.constant = 1e3; this.araziSar.visible = false; }
    if (n === 3) this.o.yak.value = String(Math.round(this.u * 1000));
    if (n === 4) { this.u = 0; this.kes.goster(false); this.kes.duzlem.constant = 1e3; this.araziSar.visible = false; this.bozSifirla(); }
    this.c.durakDegisti(n);
    this.yaz(); this.c.m.iste();
  }
  /** Kendiliğinden yaklaşma; azaltılmış hareket ayarında kamera akmaz, doğrudan en alta iner (kaydırıcıyla yine ara konumlar görülür) */
  otoIn() { if (!animAcik()) { this.uAyarla(1); this.c.m.iste(); this.yaz(); } else this.uOto = 1; }

  bozSifirla() {
    this.tj = 25; this.tjHedef = 25; this.bozKirik = false; this.bozZaman = 0; this.bozX = this.c.boz.x.varsayilan; this.o.bozX.value = String(this.bozX);
    this.o.bozY.textContent = `${tr(this.bozX, 2)} ${this.c.boz.x.birim}`;
    this.tjKir = 0; for (let i = 0; i < 70; i++) { this.dYas[i] = Math.random() * 3.2; this.dPos[i * 3 + 1] = -1e4; } this.catlak.visible = false; this.duman.visible = false;
    this.c.diyot.govdeMal.emissive.setRGB(0, 0, 0); this.c.diyot.govdeMal.color.setRGB(0.08, 0.08, 0.09);
  }

  /** İçine in ve Boz durakları için kare. Dönen değer: çizilsin mi */
  adim(dt: number): boolean {
    const { m, dGrup, dGorev } = this.c;
    let degisti = false;
    if (this.durak === 3) {
      if (this.uOto) { this.u = kis(this.u + dt * 0.11 * this.uOto, 0, 1); if (this.u >= 1) this.uOto = 0; this.o.yak.value = String(Math.round(this.u * 1000)); }
      this.dScale = kar(dGorev, 1, yum(0.04, 0.3, this.u));
      dGrup.scale.setScalar(this.dScale);
      this.kamAyarla();
      const f = yum(0.3, 0.46, this.u);
      if (this.u > 0.3) { this.kes.goster(true); this.kes.koy(kar(DO41.R * 1.2 * this.dScale, 0, f)); }
      else { this.kes.goster(false); this.kes.duzlem.constant = 1e3; }
      const gor = this.u > 0.8;
      this.araziSar.visible = gor;
      if (gor) { this.arazi.yukselt(yum(0.82, 0.93, this.u)); this.arazi.adim(dt, true); }
      this.yaz(); degisti = true;
    } else if (this.durak === 4) {
      dGrup.scale.setScalar(dGorev); this.dScale = dGorev;
      this.hedefTut.copy(dGrup.position); this.yonTut.set(0.2, 0.3, 1).normalize().multiplyScalar(2.2 * dGorev);
      m.kamera.position.copy(this.hedefTut).add(this.yonTut); m.kamera.near = 0.2; m.kamera.far = 400; m.kamera.updateProjectionMatrix(); m.kamera.lookAt(this.hedefTut);
      this.bozAdim(dt); this.yaz(); degisti = true;
    }
    if (this.durak >= 3 || this.o.kose.dataset.son !== String(this.durak)) { this.o.kose.dataset.son = String(this.durak); }
    return degisti;
  }

  private kamAyarla() {
    const { m, genel, dGrup } = this.c;
    const d = this.mesafe(this.u), u = this.u;
    const yaklas = yum(0.1, 0.38, u), ic = yum(0.7, 0.9, u);
    const junc = new THREE.Vector3(dGrup.position.x + CIP_X.pn * this.dScale, dGrup.position.y, 0);
    this.hedefTut.set(kar(genel.hedef.x, dGrup.position.x, yaklas), kar(genel.hedef.y, dGrup.position.y, yaklas), 0);
    this.hedefTut.lerp(junc, yum(0.42, 0.72, u));
    if (ic > 0) { this.hedefTut.x = kar(this.hedefTut.x, junc.x + 3.2 * BIRIM_CM, ic); this.hedefTut.y = kar(this.hedefTut.y, junc.y + 1.0 * BIRIM_CM, ic); this.hedefTut.z = kar(this.hedefTut.z, 3.4 * BIRIM_CM, ic); }
    const az = kar(0, -0.45, ic), el = kar(0.16, 0.62, Math.max(yum(0.5, 0.7, u), ic));
    this.yonTut.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d);
    m.kamera.position.copy(this.hedefTut).add(this.yonTut);
    m.kamera.near = Math.max(d * 0.01, 1e-5); m.kamera.far = Math.max(600, d * 2000); m.kamera.updateProjectionMatrix(); m.kamera.lookAt(this.hedefTut);
  }

  private bozAdim(dt: number) {
    const { diyot, dGrup, boz } = this.c;
    if (!this.bozKirik) this.tj += (this.tjHedef - this.tj) * Math.min(1, dt / 1.6); else this.tj += (25 - this.tj) * Math.min(1, dt / 8);
    if (!Number.isFinite(this.tj)) this.tj = 400;
    this.bozZaman += dt;
    const tj = this.tj, lim = boz.y.limit;
    // Bu sıcaklıklarda gövde ışımaz: epoksi önce kahverengiye döner, çatlayınca kömürleşir.
    const b = yum(lim * 0.8, lim + 25, tj);
    if (this.bozKirik) diyot.govdeMal.color.setRGB(0.05, 0.035, 0.03); else diyot.govdeMal.color.setRGB(0.08 + 0.16 * b, 0.08 + 0.02 * b, 0.09 - 0.05 * b);
    if (!this.bozKirik && tj > lim + 25) { this.bozKirik = true; this.tjKir = tj; }
    this.catlak.visible = this.bozKirik;
    const tuten = tj > lim;
    this.duman.visible = tuten || this.bozKirik;
    const kay = dGrup.position;
    for (let i = 0; i < 70; i++) {
      this.dYas[i] += dt;
      if (this.dYas[i] > 3.2 && !tuten) this.dPos[i * 3 + 1] = -1e4;
      else if (this.dYas[i] > 3.2) { this.dYas[i] = 0; this.dPos[i * 3] = kay.x + (Math.random() - 0.5) * 1.2; this.dPos[i * 3 + 1] = kay.y + 0.4 * this.dScale; this.dPos[i * 3 + 2] = (Math.random() - 0.5) * 0.8; }
      this.dPos[i * 3 + 1] += dt * (0.9 + 0.5 * yum(lim, lim * 2, tj)); this.dPos[i * 3] += Math.sin(this.bozZaman * 0.8 + i) * 0.25 * dt;
    }
    (this.dGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    this.dumanMal.opacity = 0.4 * yum(lim * 0.95, lim + 25, Math.max(tj, this.bozKirik ? lim + 10 : 0));
  }

  /** 3 ve 4. duraklarda kartın yazıları */
  yaz() {
    this.c.yazDis();
    const { o } = this; const { boz } = this.c;
    if (this.durak === 3) {
      o.baslik.textContent = 'İçine in';
      o.gorev.textContent = this.c.P.id === 'schottky' ? 'Kamera diyotun kabuğundan içeri giriyor: önce epoksi kesiliyor, sonra silisyum çip, sonunda metal (sarı) ile n (mavi) arasındaki bölgenin enerji arazisi.' : 'Kamera diyotun kabuğundan içeri giriyor: önce epoksi kesiliyor, sonra silisyum çip, sonunda p (kırmızı) ile n (mavi) arasındaki bölgenin enerji arazisi.';
      o.araziKont.hidden = this.u < 0.86;
      o.olcu.textContent = this.u < 0.86 ? `Ölçek: görüş genişliği ≈ ${olcekYaz(this.mesafe(this.u) * 1.45)}` : `V = ${tr(this.vArazi, 2).replace('-', '−')} V · tepe ${tr(this.arazi.hud.tepe, 2)} eV · boşaltılmış bölge ${tr(this.arazi.hud.w * 1e6, 2)} µm · akım ${ustlu(Math.abs(this.arazi.hud.akim))} A · 1 parlama ≈ ${this.arazi.hud.nPer === 1 ? '1 elektron' : ustlu(this.arazi.hud.nPer) + ' elektron'}${this.arazi.hud.olcek > 1.02 ? ` · yükseklik ${tr(this.arazi.hud.olcek, 1)} kat küçültüldü` : ''}`;
    } else if (this.durak === 4) {
      o.baslik.textContent = 'Boz';
      o.gorev.textContent = this.bozKirik ? 'Yonga sınırını aştı, kılıf kömürleşip çatladı. Yenisini takabilirsin.' : `${boz.x.ad} kaydırıcısını yükselt; epoksi renk değiştirdiğinde eklem sınırına çoktan gelmiştir.`;
      o.olcu.textContent = `${boz.x.ad} ${tr(this.bozX, 2)} ${boz.x.birim} · ${this.bozKirik ? 'çatladığında ' : ''}${boz.y.ad[0].toLocaleLowerCase('tr-TR') + boz.y.ad.slice(1)} ${tr(this.bozKirik ? this.tjKir : this.tj, 0)} ${boz.y.birim} (sınır ${boz.y.limit} ${boz.y.birim})`;
      o.yeni.hidden = !this.bozKirik;
    }
  }

  /** 3 ve 4. duraklarda köşe grafiği; çizdiyse true */
  koseCiz(): boolean {
    const { kose } = this.o; const g = this.kcv, w = kose.width, h = kose.height; const { boz } = this.c;
    kose.style.visibility = this.durak === 3 && this.u <= 0.86 ? 'hidden' : 'visible';
    if (this.durak === 3) { if (this.u > 0.86) this.arazi.egriCiz(kose, this.vArazi < 0); return true; }
    if (this.durak !== 4) return false;
    g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(10,13,20,0.78)'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#aab2c3'; g.font = '11px system-ui, sans-serif'; g.fillText(`${boz.y.ad} (${boz.y.birim})`, 38, 13);
    const x0 = 38, y0 = 22, gw = w - x0 - 10, gh = h - y0 - 22, ymax = Math.max(220, boz.y.limit * 1.5);
    g.strokeStyle = '#3b4252'; g.strokeRect(x0, y0, gw, gh);
    const yy = (T: number) => y0 + gh - (kis(T, 0, ymax) / ymax) * gh, xx = (x: number) => x0 + ((x - boz.x.min) / (boz.x.max - boz.x.min)) * gw;
    g.strokeStyle = '#d4584a'; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x0, yy(boz.y.limit)); g.lineTo(x0 + gw, yy(boz.y.limit)); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#aab2c3'; g.fillText(String(boz.y.limit), 6, yy(boz.y.limit) + 4);
    g.strokeStyle = '#ffb454'; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k <= 60; k++) { const x = boz.x.min + (k / 60) * (boz.x.max - boz.x.min), T = Math.min(ymax, boz.y_(x)); k ? g.lineTo(xx(x), yy(T)) : g.moveTo(xx(x), yy(T)); }
    g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(xx(this.bozX), yy(Math.min(ymax, this.tj)), 4, 0, 6.3); g.fill();
    g.fillStyle = '#aab2c3'; g.fillText(`${boz.x.min}`, x0 - 3, h - 6); g.fillText(`${boz.x.max} ${boz.x.birim}`, x0 + gw - 34, h - 6);
    return true;
  }

  /** Test kancası */
  uAyarla(x: number) { this.u = x; this.uOto = 0; this.o.yak.value = String(Math.round(x * 1000)); }
  vAyarla(v: number) { this.o.gerilim.value = String(v); this.o.gerilim.dispatchEvent(new Event('input')); }
  bozAyarla(x: number) { this.o.bozX.value = String(x); this.o.bozX.dispatchEvent(new Event('input')); }
}
void BOZ;
