import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Benzetim, dcCoz, type Devre, type Eleman } from '../src/scripts/elektronik/lab/cozucu.ts';
import { DIYOT, ledParam } from '../src/scripts/elektronik/lab/devre.ts';
import { N3904 } from '../src/scripts/elektronik/transistor-fizik.ts';
import {
  AKTIF_BUZZER,
  MOTOR,
  PASIF_BUZZER,
  RAF_DIYOT,
  ROLE,
  aktifBuzzerDurum,
  aktifBuzzerEleman,
  buzzerSPL,
  diyotEleman,
  motorDurum,
  motorEleman,
  ne555Durum,
  ne555Eleman,
  pasifBuzzerDurum,
  pasifBuzzerEleman,
  roleDurum,
  roleEleman,
} from '../src/scripts/elektronik/lab/raf-parcalari.ts';

const sabit = (v: number) => (_t: number) => v;
const yakin = (a: number, b: number, e: number, m = '') =>
  assert.ok(Math.abs(a - b) <= Math.abs(b) * e, `${m}: çıkan ${a}, beklenen ${b} (fark %${(Math.abs(a - b) / Math.abs(b) * 100).toFixed(3)})`);

// ================================================================ ZENER & SCHOTTKY (05'in tablosu)
test('Zener 1N4733A ters kırılma: 49 mA → 5,10 V, 10 mA → 4,75 V, 1 mA → 4,48 V', () => {
  const noktalar: [number, number][] = [
    [0.049, 5.10],
    [0.010, 4.75],
    [0.001, 4.48],
  ];
  for (const [hedefI, beklenenV] of noktalar) {
    // Yüksek gerilimli CC kaynağı ile Zener'den tam akım geçir (anot=0, katot=1 → ters yön)
    const d: Devre = {
      n: 2,
      el: [
        { t: 'V', a: 1, b: 0, f: sabit(20), rs: 0.01, ilim: hedefI },
        ...diyotEleman('1N4733A', [0, 1]),
      ],
    };
    const r = dcCoz(d);
    assert.ok(r.yakinsadi, `I=${hedefI}`);
    yakin(r.v[1], beklenenV, 0.01, `Zener ${hedefI * 1e3} mA`);
    yakin(-r.akim[1], hedefI, 1e-4, `Zener akım ${hedefI * 1e3} mA`);
  }
});

test('9 V pil (rs = 1,7 Ω), 220 Ω ve ters Zener: 4,85 V · 18,7 mA; paralel 1 kΩ ile 4,80 V · 14,1 mA', () => {
  const d1: Devre = {
    n: 3,
    el: [
      { t: 'V', a: 1, b: 0, f: sabit(9), rs: 1.7 },
      { t: 'R', a: 1, b: 2, r: 220 },
      ...diyotEleman('1N4733A', [0, 2]),
    ],
  };
  const r1 = dcCoz(d1);
  assert.ok(r1.yakinsadi);
  yakin(r1.v[2], 4.85, 0.01, 'Zener V (yüksüz)');
  yakin(-r1.akim[2], 0.0187, 0.01, 'Zener I (yüksüz)');

  const d2: Devre = {
    n: 3,
    el: [
      { t: 'V', a: 1, b: 0, f: sabit(9), rs: 1.7 },
      { t: 'R', a: 1, b: 2, r: 220 },
      ...diyotEleman('1N4733A', [0, 2]),
      { t: 'R', a: 2, b: 0, r: 1000 },
    ],
  };
  const r2 = dcCoz(d2);
  assert.ok(r2.yakinsadi);
  yakin(r2.v[2], 4.80, 0.01, 'Zener V (1 kΩ yük)');
  yakin(-r2.akim[2], 0.0141, 0.01, 'Zener I (1 kΩ yük)');
});

