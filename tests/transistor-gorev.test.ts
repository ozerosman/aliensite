import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/scripts/elektronik/transistor-gorev.ts';
import * as F from '../src/scripts/elektronik/transistor-fizik.ts';

test('BJT görevi: ideal çıkış çalışma noktasının çevresinde, aralığın içinde', () => {
  for (const tur of ['bjt-npn', 'bjt-pnp'] as const) {
    const g = G.GOREVLER[tur];
    const h = G.hedefIzi(g);
    const [a, b] = g.cikisAralik;
    for (const v of h) assert.ok(v > a && v < b, `${tur}: ${v}`);
    const ort = h.reduce((s, v) => s + v, 0) / h.length;
    assert.ok(Math.abs(ort - g.baslangic * b) < 1.5e-3, 'başlangıç konumu çalışma noktasında');
  }
});

test('BJT görevi: giriş birkaç mV, çıkış mA mertebesinde dalgalanır', () => {
  const g = G.GOREVLER['bjt-npn'];
  let girMax = 0, cikMin = 1, cikMax = 0;
  for (let i = 0; i < G.KARE; i++) { const t = i / G.ORNEK; girMax = Math.max(girMax, Math.abs(g.giris(t))); const y = g.hedef(t); cikMin = Math.min(cikMin, y); cikMax = Math.max(cikMax, y); }
  assert.ok(girMax > 3e-3 && girMax < 12e-3, `giriş ${girMax}`);
  assert.ok(cikMax - cikMin > 2e-3 && cikMax - cikMin < 12e-3, `çıkış genişliği ${cikMax - cikMin}`);
});

test('PNP girişi NPN ile ters çevrilmiş: aynı baz akımında Vb ters yönde', () => {
  const n = G.GOREVLER['bjt-npn'], p = G.GOREVLER['bjt-pnp'];
  // Akım artınca NPN'de baz yukarı, PNP'de aşağı gider
  let t = 0;
  for (let i = 0; i < G.KARE; i++) if (G.bjtDIb(i / G.ORNEK) > G.bjtDIb(t)) t = i / G.ORNEK;
  assert.ok(n.giris(t) > 0 && p.giris(t) < 0);
});

test('Parça BJT izi: ideale yakın ama doğrusal değil (birkaç yüzde sapma)', () => {
  const g = G.GOREVLER['bjt-npn'];
  const s = G.sapma(G.parcaIzi(g), G.hedefIzi(g), 90);
  assert.ok(s > 0.2 && s < 12, `parça sapması %${s}`);
});

test('Hiç dokunmayan el (kol çalışma noktasında) büyük sapma verir', () => {
  const g = G.GOREVLER['bjt-npn'];
  const el = new Float32Array(G.KARE).fill(g.baslangic * g.cikisAralik[1]);
  assert.ok(G.sapma(el, G.hedefIzi(g), 90) > 90);
});

test('MOSFET: ayarlı dirençle akım beslemeyle birlikte sallanır, kapıyla tutulan akım hemen hemen sabit', () => {
  for (const tur of ['mosfet-n', 'mosfet-p'] as const) {
    const g = G.GOREVLER[tur];
    const n = tur === 'mosfet-n';
    const c = n ? G.MOS_DEVRE.n : G.MOS_DEVRE.p;
    // El: sabit direnç (Vcc = 11 V'ta hedef akım)
    const rh = 11 / c.hedef - c.rm;
    const u = rh / c.rhMax;
    let kolMin = 1, kolMax = 0;
    for (let i = 0; i < G.KARE; i++) { const y = g.elYanit(u, i / G.ORNEK); kolMin = Math.min(kolMin, y); kolMax = Math.max(kolMax, y); }
    assert.ok(kolMax / kolMin > 1.4, `${tur}: elin akımı beslemeyle sallanıyor (${kolMin}…${kolMax})`);
    // Parça: kapı gerilimini bir kez bulup sabit tut
    let a = 0, b = 1;
    for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (g.parca(0, m) < c.hedef) a = m; else b = m; }
    const uK = (a + b) / 2;
    const iz = G.parcaIzi(g, uK);
    let mn = 1, mx = 0;
    for (const v of iz) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
    assert.ok(mx / mn < 1.12, `${tur}: kapı tutarken akım ${mn}…${mx}`);
    const hedef = G.hedefIzi(g);
    assert.ok(G.sapma(iz, hedef) < 12, `${tur}: sapma ${G.sapma(iz, hedef)}`);
    // Parçanın sınırı: güç Pd'yi aşmasın
    const p = n ? F.N7000 : F.BS250;
    for (let i = 0; i < G.KARE; i += 10) { const t = i / G.ORNEK; const nk = F.mosYuk(p, G.mosVgs(n, uK), G.mosVcc(t), c.rm); assert.ok(F.mosGuc(nk) < p.Pd, `${tur}: güç ${F.mosGuc(nk)}`); }
  }
});

