// MASANIN ALETLERİ (v0.85.0): sinyal üreteci (kaynağın üstünde), osiloskop (tahtanın arkasında) ve multimetre (solda).
// Yalnız görüntü. Ekrandaki eğriler çözücünün noktalarından çizilir; hesap lab/ içinde.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, dokuYazi } from '../tezgah3b/kit';
import { degerYaz, type Iz, type Masa, type MultimetreKip, type Osk, type Uretec } from '../lab/devre.ts';
import type { MultimetreSonuc } from '../lab/multimetre.ts';
import { TDIV, VDIV } from '../lab/oto-ayar.ts';
import { MASA_Y, ag, std, yazi } from './model';

export const KANAL_RENK = { ch1: '#4fd97f', ch2: '#5aa9ff', math: '#ff9f5a', tetik: '#ffe08a' };
const MONO = '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace', DUZ = '"Space Grotesk Variable", Inter, sans-serif';
export const say3 = (x: number, birim: string) => degerYaz(Number(x.toPrecision(3)), birim).replace('-', '−');

export interface Alet { g: THREE.Group; jak: Record<string, THREE.Vector3>; jg: Record<string, THREE.Object3D>; dugme: Record<string, THREE.Object3D> }
/** Ön yüzü +z'ye bakan kutu alet: gövde, düğme, uç ve yazı koyan işlevler. (0, 0, 0) ön yüzün alt ortası. */
function kutuAlet(W: number, H: number, D: number, govde: string, yuz: string) {
  const g = new THREE.Group(), a: Alet = { g, jak: {}, jg: {}, dugme: {} };
  g.add(ag(new RoundedBoxGeometry(W, H, D, 3, 0.4), std(govde, 0.5), 0, H / 2, -D / 2), ag(new RoundedBoxGeometry(W - 0.8, H - 0.8, 0.3, 2, 0.12), std(yuz, 0.55), 0, H / 2, 0));
  const etk = (t: string, x: number, y: number, r = '#d9dcd6', b = 0.8) => { const q = yazi(t, 0, 0, r, b, false); q.rotation.set(0, 0, 0); q.position.set(x, y, 0.18); g.add(q); return q; };
  const dugme = (ad: string, x: number, y: number, etiket: string, renk = '#d9dcd6', r = 1) => { const k = new THREE.Group(), c = ag(new THREE.CylinderGeometry(r * 0.92, r, 0.95, 36), std('#14161a', 0.4)); c.rotation.x = Math.PI / 2; k.add(c, ag(new THREE.BoxGeometry(0.16, r * 0.78, 0.1), std(renk, 0.4), 0, r * 0.48, 0.5)); k.position.set(x, y, 0.6); g.add(k); a.dugme[ad] = k; etk(etiket, x, y + r + 0.72, renk, 0.72); return k; };
  const bas = (ad: string, x: number, y: number, w: number, renk: string, etiket: string) => { const k = ag(new RoundedBoxGeometry(w, 1.05, 0.5, 2, 0.12), std(renk, 0.45), x, y, 0.3); g.add(k); a.dugme[ad] = k; const e = etk(etiket, x, y, '#fff', 0.66); e.position.z = 0.57; e.userData.yazi = true; return k; };
  const uc = (j: string, x: number, y: number, renk: string, etiket: string, yr = '#fff') => { const q = new THREE.Group(), c = ag(new THREE.CylinderGeometry(0.62, 0.62, 1.1, 32), std(renk, 0.4)), d = ag(new THREE.CylinderGeometry(0.3, 0.3, 1.3, 24), std('#d8b45c', 0.3, 1)); c.rotation.x = d.rotation.x = Math.PI / 2; q.add(c, d); q.position.set(x, y, 0.6); g.add(q); a.jg[j] = q; etk(etiket, x, y + 1.35, yr, 0.9); };
  const bitir = (golgesiz: THREE.Object3D[]) => { g.updateMatrixWorld(true); for (const j in a.jg) a.jak[j] = a.jg[j].localToWorld(V(0, 0, 0.6)); g.traverse((q) => { if ((q as THREE.Mesh).isMesh && !q.userData.yazi) { q.castShadow = !golgesiz.includes(q); q.receiveShadow = true; } }); };
  return { a, etk, dugme, bas, uc, bitir };
}
const ekran = (g: THREE.Group, w: number, h: number, x: number, y: number, z: number, px: number, ciz: (c: CanvasRenderingContext2D, w: number, h: number) => void) => { const d = dokuYazi(w, h, ciz, px), o = ag(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: d.t, toneMapped: false }), x, y, z); d.t.generateMipmaps = true; g.add(o); return { o, yenile: d.yenile }; };
const log01 = (v: number, a: number, b: number) => Math.log(v / a) / Math.log(b / a);

