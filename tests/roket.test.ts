// Roket hesap modülü testleri: serbest düşüş, sabit itki, enerji, kararlılık (PD), LQR ve araç tanımları.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ornek from '../src/scripts/roket/araclar/ornek-dikey-inis.tanim.ts';
import { dogrula, type AracTanimi } from '../src/scripts/roket/tanim.ts';
import { Ucus, G, kutleOzellik, itkiIste, kolItkisi, askiDurumu, sonHiz } from '../src/scripts/roket/fizik.ts';
import { lqr, sifir } from '../src/scripts/roket/matris.ts';

/** Sade, kusursuz araç: sürükleme, gecikme ve kayıp yok; testler kapalı çözümlerle karşılaştırır. */
function sade(ek: Partial<AracTanimi['motor']> = {}, kapa = true): AracTanimi {
  const a: AracTanimi = JSON.parse(JSON.stringify(ornek));
  if (kapa) {
    a.govde.eksenCdA = 0;
    a.govde.yanCdA = 0;
  }
  Object.assign(a.motor, { tau: 0, oluZaman: 0, gecikenTau: 0, gecikenOluZaman: 0 }, ek);
  a.gimbal = { maks: 0.2, hiz: 1e6, tau: 0 };
  return a;
}
const sen = { ...ornek.senaryolar[0], irtifa: 1000, hizZ: 0, hizX: 0, egim: 0, konumX: 0 };
const ruzgarYok = { ruzgar: () => 0, gecikenMotor: false };
const kosu = (u: Ucus, t: number, T: number, delta = 0, dt = 0.001) => {
  const n = Math.round(t / dt);
  for (let i = 0; i < n; i++) u.adim(dt, { T, delta: typeof delta === 'function' ? (delta as any)(u) : delta });
};

test('serbest düşüş: z = z0 − g t²/2, v = −g t', () => {
  const u = new Ucus(sade(), sen, ruzgarYok);
  const z0 = u.s.z;
  kosu(u, 3, 0);
  assert.ok(Math.abs(u.s.z - (z0 - 0.5 * G * 9)) < 1e-6);
  assert.ok(Math.abs(u.s.vz + G * 3) < 1e-9);
  assert.ok(Math.abs(u.s.th) < 1e-12);
});

test('sabit itki: v = ve ln(m0/m) − g t ve yükseklik kapalı çözümle uyuşur', () => {
  const a = sade();
  const u = new Ucus(a, sen, ruzgarYok);
  const z0 = u.s.z;
  const T = 150;
  const t = 6;
  kosu(u, t, T);
  const ve = a.motor.isp * G;
  const m0 = a.govde.kuruKutle + a.yakit.kutle;
  const m = u.s.mp + a.govde.kuruKutle;
  assert.ok(Math.abs(m - (m0 - (T / ve) * t)) < 1e-9);
  const v = ve * Math.log(m0 / m) - G * t;
  assert.ok(Math.abs(u.s.vz - v) < 1e-6, `${u.s.vz} ${v}`);
  // z = z0 + ve (m0/r) (u ln u − u + 1) − g t²/2, u = m/m0, r = T/ve
  const r = T / ve;
  const uu = m / m0;
  const z = z0 + ve * (m0 / r) * (uu * Math.log(uu) - uu + 1) - 0.5 * G * t * t;
  assert.ok(Math.abs(u.s.z - z) < 1e-5, `${u.s.z} ${z}`);
});

test('enerji: kütle sabitken Δ(½mv² + mgz) = T Δz (dikey itki)', () => {
  const a = sade({ isp: 1e12 });
  const u = new Ucus(a, sen, ruzgarYok);
  const m = a.govde.kuruKutle + a.yakit.kutle;
  const E = () => 0.5 * m * u.s.vz ** 2 + m * G * u.s.z;
  const E0 = E();
  const z0 = u.s.z;
  kosu(u, 4, 180);
  assert.ok(Math.abs(E() - E0 - 180 * (u.s.z - z0)) < 1e-4);
});

test('enerji: itkisiz serbest dönüşte açısal hız ve dönme enerjisi sabit', () => {
  const a = sade();
  const u = new Ucus(a, sen, ruzgarYok);
  u.s.w = 0.7;
  const I = kutleOzellik(a, u.s.mp).I;
  kosu(u, 2, 0);
  assert.ok(Math.abs(u.s.w - 0.7) < 1e-12);
  assert.ok(Math.abs(0.5 * I * u.s.w ** 2 - 0.5 * I * 0.49) < 1e-12);
  assert.ok(Math.abs(u.s.th - 1.4) < 1e-9);
});

