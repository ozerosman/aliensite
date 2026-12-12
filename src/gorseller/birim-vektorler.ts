// Görsel: birim vektörler ve ölçek çarpanları. q̂_i = (1/h_i) ∂r⃗/∂q_i, h_i = |∂r⃗/∂q_i|.
// Adımlar:
//   0 nokta ve sabit kartezyen vektörler · 1 s'yi artır · 2 φ'yi artır · 3 z'yi artır, silindirik üçlü
//   4 r'yi artır · 5 θ'yı artır · 6 φ'yi artır (küresel) · 7 küresel üçlü · 8 vektörler noktayla döner
// Soluk oklar teğet vektörler ∂r⃗/∂q_i (boyları h_i), parlak oklar birim vektörler (boyları 1).
import { sahneKur, webglVar, eksenler, izgara, ok, nokta, yay, daire, cizgi, etiket, kureselNokta, EKSEN_RENK, THREE } from '../scripts/sahne3b';
import type { GorselKur } from './tip';
import { adimliSahne, bak, lin, yarim, type Kamera } from './ortak';

// P aynı nokta, iki sistemde: r = 2.4, θ ≈ 54°, φ ≈ 120°  →  s = r sinθ ≈ 1.95, z = r cosθ ≈ 1.39
const r = 2.4;
const th = 0.95;
const ph = 2.1;
const s0 = r * Math.sin(th);
const z0 = r * Math.cos(th);

const birimler = (t: number, f: number) => ({
  er: new THREE.Vector3(Math.sin(t) * Math.cos(f), Math.sin(t) * Math.sin(f), Math.cos(t)),
  et: new THREE.Vector3(Math.cos(t) * Math.cos(f), Math.cos(t) * Math.sin(f), -Math.sin(t)),
  ef: new THREE.Vector3(-Math.sin(f), Math.cos(f), 0),
  es: new THREE.Vector3(Math.cos(f), Math.sin(f), 0),
});
const { er, et, ef, es } = birimler(th, ph);
const Z = new THREE.Vector3(0, 0, 1);
const P = kureselNokta(r, th, ph);
const zP = new THREE.Vector3(0, 0, z0);

const GENEL: Kamera = { konum: [6.6, 3.2, 3.9], hedef: [0, 0.5, 0.9] };
const KAMERA: Kamera[] = [
  GENEL,
  bak(lin([1, P], [0.4, es]), lin([1, ef], [0.5, es], [0.45, Z]), 4.2), // 1 s: ŝ'ye yandan
  bak(lin([0.55, P], [0.45, zP], [0.5, ef]), new THREE.Vector3(Math.cos(ph - 0.3) * 0.55, Math.sin(ph - 0.3) * 0.55, 0.83), 7), // 2 yatay çember yukarıdan
  bak(P, lin([1, es], [0.9, ef], [0.5, Z]), 4.6), // 3 silindirik üçlü
  bak(lin([0.6, P]), lin([1, ef], [0.4, es], [0.25, Z]), 6), // 4 r
  bak(lin([0.55, P]), lin([1, ef], [0.3, er], [0.15, Z]), 6.4), // 5 boylam çemberi, φ̂ doğrultusundan
  KAMERA2(),
  bak(P, lin([1, er], [-0.6, et], [0.9, ef]), 4.4), // 7 küresel üçlü
  { konum: [5.6, 3.6, 6.4], hedef: [0, 0, 0.9] }, // 8 halka
];
function KAMERA2(): Kamera {
  return bak(lin([0.55, P], [0.45, zP], [0.5, ef]), new THREE.Vector3(Math.cos(ph - 0.3) * 0.55, Math.sin(ph - 0.3) * 0.55, 0.83), 7);
}