// ---------------------------------------------------------------- sinyal üreteci
export function uretecModeli() {
  const k = kutuAlet(15, 8.2, 8, '#5d5a66', '#2c2b33'), { a } = k; let u: Uretec = { acik: false, sekil: 'kare', f: 100, vpp: 2, ofset: 2 };
  a.g.position.set(-28, MASA_Y + 11.05, 5);
  const e = ekran(a.g, 9, 3.1, -2.4, 5.95, 0.17, 72, (c, w, h) => {
    c.fillStyle = '#0a0f1a'; c.fillRect(0, 0, w, h); const r = u.acik ? '#9fc4ff' : '#33425c'; c.strokeStyle = r; c.lineWidth = h * 0.028; c.lineJoin = 'round'; c.beginPath();
    for (let i = 0; i <= 120; i++) { const f = (i / 120) * 2, p = f % 1, y = u.sekil === 'sin' ? Math.sin(p * 2 * Math.PI) : u.sekil === 'kare' ? (p < 0.5 ? 1 : -1) : p < 0.5 ? 4 * p - 1 : 3 - 4 * p; c[i ? 'lineTo' : 'moveTo'](w * (0.04 + (0.27 * i) / 120), h * (0.42 - 0.25 * y)); } c.stroke();
    c.fillStyle = r; c.textAlign = 'right'; c.font = `600 ${h * 0.34}px ${MONO}`; c.fillText(say3(u.f, 'Hz'), w * 0.97, h * 0.26); c.font = `600 ${h * 0.2}px ${MONO}`; c.fillText(`${say3(u.ofset - u.vpp / 2, 'V')} … ${say3(u.ofset + u.vpp / 2, 'V')}`, w * 0.97, h * 0.6);
    c.textAlign = 'left'; c.font = `600 ${h * 0.15}px ${DUZ}`; c.fillStyle = u.acik ? '#8fe6b4' : '#7d6f55'; c.fillText(u.acik ? 'ÇIKIŞ AÇIK' : 'ÇIKIŞ KAPALI', w * 0.04, h * 0.89);
  });
  const f = k.dugme('gf', -5.7, 1.95, 'frekans'), v = k.dugme('gv', -2.4, 1.95, 'genlik'), o = k.dugme('go', 0.9, 1.95, 'ofset'), an = k.bas('gan', 4.6, 6.9, 2.6, '#2f8f5a', 'çıkış'); k.bas('gs', 4.6, 5.3, 2.6, '#4a4d5a', 'biçim'); k.uc('gen+', 3.9, 1.7, '#c9362c', '+'); k.uc('gen-', 6.2, 1.7, '#202327', '−'); k.bitir([e.o]);
  return { ...a, yaz(x: Uretec) { f.rotation.z = 2.4 - 4.8 * log01(x.f, 1, 1e5); v.rotation.z = 2.4 - 4.8 * log01(x.vpp, 0.01, 10); o.rotation.z = -(2.4 * x.ofset) / 5; (an.material as THREE.MeshStandardMaterial).color.set(x.acik ? '#2f8f5a' : '#5a5f64'); if (JSON.stringify(x) !== JSON.stringify(u)) { u = { ...x }; e.yenile(); } } };
}

