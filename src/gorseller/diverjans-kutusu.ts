// Görsel: eğri koordinatlarda diverjans ve rotasyonel, küçük küresel kutu üzerinde.
// Adımlar:
//   0 kutu ve üç doğrultu · 1 r yüzleri (iç/dış) · 2 θ yüzleri · 3 φ yüzleri · 4 altı yüzün toplamı
//   5 rotasyonel: r = sabit yüzün kenarlarında dolaşım
// Kutu, hacim elemanı sayfasındakinin aynısı (artışlar görünsün diye büyük).
import { sahneKur, webglVar, eksenler, izgara, ok, nokta, etiket, egriKutu, yuzey, tup, kureselNokta, THREE } from '../scripts/sahne3b';
import type { GorselKur } from './tip';
import { adimliSahne, bak, lin, egriNoktalari, type Kamera } from './ortak';

const r = 2;
const th = 0.95;
const ph = 2.1;
const dr = 0.55;
const dth = 0.34;
const dph = 0.46;

/** Birim küpten kutuya: a, b, c ∈ [0, 1] → (r + a dr, θ + b dθ, φ + c dφ) */
const f = (a: number, b: number, c: number) => kureselNokta(r + a * dr, th + b * dth, ph + c * dph);
const birimler = (a: number, b: number, c: number) => {
  const t = th + b * dth;
  const p = ph + c * dph;
  return {
    er: new THREE.Vector3(Math.sin(t) * Math.cos(p), Math.sin(t) * Math.sin(p), Math.cos(t)),
    et: new THREE.Vector3(Math.cos(t) * Math.cos(p), Math.cos(t) * Math.sin(p), -Math.sin(t)),
    ef: new THREE.Vector3(-Math.sin(p), Math.cos(p), 0),
  };
};
const M = f(0.5, 0.5, 0.5);
const { er, et, ef } = birimler(0.5, 0.5, 0.5);

const YAKIN: Kamera = bak(M, lin([1, er], [-0.55, et], [0.95, ef]), 4.4);
const KAMERA: Kamera[] = [
  YAKIN,
  bak(M, lin([0.2, er], [-0.35, et], [1, ef]), 4.6), // r yüzleri yandan
  bak(M, lin([0.7, er], [0.2, et], [1, ef]), 4.4), // θ yüzleri
  bak(M, lin([0.8, er], [-0.8, et], [0.35, ef]), 4.4), // φ yüzleri
  YAKIN,
  bak(f(1, 0.5, 0.5), lin([1, er], [-0.2, et], [0.25, ef]), 3.2), // dolaşım: yüze normali (r̂) yönünden, dışarıdan
];