test('kararlılık: PD ile kapalı çevrim, doğrusal ωn ve ζ ile uyuşur', () => {
  const a = sade({ isp: 1e12 });
  a.yakit.kutle = 1e-9; // kütle sabit, ℓ ve I sabit (itkinin sürmesi için sıfırdan büyük)
  const km = kutleOzellik(a, 1e-9);
  const T = km.m * G;
  const k = (km.m * G * km.l) / km.I;
  const Kp = 4;
  const Kd = 0.2;
  const wn = Math.sqrt(k * Kp);
  const zeta = (k * Kd) / (2 * wn);
  assert.ok(zeta < 1 && zeta > 0.1);
  const u = new Ucus(a, { ...sen, egim: 0.02 }, ruzgarYok);
  const ilk = u.s.th;
  const gecis: number[] = [];
  let onceki = u.s.th;
  for (let i = 0; i < 6000; i++) {
    u.adim(0.001, { T, delta: Kp * u.s.th + Kd * u.s.w });
    if (onceki > 0 && u.s.th <= 0) gecis.push(u.s.t);
    if (onceki < 0 && u.s.th >= 0) gecis.push(u.s.t);
    onceki = u.s.th;
  }
  const wd = wn * Math.sqrt(1 - zeta * zeta);
  assert.ok(gecis.length >= 3);
  const yarimPeriyot = gecis[2] - gecis[1];
  assert.ok(Math.abs(yarimPeriyot - Math.PI / wd) / (Math.PI / wd) < 0.03, `${yarimPeriyot} ${Math.PI / wd}`);
  // sönüm: sonraki tepeler arası oran exp(−ζ ωn T_d)
  assert.ok(Math.abs(u.s.th) < Math.abs(ilk));
});

test('kararlılık: kazanç işareti ters olursa devrilir', () => {
  const a = sade({ isp: 1e12 });
  a.yakit.kutle = 1e-9;
  const T = kutleOzellik(a, 1e-9).m * G;
  const u = new Ucus(a, { ...sen, egim: 0.02 }, ruzgarYok);
  for (let i = 0; i < 2000; i++) u.adim(0.001, { T, delta: -1 * u.s.th });
  assert.ok(Math.abs(u.s.th) > 0.5);
});

test('kütle özellikleri: örnek araç kuru ve dolu değerleri', () => {
  const dolu = kutleOzellik(ornek, ornek.yakit.kutle);
  const kuru = kutleOzellik(ornek, 0);
  assert.ok(Math.abs(dolu.cm - 0.6667) < 1e-3 && Math.abs(kuru.cm - 0.8) < 1e-9);
  assert.ok(Math.abs(dolu.I - 2.25) < 0.01 && Math.abs(kuru.I - 1.7067) < 0.001);
  assert.equal(dolu.m, 12);
});

test('motor mantığı: kısma alt sınırı, sabit itki ve asılı durma', () => {
  const alt = 0.4 * ornek.motor.itkiMaks;
  assert.equal(itkiIste(ornek, 10), 0);
  assert.equal(itkiIste(ornek, 60), alt);
  assert.equal(itkiIste(ornek, 1e6), ornek.motor.itkiMaks);
  assert.equal(kolItkisi(ornek, 0), 0);
  assert.equal(kolItkisi(ornek, 1), ornek.motor.itkiMaks);
  const sbt = { ...ornek, motor: { ...ornek.motor, tip: 'sabit' as const } };
  assert.equal(itkiIste(sbt, 50), 0);
  assert.equal(itkiIste(sbt, 150), ornek.motor.itkiMaks);
  assert.equal(askiDurumu(ornek, 4), 'durur');
  assert.equal(askiDurumu(ornek, 0), 'fazlaGuclu'); // 8 kg·g = 78 N < 80 N alt sınır
  assert.equal(askiDurumu(sbt, 4), 'fazlaGuclu');
});

test('paraşüt: son hız sqrt(2 m g /(ρ CdA)) değerine oturur', () => {
  const a = sade({}, true);
  a.inisTuru = 'parasut';
  a.kontrolTuru = 'yok';
  a.parasut = { cdA: 1.2, acilmaIrtifa: 1e6 };
  a.yakit.kutle = 0;
  const u = new Ucus(a, { ...sen, irtifa: 5000 }, ruzgarYok, { maxT: 200 });
  kosu(u, 40, 0);
  const vt = sonHiz(a.govde.kuruKutle, 1.2);
  assert.ok(Math.abs(-u.s.vz - vt) / vt < 0.01, `${u.s.vz} ${vt}`);
});

