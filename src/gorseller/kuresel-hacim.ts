// Görsel: küresel koordinatlarda hacim elemanı dV = r² sinθ dr dθ dφ.
// Sekiz adım:
//   0 nokta ve açılar · 1 dr kenarı · 2 r dθ kenarı · 3 r sinθ dφ kenarı · 4 kutu · 5 bütün küre
//   6 küre yüzeyinde dA · 7 genel kural h1h2h3 (kutuya dönüş)
// Artışlar (dr, dθ, dφ) görünsün diye büyük seçildi; gerçekte sonsuz küçükler.
import {
  sahneKur,
  webglVar,
  eksenler,
  izgara,
  ok,
  nokta,
  yay,
  daire,
  cizgi,
  tup,
  etiket,
  egriKutu,
  kureselNokta,
  yuzey,
  THREE,
} from '../scripts/sahne3b';
import type { GorselKur } from './tip';

// Noktanın koordinatları ve abartılmış artışlar. φ = 120° seçildi: alışılmış bakış açısından
// (x sola-öne, y sağa) r vektörü kameraya doğru kısalmadan görünsün diye.
const r = 2;
const th = 0.95; // ≈ 54°
const ph = 2.1; // ≈ 120°
const dr = 0.42;
const dth = 0.3;
const dph = 0.42;

type Konum = [number, number, number];
const dizi = (v: THREE.Vector3): Konum => [v.x, v.y, v.z];

/** P noktasındaki birim vektörler: r̂ dışarı, θ̂ aşağı (θ artan yön), φ̂ z etrafında dönüş yönü. */
const er = new THREE.Vector3(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th));
const et = new THREE.Vector3(Math.cos(th) * Math.cos(ph), Math.cos(th) * Math.sin(ph), -Math.sin(th));
const ef = new THREE.Vector3(-Math.sin(ph), Math.cos(ph), 0);
const Z = new THREE.Vector3(0, 0, 1);

/** hedef noktaya, yon doğrultusundan, uzaklik kadar geriden bakan kamera. */
function bak(hedef: THREE.Vector3, yon: THREE.Vector3, uzaklik: number) {
  return { konum: dizi(hedef.clone().add(yon.clone().normalize().multiplyScalar(uzaklik))), hedef: dizi(hedef) };
}
const lin = (...p: [number, THREE.Vector3][]) => p.reduce((t, [k, v]) => t.add(v.clone().multiplyScalar(k)), new THREE.Vector3());

const P0 = er.clone().multiplyScalar(r);
const KAMERA = [
  // 0 genel bakış: x sola-öne, y sağa, z yukarı
  { konum: [6.4, 3.7, 3.5] as Konum, hedef: [0, 0.3, 0.8] as Konum },
  // 1 dr kenarı: r̂'ye dik bakış
  bak(lin([1, P0], [0.2, er]), lin([1, ef], [-0.5, et], [0.35, er]), 3.6),
  // 2 boylam çemberi: φ̂ doğrultusundan (çember yüzü kameraya dönük)
  bak(lin([0.55, P0]), lin([1, ef], [0.35, er], [0.15, Z]), 6.2),
  // 3 yatay çember: 50° yukarıdan, P sağ önde kalacak yönden
  bak(new THREE.Vector3(0, 0, P0.z * 0.75), new THREE.Vector3(Math.cos(ph - 0.6) * 0.64, Math.sin(ph - 0.6) * 0.64, 0.77), 6.4),
  // 4 kutu: üç kenar da görünsün (köşegen bakış)
  bak(lin([1, P0], [dr / 2, er]), lin([1, er], [-0.75, et], [0.9, ef]), 3.4),
  // 5 bütün küre
  { konum: [7.8, 4.6, 4.8] as Konum, hedef: [0, 0, 0] as Konum },
  // 6 yüzey elemanı: yamaya dışarıdan, biraz yandan
  bak(kureselNokta(r, th + dth / 2, ph + dph / 2), lin([1, er], [-0.35, et], [0.55, ef]), 3.6),
];
KAMERA.push(KAMERA[4]); // 7 genel kural: kutuya geri

