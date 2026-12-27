// Diyot ailesi (v0.52.0): fizik modülü. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ikiN,
  PARCALAR, iki, akim, gerilimBul, eklemGerilimi, tepe, asanOran, gecisHizi, sayimdanAkim, denemeAkimi, vbi, genislik, vt,
  dalga, gorevSonucu, diyotAkimi, GOREV, rng, poisson, Q_E, tersAkim,
  koprAkimi, koprSonucu, ZGOREV, vinZ, direncCikis, zenerCikis, TOPARLANMA, TOPAR, toparlanma, toparlanmaAkimi,
  TGOREV, darbe, tvsGerilimi, TVS_RS, BOZ,
} from '../src/scripts/elektronik/diyot-fizik.ts';

const yakin = (a: number, b: number, g: number, ad = '') => assert.ok(Math.abs(a - b) <= g, `${ad} ${a} ≠ ${b} (±${g})`);

test('uydurma: datasheet noktalarını tutturuyor', () => {
  const d = PARCALAR.redresor;
  yakin(gerilimBul(1, d), 0.93, 1e-9, '1N4007 1 A (tipik)');
  assert.ok(gerilimBul(1, d) < 1.1, 'tipik eğri datasheet en çok 1,1 V sınırının altında');
  assert.ok(d.rs >= 0, 'Rs eksi olamaz');
  const ia = akim(0.6, d);
  assert.ok(Math.abs(ia - 50e-6) / 50e-6 < 1e-3, `1N4007 0,60 V'ta 50 µA: ${ia}`);
  const s = PARCALAR.schottky;
  yakin(gerilimBul(0.1, s), 0.34, 1e-6, '1N5819 0,1 A');
  yakin(gerilimBul(3, s), 0.9, 1e-6, '1N5819 3 A');
  assert.ok(s.rs > 0.05 && s.rs < 0.3, `Schottky Rs makul: ${s.rs}`);
  // 1 A'de datasheet en çok 0,6 V; model altında kalmalı
  assert.ok(gerilimBul(1, s) < 0.6);
  yakin(gerilimBul(0.2, PARCALAR.zener), 1.2, 1e-9, '1N4733A VF');
});

test('akım: gerilimle tek yönlü artar ve gerilimBul ile tutarlı', () => {
  for (const id of ['redresor', 'schottky', 'zener', 'tvs'] as const) {
    const p = PARCALAR[id];
    let onceki = -Infinity;
    for (let v = -1; v <= 1.2; v += 0.05) {
      const i = akim(v, p);
      assert.ok(Number.isFinite(i), `${id} ${v}`);
      assert.ok(i >= onceki - 1e-18, `${id} ${v}: monoton`);
      onceki = i;
    }
    const i = akim(0.8, p);
    if (i > 0) yakin(gerilimBul(i, p), 0.8, 1e-6, `${id} gidiş-dönüş`);
  }
});

test('sayımdan çıkan akım Shockley ile aynı', () => {
  const p = PARCALAR.redresor;
  for (const v of [0.2, 0.4, 0.55, 0.65]) {
    const a = sayimdanAkim(v, p);
    const b = p.is * (Math.exp(v / (p.n * vt())) - 1);
    yakin(a / b, 1, 1e-9, `v=${v}`);
  }
});

test('tepe: gerilim alçaltır, sayı katlanır; geri yönde yükselir', () => {
  const p = PARCALAR.redresor;
  assert.ok(tepe(0.5, p) < tepe(0, p) && tepe(-0.5, p) > tepe(0, p));
  // her n·Vt·ln(2) = 0,69·n·Vt luk gerilim artışında sayı iki katına çıkar
  const dv = p.n * vt() * Math.LN2;
  yakin(asanOran(0.3 + dv, p) / asanOran(0.3, p), 2, 1e-9);
  assert.ok(gecisHizi(0.5, p) > 100 * gecisHizi(0.2, p));
  assert.ok(denemeAkimi(p) > 1, 'tepe olmasa akım kocaman');
});

test('tepe hiçbir parçada ileri uçta sıfıra inmiyor (kesim yok)', () => {
  for (const id of ['redresor', 'schottky', 'zener'] as const) {
    const p = PARCALAR[id];
    const ileriUc = p.ileri[p.ileri.length - 1];
    const vj = eklemGerilimi(ileriUc[0], p);
    assert.ok(tepe(vj, p) > 0.05, `${id}: tepe ${tepe(vj, p)}`);
  }
});

