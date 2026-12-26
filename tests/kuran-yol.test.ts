import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ADIM_SURESI, AYAK_EVRESI, VERI_SINIR, atPozu, gunBilgisi, gunDonumleri, haversineKm, kameraSinirla, mevsimOrtalamasi,
  mevsimParlakligi, sahneKamerasi, tasCifti, yolUzunlugu, yoldaNokta, TAS,
} from '../src/scripts/kuran/sure-yol-ciz.ts';

const oku = (y: string) => JSON.parse(readFileSync(new URL(`../src/data/kuran/${y}`, import.meta.url), 'utf8'));
const iklim = oku('iklim.json');
const yerler: any[] = oku('yol-yerler.json');

test('kamera veri sınırının dışına çıkmaz ve oran korunur', () => {
  for (const k of [[30, 10, 50, 30], [0, 0, 100, 60], [60, 38, 70, 45], [37, 18, 43, 25]] as [number, number, number, number][]) {
    const r = kameraSinirla(k, 2.6);
    assert.ok(r[0] >= VERI_SINIR[0] - 1e-9 && r[1] >= VERI_SINIR[1] - 1e-9 && r[2] <= VERI_SINIR[2] + 1e-9 && r[3] <= VERI_SINIR[3] + 1e-9, String(r));
    const cosL = Math.cos(((r[1] + r[3]) / 2) * Math.PI / 180);
    assert.ok(Math.abs(((r[2] - r[0]) * cosL) / (r[3] - r[1]) - 2.6) < 0.16);
  }
});

test('yol uzunluğu ve çizgi üstü nokta: uçlar uçlara denk, orta nokta ortada', () => {
  const p: [number, number][] = [[39.83, 21.42], [44.13, 17.49], [44.19, 15.37]];
  assert.deepEqual(yoldaNokta(p, 0), p[0]);
  assert.deepEqual(yoldaNokta(p, 1), p[2]);
  const top = yolUzunlugu(p);
  const o = yoldaNokta(p, 0.5);
  assert.ok(Math.abs(yolUzunlugu([p[0], o]) - top / 2) < 20);
  assert.ok(Math.abs(haversineKm([0, 0], [1, 0]) - 111.19) < 0.5);
});

test('mevsim ortalaması: Aralık–Şubat ve Haziran–Ağustos', () => {
  const o = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  assert.equal(mevsimOrtalamasi(o, 'kis'), (12 + 1 + 2) / 3);
  assert.equal(mevsimOrtalamasi(o, 'yaz'), (6 + 7 + 8) / 3);
});

test('kamera ve yol parlaklığı kışta güneyde, yazda kuzeyde', () => {
  const s = { kamera: [37.5, 12.5, 47.5, 24] as [number, number, number, number], kameraYaz: [33.5, 20, 43.5, 35] as [number, number, number, number] };
  assert.deepEqual(sahneKamerasi(s, 0), s.kamera);
  assert.deepEqual(sahneKamerasi(s, 1), s.kameraYaz);
  assert.ok(mevsimParlakligi(0).guney > mevsimParlakligi(0).kuzey);
  assert.ok(mevsimParlakligi(1).kuzey > mevsimParlakligi(1).guney);
});

test('at pozu: ayak yerin altına inmez, basan ayak yerde; sıra arka iz, arka öncü, ön iz, ön öncü; havada kalınan bir an var', () => {
  let askida = 0;
  for (let i = 0; i < 1000; i++) {
    const p = atPozu(i / 1000);
    for (const a of p.ayaklar) {
      assert.ok(a.y >= -1e-9, 'ayak yerin altında');
      if (a.temas) assert.ok(Math.abs(a.y) < 1e-9);
    }
    if (p.askida) askida++;
  }
  assert.ok(askida > 100 && askida < 600, String(askida));
  assert.deepEqual([...AYAK_EVRESI].slice().sort((a, b) => a - b), [...AYAK_EVRESI]);
  // her ayak çevrimde tam bir kez yere basar
  for (let ayak = 0; ayak < 4; ayak++) {
    let basma = 0, once = atPozu(0.9999).ayaklar[ayak].temas;
    for (let i = 0; i < 1000; i++) { const t = atPozu((i / 1000) % 1).ayaklar[ayak].temas; if (t && !once) basma++; once = t; }
    assert.equal(basma, 1, `ayak ${ayak}`);
  }
});

test('basan ayak zeminde sabit: gövde çerçevesinde geriye gidiş hızı gövde hızına eşit', () => {
  const dphi = 0.02, v = 1.8 / ADIM_SURESI;
  const a = atPozu(0.15).ayaklar[0], b = atPozu(0.15 + dphi).ayaklar[0];
  assert.ok(a.temas && b.temas);
  const hiz = (a.x - b.x) / (dphi * ADIM_SURESI);
  assert.ok(Math.abs(hiz - v) < 1e-6, String(hiz));
});

