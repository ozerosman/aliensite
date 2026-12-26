import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/scripts/elektronik/eyleyici-fizik.ts';

const yakin = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a / b - 1) <= e, `${m} ${a} ≠ ${b} (±%${e * 100})`);

// ---------------------------------------------------------------- Röle
test('röle: anma akımı 71,4 mA; çekme ve bırakma akımı datasheet yüzdeleri', () => {
  yakin(F.ROLE.Vanma / F.ROLE.R, 0.0714, 0.002);
  yakin(F.roleCekmeAkimi(), 0.75 * 0.0714, 0.003);
  yakin(F.roleBirakmaAkimi(), 0.1 * 0.0714, 0.003);
  assert.ok(F.roleL(1) > F.roleL(0), 'armatür kapanınca endüktans büyür (demir yol kapanıyor)');
});
test('röle: açılış RL yükselişi, çekme anı ve datasheet sınırları', () => {
  const s = F.roleDongu(5, 'diyot', 0.012, 0.03);
  // Armatür hareket etmeden önce akım i = (V/R)(1 − e^{−t/τ}), τ = La/R: çekme anı ln(1/(1 − 0,75)) τ'dur
  const tau = F.ROLE.La / F.ROLE.R, beklenen = -tau * Math.log(1 - F.ROLE.cekme);
  yakin(s.tCekme, beklenen, 0.01);
  const sure = F.roleSureleri(s);
  assert.ok(sure.calisma < 10e-3, `çalışma ${sure.calisma} s: datasheet en çok 10 ms`);
  assert.ok(sure.calisma > s.tCekme + 0.9 * F.ROLE.tMek, 'armatür yolu süre alır');
  assert.ok(F.roleSureleri(F.roleDongu(5, 'yok', 0.012, 0.03)).birakma < 5e-3, 'diyotsuz bırakma ≤ 5 ms');
  yakin(s.I0, 5 / 70, 0.03, 'anahtar açılırken akım V/R');
});
test('röle: armatür hareket ederken akımda çentik (λ = L·i neredeyse sabit, L büyüyor)', () => {
  const s = F.roleDongu(5, 'diyot', 0.012, 0.03);
  assert.ok(Number.isFinite(s.centikI));
  assert.ok(s.centikI < F.roleCekmeAkimi(), `çentik ${s.centikI} çekme akımının altına iniyor`);
  assert.ok(s.centikT > s.tCekme && s.centikT < s.tKapandi);
});
test('röle: gerilim çekme eşiğinin (%75) altında armatür çekmiyor, üstünde çekiyor', () => {
  assert.ok(Number.isNaN(F.roleDongu(3.5, 'diyot', 0.012, 0.02).tCekme));
  assert.ok(!Number.isNaN(F.roleDongu(4, 'diyot', 0.012, 0.02).tCekme));
});
test('röle: diyot bırakmayı geciktirir, Zener hızlandırır; kelepçe gerilimleri', () => {
  const b = (d: F.RoleDevre) => F.roleSureleri(F.roleDongu(5, d, 0.012, 0.03)).birakma;
  assert.ok(b('diyot') > 2 * b('yok'), 'diyotla bırakma birkaç kat uzar');
  assert.ok(b('zener') < b('diyot') && b('zener') > b('yok'));
  yakin(F.roleDugum('diyot', 5), 5.75, 1e-9);
  yakin(F.roleDugum('zener', 5), 17.75, 1e-9);
  assert.equal(F.roleDugum('yok', 5), 45, 'diyotsuz: düğüm transistörün kırılma gerilimine dayanır');
});
test('röle: diyotla akım L/R zaman sabitiyle, sabit Vf ile sıfıra iner (kapalı biçim)', () => {
  const s = F.roleDongu(5, 'diyot', 0.012, 0.03);
  // t0 = (L/R) ln(1 + I0 R / Vf), armatür açılırken L değişir; kapalı biçim üst sınırı verir (L = Lk)
  const I0 = s.I0, tUst = (F.ROLE.Lk / F.ROLE.R) * Math.log(1 + (I0 * F.ROLE.R) / F.ROLE.Vf);
  const sifir = s.t[s.i.findIndex((x, k) => s.t[k] > 0.012 && x === 0)] - 0.012;
  assert.ok(sifir > 0.3 * tUst && sifir <= tUst * 1.05, `sıfıra iniş ${sifir} ≤ ${tUst}`);
});
test('röle: enerji korunumu, depodaki ½ L I0² kelepçe ve bobin direncinde harcanıyor', () => {
  for (const d of ['yok', 'diyot', 'zener'] as const) {
    const s = F.roleDongu(5, d, 0.012, 0.03);
    assert.ok(s.Ekelepce < s.Edepo * 1.02, `${d}: kelepçeye giden enerji depodan büyük olamaz`);
    assert.ok(s.Ekelepce > s.Edepo * 0.1);
  }
  assert.ok(F.roleDongu(5, 'yok', 0.012, 0.03).Ekelepce > F.roleDongu(5, 'diyot', 0.012, 0.03).Ekelepce, 'diyotsuz: enerjinin çoğu kelepçede');
});
test('röle: kelepçe olmasaydı salınımın teorik tepesi binlerce volt', () => {
  assert.ok(F.roleTeorikTepe(5, F.ROLE.Lk, 0.0714, F.ROLE.Cp) > 1000);
  yakin(F.roleTeorikTepe(5, 0.1, 0.07, 1e-9), 5 + Math.sqrt(25 + (0.1 * 0.07 ** 2) / 1e-9), 1e-12);
});