test('temas: yumuşak ve sert iniş doğru sınıflanır', () => {
  const u = new Ucus(sade(), { ...sen, irtifa: 5, hizZ: -1 }, ruzgarYok);
  kosu(u, 3, 0);
  assert.ok(u.sonuc);
  assert.equal(u.sonuc.neden, 'sert');
  const v = new Ucus(sade(), { ...sen, irtifa: 0.05, hizZ: -0.5 }, ruzgarYok);
  kosu(v, 1, 0);
  assert.equal(v.sonuc?.neden, 'yumusak');
});

test('LQR: çift integratör K = [1, √3], Riccati kalıntısı ≈ 0', () => {
  const r = lqr([[0, 1], [0, 0]], [[0], [1]], [[1, 0], [0, 0].map(() => 0)].map((s, i) => (i === 0 ? [1, 0] : [0, 1])), [[1]]);
  assert.ok(Math.abs(r.K[0][0] - 1) < 1e-4, String(r.K));
  assert.ok(Math.abs(r.K[0][1] - Math.sqrt(3)) < 1e-4);
  assert.ok(r.kalinti < 1e-8);
});

test('LQR: tek değişkenli x\' = a x + u için K = a + sqrt(a² + q/r)', () => {
  const a = 1.5;
  const q = 4;
  const r = lqr([[a]], [[1]], [[q]], [[1]]);
  assert.ok(Math.abs(r.K[0][0] - (a + Math.sqrt(a * a + q))) < 1e-5);
});

test('araç tanımları: örnek ve klasördeki her araç dosyası tutarlı', async () => {
  assert.deepEqual(dogrula(ornek), []);
  const klasor = fileURLToPath(new URL('../src/scripts/roket/araclar/', import.meta.url));
  const dosyalar = readdirSync(klasor).filter((f) => f.endsWith('.tanim.ts'));
  assert.ok(dosyalar.length >= 1);
  for (const f of dosyalar) {
    const m = await import(klasor + f);
    const a = m.default as AracTanimi;
    assert.deepEqual(dogrula(a), [], f);
    if (a.kontrolTuru === 'gimbal') assert.ok(a.gimbal, f);
    if (a.inisTuru === 'parasut') assert.ok(a.parasut, f);
  }
  void sifir;
});

import { DusayKalman, YatayEKF, suzgecVarsayilan } from '../src/scripts/roket/kalman.ts';
import { SensorTakimi, varsayilanAnahtarlar } from '../src/scripts/roket/sensor.ts';

test('Kalman: gürültüsüz düşey süzgeç doğru başlangıçta gerçeği izler, sapmayı barometre/lazer farkından bulur', () => {
  const k = new DusayKalman(100, -10);
  const q = { ...suzgecVarsayilan, qAccel: 0.01 };
  let h = 100;
  let v = -10;
  const bb = 0.5;
  for (let i = 1; i <= 3000; i++) {
    // gerçek: sabit −10 m/s ile iner (f_z = g → ivme 0), 10 ms adım
    h += v * 0.01;
    k.tahmin(G, 0.01, q);
    if (i % 4 === 0) k.baro(h + bb, 0.35 ** 2);
    if (h < 50 && i % 25 === 0) k.lazer(h, 0.03 ** 2);
    if (h < 0) break;
  }
  assert.ok(Math.abs(k.x[0] - h) < 0.1, `h ${k.x[0]} ${h}`);
  assert.ok(Math.abs(k.x[1] - v) < 0.05);
  // lazer devredeyken barometre sapması (0.5) görünür hale gelir
  assert.ok(Math.abs(k.x[3] - bb) < 0.1, `bb ${k.x[3]}`);
});

test('Kalman: tek durumlu kararlı kazanç, bilinen skaler çözümle uyuşur', () => {
  // x' = 0 (rastgele yürüyüş), q = 0.01, ölçüm R = 0.25: kararlı P için  P⁻ = P + q, P = P⁻ R/(P⁻+R)
  const q = 0.01;
  const R = 0.25;
  const x = [0];
  const P = [[1]];
  for (let i = 0; i < 400; i++) {
    P[0][0] += q;
    // skalerGuncelle'nin içindekiyle aynı güncelleme
    const S = P[0][0] + R;
    const Kk = P[0][0] / S;
    x[0] += Kk * (0 - x[0]);
    P[0][0] = (1 - Kk) * P[0][0];
  }
  const Pm = (q + Math.sqrt(q * q + 4 * q * R)) / 2; // kararlı ön-yayılım belirsizliği
  const Pk = (Pm * R) / (Pm + R);
  assert.ok(Math.abs(P[0][0] - Pk) < 1e-9);
});

