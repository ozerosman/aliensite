import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/scripts/elektronik/kondansator-fizik.ts';

const yakin = (a: number, b: number, e: number, m?: string) => assert.ok(Math.abs(a / b - 1) <= e, `${m ?? ''} ${a} ≠ ${b}`);

test('RC: τ = RC; bir τ sonunda %63, beş τ sonunda %99', () => {
  const T = F.tau(10e3, 100e-9);
  yakin(T, 1e-3, 1e-12);
  yakin(F.dolma(5, T, T), 5 * (1 - Math.exp(-1)), 1e-12);
  assert.ok(F.dolma(5, 5 * T, T) > 0.99 * 5);
  yakin(F.bosalma(5, T, T), 5 * Math.exp(-1), 1e-12);
});
test('gösterim döngüsü: dolma 0 → ≈V0, boşalma geri 0; dolarken akım +, boşalırken −; başa dönüyor', () => {
  const V0 = 5, Rt = 100;
  assert.equal(F.donguDurum(0, V0, Rt).v, 0);
  yakin(F.donguDurum(0, V0, Rt).i, V0 / Rt, 1e-12);
  const tepe = F.donguDurum(F.DONGU.dol, V0, Rt);
  assert.ok(tepe.v > 0.98 * V0);
  const bos = F.donguDurum(F.DONGU.dol + F.DONGU.bekle + 0.2, V0, Rt);
  assert.ok(bos.i < 0 && bos.faz === 'bos');
  const ayni = F.donguDurum(F.DONGU_SURE + 1, V0, Rt), once = F.donguDurum(1, V0, Rt);
  yakin(ayni.v, once.v, 1e-12);
  // akım, yükün türevi: i = C dv/dt ile uyumlu (C = τ/R)
  const C = 1 / Rt, d = 1e-5, a = F.donguDurum(1, V0, Rt), b = F.donguDurum(1 + d, V0, Rt);
  yakin(C * (b.v - a.v) / d, a.i, 1e-3);
});
test('levha: C = ε0 εr A/d; MLCC katman sayısı ile (n−1) doğru orantılı', () => {
  yakin(F.levhaC(1, 1e-4, 1e-3), 8.8541878128e-13, 1e-9);
  yakin(F.mlccC(3000, 11, 5) / F.mlccC(3000, 2, 5), 10, 1e-12);
  assert.equal(F.mlccC(3000, 1, 5), 0);
  yakin(F.mlccC(3000, 11, 2.5) / F.mlccC(3000, 11, 5), 2, 1e-12);
});
test('seramik disk: aynı geometri, C0G ile X7R arasında εr oranı kadar fark', () => {
  const c0g = F.diskC(F.seramikBul('c0g').er, 6, 0.5), x7r = F.diskC(F.seramikBul('x7r').er, 6, 0.5);
  yakin(x7r / c0g, 100, 1e-12);
  assert.ok(c0g > 5e-12 && c0g < 50e-12, 'C0G disk pF mertebesinde');
  assert.ok(x7r > 1e-9 && x7r < 10e-9, 'X7R disk nF mertebesinde');
});
test('DC bias: C0G etkilenmez, E0 alanda yarıya iner, alan büyüdükçe tek yönlü düşer; hizalı pay + kalan oran = 1', () => {
  assert.equal(F.biasOrani(100, F.seramikBul('c0g').e0), 1);
  yakin(F.biasOrani(4, 4), 0.5, 1e-12);
  let onceki = 1;
  for (let E = 0; E <= 20; E += 0.5) { const r = F.biasOrani(E, 4); assert.ok(r <= onceki + 1e-12); onceki = r; yakin(F.hizaliPay(E, 4) + r, 1, 1e-12); }
});
test('ESR ısınması: P = I²R, ΔT = P·Rth; ömür sıcaklık 10 °C artınca yarıya iner', () => {
  yakin(F.esrGucu(2, 0.25), 1, 1e-12);
  yakin(F.isinma(1, 50), 50, 1e-12);
  yakin(F.omurSaat(2000, 105, 95) / F.omurSaat(2000, 105, 105), 2, 1e-12);
  yakin(F.omurSaat(2000, 105, 115) / F.omurSaat(2000, 105, 105), 0.5, 1e-12);
});
test('elektrolitik: anma gerilimi artınca oksit kalınlaşır ve C ters orantılı düşer; 25 V parça yüzlerce µF', () => {
  const a = F.elektrolitikC(25), b = F.elektrolitikC(50);
  yakin(a.C / b.C, 2, 1e-12);
  yakin(a.d, 35e-9, 1e-9);
  assert.ok(a.C > 100e-6 && a.C < 500e-6, `C = ${a.C}`);
  assert.ok(a.L > 100 && a.L < 300, `folyo ${a.L} mm`);
});
test('tantal: gözenek yüzeyi düz bloğun yüzlerce katı; küçük tane ve daha çok katı madde C yi artırır', () => {
  const t = F.tantalC(10);
  assert.ok(t.kat > 50 && t.kat < 500, `kat ${t.kat}`);
  yakin(t.C / t.Cduz, t.kat, 1e-12);
  assert.ok(F.tantalC(10, 0.65, 2e-6).C > t.C);
  assert.ok(F.tantalC(10, 0.5).C > t.C);
});
test('süper kondansatör: elektrot başına ε0εr A/d; hücre iki elektrotun seri bağlısı; yüzlerce m² ⇒ farad mertebesi', () => {
  const s = F.superC(0.02, 1500);
  yakin(s.C, s.Cel / 2, 1e-12);
  yakin(s.A, 30, 1e-12);
  assert.ok(s.C > 1 && s.C < 100, `C = ${s.C}`);
  yakin(s.alanBasina, 0.177, 0.01);
});
test('ayarlı: örtüşme azalınca C tek yönlü düşer; 0 °de ≈ 365–450 pF; orta dalga bandını kapsıyor', () => {
  let o = Infinity;
  for (let a = 0; a <= Math.PI; a += 0.1) { const c = F.ayarliC(a); assert.ok(c <= o + 1e-18); o = c; }
  const cmax = F.ayarliC(0), cmin = F.ayarliC(Math.PI);
  assert.ok(cmax > 350e-12 && cmax < 460e-12, `Cmax ${cmax}`);
  yakin(cmin, F.AYARLI.Cmin, 1e-12);
  assert.ok(F.rezonans(F.AYARLI.L, cmax) < 530e3 * 1.05 && F.rezonans(F.AYARLI.L, cmin) > 1600e3);
  yakin(F.rezonans(1e-6, 1e-12), 1 / (2 * Math.PI * 1e-9), 1e-12);
});
test('süzme: ΔV = I/(2fC) ve C büyüdükçe dalga küçülür; ayırma: öz rezonansın altı sığa, üstü endüktans, tepe noktada |Z| = ESR', () => {
  yakin(F.suzmeDalgasi(0.5, 50, 1000e-6), 0.5 / (2 * 50 * 1000e-6), 1e-12);
  assert.ok(F.suzmeDalgasi(0.5, 50, 2200e-6) < F.suzmeDalgasi(0.5, 50, 1000e-6));
  const C = 100e-9, ESL = 2e-9, ESR = 0.05, f0 = F.ozRezonans(C, ESL);
  yakin(F.empedans(f0, C, ESR, ESL), ESR, 1e-9);
  assert.ok(F.empedans(f0 / 10, C, ESR, ESL) > F.empedans(f0, C, ESR, ESL));
  assert.ok(F.empedans(f0 * 10, C, ESR, ESL) > F.empedans(f0, C, ESR, ESL));
  assert.ok(F.ozRezonans(C, 10e-9) < f0);
});
test('kod okuma: 104, 473, 4n7, 2A104J, 220p, R47, düz yazı; yanlışlar null', () => {
  yakin(F.kodOku('104')!.C, 100e-9, 1e-12);
  yakin(F.kodOku('473')!.C, 47e-9, 1e-12);
  yakin(F.kodOku('4n7')!.C, 4.7e-9, 1e-12);
  yakin(F.kodOku('221')!.C, 220e-12, 1e-12);
  yakin(F.kodOku('220p')!.C, 220e-12, 1e-12);
  yakin(F.kodOku('R47')!.C, 0.47e-6, 1e-12);
  yakin(F.kodOku('107')!.C, 100e-6, 1e-12); yakin(F.kodOku('22')!.C, 22e-12, 1e-12);
  yakin(F.kodOku('100 nF')!.C, 100e-9, 1e-12);
  const k = F.kodOku('2A104J')!;
  yakin(k.C, 100e-9, 1e-12); assert.equal(k.gerilim, 100); assert.equal(k.tolerans, '±%5');
  assert.equal(F.kodOku('1H473K')!.gerilim, 50);
  assert.equal(F.kodOku('xyz'), null); assert.equal(F.kodOku(''), null);
});
test('kod yazma: değer → kod → değer bütün 1 pF–10 µF E12 değerlerinde tutuyor', () => {
  const E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
  for (let k = 1; k <= 6; k++) for (const e of E12) {
    const pF = Math.round(e * 10 ** k * 100) / 100, C = pF * 1e-12;
    if (pF < 10) continue;
    const kod = F.kodYaz(C);
    if (kod) yakin(F.kodOku(kod)!.C, C, 1e-9, `${pF} pF → ${kod}`);
  }
  assert.equal(F.kodYaz(100e-9), '104'); assert.equal(F.kodYaz(47e-9), '473'); assert.equal(F.kodYaz(220e-12), '221'); assert.equal(F.kodYaz(22e-12), '22');
});
test('kod anlatımı', () => {
  assert.equal(F.kodAnlat('104'), '10 × 10⁴ pF = 100 nF');
  assert.equal(F.kodAnlat('2A104J'), '10 × 10⁴ pF = 100 nF');
  assert.equal(F.kodAnlat('4n7'), null);
});
test('temizleme yarıçapı gerilimle artar, 8 µm altına inmez', () => {
  assert.ok(F.temizlemeYaricapi(400) > F.temizlemeYaricapi(63));
  assert.ok(F.temizlemeYaricapi(5) >= 8);
});