// ---------------------------------------------------------------- osiloskop
/** Ekran 17,2 × 11,2; eğri alanı solda 10 × 8 bölme (bir bölme 1,2) */
const EW = 17.2, EH = 11.2, B = 1.2, EX = 0.45, EY = 0.55, SCOPE = V(0, MASA_Y + 2.3, -13.4);
export function osiloskopModeli() {
  const k = kutuAlet(31.5, 15.2, 9, '#d3d0c5', '#2b3036'), { a } = k; let iz: Iz | null = null, o: Osk | null = null;
  a.g.position.copy(SCOPE); a.g.rotation.x = -0.24; for (const x of [-12, 12]) a.g.add(ag(new THREE.BoxGeometry(2, 3.4, 5), std('#17181b', 0.8), x, -0.9, -4));
  const X0 = -5.9, Y0 = 8.3;
  const e = ekran(a.g, EW, EH, X0, Y0, 0.17, 80, (c, w, h) => {
    const s = w / EW, x0 = EX * s, y0 = EY * s, d = B * s, W = 10 * d, H = 8 * d; c.fillStyle = '#050b0a'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#1d3a33'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i <= 10; i++) { c.moveTo(x0 + i * d, y0); c.lineTo(x0 + i * d, y0 + H); } for (let i = 0; i <= 8; i++) { c.moveTo(x0, y0 + i * d); c.lineTo(x0 + W, y0 + i * d); } c.stroke();
    c.strokeStyle = '#35665a'; c.beginPath(); c.moveTo(x0 + W / 2, y0); c.lineTo(x0 + W / 2, y0 + H); c.moveTo(x0, y0 + H / 2); c.lineTo(x0 + W, y0 + H / 2); for (let i = 0; i <= 50; i++) { const x = x0 + (i * W) / 50; c.moveTo(x, y0 + H / 2 - 5); c.lineTo(x, y0 + H / 2 + 5); } for (let i = 0; i <= 40; i++) { const y = y0 + (i * H) / 40; c.moveTo(x0 + W / 2 - 5, y); c.lineTo(x0 + W / 2 + 5, y); } c.stroke();
    if (!iz || !o) return; const O = o, I = iz, n = I.t.length, alt = y0 + H, Yv = (v: number, kn: 'ch1' | 'ch2') => alt - (O[kn].konum + v / O[kn].vdiv) * d, Xt = (t: number) => x0 + (t / I.sure) * W;
    const yaz = (t: string, x: number, y: number, r: string, b = 0.62, hz: CanvasTextAlign = 'left', kalin = 600) => { c.fillStyle = r; c.textAlign = hz; c.font = `${kalin} ${b * s}px ${MONO}`; c.fillText(t, x, y, w - x - 4); };
    const ok = (x: number, y: number, yon: number, r: string) => { c.fillStyle = r; c.beginPath(); c.moveTo(x, y - 0.17 * s); c.lineTo(x + yon * 0.34 * s, y); c.lineTo(x, y + 0.17 * s); c.fill(); };
    c.save(); c.beginPath(); c.rect(x0, y0, W, H); c.clip(); c.lineJoin = 'round';
    const adim = Math.max(1, Math.floor(n / 1600)), cizgi = (f: (i: number) => [number, number], r: string) => { if (!n) return; c.strokeStyle = r; c.lineWidth = 0.09 * s; c.beginPath(); for (let i = 0; i < n; i += adim) c[i ? 'lineTo' : 'moveTo'](...f(i)); c.stroke(); };
    if (O.mod === 'yt') { if (O.math && O.ch1.acik && O.ch2.acik) cizgi((i) => [Xt(I.t[i]), Yv(I.math[i], 'ch1')], KANAL_RENK.math); if (O.ch2.acik) cizgi((i) => [Xt(I.t[i]), Yv(I.ch2[i], 'ch2')], KANAL_RENK.ch2); if (O.ch1.acik) cizgi((i) => [Xt(I.t[i]), Yv(I.ch1[i], 'ch1')], KANAL_RENK.ch1); }
    else cizgi((i) => [x0 + W / 2 + (I.ch1[i] / O.ch1.vdiv) * d, y0 + H / 2 - (I.ch2[i] / O.ch2.vdiv) * d], '#9be8bd');
    const ta = I.olc.tau, tz = O.mod === 'yt' && ta && O.ch1.acik && O.ch2.acik && Xt(ta.tKenar + ta.tau) < x0 + W ? ta : null;
    if (tz) { const y = Yv(tz.vTau, 'ch2'), xb = Xt(tz.tKenar + tz.tau); c.strokeStyle = KANAL_RENK.tetik; c.lineWidth = 2; c.setLineDash([9, 7]); c.beginPath(); for (const x of [Xt(tz.tKenar), xb]) { c.moveTo(x, y0); c.lineTo(x, alt); } c.moveTo(x0, y); c.lineTo(x0 + W, y); c.stroke(); c.setLineDash([]); c.fillStyle = KANAL_RENK.tetik; c.beginPath(); c.arc(xb, y, 0.13 * s, 0, 7); c.fill(); }
    if (!n) yaz('çizilecek sinyal yok', x0 + W / 2, y0 + H / 2 - 0.5 * s, '#7fa396', 0.6, 'center'); c.restore();
    if (O.mod === 'yt') { for (const q of ['ch1', 'ch2'] as const) if (O[q].acik) ok(x0 - 0.36 * s, alt - O[q].konum * d, 1, KANAL_RENK[q]); const ty = Yv(O.tetikSeviye, O.tetikKaynak); if (ty > y0 && ty < alt) ok(x0 + W + 0.36 * s, ty, -1, KANAL_RENK.tetik); }
    const q = x0 + W + 0.55 * s; let y = y0 + 0.35 * s; const sat = (t: string, r: string, b = 0.55) => { yaz(t, q, y, r, b); y += b * 1.42 * s; };
    for (const kn of ['ch1', 'ch2'] as const) { const L = I.olc, r = O[kn].acik ? KANAL_RENK[kn] : '#4c5a55', no = kn === 'ch1' ? 1 : 2; sat(`CH${no} ${O[kn].acik ? (O[kn].ac ? 'AC' : 'DC') : 'kapalı'}`, r, 0.6); if (O[kn].acik) { sat(`${say3(O[kn].vdiv, 'V')}/böl`, r); if (n) { const pp = no === 1 ? L.vpp1 : L.vpp2, or = no === 1 ? L.ort1 : L.ort2; if (pp > 0.01 * Math.abs(or) && pp > 1e-4) sat(`Vpp ${say3(pp, 'V')}`, '#c9d8d1'); else sat(`${say3(Math.abs(or) < 1e-4 ? 0 : or, 'V')} sabit`, '#c9d8d1'); const f = no === 1 ? L.f1 : L.f2; if (f !== null) sat(`f ${say3(f, 'Hz')}`, '#c9d8d1'); } } y += 0.25 * s; }
    if (O.mod === 'yt' && O.math && O.ch1.acik && O.ch2.acik) sat('CH1−CH2', KANAL_RENK.math); if (tz) sat(`τ ${say3(tz.tau, 's')}`, KANAL_RENK.tetik, 0.62); else if (I.olc.faz !== null && O.ch1.acik && O.ch2.acik) sat(`faz ${I.olc.faz.toFixed(1).replace('.', ',').replace('-', '−')}°`, '#c9d8d1');
    yaz(O.mod === 'xy' ? 'X–Y' : `${say3(O.tdiv, 's')}/böl`, x0, h - 0.36 * s, '#fff', 0.55); if (O.mod === 'yt') yaz(I.tetikSure === null ? 'tetik yok' : `tetik ${O.tetikKaynak.toUpperCase()} ${O.kenar === 'yuk' ? '↑' : '↓'} ${say3(O.tetikSeviye, 'V')}`, x0 + W, h - 0.36 * s, KANAL_RENK.tetik, 0.5, 'right');
  }); e.o.userData.ekran = true;
  // akım yürürken hangi anda olunduğunu gösteren çizgi
  const im = ag(new THREE.PlaneGeometry(0.07, 8 * B), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.75, toneMapped: false }), 0, Y0 + EH / 2 - EY - 4 * B, 0.2); im.visible = false; im.userData.yazi = true; a.g.add(im);
  const v1 = k.dugme('v1', 6.4, 11.4, 'CH1 V/böl', KANAL_RENK.ch1, 1.05), v2 = k.dugme('v2', 10, 11.4, 'CH2 V/böl', KANAL_RENK.ch2, 1.05), td = k.dugme('td', 13.5, 11.4, 'zaman', '#fff', 1.05), k1 = k.dugme('k1', 6.4, 7.3, 'konum', KANAL_RENK.ch1, 0.82), k2 = k.dugme('k2', 10, 7.3, 'konum', KANAL_RENK.ch2, 0.82), ts = k.dugme('ts', 13.5, 7.3, 'tetik', KANAL_RENK.tetik, 0.82);
  k.uc('ch1', 6.4, 2.6, '#2f9a55', 'CH1', KANAL_RENK.ch1); k.uc('ch2', 10, 2.6, '#2f74c9', 'CH2', KANAL_RENK.ch2); k.uc('gnd', 13.5, 2.6, '#202327', 'GND'); k.bas('oto', -12.9, 1.45, 3, '#b8862d', 'OTO'); k.bas('ayar', -9.2, 1.45, 3, '#4a4d5a', 'ayarlar'); k.etk('CH: ×10 prob, 10 MΩ', -2.6, 1.45, '#8f979c', 0.66); k.bitir([e.o, im]); im.castShadow = false;
  const orta = a.g.localToWorld(V(0, 7.6, 0));
  return { ...a, ekran: e.o, orta, W: 31.5, H: 15.2,
    yaz(m: Masa, x: Iz) { o = m.osk; iz = x; const O = m.osk, ad = (v: number, l: number[]) => 2.4 - (4.8 * Math.max(0, l.findIndex((q) => q >= v * 0.999))) / (l.length - 1); v1.rotation.z = ad(O.ch1.vdiv, VDIV); v2.rotation.z = ad(O.ch2.vdiv, VDIV); td.rotation.z = ad(O.tdiv, TDIV); k1.rotation.z = 2.4 - (4.8 * O.ch1.konum) / 8; k2.rotation.z = 2.4 - (4.8 * O.ch2.konum) / 8; ts.rotation.z = -Math.max(-2.4, Math.min(2.4, O.tetikSeviye * 0.24)); e.yenile(); },
    /** oran 0…1 ekranın solundan sağına; null: gizle */
    imlec(oran: number | null) { im.visible = oran !== null; if (oran !== null) im.position.x = X0 - EW / 2 + EX + oran * 10 * B; } };
}

