// SAHNE DÜZENİ (v0.102): konu sayfası doğrudan aracıyla açılır, araç ekranı doldurur; yazı sağdan açılan deftere geçer.
// Birden çok aracı olan sayfada üstteki adlarla sahne değişir. Kart haritasının (v0.63–v0.101) yerine geçti.
// İçerik değişmez: MDX'ten çıkan düğümler oldukları gibi taşınır. Aracı olmayan sayfa düz yazı kalır.
import { ayrilirkenYap } from '../sayfa';
import { olcekKur, olcekSok } from './olcek';
import { dene, duzen, genislet, sigdir, type Sigan } from './sigdir';

const TERCIH = 'uzayli:duzen';
export const duzMu = () => { try { return localStorage.getItem(TERCIH) === 'duz'; } catch { return false; } };
const tercihYaz = (v: string) => { try { localStorage.setItem(TERCIH, v); } catch { /* saklanamazsa bu sayfalık */ } };
const el = (t: string, s = '', m = '') => { const e = document.createElement(t); if (s) e.className = s; if (m) e.textContent = m; return e; };
const dugme = (s: string, m: string) => { const b = el('button', s, m) as HTMLButtonElement; b.type = 'button'; return b; };
/** Deftere ait parçalar: ne kadar büyük olsalar da sahne sayılmazlar */
const YAZI = /^(H[1-6]|P|UL|OL|DL|BLOCKQUOTE|ASIDE|DETAILS|TABLE|PRE|HR)$/, YAZI_SINIF = '.katex-display, .anlati, .etiketli, .foto, .defter-sayfa';
interface Sahne extends Sigan { kok: HTMLElement; kap: HTMLElement; ad: string; sekme: HTMLButtonElement; isaret: HTMLElement; tomar: boolean; boy: number }

