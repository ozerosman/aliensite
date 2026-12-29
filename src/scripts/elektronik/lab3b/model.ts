// 3B MASANIN PARÇALARI (v0.83.0). Birim: delik aralığı (2,54 mm). y = 0 tahtanın üstü. Gövdeler gerçek ölçüye yakın; 9 V pil kaynağın önünde yatar.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, dokuYazi, direnc as direncG, grup, led as ledG, pil9 } from '../tezgah3b/kit';
import { cipBul } from '../led-fizik.ts';
import { adP, degerYaz, seramikKod, type Parca } from '../lab/devre.ts';
import { IKINCI, SATIR_U, TAM, ayir, boyKolon, tumDelikler, type Boy } from '../lab/kart.ts';
import type { RafHal } from '../lab/raf-durum.ts';
import { bacakHarf, bjt, isikLx, isikYaz, mos, sicaklikC } from '../lab/yari-iletken.ts';

export const MASA_Y = -3.4;
export const std = (c: THREE.ColorRepresentation, r = 0.5, m = 0, ek: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...ek });
export const ag = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m as THREE.Material); o.position.set(x, y, z); return o; };
const sil = (r: number, h: number, m: THREE.Material, r2 = r, n = 40) => ag(new THREE.CylinderGeometry(r2, r, h, n), m);
const YAZI = '"Space Grotesk Variable", Inter, sans-serif';
/** İkinci tahta birincinin önünde, aradaki boşluk 0,4 delik */
export const TAHTA_Z = 22.6;
/** Deliğin yeri. 1. sütun her boyda aynı yerde (x = −14,5); tahta sağa uzar. */
export const delikYeri = (d: string) => { const a = ayir(d)!, t = a.c > IKINCI; return V((t ? a.c - IKINCI : a.c) - 15.5, 0, SATIR_U[a.k] - 10.5 + (t ? TAHTA_Z : 0)); };
/** Tahtaların kapladığı yer */
export const tahtaKutu = (boy?: Boy) => ({ x0: -16.7, x1: boyKolon(boy) - 13.3, z0: -10.5, z1: 11.7 + (boy === 'cift' ? TAHTA_Z : 0) });

// ---------------------------------------------------------------- tahta
export function tahtalar(boy?: Boy) {
  const a = tahta(tumDelikler(boy === 'cift' ? 'tam' : boy), boyKolon(boy)), g = grup(a); if (boy === 'cift') { const b = a.clone(); b.position.z = TAHTA_Z; g.add(b); } return g;
}
function tahta(delikler: string[], N: number) {
  const g = new THREE.Group(), W = N + 3.36, ox = (N - 30) / 2, z0 = -10.5, z1 = 11.7, plastik = std('#e6dcc2', 0.62), ust = (a: number, b: number) => {
    const y = ag(new THREE.PlaneGeometry(W, b - a), std('#ffffff', 0.66, 0, { map: d.t }), ox, 0.004, (a + b) / 2), uv = y.geometry.attributes.uv; y.rotation.x = -Math.PI / 2;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (a + (1 - uv.getY(i)) * (b - a) - z0) / (z1 - z0)); return y; };
  const d = dokuYazi(W, z1 - z0, (x, w, h) => {
    const b = w / W, X = (q: number) => (q - ox + W / 2) * b, Z = (q: number) => (q - z0) * b; x.fillStyle = '#e9dfc6'; x.fillRect(0, 0, w, h);
    for (const [u, r, s] of [[0.9, '#d2433a', '+'], [3.3, '#3b74cf', '−'], [18.7, '#d2433a', '+'], [21.1, '#3b74cf', '−']] as const) { x.strokeStyle = x.fillStyle = r; x.lineWidth = 0.1 * b; x.beginPath(); x.moveTo(X(-14.8), Z(u - 10.5)); x.lineTo(X(N - 16.1), Z(u - 10.5)); x.stroke(); x.font = `700 ${0.95 * b}px ${YAZI}`; x.fillText(s, X(-15.6), Z(u - 10.5)); x.fillText(s, X(N - 15.3), Z(u - 10.5)); }
    x.fillStyle = '#827b66'; x.font = `600 ${0.62 * b}px ${YAZI}`; for (let c = 0; c <= N; c += 5) for (const u of [4.1, 16.95]) x.fillText(String(c || 1), X((c || 1) - 15.5), Z(u - 10.5));
    for (const k of 'abcdefghij') for (const q of [-15.5, N - 14.5]) x.fillText(k, X(q), Z(SATIR_U[k] - 10.5));
  }, N === TAM ? 84 : 110);
  // iki yarı ve ortadaki oluk
  for (const [a, b] of [[z0, -0.62], [0.62, z1]]) { const k = ag(new RoundedBoxGeometry(W, 3.2, b - a, 3, 0.16), plastik, ox, -1.6, (a + b) / 2); g.add(k, ust(a + 0.12, b - 0.12)); }
  g.add(ag(new THREE.BoxGeometry(W - 0.1, 2.1, 1.6), std('#cfc6ae', 0.8), ox, -2.2, 0));
  const n = delikler.length, dis = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.46, 0.46), std('#c9c0a8', 0.9), n), ic = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ color: '#1d1b17' }), n), m = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  delikler.forEach((h, i) => { const p = delikYeri(h); dis.setMatrixAt(i, m.setPosition(p.x, 0.009, p.z)); ic.setMatrixAt(i, m.setPosition(p.x, 0.014, p.z)); }); dis.frustumCulled = ic.frustumCulled = false; g.add(dis, ic); dis.receiveShadow = ic.receiveShadow = true;
  g.traverse((o) => { o.receiveShadow = true; }); return g;
}

