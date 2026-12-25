// OPTİK TEZGÂHI (v0.28.0), saf hesap: üç boyutlu ışın izleme. Uzunluklar cm, dalga boyu nm, açılar derece.
// Her saydam yüzeyde Snell yasası tam uygulanır (küçük açı yaklaşıklığı yok); tam yansıma kendiliğinden çıkar.
// Yüzeylerdeki kısmi yansıma (Fresnel, camda ~%4) yok sayılır. Testler: tests/optik.test.ts
export type V3 = [number, number, number];
export interface Eleman { id: number; tip: Tip; x: number; y: number; /** z ekseni etrafında, derece; 0: ışık +x yönünde */ a: number; p: Record<string, number | string> }
export type Tip = 'paralel' | 'nokta' | 'nesne' | 'mercek' | 'ayna' | 'cukur' | 'prizma' | 'blok' | 'damla' | 'bolucu' | 'diyafram' | 'ekran';

// ---------- Maddeler: n = A + B/λ² (λ mikrometre), F, d ve C çizgilerindeki katalog değerlerine oturtuldu ----------
export const CAMLAR: Record<string, { ad: string; A: number; B: number }> = {
  bk7: { ad: 'BK7 (sıradan cam)', A: 1.5046, B: 0.0042 },
  sf11: { ad: 'SF11 (ağır cam)', A: 1.73845, B: 0.01597 },
  su: { ad: 'Su', A: 1.3239, B: 0.00314 },
};
export const kirici = (cam: string, nm: number) => { const c = CAMLAR[cam]; return c.A + c.B / (nm / 1000) ** 2; };
export const ND = 587.6;
export const BEYAZ = [655, 635, 615, 598, 582, 565, 545, 525, 505, 488, 470, 450];

// ---------- Vektör ----------
const D = Math.PI / 180;
export const nok = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const ekle = (a: V3, b: V3, k = 1): V3 => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
export const birim = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dondur = (v: V3, c: number, s: number): V3 => [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]];
export const yansit = (d: V3, n: V3): V3 => ekle(d, n, -2 * nok(d, n));
/** Snell, vektör biçimi. n: d'ye karşı bakan birim normal (d·n < 0). Tam yansımada null. */
export function kir(d: V3, n: V3, n1: number, n2: number): V3 | null {
  const r = n1 / n2, c = -nok(d, n), k = 1 - r * r * (1 - c * c);
  return k < 0 ? null : birim(ekle([r * d[0], r * d[1], r * d[2]], n, r * c - Math.sqrt(k)));
}

// ---------- Mercek biçimi ----------
export interface MercekBicim { R1: number; R2: number; /** eksendeki kalınlık */ t: number; /** kenar yarıçapı */ h: number; cam: string }
const sag = (R: number, h: number) => (Number.isFinite(R) ? R - Math.sign(R) * Math.sqrt(R * R - h * h) : 0);
/** İnce mercek formülünden yarıçaplar (R > 0: merkez sağda), sonra gerçek kalınlık. */
export function mercekBicim(p: Record<string, number | string>): MercekBicim {
  const f = Number(p.f), cam = String(p.cam ?? 'bk7'), n = kirici(cam, ND), bic = String(p.bicim ?? 'iki'), F = Math.sign(f) * Math.max(2, Math.abs(f));
  let R1 = 2 * (n - 1) * F, R2 = -R1;
  if (bic === 'duz-sag') { R1 = (n - 1) * F; R2 = Infinity; } else if (bic === 'duz-sol') { R1 = Infinity; R2 = -(n - 1) * F; }
  const enR = Math.min(Math.abs(R1), Math.abs(R2)), h = Math.min(Number(p.cap) / 2, 0.96 * enR), kenar = sag(R1, h) - sag(R2, h); // >0: kenarda incelir
  return { R1, R2, t: Math.max(0.2, kenar + 0.12), h, cam };
}
/** Kalın mercek formülü: odak, merceğin ortasından ölçülen arka odak yeri */
export function kalinOdak(m: MercekBicim, nm: number) {
  const n = kirici(m.cam, nm), c1 = 1 / m.R1, c2 = 1 / m.R2, g = (n - 1) * (c1 - c2 + ((n - 1) * m.t * c1 * c2) / n), f = 1 / g;
  return { f, arka: m.t / 2 + f * (1 - ((n - 1) * m.t * c1) / n) };
}