// ---------------------------------------------------------------- DC motor
test('motor: datasheet noktalarını modelden geri çıkarıyorum', () => {
  const m = F.motorSabit();
  yakin(m.R, 1.5 / 2.2, 1e-9);
  assert.ok(Math.abs(m.kt - m.ke) < 1e-15, 'SI birimlerinde kt = ke');
  const d0 = F.motorDurgun(1.5, 0);
  yakin(F.rpmden(d0.w), 9100, 1e-9); yakin(d0.i, 0.2, 1e-9);
  // en verimli nokta: datasheet 6990 rpm, 0,66 A, 0,59 mN·m
  const dv = F.motorDurgun(1.5, 0.59e-3);
  yakin(F.rpmden(dv.w), 6990, 0.05, 'hız'); yakin(dv.i, 0.66, 0.1, 'akım');
  yakin(dv.Pcikis, 0.43, 0.06, 'çıkış gücü');
  // duruş torku: modelde 2,86, datasheet 2,55 mN·m
  yakin(dv.Tdurus, 2.55e-3, 0.15, 'duruş torku');
});
test('motor: yük arttıkça hız doğrusal düşer, akım doğrusal artar; duruşta akım V/R', () => {
  const a = F.motorDurgun(1.5, 0.5e-3), b = F.motorDurgun(1.5, 1e-3), c = F.motorDurgun(1.5, 1.5e-3);
  yakin(a.w - b.w, b.w - c.w, 1e-9); yakin(b.i - a.i, c.i - b.i, 1e-9);
  const d = F.motorDurgun(1.5, 5e-3);
  assert.ok(d.durdu); yakin(d.i, 2.2, 1e-9); assert.equal(d.w, 0);
  yakin(d.Pisi, 1.5 * 2.2, 1e-9, 'duruşta bütün güç sargıda ısı');
});
test('motor: verim ω ile geri-EMK ilişkisi; en büyük çıkış gücü duruş torkunun yarısında', () => {
  const m = F.motorSabit();
  const d = F.motorDurgun(2, 1e-3);
  yakin(d.emk, 2 - m.R * d.i, 1e-9);
  const T = F.motorDurgun(1.5, 0).Tdurus / 2, P = (t: number) => F.motorDurgun(1.5, t).Pcikis;
  assert.ok(P(T) > P(T * 0.8) && P(T) > P(T * 1.2));
});
test('motor: kalkış anında akım V/R, sonra geri-EMK akımı boşta değerine indiriyor', () => {
  const k0 = F.motorKalkis(1.5, 0, 1, 0), kS = F.motorKalkis(1.5, 0, 1, 1);
  yakin(k0.i, 2.2, 1e-9); yakin(kS.i, 0.2, 1e-3);
  yakin(k0.w + 1, 1, 1e-12);
  const k1 = F.motorKalkis(1.5, 0, 1, F.motorKalkis(1.5, 0, 1, 0).tau);
  yakin(k1.w / k1.wDeng, 1 - Math.exp(-1), 1e-9);
  assert.ok(F.motorKalkis(1.5, 0, 10, 0.05).w < F.motorKalkis(1.5, 0, 1, 0.05).w, 'atalet artınca kalkış yavaşlar');
});

