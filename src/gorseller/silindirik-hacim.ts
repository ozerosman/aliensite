// Görsel: silindirik koordinatlarda hacim ve yüzey elemanı. dV = s ds dφ dz, dA = s dφ dz.
// Adımlar:
//   0 nokta ve (s, φ, z) · 1 ds kenarı · 2 s dφ kenarı · 3 dz kenarı · 4 kutu
//   5 bütün silindir (kontrol πR²h) · 6 silindir yüzeyinde dA · 7 genel kural h1h2h3
// Artışlar görünsün diye büyük seçildi; gerçekte sonsuz küçükler.
import { sahneKur, webglVar, eksenler, izgara, ok, nokta, yay, daire, cizgi, tup, etiket, egriKutu, silindirikNokta, yuzey, silindirYuzeyi, THREE } from '../scripts/sahne3b';
import type { GorselKur } from './tip';
import { adimliSahne, bak, lin, yarim, egriNoktalari, type Kamera } from './ortak';

const s0 = 1.9;
const ph = 2.1; // ≈ 120°
const z0 = 1.1;
const ds = 0.45;
const dph = 0.4;
const dz = 0.42;
const RS = 2.6; // son adımdaki silindirin yarıçapı ve yüksekliği
const HS = 2.2;

const es = new THREE.Vector3(Math.cos(ph), Math.sin(ph), 0);
const ef = new THREE.Vector3(-Math.sin(ph), Math.cos(ph), 0);
const Z = new THREE.Vector3(0, 0, 1);
const P = silindirikNokta(s0, ph, z0);
const zP = new THREE.Vector3(0, 0, z0);

const GENEL: Kamera = { konum: [6.4, 3.4, 3.6], hedef: [0, 0.4, 0.8] };
const YUKARI = bak(lin([0.6, P], [0.4, zP], [0.3, ef]), new THREE.Vector3(Math.cos(ph - 0.3) * 0.55, Math.sin(ph - 0.3) * 0.55, 0.83), 6.2);
const KUTU = bak(lin([1, P], [ds / 2, es], [dz / 2, Z]), lin([1, es], [1, ef], [0.8, Z]), 3.3);
const KAMERA: Kamera[] = [
  GENEL,
  bak(lin([1, P], [0.25, es]), lin([1, ef], [0.4, es], [0.5, Z]), 3.6),
  YUKARI,
  bak(lin([1, P], [0.2, Z]), lin([1, es], [0.6, ef], [0.25, Z]), 3.6),
  KUTU,
  { konum: [7, 4, 4.6], hedef: [0, 0, HS / 2] },
  bak(lin([1, P], [dz / 2, Z]), lin([1, es], [0.5, ef], [0.4, Z]), 3.4),
  KUTU,
];

