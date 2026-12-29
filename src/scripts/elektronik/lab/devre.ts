// LABORATUVAR DEVRESİ (v0.38.0): tahtadaki parçalar ve teller → çözücünün anlayacağı devre.
// Burada DOM yok. Akış: Masa (parça + tel + alet ayarları) → kur() → Devre + tanılar → osiloskopCoz() → eğriler.
import { Benzetim, VT, analiz, type BenzetimDurum, type Devre, type Eleman, type Tani } from './cozucu.ts';
import { seritId, ayir, gecerli, type Boy } from './kart.ts';
import { cipBul } from '../led-fizik.ts';
import * as O from './olcu.ts';
import { bacakHarf, ucBacakli, yariIletken } from './yari-iletken.ts';

// ------------------------------------------------------------------ veri modeli
import { cokBacakli, rafEleman } from './raf-durum.ts';
import { salinimPeriyodu } from './canli.ts';
export type Uc = { d: string } | { j: string };
export type ParcaTur = 'R' | 'C' | 'CE' | 'L' | 'LED' | 'D' | 'BTN' | 'POT' | 'PIL' | 'Q' | 'M' | 'LDR' | 'NTC' | 'SW' | 'Z' | 'MOT' | 'BZ' | 'ROL' | 'NE';
export interface Parca {
  id: string; tur: ParcaTur;
  /** Direnç Ω, kondansatör F, bobin H, pil V, potansiyometre toplam Ω. */
  deger: number;
  /** Delik anahtarları. İki bacaklı parçada [a, b]; LED/diyot/elektrolitik/pilde [anot/+, katot/−]; potansiyometrede [1, orta, 3]; transistörde [E, B, C], MOSFET'te [S, G, D]; sürgülü anahtarda [1, ortak, 2]. */
  bacak: string[];
  /** LED için çip kimliği (led-fizik.ts), diyot için '1N4148' | '1N4007', transistör ve MOSFET için parça adı; düğmede 'kal' (kilitli) | 'nk' (normalde kapalı), yoksa basmalı. */
  renk?: string;
  /** Potansiyometre, LDR (ışık) ve NTC (sıcaklık) kaydırıcısı 0…1; düğme basılı mı; LED yanık mı (kalıcı açık devre). */
  poz?: number; basili?: boolean; yanik?: boolean;
}
export interface Tel { id: string; a: Uc; b: Uc; renk: string }
export type Sekil = 'sin' | 'kare' | 'ucgen';
export interface Uretec { acik: boolean; sekil: Sekil; f: number; vpp: number; ofset: number }
export interface Kaynak { acik: boolean; v: number; ilim: number }
export interface Kanal { acik: boolean; vdiv: number; ac: boolean; konum: number }
export interface Osk {
  ch1: Kanal; ch2: Kanal; tdiv: number;
  tetikKaynak: 'ch1' | 'ch2'; tetikSeviye: number; kenar: 'yuk' | 'in';
  mod: 'yt' | 'xy'; math: boolean;
  /** Tetik anının ekrandaki yeri: soldan kaçıncı bölme (yoksa 2) */
  tp?: number;
}
export type MultimetreKip = 'V' | 'A' | 'ohm' | 'bip';
export interface Multimetre { kip: MultimetreKip; kirmizi: string | null; siyah: string | null; sigortaAtik: boolean }
export interface Masa { s: 1; parcalar: Parca[]; teller: Tel[]; uretec: Uretec; kaynak: Kaynak; osk: Osk; mm?: Multimetre; /** Tahtanın boyu; yoksa yarım */ boy?: Boy }
/** Düğmenin iki ucu şu an birleşik mi */
export const dugmeKapali = (p: Parca) => (p.renk === 'nk' ? !p.basili : !!p.basili);

export const JAKLAR = ['gen+', 'gen-', 'ps+', 'ps-', 'ch1', 'ch2', 'gnd'] as const;

export const varsayilanMultimetre = (): Multimetre => ({ kip: 'V', kirmizi: null, siyah: null, sigortaAtik: false });
export const varsayilanAletler = (): Pick<Masa, 'uretec' | 'kaynak' | 'osk'> => ({
  uretec: { acik: true, sekil: 'kare', f: 100, vpp: 2, ofset: 2 },
  kaynak: { acik: false, v: 5, ilim: 0.1 },
  osk: {
    ch1: { acik: true, vdiv: 1, ac: false, konum: 2 }, ch2: { acik: true, vdiv: 1, ac: false, konum: 2 },
    tdiv: 100e-6, tetikKaynak: 'ch1', tetikSeviye: 2, kenar: 'yuk', mod: 'yt', math: true,
  },
});
export const bosMasa = (): Masa => ({ s: 1, parcalar: [], teller: [], ...varsayilanAletler(), mm: varsayilanMultimetre() });

