// ELEKTRONİK TEZGÂHI, takım (v0.80.0): kesim matı, parçalar, teller, akan yük, kamera ve tıklama. Birim cm; küçük parçalar görülsün diye büyütülür.
// Yalnız bir şey hareket ederken çizilir. Sahneler: diyot-yon.ts, led-masa.ts, pasif-aktif.ts
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { eksenelDiyot } from '../diyot3b/cekirdek';
import { animAcik } from '../../ayarlar.js';
import { ayrilirkenYap } from '../../sayfa';
import { bantlar } from './hesap.ts';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const say = (x: number, n = 0) => x.toLocaleString('tr-TR', { minimumFractionDigits: n, maximumFractionDigits: n }).replace('-', '−');
const std = (color: THREE.ColorRepresentation, roughness = 0.5, metalness = 0, ek: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...ek });
const M = { pirinc: () => std('#d8a94c', 0.3, 1), gumus: () => std('#d5d8dc', 0.3, 1), siyah: () => std('#17181b', 0.45), };
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const sil = (r: number, h: number, m: THREE.Material, r2 = r, n = 32) => mesh(new THREE.CylinderGeometry(r2, r, h, n), m);
export const grup = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };

export function dokuYazi(w: number, h: number, ciz: (x: CanvasRenderingContext2D, w: number, h: number) => void, px = 96) {
  const c = document.createElement('canvas'); c.width = w * px; c.height = h * px; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const yenile = () => { const x = c.getContext('2d')!; x.clearRect(0, 0, c.width, c.height); x.textAlign = 'center'; x.textBaseline = 'middle'; ciz(x, c.width, c.height); t.needsUpdate = true; }; yenile(); return { t, yenile };
}
const YAZI = '"Space Grotesk Variable", Inter, sans-serif';
/** Matın üstüne basılı yazı; yaz() ile değişir */
export function matYazi(ilk: string, en: number, boy = 0.8, renk = '#e9f3ea') {
  let m = ilk; const d = dokuYazi(en, boy, (x, w, h) => { x.fillStyle = renk; x.font = `600 ${h * 0.62}px ${YAZI}`; x.fillText(m, w / 2, h / 2, w); });
  const o = mesh(new THREE.PlaneGeometry(en, boy), new THREE.MeshBasicMaterial({ map: d.t, transparent: true, depthWrite: false, toneMapped: false })); o.rotation.x = -Math.PI / 2; o.position.y = 0.02;
  return { o, yaz: (s: string) => { if (s !== m) { m = s; d.yenile(); } } };
}

