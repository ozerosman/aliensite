// DEPREM DALGALARI İÇİN IŞIN İZLEME (kürede, PREM hızlarıyla).
// Dalga yolu için Snell yasası: p = r·sin(i)/v her yerde aynı kalır (ışın parametresi, s/rad). η = r/v tanımlanırsa
//   dθ = p·dr / (r·√(η² − p²))      (ışının merkez çevresinde döndüğü açı)
//   dT = η²·dr / (r·√(η² − p²))     (geçen süre)
// Işın, η(r) = p olduğu yarıçapta (dönüm noktası) yukarı döner. Sınırda: η(öte yan) > p ise ışık geçer, değilse yansır.
// S dalgası sıvıda (vs = 0) ilerleyemez: dış çekirdeğin tepesinde durur.
// Gölge bölgesi burada ÇİZİLMEZ; hangi ışının yüzeye hangi uzaklıkta indiğinden çıkar, ışınların gelmediği aralık gölgedir.
import { DUNYA_TABLO, DUNYA_R_KM } from './veri/dunya.ts';
import { MARS_TABLO, MARS_R_KM, MARS_CEKIRDEK_KM } from './veri/mars.ts';

export type Dalga = 'P' | 'S';

/** Işın izlenecek küre: tablo sütunları r/R, derinlik, vp, vs, ... (Dünya ve Mars tablosuyla aynı). rIc = 0: iç çekirdek yok. */
export interface DalgaModel { ad: string; tablo: number[][]; R: number; rCmb: number; rIc: number; /** yüzeyde başlayabilen en büyük ışın parametresi (s/rad) */ pEn: { P: number; S: number } }
export const DUNYA_MODEL: DalgaModel = { ad: 'Dünya', tablo: DUNYA_TABLO, R: DUNYA_R_KM, rCmb: 3480, rIc: 1221.5, pEn: { P: 1098, S: 1900 } };
// Mars: p_en = R / v(yüzey); biraz altından başlanır
export const MARS_MODEL: DalgaModel = { ad: 'Mars', tablo: MARS_TABLO, R: MARS_R_KM, rCmb: MARS_CEKIRDEK_KM, rIc: 0, pEn: { P: (MARS_R_KM / MARS_TABLO[MARS_TABLO.length - 1][2]) * 0.999, S: (MARS_R_KM / MARS_TABLO[MARS_TABLO.length - 1][3]) * 0.999 } };

interface Dilim { r0: number; r1: number; v0: number; v1: number; s: number }
const dilimOnbellek = new WeakMap<DalgaModel, Partial<Record<Dalga, Dilim[]>>>();

/** Merkezden yüzeye, hızın doğrusal değiştiği dilimler. r km, v km/s. */
export function dilimler(w: Dalga, M: DalgaModel = DUNYA_MODEL): Dilim[] {
  const oc = dilimOnbellek.get(M) ?? {}; dilimOnbellek.set(M, oc);
  const var_ = oc[w];
  if (var_) return var_;
  const TABLO = M.tablo, R_KM = M.R;
  const sut = w === 'P' ? 2 : 3;
  const d: Dilim[] = [];
  for (let i = 1; i < TABLO.length; i++) {
    const a = TABLO[i - 1], b = TABLO[i];
    const r0 = a[0] * R_KM, r1 = b[0] * R_KM;
    if (r1 - r0 < 1e-6) continue; // süreksizlik satırı
    // Kalın dilim (Mars'ın tek satırlık çekirdeği gibi) ince dilimlere bölünür: tek dilimde ışın, düz gitmesi gereken yerde kırık çıkıyordu
    const n = Math.max(1, Math.ceil((r1 - r0) / 100)), s = (b[sut] - a[sut]) / (r1 - r0);
    for (let k = 0; k < n; k++) { const x0 = r0 + ((r1 - r0) * k) / n, x1 = r0 + ((r1 - r0) * (k + 1)) / n; d.push({ r0: x0, r1: x1, v0: a[sut] + s * (x0 - r0), v1: a[sut] + s * (x1 - r0), s }); }
  }
  oc[w] = d;
  return d;
}

const hiz = (d: Dilim, r: number) => d.v0 + d.s * (r - d.r0);
const eta = (d: Dilim, r: number) => r / hiz(d, r);

export interface Nokta { r: number; th: number; t: number; /** dalganın o anki cinsi: P/S, çekirdekte K, iç çekirdekte I */ faz: string }
export interface Yol {
  p: number;
  dalga: Dalga;
  noktalar: Nokta[];
  /** yuzey: yüzeye indi; durdu: S dalgası sıvı çekirdeğe çarpıp bitti; yansidi: bir sınırdan yansıyıp yüzeye indi */
  son: 'yuzey' | 'durdu' | 'tuzak';
  /** Yüzeye indiyse uzaklık (derece, 0–180'e katlanmış); yoksa NaN. */
  delta: number;
  sure: number;
  /** Bir sınırdan yansıdı mı (PcP, PKiKP gibi)? Gölge bölgesi sayımına girmez. */
  yansima: boolean;
  /** Çekirdeğe girdi mi (dış çekirdekten geçti mi)? */
  cekirdek: boolean;
  /** Dönüm noktası yarıçapı (km). */
  rDonum: number;
}

