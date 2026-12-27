// ATOMUN HESABI (saf). Elektron dizilimi, Slater kuralları ve hidrojen benzeri orbitallerin radyal parçası. Uzunluk birimi Bohr yarıçapı a0.
export const A0_PM = 52.9177;
const HAM = 'H Hidrojen,He Helyum,Li Lityum,Be Berilyum,B Bor,C Karbon,N Azot,O Oksijen,F Flor,Ne Neon,Na Sodyum,Mg Magnezyum,Al Alüminyum,Si Silisyum,P Fosfor,S Kükürt,Cl Klor,Ar Argon,K Potasyum,Ca Kalsiyum,Sc Skandiyum,Ti Titanyum,V Vanadyum,Cr Krom,Mn Mangan,Fe Demir,Co Kobalt,Ni Nikel,Cu Bakır,Zn Çinko,Ga Galyum,Ge Germanyum,As Arsenik,Se Selenyum,Br Brom,Kr Kripton,Rb Rubidyum,Sr Stronsiyum,Y İtriyum,Zr Zirkonyum,Nb Niyobyum,Mo Molibden,Tc Teknesyum,Ru Rutenyum,Rh Rodyum,Pd Paladyum,Ag Gümüş,Cd Kadmiyum,In İndiyum,Sn Kalay,Sb Antimon,Te Tellür,I İyot,Xe Ksenon,Cs Sezyum,Ba Baryum,La Lantan,Ce Seryum,Pr Praseodim,Nd Neodimyum,Pm Prometyum,Sm Samaryum,Eu Evropiyum,Gd Gadolinyum,Tb Terbiyum,Dy Disprosyum,Ho Holmiyum,Er Erbiyum,Tm Tulyum,Yb İterbiyum,Lu Lutesyum,Hf Hafniyum,Ta Tantal,W Tungsten,Re Renyum,Os Osmiyum,Ir İridyum,Pt Platin,Au Altın,Hg Cıva,Tl Talyum,Pb Kurşun,Bi Bizmut,Po Polonyum,At Astatin,Rn Radon,Fr Fransiyum,Ra Radyum,Ac Aktinyum,Th Toryum,Pa Protaktinyum,U Uranyum,Np Neptünyum,Pu Plütonyum,Am Amerikyum,Cm Küriyum,Bk Berkelyum,Cf Kaliforniyum,Es Aynştaynyum,Fm Fermiyum,Md Mendelevyum,No Nobelyum,Lr Lavrensiyum,Rf Rutherfordiyum,Db Dubniyum,Sg Seaborgiyum,Bh Bohriyum,Hs Hassiyum,Mt Meitneriyum,Ds Darmstadtiyum,Rg Röntgenyum,Cn Kopernikyum,Nh Nihonyum,Fl Flerovyum,Mc Moskovyum,Lv Livermoryum,Ts Tennesin,Og Oganesson';
export const ELEMENTLER = HAM.split(',').map((x, i) => ({ z: i + 1, sembol: x.split(' ')[0], ad: x.split(' ')[1] }));
export const N = ELEMENTLER.length, HARF = 'spdf';
export interface Kabuk { n: number; l: number; e: number }

/** Dolma sırası (n + l) dışına çıkan taban durumları; yalnız değişen kabuklar */
const AYRI: Record<number, Record<string, number>> = { 24: { '4s': 1, '3d': 5 }, 29: { '4s': 1, '3d': 10 }, 41: { '5s': 1, '4d': 4 }, 42: { '5s': 1, '4d': 5 }, 44: { '5s': 1, '4d': 7 }, 45: { '5s': 1, '4d': 8 }, 46: { '5s': 0, '4d': 10 }, 47: { '5s': 1, '4d': 10 }, 57: { '4f': 0, '5d': 1 }, 58: { '4f': 1, '5d': 1 }, 64: { '4f': 7, '5d': 1 }, 78: { '6s': 1, '5d': 9 }, 79: { '6s': 1, '5d': 10 }, 89: { '5f': 0, '6d': 1 }, 90: { '5f': 0, '6d': 2 }, 91: { '5f': 2, '6d': 1 }, 92: { '5f': 3, '6d': 1 }, 93: { '5f': 4, '6d': 1 }, 96: { '5f': 7, '6d': 1 }, 103: { '6d': 0, '7p': 1 } };
const SIRA = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p', '5s', '4d', '5p', '6s', '4f', '5d', '6p', '7s', '5f', '6d', '7p'];
export function dizilim(z: number): Kabuk[] {
  const m = new Map<string, number>(); let k = z; for (const a of SIRA) { if (k <= 0) break; const e = Math.min(k, 4 * HARF.indexOf(a[1]) + 2); m.set(a, e); k -= e; }
  for (const [a, e] of Object.entries(AYRI[z] ?? {})) m.set(a, e);
  return [...m].filter(([, e]) => e > 0).map(([a, e]) => ({ n: +a[0], l: HARF.indexOf(a[1]), e })).sort((a, b) => a.n - b.n || a.l - b.l);
}
/** Slater: bir elektronun hissettiği çekirdek yükü. Aynı gruptakiler 0,35 (1s'te 0,30), s/p için bir alt kabuk 0,85, daha içi 1; d/f için içerideki her şey 1 */
export function etkinYuk(z: number, n: number, l: number): number {
  let s = 0; const sp = l < 2;
  for (const k of dizilim(z)) { const ayni = k.n === n && (sp ? k.l < 2 : k.l === l); if (ayni) s += (k.l === l ? k.e - 1 : k.e) * (n === 1 ? 0.3 : 0.35); else if (sp) s += k.n === n - 1 ? k.e * 0.85 : k.n < n - 1 ? k.e : 0; else if (k.n < n || (k.n === n && k.l < l)) s += k.e; }
  return z - s;
}
/** Slater'in etkin kuantum sayısı n* */
export const nYildiz = (n: number) => [0, 1, 2, 3, 3.7, 4, 4.2, 4.3][n];
/** Slater orbitalinde elektronun en çok bulunduğu uzaklık: n*² / Z* (a0) */
export const enOlasi = (z: number, n: number, l: number) => nYildiz(n) ** 2 / etkinYuk(z, n, l);
export const enDis = (z: number) => dizilim(z).reduce((a, k) => (k.n > a.n || (k.n === a.n && k.l > a.l && k.l < 2) ? k : a));
export const yaricap = (z: number) => { const k = enDis(z); return enOlasi(z, k.n, k.l); };

