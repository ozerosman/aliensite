// EYLEYİCİ SAHNE ÇERÇEVESİ (v0.55.0): beş parçanın sayfası aynı üç adımla çalışır.
//   1 Görev        : okuyan parçanın işini eliyle yapar, izi ekranda kalır.
//   2 Parça devralıyor : aynı sinyal, bu kez parça yapar; iki iz üst üste.
//   3 İçine in     : tek kesintisiz yakınlaşma (kart → kabuk → iç yapı → elektronlar). Ölçek hep yazılı.
// Bu dosya yalnız ortak işi yapar: tuval, döngü, yakınlaşma kaydırıcısı, katman geçişi, çizim yardımcıları.
// Her parçanın kendi sahnesi yanındaki dosyada (role.ts …); hesap ../eyleyici-fizik.ts'te.
import { donguKur } from '../../sim/dongu';
import { animAcik } from '../../ayarlar.js';
import { sozlukRenkleri, type SozlukAdi } from '../../gorsel/renkler';
import { hudYaz } from '../../gorsel/hud';
import { ayrilirkenYap } from '../../sayfa';

export type Faz = 'gorev' | 'devral' | 'ic';
export type Renkler = Record<SozlukAdi, string>;

/** Yakınlaşma katmanı: görüş alanı (metre cinsinden tuval yüksekliği), adı ve çizimi. */
export interface Katman {
  ad: string;
  /** Tuval yüksekliğinin gerçekte kaç metre olduğu (bu katman kendi doğal boyunda iken). */
  fov: number;
  ciz: (c: CanvasRenderingContext2D, u: number, t: number, o: Ortak) => void;
}

export interface Ortak {
  kok: HTMLElement;
  R: Renkler;
  metin: string;
  soluk: string;
  cizgi: string;
  zemin: string;
  yazi: string;
  w: number;
  h: number;
  /** Ekran süresi (s): yalnız sahne oynarken ilerler. */
  zaman: number;
}

export interface Sahne {
  /** Faz değişince bir kez çağrılır (kontrolleri kurar, durumu sıfırlar). */
  fazDegisti(f: Faz): void;
  /** Her karede (oynarken) ve etkileşimden sonra. dt = 0 ise yalnız yeniden çizim. */
  adim(dt: number): void;
  /** 1. ve 2. faz çizimi (devre düzeyi). */
  ciz(c: CanvasRenderingContext2D, o: Ortak, faz: Faz): void;
  katmanlar: Katman[];
  /** Yakınlaşmada her katmanın içindeki ortak merkez (0 → 1) için dışarıdan bakılacak zaman: örn. döngü anı. */
  hud(faz: Faz): Record<string, string>;
  not(faz: Faz): string;
  /** Kontrol düğmelerini barındıran kutu: sahne kendi düğmelerini buraya yazar. */
  kontrolKutusu: HTMLElement;
  temizle?(): void;
}

export type SahneFabrikasi = (o: { kok: HTMLElement; kontrol: HTMLElement; yenile: () => void; ortak: () => Ortak }) => Sahne;

export const fmt = (x: number, n = 1) => x.toFixed(n).replace('.', ',').replace('-', '−');

/** Düğme kurar (kontrol kutusuna ekler). */
export function dugme(kutu: HTMLElement, yazi: string, tikla: () => void, ek: Partial<{ basili: boolean; ad: string }> = {}): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'es-dugme';
  b.textContent = yazi;
  if (ek.ad) b.dataset.ad = ek.ad;
  b.addEventListener('click', tikla);
  kutu.append(b);
  return b;
}

/** Etiketli kaydırıcı (kontrol kutusuna). deger() yazıyı günceller. */
export function kaydirici(kutu: HTMLElement, ad: string, min: number, max: number, adim: number, ilk: number, yaz: (v: number) => string, degisti: (v: number) => void): HTMLInputElement {
  const l = document.createElement('label');
  l.className = 'es-kay';
  const sp = document.createElement('span');
  const g = document.createElement('input');
  g.type = 'range'; g.min = String(min); g.max = String(max); g.step = String(adim); g.value = String(ilk);
  const guncelle = () => { sp.textContent = `${ad}: ${yaz(Number(g.value))}`; };
  g.addEventListener('input', () => { guncelle(); degisti(Number(g.value)); });
  guncelle();
  l.append(sp, g);
  kutu.append(l);
  return g;
}

