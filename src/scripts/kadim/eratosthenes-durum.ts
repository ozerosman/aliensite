// ERATOSTHENES sayfası: bileşenler arası ortak durum (yıl, gün, an, kuyu ölçüleri) ve küçük yardımcılar.
// Ana 3B sahne ile aşağıdaki bölümler (Günü akıt, Hata, Kuyu penceresi, Kendin ölç) ayrı bileşenlerdir;
// yıl, gün ve an değişince hepsi aynı değeri görür.
import { ayrilirkenYap } from '../sayfa';
import { cagMO, yazGunu } from './eratosthenes-geo.ts';
import { gunesDurumu } from './uruk-geo.ts';

export interface Durum {
  yil: number; // MÖ
  gun: number; // gündönümünden +N
  saat: number; // Syene'de yerel ortalama güneş saati
  kuyuW: number; // m
  kuyuD: number; // m
}
const VARSAYILAN: Durum = { yil: 240, gun: 0, saat: 12, kuyuW: 1, kuyuD: 10 };
let D: Durum = { ...VARSAYILAN };
const aboneler = new Set<(degisen: Partial<Durum>) => void>();
let kayitli = false;

/** Her bileşen kurulurken çağırır; sayfadan çıkınca durum ve aboneler sıfırlanır. */
export function oturumBaslat() {
  if (kayitli) return;
  kayitli = true;
  ayrilirkenYap(() => {
    D = { ...VARSAYILAN };
    aboneler.clear();
    kayitli = false;
  });
}
export const durum = (): Readonly<Durum> => D;
export function ayarla(p: Partial<Durum>) {
  Object.assign(D, p);
  for (const f of [...aboneler]) f(p);
}
export function abone(f: (degisen: Partial<Durum>) => void) {
  aboneler.add(f);
  return () => aboneler.delete(f);
}

export function turetilen() {
  const cag = cagMO(D.yil);
  const yaz = yazGunu(cag);
  const d = yaz + D.gun;
  const sapma = gunesDurumu(cag, d).sapma;
  return { cag, yaz, d, sapma };
}

export const RAD = Math.PI / 180;
export const DEG = 180 / Math.PI;
export const tr = (x: number, n = 1) => x.toFixed(n).replace('.', ',');
export const isaret = (x: number, n = 1) => (x > 0 ? '+' : x < 0 ? '−' : '') + tr(Math.abs(x), n);
export const saatYazi = (s: number) => {
  const hh = Math.floor(s), mm = Math.round((s - hh) * 60);
  return `${String(mm === 60 ? hh + 1 : hh).padStart(2, '0')}:${String(mm === 60 ? 0 : mm).padStart(2, '0')}`;
};

/** Jülyen takvimde yaklaşık tarih (geriye uzatılmış; yalnız yaklaşık). */
export function julyenTarih(yil: number, d: number): string {
  const kayma = (yil - 240) * 0.0078; // yıl geriye gittikçe ekinoks Jülyen takvimde geç tarihe kayar
  const ekinoksGun = 80 + 3 + kayma; // 1 Ocak = 0; MÖ 240'ta yaklaşık 23 Mart
  const g = Math.round(ekinoksGun + d);
  const ay = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const uz = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let k = ((g % 365) + 365) % 365;
  let a = 0;
  while (k >= uz[a]) { k -= uz[a]; a++; }
  return `${k + 1} ${ay[a]}`;
}

// ——— 2B tuval yardımcıları ———
export const YAZI_MONO = '"JetBrains Mono Variable", ui-monospace, monospace';
export const YAZI_BASLIK = '"Space Grotesk Variable", system-ui, sans-serif';
/** Tuval yazı tipi: boyut px; mono ise sayılar ve kısa etiketler, değilse başlık yazısı. */
export const yazi = (px: number, mono = false, kalin = false) => `${kalin ? '600 ' : ''}${px}px ${mono ? YAZI_MONO : YAZI_BASLIK}`;

/** Yazı tipleri yüklenince çağırır (tuval ilk çizimde yedek yazı tipini kullanmasın). */
export function yaziHazir(cb: () => void) {
  if (!document.fonts?.load) { cb(); return; }
  Promise.all([document.fonts.load(`12px ${YAZI_MONO}`), document.fonts.load(`600 12px ${YAZI_BASLIK}`), document.fonts.load(`12px ${YAZI_BASLIK}`)])
    .then(cb, cb);
}

export function tuvalKur(c: HTMLCanvasElement, w: number, h: number) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const g = c.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return g;
}

export interface Renkler { zemin: string; metin: string; soluk: string; vurgu: string; vurgu2: string; sicak: string; cizgi: string }
export function renkler(kok: HTMLElement): Renkler {
  const s = getComputedStyle(kok);
  const v = (n: string, y: string) => s.getPropertyValue(n).trim() || y;
  return { zemin: v('--zemin', '#efeadb'), metin: v('--metin', '#1e2618'), soluk: v('--soluk', '#5d6650'), vurgu: v('--vurgu', '#2e7a3c'), vurgu2: v('--vurgu-2', '#9a5b2a'), sicak: v('--sicak', '#c07a1c'), cizgi: v('--cizgi-parlak', 'rgba(52,112,60,.55)') };
}

/** Yıl kutusunu ortak duruma bağlar (bölümlerde küçük bir yıl girişi için). */
export function yilKutusuBagla(kok: HTMLElement) {
  const giris = kok.querySelector<HTMLInputElement>('[data-yil]');
  if (!giris) return;
  giris.value = String(D.yil);
  giris.addEventListener('input', () => {
    const v = parseInt(giris.value, 10);
    if (Number.isFinite(v) && v >= 1 && v <= 6000) ayarla({ yil: v });
  });
  abone((p) => { if (p.yil !== undefined && document.activeElement !== giris) giris.value = String(p.yil); });
}
