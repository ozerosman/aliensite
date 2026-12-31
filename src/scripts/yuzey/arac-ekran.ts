// ARAÇ SAYFASI TEK EKRAN (v0.65): /tezgah/<arac>/. Araç ekrana sığdırılır, sayfa aşağı akmaz. Altındaki yazı sağdan açılan deftere geçer:
// her yaprakta tek konu. Yaprağın başlığı aracın bir modunun adıysa, yaprağı çevirince araç da o moda geçer.
import { ayrilirkenYap } from '../sayfa';
import { duzMu } from './sahne-duzeni';
import { dene, duzen, genislet, sigdir, type Sigan } from './sigdir';
import { olcekKur, olcekSok } from './olcek';
const el = (t: string, s = '', m = '') => { const e = document.createElement(t); if (s) e.className = s; if (m) e.textContent = m; return e; };
const dugme = (s: string, m: string, ad = m) => { const b = el('button', s, m) as HTMLButtonElement; b.type = 'button'; b.setAttribute('aria-label', ad); return b; };
const sade = (m: string) => m.toLocaleLowerCase('tr').replace(/[\s:·.]+/g, ' ').trim();

/** Yazıyı yapraklara böler: giriş, her madde ayrı, kalan kısa parçalar birlikte. */
export function yapraklar(dugumler: HTMLElement[]): HTMLElement[][] {
  const y: HTMLElement[][] = []; let son: HTMLElement[] = [], boy = 0; const bitir = () => { if (son.length) y.push(son); son = []; boy = 0; };
  for (const n of dugumler) {
    if (/^(UL|OL)$/.test(n.tagName) && n.children.length > 1) { bitir(); for (const li of [...n.children] as HTMLElement[]) { const d = document.createElement('div'); d.append(...li.childNodes); y.push([d]); } continue; }
    const u = (n.textContent ?? '').length; if (/^H[1-3]$/.test(n.tagName) || n.tagName === 'DETAILS' || boy + u > 620) bitir(); son.push(n); boy += u; if (n.tagName === 'DETAILS') bitir();
  }
  bitir(); return y;
}

