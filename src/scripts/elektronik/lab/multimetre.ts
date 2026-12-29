// MULTİMETRE (v0.38.1): DC gerilim, DC akım, direnç ve süreklilik (Bip). Saf hesap; DOM yok.
//
// Her ölçüm mevcut cozucu.ts üzerinden gelir, ayrı devre formülü yazılmaz:
// - DC gerilim (V): 10 MΩ iç direnç devreye girer (devre.ts → kur), çözücü bu yükle birlikte çözer.
// - DC akım (A): 0,1 Ω şönt devreye girer; gerçek akım |I| > 0,5 A ise sigorta atar ve açık devre olur.
// - Direnç (Ω) ve süreklilik (Bip): devrede aktif kaynak/üreteç/pil varsa ölçülmez; yoksa siyah probun düğümü
//   referans (0) olacak biçimde ayrı bir Devre kurulur (böylece cozucu.ts'teki 1 µS yüzer kaçağı paralel girmez)
//   ve problar arasına 1 V / 100 Ω test kaynağı konup dcCoz çalıştırılır.
import { yariIletken } from './yari-iletken.ts';
import { Benzetim, dcCoz, type Devre, type Eleman, type Tani } from './cozucu.ts';
import { dugmeKapali, DIYOT, kur, ledParam, type Masa, type Multimetre, type MultimetreKip, type Uc } from './devre.ts';
import { gecerli, seritId } from './kart.ts';
import { salinimPeriyodu } from './canli.ts';
import { cokBacakli, rafEleman } from './raf-durum.ts';
import { muhendis } from './olcu.ts';

export const V_IC_DIRENC = 10e6; // 10 MΩ voltmetre iç direnci
export const A_SONT_DIRENC = 0.1; // 0,1 Ω ampermetre şöntü
export const SIGORTA_ESIK = 0.5; // 0,5 A sigorta akım eşiği
export const OL_ESIK = 20e6; // 20 MΩ üstü açık devre (OL)
export const SUREKLILIK_ESIK = 50; // 50 Ω altı süreklilik (Bip)
const TEST_V = 1; // 1 V direnç ölçüm test kaynağı
const TEST_RS = 100; // 100 Ω test kaynağı iç direnci

export interface MultimetreSonuc {
  kip: MultimetreKip;
  /** Ham sayısal ölçüm (V, A veya Ω). Ölçüm yoksa (prob takılı değil, OL, sigorta, enerjili) null. */
  deger: number | null;
  /** LCD ana metni (emoji yok). */
  ekran: string;
  /** LCD alt bilgi satırı (emoji yok). */
  alt: string;
  /** Çözücü / multimetre tanıları (Türkçe). */
  tani: Tani[];
  /** Açık devre (OL) mi. */
  ol: boolean;
  /** Sigorta atık mı (önceden atıktı ya da bu ölçümde attı). */
  sigortaAtik: boolean;
  /** Sigorta tam bu ölçümde mi attı. */
  yeniAtti: boolean;
  /** Süreklilik (Bip) kipi iletim algıladı mı. */
  surekli: boolean;
  /** Direnç/süreklilikte devrede aktif kaynak olduğu için ölçüm engellendi mi. */
  enerjili: boolean;
  /** Güç kaynağı akım sınırına (CC) dayandı mı. */
  kaynakCC: boolean;
  /** İki prob da geçerli deliğe takılı mı. */
  bagli: boolean;
}

const eksi = (s: string) => s.replace(/^-/, '−');
export const mmYazi = (x: number, birim: string): string => {
  const isaret = x < 0 ? '−' : '';
  return isaret + muhendis(Math.abs(x), birim, 3).replace('.', ',');
};

