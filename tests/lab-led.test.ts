import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bosMasa, kur, osiloskopCoz, type Masa, type Parca } from '../src/scripts/elektronik/lab/devre.ts';
import { baglantidanMasa, baglantiMetni, dogrula, metindenMasa, metne } from '../src/scripts/elektronik/lab/kayit.ts';
import { AKIM_YANMA, devreLedIleCoz, ledDurumHesapla, PARLAKLIK_GAMA } from '../src/scripts/elektronik/lab/led-durum.ts';
import { multimetreOlc } from '../src/scripts/elektronik/lab/multimetre.ts';
import { etiket, parcaCiz, yerles } from '../src/scripts/elektronik/lab/parca-ciz.ts';
import { AKIM_ANMA, AKIM_SINIR, goreliParlaklik } from '../src/scripts/elektronik/led-fizik.ts';

const yakin = (a: number, b: number, e: number, m = '') =>
  assert.ok(Math.abs(a / b - 1) <= e, `${m} beklenen=${b}, çıkan=${a}`);

function pilLedDevresi(r: number, opts: { ters?: boolean; renk?: string; yanik?: boolean } = {}): Masa {
  const m = bosMasa();
  m.uretec.acik = false;
  m.parcalar = [
    { id: 'B1', tur: 'PIL', deger: 9, bacak: ['1b', '7b'] },
    { id: 'R1', tur: 'R', deger: r, bacak: ['1c', '13c'] },
    {
      id: 'D1',
      tur: 'LED',
      deger: 1,
      renk: opts.renk ?? 'kirmizi',
      bacak: opts.ters ? ['7d', '13d'] : ['13d', '7d'],
      ...(opts.yanik ? { yanik: true } : {}),
    },
  ];
  return m;
}

test('ledDurumHesapla: ters akım sayılmaz, 1/2,2 üssü ve 1 sınırı, 30 mA fazla, 60 mA yanık', () => {
  const ters = ledDurumHesapla([-0.02, -0.01, 0]);
  assert.equal(ters.ort, 0);
  assert.equal(ters.tepe, 0);
  assert.equal(ters.parlaklik, 0);
  assert.equal(ters.durum, 'sonuk');

  // Yarım dalga: yarısı 20 mA, yarısı −10 mA → ortalama ileri akım 10 mA, tepe 20 mA
  const yarim = ledDurumHesapla([0.02, -0.01, 0.02, -0.01]);
  yakin(yarim.ort, 0.01, 1e-9, 'yarım dalga ortalama');
  yakin(yarim.tepe, 0.02, 1e-9, 'yarım dalga tepe');
  yakin(yarim.parlaklik, Math.pow(goreliParlaklik(0.01), PARLAKLIK_GAMA), 1e-9, 'gama parlaklık');
  assert.equal(yarim.durum, 'yaniyor');

  // 20 mA'de 1, 25 mA'de 1'de kesilir
  assert.equal(ledDurumHesapla([AKIM_ANMA]).parlaklik, 1);
  assert.equal(ledDurumHesapla([0.025]).parlaklik, 1);

  // 45 mA > 30 mA (AKIM_SINIR) → fazla
  const fazla = ledDurumHesapla([0.045]);
  assert.equal(fazla.durum, 'fazla');
  assert.equal(fazla.parlaklik, 1);
  assert.equal(AKIM_SINIR, 0.03);

  // 70 mA > 60 mA (AKIM_YANMA kabul) → yanık
  const yanik = ledDurumHesapla([0.07]);
  assert.equal(yanik.durum, 'yanik');
  assert.equal(yanik.parlaklik, 0);
  assert.equal(AKIM_YANMA, 0.06);

  // Kızılötesi (gorunur: false) ışımaz ama çalışma durumunu korur
  const ir = ledDurumHesapla([0.02], { gorunur: false });
  assert.equal(ir.durum, 'yaniyor');
  assert.equal(ir.parlaklik, 0);
});

test('kırmızı LED + 9 V pil + 330 Ω: ≈ 21,1 mA ve yanıyor', () => {
  const m = pilLedDevresi(330);
  const s = devreLedIleCoz(m);
  const d = s.durumlar.get('D1')!;
  yakin(d.ort, 0.0211, 0.02, '330 Ω akım');
  assert.equal(d.durum, 'yaniyor');
  assert.equal(d.parlaklik, 1);
  assert.equal(m.parcalar[2].yanik, undefined);
  assert.deepEqual(s.tani, []);
});