test('Schottky 1N5819 ileri 20 mA: 0,281 V; 1N4007 ve 1N4148 değişmeden kalır', () => {
  const d: Devre = {
    n: 2,
    el: [
      { t: 'V', a: 1, b: 0, f: sabit(5), rs: 0.01, ilim: 0.02 },
      ...diyotEleman('1N5819', [1, 0]),
    ],
  };
  const r = dcCoz(d);
  assert.ok(r.yakinsadi);
  yakin(r.v[1], 0.281, 0.01, '1N5819 Vf @ 20 mA');

  // 1N4007 ve 1N4148 (bv yok): ileri ve ters gerilimde eski davranış bire bir korunur
  for (const ad of ['1N4007', '1N4148'] as const) {
    const p = DIYOT[ad];
    const ileri = dcCoz({
      n: 3,
      el: [
        { t: 'V', a: 1, b: 0, f: sabit(5), rs: 1e-6 },
        { t: 'R', a: 1, b: 2, r: 1000 },
        { t: 'D', a: 2, b: 0, is: p.is, n: p.n },
      ],
    });
    assert.ok(ileri.yakinsadi);
    assert.ok(ileri.v[2] > 0.55 && ileri.v[2] < 0.75, `${ad} ileri Vf = ${ileri.v[2]}`);
    const ters = dcCoz({
      n: 3,
      el: [
        { t: 'V', a: 1, b: 0, f: sabit(12), rs: 1e-6 },
        { t: 'R', a: 1, b: 2, r: 1000 },
        { t: 'D', a: 0, b: 2, is: p.is, n: p.n },
      ],
    });
    assert.ok(ters.yakinsadi);
    assert.ok(Math.abs(ters.akim[2]) < 1e-7, `${ad} ters delinmez`);
    yakin(ters.v[2], 12, 1e-5, `${ad} ters V`);
  }
});

test('Zener sinüs 20 Vpp ile kırılma ve ileri dalda yakınsıyor', () => {
  const f = 1000;
  const d: Devre = {
    n: 3,
    el: [
      { t: 'V', a: 1, b: 0, f: (t) => 10 * Math.sin(2 * Math.PI * f * t), rs: 1e-3 },
      { t: 'R', a: 1, b: 2, r: 220 },
      ...diyotEleman('1N4733A', [0, 2]),
    ],
  };
  const b = new Benzetim(d);
  b.sifirla();
  let vMax = -Infinity, vMin = Infinity;
  const ok = b.kos(0, 2 / f, 1 / (f * 200), (_t, s) => {
    vMax = Math.max(vMax, s.v[2]);
    vMin = Math.min(vMin, s.v[2]);
  });
  assert.ok(ok, '20 Vpp sinüs yakınsamalı');
  assert.ok(vMax > 4.7 && vMax < 5.3, `Zener pozitif kırpma ${vMax}`);
  assert.ok(vMin < -0.6 && vMin > -1.2, `Zener ileri kırpma ${vMin}`);
  assert.equal(RAF_DIYOT['1N4733A'].bv, 4.855);
});

// ================================================================ DC MOTOR (FA-130RA-2270)
test('Motor yüksüz (1,5 V ve 3 V) ve mil tutulu (1,5 V)', () => {
  // 1,5 V yüksüz
  let n = 2;
  const el1: Eleman[] = [{ t: 'V', a: 1, b: 0, f: sabit(1.5), rs: 1e-6 }, ...motorEleman([1, 0], () => n++)];
  const r1 = dcCoz({ n, el: el1 });
  assert.ok(r1.yakinsadi);
  const m1 = motorDurum(r1.v, r1.akim, el1, 1);
  yakin(m1.akim, 0.200, 0.01, 'Motor 1,5 V akım');
  yakin(m1.devir, 9100, 0.01, 'Motor 1,5 V devir');
  assert.equal(m1.yon, 1);

  // 3 V yüksüz
  n = 2;
  const el2: Eleman[] = [{ t: 'V', a: 1, b: 0, f: sabit(3), rs: 1e-6 }, ...motorEleman([1, 0], () => n++)];
  const r2 = dcCoz({ n, el: el2 });
  assert.ok(r2.yakinsadi);
  const m2 = motorDurum(r2.v, r2.akim, el2, 1);
  yakin(m2.akim, 0.400, 0.01, 'Motor 3 V akım');
  yakin(m2.devir, 18200, 0.01, 'Motor 3 V devir');

  // Ters kutup yönü çevirir
  n = 2;
  const elTers: Eleman[] = [{ t: 'V', a: 1, b: 0, f: sabit(-1.5), rs: 1e-6 }, ...motorEleman([1, 0], () => n++)];
  const rTers = dcCoz({ n, el: elTers });
  const mTers = motorDurum(rTers.v, rTers.akim, elTers, 1);
  yakin(mTers.devir, 9100, 0.01, 'Motor ters devir');
  assert.equal(mTers.yon, -1);

  // 1,5 V mil tutulu
  n = 2;
  const el3: Eleman[] = [{ t: 'V', a: 1, b: 0, f: sabit(1.5), rs: 1e-6 }, ...motorEleman([1, 0], () => n++, 0, true)];
  const r3 = dcCoz({ n, el: el3 });
  assert.ok(r3.yakinsadi);
  const m3 = motorDurum(r3.v, r3.akim, el3, 1);
  yakin(m3.akim, 2.20, 0.01, 'Motor 1,5 V mil tutulu akım');
  assert.ok(m3.devir < 20, `Mil tutulu devir ${m3.devir}`);

  // Yük (0,5) devri düşürür, akımı ve torku artırır
  n = 2;
  const elYuk: Eleman[] = [{ t: 'V', a: 1, b: 0, f: sabit(1.5), rs: 1e-6 }, ...motorEleman([1, 0], () => n++, 0.5, false)];
  const rYuk = dcCoz({ n, el: elYuk });
  const mYuk = motorDurum(rYuk.v, rYuk.akim, elYuk, 1);
  assert.ok(mYuk.devir < m1.devir && mYuk.akim > m1.akim && mYuk.tork > 0);
});

