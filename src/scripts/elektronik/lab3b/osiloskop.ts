// OSİLOSKOP (v0.86.0): kendi tasarımımız. Gövde, tırtıklı düğmeler, menü tuşları, BNC uçlar; her tuşun bir işi var.
// Ekrandaki eğriler çözücünün noktalarından çizilir; ölçümler lab/osk-olcum.ts'te.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, dokuYazi } from '../tezgah3b/kit';
import { type Iz, type Masa, type Osk } from '../lab/devre.ts';
import { TDIV, VDIV } from '../lab/oto-ayar.ts';
import { OLCUMLER, olc, type OlcumAd } from '../lab/osk-olcum.ts';
import { MASA_Y, ag, std, yazi } from './model';
import { say3, type Alet } from './aletler';

export const KANAL_RENK = { ch1: '#4fd97f', ch2: '#5aa9ff', math: '#ff9f5a', tetik: '#ffd35c', imlec: '#f2f2f2' };
type Ch = 'ch1' | 'ch2';
export interface OskArayuz {
  acik: boolean; calis: boolean; tek: boolean; kip: 'oto' | 'normal'; menu: null | 'olc' | 'tetik' | 'imlec' | 'mat' | Ch; sayfa: number;
  olcu: { ad: OlcumAd; ch: Ch }[]; olcuCh: Ch; islem: 'eksi' | 'arti';
  imlec: { tur: 'yok' | 'zaman' | 'gerilim'; ch: Ch; /** 0…10 bölme */ x: [number, number]; /** 0…8 bölme, alttan */ y: [number, number] };
}
export const yeniArayuz = (): OskArayuz => ({ acik: true, calis: true, tek: false, kip: 'oto', menu: null, sayfa: 0, olcu: [{ ad: 'vpp', ch: 'ch1' }, { ad: 'f', ch: 'ch1' }, { ad: 'vpp', ch: 'ch2' }], olcuCh: 'ch1', islem: 'eksi', imlec: { tur: 'yok', ch: 'ch1', x: [3, 6], y: [2.5, 5.5] } });
export interface Sik { ad: string; deger: string; secili?: boolean; yap: () => void }

const MONO = '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace', DUZ = '"Space Grotesk Variable", Inter, sans-serif';
const W = 34.5, H = 17.6, D = 9, X0 = -7.15, Y0 = 10, EW = 17.6, EH = 12.4, B = 1.14, EX = 0.5, EY = 0.86, TUS_X = 2.95;
const tusY = (i: number) => Y0 + EH / 2 - EY - 0.85 - i * 1.62;

/** Kenarı tırtıklı düğme; ucu +z'ye bakar */
function tirtikli(r: number, uzun: number, isaret: string) {
  const g = new THREE.Group(), s = new THREE.Shape(), n = 26; for (let i = 0; i <= n * 4; i++) { const t = (i / (n * 4)) * 2 * Math.PI, q = r * (i % 4 < 2 ? 1 : 0.94); s[i ? 'lineTo' : 'moveTo'](q * Math.cos(t), q * Math.sin(t)); }
  const k = ag(new THREE.ExtrudeGeometry(s, { depth: uzun * 0.72, bevelEnabled: false }), std('#4b4e54', 0.5, 0.15)), c = ag(new THREE.CylinderGeometry(r * 0.8, r * 0.88, uzun * 0.34, 40), std('#d4d6d8', 0.3, 0.55), 0, 0, uzun * 0.86); c.rotation.x = Math.PI / 2;
  g.add(k, c, ag(new THREE.BoxGeometry(r * 0.13, r * 0.55, 0.05), std(isaret, 0.4), 0, r * 0.45, uzun * 1.035)); return g;
}
function bnc(renk: string) {
  const g = new THREE.Group(), cel = std('#c4c7ca', 0.28, 1), t = (r: number, u: number, m: THREE.Material, z: number, r2 = r) => { const c = ag(new THREE.CylinderGeometry(r2, r, u, 36), m, 0, 0, z); c.rotation.x = Math.PI / 2; g.add(c); return c; };
  t(1.02, 0.3, std(renk, 0.45), 0.1); t(0.82, 0.35, cel, 0.35); t(0.62, 1.15, cel, 0.95); for (const a of [1, -1]) { const p = ag(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 12), cel, 0, a * 0.68, 1.05); g.add(p); } t(0.46, 0.06, std('#e9e4d6', 0.6), 1.54); t(0.13, 0.12, std('#d8b45c', 0.3, 1), 1.58); return g;
}