class Birlik {
  p = new Map<string, string>();
  bul(x: string): string {
    let r = x;
    while ((this.p.get(r) ?? r) !== r) r = this.p.get(r)!;
    if (!this.p.has(x)) this.p.set(x, x);
    let y = x;
    while (y !== r) {
      const n = this.p.get(y)!;
      this.p.set(y, r);
      y = n;
    }
    return r;
  }
  birles(a: string, b: string) {
    const ra = this.bul(a), rb = this.bul(b);
    if (ra !== rb) this.p.set(ra, rb);
  }
}

const adUc = (u: Uc) => ('d' in u ? 's:' + seritId(u.d) : 'j:' + u.j);

/** Devrede enerji veren kaynak, üreteç ya da pil var mı (direnç ve süreklilik ölçümü için). */
export function devredeEnerjiVar(m: Masa): string[] {
  const jak = new Set<string>();
  for (const t of m.teller) for (const u of [t.a, t.b]) if ('j' in u) jak.add(u.j);
  const kaynaklar: string[] = [];
  if (m.kaynak.acik && (jak.has('ps+') || jak.has('ps-'))) kaynaklar.push('güç kaynağı');
  if (m.uretec.acik && (jak.has('gen+') || jak.has('gen-'))) kaynaklar.push('sinyal üreteci');
  if (m.parcalar.some((p) => p.tur === 'PIL')) kaynaklar.push('pil');
  return kaynaklar;
}

/**
 * Direnç ve süreklilik ölçümü için siyah probun düğümünü referans (0) yapan ayrı bir Devre kurar.
 * Böylece cozucu.ts 115. satırdaki 1 µS yüzer düğüm kaçağı ölçülen dirence paralel girmez.
 */
function direncDevresiKur(m: Masa, kirmizi: string, siyah: string): { devre: Devre; dK: number; testEl: number } {
  const B = new Birlik();
  for (const t of m.teller) B.birles(adUc(t.a), adUc(t.b));
  const bacakAd = (d: string) => 's:' + seritId(d);
  const zeminAd = B.bul(bacakAd(siyah));
  const no = new Map<string, number>([[zeminAd, 0]]);
  let n = 1;
  const dn = (ad: string): number => {
    const r = B.bul(ad);
    if (!no.has(r)) no.set(r, n++);
    return no.get(r)!;
  };
  const dK = dn(bacakAd(kirmizi));
  const el: Eleman[] = [];
  for (const p of m.parcalar) {
    const b = p.bacak.map((x) => dn(bacakAd(x)));
    switch (p.tur) {
      case 'R': el.push({ t: 'R', a: b[0], b: b[1], r: p.deger }); break;
      case 'C': case 'CE': el.push({ t: 'C', a: b[0], b: b[1], c: p.deger }); break;
      case 'L': el.push({ t: 'L', a: b[0], b: b[1], l: p.deger, rs: 0.3 }); break;
      case 'LED': if (!p.yanik) el.push({ t: 'D', a: b[0], b: b[1], ...ledParam(p.renk ?? 'kirmizi') }); break;
      case 'D': el.push({ t: 'D', a: b[0], b: b[1], ...(DIYOT[p.renk ?? '1N4148'] ?? DIYOT['1N4148']) }); break;
      case 'BTN': el.push({ t: 'S', a: b[0], b: b[1], kapali: dugmeKapali(p) }); break;
      case 'SW': el.push({ t: 'S', a: b[0], b: b[1], kapali: !p.poz }, { t: 'S', a: b[1], b: b[2], kapali: !!p.poz }); break;
      case 'POT': {
        const x = Math.min(1, Math.max(0, p.poz ?? 0.5));
        el.push({ t: 'R', a: b[0], b: b[1], r: Math.max(p.deger * x, 1e-3) });
        el.push({ t: 'R', a: b[1], b: b[2], r: Math.max(p.deger * (1 - x), 1e-3) });
        break;
      }
      case 'PIL': break;
      default: el.push(...(cokBacakli(p.tur) || p.tur === 'Z' || p.tur === 'MOT' || p.tur === 'BZ' ? rafEleman(p, b, () => n++, el.length, true) : yariIletken(p, b, () => n++)));
    }
  }
  // Test gerilim kaynağı: kırmızı prob (dK) → siyah prob (0). dK doğrudan 0'a bağlı olduğu için yuzer[dK] = 0.
  const testEl = el.length;
  el.push({ t: 'V', a: dK, b: 0, f: () => TEST_V, rs: TEST_RS });
  return { devre: { n: Math.max(n, 1), el }, dK, testEl };
}

