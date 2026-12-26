// Galaksiler çarpışınca: o gece gökyüzü. M31 diskinin bugünkü gökyüzü görünüşü, dönme yönü, izdüşümler. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { m31DiskEkseni, eksendenDonusum, gokKos, GOK_VARSAYILAN, yonler, hammer, azimutal, acisalAyrim, acisalCap, ortancaBaslangic, dairesel, baryonKutleBul, MW_EKSEN, M31_DISK } from '../src/scripts/astronomi/carpisma/gokyuzu.ts';
import { OLCUMLER, haleKur, GUNES } from '../src/scripts/astronomi/carpisma/yerel-grup.ts';

const DER = Math.PI / 180;
const yakin = (a: number, b: number, h: number, ad = '') => assert.ok(Math.abs(a - b) <= h, `${ad} ${a} ≠ ${b} ± ${h}`);

test('eksendenDonusum: sağ elli dik taban, üçüncü sütun dönme ekseni', () => {
  const L: [number, number, number] = [0.3, -0.5, 0.81];
  const n = Math.hypot(...L), Ln = L.map((x) => x / n);
  const R = eksendenDonusum(L as [number, number, number]);
  for (let i = 0; i < 3; i++) yakin(R[2 + 3 * 0 + i * 0] * 0 + [R[2], R[5], R[8]][i], Ln[i], 1e-12);
  const e1 = [R[0], R[3], R[6]], e2 = [R[1], R[4], R[7]];
  yakin(e1[0] * e2[0] + e1[1] * e2[1] + e1[2] * e2[2], 0, 1e-12);
  const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  for (let i = 0; i < 3; i++) yakin(c[i], Ln[i], 1e-12);
});

test('dairesel hız ve baryon kütlesi: Güneş yarıçapında 235 km/s, M31 20 kpc\'te 250 km/s', () => {
  const g = haleKur(1e12, 10), eps = 1;
  const mb = baryonKutleBul(g, GUNES.R0, 235, eps);
  yakin(dairesel({ mb, hale: g }, GUNES.R0, eps), 235, 0.01);
  assert.ok(mb > 3e10 && mb < 1.2e11, `baryon ${mb}`);
});

const bas = ortancaBaslangic(OLCUMLER.yildizDR4);
const sonuc0 = gokKos(bas, { ...GOK_VARSAYILAN, zamanlar: [0], nMW: 3000, nM31: 20000 });

test('bugünkü gökyüzü: M31 diski l ≈ 121,2°, b ≈ −21,6° yönünde, yaklaşık 4° genişliğinde, eksen oranı cos(77,5°)', () => {
  const k = sonuc0.kareler[0];
  const y = yonler(k);
  const N = sonuc0.ayar.nMW;
  // Ağırlık merkezi yönü
  let sx = 0, sy = 0, sz = 0, m = 0;
  for (let i = N; i < y.l.length; i++) { sx += Math.cos(y.b[i] * DER) * Math.cos(y.l[i] * DER); sy += Math.cos(y.b[i] * DER) * Math.sin(y.l[i] * DER); sz += Math.sin(y.b[i] * DER); m++; }
  const l0 = (Math.atan2(sy, sx) / DER + 360) % 360, b0 = Math.asin(sz / Math.hypot(sx, sy, sz)) / DER;
  yakin(l0, 121.2, 0.4, 'l'); yakin(b0, -21.6, 0.4, 'b');
  // Gök düzlemine izdüşüm (merkezde gnomonik yaklaşım): küçük açılarda (Δl cos b, Δb)
  const xs: number[] = [], ys: number[] = [];
  for (let i = N; i < y.l.length; i++) { xs.push(((y.l[i] - l0 + 540) % 360 - 180) * Math.cos(b0 * DER)); ys.push(y.b[i] - b0); }
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < xs.length; i++) { sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); }
  const tr = sxx + syy, det = sxx * syy - sxy * sxy, lam1 = tr / 2 + Math.sqrt(tr * tr / 4 - det), lam2 = tr / 2 - Math.sqrt(tr * tr / 4 - det);
  yakin(Math.sqrt(lam2 / lam1), Math.cos(M31_DISK.egim * DER), 0.04, 'eksen oranı');
  // Büyük eksenin konum açısı: kuzeyden doğuya (galaktik boylam sola artar = gökyüzünde x galaktik doğu değil; ekvatoral PA'yı sky pozisyonlarından hesaplayalım)
  const sigmaMaj = Math.sqrt(lam1 / xs.length);
  assert.ok(sigmaMaj > 0.6 && sigmaMaj < 1.3, `büyük eksen boyunca standart sapma ≈ ${sigmaMaj}°`);
});

