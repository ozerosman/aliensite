// OPTİK TEZGÂHI, sahne ve arayüz (v0.28.0). Hesap optik.ts'te, katalog kurulum.ts'te.
// Kök grup santimetre birimindedir ve 0,25 ile küçültülür. Işınlar toplamalı (additive) çizilir: üst üste binen ışık parlar.
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { sahneKur, THREE, etiket } from '../sahne3b';
import { guzelAdim, tuvalHazirla, renkler, YAZI_HUD } from '../sim/grafik';
import { kis, sayi as sayi0 } from '../tezgah/ortak';
import { ayrilirkenYap } from '../sayfa';
import { ND, bulusma, damlaSapma, ekle, eksenKesimi, hepsiniIzle, kirici, koseler, mercekBicim, nok, prizmaSapma, renk, type Eleman, type Iz, type Nokta, type Tip, type V3 } from './optik';
import { KURULUMLAR, TIPLER, kurulumAc, oku, yaz, yeniEleman } from './kurulum';

const OLCEK = 0.25, MASA_Z = -5, sayi = (x: number, b = 3) => sayi0(x, b).replace('.', ','), R2D = 180 / Math.PI;
const F_D_C: [number, string][] = [[486, 'mavi'], [ND, 'sarı'], [656, 'kırmızı']];
const css = (nm: number, op = 1) => { const [r, g, b] = renk(nm); return `rgba(${Math.round(60 + 195 * r)},${Math.round(60 + 195 * g)},${Math.round(60 + 195 * b)},${op})`; };

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const adresli = kok.hasAttribute('data-adres'), S3 = sahneKur($('[data-sahne]'), { kamera: { konum: [1.2, -10.4, 8.6], hedef: [0, 0.3, -0.4] }, yakinlik: [3, 32] });
  const kokG = new THREE.Group(); kokG.scale.setScalar(OLCEK); S3.sahne.add(kokG);
  let kur_ = KURULUMLAR.find((k) => k.id === kok.dataset.optik)!, el: Eleman[] = kurulumAc(kur_.id), secId = el[kur_.sec].id, degisti = false, izler: Iz[] = [];
  if (adresli) { const g = oku(new URLSearchParams(location.search).get('o')); if (g) { el = g; secId = g[Math.min(1, g.length - 1)].id; degisti = true; } }
  const secili = () => el.find((e) => e.id === secId);

  // ---------- Malzemeler ----------
  const cam = (op = 0.2) => new THREE.MeshPhongMaterial({ color: '#a9d4ff', specular: '#ffffff', shininess: 120, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false });
  const metal = (c = '#2a3142') => new THREE.MeshPhongMaterial({ color: c, specular: '#8fa0c0', shininess: 40 });
  const gumus = () => new THREE.MeshPhongMaterial({ color: '#c9d3e6', specular: '#ffffff', shininess: 160, side: THREE.DoubleSide });
  const kenarCiz = (g: THREE.BufferGeometry, op = 0.55) => new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), new THREE.LineBasicMaterial({ color: '#cfe4ff', transparent: true, opacity: op }));
  const yokEt = (g: THREE.Object3D) => { g.traverse((n) => { const m = n as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); (n as unknown as { element?: HTMLElement }).element?.remove(); }); g.removeFromParent(); };
  /** [yarıçap, x] profilini x ekseni etrafında döndürür */
  const torna = (p: [number, number][], dilim = 64) => { const g = new THREE.LatheGeometry(p.map(([r, x]) => new THREE.Vector2(Math.max(r, 1e-4), x)), dilim); g.rotateZ(-Math.PI / 2); return g; };

  // ---------- Masa ----------
  { const m = new THREE.Mesh(new THREE.BoxGeometry(64, 33, 1.4), new THREE.MeshLambertMaterial({ color: '#141a28' })); m.position.z = MASA_Z - 0.7; kokG.add(m);
    const d = new THREE.InstancedMesh(new THREE.CircleGeometry(0.2, 12), new THREE.MeshBasicMaterial({ color: '#05070d' }), 25 * 13), q = new THREE.Matrix4(); let i = 0; for (let x = -30; x <= 30; x += 2.5) for (let y = -15; y <= 15; y += 2.5) d.setMatrixAt(i++, q.makeTranslation(x, y, MASA_Z + 0.02)); kokG.add(d); }

  // ---------- Elemanların görünüşü (kendi ekseninde, cm) ----------
  function govde(e: Eleman): THREE.Group {
    const g = new THREE.Group(), p = e.p, S = (k: string) => Number(p[k]); let alt = -1.2;
    const halka = (r: number, x = 0, en = 0.5) => { const h = new THREE.Mesh(torna([[r, x - en / 2], [r + 0.28, x - en / 2], [r + 0.28, x + en / 2], [r, x + en / 2]]), metal()); g.add(h); alt = -(r + 0.28); };
    if (e.tip === 'mercek') {
      const m = mercekBicim(p), N = 24, yuz = (R: number, xv: number): [number, number][] => Array.from({ length: N + 1 }, (_, i) => { const r = (m.h * i) / N; return [r, xv + (Number.isFinite(R) ? R - Math.sign(R) * Math.sqrt(R * R - r * r) : 0)]; });
      const geo = torna([...yuz(m.R1, -m.t / 2), ...yuz(m.R2, m.t / 2).reverse()]); g.add(new THREE.Mesh(geo, cam(p.cam === 'sf11' ? 0.3 : 0.22))); halka(m.h, 0, 0.45);
    } else if (e.tip === 'ayna' || e.tip === 'bolucu') {
      const r = S('cap') / 2; g.add(new THREE.Mesh(torna([[0, -0.05], [r, -0.05], [r, 0.05], [0, 0.05]]), e.tip === 'ayna' ? gumus() : cam(0.3))); if (e.tip === 'ayna') g.add(new THREE.Mesh(torna([[0, 0.06], [r, 0.06], [r, 0.4], [0, 0.4]]), metal())); alt = -r; if (e.tip === 'bolucu') halka(r, 0, 0.25);
    } else if (e.tip === 'cukur') {
      const f = S('f'), h = Math.min(S('cap') / 2, 1.9 * f), x = (r: number) => (p.yuzey === 'parabol' ? -(r * r) / (4 * f) : -2 * f + Math.sqrt(4 * f * f - r * r)), N = 32, yz = Array.from({ length: N + 1 }, (_, i): [number, number] => [(h * i) / N, x((h * i) / N)]);
      g.add(new THREE.Mesh(torna(yz), gumus()), new THREE.Mesh(torna([...yz.map(([r, q]): [number, number] => [r, q + 0.04]).reverse(), [0, 0.7], [h, 0.7], [h, x(h)]].reverse() as [number, number][]), metal())); alt = -h;
    } else if (e.tip === 'prizma' || e.tip === 'blok') {
      const k = koseler(e), s = new THREE.Shape(k.map(([x, y]) => new THREE.Vector2(x, y))), z = e.tip === 'blok' ? 1.6 : 2.2, geo = new THREE.ExtrudeGeometry(s, { depth: 2 * z, bevelEnabled: false }); geo.translate(0, 0, -z); g.add(new THREE.Mesh(geo, cam(0.2)), kenarCiz(geo)); alt = -z;
    } else if (e.tip === 'damla') { g.add(new THREE.Mesh(new THREE.SphereGeometry(S('r'), 48, 32), cam(0.18))); alt = -S('r'); }
    else if (e.tip === 'diyafram') { const r = S('delik') / 2; g.add(new THREE.Mesh(torna([[r, -0.06], [3.2, -0.06], [3.2, 0.06], [r, 0.06], [r, -0.06]]), metal('#1d2333'))); alt = -3.2; }
    else if (e.tip === 'ekran') { const a = S('en'), geo = new THREE.BoxGeometry(0.12, a, a); geo.translate(0.07, 0, 0); g.add(new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color: '#dfe6f2', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })), kenarCiz(geo, 0.7)); alt = -a / 2; }
    else if (e.tip === 'nesne') { const b = S('boy'), c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, Math.max(0.05, b - 0.35), 10), new THREE.MeshBasicMaterial({ color: '#ffd45e' })); c.position.y = (b - 0.35) / 2; const u = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 14), new THREE.MeshBasicMaterial({ color: '#ff7a6b' })); u.position.y = b - 0.2; g.add(c, u); alt = -0.1; }
    else { const w = e.tip === 'paralel' ? Math.max(1.2, S('en') + 0.6) : 1.2, geo = new THREE.BoxGeometry(2.6, w, 1.6); geo.translate(-1.35, 0, 0); g.add(new THREE.Mesh(geo, metal('#333c52')), kenarCiz(geo, 0.35)); alt = -0.8; }
    // Ayak
    const xa = e.tip === 'paralel' || e.tip === 'nokta' ? -1.35 : 0, boy = alt - MASA_Z; if (boy > 0.05) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, boy, 14), metal('#46506a')); d.rotation.x = Math.PI / 2; d.position.set(xa, 0, MASA_Z + boy / 2); const t = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.35, 28), metal('#2c3448')); t.rotation.x = Math.PI / 2; t.position.set(xa, 0, MASA_Z + 0.18); g.add(d, t); }
    // Tutma payı: ince elemanlar da kolay yakalansın
    const tut = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 7, 10), new THREE.MeshBasicMaterial({ visible: false })); tut.rotation.x = Math.PI / 2; tut.position.set(xa, 0, -1.5); g.add(tut);
    g.userData.id = e.id; return g;
  }
  const govdeler = new Map<number, THREE.Group>();
  const yerlestir = (e: Eleman) => { const g = govdeler.get(e.id)!; g.position.set(e.x, e.y, 0); g.rotation.z = e.a / R2D; };
  function govdeYenile(e: Eleman) { const o = govdeler.get(e.id); if (o) yokEt(o); const g = govde(e); govdeler.set(e.id, g); kokG.add(g); yerlestir(e); }
  function hepsiniKur() { for (const g of govdeler.values()) yokEt(g); govdeler.clear(); el.forEach(govdeYenile); }

  // Seçim halkası ve döndürme kulpu
  const secG = new THREE.Group(); kokG.add(secG);
  const KULP = 5; { const h = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.95, 48), new THREE.MeshBasicMaterial({ color: S3.renk.vurgu, transparent: true, opacity: 0.9, side: THREE.DoubleSide })); h.position.z = MASA_Z + 0.06; const c = new THREE.Mesh(new THREE.PlaneGeometry(KULP - 1.95, 0.08), new THREE.MeshBasicMaterial({ color: S3.renk.vurgu, transparent: true, opacity: 0.5 })); c.position.set((KULP + 1.95) / 2, 0, MASA_Z + 0.06); const k = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), new THREE.MeshBasicMaterial({ color: S3.renk.vurgu })); k.position.set(KULP, 0, MASA_Z + 0.3); k.name = 'kulp'; secG.add(h, c, k); }

  // ---------- Işınlar ----------
  const lm = new LineMaterial({ vertexColors: true, linewidth: 2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); let lg = new LineSegmentsGeometry(); const lc = new LineSegments2(lg, lm); lc.frustumCulled = false; lc.renderOrder = 5; kokG.add(lc);
  const isG = new THREE.Group(); kokG.add(isG); // buluşma işaretleri ve ekrandaki noktalar
  let noktalar: { grup: string; n: Nokta }[] = [];
  function isinCiz() {
    const beyaz = el.some((e) => e.p.renk === 'beyaz'), sayac = Math.max(1, izler.length), par = beyaz ? kis(2.6 / Math.sqrt(sayac), 0.05, 0.85) : 1;
    lm.blending = beyaz ? THREE.AdditiveBlending : THREE.NormalBlending; lm.opacity = beyaz ? 1 : kis(6 / Math.sqrt(sayac), 0.35, 0.9); // beyaz ışıkta renkler toplanır; tek renkte üst üste binince renk kaymasın
    const p: number[] = [], c: number[] = [];
    for (const iz of izler) { const [r, g, b] = renk(iz.isin.nm); iz.parcalar.forEach((q) => {
      const son = q.b, uz = Math.hypot(son[0] - q.a[0], son[1] - q.a[1], son[2] - q.a[2]), sonsuz = uz > 74.9, k = par * Math.sqrt(q.w), L = sonsuz ? 45 : uz, e = ekle(q.a, [(son[0] - q.a[0]) / uz, (son[1] - q.a[1]) / uz, (son[2] - q.a[2]) / uz], L); // serbest uç sönerek biter
      if (!(uz > 1e-6)) return; p.push(...q.a, ...e); c.push(r * k, g * k, b * k, ...(sonsuz ? [0, 0, 0] : [r * k, g * k, b * k])); }); }
    lg.dispose(); lg = new LineSegmentsGeometry(); if (p.length) { lg.setPositions(p); lg.setColors(c); } lc.geometry = lg; lc.visible = p.length > 0; lm.resolution.set(S3.renderer.domElement.clientWidth, S3.renderer.domElement.clientHeight);
    for (const x of [...isG.children]) yokEt(x);
    // Ekrana düşen noktalar
    const ek = el.filter((e) => e.tip === 'ekran').map((e) => e.id), v = izler.flatMap((i) => i.vuruslar.filter((q) => ek.includes(q.id)).map((q) => ({ q, nm: i.isin.nm })));
    if (v.length) { const g = new THREE.BufferGeometry(), r: number[] = []; g.setAttribute('position', new THREE.Float32BufferAttribute(v.flatMap((x) => x.q.yer), 3)); for (const x of v) r.push(...renk(x.nm)); g.setAttribute('color', new THREE.Float32BufferAttribute(r, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthTest: false })); m.renderOrder = 8; isG.add(m); }
    // Buluşma yerleri
    noktalar = []; const camlar = new Set(el.filter((e) => ['damla', 'prizma', 'blok'].includes(e.tip)).map((e) => e.id)), gr = new Map<string, Iz[]>(); for (const i of izler) { if (!i.isin.duzlemde || i.vuruslar.length === 0 || i.vuruslar.some((v) => camlar.has(v.id)) || i.sonlar.length !== 1) continue; const a = `${i.isin.grup}|${i.isin.nm}`; gr.set(a, [...(gr.get(a) ?? []), i]); }
    const secilen = new Map<string, [string, Iz[]]>(); for (const [a, l] of gr) { const [g, nm] = a.split('|'), o = secilen.get(g); if (!o || Math.abs(Number(nm) - 560) < Math.abs(Number(o[0]) - 560)) secilen.set(g, [nm, l]); }
    for (const [g, [, l]] of secilen) { const s = l.map((i) => ({ ...i.sonlar[0], o: i.parcalar[i.parcalar.length - 1].a })).filter((x) => x.bitti !== 'yutuldu'); if (s.length < 3 || s.length < l.length * 0.5) continue; const n = bulusma(s); if (!n || Math.hypot(...n.yer) > 60 || n.yayilma > 0.45 || (!n.gercek && Math.hypot(...ekle(n.yer, s[0].o, -1)) > 25)) continue; if (s.some((x) => nok(ekle(n.yer, x.o, -1), x.d) > 0) !== s.every((x) => nok(ekle(n.yer, x.o, -1), x.d) > 0)) continue; noktalar.push({ grup: g, n }); if (!n.gercek && $<HTMLInputElement>('[data-goruntu]').checked) for (const x of s) { const d = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...x.o), new THREE.Vector3(...n.yer)]), new THREE.LineDashedMaterial({ color: '#c9d3ea', dashSize: 0.5, gapSize: 0.4, transparent: true, opacity: 0.4 })); d.computeLineDistances(); isG.add(d); } }
    if ($<HTMLInputElement>('[data-goruntu]').checked) {
      for (const { grup, n } of noktalar) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 10, 32), new THREE.MeshBasicMaterial({ color: n.gercek ? '#ffffff' : '#c9d3ea', depthTest: false, transparent: true, opacity: 0.9 })); t.position.set(...n.yer); t.renderOrder = 9; isG.add(t); if (!grup.endsWith('t')) isG.add(etiket(grup.endsWith('u') ? (n.gercek ? 'görüntü' : 'sanal görüntü') : n.gercek ? 'odak' : 'sanal odak', [n.yer[0], n.yer[1] + 0.9, n.yer[2] + 0.4], { duz: true, renk: '#e8eefc', boyut: 0.85 })); }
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
    else if (e.tip === 'ekran') {
      const v = izler.flatMap((i) => i.vuruslar.filter((q) => q.id === e.id).map((q) => ({ y: q.y, z: q.z, nm: i.isin.nm }))); if (!v.length) { ozet = 'Ekrana ışın düşmüyor.'; return; } ad('EKRANDA NE VAR');
      const [w, h] = tuvalHazirla(gt, c), r = renkler(), my = v.reduce((t, q) => t + q.y, 0) / v.length, mz = v.reduce((t, q) => t + q.z, 0) / v.length, rms = Math.sqrt(v.reduce((t, q) => t + (q.y - my) ** 2 + (q.z - mz) ** 2, 0) / v.length), en = Math.max(0.01, ...v.map((q) => Math.max(Math.abs(q.y - my), Math.abs(q.z - mz)))) * 1.25, s = (h / 2 - 14) / en, bar = 10 ** Math.floor(Math.log10(en));
      c.globalCompositeOperation = 'lighter'; for (const q of v) { c.fillStyle = css(q.nm, 0.8); c.beginPath(); c.arc(w / 2 - (q.y - my) * s, h / 2 - (q.z - mz) * s, 2.6, 0, 7); c.fill(); } c.globalCompositeOperation = 'source-over'; c.strokeStyle = r.metin; c.lineWidth = 2; c.beginPath(); c.moveTo(12, h - 12); c.lineTo(12 + bar * s, h - 12); c.stroke(); c.font = YAZI_HUD; c.fillStyle = r.soluk; c.textAlign = 'left'; c.fillText(bar >= 1 ? `${bar} cm` : `${sayi(bar * 10)} mm`, 12, h - 18);
      ozet = `Lekenin yayılması ${rms < 0.1 ? `${sayi(rms * 10, 2)} mm` : `${sayi(rms, 2)} cm`}. Ekranı ileri geri sürükle; en küçük olduğu yer en iyi odak.${el.some((q) => q.p.demet === 'uc') ? '' : ' Kaynağı “Üç boyutlu” yapınca leke tam görünür.'}`;
    } else if (e.tip === 'diyafram') ozet = 'Deliği küçült: kenardan geçen ışınlar elenir, görüntü keskinleşir ama kararır.'; else if (e.tip === 'nesne') ozet = 'Okun ucu kırmızı, dibi yeşil ışın yolluyor; hangisinin nereye gittiği karışmasın diye.';
  }

  // ---------- Çizim döngüsü ----------
  let kare = 0; const iste = () => { if (!kare) kare = requestAnimationFrame(() => { kare = 0; ciz(); }); };
  function ciz() {
    izler = hepsiniIzle(el); isinCiz(); grafik(); ciktilar(); const e = secili(); secG.visible = !!e; if (e) { secG.position.set(e.x, e.y, 0); secG.rotation.z = e.a / R2D; }
    const t = [degisti ? '' : kur_.cumle, ozet].filter(Boolean).join(' ') || 'Bir elemana tıkla ya da yukarıdan ekle.', m = $('[data-cumle]'); if (m.textContent !== t) m.textContent = t; S3.iste();
  }
  let zaman = 0; function adres() { if (!adresli) return; clearTimeout(zaman); zaman = window.setTimeout(() => { const u = new URL(location.href); u.searchParams.set('o', yaz(el)); history.replaceState(history.state, '', u); }, 250); }
  const oyna = () => { degisti = true; adres(); iste(); };
  const sec = (id: number) => { if (id === secId) return; secId = id; panelKur(); iste(); };
  function ac(id: string) { kur_ = KURULUMLAR.find((k) => k.id === id)!; el = kurulumAc(id); secId = el[kur_.sec].id; degisti = false; hepsiniKur(); panelKur(); adres(); ciz(); kadraj(); }

  kok.addEventListener('input', (o) => { const t = o.target as HTMLInputElement, e = secili(); if (t.hasAttribute('data-goruntu')) return iste(); const k = t.dataset.k; if (!k || !e) return; if (k === '_a') { e.a = Number(t.value); yerlestir(e); } else { const a = TIPLER[e.tip].ayar.find((x) => x.k === k)!; e.p[k] = a.sec ? t.value : Number(t.value); govdeYenile(e); if (a.sec) panelKur(); } oyna(); });
  $('[data-kurulum]').addEventListener('change', (o) => ac((o.target as HTMLSelectElement).value));
  $('[data-ekle]').addEventListener('change', (o) => { const s = o.target as HTMLSelectElement, tip = s.value as Tip; s.value = ''; if (!tip || el.length >= 24) return; const b = secili(); let x = b ? b.x + 6 : 0, y = b?.y ?? 0; if (x > 28) { x = 0; y = 6; } while (el.some((q) => Math.hypot(q.x - x, q.y - y) < 2)) { y += 3; if (y > 14) { y = -14; x -= 3; } } const e = yeniEleman(tip, x, y); el.push(e); govdeYenile(e); secId = e.id; panelKur(); oyna(); });
  const sil = () => { const e = secili(); if (!e) return; yokEt(govdeler.get(e.id)!); govdeler.delete(e.id); el = el.filter((q) => q !== e); secId = -1; panelKur(); oyna(); };
  const tam = $<HTMLButtonElement>('[data-tam]'); tam.hidden = !document.fullscreenEnabled; const tamD = () => { const a = document.fullscreenElement === kok; tam.setAttribute('aria-pressed', String(a)); tam.textContent = a ? 'Tam ekrandan çık' : 'Tam ekran'; iste(); }; document.addEventListener('fullscreenchange', tamD);
  /** Kamerayı bütün elemanlar sığacak uzaklığa koyar; yön: hedeften kameraya */
  const YON: Record<string, V3> = { ust: [0, -0.02, 1], egik: [-0.12, -0.8, 0.62], masa: [0, -1, 0.1] };
  let yon = 'egik'; function kadraj(sure?: number) {
    const xs = el.flatMap((e) => (e.tip === 'blok' ? [e.x - Number(e.p.boy) / 2, e.x + Number(e.p.boy) / 2] : [e.x - (e.tip === 'paralel' ? 2.5 : 0), e.x + (e.tip === 'damla' ? 3 : 0)])).concat(noktalar.map((q) => kis(q.n.yer[0], -34, 34)), el.length < 2 || el.some((e) => e.tip === 'ekran') ? [] : [Math.max(...el.map((e) => e.x)) + 8]), ys = el.map((e) => e.y), a = Math.min(-8, ...xs), b = Math.max(6, ...xs), y0 = Math.min(0, ...ys), y1 = Math.max(0, ...ys), k = S3.kamera, tg = Math.tan((k.fov * Math.PI) / 360);
    const en = ((b - a) / 2 + 2.6) * OLCEK, boy = ((y1 - y0) / 2 + 5) * OLCEK, d = Math.max(en / (tg * k.aspect), boy / tg) + (yon === 'ust' ? 0 : boy * 0.55), h: V3 = [((a + b) / 2) * OLCEK, ((y0 + y1) / 2) * OLCEK, yon === 'ust' ? 0 : -0.3], u = YON[yon], l = Math.hypot(...u);
    S3.kameraGit([h[0] + (u[0] / l) * d, h[1] + (u[1] / l) * d, h[2] + (u[2] / l) * d], h, sure);
  }
  kok.addEventListener('click', (o) => { const b = (o.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b) return; if (b.hasAttribute('data-sil')) sil(); else if (b.dataset.bak) { yon = b.dataset.bak; kadraj(); } else if (b === tam) { if (document.fullscreenElement) void document.exitFullscreen(); else void kok.requestFullscreen(); } });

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
  const boyut = new ResizeObserver(iste); boyut.observe(gt); boyut.observe(tv);
  ayrilirkenYap(() => { cancelAnimationFrame(kare); clearTimeout(zaman); boyut.disconnect(); document.removeEventListener('fullscreenchange', tamD); yokEt(kokG); lm.dispose(); S3.yokEt(); });
  hepsiniKur(); panelKur(); iste(); requestAnimationFrame(() => kadraj(0.01));
}
