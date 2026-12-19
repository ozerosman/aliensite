// Anlatı görseli: kürenin hacmini küresel elemanlardan toplamak (v0.11; küresel integral videosu gibi).
// Altı adım, her adımda tek değişiklik:
//   0 boş sahne · 1 tek eleman dV · 2 r boyunca topla (çubuk) · 3 θ boyunca topla (dilim)
//   4 φ boyunca topla (küre) · 5 sonuç V = 4πR³/3
// Bölge her adımda bir öncekinden yumuşakça büyür. Renkler renk sözlüğünden:
// r ve dr mercan (x), θ ve dθ yeşil (y), φ ve dφ mavi (z), r² sinθ ve sonuç altın.
import { sahneKur, webglVar, eksenler, inceIzgara, pusulaHalkasi, camCisim, camGuncelle, gecisYap, tup, etiket, kureselNokta, THREE } from '../scripts/sahne3b';
import { sozlukRenkleri, karistir } from '../scripts/gorsel/renkler';
import { hudKutusu, hudYaz } from '../scripts/gorsel/hud';
import type { GorselKur } from './tip';

const R = 2;
const PI = Math.PI;
// Eleman: abartılmış artışlar (gerçekte sonsuz küçük)
const E = { r: [1.25, 1.6], t: [0.72, 0.98], p: [0.35, 0.68] } as const;

interface Bolge {
  r: [number, number];
  t: [number, number];
  p: [number, number];
}

const ADIMLAR: { b: Bolge; renk: 'sonuc' | 'x' | 'y' | 'z' }[] = [
  { b: { r: [E.r[0], E.r[0]], t: [E.t[0], E.t[0]], p: [E.p[0], E.p[0]] }, renk: 'sonuc' },
  { b: { r: [E.r[0], E.r[1]], t: [E.t[0], E.t[1]], p: [E.p[0], E.p[1]] }, renk: 'sonuc' },
  { b: { r: [0, R], t: [E.t[0], E.t[1]], p: [E.p[0], E.p[1]] }, renk: 'x' },
  { b: { r: [0, R], t: [0, PI], p: [E.p[0], E.p[1]] }, renk: 'y' },
  { b: { r: [0, R], t: [0, PI], p: [E.p[0], E.p[0] + 2 * PI] }, renk: 'z' },
  { b: { r: [0, R], t: [0, PI], p: [E.p[0], E.p[0] + 2 * PI] }, renk: 'sonuc' },
];

/** Bölgenin hacmi: ∫∫∫ r² sinθ dr dθ dφ = (r1³ − r0³)/3 · (cos t0 − cos t1) · (p1 − p0). */
export const bolgeHacmi = (b: Bolge) => ((b.r[1] ** 3 - b.r[0] ** 3) / 3) * (Math.cos(b.t[0]) - Math.cos(b.t[1])) * (b.p[1] - b.p[0]);

/** Küresel bölgenin kapalı yüzeyi (r, θ, φ aralıkları). Yüzler: dış/iç küre, iki koni, iki yarım düzlem. */
function bolgeGeo(b: Bolge): THREE.BufferGeometry {
  const k: number[] = [];
  const P = (r: number, t: number, p: number) => kureselNokta(r, t, p);
  const yuz = (f: (u: number, v: number) => THREE.Vector3, nu: number, nv: number) => {
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const a = f(i / nu, j / nv), c = f((i + 1) / nu, j / nv), d = f((i + 1) / nu, (j + 1) / nv), e = f(i / nu, (j + 1) / nv);
        k.push(a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z, a.x, a.y, a.z, d.x, d.y, d.z, e.x, e.y, e.z);
      }
  };
  const L = (a: [number, number], u: number) => a[0] + (a[1] - a[0]) * u;
  const nt = Math.max(2, Math.ceil(((b.t[1] - b.t[0]) / PI) * 28));
  const np = Math.max(2, Math.ceil(((b.p[1] - b.p[0]) / (2 * PI)) * 56));
  const tamTur = b.p[1] - b.p[0] > 2 * PI - 1e-6;
  yuz((u, v) => P(b.r[1], L(b.t, u), L(b.p, v)), nt, np);
  if (b.r[0] > 1e-6) yuz((u, v) => P(b.r[0], L(b.t, u), L(b.p, v)), nt, np);
  if (b.t[0] > 1e-6) yuz((u, v) => P(L(b.r, u), b.t[0], L(b.p, v)), 2, np);
  if (b.t[1] < PI - 1e-6) yuz((u, v) => P(L(b.r, u), b.t[1], L(b.p, v)), 2, np);
  if (!tamTur) {
    yuz((u, v) => P(L(b.r, u), L(b.t, v), b.p[0]), 2, nt);
    yuz((u, v) => P(L(b.r, u), L(b.t, v), b.p[1]), 2, nt);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(k, 3));
  g.computeVertexNormals();
  return g;
}

const ara = (a: Bolge, b: Bolge, u: number): Bolge => {
  const m = (x: [number, number], y: [number, number]): [number, number] => [x[0] + (y[0] - x[0]) * u, x[1] + (y[1] - x[1]) * u];
  return { r: m(a.r, b.r), t: m(a.t, b.t), p: m(a.p, b.p) };
};

