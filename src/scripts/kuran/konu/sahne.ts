// KONU SAHNESİ (v0.66): Kuran'da bir konunun ayetleri tek ekranda, durak durak. Bütün konularda ortak olan burada: perde, parlayan kelimeler,
// geçiş, defter. Konunun kendi çizimi ayrı bir dosyada (ari.ts gibi) ve CIZIMLER'e bir satır; metin src/data/kuran/konu/<id>.json.
import { ayrilirkenYap } from '../../sayfa';
import { animAcik } from '../../ayarlar.js';
import { Kalem, tohum, yumusak } from './kalem';
import { ariKur } from './ari';
import { magaraKur } from './magara';
export interface Olcu { W: number; H: number; s: number; /** Metnin bittiği yer (px) */ ust: number }
export interface KonuCizimi { durakta(id: string): void; ciz(k: Kalem, o: Olcu, dt: number, gir: number): void; /** Kelimeye bağlı seçim */ sec?(id: string): void; tikla?(x: number, y: number): string | null; ustunde?(x: number, y: number): boolean; /** Farenin yeri: sahnedeki canlı onu izler */ fare?(x: number, y: number): void; /** Bu durakta yapılacak iş bitti mi */ tamam?(): boolean; /** Kelimeye bağlı yer kuruldu mu */ kuruldu?(id: string): boolean; /** Hareket kapalıyken son hâl */ hepsi?(): void }
const CIZIMLER: Record<string, (kok: HTMLElement, iste: () => void) => KonuCizimi> = { ari: ariKur, magara: magaraKur };