// ---------- Yüzeyler (elemanın kendi ekseninde) ----------
interface Vurus { t: number; n: V3; ne: 'kir' | 'yansit' | 'yut' | 'bol' | 'ekran' | 'ic' }
const EPS = 1e-7;
/** Eksen üstünde merkezi xc olan R yarıçaplı küreyle kesişimler */
function kure(o: V3, d: V3, xc: number, R: number): number[] { const q: V3 = [o[0] - xc, o[1], o[2]], b = nok(q, d), c = nok(q, q) - R * R, k = b * b - c; if (k < 0) return []; const s = Math.sqrt(k); return [-b - s, -b + s]; }
const at = (o: V3, d: V3, t: number): V3 => ekle(o, d, t);

function vur(e: Eleman, o: V3, d: V3): Vurus | null {
  let en: Vurus | null = null;
  const dene = (t: number, n: V3, ne: Vurus['ne']) => { if (t > EPS && (!en || t < en.t)) en = { t, n, ne }; };
  const p = e.p, S = (k: string) => Number(p[k]);
  switch (e.tip) {
    case 'mercek': {
      const m = mercekBicim(p);
      for (const [R, xv, dis] of [[m.R1, -m.t / 2, -1], [m.R2, m.t / 2, 1]] as const) {
        if (!Number.isFinite(R)) { if (Math.abs(d[0]) > 1e-12) { const t = (xv - o[0]) / d[0], q = at(o, d, t); if (Math.hypot(q[1], q[2]) <= m.h) dene(t, [dis, 0, 0], 'kir'); } continue; }
        const xc = xv + R; for (const t of kure(o, d, xc, Math.abs(R))) { const q = at(o, d, t); if (Math.hypot(q[1], q[2]) <= m.h && (q[0] - xc) * R < 0) { const u = birim([q[0] - xc, q[1], q[2]]); dene(t, u[0] * dis > 0 ? u : [-u[0], -u[1], -u[2]], 'kir'); } }
      }
      // Kenar: boyalı, ışığı yutar
      const A = d[1] ** 2 + d[2] ** 2, B = o[1] * d[1] + o[2] * d[2], C = o[1] ** 2 + o[2] ** 2 - m.h * m.h, k = B * B - A * C;
      if (A > 1e-14 && k > 0) for (const t of [(-B - Math.sqrt(k)) / A, (-B + Math.sqrt(k)) / A]) { const x = o[0] + t * d[0]; if (x > -m.t / 2 + sag(m.R1, m.h) && x < m.t / 2 + sag(m.R2, m.h)) dene(t, [0, 1, 0], 'yut'); }
      break;
    }
    case 'ayna': case 'bolucu': case 'ekran': case 'diyafram': {
      if (Math.abs(d[0]) < 1e-12) break;
      const t = -o[0] / d[0], q = at(o, d, t), r = Math.hypot(q[1], q[2]);
      if (e.tip === 'ekran') { if (Math.abs(q[1]) <= S('en') / 2 && Math.abs(q[2]) <= S('en') / 2) dene(t, [-1, 0, 0], 'ekran'); }
      else if (e.tip === 'diyafram') { if (r <= 3.2 && r > S('delik') / 2) dene(t, [-1, 0, 0], 'yut'); }
      else if (r <= S('cap') / 2) dene(t, [-1, 0, 0], e.tip === 'bolucu' ? 'bol' : d[0] > 0 ? 'yansit' : 'yut'); // aynanın sırtı boyalı
      break;
    }
    case 'cukur': { // tepe başlangıçta, çukur yüz −x'e bakar; odak x = −f
      const f = S('f'), h = Math.min(S('cap') / 2, 1.9 * f);
      if (p.yuzey === 'parabol') { // x = −r²/4f
        const A = d[1] ** 2 + d[2] ** 2, B = 2 * (o[1] * d[1] + o[2] * d[2]) + 4 * f * d[0], C = o[1] ** 2 + o[2] ** 2 + 4 * f * o[0], k = B * B - 4 * A * C;
        const ts = A < 1e-14 ? [-C / B] : k < 0 ? [] : [(-B - Math.sqrt(k)) / (2 * A), (-B + Math.sqrt(k)) / (2 * A)];
        for (const t of ts) { const q = at(o, d, t); if (Math.hypot(q[1], q[2]) <= h) { const n = birim([-1, -q[1] / (2 * f), -q[2] / (2 * f)]); dene(t, n, nok(n, d) < 0 ? 'yansit' : 'yut'); } }
      } else for (const t of kure(o, d, -2 * f, 2 * f)) { const q = at(o, d, t); if (q[0] > -2 * f && Math.hypot(q[1], q[2]) <= h) { const n = birim([-2 * f - q[0], -q[1], -q[2]]); dene(t, n, nok(n, d) < 0 ? 'yansit' : 'yut'); } }
      break;
    }
    case 'damla': for (const t of kure(o, d, 0, S('r'))) { const q = at(o, d, t); dene(t, birim(q), 'ic'); } break;
    case 'prizma': case 'blok': {
      const k = koseler(e), h = 2.2;
      for (let i = 0; i < k.length; i++) { const a = k[i], b = k[(i + 1) % k.length], n: V3 = birim([b[1] - a[1], a[0] - b[0], 0]), pay = nok(n, d); if (Math.abs(pay) < 1e-12) continue; const t = (n[0] * (a[0] - o[0]) + n[1] * (a[1] - o[1])) / pay, q = at(o, d, t), u = ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2); if (u >= 0 && u <= 1 && Math.abs(q[2]) <= h) dene(t, n, 'kir'); }
      if (Math.abs(d[2]) > 1e-12) for (const z of [-h, h]) { const t = (z - o[2]) / d[2], q = at(o, d, t); if (icinde(k, q[0], q[1])) dene(t, [0, 0, Math.sign(z)], 'yut'); }
    }
  }
  return en;
}
/** Prizma ve bloğun taban köşeleri, saat yönünün tersine; normal dışarı bakar */
export function koseler(e: Eleman): [number, number][] {
  if (e.tip === 'blok') { const [x, y] = [Number(e.p.boy) / 2, Number(e.p.en) / 2]; return [[-x, -y], [x, -y], [x, y], [-x, y]]; }
  const s = Number(e.p.kenar), T = (Number(e.p.tepe ?? 60) * D) / 2, h = s * Math.cos(T), g = s * Math.sin(T); return [[-g, -h / 3], [g, -h / 3], [0, (2 * h) / 3]];
}
const icinde = (k: [number, number][], x: number, y: number) => k.every((a, i) => { const b = k[(i + 1) % k.length]; return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0; });