/** Katman opaklığı: yakınlık ln(fov) ekseninde komşu katmanlar arasında çapraz geçiş (toplamları 1). p = ln(şimdiki fov). */
export function katmanOpakligi(K: { fov: number }[], i: number, p: number): number {
  const pk = Math.log(K[i].fov);
  const duz = (x: number) => x * x * (3 - 2 * x);
  if (i > 0 && p >= pk) { const ps = Math.log(K[i - 1].fov); return p >= ps ? 0 : duz((ps - p) / (ps - pk)); }
  if (i < K.length - 1 && p <= pk) { const ps = Math.log(K[i + 1].fov); return p <= ps ? 0 : duz((p - ps) / (pk - ps)); }
  return 1;
}

export function olcekYaz(m: number): string {
  const a = Math.abs(m);
  if (a >= 1) return `${fmt(m, 1)} m`;
  if (a >= 1e-2) return `${fmt(m * 100, a >= 0.1 ? 0 : 1)} cm`;
  if (a >= 1e-3) return `${fmt(m * 1e3, 1)} mm`;
  if (a >= 1e-6) return `${fmt(m * 1e6, a >= 1e-4 ? 0 : 1)} µm`;
  return `${fmt(m * 1e9, a >= 1e-8 ? 0 : 1)} nm`;
}