// ------------------------------------------------------------------ dalga biçimleri
export function dalga(sekil: Sekil, f: number, vpp: number, ofset: number): (t: number) => number {
  const a = vpp / 2;
  if (sekil === 'sin') return (t) => ofset + a * Math.sin(2 * Math.PI * f * t);
  if (sekil === 'kare') return (t) => ofset + (((t * f) % 1) < 0.5 ? a : -a);
  return (t) => { const x = (t * f) % 1; return ofset + a * (x < 0.5 ? 4 * x - 1 : 3 - 4 * x); };
}
/** Karedalganın bir sonraki kenarı (t'den kesin sonra). */
export const kareKenar = (f: number) => (t: number) => (Math.floor(t * f * 2 + 1e-6) + 1) / (2 * f);

// ------------------------------------------------------------------ değer yazma / okuma (mühendislik gösterimi)
const ON: Record<string, number> = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };
/** "4,7n", "33k", "100 µF", "2.2" gibi yazıyı sayıya çevirir. Başaramazsa null. */
export function degerOku(s: string): number | null {
  const m = /^\s*([0-9]+(?:[.,][0-9]+)?)\s*([pnuµmkKMG]?)\s*(?:[FHΩΩohmVvAaFf]*)\s*$/.exec(s.replace('Ω', 'Ω'));
  if (!m) return null;
  const x = Number(m[1].replace(',', '.')) * (m[2] ? ON[m[2]] : 1);
  return Number.isFinite(x) && x > 0 ? x : null;
}
export function degerYaz(x: number, birim = ''): string {
  const k = ['p', 'n', 'µ', 'm', '', 'k', 'M', 'G'];
  if (x === 0) return `0 ${birim}`;
  const e = Math.max(-4, Math.min(3, Math.floor(Math.log10(Math.abs(x)) / 3 + 1e-9)));
  const y = x / Math.pow(10, 3 * e);
  const s = (Math.round(y * 100) / 100).toString().replace('.', ',');
  return `${s} ${k[e + 4]}${birim}`;
}
/** Seramik kondansatör kodu: 4,7 nF → 472 (iki anlamlı hane + çarpan, pF). */
export function seramikKod(c: number): string {
  const pf = c * 1e12;
  if (pf < 10) return String(Math.round(pf));
  const e = Math.floor(Math.log10(pf)) - 1;
  const m = Math.round(pf / Math.pow(10, e));
  return `${m}${e}`;
}

// ------------------------------------------------------------------ devre kurma
export const DIYOT: Record<string, { is: number; n: number }> = {
  '1N4148': { is: 2.52e-9, n: 1.752 },
  '1N4007': { is: 7.03e-9, n: 1.808 },
};
export const ledParam = (renk: string) => {
  const vf20 = cipBul(renk).vf, n = 2, rs = 5;
  const vd20 = vf20 - rs * 0.02;
  return { is: 0.02 / Math.exp(vd20 / (n * VT)), n, rs };
};

export interface Kurulum {
  devre: Devre;
  tani: Tani[];
  /** Delik ya da jak → çözücü düğümü (0 = toprak); tahtada hiç kullanılmayan şerit için undefined. */
  dugum: (u: string) => number | undefined;
  /** Parça kimliği → çözücü elemanlarının indeksleri. */
  parcaEl: Map<string, number[]>;
  /** Kaynak elemanlarının indeksleri. */
  uretecEl: number; kaynakEl: number;
  prob: { ch1: number; ch2: number; gnd: number };
  /** Multimetre aktifse (V: 10 MΩ, A: 0,1 Ω şönt) düğümleri ve eleman indeksi. */
  mm: { kirmizi: number; siyah: number; el: number } | null;
  topraksiz: boolean;
  /** Kullanılan düğümler: düğüm → şerit kimlikleri (bantları boyamak için). */
  ag: Map<number, { seritler: Set<string>; adlar: Set<string> }>;
}

