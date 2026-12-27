// KARTIN ÖTEKİ PARÇALARI (Three.js): fiş, diyotlar, regülatör, alıcı çipi, saat, bobin, hoparlör, LED. Gerçek ölçüde, sade.
// Yalnız kondansatörlerin içi açılıyor; bunlar devrenin geri kalanı görünsün diye var.
import * as THREE from 'three';
import type { KartTanimi, N } from './radyo.ts';

const M = (renk: number | string, puruz = 0.5, metalik = 0) => new THREE.MeshStandardMaterial({ color: renk, roughness: puruz, metalness: metalik });
const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);

/** Kartın üst yüzü: maske, bakır izler, serigrafi. Tek doku. */
export function kartDokusu(k: KartTanimi, renk: { maske: string; bakir: string; bosluk: string; yazi: string; iz: string }, px: number): THREE.CanvasTexture {
  const t = document.createElement('canvas'); t.width = Math.round(k.en * px); t.height = Math.round(k.boy * px); const c = t.getContext('2d')!;
  c.setTransform(px, 0, 0, px, t.width / 2, t.height / 2); // mm; y aşağı, o yüzden −y ile çizilir
  c.fillStyle = renk.bakir; c.fillRect(-k.en / 2, -k.boy / 2, k.en, k.boy);
  c.lineCap = c.lineJoin = 'round';
  const yol = (n: N[]) => { c.beginPath(); n.forEach(([x, y], i) => (i ? c.lineTo(x, -y) : c.moveTo(x, -y))); };
  c.strokeStyle = renk.bosluk; for (const z of k.izler) { c.lineWidth = z.kal + 1.1; yol(z.n); c.stroke(); }
  c.fillStyle = renk.bosluk; for (const [x, y, r] of k.pedler) { c.beginPath(); c.arc(x, -y, r + 0.7, 0, 7); c.fill(); }
  c.strokeStyle = renk.iz; for (const z of k.izler) { c.lineWidth = z.kal; yol(z.n); c.stroke(); }
  // Dikiş via'ları: üst ve alt toprak dolgusunu bağlar
  for (let y = -k.boy / 2 + 5; y < k.boy / 2; y += 7) for (let x = -k.en / 2 + 5; x < k.en / 2; x += 7) {
    const yakin = k.izler.some((z) => z.n.some((p, i) => { if (!i) return false; const a = z.n[i - 1], L = (p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2 || 1, s = Math.max(0, Math.min(1, ((x - a[0]) * (p[0] - a[0]) + (y - a[1]) * (p[1] - a[1])) / L)); return Math.hypot(x - a[0] - s * (p[0] - a[0]), y - a[1] - s * (p[1] - a[1])) < z.kal / 2 + 1.6; }));
    if (yakin) continue; c.fillStyle = '#b98f45'; c.beginPath(); c.arc(x, -y, 0.32, 0, 7); c.fill(); c.fillStyle = '#02100b'; c.beginPath(); c.arc(x, -y, 0.15, 0, 7); c.fill();
  }
  c.fillStyle = c.strokeStyle = renk.yazi;
  for (const b of k.bloklar) {
    const [x0, y0, x1, y1] = b.k; c.globalAlpha = 0.55; c.lineWidth = 0.28; c.beginPath(); c.roundRect(x0, -y1, x1 - x0, y1 - y0, 2); c.stroke();
    c.globalAlpha = 0.9; c.font = '600 3.4px "Space Grotesk Variable", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(b.ad, x0 + 1.8, -y1 + 1.6);
  }
  c.textBaseline = 'middle';
  for (const y of k.yazilar) { c.globalAlpha = 0.92; c.font = `500 ${y.b}px "JetBrains Mono Variable", monospace`; c.textAlign = y.hiza ?? 'center'; c.fillText(y.m, y.n[0], -y.n[1]); }
  // Ölçek çubuğu: 10 mm
  const ox = k.en / 2 - 14, oy = k.boy / 2 - 4.6; c.lineWidth = 0.3; c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + 10, oy); for (const d of [0, 5, 10]) { c.moveTo(ox + d, oy - 0.9); c.lineTo(ox + d, oy + 0.9); } c.stroke();
  const d = new THREE.CanvasTexture(t); d.colorSpace = THREE.SRGBColorSpace; d.anisotropy = 16; return d;
}

export interface Lamba { isik(p: number): void }
export interface Saat { yaz(metin: string): void }
export interface Fis { cek(u: number): void }