// ---------------------------------------------------------------- parçalar
const celik = () => std('#c9cdd2', 0.32, 1);
/** Delikten çıkıp gövdeye giden bacak */
function ayak(a: THREE.Vector3, h: THREE.Vector3, m: THREE.Material) {
  const y = h.y, k = V(a.x, Math.max(0.1, y - 0.35), a.z), k2 = V(a.x, y, a.z).lerp(h, Math.min(0.5, 0.35 / Math.max(0.36, Math.hypot(h.x - a.x, h.z - a.z)))), yol = new THREE.CurvePath<THREE.Vector3>();
  yol.add(new THREE.LineCurve3(V(a.x, -0.8, a.z), k)); yol.add(new THREE.QuadraticBezierCurve3(k, V(a.x, y, a.z), k2)); yol.add(new THREE.LineCurve3(k2, h)); return ag(new THREE.TubeGeometry(yol as unknown as THREE.Curve<THREE.Vector3>, 24, 0.1, 8), m);
}
export function yazi(s: string, x: number, z: number, renk = '#26343a', boy = 0.95, zemin = true) {
  const en = Math.max(boy, s.length * boy * 0.56 + 0.4), d = dokuYazi(en, boy, (q, w, h) => { if (zemin) { q.fillStyle = '#e9dfc6'; q.beginPath(); q.roundRect(0, 0, w, h, h * 0.25); q.fill(); } q.fillStyle = renk; q.font = `700 ${h * 0.74}px ${YAZI}`; q.fillText(s, w / 2, h * 0.54, w * 0.96); }, 90);
  const o = ag(new THREE.PlaneGeometry(en, boy), zemin ? std('#ffffff', 0.66, 0, { map: d.t, transparent: true, depthWrite: false }) : new THREE.MeshBasicMaterial({ map: d.t, transparent: true, toneMapped: false, depthWrite: false }), x, 0.03, z); o.rotation.x = -Math.PI / 2; o.renderOrder = 1; o.userData.yazi = true; return o;
}
export interface Model { g: THREE.Group; /** Değişen hâller: parlaklık 0…1, basılı, sürgü */ hal: (p: Parca, parlak: number, x?: RafHal) => void; /** motor: rotoru çevirir (radyan) */ don?: (a: number) => void; isik?: { yer: THREE.Vector3; renk: string } }
export const anahtar = (p: Parca, sag = 0) => [p.tur === 'MOT' ? sag : '', p.tur, p.renk, p.deger, p.bacak.join(), p.yanik ? 1 : 0].join('|');