test('taş çifti havada tam bir noktada buluşur ve çarpışma o andan sonra', () => {
  const tau = TAS.tau * ADIM_SURESI;
  const t = tasCifti(tau);
  assert.ok(Math.abs(t.a[0] - t.b[0]) < 1e-9 && Math.abs(t.a[1] - t.b[1]) < 1e-9);
  assert.ok(t.a[1] > 0);
  assert.ok(!tasCifti(tau * 0.5).carpisma && tasCifti(tau).carpisma);
  const once = tasCifti(tau * 0.5);
  assert.ok(Math.abs(once.a[0] - once.b[0]) > 0.01);
});

test('gündönümlerinde öğle Güneşi: kışta Şam en alçak, yazda Güneş yüksekliği Mekke ve Şam arasında neredeyse aynı', () => {
  const g = gunDonumleri(612);
  const yer = (id: string) => yerler.find((y) => y.id === id);
  const bil = (id: string, gun: [number, number, number]) => gunBilgisi(yer(id).enlem, yer(id).boylam, gun);
  const k = { mekke: bil('mekke', g.kis), sam: bil('sam', g.kis), sana: bil('sana', g.kis) };
  const y = { mekke: bil('mekke', g.yaz), sam: bil('sam', g.yaz) };
  assert.ok(Math.abs(k.mekke.ogle - 45) < 1 && Math.abs(k.sam.ogle - 32.9) < 1 && Math.abs(k.sana.ogle - 51) < 1);
  assert.ok(Math.abs(y.mekke.ogle - 87.8) < 1 && Math.abs(y.sam.ogle - 80.1) < 1);
  assert.ok(y.sam.gunduz > y.mekke.gunduz, 'yazın Şam gündüzü daha uzun');
  assert.ok(k.sana.ogle - k.mekke.ogle > 5, 'kışın güneye gitmek Güneşi yükseltir');
  assert.ok(y.mekke.ogle - y.sam.ogle < 10, 'yazın kuzeye gitmek Güneşi pek alçaltmaz');
});

test('iklim verisi: 12 aylık değerler, dönem ve uyarı yazılı, Aden yok, Sana ve Ulâ için bulamadım satırı', () => {
  assert.equal(iklim.donem, '1991–2020');
  assert.match(iklim.uyari, /7\. yüzyıl değil/);
  for (const s of iklim.istasyonlar) { assert.equal(s.ortalama.length, 12, s.id); assert.ok(s.url.startsWith('https://')); assert.ok(['durak', 'ornek-yayla', 'ornek-kiyi'].includes(s.rol)); }
  assert.ok(!JSON.stringify(iklim).toLowerCase().includes('aden'));
  assert.deepEqual(iklim.bulunamayan.map((b: any) => b.id).sort(), ['sana', 'ula']);
  for (const b of iklim.bulunamayan) assert.match(b.neden, /normalini bulamadım/);
});

test('Cîzân, Abhâ ve Hamîs Muşeyt yolun durağı değil; notları istenen sözlerle yazılı', () => {
  const al = (id: string) => iklim.istasyonlar.find((s: any) => s.id === id);
  assert.equal(al('cizan').rol, 'ornek-kiyi');
  assert.match(al('cizan').not, /alçak kıyı örneği; Mekke–Necran–Sana'a yolunun üstünde değil/);
  for (const id of ['abha', 'hamis']) {
    assert.equal(al(id).rol, 'ornek-yayla');
    assert.match(al(id).not, /aynı dağ kuşağının kuzeyindeki yayla örnekleri, Sana'a'nın ölçümü değil/);
  }
  assert.deepEqual(iklim.istasyonlar.filter((s: any) => s.rol === 'durak').map((s: any) => s.id).sort(), ['medine', 'mekke', 'necran', 'sam', 'tebuk']);
});

test('yol sahneleri: yerler var, ayet numaraları sure içinde, Fîl ve Âdiyât yorum kuralları', () => {
  const ids = new Set(yerler.map((y) => y.id));
  for (const n of ['100', '105', '106']) {
    const y = oku(`sure/${n}-yol.json`), s = oku(`sure/${n}.json`);
    assert.equal(y.sure, n);
    for (const no of Object.keys(y.sahneler)) assert.ok(Number(no) >= 1 && Number(no) <= s.ayetler.length, `${n}:${no}`);
    assert.ok(y.sahneler[y.baslangic]);
    for (const id of y.yerler ?? []) assert.ok(ids.has(id), id);
    for (const r of y.yollar ?? []) for (const id of r.noktalar) assert.ok(ids.has(id), id);
  }
  const fil = oku('sure/105-yol.json');
  assert.deepEqual(fil.yerler.sort(), ['mekke', 'taif']); // Muğammis, Has'am, Muhassir için nokta yok
  for (const s of Object.values<any>(fil.sahneler)) assert.ok(!s.akis?.length, 'Fîl yolu sabit çizgi');
  const kur = oku('sure/106-yol.json');
  assert.ok(kur.sahneler['2'].mevsim && kur.sahneler['2'].grafik);
  const ad = oku('sure/100-yol.json');
  assert.equal(ad.tur, 'at');
  assert.match(ad.sahneler['2'].yazi, /nal olup olmadığını bulamadım/);
  assert.ok(Object.keys(ad.sahneler).length <= 5, 'ayette olmayan sahne yok');
});