export function parcalariKur(k: KartTanimi): { kok: THREE.Group; lamba: Lamba; saat: Saat; fis: Fis } {
  const g = new THREE.Group();
  const siyah = M('#17191b', 0.55), metal = M('#cfd4dc', 0.28, 1), altin = M('#d9a94f', 0.3, 1), beyaz = M('#e9e7df', 0.6), bakir = M('#b8703c', 0.35, 1);
  const ek = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, ust: THREE.Object3D = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; ust.add(o); return o; };
  const sil = (r: number, h: number, r2 = r, d = 32) => new THREE.CylinderGeometry(r2, r, h, d).rotateX(Math.PI / 2);
  const kutu = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
  const tel = (n: THREE.Vector3[], r: number, m: THREE.Material, ust: THREE.Object3D = g) => ek(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(n, false, 'centripetal'), n.length * 8, r, 10), m, 0, 0, 0, ust);
  // Pedler: altın halka
  for (const [x, y, r] of k.pedler) ek(new THREE.RingGeometry(r * 0.45, r, 24), altin, x, y, 0.03).castShadow = false;
  // Güç girişi ve fiş
  ek(kutu(13, 10, 10), siyah, -104, 0, 5); ek(sil(3.4, 0.6).rotateZ(0).rotateY(Math.PI / 2), M('#050505', 0.9), -110.6, 0, 5);
  const fis = new THREE.Group(); { ek(sil(4.6, 15, 4.2).rotateY(Math.PI / 2), M('#22262b', 0.6), -119, 0, 5, fis); ek(sil(2.7, 9).rotateY(Math.PI / 2), metal, -108, 0, 5, fis); tel([V(-126, 0, 5), V(-134, 0, 5), V(-146, -6, 1), V(-164, -8, 0), V(-220, 10, 0)], 1.9, M('#22262b', 0.7), fis); } g.add(fis);
  // Köprü: dört diyot
  for (const [x, y] of [[-76, 11], [-76, 5], [-76, -5], [-76, -11]] as N[]) { ek(sil(1.35, 5.2).rotateY(Math.PI / 2), siyah, x, y, 1.9); ek(sil(1.38, 0.7).rotateY(Math.PI / 2), beyaz, x + 1.7, y, 1.9); tel([V(x - 6, y, 0), V(x - 6, y, 1.6), V(x - 5.4, y, 1.9), V(x + 5.4, y, 1.9), V(x + 6, y, 1.6), V(x + 6, y, 0)], 0.38, metal); }
  // R1 (10 kΩ: kahve, siyah, turuncu, altın)
  { const gv = ek(sil(1.15, 6).rotateY(Math.PI / 2), M('#d8c08f', 0.6), -64, -50, 1.7); for (const [i, r] of ['#6b3a1c', '#111', '#e07a1f', '#c9a44a'].entries()) ek(sil(1.19, 0.6).rotateY(Math.PI / 2), M(r, 0.6), -1.9 + i * 1.2, 0, 0, gv); tel([V(-70, -50, 0), V(-70, -50, 1.4), V(-69.4, -50, 1.7), V(-58.6, -50, 1.7), V(-58, -50, 1.4), V(-58, -50, 0)], 0.32, metal); }
  // LED, Ø5
  const ledMal = new THREE.MeshStandardMaterial({ color: '#7a1f12', roughness: 0.18, transparent: true, opacity: 0.86, emissive: '#ff4a1c', emissiveIntensity: 0 });
  ek(sil(2.5, 5.6), ledMal, -47.45, -50, 4.6); ek(new THREE.SphereGeometry(2.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), ledMal, -47.45, -50, 7.4); ek(sil(2.95, 1), ledMal, -47.45, -50, 1.9); for (const x of [-48.7, -46.2]) ek(kutu(0.5, 0.5, 1.6), metal, x, -50, 0.8);
  const nokta = new THREE.PointLight('#ff5a2a', 0, 90, 1.6); nokta.position.set(-47.45, -50, 9); g.add(nokta);
  const hc = document.createElement('canvas'); hc.width = hc.height = 128; { const c = hc.getContext('2d')!, r = c.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,190,150,1)'); r.addColorStop(0.18, 'rgba(255,90,40,.6)'); r.addColorStop(1, 'rgba(255,60,20,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); }
  const hale = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); hale.scale.setScalar(26); hale.position.set(-47.45, -50, 7.5); g.add(hale);
  // Regülatör (TO-220, ayakta)
  ek(kutu(10, 4.4, 9), siyah, -19.5, 1, 8.5); ek(kutu(10, 1.3, 15.6), metal, -19.5, 2.7, 11.8); ek(sil(1.8, 1.5).rotateX(Math.PI / 2), M('#0b1a13', 0.9), -19.5, 2.7, 16.6); for (const x of [-22, -19.5, -17]) ek(kutu(0.8, 0.5, 4.4), metal, x, 1, 2);
  // Alıcı çipi: 14 mm, dört yanda bacak
  const cip = (x: number, y: number, a: number, b: number, n: number, yanlar: number[], h = 1.4) => { ek(kutu(a, b, h), siyah, x, y, h / 2 + 0.25); ek(sil(0.55, 0.05), M('#3a3f44', 0.7), x - a / 2 + 1.3, y + b / 2 - 1.3, h + 0.27).castShadow = false; for (const s of yanlar) for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2), ad = ((s % 2 ? b : a) - 2.4) / Math.max(1, n - 1); const [px, py] = s === 0 ? [t * ad, b / 2 + 0.6] : s === 1 ? [a / 2 + 0.6, t * ad] : s === 2 ? [t * ad, -b / 2 - 0.6] : [-a / 2 - 0.6, t * ad]; ek(kutu(s % 2 ? 1.3 : 0.4, s % 2 ? 0.4 : 1.3, 0.18), metal, x + px, y + py, 0.14); } };
  cip(18, -8, 14, 14, 12, [0, 1, 2, 3]); cip(1, 44, 6, 5, 4, [1, 3], 1.5); cip(62, -46, 4, 5, 4, [1, 3], 1.5);
  ek(new THREE.CapsuleGeometry(1.7, 7, 6, 16).rotateZ(Math.PI / 2).scale(1, 1, 0.8), metal, 0, 34, 1.7); // saat kristali
  // Ekran
  const et = document.createElement('canvas'); et.width = 512; et.height = 224; const ek_ = et.getContext('2d')!, edoku = new THREE.CanvasTexture(et); edoku.colorSpace = THREE.SRGBColorSpace;
  ek(kutu(24, 12.5, 3), siyah, 25, 44, 1.5); ek(new THREE.PlaneGeometry(21, 9.2), new THREE.MeshStandardMaterial({ map: edoku, roughness: 0.35 }), 25, 44, 3.02).castShadow = false;
  // Ferrit çubuk ve bobin
  ek(sil(4, 62).rotateY(Math.PI / 2), M('#3a3733', 0.85), 76, 58, 6); ek(sil(4.7, 24).rotateY(Math.PI / 2), bakir, 72, 58, 6); for (let i = 0; i < 24; i++) ek(new THREE.TorusGeometry(4.7, 0.4, 6, 28).rotateY(Math.PI / 2), bakir, 60.5 + i, 58, 6); for (const x of [48, 104]) ek(kutu(2.4, 11, 9), beyaz, x, 58, 4.5);
  // Hoparlör Ø36
  ek(sil(18, 5), M('#2a2d31', 0.5, 0.5), 86, -51, 2.5); ek(new THREE.TorusGeometry(16, 1.6, 10, 60), M('#101112', 0.8), 86, -51, 5.2); ek(new THREE.CylinderGeometry(15, 5, 3, 48, 1, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1f2022', roughness: 0.95, side: THREE.DoubleSide }), 86, -51, 4); ek(new THREE.SphereGeometry(5.4, 32, 10, 0, 7, 0, 1.1).rotateX(Math.PI / 2), M('#3a3d40', 0.7), 86, -51, 0.6);
  let sonYazi = '';
  return {
    kok: g,
    lamba: { isik(p) { ledMal.emissiveIntensity = 3.4 * p; nokta.intensity = 2600 * p * p; hale.material.opacity = 0.95 * p; } },
    saat: { yaz(m) { if (m === sonYazi) return; sonYazi = m; ek_.fillStyle = '#a9b89a'; ek_.fillRect(0, 0, 512, 224); ek_.fillStyle = '#1b231c'; ek_.font = '600 150px "JetBrains Mono Variable", monospace'; ek_.textAlign = 'center'; ek_.textBaseline = 'middle'; ek_.fillText(m, 256, 120); edoku.needsUpdate = true; } },
    fis: { cek(u) { fis.position.set(-26 * u, -3 * u, 0); fis.rotation.z = 0.02 * u; } },
  };
}