/** Her pil bir öncekinin önünde */
export const pilZ = (p: Parca) => 17.5 + 8.5 * ((Number(p.id.replace(/\D+/g, '')) || 1) - 1);
/** sag: tahtanın sağında motorun duracağı yer (x) */
export function model(p: Parca, sag = 25): Model {
  const b = p.bacak.map(delikYeri), a = b[0], z = b[b.length - 1], o = a.clone().add(z).multiplyScalar(0.5), aci = Math.atan2(-(z.z - a.z), z.x - a.x), u = z.clone().sub(a).normalize(), g = new THREE.Group(), m = celik(), govde = new THREE.Group(); govde.position.copy(o); govde.rotation.y = aci; g.add(govde);
  const uc = (k: number, y: number) => o.clone().addScaledVector(u, k).setY(y), onde = Math.max(a.z, z.z); let don: Model['don'], hal: Model['hal'] = () => {}, isik: Model['isik'], et = '';
  const yatik = (r: number, yar: number) => { const s = Math.min(yar - 0.15, a.distanceTo(z) / 2 - 0.05); g.add(ayak(a, uc(-s, r), m), ayak(z, uc(s, r), m)); };
  switch (p.tur) {
    case 'R': { const d = direncG(p.deger, 0.86); d.remove(d.children[0]); d.position.y = 0.55; govde.add(d); yatik(0.55, 1.2); et = degerYaz(p.deger, 'Ω'); break; }
    case 'L': {
      const n = 13, q: THREE.Vector3[] = []; for (let i = 0; i <= n * 14; i++) { const t = (i / 14) * 2 * Math.PI; q.push(V(-1 + (2 * i) / (n * 14), 0.62 + 0.5 * Math.cos(t), 0.5 * Math.sin(t))); }
      const c = sil(0.42, 2.8, std('#33363b', 0.6)); c.rotation.z = Math.PI / 2; c.position.y = 0.62; govde.add(c, ag(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), n * 18, 0.085, 8), std('#c8743a', 0.3, 1))); yatik(0.62, 1.4); et = degerYaz(p.deger, 'H'); break;
    }
    case 'D': {
      const cam = p.renk !== '1N4007', r = cam ? 0.36 : 0.52, L = cam ? 1.6 : 2, c = sil(r, L, cam ? new THREE.MeshPhysicalMaterial({ color: '#d9803a', roughness: 0.12, transparent: true, opacity: 0.85, clearcoat: 1 }) : std('#1c1d20', 0.42)), k = sil(r + 0.012, 0.28, std(cam ? '#17130f' : '#d3d6da', 0.4)); for (const [q, x] of [[c, 0], [k, L / 2 - 0.38]] as const) { q.rotation.z = Math.PI / 2; q.position.set(x, 0.55, 0); } govde.add(c, k); yatik(0.55, L / 2); et = p.renk ?? '1N4148'; break;
    }
    case 'C': {
      const c = ag(new THREE.SphereGeometry(1, 40, 24), std('#d98f2b', 0.42), 0, 1.75, 0); c.scale.set(1.05, 1.05, 0.34); govde.add(c); for (const s of [-1, 1]) { const y = yazi(p.renk ?? seramikKod(p.deger), 0, 0, '#4f3204', 0.7, false); y.rotation.set(0, s > 0 ? 0 : Math.PI, 0); y.position.set(0, 1.75, 0.36 * s); govde.add(y); } const s = Math.min(0.5, a.distanceTo(z) / 2); g.add(ayak(a, uc(-s, 0.9), m), ayak(z, uc(s, 0.9), m)); et = degerYaz(p.deger, 'F'); break;
    }
    case 'CE': {
      const c = sil(1, 4.1, std('#1f3f7c', 0.4)), s = ag(new THREE.CylinderGeometry(1.012, 1.012, 4.1, 24, 1, true, Math.PI / 2 - 0.5, 1), std('#d5dcea', 0.5)), t = sil(0.94, 0.06, celik()), e = ag(new THREE.PlaneGeometry(0.5, 0.14), std('#26324a', 0.5), 1.03, 3, 0); c.position.y = s.position.y = 2.4; t.position.y = 4.46; e.rotation.y = Math.PI / 2; govde.add(c, s, t, e);
      const q = Math.min(0.45, a.distanceTo(z) / 2); g.add(ayak(a, uc(-q, 0.4), m), ayak(z, uc(q, 0.4), m)); et = degerYaz(p.deger, 'F'); break;
    }
    case 'LED': {
      const c = cipBul(p.renk ?? 'kirmizi'), l = ledG(c.renk, 3.9); l.g.rotation.y = Math.PI; for (const i of [1, 2]) { l.g.children[i].scale.y = 0.5; l.g.children[i].position.y = 0.46; } govde.add(l.g); if (p.yanik) l.boz(true); g.add(ayak(a, uc(-0.39, 0.9), m), ayak(z, uc(0.39, 0.9), m)); isik = { yer: o.clone().setY(3.4), renk: c.renk }; hal = (q, k) => { if (!q.yanik) l.yak(c.gorunur ? k : 0); }; break;
    }
    case 'BTN': {
      govde.rotation.y = 0; govde.add(ag(new RoundedBoxGeometry(2.4, 1.3, 2.6, 2, 0.12), std('#26292e', 0.45), 0, 0.72, 0), ag(new THREE.BoxGeometry(2.2, 0.08, 2.4), celik(), 0, 1.38, 0)); const kal = p.renk === 'kal', k = kal ? ag(new RoundedBoxGeometry(1.5, 0.9, 1.5, 2, 0.12), std('#2f74c9', 0.35)) : sil(0.72, 0.9, std(p.renk === 'nk' ? '#e8e4d8' : '#d0392e', 0.35)); k.position.y = 1.75; govde.add(k); et = kal ? 'kilitli' : p.renk === 'nk' ? 'basınca keser' : ''; g.add(ayak(a, V(a.x, 0.3, a.z), m), ayak(z, V(z.x, 0.3, z.z), m)); hal = (q) => { k.position.y = q.basili ? 1.42 : 1.75; }; break;
    }
    case 'POT': {
      govde.add(ag(new RoundedBoxGeometry(3.7, 1.9, 3.5, 2, 0.12), std('#2a62b4', 0.42), 0, 1.1, 0)); const v = sil(1, 0.24, std('#d8b45c', 0.3, 1)), c = ag(new THREE.BoxGeometry(1.7, 0.1, 0.26), std('#3a2f10', 0.7), 0, 0.12, 0); v.position.y = 2.12; v.add(c); govde.add(v); b.forEach((q) => g.add(ayak(q, V(q.x, 0.25, q.z), m))); hal = (q) => { v.rotation.y = -((-135 + 270 * (q.poz ?? 0.5)) * Math.PI) / 180; }; et = degerYaz(p.deger, 'Ω'); break;
    }
    case 'SW': { // sürgü hangi yandaysa ortak bacak o yandakine bağlı
      govde.add(ag(new RoundedBoxGeometry(3.4, 1.5, 1.6, 2, 0.08), celik(), 0, 0.95, 0), ag(new THREE.BoxGeometry(1.9, 0.06, 0.75), std('#17181b', 0.7), 0, 1.71, 0)); const k = ag(new RoundedBoxGeometry(0.85, 1, 0.62, 2, 0.08), std('#1c1d20', 0.4), 0, 2.1, 0); govde.add(k); b.forEach((q) => g.add(ayak(q, V(q.x, 0.22, q.z), m))); hal = (q) => { k.position.x = q.poz ? 0.5 : -0.5; }; break;
    }
    case 'LDR': {
      const t = dokuYazi(2, 2, (x, w) => { x.fillStyle = '#e6c79c'; x.fillRect(0, 0, w, w); x.strokeStyle = '#b03c2a'; x.lineWidth = w * 0.075; x.lineJoin = 'round'; x.beginPath(); for (let i = 0; i < 5; i++) { const y = w * (0.24 + 0.13 * i), l = i % 2; x[i ? 'lineTo' : 'moveTo'](w * (l ? 0.78 : 0.22), y); x.lineTo(w * (l ? 0.22 : 0.78), y); } x.stroke(); }, 120), c = ag(new THREE.CylinderGeometry(1, 1, 0.7, 40), [std('#e0c49a', 0.5), std('#fff', 0.35, 0, { map: t.t }), std('#d6b98c', 0.6)], 0, 1.7, 0); govde.add(c); const s = Math.min(0.5, a.distanceTo(z) / 2); g.add(ayak(a, uc(-s, 1.4), m), ayak(z, uc(s, 1.4), m)); et = 'LDR'; break;
    }
    case 'NTC': { const c = ag(new THREE.SphereGeometry(0.62, 32, 20), std('#17181b', 0.3), 0, 1.9, 0); c.scale.set(1, 1.15, 0.75); govde.add(c); g.add(ayak(a, uc(-0.25, 1.5), m), ayak(z, uc(0.25, 1.5), m)); et = 'NTC'; break; }
    case 'Q': case 'M': {
      const s = new THREE.Shape(); s.absarc(0, 0, 0.93, -0.42, Math.PI + 0.42, false); s.closePath(); const k = ag(new THREE.ExtrudeGeometry(s, { depth: 1.75, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 32 }), std(p.tur === 'Q' ? '#1b1c1f' : '#1d2730', 0.42), 0, 1.5, 0); k.rotation.x = -Math.PI / 2; const ad = p.tur === 'Q' ? bjt(p).ad : mos(p).ad, y = yazi(ad, 0, 0, '#d9dcd2', 0.62, false); y.rotation.set(0, 0, 0); y.scale.setScalar(Math.min(1, 1.55 / (ad.length * 0.62 * 0.56 + 0.4))); y.position.set(0, 2.4, 0.44); govde.add(k, y);
      const t = Math.cos(aci) >= 0 ? 1 : -1; b.forEach((q, i) => { g.add(ayak(q, V(o.x + (q.x - o.x) * 0.55, 1.5, o.z + 0.05 * t), m)); g.add(yazi(bacakHarf(p.tur)[i], q.x, q.z + 1.02 * t, '#1c3d8f', 0.95)); }); break;
    }
    case 'Z': { const c = sil(0.52, 2, std('#1c1d20', 0.42)), k = sil(0.532, 0.28, std('#d3d6da', 0.4)); for (const [q, x] of [[c, 0], [k, 0.62]] as const) { q.rotation.z = Math.PI / 2; q.position.set(x, 0.55, 0); } govde.add(c, k); yatik(0.55, 1); et = 'Zener 5,1 V'; break; }
    case 'BZ': {
      const ak = p.renk !== 'pasif', c = sil(2.3, 3.4, std('#15161a', 0.45), 2.3, 56), h = sil(0.42, 0.06, std('#000', 0.9)); c.position.y = 2; h.position.y = 3.72; govde.add(c, h, ag(new THREE.TorusGeometry(2.05, 0.09, 10, 56).rotateX(Math.PI / 2), std('#2a2c31', 0.5), 0, 3.7, 0)); const art = yazi('+', 0, 0, '#e9e4d4', 1.1, false); art.position.set(-1.35, 3.74, 0); govde.add(art); const y = yazi(ak ? 'aktif 5 V' : 'pasif', 0, 0, '#cfd2cb', 0.62, false); y.position.set(0, 3.74, 1.2); govde.add(y); g.add(ayak(a, V(a.x, 0.35, a.z), m), ayak(z, V(z.x, 0.35, z.z), m)); break;
    }
    case 'NE': {
      const cx = (b[0].x + b[3].x) / 2, cz = (b[0].z + b[7].z) / 2; govde.position.set(cx, 0, cz); govde.rotation.y = 0; govde.add(ag(new RoundedBoxGeometry(3.85, 1.3, 2.5, 3, 0.12), std('#17181b', 0.5), 0, 1.25, 0)); const ct = sil(0.28, 0.05, std('#0a0b0c', 0.8)); ct.position.set(-1.9, 1.9, 0); govde.add(ct); const nk = sil(0.14, 0.04, std('#0a0b0c', 0.8)); nk.position.set(-1.45, 1.91, 0.82); govde.add(nk); const y = yazi('NE555', 0, 0, '#d9dcd2', 0.95, false); y.position.set(0.15, 1.92, 0); govde.add(y);
      b.forEach((q, i) => { const t = Math.sign(q.z - cz), l = std('#c9cdd2', 0.32, 1); g.add(ag(new THREE.BoxGeometry(0.46, 0.12, 0.42), l, q.x, 1.1, cz + t * 1.38), ag(new THREE.BoxGeometry(0.4, 1.1, 0.12), l, q.x, 0.6, q.z), ag(new THREE.BoxGeometry(0.2, 0.9, 0.12), l, q.x, -0.2, q.z)); const n = yazi(String(i + 1), q.x, q.z + t * 0.52, '#1c3d8f', 0.5); n.position.y = 0.05; g.add(n); }); break;
    }
    case 'ROL': { // saydam kapak: bobin çekince armatür NC'den NO'ya geçiyor
      const cx = (b[0].x + b[3].x) / 2, cz = (b[0].z + b[1].z) / 2; govde.position.set(cx, 0, cz); govde.rotation.y = 0; const kap = ag(new RoundedBoxGeometry(7.5, 5.8, 6.1, 3, 0.2), new THREE.MeshPhysicalMaterial({ color: '#2f6fc4', transparent: true, opacity: 0.32, roughness: 0.12, clearcoat: 1, depthWrite: false }), 0, 3.4, 0), tb = ag(new RoundedBoxGeometry(7.5, 0.6, 6.1, 2, 0.15), std('#1d4f96', 0.5), 0, 0.5, 0); kap.renderOrder = 3; kap.userData.golgesiz = true;
      const bob = sil(1.35, 2.9, std('#b8652c', 0.35, 0.8)), f1 = sil(1.65, 0.25, std('#e7e2d2', 0.6)), f2 = f1.clone(), dem = sil(0.5, 3.5, celik()); bob.position.set(-1.7, 2.6, 0); f1.position.set(-1.7, 1.05, 0); f2.position.set(-1.7, 4.15, 0); dem.position.set(-1.7, 2.75, 0); const arm = new THREE.Group(); arm.position.set(-3.3, 4.8, 0); arm.add(ag(new THREE.BoxGeometry(5.9, 0.16, 1.7), celik(), 2.95, 0, 0), ag(new THREE.SphereGeometry(0.26, 18, 12), std('#d8b45c', 0.3, 1), 5.6, 0, 0));
      const dir = std('#c98b52', 0.35, 1); for (const [yk, zz] of [[5.28, -1], [4.12, 1]] as const) govde.add(ag(new THREE.BoxGeometry(1.1, 0.1, 0.9), dir, 2.5, yk, 0), ag(new THREE.BoxGeometry(0.12, yk - 0.7, 0.5), dir, 3.02, (yk + 0.7) / 2, zz * 0.9), ag(new THREE.BoxGeometry(0.12, 0.1, 1.2), dir, 3.02, yk, zz * 0.5)); govde.add(tb, bob, f1, f2, dem, arm, kap); const y = yazi('5 V röle', 0, 0, '#eaf2ff', 0.85, false); y.position.set(0.2, 6.33, 1.9); y.renderOrder = 4; govde.add(y);
      b.forEach((q, i) => { g.add(ayak(q, V(q.x, 0.3, q.z), m)); g.add(yazi(['bobin', 'bobin', 'COM', 'NO', 'NC'][i], q.x, cz + Math.sign(q.z - cz) * 3.95, '#1c3d8f', 0.62)); }); const yer = (c: boolean) => { arm.rotation.z = c ? -0.075 : 0.035; }; yer(false); hal = (_p, _k, x) => yer(!!x?.cekili); break;
    }
    case 'MOT': { // tahtanın sağında durur; pervane yalnız dönüşü göstersin diye
      const no = Number(p.id.replace(/\D+/g, '')) || 1, X = sag, Y = MASA_Y + 6.4, Z = -4 + 14 * (no - 1), mt = std('#b9bdc2', 0.28, 0.9); const go = sil(4, 8.4, mt, 4, 56); go.rotation.x = Math.PI / 2; go.position.set(X, Y, Z); const on = sil(1.1, 0.8, mt); on.rotation.x = Math.PI / 2; on.position.set(X, Y, Z + 4.5); const ark = sil(3.9, 0.8, std('#e8e4d6', 0.6)); ark.rotation.x = Math.PI / 2; ark.position.set(X, Y, Z - 4.4);
      const rot = new THREE.Group(); rot.position.set(X, Y, Z + 5.8); const mil = sil(0.32, 2.4, celik()); mil.rotation.x = Math.PI / 2; const gb = sil(0.8, 0.9, std('#e6e2d6', 0.5)); gb.rotation.x = Math.PI / 2; gb.position.z = 0.5; rot.add(mil, gb); for (let i = 0; i < 3; i++) { const s = new THREE.Shape(); s.moveTo(0.3, 0.5); s.quadraticCurveTo(1.9, 2.4, 1.1, 5.4); s.quadraticCurveTo(0, 6, -0.7, 5.2); s.quadraticCurveTo(-1, 2.4, -0.4, 0.5); const k = ag(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false, curveSegments: 18 }), std(i ? '#e9e5d9' : '#e0702a', 0.5), 0, 0, 0.4), h = new THREE.Group(); k.rotation.y = 0.32; h.add(k); h.rotation.z = (i * 2 * Math.PI) / 3; rot.add(h); }
      g.add(go, on, ark, rot, ag(new RoundedBoxGeometry(5, 3.2, 6.4, 2, 0.2), std('#2a2d33', 0.6), X, MASA_Y + 1.6, Z), ag(new RoundedBoxGeometry(9, 0.6, 8.4, 2, 0.2), std('#33373e', 0.6), X, MASA_Y + 0.3, Z)); const y = yazi('3 V motor', 0, 0, '#2b2f34', 1.2, false); y.position.set(X, Y + 4.03, Z); g.add(y);
      for (const [q, zz, r] of [[a, -1.2, '#c0392f'], [z, 1.2, '#24272c']] as const) { const t = V(X - 1.6, Y + zz * 0.9, Z - 4.9), y2 = V(q.x, 0.9, q.z), u2 = Math.min(5, 2.2 + 0.08 * t.distanceTo(y2)); g.add(ag(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([t, t.clone().add(V(-1.4, 0.2, -1.2)), V(X - 5.4, u2, Z - 5), V(t.x + (q.x - t.x) * 0.6, u2, t.z + (q.z - t.z) * 0.6), V(q.x + 0.6, 2, q.z), y2, V(q.x, -0.5, q.z)], false, 'centripetal'), 80, 0.17, 10), std(r, 0.45))); } don = (k) => { rot.rotation.z -= k; }; break;
    }
    case 'PIL': {
      const k = pil9(); k.g.scale.setScalar(3.96); const pz = pilZ(p); k.g.position.set(-27, MASA_Y, pz); g.add(k.g); for (const [q, zz, r] of [[a, -0.65, '#c0392f'], [z, 0.65, '#24272c']] as const) { const t = V(-27 + 2.75 * 3.96, MASA_Y + 0.9 * 3.96, pz + zz * 3.96), y = V(q.x, 0.9, q.z), u = Math.min(4.2, 1.6 + 0.12 * t.distanceTo(y)); g.add(ag(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([t, t.clone().add(V(2, 0.4, 0)), V(t.x + (q.x - t.x) * 0.4, u, t.z + (q.z - t.z) * 0.4), V(t.x + (q.x - t.x) * 0.8, u, t.z + (q.z - t.z) * 0.8), y, V(q.x, -0.5, q.z)], false, 'centripetal'), 70, 0.17, 10), std(r, 0.45))); } et = `${String(p.deger).replace('.', ',')} V`; break;
    }
  }
  if (et && p.tur !== 'PIL' && p.tur !== 'BTN' && Math.abs(u.x) < 0.3) g.add(yazi(et, o.x + 1.35 + et.length * 0.27, o.z)); // dikey parçanın yazısı yanına: rayı kapatmasın
  else if (et && p.tur !== 'PIL') g.add(yazi(et, o.x, onde + (p.tur === 'POT' ? 2.35 : p.tur === 'BTN' ? 0.9 : p.tur === 'R' || p.tur === 'L' || p.tur === 'D' || p.tur === 'Z' ? 1.1 : 1.45)));
  g.traverse((q) => { if ((q as THREE.Mesh).isMesh && !q.userData.yazi && !q.userData.golgesiz) { q.castShadow = true; q.receiveShadow = true; } });
  return { g, hal, isik, don };
}
/** Üstüne gelince çıkan kısa bilgi */
export const kisaBilgi = (p: Parca) => `${adP(p)}${p.tur === 'LDR' ? ' · ' + isikYaz(isikLx(p.poz)) : p.tur === 'NTC' ? ` · ${Math.round(sicaklikC(p.poz))} °C` : p.tur === 'POT' ? ` · %${Math.round((p.poz ?? 0.5) * 100)}` : ''}`;

