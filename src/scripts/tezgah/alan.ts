// Alan tezgâhının hesap tarafı: kullanıcının yazdığı skaler ya da vektör alanını derler, kartezyene
// çevirir ve bir P noktasında değer, gradyan, diverjans, rotasyonel, Laplasyen hesaplar. Ayrıca
// P'deki küçük kutudan çıkan akı (diverjansın tanımı) ve küçük halkadaki dolaşım (rotasyonelin
// tanımı). Saf hesap: çizimle (Three.js) ilgisi yok, testlerde de çalışır.
//
// Bütün türevler ve integraller SAYISAL: türev merkezi farkla, yüzey integrali Gauss–Legendre
// kuralıyla. Formülün kendisi (sembolik türev) çıkarılmaz.
//
// Kullanım:
//   const { alan, hatalar } = alanDerle({ mod: 'vektor', sistem: 'kuresel', ifadeler: ['1/r^2', '0', '0'] });
//   noktada(alan!, [1, 1, 1]).div   // ≈ 0
import { derle, MatHata, turu, type Derlenmis, type Degerler } from '../mat/index.ts';
import {
  aciDuzelt,
  bilesenler,
  birimVektorler,
  kartezyenBilesen,
  kartezyene,
  olcekCarpanlari,
  sistemde,
  gradyanEgri,
  diverjansEgri,
  rotasyonelEgri,
  laplasyenEgri,
  nokta,
  boy,
  TEKIL_ESIK,
  type Sistem,
  type V3,
} from './koordinat.ts';

export type Mod = 'skaler' | 'vektor';

/** İfadede kullanılabilecek koordinat adları. Hangi sistem seçilirse seçilsin hepsi kullanılabilir. */
export const DEGISKENLER = ['x', 'y', 'z', 's', 'r', 'θ', 'φ'];
/** Yunan harflerinin klavyeyle yazılışları: phi, theta da aynı açı. */
export const ESLER: Record<string, string> = { phi: 'φ', varphi: 'φ', ϕ: 'φ', theta: 'θ', vartheta: 'θ', ϑ: 'θ' };

export interface AlanTanim {
  mod: Mod;
  /** Vektör bileşenlerinin hangi sistemin birim vektörleriyle yazıldığı. */
  sistem: Sistem;
  /** Skalerde tek ifade [f]; vektörde üç bileşen [F1, F2, F3] (o sistemin sırasıyla). */
  ifadeler: string[];
}

export interface KutuHatasi {
  /** Hangi kutu (0, 1, 2). */
  kutu: number;
  hata: MatHata;
}

export interface Alan {
  tanim: AlanTanim;
  /** Skaler alan, kartezyen noktada. */
  f?: (p: V3) => number;
  /** Vektör alanı, kartezyen noktada ve kartezyen bileşenlerle. */
  F?: (p: V3) => V3;
  /** Vektör ilk kutuya tek satırda ([−y, x, 0]) yazıldıysa true. */
  tekSatir: boolean;
  /** Her kutunun LaTeX yazılışı (boş kutu '0'). */
  latex: string[];
}

/** Bir kartezyen noktanın bütün koordinat adlarındaki değerleri (φ, θ tanımsız yerde 0). */
export function koordinatDegerleri(p: V3, g: Degerler = {}): Degerler {
  const [x, y, z] = p;
  const s = Math.hypot(x, y);
  const r = Math.hypot(s, z);
  g.x = x;
  g.y = y;
  g.z = z;
  g.s = s;
  g.r = r;
  g['φ'] = s < TEKIL_ESIK ? 0 : aciDuzelt(Math.atan2(y, x));
  g['θ'] = r < TEKIL_ESIK ? 0 : Math.atan2(s, z);
  return g;
}

const ORNEK_NOKTA: V3 = [0.71, -0.43, 0.37];

/**
 * Kutulardaki ifadeleri derler. Hata olan kutu `hatalar`a girer (MatHata, yeriyle); hata varsa alan yok.
 * Vektörde boş kutu 0 sayılır. İlk kutuya vektör yazılıp diğer ikisi boşsa vektör tek satırdan okunur.
 */
