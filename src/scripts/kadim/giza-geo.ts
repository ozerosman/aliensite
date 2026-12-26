// GİZA sayfasının saf hesap katmanı (Three.js'siz, testli). Sayfadaki her sayı buradan gelir.
// Güneş uruk-geo.ts'in modelidir. Sayıların hangisi kaynaktan, hangisi benim seçimim: her sabitin yanında yazıyor.
import { gunesUfuk, type Cag } from './uruk-geo.ts';

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
export const G = 9.80665;

// ——— Yer ve yapı (Hufu: Dash/AERA; diğerleri ikinci elden, Lehner 1997 tabloları) ———
export const GIZA = {
  /** Hufu'nun yaklaşık konumu (metre doğruluğu iddia edilmez). */
  hufu: { enlem: 29.97917, boylam: 31.13417 },
  hafre: { enlem: 29.97611, boylam: 31.13083 },
  menkaure: { enlem: 29.9725, boylam: 31.12833 },
  sfenks: { enlem: 29.97556, boylam: 31.1375 },
} as const;

export interface Piramit {
  ad: string;
  taban: number; // m (kenar)
  tabanIki?: number; // m (Menkaure'de ikinci taban değeri)
  yukseklik: number; // m, ilk yükseklik
  bugun?: number; // m, bugünkü yükseklik
  egim: number; // derece
  kaynak: 'bulgu' | 'ikinciEl';
}
export const PIRAMITLER: Record<'hufu' | 'hafre' | 'menkaure', Piramit> = {
  hufu: { ad: 'Hufu', taban: 230.33, yukseklik: 146.6, bugun: 138.5, egim: 51 + 50 / 60 + 40 / 3600, kaynak: 'bulgu' },
  hafre: { ad: 'Hafre', taban: 215.25, yukseklik: 143.5, egim: 53 + 10 / 60, kaynak: 'ikinciEl' },
  menkaure: { ad: 'Menkaure', taban: 104.6, tabanIki: 102.2, yukseklik: 65, egim: 51 + 20 / 60 + 25 / 3600, kaynak: 'ikinciEl' },
};

/** Kare tabanlı piramit hacmi: B² H / 3. */
export const piramitHacmi = (taban: number, yukseklik: number) => (taban * taban * yukseklik) / 3;
export const HUFU_HACMI = piramitHacmi(PIRAMITLER.hufu.taban, PIRAMITLER.hufu.yukseklik);

// ——— Taşı çekmek ———
/** Kaynaktan: Fall vd. 2014 (PRL 112, 175502): doğru miktarda su, çekme kuvvetini yaklaşık yarıya indirir. Kuru değerini ben seçtim (temsilî). */
export const SURTUNME = { kuru: 0.5, islak: 0.25 } as const;
/** Kişi başı sürekli çekme kuvveti (N): temsilî, ben seçtim. Kaynakta bir değer okumadım. */
export const KISI_GUCU = 300;
/** Taşın ortalama kütlesi (kg): kaynaklarda ≈2,5 ton ortalama anılır; sahnede temsilî ve kaydırılabilir. */
export const TAS_KUTLE = 2500;
export const HIZ_YURUYUS = 0.5; // m/s, temsilî

export const egimAcisi = (n: number) => Math.atan(1 / n); // eğim 1:n → radyan

/** Taşı düz eğimli bir yüzeyde yukarı hareket ettiren en küçük çekme kuvveti (N), halat yüzeye paralel. */
export function cekmeKuvveti(kutle: number, egimRad: number, mu: number) {
  return kutle * G * (Math.sin(egimRad) + mu * Math.cos(egimRad));
}
/** Gereken kişi sayısı (yukarı yuvarlanır). */
export const kisiSayisi = (kuvvet: number, kisiGucuN: number) => Math.ceil(kuvvet / kisiGucuN - 1e-9);

export type Hareket = 'yukari' | 'duruyor' | 'kayiyor';
/** Taşın yaptığı hareket ve eğim boyunca ivme (yukarı +). Çekme kuvveti `cekme` (N). */
export function tasHareketi(kutle: number, egimRad: number, mu: number, cekme: number): { durum: Hareket; ivme: number } {
  const yukariGerek = kutle * G * (Math.sin(egimRad) + mu * Math.cos(egimRad));
  if (cekme >= yukariGerek - 1e-9) return { durum: 'yukari', ivme: (cekme - yukariGerek) / kutle };
  const kaymaGuc = kutle * G * (Math.sin(egimRad) - mu * Math.cos(egimRad)); // sürtünmenin tutamadığı kısım
  if (kaymaGuc > cekme) return { durum: 'kayiyor', ivme: -(kaymaGuc - cekme) / kutle };
  return { durum: 'duruyor', ivme: 0 };
}
/** Eğim, sürtünme açısını aşarsa (tan θ > μ) taş çekilmese de kayar. */
export const kendiliginden = (egimRad: number, mu: number) => Math.tan(egimRad) > mu;