// ---------------------------------------------------------------- tel
export const TEL_RENK: Record<string, string> = { kirmizi: '#d23a31', siyah: '#2b2f34', yesil: '#2fa257', mavi: '#2f7fd2', sari: '#e6b912', beyaz: '#e9e8e0', turuncu: '#e67c17' };
/** İnce atlama kablosu: delikten dik çıkar, yay yapar, dik iner. disA/disB: uç masadaki bir jakta */
export function telEgrisi(a: THREE.Vector3, b: THREE.Vector3, disA = false, disB = false, alcak = false) {
  const L = a.distanceTo(b), h = alcak ? 1.9 : Math.max(a.y, b.y) + Math.min(4.6, 1 + 0.2 * L), n: THREE.Vector3[] = [];
  if (disA) n.push(a.clone(), a.clone().add(V(0.4, 0, 1.6))); else n.push(V(a.x, -0.6, a.z), V(a.x, 0.9, a.z));
  const p = n[n.length - 1], q = disB ? b.clone().add(V(0.4, 0, 1.6)) : V(b.x, 0.9, b.z); const yuk = Math.abs(a.y - b.y) > 3 && !alcak; for (const t of [0.3, 0.7]) n.push(V(p.x + (q.x - p.x) * t, yuk ? a.y + (b.y - a.y) * t + 2.6 : h, p.z + (q.z - p.z) * t)); n.push(q); n.push(disB ? b.clone() : V(b.x, -0.6, b.z));
  return new THREE.CatmullRomCurve3(n, false, 'centripetal');
}

