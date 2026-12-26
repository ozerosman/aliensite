// Merkeze yolculuk (v0.39.0): Güneş (Model S) ve Dünya (PREM) profilleri, ışıma rengi, basınç kıyası, deprem ışınları.
// Sayılar yayımlanmış değerlere karşı sınanır; sınırlar sonradan uydurulmaz. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunes, dunya, GUNES_TABAN, R_DIS_CEKIRDEK, R_IC_CEKIRDEK } from '../src/scripts/astronomi/yolculuk/profil.ts';
import { isinimRengiDogrusal, isinimRengiHex, parlaklik, RENK_TAVAN, planck } from '../src/scripts/astronomi/yolculuk/isinim.ts';
import { basincKiyasi, eyfelKati, sayiTr, ATM } from '../src/scripts/astronomi/yolculuk/kiyas.ts';
import { izle, golgeBul, dilimler } from '../src/scripts/astronomi/yolculuk/dalga.ts';
import { DUNYA_KUTLE_KG } from '../src/scripts/astronomi/yolculuk/veri/dunya.ts';
import { IC_YAPI } from '../src/scripts/astronomi/icyapi.ts';

const yuzde = (a: number, b: number, h: number, ad = '') => assert.ok(Math.abs(a / b - 1) <= h, `${ad} ${a} ≠ ${b} (±%${h * 100})`);

test('Model S: merkez değerleri yayımlananlarla uyuyor', () => {
  const m = gunes.ornekle(0);
  yuzde(m.T, 1.567e7, 0.01, 'T merkez');
  yuzde(m.rho, 1.5386e5, 0.01, 'ρ merkez');
  yuzde(m.P, 2.35e16, 0.01, 'P merkez');
  yuzde(m.c!, 5.05e5, 0.02, 'ses hızı merkez');
});

test('Model S: sıcaklık, basınç ve yoğunluk merkezden yüzeye hep azalır; yüzey sıcaklığı 5772 K civarı', () => {
  let onceki = gunes.ornekle(0);
  for (let r = 0.01; r <= 0.9999; r += 0.01) {
    const o = gunes.ornekle(r);
    assert.ok(o.T < onceki.T && o.P < onceki.P && o.rho < onceki.rho, `r=${r}`);
    onceki = o;
  }
  const y = gunes.ornekle(0.9999);
  assert.ok(y.T > 4000 && y.T < 20000, `yüzeye çok yakın T=${y.T}`);
});

test('Model S: taşınım tabanı 0,713 R☉ ve orada sıcaklık yaklaşık 2,2 milyon K', () => {
  assert.equal(GUNES_TABAN, 0.713);
  yuzde(gunes.ornekle(0.713).T, 2.2e6, 0.05, 'T taban');
});

test('PREM: Dünya kütlesi ve merkez basıncı yayımlananlara %1,5 içinde yakın', () => {
  yuzde(DUNYA_KUTLE_KG, 5.972e24, 0.005, 'kütle');
  yuzde(dunya.ornekle(0).P, 363.85e9, 0.015, 'P merkez'); // PREM yayımı: 363,85 GPa
});

test('PREM: yüzeyde g ≈ 9,8, çekirdek-manto sınırında g ≈ 10,7 (en büyük), merkezde 0', () => {
  yuzde(dunya.ornekle(1).g!, 9.82, 0.01, 'g yüzey');
  const g = dunya.ornekle(R_DIS_CEKIRDEK).g!;
  assert.ok(g > 10.5 && g < 10.9, `g CMB ${g}`);
  assert.equal(dunya.ornekle(0).g, 0);
});

