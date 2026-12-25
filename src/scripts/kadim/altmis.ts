// 60 TABANI HESABI (v0.30, Kadim Dünya: Sümer). DOM'a dokunmaz; ayrıştırma, yazma, toplama, çarpma, kesir açılımı,
// çivi işareti düzeni ve YBC 7289 sayıları burada, testli. Her şey BigInt ile tam: kayan noktalı sayı yalnız ekranda yazıya çevirirken.
//
// Gösterim: "1;24,51,10" = 1 + 24/60 + 51/60² + 10/60³ (noktalı virgül tam kısım ile kesri ayırır, virgül basamakları).
// Eski Babil yazısında ne sıfır ne virgül var: 1 ile 60 aynı yazılır. Bu dosya ikisini ayırır, aracın ekranı belirsizliği gösterir.

export interface Alt {
  /** Basamaklar, en değerliden başlayarak (her biri 0–59). */
  d: number[];
  /** Son kaç basamağın kesir olduğu. */
  k: number;
}

const T = 60n;

/** Baştaki sıfırları ve kesirdeki sondaki sıfırları atar; en az bir tam basamak kalır. */
export function sadelestir(a: Alt): Alt {
  const d = a.d.slice();
  let k = a.k;
  while (k > 0 && d.length > 0 && d[d.length - 1] === 0) {
    d.pop();
    k--;
  }
  while (d.length - k > 1 && d[0] === 0) d.shift();
  while (d.length - k < 1) d.unshift(0);
  return { d, k };
}

/** Tam değer: pay / 60^k (BigInt). */
export function payOlarak(a: Alt): bigint {
  let n = 0n;
  for (const x of a.d) n = n * T + BigInt(x);
  return n;
}

export function paydan(n: bigint, k: number): Alt {
  const d: number[] = [];
  let m = n;
  if (m === 0n) d.push(0);
  while (m > 0n) {
    d.unshift(Number(m % T));
    m /= T;
  }
  while (d.length < k + 1) d.unshift(0);
  return sadelestir({ d, k });
}

export const tamsayidan = (n: bigint | number): Alt => paydan(BigInt(n), 0);

/** Yaklaşık ondalık değer (yalnız gösterim için). */
export function deger(a: Alt): number {
  let s = 0;
  for (let i = 0; i < a.d.length; i++) s += a.d[i] * Math.pow(60, a.d.length - 1 - i - a.k);
  return s;
}

/** "1;24,51,10" ya da "1,24,51" ya da "0;7,30" ya da "3661" (ondalık tam sayı). Geçersizse null. */
export function ayristir(s: string): Alt | null {
  const t = s.trim().replace(/\s+/g, '');
  if (!t) return null;
  if (/^\d+$/.test(t) && !t.includes(',')) return tamsayidan(BigInt(t));
  const m = /^([0-9]+(?:,[0-9]+)*)?(?:;([0-9]+(?:,[0-9]+)*)?)?$/.exec(t);
  if (!m || (m[1] === undefined && m[2] === undefined)) return null;
  const tam = m[1] ? m[1].split(',').map(Number) : [0];
  const kes = m[2] ? m[2].split(',').map(Number) : [];
  const hepsi = [...tam, ...kes];
  if (hepsi.some((x) => !Number.isInteger(x) || x < 0 || x > 59)) return null;
  return sadelestir({ d: hepsi, k: kes.length });
}

/** "1;24,51,10". Kesri yoksa "61" yerine "1,1" yazar (Babil gösterimi). */
export function yaz(a: Alt): string {
  const s = sadelestir(a);
  const tam = s.d.slice(0, s.d.length - s.k).join(',');
  const kes = s.d.slice(s.d.length - s.k).join(',');
  return s.k > 0 ? `${tam};${kes}` : tam;
}

/** İki sayıyı aynı kesir uzunluğuna getirir (pay, pay, k). */
function hizala(a: Alt, b: Alt): [bigint, bigint, number] {
  const k = Math.max(a.k, b.k);
  const pa = payOlarak(a) * T ** BigInt(k - a.k);
  const pb = payOlarak(b) * T ** BigInt(k - b.k);
  return [pa, pb, k];
}

