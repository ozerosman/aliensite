import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/scripts/elektronik/bobin-fizik.ts';
import { rk4 } from '../src/scripts/sim/ode.ts';

const yakin = (a: number, b: number, e: number, m?: string) => assert.ok(Math.abs(a / b - 1) <= e, `${m ?? ''} ${a} ≠ ${b}`);
const topla = (n: number, a: number, b: number, f: (x: number) => number) => { // orta nokta
  const h = (b - a) / n; let s = 0; for (let k = 0; k < n; k++) s += f(a + (k + 0.5) * h); return s * h;
};
// Sayfada geçen temsilî çekirdekler
const SMD = F.cekirdekKur({ N: 15, Ae: 9e-6, le: 6e-3, mui: 40, Bs: 0.35 });
const TOROID = F.cekirdekKur({ N: 40, Ae: 2e-5, le: 2 * Math.PI * 0.012, mui: 2000, Bs: 0.4 });
const EI = F.cekirdekKur({ N: 500, Ae: 4e-4, le: 0.2, mui: 4000, Bs: 1.5 });

test('solenoit: L = μ0 N² A / l; çekirdek μr ile orantılı büyür', () => {
  const A = Math.PI * 0.005 ** 2, L = F.solenoitL(40, A, 0.02);
  yakin(L, 4e-7 * Math.PI * 1600 * A / 0.02, 1e-12);
  assert.ok(L > 5e-6 && L < 15e-6, 'hava çekirdekli: µH mertebesinde');
  yakin(F.solenoitL(40, A, 0.02, 100) / L, 100, 1e-12);
  yakin(F.solenoitL(80, A, 0.02) / L, 4, 1e-12); // sarım ikiye katlanınca endüktans dört katına
});

test('çubuk: demanyetizasyon küre için 1/3, uzadıkça (ln 2m − 1)/m²; μ_etkin malzemenin μr\'sinden çok küçük', () => {
  yakin(F.demanyetizasyon(1), 1 / 3, 1e-9);
  const m = 200; yakin(F.demanyetizasyon(m), (Math.log(2 * m) - 1) / (m * m), 0.03);
  assert.ok(F.demanyetizasyon(10) < F.demanyetizasyon(3), 'uzadıkça azalır');
  const mu = F.cubukMuEtkin(800, 50 / 8);
  assert.ok(mu > 10 && mu < 80, `μ_etkin = ${mu}`);
  assert.ok(F.cubukMuEtkin(1e6, 6.25) < 1 / F.demanyetizasyon(6.25) + 1, 'μr → ∞ iken sınır 1/D');
  yakin(F.cubukMuEtkin(1, 6), 1, 1e-12);
});

test('toroid: B = μ0 μr N I / 2πr ve L = N Φ / I = μ0 μr N² A / 2πR (iki yoldan aynı sayı)', () => {
  const R = 0.012, A = 2e-5, N = 40, I = 0.1, mur = 2000;
  const Phi = F.toroidB(N, I, mur, R) * A; // dar kesit: ortalama yarıçapta B
  yakin((N * Phi) / I, TOROID.L0, 1e-12);
  yakin(TOROID.L0, F.solenoitL(N, A, 2 * Math.PI * R, mur), 1e-12);
  assert.ok(TOROID.L0 > 0.5e-3 && TOROID.L0 < 3e-3, 'mH mertebesi');
});

test('doyma modeli: küçük akımda L = L0, i = Isat\'ta L_d = L0/cosh², çok büyük akımda 0\'a gider', () => {
  const c = SMD;
  yakin(F.Ld(c, 1e-9 * c.Isat), c.L0, 1e-9);
  yakin(F.Ld(c, c.Isat), c.L0 / Math.cosh(1) ** 2, 1e-12);
  assert.ok(F.Ld(c, 6 * c.Isat) < 1e-4 * c.L0);
  assert.ok(F.Lkiris(c, c.Isat) > F.Ld(c, c.Isat), 'kiriş endüktansı diferansiyelden yavaş düşer');
  yakin(F.Lkiris(c, 0), c.L0, 1e-12);
  assert.equal(F.bOran(c, 0), 0);
  yakin(F.bOran(c, c.Isat), Math.tanh(1), 1e-12);
  assert.ok(F.bOran(c, 5 * c.Isat) > 0.999);
});

