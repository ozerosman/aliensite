// Galaksiler çarpışınca: Andromeda ve Samanyolu. Koordinat dönüşümü, NFW hız yayılımı, sürtünme, korunum ve kıyas. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { galaktosentrik, OLCUMLER, haleKur, sigmaNFW, Fjeans, erf, surtunmeIvmesi, sonumEps, yorungeKos, topluluk, baslangicOrnekle, nfwKutle, K_PM, KMS_KPC_MYR, YORUNGE_VARSAYILAN } from '../src/scripts/astronomi/carpisma/yerel-grup.ts';
import { galaktikYon } from '../src/scripts/astronomi/galaksi.ts';

const yakin = (a: number, b: number, h: number, ad = '') => assert.ok(Math.abs(a - b) <= h, `${ad} ${a} ≠ ${b} ± ${h}`);

test('yıldız bazlı birim: 1 µas/yıl, 784 kpc uzaklıkta ≈ 3,7 km/s', () => {
  yakin(K_PM * 1e-3 * 784, 3.716, 0.01);
  yakin(KMS_KPC_MYR, 1.0227e-3, 1e-6);
});

test('M31 galaktik koordinatı l ≈ 121,2°, b ≈ −21,6°', () => {
  const g = galaktikYon(10.6847083, 41.26875);
  yakin(g.l, 121.17, 0.05); yakin(g.b, -21.57, 0.05);
});

test('Gaia DR4 başlık değeri: Samanyolu merkezine göre enine hız ≈ 181 km/s, ışın hızı ≈ −114 km/s (Sawala vd. 2026)', () => {
  const g = galaktosentrik(OLCUMLER.gaiaDR4);
  yakin(g.vt, 181, 4, `vt ${g.vt}`); yakin(g.vrad, -114, 3, `vr ${g.vrad}`);
});

test('üstdev yıldız ölçümü (Wu vd. 2026): enine hız birkaç on km/s’den az (kaynakta 19,4 ± 7,8)', () => {
  const g = galaktosentrik(OLCUMLER.yildizDR4);
  yakin(g.vt, 19.4, 8, `vt ${g.vt}`);
});

test('HST + Gaia DR2 (van der Marel vd. 2019, kaynakta 57 +35 −31 km/s) ile aynı büyüklük aralığında', () => {
  const g = galaktosentrik(OLCUMLER.hstGaia);
  assert.ok(g.vt > 40 && g.vt < 90, `vt ${g.vt}`);
});

// Łokas ve Mamon (2001) denk. 14: kapalı çözümle bağımsız karşılaştırma. Li₂(−x) = −∫₀ˣ ln(1+t)/t dt, Simpson ile.
function li2Eksi(x: number): number {
  const N = 4000, h = x / N;
  const f = (t: number) => (t === 0 ? 1 : Math.log(1 + t) / t);
  let s = f(0) + f(x);
  for (let i = 1; i < N; i++) s += f(i * h) * (i % 2 ? 4 : 2);
  return -(s * h) / 3;
}
const FkapaliCozum = (x: number) => 0.5 * x * (1 + x) ** 2 * (Math.PI ** 2 - Math.log(x) - 1 / x - 1 / (1 + x) ** 2 - 6 / (1 + x) + (1 + 1 / (x * x) - 4 / x - 2 / (1 + x)) * Math.log(1 + x) + 3 * Math.log(1 + x) ** 2 + 6 * li2Eksi(x));

test('NFW Jeans hız yayılımı: sayısal tablo kapalı çözümle uyuşur (Łokas & Mamon 2001)', () => {
  for (const x of [0.1, 0.5, 1, 3, 10]) yakin(Fjeans(x) / FkapaliCozum(x), 1, 2e-3, `x=${x}`);
});

test('NFW hale: r200 içindeki kütle M200; MW benzeri halede r200 ≈ 200 kpc, σ ≈ 100 km/s', () => {
  const h = haleKur(1.0e12, 10);
  yakin(nfwKutle(h, h.r200) / h.M200, 1, 1e-12);
  assert.ok(h.r200 > 190 && h.r200 < 230, `r200 ${h.r200}`);
  const s = sigmaNFW(h, h.rs);
  assert.ok(s > 85 && s < 130, `σ(rs) ${s}`);
});

