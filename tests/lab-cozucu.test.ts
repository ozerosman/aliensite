import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Benzetim, dcCoz, analiz, yuzerler, VT, type Devre } from '../src/scripts/elektronik/lab/cozucu.ts';

const yakin = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a / b - 1) <= e, `${m} ${a} ≠ ${b}`);
const sabit = (v: number) => (_t: number) => v;

test('gerilim bölücü: Vout = Vin·R2/(R1+R2), kaynağın iç direnci hesaba girer', () => {
  const d: Devre = { n: 3, el: [
    { t: 'V', a: 1, b: 0, f: sabit(10), rs: 1e-6 },
    { t: 'R', a: 1, b: 2, r: 1e3 }, { t: 'R', a: 2, b: 0, r: 3e3 },
  ] };
  const s = dcCoz(d);
  yakin(s.v[2], 7.5, 1e-6);
  yakin(s.v[1], 10, 1e-6);
  // Kaynağın iç direnci 100 Ω olsun: bölücü yüklenir
  const d2: Devre = { n: 3, el: [{ t: 'V', a: 1, b: 0, f: sabit(10), rs: 100 }, { t: 'R', a: 1, b: 2, r: 1e3 }, { t: 'R', a: 2, b: 0, r: 3e3 }] };
  yakin(dcCoz(d2).v[2], 10 * 3e3 / (100 + 4e3), 1e-9);
});

test('RC dolma: v(t) = V(1 − e^(−t/τ)), τ = RC; bir τ sonunda %63,2', () => {
  const R = 10e3, C = 100e-9, tau = R * C, V = 5;
  const d: Devre = { n: 3, el: [{ t: 'V', a: 1, b: 0, f: sabit(V), rs: 1e-6 }, { t: 'R', a: 1, b: 2, r: R }, { t: 'C', a: 2, b: 0, c: C }] };
  const b = new Benzetim(d); b.sifirla();
  const vt: Record<number, number> = {};
  b.kos(0, 5 * tau, tau / 400, (t, s) => { for (const k of [1, 3, 5]) if (Math.abs(t - k * tau) < tau / 800 && !(k in vt)) vt[k] = s.v[2]; });
  for (const k of [1, 3, 5]) yakin(vt[k], V * (1 - Math.exp(-k)), 2e-3, `${k}τ`);
});

test('RL: i(t) = (V/R)(1 − e^(−tR/L))', () => {
  const R = 100, L = 10e-3, V = 5;
  const d: Devre = { n: 3, el: [{ t: 'V', a: 1, b: 0, f: sabit(V), rs: 1e-6 }, { t: 'R', a: 1, b: 2, r: R }, { t: 'L', a: 2, b: 0, l: L }] };
  const b = new Benzetim(d); b.sifirla();
  const tau = L / R; let i1 = 0, i3 = 0;
  b.kos(0, 3 * tau, tau / 400, (t, s) => {
    if (Math.abs(t - tau) < tau / 800) i1 = s.akim[2];
    if (Math.abs(t - 3 * tau) < tau / 800) i3 = s.akim[2];
  });
  yakin(i1, (V / R) * (1 - Math.exp(-1)), 3e-3);
  yakin(i3, (V / R) * (1 - Math.exp(-3)), 3e-3);
});

test('seri RLC (sönümlü salınım): vC(t) = V[1 − e^(−αt)(cos ωd t + (α/ωd) sin ωd t)]', () => {
  const R = 20, L = 1e-3, C = 1e-6, V = 5;
  const a = R / (2 * L), w0 = 1 / Math.sqrt(L * C), wd = Math.sqrt(w0 * w0 - a * a);
  const d: Devre = { n: 4, el: [{ t: 'V', a: 1, b: 0, f: sabit(V), rs: 1e-6 }, { t: 'R', a: 1, b: 2, r: R }, { t: 'L', a: 2, b: 3, l: L }, { t: 'C', a: 3, b: 0, c: C }] };
  const b = new Benzetim(d); b.sifirla();
  const h = 2 * Math.PI / wd / 600, olcum: [number, number][] = [];
  b.kos(0, 6 * 2 * Math.PI / wd, h, (t, s) => olcum.push([t, s.v[3]]));
  let enKotu = 0;
  for (const [t, v] of olcum) {
    const beklenen = V * (1 - Math.exp(-a * t) * (Math.cos(wd * t) + (a / wd) * Math.sin(wd * t)));
    enKotu = Math.max(enKotu, Math.abs(v - beklenen) / V);
  }
  assert.ok(enKotu < 5e-3, `en kötü sapma V'nin %${(enKotu * 100).toFixed(3)} kadarı`);
  // tepe aşımı: exp(−πα/ωd)
  const tepe = Math.max(...olcum.map((o) => o[1]));
  yakin(tepe - V, V * Math.exp(-Math.PI * a / wd), 2e-2);
});