test('Taban: tepe 0,06 V alçalınca geçiş olasılığı e^(0,06/VT) ≈ 10 kat artar; eğim ≈ 60 mV/dekad', () => {
  const nok: [number, number][] = [];
  for (const v of [0.58, 0.6, 0.62, 0.64, 0.66, 0.68]) {
    const t = new G.BjtTaban(3);
    t.vbe = v;
    let k = 0;
    for (let i = 0; i < 40000; i++) k += t.gec(G.ADAY);
    nok.push([v, k / (40000 * G.ADAY)]);
  }
  const m = G.mvDekad(nok);
  assert.ok(Math.abs(m - 59.5) < 4, `mV/dekad ${m}`);
});

test('Taban: baz içi yürüyüşten β ≈ 220 ve genişlik 2 kat olunca β ≈ 4 kat düşer', () => {
  const sayim = (genislik: number) => {
    const t = new G.BjtTaban(11);
    t.genislik = genislik;
    for (let i = 0; i < 90000; i++) t.kaydet(t.yuru().sonuc);
    return t;
  };
  const a = sayim(1), b = sayim(2);
  assert.ok(Math.abs(a.beta - 220) / 220 < 0.25, `β ${a.beta} ± ${a.betaHata}`);
  const oran = a.beta / b.beta;
  assert.ok(oran > 3 && oran < 5.2, `β oranı ${oran}`);
});

test('Taban: hizli() sayaçları tutarlı tutar', () => {
  const t = new G.BjtTaban(5);
  t.vbe = 0.68;
  for (let i = 0; i < 20; i++) t.hizli(10);
  assert.equal(t.nEnj, t.nKol + t.nBaz);
  assert.ok(t.nEnj > 100);
});

test('MOSFET taban: kapı yükü iyon + elektrona bölünür; sayımdan akım modelle uyuşur', () => {
  const t = new G.MosTaban(F.N7000, 3);
  t.vgs = 5; t.vds = 5;
  assert.equal(t.nIyon + t.nE, t.nG);
  assert.ok(t.nE > 100 && t.nE < t.nG);
  t.sifirla(); t.hizli(1e-9);
  const beklenen = F.mosId(F.N7000, 5, 5);
  assert.ok(Math.abs(t.akimSayim / beklenen - 1) < 0.05, `sayım ${t.akimSayim} model ${beklenen}`);
});

test('MOSFET taban: eşiğin altında kanalda neredeyse hiç elektron yok; sıkışmada savak ucu boşalır', () => {
  const t = new G.MosTaban(F.N7000, 3);
  t.vgs = 1; t.vds = 1;
  assert.ok(t.nE < 5, `nE ${t.nE}`);
  t.vgs = 6; t.vds = 0.2; const omik = t.nE;
  t.vds = 9; assert.ok(t.nE < omik, 'sıkışmada kanal elektronu azalmalı');
  assert.ok(G.mosGenislik(F.N7000) > 1e-3 && G.mosGenislik(F.N7000) < 1e-1);
});