test('doyma: λ = ∫ L_d di, E = ∫ i dλ, E → ½ L0 i² (küçük i) ve E < ½ L0 i² (doymada)', () => {
  for (const c of [SMD, TOROID, EI]) {
    for (const k of [0.3, 1, 2.5]) {
      const i = k * c.Isat;
      yakin(topla(4000, 0, i, (x) => F.Ld(c, x)), F.aki(c, i), 1e-6, 'λ');
      // E = ∫ i dλ = ∫ i L_d di
      yakin(topla(4000, 0, i, (x) => x * F.Ld(c, x)), F.enerji(c, i), 1e-6, 'E');
    }
    const kucuk = 1e-3 * c.Isat;
    yakin(F.enerji(c, kucuk), 0.5 * c.L0 * kucuk * kucuk, 1e-5);
    assert.ok(F.enerji(c, 2 * c.Isat) < 0.5 * c.L0 * (2 * c.Isat) ** 2);
    assert.ok(F.enerji(c, 40 * c.Isat) > 0 && Number.isFinite(F.enerji(c, 40 * c.Isat)), 'büyük akımda taşma yok');
  }
});

test('hava çekirdek doymaz: λ = L0 i, L_d = L0, E = ½ L0 i²', () => {
  const hava = F.cekirdekKur({ N: 40, Ae: Math.PI * 25e-6, le: 0.02, mui: 1, Bs: Infinity });
  assert.equal(hava.Isat, Infinity);
  for (const i of [0.1, 1, 50]) {
    yakin(F.aki(hava, i), hava.L0 * i, 1e-12);
    yakin(F.Ld(hava, i), hava.L0, 1e-12);
    yakin(F.enerji(hava, i), 0.5 * hava.L0 * i * i, 1e-12);
  }
});

test('V = L di/dt: sabit gerilimde doğrusal akım düz çizgi, doyan çekirdekte akım kıvrılır ve λs\'te patlar', () => {
  const c = SMD, V = 5, h = 1e-9;
  const tS = F.doymaSuresi(c, V);
  yakin(tS, c.lamS / V, 1e-12);
  // diferansiyel endüktans üzerinden: V = L_d(i) di/dt
  for (const k of [0.1, 0.4, 0.8]) {
    const t = k * tS, i = F.sabitGerilimAkim(c, V, t), di = (F.sabitGerilimAkim(c, V, t + h) - F.sabitGerilimAkim(c, V, t - h)) / (2 * h);
    yakin(F.Ld(c, i) * di, V, 1e-4, `V = L_d di/dt, t = ${k} t_sat`);
  }
  assert.equal(F.sabitGerilimAkim(c, V, 1.01 * tS), Infinity);
  // küçük t'de doğrusal modelle aynı
  yakin(F.sabitGerilimAkim(c, V, 1e-3 * tS), (V * 1e-3 * tS) / c.L0, 1e-5);
  assert.ok(F.sabitGerilimAkim(c, V, 0.9 * tS) > (V * 0.9 * tS) / c.L0, 'doyan çekirdekte akım doğrusalın üstünde');
});

test('akımı kesmek: yük yok → tepe Vs + √(Vs² + I0² L/Cp), enerji korunur', () => {
  const a: F.KesmeAyar = { L: 0.1, R: 50, Vs: 12, Cp: 10e-9, Vf: 0.7, Rd: 0.1 };
  yakin(F.kararliAkim(a), 0.24, 1e-12);
  const tepe = F.kesmeTepesi(a);
  assert.ok(tepe > 700 && tepe < 850, `tepe ${tepe}`);
  const T = F.kesmePeriyodu(a), iz = F.kesmeKorumasiz(a, 1.5 * T, 6000);
  yakin(iz.tepe, tepe, 0.02, 'RK4 tepesi');
  assert.ok(iz.tepe <= tepe, 'formül, direncin sönümünü saymadığı için üst sınırdır');
  // tepede akım ≈ 0: tüm enerji sığada
  const k = iz.v.indexOf(iz.tepe);
  assert.ok(Math.abs(iz.i[k]) < 0.02 * F.kararliAkim(a));
  // enerji: ½ L i² + ½ Cp (v − Vs)² sabit (R küçük) → R=0 ile tam
  const sifir = { ...a, R: 1e-9, Vs: 12 };
  const iz0 = F.kesmeKorumasiz(sifir, 1.2 * F.kesmePeriyodu(sifir), 4000);
  const E = (j: number) => 0.5 * a.L * iz0.i[j] ** 2 + 0.5 * a.Cp * (iz0.v[j] - a.Vs) ** 2;
  const E0 = E(0);
  for (const j of [500, 1200, 3000]) yakin(E(j), E0, 2e-3);
  yakin(iz0.tepe, F.kesmeTepesi(sifir), 2e-3);
});

