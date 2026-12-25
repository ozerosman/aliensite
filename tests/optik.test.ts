import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as O from '../src/scripts/optik/optik.ts';
import { KURULUMLAR, TIPLER, kurulumAc, oku, yaz, yeniEleman } from '../src/scripts/optik/kurulum.ts';
const y = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} ≠ ${b}`);
const R = 180 / Math.PI, ND = O.ND;
test('camlar: katalog indisleri (BK7, SF11, su; F, d, C)', () => {
  for (const [c, F, d, C] of [['bk7', 1.5224, 1.5168, 1.5143], ['sf11', 1.8065, 1.7847, 1.776], ['su', 1.3371, 1.333, 1.3311]] as const) { y(O.kirici(c, 486.1), F, 5e-4, c); y(O.kirici(c, 587.6), d, 3e-4, c); y(O.kirici(c, 656.3), C, 5e-4, c); }
});
test('Snell: blokta giriş açısı; çıkışta ışın aynı yöne, yana kaymış', () => {
  const b = yeniEleman('blok', 0, 0, 0, { boy: 4, en: 10 }), t = 35 / R, iz = O.izle({ o: [-6, 0, 0], d: [Math.cos(t), Math.sin(t), 0], nm: ND, grup: '', duzlemde: true }, [b]);
  const ic = iz.parcalar[1], d = O.birim(O.ekle(ic.b, ic.a, -1)); y(Math.sin(t), O.kirici('bk7', ND) * d[1], 1e-12); y(iz.sonlar[0].d[1], Math.sin(t), 1e-12);
});
test('tam yansıma: sınır açısının iki yanı', () => {
  const n = O.kirici('bk7', ND), s = Math.asin(1 / n);
  assert.ok(O.kir([Math.sin(s - 0.01), -Math.cos(s - 0.01), 0], [0, 1, 0], n, 1)); assert.equal(O.kir([Math.sin(s + 0.01), -Math.cos(s + 0.01), 0], [0, 1, 0], n, 1), null);
  const f = kurulumAc('fiber'), i = O.hepsiniIzle(f)[1]; assert.ok(i.vuruslar.filter((v) => v.tam).length > 5); assert.ok(i.sonlar[0].o[0] > 21.9, 'öbür uçtan çıkıyor');
});
test('mercek: eksene yakın ışın kalın mercek formülündeki yere; kenardaki daha yakına', () => {
  for (const f of [8, 12, 30]) for (const bicim of ['iki', 'duz-sag', 'duz-sol']) for (const cam of ['bk7', 'sf11']) { const e = yeniEleman('mercek', 0, 0, 0, { f, cap: 4, bicim, cam }); y(O.eksenKesimi(e, 0.001, ND)!, O.kalinOdak(O.mercekBicim(e.p), ND).arka, 1e-4, `${f} ${bicim}`); assert.ok(O.eksenKesimi(e, 1.8, ND)! < O.eksenKesimi(e, 0.001, ND)!); }
  const e = yeniEleman('mercek', 0, 0, 0, { f: -10 }); y(O.eksenKesimi(e, 0.001, ND)!, O.kalinOdak(O.mercekBicim(e.p), ND).arka, 1e-3);
});
test('düz-dışbükey mercekte sapınç, bombeli yüz ışığa bakınca birkaç kat küçük', () => {
  const s = (bicim: string) => { const e = yeniEleman('mercek', 0, 0, 0, { f: 12, cap: 4, bicim }); return O.eksenKesimi(e, 0.001, ND)! - O.eksenKesimi(e, 1.8, ND)!; };
  const oran = s('duz-sol') / s('duz-sag'); assert.ok(oran > 3 && oran < 5, String(oran));
});
test('görüntü: 1/s + 1/s′ = 1/f ve ters; büyüteçte arkada ve düz', () => {
  const m = yeniEleman('mercek', 0, 0, 0, { f: 8, cap: 0.6 }), n = yeniEleman('nesne', -18, 0, 0, { boy: 0.4, n: 7 }), son = (el: O.Eleman[], g: string) => O.bulusma(O.hepsiniIzle(el).filter((i) => i.isin.grup.endsWith(g)).map((i) => i.sonlar[0]))!;
  const f = O.kalinOdak(O.mercekBicim(m.p), 633).f, s2 = 1 / (1 / f - 1 / 18);
  const u = son([n, m], 'u'); y(u.yer[0], s2, 0.1); y(u.yer[1] / 0.4, -s2 / 18, 0.02); assert.ok(u.gercek);
  const b = son([{ ...n, x: -5 }, m], 'u'); y(b.yer[0], 1 / (1 / f - 1 / 5), 0.3); assert.ok(!b.gercek && b.yer[1] > 0.9);
});
test('dalga cephesi: parabol aynada odağa bütün ışınlar eşit optik yolla varır; camda yol n ile çarpılır', () => {
  const p = yeniEleman('cukur', 0, 0, 0, { f: 15, cap: 12, yuzey: 'parabol' });
  for (const h of [0.5, 3, 5.9]) { const iz = O.izle({ o: [-30, h, 0], d: [1, 0, 0], nm: ND, grup: '', duzlemde: true }, [p]), r = iz.parcalar[1]; y(r.s0 + Math.hypot(r.a[0] + 15, r.a[1]), 45, 1e-9); }
  const b = yeniEleman('blok', 0, 0, 0, { boy: 4, en: 10 }), iz = O.izle({ o: [-6, 0, 0], d: [1, 0, 0], nm: ND, grup: '', duzlemde: true }, [b]); y(iz.parcalar[1].s1 - iz.parcalar[1].s0, 4 * O.kirici('bk7', ND), 1e-12);
});
test('parabol ayna bütün yükseklikleri tek noktada toplar, küre toplamaz', () => {
  const p = yeniEleman('cukur', 0, 0, 0, { f: 15, cap: 12, yuzey: 'parabol' }), k = { ...p, p: { ...p.p, yuzey: 'kure' } };
  for (const h of [0.5, 3, 5.9]) y(O.eksenKesimi(p, h, ND)!, 15, 1e-9); y(O.eksenKesimi(k, 0.01, ND)!, 15, 1e-4);
  const h = 5; y(O.eksenKesimi(k, h, ND)!, 30 - 15 / Math.sqrt(1 - (h / 30) ** 2), 1e-9);
});
test('prizma: izlenen sapma formülle aynı; en küçük sapmada n = sin((A+δ)/2)/sin(A/2)', () => {
  const n = O.kirici('sf11', ND), i0 = Math.asin(n * Math.sin(30 / R)) * R, dl = O.prizmaSapma(60, n, i0)!; y(Math.sin((60 + dl) / 2 / R) / Math.sin(30 / R), n, 1e-12); assert.ok(O.prizmaSapma(60, n, i0 + 3)! > dl && O.prizmaSapma(60, n, i0 - 3)! > dl);
  const P = yeniEleman('prizma', 0, 0, 0); // sol yüzün dış normali 150°; geliş yönü ona i0 açıyla
  const yon = (-30 + i0) / R; const d: O.V3 = [Math.cos(yon), Math.sin(yon), 0], iz = O.izle({ o: O.ekle([-1.3, 0.6, 0], d, -10), d, nm: ND, grup: '', duzlemde: true }, [P]); y(Math.acos(O.nok(iz.sonlar[0].d, d)) * R, dl, 0.05);
});
test('gökkuşağı: en küçük sapma kırmızıda ~138°, mavide ~140°; izleme formülle aynı', () => {
  const en = (nm: number) => { const n = O.kirici('su', nm); return Math.min(...Array.from({ length: 999 }, (_, i) => O.damlaSapma(n, (i + 1) / 1000, 1))); };
  y(en(656), 137.6, 0.4); y(en(410), 139.4, 0.5); assert.ok(en(450) > en(656));
  const e = yeniEleman('damla', 0, 0, 0), h = 0.7 * 3.5, iz = O.izle({ o: [-10, h, 0], d: [1, 0, 0], nm: 600, grup: '', duzlemde: true }, [e]); y(Math.acos(iz.sonlar[0].d[0]) * R, O.damlaSapma(O.kirici('su', 600), 0.7, 1), 1e-9);
});
test('mercekli teleskop: 1° → yaklaşık 6°, ters yöne; demet incelir', () => {
  const iz = O.hepsiniIzle(kurulumAc('kepler')), a = iz.filter((i) => i.isin.nm === 640)[2].sonlar[0].d, b = iz.filter((i) => i.isin.nm === 532)[2].sonlar[0].d;
  const ac = (Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0])) * R; y(ac, -6, 0.4);
});
test('bölücü toplam ışığı korur; masa ve kaynak döndürülünce sonuç da döner; 3B demet düzlem demetiyle aynı odakta', () => {
  const s = yeniEleman('paralel', -10, 0, 0, { n: 3 }), b = yeniEleman('bolucu', 0, 0, 45), iz = O.izle(O.isinlar(s, [])[1], [b]); assert.equal(iz.sonlar.length, 2); y(iz.sonlar.reduce((t, x) => t + x.w, 0), 1, 1e-12);
  const m = yeniEleman('mercek', 0, 0, 0, { f: 10, cap: 3 }), c = Math.cos(0.5), z = Math.sin(0.5), i1 = O.izle({ o: [-9, 1, 0.3], d: [1, 0, 0], nm: ND, grup: '', duzlemde: false }, [m]).sonlar[0], i2 = O.izle({ o: [-9 * c - z, -9 * z + c, 0.3], d: [c, z, 0], nm: ND, grup: '', duzlemde: false }, [{ ...m, a: 0.5 * R }]).sonlar[0];
  y(i2.d[0], c * i1.d[0] - z * i1.d[1], 1e-12); y(i2.d[2], i1.d[2], 1e-12);
});
test('Fermat: sürenin en az olduğu yerde n1·sin1 = n2·sin2; yansımada açılar eşit', () => {
  for (const f of [{ a: [-5, 4], b: [5, -4], n1: 1, n2: 1.5 }, { a: [-6, 2], b: [3, -5], n1: 1.33, n2: 1 }, { a: [-5, 4], b: [5, 2], n1: 1, n2: 1 }] as O.Fermat[]) { const x = O.fermatEnAz(f), [p, q] = O.fermatSin(f, x); y(f.n1 * p, f.n2 * q, 1e-9); for (const e of [-0.1, 0.1]) assert.ok(O.fermatSure(f, x + e) > O.fermatSure(f, x)); }
});
test('kurulumlar: hepsi izleniyor, sayı bozulmuyor, adrese yazılıp aynen okunuyor', () => {
  for (const k of KURULUMLAR) { const el = kurulumAc(k.id); assert.ok(k.sec < el.length); const iz = O.hepsiniIzle(el); assert.ok(iz.length && iz.every((i) => i.parcalar.every((p) => [...p.a, ...p.b].every(Number.isFinite))), k.id); const g = oku(yaz(el))!; assert.equal(yaz(g), yaz(el)); }
  assert.equal(oku('bozuk'), null); assert.equal(oku('99_1_2'), null); for (const t of Object.values(TIPLER)) for (const a of t.ayar) assert.ok(a.sec ? a.sec.some((s) => s[0] === a.bas) : a.min! <= Number(a.bas) && Number(a.bas) <= a.max!);
});