/** [dilim içi ra..rb] yayını p ile geçerken (dθ, dT), singüler uç ra'da. Kareköklü uçta φ dönüşümü kullanılır. */
function parca(d: Dilim, ra: number, rb: number, p: number, n: number, m: number, cb?: (r: number, th: number, t: number) => void): [number, number] {
  let th = 0, t = 0;
  const L = rb - ra;
  const adim = (Math.PI / 2) / (n * m);
  for (let k = 0; k < n; k++) {
    for (let j = 0; j < m; j++) {
      const ph = (k * m + j + 0.5) * adim;
      const r = ra + L * Math.sin(ph) ** 2;
      const e = eta(d, r);
      const kok = Math.sqrt(Math.max(e * e - p * p, 1e-12));
      const dr = L * Math.sin(2 * ph) * adim;
      th += (p / (r * kok)) * dr;
      t += ((e * e) / (r * kok)) * dr;
    }
    if (cb) {
      const phn = ((k + 1) * m) * adim;
      cb(ra + L * Math.sin(phn) ** 2, th, t);
    }
  }
  return [th, t];
}

function fazAdi(w: Dalga, r: number, M: DalgaModel): string {
  if (r < M.rIc) return 'I';
  if (r < M.rCmb) return 'K';
  return w;
}

/** Yüzeyde p ışın parametresiyle başlayan ışının yolu. */
export function izle(p: number, w: Dalga, ayrinti = 10, M: DalgaModel = DUNYA_MODEL): Yol {
  const D = dilimler(w, M);
  const R = M.R;
  const noktalar: Nokta[] = [{ r: R, th: 0, t: 0, faz: w }];
  let th = 0, t = 0;
  let yon: 'asagi' | 'yukari' = 'asagi';
  let j = D.length - 1;
  let yansima = false, cekirdek = false, rDonum = R;
  const ekle = (r: number, dth: number, dt: number, faz: string) => noktalar.push({ r, th: th + dth, t: t + dt, faz });
  let guvenlik = 0;
  while (guvenlik++ < 1000) {
    const d = D[j];
    if (yon === 'asagi') {
      // d dilimini r1'den r0'a doğru geç; dönüm var mı?
      const eAlt = eta(d, d.r0), eUst = eta(d, d.r1);
      if (eUst < p) { yon = 'yukari'; yansima = true; continue; } // sınırda tam yansıma (üst yüzü bile geçirmiyor)
      if (eAlt >= p) {
        // tamamını geç (aşağı): tekilliği r1 ucuna al, yani ra = r0..r1 ile hesapla, ters yönde say
        const faz = fazAdi(w, d.r1, M);
        const [dth, dt] = parca(d, d.r0, d.r1, p, ayrinti, 4);
        // noktalar için kümülatif: r1'den aşağı doğru ilerlemek için r0'dan toplamı ters çevir
        const nokta: { r: number; th: number; t: number }[] = [];
        parca(d, d.r0, d.r1, p, ayrinti, 4, (r, a, b) => nokta.push({ r, th: a, t: b }));
        // nokta[k]: r0'dan r(φ_k)'ya kümülatif; r1'den ilerleyen kısım = toplam − kümülatif
        for (let k = nokta.length - 2; k >= 0; k--) ekle(nokta[k].r, dth - nokta[k].th, dt - nokta[k].t, faz);
        ekle(d.r0, dth, dt, faz);
        th += dth; t += dt;
        if (j === 0) { // merkezin ötesine geçti (p≈0); karşı yüze çıkar
          yon = 'yukari'; th += Math.PI; noktalar.push({ r: 0, th, t, faz: 'I' });
          continue;
        }
        // sınır: alttaki dilime geç
        const alt = D[j - 1];
        const vAlt = hiz(alt, alt.r1);
        if (vAlt <= 0) { // S dalgası sıvıya giremez
          return { p, dalga: w, noktalar, son: 'durdu', delta: NaN, sure: t, yansima, cekirdek, rDonum: d.r0 };
        }
        if (eta(alt, alt.r1) > p) { j--; if (alt.r1 <= M.rCmb + 0.05) cekirdek = true; } else { yon = 'yukari'; yansima = true; rDonum = d.r0; }
      } else {
        // dönüm noktası bu dilimde: η(r) = p
        const rt = (p * (d.v0 - d.s * d.r0)) / (1 - p * d.s);
        const rtk = Math.min(d.r1, Math.max(d.r0, rt));
        const faz = fazAdi(w, d.r1, M);
        const nokta: { r: number; th: number; t: number }[] = [];
        const [dth, dt] = parca(d, rtk, d.r1, p, ayrinti, 4, (r, a, b) => nokta.push({ r, th: a, t: b }));
        for (let k = nokta.length - 2; k >= 0; k--) ekle(nokta[k].r, dth - nokta[k].th, dt - nokta[k].t, faz);
        ekle(rtk, dth, dt, faz);
        th += dth; t += dt;
        rDonum = rtk;
        // aynı yoldan geri yukarı
        for (let k = 0; k < nokta.length - 1; k++) ekle(nokta[k].r, nokta[k].th, nokta[k].t, faz); // th ve t dönüş noktasına getirildi
        ekle(d.r1, dth, dt, faz);
        th += dth; t += dt;
        yon = 'yukari';
        if (j === D.length - 1) break;
        j++;
      }
    } else {
      // yukarı: d diliminin tamamını r0'dan r1'e geç (yansıma sonrası ya da dönüm sonrası)
      const faz = fazAdi(w, d.r0 + 1e-6, M);
      const eAlt = eta(d, d.r0);
      if (eAlt < p) { // bu dilimin altı geçirmiyor: yalnız dönüm noktasından yukarı (yansıma halinde yaşanmaz)
        const rt = (p * (d.v0 - d.s * d.r0)) / (1 - p * d.s);
        const rtk = Math.min(d.r1, Math.max(d.r0, rt));
        const nokta: { r: number; th: number; t: number }[] = [];
        const [dth, dt] = parca(d, rtk, d.r1, p, ayrinti, 4, (r, a, b) => nokta.push({ r, th: a, t: b }));
        for (const q of nokta) ekle(q.r, q.th, q.t, faz);
        th += dth; t += dt;
      } else {
        const nokta: { r: number; th: number; t: number }[] = [];
        const [dth, dt] = parca(d, d.r0, d.r1, p, ayrinti, 4, (r, a, b) => nokta.push({ r, th: a, t: b }));
        // r0'dan r1'e: kümülatif, ama tekil uç r0 olduğu için doğrudan sırayla eklenir
        for (const q of nokta) ekle(q.r, q.th, q.t, faz);
        th += dth; t += dt;
      }
      if (j === D.length - 1) break;
      const ust = D[j + 1];
      if (eta(ust, ust.r0) > p) j++; else { yon = 'asagi'; yansima = true; }
    }
  }
  if (guvenlik >= 1000) return { p, dalga: w, noktalar, son: 'tuzak', delta: NaN, sure: t, yansima, cekirdek, rDonum };
  const derece = (th * 180) / Math.PI;
  let delta = derece % 360;
  if (delta > 180) delta = 360 - delta;
  return { p, dalga: w, noktalar, son: 'yuzey', delta, sure: t, yansima, cekirdek, rDonum };
}