export function sahneKur(kok: HTMLElement, fab: SahneFabrikasi): void {
  const q = <T extends HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const tuval = q<HTMLCanvasElement>('[data-es-tuval]');
  const kontrol = q<HTMLElement>('[data-es-kontrol]');
  const yakin = q<HTMLInputElement>('[data-es-yakin]');
  const yakinKutu = q<HTMLElement>('[data-es-yakin-kutu]');
  const olcekEl = q<HTMLElement>('[data-es-olcek]');
  const notEl = q<HTMLElement>('[data-es-not]');
  const fazDugmeleri = [...kok.querySelectorAll<HTMLButtonElement>('[data-es-faz]')];
  const c = tuval.getContext('2d')!;
  let faz: Faz = 'gorev';
  let zaman = 0;
  let z = 0; // yakınlaşma 0..1
  let zHedef = 0;

  const stil = () => getComputedStyle(kok);
  const ortak = (): Ortak => {
    const s = stil();
    return {
      kok,
      R: sozlukRenkleri(kok),
      metin: s.getPropertyValue('--metin').trim() || '#dde5f4',
      soluk: s.getPropertyValue('--soluk').trim() || '#8e9bb8',
      cizgi: s.getPropertyValue('--cizgi').trim() || 'rgba(125,205,255,0.2)',
      zemin: s.getPropertyValue('--zemin').trim() || '#0a0f1c',
      yazi: s.getPropertyValue('--yazi-hud').trim() || 'ui-monospace, monospace',
      w: tuval.clientWidth,
      h: tuval.clientHeight,
      zaman,
    };
  };

  const sahne = fab({ kok, kontrol, yenile: () => ciz(), ortak });

  function boyutla() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = tuval.clientWidth, h = tuval.clientHeight;
    if (!w || !h) return false;
    if (tuval.width !== Math.round(w * dpr)) tuval.width = Math.round(w * dpr);
    if (tuval.height !== Math.round(h * dpr)) tuval.height = Math.round(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }

  function katmanlariCiz(o: Ortak) {
    const K = sahne.katmanlar;
    const ust = K[0].fov, alt = K[K.length - 1].fov;
    const fov = ust * Math.pow(alt / ust, z); // log doğrusal yakınlaşma
    // ekranda 1 px = fov/h metre
    K.forEach((k, i) => {
      const s = k.fov / fov; // katmanın doğal boyuna göre büyütme: s = 1 → tuval yüksekliği = k.fov
      const op = katmanOpakligi(K, i, Math.log(fov));
      if (op <= 0.01) return;
      c.save();
      c.globalAlpha = op;
      c.translate(o.w / 2, o.h / 2);
      const u = o.h * s; // bu katmanın birim uzunluğu (px)
      c.beginPath();
      c.rect(-o.w / 2, -o.h / 2, o.w, o.h);
      c.clip();
      k.ciz(c, u, zaman, o);
      c.restore();
    });
    // ölçek çubuğu: tuval yüksekliğinin kaçta biri yuvarlak bir uzunluk
    const hedef = fov / 5;
    const us = Math.pow(10, Math.floor(Math.log10(hedef)));
    const m = [1, 2, 5, 10].map((b) => b * us).reduce((a, b) => (Math.abs(b - hedef) < Math.abs(a - hedef) ? b : a));
    const px = (m / fov) * o.h;
    c.save();
    c.strokeStyle = o.metin;
    c.fillStyle = o.metin;
    c.lineWidth = 2;
    c.font = `12px ${o.yazi}`;
    const x0 = 18, y0 = o.h - 20;
    c.beginPath();
    c.moveTo(x0, y0 - 5); c.lineTo(x0, y0 + 5); c.moveTo(x0, y0); c.lineTo(x0 + px, y0); c.moveTo(x0 + px, y0 - 5); c.lineTo(x0 + px, y0 + 5);
    c.stroke();
    c.textBaseline = 'bottom';
    c.fillText(olcekYaz(m), x0, y0 - 9);
    c.restore();
    // hangi katmanda olduğumuz
    let en = 0, enOp = -1;
    K.forEach((_, i) => { const op = katmanOpakligi(K, i, Math.log(fov)); if (op > enOp) { enOp = op; en = i; } });
    olcekEl.textContent = `${K[en].ad} · görüş alanı ≈ ${olcekYaz(fov)}`;
  }

  function ciz() {
    if (!boyutla()) return;
    const o = ortak();
    c.clearRect(0, 0, o.w, o.h);
    if (faz === 'ic') katmanlariCiz(o);
    else { c.save(); sahne.ciz(c, o, faz); c.restore(); olcekEl.textContent = ''; }
    hudYaz(kok, sahne.hud(faz));
    notEl.textContent = sahne.not(faz);
  }

  function fazSec(f: Faz) {
    faz = f;
    for (const b of fazDugmeleri) b.setAttribute('aria-pressed', String(b.dataset.esFaz === f));
    yakinKutu.hidden = f !== 'ic';
    kok.dataset.faz = f;
    if (f === 'ic') { z = 0; zHedef = animAcik() ? 1 : 0; yakin.value = '0'; }
    sahne.fazDegisti(f);
    ciz();
  }
  for (const b of fazDugmeleri) b.addEventListener('click', () => fazSec(b.dataset.esFaz as Faz));
  yakin.addEventListener('input', () => { zHedef = z = Number(yakin.value) / 1000; ciz(); });

  const dongu = donguKur({
    eleman: kok,
    adim: (dt) => {
      zaman += dt;
      // sayfaya girerken kesintisiz iniş: ilk kez "içine in"e basınca yavaşça en alta iner
      if (faz === 'ic' && z < zHedef) { z = Math.min(zHedef, z + dt * 0.1); yakin.value = String(Math.round(z * 1000)); }
      sahne.adim(dt);
      ciz();
    },
  });
  const ro = new ResizeObserver(() => ciz());
  ro.observe(tuval);
  ayrilirkenYap(() => { dongu.durdur(); ro.disconnect(); sahne.temizle?.(); });
  kok.querySelector<HTMLButtonElement>('[data-es-in]')?.addEventListener('click', () => { zHedef = 1; if (!animAcik()) { z = 1; yakin.value = '1000'; ciz(); } });
  fazSec('gorev');
}