test('erf: bilinen değerler', () => {
  yakin(erf(0), 0, 1e-7); yakin(erf(1), 0.8427008, 2e-7); yakin(erf(-0.5), -0.5204999, 2e-7); yakin(erf(3), 0.9999779, 2e-7);
});

test('sürtünme: r200 dışında sıfır, içinde pozitif, uydu kütlesiyle doğru orantılı', () => {
  const host = haleKur(1.3e12, 10), a = haleKur(1.0e12, 10), b = haleKur(2.0e12, 10);
  assert.equal(surtunmeIvmesi(host, a, host.r200 * 1.01, 200), 0);
  const s1 = surtunmeIvmesi(host, a, 100, 200), s2 = surtunmeIvmesi(host, b, 100, 200);
  assert.ok(s1 > 0);
  // ε uydunun rs'ine bağlı olduğundan tam 2 kat olmaz; yalnız M çarpanını ayıklamak için lnΛ'yı çıkar
  // a ∝ M lnΛ, Λ = r/ε(uydu r_s): oran = (M_b lnΛ_b) / (M_a lnΛ_a)
  const beklenen = (2 * Math.log(100 / sonumEps(b.rs))) / Math.log(100 / sonumEps(a.rs));
  yakin(s2 / s1, beklenen, 1e-9 * beklenen, `oran ${s2 / s1}`);
});

test('sürtünme kapalıyken enerji ve açısal momentum korunur; açıkken enerji yalnız azalır', () => {
  const b = baslangicOrnekle(OLCUMLER.yildizDR4, 1, 0, false);
  const kapali = yorungeKos(b.r, b.v, b.hMW, b.hM31, { ...YORUNGE_VARSAYILAN, surtunme: false, sure: 5000, kayitAralik: 0 });
  yakin(kapali.E1 / kapali.E0, 1, 1e-3, 'E oranı'); yakin(kapali.L1 / kapali.L0, 1, 1e-9, 'L oranı');
  // Sürtünmeli: 250 Myr'lik parçalarla izle. Her parçada enerji artışı yalnız sayısal gürültü düzeyinde (|E|'nin 1e-6'sı) olabilir.
  let r = b.r, v = b.v;
  const Ebas = yorungeKos(r, v, b.hMW, b.hM31, { ...YORUNGE_VARSAYILAN, sure: 1, kayitAralik: 0 }).E0;
  let Eson = Ebas;
  for (let parca = 0; parca < 40; parca++) {
    const s = yorungeKos(r, v, b.hMW, b.hM31, { ...YORUNGE_VARSAYILAN, sure: 250, kayitAralik: 0 });
    assert.ok(s.E1 <= s.E0 + 1e-6 * Math.abs(s.E0), `parça ${parca}: E ${s.E0} → ${s.E1}`);
    r = s.r; v = s.v; Eson = s.E1;
  }
  assert.ok(Eson < Ebas - 0.01 * Math.abs(Ebas), `10 Gyr sonunda enerji ${Ebas} → ${Eson}: sürtünme yörüngeyi bağlamalı`);
});

test('kıyas: Gaia EDR3 ölçümü iki cisim durumunda Sawala vd. 2025\'in %44\'üne yakın (kaynakta iki cisimli: %44)', () => {
  const s = topluluk(OLCUMLER.salomon2021, 400, 3, { kayit: false });
  assert.ok(Math.abs(s.oran - 0.44) < 0.1, `oran ${s.oran}`);
});

test('iki Gaia DR4 çalışması zıt sonuç verir; kütle belirsizliği sayıyı değiştirir', () => {
  const a = topluluk(OLCUMLER.gaiaDR4, 200, 5, { kayit: false });
  const b = topluluk(OLCUMLER.yildizDR4, 200, 5, { kayit: false });
  const c = topluluk(OLCUMLER.yildizDR4, 200, 5, { kayit: false, kutleBelirsiz: false });
  assert.ok(a.oran < 0.05, `başlık değeri ${a.oran}`);
  assert.ok(b.oran > 0.85, `üstdev yıldız ${b.oran}`);
  assert.ok(c.oran > b.oran, 'kütleler sabit olunca belirsizlikten gelen kayıp görünmez');
});

test('aynı tohum aynı sonucu verir', () => {
  const a = topluluk(OLCUMLER.salomon2021, 30, 9, { kayit: false }), b = topluluk(OLCUMLER.salomon2021, 30, 9, { kayit: false });
  assert.deepEqual(a.tBirlesme, b.tBirlesme);
});