export function alanDerle(t: AlanTanim): { alan?: Alan; hatalar: KutuHatasi[] } {
  const hatalar: KutuHatasi[] = [];
  const kutuSayisi = t.mod === 'skaler' ? 1 : 3;
  const derlenmis: (Derlenmis | null)[] = [];
  for (let i = 0; i < kutuSayisi; i++) {
    const kaynak = (t.ifadeler[i] ?? '').trim();
    if (!kaynak) {
      if (t.mod === 'skaler') hatalar.push({ kutu: i, hata: new MatHata('Bir ifade yaz, ör. x^2 + y^2 ya da 1/r.', 0, 1, '') });
      derlenmis.push(null);
      continue;
    }
    try {
      derlenmis.push(derle(kaynak, { degiskenler: DEGISKENLER, esler: ESLER }));
    } catch (e) {
      if (!(e instanceof MatHata)) throw e;
      hatalar.push({ kutu: i, hata: e });
      derlenmis.push(null);
    }
  }
  if (hatalar.length) return { hatalar };

  // Sonuç türünü bir örnek noktada dene: kutular sayı vermeli (tek satır vektör hariç).
  const g = koordinatDegerleri(ORNEK_NOKTA);
  const tur = derlenmis.map((d, i) => {
    if (!d) return 'bos';
    try {
      return turu(d.hesapla(g));
    } catch (e) {
      if (!(e instanceof MatHata)) throw e;
      hatalar.push({ kutu: i, hata: e });
      return 'hata';
    }
  });
  if (hatalar.length) return { hatalar };

  const tekSatir = t.mod === 'vektor' && tur[0] === 'vektör' && tur[1] === 'bos' && tur[2] === 'bos';
  if (tekSatir) {
    const n = (derlenmis[0]!.hesapla(g) as number[]).length;
    if (n !== 3 && n !== 2) {
      const k = t.ifadeler[0];
      return { hatalar: [{ kutu: 0, hata: new MatHata(`Vektör 3 (ya da 2) bileşenli olmalı, ${n} bileşen yazıldı.`, 0, k.length, k) }] };
    }
  } else {
    tur.forEach((tr, i) => {
      if (tr === 'sayı' || tr === 'bos') return;
      const k = t.ifadeler[i];
      const ek = t.mod === 'vektor' && i === 0 ? ' Vektörü tek satırda yazacaksan diğer iki kutuyu boş bırak.' : '';
      hatalar.push({ kutu: i, hata: new MatHata(`Bu kutu sayı vermeli, ${tr} verdi.${ek}`, 0, k.length, k) });
    });
    if (hatalar.length) return { hatalar };
  }

  const latex = derlenmis.map((d) => (d ? d.latex() : '0'));
  const deg: Degerler = {};
  const sayi = (d: Derlenmis | null) => (d ? (p: V3) => d.hesapla(koordinatDegerleri(p, deg)) as number : () => 0);

  if (t.mod === 'skaler') {
    const f0 = sayi(derlenmis[0]);
    return { alan: { tanim: t, f: f0, tekSatir: false, latex }, hatalar };
  }

  let bilesen: (p: V3) => V3;
  if (tekSatir) {
    const d = derlenmis[0]!;
    bilesen = (p) => {
      const v = d.hesapla(koordinatDegerleri(p, deg)) as number[];
      return [v[0], v[1], v[2] ?? 0];
    };
  } else {
    const [a, b, c] = derlenmis.map(sayi);
    bilesen = (p) => [a(p), b(p), c(p)];
  }
  const S = t.sistem;
  const F: (p: V3) => V3 = S === 'kartezyen' ? bilesen : (p) => kartezyenBilesen(S, sistemde(S, p), bilesen(p));
  return { alan: { tanim: t, F, tekSatir, latex }, hatalar };
}

// ---------- Türevler (kartezyende, 5 noktalı merkezi fark) ----------

/** ∂g/∂x_i, 5 noktalı merkezi fark. Hatası h⁴ mertebesinde. */
function kt(g: (p: V3) => number, p: V3, i: number, h: number): number {
  const q = [...p] as V3;
  const al = (d: number) => {
    q[i] = p[i] + d;
    return g(q);
  };
  return (-al(2 * h) + 8 * al(h) - 8 * al(-h) + al(-2 * h)) / (12 * h);
}

/** ∂²g/∂x_i², 5 noktalı. */
function kt2(g: (p: V3) => number, p: V3, i: number, h: number): number {
  const q = [...p] as V3;
  const al = (d: number) => {
    q[i] = p[i] + d;
    return g(q);
  };
  return (-al(2 * h) + 16 * al(h) - 30 * g(p) + 16 * al(-h) - al(-2 * h)) / (12 * h * h);
}

export interface NoktaSonuc {
  /** Değer ya da türevler bu noktada tanımsız ya da güvenilmez (sonsuz, süreksiz). */
  tekil: boolean;
  /** Tekil ise neden (Türkçe, tek cümle). */
  neden?: string;
  /** Skaler: f(P). */
  deger?: number;
  /** Vektör: F(P), kartezyen bileşen. */
  vektor?: V3;
  /** Skaler: ∇f (kartezyen bileşen) ve ∇²f. */
  grad?: V3;
  lap?: number;
  /** Vektör: ∇·F ve ∇×F (kartezyen bileşen). */
  div?: number;
  curl?: V3;
}