// ——— Rampalar ———
/** Düz rampa: 1:n eğimli, w genişlikli, H yüksekliğe: üçgen prizma, V = ½ w n H². */
export const duzRampaHacmi = (H: number, n: number, w: number) => 0.5 * w * n * H * H;
export const duzRampaUzunlugu = (H: number, n: number) => n * H;

/**
 * Piramidin yüzüne yaslanan, dolanan rampa (kendi geometrik hesabım, ilk yaklaşım):
 * rampa yüzün üstünde, dik dış duvarlı w genişliğinde bir seki; z yüksekliğinde dolgu kesiti
 *   A(z) = w z − z² / (2 tan α)  (z ≤ z0 = w tan α),   A = w² tan α / 2  (z ≥ z0)
 * Hacim = n ∫ A dz (rampa yolu uzunluğu ds = n dz). Köşe dönüşleri ve üstteki daralma hesaba katılmadı.
 */
export function dolananRampaHacmi(H: number, n: number, w: number, alfaDeg: number) {
  const t = Math.tan(alfaDeg * RAD);
  const z0 = w * t;
  const Ainf = (w * w * t) / 2;
  if (H <= z0) return n * ((w * H * H) / 2 - (H * H * H) / (6 * t));
  return n * ((w * z0 * z0) / 2 - (z0 * z0 * z0) / (6 * t) + Ainf * (H - z0));
}

export type RampaTur = 'duz' | 'dolanan' | 'ic' | 'hatnub';
export interface RampaSecenegi {
  id: RampaTur;
  ad: string;
  /** Eğim 1:n (n büyükse yatık). Hatnub için kaynak "yüzde 20 ya da fazlası" der: n = 5. */
  n: number;
  etiket: 'bulgu' | 'yorum' | 'spekulasyon';
  not: string;
}
export const HATNUB_EGIM_YUZDE = 20;
export const RAMPALAR: RampaSecenegi[] = [
  { id: 'duz', ad: 'Düz rampa', n: 10, etiket: 'yorum', not: 'Tek yüze dik gelen uzun rampa. Eğimi ben seçtim.' },
  { id: 'dolanan', ad: 'Dolanan rampa', n: 10, etiket: 'yorum', not: 'Yapının yüzünde dört yüzü dolanan seki. Hacmi kendi geometrik hesabım.' },
  { id: 'ic', ad: 'İç rampa (Houdin–Brier)', n: 10, etiket: 'spekulasyon', not: 'Yapının içinde bırakılmış geçit; dışarıdan dolgu gerekmiyor. Eğimi bilmiyorum, aynı seçtim.' },
  { id: 'hatnub', ad: 'Hatnub tipi dik rampa', n: 100 / HATNUB_EGIM_YUZDE, etiket: 'yorum', not: 'Hatnub\'da bulundu (bulgu); Hufu\'da kullanıldığı yorum. Eğim "yüzde 20 ya da fazlası" (Gourdon).' },
];

export interface RampaSonuc {
  tur: RampaTur;
  n: number;
  uzunluk: number; // m, tepeye giden yol
  hacim: number; // m³ dış dolgu
  oran: number; // piramit hacmine oran
  kuvvet: number; // N
  kisi: number;
}
export interface RampaGirdi { kutle: number; mu: number; kisiGucu: number; H: number; w: number; alfaDeg: number; taban: number; n?: Partial<Record<RampaTur, number>>; }

export function rampaSonuclari(g: RampaGirdi): RampaSonuc[] {
  const V = piramitHacmi(g.taban, g.H);
  return RAMPALAR.map((r) => {
    const n = g.n?.[r.id] ?? r.n;
    const th = egimAcisi(n);
    const kuvvet = cekmeKuvveti(g.kutle, th, g.mu);
    let hacim = 0;
    if (r.id === 'duz' || r.id === 'hatnub') hacim = duzRampaHacmi(g.H, n, g.w);
    else if (r.id === 'dolanan') hacim = dolananRampaHacmi(g.H, n, g.w, g.alfaDeg);
    return { tur: r.id, n, uzunluk: n * g.H, hacim, oran: hacim / V, kuvvet, kisi: kisiSayisi(kuvvet, g.kisiGucu) };
  });
}