export function aracEkraniKur(kok: HTMLElement) {
  if (innerWidth < 1000 || duzMu()) return; const ic = kok.querySelector<HTMLElement>('.arac-icerik')!, fig = ic.querySelector<HTMLElement>('figure:is(.arac, .sahne-arac)'); if (!fig) return;
  const ae = el('div', 'ae'), orta = el('div', 'ae-orta'), kap = el('div', 'ae-kap'), bas = el('div', 'ae-bas'), ac = dugme('ae-ac', 'Defter', 'Defteri aç'), def = el('aside', 'ae-defter yazi'), yap = el('div', 'ae-yaprak'), cub = el('div', 'ae-cevir');
  const geri = kok.querySelector<HTMLElement>('.arac-serit a'), h1 = kok.querySelector<HTMLElement>('.arac-serit h1')!; if (geri) { geri.textContent = '← Araçlar'; bas.append(geri); } bas.append(h1);
  // Yapraklar
  const yazi = ([...ic.children] as HTMLElement[]).filter((n) => n !== fig && !/^(SCRIPT|STYLE)$/.test(n.tagName) && !n.classList.contains('arac-geri')).flatMap((n) => (n.classList.contains('defter-sayfa') ? ([...n.children] as HTMLElement[]) : [n]));
  const L = yapraklar(yazi), nerede = fig.querySelector<HTMLElement>('.arac-nerede'); if (nerede) { const n = el('nav'); n.append(...nerede.querySelectorAll('a')); L.push([el('h2', '', 'Bu nerede çıkar'), n]); nerede.remove(); }
  const S = L.map((p) => { const d = el('div'); d.append(...p); d.querySelectorAll('details').forEach((x) => (x.open = true)); yap.append(d); return d; });
  const g = dugme('', '← Önceki', 'Önceki yaprak'), i = dugme('', 'Sonraki →', 'Sonraki yaprak'), say = el('span'), kapat = dugme('ae-kapat', '×', 'Defteri kapat'); cub.append(g, say, i); def.append(kapat, yap, cub); def.setAttribute('aria-label', 'Defter');
  let n = 0, kuruldu = false;
  const cevir = (j: number) => { n = Math.max(0, Math.min(S.length - 1, j)); S.forEach((s, q) => s.classList.toggle('acik', q === n)); say.textContent = `${n + 1} / ${S.length}`; (g as HTMLButtonElement).disabled = !n; (i as HTMLButtonElement).disabled = n === S.length - 1; yap.scrollTop = 0; if (!kuruldu) return; const ad = sade(S[n].querySelector('strong')?.textContent ?? ''); if (ad) [...fig.querySelectorAll<HTMLButtonElement>('[data-mod-sec], [data-mod]')].find((b) => b.tagName === 'BUTTON' && sade(b.textContent!) === ad && b.getAttribute('aria-pressed') !== 'true')?.click(); };
  cevir(0); kuruldu = true; g.addEventListener('click', () => cevir(n - 1)); i.addEventListener('click', () => cevir(n + 1));
  kok.after(ae); kap.append(fig); orta.append(kap); ae.append(bas, orta, ac, def); kok.hidden = true; const kh = document.documentElement; kh.dataset.aracEkran = '';
  // Sığdır
  const a: Sigan = { arac: fig }; olcekKur();
  const olc = () => {
    if (document.fullscreenElement || fig.classList.contains('tam')) return; const alt = Math.max(60, ...[...document.querySelectorAll('body > header, body > nav')].map((e) => { const q = e.getBoundingClientRect(); return q.top < 20 && q.height < 220 ? q.bottom : 0; })), acik = ae.hasAttribute('data-acik'), dEn = Math.min(470, innerWidth * 0.34), en = Math.min(1560, innerWidth - 28 - (acik ? dEn : 0)), yer = innerHeight - alt - 46;
    ae.style.setProperty('--defter-en', `${dEn}px`); ae.style.top = `${alt}px`; bas.style.top = ac.style.top = `${alt + 4}px`; def.style.top = `${alt}px`; orta.style.width = `${en + 28}px`; orta.style.marginTop = '40px'; orta.style.height = `${yer}px`; kap.style.minWidth = ''; sigdir(a, kap, en, yer); if (!kap.style.width) kap.style.width = `${en}px`;
  };
  let z = 0; const yeniden = () => { clearTimeout(z); z = window.setTimeout(olc, 140); }; let sonBoy = 0;
  const goster = (v: boolean) => { ae.toggleAttribute('data-acik', v); olc(); if (v) kapat.focus({ preventScroll: true }); else ac.focus({ preventScroll: true }); };
  ac.addEventListener('click', () => goster(true)); kapat.addEventListener('click', () => goster(false));
  const tus = (e: KeyboardEvent) => { if (e.key === 'Escape' && ae.hasAttribute('data-acik') && !document.fullscreenElement) goster(false); }; document.addEventListener('keydown', tus);
  const tam = () => { if (document.fullscreenElement || fig.classList.contains('tam')) { genislet(a); duzen(a, 0); kap.style.zoom = ''; delete kap.dataset.yzyOlcek; } else yeniden(); }; document.addEventListener('fullscreenchange', tam); const mo = new MutationObserver(() => { const t = fig.classList.contains('tam'); if (t !== tamdi) { tamdi = t; tam(); } }); let tamdi = false; mo.observe(fig, { attributes: true, attributeFilter: ['class'] });
  const ro = new ResizeObserver(() => { const b = fig.offsetHeight; if (Math.abs(b - sonBoy) > 6) { sonBoy = b; yeniden(); } }); olc(); sonBoy = fig.offsetHeight; ro.observe(fig); window.addEventListener('resize', yeniden); document.fonts?.ready.then(yeniden); const ilk = window.setTimeout(() => dene(a, yeniden), 1100);
  ayrilirkenYap(() => { clearTimeout(z); clearTimeout(ilk); ro.disconnect(); mo.disconnect(); window.removeEventListener('resize', yeniden); document.removeEventListener('keydown', tus); document.removeEventListener('fullscreenchange', tam); olcekSok(); delete kh.dataset.aracEkran; });
}
