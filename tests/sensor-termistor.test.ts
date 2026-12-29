import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TERMISTOR,
  adim,
  dengeSicakligi,
  direnc,
  kendiIsitmaGucu,
  sicaklik,
} from '../src/scripts/elektronik/sensor/termistor.ts';

const bagil = (gercek: number, beklenen: number, tol = 0.005) =>
  assert.ok(Math.abs(gercek - beklenen) <= Math.abs(beklenen) * tol, `${gercek} ≠ ${beklenen} (tol ${tol})`);
const yak = (a: number, b: number, t: number) => assert.ok(Math.abs(a - b) <= t, `${a} ≠ ${b}`);

test('termistor: 0 °C 33,6 kΩ, 25 °C 10 kΩ, 35 °C 6,51 kΩ, 100 °C 698 Ω ve ters işlev', () => {
  const c = (derece: number) => derece + TERMISTOR.sifirC;
  bagil(direnc(c(0)), 33.6e3);
  yak(direnc(c(25)), 10e3, 1e-9);
  bagil(direnc(c(35)), 6.51e3);
  bagil(direnc(c(100)), 698);

  // Ters işlev her sıcaklığı geri verir
  for (const derece of [0, 25, 35, 100]) {
    yak(sicaklik(direnc(c(derece))), c(derece), 1e-10);
  }
});

test('termistor: akımsız ısınma birinci dereceden τ = 8 s ile izler', () => {
  const tBas = 25 + TERMISTOR.sifirC;
  const tOrt = 75 + TERMISTOR.sifirC;
  let d = { sicaklik: tBas, direnc: direnc(tBas), guc: 0 };
  const dt = 1 / 60;
  // 8 s = 480 kare -> 1 - 1/e kadar yükselir
  for (let i = 0; i < 8 * 60; i++) {
    d = adim(d, { ortam: tOrt, akim: 0 }, dt);
  }
  const beklenen = tBas + (tOrt - tBas) * (1 - Math.exp(-1));
  yak(d.sicaklik, beklenen, 1e-9);
});

test('termistor: ölçüm akımının kendi ısıtması dengede δ·ΔT = I²R(T) koşulunu sağlar', () => {
  const tOrt = 25 + TERMISTOR.sifirC;
  const akim = 1e-3; // 1 mA -> 25 °C'de 10 mW başlangıç gücü, önemli kendi ısıtma
  const tDenge = dengeSicakligi(tOrt, akim);

  // Denge koşulu: ısı kaybı == elektrik gücü
  const pElektrik = kendiIsitmaGucu(tDenge, akim);
  const pKayip = TERMISTOR.yayma * (tDenge - tOrt);
  yak(pElektrik, pKayip, 1e-12);
  // NTC direnci ısındıkça düştüğü için sıcaklık artışı saf 10 mW / 2 mW/K = 5 K'den küçüktür
  assert.ok(tDenge > tOrt + 3 && tDenge < tOrt + 5);

  // Zaman adımı (dt = 1/60 s) ile 120 s (15τ) sonunda aynı dengeye oturur
  let d = { sicaklik: tOrt, direnc: direnc(tOrt), guc: 0 };
  const dt = 1 / 60;
  for (let i = 0; i < 120 * 60; i++) {
    d = adim(d, { ortam: tOrt, akim }, dt);
  }
  yak(d.sicaklik, tDenge, 1e-5);
  yak(d.guc, TERMISTOR.yayma * (d.sicaklik - tOrt), 1e-7);
});