// ---------- Kaynaklar ----------
export interface Isin { o: V3; d: V3; nm: number; /** hangi kaynağın hangi noktası (görüntü bulmak için) */ grup: string; duzlemde: boolean }
/** Birim dairede ışın yerleri: düzlemde bir çizgi ya da iç içe halkalar */
function yerler(n: number, uc: boolean): [number, number][] {
  if (!uc) return n === 1 ? [[0, 0]] : Array.from({ length: n }, (_, i) => [-1 + (2 * i) / (n - 1), 0]);
  const o: [number, number][] = [[0, 0]], H = Math.max(2, Math.round(n / 3)); for (let h = 1; h <= H; h++) for (let k = 0; k < 6 * h; k++) { const t = (k / (6 * h)) * 2 * Math.PI; o.push([(h / H) * Math.cos(t), (h / H) * Math.sin(t)]); } return o;
}
export const dalgaBoylari = (e: Eleman): number[] => (e.p.renk === 'beyaz' ? BEYAZ : [Number(e.p.nm)]);
export function isinlar(e: Eleman, hepsi: Eleman[]): Isin[] {
  const c = Math.cos(e.a * D), s = Math.sin(e.a * D), yer: V3 = [e.x, e.y, 0], o: Isin[] = [], uc = e.p.demet === 'uc', n = Number(e.p.n);
  const koy = (yo: V3, yd: V3, nm: number, grup: string) => o.push({ o: ekle(yer, dondur(yo, c, s)), d: birim(dondur(yd, c, s)), nm, grup: `${e.id}${grup}`, duzlemde: Math.abs(yo[2]) < 1e-9 && Math.abs(yd[2]) < 1e-9 });
  if (e.tip === 'paralel') for (const nm of dalgaBoylari(e)) for (const [y, z] of yerler(n, uc)) koy([0, (y * Number(e.p.en)) / 2, (z * Number(e.p.en)) / 2], [1, 0, 0], nm, 'p');
  if (e.tip === 'nokta') for (const nm of dalgaBoylari(e)) for (const [y, z] of yerler(n, uc)) { const g = Math.tan((Number(e.p.aci) / 2) * D); koy([0, 0, 0], [1, y * g, z * g], nm, 'n'); }
  if (e.tip === 'nesne') { // iki uçtan, öndeki ilk merceğe ya da aynaya yayılan demetler
    const on = hepsi.filter((x) => ['mercek', 'cukur', 'ayna'].includes(x.tip)).map((x) => { const v = dondur([x.x - e.x, x.y - e.y, 0], c, -s); return { l: v[0], h: 0.42 * Number(x.p.cap) }; }).filter((x) => x.l > 0.3).sort((a, b) => a.l - b.l)[0] ?? { l: 10, h: 2 };
    for (const [y0, nm, g] of [[Number(e.p.boy), 633, 'u'], [0, 532, 't']] as const) for (const [y, z] of yerler(n, uc)) koy([0, y0, 0], [on.l, y * on.h - y0, z * on.h], nm, g);
  }
  return o;
}