export const kur: GorselKur = (kap) => {
  if (!webglVar()) throw new Error('Bu tarayıcı WebGL çizemiyor; adımları yazı olarak okuyabilirsin.');
  const s = sahneKur(kap, { kamera: KAMERA[0], yakinlik: [2.5, 20] });
  const R = s.renk;
  const RENK = { r: R.metin, dr: R.sicak, dth: R.vurgu, dph: R.vurgu2, kutu: R.vurgu };

  const O = new THREE.Vector3();
  const P = kureselNokta(r, th, ph);
  const Pxy = new THREE.Vector3(P.x, P.y, 0); // P'nin xy düzlemine izdüşümü
  const zP = new THREE.Vector3(0, 0, P.z); // P'nin z eksenindeki hizası
  const yarim = (a: THREE.Vector3, b: THREE.Vector3) => a.clone().add(b).multiplyScalar(0.5);
  /** a'dan b'ye uzanan küresel yay (r sabit), n noktayla */
  const yayNoktalari = (f: (t: number) => THREE.Vector3, n = 32) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

  // ---- Nesneler (adlarıyla; her adımda hangilerinin görüneceği aşağıda) ----
  const N: Record<string, THREE.Object3D> = {};
  const grup = (ad: string, ...o: THREE.Object3D[]) => {
    const g = new THREE.Group();
    g.add(...o);
    g.visible = false;
    g.userData.opaklik = 0;
    s.sahne.add(g);
    N[ad] = g;
  };

  // Her zaman: eksenler ve xy ızgarası
  s.sahne.add(eksenler(2.9), izgara(6, 0.5, R.soluk, 0.12));

  grup('nokta', nokta(P, R.metin, 0.065), etiket('P', P.clone().add(lin([-0.18, et], [-0.12, ef])), { renk: R.metin }));
  grup('rVektor', ok(O, P, RENK.r, { kalinlik: 0.016 }), etiket('r', yarim(O, P).add(lin([-0.18, et])), { renk: RENK.r }));
  grup(
    'teta',
    yay(O, [0, 0, 1], P, th, 0.75, R.sicak, { dolu: true }),
    etiket('\\theta', kureselNokta(0.98, th / 2, ph), { renk: R.sicak }),
  );
  grup(
    'fi',
    cizgi([P, Pxy], R.soluk, { kesikli: true }),
    cizgi([O, Pxy], R.soluk, { kesikli: true }),
    yay(O, [1, 0, 0], [0, 1, 0], ph, 0.8, R.vurgu2, { dolu: true }),
    etiket('\\varphi', new THREE.Vector3(Math.cos(ph / 2), Math.sin(ph / 2), 0).multiplyScalar(1.05), { renk: R.vurgu2 }),
  );

  // 1. kenar: dr (r doğrultusunda düz)
  const Pr = kureselNokta(r + dr, th, ph);
  grup('drKenar', tup([P, Pr], RENK.dr, 0.03), etiket('dr', yarim(P, Pr).add(lin([-0.2, et])), { renk: RENK.dr }));

  // 2. kenar: r dθ (boylam çemberi üzerinde yay)
  const meridyenNormal = new THREE.Vector3(-Math.sin(ph), Math.cos(ph), 0); // P ve z ekseninin düzlemine dik
  const Pt = kureselNokta(r, th + dth, ph);
  grup(
    'meridyen',
    daire(O, meridyenNormal, r, RENK.dth, { kesikli: true, opaklik: 0.55 }),
    cizgi([O, Pt], R.soluk, { opaklik: 0.5 }),
  );
  grup(
    'dthKenar',
    tup(yayNoktalari((t) => kureselNokta(r, th + t * dth, ph)), RENK.dth, 0.03),
    etiket('r\\,d\\theta', kureselNokta(r + 0.32, th + dth / 2, ph), { renk: RENK.dth }),
  );

  // 3. kenar: r sinθ dφ (yatay çember üzerinde yay; yarıçap r sinθ)
  const Pf = kureselNokta(r, th, ph + dph);
  grup(
    'yatay',
    daire(zP, [0, 0, 1], r * Math.sin(th), RENK.dph, { kesikli: true, opaklik: 0.55 }),
    cizgi([zP, P], RENK.dph, { kesikli: true }),
    etiket('r\\sin\\theta', yarim(zP, P).add(new THREE.Vector3(0, 0, 0.17)), { renk: RENK.dph, boyut: 0.9 }),
  );
  grup(
    'dphKenar',
    tup(yayNoktalari((t) => kureselNokta(r, th, ph + t * dph)), RENK.dph, 0.03),
    etiket('r\\sin\\theta\\,d\\varphi', kureselNokta(r, th - 0.17, ph + dph / 2), { renk: RENK.dph }),
  );

  // Hacim elemanı: (r, θ, φ) aralığının uzaydaki görüntüsü, eğri kutu
  grup(
    'kutu',
    egriKutu((a, b, c) => kureselNokta(r + a * dr, th + b * dth, ph + c * dph), RENK.kutu, { opaklik: 0.28 }),
    etiket('dV', kureselNokta(r + dr + 0.3, th + dth / 2, ph + dph / 2), { renk: R.metin, boyut: 1.1 }),
  );

  // Bütün küre (son adım): yarı saydam yüzey + enlem/boylam çizgileri
  const kureGeo = new THREE.SphereGeometry(r, 48, 32);
  kureGeo.rotateX(Math.PI / 2); // Three.js küresinin kutupları y'de; z'ye çevir
  const kureYuzey = new THREE.Mesh(
    kureGeo,
    new THREE.MeshLambertMaterial({ color: R.vurgu, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }),
  );
  const kureCizgi = new THREE.Group();
  for (let i = 1; i < 6; i++) kureCizgi.add(daire([0, 0, r * Math.cos((i * Math.PI) / 6)], [0, 0, 1], r * Math.sin((i * Math.PI) / 6), R.vurgu, { opaklik: 0.22 }));
  for (let i = 0; i < 6; i++) kureCizgi.add(daire(O, [-Math.sin((i * Math.PI) / 6), Math.cos((i * Math.PI) / 6), 0], r, R.vurgu, { opaklik: 0.22 }));
  grup('kure', kureYuzey, kureCizgi);

  // Yüzey elemanı: r sabit kürenin üstünde θ ve φ boyunca küçük yama, normali r̂
  const yamaF = (u: number, w: number) => kureselNokta(r, th + u * dth, ph + w * dph);
  const yamaOrta = yamaF(0.5, 0.5);
  const yamaEr = yamaOrta.clone().normalize();
  grup(
    'yama',
    yuzey(yamaF, R.sicak, { opaklik: 0.5, bolumU: 8, bolumV: 8 }),
    tup(yayNoktalari((t) => yamaF(t, 0)), RENK.dth, 0.025),
    tup(yayNoktalari((t) => yamaF(0, t)), RENK.dph, 0.025),
    etiket('r\,d\theta', kureselNokta(r + 0.05, th + dth / 2, ph - 0.12), { renk: RENK.dth, boyut: 0.9 }),
    etiket('r\sin\theta\,d\varphi', kureselNokta(r + 0.05, th - 0.14, ph + dph / 2), { renk: RENK.dph, boyut: 0.9 }),
    ok(yamaOrta, yamaEr.clone().multiplyScalar(0.75), R.sicak, { kalinlik: 0.02 }),
    etiket('d\vec A \parallel \hat r', yamaOrta.clone().add(yamaEr.clone().multiplyScalar(1.05)), { renk: R.sicak }),
  );

  // ---- Adımlar: hangi nesne görünür ----
  const temel = ['nokta', 'rVektor', 'teta', 'fi'];
  const kenarlar = ['drKenar', 'dthKenar', 'dphKenar'];
  const GORUNEN: string[][] = [
    temel,
    [...temel, 'drKenar'],
    [...temel, 'drKenar', 'meridyen', 'dthKenar'],
    [...temel, 'drKenar', 'dthKenar', 'yatay', 'dphKenar'],
    ['nokta', 'rVektor', ...kenarlar, 'kutu'],
    ['nokta', 'rVektor', 'teta', 'fi', 'kutu', 'kure'],
    ['nokta', 'kure', 'yama'],
    ['nokta', 'rVektor', ...kenarlar, 'kutu'],
  ];

  return {
    adimaGit(n, _durum, gecisli) {
      const sure = gecisli ? 1 : 0;
      const gorunen = new Set(GORUNEN[Math.min(n, GORUNEN.length - 1)]);
      for (const [ad, o] of Object.entries(N)) {
        const ister = gorunen.has(ad);
        if (ister !== (o.userData.opaklik > 0) || (ister && !o.visible)) s.gorunurluk(o, ister ? 1 : 0, gecisli ? 0.6 : 0);
      }
      const k = KAMERA[Math.min(n, KAMERA.length - 1)];
      s.kameraGit(k.konum, k.hedef, sure);
    },
    yokEt: () => s.yokEt(),
  };
};
