// GRADYAN ARAZİSİ, sahne ve arayüz (v0.21.0). Hesap gradyan.ts'te.
// Sahne birimi: seçilen (x, y) bölgesi 6 birimlik kareye, yükseklik 0..2,4 aralığına gerilir; harita zeminde (z = ZEMIN).
import { sahneKur, THREE, ok as okYap, etiket, nokta as top } from '../sahne3b';
import { tuvalHazirla, renkler, Eksen } from '../sim/grafik';
import { kabuk, sayilarOku, sayilarYaz } from './kabuk';
import { alanDerle, type Alan2 } from './lagrange';
import { konturlar } from './yuruyus';
import { latexYaz, turevAl } from '../mat/index.ts';
import { tex, kis, hataMetni, parametreKurucu, sayi } from './ortak';
import { sozlukRenkleri } from '../gorsel/renkler';
import { hudYaz } from '../gorsel/hud';
import { ayrilirkenYap } from '../sayfa';
import { GORNEKLER, gOrnekBul, adimSiniri, inisAdimi, fizikAdimi, enerji, aralikBul, type GOrnek, type F2, type G2, type Hal } from './gradyan';

type Mod = 'kesit' | 'inis' | 'fizik';
const N = 110, KARE = 3, YUK = 2.4, ZEMIN = -2.3, SIS = 1.05;

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const kab = kabuk(kok);
  const ayar = JSON.parse(kok.dataset.ayar!) as { ornek: string; mod: Mod };
  const ornekSec = kok.closest('[data-arac]')?.querySelector<HTMLSelectElement>('[data-ornek]') ?? null;
  const S3 = sahneKur($('[data-sahne]'), { kamera: { konum: [4.9, -9.4, 5.4], hedef: [0, 0, -0.75] }, yakinlik: [4, 22] });
  const RS = sozlukRenkleri();

  const D = { f: '', p: {} as Record<string, number>, gor: [-3, 3, -3, 3] as GOrnek['gor'], q: [1, 1] as [number, number], bas: [1, 1] as [number, number], h: 0.2, mod: ayar.mod, sis: false };
  let alan: Alan2 | null = null, f: F2 | null = null, g: G2 | null = null;
  let ar = { alt: 0, ust: 1, kesik: false }, enBuyukG = 1;
  let hal: Hal = { x: 0, y: 0, vx: 0, vy: 0 }, E0 = 0, zaman = 0, adimSay = 0, bitti = '';
  const iz: [number, number][] = [];

  // ---------- Dönüşümler ----------
  const X = (x: number) => ((x - D.gor[0]) / (D.gor[1] - D.gor[0])) * 2 * KARE - KARE;
  const Y = (y: number) => ((y - D.gor[2]) / (D.gor[3] - D.gor[2])) * 2 * KARE - KARE;
  const Z = (z: number) => ((z - ar.alt) / (ar.ust - ar.alt)) * YUK;
  const icinde = (x: number, y: number) => x >= D.gor[0] && x <= D.gor[1] && y >= D.gor[2] && y <= D.gor[3];

  // ---------- Kalıcı nesneler ----------
  const izgaraGeo = () => { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * N * 3), 3)); o.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * N * 4), 4)); return o; };
  const araziGeo = izgaraGeo(), haritaGeo = izgaraGeo();
  const arazi = new THREE.Mesh(araziGeo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75, transparent: true }));
  const harita = new THREE.Mesh(haritaGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
  arazi.renderOrder = 2;
  const kontur = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4 }));
  const oynak = new THREE.Group(); // her değişiklikte yeniden kurulan küçük parçalar
  S3.sahne.add(arazi, harita, kontur, oynak);
  const eksenEt = [etiket('x', [0, -KARE - 0.35, ZEMIN], { renk: RS.x }), etiket('y', [KARE + 0.35, 0, ZEMIN], { renk: RS.y })];
  S3.sahne.add(...eksenEt);
  let deger = new Float64Array(N * N), konturHam: number[] = [];

  const RENK: [number, THREE.Color][] = [[0, new THREE.Color('#1b2a6b')], [0.45, new THREE.Color('#1f7a9c')], [0.75, new THREE.Color('#5fb58a')], [1, new THREE.Color('#f0c46a')]];
  const renkAt = (u: number, c: THREE.Color) => { u = kis(u, 0, 1); for (let i = 1; i < RENK.length; i++) if (u <= RENK[i][0]) return c.lerpColors(RENK[i - 1][1], RENK[i][1], (u - RENK[i - 1][0]) / (RENK[i][0] - RENK[i - 1][0])); return c.copy(RENK[3][1]); };

  function araziKur() {
    if (!f || !g) return;
    const [x0, x1, y0, y1] = D.gor;
    enBuyukG = 1e-9;
    const gs: number[] = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = x0 + ((x1 - x0) * i) / (N - 1), y = y0 + ((y1 - y0) * j) / (N - 1);
      deger[i + N * j] = f(x, y);
      if (i % 6 === 0 && j % 6 === 0) { const a = g(x, y), l = Math.hypot(a[0], a[1]); if (Number.isFinite(l)) gs.push(l); }
    }
    ar = aralikBul(deger);
    gs.sort((a, b) => a - b);
    enBuyukG = gs[Math.floor(gs.length * 0.8)] || 1;
    const p = araziGeo.attributes.position as THREE.BufferAttribute, q = haritaGeo.attributes.position as THREE.BufferAttribute;
    const dizin: number[] = [], dizinH: number[] = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = i + N * j, v = deger[k], X0 = -KARE + (2 * KARE * i) / (N - 1), Y0 = -KARE + (2 * KARE * j) / (N - 1);
      p.setXYZ(k, X0, Y0, Number.isFinite(v) ? Z(kis(v, ar.alt, ar.ust)) : 0);
      q.setXYZ(k, X0, Y0, ZEMIN);
      if (i < N - 1 && j < N - 1) {
        const ks = [k, k + 1, k + N, k + N + 1], tam = ks.every((n) => Number.isFinite(deger[n]));
        if (tam) dizinH.push(k, k + 1, k + N, k + 1, k + N + 1, k + N);
        // Aralığın dışına taşan yer çizilmez: düz bir tepe varmış gibi göstermek yanlış olur
        if (tam && ks.some((n) => deger[n] <= ar.ust && deger[n] >= ar.alt)) dizin.push(k, k + 1, k + N, k + 1, k + N + 1, k + N);
      }
    }
    araziGeo.setIndex(dizin); haritaGeo.setIndex(dizinH);
    p.needsUpdate = q.needsUpdate = true;
    araziGeo.computeVertexNormals();
    araziGeo.computeBoundingSphere(); haritaGeo.computeBoundingSphere();
    konturHam = [];
    for (let i = 1; i < 14; i++) konturHam.push(...konturlar(deger, N, N, ar.alt + ((ar.ust - ar.alt) * i) / 14));
    boya();
  }
  /** Renkler ve sis: sis açıkken noktadan uzaklaştıkça saydamlaşır. */
  function boya() {
    const c = araziGeo.attributes.color as THREE.BufferAttribute, m = haritaGeo.attributes.color as THREE.BufferAttribute, r = new THREE.Color();
    const [qx, qy] = [X(D.q[0]), Y(D.q[1])];
    const gor = (x: number, y: number) => (D.sis ? kis((SIS - Math.hypot(x - qx, y - qy)) / 0.4, 0, 1) : 1);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = i + N * j, a = gor(-KARE + (2 * KARE * i) / (N - 1), -KARE + (2 * KARE * j) / (N - 1));
      renkAt((deger[k] - ar.alt) / (ar.ust - ar.alt), r);
      c.setXYZW(k, r.r, r.g, r.b, 0.86 * a);
      m.setXYZW(k, r.r * 0.55, r.g * 0.55, r.b * 0.55, 0.8 * a);
    }
    c.needsUpdate = m.needsUpdate = true;
    const u = (v: number) => -KARE + (2 * KARE * v) / (N - 1), n: number[] = [];
    for (let i = 0; i < konturHam.length; i += 4) { const [a, b, d, e] = [u(konturHam[i]), u(konturHam[i + 1]), u(konturHam[i + 2]), u(konturHam[i + 3])]; if (gor(a, b) > 0.35) n.push(a, b, ZEMIN + 0.01, d, e, ZEMIN + 0.01); }
    kontur.geometry.dispose();
    kontur.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(n, 3));
  }

  // ---------- Noktaya bağlı parçalar ----------
  function temizle(o: THREE.Object3D) {
    for (const c of [...o.children]) {
      c.traverse((n) => { const m = n as THREE.Mesh; m.geometry?.dispose(); const t = m.material as THREE.Material | undefined; t?.dispose?.(); (n as unknown as { element?: HTMLElement }).element?.remove(); });
      o.remove(c);
    }
  }
  const cizgi = (n: number[], renk: string, op = 1, kesik = false) => {
    const o = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(n, 3)), kesik ? new THREE.LineDashedMaterial({ color: renk, transparent: true, opacity: op, dashSize: 0.09, gapSize: 0.07 }) : new THREE.LineBasicMaterial({ color: renk, transparent: true, opacity: op }));
    if (kesik) o.computeLineDistances();
    o.renderOrder = 4;
    return o;
  };
  const kalin = (n: THREE.Vector3[], renk: string, r = 0.022) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(n), Math.min(240, n.length * 2), r, 6), new THREE.MeshBasicMaterial({ color: renk })); m.renderOrder = 4; return m; };
  function kesitCiz(eksen: 0 | 1, egim: number, renk: string) {
    const [a0, a1] = eksen ? [D.gor[2], D.gor[3]] : [D.gor[0], D.gor[1]], [x, y] = D.q, n: THREE.Vector3[][] = [[]], duv: number[] = [];
    let once: THREE.Vector3 | null = null;
    for (let i = 0; i <= 120; i++) {
      const t = a0 + ((a1 - a0) * i) / 120, v = eksen ? f!(x, t) : f!(t, y);
      if (!Number.isFinite(v) || v > ar.ust || v < ar.alt) { once = null; if (n[n.length - 1].length) n.push([]); continue; }
      const p = eksen ? new THREE.Vector3(X(x), Y(t), Z(v) + 0.015) : new THREE.Vector3(X(t), Y(y), Z(v) + 0.015);
      n[n.length - 1].push(p);
      if (once) duv.push(once.x, once.y, ZEMIN, p.x, p.y, ZEMIN, p.x, p.y, p.z, once.x, once.y, ZEMIN, p.x, p.y, p.z, once.x, once.y, once.z);
      once = p;
    }
    for (const p of n) if (p.length > 2) oynak.add(kalin(p, renk));
    if (duv.length) { const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(duv, 3)), new THREE.MeshBasicMaterial({ color: renk, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 3; oynak.add(m); }
    // Teğet: eğimi kısmi türev
    const v = f!(x, y), d = Math.min((a1 - a0) * 0.17, (0.45 * (ar.ust - ar.alt)) / Math.max(1e-9, Math.abs(egim)));
    const uc = (s: number) => (eksen ? new THREE.Vector3(X(x), Y(y + s), Z(v + egim * s) + 0.03) : new THREE.Vector3(X(x + s), Y(y), Z(v + egim * s) + 0.03));
    oynak.add(kalin([uc(-d), uc(d)], '#ffffff', 0.018));
  }
  const zeminOk = (o: THREE.Object3D) => { o.userData.ustte = true; oynak.add(o); };
  function noktaCiz() {
    temizle(oynak);
    if (!f || !g || !Number.isFinite(f(...D.q))) return;
    const [x, y] = D.q, v = f(x, y), [gx, gy] = g(x, y), P = [X(x), Y(y)] as const, z = Z(kis(v, ar.alt, ar.ust));
    oynak.add(top([P[0], P[1], z + 0.05], D.mod === 'kesit' ? RS.secili : '#ffffff', 0.1));
    oynak.add(cizgi([P[0], P[1], z, P[0], P[1], ZEMIN], '#ffffff', 0.6, true));
    if (D.mod === 'kesit' && Number.isFinite(gx + gy)) { kesitCiz(0, gx, RS.x); kesitCiz(1, gy, RS.y); }
    // Gradyan zeminde; bileşenleri x ve y renginde. Uzunluk |∇f| ile artar, çok büyükse 1,5 birimde durur.
    const L = Math.hypot(gx, gy);
    if (L > 1e-9 && Number.isFinite(L)) {
      const s = Math.min(1.5, (1.1 * L) / enBuyukG) / L, dx = gx * s, dy = gy * s, zz = ZEMIN + 0.04;
      // Sahne ekseni x ve y'yi farklı ölçekleyebilir; bölge kare seçildiği için burada aynı
      if (Math.abs(dx) > 0.06) zeminOk(okYap([P[0], P[1], zz], [dx, 0, 0], RS.x, { kalinlik: 0.018, uc: 0.12 }));
      if (Math.abs(dy) > 0.06) zeminOk(okYap([P[0], P[1], zz], [0, dy, 0], RS.y, { kalinlik: 0.018, uc: 0.12 }));
      if (Math.hypot(dx, dy) > 0.08) { zeminOk(okYap([P[0], P[1], zz + 0.02], [dx, dy, 0], RS.gradyan, { kalinlik: 0.035, uc: 0.2 })); oynak.add(etiket('\\nabla f', [P[0] + dx * 1.18, P[1] + dy * 1.18, zz], { renk: RS.gradyan })); }
    }
    // Zemindeki oklar arazinin arkasında kalsa da görünsün
    oynak.traverse((o) => { if (o.userData.ustte) o.traverse((n) => { const m = (n as THREE.Mesh).material as THREE.Material | undefined; if (m) { m.depthTest = false; m.transparent = true; n.renderOrder = 6; } }); });
    if (D.mod !== 'kesit' && iz.length > 1) {
      const u: number[] = [], a: number[] = [];
      for (const [p, q] of iz) { if (!icinde(p, q)) continue; const w = f(p, q); if (w > ar.ust) continue; u.push(X(p), Y(q), Z(Math.max(w, ar.alt)) + 0.03); a.push(X(p), Y(q), ZEMIN + 0.03); }
      oynak.add(cizgi(u, '#ffffff', 0.95), cizgi(a, '#ffffff', 0.6));
      if (D.mod === 'inis') { const o = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...u, ...a], 3)), new THREE.PointsMaterial({ color: '#ffffff', size: 5, sizeAttenuation: false })); o.renderOrder = 5; oynak.add(o); }
    }
  }

  // ---------- Kesit grafikleri ----------
  function grafik(eksen: 0 | 1, egim: number, renk: string) {
    const t = $<HTMLCanvasElement>(`[data-tuval="${eksen ? 'y' : 'x'}"]`), c = t.getContext('2d')!, [w, h] = tuvalHazirla(t, c);
    if (!w || !f) return;
    const R = renkler();
    c.clearRect(0, 0, w, h);
    const [a0, a1] = eksen ? [D.gor[2], D.gor[3]] : [D.gor[0], D.gor[1]], pay = (ar.ust - ar.alt) * 0.08;
    const e = new Eksen({ x: [a0, a1], y: [ar.alt - pay, ar.ust + pay], bosluk: [8, 10, 20, 38] }).boyut(w, h);
    e.ciz(c, R, { etiket: true });
    c.save(); c.beginPath(); c.rect(e.sol, e.ust, e.sag - e.sol, e.alt - e.ust); c.clip();
    c.strokeStyle = renk; c.lineWidth = 2.2; c.beginPath();
    for (let i = 0; i <= 160; i++) { const u = a0 + ((a1 - a0) * i) / 160, v = eksen ? f(D.q[0], u) : f(u, D.q[1]); i ? c.lineTo(e.px(u), e.py(v)) : c.moveTo(e.px(u), e.py(v)); }
    c.stroke();
    const u0 = D.q[eksen], v0 = f(...D.q), d = (a1 - a0) * 0.25;
    c.strokeStyle = R.metin; c.lineWidth = 1.6; c.beginPath(); c.moveTo(e.px(u0 - d), e.py(v0 - egim * d)); c.lineTo(e.px(u0 + d), e.py(v0 + egim * d)); c.stroke();
    c.fillStyle = R.metin; c.beginPath(); c.arc(e.px(u0), e.py(v0), 4.5, 0, 7); c.fill();
    c.restore();
    c.font = '12px "JetBrains Mono Variable", ui-monospace, monospace'; c.fillStyle = renk; c.textAlign = 'right';
    c.fillText(`eğim ${sayi(egim, 3)}`, w - 12, 18);
  }

  // ---------- Panel ----------
  const gama = () => 0.05 * (Math.exp(7 * Number($<HTMLInputElement>('[data-g="gama"]').value)) - 1); // 0..≈55, uçlarda ince ayar
  function panel() {
    if (!f || !g) return;
    const [x, y] = D.q, [gx, gy] = g(x, y), L = Math.hypot(gx, gy);
    hudYaz(kok, { f: sayi(f(x, y), 4), fx: sayi(Math.abs(gx) < 1e-6 ? 0 : gx, 3), fy: sayi(Math.abs(gy) < 1e-6 ? 0 : gy, 3), g: sayi(L < 1e-6 ? 0 : L, 3) });
    for (const [i, a] of (['x', 'y'] as const).entries()) { const r = $<HTMLInputElement>(`[data-g="${a}"]`); r.min = String(D.gor[2 * i]); r.max = String(D.gor[2 * i + 1]); r.value = String(D.q[i]); $(`[data-o="${a}"]`).textContent = sayi(Math.abs(D.q[i]) < 1e-6 ? 0 : D.q[i], 3); }
    let s = '';
    if (D.mod === 'kesit') {
      grafik(0, gx, RS.x); grafik(1, gy, RS.y);
      s = L < 0.02 * enBuyukG ? 'İki kesitin de eğimi sıfır: gradyan yok. Burası bir tepe, bir çukur ya da bir eyer; hangisi olduğunu ikinci türevler söyler.' : 'İki kesitin eğimi iki sayı. Yan yana koyunca zemindeki turuncu ok çıkıyor: en dik yokuşun yönü. Eş yükselti çizgisine hep dik.';
      if (ar.kesik) s += ' Çok yükselen kenarları çizmedim.';
    } else if (D.mod === 'inis') {
      const lim = adimSiniri(g, x, y);
      $('[data-o="h"]').textContent = sayi(D.h, 3);
      $('[data-sinir]').innerHTML = lim ? `Buradaki eğriliğe göre sınır ${tex('2/\\lambda_{\\max}')} = <b>${sayi(lim, 3)}</b>${D.h > lim ? ': adımın bundan büyük, sıçrar' : ''}` : 'Burada yüzey çukur değil; sınır, çukura yaklaşınca anlam kazanıyor.';
      s = bitti || (iz.length < 2 ? 'Her adımda gradyanın tersine h∇f kadar gidiyor. Arazinin geri kalanını bilmiyor, yalnız ayağının altındaki eğimi biliyor.' : `${adimSay} adım, f = ${sayi(f(x, y), 4)}.`);
    } else {
      const G = gama(), U = f(x, y) - ar.alt, K = (hal.vx ** 2 + hal.vy ** 2) / 2, top_ = Math.max(1e-9, E0 - ar.alt), Q = Math.max(0, top_ - U - K);
      $('[data-o="gama"]').textContent = sayi(G, 2);
      for (const [a, v] of [['U', U], ['K', K], ['Q', Q]] as const) $(`[data-e="${a}"]`).style.width = `${(100 * v) / Math.max(top_, U + K)}%`;
      s = bitti || (G < 0.01 ? 'Sürtünme yok: enerji U ile K arasında gidip geliyor, parçacık hiç durmuyor.' : G < 6 ? 'Sürtünme var: karşı yamaca her seferinde biraz daha az çıkıyor, sonunda bir çukurda kalıyor.' : 'Sürtünme o kadar büyük ki hız birikmiyor: v ≈ −∇U/γ. Bu tam olarak gradyan inişi; “Gradyan inişi” kipindeki yolun aynısı.');
    }
    $('[data-cumle]').textContent = s;
  }

  // ---------- Çizimi toplama, oynatma ----------
  let kare = 0, oynuyor = false, son = 0, birikim = 0, gorunur = true, adres = false;
  function ciz() { if (D.sis) boya(); noktaCiz(); panel(); S3.iste(); if (adres) { adres = false; adresYaz(); } }
  function dongu(t: number) {
    kare = 0;
    if (oynuyor) {
      const dt = Math.min(0.05, (t - son) / 1000); son = t; ilerle(dt);
    }
    ciz();
    if (oynuyor && gorunur && !document.hidden) iste(false);
  }
  function iste(yaz = true) { adres ||= yaz; if (!kare) kare = requestAnimationFrame(dongu); }
  const dur = () => { oynuyor = false; kok.querySelectorAll('[data-oynat]').forEach((b) => { b.setAttribute('aria-pressed', 'false'); b.textContent = D.mod === 'inis' ? 'İndir' : 'Bırak'; }); };
  function birAdim() {
    if (!g || !f) return;
    const [x, y] = inisAdimi(g, ...D.q, D.h);
    if (!icinde(x, y) || !Number.isFinite(f(x, y))) { bitti = 'Arazinin dışına fırladı: adım çok büyük ya da bu yönde çukur yok.'; dur(); return; }
    if (!iz.length) iz.push([...D.q]);
    const kay = Math.hypot(x - D.q[0], y - D.q[1]);
    D.q = [x, y]; iz.push([x, y]); adimSay++;
    if (kay < 1e-4 * (D.gor[1] - D.gor[0])) { bitti = `${adimSay} adımda durdu: gradyan burada neredeyse sıfır. Daha derin bir çukur varsa bile bunu bilemez.`; dur(); }
    else if (adimSay >= 600) { bitti = '600 adım oldu, hâlâ yerleşmedi.'; dur(); }
  }
  function ilerle(dt: number) {
    if (!f || !g) return;
    if (D.mod === 'inis') { birikim += dt; while (birikim > 0.14 && oynuyor) { birikim -= 0.14; birAdim(); } return; }
    // Fizik: büyük sürtünmede olay yavaşlar; zaman 1 + γ/3 kat hızlı akıtılır ki seyredilebilsin
    const G = gama(), kat = 1 + G / 3, h = 0.004;
    birikim += dt * kat * 1.2;
    for (let n = 0; birikim > h && n < 400; n++) { birikim -= h; hal = fizikAdimi(g, hal, G, h); zaman += h; if (n % 4 === 0) iz.push([hal.x, hal.y]); }
    if (iz.length > 4000) iz.splice(0, iz.length - 4000);
    D.q = [hal.x, hal.y];
    if (!icinde(hal.x, hal.y)) { bitti = 'Parçacık arazinin dışına çıktı.'; dur(); }
    else if (G > 0.01 && Math.hypot(hal.vx, hal.vy) < 1e-3 && Math.hypot(...g(hal.x, hal.y)) < 2e-3) { bitti = 'Durdu: bütün enerji fazlası ısıya gitti.'; dur(); }
  }
  /** Noktayı elle koymak yeni bir başlangıçtır. */
  function basla(q: [number, number]) {
    D.q = [kis(q[0], D.gor[0], D.gor[1]), kis(q[1], D.gor[2], D.gor[3])];
    if (f && !Number.isFinite(f(...D.q))) { // tanımsız yere konduysa en yakın tanımlı noktaya
      let en = Infinity, yeni = D.q;
      for (let k = 0; k < N * N; k++) { if (!Number.isFinite(deger[k])) continue; const x = D.gor[0] + ((D.gor[1] - D.gor[0]) * (k % N)) / (N - 1), y = D.gor[2] + ((D.gor[3] - D.gor[2]) * Math.floor(k / N)) / (N - 1), u = Math.hypot(x - D.q[0], y - D.q[1]); if (u < en) { en = u; yeni = [x, y]; } }
      D.q = yeni;
    }
    D.bas = [...D.q]; iz.length = 0; adimSay = 0; birikim = 0; zaman = 0; bitti = '';
    hal = { x: D.q[0], y: D.q[1], vx: 0, vy: 0 };
    E0 = f ? enerji(f, hal) : 0;
    dur();
  }

  // ---------- Girdi ----------
  const params = parametreKurucu($('[data-parametreler]'), (ad, v) => { D.p[ad] = v; derle(false); iste(); });
  function derle(yeni = true) {
    const hata = $('[data-hata]'), on = $('[data-onizleme]');
    try {
      const a = alanDerle(D.f, 'f');
      for (const p of a.parametreler) if (!(p in D.p)) D.p[p] = 1;
      if (yeni) params.kur(a.parametreler, D.p);
      const b = a.bagla(D.p);
      alan = a; f = b.f; g = b.grad;
      let gr = '';
      try { const u = [latexYaz(turevAl(a.agac, 'x')), latexYaz(turevAl(a.agac, 'y'))]; if (u.join('').length < 260) gr = `, \\qquad \\nabla f = \\left(${u[0]},\\ ${u[1]}\\right)`; } catch { /* sembolik türev yoksa yalnız f yazılır */ }
      on.innerHTML = tex(`f(x,y) = ${a.latex}${gr}`);
      hata.hidden = true;
      araziKur();
      basla(D.bas);
    } catch (e) { hata.hidden = false; hata.textContent = hataMetni(e); on.innerHTML = ''; }
  }
  function ornekYukle(o: GOrnek) {
    D.f = o.f; D.p = { ...(o.p ?? {}) }; D.gor = o.gor; D.bas = [...o.nokta]; D.h = o.h;
    $<HTMLInputElement>('[data-kutu]').value = o.f;
    $<HTMLInputElement>('[data-g="h"]').value = String(o.h);
  }
  function modSec(m: Mod) {
    D.mod = m;
    kok.querySelectorAll<HTMLElement>('[data-mod]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mod === m)));
    kok.querySelectorAll<HTMLElement>('[data-kip]').forEach((b) => (b.hidden = b.dataset.kip !== m));
    basla(D.bas);
  }
  function adresYaz() {
    const q = new URLSearchParams({ f: D.f, mod: D.mod, q: sayilarYaz(D.bas), g: sayilarYaz(D.gor), h: String(+D.h.toFixed(3)) });
    for (const p of alan?.parametreler ?? []) q.set('p.' + p, String(+(D.p[p] ?? 1).toPrecision(5)));
    if (D.sis) q.set('sis', '1');
    kab.yaz(q);
  }

  kok.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.hasAttribute('data-kutu')) { D.f = t.value; if (ornekSec) ornekSec.value = ''; derle(); }
    else if (t.dataset.g === 'x' || t.dataset.g === 'y') basla(t.dataset.g === 'x' ? [Number(t.value), D.q[1]] : [D.q[0], Number(t.value)]);
    else if (t.dataset.g === 'h') D.h = Number(t.value);
    else if (t.hasAttribute('data-sis')) { D.sis = t.checked; boya(); }
    else if (t.dataset.g !== 'gama') return;
    iste();
  });
  kok.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!t) return;
    if (t.dataset.mod) modSec(t.dataset.mod as Mod);
    else if (t.hasAttribute('data-adim')) { dur(); bitti = ''; birAdim(); }
    else if (t.hasAttribute('data-sifirla')) basla(D.bas);
    else if (t.hasAttribute('data-oynat')) {
      if (oynuyor) dur();
      else { if (bitti) basla(D.bas); oynuyor = true; son = performance.now(); t.setAttribute('aria-pressed', 'true'); t.textContent = 'Durdur'; }
    } else return;
    iste();
  });
  ornekSec?.addEventListener('change', () => { const o = gOrnekBul(ornekSec.value); if (!o) return $<HTMLInputElement>('[data-kutu]').focus(); ornekYukle(o); derle(); iste(); });
  // Araziye tıklama (sürüklemeden): nokta oraya
  const tuval = S3.renderer.domElement, isin = new THREE.Raycaster();
  let bx = 0, by = 0;
  tuval.addEventListener('pointerdown', (e) => { bx = e.clientX; by = e.clientY; });
  tuval.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - bx, e.clientY - by) > 5) return;
    const r = tuval.getBoundingClientRect();
    isin.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), S3.kamera);
    const v = isin.intersectObjects([arazi, harita])[0]?.point;
    if (!v) return;
    basla([D.gor[0] + ((v.x + KARE) / (2 * KARE)) * (D.gor[1] - D.gor[0]), D.gor[2] + ((v.y + KARE) / (2 * KARE)) * (D.gor[3] - D.gor[2])]);
    iste();
  });

  ornekYukle(gOrnekBul(ayar.ornek) ?? GORNEKLER[0]);
  const u = kab.oku();
  if (u?.has('f')) {
    D.f = u.get('f')!; $<HTMLInputElement>('[data-kutu]').value = D.f;
    if (['kesit', 'inis', 'fizik'].includes(u.get('mod') ?? '')) D.mod = u.get('mod') as Mod;
    const q = sayilarOku(u.get('q'), 2), gr = sayilarOku(u.get('g'), 4), h = Number(u.get('h'));
    if (gr && gr[1] > gr[0] && gr[3] > gr[2]) D.gor = gr as GOrnek['gor'];
    if (q) D.bas = [q[0], q[1]];
    if (h > 0) { D.h = h; $<HTMLInputElement>('[data-g="h"]').value = String(h); }
    D.p = {}; for (const [a, v] of u) if (a.startsWith('p.') && Number.isFinite(+v)) D.p[a.slice(2)] = +v;
    D.sis = u.has('sis'); $<HTMLInputElement>('[data-sis]').checked = D.sis;
    if (ornekSec) ornekSec.value = GORNEKLER.find((o) => o.f === D.f)?.id ?? '';
  }
  derle(); modSec(D.mod); iste(false);

  const goz = new IntersectionObserver((k) => { gorunur = k[k.length - 1].isIntersecting; if (gorunur && oynuyor) { son = performance.now(); iste(false); } }); goz.observe(kok);
  const sekme = () => { if (!document.hidden && oynuyor) { son = performance.now(); iste(false); } };
  document.addEventListener('visibilitychange', sekme);
  const boyut = new ResizeObserver(() => iste(false)); boyut.observe($('[data-tuval="x"]'));
  ayrilirkenYap(() => { oynuyor = false; cancelAnimationFrame(kare); goz.disconnect(); boyut.disconnect(); document.removeEventListener('visibilitychange', sekme); temizle(oynak); araziGeo.dispose(); haritaGeo.dispose(); S3.yokEt(); });
}
