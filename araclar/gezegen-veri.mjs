// Jüpiter, Satürn ve Mars tablolarını sitenin veri dosyalarına çevirir. Kullanım:
//   node araclar/gezegen-veri.mjs <TAYAK.nd>
// TAYAK.nd: Khan ve ark. 2016 (TAYAK), github.com/Omkar-Ranadive/Marsquakes/data/models/TAYAK.nd (.nd biçimi, TauP).
// Jüpiter ve Satürn tablosu bir ölçüm değildir; aşağıdaki basit modelden HESAPLANIR (kaynak kimliği: gaz-model):
//   • kütle M ve yarıçap R (1 bar düzeyinin hacim ortalaması yarıçapı) NASA gezegen bilgi sayfalarından,
//   • 1 bar sıcaklığı: Jüpiter 166,1 K (Galileo sondası; Niemann ve ark. 1998), Satürn 134 K (NASA/Wikipedia'daki 1 bar değeri),
//   • sıcaklık adiyabat: T = T1 (P / 1 bar)^κ, κ = 0,286 (iki atomlu gaz: (γ−1)/γ, γ = 7/5),
//   • durum denklemi: 1/ρ = 1/ρ_ideal + 1/ρ_politrop, ρ_ideal = P·μ·m_H / (k_B·T) (μ = 2,3), ρ_politrop = √(P/K) (n = 1 politrop).
//     Düşük basınçta ideal gaz, yüksek basınçta sıkışmaz sıvı davranışı; ikisi arasında SÜREKLİ bir geçiş vardır, sıçrama yoktur.
//   • hidrostatik denge: dP/dr = −ρ·g, g = G·m/r², dm/dr = 4π r² ρ. K ve merkez basıncı Pc, kütle ve yarıçapı tutturacak şekilde bulunur.
// Bu model Juno ya da Cassini'nin ayrıntılı modelleri DEĞİLDİR: ağır elementleri, çekirdeği ve helyum yağmurunu içermez.
import { readFileSync, writeFileSync } from 'node:fs';

const G = 6.6743e-11, kB = 1.380649e-23, mH = 1.6735575e-27;
const KAPPA = 0.286, MU = 2.3, PB = 1e5;
const GEZEGENLER = {
  jupiter: { ad: 'Jüpiter', M: 1898.6e24, Rkm: 69911, T1: 166.1, kimlik: 'jupiter' },
  saturn: { ad: 'Satürn', M: 568.32e24, Rkm: 58232, T1: 134, kimlik: 'saturn' },
};

function eos(P, T1, K) {
  const T = T1 * (P / PB) ** KAPPA;
  const rid = (P * MU * mH) / (kB * T), rp = Math.sqrt(P / K);
  return { T, rho: 1 / (1 / rid + 1 / rp) };
}

/** Merkezden dışarı: (P, m) hidrostatik denklemini r boyunca RK4 ile ilerletir; P = 1 bar'a inince durur. */
function integre(K, Pc, T1, R, satirlar) {
  const f = (r, P, m) => { const { rho } = eos(P, T1, K); const g = (G * m) / (r * r); return [-rho * g, 4 * Math.PI * r * r * rho]; };
  let r = 1e-4 * R;
  const rho0 = eos(Pc, T1, K).rho;
  let m = (4 / 3) * Math.PI * r ** 3 * rho0, P = Pc - ((2 * Math.PI) / 3) * G * rho0 * rho0 * r * r;
  for (let i = 0; i < 20000; i++) {
    const { rho, T } = eos(P, T1, K), g = (G * m) / (r * r);
    if (satirlar) satirlar.push([r, T, P, rho, g]);
    const H = P / (rho * g), h = Math.min(R / 1500, 0.04 * H);
    const a = f(r, P, m), b = f(r + h / 2, P + (h / 2) * a[0], m + (h / 2) * a[1]), c = f(r + h / 2, P + (h / 2) * b[0], m + (h / 2) * b[1]), d = f(r + h, P + h * c[0], m + h * c[1]);
    const nP = P + (h * (a[0] + 2 * b[0] + 2 * c[0] + d[0])) / 6, nm = m + (h * (a[1] + 2 * b[1] + 2 * c[1] + d[1])) / 6;
    if (nP <= PB) { const t = (P - PB) / (P - nP); return { R: r + t * h, M: m + t * (nm - m) }; }
    r += h; P = nP; m = nm;
  }
  return { R: NaN, M: NaN };
}

