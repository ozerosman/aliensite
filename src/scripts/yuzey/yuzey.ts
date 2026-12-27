// YÜZEY (v0.63): konu sayfaları aşağı akmaz. Yazının parçaları (araç, anlatı, bağlantılar) düzlemde birer ada olur; sürükleyip yaklaşarak gezilir.
// İçerik değişmez: MDX'ten çıkan düğümler oldukları gibi adalara taşınır. Görünüş dünyadan gelir (site.config.ts › yuzey, styles/yuzey.css).
import { ayrilirkenYap } from '../sayfa';
import { animAcik } from '../ayarlar.js';
import { yerlestir, kutu, komsu, type Yer } from './yerlesim';
import { olcekKur, olcekSok } from './olcek';

const TERCIH = 'uzayli:duzen';
export const duzMu = () => { try { return localStorage.getItem(TERCIH) === 'duz'; } catch { return false; } };
const tercihYaz = (v: string) => { try { localStorage.setItem(TERCIH, v); } catch { /* saklanamazsa bu sayfalık */ } };
const kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const el = (t: string, s = '', m = '') => { const e = document.createElement(t); if (s) e.className = s; if (m) e.textContent = m; return e; };
interface Ada { kok: HTMLElement; ic: HTMLElement; levha: HTMLButtonElement; ad: string; tur: 'arac' | 'yazi' | 'cikis'; bolum: number; w: number; h: number; arac?: HTMLElement; /** Sahne tuvalinin boyu kısaltılınca bozulan araç */ kismaz?: boolean; kisik?: HTMLElement; tuval?: HTMLCanvasElement }