test('Motor kalkışı: zaman sabiti 30,3 ms (%3 içinde)', () => {
  let n = 2;
  const el: Eleman[] = [{ t: 'V', a: 1, b: 0, f: sabit(1.5), rs: 1e-6 }, ...motorEleman([1, 0], () => n++)];
  const d: Devre = { n, el };
  const b = new Benzetim(d);
  b.sifirla();
  const hedefEmk = 1.5 * (MOTOR.Rs / (MOTOR.R + MOTOR.Rs)) * (1 - Math.exp(-1));
  let tOnce = 0, vOnce = 0, tTau = NaN;
  const ok = b.kos(0, 0.12, 1e-4, (t, s) => {
    const emk = s.v[el[2].a] - s.v[el[2].b];
    if (Number.isNaN(tTau) && emk >= hedefEmk) {
      const f = (hedefEmk - vOnce) / (emk - vOnce);
      tTau = tOnce + f * (t - tOnce);
    }
    tOnce = t;
    vOnce = emk;
  });
  assert.ok(ok);
  assert.ok(Number.isFinite(tTau));
  yakin(tTau, 30.3e-3, 0.03, 'Motor kalkış zaman sabiti');
});

// ================================================================ RÖLE (SRD-05VDC-SL-C)
test('Röle: 5 V verilince 1,149 ms sonra çeker; NO ve NC aynı anda değişir', () => {
  // Düğümler: 1 = bobin +, 2 = kontak besleme (5 V), 3 = NO yük, 4 = NC yük
  const el: Eleman[] = [
    { t: 'V', a: 1, b: 0, f: sabit(5), rs: 1e-6 },
    { t: 'V', a: 2, b: 0, f: sabit(5), rs: 1e-6 },
    ...roleEleman([1, 0, 2, 3, 4], 2),
    { t: 'R', a: 3, b: 0, r: 1000 },
    { t: 'R', a: 4, b: 0, r: 1000 },
  ];
  const b = new Benzetim({ n: 5, el });
  b.sifirla();
  const ok = b.kos(0, 5e-3, 5e-5);
  assert.ok(ok);
  assert.equal(b.olaylar.length, 2, 'NO ve NC birer kez değişmeli');
  assert.equal(b.olaylar[0].t, b.olaylar[1].t, 'Aynı bobinin iki kontağı aynı anda değişmeli');
  yakin(b.olaylar[0].t, 1.149e-3, 0.01, 'Röle çekme süresi');
  assert.equal(b.olaylar[0].hal, true);
  assert.equal(b.olaylar[1].hal, true);
  const dur = roleDurum(b.sonAkim, 2, b.olaylar);
  assert.equal(dur.cekili, true);
  yakin(b.v[3], 5, 1e-2, 'NO kapalı → 5 V');
  assert.ok(b.v[4] < 1e-3, `NC açık → ~0 V (${b.v[4]})`);
});