test('kırmızı LED + 9 V pil + 150 Ω: > 30 mA fazla akım uyarısı verir', () => {
  const m = pilLedDevresi(150);
  const s = devreLedIleCoz(m);
  const d = s.durumlar.get('D1')!;
  assert.ok(d.ort > AKIM_SINIR && d.ort <= AKIM_YANMA, `150 Ω akım=${d.ort}`);
  assert.equal(d.durum, 'fazla');
  assert.ok(s.tani.some((t) => t.tur === 'uyari' && /sınır 30 mA/.test(t.metin) && /Seri dirençle azalt/.test(t.metin)));
});

test('kırmızı LED + 9 V pil + 47 Ω: ≈ 130 mA ile yanar, açık devre olur, Yenisini tak ile 330 Ω\'da yine 21,1 mA', () => {
  const m = pilLedDevresi(47);
  // İlk ham çözümde ~130 mA geçtiğini doğrula
  const hamIz = osiloskopCoz(m);
  const hamEl = hamIz.kurulum.parcaEl.get('D1')![0];
  const hamI = hamIz.kareler[hamIz.kareler.length - 1].akim[hamEl];
  yakin(hamI, 0.130, 0.03, '47 Ω ham akım');

  // devreLedIleCoz LED'i kalıcı yakar ve bir kez daha çözerek açık devre yapar
  const s = devreLedIleCoz(m);
  assert.equal(m.parcalar[2].yanik, true);
  assert.equal(s.yeniYanan.length, 1);
  assert.equal(s.durumlar.get('D1')!.durum, 'yanik');
  assert.equal(s.durumlar.get('D1')!.ort, 0);
  assert.equal(s.iz.kurulum.parcaEl.get('D1'), undefined);
  assert.ok(s.tani.some((t) => t.tur === 'hata' && /kabul/i.test(t.metin) && /Yenisini tak/.test(t.metin)));

  // Direnç 330 Ω'a çıkarılsa bile yanık LED kalıcı açık devredir (akım 0, direnç ölçümü OL)
  m.parcalar[1].deger = 330;
  const yanikK = kur(m);
  assert.equal(yanikK.parcaEl.get('D1'), undefined);
  const sYanik = devreLedIleCoz(m);
  assert.equal(sYanik.durumlar.get('D1')!.ort, 0);
  assert.equal(sYanik.durumlar.get('D1')!.durum, 'yanik');

  const rOlc = bosMasa();
  rOlc.uretec.acik = false;
  rOlc.parcalar = [{ id: 'D1', tur: 'LED', deger: 1, renk: 'kirmizi', bacak: ['13d', '7d'], yanik: true }];
  rOlc.mm = { kip: 'ohm', kirmizi: '13a', siyah: '7a', sigortaAtik: false };
  assert.equal(multimetreOlc(rOlc).ol, true);

  // "Yenisini tak" sonrası 330 Ω'da yine ~21,1 mA ve yanıyor
  delete m.parcalar[2].yanik;
  const sYeni = devreLedIleCoz(m);
  yakin(sYeni.durumlar.get('D1')!.ort, 0.0211, 0.02, 'Yenisini tak sonrası 330 Ω akım');
  assert.equal(sYeni.durumlar.get('D1')!.durum, 'yaniyor');
});

test('ters takılı kırmızı LED + 9 V pil + 330 Ω: akım 0\'a yakın ve sönük', () => {
  const m = pilLedDevresi(330, { ters: true });
  const s = devreLedIleCoz(m);
  const d = s.durumlar.get('D1')!;
  assert.ok(Math.abs(d.ort) < 1e-6, `ters akım=${d.ort}`);
  assert.equal(d.parlaklik, 0);
  assert.equal(d.durum, 'sonuk');
});

