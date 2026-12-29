// KAYIT VE BAĞLANTI (v0.38.0): devreyi sürümlü JSON olarak saklar; tarayıcıda adlı kayıtlar ve ?d= bağlantısı.
// Dışarıdan gelen veri (bağlantı) güvenilmez sayılır: her alan doğrulanır, sınırlara çekilir.
import { gecerli, type Boy } from './kart.ts';
import { JAKLAR, bosMasa, type Masa, type Parca, type ParcaTur, type Tel, type Uc } from './devre.ts';

export const SURUM = 1;
const TURLER: ParcaTur[] = ['R', 'C', 'CE', 'L', 'LED', 'D', 'BTN', 'POT', 'PIL', 'Q', 'M', 'LDR', 'NTC', 'SW', 'Z', 'MOT', 'BZ', 'ROL', 'NE'];
const BACAK: Record<ParcaTur, number> = { R: 2, C: 2, CE: 2, L: 2, LED: 2, D: 2, BTN: 2, POT: 3, PIL: 2, Q: 3, M: 3, LDR: 2, NTC: 2, SW: 3, Z: 2, MOT: 2, BZ: 2, ROL: 5, NE: 8 };
export const TEL_RENKLERI = ['kirmizi', 'siyah', 'yesil', 'mavi', 'sari', 'beyaz', 'turuncu'];

const sayi = (x: unknown, lo: number, hi: number, yedek: number): number => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : yedek);
const yazi = (x: unknown, n = 24): string | undefined => (typeof x === 'string' ? x.slice(0, n).replace(/[^\p{L}\p{N}_+.\- ]/gu, '') : undefined);

function uc(x: unknown, boy?: Boy): Uc | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (typeof o.d === 'string' && gecerli(o.d, boy)) return { d: o.d };
  if (typeof o.j === 'string' && (JAKLAR as readonly string[]).includes(o.j)) return { j: o.j };
  return null;
}

/** Bilinmeyen bir nesneyi Masa'ya çevirir; geçersizse null. */
export function dogrula(x: unknown): Masa | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (o.s !== SURUM || !Array.isArray(o.parcalar) || !Array.isArray(o.teller)) return null;
  if (o.parcalar.length > 60 || o.teller.length > 80) return null;
  const m = bosMasa(), boy: Boy | undefined = o.boy === 'tam' || o.boy === 'cift' ? o.boy : undefined;
  if (boy) m.boy = boy;
  const kul = new Set<string>();
  for (const q of o.parcalar) {
    if (!q || typeof q !== 'object') return null;
    const r = q as Record<string, unknown>;
    if (!TURLER.includes(r.tur as ParcaTur)) return null;
    const tur = r.tur as ParcaTur;
    if (!Array.isArray(r.bacak) || r.bacak.length !== BACAK[tur] || !r.bacak.every((b) => typeof b === 'string' && gecerli(b, boy) && !kul.has(b))) return null;
    if (new Set(r.bacak).size !== r.bacak.length) return null;
    r.bacak.forEach((b: string) => kul.add(b));
    const p: Parca = { id: yazi(r.id, 8) || `P${m.parcalar.length + 1}`, tur, deger: sayi(r.deger, 1e-12, 1e9, 1), bacak: r.bacak.slice() };
    if (r.renk !== undefined) p.renk = yazi(r.renk, 20);
    if (r.poz !== undefined) p.poz = sayi(r.poz, 0, 1, 0.5);
    if (tur === 'BTN' && r.renk === 'kal' && r.basili === true) p.basili = true;
    if (tur === 'LED' && r.yanik === true) p.yanik = true;
    m.parcalar.push(p);
  }
  for (const q of o.teller) {
    if (!q || typeof q !== 'object') return null;
    const r = q as Record<string, unknown>;
    const a = uc(r.a, boy), b = uc(r.b, boy);
    if (!a || !b) return null;
    const renk = typeof r.renk === 'string' && TEL_RENKLERI.includes(r.renk) ? r.renk : 'siyah';
    m.teller.push({ id: yazi(r.id, 8) || `w${m.teller.length + 1}`, a, b, renk } as Tel);
  }
  const u = (o.uretec ?? {}) as Record<string, unknown>, k = (o.kaynak ?? {}) as Record<string, unknown>, s = (o.osk ?? {}) as Record<string, unknown>;
  m.uretec = { acik: u.acik !== false, sekil: u.sekil === 'sin' || u.sekil === 'ucgen' ? u.sekil : 'kare', f: sayi(u.f, 0.1, 1e6, 100), vpp: sayi(u.vpp, 0.001, 20, 2), ofset: sayi(u.ofset, -10, 10, 0) };
  m.kaynak = { acik: k.acik === true, v: sayi(k.v, 0, 30, 5), ilim: sayi(k.ilim, 0.001, 3, 0.1) };
  const kn = (z: unknown, y: { acik: boolean; vdiv: number; ac: boolean; konum: number }) => { const q = (z ?? {}) as Record<string, unknown>; return { acik: q.acik !== false, vdiv: sayi(q.vdiv, 1e-3, 20, y.vdiv), ac: q.ac === true, konum: sayi(q.konum, 0, 8, y.konum) }; };
  m.osk = {
    ch1: kn(s.ch1, m.osk.ch1), ch2: kn(s.ch2, m.osk.ch2), tdiv: sayi(s.tdiv, 1e-7, 1, 100e-6),
    tetikKaynak: s.tetikKaynak === 'ch2' ? 'ch2' : 'ch1', tetikSeviye: sayi(s.tetikSeviye, -50, 50, 0), kenar: s.kenar === 'in' ? 'in' : 'yuk',
    mod: s.mod === 'xy' ? 'xy' : 'yt', math: s.math !== false,
  };
  if (typeof s.tp === 'number') m.osk.tp = sayi(s.tp, 0, 10, 2);
  if (o.mm && typeof o.mm === 'object') {
    const q = o.mm as Record<string, unknown>;
    const kip = q.kip === 'A' || q.kip === 'ohm' || q.kip === 'bip' ? q.kip : 'V';
    const kirmizi = typeof q.kirmizi === 'string' && gecerli(q.kirmizi, boy) ? q.kirmizi : null;
    const siyah = typeof q.siyah === 'string' && gecerli(q.siyah, boy) ? q.siyah : null;
    m.mm = { kip, kirmizi, siyah, sigortaAtik: q.sigortaAtik === true };
  }
  return m;
}

