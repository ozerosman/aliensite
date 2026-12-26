import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../src/scripts/kubit/kubit-fizik.ts';

const yakin = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} ≠ ${b} (±${e})`);
const LOSSLESS = K.kayipsiz();
const OM = 15 * K.MHZ; // Ω/2π = 15 MHz

test('Rabi: sayısal Bloch çözümü kapalı formla uyuşur (üç ayar, üç faz)', () => {
  for (const [Dl, phi] of [[0, 0], [10 * K.MHZ, 0.7], [-25 * K.MHZ, 2.1]] as const) {
    for (const t of [0.005, 0.02, 0.033, 0.06]) {
      const r = K.ilerle([0, 0, 1], { Om: OM, phi, Dl }, LOSSLESS, t);
      yakin((1 - r[2]) / 2, K.rabiP1(OM, Dl, t), 1e-8, `Δ=${Dl} t=${t}`);
    }
  }
});

test('π ve π/2: ayar tam iken z = −1 ve z = 0; faz 90° ise dönüş y etrafında', () => {
  const pi = K.ilerle([0, 0, 1], { Om: OM, phi: 0, Dl: 0 }, LOSSLESS, K.darbeSuresi(Math.PI, OM));
  yakin(pi[2], -1, 1e-8); yakin(pi[0], 0, 1e-8);
  const yarim = K.ilerle([0, 0, 1], { Om: OM, phi: 0, Dl: 0 }, LOSSLESS, K.darbeSuresi(Math.PI / 2, OM));
  yakin(yarim[2], 0, 1e-8); yakin(yarim[1], -1, 1e-8); // x etrafında + dönüş z'yi −y'ye götürür
  const y90 = K.ilerle([0, 0, 1], { Om: OM, phi: Math.PI / 2, Dl: 0 }, LOSSLESS, K.darbeSuresi(Math.PI / 2, OM));
  yakin(y90[0], 1, 1e-8); yakin(y90[1], 0, 1e-8); // y etrafında + dönüş z'yi +x'e götürür
});

test('ayar kaçıklığı: en çok P(1) = Ω²/(Ω²+Δ²), periyot 2π/Ω_eff, eksen eğimi atan2(Ω, Δ)', () => {
  const Dl = 10 * K.MHZ, we = K.omEtkin(OM, Dl);
  yakin(K.rabiP1(OM, Dl, Math.PI / we), K.enCokP1(OM, Dl), 1e-12);
  yakin(K.rabiP1(OM, Dl, 2 * Math.PI / we), 0, 1e-12);
  yakin(K.enCokP1(OM, Dl), 225 / 325, 1e-12);
  yakin(K.eksenEgimi(OM, 0), Math.PI / 2, 1e-12);
  yakin(K.eksenEgimi(OM, 1e6 * OM), 0, 1e-5);
  assert.ok(K.enCokP1(OM, 100 * OM) < 1e-3, 'Δ ≫ Ω: ok neredeyse hiç dönmez');
  // ok tam ters dönmüyor: sayısal olarak da z en az 1 − 2·P_max
  let zmin = 1; let r: K.V3 = [0, 0, 1];
  for (let k = 0; k < 400; k++) { r = K.ilerle(r, { Om: OM, phi: 0.3, Dl }, LOSSLESS, 0.0005); zmin = Math.min(zmin, r[2]); }
  yakin(zmin, 1 - 2 * K.enCokP1(OM, Dl), 2e-3);
});

test('kayıpsız dönüş vektör uzunluğunu korur; Rodrigues dönüşü ile aynı sonucu verir', () => {
  const p = { Om: OM, phi: 0.7, Dl: 10 * K.MHZ }, t = 0.021;
  const a = K.ilerle([0.3, -0.4, Math.sqrt(1 - 0.25)], p, LOSSLESS, t), b = K.dondur([0.3, -0.4, Math.sqrt(1 - 0.25)], K.eksen(p), K.omEtkin(p.Om, p.Dl) * t);
  for (let i = 0; i < 3; i++) yakin(a[i], b[i], 1e-8);
  yakin(Math.hypot(...a), 1, 1e-9);
});

test('T1: z(t) = z_eq + (z0 − z_eq) e^(−t/T1); t = T1 iken ters durumdan 1 − 2/e', () => {
  const g = { T1: 100, T2: 200, zeq: 1 };
  const r = K.ilerle([0, 0, -1], { Om: 0, phi: 0, Dl: 0 }, g, 100);
  yakin(r[2], 1 - 2 / Math.E, 1e-9); yakin(r[2], K.z_T1(-1, 1, 100, 100), 1e-9);
  const r2 = K.ilerle([0, 0, -1], { Om: 0, phi: 0, Dl: 0 }, { T1: 100, T2: 200, zeq: 0.6 }, 300);
  yakin(r2[2], K.z_T1(-1, 0.6, 100, 300), 1e-9);
});

test('T2: yatay bileşen e^(−t/T2) ile söner, z korunur (T1 sonsuz)', () => {
  const g = { T1: Infinity, T2: 120, zeq: 1 };
  const r = K.ilerle([1, 0, 0], { Om: 0, phi: 0, Dl: 0 }, g, 120);
  yakin(r[0], Math.exp(-1), 1e-9);
  const q = K.ilerle([0, 0, 1], { Om: 0, phi: 0, Dl: 0 }, g, 500); yakin(q[2], 1, 1e-12);
});

test('T2 ≤ 2·T1: sınır, kısma ve saf faz süresi', () => {
  assert.ok(K.T2Gecerli(100, 200)); assert.ok(K.T2Gecerli(100, 120)); assert.ok(!K.T2Gecerli(100, 201));
  yakin(K.T2Kis(100, 500), 200, 1e-12); yakin(K.T2Kis(100, 120), 120, 1e-12);
  yakin(K.Tphi(100, 120), 300, 1e-9); // 1/120 − 1/200 = 1/300
  assert.equal(K.Tphi(100, 200), Infinity);
  // saf faz kaybı olmasa, yalnız T1 ile x,y bileşenleri e^(−t/2T1) ile söner
  const r = K.ilerle([1, 0, 0], { Om: 0, phi: 0, Dl: 0 }, { T1: 100, T2: 200, zeq: 1 }, 200);
  yakin(r[0], Math.exp(-1), 1e-9);
});

test('elipsoit: yarı çaplar e^(−t/T2), e^(−t/T1); merkez z_eq·(1 − e^(−t/T1)) kadar kuzeye kayar', () => {
  const e = K.elipsoit({ T1: 100, T2: 120, zeq: 1 }, 80);
  yakin(e.yatay, Math.exp(-80 / 120), 1e-12); yakin(e.dusey, Math.exp(-0.8), 1e-12); yakin(e.merkezZ, 1 - Math.exp(-0.8), 1e-12);
  yakin(e.merkezZ + e.dusey, 1, 1e-12); // kuzey kutbu yerinde kalır (z_eq = 1)
});

test('kuantil düğümleri: simetrik, ortalama 0, sapma ≈ 1; normalTers bilinen değerleri verir', () => {
  yakin(K.normalTers(0.5), 0, 1e-9); yakin(K.normalTers(0.975), 1.959964, 1e-5); yakin(K.normalTers(0.8413447), 1, 1e-5);
  const z = K.gaussDugumleri(200); yakin(z.reduce((a, b) => a + b, 0), 0, 1e-9);
  yakin(Math.sqrt(z.reduce((a, b) => a + b * b, 0) / z.length), 1, 0.01);
});

test('Ramsey zarfı ve Hahn yankısı: topluluk kapalı formla uyuşur; yankı T1 kaybını geri getirmez', () => {
  const sigma = 2 * Math.PI * 0.003, T2 = 120, N = 200; // σ/2π = 3 kHz
  const yarimPi = { Om: OM, phi: 0, Dl: 0 }, serbest = { Om: 0, phi: 0, Dl: 0 }, pi = { Om: OM, phi: 0, Dl: 0 };
  const tHalf = K.darbeSuresi(Math.PI / 2, OM), tPi = K.darbeSuresi(Math.PI, OM);
  // Ramsey: π/2 – 2τ – ; yatay uzunluk e^(−σ²t²/2) e^(−t/T2)
  const tau = 60, G = { T1: Infinity, T2, zeq: 1 };
  const A = K.toplulukKur(N, sigma);
  K.toplulukIlerle(A, yarimPi, G, tHalf); K.toplulukIlerle(A, serbest, G, 2 * tau);
  const a = K.ortalama(A); yakin(Math.hypot(a[0], a[1]), K.ramseyZarfi(sigma, T2, 2 * tau), 0.02, 'Ramsey');
  // Yankı: π/2 – τ – π – τ ; yalnız e^(−2τ/T2) kalır, N ne olursa olsun statik kısım geri gelir
  const B = K.toplulukKur(N, sigma);
  K.toplulukIlerle(B, yarimPi, G, tHalf); K.toplulukIlerle(B, serbest, G, tau); K.toplulukIlerle(B, pi, G, tPi); K.toplulukIlerle(B, serbest, G, tau);
  const b = K.ortalama(B); yakin(Math.hypot(b[0], b[1]), K.yankiZarfi(T2, tau), 0.03, 'yankı');
  assert.ok(Math.hypot(b[0], b[1]) > 3 * Math.hypot(a[0], a[1]), 'yankı Ramsey\'den çok daha uzun yaşar');
  // T1 kaybı: z yönündeki kayıp yankıyla geri gelmez. π darbesi z'yi çevirir ama T1 ile sönen enerji yerine konmaz.
  const T1 = 100, H1 = K.toplulukKur(1, 0, [0, 0, -1]), G1 = { T1, T2: 200, zeq: 1 };
  K.toplulukIlerle(H1, serbest, G1, 80);
  yakin(K.ortalama(H1)[2], K.z_T1(-1, 1, T1, 80), 1e-9);
  assert.ok(K.ortalama(H1)[2] > -1 + 0.5, 'enerji kaybı olmuş; hiçbir darbe bunu geri almaz');
});

test('T2* = √2/σ: Gauss zarfı e^(−1)', () => {
  const s = 0.0188; yakin(K.ramseyZarfi(s, Infinity, K.T2yildiz(s)), Math.exp(-1), 1e-12);
});

test('ölçüm: P(0) = (1+z)/2; N ölçümde hata √(p(1−p)/N); 1, 10, 100, 1000 tekrarda 1/√N ile daralır', () => {
  yakin(K.olasilik0(1), 1, 1e-12); yakin(K.olasilik0(-1), 0, 1e-12); yakin(K.olasilik0(0), 0.5, 1e-12);
  yakin(K.olasilik0Eksen([1, 0, 0], 0), 1, 1e-12);
  yakin(K.standartHata(0.5, 1000), 0.5 / Math.sqrt(1000), 1e-12);
  const h = K.TEKRARLAR.map((N) => K.standartHata(0.3, N));
  for (let i = 1; i < h.length; i++) yakin(h[i - 1] / h[i], Math.sqrt(10), 1e-9, 'her on kat tekrarda √10 kat daralır');
  // tohumlu örnekleme: 1000 tekrar 4σ içinde; aynı tohum aynı sonuç
  const p0 = K.olasilik0(0.4), a = K.ornekle0(p0, 1000, K.mulberry32(7)), b = K.ornekle0(p0, 1000, K.mulberry32(7));
  assert.equal(a, b); assert.ok(Math.abs(a / 1000 - p0) < 4 * K.standartHata(p0, 1000));
  // büyük örnekte ortalama hata yaklaşık kuramsal hata: 400 deneme
  const rng = K.mulberry32(11); let s2 = 0; for (let k = 0; k < 400; k++) { const e = K.ornekle0(0.5, 100, rng) / 100 - 0.5; s2 += e * e; }
  yakin(Math.sqrt(s2 / 400), K.standartHata(0.5, 100), 0.008);
  const t = K.tekrarSonuclari(0.5, K.mulberry32(3)); assert.deepEqual(t.map((x) => x.N), [1, 10, 100, 1000]); assert.ok(t[0].n0 === 0 || t[0].n0 === 1);
});

test('dönen çerçeve: ω_sürücü ile z etrafında dönen vektör; z korunur, uzunluk korunur; ayar kaçıksa çerçevede yavaşça kayar', () => {
  const w = 2 * Math.PI * 4960; // 4,96 GHz = 31 165 rad/µs
  const r0: K.V3 = [1, 0, 0], t = 0.00001; // 10 ns
  const lab = K.laboratuvarVektoru(r0, w, t);
  yakin(Math.hypot(lab[0], lab[1]), 1, 1e-12); yakin(lab[2], 0, 1e-12);
  yakin(Math.atan2(lab[1], lab[0]), ((w * t + Math.PI) % (2 * Math.PI)) - Math.PI, 1e-9);
  // dönen çerçevede Δ ile kayma: x vektörü z etrafında Δ·t döner
  const r = K.ilerle([1, 0, 0], { Om: 0, phi: 0, Dl: 10 * K.MHZ }, LOSSLESS, 0.01);
  yakin(Math.atan2(r[1], r[0]), 10 * K.MHZ * 0.01, 1e-8);
  yakin(K.yavaslatma(4.96e9, 0.5), 9.92e9, 1);
});

test('sıcaklık: hf/kT, z_eq = tanh(hf/2kT) = 1 − 2·p1, 20 mK / 4 K / 300 K', () => {
  const f = 4.96;
  yakin(K.hfPerK(f), 0.238, 0.002);
  yakin(K.hfKT(f, 0.02), 11.9, 0.1);
  yakin(K.zDenge(f, 0.02), 1 - 2 * K.p1Termal(f, 0.02), 1e-12);
  assert.ok(K.zDenge(f, 0.02) > 0.99998);
  yakin(K.zDenge(f, 4), 0.0297, 0.001); // 4 K: neredeyse yarı yarıya
  assert.ok(K.zDenge(f, 300) < 1e-3 && K.zDenge(f, 300) > 0);
  assert.ok(K.zDenge(f, 0.05) < K.zDenge(f, 0.02), 'ısındıkça denge noktası kutuptan ayrılır');
  yakin(K.etkinSicaklik(f, K.p1Termal(f, 0.035)), 0.035, 1e-9);
});