const sonlu = (...a: number[]) => a.every(Number.isFinite);

/** İki adım boyuyla hesaplanan iki sonuç birbirini tutuyor mu? Tutmuyorsa türev orada güvenilmez. */
const tutarli = (a: number, b: number, olcek: number, tol: number) => Math.abs(a - b) <= tol * (olcek + Math.abs(a) + 1e-12);

/** P'de değer ve türevler. Kartezyende hesaplanır; istenen sistemde göstermek için `sistemdeYaz`. */
export function noktada(alan: Alan, p: V3): NoktaSonuc {
  const h = 1e-3 * Math.max(1, Math.hypot(...p));
  if (alan.f) {
    const f = alan.f;
    const deger = f(p);
    if (!Number.isFinite(deger)) return { tekil: true, neden: 'f burada sonsuz ya da tanımsız.' };
    const g1 = [0, 1, 2].map((i) => kt(f, p, i, h)) as V3;
    const g2 = [0, 1, 2].map((i) => kt(f, p, i, 2 * h)) as V3;
    const l1 = [0, 1, 2].reduce((t, i) => t + kt2(f, p, i, 10 * h), 0);
    const l2 = [0, 1, 2].reduce((t, i) => t + kt2(f, p, i, 20 * h), 0);
    const olcek = Math.abs(deger) + boy(g1);
    if (!sonlu(...g1, l1) || !g1.every((v, i) => tutarli(v, g2[i], olcek, 1e-4)))
      return { tekil: true, deger, neden: 'f burada türevlenemiyor (sivri uç, süreksizlik ya da sonsuza giden bir yer var).' };
    const lap = tutarli(l1, l2, olcek / h, 1e-2) ? l1 : NaN;
    return { tekil: false, deger, grad: g1, lap };
  }
  const F = alan.F!;
  const vektor = F(p);
  if (!sonlu(...vektor)) return { tekil: true, neden: 'F burada sonsuz ya da tanımsız.' };
  // Jacobi matrisi J[k][i] = ∂F_k/∂x_i, iki adım boyuyla
  const J = (hh: number) => [0, 1, 2].map((k) => [0, 1, 2].map((i) => kt((q) => F(q)[k], p, i, hh)));
  const J1 = J(h);
  const J2 = J(2 * h);
  const olcek = boy(vektor) + Math.max(...J1.flat().map(Math.abs));
  if (!sonlu(...J1.flat()) || !J1.every((sat, k) => sat.every((v, i) => tutarli(v, J2[k][i], olcek, 1e-4))))
    return { tekil: true, vektor, neden: 'F burada türevlenemiyor (eksen, merkez ya da alanın sonsuza gittiği bir yer).' };
  const div = J1[0][0] + J1[1][1] + J1[2][2];
  const curl: V3 = [J1[2][1] - J1[1][2], J1[0][2] - J1[2][0], J1[1][0] - J1[0][1]];
  return { tekil: false, vektor, div, curl };
}

/** Kartezyen bileşenli bir vektörü bir sistemin birim vektörlerinde yazar (P'de). */
export const sistemdeYaz = (S: Sistem, p: V3, v: V3): V3 => bilesenler(S, sistemde(S, p), v);

/** Sistemin açıları P'de tanımsız mı (eksen ya da merkez)? O zaman bileşenler keyfi bir yöne göre yazılır. */
export function sistemTekil(S: Sistem, p: V3): boolean {
  if (S === 'kartezyen') return false;
  const s = Math.hypot(p[0], p[1]);
  return s < 1e-6;
}

export interface SistemSonuc {
  /** Vektörde F'nin, skalerde ∇f'nin o sistemdeki bileşenleri. */
  bilesen: V3;
  div?: number;
  /** curl, o sistemin bileşenleriyle. */
  curl?: V3;
  lap?: number;
  tekil: boolean;
}

/**
 * Aynı alan üç sistemde: her sistemde alan o sistemin koordinatları ve birim vektörleriyle yazılır;
 * div, curl, grad ve Laplasyen O SİSTEMİN formülüyle (ölçek çarpanlarıyla) hesaplanır.
 * Üçü aynı sonucu veriyorsa formüller tutarlı demektir. Eksenin üstünde açılı sistemler tekil.
 */