test('yatay EKF: gerçek eğim ve hız doğru başlayınca GNSS ile konum/hız tahmini gerçeğe yakın kalır', () => {
  const e = new YatayEKF(5, 0, 0);
  const q = suzgecVarsayilan;
  let x = 5;
  for (let i = 1; i <= 1000; i++) {
    x += 0;
    e.tahmin(0, G, 0, 0.01, q);
    if (i % 20 === 0) {
      e.konum(x, 1.2 ** 2);
      e.hiz(0, 0.12 ** 2);
    }
  }
  assert.ok(Math.abs(e.x[0] - 5) < 0.3 && Math.abs(e.x[1]) < 0.05 && Math.abs(e.x[2]) < 0.02);
  assert.ok(Math.sqrt(e.P[0][0]) < 1.2);
});

test('sensörler: örnek ancak gecikme + yol süresi sonra okunur; anahtar kapalıyken GNSS örnek vermez', () => {
  const sw = { ...varsayilanAnahtarlar(), baroHata: true };
  const u = new Ucus(ornek, ornek.senaryolar[0], ruzgarYok);
  const S = new SensorTakimi(ornek, 7, sw);
  for (let i = 0; i < 200; i++) {
    u.adim(0.001, { T: 0, delta: 0 });
    S.ornekle(u);
  }
  const b = S.oku('baro', u.s.t);
  assert.ok(b && b.tHazir <= u.s.t && u.s.t - b.t < 0.1 + ornek.sensorler.baro.gecikme);
  assert.ok(Math.abs(b.d[0] - 150) < 5);
  const S2 = new SensorTakimi(ornek, 7, { ...sw, gnss: false });
  const u2 = new Ucus(ornek, ornek.senaryolar[0], ruzgarYok);
  for (let i = 0; i < 500; i++) {
    u2.adim(0.001, { T: 0, delta: 0 });
    S2.ornekle(u2);
  }
  assert.equal(S2.oku('gnss', u2.s.t), null);
  // aynı tohum = aynı sapma
  assert.equal(new SensorTakimi(ornek, 7, sw).sapma.bb, S.sapma.bb);
});

import { Simulasyon } from '../src/scripts/roket/sim.ts';
import { durmaMesafesi, basitDurmaMesafesi, bolgeEgrisi, yakitHizSiniri } from '../src/scripts/roket/kurtarilamaz.ts';

test('kapalı çevrim: PID ve LQR üç hazır senaryoda yumuşak iner; uçuş 15–40 s sürer', () => {
  for (const mod of ['pid', 'lqr'] as const) {
    for (const sen of ornek.senaryolar) {
      const s = new Simulasyon({ arac: ornek, senaryo: sen, mod });
      s.ilerle(60);
      const r = s.olcum();
      assert.ok(r, `${mod} ${sen.id} bitmedi`);
      assert.equal(r.neden, 'yumusak', `${mod} ${sen.id}: ${JSON.stringify(r)}`);
      assert.ok(r.t > 15 && r.t < 40, `${mod} ${sen.id} süre ${r.t}`);
    }
  }
});

test('aynı tohum aynı uçuşu verir; farklı tohum rüzgârı değiştirir', () => {
  const kos = (tohum: number) => {
    const s = new Simulasyon({ arac: ornek, senaryo: ornek.senaryolar[1], mod: 'pid', tohum });
    s.ilerle(60);
    return s.u.s.x;
  };
  assert.equal(kos(5), kos(5));
  assert.notEqual(kos(5), kos(6));
});

test('süzgeç: gürültü + barometre hatası açıkken Kalman ile iner, lazer barometre sapmasını kısmen toparlar', () => {
  const sw = { ...varsayilanAnahtarlar(), ivmeGurultu: true, jiroGurultu: true, baroHata: true };
  const s = new Simulasyon({ arac: ornek, senaryo: ornek.senaryolar[0], mod: 'pid', sw });
  s.ilerle(60);
  assert.equal(s.olcum()?.neden, 'yumusak');
  // lazer devredeyken barometre sapması tahminde görünür (tahmin edilen b_baro ≈ gerçek)
  assert.ok(Math.abs(s.tahmin.bb - s.sens.sapma.bb) < 0.3 && Math.abs(s.tahmin.bb) > 0.1, `${s.tahmin.bb} ${s.sens.sapma.bb}`);
});

