// Lazer I · Silfvast 7 fiziği (v0.16). Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LAZERLER, lazerBul, sigmaLorentz, sigmaDoppler, sigmaFormul, isat, fsat, fotonEnerjisi, kazanc, tersleme,
  doyumUssu, doyumOrani, lsat, iraksama, buyumeDoygun, buyumeUstel,
  turKazanci, turKaybi, gEsik, gGereken, gecisSayisi, optikYol, doyumSuresi, turSuresi, gecisSuresi, C,
} from '../src/scripts/lazer/fizik.ts';
import { trSayi, bilimsel, bilimselTex, zamanYaz, uzunlukYaz, ustYaz, aciYaz, dalgaYaz } from '../src/scripts/lazer/bicim.ts';

const yakin = (a: number, b: number, tol: number, ad = '') => assert.ok(Math.abs(a - b) <= tol, `${ad} ${a} ≠ ${b} (±${tol})`);
const goreli = (a: number, b: number, tol: number, ad = '') => yakin(a / b, 1, tol, ad);

test('σ: Nd:YAG Lorentz formülüyle ≈ 3,1×10⁻²², He-Ne Doppler formülüyle ≈ 3,4×10⁻¹⁷', () => {
  const yag = lazerBul('nd-yag');
  goreli(sigmaLorentz(1.064e-6, yag.A!, yag.n, yag.dnuH!), 3.1e-22, 0.02, 'YAG');
  const hene = lazerBul('he-ne');
  goreli(sigmaDoppler(632.8e-9, hene.A!, hene.dnuD!), 3.4e-17, 0.02, 'He-Ne');
  // ön ayardan aynı sonuç (λ tablodaki 1064,1 nm olduğu için çok az farklı)
  goreli(sigmaFormul(yag), 3.1e-22, 0.02, 'YAG ön ayar');
  goreli(sigmaFormul(hene), 3.4e-17, 0.02, 'He-Ne ön ayar');
  assert.ok(Number.isNaN(sigmaFormul(lazerBul('ar'))), 'A bilinmiyorsa NaN');
});

test('σ: formül Tablo 7-1 değerine He-Ne ve He-Cd için %15 içinde yakın; YAG\'da beş kat fark var', () => {
  const hecd = lazerBul('he-cd');
  goreli(sigmaFormul(hecd), hecd.sigma, 0.05, 'He-Cd');
  const hene = lazerBul('he-ne');
  goreli(sigmaFormul(hene), hene.sigma, 0.15, 'He-Ne');
  const yag = lazerBul('nd-yag');
  const oran = sigmaFormul(yag) / yag.sigma;
  assert.ok(oran > 4 && oran < 5.5, `YAG formül/tablo oranı ${oran}`);
});

test('g = σΔN: ΔN = 5×10¹⁵ m⁻³, σ = 3×10⁻¹⁷ m² → g = 0,15 m⁻¹; 12 / g = 80 m', () => {
  const g = kazanc(3e-17, 5e15);
  yakin(g, 0.15, 1e-12);
  yakin(12 / g, 80, 1e-9);
  goreli(tersleme(3e-17, g), 5e15, 1e-12);
});

test('foton enerjisi ve doyum: hν, I_sat = hν/(σ τ_u), F_sat = hν/σ', () => {
  yakin(fotonEnerjisi(632.8e-9) * 1e19, 3.139, 0.002, 'hν He-Ne (×10⁻¹⁹ J)');
  const yag = lazerBul('nd-yag');
  const beklenen = fotonEnerjisi(yag.lambda) / (yag.sigma * (1 / yag.A!));
  goreli(isat(yag), beklenen, 1e-12, 'I_sat YAG');
  // 1/A = 232,6 µs → I_sat yaklaşık 1,2×10⁷ W/m²
  goreli(isat(yag), 1.235e7, 0.01);
  goreli(fsat(yag.lambda, yag.sigma), fotonEnerjisi(yag.lambda) / yag.sigma, 1e-12);
  assert.ok(Number.isNaN(isat(lazerBul('ar'))), 'τ_u ve A yoksa I_sat bilinmiyor');
  // τ_u verilirse o kullanılır
  const o = { ...yag, tauU: 100e-6 };
  goreli(isat(o), fotonEnerjisi(yag.lambda) / (yag.sigma * 100e-6), 1e-12);
});