export function ucSistemde(alan: Alan, p: V3, sistemler: Sistem[] = ['kartezyen', 'silindirik', 'kuresel']): Record<Sistem, SistemSonuc> {
  const sonuc = {} as Record<Sistem, SistemSonuc>;
  for (const S of sistemler) {
    const q = sistemde(S, p);
    const tekil = sistemTekil(S, p);
    if (alan.f) {
      const f = alan.f;
      const fq = (qq: V3) => f(kartezyene(S, qq));
      sonuc[S] = { bilesen: gradyanEgri(S, fq, q), lap: laplasyenEgri(S, fq, q), tekil };
    } else {
      const F = alan.F!;
      const Fq = (qq: V3) => bilesenler(S, qq, F(kartezyene(S, qq)));
      sonuc[S] = { bilesen: Fq(q), div: diverjansEgri(S, Fq, q), curl: rotasyonelEgri(S, Fq, q), tekil };
    }
    const r = sonuc[S];
    if (![...r.bilesen, r.div ?? 0, ...(r.curl ?? []), r.lap ?? 0].every(Number.isFinite)) r.tekil = true;
  }
  return sonuc;
}

// ---------- Kutu akısı ve halka dolaşımı (sayısal integral) ----------

// 6 noktalı Gauss–Legendre: [−1, 1]'de düğümler ve ağırlıklar. 11. dereceye kadar polinomları tam integre eder.
const GL_X = [-0.932469514203152, -0.6612093864662645, -0.2386191860831969, 0.2386191860831969, 0.6612093864662645, 0.932469514203152];
const GL_W = [0.1713244923791704, 0.3607615730481386, 0.4679139345726910, 0.4679139345726910, 0.3607615730481386, 0.1713244923791704];

/** [a, b] aralığında Gauss–Legendre düğümleri ve ağırlıkları. */
const dugumler = (a: number, b: number) => GL_X.map((x, i) => [(a + b) / 2 + ((b - a) / 2) * x, ((b - a) / 2) * GL_W[i]] as const);

export interface KutuYuz {
  /** Hangi koordinat sabit (0, 1, 2) ve hangi yüz (+1 dış/üst, −1 iç/alt). */
  eksen: 0 | 1 | 2;
  isaret: 1 | -1;
  /** Yüzden dışarı çıkan akı ∬ F · n dA (içeri giriyorsa eksi). */
  aki: number;
}

export interface KutuSonuc {
  /** Kutunun koordinat aralıkları: q_i ∈ [alt_i, ust_i]. */
  alt: V3;
  ust: V3;
  yuzler: KutuYuz[];
  toplam: number;
  hacim: number;
  /** Toplam akı / hacim; kutu küçüldükçe div F(P)'ye yaklaşır. */
  oran: number;
}

/**
 * Kutu boyu `d` için o sistemde izin verilen en büyük boy: kutu eksene, merkeze ya da kutba
 * değmesin, açı aralığı yarım turu aşmasın.
 */
export function kutuSiniri(S: Sistem, p: V3, enCok = 1.6): number {
  const [a, b] = sistemde(S, p);
  if (S === 'silindirik') return Math.min(enCok, 1.9 * a, 0.95 * Math.PI * a);
  if (S === 'kuresel') {
    const sin = Math.sin(b);
    return Math.min(enCok, 1.9 * a, 1.9 * a * Math.min(b, Math.PI - b), 0.95 * Math.PI * a * sin);
  }
  return enCok;
}

/**
 * P'nin etrafında, seçili sistemin küçük kutusu: q_i ∈ q_i(P) ± (d/2)/h_i, yani her kenar yaklaşık d.
 *   kartezyen  dx dy dz · silindirik ds · s dφ · dz · küresel dr · r dθ · r sinθ dφ
 * Her yüzden çıkan akı: ∬ F · (±q̂_i) h_j h_k dq_j dq_k (Gauss–Legendre 6×6). Hacim: ∭ h1h2h3 dq.
 */