class Birlik {
  p = new Map<string, string>();
  bul(x: string): string { let r = x; while ((this.p.get(r) ?? r) !== r) r = this.p.get(r)!; if (!this.p.has(x)) this.p.set(x, x); let y = x; while (y !== r) { const n = this.p.get(y)!; this.p.set(y, r); y = n; } return r; }
  birles(a: string, b: string) { const ra = this.bul(a), rb = this.bul(b); if (ra !== rb) this.p.set(ra, rb); }
}
const adUc = (u: Uc) => ('d' in u ? 's:' + seritId(u.d) : 'j:' + u.j);

export function kur(m: Masa): Kurulum {
  const tani: Tani[] = [];
  const B = new Birlik();
  const jakBagli = new Set<string>();
  for (const t of m.teller) {
    B.birles(adUc(t.a), adUc(t.b));
    for (const u of [t.a, t.b]) if ('j' in u) jakBagli.add(u.j);
  }
  const bacakAd = (d: string) => 's:' + seritId(d);

  // düğüm numaraları: önce toprak adayı
  const bagli = (j: string) => jakBagli.has(j);
  let topraksiz = false;
  let zeminAd: string | null = null;
  const adaylar: [string, string][] = [['gnd', 'Osiloskop probunun toprağı'], ['gen-', 'Üretecin eksi ucu'], ['ps-', 'Kaynağın eksi ucu']];
  for (const [j, ad] of adaylar) {
    if (bagli(j) && (j !== 'gen-' || m.uretec.acik) && (j !== 'ps-' || m.kaynak.acik)) { zeminAd = B.bul('j:' + j); if (j !== 'gnd') tani.push({ tur: 'uyari', metin: `Prob toprağı bağlı değil; ${ad.toLowerCase()} referans alındı.` }); break; }
    void ad;
  }
  const pil = m.parcalar.find((p) => p.tur === 'PIL');
  if (!zeminAd && pil) { zeminAd = B.bul(bacakAd(pil.bacak[1])); tani.push({ tur: 'bilgi', metin: 'Referans olarak pilin eksi ucu alındı.' }); }
  if (!zeminAd && m.parcalar.length) {
    // en çok parça bacağı olan şerit
    const say = new Map<string, number>();
    for (const p of m.parcalar) for (const b of p.bacak) { const r = B.bul(bacakAd(b)); say.set(r, (say.get(r) ?? 0) + 1); }
    let eb = 0; for (const [r, k] of say) if (k > eb) { eb = k; zeminAd = r; }
    topraksiz = true;
    tani.push({ tur: 'uyari', metin: 'Devrede toprak yok: hiçbir kaynağın eksi ucu ya da prob toprağı tahtaya bağlı değil. En kalabalık düğüm referans alındı.' });
  }
  const no = new Map<string, number>();
  if (zeminAd) no.set(zeminAd, 0);
  let n = 1;
  const dn = (ad: string): number => {
    const r = B.bul(ad);
    if (!no.has(r)) no.set(r, n++);
    return no.get(r)!;
  };
  if (!zeminAd) n = 1;

  const el: Eleman[] = [];
  const parcaEl = new Map<string, number[]>();
  const koy = (e: Eleman, id?: string) => { el.push(e); if (id) { const l = parcaEl.get(id) ?? []; l.push(el.length - 1); parcaEl.set(id, l); } };
  const ag = new Map<number, { seritler: Set<string>; adlar: Set<string> }>();
  const nota = (dugum: number, serit: string | null, ad?: string) => { let g = ag.get(dugum); if (!g) ag.set(dugum, (g = { seritler: new Set(), adlar: new Set() })); if (serit) g.seritler.add(serit); if (ad) g.adlar.add(ad); };

  for (const p of m.parcalar) {
    const b = p.bacak.map((x) => dn(bacakAd(x)));
    p.bacak.forEach((x, i) => nota(b[i], seritId(x)));
    const ad = adP(p);
    if (b.length >= 2 && b[0] === b[1] && !ucBacakli(p.tur) && !cokBacakli(p.tur)) tani.push({ tur: 'uyari', metin: `${ad}: iki bacağı da aynı düğümde; bu parça devreye hiçbir şey katmıyor.` });
    switch (p.tur) {
      case 'R': koy({ t: 'R', a: b[0], b: b[1], r: p.deger }, p.id); break;
      case 'C': case 'CE': koy({ t: 'C', a: b[0], b: b[1], c: p.deger }, p.id); break;
      case 'L': koy({ t: 'L', a: b[0], b: b[1], l: p.deger, rs: 0.3 }, p.id); break;
      case 'LED': if (!p.yanik) koy({ t: 'D', a: b[0], b: b[1], ...ledParam(p.renk ?? 'kirmizi') }, p.id); break;
      case 'D': koy({ t: 'D', a: b[0], b: b[1], ...(DIYOT[p.renk ?? '1N4148'] ?? DIYOT['1N4148']) }, p.id); break;
      case 'BTN': koy({ t: 'S', a: b[0], b: b[1], kapali: dugmeKapali(p) }, p.id); break;
      case 'SW': koy({ t: 'S', a: b[0], b: b[1], kapali: !p.poz }, p.id); koy({ t: 'S', a: b[1], b: b[2], kapali: !!p.poz }, p.id); break;
      case 'POT': {
        const x = Math.min(1, Math.max(0, p.poz ?? 0.5));
        koy({ t: 'R', a: b[0], b: b[1], r: Math.max(p.deger * x, 1e-3) }, p.id);
        koy({ t: 'R', a: b[1], b: b[2], r: Math.max(p.deger * (1 - x), 1e-3) }, p.id);
        break;
      }
      case 'PIL': koy({ t: 'V', a: b[0], b: b[1], f: () => p.deger, rs: 1.7 }, p.id); break;
      default: for (const e of cokBacakli(p.tur) || p.tur === 'Z' || p.tur === 'MOT' || p.tur === 'BZ' ? rafEleman(p, b, () => n++, el.length) : yariIletken(p, b, () => n++)) koy(e, p.id);
    }
  }
  const mmAktif = !!(m.mm && m.mm.kirmizi && m.mm.siyah && gecerli(m.mm.kirmizi, m.boy) && gecerli(m.mm.siyah, m.boy)
    && (m.mm.kip === 'V' || (m.mm.kip === 'A' && !m.mm.sigortaAtik)));
  // açık uç tanısı: bacağı kendisinden başka hiçbir devre elemanına (parça bacağı, üreteç, kaynak, aktif multimetre) bağlı olmayan parçalar
  const say = new Map<string, number>();
  for (const p of m.parcalar) for (const x of p.bacak) { const r = B.bul(bacakAd(x)); say.set(r, (say.get(r) ?? 0) + 1); }
  for (const j of ['gen+', 'gen-', 'ps+', 'ps-']) if (bagli(j)) { const r = B.bul('j:' + j); say.set(r, (say.get(r) ?? 0) + 1); }
  if (mmAktif && m.mm) {
    for (const d of [m.mm.kirmizi!, m.mm.siyah!]) { const r = B.bul(bacakAd(d)); say.set(r, (say.get(r) ?? 0) + 1); }
  }
  for (const p of m.parcalar) {
    if (p.tur === 'POT' || p.tur === 'SW' || cokBacakli(p.tur)) continue;
    p.bacak.forEach((x, i) => { if (p.tur === 'M' && i === 1) return; if ((say.get(B.bul(bacakAd(x))) ?? 0) < 2) tani.push({ tur: 'uyari', metin: `${adP(p)}: ${p.tur === 'Q' ? bacakHarf('Q')[i] : p.tur === 'M' ? bacakHarf('M')[i] : i + 1 + '.'} bacağı (${x}) hiçbir yere bağlı değil; açık uç olduğu için bu parçadan akım geçmez.` }); });
  }
  // teller: bant renkleri için uçları kaydet
  for (const t of m.teller) for (const u of [t.a, t.b]) if ('d' in u) nota(dn(adUc(u)), seritId(u.d));

  const jakDugum = (j: string) => dn('j:' + j);
  let uretecEl = -1, kaynakEl = -1;
  if (m.uretec.acik && (bagli('gen+') || bagli('gen-'))) {
    if (!bagli('gen+') || !bagli('gen-')) tani.push({ tur: 'uyari', metin: `Üreteç: ${bagli('gen+') ? 'eksi' : 'kırmızı'} uç bağlı değil, akım yolu kapanmıyor.` });
    const u = m.uretec;
    koy({ t: 'V', a: jakDugum('gen+'), b: jakDugum('gen-'), f: dalga(u.sekil, u.f, u.vpp, u.ofset), rs: 50, kenar: u.sekil === 'kare' ? kareKenar(u.f) : undefined });
    uretecEl = el.length - 1;
    nota(jakDugum('gen+'), null, 'Vin'); nota(jakDugum('gen-'), null, 'GND');
  }
  if (m.kaynak.acik && (bagli('ps+') || bagli('ps-'))) {
    if (!bagli('ps+') || !bagli('ps-')) tani.push({ tur: 'uyari', metin: `Masa kaynağı: ${bagli('ps+') ? 'eksi' : 'artı'} uç bağlı değil.` });
    const k = m.kaynak;
    koy({ t: 'V', a: jakDugum('ps+'), b: jakDugum('ps-'), f: () => k.v, rs: 0.05, ilim: k.ilim });
    kaynakEl = el.length - 1;
  }
  // prob girişleri: ×10 prob, yani 10 MΩ (v0.38.1'de ×1/×10 anahtarı gelecek)
  const prob = { ch1: -1, ch2: -1, gnd: -1 };
  if (bagli('gnd')) prob.gnd = jakDugum('gnd'); else if (zeminAd) prob.gnd = 0;
  for (const ch of ['ch1', 'ch2'] as const) {
    if (!m.osk[ch].acik) continue;
    if (!bagli(ch)) { tani.push({ tur: 'bilgi', metin: `${ch.toUpperCase()} probu tahtaya bağlı değil; 0 V okunuyor.` }); continue; }
    prob[ch] = jakDugum(ch);
    nota(prob[ch], null, ch.toUpperCase());
    if (prob[ch] !== 0) koy({ t: 'R', a: prob[ch], b: 0, r: 10e6 });
  }
  // multimetre yükü: gerilimde 10 MΩ iç direnç, akımda (sigorta sağlamsa) 0,1 Ω şönt
  let mm: Kurulum['mm'] = null;
  if (mmAktif && m.mm) {
    const dK = dn(bacakAd(m.mm.kirmizi!));
    const dS = dn(bacakAd(m.mm.siyah!));
    let mmEl = -1;
    if (dK !== dS) {
      koy({ t: 'R', a: dK, b: dS, r: m.mm.kip === 'V' ? 10e6 : 0.1 });
      mmEl = el.length - 1;
    }
    mm = { kirmizi: dK, siyah: dS, el: mmEl };
  }
  // tanıtım: çözücünün gördüğü toprak
  const devre: Devre = { n: Math.max(n, 1), el };
  if (el.length) tani.push(...analiz(devre));
  const sorunlu = new Set<string>();
  const dugum = (u: string) => { const r = B.bul(/^[0-9]/.test(u) ? 's:' + seritId(u) : 'j:' + u); return no.get(r); };
  void ayir; void sorunlu;
  return { devre, tani, dugum, parcaEl, uretecEl, kaynakEl, prob, mm, topraksiz, ag };
}