// ---------- İzleme ----------
/** s0, s1: parçanın başına ve sonuna kadar optik yol (cm; n·uzunluk toplamı). Eşit s = aynı dalga cephesi. */
export interface Parca { a: V3; b: V3; nm: number; w: number; s0: number; s1: number }
export interface Iz { isin: Isin; parcalar: Parca[]; /** dallar: her birinin son noktası, yönü, ağırlığı */ sonlar: { o: V3; d: V3; w: number; bitti: 'cikti' | 'yutuldu' | 'ekran' }[]; vuruslar: { id: number; yer: V3; y: number; z: number; w: number; tam: boolean }[] }
export const MASA = 75;
export function izle(isin: Isin, el: Eleman[], enCok = 60): Iz {
  const iz: Iz = { isin, parcalar: [], sonlar: [], vuruslar: [] }, yigin: { o: V3; d: V3; w: number; adim: number; icYansima: number; s: number; n: number }[] = [{ o: isin.o, d: isin.d, w: 1, adim: 0, icYansima: 0, s: 0, n: 1 }];
  const kats = el.filter((e) => !['paralel', 'nokta', 'nesne'].includes(e.tip)).map((e) => ({ e, c: Math.cos(e.a * D), s: Math.sin(e.a * D) }));
  while (yigin.length) {
    const r = yigin.pop()!; let en: { v: Vurus; k: (typeof kats)[0] } | null = null;
    for (const k of kats) { const v = vur(k.e, dondur([r.o[0] - k.e.x, r.o[1] - k.e.y, r.o[2]], k.c, -k.s), dondur(r.d, k.c, -k.s)); if (v && (!en || v.t < en.v.t)) en = { v, k }; }
    if (!en || en.v.t > 2 * MASA) { const b = ekle(r.o, r.d, MASA); iz.parcalar.push({ a: r.o, b, nm: isin.nm, w: r.w, s0: r.s, s1: r.s + MASA * r.n }); iz.sonlar.push({ o: r.o, d: r.d, w: r.w, bitti: 'cikti' }); continue; }
    const { v, k } = en, q = ekle(r.o, r.d, v.t); const s1 = r.s + en.v.t * r.n; iz.parcalar.push({ a: r.o, b: q, nm: isin.nm, w: r.w, s0: r.s, s1 });
    let n = dondur(v.n, k.c, k.s); const giriyor = nok(n, r.d) < 0; if (!giriyor) n = [-n[0], -n[1], -n[2]];
    const yq = dondur([q[0] - k.e.x, q[1] - k.e.y, q[2]], k.c, -k.s), kayit = { id: k.e.id, yer: q, y: yq[1], z: yq[2], w: r.w, tam: false }; iz.vuruslar.push(kayit);
    const git = (d: V3, w = r.w, ic = r.icYansima, ort = r.n) => { if (r.adim < enCok && w > 0.01) yigin.push({ o: q, d, w, adim: r.adim + 1, icYansima: ic, s: s1, n: ort }); else iz.sonlar.push({ o: q, d, w, bitti: 'yutuldu' }); };
    if (v.ne === 'yut') iz.sonlar.push({ o: q, d: r.d, w: r.w, bitti: 'yutuldu' });
    else if (v.ne === 'ekran') iz.sonlar.push({ o: q, d: r.d, w: r.w, bitti: 'ekran' });
    else if (v.ne === 'yansit') git(yansit(r.d, n));
    else if (v.ne === 'bol') { git(r.d, r.w / 2); git(yansit(r.d, n), r.w / 2); }
    else {
      const nc = kirici(k.e.tip === 'damla' ? 'su' : String(k.e.p.cam), isin.nm);
      if (v.ne === 'ic' && !giriyor && r.icYansima < Number(k.e.p.ic)) { git(yansit(r.d, n), r.w, r.icYansima + 1); continue; } // damla: içeriden çarpan ışığın yansıyan payı izleniyor
      const d2 = giriyor ? kir(r.d, n, 1, nc) : kir(r.d, n, nc, 1); if (d2) git(d2, r.w, 0, giriyor ? nc : 1); else { kayit.tam = true; git(yansit(r.d, n)); }
    }
  }
  return iz;
}
export const hepsiniIzle = (el: Eleman[]): Iz[] => el.flatMap((e) => isinlar(e, el)).map((r) => izle(r, el));

