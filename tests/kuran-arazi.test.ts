import test from 'node:test';
import assert from 'node:assert/strict';
import { demKur, demOrnekle, icinde, terrariumYukseklik, yukseklikRengi, R_DUNYA } from '../src/scripts/kuran/arazi.ts';

/** Metreyi Terrarium RGBA'ya kodlar (araclar/kuran/yukseklik-isle.py ile aynı). */
function kodla(m: number): [number, number, number, number] {
  const v = m + 32768;
  const r = Math.floor(v / 256);
  const g = Math.floor(v - r * 256);
  const b = Math.floor((v - Math.floor(v)) * 256);
  return [r, g, b, 255];
}

test('Terrarium: kodla–çöz gidiş dönüşü 1/256 m içinde, deniz seviyesi ve negatif değerler', () => {
  for (const m of [0, 1, 123.456, 2050.75, 3999.99, -420.5]) {
    const [r, g, b] = kodla(m);
    assert.ok(Math.abs(terrariumYukseklik(r, g, b) - m) <= 1 / 256 + 1e-9, String(m));
  }
  assert.deepEqual(kodla(0).slice(0, 3), [128, 0, 0]);
});

test('DEM: eğimli düzlem — eğim, hücre boyutundan bağımsız gerçek eğimi veriyor', () => {
  // 1 km'de 100 m yükselen (doğuya doğru) düzlem; enlem 20°K civarı, 0,1° × 0,1° pencere
  const w = 40;
  const h = 40;
  const sinir: [number, number, number, number] = [40, 20, 40.4, 20.4];
  const dxMetre = R_DUNYA * 1000 * ((sinir[2] - sinir[0]) / w) * (Math.PI / 180) * Math.cos(20.2 * (Math.PI / 180));
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) rgba.set(kodla(500 + 0.1 * dxMetre * i), (j * w + i) * 4);
  const d = demKur(sinir, w, h, rgba);
  const o = demOrnekle(d, 40.2, 20.2)!;
  assert.ok(Math.abs(o.egim - 0.1) < 2e-3, `eğim ${o.egim}`);
  assert.ok(Math.abs(o.yuk - (500 + 0.1 * dxMetre * (w / 2 - 0.5))) < 1, `yükseklik ${o.yuk}`);
});

test('DEM: kutu dışı null, kutu içi örnekleme ve kenar sıkıştırma', () => {
  const rgba = new Uint8ClampedArray(4 * 4);
  for (let i = 0; i < 4; i++) rgba.set(kodla(100 * i), i * 4); // 2×2 ızgara (ilk dört piksel kodlanıyor)
  const d = demKur([0, 0, 2, 2], 2, 2, rgba);
  assert.equal(demOrnekle(d, 3, 1), null);
  assert.ok(icinde(d, 1, 1) && !icinde(d, -0.1, 1));
  const k = demOrnekle(d, 0, 2)!; // sol üst köşe → (0,0) hücresi
  assert.ok(Math.abs(k.yuk - 0) < 1e-3);
});

test('Renk basamakları: yükseldikçe açılıyor, dik yamaç kayaya doğru koyulaşıyor, uçlarda sınırlı', () => {
  const lum = (c: number[]) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  assert.ok(lum(yukseklikRengi(4000, 0)) > lum(yukseklikRengi(1500, 0)));
  assert.ok(lum(yukseklikRengi(800, 0.5)) < lum(yukseklikRengi(800, 0)));
  assert.deepEqual(yukseklikRengi(-50, 0), yukseklikRengi(0, 0));
  assert.deepEqual(yukseklikRengi(9000, 0), yukseklikRengi(4200, 0));
});