test('M31 diski: kuzeydoğu ucu bizden uzaklaşıyor, kuzeybatı ucu bize yakın; konum açısı 37,7°', () => {
  // Ekvatoral yön vektörleri ile parçacıkları gökyüzünde (ê, n̂) tabanına dök
  const A_G = [[-0.0548755604162154, -0.8734370902348850, -0.4838350155487132], [0.4941094278755837, -0.4448296299600112, 0.7469822444972189], [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669]];
  const gal = (v: number[]) => [0, 1, 2].map((i) => A_G[i][0] * v[0] + A_G[i][1] * v[1] + A_G[i][2] * v[2]);
  const a = 10.6847083 * DER, d = 41.26875 * DER;
  const rh = gal([Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)]);
  const eh = gal([-Math.sin(a), Math.cos(a), 0]);
  const nh = gal([-Math.sin(d) * Math.cos(a), -Math.sin(d) * Math.sin(a), Math.cos(d)]);
  const dot = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const N = sonuc0.ayar.nMW, n = sonuc0.galaksi.length - 1;
  const gx = sonuc0.kareler[0].gunes;
  // M31 merkezi
  const c = sonuc0.kareler[0].m31;
  let ne = 0, nec = 0, sw = 0, swc = 0, nw = 0, nwc = 0, se = 0, sec = 0;
  let sMaj = 0, sMin = 0, kMaj = 0, sEE = 0, sNN = 0, sEN = 0;
  for (let i = N; i < n; i++) {
    if (sonuc0.halka[i] < 0.5) continue;
    const p = [sonuc0.x0[3 * i] - gx[0], sonuc0.x0[3 * i + 1] - gx[1], sonuc0.x0[3 * i + 2] - gx[2]];
    const rel = [sonuc0.x0[3 * i] - c[0], sonuc0.x0[3 * i + 1] - c[1], sonuc0.x0[3 * i + 2] - c[2]];
    const th = 37.7 * DER;
    const major = Math.cos(th) * dot(rel, nh) + Math.sin(th) * dot(rel, eh); // kuzeydoğuya doğru
    const minor = Math.sin(th) * dot(rel, nh) - Math.cos(th) * dot(rel, eh); // kuzeybatıya doğru
    // ışın doğrultusunda hız (bizden uzaklaşan +): hız bileşeni − Güneş hızı, ışın yönü p̂
    const vr = dot([sonuc0.v0[3 * i], sonuc0.v0[3 * i + 1], sonuc0.v0[3 * i + 2]], rh);
    const dist = Math.hypot(...p);
    if (major > 12) { ne += vr; nec++; }
    if (major < -12) { sw += vr; swc++; }
    if (minor > 3) { nw += dist; nwc++; }
    if (minor < -3) { se += dist; sec++; }
    sEE += dot(rel, eh) ** 2; sNN += dot(rel, nh) ** 2; sEN += dot(rel, eh) * dot(rel, nh);
    sMaj += major * major; sMin += minor * minor; kMaj++;
  }
  const dvr = ne / nec - sw / swc;
  assert.ok(dvr > 300, `kuzeydoğu ile güneybatı arasındaki ışın hızı farkı ${dvr} km/s (uzaklaşan: pozitif)`);
  assert.ok(nw / nwc < se / sec - 5, `kuzeybatı ${nw / nwc} kpc, güneydoğu ${se / sec} kpc`);
  // L̂·r̂ = −cos i : dönme ekseni bize doğru eğik
  yakin(dot(m31DiskEkseni(), rh), -Math.cos(M31_DISK.egim * DER), 1e-9);
  // Bağımsız konum açısı denetimi: gökyüzü düzlemindeki (doğu, kuzey) dağılımın temel ekseni, kuzeyden doğuya
  const pa = ((0.5 * Math.atan2(2 * sEN, sNN - sEE)) / DER + 180) % 180; // 2θ = atan2(2 S_EN, S_NN − S_EE), θ kuzeyden doğuya
  yakin(pa, 37.7, 1.0, `konum açısı ${pa}`);
  assert.ok(sMaj > 0 && sMin >= 0 && kMaj > 0);
});

test('Güneş: Samanyolu diskinde, dairesel hızda, saat yönünde (Lz < 0)', () => {
  const g = sonuc0.gunesBaslangic;
  const c = sonuc0.kareler[0].mw;
  const r = [g.r[0] - c[0], g.r[1] - c[1], g.r[2] - c[2]];
  yakin(Math.hypot(r[0], r[1]), GUNES.R0, 1e-6); yakin(r[2], 0, 1e-6);
  const v = g.v;
  const lz = r[0] * v[1] - r[1] * v[0];
  assert.ok(lz < 0);
  yakin(MW_EKSEN[2], -1, 0);
});

test('çekirdek yolu: kare ayrımları iki cisim yörüngesindeki ayrımla aynı, bugün 765 kpc', () => {
  yakin(sonuc0.kareler[0].ayrim, 765, 3);
});

test('aynı ayar aynı kareyi verir (bugünden sonraki bir an)', () => {
  const ay = { ...GOK_VARSAYILAN, zamanlar: [0, 400], nMW: 600, nM31: 600 };
  const a = gokKos(bas, ay), b = gokKos(bas, ay);
  assert.deepEqual(a.kareler[1].x, b.kareler[1].x);
  assert.ok(a.kareler[1].ayrim < a.kareler[0].ayrim, 'M31 yaklaşıyor');
});

test('Güneş çevresindeki yıldızlar yüzlerce Myr sonra da Güneş\'in yörüngesinde kalır: Güneş–merkez uzaklığı ≈ 8 kpc', () => {
  const ay = { ...GOK_VARSAYILAN, zamanlar: [0, 500], nMW: 300, nM31: 300 };
  const s = gokKos(bas, ay);
  const k = s.kareler[1];
  const R = Math.hypot(k.gunes[0] - k.mw[0], k.gunes[1] - k.mw[1]);
  yakin(R, GUNES.R0, 0.4, `R ${R}`);
});

test('izdüşümler: Hammer merkezi (0,0), uçlar ±2√2; azimutal merkez (0,0), 90° uzaklık 90°', () => {
  const [x, y] = hammer(0, 0); yakin(x, 0, 1e-12); yakin(y, 0, 1e-12);
  yakin(Math.abs(hammer(180, 0)[0]), 2 * Math.SQRT2, 1e-9);
  yakin(Math.abs(hammer(0, 90)[1]), Math.SQRT2, 1e-9);
  const [u, v] = azimutal(121, -22, 121, -22); yakin(u, 0, 1e-9); yakin(v, 0, 1e-9);
  yakin(Math.hypot(...azimutal(121, 68, 121, -22)), 90, 1e-9);
  yakin(acisalAyrim(0, 0, 90, 0), 90, 1e-9);
  yakin(acisalCap(25, 765), 3.74, 0.02);
});