export function kutuAkisi(alan: Alan, S: Sistem, p: V3, d: number): KutuSonuc {
  const F = alan.F!;
  const q0 = sistemde(S, p);
  const h0 = olcekCarpanlari(S, q0);
  const alt = q0.map((q, i) => q - d / 2 / h0[i]) as V3;
  const ust = q0.map((q, i) => q + d / 2 / h0[i]) as V3;
  const yuzler: KutuYuz[] = [];
  for (const i of [0, 1, 2] as const) {
    const j = (i + 1) % 3;
    const k = (i + 2) % 3;
    for (const isaret of [-1, 1] as const) {
      let t = 0;
      const q: V3 = [0, 0, 0];
      q[i] = isaret > 0 ? ust[i] : alt[i];
      for (const [qj, wj] of dugumler(alt[j], ust[j]))
        for (const [qk, wk] of dugumler(alt[k], ust[k])) {
          q[j] = qj;
          q[k] = qk;
          const h = olcekCarpanlari(S, q);
          const n = birimVektorler(S, q)[i];
          t += wj * wk * nokta(F(kartezyene(S, q)), n) * h[j] * h[k];
        }
      yuzler.push({ eksen: i, isaret, aki: isaret * t });
    }
  }
  let hacim = 0;
  for (const [a, wa] of dugumler(alt[0], ust[0]))
    for (const [b, wb] of dugumler(alt[1], ust[1]))
      for (const [c, wc] of dugumler(alt[2], ust[2])) {
        const h = olcekCarpanlari(S, [a, b, c]);
        hacim += wa * wb * wc * h[0] * h[1] * h[2];
      }
  const toplam = yuzler.reduce((t, y) => t + y.aki, 0);
  return { alt, ust, yuzler, toplam, hacim, oran: toplam / hacim };
}

/** Kutu boyu dEnCok'tan küçülerek (geometrik) akı/hacim serisi: yakınsamayı göstermek için. */
export function kutuSerisi(alan: Alan, S: Sistem, p: V3, dEnCok: number, n = 10): { d: number; oran: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const d = dEnCok * 0.62 ** i;
    return { d, oran: kutuAkisi(alan, S, p, d).oran };
  });
}

/** n'ye dik iki birim vektör e1, e2 (e1 × e2 = n): halka bu düzlemde, n'ye göre sağ el yönünde dolaşılır. */
export function dikEksenler(n: V3): [V3, V3] {
  const u = n.map((x) => x / boy(n)) as V3;
  const yardim: V3 = Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const capraz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const e1 = capraz(yardim, u);
  const l = boy(e1);
  const e1n = e1.map((x) => x / l) as V3;
  return [e1n, capraz(u, e1n)];
}

export interface HalkaSonuc {
  /** ∮ F · dℓ */
  dolasim: number;
  /** π ρ² */
  alan: number;
  /** dolaşım / alan; halka küçüldükçe (∇×F) · n'ye yaklaşır. */
  oran: number;
}

/**
 * P merkezli, n'ye dik, ρ yarıçaplı halkada dolaşım. Halka kapalı ve düzgün olduğu için yamuk kuralı
 * burada çok hızlı yakınsar (periyodik integrand). n'ye göre sağ el yönünde (saat yönünün tersi) dolaşılır.
 */
export function halkaDolasimi(alan: Alan, p: V3, n: V3, rho: number, N = 96): HalkaSonuc {
  const F = alan.F!;
  const [e1, e2] = dikEksenler(n);
  let t = 0;
  for (let i = 0; i < N; i++) {
    const a = (2 * Math.PI * i) / N;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const R: V3 = [p[0] + rho * (c * e1[0] + s * e2[0]), p[1] + rho * (c * e1[1] + s * e2[1]), p[2] + rho * (c * e1[2] + s * e2[2])];
    const dl: V3 = [rho * (-s * e1[0] + c * e2[0]), rho * (-s * e1[1] + c * e2[1]), rho * (-s * e1[2] + c * e2[2])];
    t += nokta(F(R), dl);
  }
  const dolasim = (t * 2 * Math.PI) / N;
  const A = Math.PI * rho * rho;
  return { dolasim, alan: A, oran: dolasim / A };
}

export function halkaSerisi(alan: Alan, p: V3, n: V3, rhoEnCok: number, adet = 10): { d: number; oran: number }[] {
  return Array.from({ length: adet }, (_, i) => {
    const rho = rhoEnCok * 0.62 ** i;
    return { d: 2 * rho, oran: halkaDolasimi(alan, p, n, rho).oran };
  });
}

// ---------- Izgara örnekleri (çizim ve parçacıklar için) ----------

/** [−L, L]³ küpünde n×n×n eşit aralıklı noktalar; indeks i + n(j + n k). */
export interface Izgara {
  n: number;
  L: number;
  /** Nokta aralığı. */
  adim: number;
}

export const izgaraNoktasi = (iz: Izgara, i: number, j: number, k: number): V3 => [-iz.L + i * iz.adim, -iz.L + j * iz.adim, -iz.L + k * iz.adim];

export function izgaraKur(L: number, n: number): Izgara {
  return { n, L, adim: (2 * L) / (n - 1) };
}