test('doyuma ulaşma: e^x = 16 (L_sat/d_a)²; r = 1 → 2,77; r = 100 → ≈ 12; r = 10 … 1000 → 7 … 17', () => {
  yakin(doyumUssu(1), Math.log(16), 1e-12);
  yakin(doyumUssu(1), 2.77, 0.01);
  yakin(Math.exp(doyumUssu(1)), 16, 1e-9);
  yakin(doyumUssu(100), 11.98, 0.01);
  goreli(Math.exp(12), 1.6e5, 0.03); // notlarda e¹² ≈ 1,6×10⁵
  yakin(doyumUssu(10), 7.38, 0.01);
  yakin(doyumUssu(1000), 16.59, 0.01);
  for (const r of [1, 3, 10, 100, 1000]) yakin(doyumOrani(doyumUssu(r)), r, 1e-9, 'ters');
});

test('L_sat: g = 0,15 m⁻¹ ve d_a = 0,8 m için ≈ 80 m (L_sat/d_a ≈ 100); g büyüdükçe L_sat kısalır', () => {
  const L = lsat(0.15, 0.8);
  yakin(L, 80, 0.5);
  yakin(L / 0.8, 100, 1);
  // tutarlılık: bulunan L denklemi sağlıyor
  yakin(0.15 * L, doyumUssu(L / 0.8), 1e-9);
  assert.ok(lsat(1.5, 0.8) < L);
  assert.ok(Number.isNaN(lsat(0, 1)));
  assert.ok(Number.isNaN(lsat(1, -1)));
});

test('ıraksama: ince-uzun ortamda küçük (L_sat/d_a = 100 → 10 mrad), şişman-kısa ortamda büyük (≈ 1 rad)', () => {
  yakin(iraksama(100), 0.01, 1e-12);
  yakin(iraksama(1), 1, 1e-12);
  assert.ok(iraksama(1000) < iraksama(10));
});

test('doyuma giden büyüme: küçük şiddette üstel, büyük şiddette doğrusal; kapalı çözümü sağlar', () => {
  const Isat = 1;
  const I0 = 1e-6;
  const g = 1;
  // ilk bölge: doyum yokmuş gibi
  goreli(buyumeDoygun(g, 3, I0, Isat), buyumeUstel(g, 3, I0), 1e-4, 'üstel bölge');
  // denklem: ln(I/I0) + (I − I0)/Isat = g z
  for (const z of [1, 5, 10, 13.8, 14.5, 20, 40]) {
    const I = buyumeDoygun(g, z, I0, Isat);
    yakin(Math.log(I / I0) + (I - I0) / Isat, g * z, 1e-8, `z=${z}`);
  }
  // büyük şiddette artış z ile doğrusal: dI/dz ≈ g I_sat
  const a = buyumeDoygun(g, 1000, I0, Isat);
  const b = buyumeDoygun(g, 1001, I0, Isat);
  yakin(b - a, g * Isat, 0.01);
  // tek yönlü artıyor
  let onceki = 0;
  for (let z = 0; z <= 30; z += 0.5) {
    const I = buyumeDoygun(g, z, I0, Isat);
    assert.ok(I >= onceki);
    onceki = I;
  }
  yakin(buyumeDoygun(g, 0, I0, Isat), I0, 1e-18);
});

test('eşik: iki özdeş aynada g_th = ln(1/R²)/(2L); eşikte tur çarpanı 1; kayıplar eşiği yükseltir', () => {
  const R = 0.98;
  const k = { L: 0.3, R1: R, R2: R, a1: 0, a2: 0, alfa: 0 };
  const gth = gEsik(k);
  yakin(gth, Math.log(1 / (R * R)) / (2 * k.L), 1e-12);
  yakin(turKazanci({ ...k, g: gth }), 1, 1e-12);
  assert.ok(turKazanci({ ...k, g: gth * 1.1 }) > 1);
  assert.ok(turKazanci({ ...k, g: gth * 0.9 }) < 1);
  // a₁, a₂ ve α eşiği yükseltir; α doğrudan eklenir
  const kayipli = { ...k, a1: 0.01, a2: 0.01, alfa: 0.05 };
  assert.ok(gEsik(kayipli) > gth + 0.05);
  yakin(gEsik({ ...k, alfa: 0.05 }), gth + 0.05, 1e-12);
  yakin(turKazanci({ ...kayipli, g: gEsik(kayipli) }), 1, 1e-12);
  yakin(turKaybi(kayipli), 1 / (R * R * 0.99 * 0.99), 1e-12);
});

test('üç durumda gereken kazanç: aynasız 12/L, tek aynada 12/2L, iki aynada eşik', () => {
  const k = { L: 0.2, R1: 0.99, R2: 0.95, a1: 0.005, a2: 0.005, alfa: 0 };
  yakin(gGereken('aynasiz', k), 60, 1e-9);
  yakin(gGereken('tek', k), 30, 1e-9);
  yakin(gGereken('iki', k), gEsik(k), 1e-12);
  assert.ok(gGereken('iki', k) < gGereken('tek', k) / 50, 'aynalar gereken kazancı çok azaltıyor');
});