export const topla = (a: Alt, b: Alt): Alt => {
  const [pa, pb, k] = hizala(a, b);
  return paydan(pa + pb, k);
};

export const carp = (a: Alt, b: Alt): Alt => paydan(payOlarak(a) * payOlarak(b), a.k + b.k);

export const esitMi = (a: Alt, b: Alt) => {
  const [pa, pb] = hizala(a, b);
  return pa === pb;
};

// ---------- Adım adım (aracın "elde" gösterimi) ----------

export interface ToplamSutunu {
  /** Sütunun değeri: en sağdaki kesir basamağı için -k, birler basamağı için 0, altmışlar için 1. */
  basamak: number;
  a: number;
  b: number;
  /** Bu sütuna gelen elde (0 ya da 1). */
  geleneElde: number;
  /** a + b + gelen elde, 60'a bölünmeden. */
  toplam: number;
  /** Sütuna yazılan basamak (toplam mod 60). */
  yazilan: number;
  /** Bir üst sütuna giden elde. */
  giden: number;
}

export function toplaAdim(a: Alt, b: Alt): { sutunlar: ToplamSutunu[]; sonuc: Alt } {
  const k = Math.max(a.k, b.k);
  const tamA = a.d.length - a.k;
  const tamB = b.d.length - b.k;
  const tam = Math.max(tamA, tamB);
  const sutunlar: ToplamSutunu[] = [];
  let elde = 0;
  for (let p = -k; p < tam; p++) {
    const ai = a.d.length - 1 - (p + a.k);
    const bi = b.d.length - 1 - (p + b.k);
    const x = ai >= 0 && ai < a.d.length && p + a.k >= 0 ? a.d[ai] : 0;
    const y = bi >= 0 && bi < b.d.length && p + b.k >= 0 ? b.d[bi] : 0;
    const toplam = x + y + elde;
    const yazilan = toplam % 60;
    const giden = Math.floor(toplam / 60);
    sutunlar.push({ basamak: p, a: x, b: y, geleneElde: elde, toplam, yazilan, giden });
    elde = giden;
  }
  const d = sutunlar.map((s) => s.yazilan);
  if (elde > 0) d.push(elde);
  return { sutunlar, sonuc: sadelestir({ d: d.reverse(), k }) };
}

export interface KismiCarpim {
  /** Çarpanın bu basamağı (0–59). */
  carpanBasamagi: number;
  /** Çarpanın bu basamağının değeri: 0 birler, 1 altmışlar, -1 ilk kesir basamağı … */
  basamak: number;
  /** a × carpanBasamagi × 60^basamak, tam değer. */
  sonuc: Alt;
}

/** Çarpma: çarpanın her basamağı için bir kısmi çarpım; sonunda hepsi toplanır. Okul çarpmasının 60 tabanındaki hali. */
export function carpAdim(a: Alt, b: Alt): { kismi: KismiCarpim[]; sonuc: Alt } {
  const kismi: KismiCarpim[] = [];
  for (let i = 0; i < b.d.length; i++) {
    const basamak = b.d.length - 1 - i - b.k;
    const c = b.d[i];
    if (c === 0) continue;
    const pay = payOlarak(a) * BigInt(c);
    const kes = a.k - basamak; // 60^basamak ile çarpmak kesir uzunluğunu azaltır
    const sonuc = kes >= 0 ? paydan(pay, kes) : paydan(pay * T ** BigInt(-kes), 0);
    kismi.push({ carpanBasamagi: c, basamak, sonuc });
  }
  return { kismi, sonuc: carp(a, b) };
}

// ---------- Kesir açılımı: 1/n 60 tabanında ne olur ----------

export interface KesirAcilimi {
  alt: Alt;
  /** Bölme bitti mi (kalan sıfıra düştü)? */
  sonlu: boolean;
  /** Sonsuzsa tekrar eden basamak sayısı (periyot); sonluysa 0. */
  periyot: number;
  /** Tekrarın kaçıncı kesir basamağından başladığı (0'dan); sonluysa -1. */
  baslangic: number;
}