// ---------- Görüntü: bir noktadan çıkan demetin son doğrularına en yakın nokta ----------
export interface Nokta { yer: V3; /** doğruların o noktaya rms uzaklığı */ yayilma: number; gercek: boolean }
export function bulusma(d: { o: V3; d: V3 }[]): Nokta | null {
  if (d.length < 3) return null;
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
  for (const r of d) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const m = (i === j ? 1 : 0) - r.d[i] * r.d[j]; A[i][j] += m; b[i] += m * r.o[j]; }
  const det = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const dt = det(A); if (Math.abs(dt) < 1e-7 * d.length ** 3) return null; // paralel: buluşma sonsuzda
  const yer = [0, 1, 2].map((k) => det(A.map((s, i) => s.map((x, j) => (j === k ? b[i] : x)))) / dt) as V3;
  let t = 0, ileri = 0; for (const r of d) { const v = ekle(yer, r.o, -1), u = nok(v, r.d); ileri += Math.sign(u); t += nok(v, v) - u * u; }
  return { yer, yayilma: Math.sqrt(Math.max(0, t) / d.length), gercek: ileri > 0 };
}

// ---------- Fermat: A'dan yüzeydeki x noktasına, oradan B'ye geçen süre (pikosaniye; uzunluk cm) ----------
export interface Fermat { a: [number, number]; b: [number, number]; n1: number; n2: number }
export const C_CM_PS = 0.0299792458;
export const fermatSure = (f: Fermat, x: number) => (f.n1 * Math.hypot(x - f.a[0], f.a[1]) + f.n2 * Math.hypot(f.b[0] - x, f.b[1])) / C_CM_PS;
/** Yüzeye dikle yapılan açıların sinüsleri */
export const fermatSin = (f: Fermat, x: number): [number, number] => [(x - f.a[0]) / Math.hypot(x - f.a[0], f.a[1]), (f.b[0] - x) / Math.hypot(f.b[0] - x, f.b[1])];
/** Sürenin en küçük olduğu x: türev n1·sin1 − n2·sin2 artan bir fonksiyon, kökü ikiye bölerek */
export function fermatEnAz(f: Fermat): number { let u = Math.min(f.a[0], f.b[0]), v = Math.max(f.a[0], f.b[0]); for (let i = 0; i < 60; i++) { const m = (u + v) / 2, [p, q] = fermatSin(f, m); if (f.n1 * p - f.n2 * q > 0) v = m; else u = m; } return (u + v) / 2; }

// ---------- Eleman grafikleri ----------
/** Eksene paralel, h yükseklikte gelen ışının ekseni kestiği yer (elemanın ortasından, ışık yönünde +). */
export function eksenKesimi(e: Eleman, h: number, nm: number): number | null {
  const iz = izle({ o: [-40, h, 0], d: [1, 0, 0], nm, grup: '', duzlemde: true }, [{ ...e, x: 0, y: 0, a: 0 }]), s = iz.sonlar[0];
  if (!s || s.bitti !== 'cikti' || Math.abs(s.d[1]) < 1e-12) return null; const x = s.o[0] - (s.o[1] * s.d[0]) / s.d[1]; return e.tip === 'cukur' ? -x : x;
}
/** Prizmada sapma açısı (derece); geliş açısı i derece. Tam yansımada null. */
export function prizmaSapma(tepe: number, n: number, i: number): number | null { const T = tepe * D, r1 = Math.asin(Math.sin(i * D) / n), s = n * Math.sin(T - r1); return Math.abs(s) > 1 ? null : i + Math.asin(s) / D - tepe; }
/** Su damlasında toplam sapma (derece); b: çarpma yüksekliği / yarıçap, k: iç yansıma sayısı */
export const damlaSapma = (n: number, b: number, k: number) => (2 * (Math.asin(b) - Math.asin(b / n)) + k * (Math.PI - 2 * Math.asin(b / n))) / D;
/** Dalga boyundan ekran rengi (0..1); görünür aralığın uçlarında söner. */
export function renk(nm: number): V3 {
  let r = 0, g = 0, b = 0;
  if (nm < 440) { r = (440 - nm) / 60; b = 1; } else if (nm < 490) { g = (nm - 440) / 50; b = 1; } else if (nm < 510) { g = 1; b = (510 - nm) / 20; } else if (nm < 580) { r = (nm - 510) / 70; g = 1; } else if (nm < 645) { r = 1; g = (645 - nm) / 65; } else r = 1;
  const s = nm < 420 ? 0.35 + (0.65 * (nm - 380)) / 40 : nm > 680 ? 0.35 + (0.65 * (750 - nm)) / 70 : 1; return [r, g, b].map((x) => Math.max(0, Math.min(1, x * s))) as V3;
}