// ---------------------------------------------------------------- parçalar (hepsinin altı y = 0, ayrıca yazmıyorsa)
/** Yatan 9 V pil: kutuplar +x yüzünde, artı z < 0 tarafında. Merkezinden geçen x ekseninde dönünce kutuplar yer değiştirir. */
export function pil9() {
  const g = new THREE.Group(), ic = new THREE.Group(); ic.position.y = 0.9; g.add(ic); const e = dokuYazi(4.8, 2.6, (x, w, h) => { x.fillStyle = '#23262c'; x.fillRect(0, 0, w, h); x.fillStyle = '#c98b3c'; x.fillRect(w * 0.72, 0, w * 0.28, h); x.fillStyle = '#f2ead8'; x.font = `700 ${h * 0.42}px ${YAZI}`; x.fillText('9 V', w * 0.36, h * 0.52); x.font = `700 ${h * 0.34}px ${YAZI}`; x.fillStyle = '#1b1208'; x.fillText('+', w * 0.86, h * 0.25); x.fillText('−', w * 0.86, h * 0.75); });
  const e2 = dokuYazi(4.8, 2.6, (x, w, h) => { x.fillStyle = '#23262c'; x.fillRect(0, 0, w, h); x.fillStyle = '#c98b3c'; x.fillRect(w * 0.72, 0, w * 0.28, h); x.fillStyle = '#f2ead8'; x.font = `700 ${h * 0.42}px ${YAZI}`; x.fillText('9 V', w * 0.36, h * 0.52); x.font = `700 ${h * 0.34}px ${YAZI}`; x.fillStyle = '#1b1208'; x.fillText('−', w * 0.86, h * 0.25); x.fillText('+', w * 0.86, h * 0.75); });
  const yan = std('#23262c', 0.5), ust = std('#ffffff', 0.45, 0, { map: e.t }), alt = std('#ffffff', 0.45, 0, { map: e2.t }), uc = std('#c98b3c', 0.45);
  const b = mesh(new THREE.BoxGeometry(4.8, 1.75, 2.6), yan); b.material = [uc, yan, ust, alt, yan, yan] as unknown as THREE.Material; ic.add(b);
  const arti = sil(0.3, 0.35, M.gumus()), eksi = sil(0.42, 0.35, M.gumus(), 0.42, 6); for (const [o, z] of [[arti, -0.65], [eksi, 0.65]] as const) { o.rotation.z = Math.PI / 2; o.position.set(2.55, 0, z); ic.add(o); } return { g, ic };
}
function hale(renk: THREE.ColorRepresentation) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!, r = x.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: renk, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); }
/** Duylu cam ampul. yak(p): 0…1 */
export function ampul() {
  const g = new THREE.Group(), tel = new THREE.MeshStandardMaterial({ color: '#5a4a3a', emissive: '#ff9a3c', emissiveIntensity: 0, roughness: 0.4 }); const ta = sil(1.5, 0.5, M.siyah()); ta.position.y = 0.25; const du = sil(0.72, 1.2, M.pirinc()); du.position.y = 1.0; g.add(ta, du);
  for (const z of [-1.2, 1.2]) { const v = sil(0.2, 0.3, M.pirinc()); v.position.set(0, 0.62, z); g.add(v); }
  const pr = [[0.55, 0], [0.62, 0.35], [1.05, 1.05], [1.28, 1.75], [1.2, 2.4], [0.85, 2.95], [0.4, 3.22], [0, 3.28]].map(([x, y]) => new THREE.Vector2(x, y)), cam = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pr).getPoints(40), 48), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.04, transparent: true, opacity: 0.17, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 }), 0, 1.55, 0); cam.userData.golgesiz = true; g.add(cam);
  for (const s of [-1, 1]) { const d = sil(0.035, 1.5, M.gumus(), 0.035, 8); d.position.set(0.32 * s, 2.35, 0); d.rotation.z = -0.13 * s; g.add(d); }
  const f: THREE.Vector3[] = []; for (let i = 0; i <= 60; i++) { const u = i / 60; f.push(V(-0.42 + 0.84 * u, 3.08 + 0.14 * Math.sin(Math.PI * u) + 0.07 * Math.sin(u * 60), 0.07 * Math.cos(u * 60))); } g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(f), 120, 0.03, 6), tel));
  const h = hale('#ffb45e'); h.scale.setScalar(9); h.position.y = 3.1; g.add(h); const l = new THREE.PointLight('#ffb765', 0, 0, 1.6); l.position.y = 3.2; g.add(l);
  return { g, yak: (p: number) => { tel.emissiveIntensity = 14 * p; h.material.opacity = 0.85 * p; l.intensity = 60 * p; } };
}
/** 5 mm LED, k kat büyük. yak(p): 0…1 */
export function led(renk: string, k: number, isikli = false) {
  const g = new THREE.Group(), c = new THREE.Color(renk), govdeM = new THREE.MeshPhysicalMaterial({ color: c.clone().lerp(new THREE.Color('#ffffff'), 0.25), emissive: c, emissiveIntensity: 0, roughness: 0.16, transparent: true, opacity: 0.72, clearcoat: 1 });
  const pr = [[0, 0], [0.29, 0], [0.29, 0.1], [0.25, 0.1], [0.25, 0.62]].map(([x, y]) => new THREE.Vector2(x, y)); for (let i = 1; i <= 12; i++) pr.push(new THREE.Vector2(0.25 * Math.cos((i * Math.PI) / 24), 0.62 + 0.25 * Math.sin((i * Math.PI) / 24)));
  const b = mesh(new THREE.LatheGeometry(pr, 40), govdeM, 0, 0.3, 0), cm = M.gumus(), canak = mesh(new THREE.CylinderGeometry(0.1, 0.05, 0.1, 20), cm, -0.05, 0.62, 0), a = mesh(new THREE.BoxGeometry(0.05, 0.62, 0.05), cm, 0.1, 0.31, 0), e = mesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), cm, -0.08, 0.3, 0); g.add(canak, a, e, b); g.scale.setScalar(k);
  const h = hale(renk); h.scale.setScalar(2.6); h.position.y = 0.72; g.add(h); const leke = mesh(new THREE.CircleGeometry(1.5, 40), new THREE.MeshBasicMaterial({ map: h.material.map, color: renk, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.012, 0); leke.rotation.x = -Math.PI / 2; leke.userData.golgesiz = true; g.add(leke);
  const l = isikli ? new THREE.PointLight(renk, 0, 0, 1.6) : null; if (l) { l.position.y = 0.8; g.add(l); }
  return { g, renkle(r: string) { const q = new THREE.Color(r); govdeM.color.copy(q).lerp(new THREE.Color('#ffffff'), 0.25); govdeM.emissive.copy(q); h.material.color.copy(q); (leke.material as THREE.MeshBasicMaterial).color.copy(q); l?.color.copy(q); }, yak(p: number) { govdeM.emissiveIntensity = 1.15 * p; govdeM.color.copy(govdeM.emissive).lerp(new THREE.Color('#ffffff'), 0.25 * (1 - p)); govdeM.opacity = 0.72 + 0.2 * p; h.material.opacity = 0.6 * p; (leke.material as THREE.MeshBasicMaterial).opacity = 0.55 * p; if (l) l.intensity = 55 * p; }, boz(v: boolean) { if (v) { govdeM.color.set('#4a4038'); govdeM.opacity = 0.93; } } };
}
const BANT = ['#111111', '#6b3a1c', '#c4261d', '#e8792b', '#f0d23c', '#2f8f3f', '#2b58c9', '#7d3cb5', '#8a8d92', '#f4f4f4'];
/** Eksenel direnç, x boyunca, merkezi 0'da. ohm = 0: düz tel */
export function direnc(ohm: number, k = 1) {
  const g = new THREE.Group(), t = sil(0.09, 6.2, M.gumus(), 0.09, 12); t.rotation.z = Math.PI / 2; g.add(t); if (ohm) {
    const R = (u: number) => 0.44 + 0.13 * (Math.exp(-(((u - 0.95) / 0.28) ** 2)) + Math.exp(-(((u + 0.95) / 0.28) ** 2))), pr: THREE.Vector2[] = [new THREE.Vector2(0, -1.4)]; for (let i = 0; i <= 40; i++) { const u = -1.4 + (2.8 * i) / 40; pr.push(new THREE.Vector2(R(u) * Math.min(1, Math.sqrt(1 - (Math.max(0, Math.abs(u) - 1.15) / 0.26) ** 2) || 0.2), u)); } pr.push(new THREE.Vector2(0, 1.4));
    const b = mesh(new THREE.LatheGeometry(pr, 36), std('#d9bf8c', 0.55)); b.rotation.z = -Math.PI / 2; g.add(b); const [p, q, u] = bantlar(ohm); [[-0.95, BANT[p]], [-0.45, BANT[q]], [0, BANT[u]], [0.85, '#c99a2e']].forEach(([x, r]) => { const s = sil(R(x as number) + 0.012, 0.2, std(r as string, 0.5)); s.rotation.z = Math.PI / 2; s.position.x = x as number; g.add(s); }); }
  g.scale.setScalar(k); return g;
}
/** 1N4007, x boyunca, merkezi 0'da; çizgili uç (katot) sağda */
export function diyot(k = 4.4) { const d = eksenelDiyot(undefined, 0.065, 0.45); d.grup.scale.setScalar(k); return grup(d.grup); }
export function kondansator(k = 1) { const b = sil(0.62, 1.7, std('#24407a', 0.4)), s = mesh(new THREE.CylinderGeometry(0.625, 0.625, 1.7, 24, 1, true, -0.35, 0.7), std('#cfd6e4', 0.5)), u = sil(0.58, 0.05, M.gumus()); b.position.y = s.position.y = 1.15; u.position.y = 2.01; const a = sil(0.06, 0.6, M.gumus()), c = sil(0.06, 0.6, M.gumus()); a.position.set(-0.25, 0.15, 0); c.position.set(0.25, 0.15, 0); const g = grup(b, s, u, a, c); g.scale.setScalar(k); return g; }
export function bobin(k = 1) { const n = 22, p: THREE.Vector3[] = []; for (let i = 0; i <= n * 16; i++) { const a = (i / (n * 16)) * Math.PI * 1.85, b = (i / 16) * 2 * Math.PI, r = 0.85 + 0.42 * Math.cos(b); p.push(V(r * Math.cos(a), 0.45 + 0.42 * Math.sin(b), r * Math.sin(a))); } const c = mesh(new THREE.TorusGeometry(0.85, 0.32, 16, 48), std('#2b2d31', 0.6), 0, 0.45, 0); c.rotation.x = Math.PI / 2; const g = grup(c, mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), n * 24, 0.06, 6), std('#c8743a', 0.3, 1))); g.scale.setScalar(k); return g; }
/** TO-92 transistör: düz yüzü öne bakar */
export function transistor(k = 1) { const s = new THREE.Shape(); s.absarc(0, 0, 0.62, -0.42, Math.PI + 0.42, false); s.closePath(); const b = mesh(new THREE.ExtrudeGeometry(s, { depth: 1.15, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 28 }), M.siyah(), 0, 0.7, 0); b.rotation.x = -Math.PI / 2; const e = dokuYazi(1.1, 0.9, (x, w, h) => { x.fillStyle = '#d9dcd2'; x.font = `600 ${h * 0.34}px ${YAZI}`; x.fillText('2N', w / 2, h * 0.3); x.fillText('3904', w / 2, h * 0.68); }), y = mesh(new THREE.PlaneGeometry(1, 0.8), new THREE.MeshBasicMaterial({ map: e.t, transparent: true }), 0, 1.3, 0.3); const g = grup(b, y); for (const x of [-0.3, 0, 0.3]) { const t = sil(0.05, 0.75, M.gumus()); t.position.set(x, 0.35, 0.05); g.add(t); } g.scale.setScalar(k); return g; }
export function dugmePil(k = 1) { const a = sil(1.0, 0.32, M.gumus(), 1, 48), b = sil(0.8, 0.1, M.gumus(), 0.8, 48); a.position.y = 0.16; b.position.y = 0.36; const e = dokuYazi(1.5, 1.5, (x, w, h) => { x.fillStyle = '#2b2d31'; x.font = `700 ${h * 0.3}px ${YAZI}`; x.fillText('3 V', w / 2, h * 0.5); }), y = mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: e.t, transparent: true }), 0, 0.42, 0); y.rotation.x = -Math.PI / 2; const g = grup(a, b, y); g.scale.setScalar(k); return g; }

