// Kadim Dünya sahnesinin gökyüzü hesabı (v0.18): güneşin ve yıldızların konumu gerçek mi?
// Beklenen değerler hesaptan bağımsız, astronominin bilinen sonuçlarından: gündönümünde öğle yüksekliği 90° − enlem + 23,44°,
// ekinokslarda güneş tam doğudan doğar, Kutup yıldızı yüksekliği enleme eşittir, yıldız günü 23 sa 56 dk 4 sn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  gunesKonumu,
  ufugaCevir,
  kirilma,
  gokRengi,
  yildizGorunurlugu,
  yildizlariKur,
  gorunumKur,
  ekranaKoy,
  gunSayisi,
} from '../src/scripts/kadim/gokyuzu.ts';

const ENLEM = 37.2236; // Göbeklitepe
const BOYLAM = 38.9217;
const dakika = 60 * 1000;

/** Bir UTC gününün her dakikasında güneşi tara; en yüksek ve yön bilgisini ver. */
function gunuTara(yil: number, ay: number, gun: number) {
  const bas = Date.UTC(yil, ay - 1, gun, 0, 0, 0);
  let enYuksek = { yuk: -90, yon: 0, ms: bas };
  const gecisler: { ms: number; yon: number; yukselen: boolean }[] = [];
  let onceki = gunesKonumu(bas, ENLEM, BOYLAM);
  for (let i = 1; i <= 1440; i++) {
    const ms = bas + i * dakika;
    const k = gunesKonumu(ms, ENLEM, BOYLAM);
    if (k.yuk > enYuksek.yuk) enYuksek = { yuk: k.yuk, yon: k.yon, ms };
    if ((onceki.yuk < 0) !== (k.yuk < 0)) gecisler.push({ ms, yon: k.yon, yukselen: k.yuk >= 0 });
    onceki = k;
  }
  return { enYuksek, gecisler, bas };
}

test('yaz gündönümünde öğle yüksekliği 90° − enlem + 23,44°', () => {
  const { enYuksek } = gunuTara(2026, 6, 21);
  assert.ok(Math.abs(enYuksek.yuk - (90 - ENLEM + 23.44)) < 0.15, `yükseklik ${enYuksek.yuk.toFixed(2)}°`);
  assert.ok(Math.abs(enYuksek.yon - 180) < 1, `öğlen güney olmalı, yön ${enYuksek.yon.toFixed(2)}°`);
});

test('kış gündönümünde öğle yüksekliği 90° − enlem − 23,44°', () => {
  const { enYuksek } = gunuTara(2026, 12, 21);
  assert.ok(Math.abs(enYuksek.yuk - (90 - ENLEM - 23.44)) < 0.15, `yükseklik ${enYuksek.yuk.toFixed(2)}°`);
});

test('ekinokta güneş doğudan doğar, batıdan batar; gün boyu yaklaşık 12 saat', () => {
  const { gecisler } = gunuTara(2026, 3, 20);
  const dogus = gecisler.find((g) => g.yukselen)!;
  const batis = gecisler.find((g) => !g.yukselen)!;
  assert.ok(Math.abs(dogus.yon - 90) < 1.5, `doğuş yönü ${dogus.yon.toFixed(2)}°`);
  assert.ok(Math.abs(batis.yon - 270) < 1.5, `batış yönü ${batis.yon.toFixed(2)}°`);
  // Yerel ortalama öğle 09:24 UTC; geometrik doğuş 6 saat öncesi (zaman denklemi birkaç dakika kaydırır)
  const doguUtc = new Date(dogus.ms).getUTCHours() * 60 + new Date(dogus.ms).getUTCMinutes();
  assert.ok(doguUtc > 3 * 60 + 20 && doguUtc < 3 * 60 + 45, `doğuş ${Math.floor(doguUtc / 60)}:${doguUtc % 60} UTC`);
  const sureSaat = (batis.ms - dogus.ms) / 3600000;
  assert.ok(Math.abs(sureSaat - 12) < 0.1, `gündüz ${sureSaat.toFixed(2)} saat`);
});

test('yazın güneş kuzeydoğudan doğar, kışın güneydoğudan', () => {
  const yaz = gunuTara(2026, 6, 21).gecisler.find((g) => g.yukselen)!;
  const kis = gunuTara(2026, 12, 21).gecisler.find((g) => g.yukselen)!;
  assert.ok(yaz.yon > 50 && yaz.yon < 70, `yaz doğuş ${yaz.yon.toFixed(1)}°`);
  assert.ok(kis.yon > 110 && kis.yon < 130, `kış doğuş ${kis.yon.toFixed(1)}°`);
});

test('Kutup yıldızının yüksekliği enleme eşit, yönü kuzey', () => {
  for (const ms of [Date.UTC(2026, 0, 3, 1), Date.UTC(2026, 5, 9, 17), Date.UTC(2026, 11, 25, 22, 30)]) {
    const n = gunSayisi(ms);
    const p = ufugaCevir(2.5303 * 15, 89.264, n, ENLEM, BOYLAM);
    assert.ok(Math.abs(p.yuk - ENLEM) < 0.8, `Polaris yüksekliği ${p.yuk.toFixed(2)}°`);
    assert.ok(Math.min(p.yon, 360 - p.yon) < 1.5, `Polaris yönü ${p.yon.toFixed(2)}°`);
  }
});

