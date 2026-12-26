// TREN SAHNESİ, nesneler (v0.46.0): tren, peron, şehir, saat tahtaları, yıldızlar ve hepsinin ortak gölgelendiricisi.
// Birim 1 metre. x: ray boyunca doğu, y: kuzey, z: yukarı. Her nesne KENDİ DURGUN ÇERÇEVESİNDEKİ (q) koordinatlarla çizilir;
// kameranın çerçevesindeki yeri köşe gölgelendiricisinde bulunur: boy kısalması (q.x/γ), hareket (vel·ct) ve istenirse ışığın varış gecikmesi.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as H from './hesap';

export const SICAKLIK = [2800, 3600, 5600, 4300, 3200, 4500, 6000, 7500, 10000, 16000];
/** Tablo satırları: 0 sıcak pencere, 1 lamba, 2 far, 3 yansıyan ışık (yaklaşık), 4–9 yıldız sıcaklıkları */
export const SATIR = { pencere: 0, lamba: 1, far: 2, yansima: 3, yildiz0: 4 };
export const L0 = 200; // trenin kendi boyu (m)
export const KOS = { yan: 1.4, taban: 0.9, tavan: 4.2 };

/** Köşe gölgelendiricisi ve ortak uniform'lar */
export interface Ortak {
  uCt: { value: number }; uVaris: { value: number }; uMode: { value: number }; uRenk: { value: number }; uPoz: { value: number };
  uTablo: { value: THREE.DataTexture }; uTP: { value: THREE.Vector4 };
}
export function ortakKur(): Ortak {
  const t = H.renkTablosu(SICAKLIK, 96);
  const kar = new Uint16Array(t.veri.length);
  for (let i = 0; i < t.veri.length; i++) kar[i] = THREE.DataUtils.toHalfFloat(Math.min(t.veri[i], 60000));
  const doku = new THREE.DataTexture(kar, t.nD, t.satir, THREE.RGBAFormat, THREE.HalfFloatType);
  doku.minFilter = doku.magFilter = THREE.LinearFilter; doku.wrapS = doku.wrapT = THREE.ClampToEdgeWrapping; doku.needsUpdate = true;
  return {
    uCt: { value: 0 }, uVaris: { value: 1 }, uMode: { value: 1 }, uRenk: { value: 1 }, uPoz: { value: 1 }, uTablo: { value: doku },
    uTP: { value: new THREE.Vector4(Math.log(t.dMin), 1 / Math.log(t.dMax / t.dMin), t.nD, t.satir) },
  };
}
/** CPU tarafı: tablodan (D, satır) için RGB; yıldızlar için */
export function tabloRGB(D: number, satir: number): [number, number, number] {
  tabloCache ??= H.renkTablosu(SICAKLIK, 96);
  const t = tabloCache, u = Math.min(1, Math.max(0, Math.log(D / t.dMin) / Math.log(t.dMax / t.dMin))) * (t.nD - 1), i = Math.min(t.nD - 2, Math.floor(u)), f = u - i, o = (satir * t.nD + i) * 4;
  return [0, 1, 2].map((k) => t.veri[o + k] * (1 - f) + t.veri[o + 4 + k] * f) as [number, number, number];
}
let tabloCache: ReturnType<typeof H.renkTablosu> | null = null;