/** Skaler alanı ızgarada örnekler (tanımsız yerler NaN). */
export function skalerOrnekle(f: (p: V3) => number, iz: Izgara): Float32Array {
  const { n } = iz;
  const d = new Float32Array(n * n * n);
  for (let k = 0; k < n; k++)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const v = f(izgaraNoktasi(iz, i, j, k));
        d[i + n * (j + n * k)] = Number.isFinite(v) ? v : NaN;
      }
  return d;
}

export interface VektorIzgara extends Izgara {
  /** F, 3 bileşen yan yana (tanımsız yerde 0 ve gecersiz = 1). */
  F: Float32Array;
  gecersiz: Uint8Array;
  /** Izgara farklarıyla diverjans (parçacıkların doğup kaybolduğu yerler için; kaba). */
  div: Float32Array;
  /** Sonlu |F| değerlerinin medyanı: hızları ve ok boylarını ölçeklemek için. */
  tipik: number;
  enBuyuk: number;
}

export function vektorOrnekle(F: (p: V3) => V3, iz: Izgara): VektorIzgara {
  const { n, adim } = iz;
  const N = n * n * n;
  const d = new Float32Array(3 * N);
  const gecersiz = new Uint8Array(N);
  const boylar: number[] = [];
  for (let k = 0; k < n; k++)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const m = i + n * (j + n * k);
        const v = F(izgaraNoktasi(iz, i, j, k));
        if (sonlu(...v) && boy(v) < 1e12) {
          d[3 * m] = v[0];
          d[3 * m + 1] = v[1];
          d[3 * m + 2] = v[2];
          boylar.push(boy(v));
        } else gecersiz[m] = 1;
      }
  const div = new Float32Array(N);
  const al = (i: number, j: number, k: number, c: number) => d[3 * (i + n * (j + n * k)) + c];
  for (let k = 1; k < n - 1; k++)
    for (let j = 1; j < n - 1; j++)
      for (let i = 1; i < n - 1; i++) {
        const m = i + n * (j + n * k);
        div[m] =
          (al(i + 1, j, k, 0) - al(i - 1, j, k, 0) + al(i, j + 1, k, 1) - al(i, j - 1, k, 1) + al(i, j, k + 1, 2) - al(i, j, k - 1, 2)) /
          (2 * adim);
        if (!Number.isFinite(div[m])) div[m] = 0;
      }
  boylar.sort((a, b) => a - b);
  const pozitif = boylar.filter((b) => b > 1e-12);
  const tipik = pozitif.length ? pozitif[Math.floor(pozitif.length / 2)] : 1;
  const enBuyuk = boylar.length ? boylar[boylar.length - 1] : 0;
  return { ...iz, F: d, gecersiz, div, tipik, enBuyuk };
}

/** Izgaradan üç doğrusal (trilinear) ara değerle F(p); küpün dışında null. */
export function izgaradanF(iz: VektorIzgara, p: ArrayLike<number>, cikis: number[] = [0, 0, 0]): number[] | null {
  const { n, L, adim, F } = iz;
  const u = (p[0] + L) / adim;
  const v = (p[1] + L) / adim;
  const w = (p[2] + L) / adim;
  if (!(u >= 0 && v >= 0 && w >= 0 && u <= n - 1 && v <= n - 1 && w <= n - 1)) return null;
  const i = Math.min(n - 2, Math.floor(u));
  const j = Math.min(n - 2, Math.floor(v));
  const k = Math.min(n - 2, Math.floor(w));
  const a = u - i;
  const b = v - j;
  const c = w - k;
  for (let bil = 0; bil < 3; bil++) {
    const al = (di: number, dj: number, dk: number) => F[3 * (i + di + n * (j + dj + n * (k + dk))) + bil];
    const x00 = al(0, 0, 0) * (1 - a) + al(1, 0, 0) * a;
    const x10 = al(0, 1, 0) * (1 - a) + al(1, 1, 0) * a;
    const x01 = al(0, 0, 1) * (1 - a) + al(1, 0, 1) * a;
    const x11 = al(0, 1, 1) * (1 - a) + al(1, 1, 1) * a;
    cikis[bil] = (x00 * (1 - b) + x10 * b) * (1 - c) + (x01 * (1 - b) + x11 * b) * c;
  }
  return cikis;
}

/** Izgarada en yakın noktanın diverjansı. */
export function izgaradanDiv(iz: VektorIzgara, p: ArrayLike<number>): number {
  const { n, L, adim } = iz;
  const i = Math.round((p[0] + L) / adim);
  const j = Math.round((p[1] + L) / adim);
  const k = Math.round((p[2] + L) / adim);
  if (i < 0 || j < 0 || k < 0 || i >= n || j >= n || k >= n) return 0;
  return iz.div[i + n * (j + n * k)];
}