export const kur: GorselKur = (kap) => {
  if (!webglVar()) throw new Error('Bu tarayıcı WebGL çizemiyor; adımları yazı olarak okuyabilirsin.');
  const s = sahneKur(kap, { kamera: GENEL, yakinlik: [2.5, 20] });
  const R = s.renk;
  const SIL = R.vurgu2; // silindirik
  const KUR = R.sicak; // küresel
  const TEGET = R.soluk;
  const O = new THREE.Vector3();
  const { grup, adimci } = adimliSahne(s);

  s.sahne.add(eksenler(2.9), izgara(6, 0.5, R.soluk, 0.12));

  const BIRIM = 0.95;
  /** Teğet vektör (soluk, boyu h) + birim vektör (parlak, boyu 1) ve etiketleri. */
  const ikili = (ad: string, yon: THREE.Vector3, h: number, renk: string, birimAd: string, tegetAd: string | null) => {
    if (tegetAd && Math.abs(h - 1) > 1e-6) {
      grup(ad, ok(P, yon.clone().multiplyScalar(h), TEGET, { kalinlik: 0.014, uc: 0.14 }));
      grup(ad, etiket(tegetAd, P.clone().add(yon.clone().multiplyScalar(h + 0.38)), { renk: TEGET, boyut: 0.9 }));
    }
    grup(ad, ok(P, yon.clone().multiplyScalar(BIRIM), renk, { kalinlik: 0.024, uc: 0.18 }));
    grup(ad, etiket(birimAd, P.clone().add(yon.clone().multiplyScalar(BIRIM)).add(lin([0.18, Z])), { renk }));
  };

  grup('nokta', nokta(P, R.metin, 0.07), etiket('P', P.clone().add(lin([-0.22, Z], [-0.15, ef])), { renk: R.metin }));
  grup(
    'kartezyen',
    ok(P, [0.8, 0, 0], EKSEN_RENK.x, { kalinlik: 0.018 }),
    ok(P, [0, 0.8, 0], EKSEN_RENK.y, { kalinlik: 0.018 }),
    ok(P, [0, 0, 0.8], EKSEN_RENK.z, { kalinlik: 0.018 }),
    etiket('\\hat x', P.clone().add(new THREE.Vector3(1, 0, 0.1)), { renk: EKSEN_RENK.x }),
    etiket('\\hat y', P.clone().add(new THREE.Vector3(0, 1.02, 0.1)), { renk: EKSEN_RENK.y }),
    etiket('\\hat z', P.clone().add(new THREE.Vector3(0.12, 0, 1)), { renk: EKSEN_RENK.z }),
  );

  // ---- Silindirik ----
  grup(
    'sCizgi',
    cizgi([zP, P], SIL, { kesikli: true }),
    cizgi([P, P.clone().add(es.clone().multiplyScalar(1.3))], SIL, { kesikli: true, opaklik: 0.5 }),
    etiket('s', yarim(zP, P).add(new THREE.Vector3(0, 0, 0.18)), { renk: SIL }),
  );
  ikili('sVek', es, 1, SIL, '\\hat s', null);
  grup(
    'yatayCember',
    daire(zP, Z, s0, SIL, { kesikli: true, opaklik: 0.6 }),
    cizgi([zP, P], SIL, { kesikli: true }),
    yay(zP, [1, 0, 0], [0, 1, 0], ph, 0.55, SIL, { dolu: true }),
    etiket('\\varphi', zP.clone().add(new THREE.Vector3(Math.cos(ph / 2), Math.sin(ph / 2), 0).multiplyScalar(0.8)), { renk: SIL }),
  );
  grup('etiketS', etiket('s', yarim(zP, P).add(new THREE.Vector3(0, 0, 0.18)), { renk: SIL }));
  grup('etiketRsin', etiket('s = r\\sin\\theta', yarim(zP, P).add(new THREE.Vector3(0, 0, 0.2)), { renk: KUR, boyut: 0.95 }));
  ikili('fiVek', ef, s0, SIL, '\\hat\\varphi', '\\partial\\vec r/\\partial\\varphi');
  ikili('zVek', Z, 1, SIL, '\\hat z', null);

  // ---- Küresel ----
  grup('rCizgi', cizgi([O, P], KUR, { opaklik: 0.8 }), etiket('r', yarim(O, P).add(lin([-0.2, et])), { renk: KUR }));
  ikili('rVek', er, 1, KUR, '\\hat r', null);
  grup(
    'meridyen',
    daire(O, ef, r, KUR, { kesikli: true, opaklik: 0.55 }),
    cizgi([O, P], KUR, { opaklik: 0.6 }),
    yay(O, [0, 0, 1], P, th, 0.7, KUR, { dolu: true }),
    etiket('\\theta', kureselNokta(0.95, th / 2, ph), { renk: KUR }),
  );
  ikili('tVek', et, r, KUR, '\\hat\\theta', '\\partial\\vec r/\\partial\\theta');
  ikili('fiVekK', ef, s0, KUR, '\\hat\\varphi', '\\partial\\vec r/\\partial\\varphi');

  // ---- Halka: aynı r ve θ'da sekiz nokta, her birinde küresel üçlü ----
  for (let i = 0; i < 8; i++) {
    const f = ph + (i * Math.PI) / 4;
    const Q = kureselNokta(r, th, f);
    const b = birimler(th, f);
    grup(
      'halka',
      nokta(Q, R.metin, 0.045),
      ok(Q, b.er.clone().multiplyScalar(0.6), KUR, { kalinlik: 0.016, uc: 0.13 }),
      ok(Q, b.et.clone().multiplyScalar(0.6), R.vurgu, { kalinlik: 0.016, uc: 0.13 }),
      ok(Q, b.ef.clone().multiplyScalar(0.6), SIL, { kalinlik: 0.016, uc: 0.13 }),
    );
  }
  grup(
    'halka',
    daire(zP, Z, s0, R.soluk, { kesikli: true, opaklik: 0.5 }),
    etiket('\\hat r', P.clone().add(er.clone().multiplyScalar(0.85)), { renk: KUR, boyut: 0.9 }),
    etiket('\\hat\\theta', P.clone().add(et.clone().multiplyScalar(0.85)), { renk: R.vurgu, boyut: 0.9 }),
    etiket('\\hat\\varphi', P.clone().add(ef.clone().multiplyScalar(0.85)), { renk: SIL, boyut: 0.9 }),
  );

  return adimci(
    [
      ['nokta', 'kartezyen'],
      ['nokta', 'sCizgi', 'sVek'],
      ['nokta', 'yatayCember', 'etiketS', 'fiVek'],
      ['nokta', 'sCizgi', 'sVek', 'fiVek', 'zVek'],
      ['nokta', 'rCizgi', 'rVek'],
      ['nokta', 'meridyen', 'tVek'],
      ['nokta', 'yatayCember', 'etiketRsin', 'fiVekK'],
      ['nokta', 'rCizgi', 'rVek', 'tVek', 'fiVekK'],
      ['nokta', 'halka'],
    ],
    KAMERA,
  );
};