test('Tablo 7-2: geçiş sayısı m = 12/(g_th L) ve doyuma ulaşma süresi t_s notlardaki değerler', () => {
  for (const o of LAZERLER) {
    const { gth, L, m, d, eta, ts } = o.amp;
    goreli(gecisSayisi(gth, L), m, 0.01, `${o.ad} m`);
    const etaL = eta;
    // kovuğun geri kalanı (aynalar arası boşluk) havada: η_C = 1
    const t = doyumSuresi(m, d, L, 1, etaL);
    goreli(t, ts, 0.04, `${o.ad} t_s`);
  }
});

test('optik yol: d\' = η_C(d − L) + η_L L; Nd:YAG kovuğunda t_s ≈ 1,1×10⁻⁸ s', () => {
  yakin(optikYol(0.2, 0.1, 1, 1.82), 0.1 + 0.182, 1e-12);
  // η_C = η_L = 1 ise yol d
  yakin(optikYol(0.2, 0.1, 1, 1), 0.2, 1e-12);
  goreli(doyumSuresi(12, 0.2, 0.1, 1, 1.82), 1.1e-8, 0.03);
  yakin(turSuresi(0.2, 0.1, 1, 1), 2 * 0.2 / C, 1e-18);
  yakin(gecisSuresi(0.1, 1.82), 0.182 / C, 1e-18);
});

test('ön ayarlar: sayılar tutarlı ve kimlikler benzersiz', () => {
  assert.equal(new Set(LAZERLER.map((l) => l.id)).size, LAZERLER.length);
  for (const l of LAZERLER) {
    assert.ok(l.lambda > 1e-7 && l.lambda < 2e-6, l.id);
    assert.ok(l.sigma > 0 && l.n >= 1, l.id);
    assert.ok(l.amp.gth > 0 && l.amp.L > 0 && l.amp.d >= l.amp.L, l.id);
  }
  assert.equal(lazerBul('olmayan').id, LAZERLER[0].id);
  // gazlarda gerekli uzunluk 12/g_th: He-Ne 80 m, bakır buharı 2,4 m
  yakin(12 / lazerBul('he-ne').amp.gth, 80, 1e-9);
  yakin(12 / lazerBul('cu').amp.gth, 2.4, 1e-9);
});

test('sayı yazımı: ondalık virgül, bilimsel gösterim, zaman ve uzunluk', () => {
  assert.equal(trSayi(0.1523, 2), '0,15');
  assert.equal(trSayi(-2.5, 2), '−2,5');
  assert.equal(trSayi(100, 3), '100');
  assert.equal(ustYaz(-23), '⁻²³');
  assert.equal(bilimsel(6.5e-23), '6,5×10⁻²³');
  assert.equal(bilimsel(3.0e-17), '3×10⁻¹⁷');
  assert.equal(bilimsel(1.2e11), '1,2×10¹¹');
  assert.equal(bilimsel(0.15), '0,15');
  assert.equal(bilimsel(9.96e-6), '1×10⁻⁵');
  assert.equal(bilimselTex(6.5e-23), '6{,}5\\times 10^{-23}');
  assert.equal(zamanYaz(3.2e-9), '3,2 ns');
  assert.equal(zamanYaz(2.7e-7), '270 ns');
  assert.equal(zamanYaz(1.1e-8), '11 ns');
  assert.equal(uzunlukYaz(0.2), '20 cm');
  assert.equal(uzunlukYaz(80), '80 m');
  assert.equal(aciYaz(0.01), '10 mrad');
  assert.equal(dalgaYaz(632.8e-9), '632,8 nm');
  assert.equal(dalgaYaz(1064.1e-9), '1,064 µm');
});

// ---------- Silfvast 8: eşiğin üstü (v0.16.1) ----------
import {
  doymusKazanc, kararliSiddet, buyumeDogrusal, cikisSiddeti, enIyiGecirgenlik, enIyiCikis, fotonOmru,
  gevsemeFrekansi, gevsemeSonum, gevsemeAdim, yukseltecAkisi,
} from '../src/scripts/lazer/fizik.ts';