export const kur: GorselKur = (kap, { hud }) => {
  if (!webglVar()) throw new Error('Bu tarayıcı WebGL çizemiyor; adımları yazı olarak okuyabilirsin.');
  const s = sahneKur(kap, { kamera: { konum: [6.2, 4.4, 3.9], hedef: [0, 0, 0.2] }, yakinlik: [3, 18] });
  const C = sozlukRenkleri(kap);
  s.sahne.add(eksenler(2.7), inceIzgara(6, 0.5), pusulaHalkasi(2.5, s.renk.soluk));

  // Kürenin hayaleti: hedefin nerede olduğunu baştan göster
  const hayalet = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.SphereGeometry(R, 24, 12), 1),
    new THREE.LineBasicMaterial({ color: s.renk.soluk, transparent: true, opacity: 0.07 }),
  );
  s.sahne.add(hayalet);

  let simdiki: Bolge = ADIMLAR[0].b;
  let renk = C.sonuc;
  const cisim = camCisim(bolgeGeo(simdiki), renk, { dolgu: 0.28 });
  s.sahne.add(cisim);

  // Elemanın kenarları: dr (mercan), r dθ (yeşil), r sinθ dφ (mavi); adım 1'de görünür
  const P0 = kureselNokta(E.r[0], E.t[0], E.p[0]);
  const kenar = {
    dr: tup([P0, kureselNokta(E.r[1], E.t[0], E.p[0])], C.x, 0.022),
    dt: tup(Array.from({ length: 9 }, (_, i) => kureselNokta(E.r[0], E.t[0] + ((E.t[1] - E.t[0]) * i) / 8, E.p[0])), C.y, 0.022),
    dp: tup(Array.from({ length: 9 }, (_, i) => kureselNokta(E.r[0], E.t[0], E.p[0] + ((E.p[1] - E.p[0]) * i) / 8)), C.z, 0.022),
  };
  const etiketler = new THREE.Group();
  etiketler.add(
    etiket('dr', kureselNokta((E.r[0] + E.r[1]) / 2, E.t[0] - 0.12, E.p[0]), { renk: C.x }),
    etiket('r\\,d\\theta', kureselNokta(E.r[0] - 0.25, (E.t[0] + E.t[1]) / 2, E.p[0] - 0.05), { renk: C.y }),
    etiket('r\\sin\\theta\\,d\\varphi', kureselNokta(E.r[0], E.t[0] - 0.2, (E.p[0] + E.p[1]) / 2), { renk: C.z }),
  );
  const elemanKenari = new THREE.Group();
  elemanKenari.add(kenar.dr, kenar.dt, kenar.dp, etiketler);
  s.sahne.add(elemanKenari);

  // HUD: o ana kadar toplanan hacim, kürenin kesin hacmi, kesrin ne kadarı
  hud.append(
    hudKutusu('Bölge', [
      { ad: 'r ∈', id: 'r' },
      { ad: 'θ ∈', id: 't' },
      { ad: 'φ ∈', id: 'p' },
    ]),
    hudKutusu('Hacim', [
      { ad: 'toplanan =', id: 'V', sonuc: true },
      { ad: '4πR³/3 =', id: 'tam' },
      { ad: 'oran =', id: 'oran' },
    ], { nokta: C.sonuc, olcek: 'oran' }),
  );
  const derece = (a: number) => `${Math.round((a * 180) / PI)}°`;
  const tam = (4 / 3) * PI * R ** 3;
  function hudGuncelle(b: Bolge) {
    const V = bolgeHacmi(b);
    hudYaz(hud, {
      r: `${b.r[0].toFixed(2)} … ${b.r[1].toFixed(2)}`,
      t: `${derece(b.t[0])} … ${derece(b.t[1])}`,
      p: `${derece(b.p[0] - E.p[0])} … ${derece(b.p[1] - E.p[0])}`,
      V,
      tam,
      oran: `%${((V / tam) * 100).toFixed(1)}`,
    });
    hud.querySelector<HTMLElement>('[data-hud-olcek="oran"]')?.style.setProperty('--konum', `${Math.min(100, (V / tam) * 100)}%`);
  }

  function ciz(b: Bolge, r: string) {
    const bos = b.r[1] - b.r[0] < 1e-4;
    cisim.visible = !bos;
    if (!bos) camGuncelle(cisim, bolgeGeo(b));
    cisim.children.forEach((c) => {
      const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.LineBasicMaterial;
      m.color.set(r);
      if ('emissive' in m) m.emissive.set(r);
    });
    hudGuncelle(b);
    s.iste();
  }

  let sonAdim = 0;
  return {
    adimaGit(n, _d, gecisli) {
      const hedef = ADIMLAR[Math.min(n, ADIMLAR.length - 1)];
      const hedefRenk = C[hedef.renk];
      const bas = simdiki;
      const basRenk = renk;
      elemanKenari.visible = n === 1;
      hayalet.material.opacity = n >= 4 ? 0 : 0.07;
      // Geri giderken ya da atlarken beklemeden; ileri tek adımda yumuşak büyüme
      if (gecisli && n === sonAdim + 1) {
        s.gecisEkle(
          gecisYap(1.4, (u) => {
            simdiki = ara(bas, hedef.b, u);
            renk = karistir(basRenk, hedefRenk, u);
            ciz(simdiki, renk);
          }),
        );
      } else {
        simdiki = hedef.b;
        renk = hedefRenk;
        ciz(simdiki, renk);
      }
      sonAdim = n;
    },
    vurgula(id) {
      // Formülde dr, dθ, dφ'nin üstüne gelince elemanın o kenarı parlar
      for (const [k, t] of Object.entries(kenar)) (t.material as THREE.MeshLambertMaterial).emissiveIntensity = id === k ? 1.4 : 0.35;
      s.iste();
    },
    yokEt: () => s.yokEt(),
  };
};