// ---------------------------------------------------------------- Servo
test('servo: darbe genişliğinden açı (0,5 ms → 0°, 2,4 ms → 180°) ve ölü bant ≈ 1°', () => {
  yakin(F.darbedenAci(1.45e-3) + 1, 90 + 1, 1e-3);
  assert.equal(F.darbedenAci(0.5e-3), 0); assert.equal(F.darbedenAci(2.4e-3), 180); assert.equal(F.darbedenAci(5e-3), 180);
  yakin(F.acidanDarbe(F.darbedenAci(1.8e-3)), 1.8e-3, 1e-9);
  assert.ok(F.servoOluAci() > 0.5 && F.servoOluAci() < 1.5);
});
test('servo: tork ve hız gerilimle artar; 4,8 V için 1,8 kgf·cm ve 0,12 s/60°', () => {
  yakin(F.servoTork(4.8), 1.8 * F.KGFCM, 1e-9); yakin(F.servoTork(6), 2.4 * F.KGFCM, 1e-9);
  yakin((Math.PI / 3) / F.servoHiz(4.8), 0.12, 1e-9); yakin((Math.PI / 3) / F.servoHiz(6), 0.1, 1e-9);
});
test('servo: yüksüz basamak hız sınırıyla gidiyor, ölü banda oturuyor', () => {
  const s = F.servoBasamak(0, 90, 4.8, 0);
  assert.ok(Math.abs(s.son - 90) <= F.servoOluAci() + 0.1, `son ${s.son}`);
  const alt = (90 * Math.PI) / 180 / F.servoHiz(4.8); // hız sınırında en kısa süre
  assert.ok(s.tOturma > alt && s.tOturma < 2.5 * alt, `oturma ${s.tOturma}, alt sınır ${alt}`);
});
test('servo: yük altında kalıcı hata ≈ T_yük/(Kp·τ_duruş); duruş torkunu aşan yükte kol hedefe varamaz', () => {
  const T = 0.8 * F.KGFCM, s = F.servoBasamak(0, 90, 4.8, T, 1);
  const beklenen = (T / (F.SERVO.Kp * F.servoTork(4.8))) * (180 / Math.PI);
  yakin(s.hata, beklenen, 0.25);
  assert.ok(F.servoTutar(4.8, 1.7 * F.KGFCM) && !F.servoTutar(4.8, 2 * F.KGFCM));
  const y = F.servoBasamak(0, 90, 4.8, 2 * F.KGFCM, 1);
  assert.ok(y.yetmedi && y.son < 10);
  assert.ok(F.servoBasamak(0, 90, 6, 2 * F.KGFCM, 1).son > 80, '6 V\'ta tork 2,4 kgf·cm: aynı yükü tutar');
});