test('doyum: kararlı şiddette kazanç tam eşiğe iner (g_ss = g_th)', () => {
  const g0 = 0.6;
  const gth = 0.2;
  const Iss = kararliSiddet(g0, gth, 1);
  goreli(Iss, 2, 1e-12, 'I_ss');
  goreli(doymusKazanc(g0, Iss, 1), gth, 1e-12, 'g_ss');
  assert.equal(kararliSiddet(0.1, 0.2, 1), 0, 'eşiğin altında ışın yok');
});

test('doyum: üstelden doğrusala; I ≫ I_sat için eğim g₀ I_sat', () => {
  const g0 = 2;
  const I0 = 1e-6;
  const z1 = 1000;
  const z2 = 1001;
  const e1 = buyumeDoygun(g0, z1, I0, 1);
  const e2 = buyumeDoygun(g0, z2, I0, 1);
  yakin((e2 - e1) / (g0 * 1 * (z2 - z1)), 1, 0.01, 'doğrusal eğim');
  // başta üstel
  goreli(buyumeDoygun(g0, 1, I0, 1), buyumeUstel(g0, 1, I0), 1e-3, 'üstel bölge');
  // doğrusal ifade büyük z'de aynı basamakta
  goreli(buyumeDogrusal(g0, z1, I0, 1), e1, 0.5, 'doğrusal bölge');
});

test('çıkış aynası: t_opt gerçekten maksimum; I_t^opt = (t_opt² / 2a) I_sat', () => {
  const g0L = 0.3;
  const a = 0.01;
  const t0 = enIyiGecirgenlik(g0L, a);
  yakin(t0, Math.sqrt(0.003) - 0.01, 1e-12, 't_opt');
  const en = cikisSiddeti(g0L, a, t0, 1);
  for (let t = 0.002; t < 0.29; t += 0.002) assert.ok(cikisSiddeti(g0L, a, t, 1) <= en + 1e-12, `t = ${t}`);
  goreli(enIyiCikis(g0L, a, 1), en, 1e-9, 'I_t^opt');
  // g₀ L büyüdükçe tepe sağa kayıyor, a büyüdükçe de
  assert.ok(enIyiGecirgenlik(0.6, a) > t0);
  assert.ok(enIyiGecirgenlik(g0L, 0.02) > 0 && enIyiGecirgenlik(0.02, 0.05) === 0, 'eşiğin altında 0');
});

test('çıkış gücü pompaya karşı: eşikte kırılan doğru', () => {
  const a = 0.01;
  const t = 0.04;
  const gthL = a + t;
  assert.equal(cikisSiddeti(0.9 * gthL, a, t, 1), 0);
  yakin(cikisSiddeti(2 * gthL, a, t, 1), (t / 2) * 1, 1e-12, 'r = 2');
  yakin(cikisSiddeti(3 * gthL, a, t, 1) - cikisSiddeti(2 * gthL, a, t, 1), t / 2, 1e-12, 'eğim');
});

test('foton ömrü ve gevşeme frekansı', () => {
  // He-Ne tipi: d = 0,2 m, η = 1, kayıp: R₁R₂ = 0,99·0,98 → ln√(R₁R₂) ≈ −0,0100
  const tc = fotonOmru(1, 0.2, 0, 0.2, 0.99, 0.98);
  yakin(tc * 1e9, (0.2 / (C * -Math.log(Math.sqrt(0.99 * 0.98)))) * 1e9, 0.01, 't_c (ns)');
  yakin(tc * 1e9, 44.1, 0.2, 't_c ≈ 44 ns');
  const wro = gevsemeFrekansi(3, 230e-6, 5e-9);
  goreli(wro, Math.sqrt(2 / (230e-6 * 5e-9)), 1e-12);
  goreli(gevsemeSonum(3, 230e-6), 3 / (2 * 230e-6), 1e-12);
});

test('gevşeme salınımı: sayısal çözüm kararlı hâle (m = 1, n = r − 1) iner ve ω_ro ile salınır', () => {
  const r = 3;
  const K = 1e4;
  const d = { m: 0, n: 1e-9 };
  const ds = 0.8 / (K * r); // kararlılık: K (m−1) ds < 2,5
  const n: number[] = [];
  for (let i = 0; i * ds < 12; i++) {
    gevsemeAdim(d, r, K, ds);
    n.push(d.n);
  }
  yakin(d.m, 1, 1e-3, 'm');
  yakin(d.n, r - 1, 1e-2, 'n');
  // küçük salınım bölgesinde (s ≈ 5–6,5; ilk spiking darbeleri sinüs değil ve çok daha yavaş) ardışık yerel tepelerden dönemi ölç; ilk sivri darbeler sinüs değil
  const tepe: number[] = [];
  for (let i = 1; i < n.length - 1; i++) if (n[i] > n[i - 1] && n[i] >= n[i + 1] && n[i] > r - 1 + 1e-6 && i * ds > 5 && i * ds < 6.5) tepe.push(i * ds);
  assert.ok(tepe.length >= 3, 'salınım var');
  const donem = tepe[2] - tepe[1];
  const w = (2 * Math.PI) / donem;
  goreli(w, gevsemeFrekansi(r, 1, 1 / K), 0.15, 'ω_ro');
});