const KOSE = /* glsl */ `
uniform float uCt, uVaris, uMode, uRenk, uVel, uGam;
varying vec3 vN; varying vec2 vUv; varying float vD; varying vec3 vQ;
void main() {
  vec3 q = position, cam = cameraPosition;
  float a = q.x / uGam, b = uVel, ct = uCt, k = 1.0 - b * b;
  float h2 = (q.y - cam.y) * (q.y - cam.y) + (q.z - cam.z) * (q.z - cam.z), A = a - cam.x;
  // Ölçülen: aynı anda (ct). Görünen: ışığın bu noktadan yola çıktığı an (gecikmiş zaman, kapalı çözüm).
  float cte = ct;
  if (uVaris > 0.5 && uMode > 0.5) cte = ((ct + A * b) - sqrt((A + b * ct) * (A + b * ct) + k * h2)) / k;
  vec3 P = vec3(a + b * cte, q.y, q.z);
  vD = 1.0;
  if (uRenk > 0.5 && uMode > 0.5) { vec3 d = normalize(cam - P); vD = 1.0 / (uGam * (1.0 - b * d.x)); }
  vN = normal; vUv = uv; vQ = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
}`;
const PARCA = /* glsl */ `
uniform sampler2D uTablo, uMap; uniform vec4 uTP; uniform float uPoz, uEmit, uRow, uMode, uRenk, uUseMap, uLamba; uniform vec3 uTint;
varying vec3 vN; varying vec2 vUv; varying float vD; varying vec3 vQ;
void main() {
  float u = clamp((log(vD) - uTP.x) * uTP.y, 0.0, 1.0);
  vec3 t = texture2D(uTablo, vec2((u * (uTP.z - 1.0) + 0.5) / uTP.z, (uRow + 0.5) / uTP.w)).rgb;
  vec3 c = uTint; if (uUseMap > 0.5) c *= texture2D(uMap, vUv).rgb;
  float sh = uEmit + (1.0 - uEmit) * (0.22 + 0.78 * max(dot(normalize(vN), normalize(vec3(0.3, -0.5, 0.8))), 0.0));
  // Peron lambaları (30 m arayla, 6,5 m yukarıda): yere düşen ışık, uzaklığın karesi ve düşme açısıyla azalıyor
  if (uLamba > 0.5) { float L = 0.0; float x0 = floor(vQ.x / 30.0 + 0.5) * 30.0;
    for (int i = -2; i <= 2; i++) { vec3 r = vec3(x0 + float(i) * 30.0, -3.4, 6.5) - vQ; float d2 = dot(r, r); L += max(dot(normalize(vN), r), 0.0) / (d2 * sqrt(d2)); }
    sh = 0.3 + 72.0 * L; }
  if (uLamba > 1.5) sh = 0.32 + 0.75 * exp(-vQ.z / 9.0) + 1.6 * sh * 0.25; // yapılar: sokak ışığı aşağıda, yukarısı karanlık
  vec3 x = 1.25 * uPoz * c * t * sh;
  gl_FragColor = vec4(pow(1.0 - exp(-x), vec3(1.0 / 2.2)), 1.0);
}`;

export interface MalzemeAyar { satir: number; tint?: [number, number, number]; yay?: boolean; lamba?: number; harita?: THREE.Texture; cift?: boolean }
export function malzeme(o: Ortak, v: { vel: { value: number }; gam: { value: number } }, a: MalzemeAyar): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: KOSE, fragmentShader: PARCA, side: a.cift ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: { ...o, uVel: v.vel, uGam: v.gam, uRow: { value: a.satir }, uEmit: { value: a.yay ? 1 : 0 }, uTint: { value: new THREE.Vector3(...(a.tint ?? [1, 1, 1])) }, uMap: { value: a.harita ?? null }, uUseMap: { value: a.harita ? 1 : 0 }, uLamba: { value: a.lamba ?? 0 } },
  });
}

const kutuG = (w: number, d: number, h: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => { const g = new THREE.BoxGeometry(w, d, h, sx, sy, sz); g.translate(x, y, z); return g; };
const levha = (w: number, h: number, x: number, y: number, z: number, yon: -1 | 1, sx = 1, sz = 1) => { const g = new THREE.PlaneGeometry(w, h, sx, sz); g.rotateX((-yon * Math.PI) / 2); g.translate(x, y, z); return g; };
const birles = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g)))!;
const rastgele = (tohum: number) => () => { tohum = (tohum * 1664525 + 1013904223) % 4294967296; return tohum / 4294967296; };