/** Sıralı olmayan değerlerin q'inci yüzdeliği (q ∈ [0, 1]); NaN'lar atlanır. */
export function yuzdelik(degerler: ArrayLike<number>, qs: number[]): number[] {
  const a = Array.from(degerler).filter(Number.isFinite).sort((x, y) => x - y);
  if (!a.length) return qs.map(() => 0);
  return qs.map((q) => a[Math.min(a.length - 1, Math.max(0, Math.round(q * (a.length - 1))))]);
}

// ---------- Sistem değiştirme: alan aynı kalır, bileşenler yeni sistemde yazılır ----------

/**
 * Birim vektörlerin iç çarpımları: GECIS[A][B][i][j] = ê_B,i · ê_A,j (ifade olarak).
 * Yeni bileşen F_B,i = Σ_j (ê_B,i · ê_A,j) F_A,j. Tablo üç çift için elle yazıldı; ters yön devriği.
 */
const GECIS_TEMEL: Record<string, string[][]> = {
  'kartezyen>silindirik': [
    ['cos(phi)', 'sin(phi)', '0'],
    ['-sin(phi)', 'cos(phi)', '0'],
    ['0', '0', '1'],
  ],
  'kartezyen>kuresel': [
    ['sin(theta)*cos(phi)', 'sin(theta)*sin(phi)', 'cos(theta)'],
    ['cos(theta)*cos(phi)', 'cos(theta)*sin(phi)', '-sin(theta)'],
    ['-sin(phi)', 'cos(phi)', '0'],
  ],
  'silindirik>kuresel': [
    ['sin(theta)', '0', 'cos(theta)'],
    ['cos(theta)', '0', '-sin(theta)'],
    ['0', '1', '0'],
  ],
};

function gecisMatrisi(A: Sistem, B: Sistem): string[][] {
  if (A === B) return [['1', '0', '0'], ['0', '1', '0'], ['0', '0', '1']];
  const ileri = GECIS_TEMEL[`${A}>${B}`];
  if (ileri) return ileri;
  const geri = GECIS_TEMEL[`${B}>${A}`];
  return geri[0].map((_, i) => geri.map((satir) => satir[i]));
}

/** Tek satır vektörü ([a, b, c]) en dış virgüllerinden böler; olmuyorsa null. */
function tekSatirBol(ifade: string): string[] | null {
  const s = ifade.trim();
  if (!s.startsWith('[') || !s.endsWith(']')) return null;
  const ic = s.slice(1, -1);
  const parcalar: string[] = [];
  let derinlik = 0;
  let bas = 0;
  for (let i = 0; i < ic.length; i++) {
    const c = ic[i];
    if (c === '(' || c === '[') derinlik++;
    else if (c === ')' || c === ']') derinlik--;
    else if (c === ',' && derinlik === 0) {
      parcalar.push(ic.slice(bas, i).trim());
      bas = i + 1;
    }
  }
  parcalar.push(ic.slice(bas).trim());
  if (parcalar.length === 2) parcalar.push('0');
  return parcalar.length === 3 ? parcalar : null;
}

/** Eksenlerden uzak, rastgele görünen sabit deneme noktaları (sadeleştirme kontrolü için). */
const DENEME_NOKTALARI: V3[] = [
  [0.71, -0.43, 0.37],
  [-1.13, 0.52, -0.84],
  [0.38, 1.27, 0.61],
  [-0.66, -0.91, 1.09],
  [1.42, 0.27, -0.33],
  [0.21, -1.36, -1.18],
];

/** İfadenin deneme noktalarındaki değerleri; derlenmiyor ya da sayı vermiyorsa null. */
function degerler(ifade: string): number[] | null {
  try {
    const d = derle(ifade, { degiskenler: DEGISKENLER, esler: ESLER });
    return DENEME_NOKTALARI.map((p) => {
      const v = d.hesapla(koordinatDegerleri(p));
      return typeof v === 'number' ? v : NaN;
    });
  } catch {
    return null;
  }
}

/** a ve b deneme noktalarında aynı mı? (Tanımsız noktalar atlanır, en az 3 nokta ister.) */
function ayni(a: number[], b: number[]): boolean {
  let n = 0;
  for (let i = 0; i < a.length; i++) {
    if (!Number.isFinite(a[i]) || !Number.isFinite(b[i])) continue;
    if (Math.abs(a[i] - b[i]) > 1e-9 * (1 + Math.abs(b[i]))) return false;
    n++;
  }
  return n >= 3;
}

const parantez = (f: string) => (/^[\w.]+$/.test(f) ? f : `(${f})`);