test('boşaltılmış bölge: 1N4007 sıfırda ~3 µm, 1000 V terste ~114 µm; ileride daralır', () => {
  const p = PARCALAR.redresor;
  yakin(vbi(p), 0.833, 0.01);
  yakin(genislik(0, p) * 1e6, 3.1, 0.3);
  yakin(genislik(-1000, p) * 1e6, 114, 3);
  assert.ok(genislik(0.5, p) < genislik(0, p) && genislik(-5, p) > genislik(0, p));
  assert.ok(Number.isFinite(genislik(5, p)) && genislik(5, p) > 0);
});

test('delinme: Zener 5,1 V\'ta 49 mA; TVS 30,2 A\'de ~19,9 V', () => {
  yakin(-tersAkim(-5.1, PARCALAR.zener), 49e-3, 2e-3, 'Zener IZT');
  yakin(-tersAkim(-5.1 - 7 * 0.01, PARCALAR.zener), 49e-3 + 0.01, 3e-3);
  const t = PARCALAR.tvs;
  yakin(-tersAkim(-19.9, t), 30.2, 0.5, 'TVS VC');
  assert.ok(-tersAkim(-12, t) < 20e-6, 'VRWM\'de kaçak küçük');
});

test('görev: pil 6 V, tepe 12 V; ideal anahtar pozitif yük taşır, hep kapalı anahtar daha azını', () => {
  const dt = 0.01;
  const n = Math.round(GOREV.sure / dt);
  const hep = new Array(n).fill(true);
  const hic = new Array(n).fill(false);
  const ideal = Array.from({ length: n }, (_, k) => dalga((k + 0.5) * dt) > GOREV.pilV);
  const p = PARCALAR.redresor;
  const a = gorevSonucu(dt, ideal, p);
  const b = gorevSonucu(dt, hep, p);
  const c = gorevSonucu(dt, hic, p);
  assert.ok(a.ideal > 0);
  yakin(a.ben, a.ideal, 1e-9);
  assert.ok(b.ben < a.ben, 'hep kapalı: pil boşalıp geri verir');
  assert.equal(c.ben, 0);
  // diyot ideal anahtarın %70'inden fazlasını, ama biraz altını taşır (0,8 V düşüyor)
  assert.ok(a.diyot < a.ideal && a.diyot > 0.7 * a.ideal, `diyot ${a.diyot} ideal ${a.ideal}`);
  assert.ok(diyotAkimi(2, p) <= 0);
  assert.ok(diyotAkimi(12, p) > 0.5);
});

test('Poisson: ortalama lambda', () => {
  const r = rng(7);
  for (const l of [0.5, 5, 80]) {
    let s = 0;
    const N = 4000;
    for (let k = 0; k < N; k++) s += poisson(l, r);
    yakin(s / N, l, 0.1 * l + 0.1, `λ=${l}`);
  }
  assert.ok(Q_E > 1e-19);
});

test('sayım: geri yönde kaçak akım −Is\'e oturuyor', () => {
  const p = PARCALAR.redresor;
  for (const v of [-0.4, -1]) yakin(sayimdanAkim(v, p) / -p.is, 1, 1e-3, `v=${v}`);
  assert.ok(tepe(-1, p) > tepe(0, p) + 0.9, 'ters yönde tepe tam gerilim kadar yükselir');
});

test('köprü: iki yarıda da pozitif akım; diyot idealin altında, yolda iki diyot var', () => {
  const p = PARCALAR.kopru;
  yakin(koprAkimi(9, p), koprAkimi(-9, p), 1e-12);
  assert.ok(koprAkimi(3, p) === 0 && koprAkimi(12, p) > 0.4);
  const dt = 0.01;
  const n = Math.round(GOREV.sure / dt);
  const A = Array.from({ length: n }, (_, k) => dalga((k + 0.5) * dt) > GOREV.pilV);
  const B = Array.from({ length: n }, (_, k) => dalga((k + 0.5) * dt) < -GOREV.pilV);
  const r = koprSonucu(dt, A, B, p);
  yakin(r.ben, r.ideal, 1e-9);
  assert.ok(r.diyot < r.ideal && r.diyot > 0.45 * r.ideal, `${r.diyot} / ${r.ideal}`);
  // yalnız A çifti: yarısı
  const r1 = koprSonucu(dt, A, B.map(() => false), p);
  yakin(r1.ben / r.ben, 0.5, 0.01);
  // ikisi birden kapalı: kısa devre, pile 0
  assert.equal(koprSonucu(dt, A, A, p).ben, 0);
});