test('koruma diyotu: düğüm Vs + Vf\'de kalır, akım L/(R+Rd) ile söner, depolanan enerji diyotta ve dirençte ısıya döner', () => {
  const a: F.KesmeAyar = { L: 0.1, R: 50, Vs: 12, Cp: 10e-9, Vf: 0.7, Rd: 0.1 };
  const I0 = F.kararliAkim(a), tS = F.diyotSonum(a);
  const iz = F.kesmeDiyotlu(a, 1.5 * tS, 6000);
  assert.ok(iz.tepe < a.Vs + a.Vf + a.Rd * I0 + 1e-9 && iz.tepe < 14, `tepe ${iz.tepe}`);
  yakin(iz.i[0], I0, 1e-12);
  assert.equal(iz.i[iz.i.length - 1], 0);
  // akım sıfıra tS'de iner
  const kk = iz.t.findIndex((t) => t >= tS);
  assert.ok(iz.i[kk] < 1e-3 * I0 || kk === iz.t.length - 1 || iz.i[kk - 1] < 0.02 * I0);
  // ısı = ½ L I0²
  let isi = 0;
  for (let k = 1; k < iz.t.length; k++) {
    const dt = iz.t[k] - iz.t[k - 1], p = (j: number) => (a.R + a.Rd) * iz.i[j] ** 2 + a.Vf * iz.i[j];
    isi += 0.5 * (p(k) + p(k - 1)) * dt;
  }
  yakin(isi, 0.5 * a.L * I0 * I0, 2e-3, 'ısı');
  // korumasız tepeden yüzlerce kat düşük
  assert.ok(F.kesmeTepesi(a) / iz.tepe > 40);
});

test('trafo: V2/V1 = N2/N1 ve P1 = P2; birincil akım = mıknatıslanma + (N2/N1)·ikincil', () => {
  const p: F.TrafoAyar = { c: EI, N1: 500, N2: 125, V1: 24, f: 50, Rload: 20, Idc: 0 };
  const T = 1 / p.f;
  let P1 = 0, P2 = 0, n = 2000;
  for (let k = 0; k < n; k++) {
    const s = F.trafoDurum(p, (k + 0.5) * T / n);
    yakin(s.v2 / s.v1, 0.25, 1e-9);
    assert.ok(Math.abs(s.i1 - (s.im + 0.25 * s.i2)) < 1e-12);
    P1 += s.v1 * s.i1; P2 += s.v2 * s.i2;
  }
  yakin(P1 / P2, 1, 1e-3, 'güç dengesi');
  yakin(P2 / n, (24 / Math.SQRT2) ** 2 * 0.0625 / 20, 1e-3, 'yük gücü = V2rms² / R');
  // λ tepe = V1/ω
  const tepe = Math.max(...Array.from({ length: 400 }, (_, k) => Math.abs(F.trafoDurum(p, (k / 400) * T).lam)));
  yakin(tepe, 24 / (2 * Math.PI * 50), 1e-3);
  yakin(F.trafoDoymaGerilimi(p), 2 * Math.PI * 50 * EI.lamS, 1e-12);
});

test('trafo: doğru akım ofseti akıyı bir yöne kaydırır, mıknatıslanma akımı sivrilir, ikincil gerilim değişmez', () => {
  const taban: F.TrafoAyar = { c: EI, N1: 500, N2: 125, V1: 60, f: 50, Rload: 1e9, Idc: 0 };
  const kay = { ...taban, Idc: 0.6 * EI.Isat };
  const tepeIm = (p: F.TrafoAyar) => Math.max(...Array.from({ length: 400 }, (_, k) => Math.abs(F.trafoDurum(p, k / 400 / p.f).im)));
  assert.ok(tepeIm(kay) > 3 * tepeIm(taban), 'ofset akımı büyütür');
  const ort = (p: F.TrafoAyar) => Array.from({ length: 400 }, (_, k) => F.trafoDurum(p, k / 400 / p.f).lam).reduce((s, x) => s + x, 0) / 400;
  assert.ok(Math.abs(ort(taban)) < 1e-9 && ort(kay) > 0.4 * EI.lamS * Math.tanh(0.6) * 0.9);
  for (const k of [40, 90, 210]) yakin(F.trafoDurum(kay, k / 400 / 50).v2, F.trafoDurum(taban, k / 400 / 50).v2, 1e-9);
  // yeterince büyük gerilim ve ofsetle akı sınırda kıstırılır, sonlu kalır
  const asiri = { ...taban, V1: 5 * F.trafoDoymaGerilimi(taban) };
  for (let k = 0; k < 200; k++) assert.ok(Number.isFinite(F.trafoDurum(asiri, k / 200 / 50).i1));
});