test('gevşeme: τ_u ≈ t_c olunca salınım yok (K = 1 → tek yönlü yaklaşma)', () => {
  const d = { m: 0, n: 1e-9 };
  let maks = 0;
  for (let i = 0; i < 4000; i++) {
    gevsemeAdim(d, 3, 1, 0.005);
    maks = Math.max(maks, d.n);
  }
  yakin(d.n, 2, 0.02, 'n');
  assert.ok(maks < 2 * 1.2, `fazla aşım yok (${maks})`);
});

test('yükselteç: F₀ ≪ F_sat üstel, F₀ ≫ F_sat doğrusal', () => {
  goreli(yukseltecAkisi(1e-4, 1, 2, 1), 1e-4 * Math.exp(2), 1e-3, 'üstel');
  yakin(yukseltecAkisi(20, 1, 2, 3), 20 + 2 * 1 * 3, 1e-6, 'doğrusal');
  yakin(yukseltecAkisi(0.7, 1, 0, 5), 0.7, 1e-12, 'z = 0');
});

test('Nd:YAG yükselteç örneği: 296 mJ, F_sat = 3,77 kJ/m² ve 1 cm çap (Silfvast 13.1)', () => {
  yakin(3.77e3 * Math.PI * 0.005 * 0.005, 0.296, 0.002);
});

// ---------- Silfvast 9: nüfus terslemesi ----------
import { kararliHal, sistemKur, terslemeOrani, yakutEsik, dortEsik, isinimsalHiz, carpismaHizi, aynaliX, pompaAkisi, KATI_HAL, kuantumVerimi, akimYogunlugu, yayilmaUzunlugu, AYNASIZ_X, HIZLI } from '../src/scripts/lazer/fizik.ts';

test('iki seviye: ne kadar pompalansa N_l/N = 0,5 altına inmez, tersleme olmaz', () => {
  for (const W of [0.1, 1, 10, 1e3, 1e6]) {
    const s = sistemKur('iki', { pompa: W, oran: 0 });
    const x = kararliHal(2, s.gecis);
    assert.ok(Math.abs(x[0] + x[1] - 1) < 1e-12);
    assert.ok(x[0] > 0.5 && x[1] < 0.5, `W=${W}`);
    assert.ok(terslemeOrani('iki', { pompa: W, oran: 0 }) < 1);
  }
  // W → ∞: N_l/N → 0,5
  const x = kararliHal(2, sistemKur('iki', { pompa: 1e9, oran: 0 }).gecis);
  assert.ok(Math.abs(x[0] - 0.5) < 1e-6);
});

test('yakut (üç seviye, ara seviye üst): N_u/N_l = γ_iu Γ / (γ_ul (γ_iu + γ_il)), eşik Γ = γ_ul (1 + γ_il/γ_iu)', () => {
  const oran = 0.05; // γ_il / γ_iu
  const gI = HIZLI * oran;
  for (const G of [0.5, 1.05, 3, 50]) {
    const beklenen = (HIZLI * G) / (1 * (HIZLI + gI));
    assert.ok(Math.abs(terslemeOrani('yakut', { pompa: G, oran }) - beklenen) < 1e-9 * Math.max(1, beklenen));
  }
  const esik = yakutEsik(oran);
  assert.ok(terslemeOrani('yakut', { pompa: esik * 0.99, oran }) < 1);
  assert.ok(terslemeOrani('yakut', { pompa: esik * 1.01, oran }) > 1);
  // eşik her zaman γ_ul'dan büyük: terslemeye hep γ_ul'dan fazla pompa gerekir
  assert.ok(esik > 1);
});

test('gaz tipi (üç seviye, en üst seviye üst): N_u/N_l = γ_l0/γ_ul, pompadan bağımsız; alt seviye hızlı boşalmalı', () => {
  for (const oran of [0.3, 1, 10, 100]) {
    for (const G of [0.01, 1, 100]) {
      const r = terslemeOrani('gaz', { pompa: G, oran });
      assert.ok(Math.abs(r - oran) < 1e-9 * Math.max(1, oran), `oran=${oran} G=${G} r=${r}`);
    }
  }
  assert.ok(terslemeOrani('gaz', { pompa: 5, oran: 0.5 }) < 1);
  assert.ok(terslemeOrani('gaz', { pompa: 5, oran: 5 }) > 1);
});

