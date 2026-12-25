// Astronomi (v0.20.0): gezegen konumları, Kepler yasaları, ışık süreleri. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GEZEGENLER, konum, ogeler, keplerCoz, esitSureler, dilimAlani, boy, fark, hiz, isikSuresi, donem, ayYeri, yuzyilMs, sureYaz, AB_KM } from '../src/scripts/astronomi/yorunge.ts';
import { CISIMLER, cisimBul, buyutme } from '../src/scripts/astronomi/cisimler.ts';

const DER = Math.PI / 180;
const yakin = (a: number, b: number, h: number, ad = '') => assert.ok(Math.abs(a - b) <= h, `${ad} ${a} ≠ ${b} ± ${h}`);
/** Dünya'dan bakınca iki yön arasındaki açı (derece) */
const aci = (u: number[], v: number[]) => Math.acos((u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v))) / DER;
const dunyadan = (id: 'mars' | 'jupiter' | 'saturn' | 'venus' | 'merkur', ms: number) => fark(konum(id, ms), konum('dunya', ms));

test('Kepler denklemi: M = E − e sin E', () => {
  for (const e of [0, 0.017, 0.2, 0.7, 0.95]) for (let M = -3.1; M <= 3.1; M += 0.31) { const E = keplerCoz(M, e); yakin(E - e * Math.sin(E), M, 1e-10); }
});

test('bilinen olaylar: Büyük Kavuşum 21 Aralık 2020 (Jüpiter ile Satürn 0,1°)', () => {
  // Olayda ayrılık 0,102°; tablonun hata payı Jüpiter 400″, Satürn 600″ → ~0,28°
  assert.ok(aci(dunyadan('jupiter', Date.UTC(2020, 11, 21, 18)), dunyadan('saturn', Date.UTC(2020, 11, 21, 18))) < 0.4);
});

test('bilinen olaylar: Venüs geçişi 6 Haziran 2012, Merkür geçişi 11 Kasım 2019 (Güneş diskinin önünde)', () => {
  for (const [id, ms] of [['venus', Date.UTC(2012, 5, 6, 1, 30)], ['merkur', Date.UTC(2019, 10, 11, 15, 20)]] as const) {
    const gunes = fark([0, 0, 0], konum('dunya', ms));
    assert.ok(aci(dunyadan(id, ms), gunes) < 0.28, id);
  }
});

test('Mars karşı konumu 27 Ağustos 2003: 0,3727 AB', () => yakin(boy(dunyadan('mars', Date.UTC(2003, 7, 27, 10))), 0.37272, 0.0004));

test('Dünya günberi ~0,9833 AB (Ocak başı), günöte ~1,0167 AB (Temmuz başı)', () => {
  yakin(boy(konum('dunya', Date.UTC(2026, 0, 3, 17))), 0.9833, 0.0003);
  yakin(boy(konum('dunya', Date.UTC(2026, 6, 6, 17))), 1.0167, 0.0003);
});

test('Ay: 24 Aralık 2026 dolunayında Güneş’in tam karşısında ve yakın', () => {
  const ms = Date.UTC(2026, 11, 24, 1, 28);
  yakin(aci(ayYeri(ms), konum('dunya', ms)), 0, 5.5); // ekliptik enlemi en çok 5,1°
  yakin(boy(ayYeri(ms)) * AB_KM, 356700, 1500);
});

test('ikinci yasa: eşit sürede eşit alan; ikinci: toplam = πab', () => {
  for (const id of GEZEGENLER) {
    const o = ogeler(id, yuzyilMs(Date.UTC(2026, 11, 25)));
    const E = esitSureler(o.e, 12);
    const A = E.slice(1).map((e2, k) => dilimAlani(o, E[k], e2));
    for (const a of A) yakin(a / A[0], 1, 1e-9, id);
    yakin(A.reduce((x, y) => x + y, 0), Math.PI * o.a * o.a * Math.sqrt(1 - o.e ** 2), 1e-9 * o.a ** 2);
  }
});

test('üçüncü yasa: bir dönem sonra gezegen aynı yerde', () => {
  for (const id of ['merkur', 'venus', 'mars', 'jupiter'] as const) {
    const T = donem(ogeler(id, 0).a) * 365.25636 * 86400000;
    assert.ok(aci(konum(id, 0), konum(id, T)) < 0.4, id);
  }
});