test('diyot + direnç: Newton çözümü diyot denklemini ve KCL\'yi sağlar', () => {
  const is = 1e-14, nn = 1;
  const d: Devre = { n: 3, el: [{ t: 'V', a: 1, b: 0, f: sabit(5), rs: 1e-6 }, { t: 'R', a: 1, b: 2, r: 1e3 }, { t: 'D', a: 2, b: 0, is, n: nn }] };
  const s = dcCoz(d);
  assert.ok(s.yakinsadi);
  const vd = s.v[2], i = (5 - vd) / 1e3;
  assert.ok(vd > 0.6 && vd < 0.8, `Vd = ${vd}`);
  yakin(i, is * (Math.exp(vd / (nn * VT)) - 1), 1e-6);
});

test('ters bağlı diyot: akım pratikte sıfır, Newton çökmez', () => {
  const d: Devre = { n: 3, el: [{ t: 'V', a: 1, b: 0, f: sabit(5), rs: 1e-6 }, { t: 'R', a: 1, b: 2, r: 1e3 }, { t: 'D', a: 0, b: 2, is: 1e-14, n: 1 }] };
  const s = dcCoz(d);
  assert.ok(s.yakinsadi);
  assert.ok(Math.abs(s.akim[1]) < 1e-9);
  yakin(s.v[2], 5, 1e-6);
});

test('diyot gövde direnci (gizli düğüm) akımı değiştirir, düğüm sayısı bozulmaz', () => {
  const d: Devre = { n: 3, el: [{ t: 'V', a: 1, b: 0, f: sabit(5), rs: 1e-6 }, { t: 'R', a: 1, b: 2, r: 100 }, { t: 'D', a: 2, b: 0, is: 1e-14, n: 1, rs: 5 }] };
  const s = dcCoz(d);
  assert.equal(s.v.length, 3);
  assert.ok(s.akim[2] > 0.03 && s.akim[2] < 0.045);
});

test('kaynak kısa devre: çökmez, akım = V / iç direnç', () => {
  const d: Devre = { n: 2, el: [{ t: 'V', a: 1, b: 0, f: sabit(5), rs: 50 }, { t: 'S', a: 1, b: 0, kapali: true }] };
  const s = dcCoz(d);
  assert.ok(Number.isFinite(s.v[1]));
  assert.ok(Math.abs(s.v[1]) < 0.3);
  assert.ok(Math.abs(Math.abs(s.akim[0]) - 0.1) < 2e-3, `akım ${s.akim[0]}`);
});

test('açık devre ve boşta düğüm: çökmez, referanssız düğümü söyler', () => {
  const d: Devre = { n: 4, el: [{ t: 'V', a: 1, b: 0, f: sabit(5), rs: 50 }, { t: 'R', a: 1, b: 2, r: 1e3 }, { t: 'R', a: 3, b: 0 + 3, r: 1e3 }] };
  const s = dcCoz(d);
  assert.ok(s.v.every(Number.isFinite));
  const tani = analiz({ n: 5, el: [{ t: 'R', a: 1, b: 0, r: 1 }, { t: 'R', a: 3, b: 4, r: 1e3 }] });
  assert.ok(tani.some((x) => /Düğüm 3/.test(x.metin)));
  // açık uçlu direnç: akım yok, uçtaki düğüm kaynağın gerilimine çıkar
  const acik: Devre = { n: 3, el: [{ t: 'V', a: 1, b: 0, f: sabit(5), rs: 50 }, { t: 'R', a: 1, b: 2, r: 1e3 }] };
  const a = dcCoz(acik);
  yakin(a.v[2], 5, 1e-6);
});