test('gaz: ışınım tuzaklanması etkin γ_l0\'ı (1 − p) ile azaltır ve terslemeyi bozar', () => {
  const temiz = terslemeOrani('gaz', { pompa: 5, oran: 4 });
  const tuzakli = terslemeOrani('gaz', { pompa: 5, oran: 4, tuzak: 0.8 });
  assert.ok(Math.abs(tuzakli - 4 * 0.2) < 1e-9);
  assert.ok(temiz > 1 && tuzakli < 1);
});

test('gaz: elektron çarpışmaları u ve l\'yi ısıl dengeye çeker, oran e^{-ΔE/kT}\'ye yaklaşır', () => {
  const ek = 3;
  const r0 = terslemeOrani('gaz', { pompa: 5, oran: 10 });
  const rk = terslemeOrani('gaz', { pompa: 5, oran: 10, carpisma: 1e6, ekUL: ek });
  assert.ok(rk < r0);
  assert.ok(Math.abs(rk - Math.exp(-ek)) / Math.exp(-ek) < 0.01, String(rk));
});

test('dört seviye: N_u/N_l = γ_l0 Γ / (γ_ul (γ_0l + Γ)); pompa eşiği ≈ e^{-ΔE/kT} γ_ul', () => {
  const ek = 8;
  const g0l = HIZLI * Math.exp(-ek);
  for (const G of [1e-4, 1e-3, 0.1, 5]) {
    const beklenen = (HIZLI * G) / (1 * (g0l + G));
    assert.ok(Math.abs(terslemeOrani('dort', { pompa: G, oran: ek }) - beklenen) < 1e-9 * Math.max(1, beklenen));
  }
  const esik = dortEsik(ek);
  assert.ok(Math.abs(esik / Math.exp(-ek) - 1) < 0.02);
  assert.ok(terslemeOrani('dort', { pompa: esik * 0.9, oran: ek }) < 1 && terslemeOrani('dort', { pompa: esik * 1.1, oran: ek }) > 1);
  // dört seviyede eşik, yakut tipi üç seviyenin eşiğinden e^{-ΔE/kT} kat küçük
  assert.ok(esik < 1e-2 * yakutEsik(0.05));
});

test('bozunma ölçekleri: ışınımsal ΔE², çarpışmalı 1/ΔE', () => {
  assert.ok(Math.abs(isinimsalHiz(4) / isinimsalHiz(2) - 4) < 1e-12);
  assert.ok(Math.abs(carpismaHizi(4) / carpismaHizi(2) - 0.5) < 1e-12);
});

test('pompa gereksinimi: Tablo 10-2 çarpımları ve Nd:YVO₄ için gerekli akış', () => {
  // Tablo 10-2: σ τ (m²·s)
  const beklenen: Record<string, number> = { 'Yakut': 7.5e-27, 'Nd:YAG': 6.44e-27, 'Nd:cam': 1.1e-27, 'Cr:BeAl₂O₄': 2.6e-28, 'Ti:Al₂O₃': 1.29e-28, 'Li:SAF': 3.22e-28, 'Li:CAF': 2.21e-28, 'Erbiyum': 7.7e-27, 'Nd:YVO₄': 3.0e-26, 'Nd:YLF': 5.76e-27, 'Yb:YAG': 2.02e-27 };
  for (const k of KATI_HAL) {
    const sg = k.sigma * k.tauU;
    assert.ok(Math.abs(sg / beklenen[k.ad] - 1) < 0.02, `${k.ad}: ${sg}`);
  }
  const yvo = KATI_HAL.find((k) => k.ad === 'Nd:YVO₄')!;
  const yag = KATI_HAL.find((k) => k.ad === 'Nd:YAG')!;
  // Aynasız: N_j Γ L = 12 / (σ τ); Nd:YVO₄ Nd:YAG'dan yaklaşık 4,7 kat az pompa ister
  const a = pompaAkisi(AYNASIZ_X, yag.sigma, yag.tauU) / pompaAkisi(AYNASIZ_X, yvo.sigma, yvo.tauU);
  assert.ok(Math.abs(a - 3.0e-26 / 6.44e-27) / a < 0.01);
  // İki ayna: ½ ln(1/R₁R₂); R₁R₂ = 0,99·0,95
  assert.ok(Math.abs(aynaliX(0.99, 0.95) - 0.5 * Math.log(1 / (0.99 * 0.95))) < 1e-12);
  assert.ok(aynaliX(0.99, 0.95) < AYNASIZ_X);
});

