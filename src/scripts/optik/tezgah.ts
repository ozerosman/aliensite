// OPTİK TEZGÂHI, sahne ve arayüz (v0.28.0). Hesap optik.ts'te, katalog kurulum.ts'te.
// Kök grup santimetre birimindedir ve 0,25 ile küçültülür. Işınlar toplamalı (additive) çizilir: üst üste binen ışık parlar.
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { sahneKur, THREE, etiket } from '../sahne3b';
import { donguKur } from '../sim/dongu';
import { animAcik } from '../ayarlar.js';
import { ARALIK, HIZ, arka, ayna, cam, camKenari, celik, tabla, isinMalzemesi, karisim, leke, odaIsigi, pirinc } from './gorunum';
import { guzelAdim, tuvalHazirla, renkler, YAZI_HUD } from '../sim/grafik';
import { kis, sayi as sayi0 } from '../tezgah/ortak';
import { ayrilirkenYap } from '../sayfa';
import { BEYAZ, ND, bulusma, damlaSapma, ekle, eksenKesimi, hepsiniIzle, kirici, koseler, mercekBicim, nok, prizmaSapma, renk, type Eleman, type Iz, type Nokta, type Tip, type V3 } from './optik';
import { KURULUMLAR, TIPLER, kurulumAc, oku, yaz, yeniEleman } from './kurulum';