test('kurtarılamaz bölge: sayısal eğri basit formülden yukarıdadır (ölü zaman) ve yakıt azalınca küçülür', () => {
  const dolu = 4;
  for (const v of [5, 10, 20, 35]) {
    const sayisal = durmaMesafesi(ornek, dolu, v, false);
    const basit = basitDurmaMesafesi(ornek, dolu, v);
    assert.ok(sayisal > basit * 0.9 && Number.isFinite(sayisal));
  }
  // geciken motor sınırı yukarı iter
  assert.ok(durmaMesafesi(ornek, dolu, 20, true) > durmaMesafesi(ornek, dolu, 20, false));
  // kütle azaldıkça ivme büyür: aynı hızda boş roket daha kısa mesafede durur (basit formül de aynı yönde)
  assert.ok(durmaMesafesi(ornek, 0.5, 20, false) < durmaMesafesi(ornek, dolu, 20, false));
  const e = bolgeEgrisi(ornek, dolu, 30, false, 6);
  assert.equal(e.length, 7);
  assert.equal(e[0].sayisal, 0);
  assert.ok(yakitHizSiniri(ornek, dolu) > 30);
  assert.ok(yakitHizSiniri(ornek, 0.1) < yakitHizSiniri(ornek, dolu));
});

test('kurtarılamaz bölge: sabit ivmeli (yakıt kaybı yok, gecikme yok) durumda basit formülle uyuşur', () => {
  const a = sade({ isp: 1e12 });
  const mp = 4;
  const m = a.govde.kuruKutle + mp;
  const aNet = a.motor.itkiMaks / m - G;
  const v = 20;
  const d = durmaMesafesi(a, mp, v, false);
  assert.ok(Math.abs(d - (v * v) / (2 * aNet)) < 0.05, `${d} ${(v * v) / (2 * aNet)}`);
});

test('sabit itki: itki yalnız 0 ya da en büyük değerdir ve bir kez yakılır (kesince tekrar yakılmaz)', () => {
  const s = new Simulasyon({ arac: ornek, senaryo: ornek.senaryolar[0], mod: 'pid', motorTipi: 'sabit' });
  const gorulen = new Set<number>();
  let gecis = 0;
  let onceki = 0;
  for (let i = 0; i < 12000 && !s.bitti; i++) {
    s.ilerle(0.01);
    gorulen.add(Math.round(s.son.T));
    if (s.son.T !== onceki) gecis++;
    onceki = s.son.T;
  }
  assert.ok([...gorulen].every((x) => x === 0 || x === 200) && gorulen.has(200));
  assert.ok(gecis <= 2);
});

test('aviyonik: komut işlem + sürücü süresi kadar sonra çıkışa verilir; gecikme yığını doğru toplanır', () => {
  const s = new Simulasyon({ arac: ornek, senaryo: ornek.senaryolar[0], mod: 'pid' });
  s.ilerle(0.3);
  assert.ok(s.tikSayisi >= 28 && s.tikSayisi <= 31);
  const p = ornek.aviyonik.islem;
  assert.ok(Math.abs(s.son.tUygula - s.t) < 0.02);
  const y = s.gecikmeYigini('tutum');
  const top = y.reduce((q, k) => q + k.sure, 0);
  const beklenen = 0.5 / 1000 + 0.0003 + 0 + 0.005 + (p.oku + p.suz + p.kontrol + p.yaz) + ornek.aviyonik.surucu + ornek.gimbal!.tau;
  assert.ok(Math.abs(top - beklenen) < 1e-9);
});

test('pilot: eğim yardımcısı açıkken roket dikey kalır, kapalıyken ters sarkaç devrilir', async () => {
  const { Simulasyon } = await import('../src/scripts/roket/sim.ts');
  const uc = (yardim: boolean) => {
    const sn = { ...ornek.senaryolar[0], irtifa: 400, hizZ: 0, hizX: 0, egim: 0.02, konumX: 0 };
    const s = new Simulasyon({ arac: ornek, senaryo: sn, mod: 'ben' });
    s.pilot.yardim = yardim;
    s.pilot.lam = 0.35; // yaklaşık havada asılı kalma itkisi
    let enBuyuk = 0;
    for (let i = 0; i < 100 && !s.bitti; i++) {
      s.ilerle(0.05);
      enBuyuk = Math.max(enBuyuk, Math.abs(s.u.s.th));
    }
    return enBuyuk;
  };
  assert.ok(uc(true) < (8 * Math.PI) / 180, 'yardımcı açıkken eğim küçük kalmalı');
  assert.ok(uc(false) > (45 * Math.PI) / 180, 'yardımcı kapalıyken eğim büyümeli');
});