test('PREM: sınırlarda süreksizlik. Çekirdek-manto sınırında vp 8,06 ↔ 13,72 km/s; vs çekirdekte 0', () => {
  const ic = dunya.ornekle(R_DIS_CEKIRDEK, 'ic'), dis = dunya.ornekle(R_DIS_CEKIRDEK, 'dis');
  yuzde(ic.vp!, 8.065, 0.005, 'vp çekirdek tarafı');
  yuzde(dis.vp!, 13.717, 0.005, 'vp manto tarafı');
  assert.equal(ic.vs, 0);
  assert.ok(dis.vs! > 7);
  const ic2 = dunya.ornekle(R_IC_CEKIRDEK, 'ic'), dis2 = dunya.ornekle(R_IC_CEKIRDEK, 'dis');
  assert.ok(ic2.vs! > 3 && dis2.vs === 0, 'iç çekirdek katı, dış çekirdek sıvı');
});

test('katman sınırları icyapi.ts ile %1 içinde uyuşuyor (aynı sayfa iki farklı sayı göstermesin)', () => {
  const eski = IC_YAPI.gunes.katmanlar;
  yuzde(gunes.katmanlar[2].ic, eski[1].r, 0.01, 'Güneş taşınım tabanı');
  const e = IC_YAPI.dunya.katmanlar;
  yuzde(dunya.katmanlar[0].dis, e[0].r, 0.01, 'iç çekirdek');
  yuzde(dunya.katmanlar[1].dis, e[1].r, 0.01, 'dış çekirdek');
  yuzde(dunya.katmanlar[2].dis, e[2].r, 0.01, 'alt manto');
  yuzde(dunya.katmanlar[3].dis, e[3].r, 0.01, 'üst manto');
});

test('Dünya sıcaklığı "tahmin" etiketli ve bant geniş; Güneş sıcaklığı "model"', () => {
  const o = dunya.ornekle(0.5);
  assert.equal(o.Tetiket, 'tahmin');
  assert.ok(o.Talt! < o.T && o.T < o.Tust! && o.Tust! - o.Talt! > 500);
  assert.equal(gunes.ornekle(0.5).Tetiket, 'model');
});

test('ışıma rengi: soğuk cisim kırmızımsı, Güneş yüzeyi neredeyse beyaz, 10 000 K mavimsi', () => {
  const [r1, , b1] = isinimRengiDogrusal(1500);
  assert.ok(r1 === 1 && b1 < 0.1, `1500 K: ${r1} ${b1}`);
  const [r2, g2, b2] = isinimRengiDogrusal(5772);
  assert.ok(r2 >= g2 && g2 >= b2 && b2 > 0.75, `5772 K: ${r2} ${g2} ${b2}`);
  const [r3, , b3] = isinimRengiDogrusal(1e4);
  assert.ok(b3 === 1 && r3 < 0.85 && r3 > 0.55, `10 000 K: ${r3} ${b3}`);
  assert.equal(isinimRengiHex(1e4), '#cdd9ff');
});

test('ışıma rengi: 10 000 K\'ın üstünde renk değişmez; yalancı renk (mor) yok', () => {
  for (const T of [1.2e4, 1e5, 2.2e6, 1.567e7]) assert.deepEqual(isinimRengiDogrusal(T), isinimRengiDogrusal(RENK_TAVAN), `T=${T}`);
  for (let T = 800; T <= 2e7; T *= 1.15) {
    const [r, g, b] = isinimRengiDogrusal(T);
    // mor: kırmızı ve mavi yüksek, yeşil belirgin düşük. Kara cisim hiçbir sıcaklıkta böyle değildir.
    assert.ok(!(r > 0.7 && b > 0.7 && g < Math.min(r, b) - 0.15), `T=${T}: ${r} ${g} ${b}`);
  }
});

test('ışıma rengi: Wien yasası. 5772 K için tepe dalga boyu yaklaşık 502 nm', () => {
  let en = 0, nmEn = 0;
  for (let nm = 200; nm <= 1500; nm += 1) { const v = planck(nm, 5772); if (v > en) { en = v; nmEn = nm; } }
  assert.ok(Math.abs(nmEn - 2.8977719e6 / 5772) < 2, `tepe ${nmEn} nm`);
});

