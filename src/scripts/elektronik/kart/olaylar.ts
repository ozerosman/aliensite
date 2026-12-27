// KARTIN AÇILIŞ OLAYLARI: her sayfada başka. <div data-olay data-tur="direnc|istasyon">. tur yazılmazsa fişi çekme olayı (kart-sahne.ts).
import { bantBul, birimYaz, degerdenKod, ondalik } from '../direnc-fizik.ts';
import { animAcik } from '../../ayarlar.js';
import * as D from './direnc-tak.ts';
import * as I from './istasyon.ts';
import { akim, LAMBA } from './lamba.ts';
import { radyoSesi } from './radyo-ses.ts';
import type { parcalariKur } from './kart-parcalar.ts';
import type { Yer } from './kart-sahne.ts';
interface Bag { kok: HTMLElement; olay: HTMLElement; lam: { R: number; bos: boolean; yanik: boolean }; cevre: ReturnType<typeof parcalariKur>; yerler: Yer[]; yenile(): void; ac(y: Yer): void }
export interface Olay { adim?(dt: number): boolean; ekran?(): string | null; model?(y: Yer): void; yokEt?(): void }
export function olayKur(b: Bag): Olay | null { return b.olay.dataset.tur === 'direnc' ? direncTak(b) : b.olay.dataset.tur === 'istasyon' ? istasyon(b) : null; }

/** R1'in yeri boş. Kutudaki dört dirençten birini tak; değeri takınca yazar, önce bantları okumak sana kalır. */
function direncTak(b: Bag): Olay {
  let R = 0, t = 0; const yaz = (s: string, m: string) => b.kok.querySelectorAll(`[data-rt="${s}"]`).forEach((e) => (e.textContent = m)), dug = [...b.kok.querySelectorAll<HTMLButtonElement>('[data-tak]')];
  const durum = (d: string) => (b.olay.dataset.durum = d), yanikYap = () => { b.lam.yanik = true; b.cevre.r1.yanik(1); durum('yandi'); b.yenile(); };
  b.lam.bos = true; durum('bos');
  const tak = (r: number) => { R = r; t = 0; b.lam.R = r; b.lam.bos = !r; b.lam.yanik = false; b.cevre.r1.yanik(0); if (r) b.cevre.r1.bant(degerdenKod(r, 4, 5)!.map((k) => bantBul(k).renk)); dug.forEach((d) => d.setAttribute('aria-pressed', String(Number(d.dataset.tak) === r)));
    if (r) { const s = D.sonuc(r); yaz('r', birimYaz(r, 'Ω')); yaz('i', birimYaz(akim(LAMBA.V0, r), 'A')); yaz('p', birimYaz(D.guc(r), 'W')); durum(s === 'yandi' ? 'bekle' : s); if (s === 'yandi' && !animAcik()) return yanikYap(); } else durum('bos'); b.yenile(); };
  dug.forEach((d) => d.addEventListener('click', () => tak(Number(d.dataset.tak)))); b.kok.querySelectorAll('[data-led-yeni]').forEach((e) => e.addEventListener('click', () => tak(0)));
  return { adim(dt) { if (b.lam.bos || b.lam.yanik) return false; const s = D.yanmaSuresi(akim(LAMBA.V0, R)); if (!Number.isFinite(s)) return false; t += dt; b.cevre.r1.yanik(Math.min(1, t / s)); if (t > s) yanikYap(); return true; } };
}

/** Radyo açık ama cızırdıyor. Sargıyı çubuğun üstünde kaydır; L değişir, ayarlı frekans kayar, istasyon gelir. */
function istasyon(b: Bag): Olay {
  let acik = false, u = 0, ses: ReturnType<typeof radyoSesi> | null = null; const taban = new Map<string, number>(), KAY = 11;
  const kay = [...b.kok.querySelectorAll<HTMLInputElement>('[data-ist-kay]')], l1 = b.yerler.find((y) => y.id === 'l1')!;
  const yer = () => { for (const p of l1.parcalar) { if (!['sargi', 'kalip', 'uc'].includes(p.id)) continue; if (!taban.has(p.id)) taban.set(p.id, p.taban.x); p.taban.x = taban.get(p.id)! + u * KAY; } b.ac(l1); };
  const yaz = () => { const L = I.endukt(u), f = I.frekans(L), s = I.sinyal(u); b.kok.querySelectorAll<HTMLElement>('[data-ist]').forEach((e) => { const m = e.dataset.ist; if (m === 'guc') e.style.width = `${(s * 100).toFixed(1)}%`; else e.textContent = m === 'l' ? birimYaz(L, 'H') : m === 'f' ? `${ondalik(f / 1e3, 0)} kHz` : `%${ondalik(s * 100, 0)}`; }); ses?.oran(s); b.olay.dataset.durum = !acik ? 'kapali' : s > 0.9 ? 'buldu' : s > 0.45 ? 'yakin' : 'cizirti'; b.kok.querySelectorAll('[data-ist-ac]').forEach((e) => (e.textContent = acik ? 'Radyoyu kapat' : 'Radyoyu aç')); };
  kay.forEach((e) => e.addEventListener('input', () => { u = Number(e.value); kay.forEach((q) => q !== e && (q.value = e.value)); yer(); yaz(); b.yenile(); }));
  b.kok.querySelectorAll('[data-ist-ac]').forEach((e) => e.addEventListener('click', () => { acik = !acik; if (acik) { try { ses = radyoSesi(); } catch { ses = null; } } else { ses?.kapat(); ses = null; } yaz(); b.yenile(); }));
  const gizli = () => { if (document.hidden && acik) { acik = false; ses?.kapat(); ses = null; yaz(); } }; document.addEventListener('visibilitychange', gizli); yaz();
  return { ekran: () => (acik ? `${Math.round(I.frekans(I.endukt(u)) / 1e3)} kHz` : null), model(y) { if (y === l1) yer(); }, yokEt() { document.removeEventListener('visibilitychange', gizli); ses?.kapat(); } };
}