export function konuSahnesiKur(kok: HTMLElement) {
  const tuval = kok.querySelector('canvas')!, c = tuval.getContext('2d')!, D = [...kok.querySelectorAll<HTMLElement>('[data-durak]')], noktalar = [...kok.querySelectorAll<HTMLButtonElement>('[data-ks-git]')], geri = kok.querySelector<HTMLButtonElement>('[data-ks-geri]')!, ileri = kok.querySelector<HTMLButtonElement>('[data-ks-ileri]')!;
  const css = getComputedStyle(kok), r = (a: string) => css.getPropertyValue(a).trim(), kalem = new Kalem(c, r('--ks-cizgi'), r('--ks-isik'), r('--ks-zemin'));
  const h = document.documentElement; h.dataset.yuzey = ''; h.dataset.onSahne = ''; window.dispatchEvent(new Event('uzayli:on-sahne')); kok.dataset.canli = '';
  let n = 0, perde = 0, gecis = 1, eski: HTMLCanvasElement | null = null, kare = 0, son = 0, oran = 1; const o: Olcu = { W: 1, H: 1, s: 1, ust: 300 };
  const iste = () => { if (!kare && !document.hidden) { son = performance.now(); kare = requestAnimationFrame(dongu); } }, cizim = CIZIMLER[kok.dataset.konu!](kok, () => { if (!animAcik()) cizim.hepsi?.(); iste(); });
  const yildiz = (() => { const q = tohum(77); return Array.from({ length: 150 }, () => [q(), q() * 0.8, 0.4 + q() * 1.1, q() * 6.28]); })();
  function boyutla() { oran = Math.min(devicePixelRatio || 1, 2); o.W = kok.clientWidth; o.H = kok.clientHeight; tuval.width = o.W * oran; tuval.height = o.H * oran; o.s = Math.min(o.W / 1440, o.H / 840); ustOlc(); iste(); }
  const ustOlc = () => { const q = D[n].getBoundingClientRect(), k = kok.getBoundingClientRect(); o.ust = Math.max(o.H * 0.28, q.bottom - k.top + 14); };
  function kelimeler(d: HTMLElement) { // sırayla parlar
    const K = [...d.querySelectorAll<HTMLElement>('[data-kelime]')]; K.forEach((e, i) => { e.style.transitionDelay = animAcik() ? `${0.25 + i * 0.32}s` : '0s'; }); d.classList.remove('okundu'); void d.offsetWidth; d.classList.add('okundu');
  }
  function git(i: number) {
    i = Math.max(0, Math.min(D.length - 1, i)); if (i === n && kok.dataset.basladi) return; if (animAcik() && o.W > 1) { eski = document.createElement('canvas'); eski.width = tuval.width; eski.height = tuval.height; eski.getContext('2d')!.drawImage(tuval, 0, 0); gecis = 0; }
    n = i; if (n > 0) kok.dataset.basladi = ''; else delete kok.dataset.basladi; D.forEach((d, j) => { d.classList.toggle('acik', j === n); d.toggleAttribute('inert', j !== n); }); noktalar.forEach((b, j) => b.setAttribute('aria-current', String(j === n))); geri.disabled = !n; ileri.hidden = n === D.length - 1; kelimeler(D[n]); cizim.durakta(D[n].dataset.durak!); if (n === 0) perde = 0; if (!animAcik()) { perde = n ? 1 : 0; cizim.hepsi?.(); } ustOlc(); iste();
  }
  function dongu(t: number) {
    kare = 0; const dt = Math.min(0.05, Math.max(0, (t - son) / 1000)); son = t; const an = animAcik(); if (n > 0) perde = an ? Math.min(1, perde + dt / 2.4) : 1; gecis = an ? Math.min(1, gecis + dt / 0.9) : 1;
    c.setTransform(oran, 0, 0, oran, 0, 0); c.globalAlpha = 1; c.fillStyle = kalem.zemin; c.fillRect(0, 0, o.W, o.H); const p = yumusak(perde);
    for (const [x, y, b, f] of yildiz) kalem.nokta(x * o.W, y * o.H, b, '#fff3d6', (0.16 + 0.3 * p) * (0.7 + 0.3 * Math.sin(t / 900 + f)));
    if (n === 0) cizim.ciz(kalem, o, an ? dt : 9, 0);
    else { // perde: ortadan açılan dikey ışık
      const g = (o.W * 0.5 + 60) * p; c.save(); if (p < 1) { c.beginPath(); c.rect(o.W / 2 - g, 0, 2 * g, o.H); c.clip(); } cizim.ciz(kalem, o, an ? dt : 9, p); c.restore();
      if (p < 1) for (const q of [-1, 1]) { const x = o.W / 2 + q * g, gr = c.createLinearGradient(x - 46, 0, x + 46, 0); gr.addColorStop(0, kalem.isik + '00'); gr.addColorStop(0.5, kalem.isik + Math.round(170 * (1 - p)).toString(16).padStart(2, '0')); gr.addColorStop(1, kalem.isik + '00'); c.fillStyle = gr; c.fillRect(x - 46, 0, 92, o.H); }
    }
    if (eski && gecis < 1 && !(n === 1 && perde < 1)) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1 - yumusak(gecis); c.drawImage(eski, 0, 0); c.restore(); } else if (gecis >= 1) eski = null;
    kok.toggleAttribute('data-tamam', an && n > 0 && n < D.length - 1 && !!cizim.tamam?.()); if (cizim.kuruldu) kok.querySelectorAll<HTMLElement>('[data-sec]').forEach((e) => cizim.kuruldu!(e.dataset.sec!) && e.classList.add('kuruldu'));
    if (an && !kare && !document.hidden) kare = requestAnimationFrame(dongu);
  }
  // Kelimeler: karşılığı ve varsa sahnedeki yeri
  const kut = kok.querySelector<HTMLElement>('[data-ks-karsilik]')!, ac = (e: HTMLElement) => { kok.querySelectorAll('[data-kelime]').forEach((x) => x.classList.toggle('secili', x === e)); kut.textContent = e.dataset.kelime!; const q = e.getBoundingClientRect(), k = kok.getBoundingClientRect(); kut.hidden = false; kut.style.left = `${Math.min(o.W - 130, Math.max(130, q.left - k.left + q.width / 2))}px`; kut.style.top = `${q.top - k.top + 8}px`; }, kapa = () => { kut.hidden = true; kok.querySelectorAll('.secili').forEach((x) => x.classList.remove('secili')); };
  kok.querySelectorAll<HTMLElement>('[data-kelime]').forEach((e) => { e.addEventListener('mouseenter', () => ac(e)); e.addEventListener('focus', () => ac(e)); e.addEventListener('mouseleave', kapa); e.addEventListener('blur', kapa); e.addEventListener('click', () => { ac(e); if (e.dataset.sec) { cizim.sec?.(e.dataset.sec); e.classList.add('kuruldu'); if (!animAcik()) cizim.hepsi?.(); } }); });
  const yer = (e: MouseEvent): [number, number] => { const q = tuval.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; };
  tuval.addEventListener('click', (e) => { const s = cizim.tikla?.(...yer(e)); if (s) kok.querySelector(`[data-sec="${s}"]`)?.classList.add('kuruldu'); }); tuval.addEventListener('mousemove', (e) => (tuval.style.cursor = cizim.ustunde?.(...yer(e)) ? 'pointer' : ''));
  kok.addEventListener('mousemove', (e) => { if (!cizim.fare || (e.target as Element).closest('[data-ks-defter]')) return; cizim.fare(...yer(e)); if (!animAcik()) iste(); });
  noktalar.forEach((b, i) => b.addEventListener('click', () => git(i))); geri.addEventListener('click', () => git(n - 1)); ileri.addEventListener('click', () => git(n + 1)); kok.querySelectorAll('[data-ks-basla]').forEach((b) => b.addEventListener('click', () => git(1)));
  // Defter
  const def = kok.querySelector<HTMLElement>('[data-ks-defter]')!, Y = [...def.querySelectorAll<HTMLElement>('[data-yaprak]')], ds = def.querySelector('[data-ds]')!; let y = 0; const cevir = (i: number) => { y = (i + Y.length) % Y.length; Y.forEach((q, j) => (q.hidden = j !== y)); ds.textContent = `${y + 1} / ${Y.length}`; }, goster = (v: boolean) => { def.classList.toggle('acik', v); def.toggleAttribute('inert', !v); if (v) def.querySelector<HTMLElement>('[data-dk]')!.focus({ preventScroll: true }); }; cevir(0); goster(false);
  def.querySelector('[data-dg]')!.addEventListener('click', () => cevir(y - 1)); def.querySelector('[data-di]')!.addEventListener('click', () => cevir(y + 1)); def.querySelector('[data-dk]')!.addEventListener('click', () => goster(false)); kok.querySelector('[data-ks-defter-ac]')!.addEventListener('click', () => goster(!def.classList.contains('acik')));
  let teker = 0; const tk = (e: WheelEvent) => { if ((e.target as Element).closest('[data-ks-defter]')) return; e.preventDefault(); const z = performance.now(); if (z - teker < 900 || Math.abs(e.deltaY) < 12) return; teker = z; git(n + Math.sign(e.deltaY)); }; kok.addEventListener('wheel', tk, { passive: false });
  const tus = (e: KeyboardEvent) => { if (e.key === 'Escape') goster(false); if ((e.target as Element).closest('input,select,textarea')) return; if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') git(n + 1); if (e.key === 'ArrowRight' || e.key === 'ArrowUp') git(n - 1); }; document.addEventListener('keydown', tus); // sağdan sola: sol ok ileri
  const gor = () => iste(), ro = new ResizeObserver(boyutla); ro.observe(kok); document.addEventListener('visibilitychange', gor); window.addEventListener('uzayli:ayar', gor); document.fonts?.ready.then(() => { ustOlc(); iste(); });
  boyutla(); git(0);
  (kok as HTMLElement & { __ks?: unknown }).__ks = { atla: (sn: number) => { cancelAnimationFrame(kare); for (let i = 0; i < sn * 20; i++) { const z = son + 50; dongu(z); cancelAnimationFrame(kare); kare = 0; } }, git };
  ayrilirkenYap(() => { cancelAnimationFrame(kare); ro.disconnect(); document.removeEventListener('keydown', tus); document.removeEventListener('visibilitychange', gor); window.removeEventListener('uzayli:ayar', gor); delete h.dataset.yuzey; delete h.dataset.onSahne; window.dispatchEvent(new Event('uzayli:on-sahne')); });
}