function gazModeli(gz) {
  const R = gz.Rkm * 1e3;
  const kutleTut = (K) => { let lo = 1e10, hi = 1e15; for (let i = 0; i < 40; i++) { const Pc = Math.sqrt(lo * hi); (integre(K, Pc, gz.T1, R).M < gz.M ? (lo = Pc) : (hi = Pc)); } return Math.sqrt(lo * hi); };
  let lo = 1e3, hi = 1e8;
  for (let i = 0; i < 40; i++) { const K = Math.sqrt(lo * hi); const s = integre(K, kutleTut(K), gz.T1, R); (s.R < R ? (lo = K) : (hi = K)); }
  const K = Math.sqrt(lo * hi), Pc = kutleTut(K), satirlar = [], son = integre(K, Pc, gz.T1, R, satirlar);
  return { K, Pc, satirlar, Rs: son.R, Ms: son.M };
}

function gazDosyasi(gz) {
  const s = gazModeli(gz);
  const seç = s.satirlar.filter((x, i) => i === 0 || i === s.satirlar.length - 1 || x[0] / s.Rs > 0.985 || i % 3 === 0);
  const satir = seç.map(([r, T, P, rho, g]) => [+(r / s.Rs).toFixed(6), +(((s.Rs - r) / 1e3).toFixed(1)), Math.round(T), +P.toPrecision(5), +rho.toPrecision(5), +g.toPrecision(4)]);
  satir.push([1, 0, gz.T1, PB, +eos(PB, gz.T1, s.K).rho.toPrecision(5), +((G * gz.M) / s.Rs ** 2).toPrecision(4)]);
  const ad = gz.kimlik.toUpperCase();
  console.log(`${gz.ad}: K=${s.K.toExponential(4)} Pc=${s.Pc.toExponential(4)} R=${(s.Rs / 1e3).toFixed(1)} km M=${s.Ms.toExponential(5)} satır=${satir.length}`);
  const ust = `// ÜRETİLDİ: araclar/gezegen-veri.mjs (elle değiştirme).
// ${gz.ad}: ölçüm değil, basit bir hidrostatik MODELDEN hesaplanan tablo (kaynak kimliği: gaz-model). Ayrıntı için araçtaki açıklamaya bak.
// Sütunlar: r/R, derinlik (km), sıcaklık (K), basınç (Pa), yoğunluk (kg/m³), g (m/s²). Merkezden 1 bar düzeyine.
// Model: kütle ${gz.M.toExponential(4)} kg, yarıçap ${gz.Rkm} km, 1 bar sıcaklığı ${gz.T1} K; K = ${s.K.toExponential(4)} Pa·m⁶/kg², merkez basıncı ${s.Pc.toExponential(4)} Pa.
export const ${ad}_R_KM = ${gz.Rkm};
export const ${ad}_KUTLE_KG = ${gz.M};
export const ${ad}_T1 = ${gz.T1};
export const ${ad}_TABLO: number[][] = ${JSON.stringify(satir)};
`;
  writeFileSync(new URL(`../src/scripts/astronomi/yolculuk/veri/${gz.kimlik}.ts`, import.meta.url), ust);
}
for (const gz of Object.values(GEZEGENLER)) gazDosyasi(gz);

