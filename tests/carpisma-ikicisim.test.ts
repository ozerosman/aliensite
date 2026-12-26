// Galaksiler çarpışınca: iki cisim yörüngesi. Bilinen çözüme karşı, enerji ve açısal momentum korunumuyla. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { G, MYR_BIRIM, konumHiz, zamanAcidan, acidanUzaklik, donem, ozgulEnerji, ozgulMomentum, eksantriklikHizdan, cekirdekler, cekimIvmesi, kdkAdim, enerji, momentum, type Yorunge, type Durum } from '../src/scripts/astronomi/carpisma/ikicisim.ts';

const yakin = (a: number, b: number, h: number, ad = '') => assert.ok(Math.abs(a - b) <= h, `${ad} ${a} ≠ ${b} ± ${h}`);
const GM = G * 2e11;

test('yakın noktada konum (rp, 0), hız dik ve √(GM(1+e)/rp)', () => {
  for (const e of [0.5, 1, 1.4]) {
    const y: Yorunge = { e, rp: 10, gm: GM };
    const { r, v } = konumHiz(y, 0);
    yakin(r[0], 10, 1e-9); yakin(r[1], 0, 1e-9); yakin(v[0], 0, 1e-9);
    yakin(v[1], Math.sqrt((GM * (1 + e)) / 10), 1e-6, `e=${e}`);
  }
});

test('parabol: kaçış hızı √(2GM/r) her uzaklıkta, enerji sıfır', () => {
  const y: Yorunge = { e: 1, rp: 10, gm: GM };
  for (const t of [-8, -3, 0, 2, 9]) {
    const { r, v } = konumHiz(y, t);
    const R = Math.hypot(...r), V = Math.hypot(...v);
    yakin(V, Math.sqrt((2 * GM) / R), 1e-6 * V, `t=${t}`);
  }
});

test('Kepler üçüncü yasası: elips dönemi 2π √(a³/GM) ve bir dönem sonra aynı nokta', () => {
  const y: Yorunge = { e: 0.6, rp: 10, gm: GM };
  const a = 10 / 0.4;
  yakin(donem(y), 2 * Math.PI * Math.sqrt((a ** 3) / GM), 1e-9);
  const P = donem(y);
  const a0 = konumHiz(y, 1.3), a1 = konumHiz(y, 1.3 + P);
  yakin(a0.r[0], a1.r[0], 1e-6); yakin(a0.r[1], a1.r[1], 1e-6);
  // Uzak nokta: yarı dönemde r = a (1 + e)
  yakin(Math.hypot(...konumHiz(y, P / 2).r), a * 1.6, 1e-6);
});

test('zamanAcidan ve konumHiz birbirinin tersi (elips, parabol, hiperbol)', () => {
  for (const e of [0.4, 1, 1.7]) {
    const y: Yorunge = { e, rp: 12, gm: GM };
    for (const nu of [-2.0, -1.0, -0.2, 0.3, 1.1]) {
      const t = zamanAcidan(y, nu);
      const { r } = konumHiz(y, t);
      yakin(Math.atan2(r[1], r[0]), nu, 1e-8, `e=${e} nu=${nu}`);
      yakin(Math.hypot(...r), (12 * (1 + e)) / (1 + e * Math.cos(nu)), 1e-6 * Math.hypot(...r));
    }
  }
});

test('acidanUzaklik: verilen uzaklığa karşılık gelen açıklık', () => {
  const y: Yorunge = { e: 1, rp: 10, gm: GM };
  const nu = acidanUzaklik(y, 60);
  yakin((20) / (1 + Math.cos(nu)), 60, 1e-9);
  assert.ok(nu < 0);
});

test('analitik çözüm özgül enerjiyi ve açısal momentumu her zamanda korur', () => {
  for (const e of [0.5, 1, 1.5]) {
    const y: Yorunge = { e, rp: 10, gm: GM };
    const E0 = ozgulEnerji(y), h0 = ozgulMomentum(y);
    for (const t of [-5, -1, 0, 0.7, 4]) {
      const { r, v } = konumHiz(y, t);
      const d: Durum = { r, v };
      yakin(enerji(d, GM), E0, 1e-9 * Math.max(1, Math.abs(E0)), `E e=${e}`);
      yakin(momentum(d), h0, 1e-9 * h0, `L e=${e}`);
    }
  }
});

test('sayısal sıçrayan kurbağa: yumuşatmasız yörüngede E ve L korunur, analitik çözümle örtüşür', () => {
  const y: Yorunge = { e: 1, rp: 10, gm: GM };
  const t0 = zamanAcidan(y, acidanUzaklik(y, 60));
  let d: Durum = konumHiz(y, t0);
  const E0 = enerji(d, GM), L0 = momentum(d);
  const dt = 0.0005; // ≈ 0,49 Myr
  const adim = Math.round((-2 * t0) / dt);
  let t = t0, enBuyukSapma = 0;
  for (let i = 0; i < adim; i++) {
    d = kdkAdim(d, dt, (r) => cekimIvmesi(r, GM));
    t += dt;
    enBuyukSapma = Math.max(enBuyukSapma, Math.abs(enerji(d, GM) - E0) / Math.abs(E0 || 1));
  }
  assert.ok(Math.abs(momentum(d) - L0) < 1e-10 * L0, `L kayması ${momentum(d) - L0}`);
  const gercek = konumHiz(y, t);
  yakin(d.r[0], gercek.r[0], 0.05, 'x'); yakin(d.r[1], gercek.r[1], 0.05, 'y');
  // Parabolde enerji sıfır; kıyas için ölçek GM / rp
  assert.ok(Math.abs(enerji(d, GM) - E0) < 1e-5 * (GM / 10), 'enerji kayması');
});

test('yaklaşma hızı çarpanı: f = 1 → parabol, f > 1 → hiperbol, f < 1 → elips', () => {
  yakin(eksantriklikHizdan(1, 10, 50), 1, 1e-12);
  assert.ok(eksantriklikHizdan(1.3, 10, 50) > 1);
  assert.ok(eksantriklikHizdan(0.7, 10, 50) < 1);
  // Tutarlılık: bu e ile r0'daki hız gerçekten f × kaçış hızı
  const f = 1.25, rp = 10, r0 = 50;
  const y: Yorunge = { e: eksantriklikHizdan(f, rp, r0), rp, gm: GM };
  const nu = acidanUzaklik(y, r0);
  const { v } = konumHiz(y, zamanAcidan(y, nu));
  yakin(Math.hypot(...v), f * Math.sqrt((2 * GM) / r0), 1e-6 * Math.hypot(...v));
});

test('çekirdekler: kütle merkezi sabit, göreli vektör korunur', () => {
  const { c1, c2 } = cekirdekler([30, -12], 3, 1);
  yakin(c2[0] - c1[0], 30, 1e-12); yakin(c2[1] - c1[1], -12, 1e-12);
  yakin(3 * c1[0] + 1 * c2[0], 0, 1e-12); yakin(3 * c1[1] + 1 * c2[1], 0, 1e-12);
});

test('birim: 1 kpc/(km/s) ≈ 977,8 Myr; 2·10¹¹ M☉ toplam kütlede 10 kpc yakın noktaya ν = −120° açıklığından ≈ 163 Myr', () => {
  yakin(MYR_BIRIM, 977.79, 0.01);
  const y: Yorunge = { e: 1, rp: 10, gm: GM };
  const t = -zamanAcidan(y, -2.0944); // ν = −120°
  yakin(t * MYR_BIRIM, 163, 6);
});