export const adP = (p: Parca): string => `${({ R: 'R', C: 'C', CE: 'C', L: 'L', LED: 'D', D: 'D', BTN: 'SW', POT: 'RV', PIL: 'BT', Q: 'Q', M: 'Q', LDR: 'LDR', NTC: 'NTC', SW: 'SA', Z: 'D', MOT: 'M', BZ: 'BZ', ROL: 'K', NE: 'U' } as const)[p.tur]}${p.id.replace(/\D+/g, '')}`;

// ------------------------------------------------------------------ osiloskop çözümü
export interface Iz {
  t: Float64Array; ch1: Float64Array; ch2: Float64Array; math: Float64Array;
  /** Pencerenin süresi ve tetik anı (pencere başına göre). */
  sure: number; tetikSure: number | null;
  /** Elemanların akımları, eşit aralıklı 64 kare. */
  kareler: { t: number; v: Float64Array; akim: Float64Array }[];
  /** Her elemanın ileri akımı (ters yön 0 sayılır): son iki tam periyodun zaman ağırlıklı ortalaması ve tepesi. Osiloskop penceresinden bağımsız. */
  ileri: { ort: Float64Array; tepe: Float64Array };
  tani: Tani[];
  yakinsadi: boolean;
  /** Çözücünün bu çağrıda attığı toplam adım sayısı. */
  adimSayisi: number;
  /** Ölçümler. */
  olc: { vpp1: number; vpp2: number; f1: number | null; f2: number | null; faz: number | null; tau: O.TauSonuc | null; ort1: number; ort2: number; vppMath: number };
  kurulum: Kurulum;
  /** Devre kendi kendine salınıyorsa (555) periyodu, yoksa null. */
  periyot: number | null;
  /** Röle ve 555 gibi hafızalı elemanların son hâli. */
  hal: (el: number) => boolean;
}

