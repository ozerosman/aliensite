// Dalga sahnelerinin ortak 3B parçaları (v0.29.0): torna, silindir, ayak, lamba, tabla, ad etiketi.
import { THREE, etiket, type Sahne3B } from '../sahne3b';
import { arka, odaIsigi, pirinc, tabla } from './gorunum';
import { renk } from './optik';
import { kis } from '../tezgah/ortak';
export const css = (nm: number, op = 1) => { const [r, g, b] = renk(nm); return `rgba(${Math.round(50 + 205 * r)},${Math.round(50 + 205 * g)},${Math.round(50 + 205 * b)},${op})`; };
export const yokEt = (g: THREE.Object3D) => { g.traverse((n) => { const m = n as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); (n as unknown as { element?: HTMLElement }).element?.remove(); }); g.removeFromParent(); };
/** [yarıçap, x] profilini x ekseni etrafında döndürür */
export const torna = (p: [number, number][], dilim = 72) => { const g = new THREE.LatheGeometry(p.map(([r, x]) => new THREE.Vector2(Math.max(r, 1e-4), x)), dilim); g.rotateZ(-Math.PI / 2); return g; };
export const silindir = (r1: number, r2: number, boy: number, z: number, m: THREE.Material, dilim = 40) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, boy, dilim), m); s.rotation.x = Math.PI / 2; s.position.z = z; return s; };
export const kutu = (w: number, d: number, h: number, x: number, y: number, z: number, m: THREE.Material) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), m); k.position.set(x, y, z); return k; };
/** Çubuk, kelepçe, taban; `ust` elemanın alt kenarı, `masa` tablanın yüzü */
export function ayak(ust: number, masa: number, x = 0, y = 0) { const g = new THREE.Group(), boy = ust - masa; if (boy > 0.05) { g.add(silindir(0.26, 0.26, boy, masa + boy / 2, pirinc())); if (boy > 1) g.add(silindir(0.48, 0.48, 0.5, masa + Math.min(1.1, boy * 0.5), pirinc(true))); g.add(silindir(1.05, 1.15, 0.3, masa + 0.16, pirinc()), silindir(0.6, 0.75, 0.22, masa + 0.4, pirinc())); } g.position.set(x, y, 0); return g; }
/** Pirinç lamba; ağzı x = 0'da, ışık +x yönünde */
export function lamba(r: number) { const L = kis(r * 1.1, 2.6, 3.4), p: [number, number][] = [[r - 0.2, 0], [r, 0], [r, -0.5], [r - 0.14, -0.55], [r - 0.14, -L * 0.45]]; for (let i = 0; i < 4; i++) { const x = -L * 0.45 - i * 0.32; p.push([r, x - 0.04], [r, x - 0.18], [r - 0.14, x - 0.22]); } p.push([r - 0.14, -L], [r * 0.6, -L - 0.25], [0, -L - 0.25]); const m = pirinc(); m.side = THREE.DoubleSide; const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CircleGeometry(r - 0.2, 40), new THREE.MeshBasicMaterial({ color: '#0a0c14', side: THREE.DoubleSide })); a.rotation.y = Math.PI / 2; a.position.x = -0.06; g.add(new THREE.Mesh(torna(p), m), a); return g; }
/** Arka plan, oda ışığı ve pirinç kenarlı tabla; dönen işlev bırakır */
export function ortam(S: Sahne3B, g: THREE.Group, w: number, h: number, z: number, x = 0, y = 0, adim = 2.5) {
  const oda = odaIsigi(S.renderer, S.sahne), a = arka(), t = tabla(); S.sahne.background = a; const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1), new THREE.MeshBasicMaterial({ map: t })); m.position.set(x, y, z - 0.5); g.add(m);
  for (const [cw, ch, cx, cy] of [[w + 0.8, 0.4, 0, -h / 2 - 0.2], [w + 0.8, 0.4, 0, h / 2 + 0.2], [0.4, h, -w / 2 - 0.2, 0], [0.4, h, w / 2 + 0.2, 0]]) g.add(kutu(cw, ch, 1.15, x + cx, y + cy, z - 0.5, pirinc(true)));
  const nx = Math.floor(w / adim / 2), ny = Math.floor(h / adim / 2), d = new THREE.InstancedMesh(new THREE.CircleGeometry(0.14, 12), new THREE.MeshBasicMaterial({ color: '#02030a' }), (2 * nx + 1) * (2 * ny + 1)), q = new THREE.Matrix4(); let i = 0; for (let a = -nx; a <= nx; a++) for (let b = -ny; b <= ny; b++) d.setMatrixAt(i++, q.makeTranslation(x + a * adim, y + b * adim, z + 0.02)); d.frustumCulled = false; g.add(d);
  return () => { oda(); a.dispose(); t.dispose(); };
}
/** Tabanın önünde pirinç renkli ad, altında küçük ölçü */
export function adEtiketi(ad: string, olcu: string, x: number, y: number, z: number, renkKodu = '#e9b659') { const t = etiket(ad.toLocaleUpperCase('tr'), [x, y, z], { duz: true, renk: renkKodu, boyut: 0.68 }); t.center.set(0.5, 0); t.element.classList.add('ot-ad'); if (olcu) { const s = document.createElement('small'); s.textContent = olcu; t.element.append(s); } return t; }
/** Hedefi ve yarı genişliği verilen sahneyi `yon`dan bakarak kadraja alır */
export function kadraj(S: Sahne3B, yon: [number, number, number], hedef: [number, number, number], en: number, boy: number, sure?: number) { const k = S.kamera, tg = Math.tan((k.fov * Math.PI) / 360), d = Math.max(en / (tg * k.aspect), boy / tg), l = Math.hypot(...yon); S.kameraGit([hedef[0] + (yon[0] / l) * d, hedef[1] + (yon[1] / l) * d, hedef[2] + (yon[2] / l) * d], hedef, sure); }