test('bir yıldız günü sonra yıldız aynı yere gelir; bir güneş günü sonra gelmez', () => {
  const ms = Date.UTC(2026, 8, 10, 20, 0, 0);
  const vega = (t: number) => ufugaCevir(18.6156 * 15, 38.784, gunSayisi(t), ENLEM, BOYLAM);
  const a = vega(ms);
  const yildizGunu = vega(ms + 86164.0905 * 1000);
  assert.ok(Math.abs(a.yuk - yildizGunu.yuk) < 0.02 && Math.abs(a.yon - yildizGunu.yon) < 0.03, 'yıldız günü sonra aynı yer');
  const gunesGunu = vega(ms + 86400 * 1000);
  assert.ok(Math.abs(a.yon - gunesGunu.yon) > 0.5 || Math.abs(a.yuk - gunesGunu.yuk) > 0.5, '24 saat sonra yıldız yaklaşık 1° kaymış olmalı');
});

test('kırılma: ufukta yaklaşık 0,48°, tepede ~0, yükseldikçe azalır', () => {
  assert.ok(kirilma(0) > 0.45 && kirilma(0) < 0.52, `ufukta ${kirilma(0).toFixed(3)}°`);
  assert.ok(kirilma(89) < 0.001);
  let onceki = Infinity;
  for (let y = -1; y <= 60; y += 1) {
    const k = kirilma(y);
    assert.ok(k <= onceki + 1e-9, `${y}°'de kırılma artıyor`);
    onceki = k;
  }
  assert.equal(kirilma(-5), 0);
});

test('gökyüzü rengi: güneş yükseldikçe ışık artar, ufuk her zaman tepeden açık', () => {
  let isik = -1;
  for (let y = -25; y <= 70; y += 1) {
    const r = gokRengi(y);
    assert.ok(r.isik >= isik - 1e-9, `${y}°'de ışık azalıyor`);
    isik = r.isik;
    const parlaklik = (c: number[]) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
    assert.ok(parlaklik(r.ufuk) >= parlaklik(r.tepe) - 1e-9, `${y}°'de ufuk tepeden koyu`);
    for (const k of [...r.tepe, ...r.ufuk]) assert.ok(k >= 0 && k <= 255);
  }
  assert.equal(gokRengi(-30).isik, 0);
  assert.equal(gokRengi(60).isik, 1);
});

test('yıldızlar: gündüz görünmez, karanlıkta görünür, parlaklar önce çıkar', () => {
  assert.equal(yildizGorunurlugu(20, -1), 0);
  assert.equal(yildizGorunurlugu(20, 5), 0);
  assert.equal(yildizGorunurlugu(-30, 5.5), 1);
  // güneş −7°: Sirius (−1,5) görünür, kadir 5 yıldız henüz görünmez
  assert.ok(yildizGorunurlugu(-7, -1.5) > 0.9);
  assert.equal(yildizGorunurlugu(-7, 5), 0);
});

test('yıldız listesi: sabit tohumla aynı, parlaklar gerçek konumda', () => {
  const a = yildizlariKur();
  const b = yildizlariKur();
  assert.deepEqual(a, b);
  assert.ok(a.length > 400);
  for (const y of a) {
    assert.ok(y.ra >= 0 && y.ra < 360 && y.dec >= -90 && y.dec <= 90);
  }
  const sirius = a.find((y) => y.kadir < -1)!;
  assert.ok(Math.abs(sirius.ra - 101.29) < 0.2 && Math.abs(sirius.dec + 16.72) < 0.05);
});

test('ekrana yerleştirme: güney ortada, doğu solda, ufuk ufuk çizgisinde', () => {
  const g = gorunumKur(1440, 900);
  const orta = ekranaKoy({ yuk: 0, yon: 180 }, g);
  assert.equal(orta.x, 720);
  assert.equal(orta.y, g.ufukY);
  const dogu = ekranaKoy({ yuk: 0, yon: 90 }, g);
  const bati = ekranaKoy({ yuk: 0, yon: 270 }, g);
  assert.ok(dogu.x < orta.x && bati.x > orta.x);
  assert.ok(Math.abs(orta.x - dogu.x - (bati.x - orta.x)) < 1e-9, 'simetrik');
  const tepe = ekranaKoy({ yuk: 78, yon: 180 }, g);
  assert.ok(Math.abs(tepe.y) < 1e-6, 'ekranın üst kenarı 78° yükseklik');
  // kuzey, güneye bakınca arkada kalır ama uzun bir hızla ekran dışına düşer (−180/180 sarması)
  const kuzey = ekranaKoy({ yuk: 0, yon: 0 }, g);
  assert.ok(Math.abs(kuzey.x - 720) > 1440 / 2);
});