export const kur: GorselKur = (kap) => {
  if (!webglVar()) throw new Error('Bu tarayıcı WebGL çizemiyor; adımları yazı olarak okuyabilirsin.');
  const s = sahneKur(kap, { kamera: YAKIN, yakinlik: [2, 20] });
  const R = s.renk;
  const RENK = { r: R.sicak, t: R.vurgu, f: R.vurgu2 };
  const { grup, adimci } = adimliSahne(s);

  s.sahne.add(eksenler(2.9), izgara(6, 0.5, R.soluk, 0.1));

  grup('kutu', egriKutu(f, R.metin, { opaklik: 0.08 }));
  grup('kutuSoluk', egriKutu(f, R.soluk, { opaklik: 0.04 }));
  grup('merkez', nokta(M, R.metin, 0.04));
  grup(
    'yonler',
    ok(M, er.clone().multiplyScalar(0.55), RENK.r, { kalinlik: 0.016, uc: 0.13 }),
    ok(M, et.clone().multiplyScalar(0.55), RENK.t, { kalinlik: 0.016, uc: 0.13 }),
    ok(M, ef.clone().multiplyScalar(0.55), RENK.f, { kalinlik: 0.016, uc: 0.13 }),
    etiket('\\hat r', M.clone().add(er.clone().multiplyScalar(0.75)), { renk: RENK.r }),
    etiket('\\hat\\theta', M.clone().add(et.clone().multiplyScalar(0.75)), { renk: RENK.t }),
    etiket('\\hat\\varphi', M.clone().add(ef.clone().multiplyScalar(0.75)), { renk: RENK.f }),
  );

  /** Bir yüz: eksen (0 r, 1 θ, 2 φ) ve hangi uç (0 / 1). Yarı saydam boyalı yama. */
  const yuz = (eksen: number, uc: 0 | 1, renk: string) =>
    yuzey(
      (u, v) => (eksen === 0 ? f(uc, u, v) : eksen === 1 ? f(u, uc, v) : f(u, v, uc)),
      renk,
      { opaklik: 0.35, bolumU: 10, bolumV: 10 },
    );
  /** Yüzün ortasından geçen akı oku: içeriden dışarı, boyu 'boy'. */
  const akiOku = (eksen: number, uc: 0 | 1, renk: string, boy: number) => {
    const ab: [number, number, number] = [0.5, 0.5, 0.5];
    ab[eksen] = uc;
    const o = f(...ab);
    const b = birimler(...ab);
    const yon = [b.er, b.et, b.ef][eksen];
    return ok(o.clone().sub(yon.clone().multiplyScalar(boy * 0.45)), yon.clone().multiplyScalar(boy), renk, { kalinlik: 0.02, uc: 0.14 });
  };
  const etiketYuz = (eksen: number, uc: 0 | 1, metin: string, renk: string, it = 0.42) => {
    const ab: [number, number, number] = [0.5, 0.5, 0.5];
    ab[eksen] = uc;
    const b = birimler(...ab);
    const yon = [b.er, b.et, b.ef][eksen];
    return etiket(metin, f(...ab).add(yon.clone().multiplyScalar(uc ? it : -it)), { renk, boyut: 0.85 });
  };

  // r yüzleri: alanı h_θ h_φ dθ dφ = r² sinθ dθ dφ; dıştaki daha büyük
  grup(
    'rYuz',
    yuz(0, 0, RENK.r),
    yuz(0, 1, RENK.r),
    akiOku(0, 0, RENK.r, 0.42),
    akiOku(0, 1, RENK.r, 0.62),
    etiketYuz(0, 0, '(h_2h_3F_1)\\big|_{q_1}', RENK.r, 0.55),
    etiketYuz(0, 1, '(h_2h_3F_1)\\big|_{q_1+dq_1}', RENK.r, 0.75),
  );
  grup('tYuz', yuz(1, 0, RENK.t), yuz(1, 1, RENK.t), akiOku(1, 0, RENK.t, 0.4), akiOku(1, 1, RENK.t, 0.5));
  grup('fYuz', yuz(2, 0, RENK.f), yuz(2, 1, RENK.f), akiOku(2, 0, RENK.f, 0.45), akiOku(2, 1, RENK.f, 0.4));
  grup('toplam', etiket('\\nabla\\cdot\\vec F = \\dfrac{\\text{net akı}}{dV}', M.clone().add(lin([0.2, er], [-0.6, et])), { renk: R.metin }));

  // Rotasyonel: r = r + dr yüzünün (dışarıdan görünen) kenarlarında dolaşım, θ̂ × φ̂ = r̂ yönünde
  const kenar = (g: (t: number) => THREE.Vector3, renk: string) => {
    const nk = egriNoktalari(g, 20);
    const orta = g(0.55);
    const yon = g(0.6).sub(g(0.5)).normalize();
    return [tup(nk, renk, 0.022), ok(orta.clone().sub(yon.clone().multiplyScalar(0.08)), yon.clone().multiplyScalar(0.16), renk, { kalinlik: 0.022, uc: 0.16 })];
  };
  grup(
    'dolasim',
    yuz(0, 1, R.sicak),
    ...kenar((t) => f(1, t, 0), RENK.t), // +θ
    ...kenar((t) => f(1, 1, t), RENK.f), // +φ
    ...kenar((t) => f(1, 1 - t, 1), RENK.t), // −θ
    ...kenar((t) => f(1, 0, 1 - t), RENK.f), // −φ
    ok(f(1, 0.5, 0.5), birimler(1, 0.5, 0.5).er.multiplyScalar(0.6), R.sicak, { kalinlik: 0.02 }),
    etiket('(\\nabla\\times\\vec F)_r', f(1, 0.5, 0.5).add(birimler(1, 0.5, 0.5).er.multiplyScalar(0.85)), { renk: R.sicak }),
    etiket('h_2F_2\\,dq_2', f(1, 0.5, 0).add(lin([-0.2, ef])), { renk: RENK.t, boyut: 0.85 }),
    etiket('h_3F_3\\,dq_3', f(1, 1, 0.5).add(lin([0.2, et])), { renk: RENK.f, boyut: 0.85 }),
  );

  return adimci(
    [
      ['kutu', 'merkez', 'yonler'],
      ['kutu', 'rYuz'],
      ['kutu', 'tYuz'],
      ['kutu', 'fYuz'],
      ['kutu', 'rYuz', 'tYuz', 'fYuz', 'toplam'],
      ['kutuSoluk', 'dolasim'],
    ],
    KAMERA,
  );
};