const ENFAZLA_ADIM = 250000;

export function osiloskopCoz(m: Masa, opts: { tdiv?: number } = {}): Iz {
  const K = kur(m);
  const tani = [...K.tani];
  const tdiv = opts.tdiv ?? m.osk.tdiv;
  const pencere = 10 * tdiv;
  const bos = new Float64Array(0);
  const cikti = (extra?: Partial<Iz>): Iz => ({
    t: bos, ch1: bos, ch2: bos, math: bos, sure: pencere, tetikSure: null, kareler: [], ileri: { ort: bos, tepe: bos }, tani, yakinsadi: true, adimSayisi: 0, periyot: null, hal: () => false,
    olc: { vpp1: 0, vpp2: 0, f1: null, f2: null, faz: null, tau: null, ort1: 0, ort2: 0, vppMath: 0 }, kurulum: K, ...extra,
  });
  if (!K.devre.el.length) { tani.push({ tur: 'bilgi', metin: 'Tahtada devre yok.' }); return cikti(); }
  const uretecli = m.uretec.acik && K.uretecEl >= 0, periyot = uretecli ? null : salinimPeriyodu(K.devre);
  const S = new Benzetim(K.devre);
  S.sifirla();
  const T = uretecli ? 1 / Math.max(m.uretec.f, 0.1) : periyot ?? pencere;
  const onTetik = (m.osk.tp ?? 2) * tdiv;
  const hZarif = T / 100;
  const hKaba = T / 400;
  const hInce = pencere / 800;
  const ikiHiz = pencere < 0.5 * T;
  const kayitSure = 2.5 * T + pencere + onTetik;
  let hh = ikiHiz ? hKaba : Math.min(hInce, T / 60);
  if (kayitSure / hh > ENFAZLA_ADIM) { hh = kayitSure / ENFAZLA_ADIM; tani.push({ tur: 'bilgi', metin: 'Zaman ekseni çok geniş: örnekleme aralığı büyütüldü, hızlı değişimler seyrek görünebilir.' }); }
  // uzun pencerede ısınma da uzun: büyük kondansatör dolmadan ölçüm başlamasın
  const t0 = Math.max(Math.min(Math.max(8 * T, pencere, m.parcalar.some((p) => p.tur === 'MOT') ? 0.2 : 0), 0.2), periyot ? 2 * periyot : 0);
  let ok = S.kos(0, t0, hZarif);

  const ref = (v: Float64Array) => (K.prob.gnd >= 0 ? v[K.prob.gnd] : 0);
  const okuma = (v: Float64Array, d: number) => (d >= 0 ? v[d] - ref(v) : 0);

  // son iki tam periyodun zaman ağırlıklı ileri akım integrali (osiloskop penceresinden bağımsız)
  const nEl = K.devre.el.length;
  const ileri = { ort: new Float64Array(nEl), tepe: new Float64Array(nEl) };
  const tIleriBas = Math.max(0, kayitSure - 2 * T);
  let ileriSure = 0, onceT = 0;
  const onceAkim = Float64Array.from(S.sonAkim);
  const ileriEkle = (tRel: number, akim: Float64Array) => {
    if (tRel > tIleriBas) {
      if (onceT >= tIleriBas) {
        const dt = tRel - onceT;
        ileriSure += dt;
        for (let e = 0; e < nEl; e++) {
          const a0 = onceAkim[e] > 0 ? onceAkim[e] : 0;
          const a1 = akim[e] > 0 ? akim[e] : 0;
          ileri.ort[e] += 0.5 * (a0 + a1) * dt;
          if (a0 > ileri.tepe[e]) ileri.tepe[e] = a0;
          if (a1 > ileri.tepe[e]) ileri.tepe[e] = a1;
        }
      } else {
        const u = (tIleriBas - onceT) / (tRel - onceT);
        const dt = tRel - tIleriBas;
        ileriSure += dt;
        for (let e = 0; e < nEl; e++) {
          const mid = onceAkim[e] + (akim[e] - onceAkim[e]) * u;
          const a0 = mid > 0 ? mid : 0;
          const a1 = akim[e] > 0 ? akim[e] : 0;
          ileri.ort[e] += 0.5 * (a0 + a1) * dt;
          if (a0 > ileri.tepe[e]) ileri.tepe[e] = a0;
          if (a1 > ileri.tepe[e]) ileri.tepe[e] = a1;
        }
      }
    }
    onceT = tRel;
    onceAkim.set(akim);
  };

  // kayıt (iki hızda: kaba geçiş; tek hızda: bütün kayıt)
  const tt: number[] = [], c1: number[] = [], c2: number[] = [];
  const anlik: { t: number; v: Float64Array; akim: Float64Array }[] = [];
  const durumlar: BenzetimDurum[] = [];
  const durum0 = ikiHiz ? S.durumAl() : null;
  ok = S.kos(t0, t0 + kayitSure, hh, (t, s) => {
    const tRel = t - t0;
    tt.push(tRel); c1.push(okuma(s.v, K.prob.ch1)); c2.push(okuma(s.v, K.prob.ch2));
    ileriEkle(tRel, s.akim);
    if (ikiHiz) durumlar.push(S.durumAl());
    else anlik.push({ t: tRel, v: Float64Array.from(s.v), akim: Float64Array.from(s.akim) });
  }) && ok;
  if (ileriSure > 0) for (let e = 0; e < nEl; e++) ileri.ort[e] /= ileriSure;

  const tr = Float64Array.from(tt);
  const r1 = Float64Array.from(c1);
  const r2 = Float64Array.from(c2);

  // tetik (kaba ya da tek geçişte)
  const seviye = m.osk.tetikSeviye;
  const kenar = m.osk.kenar;
  const tetikDugum = m.osk.tetikKaynak === 'ch1' ? K.prob.ch1 : K.prob.ch2;
  const ts = m.osk.tetikKaynak === 'ch1' ? r1 : r2;
  const bas = tr.findIndex((x) => x >= onTetik);
  const g = bas >= 0 ? O.gecisler(tr, ts, seviye, kenar, Math.max(bas, 1)) : [];
  let tTetik: number | null = g.find((x) => x >= onTetik) ?? (g.length ? g[0] : null);

  // iki hız: yalnız ekranda görünen pencereyi ince adımla yeniden çöz
  let pt: ArrayLike<number> = tr, p1: ArrayLike<number> = r1, p2: ArrayLike<number> = r2;
  let pAnlik = anlik;
  if (ikiHiz && durum0) {
    // kaba tetik aralığı pencereden çok genişse tetiği daralt
    if (tTetik !== null && tr.length >= 2) {
      let k = 0;
      while (k + 1 < tr.length - 1 && tr[k + 1] < tTetik) k++;
      let tLo = tr[k], dLo = durumlar[k], vLo = ts[k], tHi = tr[k + 1];
      let zoomTur = 0;
      while (tHi - tLo > pencere * 0.25 && zoomTur++ < 10) {
        const hZoom = (tHi - tLo) / 32;
        S.durumKoy(dLo);
        const zt = [tLo], zv = [vLo], zd = [dLo];
        ok = S.kos(t0 + tLo, t0 + tHi, hZoom, (t, s) => {
          zt.push(t - t0);
          zv.push(okuma(s.v, tetikDugum));
          zd.push(S.durumAl());
        }) && ok;
        const gz = O.gecisler(zt, zv, seviye, kenar, 1);
        if (!gz.length) break;
        const tc = gz.find((x) => x >= onTetik) ?? gz[0];
        tTetik = tc;
        let j = 0;
        while (j + 1 < zt.length - 1 && zt[j + 1] < tc) j++;
        tLo = zt[j]; dLo = zd[j]; vLo = zv[j]; tHi = zt[j + 1];
      }
    }
    const marj = 0.08 * pencere;
    const basKaba = tTetik !== null ? Math.max(0, tTetik - onTetik) : 0;
    const tInceBas = tTetik !== null ? Math.max(0, basKaba - marj) : 0;
    const tInceBit = tTetik !== null ? basKaba + pencere + marj : pencere + 2 * hInce;
    // pencereden az önceki kaba andan geri sar ve geometrik köprüyle ince pencere başına gel
    let bk = -1;
    while (bk + 1 < tr.length && tr[bk + 1] <= tInceBas) bk++;
    let tCur = bk >= 0 ? tr[bk] : 0;
    S.durumKoy(bk >= 0 ? durumlar[bk] : durum0);
    while (tInceBas - tCur > 16 * hInce) {
      const kalan = tInceBas - tCur;
      const hedef = tCur + kalan * 0.5;
      const hKopru = Math.max(hInce, kalan / 32);
      ok = S.kos(t0 + tCur, t0 + hedef, hKopru) && ok;
      tCur = hedef;
    }
    if (tInceBas - tCur > 1e-15) {
      ok = S.kos(t0 + tCur, t0 + tInceBas, hInce) && ok;
      tCur = tInceBas;
    }
    const ft: number[] = [], fc1: number[] = [], fc2: number[] = [];
    const fanlik: { t: number; v: Float64Array; akim: Float64Array }[] = [];
    ok = S.kos(t0 + tCur, t0 + tInceBit, hInce, (t, s) => {
      const tRel = t - t0;
      ft.push(tRel); fc1.push(okuma(s.v, K.prob.ch1)); fc2.push(okuma(s.v, K.prob.ch2));
      fanlik.push({ t: tRel, v: Float64Array.from(s.v), akim: Float64Array.from(s.akim) });
    }) && ok;
    // tetik anını ince geçişte tazele
    if (tTetik !== null && ft.length >= 2) {
      const fts = m.osk.tetikKaynak === 'ch1' ? fc1 : fc2;
      const gf = O.gecisler(ft, fts, seviye, kenar, 1);
      if (gf.length) {
        let enYakin = gf[0];
        for (const x of gf) if (Math.abs(x - tTetik) < Math.abs(enYakin - tTetik)) enYakin = x;
        tTetik = enYakin;
      }
    }
    pt = ft; p1 = fc1; p2 = fc2; pAnlik = fanlik;
  }

  if (!ok) tani.push({ tur: 'uyari', metin: 'Çözücü bir adımda tam yakınsayamadı; eğriler yaklaşık.' });
  const baslangic = tTetik !== null ? tTetik - onTetik : 0;
  // pencereyi kes
  let i0 = 0; while (i0 < pt.length && pt[i0] < baslangic) i0++;
  let i1 = i0; while (i1 < pt.length && pt[i1] <= baslangic + pencere) i1++;
  const kes = (a: ArrayLike<number>) => Float64Array.from(Array.prototype.slice.call(a, i0, i1));
  const tw = Float64Array.from(Array.prototype.slice.call(pt, i0, i1), (x: number) => x - baslangic);
  let w1 = kes(p1), w2 = kes(p2);
  if (tTetik === null && (m.osk.ch1.acik || m.osk.ch2.acik)) tani.push({ tur: 'bilgi', metin: m.osk.tetikSeviye && ts.length ? 'Tetik seviyesi sinyali kesmiyor: ekran serbest akıyor, görüntü kayabilir.' : 'Tetik yok.' });
  const mw = new Float64Array(w1.length); for (let i = 0; i < mw.length; i++) mw[i] = w1[i] - w2[i];
  // ölçümler için bütün kayıt (en az bir periyot), zaman ağırlıklı ortalama
  const olc = {
    vpp1: O.vpp(w1), vpp2: O.vpp(w2), vppMath: O.vpp(mw), ort1: O.zamanOrtalama(tr, r1), ort2: O.zamanOrtalama(tr, r2),
    f1: O.frekans(tr, ts.length ? r1 : tr), f2: O.frekans(tr, r2),
    faz: m.uretec.sekil === 'sin' ? O.faz(tr, r1, r2) : null,
    tau: O.tau(tw, w1, w2),
  };
  if (m.osk.ch1.ac) { const o = O.zamanOrtalama(tw, w1); w1 = w1.map((x) => x - o); }
  if (m.osk.ch2.ac) { const o = O.zamanOrtalama(tw, w2); w2 = w2.map((x) => x - o); }
  // 64 kare (pencere boyunca)
  const kareler: Iz['kareler'] = [];
  if (pAnlik.length) {
    let j = 0;
    for (let k = 0; k < 64; k++) {
      const tk = baslangic + (pencere * k) / 63;
      while (j < pAnlik.length - 1 && pAnlik[j].t < tk) j++;
      kareler.push({ ...pAnlik[j], t: tk - baslangic });
    }
  }
  return cikti({ ileri, t: tw, ch1: w1, ch2: w2, math: mw, sure: pencere, tetikSure: tTetik === null ? null : onTetik, kareler, yakinsadi: ok, adimSayisi: S.adimSayisi, olc, periyot, hal: (e) => S.hal(e) });
}

// ------------------------------------------------------------------ elektrolitik ters bağlanma uyarısı
export function terslikTanisi(m: Masa, K: Kurulum, v: Float64Array): Tani[] {
  const o: Tani[] = [];
  for (const p of m.parcalar) {
    if (p.tur !== 'CE') continue;
    const a = K.dugum(p.bacak[0]), b = K.dugum(p.bacak[1]);
    if (a === undefined || b === undefined) continue;
    if (v[b] - v[a] > 0.5) o.push({ tur: 'uyari', metin: `${adP(p)} (elektrolitik) ters bağlı: eksi bacağı artı bacağından ${(v[b] - v[a]).toFixed(1).replace('.', ',')} V yüksekte. Gerçek parça ısınıp bozulur.` });
  }
  return o;
}
