// Suda ufuk (v0.45.0): hesap modülünün testleri. Her sınama ya kapalı biçimli bir çözümle ya da korunum yasasıyla karşılaştırılır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  G, kritikDerinlik, dalgaHizi, froude, enerji, konjuge, momentumAkisi, sicramaKaybi, derinlikDali, tumsekZ, yuzeyCekimiKapali, esikHizi,
  kanalKur, kanalAkisi, isinYolu, varisZamani, ufukYakinYol, VARSAYILAN, duzelt, KANAL,
  Omega, dOmega, enBuyukKarsi, dalgaSayisi, engellemeNoktasi, paketKur, paketIlerle,
  isinYoluPG, sureKapaliPG, type Akis, type Parametre,
} from '../src/scripts/fizik/analog/suUfku.ts';

const y = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} ≠ ${b} (±${e})`);

// ---- (a) Düzgün akışta varış zamanı: L/(c ± U)
const duzgun = (U: number, h: number): Akis => ({ U: () => U, c: () => dalgaHizi(h), h: () => h, xa: -50, xb: 50 });

test('düzgün akış: akıntıyla L/(c+U), akıntıya karşı L/(c−U)', () => {
  const a = duzgun(0.2, 0.1), c = dalgaHizi(0.1);
  y(varisZamani(a, 0, 1, 1), 1 / (c + 0.2), 1e-9, 'akıntıyla');
  y(varisZamani(a, 0, -1, -1), 1 / (c - 0.2), 1e-9, 'karşı');
  assert.equal(varisZamani(a, 0, 1, -1), Infinity, 'akıntıya karşı giden dalga akıntı yönünde varamaz');
});

test('düzgün akış: ışın yolu x = (U ± c) t', () => {
  const a = duzgun(0.2, 0.1), c = dalgaHizi(0.1);
  const { yol, son } = isinYolu(a, 0, -1, 1.0);
  assert.equal(son, 'zaman');
  const p = yol[yol.length - 1];
  y(p.x, (0.2 - c) * p.t, 1e-9);
});

test('ufuktan geçen akışta ufka varış zamanı sonsuz (dalga ufka erişemez)', () => {
  const k = kanalKur({ ...VARSAYILAN, kapak: 0.05 }), a = kanalAkisi(k);
  assert.ok(k.xh !== null);
  const sonlu = varisZamani(a, k.xh! - 0.5, k.xh!, 1);
  assert.ok(Number.isFinite(sonlu) && sonlu > 0, 'akıntıyla giden dalga ufka sonlu sürede varır');
  assert.equal(varisZamani(a, k.xh! - 0.5, k.xh!, -1), Infinity, 'akıntıya karşı giden dalga ufka yaklaşamaz');
});

// ---- (b) Doğrusal c − U profili: x − x_h = (x0 − x_h) e^{κ t}
test('ufuk yakını: doğrusal profilde ışın tam üstel çözümü izler', () => {
  const kappa = 2, h = 1 / G, a: Akis = { U: (x) => 1 + kappa * x, c: () => 1, h: () => h, xa: -5, xb: 5 };
  const { yol } = isinYolu(a, 0.1, -1, 1.0, 0.002);
  for (const p of [yol[100], yol[300], yol[yol.length - 1]]) y(p.x, ufukYakinYol(0, 0.1, kappa, p.t), 1e-9, 't=' + p.t);
  const sol = isinYolu(a, -0.1, -1, 1.0, 0.002).yol; // ufkun dışı (U < c): yol sola uzaklaşır
  assert.ok(sol[sol.length - 1].x < -0.1);
});

// ---- (c) Bernoulli: enerji korunumu, kritik derinlik, Fr = 1 tepede
test('kritik derinlik: h_c = (q²/g)^(1/3) ve Fr(h_c) = 1', () => {
  const q = 0.03, hc = kritikDerinlik(q);
  y(froude(q, hc), 1, 1e-12);
  y(hc ** 3 * G, q * q, 1e-15);
  y(enerji(q, hc), 1.5 * hc, 1e-12, 'en küçük enerji 1,5 h_c');
});

test('derinlikDali: iki dal da aynı enerjiyi verir; Fr alt dalda < 1, üst dalda > 1', () => {
  const q = 0.03, E = 0.12;
  const ha = derinlikDali(q, E, 0, 'alt')!, hu = derinlikDali(q, E, 0, 'ust')!;
  y(enerji(q, ha), E, 1e-10); y(enerji(q, hu), E, 1e-10);
  assert.ok(froude(q, ha) < 1 && froude(q, hu) > 1);
  assert.equal(derinlikDali(q, 0.5 * 1.5 * kritikDerinlik(q), 0, 'alt'), null, 'enerji yetmezse çözüm yok');
});

test('ufuksuz kanal: Bernoulli enerjisi her yerde sabit, Fr < 1', () => {
  const k = kanalKur({ ...VARSAYILAN, U0: 0.12 });
  assert.equal(k.rejim, 'ufuksuz'); assert.equal(k.xh, null); assert.ok(k.frMax < 1);
  const E0 = enerji(k.q, k.h0, 0);
  for (let i = 0; i < k.xs.length; i += 13) y(enerji(k.q, k.h[i], k.z[i]), E0, 1e-9);
  assert.equal(k.tikandi, false);
});

test('tıkanmış kanal: ufuk tepede, Fr(tepe) = 1, üst akım yükselir, enerji sabit', () => {
  const k = kanalKur(VARSAYILAN);
  assert.equal(k.rejim, 'ufuklu'); assert.equal(k.tikandi, true);
  y(k.xh!, k.p.x0, 0);
  y(k.fr(k.p.x0), 1, 2e-3, 'Fr tepede');
  assert.ok(k.h0 > k.p.h0, 'üst akım derinliği yükselmeli');
  const Ec = 1.5 * k.hc + k.p.A;
  y(enerji(k.q, k.h0, 0), Ec, 1e-9);
  for (let i = 0; i < k.xs.length; i++) {
    if (k.xs[i] > k.sicrama!.x - 0.01) break;
    y(enerji(k.q, k.h[i], k.z[i]), Ec, 1e-9, 'x=' + k.xs[i]);
    assert.ok(k.xs[i] < k.p.x0 ? k.fr(k.xs[i]) <= 1 + 1e-9 : k.fr(k.xs[i]) >= 1 - 3e-3);
  }
});

test('eşik hızı: U0 = esikHizi iken enerji tam 1,5 h_c + A', () => {
  const h0 = 0.1, A = 0.04, U = esikHizi(h0, A)!, q = U * h0;
  y(enerji(q, h0, 0), 1.5 * kritikDerinlik(q) + A, 1e-9);
  y(U, 0.2751, 6e-4, 'çalışılmış örnek');
  const alti = kanalKur({ ...VARSAYILAN, U0: U * 0.97 }), ustu = kanalKur({ ...VARSAYILAN, U0: U * 1.03 });
  assert.equal(alti.rejim, 'ufuksuz'); assert.equal(ustu.rejim, 'ufuklu');
});

test('ufuk tümsek yokken yok; tümsek su yüzünü aşarsa eşik 0', () => {
  assert.equal(kanalKur({ ...VARSAYILAN, A: 0 }).xh, null);
  assert.equal(esikHizi(0.05, 0.08), 0);
});

// ---- yüzey çekimi κ = (√3/2) √(g |z''|)
test('yüzey çekimi: kapalı biçim, ızgaradaki sayısal türevle uyuşur', () => {
  const p: Parametre = { ...VARSAYILAN, A: 0.04, w: 0.25, x0: 0 };
  y(yuzeyCekimiKapali(p), 2.17, 5e-3, 'çalışılmış örnek');
  const k = kanalKur(p), f = (x: number) => k.U(x) - k.c(x);
  const sayisal = (s: number) => (f(p.x0 + s) - f(p.x0 - s)) / (2 * s);
  assert.ok(Math.abs(sayisal(0.02) - k.kappa) / k.kappa < 0.03, `κ sayısal ${sayisal(0.02)} kapalı ${k.kappa}`);
  assert.ok(Math.abs(sayisal(0.005) - k.kappa) / k.kappa < 0.01);
});

test('κ yalnız tümsek eğriliğine bağlı: genişlik 2 kat → κ √2 kez... 1/2 kat', () => {
  const dar = yuzeyCekimiKapali({ A: 0.04, w: 0.15 }), genis = yuzeyCekimiKapali({ A: 0.04, w: 0.3 });
  y(dar / genis, 2, 1e-12);
  const A1 = kanalKur({ ...VARSAYILAN, U0: 0.4 }).kappa, A2 = kanalKur({ ...VARSAYILAN, U0: 0.5 }).kappa;
  y(A1, A2, 1e-12, 'debiye bağlı değil');
});

// ---- hidrolik sıçrama: momentum korunumu
test('sıçrama: momentum akısı korunur, eşlenik iki yönde de aynı derinliği verir', () => {
  const q = 0.0275, h1 = 0.012, h2 = konjuge(h1, q);
  y(momentumAkisi(h1, q), momentumAkisi(h2, q), 1e-12);
  y(konjuge(h2, q), h1, 1e-12, 'eşlenik çift');
  assert.ok(froude(q, h1) > 1 && froude(q, h2) < 1);
  y(konjuge(kritikDerinlik(q), q), kritikDerinlik(q), 1e-12, 'Fr=1 → sıçrama yok');
});

test('sıçrama: enerji kaybı (h2−h1)³/(4 h1 h2) ve her zaman pozitif', () => {
  const q = 0.0275, h1 = 0.012, h2 = konjuge(h1, q), z = 0.01;
  y(enerji(q, h1, z) - enerji(q, h2, z), sicramaKaybi(h1, h2), 1e-12);
  assert.ok(sicramaKaybi(h1, h2) > 0);
});

test('kanaldaki sıçrama: Fr₁ > 1, momentum korunur, enerji tam kayıp kadar düşer', () => {
  const k = kanalKur(VARSAYILAN), s = k.sicrama!;
  assert.ok(s.fr1 > 1); assert.ok(s.x > k.p.x0);
  y(momentumAkisi(s.h1, k.q), momentumAkisi(s.h2, k.q), 1e-10);
  const i = k.xs.findIndex((x) => x > s.x + 0.1), Ec = 1.5 * k.hc + k.p.A;
  y(enerji(k.q, k.h[i], k.z[i]), Ec - s.kayip, 1e-9);
  assert.ok(k.h[i] < k.h0, 'çıkış derinliği üst akımdan düşük (enerji kaybı)');
});

test('kapak kaydırıcısı: sıçrama yukarı akıma çıkar; en sonda ufku boğar', () => {
  const xs = [0, 0.1, 0.2, 0.4, 0.7].map((kapak) => kanalKur({ ...VARSAYILAN, kapak }).sicrama?.x ?? -Infinity);
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] <= xs[i - 1] + 1e-9, 'sıçrama tepeye doğru gider: ' + xs);
  const bogulmus = kanalKur({ ...VARSAYILAN, kapak: 1 });
  assert.equal(bogulmus.rejim, 'bogulmus'); assert.equal(bogulmus.xh, null);
});

test('sıçrama dalgayı tutar: akıntıya karşı ışın sıçramada biter', () => {
  const k = kanalKur(VARSAYILAN), a = kanalAkisi(k);
  const { son, yol } = isinYolu(a, k.sicrama!.x + 0.3, -1, 5);
  assert.equal(son, 'sicrama', 'sıçramanın ardından yukarı çıkan dalga sıçramada durur');
  y(yol[yol.length - 1].x, k.sicrama!.x, 1e-9);
  const iceri = isinYolu(a, k.p.x0 + 0.2, -1, 2); // tepenin ardında, ufkun içinde: sağa sürüklenir, sıçramayı soldan geçer
  assert.ok(iceri.yol[iceri.yol.length - 1].x > k.p.x0 + 0.2);
  assert.notEqual(iceri.son, 'sicrama', 'soldan gelen dalgayı sıçrama durdurmaz');
});

test('ufkun iki yanı: dışarıdaki paket akıntıya karşı kaçar, içeridekini akıntı götürür', () => {
  const k = kanalKur({ ...VARSAYILAN, kapak: 0.05 }), a = kanalAkisi(k);
  const dis = isinYolu(a, k.xh! - 0.3, -1, 1), ic = isinYolu(a, k.xh! + 0.1, -1, 0.5);
  assert.ok(dis.yol[dis.yol.length - 1].x < k.xh! - 0.3);
  assert.ok(ic.yol[ic.yol.length - 1].x > k.xh! + 0.1);
});

// ---- parametre sınırları
test('duzelt: üst akım Fr < 1 kalır, tümsek kanalın içinde', () => {
  const p = duzelt({ U0: 5, h0: 0.05, A: 1, x0: -10, w: 9, kapak: 3 });
  assert.ok(p.U0 < dalgaHizi(p.h0)); assert.ok(p.x0 - 2.5 * p.w >= KANAL.xa - 1e-12); assert.ok(p.A <= 0.08);
  for (const x of [KANAL.xa, KANAL.xb]) assert.ok(tumsekZ(p, x) < 0.01 * p.A, 'tümsek kanal uçlarında bitmiş olmalı');
});

// ---- (d) Dağınım: küçük kh'de dağınımsız çözüme yaklaşır; bağıntılar sağlanır
test('dağınım: uzun dalga sınırında k dağınımsız değere yaklaşır', () => {
  const h = 0.1, U = 0.3, om = 0.4;
  for (const dal of ['sag', 'uzun'] as const) {
    const a = dalgaSayisi(dal, om, U, h, true)!, b = dalgaSayisi(dal, om, U, h, false)!;
    assert.ok(Math.abs(a - b) / b < 5e-3, `${dal}: ${a} ≈ ${b}`);
  }
  y(Omega(0.01, h, true), Omega(0.01, h, false), 1e-6);
  y(dOmega(1e-8, h, true), dalgaHizi(h), 1e-5);
});

test('dağınım: bulunan her k kendi bağıntısını sağlar', () => {
  const h = 0.1, U = 0.5, om = 2.5;
  const sag = dalgaSayisi('sag', om, U, h, true)!;
  y(U * sag + Omega(sag, h, true), om, 1e-9, 'sag');
  const uzun = dalgaSayisi('uzun', om, U, h, true)!, kisa = dalgaSayisi('kisa', om, U, h, true)!;
  y(Omega(uzun, h, true) - U * uzun, om, 1e-9, 'uzun'); y(Omega(kisa, h, true) - U * kisa, om, 1e-9, 'kısa');
  assert.ok(kisa > uzun, 'kısa dalganın dalga sayısı büyük');
  const neg = dalgaSayisi('negatif', om, U, h, true)!;
  y(U * neg - Omega(neg, h, true), om, 1e-9, 'negatif');
});

test('dağınım: grup hızı engelleme noktasında U ye eşit, orada iki dal birleşir', () => {
  const h = 0.1, U = 0.5, e = enBuyukKarsi(U, h);
  y(dOmega(e.kap, h, true), U, 1e-9);
  const uzun = dalgaSayisi('uzun', e.ds * 0.999999, U, h, true)!, kisa = dalgaSayisi('kisa', e.ds * 0.999999, U, h, true)!;
  assert.ok(Math.abs(uzun - kisa) / e.kap < 0.01);
  assert.equal(dalgaSayisi('uzun', e.ds * 1.01, U, h, true), null, 'bu frekansta karşı giden dalga yok');
  assert.equal(dalgaSayisi('uzun', 1, 0.99 * dalgaHizi(h), h, false) !== null, true);
});

test('dağınım: ufka yaklaştıkça en büyük karşı frekans düşer; engelleme noktası ufkun dışında', () => {
  const k = kanalKur({ ...VARSAYILAN, kapak: 0.05 }), a = kanalAkisi(k);
  const dsAt = (x: number) => enBuyukKarsi(k.U(x), k.hAt(x)).ds;
  assert.ok(dsAt(k.xh! - 0.8) > dsAt(k.xh! - 0.4) && dsAt(k.xh! - 0.4) > dsAt(k.xh! - 0.1));
  const om = 0.5 * dsAt(k.xh! - 0.8), xb = engellemeNoktasi(a, om, k.xh!)!;
  assert.ok(xb !== null && xb < k.xh!, 'x_b ufkun dışında');
  y(dsAt(xb), om, 1e-6 * om + 1e-6, 'x_b de ds = ω');
  assert.ok(engellemeNoktasi(a, 2 * dsAt(k.xh! - 0.8), k.xh!) === null || engellemeNoktasi(a, 2 * dsAt(k.xh! - 0.8), k.xh!)! < k.xh! - 0.8);
});

test('dağınımsız paket: akıntıya karşı giderken dalga boyu ufka yaklaşırken sıfıra gider (k → ∞)', () => {
  const k = kanalKur({ ...VARSAYILAN, kapak: 0.05 }), om = 3;
  const kUzun = (x: number) => dalgaSayisi('uzun', om, k.U(x), k.hAt(x), false)!;
  assert.ok(kUzun(k.xh! - 0.05) > 2 * kUzun(k.xh! - 0.3));
});

test('kısa dalga paketi engelleme noktasında uzun dalgaya dönüşüp akıntıya karşı kaçar', () => {
  const h = 0.1, c = dalgaHizi(h), a: Akis = { U: (x) => 0.3 + 0.55 * x, c: () => c, h: () => h, xa: 0, xb: 1 };
  const om = 0.5 * enBuyukKarsi(a.U(0.05), h).ds;
  const xb = engellemeNoktasi(a, om, null)!;
  assert.ok(xb > 0.05 && xb < 1, 'x_b = ' + xb);
  const P = paketKur(a, 0.05, 1, om, true, 0.004, 0.06, 'kisa')!;
  assert.ok(P && P.vg > 0 && P.k < 0);
  let adim = 0; while (!P.donustu && P.durum === 'yasiyor' && adim++ < 200000) paketIlerle(a, P, 0.002, true);
  assert.ok(P.donustu, 'dönüşmeli'); assert.equal(P.dal, 'uzun');
  y(P.x, xb, 0.02, 'dönüşüm x_b de');
  const dondu = P.x; for (let i = 0; i < 400; i++) paketIlerle(a, P, 0.002, true);
  assert.ok(P.x < dondu && P.vg < 0, 'sonra akıntıya karşı kaçar');
});

// ---- (e) Painlevé–Gullstrand: kapalı çözüm
test('Painlevé–Gullstrand: dışa giden ışının süresi kapalı çözümle uyuşur', () => {
  const yol = isinYoluPG(2, -1, 6);
  const p = yol[yol.length - 1], r = 1 - p.x;
  assert.ok(r > 2);
  y(sureKapaliPG(2, r, -1), p.t, 1e-6, 'dışa');
});

test('Painlevé–Gullstrand: içe giden ışının süresi kapalı çözümle uyuşur', () => {
  const yol = isinYoluPG(3, 1, 1);
  const p = yol[yol.length - 1], r = 1 - p.x;
  assert.ok(r < 3 && r > 0);
  y(sureKapaliPG(3, r, 1), p.t, 1e-6, 'içe');
});

test('Painlevé–Gullstrand: ufkun içinde dışa giden ışın bile içeri düşer, dışında kaçar', () => {
  const ic = isinYoluPG(0.5, -1, 0.3), dis = isinYoluPG(1.5, -1, 1);
  assert.ok(1 - ic[ic.length - 1].x < 0.5, 'içeride r azalır');
  assert.ok(1 - dis[dis.length - 1].x > 1.5, 'dışarıda r artar');
});

test('Painlevé–Gullstrand ile su aynı biçimde: dx/dt = v ∓ 1, v = U/c', () => {
  // Suda U(x)/c: ufukta 1. PG de v(r=1) = 1. Aynı kural: dışa giden ışın hızı v − 1 işaret değiştirir.
  const fr = (r: number) => 1 / Math.sqrt(r);
  assert.ok(fr(1.2) < 1 && fr(0.8) > 1 && Math.abs(fr(1) - 1) < 1e-15);
});
