// LC ↔ YAYLI KÜTLE (v0.34.2): tek 3B sahne, optik tezgâhın görünüşünde (pirinç, cam, ahşap tabla, oda ışığı).
// HESAP v0.34.1'dekiyle aynı: iki bağımsız RK4. Sol: m x'' + b x' + k x = 0. Sağ: L q'' + R q' + q/C = 0.
// Eşleme x = γ q, v = γ i, m = L/γ², k = 1/(Cγ²), b = R/γ². Gerçek periyot milisaniyeler; ekranda EKRAN_T saniyeye yavaşlatılır.
// γ artık sabit (C₀·1 V yüküne 5 cm karşı gelir): C küçülünce k = 1/(Cγ²) gerçekten büyür, yay kalınlaşır.
// Renk dili: konum ve yük = sıcak (WARM); hız ve akım = camgöbeği (CYAN). Aynı büyüklükler iki yanda aynı renkle parlar.
import * as F from './bobin-fizik.ts';
import { rk4 } from '../sim/ode.ts';
import { donguKur } from '../sim/dongu';
import { birimYaz, ondalik } from './direnc-fizik.ts';
import { hudYaz } from '../gorsel/hud';
import { sahneKur, surukle3B, etiket, THREE } from '../sahne3b';
import { tuvalHazirla, renkler, YAZI_HUD } from '../sim/grafik';
import { ayrilirkenYap } from '../sayfa';
import { animAcik } from '../ayarlar.js';
import { arka, odaIsigi, pirinc, celik, cam } from '../optik/gorunum';
import { adEtiketi, kadraj, kutu, silindir, yokEt } from '../optik/parcalar';

const EKRAN_T = 2.5;
const X0 = 0.05; // başlangıç uzaması (m): C₀·1 V yüküne karşı gelir
const C0 = 1e-5, L0 = 1e-2, Q_REF = C0 * 1, GAM = X0 / Q_REF; // γ sabit (m/C)
const WARM = '#ffb454', CYAN = '#5ee0ff';

// ---- sahne ölçüleri (cm; z yukarı; tabla yüzü z = 0)
const REST = -15, A = 6, ZR = 1.75, DUVAR = -31;
const ZC = 5, XA = 5, XB = 9, RC = 3.2, X_B1 = 16.5, X_B2 = 28.5, TUR = 9, ZT = 11.5;
const SERIT = 20, SY = -10.2;

const kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export function lcYayKur(kok: HTMLElement): void {
  const q = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const val = (id: string) => Number(q<HTMLInputElement>(`[data-g="${id}"]`).value);
  const S = sahneKur(q('[data-sahne]'), { kamera: { konum: [0, -60, 34], hedef: [0, 0, 4] }, yakinlik: [22, 110] });
  S.kamera.far = 600; S.kamera.updateProjectionMatrix();
  const G = new THREE.Group(); S.sahne.add(G);
  const geoYok: THREE.BufferGeometry[] = [];

  // ============================================================ ortam: oda ışığı, ahşap tabla, pirinç kenar
  const oda = odaIsigi(S.renderer, S.sahne), zemin = arka(); S.sahne.background = zemin;
  const ahsap = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d')!;
    for (let k = 0; k < 7; k++) { const g = x.createLinearGradient(0, 0, 1024, 0), t = 0.9 + 0.16 * Math.sin(k * 2.7); g.addColorStop(0, `rgb(${96 * t | 0},${62 * t | 0},${33 * t | 0})`); g.addColorStop(0.5, `rgb(${112 * t | 0},${73 * t | 0},${40 * t | 0})`); g.addColorStop(1, `rgb(${92 * t | 0},${59 * t | 0},${31 * t | 0})`); x.fillStyle = g; x.fillRect(0, (k * 512) / 7, 1024, 512 / 7 + 1);
      for (let n = 0; n < 26; n++) { x.strokeStyle = `rgba(${40 + (n * 7) % 30},${24 + (n * 5) % 14},10,${0.1 + ((n * 13) % 10) / 80})`; x.lineWidth = 0.6 + ((n * 3) % 4) * 0.3; x.beginPath(); const y0 = (k * 512) / 7 + ((n * 37) % 70); x.moveTo(0, y0); for (let u = 0; u <= 1024; u += 64) x.lineTo(u, y0 + 3 * Math.sin(u / 90 + n + k)); x.stroke(); }
      x.fillStyle = 'rgba(20,10,4,0.75)'; x.fillRect(0, (k * 512) / 7, 1024, 2); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const tablaM = new THREE.Mesh(new THREE.BoxGeometry(70, 30, 1.4), new THREE.MeshStandardMaterial({ map: ahsap, roughness: 0.62, metalness: 0 })); tablaM.position.set(0, 0, -0.7); G.add(tablaM);
  for (const [w, h, x, y] of [[71.2, 0.6, 0, -15.3], [71.2, 0.6, 0, 15.3], [0.6, 30, -35.3, 0], [0.6, 30, 35.3, 0]]) G.add(kutu(w, h, 1.5, x, y, -0.65, pirinc(true)));

  // ============================================================ malzemeler
  const isik = (renk: string) => new THREE.MeshStandardMaterial({ color: '#2a2418', metalness: 0.6, roughness: 0.4, emissive: new THREE.Color(renk), emissiveIntensity: 0 });
  const WARM_C = new THREE.Color(WARM), CYAN_C = new THREE.Color(CYAN);
  const yeni = <T extends THREE.BufferGeometry>(g: T) => { geoYok.push(g); return g; };

  // ============================================================ SOL: raylı pirinç yatak, yay, kütle
  const yatak = new THREE.Group(); G.add(yatak);
  yatak.add(kutu(28, 7, 0.7, -17.5, 0, 0.35, pirinc(true)));
  for (const y of [-1.7, 1.7]) { const r = new THREE.Mesh(yeni(new THREE.CylinderGeometry(0.34, 0.34, 27, 24)), pirinc()); r.rotation.z = Math.PI / 2; r.position.set(-17.5, y, ZR - 0.34); yatak.add(r); }
  for (const x of [-30.6, -4.6]) for (const y of [-1.7, 1.7]) yatak.add(kutu(1.1, 1.1, ZR - 0.3, x, y, 0.7 + (ZR - 0.3 - 0.7) / 2 + 0.2, pirinc(true)));
  yatak.add(kutu(1.2, 7, 7.5, DUVAR, 0, 3.75, pirinc()));
  const camSerit = new THREE.Mesh(yeni(new THREE.BoxGeometry(26, 3.4, 0.16)), cam('#9fd0ff', 0.1)); camSerit.position.set(-17.5, 0, 0.78); yatak.add(camSerit);
  // konum işareti: denge çizgisi ve uzamayı gösteren sıcak şerit
  const denge = kutu(0.12, 5.6, 0.1, REST, 0, 0.78, celik()); yatak.add(denge);
  const uzama = new THREE.Mesh(yeni(new THREE.BoxGeometry(1, 0.9, 0.22)), new THREE.MeshBasicMaterial({ color: WARM, transparent: true, opacity: 0.8 })); uzama.position.set(REST, 0, 0.95); yatak.add(uzama);
  // kütle
  const kutleM = isik(WARM), kutle = new THREE.Mesh(yeni(new THREE.BoxGeometry(5, 4.4, 4)), kutleM); G.add(kutle);
  const kutleKenar = new THREE.LineSegments(yeni(new THREE.EdgesGeometry(new THREE.BoxGeometry(5, 4.4, 4))), new THREE.LineBasicMaterial({ color: '#e9b659' })); kutle.add(kutleKenar);
  kutleM.color.set('#5a4a30'); kutleM.metalness = 0.85; kutleM.roughness = 0.35;
  const sBantM = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0 }), wBantM = new THREE.MeshBasicMaterial({ color: WARM, transparent: true, opacity: 0 });
  for (const [m, z] of [[sBantM, 1.05], [wBantM, -1.05]] as const) { const b = new THREE.Mesh(yeni(new THREE.BoxGeometry(4.4, 0.14, 1.1)), m); b.position.set(0, -2.24, z); kutle.add(b); const ust = new THREE.Mesh(yeni(new THREE.BoxGeometry(4.4, 1.1, 0.14)), m); ust.position.set(0, z > 0 ? -0.0 : 0, 2.05); if (z > 0) kutle.add(ust); }
  // hız oku
  const okM = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.95 });
  const sap_ = new THREE.Mesh(yeni(new THREE.CylinderGeometry(0.22, 0.22, 1, 16)), okM), uc_ = new THREE.Mesh(yeni(new THREE.ConeGeometry(0.62, 1.3, 20)), okM); sap_.rotation.z = Math.PI / 2; uc_.rotation.z = -Math.PI / 2;
  const hizOk = new THREE.Group(); hizOk.add(sap_, uc_); G.add(hizOk);
  // yay: yerinde güncellenen sarmal tüp
  const YN = 8, YS = 220, YM = 8, yayPos = new Float32Array(YS * YM * 3), yayGeo = new THREE.BufferGeometry(), yayIdx: number[] = [];
  for (let i = 0; i < YS - 1; i++) for (let j = 0; j < YM; j++) { const a = i * YM + j, b = i * YM + ((j + 1) % YM), c = (i + 1) * YM + j, d = (i + 1) * YM + ((j + 1) % YM); yayIdx.push(a, c, b, b, c, d); }
  yayGeo.setAttribute('position', new THREE.BufferAttribute(yayPos, 3)); yayGeo.setIndex(yayIdx); geoYok.push(yayGeo);
  const yayM = isik(WARM); yayM.color.set('#c9923a'); yayM.metalness = 0.95; yayM.roughness = 0.28;
  const yay = new THREE.Mesh(yayGeo, yayM); yay.frustumCulled = false; G.add(yay);
  const yayP = Array.from({ length: YS }, () => new THREE.Vector3());
  function yayGuncelle(xUc: number, zE: number, tel: number) {
    const Rc = 1.55, x1 = DUVAR + 0.6, uz = Math.max(xUc - x1, 0.5);
    for (let i = 0; i < YS; i++) { const u = i / (YS - 1), g = kis((u - 0.03) / 0.94, 0, 1), th = g * YN * 2 * Math.PI, ra = Rc * Math.min(1, Math.min(u, 1 - u) / 0.03); yayP[i].set(x1 + uz * u, ra * Math.cos(th), zE + ra * Math.sin(th)); }
    const T = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1), alt = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < YS; i++) { T.subVectors(yayP[Math.min(i + 1, YS - 1)], yayP[Math.max(i - 1, 0)]).normalize(); const ref = Math.abs(T.dot(up)) > 0.95 ? alt : up; B.crossVectors(T, ref).normalize(); N.crossVectors(B, T).normalize();
      for (let j = 0; j < YM; j++) { const f = (j / YM) * 2 * Math.PI, c = Math.cos(f) * tel, s = Math.sin(f) * tel, o = (i * YM + j) * 3; yayPos[o] = yayP[i].x + N.x * c + B.x * s; yayPos[o + 1] = yayP[i].y + N.y * c + B.y * s; yayPos[o + 2] = yayP[i].z + N.z * c + B.z * s; } }
    const at = yayGeo.getAttribute('position') as THREE.BufferAttribute; at.needsUpdate = true; yayGeo.computeVertexNormals(); yayGeo.computeBoundingSphere();
  }

  // ============================================================ SAĞ: kondansatör (büyük levhalar), bobin, teller
  const sag = new THREE.Group(); G.add(sag);
  const sagKaide = kutu(30, 8, 0.6, 17.5, 0, 0.3, pirinc(true)); sag.add(sagKaide);
  const levM = [isik(WARM), isik(WARM)]; levM.forEach((m) => { m.color.set('#c9923a'); m.metalness = 0.95; m.roughness = 0.24; });
  [XA, XB].forEach((x, i) => { const m = new THREE.Mesh(yeni(new THREE.BoxGeometry(0.4, 8, 8)), levM[i]); m.position.set(x, 0, ZC); sag.add(m); const ayak = silindir(0.55, 0.7, ZC - 4 - 0.6, (ZC - 4 + 0.6) / 2, pirinc()); ayak.position.set(x, 0, (ZC - 4 + 0.6) / 2); sag.add(ayak); });
  // yük noktaları (iç yüzlerde 5×5) ve levhalar arası alan çizgileri
  const NY = 25, yukGeo = yeni(new THREE.SphereGeometry(0.2, 12, 8)), yukM = new THREE.MeshBasicMaterial({ color: WARM, transparent: true, opacity: 0 });
  const yukA = new THREE.InstancedMesh(yukGeo, yukM, NY), yukB = new THREE.InstancedMesh(yukGeo, yukM, NY), m4 = new THREE.Matrix4();
  for (let k = 0; k < NY; k++) { const y = ((k % 5) - 2) * 1.5, z = (Math.floor(k / 5) - 2) * 1.5; yukA.setMatrixAt(k, m4.makeTranslation(XA + 0.32, y, ZC + z)); yukB.setMatrixAt(k, m4.makeTranslation(XB - 0.32, y, ZC + z)); }
  yukA.frustumCulled = yukB.frustumCulled = false; sag.add(yukA, yukB);
  const alanKonum: number[] = []; for (let k = 0; k < NY; k++) { const y = ((k % 5) - 2) * 1.5, z = (Math.floor(k / 5) - 2) * 1.5; alanKonum.push(XA + 0.6, y, ZC + z, XB - 0.6, y, ZC + z); }
  const alanGeo = yeni(new THREE.BufferGeometry()); alanGeo.setAttribute('position', new THREE.Float32BufferAttribute(alanKonum, 3));
  const alanM = new THREE.LineBasicMaterial({ color: WARM, transparent: true, opacity: 0 }), alanC = new THREE.LineSegments(alanGeo, alanM); sag.add(alanC);
  const eks = etiket('+', [XA, 0, ZC + 5.1], { duz: true, renk: WARM, boyut: 1.5 }), eks2 = etiket('−', [XB, 0, ZC + 5.1], { duz: true, renk: WARM, boyut: 1.5 }); sag.add(eks, eks2);
  // bobin: cam kılıf, sarmal tel
  const kilif = new THREE.Mesh(yeni(new THREE.CylinderGeometry(RC + 0.7, RC + 0.7, 14.5, 48, 1, true)), cam('#9fd0ff', 0.1)); kilif.rotation.z = Math.PI / 2; kilif.position.set((X_B1 + X_B2) / 2, 0, ZC); sag.add(kilif);
  for (const x of [X_B1 - 0.2, X_B2 + 0.2]) { const h = new THREE.Mesh(yeni(new THREE.TorusGeometry(RC + 0.7, 0.28, 12, 48)), pirinc()); h.rotation.y = Math.PI / 2; h.position.set(x, 0, ZC); sag.add(h); sag.add(kutu(1.4, 6, ZC - RC - 0.7 - 0.5, x, 0, (ZC - RC - 0.7 + 0.5) / 2, pirinc(true))); }
  const sarmal: THREE.Vector3[] = []; for (let i = 0; i <= TUR * 28; i++) { const u = i / (TUR * 28), th = u * TUR * 2 * Math.PI; sarmal.push(new THREE.Vector3(X_B1 + (X_B2 - X_B1) * u, RC * Math.cos(th), ZC + RC * Math.sin(th))); }
  const sarmalM = isik(CYAN); sarmalM.color.set('#c9923a'); sarmalM.metalness = 0.95; sarmalM.roughness = 0.28;
  const sarmalC = new THREE.Mesh(yeni(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sarmal), TUR * 28 * 2, 0.3, 8)), sarmalM); sag.add(sarmalC);
  // teller: B levhası → bobinin sol ucu; bobinin sağ ucu → yukarıdan dolanıp A levhasına
  const P1 = [[XB + 0.2, 0, ZC], [XB + 1.6, 0, ZC], [12.5, 0, ZC], [13.6, RC, ZC], [X_B1, RC, ZC]].map((p) => new THREE.Vector3(...(p as [number, number, number])));
  const P2 = [[X_B2, RC, ZC], [30, RC, ZC], [30.8, 0, ZC + 1.5], [30.8, 0, ZT - 1], [30, 0, ZT], [29, 0, ZT], [6, 0, ZT], [XA, 0, ZT - 1], [XA, 0, ZC + 4.05]].map((p) => new THREE.Vector3(...(p as [number, number, number])));
  const eg1 = new THREE.CatmullRomCurve3(P1, false, 'centripetal'), eg2 = new THREE.CatmullRomCurve3(P2, false, 'centripetal');
  sag.add(new THREE.Mesh(yeni(new THREE.TubeGeometry(eg1, 40, 0.2, 8)), pirinc()), new THREE.Mesh(yeni(new THREE.TubeGeometry(eg2, 120, 0.2, 8)), pirinc()));
  sag.add(silindir(0.5, 0.6, ZT - 0.6, (ZT + 0.6) / 2, pirinc()).translateX(30.8));
  // akım yolu (nokta konumları için): sıra B → bobin → A; i > 0 bu yönde
  const yol: THREE.Vector3[] = [...eg1.getPoints(30), ...sarmal, ...eg2.getPoints(90)], yolU: number[] = [0];
  for (let k = 1; k < yol.length; k++) yolU.push(yolU[k - 1] + yol[k].distanceTo(yol[k - 1]));
  const YOL_BOY = yolU[yolU.length - 1];
  function yolda(s: number, o: THREE.Vector3) { s = ((s % YOL_BOY) + YOL_BOY) % YOL_BOY; let a = 0, b = yol.length - 1; while (b - a > 1) { const m = (a + b) >> 1; (yolU[m] <= s ? (a = m) : (b = m)); } const f = (s - yolU[a]) / Math.max(1e-9, yolU[b] - yolU[a]); return o.lerpVectors(yol[a], yol[b], f); }
  const ND = 64, dotM = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.9 }), dotlar = new THREE.InstancedMesh(yeni(new THREE.SphereGeometry(0.3, 12, 8)), dotM, ND); dotlar.frustumCulled = false; sag.add(dotlar);
  // bobinin içindeki alan: parlayan hacim ve kapalı alan çizgileri üstünde akan nabızlar
  const hacimM = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), hacim = new THREE.Mesh(yeni(new THREE.CylinderGeometry(RC - 0.5, RC - 0.5, X_B2 - X_B1, 32, 1, true)), hacimM); hacim.rotation.z = Math.PI / 2; hacim.position.set((X_B1 + X_B2) / 2, 0, ZC); hacim.renderOrder = 3; sag.add(hacim);
  interface Dongu3 { pts: THREE.Vector3[]; boy: number; cum: number[] }
  const dongular: Dongu3[] = [], xc = (X_B1 + X_B2) / 2, Lh = (X_B2 - X_B1) / 2, alanC2 = new THREE.Group(); sag.add(alanC2);
  const lineM: THREE.LineBasicMaterial[] = [];
  for (const sIn of [0.5, 1.5, 2.4]) for (let ph = 0; ph < 4; ph++) {
    const phi = (ph * Math.PI) / 2, sOut = 6.4 + sIn * 1.0, sc = (sIn + sOut) / 2, b = (sOut - sIn) / 2, a = Lh + 2.6 + sIn, pts: THREE.Vector3[] = [], cum = [0], p = 3.2;
    for (let k = 0; k <= 96; k++) { const t = (k / 96) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), X = Math.sign(c) * Math.abs(c) ** (2 / p), Sx = Math.sign(s) * Math.abs(s) ** (2 / p), sr = sc + b * Sx; pts.push(new THREE.Vector3(xc + a * X, sr * Math.cos(phi), ZC + sr * Math.sin(phi))); if (k) cum.push(cum[k - 1] + pts[k].distanceTo(pts[k - 1])); }
    // t = 3π/2 → Sx = −1 → iç taraf (küçük sr), x artıyor
    const g = yeni(new THREE.BufferGeometry().setFromPoints(pts)), m = new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }); lineM.push(m);
    alanC2.add(new THREE.Line(g, m)); dongular.push({ pts, boy: cum[cum.length - 1], cum });
  }
  const NP = dongular.length * 3, nabizM = new THREE.MeshBasicMaterial({ color: '#d8f6ff', transparent: true, opacity: 0 }), nabiz = new THREE.InstancedMesh(yeni(new THREE.SphereGeometry(0.28, 10, 8)), nabizM, NP); nabiz.frustumCulled = false; sag.add(nabiz);
  // ok: bobin ekseninde alanın yönü
  const bokM = new THREE.MeshBasicMaterial({ color: '#d8f6ff', transparent: true, opacity: 0.9 }), bs = new THREE.Mesh(yeni(new THREE.CylinderGeometry(0.2, 0.2, 1, 12)), bokM), bu = new THREE.Mesh(yeni(new THREE.ConeGeometry(0.55, 1.2, 16)), bokM); bs.rotation.z = Math.PI / 2; bu.rotation.z = -Math.PI / 2; const bOk = new THREE.Group(); bOk.add(bs, bu); bOk.position.set(xc, 0, ZC); sag.add(bOk);

  // ============================================================ enerji şeritleri (iki yanda aynı biçim)
  const seritKur = (x0: number) => { const g = new THREE.Group(), cer = kutu(SERIT + 0.8, 1.7, 0.5, x0 + SERIT / 2, SY, 0.25, pirinc(true)); g.add(cer);
    const mk = (renk: string) => { const m = new THREE.Mesh(yeni(new THREE.BoxGeometry(1, 1.1, 0.4)), new THREE.MeshBasicMaterial({ color: renk })); m.position.set(x0, SY, 0.62); g.add(m); return m; };
    G.add(g); return { pot: mk(WARM), kin: mk(CYAN), isi: mk('#4a3a30'), x0 }; };
  const serS = seritKur(DUVAR + 1), serL = seritKur(XA - 1.2);
  function seritYaz(s: ReturnType<typeof seritKur>, pot: number, kin: number) {
    const w = (v: number) => Math.max(1e-4, v * SERIT); const p = w(Math.min(1, pot)), k = w(Math.min(1 - Math.min(1, pot), kin)), i = w(Math.max(0, 1 - Math.min(1, pot) - Math.min(1, kin)));
    s.pot.scale.x = p; s.pot.position.x = s.x0 + p / 2; s.kin.scale.x = k; s.kin.position.x = s.x0 + p + k / 2; s.isi.scale.x = i; s.isi.position.x = s.x0 + p + k + i / 2;
  }
  // etiketler
  const adS = adEtiketi('Yaylı kütle', '', -17.5, -13.0, 0.1), adL = adEtiketi('LC devresi', '', 17.5, -13.0, 0.1); G.add(adS, adL);
  const enS = etiket('enerji: yay · hareket · ısıya giden', [DUVAR + 1 + SERIT / 2, SY - 1.5, 0.1], { duz: true, renk: '#9aa6c0', boyut: 0.72 }), enL = etiket('enerji: kondansatör · bobin · ısıya giden', [XA - 1.2 + SERIT / 2, SY - 1.5, 0.1], { duz: true, renk: '#9aa6c0', boyut: 0.72 }); G.add(enS, enL);
  const olcuYaz = (e: { element: HTMLElement }, t: string) => { let s = e.element.querySelector('small'); if (!s) { s = document.createElement('small'); e.element.append(s); } if (s.textContent !== t) s.textContent = t; };

  // ============================================================ HESAP (v0.34.1 ile aynı)
  let L = L0, C = C0, Rr = 0, q0 = Q_REF, T = 0, yav = 1;
  let a: F.LcAyar = { L, C, R: Rr }, ya: F.YayAyar = F.yayEsle(a, GAM);
  let sL = [q0, 0], sS = [GAM * q0, 0], tt = 0, sap = 0, enF = 0, E0 = 0.5 * q0 * q0 / C;
  interface Iz { t: number; x: number; q: number; v: number; i: number }
  const iz: Iz[] = [];
  const tablo = (id: string, m: string) => { q(`[data-t="${id}"]`).textContent = m; };
  let tut = false, faz = 0;

  function baslat(Q: number) {
    sL = [Q, 0]; sS = [GAM * Q, 0]; tt = 0; sap = 0; enF = 0; iz.length = 0; E0 = Math.max(0.5 * Q * Q / C, 1e-30); faz = 0;
  }
  function yeniden() {
    L = 10 ** val('l'); C = 10 ** val('c'); const Rk = 2 * Math.sqrt(L / C); Rr = val('r') * Rk;
    q0 = Q_REF; a = { L, C, R: Rr }; ya = F.yayEsle(a, GAM);
    T = (2 * Math.PI) / F.lcOmega(a); yav = EKRAN_T / T;
    const sy = kok.querySelector('[data-sayac]'); if (sy) sy.textContent = `${ondalik(yav, 0)} kat yavaş`;
    baslat(q0);
    q('[data-o="l"]').textContent = F.henryYaz(L); q('[data-o="c"]').textContent = birimYaz(C, 'F'); q('[data-o="r"]').textContent = `${birimYaz(Rr, 'Ω')} (kritiğin %${ondalik(val('r') * 100, 0)})`;
    tablo('x', `x = γ q,  γ = ${ondalik(GAM, 0)} m/C`); tablo('v', 'v = γ i'); tablo('m', `m = L/γ² = ${birimYaz(ya.m, 'kg')}`); tablo('k', `k = 1/(Cγ²) = ${birimYaz(ya.k, 'N/m')}`); tablo('b', `b = R/γ² = ${birimYaz(ya.b, 'kg/s')}`);
    hudYaz(kok, { w: `${ondalik(F.lcOmega(a), 0)} rad/s`, tg: birimYaz(T, 's'), te: birimYaz(EKRAN_T, 's'), yav: `${ondalik(yav, 0)} kat`, q0: `${birimYaz(q0 / C, 'V')} (${birimYaz(q0, 'C')})` });
    olcuYaz(adS, `m = ${birimYaz(ya.m, 'kg')} · k = ${birimYaz(ya.k, 'N/m')}`); olcuYaz(adL, `L = ${F.henryYaz(L)} · C = ${birimYaz(C, 'F')}`);
    // görünüm ölçekleri: kütle ∝ ∛L, yay teli ∝ k^¼ (k = 1/C)
    kf = kis((L / L0) ** 0.28, 0.5, 1.6); tel = kis(0.24 * (C0 / C) ** 0.25, 0.14, 0.46);
    kutle.scale.setScalar(kf); iste();
  }
  function ilerle(dtEkran: number) {
    let kalan = dtEkran / yav; const h0 = T / 400;
    const fl = F.lcTurev(a), fs = F.yayTurev(ya);
    while (kalan > 1e-15) {
      const h = Math.min(h0, kalan);
      sL = rk4(fl, tt, sL, h); sS = rk4(fs, tt, sS, h); tt += h; kalan -= h;
      sap = Math.max(sap, Math.abs(sS[0] - GAM * sL[0]));
    }
    const w0 = F.lcOmega(a), e1 = 0.5 * ya.k * sS[0] ** 2 + 0.5 * ya.m * sS[1] ** 2, e2 = 0.5 * sL[0] ** 2 / C + 0.5 * L * sL[1] ** 2;
    enF = Math.abs(e1 - e2) / Math.max(e2, 1e-30);
    iz.push({ t: tt, x: sS[0] / X0, q: sL[0] / Q_REF, v: sS[1] / (X0 * w0), i: sL[1] / (Q_REF * w0) });
    while (iz.length && iz[0].t < tt - 2 * T) iz.shift();
  }
  let kf = 1, tel = 0.3;

  // ============================================================ sahneyi duruma göre çiz
  const tmp = new THREE.Vector3(), M = new THREE.Matrix4(), ren = new THREE.Color();
  function ciz() {
    const w0 = F.lcOmega(a), X = sS[0] / X0, Q = sL[0] / Q_REF, V = sS[1] / (X0 * w0), I = sL[1] / (Q_REF * w0), aX = Math.abs(X), aQ = Math.abs(Q), aV = Math.min(1, Math.abs(V)), aI = Math.min(1, Math.abs(I));
    // kütle ve yay
    const mx = REST + A * X, h = 4 * kf, zM = ZR + h / 2, sol = mx - 2.5 * kf;
    kutle.position.set(mx, 0, zM); denge.position.x = REST;
    const uL = Math.abs(mx - REST); uzama.scale.x = Math.max(0.05, uL); uzama.position.x = (mx + REST) / 2; (uzama.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.75 * Math.min(1, aX);
    sBantM.opacity = 0.08 + aV * 0.92; wBantM.opacity = 0.08 + Math.min(1, aX) * 0.92;
    yayM.emissive.copy(WARM_C); yayM.emissiveIntensity = Math.min(1, aX) * 0.75;
    yayGuncelle(sol, zM, tel);
    // hız oku
    const ol = V * 7; hizOk.visible = Math.abs(ol) > 0.15; if (hizOk.visible) { const s = Math.sign(ol), l = Math.max(0.6, Math.abs(ol) - 1.3); sap_.scale.y = l; sap_.position.x = (s * l) / 2; uc_.position.x = s * (l + 0.65); uc_.rotation.z = -s * Math.PI / 2; hizOk.position.set(mx, 0, zM + h / 2 + 1.5); }
    // kondansatör: levhalar, yük noktaları, alan
    levM.forEach((m) => { m.emissive.copy(WARM_C); m.emissiveIntensity = Math.min(1, aQ) * 0.8; });
    yukM.opacity = Math.min(1, aQ * 1.05); const yk = 0.5 + 0.9 * Math.min(1, aQ); for (let k = 0; k < NY; k++) { const y = ((k % 5) - 2) * 1.5, z = (Math.floor(k / 5) - 2) * 1.5; yukA.setMatrixAt(k, M.makeScale(yk, yk, yk).setPosition(XA + 0.32, y, ZC + z)); yukB.setMatrixAt(k, M.makeScale(yk, yk, yk).setPosition(XB - 0.32, y, ZC + z)); } yukA.instanceMatrix.needsUpdate = yukB.instanceMatrix.needsUpdate = true; yukA.visible = yukB.visible = aQ > 0.02;
    alanM.opacity = Math.min(1, aQ) * 0.75;
    const art = Q >= 0; eks.element.textContent = aQ < 0.03 ? '' : art ? '+' : '−'; eks2.element.textContent = aQ < 0.03 ? '' : art ? '−' : '+'; eks.element.style.opacity = eks2.element.style.opacity = String(Math.min(1, 0.3 + aQ));
    // bobin: akım, alan
    sarmalM.emissive.copy(CYAN_C); sarmalM.emissiveIntensity = aI * 0.9;
    hacimM.opacity = aI * 0.45; lineM.forEach((m) => (m.opacity = 0.12 + 0.75 * aI));
    bOk.visible = Math.abs(I) > 0.08; if (bOk.visible) { const s = Math.sign(I), l = 1 + 5 * Math.abs(I); bs.scale.y = l; bs.position.x = 0; bu.position.x = s * (l / 2 + 0.6); bu.rotation.z = -s * Math.PI / 2; }
    // akım noktaları (i > 0: B → bobin → A)
    for (let k = 0; k < ND; k++) { yolda(faz + (k / ND) * YOL_BOY, tmp); dotlar.setMatrixAt(k, M.makeTranslation(tmp.x, tmp.y, tmp.z)); } dotlar.instanceMatrix.needsUpdate = true; dotM.opacity = 0.15 + 0.8 * aI;
    // alan nabızları: iç yarıda +x (i > 0), dışta geri
    let n = 0; for (const d of dongular) for (let k = 0; k < 3; k++) { const f = (((nabizF + k / 3) % 1) + 1) % 1, s = f * d.boy; let lo = 0, hi = d.cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; (d.cum[m] <= s ? (lo = m) : (hi = m)); } const u = (s - d.cum[lo]) / Math.max(1e-9, d.cum[hi] - d.cum[lo]); tmp.lerpVectors(d.pts[lo], d.pts[hi], u); nabiz.setMatrixAt(n++, M.makeTranslation(tmp.x, tmp.y, tmp.z)); } nabiz.instanceMatrix.needsUpdate = true; nabizM.opacity = aI > 0.04 ? 0.35 + 0.6 * aI : 0;
    // enerji şeritleri: aynı biçim, aynı oranlar
    const ep = 0.5 * ya.k * sS[0] ** 2, ek = 0.5 * ya.m * sS[1] ** 2, cp = 0.5 * sL[0] ** 2 / C, ck = 0.5 * L * sL[1] ** 2;
    seritYaz(serS, ep / E0, ek / E0); seritYaz(serL, cp / E0, ck / E0);
    hudYaz(kok, { ef: `%${ondalik(enF * 100, 4)}`, sap: `%${ondalik((sap / (GAM * Q_REF)) * 100, 4)}` });
    S.iste(); grafik();
  }
  let nabizF = 0;

  // ============================================================ grafikler (sahnenin altında)
  const gK = q<HTMLCanvasElement>('[data-konum]'), gH = q<HTMLCanvasElement>('[data-hiz]'), gF = q<HTMLCanvasElement>('[data-faz]');
  const cK = gK.getContext('2d')!, cH = gH.getContext('2d')!, cF = gF.getContext('2d')!;
  function izPanel(cv: HTMLCanvasElement, cx: CanvasRenderingContext2D, _ad: string, renk: string, ya_: (p: Iz) => number, yl_: (p: Iz) => number, y1: string) {
    const [w, h] = tuvalHazirla(cv, cx), r = renkler(); if (!w) return; const sol = 44, alt = 22, ust = 10, sg = 10, Y = (v: number) => ust + (1 - (v + 1.4) / 2.8) * (h - ust - alt), t1 = iz.length ? iz[iz.length - 1].t : 0, t0 = Math.max(0, t1 - 2 * T), Xp = (t: number) => sol + ((t - t0) / (2 * T)) * (w - sol - sg);
    cx.font = YAZI_HUD; cx.lineWidth = 1; cx.strokeStyle = r.cizgi; cx.fillStyle = r.soluk; cx.textAlign = 'right';
    for (const v of [-1, 0, 1]) { cx.beginPath(); cx.moveTo(sol, Y(v)); cx.lineTo(w - sg, Y(v)); cx.stroke(); cx.fillText(v === 0 ? '0' : v > 0 ? '+1' : '−1', sol - 5, Y(v) + 4); }
    cx.textAlign = 'left'; cx.fillText(y1, 6, ust + 4); cx.textAlign = 'right'; cx.fillText('son iki periyot →', w - sg, h - 6);
    if (iz.length < 2) return;
    const yol_ = (g: (p: Iz) => number) => { cx.beginPath(); iz.forEach((p, k) => (k ? cx.lineTo(Xp(p.t), Y(g(p))) : cx.moveTo(Xp(p.t), Y(g(p))))); cx.stroke(); };
    cx.strokeStyle = renk; cx.lineWidth = 5; cx.globalAlpha = 0.55; yol_(ya_); cx.globalAlpha = 1; cx.lineWidth = 1.8; cx.setLineDash([6, 5]); cx.strokeStyle = '#ffffff'; yol_(yl_); cx.setLineDash([]);
    const e = iz[iz.length - 1]; cx.fillStyle = renk; cx.beginPath(); cx.arc(Xp(e.t), Y(ya_(e)), 5, 0, 7); cx.fill();
  }
  function fazDairesi() {
    const [w, h] = tuvalHazirla(gF, cF), r = renkler(); if (!w) return; const m = Math.min(w, h) / 2 - 14, cx0 = w / 2, cy0 = h / 2, P = (x: number, y: number) => [cx0 + x * (m / 1.3), cy0 - y * (m / 1.3)] as const;
    cF.font = YAZI_HUD; cF.lineWidth = 1; cF.strokeStyle = r.cizgi; cF.fillStyle = r.soluk; cF.beginPath(); cF.moveTo(cx0 - m, cy0); cF.lineTo(cx0 + m, cy0); cF.moveTo(cx0, cy0 - m); cF.lineTo(cx0, cy0 + m); cF.stroke(); cF.beginPath(); cF.arc(cx0, cy0, m / 1.3, 0, 7); cF.setLineDash([3, 4]); cF.stroke(); cF.setLineDash([]);
    cF.textAlign = 'right'; cF.fillText('x, q', cx0 + m, cy0 - 6); cF.textAlign = 'left'; cF.fillText('v, i', cx0 + 6, cy0 - m + 10);
    if (iz.length > 1) { const iz_ = (gx: (p: Iz) => number, gy: (p: Iz) => number, renk: string, kalin: number, kesik: number[]) => { cF.strokeStyle = renk; cF.lineWidth = kalin; cF.setLineDash(kesik); cF.beginPath(); iz.forEach((p, k) => { const [x, y] = P(gx(p), -gy(p)); k ? cF.lineTo(x, y) : cF.moveTo(x, y); }); cF.stroke(); cF.setLineDash([]); };
      cF.globalAlpha = 0.55; iz_((p) => p.x, (p) => p.v, WARM, 4.5, []); cF.globalAlpha = 1; iz_((p) => p.q, (p) => p.i, '#ffffff', 1.6, [5, 4]); const e = iz[iz.length - 1], [x1, y1] = P(e.x, -e.v), [x2, y2] = P(e.q, -e.i); cF.fillStyle = WARM; cF.beginPath(); cF.arc(x1, y1, 6, 0, 7); cF.fill(); cF.strokeStyle = CYAN; cF.lineWidth = 2.2; cF.beginPath(); cF.arc(x2, y2, 9, 0, 7); cF.stroke(); }
  }
  function grafik() {
    izPanel(gK, cK, 'konum', WARM, (p) => p.x, (p) => p.q, 'x / x₀ , q / q₀'); izPanel(gH, cH, 'hiz', CYAN, (p) => p.v, (p) => p.i, 'v / (x₀ω₀) , i / (q₀ω₀)'); fazDairesi();
  }

  // ============================================================ cümle
  function cumle() {
    const w0 = F.lcOmega(a), Rk = 2 * Math.sqrt(L / C), oran = Rr / Rk, e = q('[data-cumle]');
    const t = tut ? 'Kütleyi tutuyorsun: yay ne kadar uzarsa kondansatörün levhalarında o kadar yük birikiyor. Bırakınca ikisi birden salınıma başlıyor.'
      : oran >= 0.999 ? 'Direnç kritik değerde: salınım yok, kütle ve yük en kısa sürede dengeye oturuyor. İki yanda da aynı eğri.'
        : oran > 0.02 ? `Direnç iki yanda aynı oranda sönümlüyor: salınım ${birimYaz(2 * L / Rr, 's')} zaman sabitiyle sönüyor (gerçek zamanda). Yay en uzunken kondansatör dolu, kütle en hızlıyken bobinde alan en güçlü.`
          : `Yay en uzunken kondansatör dolu ve kütle duruyor; kütle denge noktasından en hızlı geçerken kondansatör boş ve bobinin alanı en güçlü. ω₀ = ${ondalik(w0, 0)} rad/s.`;
    if (e.textContent !== t) e.textContent = t;
  }

  // ============================================================ döngü, etkileşim, temizlik
  let kare = 0; const iste = () => { if (!kare) kare = requestAnimationFrame(() => { kare = 0; ciz(); cumle(); }); };
  const sayac = q('[data-sayac]');
  const dongu = donguKur({ eleman: q('[data-sahne]'), adim: (dt) => { if (!animAcik()) return; if (!tut && dt > 0) { ilerle(dt); faz += (sL[1] / (Q_REF * F.lcOmega(a))) * dt * 12; nabizF += (sL[1] / (Q_REF * F.lcOmega(a))) * dt * 0.45; } ciz(); },
    degisince: (o) => { const b = q<HTMLButtonElement>('[data-oynat]'); b.textContent = o ? 'Duraklat' : 'Oynat'; b.setAttribute('aria-pressed', String(o)); } });
  q('[data-oynat]').addEventListener('click', () => dongu.degistir());
  q('[data-basa]').addEventListener('click', () => { yeniden(); });
  kok.querySelectorAll<HTMLInputElement>('[data-g]').forEach((g) => g.addEventListener('input', () => { yeniden(); cumle(); }));
    // kütleyi tut: ben çektikçe kondansatör dolsun
  const sur = surukle3B(S, { tutamak: kutle, konum: () => kutle.position, mod: () => 'yatay',
    tasi: (p) => { const Xn = kis((p.x - REST) / A, -1.25, 1.25), Q = Xn * Q_REF; sL = [Q, 0]; sS = [GAM * Q, 0]; tt = 0; sap = 0; enF = 0; iz.length = 0; E0 = Math.max(0.5 * Q * Q / C, 1e-30); ciz(); cumle(); },
    durum: (t) => { tut = t; if (!t) { if (!dongu.oynuyor) dongu.baslat(); } cumle(); } });
  const tam = q<HTMLButtonElement>('[data-tam]'); tam.hidden = !document.fullscreenEnabled;
  const tamD = () => { const ac = document.fullscreenElement === kok; tam.setAttribute('aria-pressed', String(ac)); tam.textContent = ac ? 'Tam ekrandan çık' : 'Tam ekran'; setTimeout(() => kad(0.4), 120); };
  tam.addEventListener('click', () => { if (document.fullscreenElement) void document.exitFullscreen(); else void kok.requestFullscreen(); }); document.addEventListener('fullscreenchange', tamD);
  const kad = (s?: number) => kadraj(S, [0, -0.86, 0.62], [0, -1.5, 3.6], 41, 15.5, s);
  const boyut = new ResizeObserver(() => { iste(); }); [gK, gH, gF].forEach((c) => boyut.observe(c));
  ayrilirkenYap(() => { cancelAnimationFrame(kare); dongu.durdur(); boyut.disconnect(); sur(); document.removeEventListener('fullscreenchange', tamD); yokEt(G); geoYok.forEach((g) => g.dispose()); ahsap.dispose(); zemin.dispose(); oda(); S.yokEt(); });
  yeniden(); cumle(); requestAnimationFrame(() => kad(0.01));
}
