import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/scripts/elektronik/opamp-fizik.ts';

const yakin = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a / b - 1) <= e, `${m} ${a} ≠ ${b}`);

test('kutup frekansı: GBW / A0 = 7 Hz; açık çevrimde GBW\'de kazanç ≈ 1', () => {
  yakin(F.kutup(), 7, 1e-9);
  const g = F.acikKazanc(F.LM358.GBW);
  assert.ok(Math.abs(g.mag - 1) < 1e-3, `birim kazanç: ${g.mag}`);
  assert.ok(Math.abs(g.faz + 90) < 0.1, 'yüksek frekansta faz −90°');
  yakin(F.acikKazanc(0.01).mag, F.LM358.A0, 1e-5);
});

test('geri besleme: kapalı çevrim kazancı 1/β\'ya yaklaşır, bant genişliği GBW/G olur', () => {
  for (const G of [1, 2, 10, 100, 1000]) {
    const k = F.kapaliKazanc(1, 1 / G);
    yakin(k.dc, G, 1.5 / (F.LM358.A0 / G) + 1e-9, `G = ${G}`); // hata ≈ 1/(A0β)
    yakin(k.f3, F.LM358.GBW / G, 0.01 + 2 * G / F.LM358.A0 + 1e-9, `f3, G = ${G}`);
  }
  // Aynı −3 dB noktasında genlik DC'nin 1/√2'si
  const k = F.kapaliKazanc(0, 0.1), n = F.kapaliKazanc(k.f3, 0.1);
  yakin(n.mag / k.dc, Math.SQRT1_2, 1e-9);
  assert.ok(Math.abs(n.faz + 45) < 1e-6, '−3 dB\'de faz −45°');
});

test('döngü kazancı: G = 10 için A·β = 10 000; Vd hatası Vout / A0', () => {
  yakin(F.dongu(0.1), 1e4, 1e-12);
  const s = F.benzet({ f: 1, Vp: 0.5, beta: 0.1 });
  const vo = F.tepe(s.vo), vd = F.tepe(s.vd);
  yakin(vo, 5, 0.01, 'çıkış tepesi ≈ 5 V');
  yakin(vd, vo / F.acikKazanc(1).mag, 0.03, 'V₊ − V₋ = Vout / |A(f)| (≈ 50 µV)');
  assert.ok(vd < 100e-6, `V₊ ile V₋ 100 µV'tan az ayrı: ${vd}`);
  // 100 Hz'de açık çevrim kazancı kutuptan dolayı 14 kat düşmüş: aradaki fark 14 kat büyür (~0,7 mV), hâlâ girişin %0,15'i
  const y = F.benzet({ f: 100, Vp: 0.5, beta: 0.1 });
  yakin(F.tepe(y.vd), F.tepe(y.vo) / F.acikKazanc(100).mag, 0.03, '100 Hz');
  assert.ok(F.tepe(y.vd) / 0.5 < 0.002);
});

test('kırpma: G = 10 ve 2 V giriş çıkışı 13,5 V\'ta keser; geri besleme yokken 1 mV bile raya vurur', () => {
  const k = F.benzet({ f: 100, Vp: 2, beta: 0.1 });
  assert.ok(Math.abs(F.tepe(k.vo) - F.LM358.ust) < 1e-9);
  assert.ok(k.dolu.some(Boolean));
  const a = F.benzet({ f: 1, Vp: 1e-3, beta: 0 });
  assert.ok(Math.abs(F.tepe(a.vo) - F.LM358.ust) < 0.01, 'açık çevrim, 1 Hz: kare dalgaya yakın');
  // 1 kHz'de açık çevrim kazancı kutuptan dolayı ≈ 700'e inmiş: 1 mV girişle tepe ≈ 0,7 V, kırpma yok
  const b = F.benzet({ f: 1e3, Vp: 1e-3, beta: 0 });
  yakin(F.tepe(b.vo), 1e-3 * F.acikKazanc(1e3).mag, 0.03);
  // Vd doğrusal bölgenin sınırı: 13,5 V / 1e5 = 135 µV
  yakin(F.dogrusalSinir(0), 135e-6, 1e-12);
});

test('dönüş hızı: G = 1, 100 kHz, 5 V sinüs üçgene dönüşür; eğim SR\'yi aşmaz, tepe SR/(4f)\'ye yakın', () => {
  const s = F.benzet({ f: 1e5, Vp: 5, beta: 1 });
  const dt = s.t[1] - s.t[0];
  let en = 0;
  for (let i = 1; i < s.vo.length; i++) en = Math.max(en, Math.abs(s.vo[i] - s.vo[i - 1]) / dt);
  assert.ok(en <= F.LM358.SR * 1.0001, `eğim ${en} ≤ SR`);
  assert.ok(s.egimde.some(Boolean));
  const alt = F.LM358.SR / (4 * 1e5), ust = F.LM358.SR / (2 * 1e5); // çıkış, giriş girişin altına düşene dek SR ile tırmanıyor
  assert.ok(F.tepe(s.vo) > alt && F.tepe(s.vo) < ust, `üçgen tepesi ${F.tepe(s.vo)} ∈ (${alt}, ${ust})`);
  assert.ok(F.tepe(s.vo) < 0.5 * 5, 'girişin yarısına bile varmıyor');
  // Tam güç bant genişliği: 5 V tepe için 0,3 V/µs → 9,5 kHz
  yakin(F.tamGucBandi(5), 0.3e6 / (2 * Math.PI * 5), 1e-12);
  // Bu frekansın altında dönüş hızı sınırı çalışmaz
  const iyi = F.benzet({ f: 5e3, Vp: 5, beta: 1 });
  assert.ok(!iyi.egimde.some(Boolean));
  yakin(F.tepe(iyi.vo), 5, 0.01);
});