/** pay/payda'nın 60 tabanındaki açılımı: sonluysa tamamı, değilse tam `enCok` kesir basamağı. Periyot ayrıca bulunur. */
export function kesirAc(pay: bigint, payda: bigint, enCok = 12): KesirAcilimi {
  if (payda <= 0n) throw new Error('payda pozitif olmalı');
  const tam = pay / payda;
  let kalan = pay % payda;
  const basamaklar: number[] = [];
  while (kalan !== 0n && basamaklar.length < enCok) {
    kalan *= T;
    basamaklar.push(Number(kalan / payda));
    kalan %= payda;
  }
  const d = [...paydan(tam, 0).d, ...basamaklar];
  const alt = sadelestir({ d, k: basamaklar.length });
  // Sonlu mu, değilse tekrar nerede başlıyor: kalanların dizisinde ilk yinelenme (en çok payda adımda bulunur).
  let r = pay % payda;
  const goruldu = new Map<bigint, number>();
  let n = 0;
  while (r !== 0n && !goruldu.has(r)) {
    goruldu.set(r, n++);
    r = (r * T) % payda;
  }
  if (r === 0n) return { alt, sonlu: true, periyot: 0, baslangic: -1 };
  const b = goruldu.get(r)!;
  return { alt, sonlu: false, periyot: n - b, baslangic: b };
}

function asalCarpanlar(n: bigint): Map<bigint, number> {
  const m = new Map<bigint, number>();
  let x = n;
  for (let p = 2n; p * p <= x; p += p === 2n ? 1n : 2n) {
    while (x % p === 0n) {
      m.set(p, (m.get(p) ?? 0) + 1);
      x /= p;
    }
  }
  if (x > 1n) m.set(x, (m.get(x) ?? 0) + 1);
  return m;
}

/** 1/n, verilen tabanda sonlu mu? (n'in her asal çarpanı tabanı bölmeli.) */
export function sonluMu(n: number, taban: 10 | 60): boolean {
  if (n < 1 || !Number.isInteger(n)) return false;
  const izinli = taban === 10 ? [2n, 5n] : [2n, 3n, 5n];
  for (const p of asalCarpanlar(BigInt(n)).keys()) if (!izinli.includes(p)) return false;
  return true;
}

/** "Düzgün sayı" (regular): yalnız 2, 3, 5 çarpanları olan; Babil'in karşıllık tablolarındaki sayılar. */
export const duzgunMu = (n: number) => sonluMu(n, 60);

export function bolenSayisi(n: number): number {
  let s = 0;
  for (let i = 1; i <= n; i++) if (n % i === 0) s++;
  return s;
}

// ---------- Çivi işaretleri (şematik, Eski Babil düzeni) ----------

export interface Isaret {
  /** Köşe çivisi (on) sayısı, 0–5. */
  on: number;
  /** Dik çivi (bir) satırları; her sayı o satırdaki çivi sayısı. Boş dizi: bu basamakta bir yok. */
  satirlar: number[];
}

const BIR_DUZENI: number[][] = [[], [1], [2], [3], [2, 2], [3, 2], [3, 3], [4, 3], [4, 4], [3, 3, 3]];

/** n çiviyi (0–9) satırlara dizen düzen: 4 → [2,2], 7 → [4,3], 9 → [3,3,3]. Köşe çivileri de 1–5 için aynı düzeni kullanır. */
export function satirDuzeni(n: number): number[] {
  if (!Number.isInteger(n) || n < 0 || n > 9) throw new Error('n 0–9 olmalı');
  return BIR_DUZENI[n];
}

/** Bir basamağın (0–59) işaret düzeni. 0, işaretsiz boşluktur: Eski Babil'de yer tutucu yoktu. */
export function isaretDuzeni(basamak: number): Isaret {
  if (!Number.isInteger(basamak) || basamak < 0 || basamak > 59) throw new Error('basamak 0–59 olmalı');
  return { on: Math.floor(basamak / 10), satirlar: satirDuzeni(basamak % 10) };
}

