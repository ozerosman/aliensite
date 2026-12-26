// Matematik sahneleri (v0.36): zaman çizelgesi, kamera sürekliliği, ızgara, türev köşesi, dönme ve SVD testleri.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cizelge, dilim, yumusak, logLerp } from '../src/scripts/matematik/zaman.ts';
import { izgaraSeviyeleri, etiketAdimi, sayiYaz, carpanYaz, aralikKamera, kameraKaristir } from '../src/scripts/matematik/gorunum.ts';
import { limitDurum, sinc, isaret, A0, A1 } from '../src/scripts/matematik/limitDurum.ts';
import { turevDurum, f1, df1, kesenEgim, PX, PY } from '../src/scripts/matematik/turevDurum.ts';
import { donusumDurum, donme, det2, uygula, det3, tekil3, BIRIM, yol, DEMO_E1, DEMO_E2, type M2 } from '../src/scripts/matematik/donusumDurum.ts';

const LIMIT_B = [0, 5, 11.5, 19.5, 28.5, 37];
const TUREV_B = [0, 8, 17, 26.5];
const DON_S = [6, 8.5, 8.5, 8.5, 12];
const DON_B = DON_S.map((_, i) => DON_S.slice(0, i).reduce((a, b) => a + b, 0));

test('Çizelge: perde sınırları, atlama ve sona gitme', () => {
  const c = new Cizelge([
    { ad: 'a', sure: 2, metin: '' },
    { ad: 'b', sure: 3, metin: '' },
  ]);
  assert.equal(c.perde, 0);
  assert.equal(c.toplam, 5);
  assert.equal(c.ilerle(2.5), true);
  assert.equal(c.perde, 1);
  c.git(0);
  assert.equal(c.T, 0);
  c.sonaGit(0);
  assert.equal(c.T, 2);
  assert.equal(c.perde, 1); // sınır sonraki perdeye aittir
  c.tutuk = true;
  assert.equal(c.ilerle(1), false);
  assert.equal(c.T, 2);
});

test('Izgara: seviyeler iç içe ve piksel aralığı küçülünce kararır', () => {
  const sev = izgaraSeviyeleri(130, 26);
  assert.ok(sev.length >= 1);
  for (let i = 1; i < sev.length; i++) assert.ok(sev[i].adim < sev[i - 1].adim);
  // yakınlaşınca adım küçülür, etiket adımı da
  assert.ok(etiketAdimi(1e6) < etiketAdimi(100));
});

test('Sayı yazımı: Türkçe virgül ve eksi işareti', () => {
  assert.equal(sayiYaz(-1.5, 0.1), '−1,5');
  assert.ok(carpanYaz(43000).includes('43'));
});

/** İki kare arasında bir eksendeki en büyük log ölçek değişimi. */
function enBuyukAdim(f: (T: number) => { sx: number; sy: number }, toplam: number) {
  let on: { sx: number; sy: number } | null = null;
  let en = 0;
  for (let T = 0; T <= toplam; T += 1 / 60) {
    const d = f(T);
    if (on) en = Math.max(en, Math.abs(Math.log(d.sx / on.sx)), Math.abs(Math.log(d.sy / on.sy)));
    on = d;
  }
  return en;
}

test('Limit: kamera kare başına yumuşak (en büyük log ölçek değişimi sınırlı)', () => {
  const en = enBuyukAdim((T) => limitDurum(T, LIMIT_B, 1376, 665).kam, 37 + 6);
  assert.ok(en < 0.16, `en büyük adım ${en}`);
});

test('Limit: dalışın sonunda x ve y ayrı ve çok büyür, etiketli', () => {
  const d = limitDurum(LIMIT_B[3] - 0.01, LIMIT_B, 1376, 665);
  assert.ok(d.zoomY > 5000, `zoomY ${d.zoomY}`);
  assert.ok(d.zoomY > 10 * d.zoomX);
});

test('Limit: sin x / x deliği ve işaret fonksiyonu', () => {
  assert.ok(Number.isNaN(sinc(0)));
  assert.ok(Math.abs(sinc(1e-4) - 1) < 1e-8);
  assert.equal(isaret(-3), -1);
  assert.equal(isaret(2), 1);
  assert.equal(isaret(0), 0);
  assert.ok(A0 > A1);
  assert.ok(Math.abs(logLerp(6, 0.006, 0.5) - 0.19) < 0.01);
});

test('Türev: kamera yumuşak ve yakınlaştıkça kesen teğete yapışır', () => {
  const en = enBuyukAdim((T) => turevDurum(T, TUREV_B, 1376, 665).kam, 37);
  assert.ok(en < 0.1, `en büyük adım ${en}`);
  const eg = (h: number) => (f1(PX + h) - f1(PX)) / h;
  // cebirsel kesen eğimi sayısal farkla uyuşur
  assert.ok(Math.abs(kesenEgim(0.7) - eg(0.7)) < 1e-9);
  assert.ok(Math.abs(kesenEgim(0.7) - 4.33) < 0.01);
  assert.ok(Math.abs(df1(PX) - 1.32) < 1e-12);
  assert.ok(Math.abs(PY - f1(1.2)) < 1e-12);
  // yakınlaştırmanın sonunda h, teğetten milyonda birler uzakta
  const son = turevDurum(TUREV_B[2] - 0.01, TUREV_B, 1376, 665);
  assert.ok(Math.abs(kesenEgim(son.kesen.h) - df1(PX)) < 1e-3);
  assert.ok(son.zoom > 2900);
});