// ——— Tempo ———
/** Kaynaktan: yaklaşık 2,3 milyon blok (Büyük Piramit). */
export const BLOK_SAYISI = 2_300_000;
/** Herodot II.124: yaklaşık 20 yıl (Herodot'un aktardığı); Merer'in günlüğü Hufu'nun 26.–27. yılında Tura taşı taşıyor (Tallet 2017). */
export const YIL_VARSAYILAN = 20;
export function tempo(blok: number, yil: number, gunlukSaat: number) {
  const dakika = yil * 365 * gunlukSaat * 60;
  const dkBasina = dakika / blok;
  return { dkBasina, gunlukBlok: blok / (yil * 365), saatlikBlok: 60 / dkBasina };
}

// ——— Kuzeyi bulmak: gölge ucu ———
export interface Nokta { e: number; k: number } // doğu, kuzey (m); çubuğun dibinden
/** Dikili çubuğun (boy h, m) gölge ucu: çubuğun dibine göre doğu ve kuzey (m). Güneş ufkun üstündeyse; değilse null. */
export function golgeUcu(cag: Cag, d: number, saat: number, enlem: number, h: number): Nokta | null {
  const u = gunesUfuk(cag, d, saat, enlem);
  if (u.yuk <= 0.5) return null;
  const L = h / Math.tan(u.yuk * RAD);
  return { e: -L * Math.sin(u.yon * RAD), k: -L * Math.cos(u.yon * RAD) };
}
/** Noktalara en küçük kareler doğrusu: doğrunun doğu–batıdan sapması (yay dakikası; saat yönünün tersi +), RMS artık (m). */
export function dogruUydur(p: Nokta[]): { sapmaDk: number; artik: number; egim: number } | null {
  if (p.length < 2) return null;
  const n = p.length;
  const me = p.reduce((a, b) => a + b.e, 0) / n;
  const mk = p.reduce((a, b) => a + b.k, 0) / n;
  let see = 0, sek = 0, skk = 0;
  for (const q of p) { see += (q.e - me) ** 2; sek += (q.e - me) * (q.k - mk); skk += (q.k - mk) ** 2; }
  // asal eksen yönü (e,k düzleminde): ana bileşen
  const th = 0.5 * Math.atan2(2 * sek, see - skk); // doğrunun doğudan açısı
  const c = Math.cos(th), s = Math.sin(th);
  let art = 0;
  for (const q of p) { const dd = -(q.e - me) * s + (q.k - mk) * c; art += dd * dd; }
  let aci = th * DEG; // −90..90
  if (aci > 90) aci -= 180;
  if (aci < -90) aci += 180;
  return { sapmaDk: aci * 60, artik: Math.sqrt(art / n), egim: Math.tan(th) };
}
/** Doğu–batı doğrusunun gerçek kuzeye dik olduğunu varsayarak çıkan kuzey sapması = doğrunun sapması. */