test('Röle: 3,5 V ile çekmez; 5 V ile çekildikten sonra 3,5 V\'ta bırakmaz', () => {
  // 3,5 V sabit DC → çekmez
  const elDc: Eleman[] = [
    { t: 'V', a: 1, b: 0, f: sabit(3.5), rs: 1e-6 },
    { t: 'V', a: 2, b: 0, f: sabit(5), rs: 1e-6 },
    ...roleEleman([1, 0, 2, 3, 4], 2),
    { t: 'R', a: 3, b: 0, r: 1000 },
    { t: 'R', a: 4, b: 0, r: 1000 },
  ];
  const rDc = dcCoz({ n: 5, el: elDc });
  assert.ok(rDc.yakinsadi);
  assert.equal(roleDurum(rDc.akim, 2).cekili, false);
  assert.ok(rDc.v[3] < 1e-3, 'NO açık kalmalı');
  yakin(rDc.v[4], 5, 1e-2, 'NC kapalı kalmalı');

  // 0..5 ms arası 5 V, 5 ms'den sonra 3,5 V → çeker ve bırakmaz
  const tInis = 5e-3;
  const elH: Eleman[] = [
    {
      t: 'V', a: 1, b: 0,
      f: (t) => (t < tInis ? 5 : 3.5),
      rs: 1e-6,
      kenar: (t) => (t < tInis - 1e-12 ? tInis : Infinity),
    },
    { t: 'V', a: 2, b: 0, f: sabit(5), rs: 1e-6 },
    ...roleEleman([1, 0, 2, 3, 4], 2),
    { t: 'R', a: 3, b: 0, r: 1000 },
    { t: 'R', a: 4, b: 0, r: 1000 },
  ];
  const b = new Benzetim({ n: 5, el: elH });
  b.sifirla();
  assert.ok(b.kos(0, 12e-3, 1e-4));
  const dur = roleDurum(b.sonAkim, 2, b.olaylar);
  assert.equal(dur.cekili, true, '3,5 V\'a inince bırakmamalı');
  yakin(dur.bobinAkimi, 3.5 / ROLE.R, 0.01, 'Bobin akımı 50 mA');
  yakin(b.v[3], 5, 1e-2, 'NO hâlâ kapalı');
});

test('Röle: bobine ters 1N4007, besleme kesilince yaklaşık 1,26 ms sonra bırakır (%10 içinde)', () => {
  // Bobin: 1 → 2; seri anahtar (2 → 0) tKes'te açılır; ters 1N4007: anot=2, katot=1
  const tKes = 6e-3;
  const d1N4007 = DIYOT['1N4007'];
  const el: Eleman[] = [
    { t: 'V', a: 1, b: 0, f: sabit(5), rs: 1e-6 },
    ...roleEleman([1, 2, 1, 3, 4], 1),
    { t: 'D', a: 2, b: 1, is: d1N4007.is, n: d1N4007.n },
    { t: 'R', a: 3, b: 0, r: 1000 },
    { t: 'R', a: 4, b: 0, r: 1000 },
    // t < tKes iken 2'yi toprağa bağlayan düşük dirençli kaynak / anahtar yerine doğrudan 2. aşama:
    { t: 'S', a: 2, b: 0, kapali: true },
  ];
  const b = new Benzetim({ n: 5, el });
  b.sifirla();
  // Önce 6 ms 5 V ile çek ve kararlı akıma oturt
  assert.ok(b.kos(0, tKes, 5e-5));
  assert.equal(roleDurum(b.sonAkim, 1, b.olaylar).cekili, true);
  // Şimdi anahtarı aç (beslemeyi kes) ve bırakma anını ölç
  (el[el.length - 1] as Extract<Eleman, { t: 'S' }>).kapali = false;
  assert.ok(b.kos(tKes, tKes + 4e-3, 2e-5));
  const birak = b.olaylar.find((o) => o.el === 2 && o.hal === false);
  assert.ok(birak, 'Röle bırakma olayı oluşmalı');
  const dtBirak = birak.t - tKes;
  yakin(dtBirak, 1.26e-3, 0.10, 'Röle diyotlu bırakma süresi');
});