// ---------------------------------------------------------------- güç kaynağı (masaya sığsın diye küçültülmüş)
export function kaynakModeli() {
  const g = new THREE.Group(), X = -28, Z = 1, W = 15, H = 10.5, D = 8, on = Z + D / 2, y0 = MASA_Y; let sv = 9, si = 0, ac = true, cc = false, lim = 0.2;
  g.add(ag(new RoundedBoxGeometry(W, H, D, 3, 0.35), std('#59626b', 0.5), X, y0 + H / 2 + 0.3, Z), ag(new RoundedBoxGeometry(W - 0.8, H - 0.8, 0.3, 2, 0.12), std('#2b3036', 0.5), X, y0 + H / 2 + 0.3, on)); for (const x of [-5.5, 5.5]) g.add(ag(new THREE.BoxGeometry(1.4, 0.4, D - 2), std('#17181b', 0.8), X + x, y0 + 0.15, Z));
  const s = (v: number, n: number) => v.toFixed(n).replace('.', ','), e = dokuYazi(8.4, 3.5, (x, w, h) => { x.fillStyle = '#07130f'; x.fillRect(0, 0, w, h); x.textAlign = 'right'; x.font = `600 ${h * 0.38}px "JetBrains Mono", ui-monospace, monospace`; x.fillStyle = ac ? '#ff7a5c' : '#4a2a24'; x.fillText(ac ? `${s(sv, 2)} V` : '-- V', w * 0.96, h * 0.25); x.fillStyle = ac ? '#7fe0b4' : '#24443a'; x.fillText(ac ? si < 1 ? `${s(si * 1000, 1)} mA` : `${s(si, 2)} A` : '-- mA', w * 0.96, h * 0.63); x.textAlign = 'left'; x.font = `600 ${h * 0.13}px ${YAZI}`; x.fillStyle = cc ? '#ffc83d' : '#5f8f7c'; x.fillText(ac ? (cc ? 'SINIRDA' : 'SABİT V') : 'KAPALI', w * 0.03, h * 0.92); }, 70);
  const ek = ag(new THREE.PlaneGeometry(8.4, 3.5), new THREE.MeshBasicMaterial({ map: e.t, toneMapped: false }), X - 2.2, y0 + 8.3, on + 0.17); g.add(ek);
  const etk = (t: string, x: number, y: number, r = '#d9dcd6', b = 0.8) => { const q = yazi(t, 0, 0, r, b, false); q.rotation.set(0, 0, 0); q.position.set(x, y, on + 0.18); g.add(q); };
  const dug = (x: number, ad: string) => { const k = new THREE.Group(), c = sil(1.05, 1, std('#14161a', 0.4), 0.95); c.rotation.x = Math.PI / 2; k.add(c, ag(new THREE.BoxGeometry(0.16, 0.8, 0.1), std('#f0ede2', 0.4), 0, 0.5, 0.52)); k.position.set(x, y0 + 3.5, on + 0.62); g.add(k); etk(ad, x, y0 + 5.55); return k; };
  const kv = dug(X - 5, 'gerilim'), ki = dug(X - 1.4, 'sınır'), an = ag(new RoundedBoxGeometry(1.9, 1.1, 0.5, 2, 0.12), std('#2f8f5a', 0.4, 0, { emissive: '#2fd07f', emissiveIntensity: 0.7 }), X + 5, y0 + 8.3, on + 0.3); g.add(an);
  const jak: Record<string, THREE.Vector3> = {}, jg: Record<string, THREE.Object3D> = {}; for (const [j, x, r, t] of [['ps+', X + 3, '#c9362c', '+'], ['ps-', X + 5.6, '#202327', '−']] as const) { const q = new THREE.Group(), c = sil(0.62, 1.1, std(r, 0.4)), d = sil(0.3, 1.3, std('#d8b45c', 0.3, 1)); c.rotation.x = d.rotation.x = Math.PI / 2; q.add(c, d); q.position.set(x, y0 + 3.5, on + 0.6); g.add(q); jak[j] = V(x, y0 + 3.5, on + 1.2); jg[j] = q; etk(t, x, y0 + 5.4, '#fff', 1.3); }
  g.traverse((q) => { if ((q as THREE.Mesh).isMesh && !q.userData.yazi) { q.castShadow = q !== ek; q.receiveShadow = true; } });
  return { g, jak, jg, kv, ki, an, yaz(a: { acik: boolean; v: number; ilim: number }, v: number, i: number, sinirda: boolean) { kv.rotation.z = 2.4 - (4.8 * a.v) / 30; ki.rotation.z = 2.4 - (4.8 * Math.log(a.ilim / 0.001)) / Math.log(3000); (an.material as THREE.MeshStandardMaterial).emissiveIntensity = a.acik ? 0.7 : 0; (an.material as THREE.MeshStandardMaterial).color.set(a.acik ? '#2f8f5a' : '#5a5f64'); if (sv !== v || si !== i || ac !== a.acik || cc !== sinirda || lim !== a.ilim) { sv = v; si = i; ac = a.acik; cc = sinirda; lim = a.ilim; e.yenile(); } } };
}
export { grup };