test('hız ve ışık: Dünya ~29,8 km/s, Güneş ışığı 499 s, Neptün ~4 sa', () => {
  yakin(hiz(1, 1), 29.785, 0.01);
  yakin(isikSuresi(1), 499.005, 0.01);
  yakin(isikSuresi(30.07) / 3600, 4.17, 0.01);
  assert.equal(sureYaz(499), '8 dk 19 sn');
});

test('cisim tablosu: gerçek ölçekte kat 1; görünür ölçekte Güneş Merkür’ün yörüngesine, Jüpiter komşularına değmiyor', () => {
  for (const c of CISIMLER) yakin(buyutme(c, 0), 1, 1e-12);
  const R = (id: string) => (cisimBul(id).r * buyutme(cisimBul(id), 1)) / AB_KM;
  assert.ok(R('gunes') + R('merkur') < 0.307);
  const yolu: [string, number][] = GEZEGENLER.slice(0, 8).map((id) => [id, ogeler(id, 0).a]);
  for (let i = 1; i < yolu.length; i++) assert.ok(R(yolu[i][0]) + R(yolu[i - 1][0]) < yolu[i][1] - yolu[i - 1][1], yolu[i][0]);
});

// ---- v0.20.1
import { IC_YAPI } from '../src/scripts/astronomi/icyapi.ts';
import { UYDULAR, uyduAcisi, laplaceAcisi, halkaPeriyodu, HALKA_IC, HALKA_DIS } from '../src/scripts/astronomi/uydular.ts';

test('iç yapı: her cismin katmanları içten dışa artıyor ve yüzeyde bitiyor', () => {
  for (const c of CISIMLER) {
    const k = IC_YAPI[c.id].katmanlar;
    k.forEach((x, i) => assert.ok(x.r > (i ? k[i - 1].r : 0) && x.r <= 1, `${c.id} ${x.ad}`));
    assert.equal(k[k.length - 1].r, 1);
    assert.ok(IC_YAPI[c.id].kaynak.length > 5);
  }
});

test('uydular: Kepler’in üçüncü yasası her gezegenin kendi uyduları arasında tutuyor (a³/P² sabit)', () => {
  for (const g of new Set(UYDULAR.map((u) => u.gezegen))) {
    const q = UYDULAR.filter((u) => u.gezegen === g).map((u) => u.a ** 3 / u.P ** 2);
    for (const x of q) yakin(x / q[0], 1, 0.006, g);
  }
});

test('Laplace rezonansı: λ1 − 3λ2 + 2λ3 = 180° her zaman', () => {
  for (const y of [1900, 2000, 2026, 2049]) yakin(laplaceAcisi(Date.UTC(y, 5, 1)), 180, 0.05, String(y));
});

test('24 Ocak 2015 (Hubble kareleri): 06:28’de Io ve Callisto Jüpiter’in önünde, Europa henüz değil; 07:10’da Europa da önünde', () => {
  const x = (id: string, dk: number) => {
    const g = Date.UTC(2015, 0, 24, 6, dk);
    const v = fark(konum('dunya', g), konum('jupiter', g));
    const u = UYDULAR.find((k) => k.id === id)!;
    const f = uyduAcisi(u, g - isikSuresi(boy(v)) * 1000) - Math.atan2(v[1], v[0]) / DER;
    assert.ok(Math.cos(f * DER) > 0, `${id} arkada`);
    return (Math.sin(f * DER) * u.a) / 71492; // Jüpiter yarıçapı cinsinden, diskin ortasından
  };
  assert.ok(Math.abs(x('io', 28)) < 1 && Math.abs(x('callisto', 28)) < 1);
  assert.ok(x('europa', 28) < -1.05);
  assert.ok(Math.abs(x('europa', 70)) < 1);
});

test('halka: iç kenar dış kenardan hızlı; Satürn’ün günü (10,6 sa) ikisinin arasında', () => {
  yakin(halkaPeriyodu(HALKA_IC), 5.78, 0.05);
  yakin(halkaPeriyodu(HALKA_DIS), 14.33, 0.05);
});