/** Bir basamağı oluşturan çivi sayısı (dik + köşe). */
export const civiSayisi = (basamak: number) => {
  const i = isaretDuzeni(basamak);
  return i.on + i.satirlar.reduce((a, b) => a + b, 0);
};

/**
 * Büyüklük belirsizliği: Eski Babil yazısı "1,24,51,10"u 60'ın kuvvetiyle çarpılmış hâlinden ayırmaz.
 * Aynı yazının makul okumalarını döndürür (60^-1 … 60^2).
 */
export function buyuklukAdaylari(a: Alt, alt = -1, ust = 2): { us: number; deger: number; yazi: string }[] {
  const out: { us: number; deger: number; yazi: string }[] = [];
  const hepsi = a.d.slice();
  for (let us = alt; us <= ust; us++) {
    const k = a.k - us; // 60^us ile çarpmak kesir uzunluğunu us kadar azaltır
    const v = k >= 0 ? sadelestir({ d: hepsi, k }) : sadelestir({ d: [...hepsi, ...Array(-k).fill(0)], k: 0 });
    out.push({ us, deger: deger(v), yazi: yaz(v) });
  }
  return out;
}

// ---------- √2 ve YBC 7289 ----------

/** √(pay/payda)'nın 60 tabanındaki ilk `hane` kesir basamağı (aşağı kırpılmış), tam. */
export function karekokAlt(pay: bigint, payda: bigint, hane: number): Alt {
  const olcek = T ** BigInt(2 * hane);
  const x = tamKarekok((pay * olcek) / payda);
  return paydan(x, hane);
}

function tamKarekok(n: bigint): bigint {
  if (n < 2n) return n;
  // Başlangıç tahmini kesin büyük: 2^(bit uzunluğunun yarısı + 1). Newton aşağı iner ve ilk artışta durur.
  let x = 1n << BigInt((n.toString(2).length >> 1) + 1);
  for (;;) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}

/** Alt'ı `hane` kesir basamağında aşağı keser ve yuvarlar. */
export function kes(a: Alt, hane: number): { kesilmis: Alt; yuvarlanmis: Alt } {
  if (a.k <= hane) return { kesilmis: a, yuvarlanmis: a };
  const bol = T ** BigInt(a.k - hane);
  const pay = payOlarak(a);
  const kesilmis = pay / bol;
  const arta = pay % bol;
  const yuvar = arta * 2n >= bol ? kesilmis + 1n : kesilmis;
  return { kesilmis: paydan(kesilmis, hane), yuvarlanmis: paydan(yuvar, hane) };
}

/** Tablet üzerindeki üç sayı (Yale Babylonian Collection, YBC 7289, Eski Babil dönemi). */
export const YBC = {
  kenar: ayristir('30')!,
  oran: ayristir('1;24,51,10')!,
  kosegen: ayristir('42;25,35')!,
};

export interface YbcOzeti {
  oranDeger: number;
  karekok2: number;
  mutlakFark: number;
  goreliFark: number;
  /** 60^-3 / 2: üç kesirli basamağa yuvarlamanın en büyük hatası. */
  yuvarlamaSiniri: number;
  /** √2'nin üç basamağa yuvarlanmışı tabletteki sayıyla aynı mı? */
  yuvarlamayaEsit: boolean;
  kosegenDeger: number;
  kosegenGercek: number;
  kosegenGoreliFark: number;
  /** Tabletteki oranla kenarı çarpınca köşegen çıkıyor mu? (tam hesap) */
  kosegenTutarli: boolean;
}

export function ybcOzeti(): YbcOzeti {
  const oranDeger = deger(YBC.oran);
  const karekok2 = Math.SQRT2;
  const kok2 = karekokAlt(2n, 1n, 3);
  const k = deger(YBC.kosegen);
  const g = 30 * Math.SQRT2;
  return {
    oranDeger,
    karekok2,
    mutlakFark: oranDeger - karekok2,
    goreliFark: (oranDeger - karekok2) / karekok2,
    yuvarlamaSiniri: 1 / 216000 / 2,
    yuvarlamayaEsit: esitMi(kok2, YBC.oran),
    kosegenDeger: k,
    kosegenGercek: g,
    kosegenGoreliFark: (k - g) / g,
    kosegenTutarli: esitMi(carp(YBC.kenar, YBC.oran), YBC.kosegen),
  };
}