/** DC gerilim veya DC akım için devreyi cozucu.ts ile çözer (üreteç açıksa tam periyot ortalaması + tepe akım). */
function aktifOlc(m: Masa): { vProb: number; iProb: number; iTepe: number; kaynakCC: boolean } {
  const K = kur(m);
  const mm = K.mm;
  if (!mm || !K.devre.el.length) return { vProb: 0, iProb: 0, iTepe: 0, kaynakCC: false };
  const uretecli = m.uretec.acik && K.uretecEl >= 0, P = uretecli ? 1 / Math.max(m.uretec.f, 0.1) : salinimPeriyodu(K.devre), zamanli = P !== null;
  if (!zamanli) {
    const r = dcCoz(K.devre);
    const vProb = r.v[mm.kirmizi] - r.v[mm.siyah];
    const iProb = mm.el >= 0 ? r.akim[mm.el] : 0;
    return { vProb, iProb, iTepe: Math.abs(iProb), kaynakCC: r.cc.some(Boolean) };
  }
  const S = new Benzetim(K.devre);
  S.sifirla();
  const T = P;
  const t0 = uretecli ? Math.min(8 * T, 0.2) : 3 * T;
  S.kos(0, t0, T / 60);
  let vSum = 0, iSum = 0, tSum = 0, iTepe = 0, kaynakCC = false;
  let once = t0;
  S.kos(t0, t0 + T, T / 100, (t, s) => {
    const dt = t - once;
    once = t;
    const v = s.v[mm.kirmizi] - s.v[mm.siyah];
    const i = mm.el >= 0 ? s.akim[mm.el] : 0;
    vSum += v * dt;
    iSum += i * dt;
    tSum += dt;
    iTepe = Math.max(iTepe, Math.abs(i));
    if (s.cc.some(Boolean)) kaynakCC = true;
  });
  return {
    vProb: tSum > 0 ? vSum / tSum : 0,
    iProb: tSum > 0 ? iSum / tSum : 0,
    iTepe,
    kaynakCC,
  };
}

/**
 * Multimetre ölçümü: saf fonksiyon (m'yi değiştirmez).
 * Arayüzde `sonuc.sigortaAtik` true döndüyse `m.mm.sigortaAtik = true` yapılıp "Sigortayı değiştir"e basılana kadar saklanır.
 */