export function sahneDuzeniKur(sar: HTMLElement) {
  const kh = document.documentElement, temizle = () => delete kh.dataset.yuzeyBekle, makale = sar.querySelector<HTMLElement>('article.yazi');
  if (!makale || innerWidth < 1000) return temizle();
  const cocuk = ([...makale.children] as HTMLElement[]).filter((n) => !/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(n.tagName));
  let arac = cocuk.filter((n) => !YAZI.test(n.tagName) && !n.matches(YAZI_SINIF) && (n.offsetWidth > 720 || n.offsetHeight > 470) && (n.matches('section.ay') || n.querySelector('canvas, svg, input, button')));
  if (!arac.length) arac = cocuk.filter((n) => n.matches('.anlati'));
  if (!arac.length) return temizle();
  const bas = sar.querySelector<HTMLElement>('header.sayfa-bas')!, baslik = bas.querySelector('h1')!, geri = [...bas.querySelectorAll<HTMLAnchorElement>('.iz a')].pop();
  if (duzMu()) { temizle(); const d = dugme('dugme yzy-gec', 'Sahneyi büyük aç'); d.addEventListener('click', () => { tercihYaz('sahne'); location.reload(); }); bas.append(d); return; }

  // ---- Kabuk ----
  const sd = el('div', 'sd'), ust = el('div', 'sd-ust'), sekmeler = el('nav', 'sd-sekme'), alan = el('div', 'sd-alan'), ac = dugme('sd-ac', 'Defter'), def = el('aside', 'sd-defter'), yazi = el('div', 'sd-yazi yazi'), kapat = dugme('sd-kapat', '×');
  if (geri) { const g = el('a', '', `← ${geri.textContent!.trim()}`) as HTMLAnchorElement; g.href = geri.href; ust.append(g); } const h1 = el('h1'); h1.innerHTML = baslik.innerHTML; ust.append(h1, ac);
  sekmeler.setAttribute('aria-label', 'Sahneler'); kapat.setAttribute('aria-label', 'Defteri kapat'); def.setAttribute('aria-label', 'Defter'); ac.setAttribute('aria-expanded', 'false'); def.append(kapat, yazi); sd.append(ust, sekmeler, alan, def);

  // ---- Sahneler ve defter ----
  const duzgun = (t: string) => { const k = t.replace(/^\s*(sahne|araç|ARAÇ)\s*·\s*/i, '').replace(/\s+/g, ' ').trim(); return k === k.toLocaleUpperCase('tr') && k.length > 6 && !/=/.test(k) ? k[0] + k.slice(1).toLocaleLowerCase('tr') : k[0] ? k[0].toLocaleUpperCase('tr') + k.slice(1) : k; };
  const metin = (n: Element | null) => { if (!n) return ''; const k = n.cloneNode(true) as HTMLElement; k.querySelectorAll('.katex-mathml, .sr, button, small, script, style').forEach((x) => x.remove()); return duzgun(k.textContent ?? ''); };
  const kisalt = (m: string, n = 34) => (m.length <= n ? m : m.slice(0, n).replace(/\s+\S*$/, '') + '…');
  const L: Sahne[] = []; let sonBaslik: Element | null = null;
  // Surede sahne okunan ayeti izler: ikisi yan yana durur, sahne solda, ayetler sağda
  const izleyen = arac.find((n) => n.matches('[data-sg], [data-sy]:not([data-sehir])')), ayetler = izleyen ? arac.filter((n) => n.matches('section.ay')) : []; arac = arac.filter((n) => !ayetler.includes(n));
  sar.after(sd); kh.dataset.yuzey = ''; temizle();
  for (const n of cocuk) {
    if (ayetler.includes(n)) { if (sonBaslik && n !== ayetler[0]) n.before(sonBaslik.cloneNode(true)); continue; }
    if (!arac.includes(n)) { if (/^H[23]$/.test(n.tagName)) sonBaslik = n; yazi.append(n); continue; }
    const h = metin(sonBaslik), kendi = n.dataset.ad || metin(n.querySelector('figcaption, h2, h3')) || n.getAttribute('aria-label') || ''; sonBaslik = null;
    let ad = kisalt(h && !/^(sahne|araç|dene)$/i.test(h) ? h : kendi.length >= 3 && kendi.length <= 60 ? kendi : metin(baslik)); if (L.some((s) => s.ad === ad)) ad = `${ad} ${L.filter((s) => s.ad.startsWith(ad)).length + 1}`;
    const i = L.length, kok = el('section', 'sd-sahne'), kap = el('div', 'sd-kap'), sekme = dugme('', ad), isaret = dugme('sd-cagir', ad); kok.setAttribute('aria-label', ad); if (n === izleyen && ayetler.length) { const cift = el('div', 'sd-cift'), oku = el('div', 'sd-oku'); n.before(cift); cift.append(n, oku); oku.append(...ayetler); kap.append(cift); } else kap.append(n); kok.append(kap); alan.append(kok); sekmeler.append(sekme); if (arac.length > 1) yazi.append(isaret); yazi.append(...n.querySelectorAll('[data-deftere]')); // aracın kendi uzun notları da defterde
    sekme.addEventListener('click', () => sec(i)); isaret.addEventListener('click', () => sec(i, false)); L.push({ kok, kap, ad, sekme, isaret, arac: n, tomar: n.matches('section.ay') || (n === izleyen && ayetler.length > 0), boy: 0 });
  }
  const kalan = ([...sar.children] as HTMLElement[]).filter((n) => n !== bas && n !== makale && !/^(SCRIPT|STYLE)$/.test(n.tagName)); if (!yazi.children.length) { const o = bas.querySelector(':scope > p'); if (o) yazi.append(o); }
  const cik = el('div', 'sd-cikis'), duz = dugme('dugme', 'Düz yazı olarak aç'); duz.addEventListener('click', () => { tercihYaz('duz'); location.reload(); }); cik.append(...kalan, duz); yazi.append(cik); sekmeler.hidden = L.length < 2;

  // ---- Ölç ----
  let su = -1, acik = false, z = 0;
  function olc() {
    if (document.fullscreenElement || su < 0) return; const cubuk = Math.round(Math.max(60, ...[...document.querySelectorAll('body > header, body > nav')].map((e) => { const q = e.getBoundingClientRect(); return q.top < 20 && q.height < 220 ? q.bottom : 0; }))), dEn = Math.round(Math.min(560, innerWidth * 0.4));
    sd.style.setProperty('--ust', `${cubuk}px`); sd.style.setProperty('--defter-en', `${dEn}px`); const en = Math.min(1680, innerWidth - 32 - (acik ? dEn : 0)), yer = alan.clientHeight - 12, s = L[su]; s.kok.style.width = `${en}px`;
    if (s.tomar) s.kap.style.height = `${yer}px`; else sigdir(s, s.kap, en, yer, true); s.boy = s.arac!.offsetHeight;
  }
  const yeniden = () => { clearTimeout(z); z = window.setTimeout(olc, 150); };
  function sec(i: number, deftere = true) {
    if (i === su || !L[i]) return; su = i; L.forEach((s, j) => { s.kok.classList.toggle('kapali', j !== i); s.kok.toggleAttribute('inert', j !== i); s.sekme.setAttribute('aria-current', String(j === i)); s.isaret.setAttribute('aria-current', String(j === i)); }); olc(); setTimeout(() => su === i && dene(L[i], yeniden), 900);
    L[i].sekme.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (deftere && L.length > 1) { let h: Element = L[i].isaret; for (let k = 0; k < 6 && h.previousElementSibling && !h.previousElementSibling.matches('.sd-cagir'); k++) { h = h.previousElementSibling; if (/^H[23]$/.test(h.tagName)) break; } yazi.scrollTop = (h as HTMLElement).offsetTop - 14; }
  }
  const defter = (v: boolean) => { if (v === acik) return; acik = v; sd.toggleAttribute('data-acik', v); def.inert = !v; ac.setAttribute('aria-expanded', String(v)); olc(); (v ? kapat : ac).focus({ preventScroll: true }); };
  def.inert = true; ac.addEventListener('click', () => defter(true)); kapat.addEventListener('click', () => defter(false));
  const tus = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented && acik && !document.fullscreenElement) defter(false); }; document.addEventListener('keydown', tus);

  // Sayfa içi bağlantılar: sahnedeyse o sahneyi, yazıdaysa defteri açar
  const bul = (id: string) => { const h = id ? document.getElementById(decodeURIComponent(id)) : null; if (!h || !sd.contains(h)) return false; const i = L.findIndex((s) => s.kok.contains(h)); if (i >= 0) sec(i); else { defter(true); yazi.scrollTop += h.getBoundingClientRect().top - yazi.getBoundingClientRect().top - 14; } return true; };
  sd.addEventListener('click', (e) => { const a = (e.target as Element).closest<HTMLAnchorElement>('a[href*="#"]'); if (a && a.pathname === location.pathname && bul(a.hash.slice(1))) e.preventDefault(); });
  // Âyet tomarı yana açılır: tekerlek onu kaydırsın
  alan.addEventListener('wheel', (e) => { const t = (e.target as Element).closest<HTMLElement>('.ay'); if (!t || !L[su].tomar || t.closest('.sd-cift') || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; const o = t.scrollLeft; t.scrollLeft -= e.deltaY; if (t.scrollLeft !== o) e.preventDefault(); }, { passive: false });

  olcekKur(); sec(0); if (location.hash) bul(location.hash.slice(1));
  // Araç geç kurulup boyu değişince yeniden ölç
  const ro = new ResizeObserver(() => { const s = L[su]; if (!s.tomar && Math.abs(s.arac!.offsetHeight - s.boy) > 6) { s.boy = s.arac!.offsetHeight; yeniden(); } }); L.forEach((s) => ro.observe(s.arac!)); window.addEventListener('resize', yeniden); document.fonts?.ready.then(yeniden);
  if (ayetler.length) window.dispatchEvent(new Event('resize')); // okuma çizgisi yeni yerine göre kurulsun
  // Tam ekranda aracın kendi ölçüsü geçerli
  const tam = () => { if (!document.fullscreenElement) return yeniden(); const s = L[su]; genislet(s); duzen(s, 0); s.kap.style.zoom = ''; delete s.kap.dataset.yzyOlcek; }; document.addEventListener('fullscreenchange', tam);
  ayrilirkenYap(() => { clearTimeout(z); ro.disconnect(); window.removeEventListener('resize', yeniden); document.removeEventListener('keydown', tus); document.removeEventListener('fullscreenchange', tam); olcekSok(); delete kh.dataset.yuzey; });
}