// ---------------------------------------------------------------- Buzzer
test('buzzer: rezonansta genlik 1, SPL 70 dB (1,5 V tepe); yarım ve çift frekansta düşüyor', () => {
  yakin(F.buzzerGenlik(4000), 1, 1e-12);
  yakin(F.buzzerSPL(4000, 1.5), 70, 1e-12);
  assert.ok(F.buzzerGenlik(2000) < 0.3 && F.buzzerGenlik(8000) < 0.3);
  yakin(F.buzzerSPL(4000, 3) - F.buzzerSPL(4000, 1.5) + 1, 6.02 + 1, 1e-3, 'gerilim ikiye katlanınca +6 dB');
  assert.ok(F.buzzerGenlik(3800) > F.buzzerGenlik(3000));
});
test('buzzer: Q büyüdükçe tepe keskinleşir; sığa gücü P = C V² f', () => {
  assert.ok(F.buzzerGenlik(3500, 20) < F.buzzerGenlik(3500, 4));
  yakin(F.buzzerGuc(5, 4000), 5.5e-9 * 25 * 4000, 1e-12);
  yakin(F.buzzerTepeAkim(5, 100), 0.05, 1e-12);
});

// ---------------------------------------------------------------- Hoparlör
test('hoparlör: Rms ve Qes datasheet ile uyuşuyor; rezonans Fs\'e ±%2 yakın', () => {
  yakin(F.hoparlorRms(), 0.297, 0.01);
  const qes = (F.HOPARLOR.Re / F.HOPARLOR.BL ** 2) * Math.sqrt(F.HOPARLOR.Mms / F.HOPARLOR.Cms);
  yakin(qes, F.HOPARLOR.Qes, 0.03);
  yakin(F.rezonansHz(), F.HOPARLOR.Fs, 0.02);
});
test('hoparlör: empedans rezonansta tepe yapıyor ≈ Re + BL²/Rms, yüksekte Re ve bobin endüktansı', () => {
  yakin(F.hoparlorZbuyukluk(F.rezonansHz()), F.HOPARLOR.Re + F.HOPARLOR.BL ** 2 / F.hoparlorRms(), 0.02);
  const alt = F.hoparlorZbuyukluk(40), ust = F.hoparlorZbuyukluk(10000);
  assert.ok(F.hoparlorZbuyukluk(275) > 2 * alt);
  yakin(ust, Math.hypot(F.HOPARLOR.Re, 2 * Math.PI * 10000 * F.HOPARLOR.Le), 0.02);
  assert.ok(alt > F.HOPARLOR.Re * 0.99 && alt < F.HOPARLOR.Re * 1.2);
});
test('hoparlör: kuvvet = BL·i; koni genliği rezonansın altında artıyor ve Xmax\'ı aşabiliyor', () => {
  const r = F.hoparlorYanit(100, 4);
  yakin(r.F, F.HOPARLOR.BL * r.i, 1e-12); yakin(r.v / (2 * Math.PI * 100), r.x, 1e-12);
  assert.ok(F.hoparlorYanit(100, 4).x > F.HOPARLOR.Xmax, '2,83 V etkin (≈ 1 W) 100 Hz\'de koni Xmax\'ı aşıyor');
  assert.ok(F.hoparlorYanit(1000, 4).x < F.HOPARLOR.Xmax / 10, '1 kHz\'de çok küçük');
});
test('hoparlör: güç gerçek kısımdan; DC\'de koni kayıyor ve bobin ısınıyor', () => {
  const Pr = F.hoparlorGuc(275, 2.83), Zr = F.hoparlorZ(275);
  yakin(Pr, (2.83 * 2.83 * Zr.re) / (Zr.re ** 2 + Zr.im ** 2), 1e-12);
  const d = F.hoparlorDC(2);
  yakin(d.i, 2 / 7.01, 1e-12); yakin(d.isi, 4 / 7.01, 1e-12);
  assert.ok(d.x > 0.3e-3 && d.x < 0.6e-3, 'statik kayma Xmax mertebesinde');
});