// ================================================================ BUZZER (AKTİF VE PASİF)
test('Buzzer: aktif 5 V (3 V üstü öter), pasif Murata (temel bileşenden SPL; DC\'de susar)', () => {
  // Aktif 5 V
  const dAktif5: Devre = { n: 2, el: [{ t: 'V', a: 1, b: 0, f: sabit(5), rs: 1e-6 }, ...aktifBuzzerEleman([1, 0])] };
  const r5 = dcCoz(dAktif5);
  const a5 = aktifBuzzerDurum(r5.v, [1, 0]);
  assert.equal(a5.otuyor, true);
  assert.equal(a5.frekans, AKTIF_BUZZER.f);
  yakin(a5.akim, 5 / AKTIF_BUZZER.R, 1e-4);

  const dAktif2: Devre = { n: 2, el: [{ t: 'V', a: 1, b: 0, f: sabit(2.5), rs: 1e-6 }, ...aktifBuzzerEleman([1, 0])] };
  assert.equal(aktifBuzzerDurum(dcCoz(dAktif2).v, [1, 0]).otuyor, false);

  // Pasif 4 kHz 1,5 V tepe sinüs → 70 dB SPL
  const f0 = PASIF_BUZZER.f0;
  const dPasif: Devre = {
    n: 3,
    el: [
      { t: 'V', a: 1, b: 0, f: (t) => 1.5 * Math.sin(2 * Math.PI * f0 * t), rs: 1 },
      { t: 'R', a: 1, b: 2, r: 100 },
      ...pasifBuzzerEleman([2, 0]),
    ],
  };
  const bP = new Benzetim(dPasif);
  bP.sifirla();
  const ts: number[] = [], vs: number[] = [];
  assert.ok(bP.kos(0, 6 / f0, 1 / (f0 * 80), (t, s) => {
    if (t >= 1 / f0) { ts.push(t); vs.push(s.v[2]); }
  }));
  const pDur = pasifBuzzerDurum(ts, vs);
  assert.equal(pDur.otuyor, true);
  yakin(pDur.frekans, f0, 0.01, 'Pasif buzzer frekans');
  yakin(pDur.vTepe, 1.5, 0.02, 'Pasif buzzer tepe');
  yakin(pDur.spl, buzzerSPL(f0, pDur.vTepe), 1e-6);
  yakin(pDur.spl, 70, 0.01, 'Pasif buzzer 4 kHz 1,5 V SPL');

  // Pasif buzzer sabit DC gerilimde ses çıkarmaz
  const dPasifDc: Devre = {
    n: 3,
    el: [
      { t: 'V', a: 1, b: 0, f: sabit(5), rs: 1 },
      { t: 'R', a: 1, b: 2, r: 100 },
      ...pasifBuzzerEleman([2, 0]),
    ],
  };
  const bDc = new Benzetim(dPasifDc);
  bDc.sifirla();
  bDc.adim(0, 1, 'dc');
  const tsDc: number[] = [], vsDc: number[] = [];
  assert.ok(bDc.kos(0, 2e-3, 1e-5, (t, s) => { tsDc.push(t); vsDc.push(s.v[2]); }));
  const pDc = pasifBuzzerDurum(tsDc, vsDc);
  assert.equal(pDc.otuyor, false);
  assert.equal(pDc.frekans, 0);
  assert.equal(pDc.spl, 0);
});

// ================================================================ NE555
/** Astable 555 devresi: 1=VCC, 2=DISCH, 3=C(TRIG+THRES), 4=CONT, 5=OUT. */
function astable555(Ra: number, Rb: number, C: number, Vcc: number): { devre: Devre; el555: number } {
  const el: Eleman[] = [
    { t: 'V', a: 1, b: 0, f: sabit(Vcc), rs: 1e-3 },
    { t: 'R', a: 1, b: 2, r: Ra },
    { t: 'R', a: 2, b: 3, r: Rb },
    { t: 'C', a: 3, b: 0, c: C },
    // 1:GND=0, 2:TRIG=3, 3:OUT=5, 4:RESET=1, 5:CONT=4, 6:THRES=3, 7:DISCH=2, 8:VCC=1
    ...ne555Eleman([0, 3, 5, 1, 4, 3, 2, 1]),
  ];
  return { devre: { n: 6, el }, el555: 4 };
}

