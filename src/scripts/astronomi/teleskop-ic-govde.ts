// TELESKOBUN İÇİ, gövde (v0.32.0 inceleme düzeltmesi): kalınlığı olan gerçek tüp, halkalar, ayna yuvası, diyagonal, odaklayıcı,
// göz merceği gövdesi, kundak ve üç ayak. Optik tezgâhının (v0.28.1) malzemeleri ve parçalarıyla: pirinç, çelik, ayna, cam, torna, ayak.
// Birim mm, optik eksen +x, yukarı +z. Kesit düzlemi y = 0: kameraya bakan yarı (y < 0) kesilir, kesilen katı yüzler taramalı çizilir.
import { THREE } from '../sahne3b';
import { ayna, cam, celik, pirinc } from '../optik/gorunum';
import { ayak, torna } from '../optik/parcalar';
import { yuzeyler, type Alet } from './teleskop-optik';

export interface Olcu {
  xd: number; dY: number; Ro: number; Ri: number;
  /** tüpün ilk ve son x'i */ x0: number; xSon: number;
  /** alet, kundak ve ayakların en üst ve en alt z'si */ zUst: number; zAlt: number;
  /** üstten bakışta yarı genişlik (y yönü) */ yayilim: number;
}
export interface Govde {
  grup: THREE.Group; ol: Olcu;
  /** kesilen katı yüzlerin taramalı kapakları: kesit kapalıyken gizlenir */ kesit: THREE.Group;
  etiketler: { ad: string; x: number; z: number; hx: number; hz: number }[];
}

const DUVAR = 4, KUNDAK = 22, BAS = 58, BACAK = 150, ACI = (28 * Math.PI) / 180, DOGRU = 0.1;
const kure = (R: number, c: number, r: number) => c + Math.sqrt(Math.max(0, R * R - r * r)); // eksen üstündeki kürenin x'i

export function olcuBul(a: Alet, fe: number): Olcu {
  const d = yuzeyler(a, null).find((y) => y.ad === 'Diyagonal' || y.ad === 'Düz ayna')!, xd = (d.geo as { p: [number, number, number] }).p[0];
  const newton = a.tur === 'newton', dY = newton ? a.g.zf : a.g.dY;
  const Ro = Math.max(a.g.tup, a.D / 2 + 10), Ri = Ro - DUVAR;
  const x0 = a.tur === 'mercekli' ? -60 : a.tur === 'mak' ? -6 : 0, xSon = (newton ? a.g.L : xd) + 36;
  const zAlt = -(Ro + KUNDAK + BAS + 8) - BACAK * Math.cos(ACI) - 8;
  return { xd, dY, Ro, Ri, x0, xSon, zUst: Math.max(dY + fe + 36, Ro + 96), zAlt, yayilim: Ro + BACAK * Math.sin(ACI) + 30 };
}