export function tel(nok: THREE.Vector3[], renk: string, r = 0.13) { const c = new THREE.CatmullRomCurve3(nok, false, 'centripetal'); const o = mesh(new THREE.TubeGeometry(c, nok.length * 16, r, 10), std(renk, 0.45)); return o; }

/** Halka boyunca yürüyen yük. hiz cm/s; 0'da durur ve söner. gizle: bu noktadakiler çizilmez */
export function akis(nok: THREE.Vector3[], adet: number, renk = '#ffd24a', gizle?: (p: THREE.Vector3) => boolean) {
  const c = new THREE.CatmullRomCurve3(nok, true, 'centripetal'), mal = new THREE.MeshStandardMaterial({ color: renk, emissive: renk, emissiveIntensity: 0.15, roughness: 0.4 }), o = new THREE.InstancedMesh(new THREE.SphereGeometry(0.21, 14, 10), mal, adet), L = c.getLength(), m = new THREE.Matrix4(), p = V(); o.frustumCulled = false; let s = 0; c.arcLengthDivisions = 400;
  const koy = () => { for (let i = 0; i < adet; i++) { c.getPointAt((((i / adet + s) % 1) + 1) % 1, p); const b = gizle?.(p) ? 0 : 1; o.setMatrixAt(i, m.makeScale(b, b, b).setPosition(p)); } o.instanceMatrix.needsUpdate = true; }; koy();
  return { o, ilerle(dt: number, hiz: number) { mal.emissiveIntensity = hiz ? 1.1 : 0.05; mal.color.set(hiz ? renk : '#8d8464'); if (hiz) { s += (hiz * dt) / L; koy(); } } };
}