test('LC ile yaylı kütle: x = γ q, v = γ i; aynı faz, aynı frekans, aynı enerji', () => {
  const lc: F.LcAyar = { L: 47e-3, C: 220e-6, R: 2 };
  const gamma = 0.04 / 1e-3; // 1 mC ↔ 4 cm
  const y = F.yayEsle(lc, gamma);
  yakin(Math.sqrt(y.k / y.m), F.lcOmega(lc), 1e-12);
  yakin(y.b / y.m, lc.R / lc.L, 1e-12); // sönüm oranı aynı
  let s = [1e-3, 0], z = [gamma * 1e-3, 0];
  const h = 1e-4, fL = F.lcTurev(lc), fY = F.yayTurev(y);
  let t = 0, enb = 0;
  for (let k = 0; k < 8000; k++) {
    s = rk4(fL, t, s, h); z = rk4(fY, t, z, h); t += h;
    assert.ok(Math.abs(z[0] - gamma * s[0]) <= 1e-9 * gamma * 1e-3 + 1e-12, 'x = γ q');
    assert.ok(Math.abs(z[1] - gamma * s[1]) <= 1e-8 * Math.max(1, Math.abs(gamma * s[1])), 'v = γ i');
    const eLc = 0.5 * s[0] ** 2 / lc.C + 0.5 * lc.L * s[1] ** 2, eYay = 0.5 * y.k * z[0] ** 2 + 0.5 * y.m * z[1] ** 2;
    enb = Math.max(enb, Math.abs(eLc - eYay) / (eLc + 1e-30));
  }
  assert.ok(enb < 1e-7, `enerji farkı ${enb}`);
  assert.ok(F.lcOmegaSonumlu(lc) < F.lcOmega(lc));
  assert.equal(F.lcOmegaSonumlu({ L: 1e-3, C: 1e-6, R: 500 }), 0);
});

test('biçimleyiciler: Türkçe ondalık, birim ekleri', () => {
  assert.equal(F.henryYaz(4.7e-6), '4,7 µH');
  assert.equal(F.akimYaz(0.24), '240 mA');
  assert.equal(F.voltYaz(765), '765 V');
});

test('ORNEK değerleri sayfada yazılanlarla tutuyor', () => {
  const yakin = (a: number, b: number, g: number) => assert.ok(Math.abs(a - b) <= g * Math.abs(b), `${a} ≉ ${b}`);
  yakin(F.havaCekirdek().L0, 7.9e-6, 0.02);
  yakin(F.cubukCekirdek(true).L0, 235e-6, 0.02);
  yakin(F.cubukCekirdek(false).L0, 9.47e-6, 0.02);
  yakin(F.cubukCekirdek(true).L0 / F.cubukCekirdek(false).L0, 24.8, 0.02);
  yakin(F.toroidCekirdek().L0, 2.68e-3, 0.02);
  yakin(F.toroidCekirdek().Isat, 0.3, 0.05);
  yakin(F.smdCekirdek().L0, 11e-6, 0.03);
  yakin(F.trafoCekirdek().L0, 2.51, 0.02);
  yakin(F.trafoCekirdek().lamS, 0.3, 0.01);
  yakin(F.trafoDoymaGerilimi({ c: F.trafoCekirdek(), N1: 500, N2: 125, V1: 1, f: 50, Rload: 1, Idc: 0 }), 94, 0.02);
});

test('sayfadaki yüzdeler: Ld(Isat) ve Ld(2 Isat)', () => {
  const c = F.toroidCekirdek();
  assert.ok(Math.abs(F.Ld(c, c.Isat) / c.L0 - 0.42) < 0.005);
  assert.ok(Math.abs(F.Ld(c, 2 * c.Isat) / c.L0 - 0.0707) < 0.001);
});

