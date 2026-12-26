// SUDA UFUK (v0.45.0): 3B cam kanal, sürüklenen tümsek, tıklayınca düşen paket ve yanındaki paneller.
// Hesap suUfku.ts'te, 2B çizim suCizim.ts'te. Sahnede 1 birim = 10 cm; düşey ölçek Z_OLCEK kat büyütülmüş (kanal 3,5 m uzun, 20 cm derin).
import { sahneKur, THREE } from '../../sahne3b';
import { surukle3B } from '../../sahne3b/surukle3b';
import { donguKur } from '../../sim/dongu';
import { animAcik } from '../../ayarlar.js';
import { ayrilirkenYap } from '../../sayfa';
import { hudYaz } from '../../gorsel/hud';
import { cam, camKenari, pirinc } from '../../optik/gorunum';
import { kutu, yokEt } from '../../optik/parcalar';
import { odaIsigi, arka, tabla } from '../../optik/gorunum';
import {
  KANAL, VARSAYILAN, SINIR, duzelt, kanalKur, kanalAkisi, paketKur, paketIlerle, engellemeNoktasi, dalgaHizi, esikHizi,
  type Kanal, type Parametre, type Akis,
} from './suUfku';
import { suUzayZaman, karaDelikUzayZaman, hizGrafik, dalgaBoyuGrafik, RENK, type IzliPaket, type Girdi, type Tur } from './suCizim';

