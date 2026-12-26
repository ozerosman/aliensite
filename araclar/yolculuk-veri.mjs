// Güneş (Model S) ve Dünya (PREM) tablolarını sitenin veri dosyalarına çevirir. Kullanım:
//   node araclar/yolculuk-veri.mjs <fgong_S_d_02c.txt> <prem.nd>
// Model S: Christensen-Dalsgaard ve ark. 1996, Science 272, 1286 (dosya: github.com/jcd11/LRSP_models).
// PREM: Dziewonski ve Anderson 1981, PEPI 25, 297 (dosya: obspy paketindeki taup/data/prem.nd).
// Bu dosya yalnız tabloyu biçimlendirir; değerlere kendimiz bir şey eklemeyiz.
import { readFileSync, writeFileSync } from 'node:fs';

const [fgong, premYol] = process.argv.slice(2);
const G = 6.6743e-11, RD = 6371e3;

// ---- Güneş ----
const satir = readFileSync(fgong, 'utf8').split('\n');
const [N, nc, nv] = satir[4].trim().split(/\s+/).map(Number);
const sayilar = (satir.slice(5).join(' ').replace(/D/g, 'E').match(/[-+]?\d\.\d+E[-+]\d+/g) ?? []).map(Number);
const veri = sayilar.slice(nc);
if (veri.length !== N * nv) throw new Error(`FGONG boyutu uymuyor: ${veri.length} ≠ ${N * nv}`);
const sat = [];
for (let i = 0; i < N; i++) sat.push(veri.slice(i * nv, (i + 1) * nv));
sat.reverse(); // merkezden yüzeye
const Rg = sayilar[1]; // başlıktaki Güneş yarıçapı (cm). Tablo fotosferin biraz ötesine uzanır; r > R☉ satırları atılır.
while (sat.length && sat[sat.length - 1][0] > Rg * (1 + 1e-9)) sat.pop();
const secili = [];
for (let i = 0; i < sat.length; i++) {
  // merkezde ve yüzeye yakın dik değişen yerlerde her satırı al, ortada her 4 satırdan birini
  const t = sat[i][0] / Rg;
  if (i === 0 || i === sat.length - 1 || t > 0.97 || i % 4 === 0) secili.push(sat[i]);
}
const gunesSatir = secili.map((s) => {
  const r = s[0] / Rg;
  const T = s[2], P = s[3] * 0.1, rho = s[4] * 1000, G1 = s[9];
  const c = Math.sqrt((G1 * P) / rho);
  return [r, T, P, rho, c].map((x, k) => (k === 0 ? +x.toFixed(6) : +x.toPrecision(5)));
});
const gunesTS = `// ÜRETİLDİ: araclar/yolculuk-veri.mjs (elle değiştirme).
// Güneş, standart model "Model S" (Christensen-Dalsgaard ve ark. 1996, Science 272, 1286). Kaynak kimliği: gunes-modelS.
// Sütunlar: r/R☉, sıcaklık (K), basınç (Pa), yoğunluk (kg/m³), ses hızı c = √(Γ₁P/ρ) (m/s). Merkezden yüzeye.
export const GUNES_R_KM = ${(Rg / 1e5).toFixed(1)};
export const GUNES_TABLO: number[][] = ${JSON.stringify(gunesSatir)};
`;
writeFileSync('src/scripts/astronomi/yolculuk/veri/gunes.ts', gunesTS);