test('bant genişliği: G = 100\'de f3 = 7 kHz; o frekansta tepe 0,707 katına iner', () => {
  const f3 = F.kapaliKazanc(1, 0.01).f3;
  yakin(f3, 7e3, 0.01);
  const s = F.benzet({ f: f3, Vp: 0.05, beta: 0.01 });
  yakin(F.tepe(s.vo), 0.05 * 100 * Math.SQRT1_2, 0.02);
});

test('fark çifti: Vd = 0\'da iki akım eşit; Vd = 2·VT·atanh(x) için dengesizlik x (tanh); toplam akım korunur', () => {
  const e = F.ciftPay(0);
  assert.ok(Math.abs(e.p1 - 0.5) < 1e-12 && Math.abs(e.fark) < 1e-12);
  const c = F.ciftPay(67.5e-6); // çıkışı raydan raya sürmeye yeten fark
  assert.ok(Math.abs(c.p1 + c.p2 - 1) < 1e-12);
  assert.ok(c.fark > 0 && c.fark < 0.0027, `dengesizlik çok küçük: ${c.fark}`);
  yakin(F.ciftPay(0.1).fark, Math.tanh(0.1 / (2 * F.VT)), 1e-12);
  assert.ok(F.ciftPay(0.2).p1 > 0.999, '0,2 V fark akımı neredeyse tamamen tek yana verir');
});

test('aktarım: eğim A0/(1 + A0β), raylarda düz', () => {
  yakin(F.aktarim(1e-3, 0.1), 1e-3 * 10 * (1 / (1 + 1e-4)), 1e-6);
  assert.equal(F.aktarim(2, 0.1), F.LM358.ust);
  assert.equal(F.aktarim(-2, 0.1), F.LM358.alt);
  assert.equal(F.aktarim(1e-3, 0), F.LM358.ust);
});

test('opAdim: sinüs girişte benzet ile aynı tepeleri verir (çıkış ve V₊ − V₋)', () => {
  for (const [G, f, Vp] of [[10, 1, 0.5], [10, 100, 0.5], [1, 3000, 2]] as const) {
    const b = 1 / G, ref = F.benzet({ f, Vp, beta: b }), d = { vo: 0 }, N = 900, dt = 1 / f / N;
    let tv = 0, td = 0;
    for (let n = 0; n < 6 * N; n++) {
      const t = n * dt, r = F.opAdim(d, Vp * Math.sin(2 * Math.PI * f * t), Vp * 2 * Math.PI * f * Math.cos(2 * Math.PI * f * t), b, dt);
      if (n >= 3 * N) { tv = Math.max(tv, Math.abs(r.vo)); td = Math.max(td, Math.abs(r.vd)); }
    }
    yakin(tv, F.tepe(ref.vo), 0.02, `vo G=${G} f=${f}`);
    yakin(td, F.tepe(ref.vd), 0.06, `vd G=${G} f=${f}`);
  }
});

test('opAdim: rayda kırpar, dönüş hızını aşmaz', () => {
  const d = { vo: 0 };
  let r = F.opAdim(d, 5, 0, 0.1, 1e-3); // 50 V isteyen giriş
  assert.equal(r.vo, F.LM358.ust); assert.ok(r.dolu);
  const e = { vo: 0 }, dt = 1e-7;
  r = F.opAdim(e, 5, 0, 1, dt);
  assert.ok(r.egimde && Math.abs(r.vo - F.LM358.SR * dt) < 1e-12);
});

import * as E from '../src/scripts/elektronik/entegre-fizik.ts';
function mulberry(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

test('kuyruk yarışı (olaylardan) ciftPay formülüyle uyuşuyor', () => {
  const r = mulberry(7);
  for (const vd of [-0.08, -0.03, 0, 0.01, 0.05]) {
    let n1 = 0; const N = 40000;
    for (let i = 0; i < N; i++) if (E.yaris(vd, r(), r()) === 1) n1++;
    const beklenen = F.ciftPay(vd).p1;
    assert.ok(Math.abs(n1 / N - beklenen) < 0.01, `Vd=${vd}: ${n1 / N} ≠ ${beklenen}`);
  }
});

test('Boltzmann çekimi: engeli aşan pay exp(−Φb/kT)', () => {
  const r = mulberry(3); const phi = 0.12; let ust = 0; const N = 200000;
  for (let i = 0; i < N; i++) if (E.isilEnerji(r()) > phi) ust++;
  yakin(ust / N, Math.exp(-phi / E.VT), 0.03, 'pay');
  // Vbe 60 mV artınca hız ≈ 10 kat (ln10·kT = 59,5 mV)
  yakin(E.gecisHizi(0.66) / E.gecisHizi(0.6), 10.2, 0.02, 'dekat başına 60 mV');
});