export const metne = (m: Masa): string => JSON.stringify(m);
export function metindenMasa(s: string): Masa | null { try { return dogrula(JSON.parse(s)); } catch { return null; } }

// ---- bağlantı: ?d=<z|j>.<base64url>
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function akis(veri: Uint8Array, yap: 'CompressionStream' | 'DecompressionStream'): Promise<Uint8Array> {
  const C = (globalThis as unknown as Record<string, new (f: string) => GenericTransformStream>)[yap];
  const s = new Blob([veri as BlobPart]).stream().pipeThrough(new C('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
export async function baglantiMetni(m: Masa): Promise<string> {
  const ham = new TextEncoder().encode(metne(m));
  try { if ('CompressionStream' in globalThis) return 'z.' + b64(await akis(ham, 'CompressionStream')); } catch { /* düz yola düş */ }
  return 'j.' + b64(ham);
}
export async function baglantidanMasa(d: string): Promise<Masa | null> {
  if (d.length > 20000) return null;
  try {
    const t = d.slice(0, 2), g = unb64(d.slice(2));
    const ham = t === 'z.' ? await akis(g, 'DecompressionStream') : t === 'j.' ? g : null;
    return ham && ham.length < 100000 ? metindenMasa(new TextDecoder().decode(ham)) : null;
  } catch { return null; }
}

// ---- tarayıcıda adlı kayıtlar
const ANAHTAR = 'felektron-lab-kayitlar-v1';
export interface Kayit { ad: string; tarih: number; veri: string }
export function kayitlar(): Kayit[] {
  try { const a = JSON.parse(localStorage.getItem(ANAHTAR) || '[]'); return Array.isArray(a) ? a.filter((k) => k && typeof k.ad === 'string' && typeof k.veri === 'string').slice(0, 30) : []; } catch { return []; }
}
export function kaydet(ad: string, m: Masa): boolean {
  try { const l = kayitlar().filter((k) => k.ad !== ad); l.unshift({ ad, tarih: Date.now(), veri: metne(m) }); localStorage.setItem(ANAHTAR, JSON.stringify(l.slice(0, 30))); return true; } catch { return false; }
}
export function kayitSil(ad: string): void { try { localStorage.setItem(ANAHTAR, JSON.stringify(kayitlar().filter((k) => k.ad !== ad))); } catch { /* sessiz */ } }