const S10 = 10, Z_OLCEK = 3, GEN = 0.15, DUVAR = 0.22, TW = 3, A0 = 0.005, SIGMA0 = 0.3, NX = 360, GORUNUR_GENLIK = 3;
const kes = (x: number, b = 2) => x.toFixed(b).replace('.', ',').replace('-', '−');
const kisit = (v: number, [a, b]: readonly [number, number]) => Math.min(b, Math.max(a, v));

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const sahneEl = $('[data-sahne]');
  const S = sahneKur(sahneEl, { kamera: { konum: [0, -26, 16], hedef: [3, 0, 1.5] }, yakinlik: [4, 60] });
  const T = new THREE.Group(); S.sahne.add(T);
  const oda = odaIsigi(S.renderer, S.sahne), arkaT = arka(), tablaT = tabla(); S.sahne.background = arkaT;

  // ---------------- durum
  let p: Parametre = { ...VARSAYILAN }, dag = false, om = 3.5, k: Kanal, a: Akis, zaman = 0, paketler: IzliPaket[] = [], yeni = true;
  const tazele = () => { p = duzelt(p); k = kanalKur(p); a = kanalAkisi(k); };
  tazele();
  const zS = (z: number) => z * S10 * Z_OLCEK, xS = (x: number) => x * S10;

  // ---------------- tabla, cam, pirinç
  const xo = xS((KANAL.xa + KANAL.xb) / 2), uz = xS(KANAL.xb - KANAL.xa);
  { const m = new THREE.Mesh(new THREE.BoxGeometry(uz + 6, 14, 1), new THREE.MeshBasicMaterial({ map: tablaT })); m.position.set(xo, 0, -0.5 - 0.02); T.add(m);
    for (const [w, d, x, y] of [[uz + 6.8, 0.4, 0, -7.2], [uz + 6.8, 0.4, 0, 7.2], [0.4, 14, -(uz + 6) / 2 - 0.2, 0], [0.4, 14, (uz + 6) / 2 + 0.2, 0]]) T.add(kutu(w, d, 1.15, xo + x, y, -0.5, pirinc(true)));
    const nx = Math.floor((uz + 6) / 2.5 / 2), ny = 2, ic = new THREE.InstancedMesh(new THREE.CircleGeometry(0.1, 10), new THREE.MeshBasicMaterial({ color: '#02030a' }), (2 * nx + 1) * (2 * ny + 1)), q = new THREE.Matrix4(); let i = 0;
    for (let u = -nx; u <= nx; u++) for (let v = -ny; v <= ny; v++) ic.setMatrixAt(i++, q.makeTranslation(xo + u * 2.5, v * 2.5 + (v < 0 ? -1.5 : v > 0 ? 1.5 : 0), 0.03)); ic.frustumCulled = false; T.add(ic); }
  const yar = (GEN * S10) / 2;
  // Cam duvarlar (yalnız iki yan; uçlar pirinç levha), kenarları parlak
  for (const sg of [-1, 1]) {
    const g = new THREE.PlaneGeometry(uz, zS(DUVAR)), yuz = new THREE.Mesh(g, cam('#9fd8ff', 0.15)), kn = new THREE.Mesh(g, camKenari('#a8e4ff', 0.7));
    for (const m of [yuz, kn]) { m.rotation.x = Math.PI / 2; m.position.set(xo, sg * (yar + 0.05), zS(DUVAR) / 2); } yuz.renderOrder = 6; kn.renderOrder = 7; T.add(yuz, kn);
    const ust = kutu(uz, 0.12, 0.12, xo, sg * (yar + 0.05), zS(DUVAR), pirinc()); T.add(ust);
    T.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: '#bfeaff', transparent: true, opacity: 0.8 })).translateX(xo).translateY(sg * (yar + 0.05)).translateZ(zS(DUVAR) / 2).rotateX(Math.PI / 2));
  }
  for (const sx of [-1, 1]) T.add(kutu(0.25, GEN * S10 + 0.5, zS(DUVAR) + 0.1, xo + sx * (uz / 2 + 0.12), 0, zS(DUVAR) / 2, pirinc(true)));

  // ---------------- taban (tümsek) ve su: x boyunca şerit geometri, her değişimde yeniden doldurulur
  const KOL = NX + 1;
  const sebekeKur = (yuzSayisi: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(KOL * yuzSayisi * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(KOL * yuzSayisi * 3), 3)); const ind: number[] = []; for (let s = 0; s < yuzSayisi - 1; s++) for (let i = 0; i < KOL - 1; i++) { const q0 = s * KOL + i, q1 = q0 + 1, q2 = q0 + KOL, q3 = q2 + 1; ind.push(q0, q2, q1, q1, q2, q3); } g.setIndex(ind); return g; };
  const xi = (i: number) => KANAL.xa + (i / NX) * (KANAL.xb - KANAL.xa);
  // taban: üst yüzey (2 sıra: y=−, y=+) ve iki yan yüz (z=0 → z(x))
  const tabanG = sebekeKur(2), tabanM = new THREE.Mesh(tabanG, new THREE.MeshStandardMaterial({ color: '#3a4560', metalness: 0.75, roughness: 0.36, side: THREE.DoubleSide, vertexColors: false }));
  const yanG = [sebekeKur(2), sebekeKur(2)], yanM = yanG.map((g) => new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#2b3550', metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide })));
  T.add(tabanM, ...yanM);
  // su: üst yüz (y boyunca 5 sıra, renk dalga yüksekliğini gösterir) ve iki yan yüz
  const SUY = 5, suUst = sebekeKur(SUY), suYan = [sebekeKur(2), sebekeKur(2)];
  const suMat = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, metalness: 0.05, roughness: 0.1, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
  const suUstM = new THREE.Mesh(suUst, suMat), suYanM = suYan.map((g) => new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#3a95d8', metalness: 0, roughness: 0.15, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false })));
  suUstM.renderOrder = 4; suYanM.forEach((m) => (m.renderOrder = 3)); T.add(suUstM, ...suYanM);
  const kenarCizgi = [0, 1].map(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(KOL * 3), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#d4f1ff' })); l.frustumCulled = false; l.renderOrder = 8; T.add(l); return l; });

  const etaOnce = new Float32Array(KOL); const yukseklik = new Float32Array(KOL);
  /** Dalga yüksekliği η(x) (m): her paket zarf × taşıyıcı */
  function eta(x: number): number { let s = 0; for (const q of paketler) { const P = q.P; if (P.durum === 'sinir') continue; const u = (x - P.x) / P.sigma; if (Math.abs(u) > 3.2) continue; s += P.a * Math.exp(-u * u / 2) * Math.cos(P.faz - P.om * P.t + P.k * (x - P.x)); } return s; }
  const sicrX = () => k.sicrama?.x ?? null;
  function sebekeGuncelle() {
    const xj = sicrX(), setP = (g: THREE.BufferGeometry, s: number, i: number, x: number, y: number, z: number) => { const o = ((s * KOL) + i) * 3, P = g.attributes.position.array as Float32Array; P[o] = xS(x); P[o + 1] = y; P[o + 2] = z; };
    for (let i = 0; i < KOL; i++) {
      const x = xi(i), z = k.zAt(x); let hh = k.hAt(x);
      if (xj !== null && Math.abs(x - xj) < 0.03) { const u = (x - (xj - 0.03)) / 0.06, sm = u * u * (3 - 2 * u); hh = k.hAt(xj - 0.031) * (1 - sm) + k.hAt(xj + 0.031) * sm; }
      const e = eta(x); etaOnce[i] = e; yukseklik[i] = z + hh;
      const zs = zS(z), ys = zS(z + hh + e * GORUNUR_GENLIK);
      setP(tabanG, 0, i, x, -yar, zs); setP(tabanG, 1, i, x, yar, zs);
      for (let s = 0; s < 2; s++) { const y = s ? yar : -yar; setP(yanG[s], 0, i, x, y, 0); setP(yanG[s], 1, i, x, y, zs); setP(suYan[s], 0, i, x, y * 0.97, zs); setP(suYan[s], 1, i, x, y * 0.97, ys); }
      for (let s = 0; s < SUY; s++) setP(suUst, s, i, x, -yar * 0.97 + (s / (SUY - 1)) * 2 * yar * 0.97, ys);
      const o = i * 3, ek = Math.max(-1, Math.min(1, (e / A0) * 0.8)), C = suUst.attributes.color.array as Float32Array;
      for (let s = 0; s < SUY; s++) { const oo = (s * KOL + i) * 3; C[oo] = 0.2 + 0.5 * Math.max(0, ek) + 0.0 * ek; C[oo + 1] = 0.55 + 0.3 * ek; C[oo + 2] = 0.85 + 0.12 * ek; }
      for (let s = 0; s < 2; s++) { const P = kenarCizgi[s].geometry.attributes.position.array as Float32Array; P[o] = xS(x); P[o + 1] = (s ? yar : -yar) * 0.97; P[o + 2] = ys; }
    }
    for (const g of [tabanG, ...yanG, suUst, ...suYan]) { g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); }
    suUst.attributes.color.needsUpdate = true; kenarCizgi.forEach((l) => { l.geometry.attributes.position.needsUpdate = true; l.geometry.computeBoundingSphere(); });
  }

  // ---------------- ufuk ve sıçrama işaretleri, tümsek tutamağı
  const duzlem = (renk: string, op: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(GEN * S10, 1), new THREE.MeshBasicMaterial({ color: renk, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false })); m.rotation.set(Math.PI / 2, 0, Math.PI / 2); m.renderOrder = 9; T.add(m); return m; };
  const ufukD = duzlem(RENK.ufuk, 0.32), sicrD = duzlem(RENK.sicrama, 0.32);
  const etik = (ad: string, renk: string) => { const e = document.createElement('div'); e.className = 'su-etik'; e.textContent = ad; e.style.color = renk; const o = new CSS2DObject(e); T.add(o); return o; };
  const ufukE = etik('UFUK  (akış = dalga)', RENK.ufuk), sicrE = etik('HİDROLİK SIÇRAMA', RENK.sicrama), tutE = etik('tümseği sürükle', '#e9b659');
  const tutamak = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), pirinc()); tutamak.renderOrder = 10; T.add(tutamak);
  const halka = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.04, 8, 40), new THREE.MeshBasicMaterial({ color: '#e9b659', transparent: true, opacity: 0.8 })); halka.rotation.x = Math.PI / 2; tutamak.add(halka);

  // izleyiciler: akıntıyla sürüklenen boncuklar (hız alanını gösterir; paketi taşımaz)
  const BON = 70, bon = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#6fb8ff', emissiveIntensity: 0.6 }), BON), bx = new Float32Array(BON), by = new Float32Array(BON), mt = new THREE.Matrix4();
  for (let i = 0; i < BON; i++) { bx[i] = KANAL.xa + Math.random() * (KANAL.xb - KANAL.xa); by[i] = (Math.random() - 0.5) * 0.8 * yar * 2; } bon.frustumCulled = false; bon.renderOrder = 8; T.add(bon);

  function isaretleriGuncelle() {
    const ust = zS(Math.max(...Array.from(yukseklik)) + 0.02);
    if (k.xh !== null) { ufukD.visible = ufukE.visible = true; ufukD.scale.y = zS(DUVAR) + 0.01; ufukD.scale.set(1, 1, 1); ufukD.geometry.dispose(); ufukD.geometry = new THREE.PlaneGeometry(GEN * S10, zS(DUVAR)); ufukD.position.set(xS(k.xh), 0, zS(DUVAR) / 2); ufukE.position.set(xS(k.xh), 0, zS(DUVAR) + 0.5); } else ufukD.visible = ufukE.visible = false;
    const j = k.sicrama; if (j) { sicrD.visible = sicrE.visible = true; sicrD.geometry.dispose(); sicrD.geometry = new THREE.PlaneGeometry(GEN * S10, zS(DUVAR)); sicrD.position.set(xS(j.x), 0, zS(DUVAR) / 2); sicrE.position.set(xS(j.x), 0, zS(DUVAR) + 0.5); } else sicrD.visible = sicrE.visible = false;
    tutamak.position.set(xS(p.x0), 0, zS(p.A + (k.xh !== null ? k.hc : k.hAt(p.x0))) + 1.4 + ust * 0); tutE.position.set(xS(p.x0), 0, tutamak.position.z + 1.2);
  }
  const sur = surukle3B(S, { tutamak, konum: () => tutamak.position, mod: () => 'yatay', tasi: (q) => { p = { ...p, x0: q.x / S10 }; degisti(); }, durum: (t) => (sahneEl.style.cursor = t ? 'grabbing' : '') });

  // ---------------- paket bırakma
  const tur = (P: IzliPaket['P']): Tur => (P.dal === 'sag' ? 'giden' : P.dal === 'kisa' ? 'kisa' : P.dal === 'uzun' ? 'kacan' : 'suruklenen');
  function paketBirak(x: number) {
    x = Math.min(KANAL.xb - 0.15, Math.max(KANAL.xa + 0.15, x)); paketler = []; zaman = 0;
    for (const yon of [1, -1] as const) { const P = paketKur(a, x, yon, om, dag, A0, SIGMA0); if (P) paketler.push({ P, iz: [{ t: 0, x }], tur: tur(P), x0: x }); }
    yeni = false; if (!animAcik()) { for (let i = 0; i < TW / 0.01; i++) ilerlet(0.01); } iste();
  }
  function kisaGonder() {
    const xb = engellemeNoktasi(a, om, k.xh); if (xb === null || !dag) return; const x = Math.max(KANAL.xa + 0.2, xb - 0.9);
    const P = paketKur(a, x, 1, om, true, A0, SIGMA0 * 0.7, 'kisa'); if (!P) return; paketler = [{ P, iz: [{ t: 0, x }], tur: 'kisa', x0: x }]; zaman = 0; yeni = false; if (!animAcik()) for (let i = 0; i < TW / 0.01; i++) ilerlet(0.01); iste();
  }
  function ilerlet(dt: number) {
    zaman += dt;
    for (const q of paketler) { const once = q.P.dal; paketIlerle(a, q.P, dt, dag); if (zaman <= TW && q.P.durum === 'yasiyor') q.iz.push({ t: zaman, x: q.P.x }); if (q.P.dal !== once) q.tur = tur(q.P); }
  }

  // ---------------- tıkla: paket. Sürüklemeyi (kamera dönmesi) tıklamadan ayır
  let bas: { x: number; y: number; t: number } | null = null; const el = S.renderer.domElement, isin = new THREE.Raycaster(), fare = new THREE.Vector2();
  el.addEventListener('pointerdown', (e) => { bas = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  el.addEventListener('pointerup', (e) => {
    if (!bas) return; const hareket = Math.hypot(e.clientX - bas.x, e.clientY - bas.y), sure = performance.now() - bas.t; bas = null; if (hareket > 5 || sure > 450) return;
    const r = el.getBoundingClientRect(); fare.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); isin.setFromCamera(fare, S.kamera);
    if (isin.intersectObject(tutamak, true).length) return;
    const vur = isin.intersectObjects([suUstM, ...suYanM], false)[0]; if (!vur) return;
    const x = vur.point.x / S10; if (x > KANAL.xa && x < KANAL.xb) paketBirak(x);
  });

  // ---------------- kamera
  const BAK: Record<string, { yon: [number, number, number]; hedef: [number, number, number] }> = { egik: { yon: [0, -1, 0.62], hedef: [xo * 0.9, 0, 2] }, yan: { yon: [0, -1, 0.05], hedef: [xo, 0, 3] }, ust: { yon: [0, -0.03, 1], hedef: [xo, 0, 0] } };
  let bakis = 'egik';
  const kadraj = (sure?: number) => { const b = BAK[bakis], tg = Math.tan((S.kamera.fov * Math.PI) / 360), d = Math.max((uz / 2 + 2) / (tg * S.kamera.aspect), bakis === 'ust' ? 8 / tg : 8 / tg) * (bakis === 'egik' ? 1.05 : 1.12), l = Math.hypot(...b.yon); S.kameraGit([b.hedef[0] + (b.yon[0] / l) * d, b.hedef[1] + (b.yon[1] / l) * d, b.hedef[2] + (b.yon[2] / l) * d], b.hedef, sure); };

  // ---------------- paneller ve arayüz
  const tuval = { suz: $<HTMLCanvasElement>('[data-suz]'), kd: $<HTMLCanvasElement>('[data-kd]'), hiz: $<HTMLCanvasElement>('[data-hiz]'), lam: $<HTMLCanvasElement>('[data-lam]') };
  function girdi(): Girdi { return { k, a, Tw: TW, t: zaman, paketler, dag, om, xb: dag || true ? engellemeNoktasi(a, om, k.xh) : null }; }
  const rejimAd = { ufuksuz: 'ufuk yok', ufuklu: 'ufuk var', bogulmus: 'ufuk boğuldu' } as const;
  function arayuz(agir: boolean) {
    const g = girdi(); if (agir) { suUzayZaman(tuval.suz, g); karaDelikUzayZaman(tuval.kd, g); hizGrafik(tuval.hiz, g); dalgaBoyuGrafik(tuval.lam, g); }
    const xb = g.xb;
    hudYaz(kok, { xh: k.xh === null ? '—' : `${kes(k.xh)} m`, hc: `${kes(k.hc * 100, 1)} cm`, frmax: kes(k.frMax, 2), kappa: k.xh === null ? '—' : `${kes(k.kappa, 2)} 1/s`, u0: `${kes(k.U0, 3)} m/s`, h0: `${kes(k.h0 * 100, 1)} cm`, rejim: rejimAd[k.rejim], xj: k.sicrama ? `${kes(k.sicrama.x)} m` : '—', fr1: k.sicrama ? kes(k.sicrama.fr1, 2) : '—', xb: xb === null ? '—' : `${kes(xb)} m` });
    const v: Record<string, string> = { U0: `${kes(p.U0, 2)} m/s`, h0: `${kes(p.h0 * 100, 1)} cm`, A: `${kes(p.A * 100, 1)} cm`, w: `${kes(p.w * 100, 0)} cm`, kapak: `%${kes(p.kapak * 100, 0)}`, om: `${kes(om, 1)} rad/s` };
    for (const i of kok.querySelectorAll<HTMLInputElement>('input[data-g]')) { const ad = i.dataset.g!; if (document.activeElement !== i) i.value = String(ad === 'om' ? om : (p as unknown as Record<string, number>)[ad]); $(`[data-o="${ad}"]`).textContent = v[ad]; }
    $('[data-dag]').setAttribute('aria-pressed', String(dag)); $('[data-dag]').textContent = dag ? 'Dağınım: açık' : 'Dağınım: kapalı'; $('[data-kisa]').hidden = !dag || xb === null;
    const es = esikHizi(p.h0, p.A); $('[data-esik]').textContent = es === null ? '—' : `${kes(es, 3)} m/s`;
    const cum = $('[data-cumle]'); let s: string;
    if (k.rejim === 'ufuksuz') s = `Akış tümseğin üstünde ${kes(k.frMax, 2)} Froude sayısına çıkıyor, 1'e varamıyor: dalga her yerde akıntıya karşı gidebilir, ufuk yok. Ufuk için akış hızı en az ${es === null ? 'yok' : kes(es, 3) + ' m/s'} olmalı.`;
    else if (k.rejim === 'bogulmus') s = 'Sıçrama tepeye kadar çıkıp ufku suyun altına gömdü: akış her yerde dalgadan yavaş. Çıkış kapağını aç.';
    else s = `Ufuk tümseğin tepesinde, x = ${kes(k.xh!)} m. Ardında akış dalgadan hızlı; yüzey çekimi κ = ${kes(k.kappa)} 1/s. ${k.tikandi ? `Akış hız eşiğini geçtiği için tümsek suyu tıkıyor, üst akım ${kes(k.h0 * 100, 1)} cm'e yükseldi.` : ''}`;
    if (cum.textContent !== s) cum.textContent = s; S.iste();
  }
  let kare = 0; const iste = () => { if (!kare) kare = requestAnimationFrame(() => { kare = 0; arayuz(true); }); };
  function degisti() { tazele(); sebekeGuncelle(); isaretleriGuncelle(); paketler = []; zaman = 0; iste(); }

  let sayac = 0;
  const dongu = donguKur({ eleman: sahneEl, adim: (dt) => {
    if (!animAcik()) return;
    const canli = paketler.some((q) => q.P.durum === 'yasiyor'); if (canli) { const n = Math.max(1, Math.round(dt / 0.01)); for (let i = 0; i < n; i++) ilerlet(dt / n); }
    for (let i = 0; i < BON; i++) { bx[i] += k.U(bx[i]) * dt; if (bx[i] > KANAL.xb) bx[i] = KANAL.xa + 0.01; const x = bx[i], hh = k.hAt(x); mt.makeTranslation(xS(x), by[i], zS(k.zAt(x) + hh * 0.97 + eta(x) * GORUNUR_GENLIK) + 0.02); bon.setMatrixAt(i, mt); } bon.instanceMatrix.needsUpdate = true;
    sayac++; if (canli || sayac % 6 === 0) { sebekeGuncelle(); arayuz(sayac % 2 === 0); }
    halka.rotation.z += dt * 0.6;
  } });

  // ---------------- olaylar
  kok.addEventListener('input', (o) => {
    const e = o.target as HTMLInputElement, ad = e.dataset.g; if (!ad) return; const d = Number(e.value);
    if (ad === 'om') { om = kisit(d, [1, 7]); paketler = []; iste(); return; }
    p = { ...p, [ad]: d }; degisti();
  });
  kok.addEventListener('click', (o) => {
    const b = (o.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
    if (b.dataset.bak) { bakis = b.dataset.bak; kadraj(); }
    else if (b.hasAttribute('data-dag')) { dag = !dag; paketler = []; zaman = 0; iste(); }
    else if (b.hasAttribute('data-kisa')) kisaGonder();
    else if (b.dataset.kur) { const ad = b.dataset.kur; if (ad === 'ufuksuz') p = { ...VARSAYILAN, U0: 0.15 }; else if (ad === 'ufuk') p = { ...VARSAYILAN }; else if (ad === 'bogulmus') p = { ...VARSAYILAN, kapak: 1 }; else if (ad === 'dar') p = { ...VARSAYILAN, w: 0.12 }; degisti(); kok.querySelectorAll<HTMLElement>('[data-kur]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }
    else if (b.hasAttribute('data-sifirla')) { paketler = []; zaman = 0; iste(); }
  });
  const boyut = new ResizeObserver(iste); Object.values(tuval).forEach((c) => boyut.observe(c));

  ayrilirkenYap(() => { cancelAnimationFrame(kare); dongu.durdur(); boyut.disconnect(); sur(); yokEt(T); oda(); arkaT.dispose(); tablaT.dispose(); S.yokEt(); });
  sebekeGuncelle(); isaretleriGuncelle(); kadraj(0.01); arayuz(true);
  requestAnimationFrame(() => { paketBirak(k.xh !== null ? k.xh - 0.45 : -0.5); });
  void dalgaHizi; void SINIR;
}

import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