/** Radyal olasılık P(r), alt kabuk türüne göre toplanmış [s,p,d,f]. Her elektronun alanı 1 */
export function kabukProfili(z: number): (r: number) => [number, number, number, number] {
  const K = dizilim(z).map((k) => { const ns = nYildiz(k.n), c = etkinYuk(z, k.n, k.l) / ns; let t = 0; const f = (r: number) => Math.exp(2 * ns * Math.log((r * c) / ns) - 2 * (c * r - ns)), h = (6 * ns) / c / 400; for (let i = 1; i < 400; i++) t += f(i * h) * h; return { ...k, f, t }; });
  return (r) => { const o: [number, number, number, number] = [0, 0, 0, 0]; if (r > 0) for (const k of K) o[k.l] += (k.e * k.f(r)) / k.t; return o; };
}
/** Hidrojen benzeri R(rho), rho = 2Zr/n: rho^l e^(-rho/2) L(n-l-1, 2l+1). Ölçeksiz */
export function radyal(n: number, l: number, rho: number): number {
  const k = n - l - 1, a = 2 * l + 1; let p = 1, q = 1 + a - rho; if (k === 0) q = 1; else for (let i = 1; i < k; i++) [p, q] = [q, ((2 * i + 1 + a - rho) * q - (i + a) * p) / (i + 1)];
  return rho ** l * Math.exp(-rho / 2) * q;
}
/** rho²R²'nin en dıştaki tepesi */
export function sonTepe(n: number, l: number): number { const f = (x: number) => (x * radyal(n, l, x)) ** 2; for (let x = 4 * n + 12; x > 0.02; x -= 0.01) if (f(x - 0.01) < f(x)) return x; return 0; }

/** Tablodaki yer: sütun 0..17, satır 0..6; f bloğu 7,5 ve 8,5. satırlarda */
export function yer(z: number): [number, number] {
  const S = [0, 2, 10, 18, 36, 54, 86, 118], p = S.findIndex((s) => z <= s) - 1, i = z - S[p] - 1; // satırdaki sıra
  if (p === 0) return [i ? 17 : 0, 0]; if (p < 3) return [i < 2 ? i : i + 10, p]; if (p < 5) return [i, p]; if (i < 2) return [i, p]; if (i < 16) return [i, p + 2.5]; return [i - 14, p];
}
export const blok = (z: number) => { const [s, t] = yer(z); return t > 7 ? 3 : z === 2 || s < 2 ? 0 : s < 12 ? 2 : 1; };

/** Hidrojen: üst seviyeden alta düşen elektronun ışığı (Rydberg, boşlukta, indirgenmiş kütleyle) */
export const RH = 1.0967758e7, hidrojenNm = (ust: number, alt: number) => 1e9 / (RH * (1 / alt ** 2 - 1 / ust ** 2)), fotonEv = (nm: number) => 1239.84198 / nm;

/** Tek elektronlu iyonlar (H, He⁺, Li²⁺): sonsuz kütleli Rydberg sabiti ve çekirdek kütleleri (u). */
export const R_SONSUZ = 10_973_731.568; // 1/m
export const ME_U = 5.48579909e-4; // elektron kütlesi (u)
export const CEKIRDEK_U: Readonly<Record<number, number>> = {
  1: 1.007276467, // proton (H)
  2: 4.001506179, // He-4 çekirdeği (He⁺)
  3: 7.014357704, // Li-7 çekirdeği (Li²⁺)
};

/** Çekirdek kütlesiyle düzeltilmiş Rydberg sabiti: R_M = R_∞ / (1 + m_e / M) (1/m). */
export function iyonRydberg(Z: number): number {
  const M = CEKIRDEK_U[Z];
  if (!M) throw new RangeError(`Desteklenmeyen tek elektronlu iyon: Z=${Z}`);
  return R_SONSUZ / (1 + ME_U / M);
}

/** Tek elektronlu iyonda ust → alt geçişinin boşluktaki dalga boyu (nm). */
export function iyonNm(Z: number, ust: number, alt: number): number {
  return 1e9 / (iyonRydberg(Z) * Z * Z * (1 / alt ** 2 - 1 / ust ** 2));
}

/** Tek elektronlu iyondan son elektronu sökmek (n = 1 → ∞) için gereken enerji (eV). */
export function iyonlasmaEv(Z: number): number {
  return fotonEv(1e9 / (iyonRydberg(Z) * Z * Z));
}