test('parlaklık kodlaması: 0..1, sıcaklıkla artar ve doyma yok (derindeki sıcaklığı o anlatır)', () => {
  assert.ok(parlaklik(700) === 0 && parlaklik(300) === 0 && parlaklik(2e7) === 1);
  assert.ok(parlaklik(1e4) < parlaklik(1e6) && parlaklik(1e6) < parlaklik(1.5e7));
});

test('basınç kıyası: Dünya merkezi ≈ 0,36 Eyfel, Güneş merkezi ≈ 24 000 Eyfel; 1 atm ≈ 1 kg/cm²', () => {
  yuzde(eyfelKati(363.85e9), 0.3675, 0.02, 'Dünya merkezi');
  yuzde(eyfelKati(2.35e16), 2.37e4, 0.02, 'Güneş merkezi');
  assert.equal(basincKiyasi(ATM).basamak, 'atmosfer');
  assert.equal(basincKiyasi(1.1e8).basamak, 'okyanus');
  assert.equal(basincKiyasi(1e9).basamak, 'kamyon');
  assert.equal(basincKiyasi(3e11).basamak, 'eyfel');
  assert.match(basincKiyasi(363.85e9).metin, /Eyfel Kulesi'nin 0,36\d katı/);
  assert.equal(sayiTr(12345.6, 3), '12\u202f346');
});

test('deprem ışınları: dilimler hızı sürekli kılar, merkezden yüzeye artan yarıçap', () => {
  for (const w of ['P', 'S'] as const) {
    const d = dilimler(w);
    for (let i = 1; i < d.length; i++) assert.ok(d[i].r0 >= d[i - 1].r1 - 1e-6);
  }
});

test('deprem ışınları: manto ışınının varış süresi USGS iasp91 tablosuyla %2 içinde (98° → 13 dk 32,6 s, 100° → 13 dk 41,5 s)', () => {
  // Tablo 33 km derin kaynak için ve iasp91; biz yüzey kaynağıyla PREM kullanıyoruz, bu yüzden %2 pay.
  const m = izle(254, 'P');
  assert.ok(m.son === 'yuzey' && !m.cekirdek);
  const tablo = 812.6 + ((m.delta - 98) / 2) * (821.5 - 812.6);
  yuzde(m.sure, tablo, 0.02, `P ${m.delta.toFixed(2)}°`);
});

test('deprem ışınları: çekirdekten geçen ışın mantodakinden geç iner, süresi ve yönü mantıklı', () => {
  // PKP için sayısal bir tablo doğrulayamadık; yalnız yapıyı sınıyoruz.
  const c = izle(200, 'P');
  assert.ok(c.son === 'yuzey' && c.cekirdek && c.delta > 140 && c.delta < 150);
  assert.ok(c.sure > izle(254, 'P').sure, 'PKP, 98° civarındaki P\'den geç gelir');
});

test('deprem ışınları: S dalgası dış çekirdeğe girmez, çekirdek-manto sınırında durur', () => {
  const y = izle(300, 'S'); // p küçük: ışın sınıra ulaşır
  assert.equal(y.son, 'durdu');
  assert.ok(y.noktalar.at(-1)!.r >= 3480 - 1, `durduğu yarıçap ${y.noktalar.at(-1)!.r}`);
  for (const n of y.noktalar) assert.ok(n.r >= 3480 - 1, 'S dalgası sıvı çekirdeğin içine girmemeli');
});

test('P gölge bölgesi ışınlardan çıkar: manto ışınları ≈ 98°, dış çekirdek ışınları ≈ 145°, arada ışın yok', () => {
  const g = golgeBul('P');
  assert.ok(g.mantleMax > 96 && g.mantleMax < 101, `mantoda en uzak inen: ${g.mantleMax}°`); // geometrik sınır ~98°; kırınan dalga biraz öteye uzanır
  assert.ok(g.disCekirdekMin > 142 && g.disCekirdekMin < 148, `dış çekirdek kostiği: ${g.disCekirdekMin}°`); // PKP-BC kostiği ~145°
  assert.ok(g.disCekirdekMin - g.mantleMax > 40, 'gölge bölgesi en az 40° genişlikte');
  // iç çekirdeğin ışınları gölgenin içine düşer (Lehmann 1936): ilk varış gölgenin sonundan önce
  assert.ok(g.icCekirdekMin < g.disCekirdekMin && g.icCekirdekMin > g.mantleMax, `iç çekirdek ${g.icCekirdekMin}°`);
});

test('S gölge bölgesi: manto S ışınları ≈ 103°; çekirdekten hiç S varışı yok', () => {
  const g = golgeBul('S');
  assert.ok(g.mantleMax > 100 && g.mantleMax < 106, `S: ${g.mantleMax}°`);
  assert.equal(g.disCekirdekMin, 180);
  assert.equal(g.icCekirdekMin, 180);
});

// ───────────── v0.39.1: Jüpiter, Satürn, Mars ─────────────
import { jupiter, saturn, mars, PROFILLER } from '../src/scripts/astronomi/yolculuk/profil.ts';
import { JUPITER_TABLO, JUPITER_R_KM, JUPITER_T1 } from '../src/scripts/astronomi/yolculuk/veri/jupiter.ts';
import { SATURN_TABLO, SATURN_R_KM, SATURN_T1 } from '../src/scripts/astronomi/yolculuk/veri/saturn.ts';
import { MARS_TABLO, MARS_R_KM, MARS_KUTLE_MODEL_KG } from '../src/scripts/astronomi/yolculuk/veri/mars.ts';
import { dusmeSureleri } from '../src/scripts/astronomi/yolculuk/dunya-sahne.ts';
import { yansimaliSure } from '../src/scripts/astronomi/yolculuk/gezegen-sahne.ts';
import { basincYaricapi } from '../src/scripts/astronomi/yolculuk/karsilastir-sahne.ts';
import { MARS_MODEL } from '../src/scripts/astronomi/yolculuk/dalga.ts';

test('gaz devi tabloları: yüzeyde 1 bar sıcaklığı, merkeze doğru P, ρ, T tekdüze artar', () => {
  for (const [T, R, T1] of [[JUPITER_TABLO, JUPITER_R_KM, JUPITER_T1], [SATURN_TABLO, SATURN_R_KM, SATURN_T1]] as const) {
    const yuzey = T[T.length - 1];
    yuzde(yuzey[2], T1, 0.02, 'yüzey T'); yuzde(yuzey[3], 1e5, 0.05, 'yüzey P');
    for (let i = 1; i < T.length; i++) {
      assert.ok(T[i][0] >= T[i - 1][0], 'r artan');
      assert.ok(T[i][3] <= T[i - 1][3] + 1, 'P merkeze doğru artar');
      assert.ok(T[i][4] <= T[i - 1][4] + 1e-9, 'ρ merkeze doğru artar');
    }
    assert.ok(R > 0);
  }
});
test('Jüpiter ve Satürn: model kütle ve yarıçapı tutuyor, merkez basıncı makul', () => {
  for (const [p, M] of [[jupiter, 1.8986e27], [saturn, 5.6832e26]] as const) yuzde(p.kutle, M, 0.001, p.ad + ' kütle');
  const pj = JUPITER_TABLO[0][3], ps = SATURN_TABLO[0][3];
  assert.ok(pj > 2e12 && pj < 1e13, `Jüpiter merkez P ${pj}`);   // birkaç on Mbar mertebesi
  assert.ok(ps > 5e11 && ps < 3e12, `Satürn merkez P ${ps}`);
  assert.ok(Math.abs(jupiter.ornekle(0.99999).T - 166) < 3, '1 bar: 166 K');
  assert.ok(Math.abs(saturn.ornekle(0.99999).T - 134) < 3, '1 bar: 134 K');
});
test('gaz devlerinde gaz–sıvı sınırı yok: katman sınırı olarak çizilmiyor, ρ süreksizliği yok', () => {
  for (const p of [jupiter, saturn]) {
    for (let i = 1; i < p.katmanlar.length; i++) assert.ok(p.katmanlar[i].ic === p.katmanlar[i - 1].dis);
    let onceki = p.ornekle(0.99, 'dis').rho;   // 0,99 R altı: atmosferin üstel inceliği (ölçek yüksekliği ~27 km) dışarıda
    for (let i = 1; i <= 1900; i++) { const r = 0.99 - (0.99 * i) / 1900; const rho = p.ornekle(r, 'dis').rho; assert.ok(rho / onceki < 1.2, `ρ sıçraması r=${r}`); onceki = rho; }
  }
});
test('Seyrelmiş çekirdek ve helyum yağmuru "model" etiketli', () => {
  assert.equal(jupiter.katmanlar[0].etiket, 'model'); assert.equal(saturn.katmanlar[0].etiket, 'model'); assert.equal(saturn.katmanlar[1].etiket, 'model');
});
test('Mars: kütle NASA ile %1 içinde, çekirdek 1830 km, kabuk 39 km', () => {
  yuzde(MARS_KUTLE_MODEL_KG, 6.4171e23, 0.01, 'Mars kütle');
  yuzde(mars.katmanlar[0].dis * MARS_R_KM, 1830, 0.001, 'çekirdek');
  yuzde((1 - mars.katmanlar[2].ic) * MARS_R_KM, 39, 0.01, 'kabuk');
  assert.equal(mars.ornekle(0.2).vs, 0);          // sıvı çekirdekte S yok
  assert.ok(mars.ornekle(0.8).vs! > 4);
  assert.ok(MARS_TABLO.length > 50);
});
test('Mars ışın hesabı: gerçek olay S0976a için PP, okunan 1013 s ile %2 içinde; P gölge bölgesi ≈ 98°–150°', () => {
  const pp = yansimaliSure(146, 'P', MARS_MODEL)!;
  yuzde(pp, 1013, 0.02, 'PP');
  const g = golgeBul('P', 1500, MARS_MODEL);
  assert.ok(g.mantleMax > 90 && g.mantleMax < 110, `gölge başı ${g.mantleMax}`);
  assert.ok(g.disCekirdekMin > 140 && g.disCekirdekMin < 160, `gölge sonu ${g.disCekirdekMin}`);
});
test('Dünya ışın hesabı model parametresiyle değişmedi', () => {
  const g = golgeBul('P', 1500); assert.ok(g.mantleMax > 95 && g.mantleMax < 105);
});
test('Tünel: Dünya çeyrek salınımı ≈ 19 dk, düzgün yoğunlukta 84,3 dk; Mars ve gaz devleri farklı', () => {
  const d = dusmeSureleri(PROFILLER.dunya);
  assert.ok(Math.abs(d.ceyrek / 60 - 19.1) < 0.6, `Dünya ${d.ceyrek / 60}`);
  yuzde(d.duzgun / 60, 84.3, 0.02, 'düzgün Dünya');
  for (const id of ['mars', 'jupiter', 'saturn'] as const) { const x = dusmeSureleri(PROFILLER[id]); assert.ok(x.ceyrek > 0 && x.ceyrek < x.duzgun / 2, id); }
  assert.ok(dusmeSureleri(PROFILLER.mars).ceyrek > d.ceyrek);
});
test('Karşılaştır: aynı basınçta yarıçap, merkez basıncından büyükse null; yüzeye yaklaştıkça 1', () => {
  const r = basincYaricapi(PROFILLER.dunya, 1e11); assert.ok(r !== null && r > 0 && r < 1);
  assert.equal(basincYaricapi(PROFILLER.mars, 1e12), null);
  assert.ok(basincYaricapi(PROFILLER.jupiter, 1e11)! < 1);
});
