// TELESKOBUN İÇİ (v0.32.0). Kesiti açılan 3B gövde ve içinden geçen ışık.
// Işın hesabı teleskop-optik.ts'te (tam Snell, dalga boyuna bağlı kırma indisi). Bu dosya yalnız çizer.
// Birim mm; kök grup 0,01 ile küçültülür. Optik eksen +x, yukarı +z, ışınlar xy düzleminde, diyagonal ışığı +z'ye çıkarır.
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { sahneKur, THREE, etiket } from '../sahne3b';
import { donguKur } from '../sim/dongu';
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { hudYaz } from '../gorsel/hud';
import { ayna, arka, cam, isinMalzemesi, karisim, odaIsigi, pirinc, celik } from '../optik/gorunum';
import { renk } from '../optik/optik';
import { ALETLER, aletBul, demet, enIyiOdak, leke, odakUzakligi, yuzeyler, type Alet, type Iz } from './teleskop-optik';
import { aletOku, aletYaz, tr } from './teleskop-ortak';

const OLCEK = 0.01, YOL_HIZI = 420; // ışık yolu mm/s (gösterim hızı, ışığın hızı değil)
const DALGALAR: [number, string][] = [[486, 'mavi'], [546, 'yeşil'], [656, 'kırmızı']];

const torna = (p: [number, number][], dilim = 72) => {
  const g = new THREE.LatheGeometry(p.map(([r, x]) => new THREE.Vector2(Math.max(r, 1e-4), x)), dilim);
  g.rotateZ(-Math.PI / 2); // lathe ekseni y → optik eksen x
  return g;
};
const silindirZ = (r: number, z0: number, z1: number, x: number, m: THREE.Material, acik = true) => {
  const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, z1 - z0, 40, 1, acik), m);
  s.rotation.x = Math.PI / 2; s.position.set(x, 0, (z0 + z1) / 2); return s;
};
const silindirX = (r: number, x0: number, x1: number, m: THREE.Material, acik = true) => {
  const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, x1 - x0, 56, 1, acik), m);
  s.rotation.z = Math.PI / 2; s.position.set((x0 + x1) / 2, 0, 0); return s;
};
const kure = (R: number, c: number, r: number) => c + Math.sqrt(Math.max(0, R * R - r * r)); // eksen üstündeki kürenin x'i

interface Olcu { xSon: number; zUst: number; tupR: number; xd: number; dY: number }
function olcuBul(a: Alet, fe: number): Olcu {
  const d = yuzeyler(a, null).find((y) => y.ad === 'Diyagonal' || y.ad === 'Düz ayna')!, xd = (d.geo as { p: [number, number, number] }).p[0];
  const dY = a.tur === 'newton' ? a.g.zf : a.g.dY;
  return { xd, dY, xSon: a.tur === 'newton' ? a.g.L + 15 : xd + 40, zUst: dY + fe + 45, tupR: a.g.tup };
}