export interface Parca { mesh: THREE.Mesh; grup: 'tren' | 'dunya' }
/** Tren: 8 vagon, kendi çerçevesinde (merkez x = 0). Pencereler ve farlar kendi ışığıdır. */
export function trenParcalari(o: Ortak, v: Dunya['tren']): Parca[] {
  const govde: THREE.BufferGeometry[] = [], pencere: THREE.BufferGeometry[] = [], far: THREE.BufferGeometry[] = [], kuyruk: THREE.BufferGeometry[] = [], seritG: THREE.BufferGeometry[] = [];
  const zOrta = (KOS.taban + KOS.tavan) / 2, yuk = KOS.tavan - KOS.taban;
  for (let i = 0; i < 8; i++) {
    const cx = -87.5 + 25 * i;
    govde.push(kutuG(24, 2 * KOS.yan, yuk, cx, 0, zOrta, 24, 4, 6));
    seritG.push(kutuG(24.02, 2 * KOS.yan + 0.02, 0.18, cx, 0, 1.55, 12, 1, 1));
    for (let k = 0; k < 9; k++) { const x = cx - 10 + 2.5 * k; pencere.push(levha(1.6, 1.05, x, -KOS.yan - 0.015, 3.15, -1, 4, 2), levha(1.6, 1.05, x, KOS.yan + 0.015, 3.15, 1, 4, 2)); }
  }
  for (const s of [-1, 1]) { far.push(kutuG(0.12, 0.55, 0.34, L0 / 2 + 0.06, s * 0.85, 1.95, 1, 2, 2)); kuyruk.push(kutuG(0.12, 0.4, 0.22, -L0 / 2 - 0.06, s * 0.85, 1.95, 1, 2, 2)); }
  const mk = (g: THREE.BufferGeometry[], a: MalzemeAyar) => { const m = new THREE.Mesh(birles(g), malzeme(o, v, a)); m.frustumCulled = false; return { mesh: m, grup: 'tren' as const }; };
  return [mk(govde, { satir: SATIR.yansima, tint: [0.075, 0.1, 0.16] }), mk(seritG, { satir: SATIR.yansima, tint: [0.55, 0.38, 0.08] }), mk(pencere, { satir: SATIR.pencere, yay: true, tint: [1, 0.9, 0.7] }), mk(far, { satir: SATIR.far, yay: true, tint: [1, 1, 1] }), mk(kuyruk, { satir: SATIR.pencere, yay: true, tint: [1, 0.07, 0.04] })];
}

/** Peron + ray + şehir: peronun kendi durgun çerçevesinde. */
export function dunyaParcalari(o: Ortak, v: Dunya['dunya'], tabla: THREE.Texture): Parca[] {
  const yer: THREE.BufferGeometry[] = [], bant: THREE.BufferGeometry[] = [], isik: THREE.BufferGeometry[] = [], sari: THREE.BufferGeometry[] = [], bina: THREE.BufferGeometry[] = [], pen: THREE.BufferGeometry[] = [], direk: THREE.BufferGeometry[] = [];
  const rnd = rastgele(46);
  yer.push(kutuG(1300, 32, 0.9, 0, -18, 0.45, 130, 8, 1), kutuG(1300, 0.07, 0.15, 0, -0.72, 0.15, 130, 1, 1), kutuG(1300, 0.07, 0.15, 0, 0.72, 0.15, 130, 1, 1), kutuG(1300, 5, 0.1, 0, 0, 0.0, 130, 1, 1));
  sari.push(kutuG(1300, 0.3, 0.02, 0, -2.5, 0.91, 130, 1, 1));
  for (let x = -640; x <= 640; x += 10) bant.push(kutuG(0.12, 31, 0.012, x, -18, 0.906, 1, 1, 1));
  for (let x = -630; x <= 630; x += 30) { direk.push(kutuG(0.14, 0.14, 5.6, x, -3.4, 3.7)); isik.push(kutuG(1.0, 0.45, 0.16, x, -3.4, 6.5, 1, 1, 1)); }
  direk.push(kutuG(0.2, 0.2, 3.2, -28, -6.0, 2.5), kutuG(0.2, 0.2, 3.2, -22, -6.0, 2.5));
  for (const xs of [-100, 100]) direk.push(kutuG(0.2, 0.2, 3.0, xs, -3.4, 2.4));
  for (const taraf of [1, -1]) {
    const y0 = taraf > 0 ? 38 : -80;
    for (let i = 0; i < 46; i++) {
      const w = 12 + rnd() * 20, d = 12 + rnd() * 16, h = 12 + rnd() * 52, x = -620 + i * 27 + rnd() * 10, y = y0 + rnd() * 70 * taraf, ust = taraf > 0 ? y - d / 2 : y + d / 2;
      bina.push(kutuG(w, d, h, x, y, h / 2, Math.max(1, Math.round(w / 6)), 1, Math.max(1, Math.round(h / 10))));
      const yy = taraf > 0 ? y - d / 2 - 0.02 : y + d / 2 + 0.02, yon = taraf > 0 ? -1 : 1;
      for (let a = 0; a < Math.floor(w / 3); a++) for (let b = 0; b < Math.floor(h / 3.4); b++) if (rnd() < 0.38) pen.push(levha(1.1, 1.4, x - w / 2 + 1.5 + a * 3, yy, 2 + b * 3.4, taraf > 0 ? -1 : 1));
      void ust; void yon;
    }
  }
  const mk = (g: THREE.BufferGeometry[], a: MalzemeAyar) => { const m = new THREE.Mesh(birles(g), malzeme(o, v, a)); m.frustumCulled = false; return { mesh: m, grup: 'dunya' as const }; };
  const levhaTabla = new THREE.PlaneGeometry(7, 1.7, 8, 2); levhaTabla.rotateX(-Math.PI / 2 * -1); levhaTabla.translate(-25, -6.1, 4.6);
  const tm = new THREE.Mesh(levhaTabla, malzeme(o, v, { satir: SATIR.lamba, yay: true, harita: tabla })); tm.frustumCulled = false;
  const arkaT = new THREE.PlaneGeometry(7, 1.7, 8, 2); arkaT.rotateX(-Math.PI / 2); arkaT.translate(-25, -6.05, 4.6);
  const tm2 = new THREE.Mesh(arkaT, malzeme(o, v, { satir: SATIR.lamba, yay: true, harita: tabla })); tm2.frustumCulled = false;
  return [mk(yer, { satir: SATIR.yansima, tint: [0.034, 0.033, 0.034], lamba: 1 }), mk(bant, { satir: SATIR.yansima, tint: [0.018, 0.018, 0.019], lamba: 1 }), mk(sari, { satir: SATIR.yansima, tint: [0.5, 0.38, 0.06], lamba: 1 }), mk(direk, { satir: SATIR.yansima, tint: [0.1, 0.11, 0.15] }), mk(isik, { satir: SATIR.lamba, yay: true, tint: [1, 0.95, 0.8] }), mk(bina, { satir: SATIR.yansima, tint: [0.02, 0.022, 0.03], lamba: 2 }), mk(pen, { satir: SATIR.pencere, yay: true, tint: [0.9, 0.75, 0.45] }), { mesh: tm, grup: 'dunya' }, { mesh: tm2, grup: 'dunya' }];
}

