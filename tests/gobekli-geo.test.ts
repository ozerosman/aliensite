// Göbeklitepe 3B hesap katmanı (v0.18.1): gölge, üçgen, rastgele deneme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  gunesVektoru,
  golgeBoyu,
  golgeUcu,
  yerelZaman,
  gunYazi,
  saatYazi,
  idealUcgen,
  ucgenOlcusu,
  rastgeleUcgenDenemesi,
  halkaNoktalari,
  mesafe,
  MAKALE_KENAR,
} from '../src/scripts/kadim/gobekli-geo.ts';
import { gunesKonumu } from '../src/scripts/kadim/gokyuzu.ts';

const yakin = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} ≉ ${b}`);

test('güneş vektörü birim uzunlukta; güney ve tepe yönleri', () => {
  const v = gunesVektoru(180, 30);
  yakin(Math.hypot(...v), 1);
  yakin(v[0], 0);
  assert.ok(v[1] < 0, 'güneş güneydeyse y (kuzey) bileşeni eksi');
  yakin(v[2], 0.5);
  const t = gunesVektoru(77, 90);
  yakin(t[2], 1);
});

test('gölge boyu: 45°\'de boy kadar, 30°\'de √3 katı, ufukta sonsuz', () => {
  yakin(golgeBoyu(5.5, 45), 5.5);
  yakin(golgeBoyu(5.5, 30), 5.5 * Math.sqrt(3), 1e-9);
  assert.equal(golgeBoyu(5.5, 0), Infinity);
});

test('gölge ucu güneşin ters yönüne düşer', () => {
  // Güneş tam güneyde (180°): gölge kuzeye uzanır
  const u = golgeUcu({ x: 0, y: 0 }, 5.5, 180, 45)!;
  yakin(u.x, 0, 1e-9);
  yakin(u.y, 5.5, 1e-9);
  // Güneş doğuda (90°): gölge batıya
  const d = golgeUcu({ x: 0, y: 0 }, 5.5, 90, 45)!;
  yakin(d.x, -5.5, 1e-9);
  assert.equal(golgeUcu({ x: 0, y: 0 }, 5.5, 90, 0.5), null);
});

test('Göbeklitepe\'de 21 Aralık öğle gölgesi, 21 Haziran öğle gölgesinden birkaç kat uzun', () => {
  const [enlem, boylam] = [37.2236, 38.9217];
  // Güneş öğlesi: UTC+3 dilimi 45° boylamına göre, Göbeklitepe (38,92°) 6,08° batıda; 24 dk geç, yani ≈ 12:24
  const kis = gunesKonumu(yerelZaman(2026, 355, 12.4), enlem, boylam);
  const yaz = gunesKonumu(yerelZaman(2026, 172, 12.4), enlem, boylam);
  const bk = golgeBoyu(5.5, kis.yuk);
  const by = golgeBoyu(5.5, yaz.yuk);
  assert.ok(kis.yuk > 28 && kis.yuk < 31.5, `kış öğle yüksekliği ${kis.yuk}`);
  assert.ok(yaz.yuk > 75 && yaz.yuk < 77, `yaz öğle yüksekliği ${yaz.yuk}`);
  assert.ok(bk / by > 4, `oran ${bk / by}`);
  // Kış öğlesinde güneş güneyde: gölge kuzeye düşer
  assert.ok(Math.abs(kis.yon - 180) < 8);
});

test('yerel zaman ve yazılar', () => {
  assert.equal(yerelZaman(2026, 1, 3), Date.UTC(2026, 0, 1));
  assert.equal(gunYazi(2026, 1), '1 Ocak');
  assert.equal(gunYazi(2026, 359), '25 Aralık');
  assert.equal(saatYazi(9.5), '09:30');
  assert.equal(saatYazi(0), '00:00');
});

test('ideal üçgen eşkenar; ölçü açıları 60°', () => {
  const u = idealUcgen();
  const o = ucgenOlcusu(u.B, u.C, u.D);
  for (const k of o.kenarlar) yakin(k, MAKALE_KENAR, 1e-9);
  yakin(o.carpiklik, 0, 1e-12);
  for (const a of o.acilar) yakin(a, 60, 1e-9);
});

test('çarpıklık: bir köşeyi 25 cm kaydırmak %1,3 civarı çarpıklık verir, 1 m kaydırmak %5\'ten fazla', () => {
  const u = idealUcgen();
  const k1 = ucgenOlcusu(u.B, u.C, { x: u.D.x, y: u.D.y + 0.25 });
  assert.ok(k1.carpiklik > 0.005 && k1.carpiklik < 0.02, `${k1.carpiklik}`);
  const k2 = ucgenOlcusu(u.B, u.C, { x: u.D.x + 1, y: u.D.y });
  assert.ok(k2.carpiklik > 0.05, `${k2.carpiklik}`);
});

test('üçgen açıları 180° toplar', () => {
  const o = ucgenOlcusu({ x: 0, y: 0 }, { x: 7, y: 1 }, { x: 2, y: 9 });
  yakin(o.acilar[0] + o.acilar[1] + o.acilar[2], 180, 1e-9);
});

test('rastgele üç merkez %1,5 çarpıklığa nadiren düşer ve sonuç tohumla yinelenir', () => {
  const a = rastgeleUcgenDenemesi(60000);
  const b = rastgeleUcgenDenemesi(60000);
  assert.equal(a.gecen, b.gecen);
  assert.ok(a.oran < 0.02, `oran ${a.oran}`);
  // Sınırı genişletince oran büyür
  const genis = rastgeleUcgenDenemesi(60000, 0.15);
  assert.ok(genis.oran > a.oran * 5);
  assert.equal(a.deneme, 60000);
});

test('halka noktaları merkeze eşit uzaklıkta', () => {
  const m = { x: 3, y: -2 };
  const p = halkaNoktalari(m, 7, 11);
  assert.equal(p.length, 11);
  for (const q of p) yakin(mesafe(q, m), 7, 1e-9);
});