/**
 * Bir vektör alanını başka bir sistemin bileşenleriyle yazar; alanın kendisi değişmez.
 * Skalerde ve aynı sistemde sadece sistem adı değişir. Sonuç bileşenleri, deneme noktalarında
 * 0, ±1, bir koordinat ya da eski bileşenlerden birine eşitse o sade haliyle yazılır.
 * İfadeler derlenmiyorsa (yazım hatası) dönüştürülemez: null döner.
 */
export function sistemDegistir(t: AlanTanim, yeni: Sistem): AlanTanim | null {
  if (t.mod === 'skaler' || t.sistem === yeni) return { ...t, sistem: yeni, ifadeler: [...t.ifadeler] };
  const bos = (x: string | undefined) => (x ?? '').trim() || '0';
  let eski = [0, 1, 2].map((i) => bos(t.ifadeler[i]));
  if (bos(t.ifadeler[1]) === '0' && bos(t.ifadeler[2]) === '0' && eski[0].startsWith('[')) {
    const bolunmus = tekSatirBol(eski[0]);
    if (!bolunmus) return null;
    eski = bolunmus.map((x) => x || '0');
  }
  if (eski.some((f) => degerler(f) === null)) return null;

  const M = gecisMatrisi(t.sistem, yeni);
  const adaylar = ['0', '1', '-1', 'x', 'y', 'z', 's', 'r', '-x', '-y', '-z', '-s', '-r', ...eski, ...eski.map((f) => `-${parantez(f)}`)];
  const adayDegerleri = adaylar.map((a) => [a, degerler(a)] as const);

  const ifadeler = M.map((satir) => {
    const terimler: string[] = [];
    satir.forEach((c, j) => {
      const f = eski[j];
      if (c === '0' || f === '0') return;
      terimler.push(c === '1' ? f : f === '1' ? c : `${c}*${parantez(f)}`);
    });
    if (!terimler.length) return '0';
    const ham = terimler.join(' + ').replace(/\+ -/g, '- ');
    if (terimler.length === 1 && !satir.some((c) => c !== '0' && c !== '1')) return ham;
    const hd = degerler(ham);
    if (!hd) return ham;
    for (const [a, ad] of adayDegerleri) if (ad && ayni(hd, ad)) return a;
    return ham;
  });
  return { mod: 'vektor', sistem: yeni, ifadeler };
}

// ---------- Hazır örnekler ----------

export interface Ornek {
  id: string;
  ad: string;
  tanim: AlanTanim;
}

/** Başlangıç için hazır alanlar. Seçince kutulara yazılır, sonra istediğin gibi değiştirebilirsin. */
export const ORNEKLER: Ornek[] = [
  { id: 'nokta-yuk', ad: 'Nokta yük r̂/r²', tanim: { mod: 'vektor', sistem: 'kuresel', ifadeler: ['1/r^2', '0', '0'] } },
  { id: 'duz-tel', ad: 'Düz tel φ̂/s', tanim: { mod: 'vektor', sistem: 'silindirik', ifadeler: ['0', '1/s', '0'] } },
  { id: 'donen', ad: 'Dönen alan (−y, x, 0)', tanim: { mod: 'vektor', sistem: 'kartezyen', ifadeler: ['-y', 'x', '0'] } },
  { id: 'sabit', ad: 'Sabit alan ẑ', tanim: { mod: 'vektor', sistem: 'kartezyen', ifadeler: ['0', '0', '1'] } },
  { id: 'konum', ad: 'Konum vektörü r⃗', tanim: { mod: 'vektor', sistem: 'kuresel', ifadeler: ['r', '0', '0'] } },
  { id: 'gradyan', ad: 'Gradyan alanı ∇(xyz)', tanim: { mod: 'vektor', sistem: 'kartezyen', ifadeler: ['y z', 'x z', 'x y'] } },
  { id: 'bir-bolu-r', ad: 'Skaler 1/r', tanim: { mod: 'skaler', sistem: 'kuresel', ifadeler: ['1/r'] } },
  { id: 'eyer', ad: 'Skaler x² + y² − z²', tanim: { mod: 'skaler', sistem: 'kartezyen', ifadeler: ['x^2 + y^2 - z^2'] } },
  { id: 'dalga', ad: 'Skaler sin x cos y', tanim: { mod: 'skaler', sistem: 'kartezyen', ifadeler: ['sin(x) cos(y)'] } },
  { id: 'gauss', ad: 'Skaler Gauss tepesi', tanim: { mod: 'skaler', sistem: 'kuresel', ifadeler: ['exp(-r^2)'] } },
];