test('555 astable: Ra 1 kΩ, Rb 10 kΩ, C 10 µF, 5 V (MNA tam analitik: 6,73 Hz · %51,3; tablo 6,86 Hz · %52,3)', () => {
  const Ra = 1e3, Rb = 10e3, C = 10e-6, Vcc = 5, Rd = 18.75;
  const { devre, el555 } = astable555(Ra, Rb, C, Vcc);
  // DC'de salınım bayrağı
  const dc = dcCoz(devre);
  assert.equal(dc.salinim, true, 'Astable 555 DC çözümünde salinim: true vermeli');

  const b = new Benzetim(devre);
  b.sifirla();
  assert.ok(b.kos(0, 0.75, 1e-3));
  const dur = ne555Durum(b.olaylar, el555);
  // Düşük fazda DISCH (18,75 Ω) ile Ra (1 kΩ) bölücü kurar: V_th = Vcc·Rd/(Ra+Rd) ≈ 92 mV, R_th = Ra∥Rd.
  // İş metnindeki 6,86 Hz · %52,3 sayısı V_th = 0 yaklaşımından (ne555-fizik.ts) gelir; gerçek MNA devresinin
  // tam analitik çözümü 6,731 Hz ve %51,32'dir (fark %1,9, raporda belirtilmiştir).
  const rTh = (Ra * Rd) / (Ra + Rd);
  const vOran = Rd / (Ra + Rd);
  const tY = (Ra + Rb) * C * Math.log(2);
  const tD = (Rb + rTh) * C * Math.log((2 / 3 - vOran) / (1 / 3 - vOran));
  const fAnalitik = 1 / (tY + tD);
  const dAnalitik = tY / (tY + tD);
  yakin(dur.frekans, fAnalitik, 0.01, '555 MNA tam analitik frekans');
  yakin(dur.doluluk, dAnalitik, 0.01, '555 MNA tam analitik doluluk');
});

test('555 astable: Ra 10 kΩ, Rb 68 kΩ, C 10 nF, 9 V → 988 Hz; adım yarıya inince %0,5\'ten çok değişmez', () => {
  const { devre, el555 } = astable555(10e3, 68e3, 10e-9, 9);
  const b1 = new Benzetim(devre);
  b1.sifirla();
  assert.ok(b1.kos(0, 6e-3, 1e-5));
  const f1 = ne555Durum(b1.olaylar, el555).frekans;
  yakin(f1, 988, 0.01, '555 988 Hz');

  const b2 = new Benzetim(devre);
  b2.sifirla();
  assert.ok(b2.kos(0, 6e-3, 5e-6));
  const f2 = ne555Durum(b2.olaylar, el555).frekans;
  yakin(f2, f1, 0.005, 'Adım yarıya inince frekans kararlılığı');
});

test('555 tek atım (monostable): 10 kΩ, 10 µF → 0,110 s; RESET < gnd + 0,7 V çıkışı hep düşük tutar', () => {
  // Düğümler: 1=VCC (5 V), 2=TRIG, 3=C(THRES+DISCH), 4=CONT, 5=OUT
  const tTetik = 5e-3;
  const tBirak = 7e-3;
  const el: Eleman[] = [
    { t: 'V', a: 1, b: 0, f: sabit(5), rs: 1e-3 },
    {
      t: 'V', a: 2, b: 0,
      f: (t) => (t >= tTetik && t < tBirak ? 0 : 5),
      rs: 1e-3,
      kenar: (t) => (t < tTetik - 1e-12 ? tTetik : t < tBirak - 1e-12 ? tBirak : Infinity),
    },
    { t: 'R', a: 1, b: 3, r: 10e3 },
    { t: 'C', a: 3, b: 0, c: 10e-6 },
    ...ne555Eleman([0, 2, 5, 1, 4, 3, 3, 1]),
  ];
  const b = new Benzetim({ n: 6, el });
  b.sifirla();
  assert.ok(b.kos(0, 0.16, 5e-4));
  const dur = ne555Durum(b.olaylar, 4);
  yakin(dur.darbe, 0.110, 0.01, '555 tek atım 0,110 s');
  assert.equal(dur.yuksek, false, 'Darbe bitince çıkış tekrar düşük');

  // RESET = 0,5 V (< gnd + 0,7 V) iken TRIG = 0 V olsa bile çıkış düşük kalır
  const elRst: Eleman[] = [
    { t: 'V', a: 1, b: 0, f: sabit(5), rs: 1e-3 },
    { t: 'V', a: 2, b: 0, f: sabit(0.5), rs: 1e-3 },
    ...ne555Eleman([0, 0, 5, 2, 4, 0, 3, 1]),
  ];
  const rRst = dcCoz({ n: 6, el: elRst });
  assert.ok(rRst.yakinsadi);
  assert.ok(rRst.v[5] < 0.05, `RESET düşükken çıkış düşük olmalı (${rRst.v[5]})`);
});