/** Alet gövdesi: mm cinsinden bir grup. fe = göz merceği odağı. kes: kesit düzlemi. */
function govde(a: Alet, fe: number, kes: THREE.Plane, kapat: THREE.Material[]) {
  const g = new THREE.Group(), ol = olcuBul(a, fe), D = a.D, rmax = D / 2 + 3;
  const tup = new THREE.MeshStandardMaterial({ color: '#141c2e', metalness: 0.5, roughness: 0.55, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, clippingPlanes: [kes] });
  const ic = new THREE.MeshStandardMaterial({ color: '#0a0f1c', metalness: 0.2, roughness: 0.9, side: THREE.DoubleSide, clippingPlanes: [kes] });
  const metal = pirinc(), cel = celik(), gl = cam('#9fd0ff', 0.2), al = ayna();
  kapat.push(tup, ic, metal, cel, gl, al);
  const ekle = (o: THREE.Object3D) => { g.add(o); return o; };

  if (a.tur === 'mak') {
    const m = { L: a.g.L, t: 10, R1: 316, R2: 340, Rp: 848.3, engelR: 19, delik: 14 };
    // tüp: önde düzeltme merceğinin hizasından arkadaki göz merceği taşıyıcısına kadar
    ekle(silindirX(ol.tupR, -2, ol.xd + 30, tup));
    // düzeltme merceği (meniskus): ön yüz r=0..rmax, kenar, arka yüz
    const on: [number, number][] = [], ar: [number, number][] = [];
    for (let i = 0; i <= 24; i++) { const r = (rmax * i) / 24; on.push([r, kure(m.R1, -m.R1, r) - m.R1 + m.R1]); ar.push([r, kure(m.R2, m.t - m.R2, r)]); }
    ekle(new THREE.Mesh(torna([...on, ...ar.reverse()]), gl));
    // ikincil ayna: arka yüzde, r < engelR olan alüminyum nokta
    const nk: [number, number][] = []; for (let i = 0; i <= 8; i++) { const r = (m.engelR * i) / 8; nk.push([r, kure(m.R2, m.t - m.R2, r) + 0.15]); }
    ekle(new THREE.Mesh(torna(nk), al));
    // birincil ayna: delikli, arkası 14 mm kalın
    const p1: [number, number][] = [], p2: [number, number][] = [];
    for (let i = 0; i <= 24; i++) { const r = m.delik + ((rmax - m.delik) * i) / 24, x = kure(m.Rp, m.L - m.Rp, r); p1.push([r, x]); p2.push([r, x + 14]); }
    ekle(new THREE.Mesh(torna([...p1, ...p2.reverse()]), al));
    // merkez baffle (ışığı doğrudan göze kaçırmayan boru) ve odaklayıcı
    ekle(silindirX(m.delik + 3, m.L - 4, ol.xd + 20, metal));
  } else if (a.tur === 'mercekli') {
    const t = a.g.t, R = 931, yz: [number, number][] = [], yz2: [number, number][] = [];
    for (let i = 0; i <= 24; i++) { const r = ((D / 2 + 2) * i) / 24; yz.push([r, R - Math.sqrt(R * R - r * r)]); yz2.push([r, t - R + Math.sqrt(R * R - r * r)]); }
    ekle(new THREE.Mesh(torna([...yz, ...yz2.reverse()]), gl));
    ekle(silindirX(ol.tupR, 0, ol.xd + 30, tup));
  } else {
    // Newton: parabol birincil
    const f = 750, L = a.g.L, pa: [number, number][] = [], pb: [number, number][] = [];
    for (let i = 0; i <= 28; i++) { const r = ((D / 2) * i) / 28, x = L - (r * r) / (4 * f); pa.push([r, x]); pb.push([r, x + 18]); }
    ekle(new THREE.Mesh(torna([...pa, ...pb.reverse()]), al));
    ekle(silindirX(ol.tupR, 0, L + 18, tup));
  }
  // diyagonal (ya da Newton'un düz aynası): ışığı +z'ye çıkarır
  const dr = a.tur === 'newton' ? 19 : a.tur === 'mak' ? 14 : 16;
  const dgn = new THREE.Mesh(new THREE.CircleGeometry(dr, 40), al);
  dgn.scale.set(Math.SQRT2, 1, 1); // 45° eğik düzlemin eksenden bakışı elips; disk eğik duruyor, kendisi çemberdir
  dgn.scale.set(1, 1, 1);
  dgn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(a.tur === 'newton' ? 1 : -1, 0, 1).normalize());
  dgn.position.set(ol.xd, 0, 0); ekle(dgn);
  // odaklayıcı boru ve göz merceği
  ekle(silindirZ(17, 0, ol.dY - 20, ol.xd, metal));
  ekle(silindirZ(14.5, ol.dY - 20, ol.dY + fe + 30, ol.xd, cel));
  ekle(silindirZ(19, ol.dY + fe + 20, ol.dY + fe + 32, ol.xd, new THREE.MeshStandardMaterial({ color: '#10131c', roughness: 0.9 })));
  const gm = new THREE.Mesh(new THREE.CircleGeometry(13, 36), gl); gm.position.set(ol.xd, 0, ol.dY + fe); ekle(gm);
  // odak düzlemi: görüntünün oluştuğu yer, küçük bir halka
  const hl = new THREE.Mesh(new THREE.RingGeometry(5.8, 6, 48), new THREE.MeshBasicMaterial({ color: '#7fb8ff', side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
  hl.position.set(ol.xd, 0, ol.dY); ekle(hl);
  void ic;
  return { grup: g, ol };
}

function etiketler(a: Alet, ol: Olcu, fe: number): { ad: string; x: number; z: number }[] {
  const alt = -ol.tupR - 16;
  if (a.tur === 'mak') return [{ ad: 'düzeltme merceği + ikincil nokta', x: 5, z: alt }, { ad: 'birincil ayna', x: a.g.L + 6, z: alt }, { ad: 'diyagonal', x: ol.xd + 10, z: alt + 60 }, { ad: `göz merceği ${tr(fe)} mm`, x: ol.xd, z: ol.dY + fe + 55 }];
  if (a.tur === 'mercekli') return [{ ad: 'objektif (tek mercek)', x: 4, z: alt }, { ad: 'diyagonal', x: ol.xd, z: alt + 60 }, { ad: `göz merceği ${tr(fe)} mm`, x: ol.xd, z: ol.dY + fe + 55 }];
  return [{ ad: 'parabol birincil ayna', x: a.g.L, z: alt }, { ad: 'düz ayna', x: ol.xd, z: alt + 40 }, { ad: `göz merceği ${tr(fe)} mm`, x: ol.xd, z: ol.dY + fe + 55 }];
}

export function kur(kok: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const sahneEl = $('[data-sahne]');
  const S3 = sahneKur(sahneEl, { kamera: { konum: [2, -9, 3], hedef: [1.5, 0, 0.5], gorusAcisi: 38 }, yakinlik: [0.05, 30] });
  S3.renderer.localClippingEnabled = true;
  const oda = odaIsigi(S3.renderer, S3.sahne), arkaT = arka(); S3.sahne.background = arkaT;
  const kes = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); // y < 0 (kameraya bakan yarı) kesilir; ışınlar y = 0'a dizili
  const kokG = new THREE.Group(); kokG.scale.setScalar(OLCEK); S3.sahne.add(kokG);
  const lm = isinMalzemesi(4.5); karisim(lm, true); lm.uniforms.uP.value = 60; // dalga cephesi her 60 mm yolda bir parlar
  let lg = new LineSegmentsGeometry(); const cizgi = new LineSegments2(lg, lm); cizgi.frustumCulled = false; cizgi.renderOrder = 5; kokG.add(cizgi);

  let a = aletOku(), fe = a.gozler[0] ?? 25, aci = 0, ayri = true, kesik = true, akis = true, uT = animAcik() ? 0 : 1e5, enUzun = 1500;
  if (a.tur === 'durbun') a = ALETLER[0];
  let gov: { grup: THREE.Group; ol: Olcu } | null = null, malz: THREE.Material[] = [], etk: THREE.Object3D[] = [];
  const yok = (o: THREE.Object3D) => o.traverse((n) => { const q = n as THREE.Mesh; q.geometry?.dispose(); });

  function govdeKur() {
    if (gov) { kokG.remove(gov.grup); yok(gov.grup); malz.forEach((m) => m.dispose()); malz = []; }
    etk.forEach((e) => { kokG.remove(e); (e as unknown as { element: HTMLElement }).element.remove(); }); etk = [];
    gov = govde(a, fe, kes, malz); kokG.add(gov.grup);
    for (const e of etiketler(a, gov.ol, fe)) { const o = etiket(e.ad, [e.x, 0, e.z], { duz: true, renk: '#ffe3a6', boyut: 0.78 }); kokG.add(o); etk.push(o); }
    for (const m of malz) if ('clippingPlanes' in m) (m as THREE.Material).clippingPlanes = kesik ? [kes] : [];
  }

  function isinKur() {
    const izler: { iz: Iz; nm: number; zayif: number }[] = [];
    for (const [nm] of ayri ? DALGALAR : [[546, '']] as [number, string][]) {
      for (const iz of demet(a, 0, nm, fe, 'yelpaze', 9, 'xz')) izler.push({ iz, nm, zayif: 1 });
      if (aci > 0) for (const iz of demet(a, aci, nm, fe, 'yelpaze', 7, 'xz')) izler.push({ iz, nm, zayif: 0.8 });
    }
    const p: number[] = [], c: number[] = [], z: number[] = [], k = ayri ? 0.5 : 0.85; enUzun = 0;
    for (const { iz, nm, zayif } of izler) {
      const [r, gg, b] = renk(nm), n = iz.parcalar.length;
      iz.parcalar.forEach((q, i) => {
        const son = i === n - 1 && !iz.ekran, w = k * zayif;
        p.push(...q.a, ...q.b); c.push(r * w, gg * w, b * w, ...(son ? [0, 0, 0] : [r * w, gg * w, b * w])); z.push(q.s0, q.s1);
        enUzun = Math.max(enUzun, q.s1);
      });
    }
    lg.dispose(); lg = new LineSegmentsGeometry(); lg.setPositions(p); lg.setColors(c);
    lg.setAttribute('instanceS', new THREE.InstancedBufferAttribute(new Float32Array(z), 2)); cizgi.geometry = lg;
    S3.iste();
  }

  function hesapYaz() {
    const F = odakUzakligi(a), en = enIyiOdak(a, 546, aci), pay = leke(a, aci, 546, en.kayma).pay, ayrik = a.tur === 'mercekli' ? enIyiOdak(a, 486, aci).kayma - enIyiOdak(a, 656, aci).kayma : 0;
    hudYaz(kok, {
      acik: `${tr(a.D, 4)} mm`, odak: `${tr(F, 4)} mm`, oran: `f/${tr(F / a.D, 3)}`,
      engel: a.engel ? `${tr(a.engel, 3)} mm (%${tr(100 * a.engel / a.D, 2)})` : 'yok',
      gecen: `%${tr(pay * 100, 3)}`, leke: !Number.isFinite(en.rms) ? 'ışık odağa ulaşmıyor' : en.rms * 1000 < 0.01 ? '< 0,01 µm (ideal odak)' : `${tr(en.rms * 1000, 3)} µm`, airy: `${tr((1.2197 * 546e-6 * F) / a.D * 1000, 3)} µm`,
      renkfark: a.tur === 'mercekli' ? `${tr(Math.abs(ayrik), 3)} mm` : 'yok (aynada renk ayrılmaz)',
    });
  }

  function kameraKur(bak: 'yan' | 'ust' | 'egik' | 'odak', hizli = false) {
    const ol = olcuBul(a, fe);
    if (bak === 'odak') { const h: [number, number, number] = [ol.xd * OLCEK, 0, ol.dY * OLCEK]; S3.kameraGit([h[0] + 0.05, -(a.tur === 'mercekli' ? 0.2 : 0.14), h[2] + 0.03], h, hizli ? 0.01 : 1.1); return; }
    const xm = (-140 + ol.xSon) / 2, w = ol.xSon + 140, zm = (ol.zUst - ol.tupR) / 2, d = Math.max(w * 0.72, (ol.zUst + ol.tupR + 90) / 0.69) * OLCEK;
    const hedef: [number, number, number] = [xm * OLCEK, 0, zm * OLCEK];
    const konum: [number, number, number] = bak === 'yan' ? [hedef[0], -d, hedef[2]] : bak === 'ust' ? [hedef[0], -0.001, d * 0.9] : [hedef[0] + d * 0.16, -d * 0.95, hedef[2] + d * 0.26];
    S3.kameraGit(konum, hedef, hizli ? 0.01 : 1.1);
  }

  function hepsiniKur(hizli = false) {
    govdeKur(); isinKur(); hesapYaz(); yenidenYolla(); kameraKur('egik', hizli);
    $('[data-aletad]').textContent = a.ad; $('[data-cumle]').textContent = a.cumle;
    $('[data-tahmini]').textContent = a.tahmini.join('; ');
    $('[data-kaynakli]').textContent = a.kaynak.length ? a.kaynak.join('; ') : 'bu alet derste gösterilen bir örnek; ürün değeri iddia edilmiyor';
    kok.querySelectorAll<HTMLElement>('[data-alet]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.alet === a.id)));
    kok.querySelectorAll<HTMLElement>('[data-goz]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.goz) === fe)));
    S3.iste();
  }
  function yenidenYolla() { uT = animAcik() ? -20 : 1e5; zamanYaz(); }
  function zamanYaz() { lm.uniforms.uT.value = uT; S3.iste(); }

  const dongu = donguKur({ eleman: sahneEl, adim: (dt) => { if (!akis || !animAcik()) return; uT += dt * YOL_HIZI; if (uT > enUzun + 140 + 700) uT = -30; /* ışık varınca bir süre tam çizili kalır */ zamanYaz(); } });

  const akisD = $<HTMLButtonElement>('[data-akis]');
  kok.querySelectorAll<HTMLElement>('[data-alet]').forEach((b) => b.addEventListener('click', () => { a = aletBul(b.dataset.alet!); fe = a.gozler[0] ?? 25; aletYaz(a.id); hepsiniKur(); }));
  kok.querySelectorAll<HTMLElement>('[data-goz]').forEach((b) => b.addEventListener('click', () => { fe = Number(b.dataset.goz); hepsiniKur(true); }));
  kok.querySelectorAll<HTMLElement>('[data-bak]').forEach((b) => b.addEventListener('click', () => kameraKur(b.dataset.bak as 'yan' | 'ust' | 'egik' | 'odak')));
  $('[data-yolla]').addEventListener('click', () => { akis = true; akisD.setAttribute('aria-pressed', 'true'); yenidenYolla(); });
  akisD.addEventListener('click', () => { akis = !akis; akisD.setAttribute('aria-pressed', String(akis)); });
  const kesitD = $<HTMLButtonElement>('[data-kesit]'); kesitD.addEventListener('click', () => { kesik = !kesik; kesitD.setAttribute('aria-pressed', String(kesik)); for (const m of malz) m.clippingPlanes = kesik ? [kes] : []; S3.iste(); });
  const ayriD = $<HTMLInputElement>('[data-ayri]'); ayriD.addEventListener('change', () => { ayri = ayriD.checked; isinKur(); yenidenYolla(); });
  const aciD = $<HTMLInputElement>('[data-aci]'), aciO = $('[data-aci-sayi]');
  aciD.addEventListener('input', () => { aci = Number(aciD.value); aciO.textContent = `${tr(aci, 2)}°`; isinKur(); hesapYaz(); });

  hepsiniKur(true);
  ayrilirkenYap(() => { dongu.durdur(); if (gov) yok(gov.grup); malz.forEach((m) => m.dispose()); lg.dispose(); lm.dispose(); oda(); arkaT.dispose(); S3.yokEt(); });
}