test('yeşil lazer işaretleyici: 808 nm pompa, 1064 nm lazer; kuantum verimi ≈ 0,76', () => {
  assert.ok(Math.abs(kuantumVerimi(808e-9, 1064e-9) - 0.7594) < 1e-3);
});

test('yarı iletken: j = n_c e d / τ_R, d ≈ √(D τ_R); heteroeklemde d 10 kat küçülünce j 10 kat azalır', () => {
  const nc = 1e24;
  const tau = 1e-9;
  const j1 = akimYogunlugu(nc, 1e-6, tau);
  const j2 = akimYogunlugu(nc, 1e-7, tau);
  assert.ok(Math.abs(j1 / j2 - 10) < 1e-9);
  assert.ok(Math.abs(yayilmaUzunlugu(1e-3, 1e-9) - Math.sqrt(1e-12)) < 1e-18);
});

// ───────────── Kovuk modları (v0.16.3) ─────────────
import {
  fpGecirgen, incelik, incelikKatsayisi, fpTepe, fpYariGenislik, fsr, kazancAraligi, rayleigh, demetYaricapi, egrilikYaricapi,
  qAbcd, matDus, matMercek, matCarp, turMatrisi, belYaricapi, gParam, kararliKovuk, kovukDemeti, gouyKovuk, hermite, laguerre,
  hgSiddet, lgSiddet, iraksamaAcisi,
} from '../src/scripts/lazer/fizik.ts';

test('Airy: eşit aynalarda T_max = 1, T_min = 1/(1+F); aynalarda uyumsuzlukla T_max < 1', () => {
  assert.ok(Math.abs(fpGecirgen(0.9, 0.9, 0) - 1) < 1e-12);
  const F = incelikKatsayisi(0.9, 0.9);
  assert.ok(Math.abs(fpGecirgen(0.9, 0.9, Math.PI) - 1 / (1 + F)) < 1e-12);
  assert.ok(Math.abs(fpTepe(0.9, 0.5) - fpGecirgen(0.9, 0.5, 0)) < 1e-12);
  assert.ok(fpTepe(0.9, 0.5) < 1);
});

test('incelik: 𝓕 = FSR/FWHM (faz uzayında 2π / 2δ_1/2); R = 0,9 için ≈ 29,8', () => {
  const f = incelik(0.9, 0.9);
  assert.ok(Math.abs(f - 29.8) < 0.1, String(f));
  const ratio = Math.PI / fpYariGenislik(0.9, 0.9);
  assert.ok(Math.abs(ratio / f - 1) < 0.01, `${ratio} ${f}`);
  // sayısal yarı genişlik: T(δ_1/2) = T_max / 2
  const dh = fpYariGenislik(0.9, 0.9);
  assert.ok(Math.abs(fpGecirgen(0.9, 0.9, dh) - 0.5) < 1e-9);
});

test('FSR = c/2ηd: d = 30 cm, η = 1 → 500 MHz; mod sayısı: Δν = 1,5 GHz, g₀/g_th = 2 → ≈ 1,8 GHz aralık', () => {
  assert.ok(Math.abs(fsr(1, 0.3) - 499654097) < 1e5);
  const a = kazancAraligi(1.5e9, 2);
  assert.ok(Math.abs(a - 1.5e9 * Math.sqrt(1)) < 1e3, String(a)); // ln2/ln2 = 1
});

test('Gauss demeti: w(z₀) = √2 w₀, R(z₀) = 2 z₀, θ = λ/(π w₀)', () => {
  const lam = 633e-9, w0 = 0.5e-3;
  const z0 = rayleigh(w0, lam);
  assert.ok(Math.abs(demetYaricapi(z0, w0, z0) / w0 - Math.SQRT2) < 1e-12);
  assert.ok(Math.abs(egrilikYaricapi(z0, z0) - 2 * z0) < 1e-9);
  assert.ok(Math.abs(iraksamaAcisi(w0, lam) - lam / (Math.PI * w0)) < 1e-15);
  assert.ok(Math.abs(z0 - 1.2405) < 1e-3, String(z0));
});