test('Türev: |x| köşesinde sol ve sağ kesen eğimi hiç yaklaşmaz', () => {
  for (const h of [1, 1e-3, 1e-9]) {
    const sag = (Math.abs(h) - 0) / h;
    const sol = (Math.abs(-h) - 0) / -h;
    assert.equal(sag, 1);
    assert.equal(sol, -1);
  }
});

test('Dönüşüm: dönmede açı yürür, alan ve boy korunur (girdiler karışsaydı küçülürdü)', () => {
  for (let T = DON_B[1]; T < DON_B[2]; T += 0.05) {
    const d = donusumDurum(T, DON_B, DON_S);
    assert.ok(Math.abs(det2(d.m) - 1) < 1e-9, `T=${T} det=${det2(d.m)}`);
    const [x, y] = uygula(d.m, 1, 0);
    assert.ok(Math.abs(Math.hypot(x, y) - 1) < 1e-9);
  }
  // Doğrusal karıştırma küçültür: 60° dönme ile birim matrisin orta noktası
  const a = donme(Math.PI / 3);
  const orta: M2 = [(a[0] + 1) / 2, (a[1] + 0) / 2, (a[2] + 0) / 2, (a[3] + 1) / 2];
  assert.ok(det2(orta) < 0.9);
});

test('Dönüşüm: her perde birim matrisle başlar ve biter (sahne zıplamaz)', () => {
  for (let i = 1; i < 4; i++) {
    const bas = donusumDurum(DON_B[i], DON_B, DON_S).m;
    const son = donusumDurum(DON_B[i] + DON_S[i] - 0.001, DON_B, DON_S).m;
    for (let k = 0; k < 4; k++) {
      assert.ok(Math.abs(bas[k] - BIRIM[k]) < 1e-9);
      assert.ok(Math.abs(son[k] - BIRIM[k]) < 1e-3);
    }
  }
});

test('Dönüşüm: 4. perdede ikinci sütun birinciyle aynı doğrultuya gelince det = 0, ötesinde det < 0', () => {
  const b4 = DON_B[4];
  const [a, c] = yol(5.4, DEMO_E1);
  const [bb, d] = yol(5.4, DEMO_E2);
  assert.ok(Math.abs(a * d - bb * c) < 1e-9);
  const d0 = donusumDurum(b4 + 5.4, DON_B, DON_S).m;
  assert.ok(Math.abs(det2(d0)) < 1e-9);
  const dn = donusumDurum(b4 + 10, DON_B, DON_S).m;
  assert.ok(det2(dn) < -0.2);
  assert.ok(donusumDurum(b4 + 11, DON_B, DON_S).serbest);
});

test('3×3: determinant ve tekil değerler (σ₁σ₂σ₃ = |det|)', () => {
  assert.equal(det3([1, 0, 0, 0, 1, 0, 0, 0, 1]), 1);
  const s = tekil3([2, 0, 0, 0, 3, 0, 0, 0, 0.5]);
  assert.ok(Math.abs(s[0] - 3) < 1e-9 && Math.abs(s[1] - 2) < 1e-9 && Math.abs(s[2] - 0.5) < 1e-9);
  const g = [1, 2, 3, 4, 5, 6, 7, 8, 10] as Parameters<typeof det3>[0];
  const t = tekil3(g);
  assert.ok(Math.abs(t[0] * t[1] * t[2] - Math.abs(det3(g))) < 1e-9);
  // dönme: hepsi 1
  const r = tekil3([0.8, -0.6, 0, 0.6, 0.8, 0, 0, 0, 1]);
  assert.ok(r.every((v) => Math.abs(v - 1) < 1e-9));
  // det = 0: en küçük tekil değer 0
  assert.ok(tekil3([1, 0, 0, 0, 1, 0, 0, 0, 0])[2] < 1e-9);
});

test('Kamera karışımı: u=0 ve u=1 uçları yakalar', () => {
  const a = aralikKamera(1000, 500, 0, 0, 5, 2.5);
  const b = aralikKamera(1000, 500, 1, 1, 0.5, 0.25);
  const k0 = kameraKaristir(a, b, 0, 1000, 500);
  const k1 = kameraKaristir(a, b, 1, 1000, 500);
  assert.ok(Math.abs(k0.sx - a.sx) < 1e-9);
  assert.ok(Math.abs(k1.sx / b.sx - 1) < 1e-9);
  assert.ok(yumusak(dilim(0.5, 0, 1)) === 0.5);
});