// ---- Mars ----
const [ndYol] = process.argv.slice(2);
if (ndYol) {
  const R = 3389.5, RCEK = 1830, KABUK = 39, CEK_RHO = 6.0, CEK_VP = 4.95;
  const nd = readFileSync(ndYol, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
  const kat = []; // [derinlik, vp, vs, rho]
  for (const l of nd) { if (/^[a-z-]+$/i.test(l)) { if (l === 'outer-core') break; continue; } kat.push(l.split(/\s+/).map(Number)); }
  const derCmb = R - RCEK;
  // TAYAK'ın kabuğu 77,368 km'de biter. InSight'a göre (Knapmeyer-Endrun ve ark. 2021) kabuk 39 km: üç katmanlı seçenek.
  const sat = [];
  const ekle = (d, vp, vs, rho) => sat.push([d, vp, vs, rho]);
  const mTepe = kat.find((s) => s[0] >= 77.367 && s[1] > 7), kabukRows = kat.filter((s) => s[0] <= 77.368 && s[1] < 7);
  for (const s of kabukRows) { if (s[0] >= KABUK) break; ekle(...s); }
  const son = kabukRows.filter((s) => s[0] <= KABUK).pop();
  ekle(KABUK, son[1], son[2], son[3]);
  ekle(KABUK, mTepe[1], mTepe[2], mTepe[3]);
  const mantle = kat.filter((s) => s[0] > 77.368 && s[0] < derCmb);
  for (const s of mantle) ekle(...s);
  const a = kat.filter((s) => s[0] < derCmb).pop(), b = kat.find((s) => s[0] >= derCmb);
  const f = (derCmb - a[0]) / (b[0] - a[0] || 1);
  if (b[0] < derCmb) throw new Error('TAYAK mantosu çekirdek derinliğine ulaşmıyor');
  ekle(derCmb, a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2]), a[3] + f * (b[3] - a[3]));
  ekle(derCmb, CEK_VP, 0, CEK_RHO);
  ekle(R, CEK_VP, 0, CEK_RHO);
  // r büyüyen sırayla, hidrostatik basınç ve g
  const ters = sat.slice().reverse(); // merkezden yüzeye (derinlik azalan)
  const tab = ters.map(([d, vp, vs, rho]) => ({ r: R - d, vp, vs, rho: rho * 1000 }));
  // kütle: her dilimde yoğunluk doğrusal (süreksizlikte aynı r iki kez geçer)
  let m = 0; const gg = [0]; const ms = [0];
  for (let i = 1; i < tab.length; i++) {
    const A = tab[i - 1], B = tab[i], dr = (B.r - A.r) * 1e3;
    if (dr > 0) { const n = 40; for (let k = 0; k < n; k++) { const t0 = (k + 0.5) / n, rr = (A.r + t0 * (B.r - A.r)) * 1e3, rh = A.rho + t0 * (B.rho - A.rho); m += 4 * Math.PI * rr * rr * rh * (dr / n); } }
    ms.push(m); gg.push(B.r > 0 ? (G * m) / ((B.r * 1e3) ** 2) : 0);
  }
  // basınç: yüzeyden merkeze ∫ρ g dr
  const P = new Array(tab.length).fill(0);
  for (let i = tab.length - 2; i >= 0; i--) {
    const A = tab[i], B = tab[i + 1], dr = (B.r - A.r) * 1e3;
    P[i] = P[i + 1] + (dr > 0 ? 0.5 * (A.rho * gg[i] + B.rho * gg[i + 1]) * dr : 0);
  }
  const satir = tab.map((x, i) => [+(x.r / R).toFixed(6), +(R - x.r).toFixed(3), x.vp, x.vs, +x.rho.toFixed(1), Math.round(P[i]), +gg[i].toFixed(4)]);
  const kutleGercek = 6.4171e23;
  console.log(`Mars: modelin kütlesi ${m.toExponential(4)} kg (NASA: ${kutleGercek.toExponential(4)}), fark ${(((m - kutleGercek) / kutleGercek) * 100).toFixed(1)} %, merkez basıncı ${P[0].toExponential(3)} Pa, satır ${satir.length}`);
  writeFileSync(new URL('../src/scripts/astronomi/yolculuk/veri/mars.ts', import.meta.url), `// ÜRETİLDİ: araclar/gezegen-veri.mjs (elle değiştirme).
// Mars: mantonun hız ve yoğunluk profili TAYAK modelinden (Khan ve ark. 2016; InSight'tan ÖNCE yayımlandı, kaynak kimliği: mars-tayak).
// İki yerde InSight sonucuna göre değiştirildi, bu bir ölçüm tablosu DEĞİL, karma bir modeldir (kaynak kimliği: mars-karma):
//   • kabuk kalınlığı 39 km (Knapmeyer-Endrun ve ark. 2021, üç katmanlı seçenek; iki katmanlı seçenek 20 km). TAYAK'ta 77 km.
//   • çekirdek yarıçapı ${RCEK} km (Stähler ve ark. 2021; ±40 km), yoğunluk ${CEK_RHO} g/cm³ (5,7–6,3 aralığının ortası), vp ${CEK_VP} km/s (Irving ve ark. 2023: 4,9–5,0), vs 0. Çekirdeğin içinde sabit varsayıldı.
// Sütunlar: r/R, derinlik (km), vp (km/s), vs (km/s), yoğunluk (kg/m³), basınç (Pa), g (m/s²). Merkezden yüzeye.
// Basınç ve g tabloda yok: yoğunluktan hidrostatik denge ile bu dosyayı üreten araç hesaplar. Toplam kütle ${m.toExponential(4)} kg (NASA: ${kutleGercek.toExponential(4)}).
export const MARS_R_KM = ${R};
export const MARS_CEKIRDEK_KM = ${RCEK};
export const MARS_KABUK_KM = ${KABUK};
export const MARS_KUTLE_MODEL_KG = ${m.toPrecision(5)};
export const MARS_TABLO: number[][] = ${JSON.stringify(satir)};
`);
}