// ---- Dünya ----
const ham = readFileSync(premYol, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
const sat2 = [];
for (const l of ham) {
  const a = l.split(/\s+/);
  if (a.length >= 4 && a.every((x) => !Number.isNaN(Number(x)))) sat2.push(a.slice(0, 4).map(Number));
}
// derinlik km, vp km/s, vs km/s, ρ g/cm³ → yarıçap (m), ρ (kg/m³)
const t = sat2.map(([d, vp, vs, rho]) => ({ r: (6371 - d) * 1e3, d, vp, vs, rho: rho * 1000 }));
t.reverse(); // merkezden yüzeye; merkezde derinlik 6371 satırı olmalı
if (Math.abs(t[0].r) > 1) t.unshift({ ...t[0], r: 0, d: 6371 });
// kütle ve basınç: katman içinde yoğunluk doğrusal değişir, ince alt adımlarla topla
let M = 0;
const kutle = [0];
for (let i = 1; i < t.length; i++) {
  const a = t[i - 1], b = t[i];
  const n = Math.max(1, Math.ceil((b.r - a.r) / 2e3));
  for (let k = 0; k < n; k++) {
    const r0 = a.r + ((b.r - a.r) * k) / n, r1 = a.r + ((b.r - a.r) * (k + 1)) / n;
    const rho0 = a.rho + ((b.rho - a.rho) * k) / n, rho1 = a.rho + ((b.rho - a.rho) * (k + 1)) / n;
    const f = (r, rho) => 4 * Math.PI * r * r * rho;
    M += ((f(r0, rho0) + f(r1, rho1)) / 2) * (r1 - r0);
  }
  kutle.push(M);
}
// basınç yüzeyden merkeze: dP = ρ g dr, g = G M(r)/r²
const gOf = (i) => (t[i].r > 0 ? (G * kutle[i]) / (t[i].r * t[i].r) : 0);
const P = new Array(t.length).fill(0);
for (let i = t.length - 2; i >= 0; i--) {
  const a = t[i], b = t[i + 1];
  const n = Math.max(1, Math.ceil((b.r - a.r) / 2e3));
  let p = P[i + 1];
  for (let k = n; k > 0; k--) {
    const f0 = k / n, f1 = (k - 1) / n;
    const r0 = a.r + (b.r - a.r) * f0, r1 = a.r + (b.r - a.r) * f1;
    const ro0 = a.rho + (b.rho - a.rho) * f0, ro1 = a.rho + (b.rho - a.rho) * f1;
    const m0 = kutle[i] + (kutle[i + 1] - kutle[i]) * f0, m1 = kutle[i] + (kutle[i + 1] - kutle[i]) * f1;
    const g0 = (G * m0) / (r0 * r0), g1 = r1 > 0 ? (G * m1) / (r1 * r1) : 0;
    p += (((ro0 * g0 + ro1 * g1) / 2) * (r0 - r1));
  }
  P[i] = p;
}
const dunyaSatir = t.map((s, i) => [+(s.r / RD).toFixed(6), +s.d.toFixed(1), s.vp, s.vs, +s.rho.toFixed(1), +P[i].toPrecision(6), +gOf(i).toPrecision(5)]);
const dunyaTS = `// ÜRETİLDİ: araclar/yolculuk-veri.mjs (elle değiştirme).
// Dünya, PREM (Dziewonski ve Anderson 1981, PEPI 25, 297). Kaynak kimliği: dunya-prem.
// Sütunlar: r/R, derinlik (km), vp (km/s), vs (km/s), yoğunluk (kg/m³), basınç (Pa), g (m/s²). Merkezden yüzeye.
// Basınç ve g tabloda yok: yoğunluktan hidrostatik denge ile bu dosyayı üreten araç hesaplar (model, ölçüm değil).
// Sınırlarda yarıçap iki kez geçer (süreksizlik): bir satır aşağıdaki değer, bir satır yukarıdakinden farklıdır.
export const DUNYA_R_KM = 6371;
export const DUNYA_KUTLE_KG = ${M.toPrecision(6)};
export const DUNYA_TABLO: number[][] = ${JSON.stringify(dunyaSatir)};
`;
writeFileSync('src/scripts/astronomi/yolculuk/veri/dunya.ts', dunyaTS);
console.log('Güneş satırı', gunesSatir.length, 'Dünya satırı', dunyaSatir.length);
console.log('Dünya kütlesi', M.toExponential(4), 'kg; merkez basıncı', (P[0] / 1e9).toFixed(1), 'GPa; merkez g', gOf(0));
console.log('Güneş merkez', gunesSatir[0]);