/** Alet gövdesi. kapat: kesitle kırpılan malzemeler; sabit: kırpılmayanlar (kundak, ayaklar, kapaklar). İkisini de çağıran atar. */
export function govde(a: Alet, fe: number, kapat: THREE.Material[], sabit: THREE.Material[]): Govde {
  const g = new THREE.Group(), kesit = new THREE.Group(), ol = olcuBul(a, fe), { xd, dY, Ro, Ri, x0, xSon } = ol, D = a.D, R = D / 2 + 3, newton = a.tur === 'newton';
  g.add(kesit);
  const M = <T extends THREE.Material>(m: T, kirp = true): T => { (kirp ? kapat : sabit).push(m); return m; };
  const iki = <T extends THREE.Material>(m: T): T => { m.side = THREE.DoubleSide; return m; };
  const pir = M(iki(pirinc())), pirK = M(iki(pirinc(true))), cel = M(iki(celik()));
  const boya = M(new THREE.MeshStandardMaterial({ color: '#22345d', metalness: 0.55, roughness: 0.34, side: THREE.DoubleSide }));
  const ic = M(new THREE.MeshStandardMaterial({ color: '#141b30', metalness: 0.1, roughness: 0.92, side: THREE.DoubleSide }));
  const kara = M(new THREE.MeshStandardMaterial({ color: '#0b0e17', metalness: 0.15, roughness: 0.75, side: THREE.DoubleSide }));
  const al = M(ayna()), gl = M(cam('#9fd0ff', 0.2));
  const kenarM = M(new THREE.LineBasicMaterial({ color: '#bfe4ff', transparent: true, opacity: 0.8 }));

  // ---- Kesit kapakları: y = 0 düzleminde, katı malzemenin kesilmiş yüzü, 45° taramalı ----
  const tarama = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d')!; x.fillStyle = '#ffffff'; x.fillRect(0, 0, 32, 32); x.strokeStyle = '#46506b'; x.lineWidth = 3; for (const o of [-32, 0, 32]) { x.beginPath(); x.moveTo(o, 32); x.lineTo(o + 32, 0); x.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 9, 1 / 9); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  sabit.push({ dispose: () => tarama.dispose() } as unknown as THREE.Material);
  const kapakM = (renk: string, op = 1) => M(new THREE.MeshBasicMaterial({ color: renk, map: tarama, side: THREE.DoubleSide, transparent: op < 1, opacity: op, depthWrite: op >= 1 }), false);
  const kCel = kapakM('#aebbd8'), kPir = kapakM('#f2b24c'), kBoya = kapakM('#7f97c8'), kCam = kapakM('#bfe4ff', 0.6), kKara = kapakM('#7a8296');
  const sekil = (pts: [number, number][], m: THREE.Material) => { // pts: [x, z]
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)))); geo.rotateX(Math.PI / 2);
    const k = new THREE.Mesh(geo, m); k.position.y = DOGRU; k.renderOrder = 1; kesit.add(k);
  };
  const dikd = (xa: number, xb: number, za: number, zb: number, m: THREE.Material) => sekil([[xa, za], [xb, za], [xb, zb], [xa, zb]], m);
  /** [yarıçap, x] profilinin eksenin iki yanındaki kesiti */
  const donme = (p: [number, number][], m: THREE.Material) => { sekil(p.map(([r, x]) => [x, r]), m); sekil(p.map(([r, x]) => [x, -r]), m); };

  // ---- Dönel parçalar ----
  const dolu = (p: [number, number][], m: THREE.Material, kap?: THREE.Material, dilim = 72) => { g.add(new THREE.Mesh(torna(p, dilim), m)); if (kap) donme(p, kap); };
  /** z ekseni etrafında dönel parça: profil [yarıçap, yükseklik z], merkez x = xc */
  const dolZ = (p: [number, number][], xc: number, m: THREE.Material, kap?: THREE.Material) => {
    const k = new THREE.Mesh(torna(p, 56), m); k.rotation.y = -Math.PI / 2; k.position.x = xc; g.add(k);
    if (kap) { sekil(p.map(([r, h]) => [xc - r, h]), kap); sekil(p.map(([r, h]) => [xc + r, h]), kap); }
  };
  /** x ekseninde içi boş boru; üst duvarın kapağında `bosluk` aralıkları açık kalır (odaklayıcı deliği) */
  const boruX = (ro: number, ri: number, xa: number, xb: number, dis: THREE.Material, ici: THREE.Material, kap: THREE.Material, bosluk: [number, number][] = []) => {
    dolu([[ro, xa], [ro, xb]], dis); dolu([[ri, xa], [ri, xb]], ici); dolu([[ro, xa], [ri, xa]], dis); dolu([[ri, xb], [ro, xb]], dis);
    dikd(xa, xb, -ro, -ri, kap);
    let parca: [number, number][] = [[xa, xb]];
    for (const [b0, b1] of bosluk) parca = parca.flatMap(([p0, p1]): [number, number][] => (b1 <= p0 || b0 >= p1 ? [[p0, p1]] : [...(b0 > p0 ? [[p0, b0] as [number, number]] : []), ...(b1 < p1 ? [[b1, p1] as [number, number]] : [])]));
    for (const [p0, p1] of parca) dikd(p0, p1, ri, ro, kap);
  };
  const boruZ = (xc: number, za: number, zb: number, ro: number, ri: number, dis: THREE.Material, ici: THREE.Material, kap: THREE.Material) => {
    dolZ([[ro, za], [ro, zb]], xc, dis); dolZ([[ri, za], [ri, zb]], xc, ici); dolZ([[ro, zb], [ri, zb]], xc, dis); dolZ([[ri, za], [ro, za]], xc, dis);
    dikd(xc - ro, xc - ri, za, zb, kap); dikd(xc + ri, xc + ro, za, zb, kap);
  };
  const halka = (xc: number, r0: number, r1: number, en: number, m: THREE.Material, kap: THREE.Material) => dolu([[r0, xc - en / 2], [r1, xc - en / 2], [r1, xc + en / 2], [r0, xc + en / 2], [r0, xc - en / 2]], m, kap);
  const camParca = (p: [number, number][], dilim = 72) => { // kapalı profil: cam + kenar çizgisi + kesit
    const geo = torna(p, dilim); g.add(new THREE.Mesh(geo, gl), new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), kenarM)); donme(p, kCam);
  };
  const yuzeyNok = (f: (r: number) => number, r0: number, r1: number, n = 28): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const r = r0 + ((r1 - r0) * i) / n; return [r, f(r)]; });

  // ---- Tüp: kalın duvar, boya dışta, mat koyu içte; odaklayıcı deliği üst duvarda açık ----
  const delik = 21.5;
  boruX(Ro, Ri, x0, xSon, boya, ic, kBoya, [[xd - delik + 3, xd + delik - 3]]);
  halka(x0 + 4, Ri - 2, Ro + 3, 8, pir, kPir); // ön kenar halkası (pirinç)
  halka(xSon - 14, Ri - 2, Ro + 3, 8, pir, kPir); // arka halka
  dolu([[0, xSon - 8], [Ri, xSon - 8], [Ri, xSon], [0, xSon]], cel, kCel); // arka kapak

  const et: Govde['etiketler'] = [];
  if (a.tur === 'mak') {
    const m = { L: a.g.L, t: 10, R1: 316, R2: 340, Rp: 848.3, engelR: 19, delik: 14 };
    // düzeltme merceği (meniskus) ve pirinç hücresi
    halka(3, R - 0.5, Ri + 1, 16, pirK, kPir);
    const on = yuzeyNok((r) => kure(m.R1, -m.R1, r), 0, R), ar = yuzeyNok((r) => kure(m.R2, m.t - m.R2, r), 0, R);
    camParca([...on, ...ar.reverse()]);
    g.add(new THREE.Mesh(torna(yuzeyNok((r) => kure(m.R2, m.t - m.R2, r) + 0.2, 0, m.engelR, 10), 48), al)); // ikincil: arka yüzdeki alüminyum nokta
    // birincil ayna: kalın cam, ön yüzü kaplı; çevresinde pirinç yuva
    const p1 = yuzeyNok((r) => kure(m.Rp, m.L - m.Rp, r), m.delik, R, 32), arka = p1.map(([r, x]) => [r, x + 14] as [number, number]), xe = p1[p1.length - 1][1];
    g.add(new THREE.Mesh(torna(p1, 96), al), new THREE.Mesh(torna(arka, 96), kara), new THREE.Mesh(torna([[R, xe], [R, xe + 14]], 96), kara));
    donme([...p1, ...[...arka].reverse()], kCam);
    halka(xe + 6, R, Ri, 24, pirK, kPir);
    dolu([[Ri, m.L + 14], [m.delik + 3, m.L + 14], [m.delik + 3, m.L + 22], [Ri, m.L + 22]], cel, kCel); // yuvanın arka plakası
    boruX(m.delik + 3, m.delik, 150, m.L + 22, pir, kara, kPir); // deliğin içindeki baffle borusu
    et.push({ ad: 'düzeltme merceği + ikincil nokta', x: 4, z: Ro + 44, hx: 4, hz: Ro - 6 }, { ad: 'birincil ayna', x: m.L - 6, z: Ro + 44, hx: m.L - 6, hz: R - 2 });
  } else if (a.tur === 'mercekli') {
    const t = a.g.t, Rk = 931, rr = D / 2 + 2;
    halka(t / 2, rr - 0.5, Ri + 1, 14, pirK, kPir);
    const on = yuzeyNok((r) => Rk - Math.sqrt(Rk * Rk - r * r), 0, rr), ar = yuzeyNok((r) => t - Rk + Math.sqrt(Rk * Rk - r * r), 0, rr);
    camParca([...on, ...ar.reverse()]);
    et.push({ ad: 'objektif (tek mercek)', x: t / 2, z: Ro + 44, hx: t / 2, hz: Ro - 8 });
  } else {
    // Newton: parabol birincil, kalın cam; arkada ayna hücresi ve üç ayar vidası
    const f = 750, L = a.g.L, p1 = yuzeyNok((r) => L - (r * r) / (4 * f), 0, D / 2, 32), arka = p1.map(([r, x]) => [r, x + 20] as [number, number]), xe = p1[p1.length - 1][1];
    g.add(new THREE.Mesh(torna(p1, 96), al), new THREE.Mesh(torna(arka, 96), kara), new THREE.Mesh(torna([[D / 2, xe], [D / 2, xe + 20]], 96), kara));
    donme([...p1, ...[...arka].reverse()], kCam);
    halka(xe + 8, D / 2, Ri, 22, pirK, kPir);
    dolu([[Ri, L + 22], [0, L + 22], [0, L + 28], [Ri, L + 28]], cel, kCel);
    for (const fi of [90, 210, 330]) { const y = 58 * Math.cos((fi * Math.PI) / 180), z = 58 * Math.sin((fi * Math.PI) / 180), v = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 9, 20), pir); v.rotation.z = Math.PI / 2; v.position.set(L + 32, y, z); g.add(v); }
    // diyagonalin tutucusu: y = 0 düzlemini kesmeyen, tüp duvarına uzanan ince iki kol
    for (const s of [1, -1]) { const k = new THREE.Mesh(new THREE.BoxGeometry(2, Ri - 18, 9), cel); k.position.set(xd - 5, (s * (18 + Ri)) / 2, 0); g.add(k); }
    et.push({ ad: 'parabol birincil ayna', x: L - 6, z: Ro + 44, hx: L - 6, hz: D / 2 }, { ad: 'ayna hücresi', x: L + 26, z: -Ro - 44, hx: L + 26, hz: -Ri + 6 });
  }

  // ---- Diyagonal (Newton’da düz ayna): ışığı +z’ye çıkarır; Newton’da elips (ışına bakan kesiti daire) ----
  const dr = newton ? 19 : a.tur === 'mak' ? 14 : 16, nrm = new THREE.Vector3(newton ? 1 : -1, 0, 1).normalize();
  const dgn = new THREE.Mesh(new THREE.CircleGeometry(dr, 48), al); dgn.scale.set(newton ? Math.SQRT2 : 1, 1, 1);
  dgn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm); dgn.position.set(xd, 0, 0); g.add(dgn);
  const arkaD = new THREE.Mesh(new THREE.CircleGeometry(dr + 1.5, 48), cel); arkaD.scale.copy(dgn.scale); arkaD.quaternion.copy(dgn.quaternion); arkaD.position.copy(nrm).multiplyScalar(-2.5).add(new THREE.Vector3(xd, 0, 0)); g.add(arkaD);
  et.push({ ad: newton ? 'düz ayna' : 'diyagonal', x: xd + (newton ? -70 : -100), z: Ro + (newton ? 44 : 88), hx: xd, hz: dr * 0.7 });

  // ---- Odaklayıcı: pirinç yuva + çekmece borusu, diyagonalin üstünden odak düzlemine kadar ----
  const yuvaAlt = Ri - 3, yuvaUst = Ro + (newton ? 16 : 10);
  boruZ(xd, yuvaAlt, yuvaUst, newton ? 29 : 27, delik, pirK, kara, kPir);
  boruZ(xd, newton ? 24 : 22, dY + 6, delik - 2.5, delik - 5.5, pir, kara, kPir);
  { const dg = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 20, 28), kara); dg.rotation.x = Math.PI / 2; dg.position.set(xd + 22, 30, yuvaUst - 6); g.add(dg); } // odak düğmesi (kesitin gerisinde)

  // ---- Göz merceği gövdesi: namlu, alan durdurucu, göz merceği (ince mercek), göz kapağı ----
  const nam = 15.9, ni = 13.9, hb = dY + fe + 14;
  boruZ(xd, dY - 22, hb, nam, ni, cel, kara, kCel);
  dolZ([[ni, dY - 0.7], [10.8, dY - 0.7], [10.8, dY + 0.7], [ni, dY + 0.7], [ni, dY - 0.7]], xd, pir, kPir); // alan durdurucu: görüntünün oluştuğu halka
  { const ust = yuzeyNok((r) => dY + fe + 2.2 * (1 - (r / 13) ** 2), 0, 13, 16), alt = yuzeyNok((r) => dY + fe - 2.2 * (1 - (r / 13) ** 2), 0, 13, 16), p = [...alt, ...ust.reverse()];
    const geo = torna(p, 56), k = new THREE.Mesh(geo, gl), e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), kenarM);
    for (const o of [k, e]) { o.rotation.y = -Math.PI / 2; o.position.x = xd; g.add(o); }
    sekil(p.map(([r, h]) => [xd - r, h]), kCam); sekil(p.map(([r, h]) => [xd + r, h]), kCam); }
  dolZ([[ni, hb], [18, hb], [18, hb + 10], [21, hb + 22], [19, hb + 22], [16.2, hb + 12], [ni, hb + 10], [ni, hb]], xd, kara, kKara); // göz kapağı
  et.push({ ad: 'alan durdurucu = odak düzlemi', x: xd + 100, z: dY - 8, hx: xd + 11, hz: dY }, { ad: `göz merceği ${fe} mm`, x: xd + 90, z: dY + fe + 18, hx: xd + 14, hz: dY + fe });

  // ---- Kundak ve üç ayak: kırpılmaz, hep görünür ----
  const xA = newton ? 150 : a.tur === 'mak' ? 60 : 160, xB = newton ? a.g.L - 140 : a.tur === 'mak' ? a.g.L - 40 : xd - 160, xm = (xA + xB) / 2;
  const sab = <T extends THREE.Material>(m: T) => M(m, false), pirS = sab(iki(pirinc())), pirKS = sab(iki(pirinc(true))), celS = sab(iki(celik()));
  const kutuS = (w: number, d: number, h: number, x: number, y: number, z: number, m: THREE.Material) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), m); k.position.set(x, y, z); g.add(k); return k; };
  for (const x of [xA, xB]) g.add(new THREE.Mesh(torna([[Ro, x - 9], [Ro + 6, x - 9], [Ro + 6, x + 9], [Ro, x + 9]], 72), pirS)); // kelepçe halkaları (tüpü saran bantlar)
  kutuS(xB - xA + 70, 44, 9, xm, 0, -Ro - 9, pirKS); // eyer (tüpün altında)
  kutuS(xB - xA + 40, 20, 12, xm, 0, -Ro - 20, celS); // kızak çubuğu
  { const bas = new THREE.Mesh(new THREE.CylinderGeometry(30, 34, BAS, 40), celS); bas.rotation.x = Math.PI / 2; bas.position.set(xm, 0, -Ro - 26 - BAS / 2); g.add(bas);
    const s1 = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 8, 40), pirS); s1.rotation.x = Math.PI / 2; s1.position.set(xm, 0, -Ro - 26 - BAS - 2); g.add(s1);
    const kol = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 80, 20), pirKS); kol.position.set(xm, 62, -Ro - 26 - BAS * 0.4); g.add(kol); } // yükseklik kilidi kolu
  const zH = -(Ro + KUNDAK + BAS + 8);
  { const hub = new THREE.Mesh(new THREE.CylinderGeometry(24, 30, 14, 36), celS); hub.rotation.x = Math.PI / 2; hub.position.set(xm, 0, zH); g.add(hub); }
  for (const fi of [90, 210, 330]) { // üç ayak: parcalar.ts'teki ayak(), eğik ve dışa açık
    const f = (fi * Math.PI) / 180, yon = new THREE.Vector3(Math.cos(f) * Math.sin(ACI), Math.sin(f) * Math.sin(ACI), -Math.cos(ACI)), b = ayak(BACAK / 10, 0);
    b.scale.set(30, 30, 10); b.traverse((n) => { const q = n as THREE.Mesh; if (q.material) sabit.push(q.material as THREE.Material); });
    b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), yon.clone().multiplyScalar(-1)); b.position.set(xm, 0, zH).addScaledVector(yon, BACAK); g.add(b);
  }
  return { grup: g, kesit, ol, etiketler: et };
}