// ---------------------------------------------------------------- tezgâh
export interface Tikla { ad: string; is?: string; yap?: () => void; surukle?: (dx: number, dy: number, yer: (z: number) => THREE.Vector3) => void; tut?: () => void; birak?: () => void; imlec?: string }
export interface Ayar { nokta: () => THREE.Vector3[]; /** Kesim matının boyu; verilmezse koyu, düz zemin */ mat?: [number, number]; los?: number; sap?: number; egim?: number }
export function tezgah(kok: HTMLElement, a: Ayar) {
  const q = <E extends HTMLElement>(s: string) => kok.querySelector<E>(s)!, tuval = q<HTMLCanvasElement>('[data-tuval]'), etiket = q('[data-etiket]'), alt = q('[data-alt]'), soz = q('[data-soz]');
  const cizer = new THREE.WebGLRenderer({ canvas: tuval, antialias: true, alpha: true, powerPreference: 'high-performance' }); cizer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); cizer.toneMapping = THREE.ACESFilmicToneMapping; cizer.shadowMap.enabled = true; cizer.shadowMap.type = THREE.PCFSoftShadowMap;
  const sahne = new THREE.Scene(), pm = new THREE.PMREMGenerator(cizer), oda = pm.fromScene(new RoomEnvironment(), 0.04), los = a.los ?? 1; sahne.environment = oda.texture; sahne.environmentIntensity = 0.55 * los; pm.dispose();
  const kam = new THREE.PerspectiveCamera(28, 1, 0.5, 400), L = new THREE.SpotLight('#fff0d6', 3.4 * los, 0, 0.62, 0.8, 0); L.position.set(-11, 30, 16); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); L.shadow.bias = -0.0004; L.shadow.normalBias = 0.03; L.shadow.camera.near = 10; L.shadow.camera.far = 70; sahne.add(L, L.target, new THREE.HemisphereLight('#dfe9ff', '#20342a', 0.35 * los));
  if (!a.mat) { const z = mesh(new THREE.CircleGeometry(90, 64), std('#15171c', 0.62)); z.rotation.x = -Math.PI / 2; z.receiveShadow = true; sahne.add(z); }
  // Kesim matı: 1 cm'lik ızgara
  else { const [mw, mh] = a.mat, md = dokuYazi(mw, mh, (x, w, h) => { x.fillStyle = '#1d5b49'; x.fillRect(0, 0, w, h); const b = w / mw; for (let i = 0; i <= mw; i++) { x.strokeStyle = `rgba(214,240,222,${i % 5 ? 0.1 : 0.26})`; x.lineWidth = i % 5 ? 1 : 1.6; x.beginPath(); x.moveTo(i * b, 0); x.lineTo(i * b, h); x.stroke(); } for (let i = 0; i <= mh; i++) { x.strokeStyle = `rgba(214,240,222,${i % 5 ? 0.1 : 0.26})`; x.lineWidth = i % 5 ? 1 : 1.6; x.beginPath(); x.moveTo(0, i * b); x.lineTo(w, i * b); x.stroke(); } }, 64);
  const mat = mesh(new THREE.BoxGeometry(mw, 0.3, mh), std('#17493b', 0.8), 0, -0.15, 0), matU = std('#ffffff', 0.78, 0, { map: md.t }); mat.material = [mat.material, mat.material, matU, mat.material, mat.material, mat.material] as unknown as THREE.Material; mat.receiveShadow = true; const masa = mesh(new THREE.BoxGeometry(mw + 60, 0.5, mh + 40), std('#2a211a', 0.75), 0, -0.56, 0); masa.receiveShadow = true; sahne.add(mat, masa); }

  const secilir = new Map<THREE.Object3D, Tikla>(); let sap = a.sap ?? -0.16, egim = a.egim ?? 0.72, yakin = 1, bitti = false, kare = 0, son = 0, ustunde: THREE.Object3D | null = null, tutulan: Tikla | null = null, don = false, bx = 0, by = 0, yol = 0; let her: (dt: number) => boolean = () => false;
  const ekle = <T extends THREE.Object3D>(o: T, t?: Tikla) => { o.traverse((x) => { if ((x as THREE.Mesh).isMesh && !x.userData.golgesiz && !((x as THREE.Mesh).material as THREE.Material & { blending?: number }).depthWrite === false) { x.castShadow = true; x.receiveShadow = true; } }); sahne.add(o); if (t) secilir.set(o, t); return o; };
  const yon = () => V(Math.sin(sap) * Math.cos(egim), Math.sin(egim), Math.cos(sap) * Math.cos(egim)), kd = { h: V(), r: 40 }, kh = { h: V(), r: 40 }; let ilk = true;
  function kadraj() {
    const nk = a.nokta(), h = tuval.clientHeight || 1, u0 = soz.getBoundingClientRect().bottom - tuval.getBoundingClientRect().top + 12, us = 1 - (2 * u0) / h, al = -1 + (2 * (alt.offsetHeight - 10)) / h, y0 = yon(), k = kam.clone(), p = V(); kh.h.set(0, 0, 0); kh.r = 40;
    for (let i = 0; i < 16; i++) { k.position.copy(kh.h).addScaledVector(y0, kh.r); k.lookAt(kh.h); k.updateMatrixWorld(); let A = 9, B = -9, C = 9, D = -9; for (const v of nk) { p.copy(v).project(k); A = Math.min(A, p.x); B = Math.max(B, p.x); C = Math.min(C, p.y); D = Math.max(D, p.y); } const t = Math.tan((kam.fov * Math.PI) / 360) * kh.r; kh.h.addScaledVector(V().setFromMatrixColumn(k.matrixWorld, 0), ((A + B) / 2) * t * k.aspect).addScaledVector(V().setFromMatrixColumn(k.matrixWorld, 1), ((C + D) / 2 - (us + al) / 2) * t); kh.r *= Math.max((B - A) / 1.84, (D - C) / Math.max(0.3, us - al)) ** 0.8; }
    kh.r /= yakin; if (ilk || !animAcik() || don) { kd.h.copy(kh.h); kd.r = kh.r; ilk = false; }
  }
  function iste() { if (!kare && !bitti) kare = requestAnimationFrame(dongu); }
  function dongu(t: number) { kare = 0; const dt = kis((t - (son || t - 16)) / 1000, 0.001, 0.05); son = t; let canli = her(dt); if (!tuval.clientHeight) return; kadraj(); const e = 1 - Math.exp(-dt * 5), f = kd.h.distanceTo(kh.h) + Math.abs(kd.r - kh.r); kd.h.lerp(kh.h, e); kd.r += (kh.r - kd.r) * e; if (f > 0.02) canli = true; kam.position.copy(kd.h).addScaledVector(yon(), kd.r); kam.lookAt(kd.h); cizer.render(sahne, kam); if (canli) iste(); else son = 0; }
  const isin = new THREE.Raycaster(), fp = new THREE.Vector2();
  const bul = (e: PointerEvent): THREE.Object3D | null => { const r = tuval.getBoundingClientRect(); fp.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); isin.setFromCamera(fp, kam); const gor = [...secilir.keys()].filter((o) => o.visible), v = isin.intersectObjects(gor, true).find((x) => !(x.object as THREE.Sprite).isSprite && !x.object.userData.golgesiz); let o: THREE.Object3D | null = v?.object ?? null; while (o && !secilir.has(o)) o = o.parent; return o; };
  const goster = (e: PointerEvent, o: THREE.Object3D | null) => { ustunde = o; tuval.style.cursor = o ? (secilir.get(o)!.imlec ?? (secilir.get(o)!.surukle ? 'ew-resize' : 'pointer')) : ''; etiket.hidden = !o; if (!o) return; const t = secilir.get(o)!, b = document.createElement('b'); b.textContent = t.ad; etiket.replaceChildren(b); if (t.is) etiket.append(document.createElement('br'), t.is); const r = kok.getBoundingClientRect(); etiket.style.transform = `translate(${kis(e.clientX - r.left + 16, 0, r.width - etiket.offsetWidth - 10)}px, ${Math.max(0, e.clientY - r.top - etiket.offsetHeight - 14)}px)`; };
  tuval.addEventListener('pointerdown', (e) => { if (e.button) return; const o = bul(e); tuval.setPointerCapture(e.pointerId); bx = e.clientX; by = e.clientY; yol = 0; tutulan = o ? secilir.get(o)! : null; don = !tutulan?.surukle; tutulan?.tut?.(); if (o) etiket.hidden = true; iste(); });
  const duz = new THREE.Plane(), yer = (z: number) => { const p = V(); duz.set(V(0, 0, 1), -z); return isin.ray.intersectPlane(duz, p) ?? V(0, 0, z); };
  tuval.addEventListener('pointermove', (e) => { const dx = e.clientX - bx, dy = e.clientY - by; if (tutulan?.surukle) { bul(e); tutulan.surukle(dx, dy, yer); bx = e.clientX; by = e.clientY; iste(); return; } if (don && e.buttons) { yol += Math.abs(dx) + Math.abs(dy); if (yol > 5) { sap = kis(sap - dx * 0.005, -1, 1); egim = kis(egim + dy * 0.004, 0.22, 1.4); iste(); } bx = e.clientX; by = e.clientY; return; } goster(e, bul(e)); });
  tuval.addEventListener('pointerup', () => { if (tutulan?.yap && yol <= 5) tutulan.yap(); tutulan?.birak?.(); tutulan = null; don = false; iste(); }); tuval.addEventListener('pointercancel', () => { tutulan?.birak?.(); tutulan = null; don = false; }); tuval.addEventListener('pointerleave', () => { if (ustunde) { ustunde = null; etiket.hidden = true; } });
  tuval.addEventListener('wheel', (e) => { e.preventDefault(); yakin = kis(yakin * Math.exp(-e.deltaY * 0.0012), 0.7, 2.6); iste(); }, { passive: false });
  tuval.addEventListener('keydown', (e) => { const o = ({ ArrowLeft: [-0.08, 0], ArrowRight: [0.08, 0], ArrowUp: [0, 0.06], ArrowDown: [0, -0.06] } as Record<string, number[]>)[e.key]; if (!o) return; e.preventDefault(); sap = kis(sap + o[0], -1, 1); egim = kis(egim + o[1], 0.22, 1.4); iste(); });
  const ro = new ResizeObserver(() => { const w = kok.clientWidth, h = kok.clientHeight; if (!w || !h) return; cizer.setSize(w, h, false); kam.aspect = w / h; kam.updateProjectionMatrix(); ilk = true; iste(); }); ro.observe(kok);
  document.fonts?.ready.then(iste);
  ayrilirkenYap(() => { bitti = true; cancelAnimationFrame(kare); ro.disconnect(); sahne.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); }); }); oda.dispose(); cizer.dispose(); });
  return { sahne, kam, q, ekle, iste, secilir, her: (f: typeof her) => { her = f; }, yeniKadraj: () => iste(), soyle: (x: string, y = '') => { soz.textContent = x; if (y) { const s = document.createElement('small'); s.textContent = y; soz.append(s); } }, ekrana: (o: THREE.Object3D) => { const p = o.getWorldPosition(V()).project(kam), r = tuval.getBoundingClientRect(); return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height]; } };
}
/** 0→1 yumuşak geçiş; hareket kapalıyken hemen biter */
export function gecis() { const l: { t: number; sure: number; f: (u: number) => void }[] = []; return { basla(sure: number, f: (u: number) => void) { if (!animAcik()) return f(1); l.push({ t: 0, sure, f }); }, adim(dt: number) { for (const g of [...l]) { g.t += dt; const u = Math.min(1, g.t / g.sure); g.f(u * u * (3 - 2 * u)); if (u >= 1) l.splice(l.indexOf(g), 1); } return l.length > 0; }, get var() { return l.length > 0; } }; }