// ---------- Babil yöntemi: x → (x + 2/x) / 2, tam kesirle ----------

export interface BabilAdimi {
  adim: number;
  pay: bigint;
  payda: bigint;
  /** 60 tabanında ilk 6 kesir basamağı (kırpılmış). */
  alt: Alt;
  /** Ondalık değer ve √2'ye uzaklık (gösterim için). */
  deger: number;
  hata: number;
}

export function babilYontemi(baslangicPay = 3n, baslangicPayda = 2n, adimSayisi = 4): BabilAdimi[] {
  const out: BabilAdimi[] = [];
  let p = baslangicPay;
  let q = baslangicPayda;
  for (let i = 0; i <= adimSayisi; i++) {
    const a = kesirAc(p, q, 6).alt;
    const v = Number(p) / Number(q);
    out.push({ adim: i, pay: p, payda: q, alt: a, deger: v, hata: v - Math.SQRT2 });
    // x = p/q → (x + 2/x)/2 = (p² + 2q²) / (2pq)
    const yp = p * p + 2n * q * q;
    const yq = 2n * p * q;
    const g = ebob(yp, yq);
    p = yp / g;
    q = yq / g;
  }
  return out;
}

function ebob(a: bigint, b: bigint): bigint {
  while (b) [a, b] = [b, a % b];
  return a;
}

// ---------- Ondalık girdi ve 10 tabanı açılımı ----------

/** "3661", "1.41421", "0.125" gibi ondalık yazıyı 60 tabanına çevirir (en çok `hane` kesir basamağı). tam=false: açılım kırpıldı. */
export function ondaliktan(s: string, hane = 6): { alt: Alt; tam: boolean } | null {
  const t = s.trim().replace(',', '.');
  const m = /^(\d+)(?:\.(\d+))?$/.exec(t);
  if (!m) return null;
  const kes = m[2] ?? '';
  const pay = BigInt(m[1] + kes);
  const payda = 10n ** BigInt(kes.length);
  const ac = kesirAc(pay, payda, hane);
  // Tam mı: daha çok basamak istesek aynı sayı mı çıkar?
  const genis = kesirAc(pay, payda, hane + 80);
  return { alt: ac.alt, tam: esitMi(ac.alt, genis.alt) };
}

/** 1/n'nin 10 tabanındaki ilk `enCok` basamağı ve tekrarı. */
export function onluAcilim(n: number, enCok = 12): { basamaklar: number[]; sonlu: boolean; periyot: number; baslangic: number } {
  if (!Number.isInteger(n) || n < 1) throw new Error('n pozitif tam sayı olmalı');
  const N = BigInt(n);
  let r = 1n % N;
  const basamaklar: number[] = [];
  let x = r;
  while (x !== 0n && basamaklar.length < enCok) {
    x *= 10n;
    basamaklar.push(Number(x / N));
    x %= N;
  }
  const goruldu = new Map<bigint, number>();
  let i = 0;
  while (r !== 0n && !goruldu.has(r)) {
    goruldu.set(r, i++);
    r = (r * 10n) % N;
  }
  if (r === 0n) return { basamaklar, sonlu: true, periyot: 0, baslangic: -1 };
  const b = goruldu.get(r)!;
  return { basamaklar, sonlu: false, periyot: i - b, baslangic: b };
}

/** n'nin asal çarpanları (küçükten büyüğe, tekrarıyla): 60 → [2,2,3,5]. */
export function carpanlar(n: number): number[] {
  const out: number[] = [];
  let x = n;
  for (let p = 2; p * p <= x; p++) while (x % p === 0) (out.push(p), (x /= p));
  if (x > 1) out.push(x);
  return out;
}