export const kur: GorselKur = (kap) => {
  if (!webglVar()) throw new Error('Bu tarayıcı WebGL çizemiyor; adımları yazı olarak okuyabilirsin.');
  const s = sahneKur(kap, { kamera: GENEL, yakinlik: [2.5, 20] });
  const R = s.renk;
  const RENK = { ds: R.sicak, dph: R.vurgu2, dz: R.vurgu, kutu: R.vurgu };
  const O = new THREE.Vector3();
  const Pxy = new THREE.Vector3(P.x, P.y, 0);
  const { grup, adimci } = adimliSahne(s);

  s.sahne.add(eksenler(2.9), izgara(6, 0.5, R.soluk, 0.12));

  grup('nokta', nokta(P, R.metin, 0.065), etiket('P', P.clone().add(lin([0.2, Z], [-0.18, ef])), { renk: R.metin }));
  grup(
    'koordinat',
    cizgi([zP, P], R.vurgu2, { kesikli: true }),
    etiket('s', yarim(zP, P).add(new THREE.Vector3(0, 0, 0.17)), { renk: R.vurgu2 }),
    cizgi([O, Pxy], R.soluk, { kesikli: true }),
    cizgi([Pxy, P], R.soluk, { kesikli: true }),
    etiket('z', yarim(Pxy, P).add(lin([0.18, ef])), { renk: R.soluk }),
    yay(O, [1, 0, 0], [0, 1, 0], ph, 0.75, R.vurgu2, { dolu: true }),
    etiket('\\varphi', new THREE.Vector3(Math.cos(ph / 2), Math.sin(ph / 2), 0).multiplyScalar(1), { renk: R.vurgu2 }),
  );

  // 1. kenar: ds (z ekseninden dışarı, ŝ doğrultusunda düz)
  const Ps = silindirikNokta(s0 + ds, ph, z0);
  grup('dsKenar', tup([P, Ps], RENK.ds, 0.03), etiket('ds', yarim(P, Ps).add(lin([-0.2, Z])), { renk: RENK.ds }));

  // 2. kenar: s dφ (yarıçapı s olan yatay çember üzerinde yay)
  grup('cember', daire(zP, Z, s0, RENK.dph, { kesikli: true, opaklik: 0.55 }), cizgi([zP, P], RENK.dph, { kesikli: true }));
  grup(
    'dphKenar',
    tup(egriNoktalari((t) => silindirikNokta(s0, ph + t * dph, z0)), RENK.dph, 0.03),
    etiket('s\\,d\\varphi', silindirikNokta(s0 + 0.32, ph + dph / 2, z0), { renk: RENK.dph }),
  );

  // 3. kenar: dz (düşey, düz)
  const Pz = silindirikNokta(s0, ph, z0 + dz);
  grup('dzKenar', tup([P, Pz], RENK.dz, 0.03), etiket('dz', yarim(P, Pz).add(lin([0.24, ef], [0.1, es])), { renk: RENK.dz }));

  const kutuF = (a: number, b: number, c: number) => silindirikNokta(s0 + a * ds, ph + b * dph, z0 + c * dz);
  grup('kutu', egriKutu(kutuF, RENK.kutu, { opaklik: 0.28 }), etiket('dV', kutuF(1, 0.5, 1).add(lin([0.3, es], [0.15, Z])), { renk: R.metin, boyut: 1.1 }));

  // Bütün silindir: yarıçap RS, yükseklik HS (0 ≤ z ≤ HS)
  const sil = silindirYuzeyi(RS, HS / 2, R.vurgu, 0.08);
  sil.position.z = HS / 2;
  grup(
    'silindir',
    sil,
    daire([0, 0, 0], Z, RS, R.vurgu, { opaklik: 0.4 }),
    daire([0, 0, HS], Z, RS, R.vurgu, { opaklik: 0.4 }),
    cizgi([new THREE.Vector3(0, 0, HS), new THREE.Vector3(RS, 0, HS)], R.vurgu, { kesikli: true }),
    etiket('R', new THREE.Vector3(RS / 2, 0, HS + 0.18), { renk: R.vurgu }),
    etiket('h', new THREE.Vector3(RS * Math.cos(-0.5) + 0.15, RS * Math.sin(-0.5), HS / 2), { renk: R.vurgu }),
  );

  // Yüzey elemanı: s sabit silindirin üstünde φ ve z boyunca küçük yama, normali ŝ
  const yamaF = (u: number, v: number) => silindirikNokta(s0, ph + u * dph, z0 + v * dz);
  const yamaOrta = yamaF(0.5, 0.5);
  grup(
    'yama',
    yuzey(yamaF, R.sicak, { opaklik: 0.45, bolumU: 12, bolumV: 4 }),
    (() => {
      const m = silindirYuzeyi(s0, 0.9, R.soluk, 0.06);
      m.position.z = z0;
      return m;
    })(),
    tup(egriNoktalari((t) => yamaF(t, 0)), RENK.dph, 0.025),
    tup([yamaF(0, 0), yamaF(0, 1)], RENK.dz, 0.025),
    ok(yamaOrta, es.clone().multiplyScalar(0.7), R.sicak, { kalinlik: 0.02 }),
    etiket('d\\vec A = s\\,d\\varphi\\,dz\\ \\hat s', yamaOrta.clone().add(es.clone().multiplyScalar(1.05)).add(lin([0.15, Z])), { renk: R.sicak }),
  );

  const temel = ['nokta', 'koordinat'];
  return adimci(
    [
      temel,
      [...temel, 'dsKenar'],
      [...temel, 'dsKenar', 'cember', 'dphKenar'],
      [...temel, 'dsKenar', 'dphKenar', 'dzKenar'],
      ['nokta', 'dsKenar', 'dphKenar', 'dzKenar', 'kutu'],
      ['nokta', 'kutu', 'silindir'],
      ['nokta', 'yama'],
      ['nokta', 'dsKenar', 'dphKenar', 'dzKenar', 'kutu'],
    ],
    KAMERA,
  );
};
