import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IVME,
  adim,
  aralikOrani,
  asimOrani,
  duraganKayma,
  duraganOzgulKuvvet,
  egimBul,
  gurultuRms,
  gurultuluOlcum,
  ozgulKuvvet,
  tepeZamani,
} from '../src/scripts/elektronik/sensor/ivme.ts';

const RAD = Math.PI / 180;
const bagil = (gercek: number, beklenen: number, tol = 0.005) =>
  assert.ok(Math.abs(gercek - beklenen) <= Math.abs(beklenen) * tol, `${gercek} ≠ ${beklenen} (tol ${tol})`);
const yak = (a: number, b: number, t: number) => assert.ok(Math.abs(a - b) <= t, `${a} ≠ ${b}`);

function ureticim(tohum: number): () => number {
  let s = tohum >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s + 0.5) / 4294967296;
  };
}

test('ivme: 1 g durağan kayma 62,1 nm ve tarak aralığının %3,1\'i', () => {
  const x = duraganKayma(IVME.g);
  bagil(x, 62.1e-9);
  bagil(aralikOrani(x), 0.031);
});

test('ivme: Q = 0,7 basamak cevabında aşım %4,05 ve dt = 1/60 s kararlı', () => {
  bagil(asimOrani(), 0.0405);

  // Küçük adımla basamak cevabının tepe değerinden aşım doğrulanır
  const tp = tepeZamani();
  const tepe = adim({ x: 0, v: 0 }, IVME.g, tp);
  const xEq = duraganKayma(IVME.g);
  const olculenAsim = (tepe.x - xEq) / xEq;
  bagil(olculenAsim, 0.0405);

  // dt = 1/60 s ile tek adımda kararlı biçimde durağan değere oturur
  const kararli = adim({ x: 0, v: 0 }, IVME.g, 1 / 60);
  bagil(kararli.x, 62.1e-9);
  yak(kararli.v, 0, 1e-12);
});

test('ivme: düz durma, serbest düşme, yatış/yunuslama ve ters işlev', () => {
  const g = IVME.g;
  // Düz dururken (0, 0, +1 g), serbest düşmede (0, 0, 0)
  const duz = ozgulKuvvet({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -g });
  yak(duz.x, 0, 1e-12);
  yak(duz.y, 0, 1e-12);
  bagil(duz.z, g);

  const dusme = ozgulKuvvet({ x: 0, y: 0, z: -g }, { x: 0, y: 0, z: -g });
  assert.deepEqual(dusme, { x: 0, y: 0, z: 0 });

  // Yatış 30°: (0; 0,5; 0,866) g
  const y30 = duraganOzgulKuvvet(30 * RAD, 0);
  yak(y30.x / g, 0, 1e-12);
  bagil(y30.y / g, 0.5);
  bagil(y30.z / g, 0.866);

  // Yunuslama 45°: (−0,707; 0; 0,707) g
  const u45 = duraganOzgulKuvvet(0, 45 * RAD);
  bagil(u45.x / g, -0.707);
  yak(u45.y / g, 0, 1e-12);
  bagil(u45.z / g, 0.707);

  // Yatış 30° ve yunuslama 20°: (−0,342; 0,470; 0,814) g
  const karisik = duraganOzgulKuvvet(30 * RAD, 20 * RAD);
  bagil(karisik.x / g, -0.342);
  bagil(karisik.y / g, 0.47);
  bagil(karisik.z / g, 0.814);

  // Ters işlev her açıyı geri verir
  const geri = egimBul(karisik);
  yak(geri.yatis, 30 * RAD, 1e-12);
  yak(geri.yunuslama, 20 * RAD, 1e-12);
});

test('ivme: gürültü bant genişliğiyle √B ölçeklenir ve dış rng ile çalışır', () => {
  const s100 = gurultuRms(100);
  const s400 = gurultuRms(400);
  bagil(s100, 1e-3 * IVME.g);
  bagil(s400 / s100, 2);

  const rng = ureticim(42);
  const n = 2000;
  let kareToplam = 0;
  for (let i = 0; i < n; i++) {
    const o = gurultuluOlcum({ x: 0, y: 0, z: 0 }, 100, rng);
    kareToplam += o.x * o.x;
  }
  const olculenRms = Math.sqrt(kareToplam / n);
  bagil(olculenRms, s100, 0.1);
});