test('Zener: 5,1 V civarında tutuyor; dirençle ayarlanan bölücü elle kalıyor', () => {
  const z = PARCALAR.zener;
  let enk = 9, enb = 0, bol = [] as number[];
  for (let t = 0; t < ZGOREV.sure; t += 0.05) {
    const v = zenerCikis(vinZ(t), z);
    enk = Math.min(enk, v); enb = Math.max(enb, v);
    bol.push(direncCikis(vinZ(t), 330));
  }
  assert.ok(enk > 4.7 && enb < 5.3, `Zener çıkışı ${enk}..${enb}`);
  assert.ok(Math.max(...bol) - Math.min(...bol) > 2, 'sabit dirençte çıkış kaynakla oynuyor');
  assert.ok(vinZ(0) > 8 && vinZ(1.3) < 13);
});

test('toparlanma: 1N4007 hızlı inişte çok yük kaçırır, Schottky az; yavaş inişte fark kapanır', () => {
  const k = toparlanma(TOPARLANMA.redresor, 1e7);
  const s = toparlanma(TOPARLANMA.schottky, 1e7);
  assert.ok(k.qrr > 100 * s.qrr, `${k.qrr} vs ${s.qrr}`);
  assert.ok(toparlanma(TOPARLANMA.redresor, 1e5).qrr < 0.1 * k.qrr);
  assert.ok(!toparlanma(TOPARLANMA.redresor, 1e5).yetisir && s.yetisir, 'yavaş iniş 100 kHz\'te yetişmez');
  // dalga: başta IF, ters tepe −Irr, sonda 0; alan Qrr
  const a = 1e7;
  yakin(toparlanmaAkimi(k, a, -1e-9), TOPAR.IF, 1e-12);
  yakin(toparlanmaAkimi(k, a, k.t0 + k.irr / a), -k.irr, 1e-9);
  assert.equal(toparlanmaAkimi(k, a, k.bitis + 1e-9), 0);
  let alan = 0;
  const dt = k.bitis / 20000;
  for (let t = k.t0; t < k.bitis; t += dt) alan += -toparlanmaAkimi(k, a, t) * dt;
  yakin(alan / k.qrr, 1, 0.01);
});

test('TVS: darbe 8/20 µs, tepe 1; TVS çipi 24 V\'un altında tutar, açık hat 100 V görür', () => {
  let zt = 0, tepeT = 0;
  for (let t = 0; t < 60e-6; t += 0.05e-6) if (darbe(t) > zt) { zt = darbe(t); tepeT = t; }
  yakin(zt, 1, 1e-9);
  assert.ok(tepeT > 6e-6 && tepeT < 10e-6, `tepe ${tepeT}`);
  const p = PARCALAR.tvs;
  yakin(tvsGerilimi(TGOREV.voc, p), 19.9, 0.2);
  assert.ok(tvsGerilimi(TGOREV.voc, p) < TGOREV.cipSinir);
  assert.ok(tvsGerilimi(10, p) < 10.1, 'VRWM altında hat bozulmuyor');
  yakin((TGOREV.voc - 19.9) / TVS_RS, 30.2, 1e-9);
});

test('boz: sınırı geçen değerler sınırın üstüne çıkıyor, varsayılan değer güvenli', () => {
  for (const id of ['redresor', 'kopru', 'zener', 'schottky', 'tvs'] as const) {
    const b = BOZ[id];
    assert.ok(b.y_(b.x.varsayilan) < b.y.limit, `${id} varsayılan güvenli`);
    assert.ok(b.y_(b.x.max) > b.y.limit, `${id} en uçta sınır aşılıyor`);
    let onceki = -Infinity;
    for (let k = 0; k <= 50; k++) {
      const y = b.y_(b.x.min + ((b.x.max - b.x.min) * k) / 50);
      assert.ok(y >= onceki - 1e-9 && !Number.isNaN(y), `${id} monoton ${k}`);
      onceki = y;
    }
  }
  // Schottky ısıl kaçak: datasheet noktalarından türeyen eşik ~68 °C
  assert.ok(Number.isFinite(BOZ.schottky.y_(60)) && !Number.isFinite(BOZ.schottky.y_(75)));
});

test('ikiN: iki tipik noktadan n ve Is, Rs sabit; sonuç gerçek aralıkta', () => {
  const r = ikiN([0.6, 50e-6], [0.93, 1], 0.03);
  assert.ok(r.n > 1 && r.n < 2, `n makul: ${r.n}`);
  assert.ok(r.is > 1e-14 && r.is < 1e-6, `Is makul: ${r.is}`);
  // n = 1,8 sabitlenince Rs eksi çıkıyor: bu yüzden n serbest bırakıldı
  assert.ok(iki([0.6, 50e-6], [0.93, 1], 1.8).rs < 0);
});