export function multimetreOlc(m: Masa): MultimetreSonuc {
  const mm: Multimetre = m.mm ?? { kip: 'V', kirmizi: null, siyah: null, sigortaAtik: false };
  const bagli = !!(mm.kirmizi && mm.siyah && gecerli(mm.kirmizi, m.boy) && gecerli(mm.siyah, m.boy));
  const bos = (ek: Partial<MultimetreSonuc> = {}): MultimetreSonuc => ({
    kip: mm.kip, deger: null, ekran: '—', alt: bagli ? '' : 'Probları deliğe sürükle',
    tani: [], ol: false, sigortaAtik: mm.sigortaAtik, yeniAtti: false, surekli: false, enerjili: false, kaynakCC: false, bagli, ...ek,
  });

  // Akım kipinde sigorta zaten atıksa açık devre kalır
  if (mm.kip === 'A' && mm.sigortaAtik) {
    return bos({
      ekran: 'SİGORTA',
      alt: 'Sigorta attı · 0,5 A',
      sigortaAtik: true,
      tani: [{ tur: 'hata', metin: 'Multimetre sigortası atık (0,5 A): akım ucu açık devre. Yenilemek için "Sigortayı değiştir"e bas.' }],
    });
  }

  // Direnç ve süreklilikte devrede enerji kontrolü (problar takılıyken veya değilken uyarı; sayı gösterilmez)
  if (mm.kip === 'ohm' || mm.kip === 'bip') {
    const enerjiler = devredeEnerjiVar(m);
    if (enerjiler.length) {
      const liste = enerjiler.join(', ');
      return bos({
        ekran: '—',
        alt: 'Devrede enerji var',
        enerjili: true,
        tani: [{ tur: 'uyari', metin: `Direnç ölçümü yapılamıyor: devrede ${liste} bağlı. Gücü kapat ya da pili çıkar.` }],
      });
    }
    if (!bagli) return bos();
    const { devre, dK, testEl } = direncDevresiKur(m, mm.kirmizi!, mm.siyah!);
    const r = dcCoz(devre);
    const vProb = r.v[dK] - r.v[0];
    const iTest = -r.akim[testEl];
    const direnc = iTest > 1e-15 ? Math.max(0, vProb / iTest) : Infinity;
    const ol = !Number.isFinite(direnc) || direnc > OL_ESIK;
    if (mm.kip === 'ohm') {
      if (ol) return bos({ ekran: 'OL', alt: 'Açık devre', ol: true });
      const ekran = direnc < 0.05 ? '0,0 Ω' : mmYazi(direnc, 'Ω');
      return bos({ deger: direnc, ekran, alt: `${mm.kirmizi} – ${mm.siyah}` });
    }
    // Süreklilik (Bip)
    const surekli = !ol && direnc < SUREKLILIK_ESIK;
    if (ol) return bos({ ekran: 'OL', alt: 'İletim yok', ol: true, surekli: false });
    const ekran = direnc < 0.05 ? '0,0 Ω' : mmYazi(direnc, 'Ω');
    return bos({ deger: direnc, ekran, alt: surekli ? 'Bip · iletim var' : 'İletim yok', surekli });
  }

  if (!bagli) return bos();

  // DC Gerilim (10 MΩ iç direnç kur() içinde devreye girer)
  if (mm.kip === 'V') {
    const { vProb, kaynakCC } = aktifOlc(m);
    const ekran = Math.abs(vProb) < 1e-6 ? '0,00 V' : eksi(mmYazi(vProb, 'V'));
    const tani: Tani[] = [];
    if (kaynakCC) tani.push({ tur: 'uyari', metin: 'Kaynak akım sınırına dayandı.' });
    return bos({
      deger: vProb,
      ekran,
      alt: kaynakCC ? 'Kaynak akım sınırında' : `${mm.kirmizi} – ${mm.siyah} · 10 MΩ`,
      tani,
      kaynakCC,
    });
  }

  // DC Akım (0,1 Ω şönt kur() içinde devreye girer; |I| > 0,5 A ise sigorta atar)
  const { iProb, iTepe, kaynakCC } = aktifOlc(m);
  if (iTepe > SIGORTA_ESIK) {
    return bos({
      deger: null,
      ekran: 'SİGORTA',
      alt: 'Sigorta attı · > 0,5 A',
      sigortaAtik: true,
      yeniAtti: true,
      tani: [{ tur: 'hata', metin: `Multimetre sigortası attı! Şöntten ${mmYazi(iTepe, 'A')} geçti (sınır 0,5 A). "Sigortayı değiştir"e bas.` }],
    });
  }
  const ekran = Math.abs(iProb) < 1e-7 ? '0,00 mA' : eksi(mmYazi(iProb, 'A'));
  const tani: Tani[] = [];
  if (kaynakCC) tani.push({ tur: 'uyari', metin: 'Kaynak akım sınırına dayandı.' });
  return bos({
    deger: iProb,
    ekran,
    alt: kaynakCC ? 'Kaynak sınırda' : `${mm.kirmizi} → ${mm.siyah} · 0,1 Ω`,
    tani,
    kaynakCC,
  });
}