const OLCEK = 0.25, MASA_Z = -5, sayi = (x: number, b = 3) => sayi0(x, b).replace('.', ','), R2D = 180 / Math.PI;
const F_D_C: [number, string][] = [[486, 'mavi'], [ND, 'sarı'], [656, 'kırmızı']];
/** Beyaz demette renklerin toplamı gerçekten beyaz çıksın: kanal başına denge */
const DENGE = (() => { const t = [0, 1, 2].map((k) => BEYAZ.reduce((a, nm) => a + 0.06 + 0.94 * renk(nm)[k], 0)), o = (t[0] + t[1] + t[2]) / 3; return t.map((x) => o / x); })();
const css = (nm: number, op = 1) => { const [r, g, b] = renk(nm); return `rgba(${Math.round(60 + 195 * r)},${Math.round(60 + 195 * g)},${Math.round(60 + 195 * b)},${op})`; };

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const adresli = kok.hasAttribute('data-adres'), S3 = sahneKur($('[data-sahne]'), { kamera: { konum: [1.2, -10.4, 8.6], hedef: [0, 0.3, -0.4] }, yakinlik: [3, 32] });
  const kokG = new THREE.Group(); kokG.scale.setScalar(OLCEK); S3.sahne.add(kokG);
  let kur_ = KURULUMLAR.find((k) => k.id === kok.dataset.optik)!, el: Eleman[] = kurulumAc(kur_.id), secId = el[kur_.sec].id, degisti = false, izler: Iz[] = [];
  if (adresli) { const g = oku(new URLSearchParams(location.search).get('o')); if (g) { el = g; secId = g[Math.min(1, g.length - 1)].id; degisti = true; } }
  const secili = () => el.find((e) => e.id === secId);

  // ---------- Parçalar ----------
  const oda = odaIsigi(S3.renderer, S3.sahne), arkaT = arka(), lekeT = leke(); S3.sahne.background = arkaT; S3.renderer.localClippingEnabled = true;
  const kenarCiz = (g: THREE.BufferGeometry, op = 0.75) => new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), new THREE.LineBasicMaterial({ color: '#bfe4ff', transparent: true, opacity: op }));
  const yokEt = (g: THREE.Object3D) => { g.traverse((n) => { const m = n as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); (n as unknown as { element?: HTMLElement }).element?.remove(); }); g.removeFromParent(); };
  /** [yarıçap, x] profilini x ekseni etrafında döndürür */
  const torna = (p: [number, number][], dilim = 72) => { const g = new THREE.LatheGeometry(p.map(([r, x]) => new THREE.Vector2(Math.max(r, 1e-4), x)), dilim); g.rotateZ(-Math.PI / 2); return g; };
  const silindir = (r1: number, r2: number, boy: number, z: number, m: THREE.Material, dilim = 40) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, boy, dilim), m); s.rotation.x = Math.PI / 2; s.position.z = z; return s; };

  // ---------- Masa: koyu eloksal tabla, pirinç kenar, vida delikleri ----------
  { const m = new THREE.Mesh(new THREE.BoxGeometry(64, 33, 1), new THREE.MeshBasicMaterial({ map: tabla(), depthWrite: false })); m.position.z = MASA_Z - 0.5; m.renderOrder = -10; kokG.add(m);
    for (const [w, h, x, y] of [[64.8, 0.4, 0, -16.7], [64.8, 0.4, 0, 16.7], [0.4, 33, -32.2, 0], [0.4, 33, 32.2, 0]]) { const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.15), pirinc(true)); k.position.set(x, y, MASA_Z - 0.5); kokG.add(k); }
    const d = new THREE.InstancedMesh(new THREE.CircleGeometry(0.16, 12), new THREE.MeshBasicMaterial({ color: '#02030a', depthWrite: false }), 25 * 13), q = new THREE.Matrix4(); let i = 0; for (let x = -30; x <= 30; x += 2.5) for (let y = -15; y <= 15; y += 2.5) d.setMatrixAt(i++, q.makeTranslation(x, y, MASA_Z + 0.01)); d.renderOrder = -9; d.frustumCulled = false; kokG.add(d); }

  // ---------- Elemanların görünüşü (kendi ekseninde, cm) ----------
  function govde(e: Eleman): THREE.Group {
    const g = new THREE.Group(), p = e.p, S = (k: string) => Number(p[k]); let alt = -1.2;
    const camEkle = (geo: THREE.BufferGeometry, op?: number, renk?: string) => { const a = new THREE.Mesh(geo, cam(renk, op)), b = new THREE.Mesh(geo, camKenari(renk)); a.renderOrder = 2; b.renderOrder = 3; g.add(a, b); };
    /** Merceği tutan pirinç bilezik: iki kademeli, kenarları kırık */
    const halka = (r: number, en = 0.7, kal = 0.42, x = 0) => { g.add(new THREE.Mesh(torna([[r, x - en / 2], [r + kal * 0.7, x - en / 2], [r + kal, x - en / 2 + 0.12], [r + kal, x + en / 2 - 0.12], [r + kal * 0.7, x + en / 2], [r, x + en / 2], [r, x - en / 2]]), pirinc())); alt = -(r + kal); };
    if (e.tip === 'mercek') {
      const m = mercekBicim(p), N = 28, yuz = (R: number, xv: number): [number, number][] => Array.from({ length: N + 1 }, (_, i) => { const r = (m.h * i) / N; return [r, xv + (Number.isFinite(R) ? R - Math.sign(R) * Math.sqrt(R * R - r * r) : 0)]; });
      camEkle(torna([...yuz(m.R1, -m.t / 2), ...yuz(m.R2, m.t / 2).reverse()]), p.cam === 'sf11' ? 0.2 : 0.12, p.cam === 'sf11' ? '#c9c4ff' : undefined); halka(m.h, 0.7);
    } else if (e.tip === 'ayna') { const r = S('cap') / 2; g.add(new THREE.Mesh(torna([[0, -0.04], [r, -0.04]]), ayna()), new THREE.Mesh(torna([[r + 0.02, -0.04], [r + 0.3, -0.04], [r + 0.3, 0.55], [r * 0.5, 0.75], [0, 0.75]]), pirinc())); alt = -r - 0.3; }
    else if (e.tip === 'bolucu') { const r = S('cap') / 2; camEkle(torna([[0, -0.05], [r, -0.05], [r, 0.05], [0, 0.05]]), 0.22); halka(r, 0.4, 0.3); }
    else if (e.tip === 'cukur') {
      const f = S('f'), h = Math.min(S('cap') / 2, 1.9 * f), x = (r: number) => (p.yuzey === 'parabol' ? -(r * r) / (4 * f) : -2 * f + Math.sqrt(4 * f * f - r * r)), N = 32, yz = Array.from({ length: N + 1 }, (_, i): [number, number] => [(h * i) / N, x((h * i) / N)]), xh = x(h);
      g.add(new THREE.Mesh(torna(yz), ayna()), new THREE.Mesh(torna([[h, xh], [h + 0.35, xh], [h + 0.45, xh + 0.12], [h + 0.45, 0.9], [h * 0.7, 1.2], [0, 1.2]]), pirinc())); alt = -h - 0.45;
    } else if (e.tip === 'prizma' || e.tip === 'blok') {
      const k = koseler(e), s = new THREE.Shape(k.map(([x, y]) => new THREE.Vector2(x, y))), z = e.tip === 'blok' ? Math.min(1.6, Math.max(0.5, S('en'))) : 2.2, geo = new THREE.ExtrudeGeometry(s, { depth: 2 * z, bevelEnabled: false }); geo.translate(0, 0, -z); camEkle(geo, 0.12, p.cam === 'sf11' ? '#c9c4ff' : undefined); g.add(kenarCiz(geo));
      if (e.tip === 'prizma') { const r = S('kenar') * 0.62; g.add(silindir(r, r, 0.35, -z - 0.2, pirinc()), silindir(r + 0.12, r + 0.12, 0.12, -z - 0.36, pirinc(true))); alt = -z - 0.4; } else { for (const q of [-0.38, 0.38]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, S('en') + 0.5, 0.4), pirinc()); b.position.set(q * S('boy'), 0, -z - 0.2); g.add(b); } alt = -z - 0.4; }
    } else if (e.tip === 'damla') { camEkle(new THREE.SphereGeometry(S('r'), 64, 40), 0.08, '#8fd0ff'); g.add(silindir(S('r') * 0.35, S('r') * 0.35, 0.2, -S('r') - 0.05, pirinc())); alt = -S('r') - 0.1; }
    else if (e.tip === 'diyafram') { const r = S('delik') / 2; g.add(new THREE.Mesh(torna([[r, -0.05], [3, -0.08], [3, 0.08], [r, 0.05], [r, -0.05]]), celik())); halka(3, 0.5, 0.35); }
    else if (e.tip === 'ekran') { const a = S('en'), geo = new THREE.BoxGeometry(0.12, a, a); geo.translate(0.07, 0, 0); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#d9e2f2', roughness: 0.95, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 1; g.add(m); for (const [w, h, y, z] of [[a + 0.5, 0.25, 0, a / 2], [a + 0.5, 0.25, 0, -a / 2], [0.25, a, a / 2 + 0.12, 0], [0.25, a, -a / 2 - 0.12, 0]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.3, w, h), pirinc()); c.position.set(0.1, y, z); g.add(c); } alt = -a / 2 - 0.12; }
    else if (e.tip === 'nesne') { const b = S('boy'), c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, Math.max(0.05, b - 0.35), 12), new THREE.MeshBasicMaterial({ color: '#8fe36a' })); c.position.y = (b - 0.35) / 2; const u = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 20), new THREE.MeshBasicMaterial({ color: '#ff7a6b' })); u.position.y = b - 0.2; g.add(c, u, silindir(0.5, 0.5, 0.15, -0.2, pirinc())); alt = -0.25; }
    else { // lamba: pirinç gövde, soğutma bilezikleri, önünde ışığın çıktığı ağız
      const r = e.tip === 'paralel' ? Math.max(0.7, S('en') / 2 + 0.35) : 0.7, L = Math.max(3, r * 1.1), pr: [number, number][] = [[r - 0.2, 0], [r, 0], [r, -0.5], [r - 0.14, -0.55], [r - 0.14, -L * 0.45]]; for (let i = 0; i < 4; i++) { const x = -L * 0.45 - i * 0.32; pr.push([r, x - 0.04], [r, x - 0.18], [r - 0.14, x - 0.22]); } pr.push([r - 0.14, -L], [r * 0.6, -L - 0.25], [0, -L - 0.25]);
      const u = new THREE.Mesh(torna(pr), pirinc()); (u.material as THREE.Material).side = THREE.DoubleSide; const agiz = new THREE.Mesh(new THREE.CircleGeometry(r - 0.2, 40), new THREE.MeshBasicMaterial({ color: '#0a0c14', side: THREE.DoubleSide })); agiz.rotation.y = Math.PI / 2; agiz.position.x = -0.06; g.add(u, agiz); alt = -r;
    }
    // Ayak: çubuk, kelepçe, taban
    const xa = e.tip === 'paralel' || e.tip === 'nokta' ? -1.2 : 0, boy = alt - MASA_Z; if (boy > 0.05) for (const xk of e.tip === 'blok' && S('boy') > 6 ? [-0.38 * S('boy'), 0.38 * S('boy')] : [xa]) { const ay = new THREE.Group(); ay.add(silindir(0.26, 0.26, boy, MASA_Z + boy / 2, pirinc())); if (boy > 1) ay.add(silindir(0.48, 0.48, 0.5, MASA_Z + Math.min(1.1, boy * 0.5), pirinc(true))); ay.add(silindir(1.05, 1.15, 0.3, MASA_Z + 0.16, pirinc()), silindir(0.6, 0.75, 0.22, MASA_Z + 0.4, pirinc())); ay.position.x = xk; g.add(ay); }
    // Tutma payı: ince elemanlar da kolay yakalansın
    const tut = silindir(1.3, 1.3, 7, -1.5, new THREE.MeshBasicMaterial({ visible: false }), 10); tut.position.x = xa; g.add(tut); g.userData.id = e.id; return g;
  }
  const govdeler = new Map<number, THREE.Group>(), adlar = new THREE.Group(); kokG.add(adlar);
  const yerlestir = (e: Eleman) => { const g = govdeler.get(e.id)!; g.position.set(e.x, e.y, 0); g.rotation.z = e.a / R2D; g.visible = !el.some((q) => q.id < e.id && q.tip === e.tip && Math.hypot(q.x - e.x, q.y - e.y) < 0.6); };
  function govdeYenile(e: Eleman) { const o = govdeler.get(e.id); if (o) yokEt(o); const g = govde(e); govdeler.set(e.id, g); kokG.add(g); yerlestir(e); }
  function hepsiniKur() { for (const g of govdeler.values()) yokEt(g); govdeler.clear(); el.forEach(govdeYenile); }
  /** Tabanın önünde ad ve tek ölçü */
  function adlariYaz() {
    for (const x of [...adlar.children]) yokEt(x);
    for (const e of el) { if (!govdeler.get(e.id)!.visible) continue; const p = e.p, olcu = e.tip === 'mercek' || e.tip === 'cukur' ? `f ${sayi(Number(p.f))} cm` : e.tip === 'paralel' || e.tip === 'nokta' ? (p.renk === 'beyaz' ? 'beyaz ışık' : `${p.nm} nm`) : e.tip === 'prizma' ? `${p.tepe}° · ${String(p.cam).toUpperCase()}` : e.tip === 'blok' ? (p.cam === 'su' ? 'su' : String(p.cam).toUpperCase()) : '';
      const t = etiket(TIPLER[e.tip].ad.toLocaleUpperCase('tr'), [e.x + (e.tip === 'paralel' || e.tip === 'nokta' ? -1.2 : 0), e.y - (e.tip === 'prizma' ? Number(p.kenar) * 0.62 + 0.6 : 1.4), MASA_Z], { duz: true, renk: '#e9b659', boyut: 0.68 }); t.center.set(0.5, 0); t.element.classList.add('ot-ad'); if (olcu) { const s = document.createElement('small'); s.textContent = olcu; t.element.append(s); } adlar.add(t); }
  }

  // Seçim halkası ve döndürme kulpu
  const secG = new THREE.Group(); kokG.add(secG);
  const KULP = 4.2; { const m = () => new THREE.MeshBasicMaterial({ color: S3.renk.vurgu, transparent: true, opacity: 0.9, side: THREE.DoubleSide }), h = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.6, 64), m()); h.position.z = MASA_Z + 0.06; const c = new THREE.Mesh(new THREE.PlaneGeometry(KULP - 1.6, 0.05), m()); c.position.set((KULP + 1.6) / 2, 0, MASA_Z + 0.06); const k = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 12), m()); k.position.set(KULP, 0, MASA_Z + 0.3); k.name = 'kulp'; secG.add(h, c, k); }

  // ---------- Işınlar ----------
  const lm = isinMalzemesi(26), ym = isinMalzemesi(34, 0.16), cm = new LineMaterial({ color: '#ffffff', linewidth: 1.6, transparent: true, opacity: 0.55, depthWrite: false }); let lg = new LineSegmentsGeometry(), cg = new LineSegmentsGeometry();
  const lc = new LineSegments2(lg, lm), yc = new LineSegments2(lg, ym), cc = new LineSegments2(cg, cm); for (const [c, s] of [[lc, 5], [yc, -5], [cc, 6]] as const) { c.frustumCulled = false; c.renderOrder = s; kokG.add(c); }
  yc.scale.z = -1; yc.position.z = 2 * MASA_Z; ym.clipping = true; ym.clippingPlanes = [[1, 0, 32], [-1, 0, 32], [0, 1, 16.5], [0, -1, 16.5]].map(([x, y, d]) => new THREE.Plane(new THREE.Vector3(x, y, 0), d * OLCEK)); // cilalı tablada ışınların yansıması
  const isG = new THREE.Group(); kokG.add(isG); // buluşma işaretleri, yüzeylerde saçılan ışık, tayf adları
  let noktalar: { grup: string; n: Nokta }[] = [], cepheler: Iz[][] = [];
  function isinCiz() {
    const beyaz = el.some((e) => e.p.renk === 'beyaz'), dal = beyaz ? 12 : 1, sayac = Math.max(1, izler.length / dal), kal = beyaz ? kis(26 / Math.sqrt(sayac), 5, 13) : kis(44 / Math.sqrt(sayac), 5, 26); karisim(lm, beyaz); karisim(ym, true); lm.linewidth = kal; ym.linewidth = kal * 1.4; const par = beyaz ? kis(0.5 / Math.sqrt(sayac), 0.05, 0.26) : kis(3 / Math.sqrt(sayac), 0.3, 1);
    const p: number[] = [], c: number[] = [], z: number[] = [];
    for (const iz of izler) { const [r, g, b] = renk(iz.isin.nm).map((v, i) => (0.06 + 0.94 * v) * (beyaz ? DENGE[i] : 1)); iz.parcalar.forEach((q) => {
      const son = q.b, uz = Math.hypot(son[0] - q.a[0], son[1] - q.a[1], son[2] - q.a[2]), sonsuz = uz > 74.9, k = par * Math.sqrt(q.w), L = sonsuz ? 45 : uz; if (!(uz > 1e-6)) return; const e = ekle(q.a, [(son[0] - q.a[0]) / uz, (son[1] - q.a[1]) / uz, (son[2] - q.a[2]) / uz], L); // serbest uç sönerek biter
      p.push(...q.a, ...e); c.push(r * k, g * k, b * k, ...(sonsuz ? [0, 0, 0] : [r * k, g * k, b * k])); z.push(q.s0, q.s0 + ((q.s1 - q.s0) * L) / uz); }); }
    lg.dispose(); lg = new LineSegmentsGeometry(); if (p.length) { lg.setPositions(p); lg.setColors(c); lg.setAttribute('instanceS', new THREE.InstancedBufferAttribute(new Float32Array(z), 2)); } lc.geometry = lg; yc.geometry = lg; lc.visible = yc.visible = p.length > 0;
    for (const x of [...isG.children]) yokEt(x);
    // Camın ve aynanın yüzeyinde saçılan ışık: ışının değdiği yerler parlıyor
    { const vs = izler.flatMap((i) => i.vuruslar.map((q) => ({ q, nm: i.isin.nm }))).slice(0, 1500); if (vs.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vs.flatMap((x) => x.q.yer), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(vs.flatMap((x) => renk(x.nm).map((v) => (0.1 + 0.9 * v) * par * (beyaz ? 0.5 : 0.3))), 3)); const m = new THREE.PointsMaterial({ size: kis(kal, 7, 18), sizeAttenuation: false, map: lekeT, vertexColors: true, transparent: true, depthWrite: false }); karisim(m, true); const o = new THREE.Points(g, m); o.renderOrder = 7; isG.add(o); } }
    // Dalga cepheleri: aynı kaynaktan çıkan, düzlemdeki, dallanmayan ışınlar (beyazda yeşile en yakın renk)
    { const m = new Map<string, Iz[]>(); for (const i of izler) if (i.isin.duzlemde && i.sonlar.length === 1 && (!beyaz || i.isin.nm === 545 || el.length === 0)) { const a = `${i.isin.grup}|${i.isin.nm}`; m.set(a, [...(m.get(a) ?? []), i]); } cepheler = [...m.values()].filter((l) => l.length > 2); }
    // Tayf: prizmadan çıkan renkleri yelpaze gibi adlandır
    if (beyaz && el.some((e) => e.tip === 'prizma')) { const pr = el.find((e) => e.tip === 'prizma')!, l = [655, 598, 545, 488, 450].map((nm) => izler.filter((i) => i.isin.nm === nm && i.vuruslar.filter((v) => v.id === pr.id).length === 2)).map((q) => q[Math.floor(q.length / 2)]).filter(Boolean); l.forEach((i, k) => { const s = i.sonlar[0], o = s.bitti === 'cikti' ? ekle(s.o, s.d, 12) : s.o, yan: V3 = [-s.d[1], s.d[0], 0], u = ekle(ekle(o, s.d, 2.2), yan, (2 - k) * 1.5), c = css(i.isin.nm), ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...o), new THREE.Vector3(...u)]), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.5 })), t = etiket(`${i.isin.nm} nm`, u, { duz: true, renk: c, boyut: 0.78 }); t.center.set(0, 0.5); isG.add(ln, t); }); }
    // Ekrana düşen noktalar
    const ek = el.filter((e) => e.tip === 'ekran').map((e) => e.id), v = izler.flatMap((i) => i.vuruslar.filter((q) => ek.includes(q.id)).map((q) => ({ q, nm: i.isin.nm })));
    if (v.length) { const g = new THREE.BufferGeometry(), r: number[] = []; g.setAttribute('position', new THREE.Float32BufferAttribute(v.flatMap((x) => x.q.yer), 3)); for (const x of v) r.push(...renk(x.nm)); g.setAttribute('color', new THREE.Float32BufferAttribute(r, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthTest: false })); m.renderOrder = 8; isG.add(m); }
    // Buluşma yerleri
    noktalar = []; const camlar = new Set(el.filter((e) => ['damla', 'prizma', 'blok'].includes(e.tip)).map((e) => e.id)), gr = new Map<string, Iz[]>(); for (const i of izler) { if (!i.isin.duzlemde || i.vuruslar.length === 0 || i.vuruslar.some((v) => camlar.has(v.id)) || i.sonlar.length !== 1) continue; const a = `${i.isin.grup}|${i.isin.nm}`; gr.set(a, [...(gr.get(a) ?? []), i]); }
    const secilen = new Map<string, [string, Iz[]]>(); for (const [a, l] of gr) { const [g, nm] = a.split('|'), o = secilen.get(g); if (!o || Math.abs(Number(nm) - 560) < Math.abs(Number(o[0]) - 560)) secilen.set(g, [nm, l]); }
    for (const [g, [, l]] of secilen) { const s = l.map((i) => ({ ...i.sonlar[0], o: i.parcalar[i.parcalar.length - 1].a })).filter((x) => x.bitti !== 'yutuldu'); if (s.length < 3 || s.length < l.length * 0.5) continue; const n = bulusma(s); if (!n || Math.hypot(...n.yer) > 60 || n.yayilma > 0.45 || (!n.gercek && Math.hypot(...ekle(n.yer, s[0].o, -1)) > 25)) continue; if (s.some((x) => nok(ekle(n.yer, x.o, -1), x.d) > 0) !== s.every((x) => nok(ekle(n.yer, x.o, -1), x.d) > 0)) continue; noktalar.push({ grup: g, n }); if (!n.gercek && $<HTMLInputElement>('[data-goruntu]').checked) for (const x of s) { const d = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...x.o), new THREE.Vector3(...n.yer)]), new THREE.LineDashedMaterial({ color: '#c9d3ea', dashSize: 0.5, gapSize: 0.4, transparent: true, opacity: 0.4 })); d.computeLineDistances(); isG.add(d); } }
    if ($<HTMLInputElement>('[data-goruntu]').checked) {
      for (const { grup, n } of noktalar) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 10, 40), new THREE.MeshBasicMaterial({ color: n.gercek ? '#ffffff' : '#c9d3ea', depthTest: false, transparent: true, opacity: 0.9 })); t.position.set(...n.yer); t.renderOrder = 9; isG.add(t); if (!grup.endsWith('t')) isG.add(etiket(grup.endsWith('u') ? (n.gercek ? 'görüntü' : 'sanal görüntü') : n.gercek ? 'odak' : 'sanal odak', [n.yer[0], n.yer[1], n.yer[2] + 1.3], { duz: true, renk: '#ffe9b8', boyut: 0.82 })); }
      for (const e of el.filter((x) => x.tip === 'nesne')) { const u = noktalar.find((n) => n.grup === `${e.id}u`)?.n, t = noktalar.find((n) => n.grup === `${e.id}t`)?.n; if (!u || !t) continue; const d = new THREE.Vector3(...u.yer).sub(new THREE.Vector3(...t.yer)), l = d.length(); if (l < 0.05) continue; const a = new THREE.ArrowHelper(d.normalize(), new THREE.Vector3(...t.yer), l, u.gercek ? '#ffd45e' : '#a89a6a', Math.min(0.6, l * 0.4), Math.min(0.36, l * 0.25)); isG.add(a); }
    }
  }

  // ---------- Panel: ayarlar ----------
  const ay = $('[data-ayarlar]');
  function panelKur() {
    const e = secili(); ay.replaceChildren(); $('[data-secad]').textContent = e ? TIPLER[e.tip].ad.toLocaleUpperCase('tr') : 'BİR ELEMANA TIKLA'; $<HTMLButtonElement>('[data-sil]').hidden = !e; if (!e) return;
    const kay = (k: string, ad: string, min: number, max: number, adim: number, v: number) => { const l = document.createElement('label'); l.className = 'tz-kaydirici'; const s = document.createElement('span'); s.textContent = ad; const i = document.createElement('input'); Object.assign(i, { type: 'range', min: String(min), max: String(max), step: String(adim), value: String(v) }); i.dataset.k = k; const o = document.createElement('output'); o.dataset.o = k; l.append(s, i, o); ay.append(l); };
    for (const a of TIPLER[e.tip].ayar) { if (a.kosul && e.p[a.kosul[0]] !== a.kosul[1]) continue; if (a.sec) { const l = document.createElement('label'); l.className = 'ot-sec'; const s = document.createElement('span'); s.textContent = a.ad; const q = document.createElement('select'); q.dataset.k = a.k; for (const [v, ad] of a.sec) { const o = document.createElement('option'); o.value = v; o.textContent = ad; q.append(o); } q.value = String(e.p[a.k]); l.append(s, q); ay.append(l); } else kay(a.k, a.ad, a.min!, a.max!, a.adim!, Number(e.p[a.k])); }
    kay('_a', 'Açı', -180, 180, 0.5, e.a); ciktilar();
  }
  function ciktilar() { const e = secili(); if (!e) return; for (const o of ay.querySelectorAll<HTMLOutputElement>('[data-o]')) { const k = o.dataset.o!, a = TIPLER[e.tip].ayar.find((x) => x.k === k), v = k === '_a' ? e.a : Number(e.p[k]); o.textContent = `${sayi(v)}${k === '_a' || a?.birim === '°' ? '°' : a?.birim ? ` ${a.birim}` : ''}`; const i = ay.querySelector<HTMLInputElement>(`input[data-k="${k}"]`)!; if (document.activeElement !== i) i.value = String(v); } }

  // ---------- Panel: grafik ----------
  const gt = $<HTMLCanvasElement>('[data-grafik]'), c = gt.getContext('2d')!;
  /** Eğriler: her biri [x, y] listesi; eksen adları; işaretli nokta */
  function egriler(l: { n: [number, number][]; r: string; kesik?: boolean }[], xad: string, yad: string, isaret?: [number, number], sinir?: { x?: [number, number]; y?: [number, number] }) {
    const [w, h] = tuvalHazirla(gt, c), r = renkler(); if (!w) return; const hep = l.filter((q) => !q.kesik).flatMap((q) => q.n); if (!hep.length) return;
    let [x0, x1] = sinir?.x ?? [Math.min(...hep.map((q) => q[0])), Math.max(...hep.map((q) => q[0]))], [y0, y1] = sinir?.y ?? [Math.min(...hep.map((q) => q[1])), Math.max(...hep.map((q) => q[1]))]; if (!sinir?.x) { const p = Math.max((x1 - x0) * 0.08, 1e-3); x0 -= p; x1 += p; } if (!sinir?.y) { const p = Math.max((y1 - y0) * 0.08, 1e-3); y0 -= p; y1 += p; }
    const B = [44, 10, 18, 32], X = (v: number) => B[0] + ((v - x0) / (x1 - x0)) * (w - B[0] - B[1]), Y = (v: number) => h - B[3] - ((v - y0) / (y1 - y0)) * (h - B[2] - B[3]);
    c.font = YAZI_HUD; c.strokeStyle = r.cizgi; c.fillStyle = r.soluk; c.lineWidth = 1; const ax = guzelAdim(x1 - x0, 5), ay_ = guzelAdim(y1 - y0, 4);
    for (let v = Math.ceil(x0 / ax - 1e-6); v * ax <= x1 + 1e-9; v++) { const q = X(v * ax); c.beginPath(); c.moveTo(q, B[2]); c.lineTo(q, h - B[3]); c.stroke(); c.textAlign = q > w - B[1] - 14 ? 'right' : 'center'; c.fillText(sayi(v * ax, 4), q, h - B[3] + 13); }
    for (let v = Math.ceil(y0 / ay_ - 1e-6); v * ay_ <= y1 + 1e-9; v++) { const q = Y(v * ay_); c.beginPath(); c.moveTo(B[0], q); c.lineTo(w - B[1], q); c.stroke(); c.textAlign = 'right'; c.fillText(sayi(v * ay_, 4), B[0] - 4, q + 4); }
    c.textAlign = 'center'; c.fillText(xad, (B[0] + w) / 2, h - 4); c.textAlign = 'left'; c.fillText(yad, 4, 11);
    c.save(); c.beginPath(); c.rect(B[0], B[2], w - B[0] - B[1], h - B[2] - B[3]); c.clip(); for (const q of l) { c.strokeStyle = q.r; c.lineWidth = q.kesik ? 1.3 : 2.2; c.setLineDash(q.kesik ? [5, 5] : []); c.beginPath(); q.n.forEach(([a, b], i) => (i ? c.lineTo(X(a), Y(b)) : c.moveTo(X(a), Y(b)))); c.stroke(); } c.setLineDash([]); if (isaret) { c.fillStyle = '#fff'; c.beginPath(); c.arc(X(isaret[0]), Y(isaret[1]), 4.5, 0, 7); c.fill(); } c.restore();
  }
  let ozet = '';
  function grafik() {
    const e = secili(), kt = $('[data-grafikkutu]'); ozet = ''; kt.hidden = true; if (!e) return; const ad = (s: string) => { kt.hidden = false; $('[data-grafikad]').textContent = s; };
    if (e.tip === 'mercek') {
      const m = mercekBicim(e.p), f = Number(e.p.f), hs = Array.from({ length: 24 }, (_, i) => (m.h * 0.97 * (i + 0.5)) / 24); ad('ODAK YERİ, IŞININ YÜKSEKLİĞİNE GÖRE');
      const l = F_D_C.map(([nm]) => ({ r: css(nm), n: hs.flatMap((h) => { const x = eksenKesimi(e, h, nm); return x === null || Math.abs(x) > 4 * Math.abs(f) ? [] : [[x, h] as [number, number]]; }) })).filter((q) => q.n.length); egriler([...l, { r: '#c9d3ea', kesik: true, n: [[f, 0], [f, m.h]] }], 'ekseni kestiği yer (cm)', 'yükseklik (cm)', undefined, { y: [0, m.h] });
      const o = eksenKesimi(e, 0.01, ND), k = eksenKesimi(e, hs[hs.length - 1], ND);
      const kay = el.filter((q) => q.tip === 'nesne' || q.tip === 'nokta'), opt = el.filter((q) => ['mercek', 'cukur', 'ayna', 'prizma', 'blok', 'damla', 'bolucu'].includes(q.tip));
      if (kay.length === 1 && opt.length === 1 && Math.abs(kay[0].y - e.y) < 0.3 && Math.abs(e.a) < 0.5 && Math.abs(kay[0].a) < 0.5 && e.x > kay[0].x + 0.5) {
        const s = e.x - kay[0].x, s2 = 1 / (1 / f - 1 / s), n = noktalar.find((q) => q.grup.startsWith(String(kay[0].id)) && !q.grup.endsWith('u'))?.n; ozet = Number.isFinite(s2) && Math.abs(s2) < 500 ? `İnce mercek formülü görüntüyü mercekten ${sayi(Math.abs(s2))} cm ${s2 > 0 ? 'sonraya' : 'önceye'} koyuyor${n ? `; ışınlar ${sayi(Math.abs(n.yer[0] - e.x))} cm’de buluşuyor` : ''}.` : 'Nesne tam odakta: ışınlar paralel çıkıyor, buluşma sonsuzda.';
      } else if (o !== null && k !== null) ozet = f > 0 ? `Kenardan geçen ışın ekseni ${sayi(o - k, 2)} cm daha önce kesiyor (küresel sapınç). Kesikli çizgi ince mercek formülünün dediği yer.` : 'Iraksak mercek: ışınlar geriye uzatınca buluşuyor, yer bu yüzden eksi.';
    } else if (e.tip === 'cukur') {
      const hs = Array.from({ length: 30 }, (_, i) => (Math.min(Number(e.p.cap) / 2, 1.9 * Number(e.p.f)) * 0.99 * (i + 0.5)) / 30), g = (yuzey: string) => hs.flatMap((h) => { const x = eksenKesimi({ ...e, p: { ...e.p, yuzey } }, h, ND); return x === null ? [] : [[x, h] as [number, number]]; }); ad('ODAK YERİ: KÜRE VE PARABOL');
      const k = g('kure'), p = g('parabol'), top = p.map(([, h]): [number, number] => [Number(e.p.f), h]); egriler([{ r: css(ND, e.p.yuzey === 'kure' ? 1 : 0.35), n: k }, { r: `rgba(107,217,140,${e.p.yuzey === 'parabol' ? 1 : 0.35})`, n: top }], 'tepeden uzaklık (cm)', 'yükseklik (cm)', undefined, { y: [0, Number(e.p.cap) / 2] });
      ozet = e.p.yuzey === 'parabol' ? 'Parabol, eksene paralel gelen her ışını tek noktaya gönderiyor.' : `Küre ayna kenarda ışığı ${sayi(k[0][0] - k[k.length - 1][0], 2)} cm öne düşürüyor. Yüzeyi parabol yap.`;
    } else if (e.tip === 'prizma') {
      const T = Number(e.p.tepe), n = kirici(String(e.p.cam), ND), t = Array.from({ length: 179 }, (_, i) => (i + 1) / 2).map((i) => [i, prizmaSapma(T, n, i)] as [number, number | null]).filter((q): q is [number, number] => q[1] !== null); ad('SAPMA, GELİŞ AÇISINA GÖRE');
      const i0 = Math.asin(Math.min(1, n * Math.sin((T / 2) * (Math.PI / 180)))) * R2D, d0 = prizmaSapma(T, n, i0); let is: [number, number] | undefined;
      const iz = izler.filter((q) => q.vuruslar.filter((v) => v.id === e.id).length === 2 && q.vuruslar.every((v) => v.id !== e.id || !v.tam)).sort((a, b) => Math.abs(a.isin.nm - ND) - Math.abs(b.isin.nm - ND))[0];
      if (iz) { const j = iz.vuruslar.findIndex((v) => v.id === e.id), yn = (q: { a: V3; b: V3 }) => { const v = ekle(q.b, q.a, -1), l = Math.hypot(...v); return v.map((x) => x / l) as V3; }, a = yn(iz.parcalar[j]), ic = yn(iz.parcalar[j + 1]), b = yn(iz.parcalar[j + 2]), nn = kirici(String(e.p.cam), iz.isin.nm), sap = Math.acos(kis(nok(a, b), -1, 1)) * R2D, k = Math.acos(kis(nok(a, ic), -1, 1)); is = [Math.atan2(nn * Math.sin(k), nn * Math.cos(k) - 1) * R2D, sap]; ozet = `Işın ${sayi(is[0])}° ile giriyor, ${sayi(sap)}° sapıyor.${d0 !== null ? ` En küçük sapma ${sayi(d0)}°, geliş ${sayi(i0)}° olunca.` : ''}`; } else ozet = 'Işın prizmanın iki yan yüzünden geçmiyor; prizmayı ya da kaynağı çevir.';
      egriler([{ r: css(ND), n: t }], 'geliş açısı (°)', 'sapma (°)', is, { x: [0, 90], y: [Math.floor((d0 ?? 0) - 3), Math.min(180, Math.max(...t.map((q) => q[1])))] });
    } else if (e.tip === 'damla') {
      const k = Number(e.p.ic); ad('SAPMA, ÇARPMA YÜKSEKLİĞİNE GÖRE'); const g = (nm: number) => Array.from({ length: 199 }, (_, i) => [(i + 0.5) / 199, damlaSapma(kirici('su', nm), (i + 0.5) / 199, k)] as [number, number]); egriler([[656], [ND], [450]].map(([nm]) => ({ r: css(nm), n: g(nm) })), 'yükseklik / yarıçap', 'sapma (°)', undefined, k === 1 ? { x: [0.6, 1], y: [136, 150] } : k === 2 ? { x: [0.8, 1], y: [228, 250] } : { x: [0, 1] });
      const en = (nm: number) => Math.min(...g(nm).map((q) => q[1])); ozet = k === 1 ? `Eğrinin dibi yatay: orada birçok ışın aynı yöne çıkıyor. Güneşin tam karşısından ölçünce kırmızı ${sayi(180 - en(656))}°, mor taraf ${sayi(180 - en(420))}°.` : k === 2 ? 'İki iç yansıma: ikinci gökkuşağı. Renklerin sırası ters.' : 'İç yansıma yok: ışık doğrudan geçiyor, belirli bir yönde yığılmıyor.';
    } else if (e.tip === 'blok' || ((e.tip === 'paralel' || e.tip === 'nokta') && el.some((q) => q.tip === 'blok'))) { const bl = e.tip === 'blok' ? e : el.find((q) => q.tip === 'blok')!, v = izler.flatMap((i) => i.vuruslar.filter((q) => q.id === bl.id)), n = kirici(String(bl.p.cam), ND); ozet = `Dikten ölçülen sınır açısı ${sayi(Math.asin(1 / n) * R2D)}°. ${v.some((q) => q.tam) ? `İçeride ${v.filter((q) => q.tam).length} tam yansıma var.` : 'Şu an tam yansıma yok.'}`; }
    else if (e.tip === 'ekran') { const l = lekeCiz(gt, c, e); if (l === null) { ozet = 'Ekrana ışın düşmüyor.'; return; } ad('EKRANDA NE VAR'); lekeCiz(gt, c, e); ozet = `Lekenin yayılması ${l < 0.1 ? `${sayi(l * 10, 2)} mm` : `${sayi(l, 2)} cm`}. Ekranı ileri geri sürükle; en küçük olduğu yer en iyi odak.${el.some((q) => q.p.demet === 'uc') ? '' : ' Kaynağı “Üç boyutlu” yapınca leke tam görünür.'}`;
    } else if (e.tip === 'diyafram') ozet = 'Deliği küçült: kenardan geçen ışınlar elenir, görüntü keskinleşir ama kararır.'; else if (e.tip === 'nesne') ozet = 'Okun ucu kırmızı, dibi yeşil ışın yolluyor; hangisinin nereye gittiği karışmasın diye.';
  }

  /** Ekrana düşen ışık; lekenin rms yayılmasını (cm) döndürür */
  function lekeCiz(t: HTMLCanvasElement, c: CanvasRenderingContext2D, e: Eleman): number | null {
    const v = izler.flatMap((i) => i.vuruslar.filter((q) => q.id === e.id).map((q) => ({ y: q.y, z: q.z, nm: i.isin.nm }))); if (!v.length) return null; const my = v.reduce((t, q) => t + q.y, 0) / v.length, mz = v.reduce((t, q) => t + q.z, 0) / v.length, rms = Math.sqrt(v.reduce((t, q) => t + (q.y - my) ** 2 + (q.z - mz) ** 2, 0) / v.length);
    const [w, h] = tuvalHazirla(t, c), r = renkler(); if (!w) return rms; const en = Math.max(0.01, ...v.map((q) => Math.max(Math.abs(q.y - my) * Math.min(1, h / w), Math.abs(q.z - mz)))) * 1.25, s = (h / 2 - 14) / en, bar = 10 ** Math.floor(Math.log10(en)), beyaz = new Set(v.map((q) => q.nm)).size > 2;
    c.globalCompositeOperation = beyaz ? 'screen' : 'lighten'; for (const q of v) { const x = w / 2 - (q.y - my) * s, y = h / 2 - (q.z - mz) * s, g = c.createRadialGradient(x, y, 0, x, y, 9); g.addColorStop(0, css(q.nm, beyaz ? 0.5 : 1)); g.addColorStop(0.25, css(q.nm, beyaz ? 0.25 : 0.5)); g.addColorStop(1, css(q.nm, 0)); c.fillStyle = g; c.fillRect(x - 9, y - 9, 18, 18); } c.globalCompositeOperation = 'source-over';
    c.strokeStyle = r.metin; c.lineWidth = 1.5; c.beginPath(); c.moveTo(12, h - 12); c.lineTo(12 + bar * s, h - 12); c.stroke(); c.font = YAZI_HUD; c.fillStyle = r.soluk; c.textAlign = 'left'; c.fillText(bar >= 1 ? `${bar} cm` : `${sayi(bar * 10)} mm`, 12, h - 18); return rms;
  }
  // Çıkış yönü pusulası: düzenekten çıkan her ışın bir çizgi
  const pt = $<HTMLCanvasElement>('[data-pusula]'), pc = pt.getContext('2d')!;
  function pusula() {
    const ek = el.find((e) => e.tip === 'ekran' && e.id !== secId), l = ek ? lekeCiz(pt, pc, ek) : null; if (ek && l !== null) { $('[data-pusulaad]').textContent = 'EKRANDA'; $('[data-pusulasoz]').textContent = `yayılma ${l < 0.1 ? `${sayi(l * 10, 2)} mm` : `${sayi(l, 2)} cm`}`; return; }
    $('[data-pusulaad]').textContent = 'ÇIKIŞ YÖNÜ'; const [w, h] = tuvalHazirla(pt, pc), r = renkler(); if (!w) return; const R = h / 2 - 12, x = w / 2, y = h / 2, s = izler.flatMap((i) => i.sonlar.filter((q) => q.bitti === 'cikti').map((q) => ({ a: Math.atan2(q.d[1], q.d[0]), nm: i.isin.nm, w: q.w })));
    pc.strokeStyle = r.cizgi; pc.lineWidth = 1; for (const k of [1, 0.55]) { pc.beginPath(); pc.arc(x, y, R * k, 0, 7); pc.stroke(); } pc.beginPath(); pc.moveTo(x - R, y); pc.lineTo(x + R, y); pc.moveTo(x, y - R); pc.lineTo(x, y + R); pc.stroke(); const n = Math.max(1, s.length), beyaz = new Set(s.map((q) => q.nm)).size > 2; pc.globalCompositeOperation = beyaz ? 'screen' : 'lighten';
    for (const q of s) { pc.strokeStyle = css(q.nm, kis(5 / Math.sqrt(n), 0.2, 0.95) * Math.sqrt(q.w)); pc.lineWidth = 1.6; pc.beginPath(); pc.moveTo(x, y); pc.lineTo(x + R * Math.cos(q.a), y - R * Math.sin(q.a)); pc.stroke(); pc.fillStyle = css(q.nm, 0.9); pc.beginPath(); pc.arc(x + R * Math.cos(q.a), y - R * Math.sin(q.a), 2.6, 0, 7); pc.fill(); } pc.globalCompositeOperation = 'source-over';
    let sx = 0, sy = 0; for (const q of s) { sx += Math.cos(q.a); sy += Math.sin(q.a); } const m = Math.atan2(sy, sx), sp = s.map((q) => { let d = q.a - m; d = Math.atan2(Math.sin(d), Math.cos(d)); return d; }); $('[data-pusulasoz]').textContent = s.length ? `${sayi((Math.max(...sp) - Math.min(...sp)) * R2D)}° içine yayılıyor` : 'dışarı ışın çıkmıyor';
  }

  // ---------- Işığın akışı ----------
  let uT = animAcik() ? 0 : 1e5, akis = true;
  const bas = () => { uT = animAcik() ? 0 : 1e5; };
  const yerBul = (i: Iz, s: number): V3 | null => { for (const q of i.parcalar) if (s <= q.s1) return s < q.s0 ? null : ekle(q.a, ekle(q.b, q.a, -1), (s - q.s0) / (q.s1 - q.s0)); return null; };
  function zamanYaz() {
    lm.uniforms.uT.value = ym.uniforms.uT.value = uT; const p: number[] = [], faz = uT > 9e4 ? 0 : uT % ARALIK;
    for (const l of cepheler) { const son = Math.max(...l.map((i) => i.parcalar[i.parcalar.length - 1].s0)) + 26; for (let s = faz; s < Math.min(uT + 1e-6, son); s += ARALIK) { let o: V3 | null = null; for (const i of l) { const q = yerBul(i, s); if (q && o && Math.hypot(q[0] - o[0], q[1] - o[1]) < 2.2) p.push(...o, ...q); o = q; } } }
    cg.dispose(); cg = new LineSegmentsGeometry(); if (p.length) cg.setPositions(p); cc.geometry = cg; cc.visible = p.length > 0; $('[data-sure]').textContent = uT > 9e4 ? '—' : `${sayi0(uT / 29.9792458, 3).replace('.', ',')} ns`; S3.iste();
  }
  const dongu = donguKur({ eleman: $('[data-sahne]'), adim: (dt) => { if (!akis || !animAcik()) return; uT += dt * HIZ; if (uT > 5e4) uT -= 4e4 - (4e4 % ARALIK); zamanYaz(); } });
  const serit = () => kok.querySelectorAll<HTMLElement>('[data-kur]').forEach((b) => b.setAttribute('aria-pressed', String(!degisti && b.dataset.kur === kur_.id)));

  // ---------- Çizim döngüsü ----------
  let kare = 0; const iste = () => { if (!kare) kare = requestAnimationFrame(() => { kare = 0; ciz(); }); };
  function ciz() {
    izler = hepsiniIzle(el); isinCiz(); adlariYaz(); grafik(); pusula(); zamanYaz(); ciktilar(); const e = secili(); secG.visible = !!e; if (e) { secG.position.set(e.x, e.y, 0); secG.rotation.z = e.a / R2D; }
    const t = [degisti ? '' : kur_.cumle, ozet].filter(Boolean).join(' ') || 'Bir elemana tıkla ya da aşağıdaki “+ Ekle”den yenisini koy.', m = $('[data-cumle]'); if (m.textContent !== t) m.textContent = t; S3.iste();
  }
  let zaman = 0; function adres() { if (!adresli) return; clearTimeout(zaman); zaman = window.setTimeout(() => { const u = new URL(location.href); u.searchParams.set('o', yaz(el)); history.replaceState(history.state, '', u); }, 250); }
  const oyna = () => { if (!degisti) { degisti = true; serit(); } adres(); iste(); };
  const sec = (id: number) => { if (id === secId) return; secId = id; panelKur(); iste(); };
  function ac(id: string) { kur_ = KURULUMLAR.find((k) => k.id === id)!; el = kurulumAc(id); secId = el[kur_.sec].id; degisti = false; hepsiniKur(); panelKur(); adres(); yon = kur_.kamera ?? 'egik'; bas(); ciz(); kadraj(); serit(); }

  kok.addEventListener('input', (o) => { const t = o.target as HTMLInputElement, e = secili(); if (t.hasAttribute('data-goruntu')) return iste(); const k = t.dataset.k; if (!k || !e) return; if (k === '_a') { e.a = Number(t.value); yerlestir(e); } else { const a = TIPLER[e.tip].ayar.find((x) => x.k === k)!; e.p[k] = a.sec ? t.value : Number(t.value); govdeYenile(e); if (a.sec) panelKur(); } oyna(); });
  $('[data-ekle]').addEventListener('change', (o) => { const s = o.target as HTMLSelectElement, tip = s.value as Tip; s.value = ''; if (!tip || el.length >= 24) return; const b = secili(); let x = b ? b.x + 6 : 0, y = b?.y ?? 0; if (x > 28) { x = 0; y = 6; } while (el.some((q) => Math.hypot(q.x - x, q.y - y) < 2)) { y += 3; if (y > 14) { y = -14; x -= 3; } } const e = yeniEleman(tip, x, y); el.push(e); govdeYenile(e); secId = e.id; panelKur(); oyna(); });
  const sil = () => { const e = secili(); if (!e) return; yokEt(govdeler.get(e.id)!); govdeler.delete(e.id); el = el.filter((q) => q !== e); secId = -1; panelKur(); oyna(); };
  const tam = $<HTMLButtonElement>('[data-tam]'); tam.hidden = !document.fullscreenEnabled; const tamD = () => { const a = document.fullscreenElement === kok; tam.setAttribute('aria-pressed', String(a)); tam.textContent = a ? 'Tam ekrandan çık' : 'Tam ekran'; iste(); setTimeout(() => kadraj(0.4), 120); }; document.addEventListener('fullscreenchange', tamD);
  /** Kamerayı bütün elemanlar sığacak uzaklığa koyar; yön: hedeften kameraya */
  const YON: Record<string, V3> = { ust: [0, -0.02, 1], egik: [-0.16, -1, 0.34], yuksek: [-0.12, -0.8, 0.8], masa: [0, -1, 0.1] };
  let yon = kur_.kamera ?? 'egik'; function kadraj(sure?: number) {
    const xs = el.flatMap((e) => (e.tip === 'blok' ? [e.x - Number(e.p.boy) / 2, e.x + Number(e.p.boy) / 2] : [e.x - (e.tip === 'paralel' ? 3 + Number(e.p.en) * 0.3 : e.tip === 'nokta' ? 3 : 0), e.x + (e.tip === 'damla' ? 3 : 0)])).concat(noktalar.map((q) => kis(q.n.yer[0], -34, 34)), el.length < 2 || el.some((e) => e.tip === 'ekran') ? [] : [Math.max(...el.map((e) => e.x)) + 8]), ys = el.map((e) => e.y), a = Math.min(-8, ...xs), b = Math.max(6, ...xs), y0 = Math.min(0, ...ys), y1 = Math.max(0, ...ys), k = S3.kamera, tg = Math.tan((k.fov * Math.PI) / 360);
    const dik = Math.abs(YON[yon][2]) / Math.hypot(...YON[yon]), en = ((b - a) / 2 + 2.4) * OLCEK, boy = (((y1 - y0) / 2 + 3) * dik + 5.4 * (1 - dik) + 1) * OLCEK, d = Math.max(en / (tg * k.aspect), boy / tg) * (yon === 'ust' ? 1 : 1.12) + (yon === 'ust' ? 0 : ((y1 - y0) / 2) * OLCEK * 0.8), h: V3 = [((a + b) / 2) * OLCEK, ((y0 + y1) / 2) * OLCEK, yon === 'ust' ? 0 : -0.45], u = YON[yon], l = Math.hypot(...u);
    S3.kameraGit([h[0] + (u[0] / l) * d, h[1] + (u[1] / l) * d, h[2] + (u[2] / l) * d], h, sure);
  }
  kok.addEventListener('click', (o) => { const b = (o.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b) return; if (b.hasAttribute('data-sil')) sil(); else if (b.dataset.bak) { yon = b.dataset.bak as typeof yon; kadraj(); } else if (b.dataset.kur) ac(b.dataset.kur); else if (b.hasAttribute('data-yolla')) bas(); else if (b.hasAttribute('data-akis')) { akis = !akis; b.setAttribute('aria-pressed', String(akis)); if (!akis) zamanYaz(); } else if (b === tam) { if (document.fullscreenElement) void document.exitFullscreen(); else void kok.requestFullscreen(); } });

  // ---------- Fare ----------
  const tv = S3.renderer.domElement, isin = new THREE.Raycaster(), duz = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), v = new THREE.Vector3(); let tut: { e: Eleman; dx: number; dy: number; don: boolean; z: number } | null = null;
  const at = (o: PointerEvent) => { const r = tv.getBoundingClientRect(); isin.setFromCamera(new THREE.Vector2(((o.clientX - r.left) / r.width) * 2 - 1, 1 - ((o.clientY - r.top) / r.height) * 2), S3.kamera); };
  const masada = (z: number): [number, number] | null => { duz.constant = -z * OLCEK; return isin.ray.intersectPlane(duz, v) ? [v.x / OLCEK, v.y / OLCEK] : null; };
  const altinda = (): { e: Eleman; don: boolean } | null => { const s = secili(); if (s && secG.visible && isin.intersectObject(secG.getObjectByName('kulp')!).length) return { e: s, don: true }; const h = isin.intersectObjects([...govdeler.values()], true)[0]; let q: THREE.Object3D | null = h?.object ?? null; while (q && q.userData.id === undefined) q = q.parent; const e = q && el.find((x) => x.id === q!.userData.id); return e ? { e, don: false } : null; };
  tv.addEventListener('pointerdown', (o) => { at(o); const k = altinda(); if (!k) return; const z = k.don ? MASA_Z : 0, p = masada(z); if (!p) return; S3.kontrol.enabled = false; tv.setPointerCapture(o.pointerId); sec(k.e.id); tut = { e: k.e, dx: k.e.x - p[0], dy: k.e.y - p[1], don: k.don, z }; });
  tv.addEventListener('pointermove', (o) => {
    at(o); if (!tut) { if (!o.buttons) { const k = altinda(); tv.style.cursor = k ? (k.don ? 'grab' : 'move') : ''; } return; } const p = masada(tut.z); if (!p) return; const e = tut.e;
    if (tut.don) { let a = Math.atan2(p[1] - e.y, p[0] - e.x) * R2D; const y = Math.round(a / 15) * 15; if (!o.altKey && Math.abs(a - y) < 1.2) a = y; e.a = Math.round(a * 2) / 2; }
    else { e.x = kis(p[0] + tut.dx, -30, 30); e.y = kis(p[1] + tut.dy, -15, 15); if (!o.altKey && Math.abs(e.y) < 0.4) e.y = 0; } // Alt basılıyken yakalama yok
    yerlestir(e); oyna();
  });
  const birak = () => { if (tut) S3.kontrol.enabled = true; tut = null; }; tv.addEventListener('pointerup', birak); tv.addEventListener('pointercancel', birak);
  $('[data-sahne]').addEventListener('keydown', (o) => { const e = secili(), a = o as KeyboardEvent; if (!e || a.ctrlKey || a.metaKey) return; const k = a.shiftKey ? 0.05 : 0.5; if (a.key === 'ArrowLeft') e.x = kis(e.x - k, -30, 30); else if (a.key === 'ArrowRight') e.x = kis(e.x + k, -30, 30); else if (a.key === 'ArrowUp') e.y = kis(e.y + k, -15, 15); else if (a.key === 'ArrowDown') e.y = kis(e.y - k, -15, 15); else if (a.key.toLowerCase() === 'q') e.a += a.shiftKey ? 0.5 : 2; else if (a.key.toLowerCase() === 'e') e.a -= a.shiftKey ? 0.5 : 2; else if (a.key === 'Delete' || a.key === 'Backspace') { a.preventDefault(); return sil(); } else return; a.preventDefault(); yerlestir(e); oyna(); });
  const boyut = new ResizeObserver(iste); boyut.observe(gt); boyut.observe(pt); boyut.observe(tv);
  ayrilirkenYap(() => { cancelAnimationFrame(kare); clearTimeout(zaman); boyut.disconnect(); document.removeEventListener('fullscreenchange', tamD); dongu.durdur(); yokEt(kokG); lm.dispose(); ym.dispose(); cm.dispose(); oda(); arkaT.dispose(); lekeT.dispose(); S3.yokEt(); });
  hepsiniKur(); panelKur(); iste(); requestAnimationFrame(() => kadraj(0.01)); serit();
}
