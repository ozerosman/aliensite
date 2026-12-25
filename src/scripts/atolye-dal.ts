// ATÖLYE listesindeki dallar (v0.37): üstüne gelince anahtar 5 V'a geçer, bırakınca toprağa döner.
// Kondansatör ve bobin yaklaşık 1 ms'de yerine oturur; görülsün diye 1000 kat yavaş. Noktaların hızı ve parlaklığı i(t) ile orantılı.
import { animAcik } from './ayarlar.js';
import { ayrilirkenYap } from './sayfa';
import { dalAdim, dalTau, type DalTuru } from './atolye-hesap';

const YAVAS = 1000;
const TURLER = ['direnc', 'led', 'kondansator', 'bobin', 'transistor'];

export function dallariKur(dallar: HTMLElement[]): void {
  const temizle: (() => void)[] = [];
  for (const el of dallar) {
    const tur = el.dataset.dk as DalTuru;
    if (!TURLER.includes(tur)) continue;
    const svg = el.querySelector<SVGElement>('[data-dk-svg]')!;
    const ust = svg.querySelector<SVGElement>('[data-dk-ust]')!;
    const ana = [...svg.querySelectorAll<SVGElement>('[data-dk-ana]')];
    const baz = svg.querySelector<SVGElement>('[data-dk-baz]'); // taban akımı: 10 kΩ'dan geçen 0,43 mA, kolektörünkinin ellide biri
    const isik = svg.querySelector<SVGElement>('[data-dk-isik]');
    const yazi = svg.querySelector<SVGElement>('[data-dk-i]')!;
    let bagli = false, d = 0, yol = 0, kare = 0, onceki = 0;

    const goster = (i: number) => {
      const p = Math.min(1, Math.sqrt(Math.abs(i) / 0.0227)); // 22,7 mA = 5 V / 220 Ω: dalın en büyük akımı
      ust.style.opacity = String(bagli ? p : 0);
      for (const y of [ust, ...ana]) y.style.strokeDashoffset = String(-yol);
      for (const y of ana) y.style.opacity = String(p);
      if (baz) { baz.style.opacity = String(p * 0.4); baz.style.strokeDashoffset = String(-yol / 50); }
      isik?.setAttribute('opacity', String(p));
      const mA = i * 1000;
      yazi.textContent = !bagli && Math.abs(mA) < 0.05 ? '' : `${mA.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace('-', '−')} mA`;
    };
    const adim = (t: number) => {
      const dt = Math.min(0.05, onceki ? (t - onceki) / 1000 : 0.016);
      onceki = t;
      const s = dalAdim(tur, d, bagli, dt / YAVAS);
      d = s.d;
      yol += s.i * 2600 * dt;
      goster(s.i);
      // Akım bittiyse ve anahtar toprakta ise döngü durur
      kare = bagli || Math.abs(s.i) > 5e-5 ? requestAnimationFrame(adim) : 0;
      if (!kare) { onceki = 0; d = 0; }
    };
    const cevir = (v: boolean) => {
      if (v === bagli) return;
      bagli = v;
      svg.classList.toggle('bagli', v);
      if (!animAcik()) { const s = dalAdim(tur, v ? 0 : d, v, dalTau(tur)); d = v ? s.d : 0; goster(v ? s.i : 0); return; }
      if (!kare) { onceki = 0; kare = requestAnimationFrame(adim); }
    };
    const ac = () => cevir(true), kapa = () => { if (!el.matches(':hover, :focus-visible')) cevir(false); };
    el.addEventListener('pointerenter', ac); el.addEventListener('focus', ac);
    el.addEventListener('pointerleave', kapa); el.addEventListener('blur', kapa);
    const gizli = () => { if (document.hidden) { cancelAnimationFrame(kare); kare = 0; } else if (bagli && animAcik() && !kare) { onceki = 0; kare = requestAnimationFrame(adim); } };
    document.addEventListener('visibilitychange', gizli);
    temizle.push(() => { cancelAnimationFrame(kare); document.removeEventListener('visibilitychange', gizli); });
  }
  ayrilirkenYap(() => temizle.forEach((f) => f()));
}
