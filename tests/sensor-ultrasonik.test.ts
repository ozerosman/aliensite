import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ULTRASONIK,
  adim,
  darbeKonumu,
  gidisDonusSuresi,
  okunanMesafe,
  olc,
  sesHizi,
  yankiGucu,
} from '../src/scripts/elektronik/sensor/ultrasonik.ts';

const RAD = Math.PI / 180;
const bagil = (gercek: number, beklenen: number, tol = 0.005) =>
  assert.ok(Math.abs(gercek - beklenen) <= Math.abs(beklenen) * tol, `${gercek} ≠ ${beklenen} (tol ${tol})`);
const yak = (a: number, b: number, t: number) => assert.ok(Math.abs(a - b) <= t, `${a} ≠ ${b}`);

test('ultrasonik: 20 °C ses hızı 343,2 m/s, 1 m gidiş-dönüş 5,83 ms, 35 °C\'de 0,975 m okuma', () => {
  const t20 = 20 + ULTRASONIK.sifirC;
  const t35 = 35 + ULTRASONIK.sifirC;

  bagil(sesHizi(t20), 343.2);
  bagil(gidisDonusSuresi(1, t20), 5.83e-3);

  const sure35 = gidisDonusSuresi(1, t35);
  bagil(okunanMesafe(sure35, t20), 0.975);

  const olcum = olc(1, 0, t35, t20);
  assert.equal(olcum.yankiVar, true);
  assert.ok(olcum.okunan !== null);
  bagil(olcum.okunan, 0.975);
});

test('ultrasonik: eğik duvar yankı gücü 5° 0,735, 10° 0,292, 15° 0,0625 ve eşik altı yankı yok', () => {
  bagil(yankiGucu(5 * RAD), 0.735);
  bagil(yankiGucu(10 * RAD), 0.292);
  bagil(yankiGucu(15 * RAD), 0.0625);

  // 15° eşik (0,05) üstünde, 20° eşik altında -> yankı yok
  assert.equal(olc(1, 15 * RAD).yankiVar, true);
  const yok = olc(1, 20 * RAD);
  assert.equal(yok.yankiVar, false);
  assert.equal(yok.sure, null);
  assert.equal(yok.okunan, null);
  yak(yok.sapma, 40 * RAD, 1e-12);
});

test('ultrasonik: darbenin ve yankının t anındaki yeri ve adim ilerlemesi', () => {
  const t20 = 20 + ULTRASONIK.sifirC;
  const c = sesHizi(t20);
  const d = 1;
  const tDuvar = d / c;
  const tDonus = 2 * tDuvar;

  // Yarı yolda gidiş
  const gidis = darbeKonumu(0.5 * tDuvar, d, 0, t20);
  assert.equal(gidis.asama, 'gidis');
  yak(gidis.x, 0.5, 1e-12);
  yak(gidis.y, 0, 1e-12);

  // Duvara çarptığı an
  const duvar = darbeKonumu(tDuvar, d, 0, t20);
  assert.equal(duvar.asama, 'gidis');
  yak(duvar.x, 1, 1e-12);

  // Dik duvardan dönüş yarı yolda
  const yankiDik = darbeKonumu(1.5 * tDuvar, d, 0, t20);
  assert.equal(yankiDik.asama, 'yanki');
  yak(yankiDik.x, 0.5, 1e-12);
  yak(yankiDik.y, 0, 1e-12);

  // Eğik duvarda (10°) yankı 20° saparak döner
  const yankiEgik = darbeKonumu(1.5 * tDuvar, d, 10 * RAD, t20);
  assert.equal(yankiEgik.asama, 'yanki');
  yak(yankiEgik.x, 1 - 0.5 * Math.cos(20 * RAD), 1e-12);
  yak(yankiEgik.y, 0.5 * Math.sin(20 * RAD), 1e-12);

  // Dönüş sonrası: dik duvarda alındı, 20° duvarda yankı yok
  assert.equal(darbeKonumu(tDonus + 1e-4, d, 0, t20).asama, 'alindi');
  assert.equal(darbeKonumu(tDonus + 1e-4, d, 20 * RAD, t20).asama, 'yankiYok');

  // dt = 1/60 s ile tek adımda 1 m'lik darbe (5,83 ms < 16,67 ms) tamamlanmış olur
  const bas = darbeKonumu(0, d, 0, t20);
  const son = adim(bas, { mesafe: d, duvarAcisi: 0, sicaklik: t20 }, 1 / 60);
  assert.equal(son.asama, 'alindi');
  yak(son.x, 0, 1e-12);
});