test('ABCD: serbest yayılım q = z + i z₀; belinde mercek (f): w₀′ = w₀/√(1+(z₀/f)²), bel mercekten f/(1+(f/z₀)²) sonra', () => {
  const z0 = 2, f = 1.5;
  const q = qAbcd({ re: 0, im: z0 }, matDus(3));
  assert.ok(Math.abs(q.re - 3) < 1e-12 && Math.abs(q.im - z0) < 1e-12);
  const q2 = qAbcd({ re: 0, im: z0 }, matMercek(f));
  const z0n = q2.im, dBel = -q2.re;
  assert.ok(Math.abs(dBel - f / (1 + (f / z0) ** 2)) < 1e-9, `${dBel}`);
  const w0 = 1, lam = 1;
  const kar = belYaricapi(z0n, lam) / belYaricapi(z0, lam);
  assert.ok(Math.abs(kar - 1 / Math.sqrt(1 + (z0 / f) ** 2)) < 1e-9, `${kar}`);
});

test('kararlılık: konfokal g = 0, düzlem-düzlem g = 1, eşmerkezli g = −1; kararlı ⇔ 0 ≤ g₁g₂ ≤ 1', () => {
  assert.equal(gParam(1, 1), 0);
  assert.equal(gParam(1, Infinity), 1);
  assert.equal(gParam(1, 0.5), -1);
  assert.ok(kararliKovuk(0, 0) && kararliKovuk(0.5, 0.5) && kararliKovuk(1, 1) && kararliKovuk(-1, -1));
  assert.ok(!kararliKovuk(1.5, 1) && !kararliKovuk(-0.5, 0.5));
});

test('simetrik konfokal: tur matrisi −I (notlardaki örnek); w₁² = λL/π; Gouy farkı π/2', () => {
  const L = 0.5;
  const M = turMatrisi(L, L, L);
  assert.ok(Math.abs(M[0] + 1) < 1e-12 && Math.abs(M[3] + 1) < 1e-12 && Math.abs(M[1]) < 1e-12 && Math.abs(M[2]) < 1e-12);
  const lam = 633e-9;
  const d = kovukDemeti(0, 0, L, lam);
  assert.ok(Math.abs(d.w1 ** 2 / ((lam * L) / Math.PI) - 1) < 1e-6);
  assert.ok(Math.abs(d.w0 ** 2 / ((lam * L) / (2 * Math.PI)) - 1) < 1e-3, `${d.w0}`);
  assert.ok(Math.abs(gouyKovuk(0, 0) - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(gouyKovuk(1, 1)) < 1e-9 && Math.abs(gouyKovuk(-1, -1) - Math.PI) < 1e-9);
});

test('simetrik g = 0,5 kovuk: w² = (λL/π) / √(1−g²) aynada', () => {
  const lam = 1e-6, L = 1;
  const d = kovukDemeti(0.5, 0.5, L, lam);
  assert.ok(Math.abs(d.w1 ** 2 / ((lam * L) / Math.PI) - 1 / Math.sqrt(1 - 0.25)) < 1e-9);
  const M = turMatrisi(L, 2 * L / (1 - 0.5), 2 * L / (1 - 0.5)); // R = L/(1−g) = 2L
  assert.ok(Math.abs((M[0] + M[3]) / 2) < 1, 'kararlı: |(A+D)/2| < 1');
});

test('Hermite ve Laguerre: H₂ = 4x²−2, H₃ = 8x³−12x, L₁^α = 1+α−x, L₂⁰ = (x²−4x+2)/2', () => {
  const x = 0.7;
  assert.ok(Math.abs(hermite(2, x) - (4 * x * x - 2)) < 1e-12);
  assert.ok(Math.abs(hermite(3, x) - (8 * x ** 3 - 12 * x)) < 1e-12);
  assert.ok(Math.abs(laguerre(1, 2, x) - (3 - x)) < 1e-12);
  assert.ok(Math.abs(laguerre(2, 0, x) - (x * x - 4 * x + 2) / 2) < 1e-12);
});

test('HG ve LG desenleri: TEM₀₀ tepe 1 merkezde, TEM₁₀ merkezde sıfır; LG(0,0) = TEM₀₀ ile aynı biçim', () => {
  assert.ok(Math.abs(hgSiddet(0, 0, 0, 0, 1) - 1) < 1e-12);
  assert.ok(hgSiddet(1, 0, 0, 0, 1) < 1e-12);
  assert.ok(Math.abs(lgSiddet(0, 0, 0, 1) - 1) < 1e-12);
  assert.ok(lgSiddet(0, 1, 0, 1) < 1e-12 && lgSiddet(0, 1, 0.7, 1) > 0.1);
  const r = 0.8;
  assert.ok(Math.abs(lgSiddet(0, 0, r, 1) - Math.exp(-2 * r * r)) < 1e-12);
  // ABCD birleşimi: iki serbest yayılım toplanır
  const M = matCarp(matDus(1), matDus(2));
  assert.ok(Math.abs(M[1] - 3) < 1e-12);
});