// ================================================================ EK TESTLER (BİRLEŞİK DEVRE VE UÇ DURUMLAR)
test('555 → 1 kΩ → 2N3904 → röle → NO ucunda LED: hepsi birlikte yakınsıyor', () => {
  // 555: Ra=1k, Rb=10k, C=1µF, Vcc=5V → ~67,3 Hz (~14,9 ms periyot, ~7,6 ms yüksek: röle 1,15 ms'de çeker)
  // Düğümler: 1=VCC(5V), 2=DISCH, 3=C(TRIG+THRES), 4=CONT, 5=OUT, 6=BJT B, 7=BJT C / bobin alt, 8=NO, 9=NC, 10=LED anot
  const led = ledParam('kirmizi');
  const d1N4007 = DIYOT['1N4007'];
  const el: Eleman[] = [
    { t: 'V', a: 1, b: 0, f: sabit(5), rs: 0.05 }, // 0
    { t: 'R', a: 1, b: 2, r: 1e3 },                // 1
    { t: 'R', a: 2, b: 3, r: 10e3 },               // 2
    { t: 'C', a: 3, b: 0, c: 1e-6 },               // 3
    ...ne555Eleman([0, 3, 5, 1, 4, 3, 2, 1]),      // 4: 555
    { t: 'R', a: 5, b: 6, r: 1e3 },                // 5: taban direnci
    {
      t: 'Q', a: 7, b: 0, g: 6, pol: 1,            // 6: 2N3904
      is: N3904.Is, bf: N3904.betaF, br: N3904.betaR, ikf: N3904.IKF, va: N3904.VA,
    },
    ...roleEleman([1, 7, 1, 8, 9], 7),             // 7: bobin, 8: NO, 9: NC
    { t: 'D', a: 7, b: 1, is: d1N4007.is, n: d1N4007.n }, // 10: bobine ters koruma diyodu
    { t: 'R', a: 8, b: 10, r: 220 },               // 11: LED akım sınırlama
    { t: 'D', a: 10, b: 0, is: led.is, n: led.n, rs: led.rs }, // 12: LED
  ];
  const b = new Benzetim({ n: 11, el });
  b.sifirla();
  let ledAcikMax = 0, ledKapaliMin = Infinity;
  const ok = b.kos(0, 40e-3, 1e-4, (_t, s) => {
    const iLed = s.akim[12];
    ledAcikMax = Math.max(ledAcikMax, iLed);
    ledKapaliMin = Math.min(ledKapaliMin, iLed);
  });
  assert.ok(ok, 'Birleşik 555 + 2N3904 + röle + LED devresi yakınsamalı');
  assert.ok(b.olaylar.some((o) => o.el === 4 && o.hal === true), '555 yükseldi');
  assert.ok(b.olaylar.some((o) => o.el === 4 && o.hal === false), '555 düştü');
  assert.ok(b.olaylar.some((o) => o.el === 8 && o.hal === true), 'Röle çekti');
  assert.ok(b.olaylar.some((o) => o.el === 8 && o.hal === false), 'Röle bıraktı');
  assert.ok(ledAcikMax > 0.010 && ledAcikMax < 0.020, `LED açık akımı ${ledAcikMax}`);
  assert.ok(ledKapaliMin < 1e-5, `LED kapalı akımı ${ledKapaliMin}`);
});