// ---------------------------------------------------------------- multimetre
const KIPLER: MultimetreKip[] = ['V', 'A', 'ohm', 'bip'], KIP_ACI: Record<MultimetreKip, number> = { V: 1.05, A: 0.35, ohm: -0.35, bip: -1.05 };
export const sonrakiKip = (k: MultimetreKip) => KIPLER[(KIPLER.indexOf(k) + 1) % 4];
export const MM_YER = V(-49.5, MASA_Y + 1.9, 1);
export function multimetreModeli() {
  const g = new THREE.Group(), W = 9.6, H = 16.4; let s: MultimetreSonuc | null = null; g.position.copy(MM_YER); g.rotation.x = Math.PI / 2 * -1 + 0.2;
  // yerel: x sağ, y yukarı (masada arkaya doğru), z yüzün dışına
  g.add(ag(new RoundedBoxGeometry(W + 0.8, H + 0.8, 2.6, 4, 0.7), std('#d9a42a', 0.6), 0, 0, 1.2), ag(new RoundedBoxGeometry(W, H, 0.6, 3, 0.25), std('#2a2c30', 0.55), 0, 0, 2.4));
  const e = ekran(g, 8, 3.7, 0, 5.4, 2.73, 72, (c, w, h) => { c.fillStyle = '#b9c4a4'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b2118'; c.textAlign = 'right'; const t = s?.ekran ?? '—'; let b = h * 0.48; c.font = `700 ${b}px ${MONO}`; const en = c.measureText(t).width; if (en > w * 0.92) { b *= (w * 0.92) / en; c.font = `700 ${b}px ${MONO}`; } c.fillText(t, w * 0.96, h * 0.4); c.textAlign = 'left'; c.font = `600 ${h * 0.17}px ${DUZ}`; c.fillText(s?.alt ?? '', w * 0.04, h * 0.84, w * 0.92); });
  const kad = new THREE.Group(), c = ag(new THREE.CylinderGeometry(2.05, 2.2, 0.8, 48), std('#15171a', 0.45)); c.rotation.x = Math.PI / 2; kad.add(c, ag(new THREE.BoxGeometry(0.3, 1.7, 0.2), std('#f0ede2', 0.4), 0, 1, 0.42)); kad.position.set(0, -0.6, 2.9); g.add(kad);
  const etk = (t: string, x: number, y: number, r = '#e9e4d4', b = 0.95) => { const q = yazi(t, 0, 0, r, b, false); q.rotation.set(0, 0, 0); q.position.set(x, y, 2.74); g.add(q); }; for (const [q, t] of [['V', 'V'], ['A', 'A'], ['ohm', 'Ω'], ['bip', 'bip']] as const) etk(t, -Math.sin(KIP_ACI[q]) * 3.35, -0.6 + Math.cos(KIP_ACI[q]) * 3.2);
  const yuva: Record<'kirmizi' | 'siyah', THREE.Vector3> = { kirmizi: V(), siyah: V() }; for (const [ad, x, r] of [['kirmizi', 2, '#c9362c'], ['siyah', -2, '#0f1012']] as const) { const q = ag(new THREE.CylinderGeometry(0.75, 0.75, 0.5, 28), std(r, 0.4), x, -6.2, 2.85); q.rotation.x = Math.PI / 2; g.add(q); }
  etk('COM', -2, -4.8, '#e9e4d4', 0.7); etk('V Ω A', 2, -4.8, '#e9e4d4', 0.7); g.updateMatrixWorld(true); yuva.kirmizi.copy(g.localToWorld(V(2, -6.2, 3.1))); yuva.siyah.copy(g.localToWorld(V(-2, -6.2, 3.1)));
  g.traverse((q) => { if ((q as THREE.Mesh).isMesh && !q.userData.yazi) { q.castShadow = q !== e.o; q.receiveShadow = true; } });
  return { g, kadran: kad, yuva, yaz(x: MultimetreSonuc) { kad.rotation.z = KIP_ACI[x.kip]; if (!s || s.ekran !== x.ekran || s.alt !== x.alt || s.kip !== x.kip) { s = x; e.yenile(); } } };
}
/** Prob boştayken masada yatar */
export const PROB_EV: Record<'kirmizi' | 'siyah', THREE.Vector3> = { siyah: V(-42.6, MASA_Y + 0.45, -2), kirmizi: V(-40.6, MASA_Y + 0.45, -2) };
/** Ucu yerel (0, 0, 0)'da, gövdesi +y yönünde */
export function probModeli(renk: 'kirmizi' | 'siyah') {
  const g = new THREE.Group(), r = std(renk === 'kirmizi' ? '#c9362c' : '#26282c', 0.45), uc = ag(new THREE.CylinderGeometry(0.13, 0.05, 2, 14), std('#d5d8db', 0.25, 1), 0, 0.6, 0); g.add(uc, ag(new THREE.CylinderGeometry(0.42, 0.3, 1, 20), r, 0, 2, 0), ag(new THREE.CylinderGeometry(0.62, 0.62, 0.25, 24), r, 0, 2.6, 0), ag(new THREE.CapsuleGeometry(0.44, 5, 6, 18), r, 0, 5.4, 0)); g.traverse((q) => { q.castShadow = true; }); return g;
}