/** "ANKARA" tabelası dokusu */
export function tabelaDokusu(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d')!;
  x.fillStyle = '#0b2a52'; x.fillRect(0, 0, 512, 128); x.strokeStyle = '#e9e2c0'; x.lineWidth = 5; x.strokeRect(6, 6, 500, 116);
  x.fillStyle = '#f3efe0'; x.font = '700 64px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ANKARA', 256, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}

/** Saat tahtası: yazıyı dokuya yazar. */
export class SaatTahtasi {
  tuval = document.createElement('canvas'); doku: THREE.CanvasTexture; mesh: THREE.Mesh; son = '';
  constructor(o: Ortak, v: { vel: { value: number }; gam: { value: number } }, public ad: string, public grup: 'tren' | 'dunya', public q: [number, number, number], renk: string) {
    this.tuval.width = 256; this.tuval.height = 128; this.doku = new THREE.CanvasTexture(this.tuval); this.doku.colorSpace = THREE.NoColorSpace; this.renk = renk;
    const g = new THREE.PlaneGeometry(4.4, 2.2, 6, 3); g.rotateX(Math.PI / 2); g.translate(...q);
    this.mesh = new THREE.Mesh(g, malzeme(o, v, { satir: SATIR.lamba, yay: true, harita: this.doku, cift: true })); this.mesh.frustumCulled = false; this.yaz('—', '');
  }
  renk: string;
  yaz(s: string, alt: string) {
    const k = s + alt; if (k === this.son) return; this.son = k; const x = this.tuval.getContext('2d')!;
    x.fillStyle = '#101624'; x.fillRect(0, 0, 256, 128); x.strokeStyle = this.renk; x.lineWidth = 6; x.strokeRect(3, 3, 250, 122);
    x.fillStyle = this.renk; x.font = '600 20px ui-monospace, monospace'; x.textAlign = 'center'; x.fillText(this.ad, 128, 30);
    x.fillStyle = '#fff'; x.font = '700 44px ui-monospace, monospace'; x.fillText(s, 128, 78); x.fillStyle = '#9aa6c0'; x.font = '18px ui-monospace, monospace'; x.fillText(alt, 128, 108); this.doku.needsUpdate = true;
  }
}

