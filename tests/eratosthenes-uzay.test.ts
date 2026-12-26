// Eratosthenes 3B sahnesinin geometrisi: iki şehir gerçek konumlarında, Güneş ışınları paralel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uzayKur, aciArasi, dot, boy, R_SAHNE, OLCEK_GERCEK } from '../src/scripts/kadim/eratosthenes-uzay.ts';
import { cagMO, yazGunu, ogleSaati, ogleZenit, sehir } from '../src/scripts/kadim/eratosthenes-geo.ts';

const uz = uzayKur();
const cag = cagMO(240);
const yaz = yazGunu(cag);

test('iki yer ve merkez y = 0 düzleminde; yerler kürenin üstünde', () => {
  assert.ok(Math.abs(uz.sy.konum[1]) < 1e-9);
  assert.ok(Math.abs(uz.al.konum[1]) < 1e-9);
  for (const t of [uz.sy, uz.al]) {
    const r = Math.hypot(t.konum[0] - uz.merkez[0], t.konum[1] - uz.merkez[1], t.konum[2] - uz.merkez[2]);
    assert.ok(Math.abs(r - R_SAHNE) < 1e-6);
  }
  // iki yer orta noktanın iki yanında simetrik (orta noktanın yüzey izdüşümü orijindir)
  assert.ok(Math.abs(uz.sy.konum[0] + uz.al.konum[0]) < 1e-6 && Math.abs(uz.sy.konum[2] - uz.al.konum[2]) < 1e-6);
  // Syene solda, İskenderiye sağda
  assert.ok(uz.sy.konum[0] < 0 && uz.al.konum[0] > 0);
});

test('iki yerin merkezden görünüş açısı gerçek konumlardan: ≈ 7,59°', () => {
  assert.ok(Math.abs(uz.merkezAci - 7.585) < 0.01, `merkezAci ${uz.merkezAci}`);
});

test('aynı evrensel anda iki şehirden hesaplanan Güneş yönü aynı (ışınlar paralel)', () => {
  for (const saat of [6, 9.5, 12, 15.25, 18]) {
    for (const gun of [-60, 0, 90]) {
      const a = uz.gunesYonu(cag, yaz + gun, saat, 'syene');
      const b = uz.gunesYonu(cag, yaz + gun, saat, 'iskenderiye');
      assert.ok(aciArasi(a, b) < 0.02, `saat ${saat} gün ${gun}: ${aciArasi(a, b)}°`);
    }
  }
});

test('Syene öğlesinde zenit uzaklıkları: Syene 0,365°; İskenderiye kendi öğlesinde 7,476°', () => {
  const sS = uz.gunesYonu(cag, yaz, ogleSaati(cag, yaz));
  assert.ok(Math.abs(uz.zenit(uz.sy, sS) - ogleZenit(cag, yaz, sehir('syene').enlem)) < 0.01);
  const saatAl = ogleSaati(cag, yaz) - (sehir('iskenderiye').boylam - sehir('syene').boylam) / 15;
  const sA = uz.gunesYonu(cag, yaz, saatAl);
  assert.ok(Math.abs(uz.zenit(uz.al, sA) - ogleZenit(cag, yaz, sehir('iskenderiye').enlem)) < 0.01);
  // Syene öğlesinde İskenderiye'de Güneş meridyeni henüz geçmedi: zenit uzaklığı biraz fazla (yaklaşık 0,5°)
  const f = uz.zenit(uz.al, sS) - 7.476;
  assert.ok(f > 0.3 && f < 0.7, `fark ${f}`);
});

test('iç ters açılar: İskenderiye çubuğu ile ışın arasındaki açı = merkezdeki, ışına paralel doğru ile İskenderiye yarıçapı arasındaki açı', () => {
  const g = uz.gunesYonu(cag, yaz, 12);
  // merkezden İskenderiye'ye giden yarıçap, İskenderiye'deki dikey ile aynı doğrultudadır; merkezdeki ışına paralel doğru g yönündedir.
  const yaricap = [uz.al.konum[0] - uz.merkez[0], uz.al.konum[1] - uz.merkez[1], uz.al.konum[2] - uz.merkez[2]] as [number, number, number];
  const merkezdeki = aciArasi(yaricap.map((v) => v / boy(yaricap)) as [number, number, number], g);
  assert.ok(Math.abs(merkezdeki - uz.zenit(uz.al, g)) < 1e-6);
});

test('yerel tabanlar dik ve sağ elli; X sahne x ekseniyle kabaca aynı yönde', () => {
  for (const t of [uz.sy, uz.al]) {
    assert.ok(Math.abs(dot(t.X, t.Z)) < 1e-9 && Math.abs(dot(t.Y, t.Z)) < 1e-9 && Math.abs(dot(t.X, t.Y)) < 1e-9);
    assert.ok(t.X[0] > 0.99);
  }
});

test('ölçek: 1 m = 240/6 371 000 sahne birimi', () => {
  assert.ok(Math.abs(OLCEK_GERCEK - 3.767e-5) < 1e-8);
});