test('potansiyometreyle akım değişince LED parlaklığı değişir', () => {
  const m = bosMasa();
  m.uretec.acik = false;
  m.parcalar = [
    { id: 'B1', tur: 'PIL', deger: 9, bacak: ['1b', '7b'] },
    { id: 'P1', tur: 'POT', deger: 10e3, bacak: ['1c', '10c', '19c'], poz: 0.9 },
    { id: 'R1', tur: 'R', deger: 330, bacak: ['10d', '13d'] },
    { id: 'D1', tur: 'LED', deger: 1, renk: 'kirmizi', bacak: ['13e', '7e'] },
  ];
  const lo = devreLedIleCoz(m).durumlar.get('D1')!;
  m.parcalar[1].poz = 0.05;
  const hi = devreLedIleCoz(m).durumlar.get('D1')!;
  assert.ok(lo.ort > 0 && hi.ort > lo.ort * 5, `pot akım: ${lo.ort} → ${hi.ort}`);
  assert.ok(lo.parlaklik > 0 && hi.parlaklik > lo.parlaklik, `pot parlaklık: ${lo.parlaklik} → ${hi.parlaklik}`);
});

test('parcaCiz: sönükte ve kızılötesinde ışıma yok, yanarken büyür, yanıkta gri ve koyu leke', () => {
  const p: Parca = { id: 'D1', tur: 'LED', deger: 1, renk: 'kirmizi', bacak: ['13d', '7d'] };
  const yy = yerles(p, [[0, 0], [44, 0]]);
  const sonukSvg = parcaCiz(p, yy, false, 0);
  assert.ok(!sonukSvg.includes('lab-led-isik'), 'sönükken ışıma yok');

  const parlakSvg = parcaCiz(p, yy, false, 0.8);
  assert.ok(parlakSvg.includes('lab-led-isik'), 'yanarken ışıma var');

  const ir: Parca = { ...p, renk: 'ir' };
  assert.ok(!parcaCiz(ir, yy, false, 1).includes('lab-led-isik'), 'kızılötesi ışımaz');

  const yanik: Parca = { ...p, yanik: true };
  const yanikSvg = parcaCiz(yanik, yy, false, 1);
  assert.ok(!yanikSvg.includes('lab-led-isik'), 'yanık LED ışımaz');
  assert.ok(yanikSvg.includes('#5e6368') && yanikSvg.includes('#1b1817'), 'gri gövde ve koyu leke');
  assert.ok(etiket(yanik, yy).includes('yanık'));
});

test('kayıt ve bağlantı: yanik alanı korunur, eski kayıtlar bozulmadan açılır', async () => {
  const m = pilLedDevresi(330, { yanik: true });
  const geri = metindenMasa(metne(m))!;
  assert.equal(geri.parcalar[2].yanik, true);
  assert.deepEqual(geri.parcalar, m.parcalar);

  const link = await baglantiMetni(m);
  const geriLink = (await baglantidanMasa(link))!;
  assert.equal(geriLink.parcalar[2].yanik, true);

  // Eski kayıt (yanik alanı yok) ve LED dışı parçada yanik yok sayılır
  const eski = dogrula({
    s: 1,
    parcalar: [
      { id: 'R1', tur: 'R', deger: 330, bacak: ['1c', '13c'], yanik: true },
      { id: 'D1', tur: 'LED', deger: 1, renk: 'kirmizi', bacak: ['13d', '7d'] },
    ],
    teller: [],
  })!;
  assert.equal(eski.parcalar[0].yanik, undefined);
  assert.equal(eski.parcalar[1].yanik, undefined);
});

test('LED akımı osiloskobun zaman ayarına bağlı değil', () => {
  const ort = (tdiv: number) => {
    const m = bosMasa();
    m.uretec = { ...m.uretec, acik: true, sekil: 'sin', f: 50, vpp: 10, ofset: 0 };
    m.osk.tdiv = tdiv;
    m.parcalar = [{ id: 'R1', tur: 'R', deger: 100, bacak: ['7b', '13b'] }, { id: 'D1', tur: 'LED', deger: 1, renk: 'kirmizi', bacak: ['13c', '19c'] }];
    m.teller = [
      { id: 'w1', a: { j: 'gen+' }, b: { d: '7a' }, renk: 'kirmizi' },
      { id: 'w2', a: { j: 'gen-' }, b: { d: '1T-' }, renk: 'siyah' },
      { id: 'w3', a: { d: '19a' }, b: { d: '19T-' }, renk: 'siyah' },
    ];
    return devreLedIleCoz(m).durumlar.get('D1')!.ort;
  };
  const r = ort(5e-3);
  assert.ok(r > 1e-3);
  for (const t of [1e-3, 2e-2, 1e-1]) yakin(ort(t), r, 0.03, `tdiv ${t}`);
});