export interface GolgeSonuc {
  /** Yalnız mantoda dönen ışınların yüzeyde en uzağa indiği uzaklık (°): geometrik gölgenin başı. */
  mantleMax: number;
  /** Dış çekirdekte dönen ışınların (PKP-BC, AB) en yakın indiği uzaklık (°): kostik, gölgenin sonu. */
  disCekirdekMin: number;
  /** İç çekirdekten geçen ışınların (PKIKP) en yakın indiği uzaklık (°): gölgenin içine düşen zayıf varışlar. */
  icCekirdekMin: number;
  /** Mantoda dönen en uzak ışının parametresi (s/rad). */
  pMantle: number;
}

/** Işın parametresini tarayıp doğrudan (yansımasız) fazlar için hangi dalın nereye indiğini bulur. Gölge: mantleMax ile disCekirdekMin arası. */
export function golgeBul(w: Dalga, adet = 3000, M: DalgaModel = DUNYA_MODEL): GolgeSonuc {
  let mantleMax = 0, disCekirdekMin = 180, icCekirdekMin = 180, pMantle = 0;
  const pEn = M.pEn[w];
  for (let k = 1; k < adet; k++) {
    const p = (pEn * k) / adet;
    const y = izle(p, w, 6, M);
    if (y.son !== 'yuzey' || y.yansima) continue;
    if (!y.cekirdek) {
      if (y.delta > mantleMax) { mantleMax = y.delta; pMantle = p; }
    } else if (y.rDonum >= M.rIc + 0.1) disCekirdekMin = Math.min(disCekirdekMin, y.delta);
    else icCekirdekMin = Math.min(icCekirdekMin, y.delta);
  }
  return { mantleMax, disCekirdekMin, icCekirdekMin, pMantle };
}