test('555 çıkışındaki pasif buzzer temel bileşenden doğru frekans ve SPL verir', () => {
  // Ra=10k, Rb=68k, C=10nF, Vcc=9V (~986 Hz), çıkışta 100 Ω üzerinden pasif buzzer
  const el: Eleman[] = [
    { t: 'V', a: 1, b: 0, f: sabit(9), rs: 1e-3 },
    { t: 'R', a: 1, b: 2, r: 10e3 },
    { t: 'R', a: 2, b: 3, r: 68e3 },
    { t: 'C', a: 3, b: 0, c: 10e-9 },
    ...ne555Eleman([0, 3, 5, 1, 4, 3, 2, 1]),
    { t: 'R', a: 5, b: 6, r: 100 },
    ...pasifBuzzerEleman([6, 0]),
  ];
  const b = new Benzetim({ n: 7, el });
  b.sifirla();
  const ts: number[] = [], vs: number[] = [];
  assert.ok(b.kos(0, 6e-3, 1e-5, (t, s) => {
    if (t >= 1.5e-3) { ts.push(t); vs.push(s.v[6]); }
  }));
  const f555 = ne555Durum(b.olaylar, 4).frekans;
  const buz = pasifBuzzerDurum(ts, vs);
  assert.equal(buz.otuyor, true);
  yakin(buz.frekans, f555, 0.01, 'Pasif buzzer frekansı 555 ile aynı');
  yakin(buz.spl, buzzerSPL(buz.frekans, buz.vTepe), 1e-6);
});

test('Ters bağlanan 555 ve boşta bacaklar NaN üretmiyor', () => {
  // Ters besleme: GND = 5 V (düğüm 1), VCC = 0 V (düğüm 0)
  const ters: Devre = {
    n: 8,
    el: [
      { t: 'V', a: 1, b: 0, f: sabit(5), rs: 1e-3 },
      ...ne555Eleman([1, 2, 3, 4, 5, 6, 7, 0]),
    ],
  };
  const rTers = dcCoz(ters);
  assert.ok(rTers.yakinsadi);
  assert.ok(rTers.v.every(Number.isFinite), 'Ters 555 DC düğümleri sonlu');
  assert.ok(rTers.akim.every(Number.isFinite), 'Ters 555 DC akımları sonlu');
  const bTers = new Benzetim(ters);
  bTers.sifirla();
  assert.ok(bTers.kos(0, 1e-3, 1e-4));
  assert.ok(bTers.v.every(Number.isFinite), 'Ters 555 zaman düğümleri sonlu');

  // Bütün bacakları boşta 555
  const bosta: Devre = {
    n: 9,
    el: ne555Eleman([1, 2, 3, 4, 5, 6, 7, 8]),
  };
  const rBosta = dcCoz(bosta);
  assert.ok(rBosta.yakinsadi);
  assert.ok(rBosta.v.every(Number.isFinite), 'Boşta 555 düğümleri sonlu');
  assert.ok(rBosta.akim.every(Number.isFinite), 'Boşta 555 akımları sonlu');

  // Besleme var, diğer bacaklar boşta
  const yariBosta: Devre = {
    n: 8,
    el: [
      { t: 'V', a: 1, b: 0, f: sabit(5), rs: 1e-3 },
      ...ne555Eleman([0, 2, 3, 4, 5, 6, 7, 1]),
    ],
  };
  const bYari = new Benzetim(yariBosta);
  bYari.sifirla();
  assert.ok(bYari.kos(0, 1e-3, 1e-4));
  assert.ok(bYari.v.every(Number.isFinite));
  assert.ok(bYari.sonAkim.every(Number.isFinite));
});

test('Hafızalı eleman olmayan devrede hafizali=false ve olaylar boş kalır', () => {
  const d: Devre = {
    n: 3,
    el: [
      { t: 'V', a: 1, b: 0, f: sabit(5), rs: 1e-6 },
      { t: 'R', a: 1, b: 2, r: 1e3 },
      { t: 'C', a: 2, b: 0, c: 1e-6 },
    ],
  };
  const b = new Benzetim(d);
  assert.equal(b.hafizali, false);
  b.sifirla();
  b.kos(0, 5e-3, 1e-4);
  assert.equal(b.adimSayisi, 50);
  assert.equal(b.olaylar.length, 0);
});