export function yuzeyKur(sar: HTMLElement) {
  const kokHtml = document.documentElement, dug = el('button', 'dugme yzy-gec', 'Yüzeyde gez') as HTMLButtonElement;
  const temizle = () => delete kokHtml.dataset.yuzeyBekle;
  const makale = sar.querySelector<HTMLElement>('article.yazi');
  if (!makale || innerWidth < 1000) return temizle();
  if (duzMu()) { temizle(); dug.type = 'button'; dug.addEventListener('click', () => { tercihYaz('yuzey'); location.reload(); }); sar.querySelector('.sayfa-bas')?.append(dug); return; }

  // ---- Ölçüler ----
  const cubukAlt = Math.max(60, ...[...document.querySelectorAll('body > header, body > nav')].map((e) => { const q = e.getBoundingClientRect(); return q.top < 20 && q.height < 220 ? q.bottom : 0; })), UST = Math.round(cubukAlt) + 6, ALT = 58, W = () => Math.min(1400, innerWidth - 44), H = () => innerHeight - UST - ALT;
  const bas = sar.querySelector<HTMLElement>('header.sayfa-bas')!, baslik = bas.querySelector('h1')!, geri = [...bas.querySelectorAll<HTMLAnchorElement>('.iz a')].pop(), ozet = bas.querySelector(':scope > p')?.textContent ?? '';

  // ---- Parçala ----
  type Parca = { n: HTMLElement; boy: number; buyuk: boolean };
  const bolumler: { ad: string; p: Parca[] }[] = [{ ad: '', p: [] }];
  for (const n of [...makale.children] as HTMLElement[]) {
    if (/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(n.tagName)) continue;
    if (n.tagName === 'H2') { bolumler.push({ ad: n.textContent!.trim(), p: [] }); }
    const buyuk = !/^(H[1-6]|P|UL|OL|DL|BLOCKQUOTE|ASIDE|DETAILS|TABLE|PRE|HR)$/.test(n.tagName) && !n.classList.contains('katex-display') && (n.offsetWidth > 720 || n.offsetHeight > 470);
    bolumler[bolumler.length - 1].p.push({ n, boy: n.offsetHeight, buyuk });
  }
  const yz = el('div', 'yzy'), duzlem = el('div', 'yzy-duzlem'), cizgi = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), levhalar = el('div', 'yzy-levhalar'); cizgi.classList.add('yzy-cizgi'); duzlem.append(cizgi); yz.append(duzlem, levhalar);
  const adalar: Ada[] = [];
  const kisalt = (m: string, n = 46) => { const t = m.replace(/\s+/g, ' ').trim(); return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, '') + '…'; };
  const metin = (n: Element) => { const k = n.cloneNode(true) as HTMLElement; k.querySelectorAll('.katex-mathml, script, style').forEach((x) => x.remove()); return k.textContent ?? ''; };
  function ada(tur: Ada['tur'], ad0: string, bolum: number): Ada {
    const d = duzgun(ad0.trim()), ad = adalar.some((a) => a.ad === d) ? `${d} · ${tur === 'arac' ? 'sahne' : 'devamı'}` : d;
    const kok = el('section', `yzy-ada yzy-${tur}`), ic = el('div', tur === 'arac' ? 'yzy-ic' : 'yzy-ic yazi'), levha = el('button', `yzy-levha yzy-l-${tur}`) as HTMLButtonElement; levha.type = 'button'; levha.append(el('b', '', ad), el('span', '', tur === 'arac' ? 'dene' : tur === 'cikis' ? 'çıkışlar' : 'oku'));
    kok.setAttribute('aria-label', ad); kok.append(ic); duzlem.append(kok); levhalar.append(levha); const a: Ada = { kok, ic, levha, ad, tur, bolum, w: 0, h: 0 }; levha.addEventListener('click', () => { if (!surdu) git(adalar.indexOf(a)); }); adalar.push(a); return a;
  }
  const duzgun = (t: string) => (t === t.toLocaleUpperCase('tr') && t.length > 6 && !/=/.test(t) ? t[0] + t.slice(1).toLocaleLowerCase('tr') : t);
  const baslikMetni = (n: Element | null) => { if (!n) return ''; const k = n.cloneNode(true) as HTMLElement; k.querySelectorAll('.katex-mathml, .etiket, .sr, button, small').forEach((x) => x.remove()); const y: string[] = []; const gez = document.createTreeWalker(k, NodeFilter.SHOW_TEXT); while (gez.nextNode()) y.push(gez.currentNode.textContent!); return y.join(' ').replace(/^\s*(ANLATI|Araç\s*·|ARAÇ\s*·)\s*/, '').replace(/\s+/g, ' ').trim(); };
  const aracAdi = (n: HTMLElement, yedek: string) => { const m = n.dataset.ad || baslikMetni(n.querySelector('figcaption, h2, h3, h4')) || n.getAttribute('aria-label') || ''; return m.length >= 6 && m.length <= 60 ? m : yedek; };
  const anaAd = baslik.textContent!.trim();
  sar.after(yz); kokHtml.dataset.yuzey = ''; temizle(); // bundan sonra ölçüler adaların içinde alınır
  bolumler.forEach((b, bi) => {
    let kuyruk: Parca[] = [];
    const yaziAdi = (p: Parca[]) => { const h = p.find((x) => /^H[2-4]$/.test(x.n.tagName)); if (h) return h.n.textContent!.trim(); const g = p.find((x) => x.n.tagName === 'P'); return g ? kisalt(metin(g.n), 38) : b.ad || anaAd; };
    const yazBos = () => {
      if (!kuyruk.length) return; const p = kuyruk; kuyruk = []; let a = ada('yazi', yaziAdi(p), bi), i = 0; const en2 = Math.min(1180, W());
      const sigdir = () => { a.kok.style.width = '640px'; a.ic.style.height = 'auto'; a.kok.dataset.sutun = '1'; if (a.ic.offsetHeight <= Math.min(H(), 620)) return true; a.kok.style.width = `${en2}px`; a.kok.dataset.sutun = '2'; a.ic.style.height = 'auto'; return a.ic.offsetHeight <= H(); };
      while (i < p.length) {
        a.ic.append(p[i].n);
        if (!sigdir() && [...a.ic.children].slice(0, -1).some((x) => !/^H[1-6]$/.test(x.tagName))) { // sığmadı: yeni ada; başlık tek başına geride kalmasın
          const geriye: HTMLElement[] = [p[i].n]; while (a.ic.children.length > 1 && (/^H[2-6]$/.test(a.ic.children[a.ic.children.length - 2]?.tagName) || /[:：]\s*$/.test(a.ic.children[a.ic.children.length - 2]?.textContent ?? '')) && a.ic.children.length > 2) geriye.unshift(a.ic.children[a.ic.children.length - 2] as HTMLElement), geriye[0].remove();
          geriye.forEach((g) => g.remove()); sigdir(); const kalan = [...geriye.map((n) => ({ n, boy: 0, buyuk: false })), ...p.slice(i + 1)];
          a = ada('yazi', /^H/.test(geriye[0].tagName) ? geriye[0].textContent!.trim() : yaziAdi(kalan), bi); geriye.forEach((g) => a.ic.append(g)); sigdir();
        }
        i++;
      }
    };
    b.p.forEach((x) => {
      if (!x.buyuk) return void kuyruk.push(x);
      // Araçtan hemen önceki kısa giriş aracın üstünde durur
      const kisa = kuyruk.reduce((t, k) => t + k.boy, 0) <= 215 && kuyruk.every((k) => /^(P|H2|H3)$/.test(k.n.tagName)); const giris = kisa ? kuyruk : []; if (kisa) kuyruk = []; else yazBos();
      const h = giris.find((g) => /^H[23]$/.test(g.n.tagName)); const a = ada('arac', h ? h.n.textContent!.trim() : aracAdi(x.n, b.ad || anaAd), bi);
      if (giris.length) { const g = el('div', 'yzy-giris yazi'); giris.forEach((k) => g.append(k.n)); a.ic.append(g); }
      const kap = el('div', 'yzy-kap'); kap.append(x.n); a.ic.append(kap); a.arac = x.n; if (x.n.matches('section.ay')) a.kok.classList.add('yzy-tomar');
    });
    yazBos();
  });
  // Son ada: buradan nereye
  { const kalan = [...sar.children].filter((n) => n !== bas && n !== makale && !/^(SCRIPT|STYLE)$/.test(n.tagName)) as HTMLElement[]; if (kalan.length) { const a = ada('cikis', 'Buradan nereye', bolumler.length); a.ic.append(el('h2', '', 'Buradan nereye'), ...kalan); } }
  if (!bolumler[0].p.length && !adalar.length) return;

  // ---- Ölç ve yerleştir ----
  /** Uzun araca yan yana düzen: 1 araç iki sütun, 2 yandaki uzun panel iki sütun. Uygulanamıyorsa false. */
  function duzen(a: Ada, m: number): boolean {
    const n = a.arac!; n.classList.remove('yzy-iki'); n.querySelectorAll('.yzy-panel2, .yzy-govde2').forEach((x) => x.classList.remove('yzy-panel2', 'yzy-govde2')); if (!m) return true; if (n.matches('.vahiy')) return false;
    if (m === 1) { if (n.children.length < 3) return false; n.classList.add('yzy-iki'); return true; }
    let en: HTMLElement | null = null; for (const g of [n, ...n.querySelectorAll<HTMLElement>(':scope > *, :scope > * > *')]) { if (getComputedStyle(g).display !== 'grid') continue; for (const c of [...g.children] as HTMLElement[]) { const k = [...g.children].filter((x) => x !== c && Math.abs((x as HTMLElement).offsetTop - c.offsetTop) < 8) as HTMLElement[]; if (k.length && c.children.length > 1 && c.offsetHeight > 500 && k.every((x) => x.offsetHeight < c.offsetHeight * 0.8) && (!en || c.offsetHeight > en.offsetHeight)) en = c; } }
    if (!en) return false; en.classList.add('yzy-panel2'); en.parentElement!.classList.add('yzy-govde2'); return true;
  }
  // Uzun araç: önce sahne tuvalinin boyu kısalır (yazılar küçülmesin), yetmezse araç bütünüyle küçülür.
  const genislet = (a: Ada) => { if (a.kisik) { for (const n of ['height', 'min-height', 'max-height', 'aspect-ratio']) a.kisik.style.removeProperty(n); a.kisik = undefined; } };
  function tuvalKis(a: Ada, fazla: number) {
    if (fazla < 8 || a.kismaz || !a.arac) return; const t = [...a.arac.querySelectorAll('canvas')].filter((c) => c.offsetWidth > 420 && c.offsetHeight > 330).sort((x, y) => y.offsetWidth * y.offsetHeight - x.offsetWidth * x.offsetHeight)[0]; if (!t) return;
    let k: HTMLElement = t; while (k.parentElement && k.parentElement !== a.arac && k.parentElement.offsetHeight <= t.offsetHeight + 6) k = k.parentElement; if (k === t || k.style.height) return;
    const once = a.arac.offsetHeight; k.style.setProperty('height', `${Math.max(330, k.offsetHeight - fazla)}px`, 'important'); k.style.setProperty('min-height', '0', 'important'); k.style.setProperty('max-height', 'none', 'important'); k.style.setProperty('aspect-ratio', 'auto', 'important'); a.kisik = k; a.tuval = t; if (once - a.arac.offsetHeight < 6) genislet(a);
  }
  /** Tuval yeni boya gerçekten uydu mu? Uymadıysa (taşıyor ya da basık) eski boyuna döner. */
  function dene(a: Ada) { const t = a.tuval, k = a.kisik; if (!t || !k || document.fullscreenElement || !t.offsetHeight) return; const o = t.width / t.height / (t.offsetWidth / t.offsetHeight); if (t.offsetHeight > k.offsetHeight + 4 || Math.abs(o - 1) > 0.07) { a.kismaz = true; genislet(a); yeniden(); } }
  let yerler: Yer[] = [], sinir = { x0: 0, x1: 0, y0: 0, y1: 0 };
  const yon = kokHtml.dataset.yuzeyYon === 'sol';
  function olc() {
    for (const a of adalar) {
      if (a.tur === 'arac') {
        a.kok.style.width = `${W()}px`; const kap = a.ic.querySelector<HTMLElement>('.yzy-kap')!, g = a.ic.querySelector<HTMLElement>('.yzy-giris'), yer = H() - (g ? g.offsetHeight + 10 : 0);
        if (a.kok.classList.contains('yzy-tomar')) { kap.style.height = `${yer}px`; } else {
          kap.style.zoom = kap.style.width = ''; delete kap.dataset.yzyOlcek; genislet(a); duzen(a, 0); tuvalKis(a, kap.offsetHeight - yer);
          /** Bu düzende araç en çok ne kadar büyük durabilir? Geniş kâğıda çizip küçültmek yan yana daha çok şey sığdırır. */
          const dene1 = () => { for (let q = 1; q >= 0.66; q -= 0.02) { kap.style.width = q > 0.985 ? '' : `${Math.min(2050, W() / q)}px`; if (kap.offsetHeight * q <= yer + 1) return q; } return 0.66 - Math.max(0, kap.offsetHeight * 0.66 - yer) / 2e3; };
          let k = dene1(), m = 0; if (k < 0.75) for (const t of [1, 2]) { if (!duzen(a, t)) continue; const q = dene1(); if (q > k + 0.05) { k = q; m = t; } }
          duzen(a, m); if (m) genislet(a), tuvalKis(a, 0); k = Math.max(0.66, Math.round(k * 100) / 100); kap.style.width = k > 0.985 ? '' : `${Math.min(2050, W() / k)}px`; if (k > 0.985) k = 1;
          if (k < 1) { kap.dataset.yzyOlcek = String(k); kap.style.zoom = String(k); }
        }
      } else if (a.tur === 'cikis') a.kok.style.width = `${W()}px`;
      a.kok.style.maxHeight = `${H()}px`; a.w = a.kok.offsetWidth; a.h = Math.min(H(), a.kok.offsetHeight);
    }
    yerler = yerlestir(adalar, { araX: 130, araY: 120, kume: 300, oran: (innerWidth / H()) * 1.05, sagdanSola: yon }); sinir = kutu(adalar, yerler);
    adalar.forEach((a, i) => { a.kok.style.transform = `translate(${Math.round(yerler[i].x - a.w / 2)}px,${Math.round(yerler[i].y - a.h / 2)}px)`; a.kok.style.setProperty('contain-intrinsic-size', `${a.w}px ${a.h}px`); });
    cizgileriKur(); haritaKur();
  }
  // ---- Adaları bağlayan çizgi: dünyanın dilinde ----
  function cizgileriKur() {
    const b = kokHtml.dataset.yuzeyYol ?? 'yorunge', p = yerler; let d = '', ek = ''; const n = (v: number) => v.toFixed(0);
    for (let i = 1; i < p.length; i++) {
      const [a, c] = [p[i - 1], p[i]], dx = c.x - a.x, dy = c.y - a.y;
      if (b === 'iz') { const k = Math.min(Math.abs(dx), Math.abs(dy)), sx = Math.sign(dx) || 1, sy = Math.sign(dy) || 1; d += Math.abs(dx) > Math.abs(dy) ? `M${n(a.x)} ${n(a.y)}h${n(sx * (Math.abs(dx) - k) / 2)}l${n(sx * k)} ${n(sy * k)}h${n(sx * (Math.abs(dx) - k) / 2)}` : `M${n(a.x)} ${n(a.y)}v${n(sy * (Math.abs(dy) - k) / 2)}l${n(sx * k)} ${n(sy * k)}v${n(sy * (Math.abs(dy) - k) / 2)}`; }
      else if (b === 'takimyildiz' || b === 'isin') d += `M${n(a.x)} ${n(a.y)}L${n(c.x)} ${n(c.y)}`;
      else { const e = i % 2 ? 0.22 : -0.22; d += `M${n(a.x)} ${n(a.y)}Q${n((a.x + c.x) / 2 - dy * e)} ${n((a.y + c.y) / 2 + dx * e)} ${n(c.x)} ${n(c.y)}`; }
    }
    if (b === 'patika') p.forEach((q, i) => { for (let r = 1; r <= 4; r++) { const A = adalar[i].w * (0.5 + 0.13 * r), B = adalar[i].h * (0.55 + 0.17 * r); let y = ''; for (let t = 0; t <= 40; t++) { const f = (t / 40) * 2 * Math.PI, o = 1 + 0.045 * Math.sin(3 * f + i * 2) + 0.03 * Math.sin(5 * f + i + r); y += `${t ? 'L' : 'M'}${n(q.x + A * o * Math.cos(f))} ${n(q.y + B * o * Math.sin(f))}`; } ek += `<path class="yzy-ek" d="${y}"/>`; } });
    if (b === 'nakis') p.forEach((q, i) => { const R = Math.hypot(adalar[i].w, adalar[i].h) * 0.56; for (const f0 of [0, Math.PI / 4]) ek += `<path class="yzy-ek" d="${[0, 1, 2, 3].map((t) => `${t ? 'L' : 'M'}${n(q.x + R * Math.cos(f0 + (t * Math.PI) / 2))} ${n(q.y + R * 0.72 * Math.sin(f0 + (t * Math.PI) / 2))}`).join('')}Z"/>`; });
    if (b === 'yorunge') p.forEach((q, i) => { ek += `<ellipse class="yzy-ek" cx="${n(q.x)}" cy="${n(q.y)}" rx="${n(adalar[i].w * 0.72)}" ry="${n(adalar[i].h * 0.86)}"/>`; });
    cizgi.innerHTML = `${ek}<path class="yzy-hat" d="${d}"/><path class="yzy-hat2" d="${d}"/>`;
  }

  // ---- Üst bilgi, komşular, küçük harita ----
  const ust = el('div', 'yzy-ust'); if (geri) { const g = el('a', '', `← ${geri.textContent!.trim()}`) as HTMLAnchorElement; g.href = geri.href; ust.append(g); } const h1 = el('h1'); h1.innerHTML = baslik.innerHTML; ust.append(h1);
  const dB = el('button', 'dugme yzy-butun', 'Bütün yüzey') as HTMLButtonElement, dD = el('button', 'dugme', 'Düz yazı') as HTMLButtonElement; dB.type = dD.type = 'button'; ust.append(dB, dD); dB.addEventListener('click', () => genel()); dD.addEventListener('click', () => { tercihYaz('duz'); location.reload(); });
  const alt = el('nav', 'yzy-alt'); alt.setAttribute('aria-label', 'Komşu parçalar'); const kom = ([['sol', -1, 0, '←'], ['ust', 0, -1, '↑'], ['alt', 0, 1, '↓'], ['sag', 1, 0, '→']] as const).map(([s, dx, dy, ok]) => { const b = el('button', `yzy-kom yzy-kom-${s}`) as HTMLButtonElement; b.type = 'button'; b.append(el('i', '', ok), el('span')); b.addEventListener('click', () => adim(dx, dy)); alt.append(b); return { b, dx, dy }; });
  const ozetK = el('p', 'yzy-ozet', ozet), yard = el('p', 'yzy-yardim', 'Sürükle: gez · Tekerlek: yaklaş, uzaklaş · Tıkla: içine gir · Ok tuşları: komşuya geç · Esc: bütün yüzey');
  const harita = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); harita.classList.add('yzy-harita'); harita.setAttribute('aria-hidden', 'true');
  yz.append(ust, ozetK, yard, alt, harita);
  function haritaKur() { const p = 160, w = sinir.x1 - sinir.x0 + 2 * p, h = sinir.y1 - sinir.y0 + 2 * p, o = Math.min(150 / w, 62 / h); harita.setAttribute('viewBox', `${sinir.x0 - p} ${sinir.y0 - p} ${w} ${h}`); harita.style.width = `${w * o}px`; harita.style.height = `${h * o}px`; harita.innerHTML = adalar.map((a, i) => `<rect data-i="${i}" class="yzy-h-${a.tur}" x="${yerler[i].x - a.w / 2}" y="${yerler[i].y - a.h / 2}" width="${a.w}" height="${a.h}" rx="60"><title>${a.ad.replace(/[<&]/g, '')}</title></rect>`).join(''); haritaIsaret(); }
  const haritaIsaret = () => harita.querySelectorAll('rect').forEach((r, i) => r.classList.toggle('burada', i === odak));
  harita.addEventListener('click', (e) => { const i = (e.target as Element).getAttribute('data-i'); if (i) git(Number(i)); });

  // ---- Kamera ----
  let sonOlcu = 0; const yenilendi = new Set<number>();
  let odak = -1, surdu = false; const sim = { x: 0, y: 0, s: 0.1 }, hed = { ...sim };
  const genelS = () => Math.min((innerWidth - 80) / (sinir.x1 - sinir.x0), (H() - 150) / (sinir.y1 - sinir.y0), 0.62);
  /** Ekranda düzlemin merkezi: üst çubuk ile alt çubuğun ortası */ const mx = () => innerWidth / 2, my = () => UST + H() / 2;
  function odakYaz(i: number) {
    odak = i; yz.toggleAttribute('data-odak', i >= 0); adalar.forEach((a, j) => { a.kok.classList.toggle('odak', j === i); if (j === i) a.kok.removeAttribute('inert'); else a.kok.setAttribute('inert', ''); });
    if (i >= 0) for (const k of kom) { const j = komsu(yerler, i, k.dx, k.dy); k.b.hidden = j < 0; if (j >= 0) k.b.querySelector('span')!.textContent = kisalt(adalar[j].ad, 30); }
    haritaIsaret();
  }
  function git(i: number) { if (i < 0) return; hed.x = yerler[i].x; hed.y = yerler[i].y; hed.s = 1; odakYaz(i); clearTimeout(sonOlcu); sonOlcu = window.setTimeout(() => { dene(adalar[i]); const c = adalar[i].ic; if (odak === i && adalar[i].tur === 'arac' && !document.fullscreenElement && c.scrollHeight > c.clientHeight + 6 && !yenilendi.has(i)) { yenilendi.add(i); yeniden(); } }, 1000); if (!animAcik()) Object.assign(sim, hed); iste(); }
  function genel() { hed.x = (sinir.x0 + sinir.x1) / 2; hed.s = genelS(); hed.y = (sinir.y0 + sinir.y1) / 2 + 12 / hed.s; odakYaz(-1); if (!animAcik()) Object.assign(sim, hed); iste(); }
  const adim = (dx: number, dy: number) => { if (odak < 0) { hed.x += (dx * 160) / hed.s; hed.y += (dy * 120) / hed.s; sinirla(); } else git(komsu(yerler, odak, dx, dy)); };
  function sinirla() { hed.s = kis(hed.s, genelS() * 0.85, 1); hed.x = kis(hed.x, sinir.x0, sinir.x1); hed.y = kis(hed.y, sinir.y0, sinir.y1); if (!animAcik()) Object.assign(sim, hed); iste(); }
  let kare = 0, son = 0;
  function iste() { if (!kare) { son = performance.now(); kare = requestAnimationFrame(dongu); } }
  function ciz(durdu: boolean) {
    const s = sim.s, tx = mx() - sim.x * s, ty = my() - sim.y * s; duzlem.style.transform = durdu && s === 1 ? `translate(${Math.round(tx)}px,${Math.round(ty)}px)` : `translate(${tx}px,${ty}px) scale(${s})`;
    const u = kis((s - 0.4) / 0.35, 0, 1); yz.style.setProperty('--yakin', u.toFixed(3)); levhalar.style.visibility = u >= 1 ? 'hidden' : '';
    adalar.forEach((a, i) => {
      const w = a.w * s, h = a.h * s, x = tx + yerler[i].x * s - w / 2, y = ty + yerler[i].y * s - h / 2, gorunur = x < innerWidth + 40 && x + w > -40 && y < innerHeight + 40 && y + h > -40;
      a.kok.classList.toggle('kapali', !(gorunur && u > 0)); if (u < 1) { a.levha.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; a.levha.style.width = `${w.toFixed(1)}px`; a.levha.style.height = `${h.toFixed(1)}px`; a.levha.classList.toggle('dar', w < 120 || h < 54); }
    });
  }
  function dongu(t: number) {
    kare = 0; const dt = Math.min(0.05, Math.max(0, (t - son) / 1000)), a = 1 - Math.exp(-dt * 6.5); son = t;
    const ls = Math.log(hed.s / sim.s); sim.s *= Math.exp(ls * a); sim.x += (hed.x - sim.x) * a; sim.y += (hed.y - sim.y) * a;
    const bitti = Math.abs(ls) < 0.0015 && Math.hypot(hed.x - sim.x, hed.y - sim.y) * sim.s < 0.4; if (bitti) Object.assign(sim, hed); ciz(bitti); if (!bitti && !kare) kare = requestAnimationFrame(dongu);
  }

  // ---- Fare, tekerlek, klavye ----
  let tut: { x: number; y: number; d: number; id: number } | null = null;
  const basla = (e: PointerEvent) => { if (e.button || (e.target as Element).closest('.yzy-ust, .yzy-alt, .yzy-harita') || (odak >= 0 && (e.target as Element).closest('.yzy-ada.odak'))) return; surdu = false; tut = { x: e.screenX, y: e.screenY, d: 0, id: e.pointerId }; };
  const oynat = (e: PointerEvent) => { if (!tut) return; const dx = e.screenX - tut.x, dy = e.screenY - tut.y; tut.d += Math.abs(dx) + Math.abs(dy); tut.x = e.screenX; tut.y = e.screenY; if (tut.d < 5) return; if (!surdu) { surdu = true; yz.setPointerCapture(tut.id); yz.classList.add('suruyor'); if (odak >= 0) odakYaz(-1); } hed.x -= dx / sim.s; hed.y -= dy / sim.s; sim.x -= dx / sim.s; sim.y -= dy / sim.s; sinirla(); };
  const birak = () => { if (!tut) return; tut = null; yz.classList.remove('suruyor'); if (surdu) { setTimeout(() => (surdu = false), 0); if (sim.s > 0.8) { const [i] = enYakin(hed.x, hed.y); git(i); } } };
  const enYakin = (x: number, y: number): [number, number] => { let b = 0, en = Infinity; yerler.forEach((p, i) => { const d = Math.hypot(Math.max(0, Math.abs(p.x - x) - adalar[i].w / 2), Math.max(0, Math.abs(p.y - y) - adalar[i].h / 2)) + 0.001 * Math.hypot(p.x - x, p.y - y); if (d < en) { en = d; b = i; } }); return [b, en]; };
  yz.addEventListener('pointerdown', basla); yz.addEventListener('pointermove', oynat); yz.addEventListener('pointerup', birak); yz.addEventListener('pointercancel', birak);
  let birikim = 0, sonT = 0;
  const teker = (e: WheelEvent) => {
    if (e.defaultPrevented) return; const h = e.target as HTMLElement; if (h.closest('select, textarea')) return;
    if (odak >= 0) { // önce içeride kayacak yer varsa o kaysın
      const ti = h.closest<HTMLElement>('.yzy-tomar .ay'); if (ti && !e.ctrlKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { const once = ti.scrollLeft; ti.scrollLeft -= e.deltaY; if (ti.scrollLeft !== once) { e.preventDefault(); return; } }
      for (let n: HTMLElement | null = h; n && n !== yz; n = n.parentElement) { const st = getComputedStyle(n); if (/(auto|scroll)/.test(st.overflowY) && n.scrollHeight > n.clientHeight + 2 && (e.deltaY > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 2 : n.scrollTop > 0)) return; }
      e.preventDefault(); const t = performance.now(); if (t - sonT > 220) birikim = 0; sonT = t; birikim += e.deltaY; if (birikim < 60) return; birikim = 0; hed.s = Math.max(genelS(), 0.5); odakYaz(-1); sinirla(); return;
    }
    e.preventDefault(); const c = Math.exp(-kis(e.deltaY, -110, 110) * (e.ctrlKey ? 0.01 : 0.0026)), wx = sim.x + (e.clientX - mx()) / sim.s, wy = sim.y + (e.clientY - my()) / sim.s, once = hed.s; hed.s = kis(hed.s * c, genelS() * 0.85, 1);
    if (c > 1) { const f = 1 - once / hed.s; hed.x += (wx - hed.x) * f; hed.y += (wy - hed.y) * f; if (hed.s > 0.62) return git(enYakin(wx, wy)[0]); } else { const f = kis((genelS() * 1.5 - hed.s) / genelS(), 0, 1) * 0.25; hed.x += ((sinir.x0 + sinir.x1) / 2 - hed.x) * f; hed.y += ((sinir.y0 + sinir.y1) / 2 - hed.y) * f; } sinirla();
  };
  yz.addEventListener('wheel', teker, { passive: false });
  const tus = (e: KeyboardEvent) => { if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.fullscreenElement) return; const h = e.target as HTMLElement; if (h.closest('input, textarea, select, [contenteditable], canvas, [tabindex]:not([tabindex="-1"])') && e.key !== 'Escape') return; const y = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key]; if (y) { e.preventDefault(); adim(...y); } else if (e.key === 'Escape') genel(); };
  document.addEventListener('keydown', tus);
  // Sayfa içi bağlantılar adaya götürür
  const bul = (id: string) => { const h = id && document.getElementById(decodeURIComponent(id)); return h ? adalar.findIndex((a) => a.kok.contains(h)) : -1; };
  yz.addEventListener('click', (e) => { const a = (e.target as Element).closest<HTMLAnchorElement>('a[href*="#"]'); if (!a || a.pathname !== location.pathname) return; const i = bul(a.hash.slice(1)); if (i >= 0) { e.preventDefault(); git(i); } });
  yz.addEventListener('focusin', (e) => { const i = adalar.findIndex((a) => a.kok.contains(e.target as Node)); if (i >= 0 && i !== odak && odak >= 0) git(i); }); yz.addEventListener('scroll', () => { yz.scrollLeft = yz.scrollTop = 0; });

  yz.style.setProperty('--ust', `${UST}px`); olcekKur(); olc();
  // Araçlar geç kurulup boyları değişince yeniden ölç (odak yerinde kalır)
  let bekle = 0; const yeniden = () => { clearTimeout(bekle); bekle = window.setTimeout(() => { if (document.fullscreenElement) return; const i = odak; olc(); if (i >= 0) { hed.x = yerler[i].x; hed.y = yerler[i].y; Object.assign(sim, hed); odakYaz(i); } else { hed.s = Math.max(hed.s, genelS()); } iste(); }, 160); };
  const boylar = new WeakMap<Element, number>(); const ro = new ResizeObserver((l) => { for (const g of l) { const n = Math.round(g.contentRect.height), o = boylar.get(g.target); boylar.set(g.target, n); if (o !== undefined && Math.abs(o - n) > 6) yeniden(); } }); adalar.forEach((a) => a.arac && !a.kok.classList.contains('yzy-tomar') && ro.observe(a.arac)); window.addEventListener('resize', yeniden);
  // Tam ekranda aracın kendi ölçüsü geçerli
  const tam = () => { const f = document.fullscreenElement; if (f) adalar.forEach((a) => { if (a.kok.contains(f)) { genislet(a); duzen(a, 0); const k = a.ic.querySelector<HTMLElement>('.yzy-kap'); if (k) { k.style.zoom = ''; delete k.dataset.yzyOlcek; } } }); else yeniden(); }; document.addEventListener('fullscreenchange', tam); document.fonts?.ready.then(yeniden);

  const hash = bul(location.hash.slice(1)), sahne = adalar.findIndex((a) => a.tur === 'arac'), ilk = hash >= 0 ? hash : Math.max(0, sahne); // sayfa bir olayla açılır, yazıyla değil
  genel(); Object.assign(sim, hed); ciz(true); let acilis = 0;
  if (!animAcik() || hash >= 0) { git(ilk); Object.assign(sim, hed); } else { acilis = window.setTimeout(() => { if (odak < 0 && !surdu) git(ilk); }, 900); const iptal = () => clearTimeout(acilis); yz.addEventListener('pointerdown', iptal, { once: true }); yz.addEventListener('wheel', iptal, { once: true }); }
 
  ayrilirkenYap(() => { cancelAnimationFrame(kare); clearTimeout(bekle); clearTimeout(acilis); clearTimeout(sonOlcu); ro.disconnect(); window.removeEventListener('resize', yeniden); document.removeEventListener('keydown', tus); document.removeEventListener('fullscreenchange', tam); olcekSok(); delete kokHtml.dataset.yuzey; });
}
