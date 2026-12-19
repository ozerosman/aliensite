// HUD KUTULARI (v0.11): canlı sayılar küçük kutularda, yanında renk ölçeği ya da minik grafik.
// İşaretleme Hud.astro'dan (ya da hudKutusu() ile betikten) gelir; değerler buradan yazılır.
import { olcekRengi } from './renkler';

/** Sayıyı HUD'a sığacak biçimde yazar: 4 anlamlı basamak, çok büyük/küçükte üslü. */
export function hudSayi(x: number, basamak = 4): string {
  if (!Number.isFinite(x)) return Number.isNaN(x) ? '—' : x > 0 ? '∞' : '−∞';
  if (x === 0) return '0';
  const m = Math.abs(x);
  const s = m >= 1e6 || m < 1e-4 ? x.toExponential(basamak - 2) : String(+x.toPrecision(basamak));
  return s.replace('-', '−');
}

/** [data-hud="ad"] taşıyan öğelere değerleri yazar. Sayılar hudSayi ile biçimlenir. */
export function hudYaz(kok: ParentNode, degerler: Record<string, string | number>): void {
  for (const [ad, v] of Object.entries(degerler)) {
    const el = kok.querySelector<HTMLElement>(`[data-hud="${ad}"]`);
    if (el) el.textContent = typeof v === 'number' ? hudSayi(v) : v;
  }
}

/** Renk ölçeğindeki işaretin yeri (0..1). */
export function hudOlcek(kok: ParentNode, ad: string, t: number): void {
  const el = kok.querySelector<HTMLElement>(`[data-hud-olcek="${ad}"]`);
  if (el) el.style.setProperty('--konum', `${(Math.max(0, Math.min(1, t)) * 100).toFixed(1)}%`);
}

/** Minik çubuk grafik. duraklar: soldan sağa ya da düşükten yükseğe renk ölçeği. */
export function hudGrafik(tuval: HTMLCanvasElement, degerler: number[], duraklar: string[], { renkDegere = true, isaret = -1 } = {}): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = tuval.clientWidth || 160;
  const h = tuval.clientHeight || 42;
  if (tuval.width !== Math.round(w * dpr)) tuval.width = Math.round(w * dpr);
  if (tuval.height !== Math.round(h * dpr)) tuval.height = Math.round(h * dpr);
  const x = tuval.getContext('2d')!;
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, w, h);
  const n = degerler.length;
  if (!n) return;
  const enb = Math.max(...degerler.map(Math.abs), 1e-12);
  const bosluk = n > 40 ? 0 : 2;
  const gen = (w - bosluk * (n - 1)) / n;
  degerler.forEach((v, i) => {
    const t = renkDegere ? Math.abs(v) / enb : n > 1 ? i / (n - 1) : 0;
    const yuk = Math.max(1.5, (Math.abs(v) / enb) * (h - 2));
    x.fillStyle = olcekRengi(duraklar, t);
    x.globalAlpha = isaret >= 0 && i !== isaret ? 0.45 : 1;
    x.fillRect(i * (gen + bosluk), h - yuk, Math.max(1, gen), yuk);
  });
  x.globalAlpha = 1;
}

export interface HudSatir {
  ad: string;
  /** data-hud değeri: hudYaz bununla bulur. */
  id: string;
  /** true ise değer sonuç renginde. */
  sonuc?: boolean;
}

/** Betikten HUD kutusu üretir (araçların kendi çizdiği paneller için). Hud.astro ile aynı işaretleme. */
export function hudKutusu(baslik: string, satirlar: HudSatir[], { nokta, olcek, grafik }: { nokta?: string; olcek?: string; grafik?: string } = {}): HTMLElement {
  const k = document.createElement('div');
  k.className = 'hud-kutu';
  if (nokta) k.style.setProperty('--hud-nokta', nokta);
  const bas = document.createElement('div');
  bas.className = 'hud-kutu-bas';
  bas.textContent = baslik;
  k.append(bas);
  for (const s of satirlar) {
    const d = document.createElement('div');
    d.className = 'hud-satir';
    const a = document.createElement('span');
    a.textContent = s.ad;
    const b = document.createElement('b');
    b.dataset.hud = s.id;
    if (s.sonuc) b.className = 'sonuc';
    b.textContent = '—';
    d.append(a, b);
    k.append(d);
  }
  if (olcek) {
    const o = document.createElement('div');
    o.className = 'hud-olcek';
    o.dataset.hudOlcek = olcek;
    o.append(document.createElement('i'));
    k.append(o);
  }
  if (grafik) {
    const c = document.createElement('canvas');
    c.className = 'hud-grafik';
    c.dataset.hudGrafik = grafik;
    k.append(c);
  }
  return k;
}