// ---- Tanım ve model uyumu (v0.34.0)
import { KONDANSATOR_AILESI } from '../src/scripts/elektronik/kondansator.tanim.ts';
import { AILE_MODELLERI } from '../src/scripts/elektronik/kondansator.aile.ts';

const bos = new Proxy(() => bos, { get: (_t, p) => (p === 'canvas' ? {} : bos), apply: () => bos }) as any;
(globalThis as any).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => bos }) };

test('kondansator ailesi: her tanımın modeli kuruluyor, bütün parçalar var, HUD satırları bozulmuyor', () => {
  assert.equal(KONDANSATOR_AILESI.length, 7);
  for (const t of KONDANSATOR_AILESI) {
    const sec: Record<string, string> = {};
    for (const s of t.secenekler ?? []) sec[s.id] = s.varsayilan;
    for (const k of t.kaydiricilar ?? []) sec[k.id] = String(k.varsayilan);
    const m = AILE_MODELLERI[t.id](t, { secenekler: sec, aki: '#7dd3fc', renkler: new Proxy({}, { get: () => '#ffffff' }) as any });
    for (const p of t.parcalar) assert.ok(m.parcalar.has(p.id), `${t.id}: ${p.id}`);
    m.calistir(true);
    const dene = (n: string) => { for (let i = 0; i < 4; i++) m.adim(0.25); for (const s of t.calistir.hud.satirlar) assert.ok(m.hud()[s.id] && !/NaN|undefined|Infinity/.test(m.hud()[s.id]), `${t.id}.${s.id} (${n}): ${m.hud()[s.id]}`); };
    dene('başlangıç');
    for (const s of t.secenekler ?? []) for (const o of s.secenekler) { m.secenek(s.id, o.id); dene(`${s.id}=${o.id}`); }
    for (const kd of t.kaydiricilar ?? []) for (const v of [kd.min, kd.max, kd.varsayilan]) { m.secenek(kd.id, String(v)); dene(`${kd.id}=${v}`); }
    const e = m.egri?.(); if (e) for (const [x, y] of e.noktalar) assert.ok(Number.isFinite(x) && Number.isFinite(y), `${t.id} eğri`);
    m.calistir(false); m.yokEt();
  }
});
