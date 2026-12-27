import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../src/scripts/astronomi/gokyuzu.ts';
import { ogleYuk, gunesDik, gunesBoylamMs } from '../src/scripts/astronomi/bakis.ts';
import { TAKIMLAR, YERLER } from '../src/data/astronomi/takimyildizlar.ts';
const V = JSON.parse(readFileSync(new URL('../public/astronomi/gokyuzu.json', import.meta.url), 'utf8'));
const yakin = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a - b) < e, `${m} ${a} ≠ ${b}`);
const ANK = YERLER[0];
const bul = (ad: string) => { const i = Number(Object.keys(V.ad).find((k) => V.ad[k][0] === ad)); return { i, ra: V.yildiz[6 * i] / 1000, dec: V.yildiz[6 * i + 1] / 1000, pc: V.yildiz[6 * i + 4] / 10 }; };

test('ufuk koordinatı: Meeus örnek 13.b (Venüs, Washington, 10 Nisan 1987 19:21)', () => {
  const v = G.carp(G.ufka(Date.UTC(1987, 3, 10, 19, 21), { enlem: 38.921389, boylam: -77.065556 }), G.yon(347.3193375, -6.719892));
  yakin(G.yukseklik(v), 15.1249, 0.01); yakin(G.azimut(v), 248.0337, 0.01);
});
test('Kutup Yıldızı hep enlem kadar yüksekte, kuzeyde', () => {
  const p = bul('Polaris');
  for (let s = 0; s < 24; s += 3) { const v = G.carp(G.gokMatrisi(Date.UTC(2026, 11, 25, s), ANK), G.yon(p.ra, p.dec)); yakin(G.yukseklik(v), ANK.enlem, 0.8); assert.ok(Math.min(G.azimut(v), 360 - G.azimut(v)) < 1.1); }
});
test('Güneş öğlen v0.20.2’deki yükseklikle aynı; Ay ve Güneş tutulmada üst üste', () => {
  const t0 = Date.UTC(2026, 5, 21); let en = -90;
  for (let d = 0; d < 1440; d++) en = Math.max(en, G.gunesYuk(t0 + d * 60000, ANK));
  yakin(en, ogleYuk(ANK.enlem, gunesDik(23.44, gunesBoylamMs(t0 + 36e6))), 0.05);
  const t = Date.UTC(2026, 7, 12, 18, 29), y = { enlem: 42.34, boylam: -3.7 }, M = G.gokMatrisi(t, y); // Burgos, 12 Ağustos 2026 tam tutulma
  yakin(Math.acos(G.nokta(G.ayUfukta(t, M), G.carp(M, G.gunesYonu(t)))) * 57.3, 0, 0.12);
});
test('88 takımyıldızı: adlar, çizgiler, bilinen uzaklıklar', () => {
  assert.equal(V.takim.length, 88);
  for (const k of V.takim) { assert.ok(TAKIMLAR[k], k); assert.ok(V.cizgi[k].length, k); }
  yakin(bul('Sirius').pc * G.PC_IY, 8.6, 0.2); yakin(bul('Vega').pc * G.PC_IY, 25, 0.5); yakin(bul('Sirius').dec, -16.716, 0.01);
});
test('görünürlük: Kraliçe Ankara’da batmaz, Büyük Ayı’nın kuyruğu (Alkaid) ufka değer, Güney Haçı doğmaz, Avcı doğar batar', () => {
  assert.equal(G.gorunurluk(39.93, 56, 64), 'hep');
  assert.equal(G.gorunurluk(39.93, 49.3, 61.8), 'dogar'); // sınır 50,07°
  assert.equal(G.gorunurluk(39.93, -63, -57), 'hic');
  assert.equal(G.gorunurluk(39.93, -10, 10), 'dogar');
  assert.equal(G.gorunurluk(-33.9, 50, 62), 'kismi');
  assert.equal(G.gorunurluk(39.93, -56, -46), 'kismi');
});
test('Avcı’nın en iyi zamanı kış', () => {
  const e = G.enIyiAn(G.yon(84, 0), ANK, Date.UTC(2026, 5, 1))!;
  const ay = new Date(e.ms).getUTCMonth(); assert.ok(ay === 11 || ay <= 1, String(ay)); assert.ok(e.yuk > 48);
  assert.equal(G.enIyiAn(G.yon(187, -60), ANK, Date.UTC(2026, 5, 1)), null);
});
test('saat dilimi gidiş dönüş; stereografik gidiş dönüş; kamera dik', () => {
  for (const y of YERLER) { const s = Date.UTC(2026, 6, 4, 22, 30); yakin(G.yerelden(s, y.dilim) + G.dilimFarki(G.yerelden(s, y.dilim), y.dilim), s, 1); }
  const v = G.birim([0.3, -0.4, 0.6]), p = G.stereo(v)!; G.stereoTers(...p).forEach((x, i) => yakin(x, v[i], 1e-12));
  const M = G.kamera(180, 20), g = G.carp(M, [0, -Math.cos(20 / 57.29578), Math.sin(20 / 57.29578)]); yakin(g[2], 1, 1e-6);
});
test('yandan bakış: t = 0’da kamera Güneş’te, bildiğimiz yöne bakıyor', () => {
  const m = G.yon(84, 0), k = G.yanKamera(m, 200, 600, 0, 10, 0.3);
  yakin(Math.hypot(...k.yer), 0, 1e-9); yakin(G.nokta(k.M[2], m), 1, 1e-9); assert.ok(k.M[1][2] > 0.99);
  const y = G.yanKamera(m, 200, 600, 1, 0, 0.3); yakin(G.nokta(y.M[2], m), 0, 1e-9);
});

test('çizim sırası: 88 şeklin her çizgisi bir kez, her parça varılmış bir yıldızdan çıkar', () => {
  for (const [k, yollar] of Object.entries(V.cizgi as Record<string, number[][]>)) {
    const an = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`), hepsi = new Set<string>(); for (const p of yollar) for (let i = 1; i < p.length; i++) hepsi.add(an(p[i - 1], p[i]));
    const S = G.cizimSirasi(yollar), vardi = new Set<number>(); let kopuk = 0; for (const [a, b] of S) { if (!vardi.has(a)) kopuk++; vardi.add(a).add(b); }
    assert.equal(S.length, hepsi.size, k); assert.deepEqual(new Set(S.map(([a, b]) => an(a, b))), hepsi, k);
    // Kopuk parça sayısı kadar yeni başlangıç olur
    const kume = new Map<number, number>(), bul = (x: number): number => (kume.get(x) === x ? x : bul(kume.get(x)!)); for (const v of vardi) kume.set(v, v); for (const [a, b] of S) kume.set(bul(a), bul(b)); assert.equal(kopuk, [...vardi].filter((v) => bul(v) === v).length, k);
  }
});