export interface Dunya { tren: { vel: { value: number }; gam: { value: number } }; dunya: { vel: { value: number }; gam: { value: number } } }

/** Yıldızlar: ufuk çerçevesi (x doğu, y kuzey, z yukarı), noktalar kamerada ortalı büyük küre. */
export interface Yildiz { v: [number, number, number]; m: number; satir: number }
export function yildizlariHazirla(ham: { yildiz: number[] }, ms: number, yer: { enlem: number; boylam: number }, G: typeof import('../astronomi/gokyuzu'), enBuyukKadir = 5.7): Yildiz[] {
  const M = G.gokMatrisi(ms, yer), r: Yildiz[] = [], ST = [3200, 4500, 6000, 7500, 10000, 16000];
  for (let i = 0; i * 6 < ham.yildiz.length; i++) {
    const [ra, dec, m, ci] = ham.yildiz.slice(6 * i, 6 * i + 4);
    if (m / 100 > enBuyukKadir) continue;
    const v = G.carp(M, G.yon(ra / 1000, dec / 1000)), T = H.renkIndeksiSicaklik(ci / 100);
    let k = 0; for (let j = 1; j < ST.length; j++) if (Math.abs(ST[j] - T) < Math.abs(ST[k] - T)) k = j;
    if (v[2] > -0.05) r.push({ v, m: m / 100, satir: SATIR.yildiz0 + k });
  }
  return r;
}
export const YILDIZ_YARICAP = 1400;
export function yildizNoktalari(y: Yildiz[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(y.length * 3), 3));
  g.setAttribute('renk', new THREE.BufferAttribute(new Float32Array(y.length * 3), 3));
  g.setAttribute('boy', new THREE.BufferAttribute(new Float32Array(y.length), 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPoz: { value: 1 }, uPx: { value: 1 } },
    vertexShader: 'attribute vec3 renk; attribute float boy; varying vec3 vR; uniform float uPx; void main(){ vR = renk; gl_PointSize = boy * uPx; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uPoz; varying vec3 vR; void main(){ vec2 d = gl_PointCoord - 0.5; float f = exp(-18.0 * dot(d, d)); vec3 x = 1.25 * uPoz * vR * f; gl_FragColor = vec4(pow(1.0 - exp(-x), vec3(1.0/2.2)), 1.0); }',
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = -1; return p;
}
/**
 * Yıldız yönleri ve renkleri. Durgun çerçevedeki yönü n; gözlemci +β ile gidiyor.
 *  - Yön (ışık sapması): cos θ′ = (cos θ + β)/(1 + β cos θ); dönüş açısı dönüşte aynı kalır.
 *  - Çarpan: D = γ (1 + β cos θ). Noktasal kaynakta katı açı D² küçüldüğü için akı D⁴ değil D²: tablodaki D⁴'lü yüzey parlaklığı D⁻² ile çarpılır.
 */
export function yildizGuncelle(p: THREE.Points, y: Yildiz[], b: number, sapma: boolean, renk: boolean, poz: number, px: number) {
  const P = p.geometry.getAttribute('position') as THREE.BufferAttribute, R = p.geometry.getAttribute('renk') as THREE.BufferAttribute, B = p.geometry.getAttribute('boy') as THREE.BufferAttribute, g = H.gamma(b);
  y.forEach((s, i) => {
    const [x, yy, z] = s.v, c = x, sn = Math.hypot(yy, z) || 1e-9, c2 = sapma ? H.sapma(c, b) : c, s2 = Math.sqrt(Math.max(0, 1 - c2 * c2));
    P.setXYZ(i, YILDIZ_YARICAP * c2, YILDIZ_YARICAP * s2 * (yy / sn), YILDIZ_YARICAP * s2 * (z / sn));
    const D = renk ? g * (1 + b * c) : 1, [r, gg, bb] = tabloRGB(D, s.satir), ak = Math.pow(10, -0.4 * (s.m - 2)) / (renk ? D * D : 1);
    R.setXYZ(i, r * ak, gg * ak, bb * ak); B.setX(i, Math.max(1.2, Math.min(5.5, 1.5 + 1.1 * (3.2 - s.m))));
  });
  P.needsUpdate = R.needsUpdate = B.needsUpdate = true; (p.material as THREE.ShaderMaterial).uniforms.uPoz.value = poz; (p.material as THREE.ShaderMaterial).uniforms.uPx.value = px;
}