/** Küçük, tohumlu rastgele (testli ve yinelenebilir): kazık koyarken el hatası için. */
export function rastgele(tohum: number) {
  let s = tohum >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
/** Box–Muller. */
export function normal(r: () => number) { const u = Math.max(1e-12, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

/** Hufu'nun kenarlarının gerçek kuzeyden sapması (yay dakikası, saat yönünün tersi). Kaynak: Dash; Lehner–Goodman 1984 yeniden çözümlemesi: ortalama ≈ −3′36″. */
export const HUFU_SAPMA_DK = 3.6;

// ——— Taşkın: bugünkü yükseklik verisinde bu seviyenin altında kalan ve Nil'e bağlı alan ———
/** h: satır satır yükseklik (m), gen×yuk. Tohum pikselden başlayıp h < seviye olan komşulara yayılan alan (4 komşu). Döner: işaret dizisi + hücre sayısı. */
export function tasmaAlani(h: Float32Array | number[], gen: number, yuk: number, tohum: [number, number], seviye: number) {
  const isaret = new Uint8Array(gen * yuk);
  let say = 0;
  const yigin: number[] = [];
  const al = tohum[1] * gen + tohum[0];
  // tohum bir gürültü pikseli olabilir: seviyenin altında değilse en yakın uygun komşuyu ara
  let bas = al;
  if (!(h[bas] < seviye)) {
    let bulundu = -1;
    for (let r = 1; r <= 6 && bulundu < 0; r++) {
      for (let dy = -r; dy <= r && bulundu < 0; dy++) for (let dx = -r; dx <= r; dx++) {
        const x = tohum[0] + dx, y = tohum[1] + dy;
        if (x < 0 || y < 0 || x >= gen || y >= yuk) continue;
        if (h[y * gen + x] < seviye) { bulundu = y * gen + x; break; }
      }
    }
    if (bulundu < 0) return { isaret, say: 0 };
    bas = bulundu;
  }
  yigin.push(bas); isaret[bas] = 1;
  while (yigin.length) {
    const i = yigin.pop()!;
    say++;
    const x = i % gen, y = (i / gen) | 0;
    const kom = [x > 0 ? i - 1 : -1, x < gen - 1 ? i + 1 : -1, y > 0 ? i - gen : -1, y < yuk - 1 ? i + gen : -1];
    for (const j of kom) if (j >= 0 && !isaret[j] && h[j] < seviye) { isaret[j] = 1; yigin.push(j); }
  }
  return { isaret, say };
}
/** Su kenarından bir noktaya (px) en yakın uzaklık (m); alan boşsa Infinity. */
export function enYakinSu(isaret: Uint8Array, gen: number, yuk: number, px: [number, number], mx: number, my: number, adim = 2) {
  let en = Infinity, ex = -1, ey = -1;
  for (let y = 0; y < yuk; y += adim) for (let x = 0; x < gen; x += adim) {
    if (!isaret[y * gen + x]) continue;
    const d = Math.hypot((x - px[0]) * mx, (y - px[1]) * my);
    if (d < en) { en = d; ex = x; ey = y; }
  }
  return { uzaklik: en, x: ex, y: ey };
}

/** Terrarium PNG piksel(R,G,B) → yükseklik (m). */
export const terrarium = (r: number, g: number, b: number) => r * 256 + g + b / 256 - 32768;
/** Yerel metre: (boylam, enlem) → Hufu'ya göre doğu, kuzey (m). */
export function yerelMetre(enlem: number, boylam: number, ref = GIZA.hufu) {
  const k = Math.cos(ref.enlem * RAD);
  return { e: (boylam - ref.boylam) * 111320 * k, k: (enlem - ref.enlem) * 110950 };
}

/** Su alanı içinde iki hücre arasında en kısa yol (8 komşu, gerçek metre ağırlığı). Döner: hücre indeksleri (baştan sona), uzunluk (m); bağlı değilse null. */
export function suYolu(isaret: Uint8Array, gen: number, yuk: number, bas: [number, number], son: [number, number], mx: number, my: number) {
  const a = bas[1] * gen + bas[0], b = son[1] * gen + son[0];
  if (!isaret[a] || !isaret[b]) return null;
  const uz = new Float64Array(gen * yuk).fill(Infinity); // float32 yuvarlaması aynı uzaklığı tekrar "daha iyi" gösterir ve yığını şişirir
  const ata = new Int32Array(gen * yuk).fill(-1);
  const kapali = new Uint8Array(gen * yuk);
  // ikili yığın yerine küçük bir öncelik kuyruğu (Dijkstra)
  const yigin: [number, number][] = [[0, a]];
  uz[a] = 0;
  const it = (i: number) => { const h = yigin; h.push([uz[i], i]); let k = h.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (h[p][0] <= h[k][0]) break; [h[p], h[k]] = [h[k], h[p]]; k = p; } };
  const al = () => { const h = yigin; const t = h[0]; const son = h.pop()!; if (h.length) { h[0] = son; let k = 0; for (;;) { let m = k; const l = 2 * k + 1, r = l + 1; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === k) break; [h[m], h[k]] = [h[k], h[m]]; k = m; } } return t; };
  const dxy = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (yigin.length) {
    const [d, i] = al();
    if (kapali[i] || d > uz[i]) continue;
    kapali[i] = 1;
    if (i === b) break;
    const x = i % gen, y = (i / gen) | 0;
    for (const [dx, dy] of dxy) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= gen || ny >= yuk) continue;
      const j = ny * gen + nx;
      if (!isaret[j]) continue;
      const nd = d + Math.hypot(dx * mx, dy * my);
      if (nd < uz[j]) { uz[j] = nd; ata[j] = i; it(j); }
    }
  }
  if (!isFinite(uz[b])) return null;
  const yol: number[] = [];
  for (let i = b; i !== -1; i = ata[i]) yol.push(i);
  return { yol: yol.reverse(), uzunluk: uz[b] };
}