// ---- Tanım ve model uyumu (v0.34.1)
import { BOBIN_AILESI } from '../src/scripts/elektronik/bobin.tanim.ts';
import { AILE_MODELLERI } from '../src/scripts/elektronik/bobin.aile.ts';

const bos = new Proxy(() => bos, { get: (_t, p) => (p === 'canvas' ? {} : bos), apply: () => bos }) as any;
(globalThis as any).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => bos }) };

test('bobin ailesi: her tanımın modeli kuruluyor, parçalar var, HUD ve eğriler sonlu', () => {
  assert.equal(BOBIN_AILESI.length, 5);
  for (const t of BOBIN_AILESI) {
    const sec: Record<string, string> = {};
    for (const s of t.secenekler ?? []) sec[s.id] = s.varsayilan;
    for (const k of t.kaydiricilar ?? []) sec[k.id] = String(k.varsayilan);
    const m = AILE_MODELLERI[t.id](t, { secenekler: sec, aki: '#7dd3fc', renkler: new Proxy({}, { get: () => '#ffffff' }) as any });
    for (const p of t.parcalar) assert.ok(m.parcalar.has(p.id), `${t.id}: ${p.id}`);
    m.calistir(true);
    const dene = (n: string) => { for (let i = 0; i < 6; i++) m.adim(0.5); for (const s of t.calistir.hud.satirlar) assert.ok(m.hud()[s.id] && !/NaN|undefined|Infinity/.test(m.hud()[s.id]), `${t.id}.${s.id} (${n}): ${m.hud()[s.id]}`);
      const e = m.egri?.(); if (e) for (const [x, y] of [...e.noktalar, ...(e.ek?.noktalar ?? [])]) assert.ok(Number.isFinite(x) && Number.isFinite(y), `${t.id} eğri (${n})`); };
    dene('başlangıç');
    for (const s of t.secenekler ?? []) for (const o of s.secenekler) { m.secenek(s.id, o.id); dene(`${s.id}=${o.id}`); }
    for (const kd of t.kaydiricilar ?? []) for (const v of [kd.min, kd.max, kd.varsayilan]) { m.secenek(kd.id, String(v)); dene(`${kd.id}=${v}`); }
    m.calistir(false); m.yokEt();
  }
});

test('sabit γ ile eşleme: k = 1/(Cγ²) C küçülünce büyür, m ∝ L, ω₀ iki yanda aynı', () => {
  const GAM = 0.05 / 1e-5;
  let kOnce = 0;
  for (const C of [1e-4, 1e-5, 1e-6]) {
    const a = { L: 0.01, C, R: 0 }, y = F.yayEsle(a, GAM);
    assert.ok(Math.abs(y.k - 1 / (C * GAM ** 2)) < 1e-12 * y.k);
    assert.ok(Math.abs(Math.sqrt(y.k / y.m) - F.lcOmega(a)) < 1e-9 * F.lcOmega(a));
    assert.ok(y.k > kOnce); kOnce = y.k;
  }
  const m1 = F.yayEsle({ L: 0.01, C: 1e-5, R: 0 }, GAM).m, m2 = F.yayEsle({ L: 0.1, C: 1e-5, R: 0 }, GAM).m;
  assert.ok(Math.abs(m2 / m1 - 10) < 1e-9);
});

test('kritik sönüm: R = 2√(L/C) iken yay ve LC aynı aşırı sönümsüz-sınır eğrisini verir, salınım yok', () => {
  const GAM = 0.05 / 1e-5, a = { L: 0.01, C: 1e-5, R: 2 * Math.sqrt(0.01 / 1e-5) }, y = F.yayEsle(a, GAM);
  assert.equal(F.lcOmegaSonumlu(a), 0);
  let sL = [1e-5, 0], sS = [GAM * 1e-5, 0], minQ = 1;
  const T = (2 * Math.PI) / F.lcOmega(a), h = T / 400;
  for (let k = 0; k < 400 * 6; k++) { sL = rk4(F.lcTurev(a), 0, sL, h); sS = rk4(F.yayTurev(y), 0, sS, h); minQ = Math.min(minQ, sL[0] / 1e-5); assert.ok(Math.abs(sS[0] - GAM * sL[0]) < 1e-9 * GAM * 1e-5); }
  assert.ok(minQ > -1e-6, 'kritik sönümde yük işaret değiştirmez');
});