export function osiloskopModeli() {
  const g = new THREE.Group(), a: Alet = { g, jak: {}, jg: {}, dugme: {} }; let iz: Iz | null = null, m: Masa | null = null, u = yeniArayuz(), durum = '', sik: Sik[] = [], baslik = '';
  g.position.set(0, MASA_Y + 1.7, -13.6); g.rotation.x = -0.2;
  // gövde, ekran çerçevesi, açık renk panel
  const yan = std('#c9cacc', 0.5), panel = std('#dcdcda', 0.5), koyu = std('#1c1f24', 0.42);
  g.add(ag(new RoundedBoxGeometry(W, H, D, 4, 0.7), yan, 0, H / 2, -D / 2), ag(new RoundedBoxGeometry(W - 0.5, H - 0.5, 0.5, 3, 0.24), panel, 0, H / 2, 0.02), ag(new RoundedBoxGeometry(21.3, H - 1, 0.5, 3, 0.24), koyu, -6.1, H / 2, 0.14), ag(new RoundedBoxGeometry(12.1, 3.5, 0.3, 3, 0.14), std('#eceae4', 0.55), 10.75, 2.2, 0.2));
  { // tutma kolu, ayaklar, yan havalandırma
    const kol = new THREE.CatmullRomCurve3([V(-11, H - 0.8, -4.6), V(-10.2, H + 2.6, -4.6), V(-8.6, H + 3.1, -4.6), V(8.6, H + 3.1, -4.6), V(10.2, H + 2.6, -4.6), V(11, H - 0.8, -4.6)], false, 'catmullrom', 0.12), s = new THREE.Shape(); s.absellipse(0, 0, 0.5, 1.15, 0, 2 * Math.PI, false, 0); g.add(ag(new THREE.ExtrudeGeometry(s, { steps: 90, extrudePath: kol, curveSegments: 20 }), std('#8f9296', 0.5)));
    for (const x of [-13, 13]) { const f = ag(new RoundedBoxGeometry(3, 2.6, 0.7, 2, 0.15), std('#8f9296', 0.55), x, -0.9, -0.9); f.rotation.x = 0.35; g.add(f, ag(new THREE.BoxGeometry(3.4, 0.5, 2.4), std('#7c7f84', 0.6), x, 0, -1.4)); }
    const d = new THREE.InstancedMesh(new RoundedBoxGeometry(0.12, 0.34, 1, 2, 0.05), std('#26282c', 0.8), 72), mt = new THREE.Matrix4(); let n = 0; for (const yn of [-1, 1]) for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) d.setMatrixAt(n++, mt.makeTranslation(yn * (W / 2), 5 + i * 0.85, -2.6 - j * 1.35 - (i % 2) * 0.6)); g.add(d);
  }
  const etk = (t: string, x: number, y: number, r = '#33373d', b = 0.62, z = 0.38) => { const q = yazi(t, 0, 0, r, b, false); q.rotation.set(0, 0, 0); q.position.set(x, y, z); g.add(q); return q; };
  const cev = (ad: string, x: number, y: number, r: number, et: string, renk = '#33373d', is = '#2b2e33') => { const k = tirtikli(r, r * 1.05, is); k.position.set(x, y, 0.28); g.add(k); a.dugme[ad] = k; g.add(ag(new THREE.RingGeometry(r * 1.08, r * 1.16, 48), std('#aeb0b2', 0.6), x, y, 0.29)); if (et) etk(et, x, y + r + 0.55, renk, 0.56); return k; };
  const tuslar: Record<string, THREE.Mesh> = {};
  const tus = (ad: string, x: number, y: number, w: number, h: number, renk: string, et: string, yr = '#f3f3f0', boy = 0.6) => { const k = ag(new RoundedBoxGeometry(w, h, 0.55, 3, 0.16), std(renk, 0.45), x, y, 0.42); g.add(k); a.dugme[ad] = k; tuslar[ad] = k; if (et) { const e = etk(et, 0, 0, yr, boy, 0.29); k.add(e); e.userData.yazi = true; } return k; };

  const e = dokuYazi(EW, EH, (c, w, h) => ciz(c, w, h), 80), ek = ag(new THREE.PlaneGeometry(EW, EH), new THREE.MeshBasicMaterial({ map: e.t, toneMapped: false }), X0, Y0, 0.42); ek.userData.ekran = true; e.t.generateMipmaps = true; g.add(ag(new RoundedBoxGeometry(EW + 0.5, EH + 0.5, 0.2, 2, 0.1), std('#07090b', 0.25), X0, Y0, 0.3), ek);
  const im = ag(new THREE.PlaneGeometry(0.07, 8 * B), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.75, toneMapped: false }), 0, Y0 + EH / 2 - EY - 4 * B, 0.46); im.visible = false; im.userData.yazi = true; g.add(im);
  // ekranın yanındaki tuşlar, altındaki açma düğmesi
  for (let i = 0; i < 5; i++) tus('f' + (i + 1), TUS_X, tusY(i), 1.35, 1, '#4a4e55', 'F' + (i + 1)); tus('sf', TUS_X, tusY(5) + 0.1, 1.35, 0.9, '#4a4e55', '▼');
  tus('guc', -15, 1.75, 1.5, 1.5, '#2f8f5a', '⏻', '#fff', 0.95); tus('ayar', -11.6, 1.75, 3.6, 1.1, '#3b3f46', 'ayarlar'); etk('FELEKTRON', -3.7, 2.05, '#e6e2d6', 1.05, 0.4); etk('iki kanal · ×10 prob · 10 MΩ', -3.7, 1.1, '#8f979c', 0.52, 0.4);
  // menü tuşları
  for (const [ad, et, x, y] of [['mol', 'Ölç', 5.8, 15.9], ['mim', 'İmleç', 8.1, 15.9], ['mma', 'Mat', 5.8, 14.5], ['mxy', 'X–Y', 8.1, 14.5], ['mre', 'Resim', 5.8, 13.1], ['mte', 'Tetik', 8.1, 13.1]] as const) tus(ad, x, y, 2, 1, '#6b6f76', et, '#fff', 0.55);
  etk('yatay', 11.1, 16.75, '#6a6e74', 0.5); etk('tetik', 14.2, 16.75, '#6a6e74', 0.5); etk('dikey', 8.4, 11.75, '#6a6e74', 0.5);
  const td = cev('td', 11.1, 14.75, 1.15, ''), tp = cev('tp', 11.1, 12.2, 0.72, ''), ts = cev('ts', 14.2, 14.95, 0.82, ''); etk('zaman', 11.1, 13.3, '#33373d', 0.5); etk('konum', 11.1, 11.2, '#33373d', 0.5); etk('seviye', 14.2, 13.8, '#33373d', 0.5);
  tus('cal', 14.3, 12.55, 2.9, 1.05, '#2f9a55', 'Çalış/Dur', '#fff', 0.52); tus('tek', 14.3, 11.2, 2.9, 1.05, '#d9762b', 'Tek', '#fff', 0.6); tus('oto', 14.3, 9.85, 2.9, 1.05, '#d8b21f', 'Oto', '#2a2408', 0.6);
  const k1 = cev('k1', 6.4, 10.1, 0.72, '', '#33373d', '#1f7a45'), k2 = cev('k2', 10.4, 10.1, 0.72, '', '#33373d', '#255f9e'); etk('konum', 8.4, 10.1, '#33373d', 0.5); tus('b1', 6.4, 8.5, 1.5, 0.95, '#2f9a55', '1', '#fff', 0.72); tus('b2', 10.4, 8.5, 1.5, 0.95, '#2f74c9', '2', '#fff', 0.72);
  const v1 = cev('v1', 6.4, 6.1, 1.3, '', '#33373d', '#1f7a45'), v2 = cev('v2', 10.4, 6.1, 1.3, '', '#33373d', '#255f9e'); etk('V/böl', 8.4, 6.1, '#33373d', 0.42);
  for (const [j, x, r, t, yr] of [['ch1', 6.4, '#2f9a55', '1', '#1f7a45'], ['ch2', 10.4, '#2f74c9', '2', '#255f9e'], ['gnd', 14.3, '#26282c', 'GND', '#26282c']] as const) { const q = bnc(r); q.position.set(x, 2.55, 0.34); g.add(q); a.jg[j] = q; etk(t, x - (t === 'GND' ? 1.95 : 1.42), 2.6, yr, 0.85); }
  g.updateMatrixWorld(true); for (const j in a.jg) a.jak[j] = a.jg[j].localToWorld(V(0, 0, 1.6));
  g.traverse((q) => { if ((q as THREE.Mesh).isMesh && !q.userData.yazi) { q.castShadow = q !== ek && q !== im; q.receiveShadow = true; } });

  // ------------------------------------------------------------ ekran
  function ciz(c: CanvasRenderingContext2D, w: number, h: number) {
    c.fillStyle = '#04080a'; c.fillRect(0, 0, w, h); if (!u.acik || !iz || !m) return; const s = w / EW, O: Osk = m.osk, I = iz, x0 = EX * s, y0 = EY * s, d = B * s, GW = 10 * d, GH = 8 * d, alt = y0 + GH, n = I.t.length, tp0 = O.tp ?? 2;
    const yaz = (t: string, x: number, y: number, r: string, b = 0.5, hz: CanvasTextAlign = 'left', en = 9e9, font = MONO) => { c.fillStyle = r; c.textAlign = hz; c.font = `600 ${b * s}px ${font}`; c.fillText(t, x, y, en); };
    // tetik anı ekranda hep tp0'da durur; durdurulmuş eğri zaman düğmesiyle açılıp kapanabilsin
    const Xt = (t: number) => x0 + (tp0 + (t - (I.tetikSure ?? (I.sure * tp0) / 10)) / O.tdiv) * d, Yv = (v: number, k: Ch) => alt - (O[k].konum + v / O[k].vdiv) * d;
    // üst satır
    c.fillStyle = '#0d1a20'; c.fillRect(0, 0, w, y0 - 0.1 * s); const uy = (y0 - 0.1 * s) / 2, dr = !u.calis ? ['DURDU', '#ff7a5c'] : durum ? [durum, KANAL_RENK.tetik] : ['ÇALIŞIYOR', '#6fe39a'];
    c.fillStyle = dr[1]; c.beginPath(); c.roundRect(x0, uy - 0.27 * s, c.measureText('').width + 3.9 * s, 0.54 * s, 0.1 * s); c.fill(); yaz(dr[0], x0 + 1.95 * s, uy + 0.02 * s, '#04100a', 0.4, 'center', 3.7 * s, DUZ); yaz(`${say3(O.tdiv, 's')}/böl`, x0 + 4.4 * s, uy, '#fff', 0.48);
    yaz(O.mod === 'xy' ? 'X–Y' : `T ${O.tetikKaynak.toUpperCase()} ${O.kenar === 'yuk' ? '↑' : '↓'} ${say3(O.tetikSeviye, 'V')}${u.kip === 'normal' ? ' N' : ''}`, x0 + GW, uy, KANAL_RENK.tetik, 0.46, 'right', 4 * s);
    // ızgara
    c.strokeStyle = '#1a3038'; c.lineWidth = 1.4; c.beginPath(); for (let i = 0; i <= 10; i++) { c.moveTo(x0 + i * d, y0); c.lineTo(x0 + i * d, alt); } for (let i = 0; i <= 8; i++) { c.moveTo(x0, y0 + i * d); c.lineTo(x0 + GW, y0 + i * d); } c.stroke();
    c.strokeStyle = '#3a6470'; c.beginPath(); c.rect(x0, y0, GW, GH); c.moveTo(x0 + GW / 2, y0); c.lineTo(x0 + GW / 2, alt); c.moveTo(x0, y0 + GH / 2); c.lineTo(x0 + GW, y0 + GH / 2); for (let i = 0; i <= 50; i++) { const x = x0 + (i * GW) / 50, l = i % 5 ? 4 : 8; c.moveTo(x, y0 + GH / 2 - l); c.lineTo(x, y0 + GH / 2 + l); } for (let i = 0; i <= 40; i++) { const y = y0 + (i * GH) / 40, l = i % 5 ? 4 : 8; c.moveTo(x0 + GW / 2 - l, y); c.lineTo(x0 + GW / 2 + l, y); } c.stroke();
    // eğriler: ışıklı iz
    c.save(); c.beginPath(); c.rect(x0, y0, GW, GH); c.clip(); c.lineJoin = 'round'; const adim = Math.max(1, Math.floor(n / 1800));
    const cizgi = (f: (i: number) => [number, number], r: string) => { if (n < 2) return; c.beginPath(); for (let i = 0; i < n; i += adim) c[i ? 'lineTo' : 'moveTo'](...f(i)); c.strokeStyle = r; c.globalAlpha = 0.22; c.lineWidth = 0.24 * s; c.stroke(); c.globalAlpha = 1; c.lineWidth = 0.07 * s; c.stroke(); };
    if (O.mod === 'yt') { if (O.math && O.ch1.acik && O.ch2.acik) cizgi((i) => [Xt(I.t[i]), Yv(u.islem === 'arti' ? I.ch1[i] + I.ch2[i] : I.ch1[i] - I.ch2[i], 'ch1')], KANAL_RENK.math); if (O.ch2.acik) cizgi((i) => [Xt(I.t[i]), Yv(I.ch2[i], 'ch2')], KANAL_RENK.ch2); if (O.ch1.acik) cizgi((i) => [Xt(I.t[i]), Yv(I.ch1[i], 'ch1')], KANAL_RENK.ch1); }
    else cizgi((i) => [x0 + GW / 2 + (I.ch1[i] / O.ch1.vdiv) * d, y0 + GH / 2 - (I.ch2[i] / O.ch2.vdiv) * d], '#9be8bd');
    const ta = I.olc.tau, tz = O.mod === 'yt' && ta && O.ch1.acik && O.ch2.acik && u.imlec.tur === 'yok' && Xt(ta.tKenar + ta.tau) < x0 + GW ? ta : null, kesik = (r: string, f: () => void) => { c.strokeStyle = r; c.lineWidth = 2; c.setLineDash([9, 7]); c.beginPath(); f(); c.stroke(); c.setLineDash([]); };
    if (tz) { const y = Yv(tz.vTau, 'ch2'), xb = Xt(tz.tKenar + tz.tau); kesik(KANAL_RENK.tetik, () => { for (const x of [Xt(tz.tKenar), xb]) { c.moveTo(x, y0); c.lineTo(x, alt); } c.moveTo(x0, y); c.lineTo(x0 + GW, y); }); c.fillStyle = KANAL_RENK.tetik; c.beginPath(); c.arc(xb, y, 0.12 * s, 0, 7); c.fill(); }
    const L = u.imlec; if (L.tur !== 'yok' && O.mod === 'yt') { kesik(KANAL_RENK.imlec, () => { for (const i of [0, 1]) if (L.tur === 'zaman') { const x = x0 + L.x[i] * d; c.moveTo(x, y0); c.lineTo(x, alt); } else { const y = alt - L.y[i] * d; c.moveTo(x0, y); c.lineTo(x0 + GW, y); } }); for (const i of [0, 1]) yaz(i ? 'B' : 'A', L.tur === 'zaman' ? x0 + L.x[i] * d + 0.3 * s : x0 + 0.4 * s, L.tur === 'zaman' ? y0 + 0.35 * s : alt - L.y[i] * d - 0.32 * s, '#fff', 0.5); }
    if (!n) yaz(durum ? 'tetik bekliyor' : 'çizilecek sinyal yok', x0 + GW / 2, y0 + GH / 2 - 0.6 * s, '#7fa396', 0.6, 'center'); c.restore();
    const ok = (x: number, y: number, yon: 'sag' | 'sol' | 'alt', r: string, t = '') => { c.fillStyle = r; c.beginPath(); if (yon === 'alt') { c.moveTo(x - 0.2 * s, y); c.lineTo(x + 0.2 * s, y); c.lineTo(x, y + 0.3 * s); } else { const q = yon === 'sag' ? 1 : -1; c.moveTo(x, y - 0.18 * s); c.lineTo(x + q * 0.34 * s, y); c.lineTo(x, y + 0.18 * s); } c.fill(); if (t) yaz(t, x + (yon === 'sag' ? 0.1 : -0.1) * s, y, '#04100a', 0.28, 'center'); };
    if (O.mod === 'yt') { for (const q of ['ch1', 'ch2'] as const) if (O[q].acik) ok(x0 - 0.38 * s, alt - O[q].konum * d, 'sag', KANAL_RENK[q], q[2]); const ty = Yv(O.tetikSeviye, O.tetikKaynak); if (ty > y0 && ty < alt) ok(x0 + GW + 0.38 * s, ty, 'sol', KANAL_RENK.tetik); if (I.tetikSure !== null) ok(x0 + tp0 * d, y0 - 0.02 * s, 'alt', KANAL_RENK.tetik); }
    // alt satırlar: kanallar ve ölçümler
    const y1 = alt + 0.5 * s, y2 = alt + 1.38 * s; (['ch1', 'ch2'] as const).forEach((k, i) => { const x = x0 + i * 4.1 * s, q = O[k]; c.strokeStyle = q.acik ? KANAL_RENK[k] : '#3c4a4c'; c.lineWidth = 2; c.beginPath(); c.roundRect(x, y1 - 0.33 * s, 3.9 * s, 0.66 * s, 0.08 * s); c.stroke(); yaz(q.acik ? `${i + 1} ${q.ac ? 'AC' : 'DC'} ${say3(q.vdiv, 'V')}` : `${i + 1} kapalı`, x + 0.2 * s, y1, q.acik ? KANAL_RENK[k] : '#66767a', 0.46, 'left', 3.6 * s); }); if (O.math && O.ch1.acik && O.ch2.acik && O.mod === 'yt') yaz(u.islem === 'arti' ? '1 + 2' : '1 − 2', x0 + 8.5 * s, y1, KANAL_RENK.math, 0.5);
    const tarih = (ad: OlcumAd, k: Ch) => { const g = k === 'ch1' ? I.olc.f1 : I.olc.f2, v = (n ? olc(ad, I.t, I[k]) : null) ?? (n && g && (ad === 'f' || ad === 'per') ? (ad === 'f' ? g : 1 / g) : null); return v === null ? '---' : ad === 'dol' ? `%${v.toFixed(1).replace('.', ',')}` : say3(Math.abs(v) < 1e-5 && ad !== 'yuk' && ad !== 'dus' && ad !== 'per' ? 0 : v, OLCUMLER.find((q) => q.id === ad)!.birim); };
    const mm = u.olcu.filter((q) => O[q.ch].acik).slice(0, 5), gn = GW / Math.max(3, mm.length); mm.forEach((q, i) => { yaz(`${OLCUMLER.find((x) => x.id === q.ad)!.ad}`, x0 + i * gn, y2 - 0.2 * s, KANAL_RENK[q.ch], 0.34, 'left', gn - 6, DUZ); yaz(tarih(q.ad, q.ch), x0 + i * gn, y2 + 0.24 * s, '#eef4f1', 0.5, 'left', gn - 6); });
    // sağ sütun: menü ya da bilgi
    const qx = x0 + GW + 0.62 * s, qw = w - qx - 0.12 * s;
    if (u.menu) { yaz(baslik, qx + qw / 2, uy, '#fff', 0.46, 'center', qw, DUZ); sik.slice(0, 5).forEach((q, i) => { const cy = h / 2 - (tusY(i) - Y0) * s; c.fillStyle = q.secili ? '#1f6b4a' : '#142129'; c.strokeStyle = q.secili ? '#6fe39a' : '#33505a'; c.lineWidth = 2; c.beginPath(); c.roundRect(qx, cy - 0.7 * s, qw, 1.4 * s, 0.12 * s); c.fill(); c.stroke(); yaz(q.ad, qx + qw / 2, cy - (q.deger ? 0.28 : 0) * s, '#cfe0da', 0.42, 'center', qw - 8, DUZ); if (q.deger) yaz(q.deger, qx + qw / 2, cy + 0.28 * s, '#fff', 0.44, 'center', qw - 8); }); if (sik.length > 5 || u.sayfa) yaz('▼ diğerleri', qx + qw / 2, h / 2 - (tusY(5) - Y0) * s, '#9fb5ae', 0.4, 'center', qw, DUZ); return; }
    let y = y0 + 0.35 * s; const sat = (t: string, r: string, b = 0.5) => { yaz(t, qx, y, r, b, 'left', qw); y += b * 1.5 * s; };
    if (L.tur !== 'yok' && O.mod === 'yt') { if (L.tur === 'zaman') { const t = Math.abs(L.x[1] - L.x[0]) * O.tdiv, al = (i: number) => { const hd = (L.x[i] - tp0) * O.tdiv + (I.tetikSure ?? (I.sure * tp0) / 10); let j = 0; while (j < n && I.t[j] < hd) j++; return j < n ? I[L.ch][j] : null; }, va = al(0), vb = al(1); sat('imleç', '#fff', 0.42); sat(`Δt ${say3(t, 's')}`, '#fff', 0.54); if (t) sat(`1/Δt`, '#9fb5ae', 0.4), sat(say3(1 / t, 'Hz'), '#fff'); if (va !== null) sat(`A ${say3(va, 'V')}`, KANAL_RENK[L.ch]); if (vb !== null) sat(`B ${say3(vb, 'V')}`, KANAL_RENK[L.ch]); if (va !== null && vb !== null) sat(`ΔV ${say3(Math.abs(vb - va), 'V')}`, KANAL_RENK[L.ch]); } else { const q = O[L.ch], v = L.y.map((z) => (z - q.konum) * q.vdiv); sat('imleç', '#fff', 0.42); sat(`A ${say3(v[0], 'V')}`, KANAL_RENK[L.ch]); sat(`B ${say3(v[1], 'V')}`, KANAL_RENK[L.ch]); sat(`ΔV ${say3(Math.abs(v[1] - v[0]), 'V')}`, '#fff', 0.54); } y += 0.4 * s; }
    if (tz) { sat('zaman sabiti', '#9fb5ae', 0.4); sat(`τ ${say3(tz.tau, 's')}`, KANAL_RENK.tetik, 0.6); y += 0.3 * s; } if (I.olc.faz !== null && O.ch1.acik && O.ch2.acik && !tz) { sat('faz farkı', '#9fb5ae', 0.4); sat(`${I.olc.faz.toFixed(1).replace('.', ',').replace('-', '−')}°`, '#fff', 0.56); }
  }
  let sonKip = '';
  const orta = g.localToWorld(V(0, H / 2 + 0.2, 0));
  return { ...a, ekran: ek, orta, W, H: H + 0.6, egim: 0.2, ustu: H + 3.4,
    yaz(M: Masa, x: Iz, U: OskArayuz, d: string, b: string, l: Sik[]) {
      m = M; iz = x; u = U; durum = d; baslik = b; sik = l; const O = M.osk, ad = (v: number, q: number[]) => 2.4 - (4.8 * Math.max(0, q.findIndex((z) => z >= v * 0.999))) / (q.length - 1); v1.rotation.z = ad(O.ch1.vdiv, VDIV); v2.rotation.z = ad(O.ch2.vdiv, VDIV); td.rotation.z = ad(O.tdiv, TDIV); k1.rotation.z = 2.4 - (4.8 * O.ch1.konum) / 8; k2.rotation.z = 2.4 - (4.8 * O.ch2.konum) / 8; tp.rotation.z = 2.4 - (4.8 * (O.tp ?? 2)) / 10; ts.rotation.z = -Math.max(-2.4, Math.min(2.4, O.tetikSeviye * 0.24));
      const kip = [U.acik, U.calis, U.tek, O.ch1.acik, O.ch2.acik, O.math, O.mod, U.menu, U.imlec.tur].join(); if (kip !== sonKip) { sonKip = kip; const isik = (id: string, v: boolean, r = '#ffffff') => { const q = tuslar[id].material as THREE.MeshStandardMaterial; q.emissive.set(r); q.emissiveIntensity = v && U.acik ? 0.55 : 0; }; isik('guc', U.acik, '#2fd07f'); (tuslar.cal.material as THREE.MeshStandardMaterial).color.set(U.calis ? '#2f9a55' : '#c0392f'); isik('cal', true, U.calis ? '#1f8a48' : '#b02a20'); isik('tek', U.tek, '#ff8a2a'); isik('b1', O.ch1.acik, '#1f8a48'); isik('b2', O.ch2.acik, '#1f60b0'); isik('mma', O.math, '#5f646c'); isik('mxy', O.mod === 'xy', '#5f646c'); isik('mim', U.imlec.tur !== 'yok', '#5f646c'); isik('mol', U.menu === 'olc', '#5f646c'); isik('mte', U.menu === 'tetik', '#5f646c'); }
      e.yenile(); },
    imlec(oran: number | null) { im.visible = oran !== null && u.acik; if (oran !== null) im.position.x = X0 - EW / 2 + EX + oran * 10 * B; },
    /** Ekrana tıklanan yer: ızgarada bölme (x: 0…10, y: 0…8 alttan) ya da menü şıkkı */
    nokta(uv: THREE.Vector2): { x: number; y: number; sik: number | null } { const x = uv.x * EW, y = (1 - uv.y) * EH; let s: number | null = null; if (x > EX + 10 * B + 0.5) for (let i = 0; i < 6; i++) if (Math.abs(EH / 2 - (tusY(i) - Y0) - y) < 0.78) s = i; return { x: (x - EX) / B, y: 8 - (y - EY) / B, sik: s }; },
    resim(): string { return (e.t.image as HTMLCanvasElement).toDataURL('image/png'); } };
}