test('CC/CV: akım sınırında gerilim düşer, sınır aşılmaz', () => {
  const d: Devre = { n: 2, el: [{ t: 'V', a: 1, b: 0, f: sabit(10), rs: 0.05, ilim: 0.1 }, { t: 'R', a: 1, b: 0, r: 20 }] }; // 10 V / 20 Ω = 0,5 A > 0,1 A
  const s = dcCoz(d);
  yakin(s.v[1], 0.1 * 20, 1e-3);
  assert.ok(s.cc.some(Boolean));
  const d2: Devre = { n: 2, el: [{ t: 'V', a: 1, b: 0, f: sabit(10), rs: 0.05, ilim: 1 }, { t: 'R', a: 1, b: 0, r: 20 }] };
  const s2 = dcCoz(d2);
  assert.ok(!s2.cc.some(Boolean));
  yakin(s2.v[1], 10 * 20 / 20.05, 1e-6);
});

test('boşta duran kondansatör çözümü bozmaz (düğümleri 0 V’a tutulur)', () => {
  const d: Devre = { n: 5, el: [{ t: 'V', a: 1, b: 0, f: sabit(3), rs: 1e-6 }, { t: 'R', a: 1, b: 2, r: 1000 }, { t: 'R', a: 2, b: 0, r: 2000 }, { t: 'C', a: 3, b: 4, c: 4.7e-9 }] };
  assert.deepEqual([...yuzerler(d)], [0, 0, 0, 1, 1]);
  const s = new Benzetim(d); s.sifirla();
  for (let i = 1; i <= 20; i++) { const r = s.adim(i * 1e-7, 1e-7, 'tr'); assert.ok(r.yakinsadi); assert.ok(Math.abs(r.v[2] - 2) < 1e-6 && Math.abs(r.v[3]) < 1e-6); }
});

test('durumAl / durumKoy: RLC + diyot + CC kaynağı geri sarılınca birebir aynı yolu izler', () => {
  const d: Devre = {
    n: 4,
    el: [
      { t: 'V', a: 1, b: 0, f: (t) => 10 * Math.sin(2 * Math.PI * 1000 * t), rs: 0.05, ilim: 0.08 },
      { t: 'L', a: 1, b: 2, l: 1e-3, rs: 0.3 },
      { t: 'D', a: 2, b: 3, is: 1e-12, n: 1.8, rs: 5 },
      { t: 'C', a: 3, b: 0, c: 10e-6 },
      { t: 'R', a: 3, b: 0, r: 50 },
    ],
  };
  const s1 = new Benzetim(d); s1.sifirla();
  const s2 = new Benzetim(d); s2.sifirla();
  s1.kos(0, 0.3e-3, 1e-6);
  const anlik = s1.durumAl();
  assert.ok(s1.adimSayisi >= 300);
  // s1 ileri gider, sonra geri sarılır; s2 doğrudan o durumdan devam eder
  const ileri: [number, number, number][] = [];
  s1.kos(0.3e-3, 1.0e-3, 1e-6, (t, a) => ileri.push([t, a.v[3], a.akim[2]]));
  s1.kos(1.0e-3, 1.3e-3, 1e-6);
  s1.durumKoy(anlik);
  s2.durumKoy(anlik);
  const geri1: [number, number, number][] = [];
  const geri2: [number, number, number][] = [];
  s1.kos(0.3e-3, 1.0e-3, 1e-6, (t, a) => geri1.push([t, a.v[3], a.akim[2]]));
  s2.kos(0.3e-3, 1.0e-3, 1e-6, (t, a) => geri2.push([t, a.v[3], a.akim[2]]));
  assert.equal(geri1.length, ileri.length);
  assert.equal(geri2.length, ileri.length);
  for (let i = 0; i < ileri.length; i++) {
    assert.equal(geri1[i][1], geri2[i][1]);
    assert.equal(geri1[i][2], geri2[i][2]);
    assert.ok(Math.abs(geri1[i][1] - ileri[i][1]) < 1e-4, `gerilim farkı ${Math.abs(geri1[i][1] - ileri[i][1])}`);
  }
});
